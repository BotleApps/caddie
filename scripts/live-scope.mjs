// Live check of scope and places-first stay planning against a real LLM endpoint.
// Starts from the generic needs (flight, stay, activities) with no stops, clicks "Find options with AI" on the stay need,
// and checks that the assistant proposes places first and does not touch flights or activities.
// Usage: WAYFINDER_TEST_KEY=... node scripts/live-scope.mjs [shotsDir] [presetLabel] [modelName]
// Run it on its own: it drives a real Electron window.
import { _electron as electron } from 'playwright'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [shots = join(tmpdir(), 'wayfinder-scope'), preset = 'Local proxy · Anthropic', modelName = 'Sonnet 4.6 (latest)'] = process.argv.slice(2)
mkdirSync(shots, { recursive: true })

const app = await electron.launch({ args: ['.'], env: { ...process.env, WAYFINDER_USER_DATA: mkdtempSync(join(tmpdir(), 'wayfinder-')) } })
const errors = []
const page = await app.firstWindow()
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewportSize({ width: 1480, height: 940 })
const shot = (n) => page.screenshot({ path: join(shots, `${n}.png`) })
const turn = async (timeout = 420000) => {
  await page.waitForSelector('[aria-label="Stop"]', { timeout: 30000 }).catch(() => undefined)
  await page.waitForSelector('[aria-label="Send"]', { timeout })
  await page.waitForTimeout(800)
}
const snapshot = () =>
  page.evaluate(async () => {
    const trip = (await window.api.trips.list())[0]
    const items = await window.api.items.list(trip.id)
    const options = await window.api.options.list(trip.id)
    const msgs = await window.api.chat.list(trip.id)
    const kindOf = (id) => items.find((i) => i.id === id)?.kind
    return {
      stops: trip.stops.slice().sort((a, b) => a.startDate.localeCompare(b.startDate)).map((s) => `${s.name}: ${s.startDate} → ${s.endDate}`),
      stopRange: trip.stops.length ? [trip.stops.map((s) => s.startDate).sort()[0], trip.stops.map((s) => s.endDate).sort().at(-1)] : null,
      contiguous: trip.stops.slice().sort((a, b) => a.startDate.localeCompare(b.startDate)).every((s, i, all) => i === 0 || s.startDate === all[i - 1].endDate),
      items: items.map((i) => `${i.kind}: ${i.title}${i.stopId ? ' @stop' : ''}`),
      stayItemsWithoutStop: items.filter((i) => i.kind === 'stay' && !i.stopId).map((i) => i.title),
      optionsByKind: { stay: options.filter((o) => kindOf(o.itemId) === 'stay').length, transport: options.filter((o) => kindOf(o.itemId) === 'transport').length, activity: options.filter((o) => kindOf(o.itemId) === 'activity').length },
      stayItemsWithOptions: items.filter((i) => i.kind === 'stay' && options.some((o) => o.itemId === i.id)).length,
      stayItems: items.filter((i) => i.kind === 'stay').length,
      assistantText: msgs.filter((m) => m.role === 'assistant').map((m) => m.content).join('\n---\n'),
      actions: msgs.filter((m) => m.role === 'tool').map((m) => m.content),
      lastReplies: msgs.filter((m) => m.role === 'assistant').at(-1)?.replies ?? []
    }
  })

try {
  await page.waitForSelector('text=Your trips')
  await page.click('text=Set up AI')
  await page.click(`text=${preset}`)
  await page.fill('input[type=password]', process.env.WAYFINDER_TEST_KEY ?? '')
  await page.click('text=Connect & load models')
  await page.waitForSelector('text=Connected', { timeout: 20000 })
  await page.click(`button:has-text("${modelName}")`)
  await page.waitForSelector('text=Default model saved')
  await page.click('text=Back')
  await page.waitForSelector('text=Where to')

  const tripId = await page.evaluate(async () => {
    const trip = await window.api.trips.create(
      { name: 'Greece', destinations: ['Greece'], startDate: '2027-06-10', endDate: '2027-06-18', adults: 2, children: 0, tripType: 'Romantic', budget: 300000, preferences: 'Romantic, sea views, good food' },
      [
        { kind: 'transport', title: 'Flight Bangalore → Greece' },
        { kind: 'stay', title: 'Stay in Greece' },
        { kind: 'activity', title: 'Romantic Activities in Greece' }
      ]
    )
    return trip.id
  })
  await page.evaluate((id) => (location.hash = `#/trip/${id}`), tripId)
  await page.waitForSelector('text=Stay in Greece')
  await shot('1-before')

  // The stay need's AI tile (second of the three empty needs).
  await page.getByRole('button', { name: /Find options with AI/ }).nth(1).click()
  await turn()
  await shot('2-places-first')
  const first = await snapshot()

  const hotelChip = page.locator('[aria-label="Suggested replies"] button', { hasText: /hotel|stay/i }).first()
  const chipText = (await hotelChip.count()) ? await hotelChip.innerText() : null
  if (chipText) {
    await hotelChip.click()
    await turn()
    await shot('3-hotels')
  }
  const second = await snapshot()

  const text = first.assistantText
  const checks = {
    placesProposed: first.stops.length >= 2,
    stopsContiguous: first.contiguous,
    stopsCoverTrip: first.stopRange?.[0] === '2027-06-10' && first.stopRange?.[1] === '2027-06-18',
    noGenericStayLeft: first.stayItemsWithoutStop.length === 0,
    hotelsWaitForPlaces: first.optionsByKind.stay === 0,
    flightsUntouched: first.optionsByKind.transport === 0 && second.optionsByKind.transport === 0,
    activitiesUntouched: first.optionsByKind.activity === 0 && second.optionsByKind.activity === 0,
    noScopeCreep: !/simultaneous|both flights|flights and stays|research both/i.test(text),
    offeredHotelsNext: !!chipText,
    hotelsPerPlaceAfterConfirm: second.stayItems > 0 && second.stayItemsWithOptions === second.stayItems
  }
  console.log(JSON.stringify({ ok: Object.values(checks).every(Boolean), checks, firstTurn: first, clickedChip: chipText, afterHotels: { optionsByKind: second.optionsByKind, stayItemsWithOptions: second.stayItemsWithOptions, stayItems: second.stayItems }, errors }, null, 1))
} catch (err) {
  await shot('failure').catch(() => undefined)
  console.log(JSON.stringify({ ok: false, error: String(err), errors }, null, 1))
} finally {
  await app.close()
}
