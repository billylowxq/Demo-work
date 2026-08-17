import { chromium } from 'playwright'

const BASE = 'http://localhost:3100'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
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

const check = (name, cond, extra = '') =>
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`)

// --- baseline credibility -------------------------------------------------
await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
const before = Number((await page.locator('text=credibility').locator('xpath=preceding-sibling::p[1]').first().innerText()).replace(/,/g, ''))
check('profile shows credibility', Number.isFinite(before), `= ${before}`)

// --- reject path: AI text cannot be submitted ----------------------------
await page.goto(`${BASE}/write/p23`, { waitUntil: 'networkidle' })
await page.fill('textarea', 'Nestled in the heart of the city, this is a true gem offering a culinary journey. Every dish is meticulously crafted into a symphony of flavors that will tantalize your taste buds.')
await page.waitForTimeout(600)
const rejectBtn = page.locator('button', { hasText: 'Cannot submit as written' })
check('AI-style text blocks submission', await rejectBtn.count() > 0)
check('submit button disabled', await rejectBtn.first().isDisabled())

// --- pass path: specific review publishes --------------------------------
await page.fill('textarea', 'Went here Monday around 8am before catching a train. Ordered the nasi lemak set at RM18 and a kopi o. Rice was decent for a station cafe, sambal a bit sweet. Waited maybe 6 minutes. The staff were quick which is what you want when you have a train to catch.')
await page.waitForTimeout(600)
const publishBtn = page.locator('button', { hasText: 'Publish review' })
check('specific review is publishable', await publishBtn.count() > 0)
await publishBtn.first().click()
await page.waitForTimeout(700)
check('published confirmation shown', await page.locator('text=Published').count() > 0)
check('credibility award shown', await page.locator('text=/\\+10 credibility/').count() > 0)

// --- points actually landed ----------------------------------------------
await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
const after = Number((await page.locator('text=credibility').locator('xpath=preceding-sibling::p[1]').first().innerText()).replace(/,/g, ''))
check('credibility increased', after > before, `${before} → ${after}`)

// --- duplicate guard ------------------------------------------------------
await page.goto(`${BASE}/place/p23`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
check('one review per venue enforced', await page.locator('text=already reviewed this venue').count() > 0)

// --- voting ---------------------------------------------------------------
await page.goto(`${BASE}/place/p1`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
const upBtn = page.locator('article button').first()
const upBefore = Number((await upBtn.innerText()).replace(/\D/g, ''))
await upBtn.click()
await page.waitForTimeout(400)
const upAfter = Number((await page.locator('article button').first().innerText()).replace(/\D/g, ''))
check('upvote registers', upAfter === upBefore + 1, `${upBefore} → ${upAfter}`)

// --- self-vote blocked ----------------------------------------------------
await page.goto(`${BASE}/place/p23`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
check('cannot vote on own review', await page.locator('text=You wrote this').count() > 0)

// --- admin queue ----------------------------------------------------------
// The console is admin-only now, so a normal account must be refused and
// the queue checked from an account that actually has the rights.
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
check('console refuses a normal account', await page.locator('text=is not an administrator').count() > 0)

await page.evaluate(() => {
  const s = JSON.parse(window.localStorage.getItem('honest-app:v1') ?? '{}')
  s.currentUserId = 'admin'
  window.localStorage.setItem('honest-app:v1', JSON.stringify(s))
})
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
await page.locator('button', { hasText: 'Queue' }).first().click()
await page.waitForTimeout(400)
check('moderation queue populated', await page.locator('text=Publish').count() > 0)

// --- newcomer cannot downvote --------------------------------------------
await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
await page.selectOption('select', 'u9') // HungryIntern, 28 pts = Newcomer
await page.waitForTimeout(400)
await page.goto(`${BASE}/place/p1`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
check('newcomer downvote gated', await page.locator('text=Regular tier unlocks downvotes').count() > 0)

console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
await browser.close()
