import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { request } from 'node:http'
import { createServer } from 'node:net'

test('hosted HTTP requires a device even on loopback, only private socket grants and revokes access', async (t) => {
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
  for (const path of ['/api/pair', '/api/send', '/api/unpair', '/pair'])
    assert.equal((await call(path, '')).status, 401)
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
  assert.equal((await call('/api/pair', '', cookie)).status, 404)
  const file = encodeURIComponent('周六 笔记.md')
  assert.equal((await call('/api/upload/' + file, '海边散步', cookie)).status, 200)
  assert.equal(JSON.parse((await call('/api/search', '海边', cookie)).body)[0].name, '周六 笔记.md')
  assert.equal((await call('/api/file/' + file, undefined, cookie)).body, '海边散步')
  assert.equal((await call('/api/file/..%2Fprivate', undefined, cookie)).status, 400)
  assert.equal((await call('/api/delete/' + file, '', cookie)).status, 200)
  assert.equal(JSON.parse((await call('/api/search', '海边', cookie)).body).length, 0)
  assert.equal((await call('/revoke', '', '', true)).status, 200)
  assert.equal((await call('/api/state', undefined, cookie)).status, 401)
})
