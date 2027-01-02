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
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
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
  const checkNarrowScreen = async () => {
    await page.setViewportSize({ width: 320, height: 568 })
    assert(
      await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('dialog, .recovery-codes')].every(
          (el) => el.scrollWidth <= el.clientWidth,
        ),
      ),
    )
    await page.setViewportSize(phone.viewport)
  }
  await page.goto(base)
  await page.getByLabel('配对码').waitFor()
  assert.equal(await button(page, '使用通行密钥登录').count(), 0)
  assert.equal(await button(page, '使用恢复码').count(), 0)
  await screenshot('pair-login')
  await page.getByLabel('配对码').fill(admin('pair'))
  await button(page, '连接').click()
  await button(page, '稍后设置').waitFor()
  await checkNarrowScreen()
  await screenshot('onboarding')
  await button(page, '稍后设置').click()
  await page.reload()
  await button(page, '连接设备').click()
  assert.equal(await button(page, '稍后设置').count(), 0)
  await button(page, '生成配对码').click()
  const pin = await page.locator('.pairinfo b').innerText()
  assert.equal(await page.locator('.pairinfo strong').innerText(), base)
  assert(await page.locator('.qr').evaluate((img) => img.naturalWidth > 0))
  const second = await browser.newPage({
    ...phone,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
  })
  second.setDefaultTimeout(7000)
  const tablet = await second.context().newCDPSession(second)
  await tablet.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await second.goto(base)
  assert.equal(await second.evaluate(() => navigator.maxTouchPoints), 5)
  await second.getByLabel('配对码').fill(pin)
  await button(second, '连接').click()
  await second.getByText('Codex 已连接').waitFor()
  await button(second, '稍后设置').click()
  console.log('Paired a second browser without SSH')
  await button(page, '关闭').click()
  await button(page, '连接设备').click()
  await button(page, '创建通行密钥').click()
  await page.getByText(/通行密钥已设置/).waitFor()
  console.log('Passkey registered with user verification')
  await button(page, '生成恢复码').click()
  await button(page, '验证并生成恢复码').click()
  await page.locator('.recovery-codes').waitFor()
  const first = await page.locator('.recovery-codes code').allTextContents()
  assert.equal(first.length, 8)
  await checkNarrowScreen()
  await button(page, '我已保存').click()
  await button(page, '连接设备').click()
  await page.getByText(/剩余 8 条/).waitFor()
  await page.getByText(/创建于/).waitFor()
  await page.getByText('iPhone · Safari').waitFor()
  await page.getByText('iPad · Safari').waitFor()
  await checkNarrowScreen()
  await screenshot('access')
  await button(page, '重新生成恢复码').click()
  await page.getByText(/立即失效/).waitFor()
  await button(page, '验证并生成恢复码').click()
  await page.locator('.recovery-codes').waitFor()
  const codes = await page.locator('.recovery-codes code').allTextContents()
  assert.equal(codes.length, 8)
  await button(page, '我已保存').click()
  assert.equal(await page.locator('.recovery-codes').count(), 0)
  await button(page, '连接设备').click()
  page.once('dialog', (dialog) => dialog.accept())
  await button(page, '断开').click()
  await button(second, '使用通行密钥登录').waitFor()
  assert.equal(await second.evaluate(() => fetch('./api/state').then((r) => r.status)), 401)
  await page.getByText(/已连接的浏览器 · 1/).waitFor()
  await button(page, '关闭').click()
  console.log('Disconnected only the selected browser, including its event stream')
  await button(second, '使用恢复码').click()
  await second.getByLabel('恢复码').fill(first[0])
  await button(second, '恢复登录').click()
  await second.getByText(/恢复码无效/).waitFor()
  await second.getByLabel('恢复码').fill(codes[0])
  await button(second, '恢复登录').click()
  await second.getByText('Codex 已连接').waitFor()
  const saved = await second.evaluate(() => fetch('./api/state').then((r) => r.json()))
  assert.equal(saved.access.recoveryRemaining, 7)
  assert(!codes.some((code) => JSON.stringify(saved).includes(code)))
  assert.equal(
    await second.evaluate(
      (code) =>
        fetch('./api/recover', { method: 'POST', headers: { 'x-home': '1' }, body: code }).then(
          (r) => r.status,
        ),
      codes[0],
    ),
    400,
  )
  console.log('Generated and replaced recovery codes, recovered once and rejected reuse')
  await device.clearCookies()
  await page.reload()
  await button(page, '使用通行密钥登录').waitFor()
  await screenshot('passkey-login')
  await button(page, '使用配对码').click()
  await page.getByLabel('配对码').waitFor()
  await button(page, '使用通行密钥登录').click()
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
  assert.equal(await button(page, '使用通行密钥登录').count(), 0)
  assert.equal(
    await page.evaluate(
      (code) =>
        fetch('./api/recover', { method: 'POST', headers: { 'x-home': '1' }, body: code }).then(
          (r) => r.status,
        ),
      codes[1],
    ),
    400,
  )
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
