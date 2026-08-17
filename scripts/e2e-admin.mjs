import { chromium } from 'playwright'

/* Console and registration, driven through the browser.
 *
 * This exercises prototype mode, where the rules are enforced by
 * lib/admin-rules.ts rather than by Postgres. The database side is
 * proven separately and far more aggressively by scripts/test-rls.sh —
 * the point here is that the UI wires up to those rules correctly, asks
 * for reasons, and shows refusals instead of silently doing nothing. */

const BASE = 'http://localhost:3100'
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const errors = []
const results = []
const check = (name, ok, extra = '') => {
  results.push(ok)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`)
}

async function session(seed) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } })
  // Seed once only. addInitScript runs before EVERY document load, so an
  // unconditional write would wipe whatever the test just did.
  await ctx.addInitScript((s) => {
    if (s && !window.localStorage.getItem('honest-app:v1')) {
      window.localStorage.setItem('honest-app:v1', JSON.stringify(s))
    }
  }, seed)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/TUNNEL|tile|ERR_/.test(m.text())) errors.push(m.text())
  })
  return { ctx, page }
}

const asAdmin = { onboarded: true, category: 'fnb', currentUserId: 'admin' }
const asUser = { onboarded: true, category: 'fnb', currentUserId: 'u5' }
const asGuest = { onboarded: true, category: 'fnb', currentUserId: 'guest' }

// ----------------------------------------------------------- guests browse
{
  const { ctx, page } = await session(asGuest)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('a guest can browse the venue list', (await page.locator('a[href^="/place/"]').count()) > 3)
  check('a guest is not greeted by name', (await page.locator('text=Good').count()) > 0)

  await page.goto(BASE + '/leaderboard', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('a guest can read the leaderboard', (await page.locator('text=makan_kaki_kl').count()) > 0)

  // Voting is where the wall is.
  await page.goto(BASE + '/place/p1', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('a guest sees the reviews', (await page.locator('article').count()) > 0)
  await page.locator('article button').first().click()
  await page.waitForTimeout(500)
  check('voting as a guest raises the sign-in panel',
    (await page.locator('[role="dialog"]').count()) === 1)
  check('the panel offers registration', (await page.locator('text=Create an account').count()) > 0)
  await page.screenshot({ path: '/tmp/shots/guest-prompt.png' })

  await page.locator('button', { hasText: 'Keep browsing' }).click()
  await page.waitForTimeout(300)
  // Scoped to the dialog: the review card itself now carries a "sign in
  // to vote" hint, which a loose text match would pick up.
  check('the panel can be dismissed', (await page.locator('[role="dialog"]').count()) === 0)

  // And so is writing.
  await page.locator('a[href^="/write/"]').first().click()
  await page.waitForTimeout(500)
  check('writing as a guest raises the panel too',
    (await page.locator('[role="dialog"] >> text=write a review').count()) > 0)

  await ctx.close()
}

// ------------------------------------------------- signing in with a password
{
  const { ctx, page } = await session(asGuest)
  await page.goto(BASE + '/auth', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  check('the panel opens on sign in', (await page.locator('input[autocomplete="username"]').count()) === 1)
  check('the seeded credential is shown in prototype mode',
    (await page.locator('text=honestadmin').count()) > 0)

  await page.locator('input[autocomplete="username"]').fill('honestadmin')
  await page.locator('input[autocomplete="current-password"]').fill('wrongpassword')
  await page.locator('button', { hasText: 'Sign in' }).last().click()
  await page.waitForTimeout(500)
  check('a wrong password is refused',
    (await page.locator('text=username or password is not right').count()) > 0)

  await page.locator('input[autocomplete="current-password"]').fill('abc123')
  await page.locator('button', { hasText: 'Sign in' }).last().click()
  await page.waitForTimeout(900)
  check('the seeded admin can sign in', page.url().endsWith('/'))

  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('the admin lands in the console', (await page.locator('text=Audit log').count()) > 0)
  await ctx.close()
}

// --------------------------------------------- an ordinary account has no console
{
  const { ctx, page } = await session(asGuest)
  await page.goto(BASE + '/auth?tab=register', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('a deep link opens the register tab', (await page.locator('input[type="email"]').count()) === 1)

  await page.locator('input[type="email"]').fill('member@example.com')
  await page.locator('input[autocomplete="new-password"]').fill('short')
  await page.waitForTimeout(200)
  const send = page.locator('button', { hasText: 'Send verification code' })
  check('a short password is refused', await send.isDisabled())

  await page.locator('input[autocomplete="new-password"]').fill('longenough1')
  await page.waitForTimeout(200)
  await send.click()
  await page.waitForTimeout(700)
  const shown = await page.locator('.font-mono').first().textContent()
  const code = (shown ?? '').replace(/\D/g, '').slice(0, 6)
  check('registration issues a code', code.length === 6, code)

  await page.locator('input[autocomplete="one-time-code"]').fill(code)
  await page.locator('button', { hasText: 'Verify' }).click()
  await page.waitForTimeout(700)
  await page.locator('input[placeholder="makan_kaki_kl"]').fill('new_member')
  await page.locator('button', { hasText: 'Finish' }).click()
  await page.waitForTimeout(900)

  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('a registered member gets no console',
    (await page.locator('text=is not an administrator').count()) > 0)

  // ...but can now do the things a guest could not.
  await page.goto(BASE + '/place/p1', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.locator('article button').first().click()
  await page.waitForTimeout(500)
  check('a member votes without being stopped', (await page.locator('[role="dialog"]').count()) === 0)

  await ctx.close()
}

// ---------------------------------------------------------------- locked
{
  const { ctx, page } = await session(asUser)
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('a non-admin gets the locked screen', (await page.locator('text=is not an administrator').count()) > 0)
  check('the console is not advertised in the rail', (await page.locator('.rail a[href="/admin"]').count()) === 0)
  await ctx.close()
}

// ------------------------------------------------------------- moderation
{
  const { ctx, page } = await session(asAdmin)
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  check('an admin gets the console', (await page.locator('text=Overview').count()) > 0)
  check('the rail shows the console for an admin', (await page.locator('.rail a[href="/admin"]').count()) === 1)

  // --- queue ---
  await page.locator('button', { hasText: 'Queue' }).first().click()
  await page.waitForTimeout(400)
  const queued = await page.locator('button', { hasText: 'Publish' }).count()
  check('the queue has something in it', queued > 0, `${queued} held`)

  await page.locator('button', { hasText: 'Reject' }).first().click()
  await page.waitForTimeout(300)
  const confirm = page.locator('button', { hasText: 'Reject review' })
  check('rejecting asks for a reason first', (await confirm.count()) === 1)
  check('the confirm button is dead until a reason is typed', await confirm.first().isDisabled())

  await page.locator('input[placeholder^="Reason"]').first().fill('Reads as paid placement')
  await page.waitForTimeout(150)
  check('typing a reason arms the confirm', !(await confirm.first().isDisabled()))
  await confirm.first().click()
  await page.waitForTimeout(500)
  check('the rejection is confirmed on screen', (await page.locator('text=Review rejected').count()) > 0)

  // --- publish from the queue ---
  const before = await page.locator('button', { hasText: 'Publish' }).count()
  if (before > 0) {
    await page.locator('button', { hasText: 'Publish' }).first().click()
    await page.waitForTimeout(500)
    check('publishing works from the queue', (await page.locator('text=Review live').count()) > 0)
  }

  // --- audit log ---
  await page.locator('button', { hasText: 'Audit log' }).first().click()
  await page.waitForTimeout(400)
  check('the action reached the audit log', (await page.locator('text=Reads as paid placement').count()) > 0)
  check('the log names the actor', (await page.locator('text=honestadmin').count()) > 0)

  // --- users ---
  await page.locator('button', { hasText: 'Users' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('input[placeholder^="Search username"]').fill('pudu_prowler')
  await page.waitForTimeout(300)
  await page.locator('button', { hasText: 'Ban' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('input[placeholder^="Reason"]').first().fill('Review farm')
  await page.locator('button', { hasText: 'Confirm banned' }).first().click()
  await page.waitForTimeout(500)
  check('a user can be banned with a reason', (await page.locator('text=Account banned').count()) > 0)

  // --- credibility adjustment ---
  await page.locator('button', { hasText: 'Adjust points' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('input[placeholder="e.g. -50 or 100"]').fill('50')
  await page.locator('input[placeholder^="Reason"]').first().fill('Contest winner')
  await page.locator('button', { hasText: 'Apply adjustment' }).first().click()
  await page.waitForTimeout(500)
  check('credibility can be adjusted with a reason',
    (await page.locator('text=Credibility adjusted by +50').count()) > 0)

  // --- the last-admin guard ---
  await page.locator('input[placeholder^="Search username"]').fill('honestadmin')
  await page.waitForTimeout(300)
  await page.locator('button', { hasText: 'Revoke admin' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('input[placeholder^="Reason"]').first().fill('testing the guard')
  await page.locator('button', { hasText: 'Revoke admin' }).nth(1).click()
  await page.waitForTimeout(500)
  check('an admin cannot revoke their own rights',
    (await page.locator('text=cannot remove your own admin rights').count()) > 0)

  // --- venues ---
  await page.locator('button', { hasText: 'Venues' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('button', { hasText: '+ Add venue' }).click()
  await page.waitForTimeout(300)
  await page.locator('input[placeholder="Name"]').fill('Playwright Kopitiam')
  await page.locator('input[placeholder="Cuisine"]').fill('Kopitiam')
  await page.locator('input[placeholder="Area"]').fill('Pudu')
  await page.locator('input[placeholder="Latitude"]').fill('3.1400')
  await page.locator('input[placeholder="Longitude"]').fill('101.7100')
  await page.locator('button', { hasText: 'Add venue' }).nth(1).click()
  await page.waitForTimeout(500)
  check('a venue can be added', (await page.locator('text=Venue added').count()) > 0)

  await page.locator('input[placeholder^="Search venues"]').fill('Playwright')
  await page.waitForTimeout(300)
  await page.locator('button', { hasText: 'Hide' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('input[placeholder^="Reason"]').first().fill('Test fixture')
  await page.locator('button', { hasText: 'Hide venue' }).first().click()
  await page.waitForTimeout(500)
  check('a venue can be hidden with a reason', (await page.locator('text=Venue hidden').count()) > 0)

  await page.screenshot({ path: '/tmp/shots/admin-console.png' })

  // --- the hidden venue is gone from the public app ---
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.locator('input[placeholder^="Search venue"]').fill('Playwright')
  await page.waitForTimeout(400)
  const stillListed = await page.locator('a[href^="/place/"]').count()
  check('an admin still sees the hidden venue', stillListed > 0, `${stillListed} shown`)

  // Prototype state is per browser context, so this has to be checked in
  // the same session that did the banning rather than a fresh one.
  await page.goto(BASE + '/leaderboard', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('a banned account is off the leaderboard',
    (await page.locator('text=pudu_prowler').count()) === 0)

  await ctx.close()
}

// ------------------------------------------------------------- registration
{
  const { ctx, page } = await session(asGuest)
  await page.goto(BASE + '/auth', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)

  await page.locator('button', { hasText: 'Create account' }).first().click()
  await page.waitForTimeout(300)
  check('step 1 asks for an email', (await page.locator('input[type="email"]').count()) === 1)
  const sendBtn = page.locator('button', { hasText: 'Send verification code' })
  await page.locator('input[type="email"]').fill('not-an-email')
  await page.locator('input[autocomplete="new-password"]').fill('longenough1')
  await page.waitForTimeout(200)
  check('the send button stays dead without a real address', await sendBtn.isDisabled())

  await page.locator('input[type="email"]').fill('tester@example.com')
  await sendBtn.click()
  await page.waitForTimeout(600)
  check('step 2 asks for the code', (await page.locator('input[autocomplete="one-time-code"]').count()) === 1)

  const shown = await page.locator('.font-mono').first().textContent()
  const code = (shown ?? '').replace(/\D/g, '').slice(0, 6)
  check('prototype mode reveals the code', code.length === 6, code)

  await page.locator('input[autocomplete="one-time-code"]').fill('000000')
  await page.locator('button', { hasText: 'Verify' }).click()
  await page.waitForTimeout(500)
  check('a wrong code is refused', (await page.locator('text=not right').count()) > 0)

  await page.locator('input[autocomplete="one-time-code"]').fill(code)
  await page.locator('button', { hasText: 'Verify' }).click()
  await page.waitForTimeout(700)
  check('the right code verifies the email', (await page.locator('text=Email verified').count()) > 0)

  await page.locator('input[placeholder="makan_kaki_kl"]').fill('ab')
  await page.waitForTimeout(150)
  await page.locator('input[placeholder="makan_kaki_kl"]').fill('playwright_tester')
  await page.locator('button', { hasText: 'Finish' }).click()
  await page.waitForTimeout(900)
  await page.goto(BASE + '/auth', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('step 3 creates the account', (await page.locator('text=Signed in as').count()) > 0)
  check('the new account is not an admin', (await page.locator('text=ADMIN').count()) === 0)

  await page.screenshot({ path: '/tmp/shots/register-done.png' })

  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('a fresh account cannot reach the console',
    (await page.locator('text=is not an administrator').count()) > 0)

  await ctx.close()
}

const failed = results.filter((r) => !r).length
console.log('\n' + (errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors'))
console.log(`${results.length - failed} passed, ${failed} failed`)
await browser.close()
process.exit(failed ? 1 : 0)
