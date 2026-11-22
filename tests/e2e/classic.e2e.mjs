// e2e: Classic mode (no AI configured) renders the forms-based layout and the plan survives.
import { launchApp, checker } from './harness.mjs'

const { check, finish } = checker()
let app

try {
  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  await page.waitForSelector('text=Your trips')

  // No AI configured → the home page offers the classic (chat-free) path.
  check('classic home when no AI', await page.isVisible('text=Plan by chat instead'))

  // Seed a trip with a chosen option, then open it — classic OverviewPage should render.
  const tripId = await page.evaluate(async () => {
    const t = await window.api.trips.create({ name: 'Classic e2e', destinations: ['Goa'], currency: 'INR', startDate: '2026-12-20', endDate: '2026-12-25', adults: 2 })
    const s = await window.api.stops.create(t.id, { name: 'Goa', checkIn: '2026-12-20', checkOut: '2026-12-25' })
    const stay = await window.api.items.create(t.id, { kind: 'stay', title: 'Stay in Goa', stopId: s.id, startDate: '2026-12-20', endDate: '2026-12-25' })
    const o = await window.api.options.create({ tripId: t.id, itemId: stay.id, title: 'Beach Resort', price: 8000, priceUnit: 'per_night' })
    await window.api.options.choose(o.id)
    return t.id
  })

  await page.evaluate((id) => { window.location.hash = `#/trip/${id}` }, tripId)
  // Classic index shows the dark "Package progress" card, not the AI TripHeader.
  check('classic overview renders', await page.waitForSelector('text=Package progress', { timeout: 10000 }).then(() => true).catch(() => false))
  check('classic has no AI header', (await page.locator('text=Total allocated').count()) === 0)

  // The chosen option is reflected as a decided need.
  check('need shows the chosen stay', await page.isVisible('text=Beach Resort'))

  // Classic tab bar is present (Board / Compare are classic-only nav items).
  check('classic nav: Board', await page.isVisible('nav >> text=Board'))

  finish()
} finally {
  await app?.close().catch(() => {})
}
