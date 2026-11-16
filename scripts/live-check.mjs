// Live check against a real LLM endpoint: multi-stop route planning and booking-document parsing.
// Usage: WAYFINDER_TEST_KEY=... node scripts/live-check.mjs [shotsDir] [presetLabel] [modelName]
// Run it on its own: it drives a real Electron window.
import { _electron as electron } from 'playwright'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [shots = join(tmpdir(), 'wayfinder-live'), preset = 'Local proxy · Anthropic', modelName = 'Sonnet 4.6 (latest)'] = process.argv.slice(2)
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

  await page.fill('textarea', 'Five nights in Goa, 20 to 25 December, for me and my wife. We want a quiet beach and some nightlife. Budget about 1.5 lakh. We fly from Bengaluru.')
  await page.click('text=Start planning')
  await turn()
  await shot('1-route-planned')

  // Bookings the user already has: a hotel confirmation PDF and a flight ticket screenshot.
  const fx = mkdtempSync(join(tmpdir(), 'wayfinder-fx-'))
  const fixtures = await app.evaluate(async ({ BrowserWindow }) => {
    const make = async (html, w, h) => {
      const win = new BrowserWindow({ show: false, width: w, height: h, webPreferences: { offscreen: true } })
      await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      await new Promise((r) => setTimeout(r, 400))
      return win
    }
    const pdfWin = await make(
      `<html><body style="font:15px sans-serif;padding:24px"><h2>Booking Confirmation</h2><p><b>Palolem Beach Resort</b>, Palolem, Canacona, South Goa 403702</p>
       <p>Confirmation No: <b>PLM88213</b></p><p>Guest: Anil Kumar + 1</p><p>Check-in: Mon 22 Dec 2026 from 14:00<br>Check-out: Thu 25 Dec 2026 by 11:00 (3 nights)</p>
       <p>Room: Deluxe Beach Hut, breakfast included</p><p>Total paid: INR 21,000</p><p>Free cancellation until 19 Dec 2026</p></body></html>`,
      800,
      700
    )
    const pdf = (await pdfWin.webContents.printToPDF({})).toString('base64')
    const imgWin = await make(
      `<body style="margin:0;background:#fff;font:20px sans-serif;padding:24px;width:640px"><div style="border:2px solid #333;padding:16px;border-radius:12px"><b>Vistara UK 835</b><br>Bengaluru (BLR) 07:10 → Goa Mopa (GOX) 08:45<br>Sat 20 Dec 2026 · Economy<br>PNR: <b>7KQ2ZD</b><br>Passengers: 2 · Paid INR 12,300</div></body>`,
      700,
      260
    )
    const png = (await imgWin.webContents.capturePage()).toPNG().toString('base64')
    pdfWin.destroy()
    imgWin.destroy()
    return { pdf, png }
  })
  writeFileSync(join(fx, 'palolem-booking.pdf'), Buffer.from(fixtures.pdf, 'base64'))
  writeFileSync(join(fx, 'flight-ticket.png'), Buffer.from(fixtures.png, 'base64'))
  await page.setInputFiles('input[aria-label="Attach files"]', [join(fx, 'palolem-booking.pdf'), join(fx, 'flight-ticket.png')])
  await page.waitForSelector('[aria-label="Attachments"] >> text=flight-ticket.png', { timeout: 30000 })
  await page.fill('aside textarea', 'These are bookings I already made. Please add them to the plan.')
  await page.press('aside textarea', 'Enter')
  await turn()
  await shot('2-bookings-added')

  const state = await page.evaluate(async () => {
    const trip = (await window.api.trips.list())[0]
    const items = await window.api.items.list(trip.id)
    const options = await window.api.options.list(trip.id)
    const msgs = await window.api.chat.list(trip.id)
    const stopName = (id) => trip.stops.find((s) => s.id === id)?.name
    return {
      trip: { name: trip.name, start: trip.startDate, end: trip.endDate, budget: trip.budget },
      stops: trip.stops.map((s) => `${s.name}: ${s.startDate} → ${s.endDate}${s.notes ? ` (${s.notes.slice(0, 80)})` : ''}`),
      items: items.map((i) => `${i.kind}: ${i.title}${i.stopId ? ` @ ${stopName(i.stopId)}` : ''}${i.from || i.to ? ` [${i.from} → ${i.to}]` : ''} ${i.startDate ?? ''}${i.endDate ? ` → ${i.endDate}` : ''}`),
      options: options.map((o) => ({ title: o.title, status: o.status, selected: o.selected, mode: o.mode, price: o.price, unit: o.priceUnit, startAt: o.startAt, endAt: o.endAt, details: o.details })),
      lastReplies: msgs.filter((m) => m.role === 'assistant').at(-1)?.replies,
      lastAssistant: msgs.filter((m) => m.role === 'assistant').at(-1)?.content.slice(0, 700)
    }
  })

  const stops = state.stops
  const contiguous = state.stops.length >= 2 && (await page.evaluate(async () => {
    const s = (await window.api.trips.list())[0].stops.slice().sort((a, b) => a.startDate.localeCompare(b.startDate))
    return s.every((x, i) => i === 0 || x.startDate === s[i - 1].endDate)
  }))
  const refs = JSON.stringify(state.options)
  const checks = {
    multipleStops: stops.length >= 2,
    stopsContiguous: contiguous,
    stayPerStop: state.items.filter((i) => i.startsWith('stay:') && i.includes('@')).length >= stops.length,
    transportLegs: state.items.filter((i) => i.startsWith('transport:')).length >= 3,
    hotelBookingParsed: refs.includes('PLM88213') && state.options.some((o) => o.status === 'booked' && JSON.stringify(o).includes('PLM88213')),
    flightBookingParsed: refs.includes('7KQ2ZD') && state.options.some((o) => o.status === 'booked' && JSON.stringify(o).includes('7KQ2ZD'))
  }
  console.log(JSON.stringify({ ok: Object.values(checks).every(Boolean), checks, state, errors }, null, 1))
} catch (err) {
  await shot('failure').catch(() => undefined)
  console.log(JSON.stringify({ ok: false, error: String(err), errors }, null, 1))
} finally {
  await app.close()
}
