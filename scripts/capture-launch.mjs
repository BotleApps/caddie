// Guided launch recording: real typing, real assistant tool execution and visible progress.
// The local model response is staged demo data, not live travel-price research.
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as hold } from 'node:timers/promises'
import { chromium } from 'playwright'
import { recordWalkthrough } from './record-walkthrough.mjs'
import { demoCoordinates } from './demo-trip.mjs'

const root = resolve(import.meta.dirname, '..')
const output = join(root, 'launch/media-studio/public/capture')
mkdirSync(output, { recursive: true })
const data = mkdtempSync(join(tmpdir(), 'caddie-launch-'))
const electron = createRequire(import.meta.url)('electron')
const env = { ...process.env, WAYFINDER_USER_DATA: data, WAYFINDER_SKIP_ONBOARDING: '1' }
delete env.ELECTRON_RUN_AS_NODE
const markers = []
let startedAt = 0, step = 0, finishing = 0, child, browser, page
const mark = name => { const at = (Date.now() - startedAt) / 1000; markers.push({ name, at }); console.log(`${name}: ${at.toFixed(2)}s`) }
const prompt = 'Plan 4 nights in Goa from Bengaluru, 20–24 December. Two adults, one child and my dad. Budget ₹1.8 lakh. Beach time, easy walks and family stays.'
const closingPrompt = 'Choose the recommended options. Build the itinerary and a packing checklist.'

const server = createServer((req, res) => {
  if (req.url.endsWith('/models')) {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ data: [{ id: 'guided-demo' }] }))
  }
  let body = ''
  req.on('data', chunk => { body += chunk })
  req.on('end', async () => {
    try {
      const { messages } = JSON.parse(body)
      const plan = JSON.parse(messages[0].content.match(/<plan>\n(.*)\n<\/plan>/s)[1])
      const last = messages.findLast(message => message.role === 'user')
      const text = typeof last.content === 'string' ? last.content : last.content.map(part => part.text ?? '').join(' ')
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const send = delta => res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`)
      const say = async text => {
        for (const word of text.split(' ')) { send({ content: word + ' ' }); await hold(48) }
      }
      let index = 0
      const tool = (name, args) => send({ tool_calls: [{ index: index++, id: `demo_${step}_${finishing}_${index}`, function: { name, arguments: JSON.stringify(args) } }] })
      const need = title => plan.items.find(item => item.title === title)?.id
      const option = (itemId, values) => tool('add_option', { itemId, currency: 'INR', notes: 'Guided demo: illustrative option, not a live quote.', ...values })
      if (text.includes('Choose the recommended')) {
        if (finishing++ === 0) {
          mark('assemble')
          await say('I’m adding the recommended options to your package, then organising each day and what to pack.')
          for (const item of plan.items) {
            const options = item.options ?? []
            const pick = options.find(option => option.recommendRank === 1) ?? options[0]
            if (pick) tool('choose_option', { optionId: pick.id })
          }
          tool('set_day_notes', { date: '2026-12-20', notes: 'Morning flight to Goa. Settle into Candolim, then take an easy sunset walk.' })
          tool('set_day_notes', { date: '2026-12-21', notes: 'Fort Aguada in the morning. Keep the afternoon free for the beach and pool.' })
          tool('set_day_notes', { date: '2026-12-22', notes: 'Move to Panaji after breakfast. Explore Fontainhas in the cooler late afternoon.' })
          tool('set_prepare_checklist', { items: [
            { text: 'Photo ID for all four travellers', group: 'Documents' },
            { text: 'Save flight tickets and stay details offline', group: 'Documents' },
            { text: 'Comfortable walking shoes', group: 'Clothing' },
            { text: 'Swimwear and sun hats', group: 'Clothing' },
            { text: 'Sunscreen and refillable water bottles', group: 'Health & comfort' },
            { text: 'Regular medicines and a small first-aid kit', group: 'Health & comfort' },
            { text: 'Confirm check-in times and airport transfers', group: 'Before departure' },
            { text: 'Share the itinerary with the family', group: 'Before departure' }
          ] })
        } else {
          await say('Your package, itinerary and checklist are ready to review. Every choice stays editable. You make the bookings yourself.')
        }
      } else {
        const stage = step++
        if (stage === 0) {
          mark('brief')
          await say('I’ll turn that into a family plan: two relaxed bases, flight options, stays and easy activities. First, the route.')
          tool('update_trip', { name: 'Goa, at our own pace', destinations: ['Goa'], origin: 'Bengaluru', startDate: '2026-12-20', endDate: '2026-12-24', adults: 2, children: 1, seniors: 1, budget: 180000, currency: 'INR', preferences: 'Beach time, easy walks and family-friendly stays.' })
          tool('add_stop', { name: 'Candolim', startDate: '2026-12-20', endDate: '2026-12-22', notes: 'Beach mornings and a relaxed first base.' })
          tool('add_stop', { name: 'Panaji', startDate: '2026-12-22', endDate: '2026-12-24', notes: 'Heritage lanes and riverside cafés.' })
        } else if (stage === 1) {
          mark('route')
          await say('Two nights in Candolim, then two in Panaji. I’m adding the stays and journey legs so each part has a place.')
          const north = plan.stops.find(stop => stop.name === 'Candolim').id
          const city = plan.stops.find(stop => stop.name === 'Panaji').id
          for (const input of [
            { kind: 'transport', title: 'Bengaluru → Goa', from: 'Bengaluru', to: 'Candolim', startDate: '2026-12-20' },
            { kind: 'stay', title: 'Two nights in Candolim', stopId: north, startDate: '2026-12-20', endDate: '2026-12-22' },
            { kind: 'transport', title: 'Candolim → Panaji', from: 'Candolim', to: 'Panaji', startDate: '2026-12-22' },
            { kind: 'stay', title: 'Two nights in Panaji', stopId: city, startDate: '2026-12-22', endDate: '2026-12-24' },
            { kind: 'transport', title: 'Goa → Bengaluru', from: 'Panaji', to: 'Bengaluru', startDate: '2026-12-24' },
            { kind: 'activity', title: 'Candolim sunset walk', stopId: north, startDate: '2026-12-20' },
            { kind: 'activity', title: 'Fort Aguada visit', stopId: north, startDate: '2026-12-21' },
            { kind: 'activity', title: 'Fontainhas heritage walk', stopId: city, startDate: '2026-12-22' }
          ]) tool('add_item', input)
        } else if (stage === 2) {
          mark('stays')
          await say('Now the stay options: compare cost, location and flexibility. Cove Garden is the balanced family pick in this example.')
          for (const [title, price, rating, scores, rank] of [
            ['Cove Garden Stay', 7800, 4.7, { location: 9, comfort: 9, flexibility: 8 }, 1],
            ['Palm Court Retreat', 6200, 4.3, { location: 7, comfort: 7, flexibility: 9 }, 2],
            ['Sea Glass Suites', 11200, 4.8, { location: 10, comfort: 9, flexibility: 5 }, 3]
          ]) option(need('Two nights in Candolim'), { title, provider: 'Example stay', price, priceUnit: 'per_night', rating, scores, recommendRank: rank, recommendReason: 'Family space, easy beach access and a clear cancellation trade-off.', location: 'Candolim', lat: 15.5198, lng: 73.7638, startAt: '2026-12-20T14:00', endAt: '2026-12-22T11:00', pros: ['Family room', 'Breakfast included'], cons: ['Confirm the final room and cancellation terms'] })
          option(need('Two nights in Panaji'), { title: 'Courtyard House', price: 8600, priceUnit: 'per_night', rating: 4.6, recommendRank: 1, location: 'Panaji', lat: 15.4935, lng: 73.8311, startAt: '2026-12-22T14:00', endAt: '2026-12-24T11:00' })
        } else if (stage === 3) {
          mark('flights')
          await say('Adding flights and the transfer next. The per-person fares stay separate from the cost for the whole family.')
          option(need('Bengaluru → Goa'), { title: 'Morning nonstop · BLR → GOI', provider: 'Sample Air', mode: 'flight', price: 6200, priceUnit: 'per_person', startAt: '2026-12-20T08:10', endAt: '2026-12-20T09:25', recommendRank: 1, lat: 15.3808, lng: 73.8314, location: 'Goa Airport', details: { From: 'BLR', To: 'GOI', Duration: '1h 15m', Baggage: '15 kg + cabin bag' } })
          option(need('Bengaluru → Goa'), { title: 'Afternoon flight alternative', provider: 'Sample Air', mode: 'flight', price: 5800, priceUnit: 'per_person', startAt: '2026-12-20T14:00', endAt: '2026-12-20T15:20', lat: 15.3808, lng: 73.8314, location: 'Goa Airport', details: { From: 'BLR', To: 'GOI', Duration: '1h 20m' } })
          option(need('Candolim → Panaji'), { title: 'Private family transfer', mode: 'car', price: 1200, priceUnit: 'total', startAt: '2026-12-22T11:00', endAt: '2026-12-22T11:45', lat: 15.4909, lng: 73.8278, location: 'Panaji' })
          option(need('Goa → Bengaluru'), { title: 'Afternoon nonstop · GOI → BLR', provider: 'Sample Air', mode: 'flight', price: 5900, priceUnit: 'per_person', startAt: '2026-12-24T15:00', endAt: '2026-12-24T16:15', lat: 15.3808, lng: 73.8314, location: 'Goa Airport', details: { From: 'GOI', To: 'BLR', Duration: '1h 15m' } })
        } else if (stage === 4) {
          mark('activities')
          await say('Finishing with three gentle activities. There’s room for beach time, a fort visit and a heritage walk, without packing every hour.')
          for (const [title, date, start, end, price, lat, lng] of [
            ['Candolim sunset walk', '2026-12-20', '17:00', '18:00', 0, 15.517, 73.761],
            ['Fort Aguada visit', '2026-12-21', '09:00', '10:30', 800, 15.4925, 73.7739],
            ['Fontainhas heritage walk', '2026-12-22', '16:00', '17:30', 1600, 15.493, 73.832]
          ]) option(need(title), { title, price, priceUnit: 'total', startAt: `${date}T${start}`, endAt: `${date}T${end}`, lat, lng, location: title, highlight: 'Bring comfortable shoes, water and sun protection.' })
        } else {
          await say('Your first options are ready. Open Compare to see the trade-offs. Pick a stay, then ask me to assemble the recommended package and checklist.')
        }
      }
      await hold(600)
      res.end('data: [DONE]\n\n')
    } catch (error) { console.error(error); res.end('data: [DONE]\n\n') }
  })
})

try {
  execFileSync(electron, ['-e', `const db=require('better-sqlite3')(process.argv[1]);db.exec('CREATE TABLE geocache(query TEXT PRIMARY KEY,lat REAL,lng REAL)');for(const row of JSON.parse(process.argv[2]))db.prepare('INSERT INTO geocache VALUES(?,?,?)').run(...row);db.close()`, join(data, 'wayfinder.db'), JSON.stringify(demoCoordinates)], { cwd: root, env: { ...env, ELECTRON_RUN_AS_NODE: '1' } })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  child = spawn(electron, [root, '--remote-debugging-port=0'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Electron did not start')), 30000)
    child.once('error', reject)
    let log = ''
    child.stderr.on('data', chunk => { log += chunk; const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) { clearTimeout(timer); resolve(match[1]) } })
  })
  browser = await chromium.connectOverCDP(endpoint)
  const context = browser.contexts()[0]
  page = context.pages()[0] ?? await context.waitForEvent('page')
  page.setDefaultTimeout(30000)
  await page.setViewportSize({ width: 1680, height: 1050 })
  await page.getByRole('heading', { name: 'Your trips' }).waitFor()
  await page.evaluate(port => window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${port}/v1`, llmModel: 'guided-demo', uiMode: 'ai' }), server.address().port)
  await page.evaluate(() => localStorage.setItem('wayfinder.layout', JSON.stringify({ view: 'split', chatWidth: 440, side: 'left', sized: true })))
  await page.reload()
  await page.getByRole('heading', { name: 'Where to next?' }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  startedAt = Date.now()
  const finish = await recordWalkthrough(page, join(data, 'frames'))
  mark('home')
  await hold(700)
  mark('typing')
  await page.locator('textarea').pressSequentially(prompt, { delay: 43 })
  mark('prompt-complete')
  await hold(1100)
  await page.getByRole('button', { name: 'Start planning', exact: true }).click()
  mark('submitted')
  await page.getByText('Your first options are ready.', { exact: false }).waitFor({ timeout: 60000 })
  await page.getByRole('button', { name: 'Send', exact: true }).waitFor()
  mark('options-ready')
  await hold(1800)
  const trip = await page.evaluate(async () => (await window.api.trips.list())[0])
  const stay = await page.evaluate(async id => (await window.api.items.list(id)).find(item => item.title === 'Two nights in Candolim'), trip.id)
  await page.getByRole('link', { name: 'Compare', exact: true }).click()
  await page.evaluate(({ tripId, stayId }) => { location.hash = `#/trip/${tripId}/compare?item=${stayId}` }, { tripId: trip.id, stayId: stay.id })
  await page.getByText('Best match', { exact: true }).first().waitFor()
  mark('compare')
  await hold(2200)
  await page.getByRole('button', { name: 'Choose', exact: true }).first().click()
  mark('choice')
  await hold(1800)
  await page.getByRole('link', { name: 'Trip', exact: true }).click()
  mark('follow-up')
  await page.locator('[aria-label="Assistant"] textarea').pressSequentially(closingPrompt, { delay: 36 })
  await page.locator('[aria-label="Assistant"] textarea').press('Enter')
  await page.getByText('Your package, itinerary and checklist are ready to review.', { exact: false }).waitFor({ timeout: 45000 })
  await page.getByRole('button', { name: 'Send', exact: true }).waitFor()
  mark('package-ready')
  await hold(2200)
  const scenes = [
    ['budget', 'Budget', 'Where the money goes'],
    ['itinerary', 'Itinerary', 'Day by day'],
    ['prepare', 'Prepare', 'Prepare for this trip'],
    ['summary', 'Summary', 'Trip summary']
  ]
  for (const [name, tab, text] of scenes) {
    if (name === 'summary') continue
    await page.getByRole('link', { name: tab, exact: true }).click()
    await page.getByText(text, { exact: true }).first().waitFor()
    mark(name)
    await page.screenshot({ path: join(output, `${name}.png`), animations: 'disabled', scale: 'css' })
    await hold(3800)
    if (name === 'prepare') {
      await page.getByRole('button').filter({ hasText: 'Photo ID for all four travellers' }).click()
      mark('checklist-tick')
      await hold(1600)
    }
  }
  await page.getByRole('link', { name: 'Trip', exact: true }).click()
  mark('final-plan')
  await page.screenshot({ path: join(output, 'finished.png'), animations: 'disabled', scale: 'css' })
  await hold(2600)
  mark('end')
  await finish(join(output, 'guided-demo.mp4'))
  writeFileSync(join(output, 'timeline.json'), JSON.stringify({ width: 1680, height: 1050, prompt, closingPrompt, disclosure: 'Guided demo • illustrative data • timings edited', markers }, null, 2))
  console.log(`Guided recording and timeline saved to ${output}`)
} catch (error) {
  if (page) await page.screenshot({ path: join(output, 'capture-error.png'), animations: 'disabled' }).catch(() => {})
  throw error
} finally {
  if (browser) await browser.close()
  if (child && child.exitCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill('SIGTERM'); await exited }
  server.close()
  rmSync(data, { recursive: true, force: true })
}
