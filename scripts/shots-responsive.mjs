import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

/* Screenshots every screen at every breakpoint that matters, so a desktop
   change cannot quietly wreck the phone layout. */

const BASE = process.env.BASE ?? 'http://localhost:3100'
const OUT = '/tmp/shots'
mkdirSync(OUT, { recursive: true })

const WIDTHS = [
  ['desktop', 1440, 900],
  ['laptop', 1280, 800],
  ['break', 1024, 768],
  ['tablet', 820, 1100],
  ['phone', 390, 844],
]

const PAGES = [
  ['discover', '/'],
  ['place', '/place/p1'],
  ['write', '/write/p2'],
  ['leaderboard', '/leaderboard'],
  ['profile', '/profile'],
  ['admin', '/admin'],
  ['auth', '/auth'],
]

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const errors = []

for (const [tag, width, height] of WIDTHS) {
  const phone = width < 700
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: phone,
    hasTouch: phone,
  })
  await ctx.addInitScript(() => {
    if (!window.localStorage.getItem('honest-app:v1')) {
      window.localStorage.setItem('honest-app:v1', JSON.stringify({ onboarded: true, category: 'fnb', currentUserId: 'u5' }))
    }
  })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`${tag}: ${String(e)}`))

  for (const [name, path] of PAGES) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    if (name === 'write') {
      await page.fill(
        'textarea',
        'Went at 8pm on a Tuesday, waited about 15 minutes for a table. Ordered the char kuey teow at RM12 and the iced kopi. Wok hei was there, prawns were fresh, and they do not skimp on the cockles.'
      )
      await page.waitForTimeout(500)
    }
    await page.screenshot({ path: `${OUT}/${tag}-${name}.png`, fullPage: false })
  }

  // The first-run screens live behind the gate, so clear it deliberately.
  const fresh = await ctx.newPage()
  await fresh.addInitScript(() => window.localStorage.clear())
  await fresh.goto(BASE + '/', { waitUntil: 'networkidle' })
  await fresh.evaluate(() => window.localStorage.clear())
  await fresh.reload({ waitUntil: 'networkidle' })
  await fresh.waitForTimeout(1800)
  await fresh.screenshot({ path: `${OUT}/${tag}-welcome.png` })
  const btn = fresh.locator('button', { hasText: 'Get started' })
  if (await btn.count()) {
    await btn.first().click()
    await fresh.waitForTimeout(900)
    await fresh.screenshot({ path: `${OUT}/${tag}-categories.png` })
  }

  await ctx.close()
  console.log('done', tag)
}

console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors')
await browser.close()
