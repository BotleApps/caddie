// Gives the dev Electron binary the Wayfinder name and icon so the Dock and menu bar don't say "Electron".
// Runs after install (npm replaces node_modules/electron on upgrade). Packaged builds don't need it.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'darwin') process.exit(0)

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const app = join(root, 'node_modules/electron/dist/Electron.app')
const icns = join(root, 'build/icon.icns')
if (!existsSync(app) || !existsSync(icns)) process.exit(0)

try {
  const plist = join(app, 'Contents/Info.plist')
  for (const key of ['CFBundleName', 'CFBundleDisplayName']) execFileSync('plutil', ['-replace', key, '-string', 'Wayfinder', plist])
  copyFileSync(icns, join(app, 'Contents/Resources/electron.icns'))
  // Editing the bundle invalidates its signature, and Apple Silicon refuses to run unsigned code.
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'ignore' })
  execFileSync('touch', [app])
  console.log('Electron.app branded as Wayfinder')
} catch (err) {
  console.warn('Could not brand Electron.app (the Dock may still say Electron):', err instanceof Error ? err.message : err)
}
