// Capture the real built app with an isolated, illustrative demo trip.
// Usage: npm run screenshots. Map tiles require access to tiles.openfreemap.org.
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { seedDemoTrip, demoCoordinates } from './demo-trip.mjs'
import { recordWalkthrough } from './record-walkthrough.mjs'
import { setTimeout as hold } from 'node:timers/promises'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const electron = require('electron')
const videoOnly = process.argv.includes('--video-only')
const video = videoOnly || process.argv.includes('--video')
if (video) execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
const data = mkdtempSync(join(tmpdir(), 'caddie-readme-'))
const staging = join(data, 'screenshots')
mkdirSync(staging)
const env = { ...process.env, WAYFINDER_USER_DATA: data, WAYFINDER_SKIP_ONBOARDING: '1' }
delete env.ELECTRON_RUN_AS_NODE

const reply = `Your **Goa family plan** is together: four nights, two bases and plenty of breathing room.

**20–22 Dec · Candolim**
Stay at Cove Garden Stay, walk to the beach for sunset and visit Fort Aguada in the morning.

**22–24 Dec · Panaji**
Move to Courtyard House for Fontainhas, cafés and a gentle morning in Old Goa.

I've included **flights, airport pickups and the transfer between bases**. Your package is within the ₹1.8 lakh budget.

Next, review the stay comparison and tick off your packing list. Prices and bookings here are illustrative demo data.`
const mock = createServer((req, res) => {
  req.resume()
  if (req.url.endsWith('/models')) {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ data: [{ id: 'demo-assistant' }] }))
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: reply } }] })}\n\n`)
  res.end('data: [DONE]\n\n')
})
let child, browser, page
try {
  // Use Electron's Node runtime so better-sqlite3 has the correct native ABI.
  execFileSync(electron, ['-e', `
    const db = require('better-sqlite3')(process.argv[1]);
    db.exec('CREATE TABLE geocache (query TEXT PRIMARY KEY, lat REAL, lng REAL)');
    const put = db.prepare('INSERT INTO geocache VALUES (?, ?, ?)');
    for (const row of JSON.parse(process.argv[2])) put.run(...row);
    db.close();
  `, join(data, 'wayfinder.db'), JSON.stringify(demoCoordinates)], {
    cwd: root, env: { ...env, ELECTRON_RUN_AS_NODE: '1' }
  })
  await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve))
  child = spawn(electron, [root, '--remote-debugging-port=0'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Electron startup timed out')), 30000)
    child.once('error', error => { clearTimeout(timer); reject(error) })
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`Electron exited: ${code}`)) })
    let stderr = ''
    child.stderr.on('data', chunk => {
      stderr += chunk
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (match) { clearTimeout(timer); resolve(match[1]) }
    })
  })
  browser = await chromium.connectOverCDP(endpoint, { timeout: 30000 })
  const context = browser.contexts()[0]
  page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 30000 })
  page.setDefaultTimeout(30000)
  await page.setViewportSize({ width: 1680, height: 1050 })
  // Keep the WebGL buffer readable so readiness can be based on rendered map pixels.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return getContext.call(this, type, type.startsWith('webgl') ? { ...options, preserveDrawingBuffer: true } : options)
    }
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.getByRole('heading', { name: 'Your trips', exact: true }).waitFor()
  await page.evaluate(port => window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${port}/v1`, llmModel: 'demo-assistant', uiMode: 'ai' }), mock.address().port)
  const { tripId, stayId } = await page.evaluate(seedDemoTrip)
  await page.evaluate(async id => {
    await window.api.chat.send(id, 'Bring our Goa family plan together: four nights, beach time and easy heritage walks. Two adults, one child and my dad; budget ₹1.8 lakh.')
    localStorage.setItem('wayfinder.layout', JSON.stringify({ view: 'split', chatWidth: 400, side: 'left', sized: true }))
  }, tripId)
  await page.reload()

  const capture = async name => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0))
    const logo = await page.locator('header img').getAttribute('src')
    if (!logo.includes('logo') && !logo.includes('data:image/svg+xml')) throw new Error('Missing current SVG brand mark')
    await page.mouse.move(1675, 1045)
    if (!videoOnly || name === 'map') {
      await page.screenshot({ path: join(staging, `${name}.png`), animations: 'disabled', scale: 'css' })
      console.log(`Captured ${name}.png`)
    }
    // Viewing time in the walkthrough; readiness is checked above, independently.
    if (video) await hold(4000)
  }
  const navigate = async (route, text) => {
    await page.evaluate(hash => { location.hash = hash }, `#/trip/${tripId}${route}`)
    await page.getByText(text, { exact: true }).first().waitFor()
  }
  await page.getByRole('heading', { name: 'Where to next?' }).waitFor()
  const finishVideo = video ? await recordWalkthrough(page, join(data, 'recording')) : null
  await capture('home')
  await navigate('', 'Total allocated')
  await page.locator('section[aria-label="Route"]').waitFor()
  await capture('trip')
  await navigate(`/compare?item=${stayId}`, 'Two nights in Candolim')
  await page.getByText('Best match', { exact: true }).first().waitFor()
  await capture('compare')
  await navigate('/prepare', 'Prepare for this trip')
  await capture('prepare')
  await navigate('/itinerary', 'Day by day')
  await capture('itinerary')
  await navigate('/budget', 'Where the money goes')
  await capture('budget')

  // Wait for the real map style, fonts and tiles to finish, not an arbitrary delay.
  await navigate('/map', 'All')
  await page.locator('canvas.maplibregl-canvas').waitFor()
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas.maplibregl-canvas')
    const parent = canvas?.parentElement
    if (!parent) return false
    // MapLibre's canvas container is available after the style is installed.
    return canvas.width > 0 && document.querySelectorAll('.leaflet-marker-icon').length > 5
  })
  await page.waitForLoadState('networkidle', { timeout: 60000 })
  // MapLibre fetches tiles in workers, which page-level networkidle doesn't cover.
  // Require a detailed map image that has stopped changing before capturing it.
  await page.waitForFunction(() => {
    const image = document.querySelector('canvas.maplibregl-canvas')?.toDataURL()
    if (!image || image.length < 100000) return false
    const previous = window.__caddieMapCapture
    if (previous?.image === image) return performance.now() - previous.since > 1500
    window.__caddieMapCapture = { image, since: performance.now() }
    return false
  }, undefined, { polling: 250, timeout: 45000 })
  await capture('map')

  // The decision board belongs to Classic mode in the current interface.
  await page.getByRole('button', { name: 'Classic', exact: true }).click()
  await page.getByRole('link', { name: 'Board', exact: true }).click()
  await page.getByText('Drag cards between columns · ★ adds to package', { exact: true }).waitFor()
  await capture('board')
  if (finishVideo) {
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await navigate('', 'Total allocated')
    await hold(4000)
    await finishVideo(join(staging, 'walkthrough.mp4'))
  }
  if (errors.length) throw new Error(`Renderer errors: ${errors.join('; ')}`)

  // Replace documentation only after every capture succeeds.
  const output = join(root, 'docs/media')
  mkdirSync(output, { recursive: true })
  const names = videoOnly ? ['map'] : ['home', 'trip', 'compare', 'prepare', 'itinerary', 'budget', 'map', 'board']
  for (const name of names) {
    const file = `${name}.png`
    if (readFileSync(join(staging, file)).length < 10000) throw new Error(`Unexpectedly empty screenshot: ${file}`)
    copyFileSync(join(staging, file), join(output, file))
  }
  if (video) copyFileSync(join(staging, 'walkthrough.mp4'), join(output, 'walkthrough.mp4'))
  console.log(videoOnly ? 'Updated the walkthrough and fully loaded map capture.' : 'Updated all 8 documentation screenshots from the current app.')
} catch (error) {
  if (page) {
    const diagnostic = join(tmpdir(), 'caddie-capture-error.png')
    await page.screenshot({ path: diagnostic, animations: 'disabled' }).catch(() => {})
    console.error(`Capture stopped. Diagnostic screenshot: ${diagnostic}`)
  }
  throw error
} finally {
  if (browser) await browser.close()
  if (child && child.exitCode === null) {
    const exited = new Promise(resolve => child.once('exit', resolve))
    child.kill('SIGTERM')
    await exited
  }
  mock.close()
  rmSync(data, { recursive: true, force: true })
}
