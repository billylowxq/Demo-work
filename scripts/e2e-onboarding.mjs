import { chromium } from 'playwright'

const BASE = 'http://localhost:3100'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
// No storage seeding here — this run is specifically the first-run flow.
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const check = (n, ok, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  — ' + extra : ''}`)

// ---------- welcome ----------
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(1600) // let the intro sequence finish

check('welcome shown on first run', (await page.locator('text=Get started').count()) > 0)
check('wordmark rendered', (await page.locator('text=Honest').count()) > 0)
check('app content is gated', (await page.locator('text=Where to eat').count()) === 0)
check('bottom nav hidden during onboarding', (await page.locator('text=Discover').count()) === 0)
await page.screenshot({ path: '/tmp/shot-welcome.png' })

// ---------- categories ----------
await page.locator('button', { hasText: 'Get started' }).click()
await page.waitForTimeout(900)

check('category screen shown', (await page.locator('text=What are you looking for').count()) > 0)
check('F&B present', (await page.locator('text=Food & Beverage').count()) > 0)
check('Services present', (await page.locator('text=Services').count()) > 0)
check('Products present', (await page.locator('text=Products').count()) > 0)
check('two coming-soon badges', (await page.locator('text=Coming soon').count()) === 2, `${await page.locator('text=Coming soon').count()}`)
await page.screenshot({ path: '/tmp/shot-categories.png' })

// unavailable category must not let you through
await page.locator('button', { hasText: 'Services' }).click()
await page.waitForTimeout(500)
check('Services does not proceed', (await page.locator('text=What are you looking for').count()) > 0)
check('Services explains why', (await page.locator('text=Not open yet').count()) > 0)

// F&B proceeds
await page.locator('button', { hasText: 'Food & Beverage' }).click()
await page.waitForTimeout(900)
check('F&B enters the app', (await page.locator('text=Where to eat').count()) > 0)
check('bottom nav back', (await page.locator('text=Discover').count()) > 0)

// ---------- persistence ----------
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
check('onboarding not repeated on reload', (await page.locator('text=Get started').count()) === 0)

// ---------- map with geotag ----------
await page.goto(`${BASE}/place/p1`, { waitUntil: 'networkidle' })
await page.waitForTimeout(5200) // allow the tile timeout to resolve either way

check('location section present', (await page.locator('text=Where it is').count()) > 0)
check('coordinates shown', (await page.locator('text=/3\\.\\d{4}/').count()) > 0)
check('Google Maps link', (await page.locator('a[href*="google.com/maps"]').count()) > 0)
check('OSM link', (await page.locator('a[href*="openstreetmap.org"]').count()) > 0)

const mapState = await page.evaluate(() => ({
  leaflet: !!document.querySelector('.leaflet-container'),
  fallback: !!document.querySelector('svg [d^="M0 "]'),
  offlineBadge: !!document.body.innerText.includes('offline map'),
}))
check(
  'map renders (live tiles or paper fallback)',
  mapState.leaflet || mapState.offlineBadge,
  mapState.offlineBadge ? 'offline fallback (sandbox has no tile access)' : 'live leaflet'
)
await page.screenshot({ path: '/tmp/shot-geotag.png', fullPage: false })

// map view on discover
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
await page.locator('button', { hasText: 'Map' }).first().click()
await page.waitForTimeout(5200)
check('discover map view renders', (await page.locator('text=/Tap a pin|Tap the card/').count()) > 0)
await page.screenshot({ path: '/tmp/shot-mapview.png', fullPage: false })

console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
await browser.close()
