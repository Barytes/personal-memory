import type { DatabaseSync } from 'node:sqlite'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { BadInput } from './home.ts'

const ttl = 120_000
export type Purpose = 'register' | 'login' | 'recovery'
type Pending = { expires: number; purpose: Purpose; device?: string }

// One owner per Home. Only an already paired device can enroll the owner's passkey.
export class Passkeys {
  private db: DatabaseSync
  private url: URL
  private pending = new Map<string, Pending>()
  private generation = 0

  constructor(db: DatabaseSync, url: URL) {
    this.db = db
    this.url = url
    db.exec(`CREATE TABLE IF NOT EXISTS owner_passkey (
      owner INTEGER PRIMARY KEY CHECK(owner=1), id TEXT NOT NULL,
      publicKey BLOB NOT NULL, counter INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS passkey_registration (
      owner INTEGER PRIMARY KEY REFERENCES owner_passkey(owner) ON DELETE CASCADE,
      createdAt INTEGER NOT NULL
    )`)
  }

  configured() {
    return !!this.db.prepare('SELECT 1 FROM owner_passkey').get()
  }

  createdAt() {
    const row = this.db.prepare('SELECT createdAt FROM passkey_registration WHERE owner=1').get()
    return row ? Number(row.createdAt) : null
  }

  async begin(purpose: Purpose, device?: string) {
    if (purpose !== 'login' && !device) throw new BadInput('请先配对设备')
    if (purpose === 'register' && this.configured()) throw new BadInput('已设置通行密钥')
    if (purpose !== 'register' && !this.configured()) throw new BadInput('尚未设置通行密钥')
    const rpID = this.url.hostname
    const options =
      purpose === 'register'
        ? await generateRegistrationOptions({
            rpID,
            rpName: 'Memory',
            userName: 'Home',
            timeout: ttl,
            attestationType: 'none',
            authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
          })
        : await generateAuthenticationOptions({ rpID, timeout: ttl, userVerification: 'required' })
    const now = Date.now()
    for (const [key, attempt] of this.pending) {
      if (attempt.expires <= now) this.pending.delete(key)
    }
    if (this.pending.size >= 256) this.pending.delete(this.pending.keys().next().value!)
    this.pending.set(options.challenge, { expires: now + ttl, purpose, device })
    const cookie = `__Secure-memory-wa=${options.challenge}; Path=${this.url.pathname}api/passkey/; Secure; HttpOnly; SameSite=Strict; Max-Age=${ttl / 1000}`
    return { options, cookie }
  }

  async finish(cookies: string, body: Buffer, purpose: Purpose, device?: string) {
    const challenge = cookies.match(/(?:^|;\s*)__Secure-memory-wa=([\w-]+)(?:;|$)/)?.[1] || ''
    const pending = this.pending.get(challenge)
    this.pending.delete(challenge)
    if (!pending || pending.expires <= Date.now() || pending.purpose !== purpose || pending.device !== device)
      throw new BadInput('本次验证已过期，请重试')
    const generation = this.generation
    const checks = {
      expectedRPID: this.url.hostname,
      expectedOrigin: this.url.origin,
      expectedChallenge: challenge,
      requireUserVerification: true,
    }
    try {
      const response = JSON.parse(body.toString())
      if (purpose === 'register') {
        const result = await verifyRegistrationResponse({ ...checks, response })
        if (
          result.verified &&
          generation === this.generation &&
          !this.configured() &&
          device &&
          this.active(device)
        ) {
          const { id, publicKey, counter } = result.registrationInfo.credential
          this.db.prepare('INSERT INTO owner_passkey VALUES (1,?,?,?)').run(id, publicKey, counter)
          this.db.prepare('INSERT INTO passkey_registration VALUES (1,?)').run(Date.now())
          return
        }
      } else {
        const key = this.db.prepare('SELECT id, publicKey, counter FROM owner_passkey').get()
        if (
          key &&
          typeof key.id === 'string' &&
          key.publicKey instanceof Uint8Array &&
          response.id === key.id
        ) {
          const result = await verifyAuthenticationResponse({
            ...checks,
            response,
            credential: {
              id: key.id,
              publicKey: new Uint8Array(key.publicKey),
              counter: Number(key.counter),
            },
          })
          if (result.verified && generation === this.generation && (!device || this.active(device))) {
            const updated = this.db
              .prepare('UPDATE owner_passkey SET counter=? WHERE id=? AND counter=?')
              .run(result.authenticationInfo.newCounter, key.id, key.counter)
            if (updated.changes === 1) return
          }
        }
      }
    } catch {
      // Do not expose verifier details or record the credential response.
    }
    throw new BadInput('通行密钥验证失败，请重试或使用配对码')
  }

  private active(device: string) {
    return this.db
      .prepare('SELECT 1 FROM paired_devices WHERE digest=? AND host=? AND expires>?')
      .get(device, this.url.host, Date.now())
  }

  revoke() {
    this.generation++
    this.pending.clear()
    this.db.exec('DELETE FROM owner_passkey')
  }
}
