import { create } from 'zustand'

export type ToastTone = 'success' | 'info' | 'error'

export interface ToastOptions {
  text?: string
  tone?: ToastTone
  duration?: number
  action?: { label: string; run: () => void }
}

export interface Toast extends ToastOptions {
  id: number
  title: string
  tone: ToastTone
}

interface ToastState {
  toasts: Toast[]
  chatSide: 'left' | 'right' | null
  setChatSide: (side: 'left' | 'right' | null) => void
  push: (title: string, options?: ToastOptions) => number
  dismiss: (id: number) => void
}

let nextId = 1

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  chatSide: null,
  setChatSide: (side) => set({ chatSide: side }),
  push: (title, options = {}) => {
    const id = nextId++
    const toast: Toast = { ...options, id, title, tone: options.tone ?? 'info' }
    // A repeat of a toast already on screen replaces it instead of stacking a copy over the content.
    const same = (t: Toast): boolean => t.title === title && t.text === options.text
    set((s) => ({ toasts: [...s.toasts.filter((t) => !same(t)).slice(-3), toast] }))
    window.setTimeout(() => get().dismiss(id), options.duration ?? (options.action ? 7000 : 4000))
    return id
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}))

const push = (title: string, options?: ToastOptions): number => useToasts.getState().push(title, options)

/** Shows a toast from anywhere, including outside React components. */
export const toast = {
  info: (title: string, options?: ToastOptions) => push(title, { ...options, tone: 'info' }),
  success: (title: string, options?: ToastOptions) => push(title, { ...options, tone: 'success' }),
  error: (title: string, options?: ToastOptions) => push(title, { ...options, tone: 'error' })
}
