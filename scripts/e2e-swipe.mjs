import { chromium } from 'playwright'

const BASE = 'http://localhost:3100'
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

// Instrument frame intervals + long tasks around a gesture.
async function startProbe() {
  await page.evaluate(() => {
    window.__frames = []
    window.__long = 0
    window.__stop = false
    try {
      window.__obs = new PerformanceObserver((l) => {
        window.__long += l.getEntries().length
      })
      window.__obs.observe({ entryTypes: ['longtask'] })
    } catch {}
    let last = performance.now()
    const tick = (t) => {
      window.__frames.push(t - last)
      last = t
      if (!window.__stop) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}
async function readProbe() {
  return page.evaluate(() => {
    window.__stop = true
    window.__obs?.disconnect()
    const f = window.__frames.slice(3)
    const sorted = [...f].sort((a, b) => a - b)
    return {
      count: f.length,
      median: sorted[Math.floor(sorted.length / 2)] ?? 0,
      p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      worst: sorted[sorted.length - 1] ?? 0,
      long: window.__long,
    }
  })
}

/** Human-ish drag: many small steps so pointermove fires per frame. */
async function drag(x, y, dx, steps = 26) {
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x + (dx * i) / steps, y)
    await page.waitForTimeout(8)
  }
  await page.mouse.up()
  await page.waitForTimeout(450)
}

// ---------- stat deck ----------
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)

const dotWidth = async (i) =>
  page.evaluate((idx) => {
    const dots = document.querySelectorAll('[aria-label^="Go to card"]')
    return dots[idx] ? Math.round(dots[idx].getBoundingClientRect().width) : -1
  }, i)

check('stat deck rendered', (await dotWidth(0)) > 0, `${await dotWidth(0)}px active dot`)
check('deck starts on card 1', (await dotWidth(0)) > (await dotWidth(1)))

const deck = await page.locator('[aria-label="Go to card 1"]').boundingBox()
await startProbe()
await drag(300, deck.y - 60, -170)
const swipeProbe = await readProbe()

check('swipe advanced the deck', (await dotWidth(1)) > (await dotWidth(0)), `dot2=${await dotWidth(1)}px`)

await drag(120, deck.y - 60, 170)
check('swipe back returned to card 1', (await dotWidth(0)) > (await dotWidth(1)))

console.log(
  `      frames=${swipeProbe.count} median=${swipeProbe.median.toFixed(1)}ms p95=${swipeProbe.p95.toFixed(1)}ms worst=${swipeProbe.worst.toFixed(1)}ms longtasks=${swipeProbe.long}`
)
check('no long tasks during swipe', swipeProbe.long === 0)
check('p95 frame within 60fps budget', swipeProbe.p95 <= 20, `${swipeProbe.p95.toFixed(1)}ms (16.7ms target)`)

// ---------- swipe to vote ----------
await page.goto(`${BASE}/place/p1`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)

// The geotag map sits above the reviews now, so the first card can be
// below the fold — scroll it in before computing drag coordinates.
await page.locator('article').first().scrollIntoViewIfNeeded()
await page.waitForTimeout(400)
const upBefore = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
const card = await page.locator('article').first().boundingBox()

await startProbe()
await drag(card.x + 60, card.y + 40, 120)
const voteProbe = await readProbe()

const upAfter = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
check('swipe right upvotes', upAfter === upBefore + 1, `${upBefore} → ${upAfter}`)
console.log(
  `      frames=${voteProbe.count} median=${voteProbe.median.toFixed(1)}ms p95=${voteProbe.p95.toFixed(1)}ms longtasks=${voteProbe.long}`
)
check('no long tasks during vote swipe', voteProbe.long === 0)

// short swipe below threshold must NOT vote
const before2 = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
await drag(card.x + 60, card.y + 40, 30)
const after2 = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
check('short swipe does not vote', after2 === before2, `${before2} → ${after2}`)

// vertical drag must scroll, not vote
const before3 = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
await page.mouse.move(card.x + 60, card.y + 40)
await page.mouse.down()
for (let i = 1; i <= 12; i++) {
  await page.mouse.move(card.x + 60, card.y + 40 - i * 10)
  await page.waitForTimeout(8)
}
await page.mouse.up()
await page.waitForTimeout(300)
const after3 = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
check('vertical drag does not vote', after3 === before3)

console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
await browser.close()
