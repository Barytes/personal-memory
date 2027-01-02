// Optional browser check. Supply Playwright using NODE_PATH or install it locally.
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
const { chromium } = createRequire(import.meta.url)('playwright')
const dir = mkdtempSync(join(tmpdir(), 'memory-browser-'))
const base = 'http://127.0.0.1:14317'
writeFileSync(
  join(dir, 'codex'),
  '#!/usr/bin/env node\n' + readFileSync(new URL('./fixture.mjs', import.meta.url), 'utf8'),
  { mode: 0o700 },
)
const start = () =>
  spawn(process.execPath, ['--experimental-strip-types', 'server/main.ts'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PATH: dir + ':' + process.env.PATH, HOME_APP_DATA: dir, HOME_PORT: '14317' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
let proc = start()
async function waitForServer() {
  await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw new Error('Cannot start server')
    }),
  ])
}
async function stop() {
  if (proc.exitCode === null && proc.signalCode === null) {
    const done = once(proc, 'exit')
    proc.kill()
    await done
  }
}
const options = { executablePath: process.env.CHROME_PATH, args: ['--no-proxy-server'] }
const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  ignoreHTTPSErrors: true,
}
const openPhone = async () => {
  const ctx = await chromium.launchPersistentContext(join(dir, 'phone-profile'), { ...options, ...phone })
  ctx.setDefaultTimeout(6500)
  return ctx
}
let browser, profile
try {
  await waitForServer()
  browser = await chromium.launch(options)
  const desktop = await browser.newPage({ viewport: { width: 1360, height: 860 } })
  profile = await openPhone()
  let mobile = profile.pages()[0]
  for (const page of [desktop, mobile]) {
    page.setDefaultTimeout(5500)
    page.on('pageerror', (e) => console.log('browser', e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('console', m.text().slice(0, 120))
    })
  }
  await desktop.goto(base)
  await desktop.getByText('Codex 已连接').waitFor()
  const shot = async (page, name) => {
    if (process.env.SCREEN_DIR) await page.screenshot({ path: join(process.env.SCREEN_DIR, name + '.png') })
  }
  await shot(desktop, 'desktop')
  await desktop.getByRole('button', { name: '连接手机' }).click()
  const pair = desktop.locator('.pairinfo')
  const url = await pair.locator('strong').textContent()
  const pin = await pair.locator('b').textContent()
  await mobile.goto(url)
  await mobile.getByLabel('配对码').fill(pin)
  await mobile.getByRole('button', { name: '连接', exact: true }).click()
  await mobile.getByText('Codex 已连接').waitFor()
  await shot(mobile, 'mobile')
  await desktop.getByLabel('关闭', { exact: true }).click()
  await mobile.getByLabel('打开导航').click()
  await mobile.getByText('随手记', { exact: true }).click()
  await mobile.locator('dialog textarea').fill('我下周只有周六有空。')
  await mobile.getByText('保存记忆').click()
  await desktop.getByText('我下周只有周六有空。', { exact: true }).click()
  await desktop.getByText('在对话中引用').click()
  await desktop.getByLabel('给 Codex 发消息').fill('帮我规划一周')
  await desktop.getByLabel('发送', { exact: true }).click()
  await mobile.getByText(/测试回复 · 帮我规划/).waitFor()
  await mobile.reload()
  await mobile.getByText(/测试回复 · 帮我规划/).waitFor()
  assert.equal(await mobile.locator('article.assistant').count(), 1)
  await shot(mobile, 'thread')
  await desktop.getByLabel('给 Codex 发消息').fill('表格测试')
  await desktop.getByLabel('发送', { exact: true }).click()
  await mobile.locator('article.assistant:last-child table').waitFor()
  await mobile.locator('input[type=checkbox]:checked').waitFor()
  for (const page of [desktop, mobile]) {
    assert.equal(await page.locator('th').count(), 5)
    assert.equal(await page.locator('tbody tr').count(), 2)
    assert.equal(await page.locator('td strong').textContent(), '散步')
    assert.equal(
      await page
        .locator('td')
        .nth(2)
        .evaluate((e) => getComputedStyle(e).textAlign),
      'right',
    )
    assert(await page.locator('.scroll').evaluate((el) => el.scrollWidth === el.clientWidth))
  }
  assert(await mobile.locator('.table-scroll').evaluate((el) => el.scrollWidth > el.clientWidth))
  await shot(mobile, 'table')
  const cookie = (await profile.cookies()).find((c) => c.name === '__Host-home')
  assert(
    cookie?.expires > Date.now() / 1000 && cookie.httpOnly && cookie.secure && cookie.sameSite === 'Strict',
  )
  await profile.close()
  profile = await openPhone()
  mobile = profile.pages()[0]
  await mobile.goto(url + '/#already-consumed-key')
  await mobile.locator('table').waitFor()
  await profile.close()
  await stop()
  proc = start()
  await waitForServer()
  await desktop.reload()
  await desktop.getByText('Codex 已连接').waitFor()
  profile = await openPhone()
  mobile = profile.pages()[0]
  await mobile.goto(url)
  await mobile.locator('table').waitFor()
  const other = await browser.newPage(phone)
  await other.goto(url)
  await other.getByLabel('配对码').waitFor({ timeout: 5000 })
  await other.close()
  console.log('GFM tables, mobile scroll, full browser restart, server restart, new browser OK')
  await desktop.getByRole('button', { name: '连接手机' }).click()
  await desktop.getByRole('button', { name: '断开所有手机', exact: true }).click()
  await desktop.locator('dialog').waitFor({ state: 'hidden' })
  await desktop.getByRole('button', { name: '连接手机' }).click()
  await desktop.locator('.pairinfo').waitFor()
  await mobile.reload()
  await mobile.getByLabel('配对码').waitFor()
  console.log('Pair, memory, cross-device chat, refresh, revocation OK')
} finally {
  if (profile) await profile.close()
  if (browser) await browser.close()
  await stop()
  rmSync(dir, { recursive: true, force: true })
}
