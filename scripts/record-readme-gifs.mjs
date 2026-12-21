// Records crisp, high-craft animated GIFs from the live built app for README.md.
// Usage: npm run gifs
import { _electron as electron } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as hold } from 'node:timers/promises'
import { seedDemoTrip, demoCoordinates } from './demo-trip.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const mediaDir = join(root, 'docs/media')
mkdirSync(mediaDir, { recursive: true })
execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })

/** Captures timed PNG frames from a Playwright page and encodes an optimized 2-pass GIF. */
function startGifRecorder(page, workDir, { fps = 10, width = 960 } = {}) {
  mkdirSync(workDir, { recursive: true })
  const frames = []
  let active = true
  let error = null
  const intervalMs = Math.round(1000 / fps)

  const loop = (async () => {
    try {
      while (active) {
        const started = Date.now()
        const file = `f-${String(frames.length).padStart(5, '0')}.png`
        const buf = await page.screenshot({ type: 'png', scale: 'css', caret: 'hide', timeout: 10000 })
        writeFileSync(join(workDir, file), buf)
        frames.push({ file, time: started / 1000 })
        const spent = Date.now() - started
        if (spent < intervalMs) await hold(intervalMs - spent)
      }
    } catch (err) {
      error = err
    }
  })()

  return async (outputPath) => {
    const end = Date.now() / 1000
    active = false
    await loop
    if (error) throw error
    if (frames.length < 2) throw new Error(`Not enough frames for ${outputPath}`)

    const lines = ['ffconcat version 1.0']
    frames.forEach((f, i) => {
      const next = frames[i + 1]?.time ?? end
      const dur = Math.min(2.5, Math.max(1 / 30, next - f.time))
      lines.push(`file '${f.file}'`, `duration ${dur.toFixed(4)}`)
    })
    lines.push(`file '${frames.at(-1).file}'`)
    const manifest = join(workDir, 'frames.ffconcat')
    writeFileSync(manifest, lines.join('\n'))

    const palette = join(workDir, 'palette.png')
    const baseFilter = `fps=${fps},scale=${width}:-1:flags=lanczos`
    execFileSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', manifest, '-vf', `${baseFilter},palettegen=max_colors=128:stats_mode=diff`, palette],
      { stdio: 'inherit' }
    )
    execFileSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        manifest,
        '-i',
        palette,
        '-lavfi',
        `${baseFilter} [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        '-loop',
        '0',
        outputPath
      ],
      { stdio: 'inherit' }
    )
    const kb = (statSync(outputPath).size / 1024).toFixed(0)
    console.log(`✓ ${outputPath.replace(root + '/', '')} (${frames.length} frames, ${kb} KB)`)
  }
}

async function launchIsolated({ onboarding = false, preseedGeo = false } = {}) {
  const userData = mkdtempSync(join(tmpdir(), 'caddie-gif-'))
  const env = {
    ...process.env,
    WAYFINDER_USER_DATA: userData,
    ...(onboarding ? {} : { WAYFINDER_SKIP_ONBOARDING: '1' })
  }
  if (onboarding) delete env.WAYFINDER_SKIP_ONBOARDING
  delete env.ELECTRON_RUN_AS_NODE

  if (preseedGeo) {
    const electronBin = (await import('node:module')).createRequire(import.meta.url)('electron')
    execFileSync(
      electronBin,
      [
        '-e',
        `const db=require('better-sqlite3')(process.argv[1]);
         db.exec('CREATE TABLE geocache (query TEXT PRIMARY KEY, lat REAL, lng REAL)');
         const put=db.prepare('INSERT INTO geocache VALUES (?, ?, ?)');
         for (const row of JSON.parse(process.argv[2])) put.run(...row);
         db.close();`,
        join(userData, 'wayfinder.db'),
        JSON.stringify(demoCoordinates)
      ],
      { cwd: root, env: { ...env, ELECTRON_RUN_AS_NODE: '1' } }
    )
  }

  const app = await electron.launch({ args: ['.'], env })
  const page = await app.firstWindow()
  await page.setViewportSize({ width: 1360, height: 860 })
  // Freeze only the subtle background drift animation so GIF delta frames compress cleanly without background noise.
  await page.addInitScript(() => {
    const style = document.createElement('style')
    style.textContent = '.animate-drift { animation: none !important; }'
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style))
  })
  await page.evaluate(() => document.fonts.ready)
  return {
    app,
    page,
    userData,
    close: async () => {
      await app.close().catch(() => {})
      rmSync(userData, { recursive: true, force: true })
    }
  }
}

// ── 1. Onboarding GIF: Splash → Step 1 → Step 2 → Step 3 (AI + Keychain notice + Classic) ──
async function recordOnboardingGif(tmp) {
  const session = await launchIsolated({ onboarding: true })
  const { page } = session
  try {
    const stop = startGifRecorder(page, join(tmp, 'onboarding'), { fps: 8, width: 920 })
    await page.locator('[data-testid="splash-screen"]').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
    await page.getByRole('heading', { name: /Plan the whole trip/i }).waitFor()
    await hold(1700)

    await page.getByRole('button', { name: /Get started/i }).click()
    await page.getByRole('heading', { name: /Set your travel defaults/i }).waitFor()
    await hold(650)
    await page.getByRole('radio', { name: /USD/i }).click()
    await hold(450)
    await page.getByRole('radio', { name: /INR/i }).click()
    await page.locator('#onboarding-home-area').pressSequentially('Indiranagar, Bengaluru', { delay: 32 })
    await hold(900)

    await page.getByRole('button', { name: /^Continue/i }).click()
    await page.getByRole('heading', { name: /How would you like to plan/i }).waitFor()
    await hold(850)
    await page.locator('#onboarding-api-key').pressSequentially('AIzaSy-example-key-demo', { delay: 24 })
    await hold(1400)
    await page.getByRole('radio', { name: /Classic manual mode/i }).click()
    await hold(1300)

    await stop(join(mediaDir, 'onboarding.gif'))
  } finally {
    await session.close()
  }
}

// ── 2. Hero Demo GIF: Live prompt → AI builds route & options → Compare → Budget → Itinerary ──
async function recordHeroGif(tmp) {
  let step = 0
  const server = createServer((req, res) => {
    if (req.url.endsWith('/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ data: [{ id: 'caddie-demo' }] }))
    }
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', async () => {
      const { messages } = JSON.parse(body)
      const plan = JSON.parse(messages[0].content.match(/<plan>\n(.*)\n<\/plan>/s)[1])
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const send = (delta) => res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`)
      const say = async (text) => {
        for (const w of text.split(' ')) {
          send({ content: w + ' ' })
          await hold(30)
        }
      }
      let idx = 0
      const tool = (name, args) =>
        send({ tool_calls: [{ index: idx++, id: `hero_${step}_${idx}`, function: { name, arguments: JSON.stringify(args) } }] })
      const need = (t) => plan.items.find((i) => i.title === t)?.id

      const s = step++
      if (s === 0) {
        await say('Setting up your **Goa family plan**: two relaxed bases, flights, stays, and gentle activities.')
        tool('update_trip', {
          name: 'Goa, at our own pace',
          destinations: ['Goa'],
          origin: 'Bengaluru',
          startDate: '2026-12-20',
          endDate: '2026-12-24',
          adults: 2,
          children: 1,
          seniors: 1,
          budget: 180000,
          currency: 'INR',
          preferences: 'Beach sunsets, easy walks and family-friendly stays.'
        })
        tool('add_stop', { name: 'Candolim', startDate: '2026-12-20', endDate: '2026-12-22', notes: 'Beach mornings and a relaxed first base.' })
        tool('add_stop', { name: 'Panaji', startDate: '2026-12-22', endDate: '2026-12-24', notes: 'Heritage lanes and riverside cafés.' })
      } else if (s === 1) {
        const north = plan.stops.find((x) => x.name === 'Candolim').id
        const city = plan.stops.find((x) => x.name === 'Panaji').id
        for (const item of [
          { kind: 'transport', title: 'Bengaluru → Goa', from: 'Bengaluru', to: 'Candolim', startDate: '2026-12-20' },
          { kind: 'stay', title: 'Two nights in Candolim', stopId: north, startDate: '2026-12-20', endDate: '2026-12-22' },
          { kind: 'transport', title: 'Candolim → Panaji', from: 'Candolim', to: 'Panaji', startDate: '2026-12-22' },
          { kind: 'stay', title: 'Two nights in Panaji', stopId: city, startDate: '2026-12-22', endDate: '2026-12-24' },
          { kind: 'transport', title: 'Goa → Bengaluru', from: 'Panaji', to: 'Bengaluru', startDate: '2026-12-24' },
          { kind: 'activity', title: 'Candolim sunset walk', stopId: north, startDate: '2026-12-20' },
          { kind: 'activity', title: 'Fontainhas heritage walk', stopId: city, startDate: '2026-12-22' }
        ])
          tool('add_item', item)
      } else if (s === 2) {
        await say('Added stay options, nonstop flights, and activities — ready to compare side by side.')
        for (const [title, price, rating, scores, rank] of [
          ['Cove Garden Stay', 7800, 4.7, { location: 9, comfort: 9, flexibility: 8 }, 1],
          ['Palm Court Retreat', 6200, 4.3, { location: 7, comfort: 7, flexibility: 9 }, 2],
          ['Sea Glass Suites', 11200, 4.8, { location: 10, comfort: 9, flexibility: 5 }, 3]
        ]) {
          tool('add_option', {
            itemId: need('Two nights in Candolim'),
            title,
            provider: 'Example stay',
            currency: 'INR',
            price,
            priceUnit: 'per_night',
            rating,
            scores,
            recommendRank: rank,
            recommendReason: 'Great family space and short walk to Candolim Beach.',
            location: 'Candolim',
            startAt: '2026-12-20T14:00',
            endAt: '2026-12-22T11:00',
            pros: ['Family room', 'Breakfast included']
          })
        }
        tool('add_option', {
          itemId: need('Two nights in Panaji'),
          title: 'Courtyard House',
          currency: 'INR',
          price: 8600,
          priceUnit: 'per_night',
          rating: 4.6,
          recommendRank: 1,
          location: 'Panaji',
          startAt: '2026-12-22T14:00',
          endAt: '2026-12-24T11:00'
        })
        tool('add_option', {
          itemId: need('Bengaluru → Goa'),
          title: 'Morning nonstop · BLR → GOI',
          provider: 'Sample Air',
          mode: 'flight',
          currency: 'INR',
          price: 6200,
          priceUnit: 'per_person',
          startAt: '2026-12-20T08:10',
          endAt: '2026-12-20T09:25',
          recommendRank: 1,
          details: { From: 'BLR', To: 'GOI', Duration: '1h 15m' }
        })
        tool('add_option', {
          itemId: need('Candolim → Panaji'),
          title: 'Private family transfer',
          mode: 'car',
          currency: 'INR',
          price: 1200,
          priceUnit: 'total',
          startAt: '2026-12-22T11:00',
          endAt: '2026-12-22T11:45'
        })
        tool('add_option', {
          itemId: need('Goa → Bengaluru'),
          title: 'Afternoon nonstop · GOI → BLR',
          provider: 'Sample Air',
          mode: 'flight',
          currency: 'INR',
          price: 5900,
          priceUnit: 'per_person',
          startAt: '2026-12-24T15:00',
          endAt: '2026-12-24T16:15'
        })
        tool('add_option', {
          itemId: need('Candolim sunset walk'),
          title: 'Candolim sunset walk',
          currency: 'INR',
          price: 0,
          priceUnit: 'total',
          startAt: '2026-12-20T17:00',
          endAt: '2026-12-20T18:00'
        })
        tool('add_option', {
          itemId: need('Fontainhas heritage walk'),
          title: 'Fontainhas heritage walk',
          currency: 'INR',
          price: 1600,
          priceUnit: 'total',
          startAt: '2026-12-22T16:00',
          endAt: '2026-12-22T17:30'
        })
      } else {
        await say('Your route, stays, and flights are in place — open **Compare** to choose your favourites.')
      }
      res.end('data: [DONE]\n\n')
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))

  const session = await launchIsolated({ onboarding: false })
  const { page } = session
  try {
    await page.getByRole('heading', { name: 'Your trips' }).waitFor()
    await page.evaluate((p) => {
      localStorage.setItem('wayfinder.layout', JSON.stringify({ view: 'split', chatWidth: 400, side: 'left', sized: true }))
      return window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${p}/v1`, llmModel: 'caddie-demo', uiMode: 'ai' })
    }, server.address().port)
    await page.reload()
    await page.getByRole('heading', { name: 'Where to next?' }).waitFor()
    await hold(250)

    const stop = startGifRecorder(page, join(tmp, 'hero'), { fps: 8, width: 1020 })
    await hold(700)
    await page.locator('textarea').pressSequentially('4 nights in Goa from Bengaluru, 20–24 Dec. 2 adults, 1 child & dad. Budget ₹1.8 lakh.', { delay: 24 })
    await hold(550)
    await page.getByRole('button', { name: 'Start planning', exact: true }).click()

    await page.getByText('open Compare to choose', { exact: false }).waitFor({ timeout: 30000 })
    await hold(1800)

    // Jump directly to the 3-stay Compare matrix and pick Cove Garden Stay
    const { tripId, stayId } = await page.evaluate(async () => {
      const trip = (await window.api.trips.list())[0]
      const stay = (await window.api.items.list(trip.id)).find((i) => i.title === 'Two nights in Candolim')
      return { tripId: trip.id, stayId: stay.id }
    })
    await page.evaluate(({ t, s }) => { location.hash = `#/trip/${t}/compare?item=${s}` }, { t: tripId, s: stayId })
    await page.getByText('Best match', { exact: true }).first().waitFor()
    await hold(1000)
    await page.getByRole('button', { name: 'Choose', exact: true }).first().click()
    await hold(1200)

    // Show Budget & Itinerary briefly
    await page.getByRole('link', { name: 'Budget', exact: true }).click()
    await page.getByText('Where the money goes', { exact: true }).waitFor()
    await hold(1500)

    await page.getByRole('link', { name: 'Itinerary', exact: true }).click()
    await page.getByText('Day by day', { exact: true }).waitFor()
    await hold(1500)

    await stop(join(mediaDir, 'hero-demo.gif'))
  } finally {
    await session.close()
    server.close()
  }
}

// ── 3 & 4. Seeded Goa Demo GIFs: Compare+Budget and Itinerary+Map+Prepare+Board ──
async function recordWorkspaceGifs(tmp) {
  const mock = createServer((req, res) => {
    req.resume()
    if (req.url.endsWith('/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ data: [{ id: 'caddie-demo' }] }))
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Your Goa family plan is ready to review.' } }] })}\n\n`)
    res.end('data: [DONE]\n\n')
  })
  await new Promise((r) => mock.listen(0, '127.0.0.1', r))

  const session = await launchIsolated({ onboarding: false, preseedGeo: true })
  const { page } = session
  try {
    await page.getByRole('heading', { name: 'Your trips' }).waitFor()
    await page.evaluate((p) => {
      localStorage.setItem('wayfinder.layout', JSON.stringify({ view: 'split', chatWidth: 380, side: 'left', sized: true }))
      return window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${p}/v1`, llmModel: 'caddie-demo', uiMode: 'ai' })
    }, mock.address().port)
    const { tripId, stayId } = await page.evaluate(seedDemoTrip)
    await page.evaluate((id) => window.api.chat.send(id, 'Show our Goa family plan.'), tripId)
    await page.reload()
    await page.getByRole('heading', { name: 'Where to next?' }).waitFor()

    // 3) Compare & Budget GIF
    await page.evaluate((h) => { location.hash = h }, `#/trip/${tripId}/compare?item=${stayId}`)
    await page.getByText('Best match', { exact: true }).first().waitFor()
    await hold(350)

    const stopCompare = startGifRecorder(page, join(tmp, 'compare-budget'), { fps: 8, width: 920 })
    await hold(1400)
    // Click Choose on Palm Court Retreat then switch back to Cove Garden Stay
    const chooseBtns = page.getByRole('button', { name: 'Choose', exact: true })
    if ((await chooseBtns.count()) > 0) {
      await chooseBtns.first().click()
      await hold(1200)
      await page.getByRole('button', { name: 'Choose', exact: true }).first().click()
      await hold(1100)
    }
    await page.getByRole('link', { name: 'Budget', exact: true }).click()
    await page.getByText('Where the money goes', { exact: true }).waitFor()
    await hold(2400)
    await stopCompare(join(mediaDir, 'compare-budget.gif'))

    // 4) Itinerary, Map, Prepare & Board GIF
    await page.evaluate((h) => { location.hash = h }, `#/trip/${tripId}/itinerary`)
    await page.getByText('Day by day', { exact: true }).waitFor()
    await hold(350)

    const stopWorkspace = startGifRecorder(page, join(tmp, 'itinerary-prepare'), { fps: 8, width: 920 })
    await hold(1500)
    // Scroll down itinerary smoothly to show moving day & day notes
    await page.evaluate(() => {
      const m = document.querySelector('main')
      if (m) m.scrollTo({ top: 340, behavior: 'smooth' })
    })
    await hold(1300)

    // Switch to Prepare and check off 2 items live
    await page.getByRole('link', { name: 'Prepare', exact: true }).click()
    await page.getByText('Prepare for this trip', { exact: true }).waitFor()
    await hold(900)
    const unchecked = page.locator('input[type="checkbox"]:not(:checked)')
    if ((await unchecked.count()) >= 2) {
      await unchecked.nth(0).click()
      await hold(650)
      await unchecked.nth(0).click()
      await hold(1000)
    }

    // Switch to Map (pre-geocoded!)
    await page.getByRole('link', { name: 'Map', exact: true }).click()
    await page.locator('.leaflet-marker-icon').first().waitFor({ timeout: 10000 }).catch(() => {})
    await hold(2200)

    // Switch to Classic mode → Board view (clean full-width kanban)
    await page.locator('[aria-label="Interface"]').getByRole('button', { name: 'Classic', exact: true }).click()
    await page.getByRole('link', { name: 'Board', exact: true }).waitFor()
    const hideChat = page.getByRole('button', { name: 'Hide assistant', exact: true }).first()
    if (await hideChat.isVisible()) await hideChat.click()
    await page.getByRole('link', { name: 'Board', exact: true }).click()
    await hold(2200)

    await stopWorkspace(join(mediaDir, 'itinerary-prepare.gif'))
  } finally {
    await session.close()
    mock.close()
  }
}

const tmp = mkdtempSync(join(tmpdir(), 'caddie-gif-work-'))
try {
  console.log('Recording README GIFs from live Caddie v0.4.0 build…')
  await recordOnboardingGif(tmp)
  await recordHeroGif(tmp)
  await recordWorkspaceGifs(tmp)
  console.log('\nAll 4 README GIFs recorded into docs/media/.')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
