import { chromium } from 'playwright'

/* Desktop-layout regression net.

   The phone build is covered by e2e.mjs / e2e-swipe.mjs. This one asserts
   the things that only exist above 1024px — the side rail replacing the
   tab bar, the two-pane discover, the composer's live gate sitting beside
   the textarea — plus the one thing most likely to break silently: the
   phone layout coming back intact below the breakpoint. */

const BASE = 'http://localhost:3100'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const errors = []
const check = (n, ok, extra = '') =>
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  — ' + extra : ''}`)

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  await ctx.addInitScript(() => {
    if (!window.localStorage.getItem('honest-app:v1')) {
      window.localStorage.setItem('honest-app:v1', JSON.stringify({ onboarded: true, category: 'fnb', currentUserId: 'u5' }))
    }
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${width}px: ${e}`))
  page.on('console', (m) => {
    // Tile fetches fail in a sandbox with no outbound network; the drawn
    // fallback is the tested behaviour, so those are not failures.
    if (m.type() === 'error' && !/TUNNEL|tile|ERR_/.test(m.text())) errors.push(`${width}px: ${m.text()}`)
  })
  return { ctx, page }
}

/* The toggle exists in the DOM at every width and is hidden with CSS, so
   count() would always be 1 — visibility is the thing being asserted. */
const toggleVisible = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('button')].some(
      (b) => b.textContent.trim().toLowerCase() === 'map' && b.getBoundingClientRect().width > 0
    )
  )

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    return Boolean(el) && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0
  }, sel)

// ---------------------------------------------------------------- 1440px
{
  const { ctx, page } = await open(1440, 900)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  check('rail is visible', await visible(page, '.rail'))
  check('bottom tab bar is gone', !(await visible(page, 'nav.fixed')))
  check('rail shows credibility', (await page.locator('.rail >> text=credibility').count()) > 0)

  // Logo + Discover + Leaderboard + Profile. Moderation is deliberately
  // absent: this session is not an admin, and a tab that only ever answers
  // "permission denied" is not navigation.
  const railLinks = await page.locator('.rail a').count()
  check('rail carries every destination a normal account has', railLinks === 4, `${railLinks} links`)
  check('the console is not advertised to non-admins',
    (await page.locator('.rail a[href="/admin"]').count()) === 0)

  // Both panes at once — no list/map toggle above 1280.
  check('venue list is shown', (await page.locator('a[href^="/place/"]').count()) > 3)
  check('map is shown beside it', await visible(page, '.map-shell'))
  const [listBox, mapBox] = await Promise.all([
    page.locator('ul a[href^="/place/"]').first().boundingBox(),
    page.locator('.map-shell').first().boundingBox(),
  ])
  check('map sits to the right of the list', mapBox.x > listBox.x + listBox.width - 1,
    `list ends ${Math.round(listBox.x + listBox.width)}px, map starts ${Math.round(mapBox.x)}px`)
  check('list/map toggle is hidden', !(await toggleVisible(page)))

  /* Hovering a row re-flags the active pin. Leaflet must not re-fit its
     viewport for that, or the map lurches under the cursor as you read
     down the list. Measured in document space because Playwright scrolls
     an element into view before hovering it. */
  const mapTop = () =>
    page.evaluate(() => document.querySelector('.map-shell').getBoundingClientRect().top + window.scrollY)
  const before = await mapTop()
  await page.locator('ul a[href^="/place/"]').nth(3).hover()
  await page.waitForTimeout(400)
  const after = await mapTop()
  check('hover does not shift the map', Math.abs(before - after) < 2, `${Math.round(before)} → ${Math.round(after)}`)

  // Rail navigation.
  await page.locator('.rail a[href="/leaderboard"]').click()
  await page.waitForTimeout(700)
  check('rail navigates', page.url().endsWith('/leaderboard'))
  check('tier table is open by default', (await page.locator('text=Honest Elite').count()) > 0)

  // Composer: gate beside the textarea, not under it.
  await page.goto(BASE + '/write/p2', { waitUntil: 'networkidle' })
  await page.fill('textarea', 'Went at 8pm on a Tuesday, waited 15 minutes. Char kuey teow at RM12, wok hei was there.')
  await page.waitForTimeout(700)
  const ta = await page.locator('textarea').boundingBox()
  const gate = await page.locator('text=Audit gate').first().boundingBox()
  check('live gate sits beside the composer', gate.x > ta.x + ta.width - 1,
    `textarea ends ${Math.round(ta.x + ta.width)}px, gate starts ${Math.round(gate.x)}px`)

  await ctx.close()
}

// ---------------------------------------------------------------- 1100px
{
  const { ctx, page } = await open(1100, 900)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('1100px keeps the rail', await visible(page, '.rail'))
  check('1100px brings the list/map toggle back', await toggleVisible(page))
  await ctx.close()
}

// ----------------------------------------------------------------- 390px
{
  const { ctx, page } = await open(390, 844)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('phone hides the rail', !(await visible(page, '.rail')))
  check('phone keeps the tab bar', await visible(page, 'nav.fixed'))
  const shell = await page.evaluate(() =>
    Math.round(document.querySelector('.shell').getBoundingClientRect().width)
  )
  check('phone column is unchanged', shell <= 480, `${shell}px`)
  await ctx.close()
}

console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
await browser.close()
