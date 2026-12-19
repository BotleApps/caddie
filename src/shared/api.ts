import type {
  AttachmentInput,
  Bounds,
  BrowserState,
  ChatEvent,
  ChatPage,
  ChatPageRequest,
  Item,
  ItemInput,
  ModelInfo,
  OptionInput,
  Settings,
  SettingsInput,
  Stop,
  StopInput,
  Trip,
  TripInput,
  TripOption
} from './types'

export interface Api {
  trips: {
    list(): Promise<Trip[]>
    get(id: string): Promise<Trip | null>
    create(input: TripInput, itemSeeds?: ItemInput[]): Promise<Trip>
    update(id: string, patch: TripInput): Promise<Trip>
    remove(id: string): Promise<void>
  }
  items: {
    list(tripId: string): Promise<Item[]>
    create(tripId: string, input: ItemInput): Promise<Item>
    update(id: string, patch: Partial<ItemInput>): Promise<Item>
    remove(id: string): Promise<void>
  }
  stops: {
    create(tripId: string, input: StopInput): Promise<Stop>
    update(tripId: string, stopId: string, patch: StopInput): Promise<Stop>
    remove(tripId: string, stopId: string): Promise<void>
  }
  options: {
    list(tripId: string): Promise<TripOption[]>
    create(input: OptionInput): Promise<TripOption>
    update(id: string, patch: Partial<OptionInput>): Promise<TripOption>
    choose(id: string): Promise<void>
    remove(id: string): Promise<void>
  }
  chat: {
    page(tripId: string, request?: ChatPageRequest): Promise<ChatPage>
    send(tripId: string, text: string, attachments?: AttachmentInput[]): Promise<void>
    stop(tripId: string): Promise<void>
    clear(tripId: string): Promise<void>
    onEvent(cb: (e: ChatEvent) => void): () => void
  }
  settings: {
    get(): Promise<Settings>
    set(input: SettingsInput): Promise<Settings>
    /** Lists models; pass a draft endpoint to try it without saving. */
    listModels(draft?: Pick<SettingsInput, 'llmProvider' | 'llmBaseUrl' | 'llmApiKey'>): Promise<ModelInfo[]>
  }
  browser: {
    getState(): Promise<BrowserState>
    navigate(url: string): Promise<void>
    back(): Promise<void>
    forward(): Promise<void>
    reload(): Promise<void>
    stop(): Promise<void>
    /** Places the live browser over the given renderer rect; null hides it. */
    setBounds(bounds: Bounds | null): Promise<void>
    onState(cb: (s: BrowserState) => void): () => void
  }
  geo: {
    lookup(query: string): Promise<{ lat: number; lng: number } | null>
    locateOptions(optionIds: string[]): Promise<number>
  }
  exportPdf(tripId: string, scope?: 'itinerary' | 'everything'): Promise<string | null>
  onDataChanged(cb: (tripId: string) => void): () => void
}
