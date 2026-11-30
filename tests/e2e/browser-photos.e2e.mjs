// Exercise the generated page scripts in Chromium: text, srcset and a full-size photo link.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { launchApp, startMockLlm, configureAi, checker } from './harness.mjs'

const { check, finish } = checker()
const png = readFileSync(new URL('../../resources/icon.png', import.meta.url))
let base, app, mock
const site = createServer((req, res) => {
  if (req.url.startsWith('/page')) {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    return res.end(`<h1>Photo extraction fixture</h1><p>A room with a view.</p>
      <img width="400" src="${base}/small.png" srcset="${base}/small.png 600w, ${base}/large.png   1200w">
      <a href="${base}/full.png?size=large"><img width="400" src="${base}/thumb.png"></a>`)
  }
  res.writeHead(200, { 'Content-Type': 'image/png' })
  res.end(png)
})
const observed = {}
try {
  await new Promise(resolve => site.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${site.address().port}`
  mock = await startMockLlm(({ toolResults, call, say }) => {
    if (!toolResults.length) call(0, 'browser_open', { url: `${base}/page` })
    else if (toolResults.length === 1) {
      observed.page = JSON.parse(toolResults[0].content)
      call(0, 'browser_open_photo', { url: `${base}/full.png?size=large` })
    } else {
      observed.photo = JSON.parse(toolResults[1].content)
      say('Photo extraction complete.')
    }
  })
  const launched = await launchApp()
  app = launched.app
  const { page } = launched
  await page.getByRole('heading', { name: 'Your trips' }).waitFor()
  await configureAi(page, mock.port)
  await page.evaluate(async () => {
    const trip = await window.api.trips.create({ name: 'Photo extraction' })
    await window.api.chat.send(trip.id, 'Read the local page and open its full-size photo.')
  })
  check('page reader executes and returns readable text', observed.page?.text?.includes('A room with a view.'))
  check('srcset chooses the largest width with whitespace', observed.page?.images?.includes(`${base}/large.png`))
  check('linked image with a query string is recognised', observed.page?.images?.includes(`${base}/full.png?size=large`))
  check('photo opener returns the direct image URL', observed.photo?.ok && observed.photo.imageUrl === `${base}/full.png?size=large`)
  finish()
} finally {
  await app?.close().catch(() => {})
  mock?.close()
  site.close()
}
