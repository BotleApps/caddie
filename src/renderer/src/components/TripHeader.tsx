import { useState } from 'react'
import {
  BedDouble,
  CalendarDays,
  Compass,
  MapPin,
  Plane,
  Plus,
  Sparkles,
  Users,
  Wallet,
  X,
  type LucideIcon
} from 'lucide-react'
import { formatMoney, nightsBetween, partyLabel } from '@shared/domain'
import { nextStep, summarizePackage, type PackageSection, type StepKind } from '@shared/package'
import { planIssues } from '@shared/route'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { cn } from '@/lib/utils'

const short = (d: string | null): string => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '?')

const STEP_ASK: Record<StepKind, string> = {
  transport: 'Find ways to get to and from the destination for this trip.',
  stay: 'Find stays for every place we sleep on this trip.',
  activity: 'Suggest things to do for this trip.',
  prepare: 'Generate a prepare checklist for this trip.'
}

/** Short "do this next" copy + the kind it points at. */
const STEP_NEXT: Record<StepKind, { line: string; cta: string }> = {
  transport: { line: 'Plan how you’ll get there', cta: 'Add travel' },
  stay: { line: 'Choose where you’ll stay', cta: 'Add stays' },
  activity: { line: 'Plan 2–3 local activities', cta: 'Add activities' },
  prepare: { line: 'Build your prepare checklist', cta: 'Build checklist' }
}

function Pill({ icon: Icon, value, empty, onClick, tone }: { icon: LucideIcon; value?: string; empty: string; onClick: () => void; tone?: 'ocean' }) {
  if (!value && !empty) return null
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] whitespace-nowrap transition [&_svg]:size-3.5',
        tone === 'ocean'
          ? 'bg-ocean-50 font-medium text-ocean-700 ring-1 ring-ocean-100 hover:bg-ocean-100'
          : value
            ? 'bg-sand-100 font-medium text-ink-800 hover:bg-sand-200'
            : 'border border-dashed border-sand-400 text-ink-500 hover:border-ink-900 hover:text-ink-900'
      )}
    >
      <Icon /> {value || empty}
    </button>
  )
}

const STAT_ICON: Record<'transport' | 'stay' | 'activity', LucideIcon> = { transport: Plane, stay: BedDouble, activity: Compass }

function Stat({ section, unit, onClick }: { section: PackageSection; unit: string; onClick: () => void }) {
  const Icon = STAT_ICON[section.kind as 'transport' | 'stay' | 'activity']
  const done = section.expected > 0 && section.done >= section.expected
  const value = section.expected > 0 ? `${section.done} / ${section.expected}` : String(section.done)
  return (
    <button onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-left transition hover:bg-sand-100">
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl [&_svg]:size-4', done ? 'bg-ocean-100 text-ocean-700' : 'bg-sand-100 text-ink-400')}>
        <Icon />
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] font-semibold tracking-wide text-ink-400 uppercase">{section.label}</span>
        <span className="block font-display text-lg leading-tight font-bold text-ink-900 tabular-nums">{value}</span>
        <span className="block text-[10px] text-ink-400">{unit}</span>
      </span>
    </button>
  )
}

/**
 * The unified trip header: title + status badge, the trip pills, a budget/progress panel with
 * per-kind stats and the recommended next action, and (when relevant) one optimization tip wired
 * to a real plan issue. Replaces the former title + pills + NextStep + PackageCard + BudgetSplit stack.
 */
export function TripHeader({
  onGoView,
  onGoPrepare
}: {
  onGoView: (kind: 'transport' | 'stay' | 'activity') => void
  onGoPrepare: () => void
}): React.ReactElement | null {
  const { trip, items, options } = useTrip()
  const { askAssistant, setTripDialog } = useUi()
  const { ai } = useMode()
  const [tipsGone, setTipsGone] = useState(false)
  const [showAllTips, setShowAllTips] = useState(false)
  if (!trip) return null

  const summary = summarizePackage(trip, items, options)
  const nights = nightsBetween(trip.startDate, trip.endDate)
  const used = trip.budget ? Math.min(100, Math.round((summary.total / trip.budget) * 100)) : null
  const remaining = trip.budget != null ? trip.budget - summary.total : null
  const over = trip.budget != null && summary.total > trip.budget

  const step = nextStep(trip, items, options)
  const goStep = (kind: StepKind): void => (kind === 'prepare' ? onGoPrepare() : onGoView(kind))
  const addStep = (kind: StepKind): void => (ai ? askAssistant(STEP_ASK[kind]) : goStep(kind))

  const issues = planIssues(trip, items, options)
  const tips = tipsGone ? [] : [...issues].sort((a, b) => Number(b.level === 'warn') - Number(a.level === 'warn'))
  const shownTips = showAllTips ? tips : tips.slice(0, 1)

  const sectionFor = (k: 'transport' | 'stay' | 'activity'): PackageSection => summary.sections.find((s) => s.kind === k)!
  const statUnit: Record<'transport' | 'stay' | 'activity', string> = { transport: 'Legs', stay: 'Nights', activity: 'Selected' }

  return (
    <section aria-label="Trip summary" className="animate-rise overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-sand-200">
      {/* Title + status + pills */}
      <div className="flex flex-col gap-4 px-6 pt-6 pb-5 @3xl:flex-row @3xl:items-start @3xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[28px] leading-none font-bold tracking-tight text-ink-900">
              {trip.name === 'New trip' ? <span className="text-ink-300">Your trip</span> : trip.name}
            </h1>
            <span className="flex items-center gap-1.5 rounded-full bg-ocean-50 px-2.5 py-1 text-xs font-semibold text-ocean-700 ring-1 ring-ocean-100">
              <span className="size-1.5 rounded-full bg-ocean-500" /> Live Plan
            </span>
          </div>
          <p className="mt-1.5 text-sm text-ink-500">Your route, stays and activities in one place.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 @3xl:justify-end">
          <Pill icon={MapPin} value={trip.destinations.join(' · ') || undefined} empty="Add destination" onClick={() => setTripDialog(true)} />
          <Pill
            icon={CalendarDays}
            value={trip.startDate && trip.endDate ? `${short(trip.startDate)} – ${short(trip.endDate)}${nights != null ? ` · ${nights} night${nights === 1 ? '' : 's'}` : ''}` : undefined}
            empty="Add dates"
            onClick={() => setTripDialog(true)}
          />
          <Pill icon={Users} value={partyLabel(trip)} empty="" onClick={() => setTripDialog(true)} />
          <Pill icon={Wallet} value={trip.budget != null ? `${formatMoney(trip.budget, trip.currency)} budget` : undefined} empty="Add budget" onClick={() => setTripDialog(true)} />
          {trip.preferences.trim() && (
            <Pill icon={Sparkles} value={trip.preferences.length > 24 ? `${trip.preferences.slice(0, 24)}…` : trip.preferences} empty="" onClick={() => setTripDialog(true)} tone="ocean" />
          )}
        </div>
      </div>

      {/* Budget + stats + recommended next */}
      <div className="mx-6 mb-5 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl bg-sand-50 p-5 ring-1 ring-sand-200">
        <div className="min-w-[240px] flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-ink-400 uppercase">Total allocated</span>
            {used != null && (
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', over ? 'bg-coral-100 text-coral-600' : 'bg-ocean-100 text-ocean-700')}>{used}% used</span>
            )}
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">
            {formatMoney(summary.total, trip.currency)}
            {trip.budget != null && <span className="text-sm font-medium text-ink-400"> / {formatMoney(trip.budget, trip.currency)} budget</span>}
          </p>
          {trip.budget != null && (
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-sand-200">
              <div className={cn('h-full rounded-full transition-all', over ? 'bg-coral-500' : 'bg-ocean-500')} style={{ width: `${used}%` }} />
            </div>
          )}
          <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-ink-400">
            <span className={cn(over && 'font-medium text-coral-600')}>
              {remaining != null ? (over ? `Over by ${formatMoney(-remaining, trip.currency)}` : `Remaining: ${formatMoney(remaining, trip.currency)}`) : 'No budget set'}
            </span>
            <span>Food &amp; shopping excluded</span>
          </div>
        </div>

        {/* Stats + recommended: a single cluster so they wrap together below the budget on narrow widths */}
        <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-4 border-sand-200 @2xl:flex-none @2xl:border-l @2xl:pl-6">
          <div className="flex gap-1">
            {(['transport', 'stay', 'activity'] as const).map((k) => (
              <Stat key={k} section={sectionFor(k)} unit={statUnit[k]} onClick={() => onGoView(k)} />
            ))}
          </div>

          {step ? (
            <div className="flex items-center gap-3 border-sand-200 @2xl:border-l @2xl:pl-5">
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[11px] font-semibold tracking-wider text-ocean-700 uppercase">
                  <Sparkles className="size-3" /> Recommended next
                </p>
                <p className="mt-0.5 text-sm font-medium text-ink-900">{STEP_NEXT[step].line}</p>
              </div>
              <button
                onClick={() => addStep(step)}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white shadow-card transition hover:bg-ocean-700"
              >
                {ai ? <Sparkles className="size-4" /> : <Plus className="size-4" />}
                {STEP_NEXT[step].cta}
              </button>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-sm font-medium text-ocean-700 @2xl:border-l @2xl:border-sand-200 @2xl:pl-5">
              <Sparkles className="size-4" /> Your plan is complete
            </p>
          )}
        </div>
      </div>

      {/* Optimization tips, most severe first; collapses to one with an expander */}
      {tips.length > 0 && (
        <div className="border-t border-sun-100 bg-sun-50 px-6 py-3">
          <div className="flex items-start gap-x-3 gap-y-2">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sun-400/20 text-sun-600">
              <span className="text-xs font-bold">!</span>
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-[13px] font-semibold text-ink-800">
                {tips.length} optimization tip{tips.length === 1 ? '' : 's'}
              </p>
              <ul className="space-y-1.5">
                {shownTips.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-800">
                    <span className={cn('size-1.5 shrink-0 rounded-full', t.level === 'warn' ? 'bg-coral-500' : 'bg-sun-400')} />
                    <span className="min-w-0 flex-1">{t.text}</span>
                    {ai && t.ask && (
                      <button
                        onClick={() => askAssistant(t.ask!)}
                        className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px"
                      >
                        <Sparkles className="size-3.5 text-ocean-600" /> Fix with AI
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {tips.length > 1 && (
                <button onClick={() => setShowAllTips(!showAllTips)} className="text-xs font-medium text-ink-500 transition hover:text-ink-900">
                  {showAllTips ? 'Show fewer' : `Show ${tips.length - 1} more`}
                </button>
              )}
            </div>
            <button onClick={() => setTipsGone(true)} aria-label="Dismiss tips" className="mt-0.5 shrink-0 text-ink-300 transition hover:text-ink-700">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
