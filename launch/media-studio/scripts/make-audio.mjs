// Original, quiet synthetic underscore and logo chime. No third-party recordings.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'

const dir = resolve(import.meta.dirname, '../public/audio')
mkdirSync(dir, { recursive: true })
const rate = 44100
function write(name, seconds, sample) {
  const pcm = Buffer.alloc(Math.ceil(seconds * rate) * 2)
  for (let i = 0; i < pcm.length / 2; i++) {
    const value = Math.max(-.8, Math.min(.8, sample(i / rate)))
    pcm.writeInt16LE(Math.round(value * 32767), i * 2)
  }
  const input = join(dir, `${name}.pcm`)
  writeFileSync(input, pcm)
  execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y','-f','s16le','-ar',String(rate),'-ac','1','-i',input,'-c:a','aac','-b:a','160k',join(dir,`${name}.m4a`)], { stdio:'inherit' })
  rmSync(input)
}
const chords = [
  [174.614,220,261.626,329.628], [146.832,174.614,220,261.626],
  [130.813,164.814,195.998,246.942], [164.814,195.998,246.942,293.665]
]
write('cove-ambient', 92, t => {
  const chord = chords[Math.floor(t / 5) % chords.length]
  const within = t % 5
  const envelope = Math.min(1, within / .8, (5 - within) / .8)
  let value = chord.reduce((sum, hz, i) => sum + Math.sin(2 * Math.PI * hz * t + i * .3) * .014 * envelope, 0)
  const beat = t % .625
  const hz = chord[Math.floor(t / .625) % 4] * 2
  value += Math.sin(2 * Math.PI * hz * beat) * Math.exp(-beat * 9) * .055 * Math.min(1,beat / .009)
  value += Math.sin(2 * Math.PI * chord[0] / 2 * t) * .013 * envelope
  return value * Math.min(1,t / 2,(92 - t) / 3)
})
write('cove-chime', 3, t => {
  let sum = 0
  for (const [i,hz] of [523.251,659.255,783.991].entries()) {
    const at = t - i * .18
    if (at >= 0) sum += (Math.sin(2 * Math.PI * hz * at) + .18 * Math.sin(2 * Math.PI * hz * 2 * at)) * Math.exp(-at * 2.6) * .15 * Math.min(1,at / .008)
  }
  return sum
})
console.log('Created original ambient music and Magic Cove outro chime.')
