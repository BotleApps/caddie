import Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { safeStorage } from 'electron'
import { DEFAULT_WEIGHTS } from '../shared/domain'
import type {
  Attachment,
  ChatMessage,
  ChatPage,
  ChatPageRequest,
  ChoiceRequest,
  Item,
  ItemInput,
  MessageRole,
  OptionInput,
  PrepareItem,
  Settings,
  SettingsInput,
  Stop,
  StopInput,
  Trip,
  TripInput,
  TripOption,
  TripPass
} from '../shared/types'

/** An attachment as saved: the preview plus any text extracted from it. */
export interface StoredAttachment extends Attachment {
  text?: string
}

let db: Database.Database

/** Emits the tripId whenever trip data changes, so every window can refresh. */
export const dataEvents = new EventEmitter()

export function initDb(file: string): void {
  db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(`
    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      data TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS options (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      data TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS geocache (query TEXT PRIMARY KEY, lat REAL, lng REAL);
    CREATE INDEX IF NOT EXISTS idx_items_trip ON items(trip_id);
    CREATE INDEX IF NOT EXISTS idx_options_trip ON options(trip_id);
    CREATE INDEX IF NOT EXISTS idx_messages_trip ON messages(trip_id, created_at);
  `)
  // Databases created before quick replies existed lack this column.
  const cols = db.prepare("PRAGMA table_info('messages')").all() as { name: string }[]
  if (!cols.some((c) => c.name === 'replies')) db.exec('ALTER TABLE messages ADD COLUMN replies TEXT')
  if (!cols.some((c) => c.name === 'attachments')) db.exec('ALTER TABLE messages ADD COLUMN attachments TEXT')
  if (!cols.some((c) => c.name === 'choice')) db.exec('ALTER TABLE messages ADD COLUMN choice TEXT')
}

// Rows saved before stops, legs and photos existed lack these fields.
const ITEM_DEFAULTS: Partial<Item> = { stopId: null, startDate: null, endDate: null, from: '', to: '', transfer: false }
const OPTION_DEFAULTS: Partial<TripOption> = { mode: null, imageUrl: '', lat: null, lng: null, recommendRank: null, recommendReason: '', edited: [], prepare: '', highlight: '', deals: [], cancellable: null, cancelBy: null }
const normTrip = (t: Trip): Trip => ({ ...t, origin: t.origin ?? '', stops: t.stops ?? [], dayNotes: t.dayNotes ?? {}, budgetPlan: t.budgetPlan ?? null, transfers: t.transfers ?? null, infants: t.infants ?? 0, seniors: t.seniors ?? 0, prepareChecklist: t.prepareChecklist ?? [], prepareChecklistAt: t.prepareChecklistAt ?? null, prepareChecklistSig: t.prepareChecklistSig ?? null, summary: t.summary ?? '', summaryAt: t.summaryAt ?? null, summarySig: t.summarySig ?? null, passes: t.passes ?? [], passesAt: t.passesAt ?? null, passesSig: t.passesSig ?? null })
const normItem = (i: Item): Item => ({ ...ITEM_DEFAULTS, ...i })
const PHOTO_LIMIT = 6
/** Keeps up to six photo links, unique; the first is the cover. */
function photoFields(urls: unknown): Pick<TripOption, 'imageUrls' | 'imageUrl'> {
  const items = Array.isArray(urls) ? urls : [urls]
  const list = [...new Set(items.filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u)))].slice(0, PHOTO_LIMIT)
  return { imageUrls: list, imageUrl: list[0] ?? '' }
}
// Rows saved before the photo gallery only have imageUrl.
const normOption = (o: TripOption): TripOption => {
  const row = { ...OPTION_DEFAULTS, ...o }
  return { ...row, ...photoFields(row.imageUrls?.length ? row.imageUrls : row.imageUrl) }
}

const now = (): string => new Date().toISOString()

function parseRows<T>(rows: unknown[]): T[] {
  return (rows as { data: string }[]).map((r) => JSON.parse(r.data) as T)
}

function changed(tripId: string): void {
  db.prepare('UPDATE trips SET updated_at = ? WHERE id = ?').run(now(), tripId)
  dataEvents.emit('changed', tripId)
}

// ---------- trips ----------

export function listTrips(): Trip[] {
  return parseRows<Trip>(db.prepare('SELECT data FROM trips ORDER BY updated_at DESC').all()).map(normTrip)
}

export function getTrip(id: string): Trip | null {
  const row = db.prepare('SELECT data FROM trips WHERE id = ?').get(id) as { data: string } | undefined
  return row ? normTrip(JSON.parse(row.data) as Trip) : null
}

export function createTrip(input: TripInput, itemSeeds: ItemInput[] = []): Trip {
  const ts = now()
  const trip: Trip = {
    name: 'New trip',
    destinations: [],
    origin: '',
    startDate: null,
    endDate: null,
    adults: 2,
    children: 0,
    infants: 0,
    seniors: 0,
    tripType: 'Leisure',
    budget: null,
    budgetPlan: null,
    transfers: null,
    currency: getSettings().defaultCurrency,
    preferences: '',
    dayNotes: {},
    stops: [],
    prepareChecklist: [],
    prepareChecklistAt: null,
    prepareChecklistSig: null,
    summary: '',
    summaryAt: null,
    summarySig: null,
    passes: [],
    passesAt: null,
    passesSig: null,
    ...input,
    weights: { ...DEFAULT_WEIGHTS, ...input.weights },
    id: randomUUID(),
    createdAt: ts,
    updatedAt: ts
  }
  db.transaction(() => {
    db.prepare('INSERT INTO trips (id, data, updated_at) VALUES (?, ?, ?)').run(trip.id, JSON.stringify(trip), ts)
    for (const seed of itemSeeds) insertItem(trip.id, seed)
  })()
  dataEvents.emit('changed', trip.id)
  return trip
}

export function updateTrip(id: string, patch: TripInput): Trip {
  const current = getTrip(id)
  if (!current) throw new Error(`Trip ${id} not found`)
  const next: Trip = {
    ...current,
    ...patch,
    weights: { ...current.weights, ...patch.weights },
    dayNotes: Object.fromEntries(
      Object.entries({ ...current.dayNotes, ...patch.dayNotes }).filter(([, v]) => v.trim() !== '')
    ),
    id,
    updatedAt: now()
  }
  db.prepare('UPDATE trips SET data = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(next), next.updatedAt, id)
  dataEvents.emit('changed', id)
  return next
}

/** Replace the prepare checklist, keeping ticks on items whose text survives the regeneration. */
export function setPrepareChecklist(tripId: string, items: { text: string; group: string }[], sig: string | null = null): Trip {
  const current = getTrip(tripId)
  if (!current) throw new Error(`Trip ${tripId} not found`)
  const key = (t: string): string => t.trim().toLowerCase()
  const wasDone = new Set((current.prepareChecklist ?? []).filter((i) => i.done).map((i) => key(i.text)))
  const checklist: PrepareItem[] = items
    .filter((i) => i.text?.trim())
    .map((i) => ({ text: i.text.trim(), group: (i.group || 'General').trim(), done: wasDone.has(key(i.text)) }))
  return updateTrip(tripId, { prepareChecklist: checklist, prepareChecklistAt: now(), prepareChecklistSig: sig })
}

/** Store the AI-written trip summary and the leg signature it was built from. */
export function setTripSummary(tripId: string, summary: string, sig: string | null = null): Trip {
  return updateTrip(tripId, { summary: summary.trim(), summaryAt: now(), summarySig: sig })
}

/** Store the destination passes/savings the AI found and the leg signature they were built from. */
export function setTripPasses(tripId: string, passes: TripPass[], sig: string | null = null): Trip {
  const clean = passes
    .filter((p) => p.name?.trim())
    .map((p) => ({
      name: String(p.name).trim(),
      covers: String(p.covers ?? '').trim(),
      cost: String(p.cost ?? '').trim(),
      worthFor: String(p.worthFor ?? '').trim(),
      where: String(p.where ?? '').trim(),
      validity: String(p.validity ?? '').trim()
    }))
  return updateTrip(tripId, { passes: clean, passesAt: now(), passesSig: sig })
}

export function addStop(tripId: string, input: StopInput): Stop {
  const trip = getTrip(tripId)
  if (!trip) throw new Error(`Trip ${tripId} not found`)
  const stop: Stop = { name: 'New stop', startDate: null, endDate: null, notes: '', ...input, id: randomUUID() }
  updateTrip(tripId, { stops: [...trip.stops, stop] })
  return stop
}

export function updateStop(tripId: string, stopId: string, patch: StopInput): Stop {
  const trip = getTrip(tripId)
  const current = trip?.stops.find((s) => s.id === stopId)
  if (!trip || !current) throw new Error(`Stop ${stopId} not found`)
  const next: Stop = { ...current, ...patch, id: stopId }
  updateTrip(tripId, { stops: trip.stops.map((s) => (s.id === stopId ? next : s)) })
  return next
}

export function removeStop(tripId: string, stopId: string): void {
  const trip = getTrip(tripId)
  if (!trip) return
  db.transaction(() => {
    for (const item of listItems(tripId)) if (item.stopId === stopId) writeItem({ ...item, stopId: null })
    updateTrip(tripId, { stops: trip.stops.filter((s) => s.id !== stopId) })
  })()
}

export function removeTrip(id: string): void {
  db.prepare('DELETE FROM trips WHERE id = ?').run(id)
  dataEvents.emit('changed', id)
}

// ---------- items ----------

export function listItems(tripId: string): Item[] {
  return parseRows<Item>(db.prepare('SELECT data FROM items WHERE trip_id = ? ORDER BY created_at').all(tripId)).map(normItem)
}

export function getItem(id: string): Item | null {
  const row = db.prepare('SELECT data FROM items WHERE id = ?').get(id) as { data: string } | undefined
  return row ? normItem(JSON.parse(row.data) as Item) : null
}

function writeItem(item: Item): void {
  db.prepare('UPDATE items SET data = ? WHERE id = ?').run(JSON.stringify(item), item.id)
}

function insertItem(tripId: string, input: ItemInput): Item {
  const item: Item = {
    title: '',
    requirements: '',
    stopId: null,
    startDate: null,
    endDate: null,
    from: '',
    to: '',
    transfer: false,
    ...input,
    id: randomUUID(),
    tripId,
    createdAt: now()
  }
  db.prepare('INSERT INTO items (id, trip_id, data, created_at) VALUES (?, ?, ?, ?)').run(
    item.id,
    tripId,
    JSON.stringify(item),
    item.createdAt
  )
  return item
}

export function createItem(tripId: string, input: ItemInput): Item {
  if (!getTrip(tripId)) throw new Error(`Trip ${tripId} not found`)
  const item = insertItem(tripId, input)
  changed(tripId)
  return item
}

export function updateItem(id: string, patch: Partial<ItemInput>): Item {
  const current = getItem(id)
  if (!current) throw new Error(`Item ${id} not found`)
  const next: Item = { ...current, ...patch, id, tripId: current.tripId }
  writeItem(next)
  changed(current.tripId)
  return next
}

export function removeItem(id: string): void {
  const current = getItem(id)
  if (!current) return
  db.prepare('DELETE FROM items WHERE id = ?').run(id)
  changed(current.tripId)
}

// ---------- options ----------

export function listOptions(tripId: string): TripOption[] {
  return parseRows<TripOption>(
    db.prepare('SELECT data FROM options WHERE trip_id = ? ORDER BY created_at').all(tripId)
  ).map(normOption)
}

export function getOption(id: string): TripOption | null {
  const row = db.prepare('SELECT data FROM options WHERE id = ?').get(id) as { data: string } | undefined
  return row ? normOption(JSON.parse(row.data) as TripOption) : null
}

export function createOption(input: OptionInput): TripOption {
  const item = getItem(input.itemId)
  if (!item) throw new Error(`Item ${input.itemId} not found`)
  const trip = getTrip(item.tripId)!
  const ts = now()
  const option: TripOption = {
    title: 'Untitled option',
    provider: '',
    url: '',
    price: null,
    currency: trip.currency,
    priceUnit: 'total',
    rating: null,
    reviewCount: null,
    location: '',
    lat: null,
    lng: null,
    mode: null,
    startAt: null,
    endAt: null,
    pros: [],
    cons: [],
    deals: [],
    notes: '',
    details: {},
    scores: {},
    status: 'idea',
    selected: false,
    source: 'manual',
    recommendRank: null,
    recommendReason: '',
    edited: [],
    prepare: '',
    highlight: '',
    cancellable: null,
    cancelBy: null,
    ...input,
    ...photoFields(input.imageUrls ?? input.imageUrl),
    id: randomUUID(),
    tripId: item.tripId,
    createdAt: ts,
    updatedAt: ts
  }
  db.prepare('INSERT INTO options (id, trip_id, item_id, data, created_at) VALUES (?, ?, ?, ?, ?)').run(
    option.id,
    option.tripId,
    option.itemId,
    JSON.stringify(option),
    ts
  )
  changed(option.tripId)
  return option
}

function writeOption(o: TripOption): void {
  db.prepare('UPDATE options SET data = ?, item_id = ? WHERE id = ?').run(JSON.stringify(o), o.itemId, o.id)
}

/** Content fields whose user changes are tracked; status, package pick and AI ranking are not. */
const TRACKED_FIELDS = ['title', 'provider', 'url', 'price', 'currency', 'priceUnit', 'rating', 'reviewCount', 'location', 'mode', 'imageUrls', 'startAt', 'endAt', 'pros', 'cons', 'deals', 'notes', 'details', 'scores', 'prepare', 'highlight'] as const

/** `by` tells who is changing it: the user (through the UI) or the assistant. */
export function updateOption(id: string, patch: Partial<OptionInput>, by: 'user' | 'ai' = 'ai'): TripOption {
  const current = getOption(id)
  if (!current) throw new Error(`Option ${id} not found`)
  const next: TripOption = {
    ...current,
    ...patch,
    scores: { ...current.scores, ...patch.scores },
    // empty-string values remove a detail key
    details: Object.fromEntries(
      Object.entries({ ...current.details, ...patch.details }).filter(([, v]) => v !== '')
    ),
    id,
    tripId: current.tripId,
    updatedAt: now()
  }
  if (patch.imageUrls !== undefined || patch.imageUrl !== undefined) Object.assign(next, photoFields(patch.imageUrls ?? [patch.imageUrl ?? '', ...current.imageUrls]))
  // A new location makes the old coordinates wrong; they are looked up again unless supplied.
  if (patch.location !== undefined && patch.location !== current.location && patch.lat === undefined && patch.lng === undefined) {
    next.lat = null
    next.lng = null
  }
  if (by === 'user' && current.source === 'ai') {
    const touched = TRACKED_FIELDS.filter((f) => JSON.stringify(current[f]) !== JSON.stringify(next[f]))
    next.edited = [...new Set([...current.edited, ...touched])]
  } else next.edited = current.edited
  writeOption(next)
  changed(current.tripId)
  return next
}

/** Marks one option as the package pick for its item and unmarks its siblings. */
export function chooseOption(id: string): void {
  const target = getOption(id)
  if (!target) throw new Error(`Option ${id} not found`)
  db.transaction(() => {
    for (const o of listOptions(target.tripId)) {
      if (o.itemId !== target.itemId) continue
      const selected = o.id === id
      if (o.selected === selected && !(selected && o.status === 'idea')) continue
      writeOption({
        ...o,
        selected,
        status: selected && o.status === 'idea' ? 'shortlist' : o.status,
        updatedAt: now()
      })
    }
  })()
  changed(target.tripId)
}

export function removeOption(id: string): void {
  const current = getOption(id)
  if (!current) return
  db.prepare('DELETE FROM options WHERE id = ?').run(id)
  changed(current.tripId)
}

// ---------- chat ----------

const MESSAGE_COLUMNS = 'id, trip_id AS tripId, role, content, replies, choice, attachments, created_at AS createdAt'
type MessageRow = Omit<ChatMessage, 'replies' | 'choice' | 'attachments'> & { replies: string | null; choice: string | null; attachments: string | null }

function mapMessages(rows: MessageRow[]): (Omit<ChatMessage, 'attachments'> & { attachments?: StoredAttachment[] })[] {
  return rows.map(({ replies, choice, attachments, ...m }) => ({
    ...m,
    ...(replies ? { replies: JSON.parse(replies) as string[] } : {}),
    ...(choice ? { choice: JSON.parse(choice) as ChoiceRequest } : {}),
    ...(attachments ? { attachments: JSON.parse(attachments) as StoredAttachment[] } : {})
  }))
}

const withoutText = (m: ReturnType<typeof mapMessages>[number]): ChatMessage => ({ ...m, attachments: m.attachments?.map(({ text: _text, ...a }) => a) })

export function listMessages(tripId: string): ChatMessage[] {
  return listMessagesFull(tripId).map(withoutText)
}

/** A window of the conversation, oldest first, so a long history loads in pieces. */
export function pageMessages(tripId: string, { limit = 30, before, since }: ChatPageRequest): ChatPage {
  const rowidOf = (id?: string): number | undefined =>
    id ? (db.prepare('SELECT rowid AS r FROM messages WHERE id = ? AND trip_id = ?').get(id, tripId) as { r: number } | undefined)?.r : undefined
  const size = Math.max(1, Math.min(200, limit))
  const from = rowidOf(since)
  const cursor = rowidOf(before)
  const rows = (
    from != null
      ? db.prepare(`SELECT rowid AS rid, ${MESSAGE_COLUMNS} FROM messages WHERE trip_id = ? AND rowid >= ? ORDER BY rowid`).all(tripId, from)
      : db
          .prepare(`SELECT rowid AS rid, ${MESSAGE_COLUMNS} FROM messages WHERE trip_id = ? ${cursor != null ? 'AND rowid < ?' : ''} ORDER BY rowid DESC LIMIT ?`)
          .all(...(cursor != null ? [tripId, cursor, size] : [tripId, size]))
          .reverse()
  ) as (MessageRow & { rid: number })[]
  const hasMore = rows.length > 0 && !!db.prepare('SELECT 1 FROM messages WHERE trip_id = ? AND rowid < ? LIMIT 1').get(tripId, rows[0].rid)
  return { messages: mapMessages(rows.map(({ rid: _rid, ...m }) => m)).map(withoutText), hasMore }
}

/** Like listMessages but keeps extracted attachment text, for rebuilding the model's context. */
export function listMessagesFull(tripId: string): (Omit<ChatMessage, 'attachments'> & { attachments?: StoredAttachment[] })[] {
  const rows = db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE trip_id = ? ORDER BY created_at, rowid`).all(tripId) as MessageRow[]
  return mapMessages(rows)
}

export function addMessage(tripId: string, role: MessageRole, content: string, attachments?: StoredAttachment[]): ChatMessage {
  const msg: ChatMessage = { id: randomUUID(), tripId, role, content, createdAt: now() }
  db.prepare('INSERT INTO messages (id, trip_id, role, content, attachments, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    msg.id,
    tripId,
    role,
    content,
    attachments?.length ? JSON.stringify(attachments) : null,
    msg.createdAt
  )
  return msg
}

/** Stores a pending choice as an assistant message; the question is its text. */
export function addChoiceMessage(tripId: string, choice: ChoiceRequest): ChatMessage {
  const msg: ChatMessage = { id: randomUUID(), tripId, role: 'assistant', content: choice.question, choice, createdAt: now() }
  db.prepare('INSERT INTO messages (id, trip_id, role, content, choice, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    msg.id,
    tripId,
    'assistant',
    msg.content,
    JSON.stringify(choice),
    msg.createdAt
  )
  return msg
}

/** The latest assistant message, without loading the whole history and its attachment text. */
export function lastAssistantMessage(tripId: string): { id: string; choice: string | null } | undefined {
  return db.prepare("SELECT id, choice FROM messages WHERE trip_id = ? AND role = 'assistant' ORDER BY created_at DESC, rowid DESC LIMIT 1").get(tripId) as
    | { id: string; choice: string | null }
    | undefined
}

export function setMessageReplies(id: string, replies: string[]): void {
  db.prepare('UPDATE messages SET replies = ? WHERE id = ?').run(JSON.stringify(replies), id)
}

export function clearMessages(tripId: string): void {
  db.prepare('DELETE FROM messages WHERE trip_id = ?').run(tripId)
}

// ---------- geocode cache ----------

export function getGeocache(query: string): { lat: number | null; lng: number | null } | undefined {
  return db.prepare('SELECT lat, lng FROM geocache WHERE query = ?').get(query) as { lat: number | null; lng: number | null } | undefined
}

export function putGeocache(query: string, lat: number | null, lng: number | null): void {
  db.prepare('INSERT OR REPLACE INTO geocache (query, lat, lng) VALUES (?, ?, ?)').run(query, lat, lng)
}

// ---------- settings ----------

function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? null
}

function putSetting(key: string, value: string | null): void {
  if (value == null) db.prepare('DELETE FROM settings WHERE key = ?').run(key)
  else db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
}

const clampTokens = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.min(64000, Math.max(256, Math.round(n))) : 8192)

function hasAnyTrips(): boolean {
  const row = db.prepare('SELECT 1 FROM trips LIMIT 1').get()
  return !!row
}

function isOnboardingComplete(): boolean {
  if (process.env['WAYFINDER_SKIP_ONBOARDING'] === '1') return true
  const raw = getSetting('onboardingComplete')
  if (raw === 'true') return true
  if (raw === 'false') return false
  // Existing profiles that already have trips or a configured model skip first-run onboarding automatically.
  if (getSetting('llmModel') || hasAnyTrips()) {
    putSetting('onboardingComplete', 'true')
    return true
  }
  return false
}

export function getSettings(): Settings {
  const skipOnboarding = process.env['WAYFINDER_SKIP_ONBOARDING'] === '1'
  return {
    llmProvider: getSetting('llmProvider') === 'anthropic' ? 'anthropic' : 'openai',
    llmBaseUrl: getSetting('llmBaseUrl') ?? 'http://localhost:11434/v1',
    llmModel: getSetting('llmModel') ?? '',
    llmMaxTokens: clampTokens(Number(getSetting('llmMaxTokens') ?? 8192)),
    apiKeySet: hasStoredApiKey(),
    apiKeyPersistent: canPersistApiKey(),
    aiConfigured: !!getSetting('llmModel'),
    uiMode: (['ai', 'classic'] as const).find((m) => m === getSetting('uiMode')) ?? 'auto',
    defaultCurrency: getSetting('defaultCurrency') ?? 'INR',
    homeArea: getSetting('homeArea') ?? '',
    onboardingComplete: isOnboardingComplete(),
    ...(skipOnboarding ? { skipSplash: true } : {})
  }
}

/** Without a real OS keychain the key never touches disk; it lives here until the app quits.
 * Also caches a decrypted/saved key for the current process so macOS Keychain is not queried repeatedly. */
let sessionKey: string | null = null
let cachedSecureStorage: boolean | null = null

function hasStoredApiKey(): boolean {
  return sessionKey !== null || Boolean(getSetting('llmApiKey'))
}

/** Reports whether keys can persist across restarts without touching macOS Keychain during startup. */
function canPersistApiKey(): boolean {
  if (cachedSecureStorage !== null) return cachedSecureStorage
  if (process.platform === 'darwin' || process.platform === 'win32') return true
  return safeStorage.getSelectedStorageBackend() !== 'basic_text'
}

/** Checks OS keychain encryption only when actually storing or decrypting a key. */
function secureStorage(): boolean {
  if (cachedSecureStorage !== null) return cachedSecureStorage
  if (!safeStorage.isEncryptionAvailable()) {
    cachedSecureStorage = false
    return false
  }
  cachedSecureStorage = process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'
  return cachedSecureStorage
}

function readApiKey(): string | null {
  if (sessionKey !== null) return sessionKey
  const stored = getSetting('llmApiKey')
  if (!stored) return null
  let key: string
  try {
    key = stored.startsWith('enc:') ? safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64')) : stored.replace(/^plain:/, '')
  } catch {
    // The keychain entry belongs to a different app name; drop the key so the user is asked again.
    putSetting('llmApiKey', null)
    return null
  }
  // Older versions could leave the key readable on disk; encrypt it now, or keep it in memory only.
  if (!stored.startsWith('enc:') || !secureStorage()) storeApiKey(key)
  else sessionKey = key
  return key
}

function storeApiKey(key: string): void {
  if (!key) {
    putSetting('llmApiKey', null)
    sessionKey = null
    return
  }
  if (secureStorage()) {
    putSetting('llmApiKey', 'enc:' + safeStorage.encryptString(key).toString('base64'))
    sessionKey = key
  } else {
    putSetting('llmApiKey', null)
    sessionKey = key
  }
}

export function getApiKey(): string {
  return readApiKey() ?? ''
}

export function setSettings(input: SettingsInput): Settings {
  if (input.llmProvider !== undefined) putSetting('llmProvider', input.llmProvider)
  if (input.uiMode !== undefined) putSetting('uiMode', input.uiMode)
  if (input.llmBaseUrl !== undefined) putSetting('llmBaseUrl', input.llmBaseUrl.trim().replace(/\/+$/, ''))
  if (input.llmModel !== undefined) putSetting('llmModel', input.llmModel.trim())
  if (input.llmMaxTokens !== undefined) putSetting('llmMaxTokens', String(clampTokens(input.llmMaxTokens)))
  if (input.defaultCurrency !== undefined) putSetting('defaultCurrency', input.defaultCurrency)
  if (input.homeArea !== undefined) putSetting('homeArea', input.homeArea.trim())
  if (input.onboardingComplete !== undefined) putSetting('onboardingComplete', input.onboardingComplete ? 'true' : 'false')
  if (input.llmApiKey !== undefined) storeApiKey(input.llmApiKey.trim())
  return getSettings()
}
