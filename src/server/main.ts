import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import https from 'node:https'
import { basename, extname, join, resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Home, BadInput, maxFile, picture, plain } from './home.ts'
import { MainChat } from './codex.ts'
import { Passkeys } from './passkeys.ts'
import { privateAddress, Pairing, certificate, deviceCookie } from './pairing.ts'

process.umask(0o077)
const appDir = fileURLToPath(new URL('..', import.meta.url))
const hosted = process.env.HOME_PUBLIC_URL ? new URL(process.env.HOME_PUBLIC_URL) : undefined
if (
  hosted &&
  (hosted.protocol !== 'https:' ||
    hosted.pathname !== '/memory/' ||
    hosted.href !== hosted.origin + '/memory/')
)
  throw Error('HOME_PUBLIC_URL must be https://<host>/memory/')
if (!hosted && process.argv.includes('--hosted')) throw Error('Missing HOME_PUBLIC_URL')
const workspace = resolve(process.env.HOME_APP_DATA || join(appDir, '..'))
const dataDir = join(workspace, '.memory')
const home = new Home(join(workspace, 'home'), dataDir)
const port = Number(process.env.HOME_PORT || 4317)
const pairing = new Pairing(home.db, hosted?.pathname)
const passkeys = hosted && new Passkeys(home.db, hosted)
const views = new Map<ServerResponse, number>()
let push: NodeJS.Timeout | undefined
let previousLive = false
let refreshNeeded = false
function changed(full = false) {
  refreshNeeded ||= full
  if (!push)
    push = setTimeout(() => {
      push = undefined
      const live = chat.live !== null
      const message =
        live && previousLive && !refreshNeeded
          ? 'event: partial\ndata: ' + JSON.stringify({ live: chat.live, step: chat.step }) + '\n\n'
          : 'data: refresh\n\n'
      previousLive = live
      refreshNeeded = false
      for (const res of views.keys()) res.write(message)
    }, 90)
}
const heartbeat = setInterval(() => {
  for (const [res, expiry] of views) {
    if (expiry <= Date.now()) res.end()
    else res.write(':keepalive\n\n')
  }
}, 20000)
const chat = new MainChat(home, changed)
let lan: https.Server | undefined
let address = ''
function closeLan(revoked = false) {
  for (const [res, expiry] of views) {
    if (Number.isFinite(expiry)) res.end(revoked ? 'event: revoked\ndata: revoked\n\n' : '')
  }
  lan?.close()
  lan?.closeAllConnections()
  lan = undefined
  address = ''
}
async function listenLan(ip: string) {
  if (address && !address.startsWith(ip + ':')) closeLan()
  if (!lan) {
    address = ip + ':' + (port + 1)
    lan = https.createServer(certificate(ip, dataDir), handler(false))
    const listener = lan
    await new Promise<void>((ok, fail) => {
      listener.once('error', () => {
        closeLan()
        fail(new BadInput('手机连接端口不可用'))
      })
      listener.listen(port + 1, ip, ok)
    })
  }
}
async function offer() {
  const ip = privateAddress()
  if (!ip) throw new BadInput('请先将 Mac 连接至家庭 Wi-Fi')
  await listenLan(ip)
  return pairing.offer('https://' + address)
}
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}
async function buffer(req: IncomingMessage, limit: number) {
  let size = 0
  const parts: Buffer[] = []
  for await (const part of req) {
    size += part.length
    if (size > limit) throw new BadInput('内容超出大小限制')
    parts.push(part)
  }
  return Buffer.concat(parts)
}
function handler(local: boolean) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const json = (value: unknown, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    try {
      const host = local ? '127.0.0.1:' + port : hosted?.host || address
      const origin = (local ? 'http' : 'https') + '://' + host
      if (
        !host ||
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] === 'cross-site' && req.method !== 'GET')
      )
        return json({ error: '访问被拒绝' }, 403)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
      )
      const url = new URL(req.url || '/', origin)
      let pathname = url.pathname
      if (req.method === 'GET' && !pathname.startsWith('/api/')) {
        if (!/^\/(?:assets\/[\w.-]+|icon.svg|manifest.webmanifest)?$/.test(pathname)) return json({}, 404)
        const file = join(appDir, 'dist', pathname === '/' ? 'index.html' : pathname)
        if (!existsSync(file) || !types[extname(file)]) return json({}, 404)
        res.setHeader('Content-Type', types[extname(file)])
        return res.end(readFileSync(file))
      }
      const post = req.method === 'POST'
      if (req.method !== 'GET' && !post) return json({}, 405)
      if (post && (req.headers.origin !== origin || req.headers['x-home'] !== '1')) return json({}, 403)
      if (!local && post && pathname === '/api/link') {
        const id = pairing.exchange((await buffer(req, 120)).toString())
        res.setHeader('Set-Cookie', deviceCookie(id, hosted?.pathname))
        return json({})
      }
      const device = local
        ? undefined
        : pairing.authenticate(host, req.headers.cookie, pathname === '/api/state')
      const ceremony = /^\/api\/passkey\/(register|login)\/(options|verify)$/.exec(pathname)
      if (hosted && passkeys && post && ceremony) {
        const register = ceremony[1] === 'register'
        if (register && !device) return json({ error: '请先配对设备' }, 401)
        const owner = register ? device!.hash : undefined
        if (ceremony[2] === 'options') {
          const { options, cookie } = await passkeys.begin(owner)
          res.setHeader('Set-Cookie', cookie)
          return json(options)
        }
        await passkeys.finish(req.headers.cookie || '', await buffer(req, 32768), owner)
        if (register) changed(true)
        else res.setHeader('Set-Cookie', deviceCookie(pairing.trust(host), hosted.pathname))
        return json({})
      }
      if (!local && !device) return json({ error: '请先配对设备' }, 401)
      if (device?.cookie) res.setHeader('Set-Cookie', device.cookie)
      // The shared HTTPS host rejects query strings. Keep older LAN clients working.
      let name = url.searchParams.get('name') || ''
      const resource = /^(\/api\/(?:file|upload|delete))\/([^/]+)$/.exec(pathname)
      if (resource) {
        pathname = resource[1]
        try {
          name = decodeURIComponent(resource[2])
        } catch {
          throw new BadInput('无效的文件名')
        }
      }
      if (!post) {
        switch (pathname) {
          case '/api/state':
            return json({
              local,
              hasPasskey: passkeys?.configured(),
              status: chat.status,
              error: chat.error,
              entries: home.list(),
              messages: home.messages(),
              live: chat.live,
              step: chat.step,
            })
          case '/api/search':
            return json(home.list(url.searchParams.get('q') || ''))
          case '/api/events':
            res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
            res.write('data: connected\n\n')
            views.set(res, device?.expires ?? Infinity)
            res.once('close', () => views.delete(res))
            return
          case '/api/file': {
            const file = home.read(name)
            res.setHeader(
              'Content-Type',
              picture.test(name)
                ? types[extname(name).toLowerCase()]
                : plain.test(name)
                  ? 'text/plain; charset=utf-8'
                  : 'application/octet-stream',
            )
            if (!plain.test(name) && !picture.test(name))
              res.setHeader(
                'Content-Disposition',
                "attachment; filename*=UTF-8''" + encodeURIComponent(basename(name)),
              )
            return res.end(file)
          }
        }
      } else {
        if (pathname === '/api/search') return json(home.list((await buffer(req, 8192)).toString()))
        if (local && pathname === '/api/pair') return json(await offer())
        if (hosted && device && pathname === '/api/pair') return json(await pairing.offer(hosted.href))
        if (local && pathname === '/api/unpair') {
          pairing.revoke()
          closeLan(true)
          return json({})
        }
        if (pathname === '/api/retry') {
          void chat.connect()
          return json({})
        }
        if (pathname === '/api/stop') {
          await chat.interrupt()
          return json({})
        }
        if (pathname === '/api/upload') {
          const file = home.save(name, await buffer(req, maxFile))
          changed(true)
          return json({ name: file })
        }
        if (pathname === '/api/delete') {
          home.remove(name)
          changed(true)
          return json({})
        }
        if (pathname === '/api/send') {
          const input = JSON.parse((await buffer(req, 120000)).toString())
          const text = typeof input?.body === 'string' ? input.body.trim() : ''
          const files = input?.files
          if (
            !Array.isArray(files) ||
            files.length > 5 ||
            !files.every((f) => typeof f === 'string') ||
            (!text && !files.length)
          )
            throw new BadInput('请输入内容，最多选择五份资料')
          if (input.after !== (home.messages().at(-1)?.id ?? 0))
            throw new BadInput('对话已更新，请确认后重新发送')
          await chat.ask(text, files)
          return json({})
        }
      }
      json({}, 404)
    } catch (e) {
      if (e instanceof BadInput) return json({ error: e.message }, 400)
      console.error(e)
      json({ error: '操作失败，请检查 Home 服务' }, 500)
    }
  }
}
// Nginx forwards to this listener. On the server even loopback requests need a paired device.
const web = http.createServer(handler(!hosted))
let admin: http.Server | undefined
if (hosted) {
  // Mode 0700 under a private runtime directory. This socket is never proxied.
  admin = http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'POST' && req.url === '/pair') {
      return res.end(pairing.issuePin(hosted.href) + '\n')
    }
    if (req.method === 'POST' && req.url === '/revoke') {
      passkeys?.revoke()
      pairing.revoke()
      closeLan(true)
      return res.end('OK\n')
    }
    res.writeHead(404).end()
  })
  admin.listen(join(process.env.RUNTIME_DIRECTORY || dataDir, 'admin.sock'))
}
web.listen(port, '127.0.0.1', () => {
  console.log('Home · ' + (hosted?.href || 'http://127.0.0.1:' + port))
  const ip = !hosted && privateAddress()
  if (ip && pairing.hasDevices(ip + ':' + (port + 1))) {
    void listenLan(ip).catch(() => console.error('手机连接未恢复，请在 Mac 上重新打开「连接手机」'))
  }
  void chat.connect()
})
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    clearInterval(heartbeat)
    closeLan()
    for (const res of views.keys()) res.end()
    admin?.close()
    web.close()
    web.closeAllConnections()
    chat.stop()
    home.db.close()
  })
