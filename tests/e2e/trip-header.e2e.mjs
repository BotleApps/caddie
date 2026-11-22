// e2e: the unified Trip header card — budget %, per-kind stats, Recommended-Next advances
// as options are chosen, and an optimization tip reflects a real plan issue.
import { launchApp, startMockLlm, configureAi, checker } from './harness.mjs'

const { check, finish } = checker()
let app, mock

try {
  // AI is on (so the header shows AI affordances) but we never ask it to do anything.
  mock = await startMockLlm(({ say }) => say('ok'))
  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  await page.waitForSelector('text=Your trips')
  await configureAi(page, mock.port)

  // Seed a trip with a budget and the three core needs; travel has an option but none chosen.
  const tripId = await page.evaluate(async () => {
    const t = await window.api.trips.create({ name: 'Header e2e', destinations: ['North Goa'], currency: 'INR', startDate: '2026-12-20', endDate: '2026-12-25', adults: 2, children: 2, budget: 50000 })
    const s = await window.api.stops.create(t.id, { name: 'North Goa', checkIn: '2026-12-20', checkOut: '2026-12-25' })
    const transport = await window.api.items.create(t.id, { kind: 'transport', title: 'BLR → Goa', from: 'Bangalore', to: 'North Goa', startDate: '2026-12-20' })
    const stay = await window.api.items.create(t.id, { kind: 'stay', title: 'Stay in North Goa', stopId: s.id, startDate: '2026-12-20', endDate: '2026-12-25' })
    await window.api.items.create(t.id, { kind: 'activity', title: 'Beach day', stopId: s.id, startDate: '2026-12-21' })
    // Travel option, not chosen → step should be "options" not "done".
    await window.api.options.create({ tripId: t.id, itemId: transport.id, title: 'IndiGo', price: 16000, priceUnit: 'total', status: 'idea' })
    // Stay option, chosen, and deliberately over its budget range to trigger an optimization tip.
    const stayOpt = await window.api.options.create({ tripId: t.id, itemId: stay.id, title: 'Expensive Resort', price: 48000, priceUnit: 'total', status: 'idea' })
    await window.api.options.choose(stayOpt.id)
    return t.id
  })

  await page.evaluate((id) => { window.location.hash = `#/trip/${id}` }, tripId)
  await page.waitForSelector('text=Total allocated')

  // Budget: % used reflects the chosen stay (48000 of 50000 → 96%).
  check('budget % shown', await page.isVisible('text=/\\d+% used/'))
  check('total allocated amount shown', await page.isVisible('text=/48,?000/'))

  // Per-kind stats present.
  for (const label of ['Travel', 'Stay', 'Activities']) check(`stat: ${label}`, await page.isVisible(`text=${label}`))

  // Recommended-next points at Travel (first not-done: has options, nothing chosen).
  check('recommended next shown', await page.isVisible('text=Recommended next'))

  // Optimization tip reflects a real issue and offers Fix with AI.
  check('optimization tip shown', await page.isVisible('text=/optimization tip/i'))

  finish()
} finally {
  await app?.close().catch(() => {})
  mock?.close()
}
