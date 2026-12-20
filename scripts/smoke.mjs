// End-to-end smoke test against the built app. Phase A: classic UI with no AI configured.
// Phase B: AI-first UI driven by a mock OpenAI-compatible LLM and a local test website.
// Usage: node scripts/smoke.mjs [screenshotDir]
import { _electron as electron } from 'playwright'
import http from 'node:http'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const shots = process.argv[2] ?? join(tmpdir(), 'wayfinder-shots')
mkdirSync(shots, { recursive: true })
for (const f of readdirSync(shots)) if (f.endsWith('.pdf') || f.endsWith('.png')) rmSync(join(shots, f))

const HOTEL_PAGE = `<!doctype html><html><head><title>Seaside Palms Retreat – Candolim, Goa</title></head>
<body style="font-family:sans-serif;padding:24px"><h1>Seaside Palms Retreat</h1>
<p>Rating 9.0/10 from 1,284 reviews · Candolim Beach, North Goa</p>
<p>Deluxe double room: ₹9,800 per night · Free cancellation until 48h before · Breakfast included · Pool</p>
<button>Book now</button>
<form onsubmit="event.preventDefault(); document.title = 'SUBMITTED'"><input name="checkin" placeholder="Check-in date"><button type="submit">Reserve now</button></form>
<form><input autocomplete="cc-number" placeholder="Card number"><button type="submit" onclick="document.title = 'PAID'">Continue</button></form>
</body></html>`

const FIRST_REPLY_DELAY_MS = 1500
let port = 0
const seen = { imageParts: 0, pdfText: false }

const server = http.createServer((req, res) => {
  if (req.url === '/hotel') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.end(HOTEL_PAGE)
  }
  if (req.url.endsWith('/models')) {
    res.setHeader('Content-Type', 'application/json')
    return res.end(JSON.stringify({ data: [{ id: 'mock-model' }] }))
  }
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', async () => {
    const { messages } = JSON.parse(body)
    const plan = JSON.parse(messages[0].content.match(/<plan>\n(.*)\n<\/plan>/s)[1])
    const lastUser = messages.findLastIndex((m) => m.role === 'user')
    const parts = Array.isArray(messages[lastUser].content) ? messages[lastUser].content : [{ type: 'text', text: messages[lastUser].content }]
    const userText = parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n')
    const imageParts = parts.filter((p) => p.type === 'image_url' && p.image_url.url.startsWith('data:image/jpeg;base64,')).length
    const toolResults = messages.slice(lastUser + 1).filter((m) => m.role === 'tool')
    const stay = plan.items.find((i) => i.kind === 'stay')
    const byTitle = (t) => plan.items.find((i) => i.title === t)

    res.setHeader('Content-Type', 'text/event-stream')
    const send = (delta) => res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`)
    const say = (text) => text.split(' ').forEach((w) => send({ content: w + ' ' }))
    const call = (i, name, args) => {
      const json = JSON.stringify(args)
      send({ tool_calls: [{ index: i, id: `call_${name}_${i}`, function: { name, arguments: json.slice(0, 15) } }] })
      send({ tool_calls: [{ index: i, function: { arguments: json.slice(15) } }] })
    }
    const replies = (i, list) => call(i, 'suggest_replies', { replies: list })

    if (/December/.test(userText)) {
      // Onboarding: capture the brief, decide the route as stops, then the needs for each stop and leg.
      if (!toolResults.length) {
        await new Promise((r) => setTimeout(r, FIRST_REPLY_DELAY_MS))
        call(0, 'update_trip', { name: 'Goa beach escape', destinations: ['Goa'], startDate: '2026-12-20', endDate: '2026-12-24', budget: 120000, adults: 2 })
        call(1, 'add_stop', { name: 'North Goa (Candolim)', startDate: '2026-12-20', endDate: '2026-12-22', notes: 'Lively beaches, cafes and nightlife.' })
        call(2, 'add_stop', { name: 'South Goa (Palolem)', startDate: '2026-12-22', endDate: '2026-12-24', notes: 'Quiet crescent beach, slower pace.' })
      } else if (plan.items.length === 0) {
        const [s1, s2] = plan.stops
        call(0, 'add_item', { kind: 'stay', title: 'Stay in Candolim', stopId: s1.id, startDate: '2026-12-20', endDate: '2026-12-22' })
        call(1, 'add_item', { kind: 'stay', title: 'Stay in Palolem', stopId: s2.id, startDate: '2026-12-22', endDate: '2026-12-24' })
        call(2, 'add_item', { kind: 'transport', title: 'Flight Bengaluru → Goa', from: 'Bengaluru', to: 'North Goa (Candolim)', startDate: '2026-12-20' })
        call(3, 'add_item', { kind: 'transport', title: 'Cab to South Goa', from: 'North Goa (Candolim)', to: 'South Goa (Palolem)', startDate: '2026-12-22' })
        call(4, 'add_item', { kind: 'transport', title: 'Flight home', from: 'South Goa (Palolem)', to: 'Bengaluru', startDate: '2026-12-24' })
        call(5, 'add_item', { kind: 'activity', title: 'Beach hopping', stopId: s1.id, startDate: '2026-12-21' })
      } else {
        say('Love it. I split the trip into two bases so you are never far from the beach you want. What vibe are you after?')
        replies(0, ['Relaxed beach vibe', 'Beach and nightlife'])
      }
    } else if (/Relaxed beach vibe/.test(userText)) {
      if (!toolResults.length) call(0, 'update_trip', { preferences: 'Relaxed beach vibe' })
      else {
        say('Noted, slow mornings and sea views.')
        replies(0, ['Find stays', 'Plan the days'])
      }
    } else if (/Find stays|Suggest 3 stays/.test(userText)) {
      const stays = plan.items.filter((i) => i.kind === 'stay')
      if (!toolResults.length) {
        say('Adding stays and transport.')
        call(0, 'add_option', { itemId: stays[0].id, title: 'Ahilya by the Sea', price: 14500, priceUnit: 'per_night', rating: 4.8, reviewCount: 640, location: 'Nerul, Goa', lat: 15.5045, lng: 73.7849, startAt: '2026-12-20T14:00', endAt: '2026-12-22T11:00', scores: { location: 8, comfort: 9, flexibility: 5 }, pros: ['Sea view', 'Great breakfast'], cons: ['Pricey'], recommendRank: 1, recommendReason: 'Best fit for a relaxed beach trip: sea view and breakfast, worth the premium.' })
        call(1, 'add_option', { itemId: stays[0].id, title: 'Casa Anjuna', price: 7200, priceUnit: 'per_night', rating: 4.4, location: 'Anjuna, Goa', lat: 15.5872, lng: 73.7421, startAt: '2026-12-20T14:00', endAt: '2026-12-22T11:00', scores: { location: 7, comfort: 7, flexibility: 8 }, pros: ['Heritage villa'], cons: ['Party noise'], recommendRank: 2, recommendReason: 'Cheaper, but the party noise does not suit a relaxed trip.' })
        call(2, 'add_option', { itemId: stays[1].id, title: 'Dwarka Eco Beach Resort', price: 9800, priceUnit: 'per_night', rating: 4.6, location: 'Palolem Beach, Goa', lat: 15.01, lng: 74.0232, startAt: '2026-12-22T14:00', endAt: '2026-12-24T11:00', pros: ['Beachfront huts'], recommendRank: 1, recommendReason: 'Right on the sand with huts, matching the slow beach mornings.' })
        call(3, 'add_option', { itemId: stays[1].id, title: 'Hotel Cuba Palolem', price: 6500, priceUnit: 'per_night', rating: 4.1, location: 'Palolem, Goa', startAt: '2026-12-22T14:00', endAt: '2026-12-24T11:00' })
        call(4, 'add_option', { itemId: byTitle('Flight Bengaluru → Goa').id, title: 'IndiGo 6E 512', provider: 'IndiGo', mode: 'flight', price: 5200, priceUnit: 'per_person', startAt: '2026-12-20T06:45', endAt: '2026-12-20T08:20', details: { Flight: '6E 512', From: 'BLR', To: 'GOX', Duration: '1h 35m', Baggage: '15 kg check-in' } })
        call(5, 'add_option', { itemId: byTitle('Cab to South Goa').id, title: 'Prepaid taxi', provider: 'Goa Taxi', mode: 'car', price: 3500, priceUnit: 'total', startAt: '2026-12-22T11:30', endAt: '2026-12-22T14:00', details: { From: 'Candolim', To: 'Palolem' } })
      } else {
        say('I added **two stays** per stop. Ahilya is the premium pick; Casa Anjuna is the value pick.')
        replies(0, ['Research real stays on the web and add the best 3'])
      }
    } else if (/Research real stays/.test(userText)) {
      if (toolResults.length === 0) call(0, 'browser_open', { url: `http://127.0.0.1:${port}/hotel` })
      else if (toolResults.length === 1) {
        const page = toolResults[0].content
        if (!page.includes('Seaside Palms')) say(`Page read failed: ${page.slice(0, 200)}`)
        else {
          call(0, 'browser_click', { text: 'Book now' })
          call(1, 'browser_fill', { field: 'Check-in date', value: '2026-12-20', submit: true })
          call(2, 'browser_fill', { field: 'Card number', value: '4111111111111111' })
          call(3, 'browser_click', { text: 'Continue' })
          call(4, 'add_option', { itemId: stay.id, title: 'Seaside Palms Retreat', url: `http://127.0.0.1:${port}/hotel`, price: 9800, priceUnit: 'per_night', rating: 4.5, reviewCount: 1284, location: 'Candolim Beach, North Goa', pros: ['Free cancellation', 'Pool'], cons: ['Busy beach'], details: { Cancellation: 'Free until 48h before' } })
        }
      } else {
        // Results arrive in call order: open, click, fill (submit), fill (card), click (Continue), add_option.
        const [, click, submit, card, cont] = toolResults.map((t) => t.content)
        const blocked = click.includes('Refused')
        const guards = submit.includes('"submitted":false') && card.includes('Refused') && cont.includes('not clicking')
        say(`Found **Seaside Palms Retreat** on the web. Booking click blocked: ${blocked}. Form guards held: ${guards}.`)
        replies(0, ['Plan the days'])
      }
    } else if (/bookings/.test(userText)) {
      // Attachments: the image arrives as an image part and the PDF as extracted text.
      seen.imageParts = imageParts
      seen.pdfText = userText.includes('XJ29KQ')
      if (!toolResults.length && imageParts && seen.pdfText) {
        call(0, 'add_option', { itemId: plan.items.filter((i) => i.kind === 'stay')[1].id, title: 'Booked via PDF', status: 'booked', price: 19600, priceUnit: 'total', details: { Confirmation: 'XJ29KQ' } })
      } else say(`Read ${imageParts} image and the PDF: confirmation XJ29KQ is ${seen.pdfText ? 'present' : 'missing'}.`)
    } else if (/Plan the days/.test(userText)) {
      if (!toolResults.length) {
        call(0, 'set_day_notes', { date: plan.trip.startDate, notes: 'Arrive, check in, sunset at Candolim beach' })
        call(1, 'set_day_notes', { date: plan.trip.endDate, notes: 'Breakfast, souvenir shopping, fly home' })
      } else say('Your days are planned.')
    } else say('OK.')
    res.end('data: [DONE]\n\n')
  })
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
port = server.address().port

const env = { ...process.env, WAYFINDER_USER_DATA: mkdtempSync(join(tmpdir(), 'wayfinder-')), WAYFINDER_PDF_OUT: shots, WAYFINDER_SKIP_ONBOARDING: '1' }
delete env.ELECTRON_RUN_AS_NODE
const app = await electron.launch({
  args: ['.'],
  env
})
const errors = []
const checks = {}
const page = await app.firstWindow()
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.setViewportSize({ width: 1480, height: 940 })
const shot = (name) => page.screenshot({ path: join(shots, `${name}.png`) })
const tab = async (name) => {
  await page.click(`nav >> text=${name}`)
  await page.waitForTimeout(500)
}
const none = async (selector) => (await page.locator(selector).count()) === 0
const waitPdf = async (match) => {
  const deadline = Date.now() + 15000
  let pdf
  while (Date.now() < deadline && !(pdf = readdirSync(shots).find((f) => f.endsWith('.pdf') && f.includes(match)))) await page.waitForTimeout(300)
  return pdf ? `${pdf} (${statSync(join(shots, pdf)).size} bytes)` : false
}
const viewInfo = () =>
  app.evaluate(({ BrowserWindow }) => {
    const v = BrowserWindow.getAllWindows()[0].contentView.children[0]
    return { visible: v.getVisible(), ...v.getBounds() }
  })

try {
  // ───────── Phase A: classic UI, no AI configured ─────────
  await page.waitForSelector('text=Your trips')
  checks.classicWhenNoAi = await page.isVisible('text=Plan by chat instead')
  await shot('A1-classic-home')

  await page.click('text=New trip')
  await page.fill('input[placeholder="Destinations"]', 'Jaipur')
  await page.fill('input[type=date] >> nth=0', '2026-12-20')
  await page.fill('input[type=date] >> nth=1', '2026-12-24')
  await page.click('text=Create trip')
  await page.waitForSelector('text=Package progress')
  checks.noAiButtonsInClassic = (await none('text=Build package with AI')) && (await none('text=Find options')) && (await none('button:has-text("Assistant")'))

  await page.getByRole('button', { name: 'Add stop', exact: true }).first().click()
  await page.fill('input[placeholder^="e.g. North Goa"]', 'Jaipur (Old City)')
  await page.fill('[role=dialog] input[type=date] >> nth=0', '2026-12-20')
  await page.fill('[role=dialog] input[type=date] >> nth=1', '2026-12-24')
  await page.locator('[role=dialog]').getByRole('button', { name: 'Add stop' }).click()
  await page.waitForSelector('text=4 nights')
  checks.classicStops = await page.isVisible('text=Route & stays')
  await shot('A2-classic-plan')

  const addOption = async (needIndex, name, price) => {
    await page.getByRole('button', { name: 'Add', exact: true }).nth(needIndex).click()
    await page.fill('input[placeholder^="e.g. IndiGo"]', name)
    await page.fill('input[type=number] >> nth=0', String(price))
    await page.selectOption('select >> nth=1', 'per_night')
    await page.click('text=Add option')
    await page.waitForSelector(`main >> text=${name}`)
  }
  await addOption(1, 'Hotel Pearl Palace', 6000)
  await addOption(1, 'Samode Haveli', 9000)
  await shot('A3-classic-options')
  await tab('Compare')
  await page.waitForSelector('text=Best match')
  await shot('A4-classic-compare')
  await tab('Board')
  await shot('A5-classic-board')
  await tab('Budget')
  await tab('Itinerary')
  await page.waitForSelector('text=Sun 20 Dec')
  await page.click('text=Itinerary PDF')
  checks.pdfClassic = await waitPdf('Jaipur')

  // ───────── Phase B: AI-first ─────────
  await page.evaluate((p) => window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${p}/v1`, llmModel: 'mock-model' }), port)
  await page.goto(page.url().split('#')[0])
  await page.waitForSelector('text=Where to')
  checks.aiHomeHero = (await page.isVisible('textarea')) && (await page.isVisible('text=Continue planning')) && (await page.isVisible('text=Prefer forms? Plan manually'))
  await shot('B1-ai-home')

  const prompt = '4 days in Goa this December, 2 of us, relaxed beach trip, budget around 1.2 lakh'
  await page.fill('textarea', prompt)
  await page.click('text=Start planning')
  // The model takes 1.5s to answer; the user's own message must already be on screen.
  await page.waitForSelector('[aria-label="Assistant"] >> text=4 days in Goa this December', { timeout: 900 })
  checks.firstMessageInstant = await none('[aria-label="Assistant"] >> text=Love it')
  await shot('B2a-first-message')

  await page.waitForSelector('h1:has-text("Goa beach escape")', { timeout: 20000 })
  await page.waitForSelector('[aria-label="Suggested replies"] >> text=Relaxed beach vibe', { timeout: 20000 })
  checks.briefPills = (await page.isVisible('text=20 Dec – 24 Dec · 4 nights')) && (await page.isVisible('text=₹1,20,000 budget'))
  checks.quickReplies = true
  const tripId = await page.evaluate(async () => (await window.api.trips.list()).find((t) => t.name === 'Goa beach escape').id)

  // The core of the plan: separate bases with a transfer between, check-in/out per stay.
  checks.routeStops = (await page.isVisible('[aria-label="Route"] >> text=North Goa (Candolim)')) && (await page.isVisible('[aria-label="Route"] >> text=South Goa (Palolem)'))
  checks.stopNights = (await page.locator('[aria-label="Route"] >> text=2 nights').count()) === 2
  checks.legBlocks =
    (await page.isVisible('text=Getting to North Goa (Candolim)')) &&
    (await page.isVisible('text=North Goa (Candolim) → South Goa (Palolem)')) &&
    (await page.isVisible('text=Heading home from South Goa (Palolem)'))
  checks.stayPerStop = (await page.isVisible('text=Stay in Candolim')) && (await page.isVisible('text=Stay in Palolem'))
  checks.planChecksShown = await page.getByText(/\d+ optimization tips?/).isVisible()
  const stored = await page.evaluate(async (id) => {
    const t = (await window.api.trips.list()).find((x) => x.id === id)
    const items = await window.api.items.list(id)
    return { stops: t.stops.length, stayItemsLinked: items.filter((i) => i.kind === 'stay' && i.stopId).length }
  }, tripId)
  checks.stopsStored = stored.stops === 2 && stored.stayItemsLinked === 2
  checks.progressiveTabsEarly = (await none('nav >> text=Compare')) && (await none('nav >> text=Map')) && (await page.isVisible('nav >> text=Itinerary'))
  await shot('B2-ai-route')

  // Resizable, maximizable panels
  const sep = page.locator('[aria-label="Resize chat"]')
  const before = await sep.boundingBox()
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
  await page.mouse.down()
  await page.mouse.move(before.x + 140, before.y + before.height / 2, { steps: 6 })
  await page.mouse.up()
  const after = await sep.boundingBox()
  checks.chatResized = Math.abs(after.x - before.x - 140) < 12 && JSON.parse(await page.evaluate(() => localStorage.getItem('wayfinder.layout'))).chatWidth > 500
  await page.dblclick('[aria-label="Resize chat"]')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('wayfinder.layout')).chatWidth === 440)
  checks.resizeReset = true

  await page.fill('[aria-label="Assistant"] textarea', 'draft that must survive layout changes')
  await page.click('[aria-label="Maximize chat"]')
  await page.waitForSelector('[aria-label="Show trip"]')
  checks.chatMaximized = (await none('nav >> text=Trip')) || !(await page.locator('section nav').first().isVisible())
  await shot('B2b-chat-maximized')
  await page.click('[aria-label="Restore chat"]')
  await page.waitForSelector('nav >> text=Trip')
  checks.draftSurvivesLayout = (await page.inputValue('[aria-label="Assistant"] textarea')) === 'draft that must survive layout changes'
  await page.fill('[aria-label="Assistant"] textarea', '')
  await page.click('[aria-label="Maximize trip view"]')
  await page.waitForSelector('[aria-label="Open assistant"]')
  checks.canvasMaximized = !(await page.locator('[aria-label="Assistant"] textarea').isVisible())
  await shot('B2c-canvas-maximized')
  await page.click('[aria-label="Restore trip view"]')
  await page.waitForSelector('[aria-label="Assistant"] textarea')

  await page.click('[aria-label="Suggested replies"] >> text=Relaxed beach vibe')
  await page.waitForSelector('[aria-label="Suggested replies"] >> text=Find stays', { timeout: 15000 })
  await page.click('[aria-label="Suggested replies"] >> text=Find stays')
  await page.waitForSelector('text=value pick', { timeout: 15000 })
  await page.waitForSelector('nav >> text=Compare', { timeout: 5000 })
  checks.tabsAppearWithContent = (await page.isVisible('nav >> text=Map')) && (await page.isVisible('nav >> text=Compare'))
  checks.richStayCards = (await page.locator('text=Check-in').count()) >= 4 && (await page.isVisible('text=Ahilya by the Sea'))
  checks.richFlightCard = (await page.isVisible('text=06:45')) && (await page.isVisible('text=08:20')) && (await page.isVisible('text=1h 35m')) && (await page.isVisible('text=BLR'))
  checks.richTransferCard = (await page.isVisible('text=Goa Taxi')) && (await page.isVisible('text=11:30'))
  await shot('B3-ai-options')
  await page.locator('text=Ahilya by the Sea').first().scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await shot('B3b-stay-cards')
  await page.locator('[aria-label="Route"] >> text=Heading home').scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await shot('B3c-route-end')
  await page.locator('[aria-label="Trip summary"] h2').first().scrollIntoViewIfNeeded()

  await tab('Compare')
  await page.waitForSelector('text=Best match')
  await page.click('button:has-text("Choose") >> nth=1')
  await page.waitForTimeout(400)
  await shot('B4-ai-compare')
  checks.budgetTabAfterChoice = await page.isVisible('nav >> text=Budget')
  await page.evaluate(async (id) => {
    const o = (await window.api.options.list(id)).find((x) => x.title === 'Dwarka Eco Beach Resort')
    await window.api.options.choose(o.id)
  }, tripId)
  await tab('Trip')
  await page.waitForTimeout(400)
  checks.planChecksClear = await none('text=Choose where to stay in')
  await shot('B4b-route-chosen')

  // Unified trip header: budget and completion for each part of the package.
  const summary = page.getByRole('region', { name: 'Trip summary', exact: true })
  const pkgText = async () => (await summary.innerText()).replace(/\s+/g, ' ')
  const t1 = await pkgText()
  checks.packageCardShown = await summary.isVisible()
  checks.packageTravelProgress = /Travel.*0\s*\/\s*3.*Legs/i.test(t1)
  checks.packageStayProgress = /Stay.*4\s*\/\s*4.*Nights/i.test(t1)
  checks.packageActivityProgress = /Activities.*0\s*\/\s*1.*Selected/i.test(t1)
  const routeText = await page.locator('[aria-label="Route"]').innerText()
  checks.packageLinesNamed = ['Casa Anjuna', 'Dwarka Eco Beach Resort', 'Flight home'].every(name => routeText.includes(name))
  await shot('B4b2-package-card')

  // Responsive: the unified header remains above the views and within the canvas.
  const box = (sel) => page.locator(sel).first().boundingBox()
  const rail = await summary.boundingBox()
  const tabsAt = await box('[role=tablist]')
  checks.wideSummaryAbovePlan = rail.y + rail.height <= tabsAt.y + 2
  await page.setViewportSize({ width: 820, height: 800 })
  await page.waitForTimeout(500)
  const railN = await summary.boundingBox()
  const tabsN = await box('[role=tablist]')
  checks.narrowLayoutStacked = railN.y < tabsN.y && railN.x + railN.width <= 820
  checks.noSidewaysScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  await shot('B4b3-narrow')
  await page.setViewportSize({ width: 1480, height: 940 })
  await page.waitForTimeout(400)

  // Header stats are shortcuts to the corresponding detailed views.
  await summary.getByRole('button', { name: /Stay.*4\s*\/\s*4.*Nights/i }).click()
  await page.locator('section[aria-label="Stays"]').waitFor()
  checks.headerStayShortcut = page.url().includes('view=stays')
  await page.getByRole('tab', { name: /^Route/ }).click()

  // Three ways to see the plan, each in chronological order.
  await page.click('[role=tab]:has-text("Travel")')
  await page.waitForSelector('section[aria-label="Travel"]')
  const order = async (sel, names) => {
    const text = await page.locator(sel).innerText()
    const at = names.map((n) => text.indexOf(n))
    return at.every((i) => i >= 0) && at.every((v, i) => i === 0 || v > at[i - 1])
  }
  checks.travelViewChronological = await order('section[aria-label="Travel"]', ['Flight Bengaluru → Goa', 'Cab to South Goa', 'Flight home'])
  await shot('B4c1-travel-view')
  await page.click('[role=tab]:has-text("Stays")')
  await page.waitForSelector('section[aria-label="Stays"]')
  checks.staysViewChronological = await order('section[aria-label="Stays"]', ['Stay in Candolim', 'Stay in Palolem'])
  checks.staysViewNights = (await page.locator('section[aria-label="Stays"] >> text=2 nights').count()) >= 2
  await shot('B4c2-stays-view')
  await page.click('[role=tab]:has-text("Activities")')
  await page.waitForSelector('section[aria-label="Activities"] >> text=Beach hopping')
  await page.click('[role=tab]:has-text("Route")')

  // Details page for one need: shortlist, choose, finalize.
  await page.evaluate(async id => {
    const need = (await window.api.items.list(id)).find(item => item.title === 'Flight Bengaluru → Goa')
    for (const [title, price] of [['Morning flight alternative', 6100], ['Afternoon flight alternative', 6800]]) {
      await window.api.options.create({ itemId: need.id, title, price, priceUnit: 'per_person', mode: 'flight', startAt: '2026-12-20T09:00', endAt: '2026-12-20T10:30' })
    }
  }, tripId)
  await page.click('[role=tab]:has-text("Travel")')
  await page.click('a[aria-label="View all options for Flight Bengaluru → Goa"]')
  await page.waitForSelector('h1:has-text("Flight Bengaluru → Goa")')
  checks.needPageUrl = page.url().includes('/need/')
  checks.needPageSiblings = await page.isVisible('nav[aria-label$="needs"] >> text=Flight home')
  const acts = '[aria-label="Option actions"]'
  await page.click(`${acts} >> button:has-text("Shortlist")`)
  await page.waitForSelector(`${acts} >> button[aria-pressed="true"]:has-text("Shortlisted")`)
  await page.click(`${acts} >> button:has-text("Choose")`)
  await page.waitForSelector(`${acts} >> button:has-text("In package")`)
  await page.click(`${acts} >> button:has-text("Mark booked")`)
  await page.waitForSelector(`${acts} >> button[aria-pressed="true"]:has-text("Booked")`)
  checks.needPageFinalize = await page.isVisible('text=Booked:')
  await shot('B4c3-need-page')
  await page.click('nav >> text=Trip')
  await summary.waitFor()
  const t2 = await pkgText()
  checks.packageTravelAfterBooking = /Travel.*1\s*\/\s*3.*Legs/i.test(t2) && (await page.locator('[aria-label="Route"]').getByText('Booked', { exact: true }).count()) >= 1

  // Cross-comparison of every stay.
  await page.click('[role=tab]:has-text("Stays")')
  await page.click('text=Compare all stays')
  await page.waitForSelector('h2:has-text("All stays, in order")')
  checks.crossCompareColumns = (await page.locator('thead th').count()) === 5 && (await page.isVisible('thead >> text=Stay in Candolim')) && (await page.isVisible('thead >> text=Stay in Palolem'))
  await shot('B4c4-cross-compare')

  // The way home is a first-class gap: removing it shows a missing leg, which can be added from the card.
  await page.evaluate(async (id) => {
    const it = (await window.api.items.list(id)).find((i) => i.title === 'Flight home')
    await window.api.items.remove(it.id)
  }, tripId)
  await tab('Trip')
  await summary.waitFor()
  await page.getByRole('tab', { name: /^Travel/ }).click()
  await page.getByText('Not planned yet', { exact: true }).waitFor()
  const t3 = await pkgText()
  const travel = page.locator('section[aria-label="Travel"]')
  checks.missingReturnShown = /Travel.*1\s*\/\s*3.*Legs/i.test(t3) && (await travel.innerText()).includes('Heading home from South Goa (Palolem)')
  await shot('B4c5-missing-return')
  await travel.getByRole('button', { name: 'Plan with AI', exact: true }).click()
  await page.waitForSelector('[data-ask-cue]', { timeout: 1500 })
  checks.askCueFlies = true
  await page.waitForSelector('[data-ask-cue]', { state: 'detached', timeout: 3000 })
  checks.askCueCleansUp = true
  await page.waitForSelector('[aria-label="Send"]', { timeout: 20000 })
  await travel.getByRole('button', { name: 'Add manually', exact: true }).click()
  const addNeed = page.getByRole('dialog')
  await addNeed.getByPlaceholder('e.g. Transfer Candolim → Palolem').fill('Flight home')
  await addNeed.getByRole('button', { name: 'Add', exact: true }).click()
  await page.waitForFunction(async id => (await window.api.items.list(id)).some(item => item.title === 'Flight home'), tripId)
  checks.missingLegCreated = true
  await tab('Trip')

  // Recommendations: the assistant's picks, capped by how many options a need has, with the reason on hover or click.
  const badges = page.locator('button[aria-label$=": why"]')
  await page.waitForSelector('button[aria-label="Recommended: why"]')
  checks.recommendedOnePerTwoOptions = (await badges.count()) === 2
  await page.locator('button[aria-label="Recommended: why"]').first().hover()
  await page.waitForSelector('text=Best fit for a relaxed beach trip', { timeout: 3000 })
  checks.recommendReasonOnHover = true
  await page.mouse.move(5, 5)
  await page.waitForTimeout(400)
  await page.locator('button[aria-label="Recommended: why"]').first().click()
  await page.mouse.move(5, 5)
  await page.waitForTimeout(400)
  checks.recommendReasonPinnedOnClick = (await page.isVisible('text=Best fit for a relaxed beach trip')) && (await none('[role=dialog]'))
  await shot('B4c6-recommended')
  await page.keyboard.press('Escape')
  const actId = await page.evaluate(async (id) => (await window.api.items.list(id)).find((i) => i.title === 'Beach hopping').id, tripId)
  const made = []
  const addRec = async (n, rank) =>
    made.push(await page.evaluate(async ({ actId, n, rank }) => (await window.api.options.create({ itemId: actId, title: `Beach ${n}`, price: 0, recommendRank: rank, recommendReason: `Reason ${n}` })).id, { actId, n, rank }))
  await page.evaluate((h) => (location.hash = h), `/trip/${tripId}/need/${actId}`)
  await page.waitForSelector('h1:has-text("Beach hopping")')
  await addRec(1, 1)
  await addRec(2, 2)
  await addRec(3, 3)
  await page.waitForTimeout(500)
  const counts = [await badges.count()]
  await addRec(4, null)
  await addRec(5, null)
  await page.waitForTimeout(500)
  counts.push(await badges.count())
  await addRec(6, null)
  await addRec(7, null)
  await page.waitForTimeout(500)
  counts.push(await badges.count())
  checks.recommendCountByOptions = counts.join() === '1,2,3'
  checks.recommendNumbered = (await page.isVisible('button[aria-label="Recommended #1: why"]')) && (await page.isVisible('button[aria-label="Recommended #3: why"]'))
  await shot('B4c7-recommended-three')
  for (const id of made) await page.evaluate((id) => window.api.options.remove(id), id)
  await tab('Trip')

  // Attachments: a booking PDF and a ticket screenshot
  const fx = mkdtempSync(join(tmpdir(), 'wayfinder-fx-'))
  const fixtures = await app.evaluate(async ({ BrowserWindow }) => {
    const make = async (html, w, h) => {
      const win = new BrowserWindow({ show: false, width: w, height: h, webPreferences: { offscreen: true } })
      await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      await new Promise((r) => setTimeout(r, 400))
      return win
    }
    const pdfWin = await make('<html><body style="font:16px sans-serif"><h1>Hotel booking confirmation</h1><p>Dwarka Eco Beach Resort, Palolem</p><p>Confirmation number: XJ29KQ</p><p>Check-in 22 Dec 2026 14:00, check-out 24 Dec 2026 11:00</p><p>Total paid: INR 19,600</p></body></html>', 800, 600)
    const pdf = (await pdfWin.webContents.printToPDF({})).toString('base64')
    const imgWin = await make('<body style="margin:0;background:#fff;font:bold 30px sans-serif;padding:30px">IndiGo 6E 512<br>BLR to GOX<br>20 Dec 2026 06:45</body>', 700, 300)
    const png = (await imgWin.webContents.capturePage()).toPNG().toString('base64')
    pdfWin.destroy()
    imgWin.destroy()
    return { pdf, png }
  })
  writeFileSync(join(fx, 'booking.pdf'), Buffer.from(fixtures.pdf, 'base64'))
  writeFileSync(join(fx, 'ticket.png'), Buffer.from(fixtures.png, 'base64'))
  await page.setInputFiles('input[aria-label="Attach files"]', [join(fx, 'booking.pdf'), join(fx, 'ticket.png')])
  await page.waitForSelector('[aria-label="Attachments"] >> text=booking.pdf', { timeout: 20000 })
  await page.waitForSelector('[aria-label="Attachments"] >> text=ticket.png')
  checks.attachmentChips = (await page.locator('[aria-label="Attachments"] img').count()) === 2
  await shot('B4c-attachments')
  await page.fill('[aria-label="Assistant"] textarea', 'Add these bookings')
  await page.press('[aria-label="Assistant"] textarea', 'Enter')
  await page.waitForSelector('text=confirmation XJ29KQ', { timeout: 20000 }).catch(() => undefined)
  await page.waitForSelector('[aria-label="Send"]', { timeout: 20000 })
  checks.attachmentsReachedModel = seen.imageParts === 1 && seen.pdfText
  const booked = await page.evaluate(async (id) => (await window.api.options.list(id)).find((o) => o.title === 'Booked via PDF'), tripId)
  checks.bookingFromDocument = !!booked && booked.status === 'booked' && booked.details.Confirmation === 'XJ29KQ'
  checks.attachmentBubble = (await page.locator('[aria-label="Assistant"] img').count()) >= 2
  await shot('B4d-after-attachments')

  // research: the canvas should switch to the browser by itself
  await page.click('[aria-label="Assistant"] >> text=Research real stays on the web and add the best 3').catch(async () => {
    await page.fill('[aria-label="Assistant"] textarea', 'Research real stays on the web and add the best 3')
    await page.press('[aria-label="Assistant"] textarea', 'Enter')
  })
  await page.waitForURL(url => url.hash.endsWith('/browse'), { timeout: 15000 })
  checks.autoOpenedBrowser = page.url().endsWith('/browse')
  checks.autoNavAnnounced = await page.isVisible('[role=status]:has-text("opened the browser")')
  checks.autoNavTabFlash = ((await page.locator('nav a:has-text("Browser")').first().getAttribute('class')) ?? '').includes('animate-tab-flash')
  await page.waitForSelector('text=Booking click blocked', { timeout: 30000 })
  await page.waitForURL(url => !url.hash.endsWith('/browse'), { timeout: 5000 })
  checks.returnsToOriginAfterResearch = true
  await tab('Browser')
  checks.bookingClickBlocked = await page.isVisible('text=Booking click blocked: true')
  checks.bookingFormGuards = await page.isVisible('text=Form guards held: true')
  const researched = await page.evaluate(async (id) => (await window.api.options.list(id)).find((o) => o.title === 'Seaside Palms Retreat'), tripId)
  checks.researchedOption = !!researched && researched.url.endsWith('/hotel') && researched.source === 'ai'
  const state = await page.evaluate(() => window.api.browser.getState())
  checks.browserOnHotelPage = state.url.endsWith('/hotel') && state.title.startsWith('Seaside Palms')
  await page.waitForTimeout(600)
  await shot('B5-ai-browser')
  const png = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().endsWith('/hotel'))
    return wc ? (await wc.capturePage()).toPNG().toString('base64') : null
  })
  if (png) writeFileSync(join(shots, 'B5b-research-view.png'), Buffer.from(png, 'base64'))
  const onBrowse = await viewInfo()
  const hostBox = await page.evaluate(() => {
    const r = document.querySelector('main .pointer-events-none.absolute.inset-0').getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width) }
  })
  checks.browserViewPlaced = onBrowse.visible && Math.abs(onBrowse.x - hostBox.x) <= 1 && Math.abs(onBrowse.y - hostBox.y) <= 1 && Math.abs(onBrowse.width - hostBox.width) <= 1

  // the native browser must follow the divider and hide while the canvas is not shown
  await page.click('[aria-label="Maximize chat"]')
  await page.waitForTimeout(500)
  checks.browserHiddenWhenChatMaximized = !(await viewInfo()).visible
  await page.click('[aria-label="Restore chat"]')
  await page.waitForTimeout(500)
  checks.browserBackAfterRestore = (await viewInfo()).visible

  await page.click('text=Save as option')
  await page.waitForSelector('text=Add an option')
  checks.draftPrefilled = (await page.inputValue('input[placeholder^="https"]')).endsWith('/hotel')
  checks.optionFormCollapsed = (await page.isVisible('text=More details')) && (await none('text=Rating (0–5)'))
  checks.browserHiddenUnderDialog = !(await viewInfo()).visible
  await shot('B6-option-dialog')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  checks.browserShownAfterDialog = (await viewInfo()).visible

  await tab('Itinerary')
  checks.browserHiddenOffTab = !(await viewInfo()).visible
  await page.waitForSelector('text=Sun 20 Dec')
  checks.movingDay = await page.isVisible('text=Moving day: North Goa (Candolim) → South Goa (Palolem)')
  checks.checkoutAndCheckin = (await page.isVisible('text=Check out · Casa Anjuna')) && (await page.isVisible('text=Check in · Dwarka Eco Beach Resort'))
  await page.click('text=Plan days with AI')
  await page.waitForSelector('text=Your days are planned', { timeout: 15000 })
  await page.waitForTimeout(500)
  const dayNote = page.getByText('Arrive, check in, sunset at Candolim beach', { exact: true })
  await dayNote.waitFor()
  await dayNote.click()
  checks.dayNotes = (await page.getByPlaceholder('Plan for the day: morning, lunch spot, sunset…').inputValue()).includes('sunset at Candolim')
  await shot('B7-ai-itinerary')

  await tab('Map')
  await page.waitForSelector('.leaflet-marker-icon', { timeout: 10000 })
  await page.click('main >> button:has-text("All")')
  await page.waitForFunction(() => document.querySelectorAll('.leaflet-marker-icon').length >= 3, null, { timeout: 20000 }).catch(() => undefined)
  checks.mapMarkers = (await page.locator('.leaflet-marker-icon').count()) >= 3
  await page.locator('canvas.maplibregl-canvas').waitFor()
  checks.mapCanvasLoaded = await page.locator('canvas.maplibregl-canvas').evaluate(canvas => canvas.width > 0 && canvas.height > 0)
  await page.waitForTimeout(2500)
  await shot('B8-ai-map')

  await page.click('[aria-label="Download itinerary PDF"]')
  checks.pdfAi = await waitPdf('Goa beach escape')

  // The conversation, with attachments, survives a reload.
  await page.reload()
  await page.waitForSelector('[aria-label="Assistant"] textarea')
  // Older messages are paginated; load them before asserting the first turn survived.
  const firstMessage = page.locator('[aria-label="Assistant"]').getByText(prompt, { exact: true })
  for (let n = 0; n < 10 && !(await firstMessage.count()); n++) {
    const earlier = page.getByRole('button', { name: 'Load earlier messages', exact: true })
    if (!(await earlier.count())) break
    const count = await page.locator('[aria-label="Assistant"] .prose-chat').count()
    await earlier.click()
    await page.waitForFunction(({ before, prompt }) =>
      document.querySelectorAll('[aria-label="Assistant"] .prose-chat').length > before ||
      document.querySelector('[aria-label="Assistant"]')?.textContent.includes(prompt), { before: count, prompt })
  }
  checks.conversationStored =
    (await page.isVisible('[aria-label="Assistant"] >> text=4 days in Goa this December')) && (await page.isVisible('[aria-label="Assistant"] >> text=Add these bookings')) && (await page.isVisible('[aria-label="Assistant"] >> text=booking.pdf'))
  await shot('B8b-after-reload')

  // switching between the two ways, any time
  await tab('Trip')
  await page.click('[aria-label="Interface"] >> text=Classic')
  await page.waitForSelector('nav >> text=Board')
  checks.switchToClassic = true
  await shot('B9-classic-with-ai')
  checks.assistantPanelInClassic = await page.isVisible('button:has-text("Assistant"), button:has-text("Hide assistant")')
  await page.click('[aria-label="Interface"] >> text=AI')
  await page.waitForSelector('h1:has-text("Goa beach escape")')
  checks.switchBackToAi = true

  const failed = Object.entries(checks).filter(([, v]) => v === false)
  if (errors.length) failed.push(['rendererErrors', false])
  console.log(JSON.stringify({ ok: failed.length === 0, failed: failed.map(([k]) => k), checks, errors, shots }))
  if (failed.length) process.exitCode = 1
} catch (err) {
  await shot('failure').catch(() => undefined)
  console.log(JSON.stringify({ ok: false, error: String(err), checks, errors, shots }))
  process.exitCode = 1
} finally {
  await app.close()
  server.close()
}
