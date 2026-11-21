import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BedDouble,
  Car,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Compass,
  Home,
  MapPin,
  Moon,
  Pencil,
  PenLine,
  Plane,
  Plus,
  Route,
  Scale,
  Sparkles,
  Users,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import { formatMoney, findPrompt, nightsBetween, optionTotal, partyLabel } from '@shared/domain'
import { formatDay } from '@shared/itinerary'
import { itemMoment, sortItemsChrono, summarizePackage, type MissingSlot, type PackageSection, type StepKind } from '@shared/package'
import { classifyTransport, planIssues, sortedStops, stopNights } from '@shared/route'
import type { Item, ItemKind, Stop } from '@shared/types'
import { useMode, useSettings } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { ItemDialog } from '@/components/ItemDialog'
import { KindIcon } from '@/components/kind'
import { activityIcon } from '@/components/ActivityRow'
import { PackageCard } from '@/components/PackageCard'
import { NextStep } from '@/components/NextStep'
import { BudgetSplit } from '@/components/BudgetSplit'
import { useRecommendations } from '@/components/Recommended'
import { RichOptionCard } from '@/components/RichCards'
import { StopDialog } from '@/components/StopDialog'
import { cn } from '@/lib/utils'

const STATUS_RANK = { booked: 0, shortlist: 1, idea: 2, rejected: 3 }

/** What the guided banner asks the assistant to do for each step, in AI mode. */
const STEP_ASK: Record<StepKind, string> = {
  transport: 'Find ways to get to and from the destination for this trip.',
  stay: 'Find stays for every place we sleep on this trip.',
  activity: 'Suggest things to do for this trip.',
  prepare: 'Generate a prepare checklist for this trip.'
}

function Pill({ icon: Icon, value, empty, onClick }: { icon: LucideIcon; value?: string; empty: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm transition [&_svg]:size-4',
        value ? 'bg-sand-100 font-medium text-ink-900 hover:bg-sand-200' : 'border border-dashed border-sand-400 text-ink-500 hover:border-ink-900 hover:text-ink-900'
      )}
    >
      <Icon className={value ? 'text-ocean-600' : 'text-ink-400'} />
      {value ?? empty}
    </button>
  )
}

const short = (d: string | null): string => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '?')

interface Ctx {
  addOption: (itemId: string) => void
  editOption: (id: string) => void
  editItem: (item: Item) => void
  ask: (prompt: string) => void
  ai: boolean
}

/** One need (a stay, a leg, an activity) with its option cards laid out as a row. */
/** One-line row for a planned transfer. */
function TransferRow({ item, ctx }: { item: Item; ctx: Ctx }) {
  const { trip, options } = useTrip()
  const ref = useRef<HTMLDivElement>(null)
  const focused = useUi((s) => s.focusIds.includes(item.id))
  const scrollTo = useUi((s) => s.focusIds[0] === item.id)
  useEffect(() => {
    if (scrollTo) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [scrollTo])
  if (!trip) return null
  const pick = options.find((o) => o.itemId === item.id && (o.selected || o.status === 'booked'))
  const timed = pick?.startAt && pick.startAt.length > 10 ? pick.startAt : null
  const when = timed ? `${short(timed.slice(0, 10))} · ${timed.slice(11, 16)}` : item.startDate ? short(item.startDate) : ''
  return (
    <div ref={ref} data-section-id={item.id} className={cn('flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm', focused && 'animate-section-flash')}>
      <Car className="size-3.5 shrink-0 text-sky-700" />
      <button className="min-w-0 truncate text-left font-medium text-sky-900 hover:underline" onClick={() => ctx.editItem(item)}>
        {item.title}
      </button>
      {when && <span className="shrink-0 text-xs text-sky-700/70">{when}</span>}
      {pick && <span className="ml-auto shrink-0 text-xs font-medium text-ocean-700">{formatMoney(optionTotal(pick, trip), pick.currency)}</span>}
    </div>
  )
}

/** Compact dashed row for a transfer that is not planned yet. */
function TransferGap({ slot, ctx, onAdd }: { slot: MissingSlot; ctx: Ctx; onAdd: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-dashed border-sky-500/50 px-3 py-2 text-sm">
      <Car className="size-3.5 shrink-0 text-sky-700" />
      <span className="min-w-0 truncate font-medium text-sky-900">{slot.label}</span>
      {slot.date && <span className="shrink-0 text-xs text-sky-700/70">{short(slot.date)}</span>}
      <span className="shrink-0 text-xs font-medium text-coral-600">Not planned</span>
      <div className="ml-auto flex shrink-0 gap-1">
        {ctx.ai && (
          <button onClick={() => ctx.ask(slot.ask)} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ink-900 shadow-card">
            <Sparkles className="size-3 text-coral-500" /> Plan
          </button>
        )}
        <button onClick={onAdd} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-ink-700 shadow-card">
          <Plus className="size-3" /> Add
        </button>
      </div>
    </div>
  )
}

function Need({ item, ctx, label }: { item: Item; ctx: Ctx; label?: string }) {
  if (item.transfer) return <TransferRow item={item} ctx={ctx} />
  return <NeedCard item={item} ctx={ctx} label={label} />
}

function NeedCard({ item, ctx, label }: { item: Item; ctx: Ctx; label?: string }) {
  const { trip, options } = useTrip()
  const recs = useRecommendations()
  const ref = useRef<HTMLDivElement>(null)
  const focused = useUi((s) => s.focusIds.includes(item.id))
  const scrollTo = useUi((s) => s.focusIds[0] === item.id)
  useEffect(() => {
    if (scrollTo) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [scrollTo])
  if (!trip) return null
  const list = options
    .filter((o) => o.itemId === item.id && o.status !== 'rejected')
    .sort((a, b) => Number(b.selected) - Number(a.selected) || (recs.get(a.id)?.rank ?? 9) - (recs.get(b.id)?.rank ?? 9) || STATUS_RANK[a.status] - STATUS_RANK[b.status])
  const pick = list.find((o) => o.selected || o.status === 'booked')
  const when = item.kind === 'stay' ? (item.startDate && item.endDate ? `${short(item.startDate)} → ${short(item.endDate)}` : '') : item.startDate ? short(item.startDate) : ''
  const first = list[0]
  const Cat = first && item.kind === 'activity' ? activityIcon(first) : null
  return (
    <div ref={ref} data-section-id={item.id} className={cn(focused && 'animate-section-flash rounded-2xl')}>
      <div className="flex items-center gap-2.5">
        {Cat ? (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-coral-100 text-coral-600">
            <Cat className="size-4" />
          </span>
        ) : (
          <KindIcon kind={item.kind} className="size-7 rounded-lg" />
        )}
        <button className="min-w-0 truncate text-left text-[15px] font-semibold text-ink-900 hover:underline" onClick={() => ctx.editItem(item)}>
          {label ?? item.title}
        </button>
        {when && <span className="shrink-0 text-xs text-ink-400">{when}</span>}
        {pick && (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-ocean-700">
            <CheckCircle2 className="size-3.5" /> {formatMoney(optionTotal(pick, trip), pick.currency)}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {list.length > 1 && (
            <Link to={`/trip/${trip.id}/compare?item=${item.id}`} className="flex shrink-0 items-center gap-1.5 rounded-full bg-sand-100 px-2.5 py-1 text-xs font-medium transition hover:bg-sand-200">
              <Scale className="size-3.5" /> Compare {list.length}
            </Link>
          )}
          {list.length > 2 && (
            <Link
              to={`/trip/${trip.id}/need/${item.id}`}
              aria-label={`View all options for ${item.title}`}
              className="flex shrink-0 items-center gap-1 rounded-full bg-sand-100 px-2.5 py-1 text-xs font-medium transition hover:bg-sand-200"
            >
              View all <ArrowRight className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
      {list.length === 0 ? (
        <div className="-mx-1 mt-3 flex gap-4 overflow-x-auto px-1 pt-1 pb-3">
          {ctx.ai && (
            <button
              onClick={() => ctx.ask(findPrompt(item))}
              className="flex h-32 w-[250px] shrink-0 flex-col items-start justify-center gap-1.5 rounded-3xl bg-gradient-to-br from-coral-50 to-sun-50 px-5 text-left text-sm font-semibold text-ink-900 ring-1 ring-coral-100 transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <Sparkles className="size-4 text-coral-500" /> Find options with AI
              <span className="text-xs font-normal text-ink-500">Prices, ratings and links, researched live</span>
            </button>
          )}
          <button
            onClick={() => ctx.addOption(item.id)}
            aria-label={`Add an option to ${item.title}`}
            className="flex h-32 w-[250px] shrink-0 flex-col items-start justify-center gap-1.5 rounded-3xl border border-dashed border-sand-400 bg-white px-5 text-left text-sm font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:border-ink-900"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-sand-100">
              <PenLine className="size-3.5" />
            </span>
            Add one yourself
            <span className="text-xs font-normal text-ink-500">Paste a link or type the details</span>
          </button>
        </div>
      ) : (
        <>
          <div className="-mx-1 mt-3 flex gap-4 overflow-x-auto px-1 pt-1 pb-3">
            {list.map((o) => (
              <RichOptionCard key={o.id} option={o} item={item} trip={trip} onOpen={() => ctx.editOption(o.id)} />
            ))}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {ctx.ai && (
              <button
                onClick={() => ctx.ask(findPrompt(item, true))}
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-coral-50 to-sun-50 px-3.5 py-1.5 text-xs font-semibold text-ink-900 ring-1 ring-coral-100 transition hover:-translate-y-px"
              >
                <Sparkles className="size-3.5 text-coral-500" /> Find more with AI
              </button>
            )}
            <button
              onClick={() => ctx.addOption(item.id)}
              aria-label={`Add an option to ${item.title}`}
              className="flex items-center gap-1.5 rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-xs font-medium text-ink-700 transition hover:-translate-y-px hover:border-ink-900"
            >
              <PenLine className="size-3.5" /> Add your own
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** Header control: point-to-point transfers on or off for this trip, plus the home area they start from. */
function TransferControl({ tripId, transfers }: { tripId: string; transfers: boolean | null }) {
  const homeArea = useSettings((s) => s.settings?.homeArea ?? '')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const on = transfers === true
  const setTransfers = async (next: boolean): Promise<void> => {
    await window.api.trips.update(tripId, { transfers: next })
    await useTrip.getState().refresh()
    if (next && !homeArea) {
      setDraft('')
      setEditing(true)
    }
  }
  const saveHome = async (): Promise<void> => {
    await useSettings.getState().update({ homeArea: draft.trim() })
    setEditing(false)
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button
        onClick={() => void setTransfers(!on)}
        aria-pressed={on}
        className={cn(
          'flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition [&_svg]:size-4',
          on ? 'bg-sky-100 text-sky-800 hover:bg-sky-200' : 'border border-dashed border-sky-300 text-sky-700 hover:border-sky-600'
        )}
      >
        <Car /> {on ? 'Transfers on' : 'Plan point-to-point transfers'}
      </button>
      {on && !editing && (
        <button
          onClick={() => {
            setDraft(homeArea)
            setEditing(true)
          }}
          className="text-xs text-ink-500 hover:text-ink-900 hover:underline"
        >
          {homeArea ? `From ${homeArea}` : 'Set your home area'}
        </button>
      )}
      {on && editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void saveHome()
          }}
          className="flex items-center gap-1.5"
        >
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Home address or area"
            aria-label="Home address or area"
            className="rounded-full border border-sand-300 bg-white px-3 py-1 text-sm outline-none focus:border-ink-900"
          />
          <button type="submit" className="rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-white">
            Save
          </button>
        </form>
      )}
    </div>
  )
}

function Rail({ icon: Icon, children, tone = 'ink' }: { icon: LucideIcon; children?: ReactNode; tone?: 'ink' | 'ocean' | 'sky' }) {
  return (
    <span
      className={cn(
        'absolute top-1 left-0 z-10 flex size-10 items-center justify-center rounded-full text-white shadow-card ring-4 ring-white',
        tone === 'ocean' ? 'bg-ocean-600' : tone === 'sky' ? 'bg-sky-600' : 'bg-ink-900'
      )}
    >
      {children ?? <Icon className="size-4" />}
    </span>
  )
}

function LegBlock({
  title,
  subtitle,
  items,
  ctx,
  icon,
  onAdd,
  askPrompt,
  gaps = [],
  onAddGap
}: {
  title: string
  subtitle?: string
  items: Item[]
  ctx: Ctx
  icon: LucideIcon
  onAdd: () => void
  askPrompt: string
  gaps?: MissingSlot[]
  onAddGap?: (slot: MissingSlot) => void
}) {
  return (
    <div className="relative pl-14">
      <Rail icon={icon} tone="sky" />
      <div className="rounded-3xl bg-sand-100/70 p-5">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-lg font-bold text-ink-900">{title}</h3>
          {subtitle && <span className="text-sm text-ink-500">{subtitle}</span>}
          <div className="ml-auto flex gap-1.5">
            {ctx.ai && items.length === 0 && (
              <button onClick={() => ctx.ask(askPrompt)} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
                <Sparkles className="size-3.5 text-coral-500" /> Plan with AI
              </button>
            )}
            <button onClick={onAdd} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-700 shadow-card transition hover:-translate-y-px">
              <Plus className="size-3.5" /> Add leg
            </button>
          </div>
        </div>
        {items.length === 0 && gaps.length === 0 ? (
          <p className="mt-2 text-sm text-ink-400">Nothing planned for this leg yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {[
              ...items.map((it) => ({ phase: it.transfer ? legPhase(it.from, it.to) : 1, node: <Need key={it.id} item={it} ctx={ctx} /> })),
              ...gaps.map((g) => ({ phase: legPhase(g.from, g.to), node: <MissingCard key={`gap-${g.label}`} slot={g} kind="transport" ctx={ctx} onAdd={() => onAddGap?.(g)} /> }))
            ]
              .sort((a, b) => a.phase - b.phase)
              .map((e) => e.node)}
          </div>
        )}
      </div>
    </div>
  )
}

const AIRPORT_PLACE = /airport|station|terminal/i

/** 0 for a transfer to the airport, 2 for one from it, 1 for everything else. */
function legPhase(from?: string | null, to?: string | null): number {
  const toAirport = AIRPORT_PLACE.test(to ?? '')
  const fromAirport = AIRPORT_PLACE.test(from ?? '')
  if (toAirport && !fromAirport) return 0
  if (fromAirport && !toAirport) return 2
  return 1
}

type View = 'route' | 'travel' | 'stays' | 'activities'
const VIEW_KIND: Record<Exclude<View, 'route'>, ItemKind> = { travel: 'transport', stays: 'stay', activities: 'activity' }
const VIEW_TEXT: Record<Exclude<View, 'route'>, { title: string; hint: string; plural: string }> = {
  travel: { title: 'Travel', hint: 'Every leg in the order you travel it, including the way home.', plural: 'legs' },
  stays: { title: 'Stays', hint: 'Every place you sleep, in order. One stop can have several stays.', plural: 'stays' },
  activities: { title: 'Activities', hint: 'Everything to do, by day.', plural: 'activities' }
}

function MissingCard({ slot, kind, ctx, onAdd }: { slot: MissingSlot; kind: ItemKind; ctx: Ctx; onAdd: () => void }) {
  if (slot.transfer) return <TransferGap slot={slot} ctx={ctx} onAdd={onAdd} />
  return (
    <div className="rounded-3xl border border-dashed border-coral-500/50 bg-coral-50/50 p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <KindIcon kind={kind} className="size-7 rounded-lg" />
        <span className="text-[15px] font-semibold text-ink-900">{slot.label}</span>
        {slot.date && <span className="text-xs text-ink-400">{short(slot.date)}</span>}
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-coral-600">Not planned yet</span>
        <div className="ml-auto flex gap-1.5">
          {ctx.ai && (
            <button onClick={() => ctx.ask(slot.ask)} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
              <Sparkles className="size-3.5 text-coral-500" /> Plan with AI
            </button>
          )}
          <button onClick={onAdd} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-700 shadow-card transition hover:-translate-y-px">
            <Plus className="size-3.5" /> Add manually
          </button>
        </div>
      </div>
    </div>
  )
}

/** All needs of one kind in chronological order, with gaps (e.g. the way home) shown in place. */
function KindView({ view, section, ctx, onAdd }: { view: Exclude<View, 'route'>; section: PackageSection; ctx: Ctx; onAdd: (slot?: MissingSlot) => void }) {
  const { trip, items, options } = useTrip()
  const [showAll, setShowAll] = useState(false)
  if (!trip) return null
  const kind = VIEW_KIND[view]
  const text = VIEW_TEXT[view]
  const needs = sortItemsChrono(items.filter((i) => i.kind === kind), options, trip, items)
  const comparable = needs.filter((i) => options.some((o) => o.itemId === i.id && o.status !== 'rejected')).length
  const FAR = '9999-12-31'
  const entries = [
    ...needs.map((item) => ({ key: itemMoment(item, options, items, trip) || FAR, item, slot: undefined as MissingSlot | undefined })),
    ...section.lines.filter((l) => l.missing).map((l) => ({ key: l.missing!.date || FAR, item: undefined as Item | undefined, slot: l.missing }))
  ].sort((a, b) => a.key.localeCompare(b.key))
  const collapsed = view === 'activities' && entries.length > 1 && !showAll
  const renderEntry = (e: (typeof entries)[number], i: number) => {
    if (e.slot) return <MissingCard key={`missing-${i}`} slot={e.slot} kind={kind} ctx={ctx} onAdd={() => onAdd(e.slot)} />
    const stop = trip.stops.find((s) => s.id === e.item!.stopId)
    const n = stop ? stopNights(stop) : null
    const label = stop && !e.item!.title.toLowerCase().includes(stop.name.toLowerCase()) ? `${stop.name}: ${e.item!.title}` : e.item!.title
    return (
      <div key={e.item!.id} className="rounded-3xl bg-sand-100/70 p-5">
        <Need item={e.item!} ctx={ctx} label={kind === 'stay' && n != null ? `${label} · ${n} night${n === 1 ? '' : 's'}` : label} />
      </div>
    )
  }
  return (
    <section className="space-y-5" aria-label={text.title}>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">{text.title}</h2>
          <p className="text-sm text-ink-500">
            {text.hint}{' '}
            {section.expected > 0 && (
              <span className="font-medium text-ink-700">
                {section.done} of {section.expected} {section.unit} in the package.
              </span>
            )}
          </p>
        </div>
        {comparable > 1 && (
          <Link to={`/trip/${trip.id}/compare?kind=${kind}`} className="ml-auto flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-ink-700">
            <Scale className="size-3.5" /> Compare all {text.plural}
          </Link>
        )}
      </div>
      {view === 'travel' && <TransferControl tripId={trip.id} transfers={trip.transfers ?? null} />}
      {entries.length === 0 && <p className="rounded-3xl border border-dashed border-sand-300 px-6 py-10 text-center text-sm text-ink-500">Nothing here yet.</p>}
      {(collapsed ? entries.slice(0, 1) : entries).map(renderEntry)}
      {collapsed && (
        <div className="relative">
          <div inert className="space-y-5 opacity-40 [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
            {entries.slice(1).map((e, j) => renderEntry(e, j + 1))}
          </div>
          <div className="absolute inset-x-0 bottom-3 flex justify-center">
            <button onClick={() => setShowAll(true)} className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
              <ChevronDown className="size-3.5" /> Show all {entries.length} activities
            </button>
          </div>
        </div>
      )}
      {view === 'activities' && showAll && entries.length > 1 && (
        <div className="flex justify-center">
          <button onClick={() => setShowAll(false)} className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
            Show fewer
          </button>
        </div>
      )}
    </section>
  )
}

export default function TripHome() {
  const { trip, items, options } = useTrip()
  const { askAssistant, newOption, editOption, setTripDialog } = useUi()
  const { ai } = useMode()
  const [itemDialog, setItemDialog] = useState<{ item?: Item; kind?: ItemKind; stopId?: string | null; from?: string; to?: string; date?: string | null; transfer?: boolean } | null>(null)
  const [stopDialog, setStopDialog] = useState<{ stop?: Stop } | null>(null)
  const [allChecks, setAllChecks] = useState(false)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  if (!trip) return null

  const view: View = (['travel', 'stays', 'activities'] as const).find((v) => v === params.get('view')) ?? 'route'
  const summary = summarizePackage(trip, items, options)
  const sectionFor = (v: Exclude<View, 'route'>): PackageSection => summary.sections.find((s) => s.kind === VIEW_KIND[v])!
  const addMissing = (kind: ItemKind, slot?: MissingSlot): void =>
    setItemDialog({ kind, from: slot?.from, to: slot?.to, date: slot?.date, stopId: slot?.stopId ?? null, transfer: slot?.transfer ?? false })
  /** Transfer slots the package still lacks, by where they sit in the trip. */
  const transferGaps = (place: 'arrival' | 'departure' | 'stop'): MissingSlot[] =>
    summary.sections.find((s) => s.kind === 'transport')!.lines.flatMap((l) => (l.missing?.transfer && l.missing.place === place ? [l.missing] : []))
  const stops = sortedStops(trip)
  const legs = classifyTransport(trip, items, options)
  const issues = planIssues(trip, items, options)
  const nights = nightsBetween(trip.startDate, trip.endDate)
  const ctx: Ctx = {
    addOption: (itemId) => newOption({ itemId }),
    editOption,
    editItem: (item) => setItemDialog({ item }),
    ask: askAssistant,
    ai
  }
  const first = stops[0]
  const last = stops[stops.length - 1]
  const stopItems = (id: string): Item[] => items.filter((i) => i.stopId === id)
  const loose = items.filter((i) => i.kind !== 'transport' && (!i.stopId || !stops.some((s) => s.id === i.stopId)))
  const looseLegs = stops.length ? legs.other : items.filter((i) => i.kind === 'transport')
  const ranked = [...issues].sort((a, b) => Number(b.level === 'warn') - Number(a.level === 'warn'))
  const shownIssues = allChecks ? ranked : ranked.slice(0, 2)
  const hasPackage = items.length > 0 || stops.length > 0

  return (
    <div className="@container">
    <div className="mx-auto max-w-[1400px] px-5 py-7 @2xl:px-8 @4xl:px-10 @4xl:py-9">
      <div className="animate-rise">
        <h1 className="font-display text-[32px] leading-[1.05] font-bold tracking-tight text-ink-900 @2xl:text-[40px]">
          {trip.name === 'New trip' ? <span className="text-ink-300">Your trip takes shape here</span> : trip.name}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <Pill icon={MapPin} value={trip.destinations.join(' · ') || undefined} empty="Add destination" onClick={() => setTripDialog(true)} />
          <Pill
            icon={CalendarDays}
            value={trip.startDate && trip.endDate ? `${short(trip.startDate)} – ${short(trip.endDate)}${nights != null ? ` · ${nights} night${nights === 1 ? '' : 's'}` : ''}` : undefined}
            empty="Add dates"
            onClick={() => setTripDialog(true)}
          />
          <Pill icon={Users} value={partyLabel(trip)} empty="" onClick={() => setTripDialog(true)} />
          <Pill icon={Wallet} value={trip.budget != null ? `${formatMoney(trip.budget, trip.currency)} budget` : undefined} empty="Add budget" onClick={() => setTripDialog(true)} />
          {trip.preferences.trim() && <Pill icon={Sparkles} value={trip.preferences.length > 48 ? `${trip.preferences.slice(0, 48)}…` : trip.preferences} empty="" onClick={() => setTripDialog(true)} />}
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-7">
      <NextStep
        ai={ai}
        onGo={(kind) => {
          if (kind === 'prepare') navigate('prepare')
          else setParams(kind === 'transport' ? { view: 'travel' } : kind === 'stay' ? { view: 'stays' } : { view: 'activities' }, { replace: true })
        }}
        onAdd={(kind) => kind !== 'prepare' && addMissing(kind)}
        onAiAdd={(kind) => askAssistant(STEP_ASK[kind])}
      />
      {hasPackage && <PackageCard />}
      <div className="flex min-w-0 flex-col gap-7">
      {(hasPackage || trip.budget != null || issues.length > 0) && (
      <div className="grid gap-7 @4xl:grid-cols-2">
      {(hasPackage || trip.budget != null) && <BudgetSplit />}
      {issues.length > 0 && (
        <div className="animate-rise h-full rounded-2xl bg-sun-50 px-4 py-3.5 ring-1 ring-sun-100" aria-label="Plan checks">
          <p className="flex items-center gap-2 text-sm font-semibold text-sun-600">
            <AlertTriangle className="size-4" /> {issues.length} thing{issues.length === 1 ? '' : 's'} to sort out
          </p>
          <ul className="mt-2 space-y-1.5">
            {shownIssues.map((i) => (
              <li key={i.id} className="flex items-center gap-2 text-sm text-ink-800">
                <span className={cn('size-1.5 shrink-0 rounded-full', i.level === 'warn' ? 'bg-coral-500' : 'bg-sun-400')} />
                <span className="min-w-0 flex-1">{i.text}</span>
                {i.ask && ai && (
                  <button onClick={() => askAssistant(i.ask!)} className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
                    Fix with AI
                  </button>
                )}
              </li>
            ))}
          </ul>
          {issues.length > 2 && (
            <button onClick={() => setAllChecks(!allChecks)} className="mt-2 text-xs font-medium text-ink-500 hover:text-ink-900">
              {allChecks ? 'Show fewer' : `Show ${issues.length - 2} more`}
            </button>
          )}
        </div>
      )}
      </div>
      )}

      {(items.length > 0 || stops.length > 0) && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Ways to see the plan">
          {(
            [
              { id: 'route', label: stops.length ? 'Route' : 'Overview', icon: Route, meta: stops.length ? `${stops.length} stop${stops.length === 1 ? '' : 's'}` : '' },
              ...(['travel', 'stays', 'activities'] as const).map((v) => {
                const s = sectionFor(v)
                return { id: v, label: VIEW_TEXT[v].title, icon: v === 'travel' ? Plane : v === 'stays' ? BedDouble : Compass, meta: s.expected > 0 ? `${s.done}/${s.expected} ${s.unit}` : '' }
              })
            ] as { id: View; label: string; icon: LucideIcon; meta: string }[]
          ).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={view === t.id}
              onClick={() => setParams(t.id === 'route' ? {} : { view: t.id }, { replace: true })}
              className={cn(
                'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition [&_svg]:size-4',
                view === t.id ? 'bg-ink-900 text-white' : 'bg-sand-100 text-ink-700 hover:bg-sand-200'
              )}
            >
              <t.icon /> {t.label}
              {t.meta && <span className={cn('text-xs font-normal tabular-nums', view === t.id ? 'text-white/70' : 'text-ink-400')}>{t.meta}</span>}
            </button>
          ))}
        </div>
      )}

      {view !== 'route' ? (
        <KindView view={view} section={sectionFor(view)} ctx={ctx} onAdd={(slot) => addMissing(VIEW_KIND[view], slot)} />
      ) : stops.length > 0 ? (
        <section className="relative space-y-6 before:absolute before:top-8 before:bottom-8 before:left-[19px] before:w-px before:bg-sand-300" aria-label="Route">
          <LegBlock
            title={`Getting to ${first.name}`}
            subtitle={first.startDate ? formatDay(first.startDate) : undefined}
            items={sortItemsChrono(legs.arrival, options, trip, items)}
            ctx={ctx}
            icon={Plane}
            onAdd={() => setItemDialog({ kind: 'transport', to: first.name, date: first.startDate })}
            askPrompt={`Find ways to get to ${first.name}.`}
            gaps={transferGaps('arrival')}
            onAddGap={(g) => addMissing('transport', g)}
          />

          {stops.map((stop, idx) => {
            const n = stopNights(stop)
            const owned = stopItems(stop.id)
            const stays = owned.filter((i) => i.kind === 'stay')
            const acts = owned.filter((i) => i.kind === 'activity')
            const localTransfers = owned.filter((i) => i.kind === 'transport' && i.transfer)
            const localGaps = transferGaps('stop').filter((g) => g.stopId === stop.id)
            const between = legs.between.find((l) => l.to.id === stop.id)
            return (
              <div key={stop.id} className="space-y-6">
                {between && (
                  <LegBlock
                    title={`${between.from.name} → ${stop.name}`}
                    subtitle={stop.startDate ? `Moving day · ${formatDay(stop.startDate)}` : 'Transfer'}
                    items={sortItemsChrono(between.items, options, trip, items)}
                    ctx={ctx}
                    icon={ArrowDown}
                    onAdd={() => setItemDialog({ kind: 'transport', from: between.from.name, to: stop.name, date: stop.startDate })}
                    askPrompt={`Plan the transfer from ${between.from.name} to ${stop.name}.`}
                  />
                )}
                <div className="relative pl-14" aria-label={`Stop ${idx + 1}: ${stop.name}`}>
                  <Rail icon={BedDouble} tone="ocean">
                    <span className="font-display text-base font-bold">{idx + 1}</span>
                  </Rail>
                  <div className="overflow-hidden rounded-[32px] bg-white shadow-card ring-1 ring-sand-200">
                    <div className="relative bg-gradient-to-br from-ocean-50 via-white to-sky-50 px-7 pt-6 pb-5">
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <h2 className="font-display text-[28px] leading-tight font-bold tracking-tight text-ink-900">{stop.name}</h2>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                            <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-medium text-ink-800 shadow-card">
                              <CalendarDays className="size-3.5 text-ocean-600" />
                              {stop.startDate && stop.endDate ? `${formatDay(stop.startDate)} → ${formatDay(stop.endDate)}` : 'Add dates'}
                            </span>
                            {n != null && (
                              <span className="flex items-center gap-1.5 rounded-full bg-ocean-600 px-3 py-1 font-semibold text-white">
                                <Moon className="size-3.5" /> {n} night{n === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                          {stop.notes && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-600">{stop.notes}</p>}
                        </div>
                        <button onClick={() => setStopDialog({ stop })} aria-label={`Edit ${stop.name}`} className="rounded-full p-2 text-ink-400 transition hover:bg-white hover:text-ink-900">
                          <Pencil className="size-4" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-6 px-7 py-6">
                      {(localTransfers.length > 0 || localGaps.length > 0) && (
                        <div className="space-y-4">
                          <p className="text-xs font-semibold tracking-wide text-sky-700 uppercase">Getting around</p>
                          {localTransfers.map((it) => (
                            <Need key={it.id} item={it} ctx={ctx} />
                          ))}
                          {localGaps.map((g) => (
                            <MissingCard key={`gap-${g.label}`} slot={g} kind="transport" ctx={ctx} onAdd={() => addMissing('transport', g)} />
                          ))}
                        </div>
                      )}
                      {stays.length === 0 && (
                        <button
                          onClick={() => setItemDialog({ kind: 'stay', stopId: stop.id })}
                          className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-coral-500/50 bg-coral-50/50 px-4 py-3 text-left text-sm font-medium text-coral-600 transition hover:bg-coral-50"
                        >
                          <BedDouble className="size-4" /> No stay planned for this stop. Add one
                        </button>
                      )}
                      {stays.map((it) => (
                        <Need key={it.id} item={it} ctx={ctx} />
                      ))}
                      {acts.map((it) => (
                        <Need key={it.id} item={it} ctx={ctx} />
                      ))}
                      <div className="flex flex-wrap gap-2">
                        {stays.length > 0 && (
                          <button onClick={() => setItemDialog({ kind: 'stay', stopId: stop.id })} className="flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-sand-200">
                            <Plus className="size-3.5" /> Another stay
                          </button>
                        )}
                        {trip.transfers === true && (
                          <button onClick={() => setItemDialog({ kind: 'transport', stopId: stop.id, transfer: true })} className="flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800 transition hover:bg-sky-100">
                            <Car className="size-3.5" /> Add transfer
                          </button>
                        )}
                        <button onClick={() => setItemDialog({ kind: 'activity', stopId: stop.id })} className="flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-sand-200">
                          <Compass className="size-3.5" /> Add activity
                        </button>
                        {ai && acts.length === 0 && (
                          <button onClick={() => askAssistant(`Suggest things to do around ${stop.name}.`)} className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-coral-50 to-sun-50 px-3 py-1.5 text-xs font-semibold text-ink-900 ring-1 ring-coral-100 transition hover:-translate-y-px">
                            <Sparkles className="size-3.5 text-coral-500" /> Suggest things to do
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}

          <LegBlock
            title={`Heading home from ${last.name}`}
            subtitle={last.endDate ? formatDay(last.endDate) : undefined}
            items={sortItemsChrono(legs.departure, options, trip, items)}
            ctx={ctx}
            icon={Home}
            onAdd={() => setItemDialog({ kind: 'transport', from: last.name, date: last.endDate })}
            askPrompt={`Find ways to get home from ${last.name}.`}
            gaps={transferGaps('departure')}
            onAddGap={(g) => addMissing('transport', g)}
          />
        </section>
      ) : (
        <div className="space-y-8">
          {items.length === 0 ? (
            <div className="animate-rise rounded-[32px] border border-dashed border-sand-300 px-8 py-14 text-center">
              <Route className="mx-auto size-7 text-coral-500" />
              <p className="mt-3 font-display text-2xl font-bold">Where will you sleep, and how do you get around?</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Plan the route as stops, one base per few nights, with transfers in between. Or just add a single flight, stay or activity.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {ai && (
                  <button onClick={() => askAssistant('Plan where we should stay: decide the bases, nights per base and transfers.')} className="flex items-center gap-1.5 rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink-700">
                    <Sparkles className="size-4" /> Plan the route with AI
                  </button>
                )}
                <button onClick={() => setStopDialog({})} className="flex items-center gap-1.5 rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-medium transition hover:border-ink-900">
                  <Plus className="size-4" /> Add a stop
                </button>
                <button onClick={() => setItemDialog({ kind: 'stay' })} className="flex items-center gap-1.5 rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-medium transition hover:border-ink-900">
                  <Plus className="size-4" /> Add a stay
                </button>
              </div>
            </div>
          ) : (
            sortItemsChrono(items, options, trip).map((item) => <Need key={item.id} item={item} ctx={ctx} />)
          )}
        </div>
      )}

      {view === 'route' && stops.length > 0 && (loose.length > 0 || looseLegs.length > 0) && (
        <section className="space-y-6">
          <h3 className="font-display text-lg font-bold text-ink-700">More to plan</h3>
          {[...looseLegs, ...loose].map((item) => (
            <Need key={item.id} item={item} ctx={ctx} />
          ))}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStopDialog({})} className="flex items-center gap-1.5 rounded-full bg-sand-100 px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-sand-200">
          <Plus className="size-4" /> Add a stop
        </button>
        <button onClick={() => setItemDialog({ kind: 'activity' })} className="flex items-center gap-1.5 rounded-full bg-sand-100 px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-sand-200">
          <Plus className="size-4" /> Add something else to plan
        </button>
      </div>

      <ItemDialog
        open={!!itemDialog}
        onOpenChange={(o) => !o && setItemDialog(null)}
        tripId={trip.id}
        item={itemDialog?.item}
        defaultKind={itemDialog?.kind}
        defaultStopId={itemDialog?.stopId}
        defaultTransfer={itemDialog?.transfer}
        defaultFrom={itemDialog?.from}
        defaultTo={itemDialog?.to}
        defaultDate={itemDialog?.date}
      />
      <StopDialog open={!!stopDialog} onOpenChange={(o) => !o && setStopDialog(null)} tripId={trip.id} stops={trip.stops} stop={stopDialog?.stop} tripEnd={trip.endDate} />
      </div>
      </div>
    </div>
    </div>
  )
}
