import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'

const media = resolve(import.meta.dirname, '../../media')
const review = join(media, 'review')
mkdirSync(review, { recursive: true })
const probe = file => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }))
const images = JSON.parse(readFileSync(join(media, 'images.json'), 'utf8'))
const videos = JSON.parse(readFileSync(join(media, 'videos.json'), 'utf8'))
const results = []

for (const image of images) {
  const file = join(media, image.file)
  const bytes = readFileSync(file)
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG', image.file)
  assert.equal(bytes.readUInt32BE(16), image.width, image.file)
  assert.equal(bytes.readUInt32BE(20), image.height, image.file)
  results.push({ file: image.file, bytes: bytes.length, status: 'passed' })
}
for (const video of videos) {
  const file = join(media, video.file)
  const info = probe(file)
  const stream = info.streams.find(stream => stream.codec_type === 'video')
  assert.equal(stream.width, video.width, video.file)
  assert.equal(stream.height, video.height, video.file)
  assert.equal(stream.codec_name, 'h264', video.file)
  assert.equal(stream.r_frame_rate, '30/1', video.file)
  assert.ok(Math.abs(Number(info.format.duration) - video.seconds) < .15, video.file)
  assert.ok(info.streams.some(stream => stream.codec_type === 'audio' && stream.codec_name === 'aac'), video.file)
  const ending = `${video.file.split('/').pop().replace('.mp4', '')}-ending.png`
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(video.seconds - 1), '-i', file, '-frames:v', '1', '-update', '1', join(review, ending)])
  results.push({ file: video.file, bytes: statSync(file).size, seconds: Number(info.format.duration), ending: `review/${ending}`, status: 'passed' })
}
for (const orientation of ['horizontal', 'vertical']) {
  const base = `videos/caddie-launch-30s-${orientation}`
  const silent = probe(join(media, `${base}-silent.mp4`))
  assert.ok(!silent.streams.some(stream => stream.codec_type === 'audio'))
  const webm = probe(join(media, `${base}.webm`))
  assert.ok(webm.streams.some(stream => stream.codec_name === 'vp9'))
  results.push({ file: `${base}-silent.mp4`, status: 'passed' }, { file: `${base}.webm`, status: 'passed' })
}
const teaser = 'videos/caddie-teaser-6s.gif'
assert.ok(statSync(join(media, teaser)).size > 0)
results.push({ file: teaser, status: 'passed' })
writeFileSync(join(review, 'verification.json'), JSON.stringify({ verifiedAt: new Date().toISOString(), images: images.length, videos: videos.length, results }, null, 2))
console.log(`Verified ${images.length} images, ${videos.length} main videos, and 5 additional exports. Ending frames saved in ${review}.`)
