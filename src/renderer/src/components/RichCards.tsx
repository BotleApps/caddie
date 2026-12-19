import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, BedDouble, Bus, CheckCircle2, Car, Clock, Compass, ExternalLink, MapPin, Plane, Ship, Star, Tag, TrainFront, type LucideIcon } from 'lucide-react'
import { formatMoney, nightsBetween, optionTotal, partyLabel, priceBasis } from '@shared/domain'
import type { Item, Trip, TripOption } from '@shared/types'
import { cn } from '@/lib/utils'
import { RecommendedBadge, useRecommendation } from './Recommended'
import { SourceBadge } from './kind'
import { activityIcon } from './ActivityRow'
import { CardTitle, Tip } from './ui'
import { togglePackage } from '@/lib/actions'

const MODE_ICON: Record<string, LucideIcon> = { flight: Plane, train: TrainFront, bus: Bus, car: Car, ferry: Ship }

const TINTS: Record<Item['kind'], string[]> = {
  stay: ['from-ocean-500 to-sky-500', 'from-ocean-600 to-ocean-200', 'from-sky-500 to-ocean-500'],
  activity: ['from-coral-500 to-sun-400', 'from-sun-400 to-coral-600', 'from-coral-600 to-coral-100'],
  transport: ['from-ink-800 to-sky-600', 'from-sky-600 to-ink-700', 'from-ink-700 to-ocean-600']
}

const hashOf = (s: string): number => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)
const tintFor = (o: TripOption, kind: Item['kind']): string => TINTS[kind][Math.abs(hashOf(o.title)) % TINTS[kind].length]

const day = (v?: string | null): string =>
  v ? new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : ''
const time = (v?: string | null): string => (v && v.length > 10 && v.slice(11, 16) !== '00:00' ? v.slice(11, 16) : '')

function minutesBetween(a?: string | null, b?: string | null): number | null {
  if (!a || !b || a.length <= 10 || b.length <= 10) return null
  const m = (Date.parse(b) - Date.parse(a)) / 60000
  return Number.isFinite(m) && m > 0 ? m : null
}

const starClass = (stars: string): string => {
  const n = stars.match(/\d+/)?.[0]
  return n ? `${n}-star hotel` : stars
}

const duration = (o: TripOption): string => {
  if (o.details.Duration) return o.details.Duration
  const m = minutesBetween(o.startAt, o.endAt)
  return m ? `${Math.floor(m / 60)}h${m % 60 ? ` ${String(Math.round(m % 60)).padStart(2, '0')}m` : ''}` : ''
}

/** Total with the party it covers and how it was reached. */
function PriceLine({ option, trip, total }: { option: TripOption; trip: Trip; total: number | null }) {
  const basis = [priceBasis(option, trip), `for ${partyLabel(trip)}`].filter(Boolean).join(' · ')
  return (
    // Capped so a long "per night × nights · for party" line wraps instead of squeezing the title into one word per line.
    <div className="max-w-[48%] shrink-0 text-right">
      <p className="whitespace-nowrap font-display text-xl font-bold tracking-tight text-ink-900 tabular-nums">{total === 0 ? 'Free' : formatMoney(total, option.currency)}</p>
      <p className="text-[11px] leading-snug text-ink-400">{basis}</p>
    </div>
  )
}

/** Opens the saved booking page, or a search for the option when no link was saved. */
export function BookButton({ option, compact }: { option: TripOption; compact?: boolean }) {
  const direct = /^https?:\/\//.test(option.url)
  const query = [option.provider, option.title, option.location].filter(Boolean).join(' ')
  const href = direct ? option.url : `https://www.google.com/search?q=${encodeURIComponent(query)}`
  return (
    <button
      type="button"
      aria-label={direct ? 'View and book' : 'Search to book'}
      onClick={(e) => {
        e.stopPropagation()
        window.open(href, '_blank')
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full bg-ocean-50 font-semibold text-ocean-700 transition hover:bg-ocean-100',
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      )}
    >
      <ExternalLink className="size-3" /> {direct ? 'View & book' : 'Search to book'}
    </button>
  )
}

/** Star toggle for the package; the tooltip says what a click will do. */
function PackageToggle({ option }: { option: TripOption }) {
  const label = option.selected ? 'Remove from package' : 'Add to package'
  return (
    <Tip content={label}>
      <button
        type="button"
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation()
          togglePackage(option)
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-card transition hover:scale-105',
          option.selected ? 'text-sun-400' : 'text-ink-700'
        )}
      >
        <Star className={cn('size-4', option.selected && 'fill-sun-400')} />
      </button>
    </Tip>
  )
}

/** Photo carousel that cycles through the option's photos, or a tinted placeholder when there are none. */
function Hero({ option, kind, className, children }: { option: TripOption; kind: Item['kind']; className?: string; children?: ReactNode }) {
  const [broken, setBroken] = useState<string[]>([])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const Icon = kind === 'stay' ? BedDouble : kind === 'activity' ? activityIcon(option) : Compass
  const photos = [...new Set([option.imageUrl, ...option.imageUrls].filter((p): p is string => !!p))].filter((p) => !broken.includes(p))
  const count = photos.length
  const current = count ? index % count : 0

  useEffect(() => {
    if (count < 2 || paused) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), 4000)
    return () => window.clearInterval(timer)
  }, [count, paused])

  return (
    <div
      className={cn('relative overflow-hidden bg-gradient-to-br', tintFor(option, kind), className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {photos.map((p, i) => {
        // Only the outgoing, shown and next photo are mounted, so a page of cards doesn't download every gallery up front.
        const near = (i - current + count) % count
        if (near > 1 && near !== count - 1) return null
        return (
        <img
          key={p}
          src={p}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken((b) => [...b, p])}
          className={cn('absolute inset-0 size-full object-cover transition-opacity duration-700', i === current ? 'opacity-100' : 'opacity-0')}
        />
        )
      })}
      {!count && (
        <>
          <div className="hero-dots absolute inset-0 opacity-40 invert" />
          <Icon className="absolute -right-3 -bottom-4 size-24 rotate-[-12deg] text-white/25" />
        </>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
      {count > 1 && (
        <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1">
          {photos.map((p, i) => (
            <span key={p} className={cn('h-1 rounded-full bg-white transition-all', i === current ? 'w-4' : 'w-1 opacity-60')} />
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

function StatusBadge({ option }: { option: TripOption }) {
  return (
    <span className="flex items-center gap-1">
      <StatusPill option={option} />
      <SourceBadge option={option} compact />
    </span>
  )
}

function StatusPill({ option }: { option: TripOption }) {
  if (option.status === 'booked')
    return (
      <span className="flex items-center gap-1 rounded-full bg-ocean-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-card">
        <CheckCircle2 className="size-3.5" /> Booked
      </span>
    )
  return null
}

function ChooseStar({ option, light }: { option: TripOption; light?: boolean }) {
  return (
    <button
      aria-label={option.selected ? 'Remove from package' : 'Add to package'}
      onClick={(e) => {
        e.stopPropagation()
        togglePackage(option)
      }}
      className={cn(
        'flex size-8 items-center justify-center rounded-full shadow-card transition hover:scale-105',
        light ? 'bg-white text-ink-700' : 'bg-white/90 text-ink-700 backdrop-blur'
      )}
    >
      <Star className={cn('size-4', option.selected && 'fill-sun-400 text-sun-400')} />
    </button>
  )
}

/** A compact "N offers" chip for cards; shows the first deal's text on hover. */
export function DealBadge({ deals, className }: { deals: string[]; className?: string }) {
  if (!deals.length) return null
  const label = deals.length === 1 ? '1 offer' : `${deals.length} offers`
  return (
    <span title={deals.join('\n')} className={cn('inline-flex items-center gap-1 rounded-full bg-sun-50 px-2 py-0.5 text-[11px] font-semibold text-sun-600 ring-1 ring-sun-100', className)}>
      <Tag className="size-3" /> {label}
    </span>
  )
}

const shell = (option: TripOption, recommended = false): string =>
  cn(
    'group relative cursor-pointer overflow-hidden rounded-3xl bg-white text-left shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift',
    option.selected || option.status === 'booked' ? 'ring-2 ring-ocean-500/60' : recommended ? 'ring-2 ring-sun-400/70' : 'ring-1 ring-sand-200',
    option.status === 'rejected' && 'grayscale'
  )

export function StayCard({ option, item, trip, onOpen }: { option: TripOption; item: Item; trip: Trip; onOpen: () => void }) {
  const total = optionTotal(option, trip)
  const cin = option.startAt ?? item.startDate
  const cout = option.endAt ?? item.endDate
  const nights = nightsBetween(cin, cout)
  const rec = useRecommendation(option.id)
  return (
    <div onClick={onOpen} className={cn(shell(option, !!rec), 'w-[290px] shrink-0')}>
      <Hero option={option} kind="stay" className="h-28">
        <div className="absolute top-3 left-3">
          <StatusBadge option={option} />
        </div>
        <div className="absolute top-3 right-3">
          <ChooseStar option={option} />
        </div>
        {rec && (
          <div className="absolute right-3 bottom-3">
            <RecommendedBadge rec={rec} />
          </div>
        )}
        {option.rating != null && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink-900 shadow-card">
            <Star className="size-3.5 fill-sun-400 text-sun-400" /> {option.rating.toFixed(1)}
            {option.reviewCount != null && <span className="font-normal text-ink-400">({option.reviewCount.toLocaleString()})</span>}
          </span>
        )}
      </Hero>
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 flex-1 line-clamp-2 font-display text-[16px] leading-snug font-bold text-ink-900">
            <CardTitle onOpen={onOpen}>{option.title}</CardTitle>
          </h3>
          <PriceLine option={option} trip={trip} total={total} />
        </div>
        {option.location && (
          <p className="mt-1 flex items-center gap-1 text-xs text-ink-500">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{option.location}</span>
          </p>
        )}
        {option.details.Stars && (
          <p className="mt-1 text-xs font-medium text-ink-700">{starClass(option.details.Stars)}</p>
        )}
        {option.deals.length > 0 && <div className="mt-1.5"><DealBadge deals={option.deals} /></div>}
        {(cin || cout) && (
          <div className="mt-2.5 flex items-stretch gap-1.5 text-xs">
            <div className="flex-1 rounded-xl bg-sand-100 px-2.5 py-1.5">
              <p className="text-[10px] font-semibold tracking-wider text-ink-400 uppercase">Check-in</p>
              <p className="font-medium text-ink-900">{day(cin) || '—'}</p>
              <p className="text-ink-500">{time(cin) ? `from ${time(cin)}` : ''}</p>
            </div>
            <div className="flex flex-col items-center justify-center text-ink-400">
              <ArrowRight className="size-3.5" />
              {nights != null && <span className="text-[10px] font-semibold text-ocean-700">{nights}n</span>}
            </div>
            <div className="flex-1 rounded-xl bg-sand-100 px-2.5 py-1.5">
              <p className="text-[10px] font-semibold tracking-wider text-ink-400 uppercase">Check-out</p>
              <p className="font-medium text-ink-900">{day(cout) || '—'}</p>
              <p className="text-ink-500">{time(cout) ? `by ${time(cout)}` : ''}</p>
            </div>
          </div>
        )}
        {option.details.Confirmation && (
          <div className="mt-2.5">
            <span className="truncate rounded-md bg-ocean-50 px-2 py-1 font-mono text-[11px] text-ocean-700">{option.details.Confirmation}</span>
          </div>
        )}
      </div>
    </div>
  )
}

/** Flights, trains, buses, cabs and ferries share a boarding-pass layout. */
export function TransportCard({ option, item, trip, onOpen }: { option: TripOption; item: Item; trip: Trip; onOpen: () => void }) {
  const Icon = MODE_ICON[option.mode ?? ''] ?? ArrowRight
  const total = optionTotal(option, trip)
  const from = option.details.From || item.from || ''
  const to = option.details.To || item.to || ''
  const dep = time(option.startAt)
  const arr = time(option.endAt)
  const dur = duration(option)
  const ref = option.details.PNR || option.details.Confirmation
  const rec = useRecommendation(option.id)
  return (
    <div onClick={onOpen} className={cn(shell(option, !!rec), 'w-[330px] shrink-0')}>
      <div className="bg-gradient-to-br from-ink-900 to-ink-700 px-4 pt-3.5 pb-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 text-[13px] font-medium">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/15">
              <Icon className="size-3.5" />
            </span>
            <CardTitle onOpen={onOpen} className="truncate">
              {option.provider || option.title}
              {option.provider && <span className="sr-only">: {option.title}</span>}
            </CardTitle>
            {option.details.Flight && <span className="shrink-0 text-white/60">{option.details.Flight}</span>}
          </p>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="min-w-0">
            <p className="font-display text-[28px] leading-none font-bold tabular-nums">{dep || '--:--'}</p>
            <p className="mt-1 max-w-[100px] truncate text-xs text-white/70">{from || 'Depart'}</p>
          </div>
          <div className="flex flex-1 flex-col items-center">
            <span className="text-[11px] text-white/60">{dur || ' '}</span>
            <div className="relative my-1 flex w-full items-center">
              <span className="h-px flex-1 bg-white/30" />
              <Icon className="mx-1.5 size-4 text-white/80" />
              <span className="h-px flex-1 bg-white/30" />
            </div>
            <span className="text-[11px] text-white/60">{option.details.Stops ?? ' '}</span>
          </div>
          <div className="min-w-0 text-right">
            <p className="font-display text-[28px] leading-none font-bold tabular-nums">{arr || '--:--'}</p>
            <p className="mt-1 ml-auto max-w-[100px] truncate text-xs text-white/70">{to || 'Arrive'}</p>
          </div>
        </div>
      </div>
      <div className="relative">
        <div className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-sand-100 ring-1 ring-sand-200" />
        <div className="absolute -top-2.5 -right-2.5 size-5 rounded-full bg-sand-100 ring-1 ring-sand-200" />
        <div className="mx-4 border-t border-dashed border-sand-300" />
      </div>
      <div className="flex items-end justify-between gap-3 px-4 pt-3 pb-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs text-ink-500">
            <Clock className="size-3.5" /> {day(option.startAt ?? item.startDate) || 'Date open'}
          </p>
          {option.details.Baggage && <p className="mt-0.5 truncate text-[11px] text-ink-400">{option.details.Baggage}</p>}
          {option.details.Aircraft && <p className="mt-0.5 truncate text-[11px] text-ink-400">{option.details.Aircraft}</p>}
          {ref && <p className="mt-1 inline-block rounded-md bg-ocean-50 px-2 py-0.5 font-mono text-[11px] text-ocean-700">{ref}</p>}
        </div>
        <PriceLine option={option} trip={trip} total={total} />
      </div>
      <div className="flex items-center gap-1.5 border-t border-sand-200 px-4 py-2.5">
        {rec && <RecommendedBadge rec={rec} />}
        <StatusPill option={option} />
        <DealBadge deals={option.deals} />
        <SourceBadge option={option} compact />
        <div className="ml-auto">
          <PackageToggle option={option} />
        </div>
      </div>
    </div>
  )
}

export function ActivityCard({ option, item, trip, onOpen }: { option: TripOption; item: Item; trip: Trip; onOpen: () => void }) {
  const total = optionTotal(option, trip)
  const when = [day(option.startAt ?? item.startDate), time(option.startAt)].filter(Boolean).join(' · ')
  const dur = duration(option)
  const rec = useRecommendation(option.id)
  return (
    <div onClick={onOpen} className={cn(shell(option, !!rec), 'w-[250px] shrink-0')}>
      <Hero option={option} kind="activity" className="h-28">
        <div className="absolute top-3 left-3">
          <StatusBadge option={option} />
        </div>
        <div className="absolute top-3 right-3">
          <ChooseStar option={option} />
        </div>
        {rec && (
          <div className="absolute right-3 bottom-3">
            <RecommendedBadge rec={rec} />
          </div>
        )}
        {when && <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-ink-900 shadow-card">{when}</span>}
      </Hero>
      <div className="p-3.5">
        <h3 className="line-clamp-2 font-display text-[15.5px] leading-snug font-bold text-ink-900">
          <CardTitle onOpen={onOpen}>{option.title}</CardTitle>
        </h3>
        <p className="mt-1 flex items-center gap-2 text-xs text-ink-500">
          {dur && (
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> {dur}
            </span>
          )}
          {option.rating != null && (
            <span className="flex items-center gap-1">
              <Star className="size-3.5 fill-sun-400 text-sun-400" /> {option.rating.toFixed(1)}
            </span>
          )}
          {option.location && <span className="truncate">{option.location}</span>}
        </p>
        <div className="mt-2.5 flex items-end justify-between gap-2">
          <PriceLine option={option} trip={trip} total={total} />
          <DealBadge deals={option.deals} />
        </div>
      </div>
    </div>
  )
}

export function RichOptionCard(props: { option: TripOption; item: Item; trip: Trip; onOpen: () => void }) {
  if (props.item.kind === 'stay') return <StayCard {...props} />
  if (props.item.kind === 'transport') return <TransportCard {...props} />
  return <ActivityCard {...props} />
}
