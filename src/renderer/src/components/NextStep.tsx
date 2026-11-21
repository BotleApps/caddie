import { useState } from 'react'
import { ArrowRight, BedDouble, Check, Compass, ListChecks, Plane, Sparkles, X, type LucideIcon } from 'lucide-react'
import { nextStep, STEP_ORDER, stepStates, type StepKind, type StepState } from '@shared/package'
import { useTrip } from '@/lib/store'
import { Button } from './ui'
import { cn } from '@/lib/utils'

const STEP: Record<StepKind, { label: string; line: string; cta: string; icon: LucideIcon }> = {
  transport: { label: 'Travel', line: "Start with how you'll get there.", cta: 'Add travel', icon: Plane },
  stay: { label: 'Stay', line: 'Now pick where you’ll stay.', cta: 'Add stay', icon: BedDouble },
  activity: { label: 'Activities', line: 'Plan the things to do.', cta: 'Add activities', icon: Compass },
  prepare: { label: 'Prepare', line: 'Last, get ready to go.', cta: 'Build checklist', icon: ListChecks }
}

/**
 * Guided banner that walks the user through travel → stay → activities → prepare. Each step shows its
 * state (grey = not started, amber = options added, green = decided); the banner points at the first
 * step not yet done and hides once all are done. In AI mode the primary button asks the assistant
 * (`onAiAdd`); in Classic it opens the manual add flow (`onAdd`). `onGo` reveals the step's section.
 */
export function NextStep({
  ai,
  onGo,
  onAdd,
  onAiAdd
}: {
  ai: boolean
  onGo: (kind: StepKind) => void
  onAdd: (kind: StepKind) => void
  onAiAdd: (kind: StepKind) => void
}): React.ReactElement | null {
  const { trip, items, options } = useTrip()
  const [dismissed, setDismissed] = useState(false)
  if (!trip) return null

  const states = stepStates(trip, items, options)
  const step = nextStep(trip, items, options)
  // Let the user fill the trip header first; only guide once there's a destination to plan around.
  const ready = trip.destinations.length > 0
  if (!step || dismissed || !ready) return null

  const { line, cta, icon: Icon } = STEP[step]
  const tone: Record<StepState, string> = {
    done: 'bg-ocean-100 text-ocean-700',
    options: 'bg-sun-100 text-sun-600',
    empty: 'text-ink-400'
  }

  return (
    <div className="animate-rise flex flex-col gap-3 rounded-2xl bg-ocean-50 px-5 py-4 ring-1 ring-ocean-100 @2xl:flex-row @2xl:items-center">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-600 text-white [&_svg]:size-5">
        <Icon />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider text-ocean-700 uppercase">Next step</p>
        <p className="mt-0.5 font-medium text-ink-900">{line}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2" aria-label="Planning progress">
          {STEP_ORDER.map((kind, i) => {
            const state = states[kind]
            const current = kind === step
            return (
              <span key={kind} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-4 bg-ocean-200" />}
                <span
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium [&_svg]:size-3',
                    current ? 'bg-ocean-600 text-white' : tone[state]
                  )}
                >
                  {state === 'done' && !current && <Check />}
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
        <Button variant="primary" size="sm" onClick={() => (ai ? onAiAdd(step) : onAdd(step))}>
          {ai ? <Sparkles /> : null}
          {cta} {ai ? null : <ArrowRight />}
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
