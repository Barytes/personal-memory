import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { request } from 'node:http'
import { createServer } from 'node:net'

test('only trusted devices may pair others and enroll the owner passkey', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'hosted-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(
    join(dir, 'codex'),
    '#!/usr/bin/env node\n' + readFileSync(new URL('./fixture.mjs', import.meta.url), 'utf8'),
    { mode: 0o700 },
  )
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const addr = probe.address()
  assert(addr && typeof addr !== 'string')
  const port = addr.port
  probe.close()
  await once(probe, 'close')
  const origin = 'https://memory.example.org'
  const socketPath = join(dir, 'admin.sock')
  const proc = spawn(process.execPath, ['--experimental-strip-types', 'server/main.ts', '--hosted'], {
    env: {
      ...process.env,
      HOME_APP_DATA: dir,
      RUNTIME_DIRECTORY: dir,
      HOME_PUBLIC_URL: origin + '/memory/',
      HOME_PORT: String(port),
      PATH: dir + ':' + process.env.PATH,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(async () => {
    if (proc.exitCode === null && proc.signalCode === null) {
      const stopped = once(proc, 'exit')
      proc.kill()
      await stopped
    }
  })
  await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw Error('startup failed')
    }),
  ])
  assert.equal(statSync(socketPath).mode & 0o077, 0)
  const call = (path: string, post?: string, cookie = '', admin = false, from = origin) =>
    new Promise<{ status?: number; body: string; setCookie?: string }>((resolve, reject) => {
      const req = request(
        {
          ...(admin ? { socketPath } : { hostname: '127.0.0.1', port }),
          path,
          method: post === undefined ? 'GET' : 'POST',
          headers: { host: new URL(origin).host, origin: from, 'x-home': '1', cookie },
        },
        (res) => {
          let body = ''
          res.on('data', (c) => {
            body += c
          })
          res.on('end', () =>
            resolve({ status: res.statusCode, body, setCookie: res.headers['set-cookie']?.[0] }),
          )
        },
      )
      req.on('error', reject)
      req.end(post)
    })
  for (const path of ['/api/state', '/api/events', '/api/file', '/api/search'])
    assert.equal((await call(path)).status, 401)
  assert.deepEqual(JSON.parse((await call('/api/state')).body), { error: '请先配对设备', hasPasskey: false })
  for (const path of [
    '/api/pair',
    '/api/send',
    '/api/unpair',
    '/pair',
    '/api/passkey/register/options',
    '/api/passkey/register/verify',
    '/api/passkey/recovery/options',
    '/api/passkey/recovery/verify',
    '/api/disconnect',
  ])
    assert.equal((await call(path, '')).status, 401)
  assert.equal((await call('/api/passkey/login/verify', '{}')).status, 400)
  assert.equal((await call('/api/passkey/login/options', '')).status, 400)
  assert.equal((await call('/api/recover', 'wrong')).status, 400)
  assert.equal((await call('/api/recover', 'wrong', '', false, 'https://other.example.org')).status, 403)
  const pin = (await call('/pair', '', '', true)).body.trim()
  assert.match(pin, /^\d{6}$/)
  assert.equal((await call('/api/link', pin, '', false, 'https://other.example.org')).status, 403)
  const linked = await call('/api/link', pin)
  assert.equal(linked.status, 200)
  assert.match(linked.setCookie!, /^__Secure-memory=.*; Path=\/memory\/; Secure; HttpOnly; SameSite=Strict;/)
  const cookie = linked.setCookie!.split(';')[0]
  assert.equal((await call('/api/link', pin)).status, 400)
  const state = await call('/api/state', undefined, cookie)
  assert.equal(state.status, 200)
  assert.equal(JSON.parse(state.body).local, false)
  assert.equal(JSON.parse(state.body).access.recoveryRemaining, 0)
  assert.equal((await call('/api/pair', '', cookie, false, 'https://other.example.org')).status, 403)
  const offer = JSON.parse((await call('/api/pair', '', cookie)).body)
  assert.equal(offer.url, origin + '/memory/')
  assert.match(offer.pin, /^\d{6}$/)
  assert.match(offer.qr, /^data:image\/png;base64,/)
  const second = await call('/api/link', offer.pin)
  assert.equal(second.status, 200)
  const other = second.setCookie!.split(';')[0]
  assert.notEqual(other, cookie)
  assert.equal((await call('/api/link', offer.pin)).status, 400)
  assert.equal((await call('/api/state', undefined, other)).status, 200)
  assert.equal((await call('/api/unpair', '', other)).status, 404)
  const enrollment = await call('/api/passkey/register/options', '', cookie)
  assert.equal(enrollment.status, 200)
  assert.equal(JSON.parse(enrollment.body).authenticatorSelection.userVerification, 'required')
  const challenge = enrollment.setCookie!.split(';')[0]
  assert.equal((await call('/api/passkey/register/verify', '{}', other + '; ' + challenge)).status, 400)
  assert.equal((await call('/api/passkey/recovery/options', '', cookie)).status, 400)
  assert.equal((await call('/api/passkey/recovery/verify', '{}', cookie)).status, 400)
  assert.equal((await call('/api/state')).status, 401)
  const file = encodeURIComponent('周六 笔记.md')
  assert.equal((await call('/api/upload/' + file, '海边散步', cookie)).status, 200)
  assert.equal(JSON.parse((await call('/api/search', '海边', cookie)).body)[0].name, '周六 笔记.md')
  assert.equal((await call('/api/file/' + file, undefined, cookie)).body, '海边散步')
  assert.equal((await call('/api/file/..%2Fprivate', undefined, cookie)).status, 400)
  assert.equal((await call('/api/delete/' + file, '', cookie)).status, 200)
  assert.equal(JSON.parse((await call('/api/search', '海边', cookie)).body).length, 0)
  const devices = JSON.parse((await call('/api/state', undefined, cookie)).body).access.devices
  assert.equal(devices.length, 2)
  assert.equal(devices[0].current, true)
  assert.equal(devices[1].current, false)
  assert.equal((await call('/api/disconnect', devices[0].id, cookie)).status, 400)
  const pending = JSON.parse((await call('/api/pair', '', other)).body)
  assert.equal((await call('/api/disconnect', devices[1].id, cookie)).status, 200)
  assert.equal((await call('/api/link', pending.pin)).status, 400)
  assert.equal((await call('/api/state', undefined, other)).status, 401)
  assert.equal((await call('/api/state', undefined, cookie)).status, 200)
  assert.equal((await call('/revoke', '', '', true)).status, 200)
  assert.equal((await call('/api/state', undefined, cookie)).status, 401)
  assert.equal((await call('/api/state', undefined, other)).status, 401)
  assert.equal((await call('/api/pair', '', other)).status, 401)
})
