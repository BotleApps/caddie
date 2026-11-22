// e2e: the AI planning flow commits options and finishes — the regression guard for the
// research loop that used to search endlessly without ever calling add_option.
// The mock LLM searches once, then commits options and ends the turn (the fixed behaviour).
import { launchApp, startMockLlm, configureAi, checker } from './harness.mjs'

const { check, finish } = checker()
let app, mock

try {
  mock = await startMockLlm(({ plan, userText, messages, call, say, replies }) => {
    const stay = plan.items.find((i) => i.kind === 'stay')
    const system = messages[0]?.content ?? ''
    const limitHit = /SEARCH LIMIT REACHED/.test(system)
    if (/Find stays/.test(userText) && stay) {
      if (limitHit) {
        // The app's MAX_SEARCHES cap forced a stop — commit with what we "found".
        call(0, 'add_option', { itemId: stay.id, title: 'Acron Waterfront Resort', price: 6500, priceUnit: 'per_night', rating: 4.5, location: 'Baga, Goa', startAt: '2026-12-20T14:00', endAt: '2026-12-25T11:00' })
        call(1, 'add_option', { itemId: stay.id, title: 'Goldfinch Hotel', price: 5200, priceUnit: 'per_night', rating: 4.2, location: 'Calangute, Goa', startAt: '2026-12-20T14:00', endAt: '2026-12-25T11:00' })
      } else {
        // Simulate the old perfectionist loop: keep searching. Only the app's cap can stop it.
        call(0, 'web_search', { query: 'family hotels North Goa December 2026 price' })
      }
    } else {
      say('Done.')
      replies(0, ['Thanks'])
    }
  })

  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  await page.waitForSelector('text=Your trips')
  await configureAi(page, mock.port)

  // Seed a trip + stop + stay need directly, then drive the assistant.
  const tripId = await page.evaluate(async () => {
    const t = await window.api.trips.create({ name: 'Goa e2e', destinations: ['Goa'], currency: 'INR', startDate: '2026-12-20', endDate: '2026-12-25', adults: 2, children: 2 })
    const s = await window.api.stops.create(t.id, { name: 'North Goa', checkIn: '2026-12-20', checkOut: '2026-12-25' })
    await window.api.items.create(t.id, { kind: 'stay', title: 'Stay in North Goa', stopId: s.id, startDate: '2026-12-20', endDate: '2026-12-25' })
    return t.id
  })

  // Fire the research request and wait for options to land (or the turn to end).
  await page.evaluate((id) => window.api.chat.send(id, 'Find stays for "Stay in North Goa".'), tripId)

  const got = await page.waitForFunction(
    async (id) => (await window.api.options.list(id)).length >= 2,
    tripId,
    { timeout: 90000, polling: 1000 }
  ).then(() => true).catch(() => false)
  check('assistant committed at least 2 options after the search cap', got)

  const options = await page.evaluate((id) => window.api.options.list(id), tripId)
  check('options have titles and prices', options.length >= 2 && options.every((o) => o.title && o.price != null))

  // The turn must actually finish — not spin forever.
  const idle = await page.waitForFunction(() => !document.querySelector('[role="status"] .animate-spin'), undefined, { timeout: 15000 }).then(() => true).catch(() => false)
  check('assistant turn finished (not looping)', idle)

  finish()
} finally {
  await app?.close().catch(() => {})
  mock?.close()
}
