import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { RecoveryCodes } from '../server/recovery.ts'
import { Pairing } from '../server/pairing.ts'
import { Passkeys } from '../server/passkeys.ts'

test('old credentials and sessions survive installation, reconnect and repeat initialization', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const url = new URL('https://memory.example.org/memory/')
  const token = 'a'.repeat(43)
  const digest = createHash('sha256').update(token).digest('hex')
  db.exec(`CREATE TABLE paired_devices(digest TEXT PRIMARY KEY, host TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE owner_passkey(owner INTEGER PRIMARY KEY CHECK(owner=1),id TEXT NOT NULL,publicKey BLOB NOT NULL,counter INTEGER NOT NULL);
    INSERT INTO owner_passkey VALUES(1,'old',x'ABCD',7)`)
  db.prepare('INSERT INTO paired_devices VALUES(?,?,?)').run(digest, url.host, Date.now() + 180 * 86400000)
  const previous = db.prepare('SELECT * FROM owner_passkey').get()
  let stableId = ''
  for (const i of [0, 1]) {
    const pair = new Pairing(db, url.pathname)
    const keys = new Passkeys(db, url)
    const device = pair.authenticate(url.host, '__Secure-memory=' + token)
    assert(device)
    assert(keys.configured())
    assert.equal(keys.createdAt(), null)
    assert.deepEqual(db.prepare('SELECT * FROM owner_passkey').get(), previous)
    const list = pair.devices(url.host, device.hash, 'iPhone Version/18.0 Safari/605.1')
    assert.equal(list.length, 1)
    assert.equal(list[0].label, 'iPhone · Safari')
    assert(list[0].lastSeen)
    assert(list[0].current)
    assert(!JSON.stringify(list).includes(digest))
    if (i === 0) stableId = list[0].id
    else assert.equal(list[0].id, stableId)
    const login = await keys.begin('login')
    assert('userVerification' in login.options)
    assert.equal(login.options.userVerification, 'required')
    await assert.rejects(keys.finish(login.cookie, Buffer.from('{}'), 'recovery', device.hash), /已过期/)
    const verify = await keys.begin('recovery', device.hash)
    await assert.rejects(keys.finish(verify.cookie, Buffer.from('{}'), 'recovery', 'other'), /已过期/)
    const next = await keys.begin('recovery', device.hash)
    await assert.rejects(keys.finish(next.cookie, Buffer.from('{}'), 'login'), /已过期/)
  }
})

test('recovery stores only digests and consumes each code atomically, including on restart and rotation', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const recovery = new RecoveryCodes(db)
  const codes = recovery.issue()
  assert.equal(new Set(codes).size, 8)
  const rows = db.prepare('SELECT * FROM recovery_codes').all()
  assert.equal(rows.length, 8)
  rows.forEach((row) => assert.match(String(row.digest), /^[0-9a-f]{64}$/))
  const grant = () => 'paired'
  assert.throws(
    () =>
      recovery.redeem(codes[0], () => {
        throw Error('session failure')
      }),
    /session failure/,
  )
  assert.equal(recovery.remaining(), 8)
  const next = new RecoveryCodes(db)
  assert.equal(next.redeem(codes[0].toLowerCase().replaceAll('-', ' '), grant), 'paired')
  assert.throws(() => recovery.redeem(codes[0], grant))
  assert.equal(next.remaining(), 7)
  const replacement = next.issue()
  assert.throws(() => next.redeem(codes[1], grant))
  assert.equal(next.remaining(), 8)
  for (let i = 0; i < 4; i++) assert.throws(() => next.redeem('invalid', grant), /无效/)
  assert.throws(() => next.redeem(replacement[0], grant), /尝试次数/)
  next.revoke()
  assert.equal(next.remaining(), 0)
  assert.throws(() => new RecoveryCodes(db).redeem(replacement[0], grant))
})
