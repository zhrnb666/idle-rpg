import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { advance, create } from '../game/engine.js'
import { decode, encode, MASTER, BACKUP } from '../game/storage.js'

async function shelf(page) {
  await page.getByRole('navigation').getByRole('link', { name: '存档' }).click()
}
async function createPlayer(page, name = '听松') {
  await page.goto('./')
  await page.getByRole('textbox', { name: '道号' }).fill(name)
  await page.getByRole('button', { name: '踏入仙途' }).click()
  await expect(page.locator('#player-name')).toHaveText(name)
}

test('角色进游戏后不操作也会积累修为、突破和入宗', async ({ page }) => {
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  await page.clock.install()
  await createPlayer(page)
  await expect(page.locator('#summary-realm')).toHaveText('凡人')
  await expect(page.locator('#summary-realm-label')).toHaveText('身份')
  await expect(page.locator('#summary-life')).toHaveText(/^(90 年|89 年 11 个月)$/)
  await expect(page.getByRole('progressbar')).toHaveCount(1)
  await expect(page.getByRole('progressbar', { name: '寻访仙踪' })).toBeVisible()
  await expect(page.locator('#panel-practice')).not.toContainText('综合战力')
  await page.clock.runFor(300000)
  await expect(page.locator('#summary-realm')).toHaveText(/^炼气/)
  await expect(page.getByRole('progressbar', { name: '炼丹' })).toBeHidden()
  await expect(page.getByRole('progressbar', { name: '炼器' })).toBeHidden()
  await page.clock.fastForward(2 * 3600000)
  await expect(page.locator('#identity')).toContainText(/玄霄|青云|听雨|药王|太乙|万法|星海/)
  await expect(page.getByRole('progressbar')).toHaveCount(8)
  const overview = page.getByRole('region', { name: '修行总览' })
  for (const metric of ['当前境界', '剩余寿元', '轮回次数']) {
    await expect(overview.getByText(metric, { exact: true })).toBeVisible()
  }
  await expect(overview).not.toContainText('战力')
  await page.getByRole('navigation').getByRole('link', { name: '养成' }).click()
  await expect(page.getByRole('heading', { name: '随身法器' })).toBeVisible()
  await expect(page.locator('#attributes')).not.toContainText('战力')
  await expect(page.locator('#equipment')).not.toContainText('器力')
  await expect(page.locator('#equipment article').filter({ hasNotText: '虚位以待' })).not.toHaveCount(0)
  await page.getByRole('navigation').getByRole('link', { name: '游历' }).click()
  await expect(page.locator('#full-log')).toContainText('斗法')
  await expect(page.getByRole('heading', { name: '地图与宗门' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(failures).toEqual([])
})

test('子路径安装缓存后可断网重开，并在浏览器结算一年', async ({ page, context, browserName }) => {
  await page.goto('./')
  await shelf(page)
  await expect(page.locator('#pwa-state')).toHaveText('离线资源已备妥。')
  await page.evaluate(async () => {
    if (navigator.serviceWorker.controller) return
    await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
  })
  const now = Date.now()
  const year = 365 * 86400000
  const raw = encode(create('离尘', 17, now - year))
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [MASTER, raw])
  const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json())
  expect(manifest.display).toBe('standalone')
  expect(manifest.scope).toBe('./')
  await page.close()
  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('./?断网回归=1')
  await expect(reopened.locator('#player-name')).toHaveText('离尘')
  await expect(reopened.getByRole('heading', { name: '离线修炼报告' })).toBeVisible()
  await expect(reopened.locator('#report-content')).toContainText('1年')
  await expect(reopened.locator('#report-content')).toContainText(/万|亿/)
  await expect(reopened.locator('#report-content')).not.toContainText('× 10^')
  if (browserName === 'chromium') {
    const cached = await reopened.evaluate(() => performance.getEntriesByType('resource').map(r => r.name))
    expect(cached.some(url => url.endsWith('/idle-rpg/game/worker.js'))).toBe(true)
  }
  const savedRaw = await reopened.evaluate(key => localStorage.getItem(key), MASTER)
  const saved = decode(savedRaw)
  expect(saved.peak).toBeGreaterThan(84)
  expect(saved.stats.ascensions).toBeGreaterThan(0)
  expect(saved.lives).toBeGreaterThan(0)
  await reopened.getByRole('button', { name: '收起' }).click()
  await expect(reopened.locator('#settlement')).toBeHidden()
  await shelf(reopened)
  await reopened.getByRole('button', { name: '查看本次离线报告' }).click()
  await expect(reopened.locator('#settlement')).toBeVisible()
})

test('导出、预览导入和损坏主档自动恢复均可通过界面完成', async ({ page }) => {
  await createPlayer(page, '守山')
  await shelf(page)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出道籍' }).click()
  const download = await downloadPromise
  const exported = await readFile(await download.path(), 'utf8')
  expect(decode(exported).name).toBe('守山')

  const now = Date.now()
  const importSave = advance(create('归鹤', 51, now - 300000), now)
  const contents = encode(importSave)
  await page.locator('#save-file').setInputFiles({ name: '道籍.json', mimeType: 'application/json', buffer: Buffer.from(contents) })
  await expect(page.locator('#import-summary')).toContainText('归鹤')
  await expect(page.locator('#player-name')).toHaveText('守山')
  await page.getByRole('button', { name: '采用此道籍' }).click()
  await expect(page.locator('#player-name')).toHaveText('归鹤')

  await page.route('**/idle-rpg/test-harness', route => route.fulfill({ contentType: 'text/html', body: '<title>存档测试</title>' }))
  await page.goto('./test-harness')
  await page.evaluate(([main, backup, value]) => {
    localStorage.setItem(backup, value)
    localStorage.setItem(main, '意外损坏')
  }, [MASTER, BACKUP, exported])
  await page.goto('./#archive')
  await expect(page.locator('#player-name')).toHaveText('守山')
  await expect(page.locator('#notice')).toContainText('主档受损')
})
