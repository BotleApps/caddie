// Renders the app icon in a headless Electron window and writes resources/icon.png and build/icon.icns.
// Usage: npm run icon
const { app, BrowserWindow } = require('electron')
const { mkdirSync, rmSync, writeFileSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const { join, resolve } = require('node:path')

const root = resolve(__dirname, '..')

const HTML = `<!doctype html><html><body style="margin:0;background:transparent;width:1024px;height:1024px;position:relative;overflow:hidden">
<div style="position:absolute;left:100px;top:100px;width:824px;height:824px;border-radius:185px;overflow:hidden;
  background:radial-gradient(120% 120% at 28% 12%,#2c3644 0%,#171b22 55%,#0f1216 100%);
  box-shadow:0 26px 50px rgba(0,0,0,.38),inset 0 2px 0 rgba(255,255,255,.14)">
  <div style="position:absolute;left:132px;top:132px;width:560px;height:560px;border-radius:50%;
    background:conic-gradient(from 210deg,#ff6b45,#ffb81c,#12a58f,#3b7cc4,#ff6b45);
    -webkit-mask:radial-gradient(circle closest-side,transparent calc(100% - 84px),#000 calc(100% - 83px));"></div>
  <svg viewBox="0 0 824 824" width="824" height="824" style="position:absolute;inset:0">
    <g transform="rotate(38 412 412)">
      <polygon points="412,196 466,412 358,412" fill="#ff6b45"/>
      <polygon points="412,628 466,412 358,412" fill="#f6f5f2"/>
    </g>
    <circle cx="412" cy="412" r="19" fill="#14171c"/>
  </svg>
</div></body></html>`

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1024, height: 1024, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(HTML))
  await new Promise((r) => setTimeout(r, 600))
  const full = (await win.webContents.capturePage()).resize({ width: 1024, height: 1024, quality: 'best' })

  mkdirSync(join(root, 'resources'), { recursive: true })
  writeFileSync(join(root, 'resources/icon.png'), full.toPNG())

  const set = join(root, 'build/icon.iconset')
  rmSync(set, { recursive: true, force: true })
  mkdirSync(set, { recursive: true })
  const sizes = [16, 32, 128, 256, 512]
  for (const s of sizes) {
    writeFileSync(join(set, `icon_${s}x${s}.png`), full.resize({ width: s, height: s, quality: 'best' }).toPNG())
    writeFileSync(join(set, `icon_${s}x${s}@2x.png`), full.resize({ width: s * 2, height: s * 2, quality: 'best' }).toPNG())
  }
  execFileSync('iconutil', ['-c', 'icns', set, '-o', join(root, 'build/icon.icns')])
  rmSync(set, { recursive: true, force: true })
  console.log('icon written')
  app.quit()
})
