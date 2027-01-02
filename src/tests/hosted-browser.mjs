// Run from src after npm run build with Playwright on NODE_PATH. No production credentials.
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:https'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'

const { chromium } = createRequire(import.meta.url)('playwright')
const dir = mkdtempSync(join(tmpdir(), 'memory-hosted-'))
const port = 14534
const admin = (action) =>
  execFileSync(
    'curl',
    ['-fsS', '--unix-socket', join(dir, 'admin.sock'), '-X', 'POST', 'http://localhost/' + action],
    { encoding: 'utf8' },
  ).trim()
writeFileSync(
  join(dir, 'codex'),
  '#!/usr/bin/env node\n' + readFileSync(new URL('./fixture.mjs', import.meta.url), 'utf8'),
  { mode: 0o700 },
)
execFileSync(
  'openssl',
  [
    'req',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-x509',
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-keyout',
    join(dir, 'key'),
    '-out',
    join(dir, 'cert'),
  ],
  { stdio: 'ignore' },
)
const server = createServer(
  { key: readFileSync(join(dir, 'key')), cert: readFileSync(join(dir, 'cert')) },
  (req, res) => {
    const proxy = request(
      {
        host: '127.0.0.1',
        port,
        method: req.method,
        headers: req.headers,
        path: req.url.replace(/^\/memory\//, '/'),
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers)
        r.pipe(res)
      },
    )
    proxy.on('error', () => res.destroy())
    res.on('close', () => proxy.destroy())
    req.pipe(proxy)
  },
)
let browser, proc
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'https://localhost:' + server.address().port + '/memory/'
  proc = spawn(process.execPath, ['--experimental-strip-types', 'server/main.ts', '--hosted'], {
    env: {
      ...process.env,
      PATH: dir + ':' + process.env.PATH,
      HOME_APP_DATA: dir,
      RUNTIME_DIRECTORY: dir,
      HOME_PORT: String(port),
      HOME_PUBLIC_URL: base,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw Error('server failed to start')
    }),
  ])
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-proxy-server'] })
  const phone = {
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    ignoreHTTPSErrors: true,
  }
  const device = await browser.newContext(phone)
  const page = await device.newPage()
  page.setDefaultTimeout(7000)
  const cdp = await device.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  const button = (target, name) => target.getByRole('button', { name, exact: true })
  const screenshot = async (name) => {
    if (process.env.SCREEN_DIR) await page.screenshot({ path: join(process.env.SCREEN_DIR, name + '.png') })
  }
  await page.goto(base)
  await page.getByLabel('配对码').waitFor()
  await screenshot('gate')
  await page.getByLabel('配对码').fill(admin('pair'))
  await button(page, '连接').click()
  await button(page, '连接设备').click()
  await screenshot('devices')
  await button(page, '生成配对码').click()
  const pin = await page.locator('.pairinfo b').innerText()
  assert.equal(await page.locator('.pairinfo strong').innerText(), base)
  assert(await page.locator('.qr').evaluate((img) => img.naturalWidth > 0))
  const second = await browser.newPage(phone)
  second.setDefaultTimeout(7000)
  await second.goto(base)
  await second.getByLabel('配对码').fill(pin)
  await button(second, '连接').click()
  await second.getByText('Codex 已连接').waitFor()
  console.log('Paired a second browser without SSH')
  await button(page, '创建通行密钥').click()
  await page.getByText(/通行密钥已设置/).waitFor()
  console.log('Passkey registered with user verification')
  await device.clearCookies()
  await page.reload()
  await button(page, '使用通行密钥登录').click()
  await page.getByText('Codex 已连接').waitFor()
  console.log('Signed in with a discoverable passkey after clearing cookies')
  const repeat = await page.evaluate(() =>
    fetch('./api/passkey/register/options', { method: 'POST', headers: { 'x-home': '1' } }).then(
      (r) => r.status,
    ),
  )
  assert.equal(repeat, 400)
  admin('revoke')
  await second.getByLabel('配对码').waitFor()
  await page.getByLabel('配对码').waitFor()
  await button(page, '使用通行密钥登录').click()
  await page.getByText(/未能验证通行密钥/).waitFor()
  assert.equal(await page.evaluate(() => fetch('./api/state').then((r) => r.status)), 401)
  console.log('Revocation invalidated both devices and the passkey')
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
  if (proc && proc.exitCode === null) {
    const stopped = once(proc, 'exit')
    proc.kill()
    await stopped
  }
  rmSync(dir, { recursive: true, force: true })
}
