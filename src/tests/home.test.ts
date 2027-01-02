import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync, symlinkSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { Home } from '../server/home.ts'
import { MainChat } from '../server/codex.ts'
import { Pairing, deviceCookie } from '../server/pairing.ts'

function setup(t: test.TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'memory-app-test-'))
  const home = new Home(join(dir, 'home'), join(dir, 'runtime'))
  t.after(() => {
    home.db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  return { dir, home }
}
test('notes retain original files, are searchable in Chinese and reject path traversal', (t) => {
  const { home } = setup(t)
  const name = home.save('计划.md', Buffer.from('周六读书'))
  assert.notEqual(home.save('计划.md', Buffer.from('周日休息')), name)
  assert.equal(home.list('读书')[0].name, name)
  assert.equal(home.read(name).toString(), '周六读书')
  assert.throws(() => home.read('../AGENTS.md'))
  symlinkSync('../AGENTS.md', join(home.memory, 'escape.md'))
  assert.throws(() => home.read('escape.md'))
  assert.equal(home.list().length, 2)
  home.remove(name)
  assert.equal(home.list('读书').length, 0)
})
test('Home keeps its local profile and instructions across restarts', (t) => {
  const { home, dir } = setup(t)
  const profile = join(home.root, 'rules/USER.md')
  writeFileSync(profile, '自定义偏好')
  const reopened = new Home(home.root, join(dir, 'runtime'))
  reopened.db.close()
  assert.equal(readFileSync(profile, 'utf8'), '自定义偏好')
  assert.match(readFileSync(join(home.root, 'AGENTS.md'), 'utf8'), /rules\/WORKSPACE.md/)
})
test('one-time PIN, device identity, logout and guessing limit', async (t) => {
  const { home } = setup(t)
  const host = '192.168.1.20:4318'
  const p = new Pairing(home.db)
  const offer = await p.offer('https://' + host)
  assert.throws(() => p.exchange('wrong'))
  const id = p.exchange(offer.pin)
  const cookie = '__Host-home=' + id
  assert.match(deviceCookie(id), /Secure; HttpOnly; SameSite=Strict; Max-Age=\d+/)
  assert(p.authenticate(host, cookie))
  assert(!p.authenticate('192.168.1.25:4318', cookie))
  assert(p.hasDevices(host))
  assert(!JSON.stringify(home.db.prepare('SELECT * FROM paired_devices').all()).includes(id))
  assert.throws(() => p.exchange(offer.pin))
  assert(!p.authenticate(host))
  p.revoke()
  assert(!p.authenticate(host, cookie))
  assert(!new Pairing(home.db).hasDevices(host))
  const next = await p.offer(offer.url)
  for (let n = 0; n < 5; n++) assert.throws(() => p.exchange('wrong'))
  assert.throws(() => p.exchange(next.pin))
})
test('returning browsers renew their trust, expired cookies cannot reconnect', async (t) => {
  const { home } = setup(t)
  const p = new Pairing(home.db)
  const host = '192.168.1.22:4318'
  const { pin } = await p.offer('https://' + host)
  const cookie = '__Host-home=' + p.exchange(pin)
  home.db.exec('UPDATE paired_devices SET expires=expires-86400000')
  const initial = p.authenticate(host, cookie)
  const renewed = p.authenticate(host, cookie, true)
  assert(renewed && initial && renewed.expires > initial.expires && renewed.cookie)
  home.db.exec('UPDATE paired_devices SET expires=0')
  assert(!p.authenticate(host, cookie, true))
  assert(!p.hasDevices(host))
})
test('a single thread streams once, archives, resumes and can be interrupted', async (t) => {
  const { home, dir } = setup(t)
  const original = process.env.PATH
  writeFileSync(
    join(dir, 'codex'),
    '#!/usr/bin/env node\n' + readFileSync(new URL('./fixture.mjs', import.meta.url), 'utf8'),
    { mode: 0o700 },
  )
  process.env.PATH = dir + ':' + original
  let chat = new MainChat(home, () => {})
  t.after(() => {
    chat.stop()
    process.env.PATH = original
  })
  await chat.connect()
  assert.equal(chat.status, 'ready')
  await chat.ask('你好', [])
  await assert.rejects(chat.ask('duplicate', []))
  for (let i = 0; i < 50 && !chat.live; i++) await sleep(10)
  assert.equal(chat.live, '正在回复…')
  for (let i = 0; i < 80 && chat.live !== null; i++) await sleep(20)
  assert.equal(home.messages().length, 2)
  assert.equal(home.messages().at(-1)?.body, '测试回复 · 你好')
  assert.equal(home.get('main'), 'test')
  chat.stop()
  chat = new MainChat(home, () => {})
  await chat.connect()
  await chat.ask('wait', [])
  await chat.interrupt()
  for (let i = 0; i < 50 && chat.live !== null; i++) await sleep(15)
  assert.equal(home.messages().at(-1)?.body, '已停止回复')
})
