// Installs the approved Magic Cove exports and derives Windows/Linux packaging icons.
// Usage: npm run icon (sync exports), npm run icon:generate (render SVGs, then sync).
const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { dirname, join, resolve } = require('node:path')

const root = resolve(__dirname, '..')
const source = join(root, 'magic-cove')

function copy(name, destination) {
  const target = join(root, destination)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(source, name), target)
}

// Midnight is the desktop identity on every platform.
copy('caddie-dark-1024.png', 'resources/icon.png')
copy('caddie-dark-1024.png', 'resources/caddie-icon.png')
copy('caddie-dark-mark.svg', 'resources/brand-dark.svg')
copy('caddie-dark.icns', 'build/icon.icns')
copy('caddie-dark-1024.png', 'build/icon.png')
copy('caddie-dark.svg', 'build/icons/icon.svg')
copy('caddie-dark-1024.png', 'build/icons/icon-1024.png')

// Porcelain's transparent mark is tuned for the app's light surfaces.
copy('caddie-light-mark.svg', 'src/renderer/src/assets/logo.svg')
copy('caddie-light-mark-1024.png', 'src/renderer/src/assets/logo.png')
copy('caddie-dark.svg', 'src/renderer/src/assets/app-icon.svg')

for (const size of [16, 32, 64, 128, 256, 512]) {
  copy(`caddie-dark-${size}.png`, `build/icons/linux/${size}x${size}.png`)
}

// PNG-backed ICO entries are supported by the Windows versions Electron targets.
// Keep multiple native sizes so the taskbar and Explorer need not scale a single image.
const sizes = [16, 32, 64, 128, 256]
const images = sizes.map((size) => {
  const png = readFileSync(join(source, `caddie-dark-${size}.png`))
  if (!png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
      png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) {
    throw new Error(`Invalid ${size}px Magic Cove export`)
  }
  return png
})
const directory = Buffer.alloc(6 + sizes.length * 16)
directory.writeUInt16LE(1, 2) // ICO, not a cursor
directory.writeUInt16LE(sizes.length, 4)
let offset = directory.length
for (let i = 0; i < sizes.length; i++) {
  const entry = 6 + i * 16
  directory[entry] = directory[entry + 1] = sizes[i] === 256 ? 0 : sizes[i]
  directory.writeUInt16LE(1, entry + 4) // colour planes
  directory.writeUInt16LE(32, entry + 6) // RGBA
  directory.writeUInt32LE(images[i].length, entry + 8)
  directory.writeUInt32LE(offset, entry + 12)
  offset += images[i].length
}
writeFileSync(join(root, 'build/icon.ico'), Buffer.concat([directory, ...images]))
console.log('Magic Cove installed: Midnight desktop icons, Porcelain interface mark, and favicon.')
