// Shared harness for Playwright-on-Electron e2e specs.
// Mirrors the launch pattern proven in scripts/smoke.mjs: electron.launch({ args: ['.'] })
// with an isolated WAYFINDER_USER_DATA dir, plus an optional mock OpenAI-compatible LLM.
import { _electron as electron } from 'playwright'
import http from 'node:http'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Start a mock OpenAI-compatible server. `handler({ plan, userText, toolResults, call, say, replies })`
 * is invoked per chat request and should emit tool calls / text via the helpers.
 * Returns { port, close, state }.
 */
export async function startMockLlm(handler) {
  const state = { requests: 0 }
  const server = http.createServer((req, res) => {
    if (req.url.endsWith('/models')) {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ data: [{ id: 'mock-model' }] }))
    }
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      state.requests++
      const { messages } = JSON.parse(body)
      const planMatch = messages[0].content.match(/<plan>\n(.*)\n<\/plan>/s)
      const plan = planMatch ? JSON.parse(planMatch[1]) : { trip: {}, items: [], stops: [] }
      const lastUser = messages.findLastIndex((m) => m.role === 'user')
      const parts = Array.isArray(messages[lastUser].content) ? messages[lastUser].content : [{ type: 'text', text: messages[lastUser].content }]
      const userText = parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n')
      const toolResults = messages.slice(lastUser + 1).filter((m) => m.role === 'tool')

      res.setHeader('Content-Type', 'text/event-stream')
      const send = (delta) => res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`)
      const say = (text) => text.split(' ').forEach((w) => send({ content: w + ' ' }))
      const call = (i, name, args) => {
        const json = JSON.stringify(args)
        send({ tool_calls: [{ index: i, id: `call_${name}_${i}`, function: { name, arguments: json.slice(0, 15) } }] })
        send({ tool_calls: [{ index: i, function: { arguments: json.slice(15) } }] })
      }
      const replies = (i, list) => call(i, 'suggest_replies', { replies: list })
      try {
        handler({ plan, userText, toolResults, messages, state, call, say, replies })
      } finally {
        res.end('data: [DONE]\n\n')
      }
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { port: server.address().port, close: () => server.close(), state }
}

/** Launch the built app with an isolated data dir. Returns { app, page, userData }. */
export async function launchApp(options = {}) {
  const userData = mkdtempSync(join(tmpdir(), 'caddie-e2e-'))
  // The dev shell may set ELECTRON_RUN_AS_NODE=1, which makes Electron start as a plain
  // Node process and never open a window. Strip it so Playwright can launch the GUI.
  const env = {
    ...process.env,
    WAYFINDER_USER_DATA: userData,
    WAYFINDER_PDF_OUT: userData,
    ...(options.onboarding ? {} : { WAYFINDER_SKIP_ONBOARDING: '1' })
  }
  if (options.onboarding) delete env.WAYFINDER_SKIP_ONBOARDING
  delete env.ELECTRON_RUN_AS_NODE
  const app = await electron.launch({ args: ['.'], env })
  const page = await app.firstWindow()
  await page.setViewportSize({ width: 1480, height: 940 })
  return { app, page, userData }
}

/** Point the app at the mock LLM so AI mode turns on, then reload so the renderer re-reads settings. */
export async function configureAi(page, port) {
  await page.evaluate((p) => window.api.settings.set({ llmProvider: 'openai', llmBaseUrl: `http://127.0.0.1:${p}/v1`, llmModel: 'mock-model' }), port)
  await page.reload()
  await page.waitForLoadState('domcontentloaded')
  // Let the settings store re-hydrate before callers navigate.
  await page.waitForTimeout(300)
}

/** A tiny assertion helper: records pass/fail and throws at the end if anything failed. */
export function checker() {
  const results = []
  const check = (name, cond) => {
    results.push([name, !!cond])
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
  }
  const finish = () => {
    const failed = results.filter(([, ok]) => !ok)
    if (failed.length) throw new Error(`${failed.length} check(s) failed: ${failed.map(([n]) => n).join(', ')}`)
    console.log(`\nAll ${results.length} checks passed.`)
  }
  return { check, finish }
}
