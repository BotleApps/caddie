// Records live, viewport-sized frames with their timing between UI actions.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

export async function recordWalkthrough(page, directory) {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
  mkdirSync(directory, { recursive: true })
  const frames = []
  let failure
  let recording = true
  // Unlike compositor screencasts, viewport screenshots retain consistent dimensions
  // when Electron's physical window and Playwright's CSS viewport have different sizes.
  const capture = async () => {
    try {
      while (recording) {
        const time = Date.now() / 1000
        const file = `frame-${String(frames.length).padStart(6, '0')}.jpg`
        const data = await page.screenshot({ type: 'jpeg', quality: 90, scale: 'css', caret: 'hide', timeout: 10000 })
        writeFileSync(join(directory, file), data)
        frames.push({ file, time })
        await pause(Math.max(0, 125 - (Date.now() / 1000 - time) * 1000))
      }
    } catch (error) {
      failure = error
    }
  }
  const capturing = capture()
  return async output => {
    const end = Date.now() / 1000
    recording = false
    await capturing
    if (failure) throw failure
    if (frames.length < 2) throw new Error('No usable video frames were captured')
    const lines = ['ffconcat version 1.0']
    frames.forEach((frame, index) => {
      const next = frames[index + 1]?.time ?? end
      lines.push(`file '${frame.file}'`, `duration ${Math.max(1 / 60, next - frame.time).toFixed(6)}`)
    })
    lines.push(`file '${frames.at(-1).file}'`)
    const manifest = join(directory, 'frames.ffconcat')
    writeFileSync(manifest, lines.join('\n'))
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', manifest,
      '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p,fps=24', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24',
      '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-movflags', '+faststart', '-an', output
    ], { stdio: 'inherit' })
    console.log(`Recorded ${frames.length} live frames to ${output}`)
  }
}
