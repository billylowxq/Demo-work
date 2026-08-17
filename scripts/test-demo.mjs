import { chromium } from 'playwright'

/* Resolved from this file rather than hard-coded, so the check runs from
   any clone of the repo instead of only the machine it was written on. */
const FILE = new URL('../the-honest-app-demo.html', import.meta.url).href
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
// Skip the first-run welcome/category gate for tests that are not about it.
await ctx.addInitScript(() => {
  // Seed once only. addInitScript runs before EVERY document load, so an
  // unconditional write would wipe state the test just created.
  if (!window.localStorage.getItem('honest-app:v1')) {
    window.localStorage.setItem('honest-app:v1', JSON.stringify({ onboarded: true, category: 'fnb', currentUserId: 'u5' }))
  }
})

const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const check = (n, ok, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  — ' + extra : ''}`)

await page.goto(FILE, { waitUntil: 'load' })
await page.waitForTimeout(1200)

check('app mounted', (await page.locator('.shell').count()) > 0)
check('venues rendered', (await page.locator('a[href^="#/place/"]').count()) > 0, `${await page.locator('a[href^="#/place/"]').count()} rows`)
check('tailwind css applied', await page.evaluate(() => getComputedStyle(document.querySelector('.shell')).maxWidth === '480px'))
check('hero drawn', (await page.locator('svg').count()) > 3)

// navigate to a venue
await page.locator('a[href^="#/place/"]').first().click()
await page.waitForTimeout(700)
check('venue page opens', (await page.locator('text=Honest').count()) > 0)
check('reviews render', (await page.locator('article').count()) > 0, `${await page.locator('article').count()} reviews`)
await page.screenshot({ path: '/tmp/demo-place.png', fullPage: false })

// write flow
await page.locator('a[href^="#/write/"]').first().click()
await page.waitForTimeout(600)
await page.fill('textarea', 'Went on a Tuesday around 8am, no queue at all. Roti canai was RM2 and still crispy at the edges. Teh tarik too sweet for me but standard here. Uncle at the counter was quick.')
await page.waitForTimeout(600)
check('audit gate live', (await page.locator('text=Audit gate').count()) > 0)
const pub = page.locator('button', { hasText: 'Publish review' })
check('good review publishable', (await pub.count()) > 0)
await page.screenshot({ path: '/tmp/demo-write.png', fullPage: false })

// tabs
for (const [href, marker] of [
  ['#/leaderboard', 'Leaderboard'],
  ['#/profile', 'Your profile'],
  ['#/admin', 'Restricted area'],
]) {
  await page.goto(FILE + href, { waitUntil: 'load' })
  await page.waitForTimeout(900)
  check(`${marker} renders`, (await page.locator(`text=${marker}`).count()) > 0)
}

// swipe deck still works offline
await page.goto(FILE, { waitUntil: 'load' })
await page.waitForTimeout(1000)
const w0 = await page.evaluate(() => Math.round(document.querySelectorAll('[aria-label^="Go to card"]')[0].getBoundingClientRect().width))
const dotBox = await page.locator('[aria-label="Go to card 1"]').boundingBox()
const deckY = dotBox.y - 55
await page.mouse.move(300, deckY)
await page.mouse.down()
for (let i = 1; i <= 22; i++) { await page.mouse.move(300 - i * 8, deckY); await page.waitForTimeout(8) }
await page.mouse.up()
await page.waitForTimeout(500)
// After the swipe, card 2's dot should be the wide/active one and
// card 1's the narrow one. Comparing before-vs-after on the same dot
// is what the earlier version got wrong.
const widths = await page.evaluate(() =>
  [...document.querySelectorAll('[aria-label^="Go to card"]')].map((d) =>
    Math.round(d.getBoundingClientRect().width)
  )
)
check('swipe works in demo file', widths[1] > widths[0], `before dot1=${w0}px → after [${widths.join(', ')}]`)
await page.screenshot({ path: '/tmp/demo-home.png', fullPage: false })

// The console itself, from an account that actually has the rights.
await page.evaluate(() => {
  const s = JSON.parse(window.localStorage.getItem('honest-app:v1') ?? '{}')
  s.currentUserId = 'admin'
  window.localStorage.setItem('honest-app:v1', JSON.stringify(s))
})
// A hash-only navigation does not reload the document, so the store would
// keep the identity it booted with. Reload to pick the new one up.
await page.goto(FILE + '#/admin', { waitUntil: 'load' })
await page.reload({ waitUntil: 'load' })
await page.waitForTimeout(1200)
check('console opens for an admin', (await page.locator('text=Audit log').count()) > 0)
check('console shows the queue count', (await page.locator('text=Overview').count()) > 0)

/* ---- the same file, opened on a desktop ----
   The demo is the artefact people are actually sent, so the desktop
   layout has to survive the esbuild bundle too, not just the Next build. */
const wide = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await wide.addInitScript(() => {
  if (!window.localStorage.getItem('honest-app:v1')) {
    window.localStorage.setItem('honest-app:v1', JSON.stringify({ onboarded: true, category: 'fnb', currentUserId: 'u5' }))
  }
})
const big = await wide.newPage()
big.on('pageerror', (e) => errors.push(String(e)))
big.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await big.goto(FILE, { waitUntil: 'load' })
await big.waitForTimeout(1200)

check('desktop: side rail visible', await big.evaluate(() => {
  const r = document.querySelector('.rail')
  return Boolean(r) && getComputedStyle(r).display !== 'none'
}))
check('desktop: bottom tab bar hidden', await big.evaluate(() => {
  // The rail contains a <nav> too, so target the fixed bottom bar.
  const n = document.querySelector('nav.fixed')
  return Boolean(n) && getComputedStyle(n).display === 'none'
}))
check('desktop: shell fills the frame', await big.evaluate(() => {
  const s = document.querySelector('.shell')
  return s.getBoundingClientRect().width > 900
}))
await big.screenshot({ path: '/tmp/demo-desktop.png', fullPage: false })

console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
await browser.close()
