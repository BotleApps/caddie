import { useState } from 'react'
import { ArrowRight, BedDouble, Check, Compass, Plane, X, type LucideIcon } from 'lucide-react'
import { nextStep, summarizePackage } from '@shared/package'
import type { ItemKind } from '@shared/types'
import { useTrip } from '@/lib/store'
import { Button } from './ui'
import { cn } from '@/lib/utils'

const STEP: Record<ItemKind, { label: string; line: string; cta: string; icon: LucideIcon }> = {
  transport: { label: 'Travel', line: "Start with how you'll get there.", cta: 'Add travel', icon: Plane },
  stay: { label: 'Stay', line: 'Now pick where you’ll stay.', cta: 'Add stay', icon: BedDouble },
  activity: { label: 'Activities', line: 'Finish with things to do.', cta: 'Add an activity', icon: Compass }
}
const ORDER: ItemKind[] = ['transport', 'stay', 'activity']

/**
 * Guided banner that points the user at the next core need (travel → stay → activity)
 * until each has a pick, then hides itself. `onGo` reveals that need's section; `onAdd`
 * opens its add flow. Both callbacks are wired by the host page to its own plumbing.
 */
export function NextStep({ onGo, onAdd }: { onGo: (kind: ItemKind) => void; onAdd: (kind: ItemKind) => void }): React.ReactElement | null {
  const { trip, items, options } = useTrip()
  const [dismissed, setDismissed] = useState(false)
  if (!trip) return null

  const summary = summarizePackage(trip, items, options)
  const step = nextStep(summary)
  // Let the user fill the trip header first; only guide once there's a destination to plan around.
  const ready = trip.destinations.length > 0
  if (!step || dismissed || !ready) return null

  const { line, cta, icon: Icon } = STEP[step]
  const doneOf = (kind: ItemKind): boolean => {
    const s = summary.sections.find((x) => x.kind === kind)
    return !!s && (s.expected === 0 || s.done >= 1)
  }

  return (
    <div className="animate-rise flex flex-col gap-3 rounded-2xl bg-ocean-50 px-5 py-4 ring-1 ring-ocean-100 @2xl:flex-row @2xl:items-center">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-600 text-white [&_svg]:size-5">
        <Icon />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider text-ocean-700 uppercase">Next step</p>
        <p className="mt-0.5 font-medium text-ink-900">{line}</p>
        <div className="mt-2 flex items-center gap-2" aria-label="Planning progress">
          {ORDER.map((kind, i) => {
            const done = doneOf(kind)
            const current = kind === step
            return (
              <span key={kind} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-4 bg-ocean-200" />}
                <span
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium [&_svg]:size-3',
                    done ? 'bg-ocean-100 text-ocean-700' : current ? 'bg-ocean-600 text-white' : 'text-ink-400'
                  )}
                >
                  {done && <Check />}
                  {STEP[kind].label}
                </span>
              </span>
            )
          })}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => onGo(step)}>
          Show me
        </Button>
        <Button variant="primary" size="sm" onClick={() => onAdd(step)}>
          {cta} <ArrowRight />
        </Button>
        <button
          onClick={() => setDismissed(true)}
          className="ml-0.5 text-ink-300 transition hover:text-ink-700"
          aria-label="Dismiss"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}
