import { create } from 'zustand'
import { isFindPrompt } from '@shared/domain'
import type { AttachmentInput, Item, OptionStatus, Trip, TripOption } from '@shared/types'

interface TripState {
  tripId: string | null
  trip: Trip | null
  items: Item[]
  options: TripOption[]
  loading: boolean
  load: (tripId: string) => Promise<void>
  refresh: () => Promise<void>
  patchOptionLocal: (id: string, patch: Partial<TripOption>) => void
}

export const useTrip = create<TripState>((set, get) => ({
  tripId: null,
  trip: null,
  items: [],
  options: [],
  loading: false,
  async load(tripId) {
    if (get().tripId !== tripId) set({ tripId, trip: null, items: [], options: [], loading: true })
    await get().refresh()
  },
  async refresh() {
    const tripId = get().tripId
    if (!tripId) return
    const [trip, items, options] = await Promise.all([
      window.api.trips.get(tripId),
      window.api.items.list(tripId),
      window.api.options.list(tripId)
    ])
    if (get().tripId === tripId) set({ trip, items, options, loading: false })
  },
  patchOptionLocal(id, patch) {
    set({ options: get().options.map((o) => (o.id === id ? { ...o, ...patch } : o)) })
  }
}))

export interface OptionDraft {
  itemId?: string
  status?: OptionStatus
  title?: string
  url?: string
}

interface UiState {
  chatOpen: boolean
  /** True while the assistant is working on a request; the trip view is locked meanwhile. */
  assistantBusy: boolean
  /** Need ids the assistant just changed; the first one is scrolled to and pulses. */
  focusIds: string[]
  setFocusIds: (ids: string[]) => void
  pendingPrompt: string | null
  /** Files attached to the pending prompt; sent with it and then cleared. */
  pendingAttachments: AttachmentInput[]
  /** Bumps whenever the UI hands a prompt to the assistant, so the send can be animated. */
  askCue: { id: number; prompt: string } | null
  editingOptionId: string | null
  draft: OptionDraft | null
  /** Open modal count; the native research view hides while any modal is open. */
  modals: number
  tripDialog: boolean
  /** Budget split dialog; `then` is the assistant request to send once it is saved or skipped. */
  budgetDialog: { then: string | null } | null
  /** Trips whose split prompt was skipped this session. */
  budgetSkipped: Record<string, true>
  openBudgetDialog: (then?: string | null) => void
  closeBudgetDialog: () => void
  skipBudget: (tripId: string) => void
  setTripDialog: (open: boolean) => void
  setChatOpen: (open: boolean) => void
  askAssistant: (prompt: string, attachments?: AttachmentInput[]) => void
  consumePrompt: () => string | null
  consumeAttachments: () => AttachmentInput[]
  editOption: (id: string | null) => void
  newOption: (draft: OptionDraft | null) => void
  modalOpened: () => void
  modalClosed: () => void
}

export const useUi = create<UiState>((set, get) => ({
  chatOpen: true,
  assistantBusy: false,
  focusIds: [],
  setFocusIds: (ids) => set({ focusIds: ids }),
  pendingPrompt: null,
  pendingAttachments: [],
  askCue: null,
  editingOptionId: null,
  draft: null,
  modals: 0,
  tripDialog: false,
  budgetDialog: null,
  budgetSkipped: {},
  openBudgetDialog: (then = null) => set({ budgetDialog: { then } }),
  closeBudgetDialog: () => set({ budgetDialog: null }),
  skipBudget: (tripId) => set({ budgetSkipped: { ...get().budgetSkipped, [tripId]: true } }),
  setTripDialog: (tripDialog) => set({ tripDialog }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  askAssistant: (prompt, attachments) => {
    if (attachments) set({ pendingAttachments: attachments })
    const trip = useTrip.getState().trip
    // Finding options without a budget split lets one hotel eat the whole budget, so set the split first.
    if (trip && isFindPrompt(prompt) && !trip.budgetPlan && !get().budgetSkipped[trip.id]) {
      set({ budgetDialog: { then: prompt } })
      return
    }
    set({ chatOpen: true, pendingPrompt: prompt, askCue: { id: Date.now(), prompt } })
  },
  consumePrompt: () => {
    const p = get().pendingPrompt
    if (p) set({ pendingPrompt: null })
    return p
  },
  consumeAttachments: () => {
    const list = get().pendingAttachments
    if (list.length) set({ pendingAttachments: [] })
    return list
  },
  editOption: (editingOptionId) => set({ editingOptionId, draft: null }),
  newOption: (draft) => set({ draft, editingOptionId: null }),
  modalOpened: () => set({ modals: get().modals + 1 }),
  modalClosed: () => set({ modals: Math.max(0, get().modals - 1) })
}))
