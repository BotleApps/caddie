export type ItemKind = 'transport' | 'stay' | 'activity'
export type OptionStatus = 'idea' | 'shortlist' | 'booked' | 'rejected'
export type PriceUnit = 'total' | 'per_person' | 'per_night' | 'per_person_per_night'
export type CriterionKey = 'price' | 'rating' | 'location' | 'comfort' | 'flexibility'
export type ScoreWeights = Record<CriterionKey, number>
export type TransportMode = 'flight' | 'train' | 'bus' | 'car' | 'ferry' | 'other'

/** A base the travellers sleep at for a run of nights; stops are contiguous. */
export interface Stop {
  id: string
  name: string
  /** Check-in day. */
  startDate: string | null
  /** Check-out day. */
  endDate: string | null
  notes: string
}

export type StopInput = Partial<Omit<Stop, 'id'>>

/** A soft spending range for one part of the trip, in the trip currency. */
export interface BudgetRange {
  min: number
  max: number
}

/** How the trip budget is set aside across travel, stays and activities. Food and shopping are left out on purpose. */
export type BudgetPlan = Record<ItemKind, BudgetRange>

export interface Trip {
  id: string
  name: string
  destinations: string[]
  /** Where the travellers start from, e.g. the home city. Empty until known. */
  origin: string
  startDate: string | null
  endDate: string | null
  adults: number
  children: number
  /** Under ~2; usually travel on a lap and pay little or no fare. */
  infants: number
  /** ~60+; relevant for senior discounts, pace and accessibility. */
  seniors: number
  tripType: string
  budget: number | null
  /** Null until the user (or the assistant, with the user's pick) has set the split. */
  budgetPlan: BudgetPlan | null
  /** Whether local transfers are planned for this trip. Null until the user has been asked. */
  transfers: boolean | null
  currency: string
  preferences: string
  weights: ScoreWeights
  /** Free-form plan per day, keyed by YYYY-MM-DD. */
  dayNotes: Record<string, string>
  /** Where the trip sleeps, in order. Empty for trips planned before stops existed. */
  stops: Stop[]
  /** Group-wise packing/arrangement checklist, generated from the itinerary. Empty until generated. */
  prepareChecklist: PrepareItem[]
  /** When the checklist was last generated (ISO), null if never. */
  prepareChecklistAt: string | null
  /** Signature of the shortlisted/chosen legs the checklist was built from; drives the "outdated" hint. */
  prepareChecklistSig: string | null
  /** AI-written trip overview (what it looks like, points to note, what not to miss). Empty until generated. */
  summary: string
  /** When the summary was last generated (ISO), null if never. */
  summaryAt: string | null
  /** Signature of the shortlisted/chosen legs the summary was built from; drives the "outdated" hint. */
  summarySig: string | null
  /** Destination passes and trip-wide savings the AI found (city pass, day pass, family/senior discounts). Empty until generated. */
  passes: TripPass[]
  /** When passes were last generated (ISO), null if never. */
  passesAt: string | null
  /** Signature of the shortlisted/chosen legs passes were built from; drives the "outdated" hint. */
  passesSig: string | null
  createdAt: string
  updatedAt: string
}

/** A destination pass or trip-wide saving (not tied to one option). */
export interface TripPass {
  name: string
  /** What it includes. */
  covers: string
  /** Cost as free text incl. currency, or "Free". */
  cost: string
  /** Who it pays off for, e.g. "families, 3+ attractions/day". */
  worthFor: string
  /** Where/how to buy. */
  where: string
  /** Validity window or booking deadline; empty when none. */
  validity: string
}

/** One line of the trip-wide prepare checklist. */
export interface PrepareItem {
  text: string
  /** Section label, e.g. "Documents", "Clothing", "Things to arrange". */
  group: string
  done: boolean
}

export interface Item {
  id: string
  tripId: string
  kind: ItemKind
  title: string
  requirements: string
  /** The stop a stay or activity belongs to. */
  stopId: string | null
  /** Check-in / travel / activity day (YYYY-MM-DD). */
  startDate: string | null
  /** Check-out day for stays. */
  endDate: string | null
  /** Transport legs: where from and to. */
  from: string
  to: string
  /** A local point-to-point transfer (home to airport, airport to hotel, hotel to sights). Shown as its own category. */
  transfer: boolean
  createdAt: string
}

export interface TripOption {
  id: string
  tripId: string
  itemId: string
  title: string
  provider: string
  url: string
  price: number | null
  currency: string
  priceUnit: PriceUnit
  /** With priceUnit "total": how many travellers the price covers (1 for a single fare). Null = whole party. */
  pricedFor?: number | null
  rating: number | null
  reviewCount: number | null
  location: string
  lat: number | null
  lng: number | null
  /** How a transport option travels. */
  mode: TransportMode | null
  /** Up to six photo links; the first is the card cover. */
  imageUrls: string[]
  /** The cover photo: the first of imageUrls. */
  imageUrl: string
  startAt: string | null
  endAt: string | null
  pros: string[]
  cons: string[]
  /** Offers, discounts or combo deals found while researching this option. */
  deals: string[]
  notes: string
  details: Record<string, string>
  scores: Partial<Record<CriterionKey, number>>
  status: OptionStatus
  selected: boolean
  source: 'manual' | 'ai'
  /** Fields of an AI-suggested option that the user later changed. */
  edited: string[]
  /** The assistant's pick order within its need (1 = best); how many are shown is capped by the number of options. */
  recommendRank: number | null
  /** Why the assistant recommends it, for this trip. */
  recommendReason: string
  /** What to bring or prepare, one item per line. */
  prepare: string
  /** Activities: a short "before you go" note (attire, a must-bring, an entry rule). One line. */
  highlight: string
  /** Set when booked: whether it can be cancelled (null = unknown). */
  cancellable: boolean | null
  /** Set when booked: last date it can be cancelled, YYYY-MM-DD. */
  cancelBy: string | null
  createdAt: string
  updatedAt: string
}

export type MessageRole = 'user' | 'assistant' | 'tool'

export interface BrowserState {
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  /** True while the assistant is driving the browser. */
  agentActive: boolean
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

export interface Attachment {
  id: string
  name: string
  kind: 'image' | 'document'
  mediaType: string
  /** Small data-URL preview shown in the chat. */
  thumb?: string
  /** Number of pages for PDFs. */
  pages?: number
  /** Characters of text extracted from a document. */
  chars?: number
}

/** What the renderer sends when the user attaches a file; images and page renders carry base64 data. */
export interface AttachmentInput extends Attachment {
  text?: string
  images?: { mediaType: string; data: string }[]
}

export interface ChoiceOption {
  label: string
  detail?: string
  /** Suggested amount (e.g. nights) when the request has a unit. */
  amount?: number
}

/** A decision the assistant needs from the user before it continues. */
export interface ChoiceRequest {
  question: string
  multiple: boolean
  options: ChoiceOption[]
  /** When set (e.g. "nights"), every picked option gets an amount the user can adjust. */
  unit?: string
  /** Amounts should add up to this (e.g. the trip's nights). */
  total?: number
  allowCustom: boolean
}

export interface ChatMessage {
  id: string
  tripId: string
  role: MessageRole
  content: string
  /** Tappable answers the assistant offered after this message. */
  replies?: string[]
  /** Set when the assistant is waiting for the user to pick; content holds the question. */
  choice?: ChoiceRequest
  attachments?: Attachment[]
  createdAt: string
}

/** Which messages to load: the latest `limit`, the `limit` before a message, or everything from a message on. */
export interface ChatPageRequest {
  limit?: number
  before?: string
  since?: string
}

export interface ChatPage {
  /** Oldest first. */
  messages: ChatMessage[]
  /** True when older messages exist before the first one returned. */
  hasMore: boolean
}

export type LlmProvider = 'anthropic' | 'openai'
/** auto = AI-first when a model is configured, otherwise the classic form UI. */
export type UiMode = 'auto' | 'ai' | 'classic'

export interface ModelInfo {
  id: string
  name: string
  /** Input cost per 1M tokens (USD), if available. */
  costInput?: number
  /** Output cost per 1M tokens (USD), if available. */
  costOutput?: number
  /** Tool calling compatibility: 'full' (works great), 'partial' (may have issues), 'broken' (known to fail). */
  compatibility?: 'full' | 'partial' | 'broken'
  /** Reason why compatibility is not full (e.g. 'Requires thought_signature for tool calling'). */
  compatibilityReason?: string
  /** Suggestion for which model to use instead if this one has issues. */
  compatibilitySuggestion?: string
}

export interface Settings {
  llmProvider: LlmProvider
  llmBaseUrl: string
  llmModel: string
  llmMaxTokens: number
  apiKeySet: boolean
  /** False when the OS has no usable keychain: the key is then kept in memory only, until the app quits. */
  apiKeyPersistent: boolean
  /** True once a base URL and default model have been saved. */
  aiConfigured: boolean
  uiMode: UiMode
  defaultCurrency: string
  /** Home address or area, reused as the start of home transfers on every trip. Empty when unknown. */
  homeArea: string
  /** True once first-run onboarding has been completed or skipped (or migrated from an existing profile). */
  onboardingComplete: boolean
  /** Set in automated test harnesses to bypass the launch splash delay. */
  skipSplash?: boolean
}

export interface SettingsInput {
  llmProvider?: LlmProvider
  uiMode?: UiMode
  llmBaseUrl?: string
  llmModel?: string
  llmMaxTokens?: number
  /** Empty string clears the key; undefined keeps it. */
  llmApiKey?: string
  defaultCurrency?: string
  homeArea?: string
  onboardingComplete?: boolean
}

export type ChatEvent =
  | { tripId: string; type: 'delta'; delta: string }
  | { tripId: string; type: 'segment' }
  | { tripId: string; type: 'done' }
  | { tripId: string; type: 'error'; message: string }

export type TripInput = Partial<Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>>
export type ItemInput = Partial<Omit<Item, 'id' | 'tripId' | 'createdAt'>> & { kind: ItemKind }
export type OptionInput = Partial<Omit<TripOption, 'id' | 'tripId' | 'createdAt' | 'updatedAt'>> & {
  itemId: string
}
