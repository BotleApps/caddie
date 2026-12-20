import { BrowserWindow, WebContentsView, session, type WebContents } from 'electron'
import type { Bounds, BrowserState } from '../shared/types'

const PARTITION = 'persist:research'
const MAX_TEXT = 12_000
// The agent must never complete a purchase, so clicks on these labels are refused.
const BLOCKED_CLICK = /\b(pay|payment|checkout|check out|purchase|place order|confirm (and|&) pay|complete booking|book now|reserve now|buy now)\b/i

let view: WebContentsView | null = null
let win: BrowserWindow | null = null
let agentActive = false
// Where the research page is shown in the window; null when no Browse tab is on screen.
let shownAt: Bounds | null = null

// A hidden view stops painting and throttles page scripts, which stalls the agent when the user leaves the Browse tab.
const OFFSCREEN: Bounds = { x: -20_000, y: 0, width: 1200, height: 800 }

function applyBounds(): void {
  if (!view) return
  const target = shownAt && shownAt.width > 0 && shownAt.height > 0 ? shownAt : agentActive ? OFFSCREEN : null
  if (target) view.setBounds({ x: Math.round(target.x), y: Math.round(target.y), width: Math.round(target.width), height: Math.round(target.height) })
  view.setVisible(!!target)
}

const wc = (): WebContents => {
  if (!view) throw new Error('Research browser not ready')
  return view.webContents
}

export function getBrowserState(): BrowserState {
  if (!view) return { url: '', title: '', loading: false, canGoBack: false, canGoForward: false, agentActive }
  const w = view.webContents
  return {
    url: w.getURL(),
    title: w.getTitle(),
    loading: w.isLoading(),
    canGoBack: w.navigationHistory.canGoBack(),
    canGoForward: w.navigationHistory.canGoForward(),
    agentActive
  }
}

function emitState(): void {
  if (win && !win.isDestroyed()) win.webContents.send('browser:state', getBrowserState())
}

export function setAgentActive(active: boolean): void {
  agentActive = active
  applyBounds()
  emitState()
}

export function attachResearchBrowser(window: BrowserWindow): void {
  win = window
  const ses = session.fromPartition(PARTITION)
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'fullscreen'))
  ses.on('will-download', (event) => event.preventDefault())

  view = new WebContentsView({
    webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  view.setBackgroundColor('#ffffff')
  view.setVisible(false)
  view.setBounds({ x: 0, y: 0, width: 1200, height: 800 })
  window.contentView.addChildView(view)

  const w = view.webContents
  // Present as regular Chrome; some travel sites reject the Electron UA.
  w.setUserAgent(w.getUserAgent().replace(/ (Electron|my-vacation-assistant|Wayfinder|Caddie)\/\S+/g, ''))
  w.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void w.loadURL(url)
    return { action: 'deny' }
  })
  w.on('will-navigate', (event, url) => {
    if (!/^https?:\/\//.test(url)) event.preventDefault()
  })
  for (const ev of ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page', 'page-title-updated'] as const)
    w.on(ev as 'did-stop-loading', emitState)
}

export function setBrowserBounds(bounds: Bounds | null): void {
  shownAt = bounds
  applyBounds()
}

function normaliseUrl(input: string): string {
  const s = input.trim()
  if (/^https?:\/\//i.test(s)) return s
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(s)) return `https://${s}`
  return `https://duckduckgo.com/?q=${encodeURIComponent(s)}`
}

function waitForLoad(timeout = 25_000): Promise<void> {
  const w = wc()
  return new Promise((resolve) => {
    let done = false
    const finish = (): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      w.off('did-stop-loading', onStop)
      // let client-side rendering settle
      setTimeout(resolve, 1200)
    }
    const onStop = (): void => finish()
    const timer = setTimeout(finish, timeout)
    w.on('did-stop-loading', onStop)
    setTimeout(() => !w.isLoading() && finish(), 700)
  })
}

export async function navigate(url: string): Promise<void> {
  const target = normaliseUrl(url)
  const loaded = waitForLoad()
  wc().loadURL(target).catch(() => undefined)
  await loaded
}

export const goBack = (): void => wc().navigationHistory.goBack()
export const goForward = (): void => wc().navigationHistory.goForward()
export const reload = (): void => wc().reload()
export const stop = (): void => wc().stop()

const READ_SCRIPT = (offset: number, max: number, links: boolean): string => `(() => {
  const clean = (s) => (s || '').replace(/[ \\t]+/g, ' ').replace(/\\n\\s*\\n\\s*\\n+/g, '\\n\\n').trim();
  const text = clean(document.body ? document.body.innerText : '');
  const out = { url: location.href, title: document.title, image: document.querySelector('meta[property="og:image"]')?.content || undefined, totalChars: text.length, offset: ${offset}, text: text.slice(${offset}, ${offset + max}) };
  const pickBest = (i) => {
    const c = [];
    const add = (u, w) => { if (u && /^https?:/.test(u)) c.push({ u, w }); };
    for (const part of (i.srcset || i.getAttribute('data-srcset') || '').split(',')) {
      const [u, d = ''] = part.trim().split(/\\s+/);
      const n = parseFloat(d) || 1;
      add(u, d.endsWith('x') ? n * (i.naturalWidth || 1) : n);
    }
    add(i.currentSrc || i.src, i.naturalWidth || 0);
    for (const a of ['data-src', 'data-original', 'data-lazy-src', 'data-zoom-image', 'data-full']) add(i.getAttribute(a), 0);
    const link = i.closest('a[href]');
    if (link && /\\.(jpe?g|png|webp)(\\?|$)/i.test(link.href)) add(link.href, 1e6);
    c.sort((a, b) => b.w - a.w);
    return c[0] ? c[0].u : null;
  };
  const photos = [...document.images].filter(i => i.src.startsWith('http') && Math.max(i.naturalWidth, i.width) >= 300).map(i => ({ el: i, url: pickBest(i) })).filter(x => x.url);
  window.__wayPhotos = photos;
  const pics = photos.map(x => x.url);
  out.images = [...new Set([out.image, ...pics].filter(Boolean))].slice(0, 12);
  if (${links}) {
    const seen = new Set();
    out.links = [...document.querySelectorAll('a[href]')]
      .map(a => ({ text: clean(a.innerText).slice(0, 90), href: a.href }))
      .filter(l => l.text && l.href.startsWith('http') && !seen.has(l.href) && seen.add(l.href))
      .slice(0, 60);
  }
  return out;
})()`

export async function readPage(offset = 0, includeLinks = false): Promise<unknown> {
  return wc().executeJavaScript(READ_SCRIPT(Math.max(0, offset | 0), MAX_TEXT, includeLinks))
}

export async function search(query: string): Promise<unknown> {
  await navigate(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`)
  const results = (await wc().executeJavaScript(`(() =>
    [...document.querySelectorAll('.result')].slice(0, 10).map(r => {
      const a = r.querySelector('a.result__a');
      let href = a ? a.href : '';
      try { const u = new URL(href); if (u.searchParams.get('uddg')) href = u.searchParams.get('uddg'); } catch {}
      return { title: a ? a.innerText.trim() : '', url: href, snippet: (r.querySelector('.result__snippet')?.innerText || '').trim() };
    }).filter(r => r.url)
  )()`)) as unknown[]
  if (results.length) return { query, results }
  return { query, note: 'No structured results; page text follows', page: await readPage() }
}

const FIND_SCRIPT = (needle: string, mode: 'click' | 'field'): string => `(() => {
  const needle = ${JSON.stringify(needle.toLowerCase())};
  const blocked = new RegExp(${JSON.stringify(BLOCKED_CLICK.source)}, 'i');
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const labelOf = (el) => [el.innerText, el.value, el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('name'), el.getAttribute('title'),
    el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')?.innerText].filter(Boolean).join(' ').replace(/\\s+/g, ' ').trim();
  const secret = (el) => el.type === 'password' || /^cc-|^(new|current)-password$|one-time-code/.test(el.autocomplete || '') || /card.?number|cvv|cvc|security code|expir/i.test(labelOf(el));
  // The form a control belongs to; without a <form>, the nearest ancestor that also holds a button.
  const scope = (el) => { if (el.form || el.closest('form')) return el.form || el.closest('form'); let p = el.parentElement; for (let i = 0; p && i < 6; i++, p = p.parentElement) if (p.querySelector('button, [role=button], input[type=submit]')) return p; return null; };
  const fields = (root) => [...root.querySelectorAll('input, textarea')];
  const buttons = (root) => [...root.querySelectorAll('button, [role=button], input[type=submit], input[type=button]')];
  const sel = ${mode === 'click' ? `'a, button, [role=button], [role=link], [role=tab], [role=option], input[type=submit], input[type=button], label, summary, li[onclick], div[onclick]'` : `'input:not([type=hidden]):not([type=submit]):not([type=button]), textarea, [contenteditable=true], [role=combobox], [role=searchbox]'`};
  const els = [...document.querySelectorAll(sel)].filter(visible);
  const scored = els.map(el => { const l = labelOf(el).toLowerCase(); return { el, l, s: l === needle ? 3 : l.startsWith(needle) ? 2 : l.includes(needle) ? 1 : 0 }; })
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.l.length - b.l.length);
  const hit = scored[0] || ${mode === 'field' ? 'els.map(el => ({ el, l: labelOf(el) }))[0]' : 'null'};
  if (!hit) return null;
  const matched = labelOf(hit.el).slice(0, 120);
  const area = scope(hit.el);
  hit.el.scrollIntoView({ block: 'center' });
  ${
    mode === 'click'
      ? `// Checked before clicking: a booking label, or a submit button in a form that asks for passwords or card details.
  const submits = hit.el.type === 'submit' || (hit.el.tagName === 'BUTTON' && (hit.el.type || 'submit') === 'submit' && hit.el.form);
  if (blocked.test(matched) || (submits && area && fields(area).some(secret))) return { matched, blocked: true };
  hit.el.click();`
      : `if (secret(hit.el)) return { matched, sensitive: true };
  // Pressing Enter here would submit a booking or payment step.
  const booking = !!area && (fields(area).some(secret) || buttons(area).some(b => blocked.test(labelOf(b))));
  hit.el.focus(); if (hit.el.select) hit.el.select();
  return { matched, booking };`
  }
  return { matched };
})()`

export async function click(text: string): Promise<unknown> {
  if (BLOCKED_CLICK.test(text)) throw new Error('Refused: the research assistant never books or pays. Ask the user to do this step.')
  const before = wc().getURL()
  const hit = (await wc().executeJavaScript(FIND_SCRIPT(text, 'click'))) as { matched: string; blocked?: boolean } | null
  if (!hit) return { ok: false, error: `No clickable element matching "${text}"` }
  if (hit.blocked) return { ok: false, error: 'Matched a booking/payment control; not clicking. Ask the user to do this step.' }
  await waitForLoad(15_000)
  return { ok: true, clicked: hit.matched, navigated: wc().getURL() !== before, url: wc().getURL(), title: wc().getTitle() }
}

export async function fill(field: string, value: string, submit: boolean): Promise<unknown> {
  const w = wc()
  const hit = (await w.executeJavaScript(FIND_SCRIPT(field, 'field'))) as { matched: string; sensitive?: boolean; booking?: boolean } | null
  if (!hit) return { ok: false, error: `No input matching "${field}"` }
  // Web pages are untrusted and may try to talk the agent into entering secrets; refuse in code, not just in the prompt.
  if (hit.sensitive) return { ok: false, error: 'Refused: that is a password or payment field. Ask the user to fill it in themselves.' }
  await w.insertText(value)
  if (submit && hit.booking) {
    return { ok: true, field: hit.matched, url: w.getURL(), submitted: false, note: 'Typed but did not submit: this form books or pays. Ask the user to continue from here.' }
  }
  if (submit) {
    w.sendInputEvent({ type: 'keyDown', keyCode: 'Return' })
    w.sendInputEvent({ type: 'char', keyCode: '\r' })
    w.sendInputEvent({ type: 'keyUp', keyCode: 'Return' })
    await waitForLoad(15_000)
  } else {
    await new Promise((r) => setTimeout(r, 600))
  }
  return { ok: true, field: hit.matched, url: w.getURL() }
}

const CLICK_PHOTO_SCRIPT = (url: string): string => `(() => {
  const want = ${JSON.stringify(url)};
  const hit = (window.__wayPhotos || []).find(x => x.url === want);
  if (!hit) return { error: 'That photo is not on this page. Read the page first.' };
  const target = hit.el.closest('a[href]') || hit.el;
  if (target.tagName === 'A' && /\\.(jpe?g|png|webp)(\\?|$)/i.test(target.href)) return { direct: target.href };
  target.scrollIntoView({ block: 'center' });
  target.click();
  return { clicked: true };
})()`

const LARGEST_IMAGE_SCRIPT = `(() => {
  const big = [...document.images]
    .filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0 && i.naturalWidth >= 600; })
    .sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0];
  return big ? { src: big.currentSrc || big.src, width: big.naturalWidth, height: big.naturalHeight } : null;
})()`

/** Clicks a photo from the last browser_read and returns the full-size image shown in its viewer. */
export async function openPhoto(url: string): Promise<unknown> {
  const before = wc().getURL()
  const hit = (await wc().executeJavaScript(CLICK_PHOTO_SCRIPT(url))) as { error?: string; direct?: string; clicked?: boolean }
  if (hit.error) return { ok: false, error: hit.error }
  if (hit.direct) return { ok: true, imageUrl: hit.direct, navigated: false }
  await waitForLoad(15_000)
  await new Promise((r) => setTimeout(r, 1000))
  const big = (await wc().executeJavaScript(LARGEST_IMAGE_SCRIPT)) as { src: string; width: number; height: number } | null
  wc().sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  wc().sendInputEvent({ type: 'keyUp', keyCode: 'Escape' })
  return { ok: !!big, imageUrl: big?.src ?? null, width: big?.width ?? 0, height: big?.height ?? 0, navigated: wc().getURL() !== before, url: wc().getURL() }
}

export async function scroll(direction: 'down' | 'up'): Promise<unknown> {
  await wc().executeJavaScript(`window.scrollBy(0, ${direction === 'up' ? -1 : 1} * window.innerHeight * 0.9)`)
  await new Promise((r) => setTimeout(r, 800))
  return { ok: true }
}
