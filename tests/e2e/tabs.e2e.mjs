// e2e: the split Prepare / Summary / Offers tabs render their redesigned content.
import { launchApp, startMockLlm, configureAi, checker } from './harness.mjs'

const { check, finish } = checker()
let app, mock

try {
  mock = await startMockLlm(({ say }) => say('ok'))
  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  await page.waitForSelector('text=Your trips')
  await configureAi(page, mock.port)

  const tripId = await page.evaluate(async () => {
    const t = await window.api.trips.create({ name: 'Tabs e2e', destinations: ['North Goa'], currency: 'INR', startDate: '2026-12-20', endDate: '2026-12-25', adults: 2 })
    const s = await window.api.stops.create(t.id, { name: 'North Goa', checkIn: '2026-12-20', checkOut: '2026-12-25' })
    const stay = await window.api.items.create(t.id, { kind: 'stay', title: 'Stay in North Goa', stopId: s.id, startDate: '2026-12-20', endDate: '2026-12-25' })
    // An option carrying deals → should surface on the Offers tab under "Stays".
    await window.api.options.create({ tripId: t.id, itemId: stay.id, title: 'Acron Resort', price: 6500, priceUnit: 'per_night', deals: ['15% off if booked by 1 Dec', 'Free airport transfer'] })
    await window.api.trips.update(t.id, {
      prepareChecklist: [
        { text: 'Passports for all', group: 'Documents', done: false },
        { text: 'Cash in INR', group: 'Money', done: true },
        { text: 'Sunscreen', group: 'Toiletries', done: false }
      ],
      summary: 'A relaxed 5-night beach holiday in North Goa.\n\nGetting there: short flight from Bangalore.\n\nThings to note: December is peak season.',
      passes: [{ name: 'GTDC Day Pass', covers: 'Major North Goa sights', cost: '₹1,500', worthFor: 'families', where: 'GTDC counters', validity: '1 day' }]
    })
    return t.id
  })

  // Prepare tab: grouped checklist + add row + progress.
  await page.evaluate((id) => { window.location.hash = `#/trip/${id}/prepare` }, tripId)
  await page.waitForSelector('text=Prepare for this trip')
  check('prepare: add row at top', await page.isVisible('input[placeholder="Add an item to pack or arrange…"]'))
  check('prepare: group header Documents', (await page.locator('p.uppercase', { hasText: 'Documents' }).count()) > 0)
  check('prepare: group header Money', (await page.locator('p.uppercase', { hasText: 'Money' }).count()) > 0)
  check('prepare: packed count shown', await page.isVisible('text=/1 of 3 packed/'))

  // Summary tab: lead callout + labelled sections.
  await page.evaluate((id) => { window.location.hash = `#/trip/${id}/summary` }, tripId)
  await page.waitForSelector('text=Trip summary')
  check('summary: lead text', await page.isVisible('text=/relaxed 5-night beach holiday/i'))
  check('summary: a labelled section', await page.isVisible('text=Getting there'))

  // Offers tab: per-leg deals grouped + passes.
  await page.evaluate((id) => { window.location.hash = `#/trip/${id}/offers` }, tripId)
  await page.waitForSelector('text=Offers & savings')
  check('offers: Stays group', (await page.locator('h3', { hasText: 'Stays' }).count()) > 0)
  check('offers: a deal line', await page.isVisible('text=/15% off if booked by 1 Dec/'))
  check('offers: destination pass', await page.isVisible('text=GTDC Day Pass'))

  finish()
} finally {
  await app?.close().catch(() => {})
  mock?.close()
}
