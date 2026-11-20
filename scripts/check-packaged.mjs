// Launches the packaged Caddie.app and checks its metadata, that it stays running, and that it creates its database.
// Usage: npm run package && node scripts/check-packaged.mjs
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const bundle = join(process.cwd(), 'release/mac-arm64/Caddie.app')
const plist = (key) => execFileSync('plutil', ['-extract', key, 'raw', join(bundle, 'Contents/Info.plist')]).toString().trim()
const data = mkdtempSync(join(tmpdir(), 'caddie-pkg-'))

const child = spawn(join(bundle, 'Contents/MacOS/Caddie'), [], { env: { ...process.env, WAYFINDER_USER_DATA: data }, stdio: 'ignore' })
let exited = false
child.on('exit', () => (exited = true))
await new Promise((r) => setTimeout(r, 6000))

const result = {
  name: plist('CFBundleName'),
  displayName: plist('CFBundleDisplayName'),
  icon: existsSync(join(bundle, 'Contents/Resources', plist('CFBundleIconFile'))),
  running: !exited,
  database: existsSync(join(data, 'wayfinder.db'))
}
child.kill()
console.log(JSON.stringify({ ok: result.name === 'Caddie' && result.icon && result.running && result.database, ...result }))
