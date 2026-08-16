import { chromium } from 'playwright'

const BASE = 'http://localhost:3100'
const shots = [
  ['discover', '/'],
  ['place', '/place/p1'],
  ['write', '/write/p2'],
  ['leaderboard', '/leaderboard'],
  ['profile', '/profile'],
  ['admin', '/admin'],
]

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
    window.localStorage.setItem('honest-app:v1', JSON.stringify({ onboarded: true, category: 'fnb' }))
  }
})

const page = await ctx.newPage()

const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))

for (const [name, path] of shots) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)

  if (name === 'write') {
    // Type a deliberately AI-flavoured review to exercise the live gate.
    await page.fill(
      'textarea',
      'Nestled in the heart of Kuala Lumpur, this establishment is a true gem that offers a culinary journey unlike any other. Every dish is meticulously crafted and presents a symphony of flavors that will tantalize your taste buds.'
    )
    await page.waitForTimeout(700)
  }

  await page.screenshot({ path: `/tmp/shot-${name}.png`, fullPage: name !== 'discover' })
  console.log('shot', name)
}

console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors')
await browser.close()
