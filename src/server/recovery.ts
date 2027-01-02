import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { BadInput } from './home.ts'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
function newCode() {
  // 24 independent base32 characters, 120 random bits per code.
  return Array.from(randomBytes(24), (b) => alphabet[b & 31]).join('')
}

export class RecoveryCodes {
  private db: DatabaseSync
  private failures = 0
  private resetAt = 0
  constructor(db: DatabaseSync) {
    this.db = db
    db.exec('CREATE TABLE IF NOT EXISTS recovery_codes (digest TEXT PRIMARY KEY)')
  }
  remaining() {
    return Number(this.db.prepare('SELECT count(*) AS n FROM recovery_codes').get()!.n)
  }
  private transaction<T>(run: () => T) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = run()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  issue() {
    const codes = Array.from({ length: 8 }, newCode)
    this.transaction(() => {
      this.db.exec('DELETE FROM recovery_codes')
      const insert = this.db.prepare('INSERT INTO recovery_codes VALUES (?)')
      for (const code of codes) insert.run(digest(code))
    })
    this.failures = 0
    return codes.map((code) => code.match(/.{4}/g)!.join('-'))
  }
  redeem(value: string, grant: () => string) {
    const now = Date.now()
    if (now >= this.resetAt) {
      this.failures = 0
      this.resetAt = now + 60000
    }
    if (this.failures >= 5) throw new BadInput('尝试次数过多，请一分钟后再试')
    const code = value.replace(/[\s-]/g, '').toUpperCase()
    return this.transaction(() => {
      const result = this.db.prepare('DELETE FROM recovery_codes WHERE digest=?').run(digest(code))
      if (result.changes !== 1) {
        this.failures++
        throw new BadInput('恢复码无效或已使用，请检查后重试')
      }
      this.failures = 0
      return grant()
    })
  }
  revoke() {
    this.db.exec('DELETE FROM recovery_codes')
  }
}
