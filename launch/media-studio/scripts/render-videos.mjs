import { spawnSync, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'

const studio = resolve(import.meta.dirname, '..')
const output = resolve(studio, '../media/videos')
mkdirSync(output, { recursive: true })
mkdirSync(join(studio, 'out'), { recursive: true })
const jobs = [
  ['promo','horizontal',15,1920,1080], ['promo','vertical',15,1080,1920],
  ['launch','horizontal',30,1920,1080], ['launch','vertical',30,1080,1920],
  ['walkthrough','horizontal',60,1920,1080], ['walkthrough','vertical',60,1080,1920],
  ['launch','square',30,1080,1080], ['extended','horizontal',90,1920,1080]
]
const force = process.argv.includes('--force')
const selected = process.argv.slice(2).filter(arg => arg !== '--force')
if (selected.some(id => !jobs.some(([cut, orientation]) => id === `Caddie-${cut}-${orientation}`))) {
  throw new Error('Unknown composition. Use one of the Caddie composition IDs in src/Root.tsx.')
}
const complete = (file, seconds, width, height) => {
  if (!existsSync(file)) return false
  try {
    const info = JSON.parse(execFileSync('ffprobe', ['-v','error','-show_format','-show_streams','-of','json',file], {encoding:'utf8'}))
    const video = info.streams.find(stream => stream.codec_type === 'video')
    return video?.codec_name === 'h264' && video.width === width && video.height === height && Math.abs(Number(info.format.duration) - seconds) < .15 && info.streams.some(stream => stream.codec_name === 'aac')
  } catch { return false }
}
for (const [cut,orientation,seconds,width,height] of jobs) {
  const id = `Caddie-${cut}-${orientation}`
  if (selected.length && !selected.includes(id)) continue
  const file = join(output,`caddie-${cut}-${seconds}s-${orientation}.mp4`)
  if (!force && complete(file, seconds, width, height)) {
    console.log(`Reusing completed ${id}`)
    continue
  }
  console.log(`Rendering ${id} → ${file}`)
  const result = spawnSync(process.execPath,[join(studio,'node_modules/@remotion/cli/remotion-cli.js'),'render','src/index.ts',id,file,'--codec=h264','--audio-codec=aac','--crf=20','--concurrency=3','--log=error'],{cwd:studio,encoding:'utf8',maxBuffer:32*1024*1024})
  writeFileSync(join(studio,'out',`${id}.log`),(result.stdout??'')+(result.stderr??''))
  if (result.status!==0) throw new Error(`Render failed for ${id}: ${(result.stderr??result.stdout).slice(-3000)}`)
  console.log(`Finished ${id}`)
}
if (!selected.length) {
  for (const orientation of ['horizontal','vertical']) {
    const base = `caddie-launch-30s-${orientation}`
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',join(output,`${base}.mp4`),'-c','copy','-an',join(output,`${base}-silent.mp4`)],{stdio:'inherit'})
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',join(output,`${base}.mp4`),'-c:v','libvpx-vp9','-b:v','0','-crf','34','-row-mt','1','-c:a','libopus','-b:a','96k',join(output,`${base}.webm`)],{stdio:'inherit'})
  }
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-t','6','-i',join(output,'caddie-promo-15s-horizontal.mp4'),'-filter_complex','fps=8,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse','-loop','0',join(output,'caddie-teaser-6s.gif')],{stdio:'inherit'})
}
writeFileSync(resolve(output,'../videos.json'),JSON.stringify(jobs.filter(([cut,orientation,seconds,width,height]) => complete(join(output,`caddie-${cut}-${seconds}s-${orientation}.mp4`), seconds, width, height)).map(([cut,orientation,seconds,width,height])=>({file:`videos/caddie-${cut}-${seconds}s-${orientation}.mp4`,cut,orientation,seconds,width,height,fps:30,audio:'Original synthetic ambient music and logo chime',disclosure:'Guided demo; illustrative data; edited timings'})),null,2))
