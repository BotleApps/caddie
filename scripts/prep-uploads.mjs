#!/usr/bin/env node
/**
 * prep-uploads.mjs
 *
 * Run this on a folder of brand materials before uploading them to an AI
 * brand-kit session. It converts every file into a format the upstream image
 * API accepts (image/jpeg, image/png, image/gif, image/webp) and writes safe
 * copies to an `_ai-ready/` subfolder. Original files are never modified.
 *
 * Usage:
 *   node scripts/prep-uploads.mjs <folder>
 *   node scripts/prep-uploads.mjs ~/Downloads/brand-materials
 *
 * What it converts:
 *   .svg        → .png  (rsvg-convert, 1200px wide)
 *   .heic/.heif → .jpg  (sips, macOS built-in)
 *   .pdf        → .png  (ghostscript, one PNG per page, 150 dpi)
 *   .webp       → .png  (magick)
 *   .tiff/.tif  → .png  (magick)
 *   .bmp        → .png  (magick)
 *   .avif       → .png  (magick)
 *   .mp4/.mov/
 *   .webm etc.  → poster frame .jpg (ffmpeg, frame at 2s)
 *   .png/.jpg/
 *   .jpeg/.gif  → copied as-is (already safe)
 *
 * Files that cannot be meaningfully shown as images (.woff2, .m4a, .json …)
 * are skipped with a note.
 *
 * Requirements: rsvg-convert, magick (ImageMagick 7), sips, ffmpeg, gs
 *   All available on macOS via Homebrew.
 */

import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname, basename, resolve } from 'node:path'

// ── helpers ──────────────────────────────────────────────────────────────────

function run(cmd) {
  try {
    execSync(cmd, { stdio: 'pipe' })
    return true
  } catch (e) {
    return false
  }
}

function which(tool) {
  try { execSync(`which ${tool}`, { stdio: 'pipe' }); return true } catch { return false }
}

const TOOLS = {
  rsvg:    which('rsvg-convert'),
  magick:  which('magick'),
  sips:    which('sips'),
  ffmpeg:  which('ffmpeg'),
  gs:      which('gs'),
}

const missing = Object.entries(TOOLS).filter(([,v]) => !v).map(([k]) => k)
if (missing.length) {
  console.warn(`⚠  Missing tools: ${missing.join(', ')}. Some formats may not convert.`)
  console.warn('   Install via Homebrew: brew install librsvg imagemagick ffmpeg ghostscript')
}

// ── file scanner ─────────────────────────────────────────────────────────────

function collectFiles(dir) {
  const files = []
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.') || entry === '_ai-ready') continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...collectFiles(full))
    } else {
      files.push(full)
    }
  }
  return files
}

// ── converters ───────────────────────────────────────────────────────────────

function convertSvg(src, dest) {
  if (!TOOLS.rsvg) return false
  return run(`rsvg-convert -w 1200 --keep-aspect-ratio "${src}" -o "${dest}"`)
}

function convertHeic(src, dest) {
  if (!TOOLS.sips) return false
  return run(`sips -s format jpeg "${src}" --out "${dest}" --resampleHeightWidthMax 2400 2>/dev/null`)
}

function convertPdf(src, outDir, stem) {
  if (!TOOLS.gs) return []
  const pattern = join(outDir, `${stem}-page%03d.png`)
  const ok = run(
    `gs -dBATCH -dNOPAUSE -sDEVICE=pngalpha -r150 -sOutputFile="${pattern}" "${src}" 2>/dev/null`
  )
  if (!ok) return []
  // collect what ghostscript wrote
  return readdirSync(outDir)
    .filter(f => f.startsWith(`${stem}-page`) && f.endsWith('.png'))
    .map(f => join(outDir, f))
}

function convertWithMagick(src, dest) {
  if (!TOOLS.magick) return false
  // flatten removes alpha for formats that can't carry it; PNG can, so keep alpha
  return run(`magick "${src}[0]" "${dest}"`)
}

function extractVideoFrame(src, dest) {
  if (!TOOLS.ffmpeg) return false
  // try at 2s, fall back to frame 0 if the video is shorter
  return (
    run(`ffmpeg -ss 2 -i "${src}" -vframes 1 -q:v 2 "${dest}" -y 2>/dev/null`) ||
    run(`ffmpeg -i "${src}" -vframes 1 -q:v 2 "${dest}" -y 2>/dev/null`)
  )
}

// ── main ──────────────────────────────────────────────────────────────────────

const inputDir = resolve(process.argv[2] || '.')
if (!existsSync(inputDir)) {
  console.error(`Directory not found: ${inputDir}`)
  process.exit(1)
}

const outDir = join(inputDir, '_ai-ready')
mkdirSync(outDir, { recursive: true })

const files = collectFiles(inputDir)
if (files.length === 0) {
  console.log('No files found.')
  process.exit(0)
}

console.log(`\nPrepping ${files.length} file(s) in: ${inputDir}`)
console.log(`Output:   ${outDir}\n`)

const results = { copied: [], converted: [], skipped: [], failed: [] }

for (const src of files) {
  const ext  = extname(src).toLowerCase()
  const stem = basename(src, extname(src))

  // ── already-safe formats ──────────────────────────────────────────────────
  if (['.png', '.jpg', '.jpeg', '.gif'].includes(ext)) {
    const dest = join(outDir, basename(src))
    copyFileSync(src, dest)
    console.log(`✓  copied   ${basename(src)}`)
    results.copied.push(src)
    continue
  }

  // ── WebP: safe for the API, but convert to PNG for maximum compatibility ──
  if (ext === '.webp') {
    const dest = join(outDir, `${stem}.png`)
    if (convertWithMagick(src, dest)) {
      console.log(`✓  webp→png ${basename(src)} → ${basename(dest)}`)
      results.converted.push(src)
    } else {
      // webp is accepted as-is; just copy it
      const destCopy = join(outDir, basename(src))
      copyFileSync(src, destCopy)
      console.log(`✓  copied   ${basename(src)} (webp kept as-is)`)
      results.copied.push(src)
    }
    continue
  }

  // ── SVG ───────────────────────────────────────────────────────────────────
  if (ext === '.svg') {
    const dest = join(outDir, `${stem}.png`)
    if (convertSvg(src, dest)) {
      console.log(`✓  svg→png  ${basename(src)} → ${basename(dest)}`)
      results.converted.push(src)
    } else {
      console.log(`✗  failed   ${basename(src)} (svg conversion failed)`)
      results.failed.push(src)
    }
    continue
  }

  // ── HEIC / HEIF ───────────────────────────────────────────────────────────
  if (['.heic', '.heif'].includes(ext)) {
    const dest = join(outDir, `${stem}.jpg`)
    if (convertHeic(src, dest)) {
      console.log(`✓  heic→jpg ${basename(src)} → ${basename(dest)}`)
      results.converted.push(src)
    } else {
      console.log(`✗  failed   ${basename(src)} (heic conversion failed)`)
      results.failed.push(src)
    }
    continue
  }

  // ── PDF ───────────────────────────────────────────────────────────────────
  if (ext === '.pdf') {
    const pages = convertPdf(src, outDir, stem)
    if (pages.length > 0) {
      console.log(`✓  pdf→png  ${basename(src)} → ${pages.length} page(s)`)
      results.converted.push(src)
    } else {
      console.log(`✗  failed   ${basename(src)} (pdf conversion failed)`)
      results.failed.push(src)
    }
    continue
  }

  // ── TIFF / BMP / AVIF ────────────────────────────────────────────────────
  if (['.tiff', '.tif', '.bmp', '.avif'].includes(ext)) {
    const dest = join(outDir, `${stem}.png`)
    if (convertWithMagick(src, dest)) {
      console.log(`✓  ${ext.slice(1)}→png  ${basename(src)} → ${basename(dest)}`)
      results.converted.push(src)
    } else {
      console.log(`✗  failed   ${basename(src)}`)
      results.failed.push(src)
    }
    continue
  }

  // ── Video: extract poster frame ──────────────────────────────────────────
  if (['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v'].includes(ext)) {
    const dest = join(outDir, `${stem}-frame.jpg`)
    if (extractVideoFrame(src, dest)) {
      console.log(`✓  vid→jpg  ${basename(src)} → ${basename(dest)} (poster frame at 2s)`)
      results.converted.push(src)
    } else {
      console.log(`✗  failed   ${basename(src)} (video frame extraction failed)`)
      results.failed.push(src)
    }
    continue
  }

  // ── everything else: skip ────────────────────────────────────────────────
  const skip = ['.woff', '.woff2', '.ttf', '.otf', '.m4a', '.mp3', '.wav', '.aac',
                '.json', '.md', '.txt', '.html', '.css', '.js', '.ts', '.zip',
                '.sketch', '.fig', '.xd', '.psd', '.ai', '.indd', '.icns', '.ico']
  if (skip.includes(ext)) {
    console.log(`–  skipped  ${basename(src)} (${ext} cannot be shown as an image)`)
    results.skipped.push(src)
    continue
  }

  // unknown extension — try magick as a last resort
  const dest = join(outDir, `${stem}.png`)
  if (convertWithMagick(src, dest)) {
    console.log(`✓  ?→png    ${basename(src)} → ${basename(dest)}`)
    results.converted.push(src)
  } else {
    console.log(`–  skipped  ${basename(src)} (unknown format, no converter succeeded)`)
    results.skipped.push(src)
  }
}

// ── summary ───────────────────────────────────────────────────────────────────

console.log(`
────────────────────────────────────────
  Copied as-is : ${results.copied.length}
  Converted    : ${results.converted.length}
  Skipped      : ${results.skipped.length}
  Failed       : ${results.failed.length}
────────────────────────────────────────
  Upload the files inside: ${outDir}
`)

if (results.failed.length > 0) {
  console.log('Failed files:')
  results.failed.forEach(f => console.log(`  ${f}`))
  console.log()
}

if (results.skipped.length > 0) {
  console.log('Skipped (not image-readable):')
  results.skipped.forEach(f => console.log(`  ${f}`))
  console.log()
}

// Open Finder at the output folder — Cmd+A selects all, then drag into the app
try {
  execSync(`open "${outDir}"`)
  console.log('Finder opened at _ai-ready — press Cmd+A to select all files, then drag them into the app chat.')
} catch {
  console.log(`Open this folder and select all files to upload:\n  ${outDir}`)
}
