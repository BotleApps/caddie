import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useToasts, type Toast, type ToastTone } from '@/lib/toast'
import { cn } from '@/lib/utils'

const ICON: Record<ToastTone, typeof Info> = { success: CheckCircle2, info: Info, error: AlertTriangle }
const ICON_STYLE: Record<ToastTone, string> = {
  success: 'bg-sun-400 text-ink-900',
  info: 'bg-ocean-100 text-ocean-700',
  error: 'bg-coral-500 text-white'
}

/** Stack of toasts — appears on the opposite bottom corner from the assistant panel. */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  const chatSide = useToasts((s) => s.chatSide)
  return (
    <div className={cn('pointer-events-none fixed bottom-6 z-[70] flex w-[420px] max-w-[calc(100vw-3rem)] flex-col items-end gap-3', chatSide === 'right' ? 'left-6' : 'right-6')}>
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  )
}

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const Icon = ICON[toast.tone]
  const action = toast.action
  return (
    <div role="status" className="pointer-events-auto flex w-full animate-toast-in items-start gap-4 rounded-2xl bg-ink-900 p-5 text-white shadow-lift">
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', ICON_STYLE[toast.tone])}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="font-display text-base font-semibold">{toast.title}</p>
        {toast.text && <p className="mt-0.5 text-sm leading-snug text-white/65">{toast.text}</p>}
        {action && (
          <button
            onClick={() => {
              action.run()
              onDismiss()
            }}
            className="mt-3 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-ink-900 transition hover:bg-sand-100"
          >
            {action.label}
          </button>
        )}
      </div>
      <button aria-label="Dismiss" onClick={onDismiss} className="-mt-1 -mr-1 rounded-full p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  )
}
