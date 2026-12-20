// e2e: First-run splash screen, 3-step onboarding, and deferred OS Keychain access.
import { launchApp, startMockLlm, checker } from './harness.mjs'

const { check, finish } = checker()
let app, app2, mock

try {
  mock = await startMockLlm(({ say }) => say('Ready!'))

  // ── Flow 1: Fresh install → Splash → 3-step Onboarding → AI Setup (Keychain deferred until Save) ──
  const launched = await launchApp({ onboarding: true })
  app = launched.app
  const { page } = launched

  // Spy/stub safeStorage in main so we can assert exact call timing without triggering an OS modal in tests.
  await app.evaluate(({ safeStorage }) => {
    globalThis.__keychainCalls = { check: 0, encrypt: 0, decrypt: 0 }
    safeStorage.isEncryptionAvailable = () => {
      globalThis.__keychainCalls.check++
      return true
    }
    safeStorage.encryptString = (plain) => {
      globalThis.__keychainCalls.encrypt++
      return Buffer.from(`mock-enc:${plain}`, 'utf8')
    }
    safeStorage.decryptString = (buf) => {
      globalThis.__keychainCalls.decrypt++
      return buf.toString('utf8').replace(/^mock-enc:/, '')
    }
  })

  const keychainCalls = () => app.evaluate(() => globalThis.__keychainCalls)

  // Splash screen appears on launch, then fades out into Onboarding Step 1.
  const sawSplash = await page
    .locator('[data-testid="splash-screen"]')
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => true)
    .catch(() => false)
  check('splash screen renders on launch', sawSplash)

  await page.locator('[data-testid="splash-screen"]').waitFor({ state: 'detached', timeout: 5000 })
  check('splash screen transitions cleanly away', true)

  await page.getByRole('heading', { name: /Plan the whole trip/i }).waitFor()
  check('onboarding step 1 (Welcome) shown on first run', await page.isVisible('[data-testid="onboarding-page"]'))

  // Re-fetch settings explicitly to verify settings:get never touches Keychain.
  await page.evaluate(() => window.api.settings.get())
  const callsAtStep1 = await keychainCalls()
  check(
    'zero Keychain calls during startup, splash, and step 1',
    callsAtStep1.check === 0 && callsAtStep1.encrypt === 0 && callsAtStep1.decrypt === 0
  )

  // Advance to Step 2: Travel basics
  await page.getByRole('button', { name: /Get started/i }).click()
  await page.getByRole('heading', { name: /Set your travel defaults/i }).waitFor()
  await page.getByRole('radio', { name: /USD/i }).click()
  await page.fill('#onboarding-home-area', 'Indiranagar, Bengaluru')
  await page.getByRole('button', { name: /^Continue/i }).click()

  // Advance to Step 3: Planning mode
  await page.getByRole('heading', { name: /How would you like to plan/i }).waitFor()
  const callsAfterStep2 = await keychainCalls()
  check(
    'zero Keychain calls after saving currency and home area in step 2',
    callsAfterStep2.check === 0 && callsAfterStep2.encrypt === 0 && callsAfterStep2.decrypt === 0
  )

  // Configure custom mock endpoint + paste an API key
  await page.getByRole('button', { name: /^Custom/i }).click()
  await page.getByPlaceholder('https://api.openai.com/v1').fill(`http://127.0.0.1:${mock.port}/v1`)
  await page.fill('#onboarding-api-key', 'sk-test-onboarding-key')

  // Keychain transparency notice must appear before saving
  check('keychain explanation banner appears when API key is entered', await page.isVisible('[data-testid="keychain-notice"]'))

  // Connect & load models: tests connection in memory WITHOUT touching Keychain yet
  await page.getByRole('button', { name: /Connect & load models/i }).click()
  await page.getByText(/Connected · 1 model ready/i).waitFor()
  const callsAfterConnect = await keychainCalls()
  check(
    'zero Keychain calls when testing model connection before Save',
    callsAfterConnect.check === 0 && callsAfterConnect.encrypt === 0 && callsAfterConnect.decrypt === 0
  )

  // Final Save & Finish: NOW Keychain encryption runs once, and user lands on AI Home
  await page.getByRole('button', { name: /Finish & start planning/i }).click()
  await page.getByRole('heading', { name: /Where to next\?/i }).waitFor()
  const callsAfterSave = await keychainCalls()
  check('Keychain encryption invoked only on final Save', callsAfterSave.encrypt === 1 && callsAfterSave.decrypt === 0)

  const saved = await page.evaluate(() => window.api.settings.get())
  check(
    'onboarding saved currency, home area, model, key flag, and completion state',
    saved.defaultCurrency === 'USD' &&
      saved.homeArea === 'Indiranagar, Bengaluru' &&
      saved.llmModel === 'mock-model' &&
      saved.apiKeySet === true &&
      saved.onboardingComplete === true
  )

  // Re-opening Welcome guide from Settings works anytime
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /Welcome guide & setup/i }).click()
  await page.getByRole('heading', { name: /Plan the whole trip/i }).waitFor()
  check('settings menu can replay welcome guide', true)
  await page.getByRole('button', { name: /Close/i }).click()
  await page.getByRole('heading', { name: /Where to next\?/i }).waitFor()

  await app.close()
  app = null

  // ── Flow 2: Fresh install → Skip AI / Classic mode → zero Keychain calls ever ──
  const launched2 = await launchApp({ onboarding: true })
  app2 = launched2.app
  const page2 = launched2.page

  await app2.evaluate(({ safeStorage }) => {
    globalThis.__keychainCalls = 0
    safeStorage.isEncryptionAvailable = () => {
      globalThis.__keychainCalls++
      return true
    }
    safeStorage.encryptString = () => {
      globalThis.__keychainCalls++
      return Buffer.from('x')
    }
  })

  // Click splash to dismiss quickly once settings are ready
  await page2.locator('[data-testid="splash-screen"]').waitFor({ state: 'visible', timeout: 3000 })
  await page2.waitForFunction(() => Boolean(window.api))
  await page2.keyboard.press('Enter')
  await page2.getByRole('heading', { name: /Plan the whole trip/i }).waitFor()
  await page2.getByRole('button', { name: 'Skip setup' }).click()
  await page2.getByRole('heading', { name: 'Your trips' }).waitFor()

  const classicCalls = await app2.evaluate(() => globalThis.__keychainCalls)
  check('skipping to Classic mode never touches Keychain', classicCalls === 0)

  finish()
} finally {
  await app?.close().catch(() => {})
  await app2?.close().catch(() => {})
  mock?.close()
}
