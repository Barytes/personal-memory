import { createHash, createPrivateKey, randomBytes, randomInt, X509Certificate } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { networkInterfaces } from 'node:os'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import QRCode from 'qrcode'
import { BadInput } from './home.ts'
import type { Pair, PairedDevice } from '../types.ts'

export function privateAddress() {
  return Object.entries(networkInterfaces())
    .filter(([name]) => /^en\d+$|^eth\d+$|^wl/.test(name))
    .flatMap(([, list]) => list || [])
    .find(
      (net) =>
        net.family === 'IPv4' &&
        !net.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(net.address),
    )?.address
}

export function certificate(ip: string, dataDir: string) {
  // Keep the same local TLS identity across service restarts.
  const file = join(dataDir, 'phone.pem')
  if (existsSync(file)) {
    const pem = readFileSync(file)
    const cert = new X509Certificate(pem)
    if (
      cert.checkIP(ip) &&
      Date.parse(cert.validTo) > Date.now() &&
      cert.checkPrivateKey(createPrivateKey(pem))
    )
      return { key: pem, cert: pem }
  }
  const dir = mkdtempSync(join(tmpdir(), 'home-tls-'))
  try {
    const key = join(dir, 'host.key'),
      cert = join(dir, 'host.crt')
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '365',
        '-subj',
        '/CN=' + ip,
        '-addext',
        'subjectAltName=IP:' + ip,
        '-addext',
        'extendedKeyUsage=serverAuth',
        '-addext',
        'basicConstraints=critical,CA:FALSE',
        '-out',
        cert,
        '-keyout',
        key,
      ],
      { stdio: 'ignore' },
    )
    const tls = { key: readFileSync(key), cert: readFileSync(cert) }
    writeFileSync(file, Buffer.concat([tls.cert, tls.key]), { mode: 0o600 })
    return tls
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const token = () => randomBytes(32).toString('base64url')
const digest = (id: string) => createHash('sha256').update(id).digest('hex')
const lifetime = 180 * 86400
// Store only an approximate display name, never the raw User-Agent.
function browserLabel(ua: string, tablet = false) {
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : tablet || /iPad|Macintosh.*Mobile/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Macintosh/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Linux/.test(ua)
              ? 'Linux'
              : '设备'
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? 'Edge'
    : /Firefox|FxiOS/.test(ua)
      ? 'Firefox'
      : /Chrome|CriOS/.test(ua)
        ? 'Chrome'
        : /Safari/.test(ua)
          ? 'Safari'
          : '浏览器'
  return os + ' · ' + browser
}
export const deviceCookie = (id: string, path = '/') =>
  `${path === '/' ? '__Host-home' : '__Secure-memory'}=${id}; Path=${path}; Secure; HttpOnly; SameSite=Strict; Max-Age=${lifetime}`

export class Pairing {
  private db: DatabaseSync
  private host = ''
  private link = ''
  private pin = ''
  private expires = 0
  private attempts = 0
  private issuer?: string
  private path: string
  constructor(db: DatabaseSync, path = '/') {
    this.db = db
    this.path = path
    db.exec(
      'CREATE TABLE IF NOT EXISTS paired_devices (digest TEXT PRIMARY KEY, host TEXT NOT NULL, expires INTEGER NOT NULL)',
    )
    db.prepare('DELETE FROM paired_devices WHERE expires <= ?').run(Date.now())
    if (path !== '/') {
      db.exec(`CREATE TABLE IF NOT EXISTS device_info (
        digest TEXT PRIMARY KEY REFERENCES paired_devices(digest) ON DELETE CASCADE,
        id TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(16)))), label TEXT, lastSeen INTEGER
      );
      INSERT OR IGNORE INTO device_info(digest) SELECT digest FROM paired_devices`)
    }
  }
  hasDevices(host: string) {
    return !!this.db
      .prepare('SELECT 1 FROM paired_devices WHERE host=? AND expires>? LIMIT 1')
      .get(host, Date.now())
  }
  issuePin(url: string, issuer?: string) {
    this.issuer = issuer
    this.host = new URL(url).host
    this.link = token()
    this.pin = randomInt(100000, 1000000).toString()
    this.expires = Date.now() + 300000
    this.attempts = 0
    return this.pin
  }
  async offer(url: string, issuer?: string): Promise<Pair> {
    const pin = this.issuePin(url, issuer)
    const expires = this.expires
    const target = new URL(url)
    target.hash = this.link
    const qr = await QRCode.toDataURL(target.href, {
      width: 380,
      margin: 2,
      color: { dark: '#292b26' },
    })
    return { url, qr, pin, expires }
  }
  exchange(value: string, ua?: string) {
    if (Date.now() >= this.expires || ++this.attempts > 5 || (value !== this.link && value !== this.pin))
      throw new BadInput('配对码不正确或已过期，请重新生成')
    this.expires = 0
    return this.trust(this.host, ua)
  }
  trust(host: string, ua = '') {
    const id = token()
    const hash = digest(id)
    this.db.prepare('INSERT INTO paired_devices VALUES (?,?,?)').run(hash, host, Date.now() + lifetime * 1000)
    if (this.path !== '/')
      this.db
        .prepare('INSERT INTO device_info(digest,label,lastSeen) VALUES(?,?,?)')
        .run(hash, browserLabel(ua), Date.now())
    return id
  }
  devices(host: string, current: string, ua = '', tablet = false): PairedDevice[] {
    const now = Date.now()
    const label = browserLabel(ua, tablet)
    this.db
      .prepare(
        `UPDATE device_info SET label=?, lastSeen=? WHERE digest=?
      AND (lastSeen IS NULL OR lastSeen < ? OR label<>?)`,
      )
      .run(label, now, current, now - 60000, label)
    return this.db
      .prepare(
        `SELECT id,label,lastSeen,digest=? AS active FROM paired_devices
      JOIN device_info USING(digest) WHERE host=? AND expires>? ORDER BY active DESC,lastSeen DESC`,
      )
      .all(current, host, now)
      .map((row) => ({
        id: String(row.id),
        label: String(row.label || '此前配对的浏览器'),
        lastSeen: row.lastSeen === null ? null : Number(row.lastSeen),
        current: !!row.active,
      }))
  }
  disconnect(host: string, current: string, id: string) {
    const row = this.db
      .prepare(
        `DELETE FROM paired_devices WHERE host=? AND digest<>?
      AND digest=(SELECT digest FROM device_info WHERE id=?) RETURNING digest`,
      )
      .get(host, current, id)
    if (!row) throw new BadInput('无法断开此浏览器，请刷新后再试')
    if (this.issuer === row.digest) this.expires = 0
    return String(row.digest)
  }
  authenticate(host: string, cookie = '', renew = false) {
    const key = this.path === '/' ? '__Host-home=' : '__Secure-memory='
    const id = cookie
      .split(/;\s*/)
      .find((entry) => entry.startsWith(key))
      ?.slice(key.length)
    if (!id || !/^[\w-]{43}$/.test(id)) return
    const hash = digest(id)
    const device = this.db
      .prepare('SELECT expires FROM paired_devices WHERE digest=? AND host=?')
      .get(hash, host)
    if (!device || Number(device.expires) <= Date.now()) return
    const expires = Date.now() + lifetime * 1000
    // Avoid a SQLite write per streaming update.
    if (renew && expires - Number(device.expires) > 3600000) {
      this.db.prepare('UPDATE paired_devices SET expires=? WHERE digest=?').run(expires, hash)
      return { hash, expires, cookie: deviceCookie(id, this.path) }
    }
    return { hash, expires: Number(device.expires) }
  }
  revoke() {
    this.expires = 0
    this.db.exec('DELETE FROM paired_devices')
  }
}
