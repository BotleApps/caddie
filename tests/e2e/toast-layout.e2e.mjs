// Notifications should stay away from the visible assistant, including after mode changes.
import { launchApp, startMockLlm, configureAi, checker } from './harness.mjs'

const { check, finish } = checker()
let app, mock
try {
  mock = await startMockLlm(({ say }) => say('Done.'))
  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  page.setDefaultTimeout(15000)
  await page.getByRole('heading', { name: 'Your trips' }).waitFor()
  await configureAi(page, mock.port)
  const trip = await page.evaluate(() => window.api.trips.create({ name: 'Toast layout', destinations: ['Goa'] }))
  await page.evaluate(id => { location.hash = `#/trip/${id}` }, trip.id)

  async function expectToast(side, editButton = 'Edit trip details') {
    await page.getByRole('button', { name: editButton, exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click()
    const notification = page.getByRole('status').filter({ hasText: 'Trip details saved' })
    await notification.waitFor()
    const rect = await notification.boundingBox()
    const width = page.viewportSize().width
    check(`toast on ${side}: ${editButton}`, side === 'left' ? rect.x < width / 2 : rect.x > width / 2)
    const assistant = page.locator('[aria-label="Assistant"] textarea:visible')
    if (await assistant.count()) {
      const chat = await assistant.boundingBox()
      check('toast does not overlap assistant composer', rect.x + rect.width <= chat.x || rect.x >= chat.x + chat.width)
    }
    await notification.getByRole('button', { name: 'Dismiss', exact: true }).click()
  }

  await expectToast('right')
  await page.getByRole('button', { name: 'Switch assistant side' }).click()
  await expectToast('left')
  await page.reload()
  await expectToast('left')
  await page.getByRole('button', { name: 'Maximize trip view' }).click()
  await expectToast('right')
  await page.getByRole('button', { name: 'Open assistant' }).click()
  await page.getByRole('button', { name: 'Switch assistant side' }).click()
  await page.getByRole('button', { name: 'Classic', exact: true }).click()
  await page.locator('header').getByRole('button', { name: 'Hide assistant', exact: true }).waitFor()
  await expectToast('left', 'Edit trip')
  await page.locator('header').getByRole('button', { name: 'Hide assistant', exact: true }).click()
  await expectToast('right', 'Edit trip')
  finish()
} finally {
  await app?.close().catch(() => {})
  mock?.close()
}
