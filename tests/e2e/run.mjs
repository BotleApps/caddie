// Runs each e2e spec in its own process (isolated Electron launch) and aggregates results.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const specs = readdirSync(here).filter((f) => f.endsWith('.e2e.mjs')).sort()

let failed = 0
for (const spec of specs) {
  console.log(`\n======== ${spec} ========`)
  const r = spawnSync('node', [join(here, spec)], { stdio: 'inherit', env: process.env })
  if (r.status !== 0) {
    failed++
    console.log(`✗ ${spec} failed (exit ${r.status})`)
  }
}

console.log(`\n${specs.length - failed}/${specs.length} e2e specs passed.`)
process.exit(failed ? 1 : 0)
