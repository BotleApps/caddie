import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Crown, Pencil, PenLine, Scale, Sparkles } from 'lucide-react'
import { findPrompt, formatMoney, nightsBetween, optionTotal, scoreOptions } from '@shared/domain'
import { formatDay } from '@shared/itinerary'
import { sortItemsChrono } from '@shared/package'
import { chosenOption } from '@shared/route'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { ItemDialog } from '@/components/ItemDialog'
import { KIND_STYLE, KindIcon } from '@/components/kind'
import { OptionActions } from '@/components/OptionActions'
import { useRecommendations } from '@/components/Recommended'
import { RichOptionCard } from '@/components/RichCards'
import { Button, Segmented, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

type Filter = 'active' | 'shortlist' | 'chosen' | 'passed'
type Sort = 'recommended' | 'price' | 'rating' | 'date'

/** Everything about one need in one place: all its options, to shortlist, compare, choose and finalize. */
export default function NeedPage() {
  const { itemId } = useParams<{ itemId: string }>()
  const { trip, items, options } = useTrip()
  const { editOption, newOption, askAssistant } = useUi()
  const { ai } = useMode()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('active')
  const [sort, setSort] = useState<Sort>('recommended')
  const [editing, setEditing] = useState(false)

  const item = items.find((i) => i.id === itemId)
  const mine = useMemo(() => options.filter((o) => o.itemId === itemId), [options, itemId])
  const recs = useRecommendations()
  const scores = useMemo(() => (trip ? scoreOptions(mine.filter((o) => o.status !== 'rejected'), trip) : new Map()), [mine, trip])
  const siblings = useMemo(() => (trip && item ? sortItemsChrono(items.filter((i) => i.kind === item.kind), options, trip, items) : []), [items, options, trip, item])

  if (!trip) return null
  if (!item)
    return (
      <div className="px-10 py-16 text-center text-ink-500">
        This need no longer exists.{' '}
        <Link to={`/trip/${trip.id}`} className="font-medium text-ink-900 underline">
          Back to the trip
        </Link>
      </div>
    )

  const stop = trip.stops.find((s) => s.id === item.stopId)
  const counts = {
    active: mine.filter((o) => o.status !== 'rejected').length,
    shortlist: mine.filter((o) => o.status === 'shortlist' || o.status === 'booked').length,
    chosen: mine.filter((o) => o.selected || o.status === 'booked').length,
    passed: mine.filter((o) => o.status === 'rejected').length
  }
  const shown = mine
    .filter((o) => (filter === 'active' ? o.status !== 'rejected' : filter === 'shortlist' ? o.status === 'shortlist' || o.status === 'booked' : filter === 'chosen' ? o.selected || o.status === 'booked' : o.status === 'rejected'))
    .sort((a, b) => {
      if (sort === 'price') return (optionTotal(a, trip) ?? Infinity) - (optionTotal(b, trip) ?? Infinity)
      if (sort === 'rating') return (b.rating ?? -1) - (a.rating ?? -1)
      if (sort === 'date') return (a.startAt ?? '9999').localeCompare(b.startAt ?? '9999')
      return (recs.get(a.id)?.rank ?? 9) - (recs.get(b.id)?.rank ?? 9) || (scores.get(b.id)?.overall ?? -1) - (scores.get(a.id)?.overall ?? -1)
    })
  const best = [...mine].filter((o) => o.status !== 'rejected').sort((a, b) => (scores.get(b.id)?.overall ?? -1) - (scores.get(a.id)?.overall ?? -1))[0]
  const pick = chosenOption(options, item.id)
  const nights = item.kind === 'stay' ? (pick ? nightsBetween(pick.startAt ?? item.startDate, pick.endAt ?? item.endDate) : nightsBetween(item.startDate, item.endDate)) : null
  const subtitle = [
    item.kind === 'transport' && (item.from || item.to) ? `${item.from || '?'} \u2192 ${item.to || '?'}` : '',
    stop?.name ?? '',
    item.startDate ? formatDay(item.startDate) + (item.kind === 'stay' && item.endDate ? ` \u2192 ${formatDay(item.endDate)}` : '') : '',
    nights != null ? `${nights} night${nights === 1 ? '' : 's'}` : ''
  ]
    .filter(Boolean)
    .join(' \u00b7 ')
  const sameKind = siblings.filter((i) => options.some((o) => o.itemId === i.id && o.status !== 'rejected'))
  const plural = KIND_STYLE[item.kind].label

  return (
    <div className="@container">
    <div className="mx-auto max-w-6xl px-5 py-6 @2xl:px-10 @2xl:py-8">
      <button onClick={() => navigate(`/trip/${trip.id}`)} className="flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-ink-900">
        <ArrowLeft className="size-4" /> Trip
      </button>

      {siblings.length > 1 && (
        <nav className="mt-4 flex flex-wrap items-center gap-1.5" aria-label={`${plural} needs`}>
          {siblings.map((s) => (
            <Link
              key={s.id}
              to={`/trip/${trip.id}/need/${s.id}`}
              className={cn('rounded-full px-3 py-1 text-[13px] font-medium transition', s.id === item.id ? 'bg-ink-900 text-white' : 'bg-sand-100 text-ink-700 hover:bg-sand-200')}
            >
              {s.title}
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-5 flex items-start gap-4">
        <KindIcon kind={item.kind} className="size-11 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[32px] leading-tight font-bold tracking-tight text-ink-900">{item.title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
          {item.requirements && <p className="mt-2 max-w-2xl text-sm text-ink-600">{item.requirements}</p>}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Pencil /> Edit
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl bg-sand-100 px-4 py-3 text-sm">
        {pick ? (
          <span className="flex items-center gap-2 font-medium text-ocean-700">
            {pick.status === 'booked' ? 'Booked' : 'Chosen'}: <span className="text-ink-900">{pick.title}</span> · {formatMoney(optionTotal(pick, trip), pick.currency)}
          </span>
        ) : (
          <span className="font-medium text-coral-600">Nothing chosen yet</span>
        )}
        <span className="text-ink-400">·</span>
        <span className="text-ink-500">
          {counts.active} option{counts.active === 1 ? '' : 's'}, {counts.shortlist} shortlisted
          {counts.passed > 0 && `, ${counts.passed} passed`}
        </span>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: `All ${counts.active}` },
            { value: 'shortlist', label: `Shortlisted ${counts.shortlist}` },
            { value: 'chosen', label: `Chosen ${counts.chosen}` },
            { value: 'passed', label: `Passed ${counts.passed}` }
          ]}
        />
        <Select className="w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort options">
          <option value="recommended">Recommended first</option>
          <option value="price">Lowest price</option>
          <option value="rating">Highest rating</option>
          <option value="date">Earliest</option>
        </Select>
        <div className="ml-auto flex flex-wrap gap-2">
          {counts.active > 1 && (
            <Link to={`/trip/${trip.id}/compare?item=${item.id}`}>
              <Button variant="outline" size="sm">
                <Scale /> Compare these
              </Button>
            </Link>
          )}
          {sameKind.length > 1 && (
            <Link to={`/trip/${trip.id}/compare?kind=${item.kind}`}>
              <Button variant="outline" size="sm">
                <Scale /> Compare all {plural.toLowerCase()}
              </Button>
            </Link>
          )}
          {ai && (
            <Button variant="primary" size="sm" onClick={() => askAssistant(findPrompt(item, counts.active > 0))}>
              <Sparkles /> {counts.active > 0 ? 'Find more with AI' : 'Find with AI'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => newOption({ itemId: item.id })}>
            <PenLine /> Add your own
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-sand-300 px-8 py-14 text-center text-ink-500">
          {mine.length === 0 ? 'No options yet. Let the assistant research some, or add one yourself.' : 'Nothing in this view.'}
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-8">
          {shown.map((o) => (
            <div key={o.id} className="w-fit max-w-full">
              <div className="mb-2 flex min-h-6 items-center gap-2">
                {best?.id === o.id && counts.active > 1 && (
                  <span className="flex items-center gap-1 rounded-full bg-sun-100 px-2 py-0.5 text-[11px] font-semibold text-sun-600">
                    <Crown className="size-3" /> Best match
                  </span>
                )}
                {scores.get(o.id)?.overall != null && <span className="text-[11px] font-medium text-ink-400">Score {scores.get(o.id)!.overall!.toFixed(1)} / 10</span>}
              </div>
              <RichOptionCard option={o} item={item} trip={trip} onOpen={() => editOption(o.id)} />
              <OptionActions option={o} className="mt-3" />
            </div>
          ))}
        </div>
      )}

      <ItemDialog open={editing} onOpenChange={setEditing} tripId={trip.id} item={item} />
    </div>
    </div>
  )
}
