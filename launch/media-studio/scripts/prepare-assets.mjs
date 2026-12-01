import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'

const studio = resolve(import.meta.dirname, '..')
const root = resolve(studio, '../..')
const copy = (source, target) => {
  mkdirSync(resolve(studio, 'public', target, '..'), { recursive: true })
  copyFileSync(join(root, source), join(studio, 'public', target))
}
for (const theme of ['dark', 'light']) {
  copy(`magic-cove/caddie-${theme}-1024.png`, `brand/${theme}.png`)
  copy(`magic-cove/caddie-${theme}-mark-1024.png`, `brand/${theme}-mark.png`)
}
for (const name of ['home', 'trip', 'compare', 'budget', 'itinerary', 'prepare', 'map', 'board']) {
  copy(`docs/media/${name}.png`, `screens/${name}.png`)
}
copy('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2', 'fonts/display.woff2')
copy('node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', 'fonts/body.woff2')
copy('node_modules/@fontsource-variable/bricolage-grotesque/LICENSE', 'fonts/LICENSE-display.txt')
copy('node_modules/@fontsource-variable/instrument-sans/LICENSE', 'fonts/LICENSE-body.txt')
console.log('Prepared approved artwork, app captures and local fonts.')
