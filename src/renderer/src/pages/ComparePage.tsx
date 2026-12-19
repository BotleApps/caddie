import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Car, Check, ChevronDown, Crown, ExternalLink, Pencil, Plus, Sparkles, Star } from 'lucide-react'
import { CRITERIA, findPrompt, formatMoney, KINDS, optionTotal, PRICE_UNITS, scoreOptions, STATUSES, travellerCount } from '@shared/domain'
import type { CriterionKey, ItemKind, OptionStatus, ScoreWeights, TripOption } from '@shared/types'
import { sortItemsChrono } from '@shared/package'
import { useTrip, useUi } from '@/lib/store'
import { togglePackage, updateStatus } from '@/lib/actions'
import { useMode } from '@/lib/settings'
import { RecommendedBadge, useRecommendations } from '@/components/Recommended'
import { KIND_STYLE, KindIcon, Rating, ScoreRing } from '@/components/kind'
import { Badge, Button, Card, Segmented, Slider, Tip } from '@/components/ui'
import { cn } from '@/lib/utils'

function StatusMenu({ value, onChange }: { value: OptionStatus; onChange: (status: OptionStatus) => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="sm" className="h-8 min-w-0 flex-1 justify-between px-2.5 text-xs font-medium">
          <span className="truncate">{STATUSES.find((s) => s.key === value)?.label}</span>
          <ChevronDown className="size-3.5 text-ink-400" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          className="z-50 min-w-40 rounded-xl border border-sand-200 bg-sand-50 p-1 shadow-lift animate-pop-in"
        >
          {STATUSES.map((s) => (
            <DropdownMenu.Item
              key={s.key}
              onSelect={() => onChange(s.key)}
              className="flex cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-ink-800 outline-none data-[highlighted]:bg-sand-200/70"
            >
              <Check className={cn('size-3.5 text-ocean-600', s.key !== value && 'invisible')} />
              {s.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

type Scope = 'shortlist' | 'active' | 'all'

interface Row {
  label: string
  hint?: string
  render: (o: TripOption) => ReactNode
  value?: (o: TripOption) => number | null
  better?: 'high' | 'low'
}

/** "20 Dec, 14:00" from an ISO date or datetime, read as local time. */
const when = (v: string): string =>
  new Date(v.length <= 10 ? `${v}T00:00:00` : v).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(v.length > 10 ? { hour: '2-digit', minute: '2-digit' } : {})
  })

export default function ComparePage() {
  const { trip, items, options } = useTrip()
  const { editOption, newOption, askAssistant } = useUi()
  const { ai } = useMode()
  const [params, setParams] = useSearchParams()
  const [scope, setScope] = useState<Scope>('active')
  const recs = useRecommendations()
  const [weights, setWeights] = useState<ScoreWeights | null>(null)

  const itemsWithOptions = items.filter((i) => options.some((o) => o.itemId === i.id))
  const kindParam = params.get('kind')
  const crossKind = KINDS.find((k) => k.key === kindParam)?.key as ItemKind | undefined
  const crossLabel = KINDS.find((k) => k.key === crossKind)?.plural ?? ''
  const itemId = params.get('item') ?? itemsWithOptions[0]?.id ?? items[0]?.id
  const item = crossKind ? undefined : items.find((i) => i.id === itemId)

  useEffect(() => {
    if (trip) setWeights(trip.weights)
  }, [trip])

  const columns = useMemo(() => {
    const keep = (o: TripOption): boolean => (scope === 'shortlist' ? o.status === 'shortlist' || o.status === 'booked' : scope === 'active' ? o.status !== 'rejected' : true)
    if (crossKind) {
      if (!trip) return []
      const order = new Map(sortItemsChrono(items.filter((i) => i.kind === crossKind), options, trip, items).map((i, n) => [i.id, n]))
      return options.filter((o) => order.has(o.itemId) && keep(o)).sort((a, b) => order.get(a.itemId)! - order.get(b.itemId)!)
    }
    return options.filter((o) => o.itemId === itemId && keep(o))
  }, [options, items, trip, itemId, crossKind, scope])

  if (!trip || !weights) return null
  const groups = new Map<string, TripOption[]>()
  for (const o of columns) groups.set(o.itemId, [...(groups.get(o.itemId) ?? []), o])
  const scores: ReturnType<typeof scoreOptions> = new Map()
  for (const g of groups.values()) scoreOptions(g, { ...trip, weights }).forEach((v, k) => scores.set(k, v))
  const totals = new Map(columns.map((o) => [o.id, optionTotal(o, trip)]))
  const isTransfer = (o: TripOption): boolean => !!items.find((i) => i.id === o.itemId)?.transfer
  const hasTransfers = columns.some(isTransfer)

  const setScore = (o: TripOption, key: CriterionKey, v: number): void =>
    void window.api.options.update(o.id, { scores: { [key]: Math.max(0, Math.min(10, v)) } })

  const rows: Row[] = [
    {
      label: 'Assistant',
      hint: 'Its pick and why',
      render: (o) => {
        const rec = recs.get(o.id)
        return rec ? (
          <div className="space-y-1.5">
            <RecommendedBadge rec={rec} />
            {rec.reason && <p className="text-xs leading-relaxed text-ink-700">{rec.reason}</p>}
          </div>
        ) : (
          <span className="text-ink-400">—</span>
        )
      }
    },
    {
      label: 'Overall',
      hint: 'Weighted by your priorities',
      value: (o) => scores.get(o.id)?.overall ?? null,
      better: 'high',
      render: (o) => <ScoreRing value={scores.get(o.id)?.overall ?? null} size={44} />
    },
    {
      label: 'Trip total',
      hint: `${travellerCount(trip)} travellers`,
      value: (o) => totals.get(o.id) ?? null,
      better: 'low',
      render: (o) => <span className="text-base font-semibold tabular-nums">{formatMoney(totals.get(o.id), o.currency)}</span>
    },
    {
      label: 'Price',
      render: (o) =>
        o.price == null ? (
          <span className="text-ink-400">—</span>
        ) : (
          <span className="tabular-nums">
            {formatMoney(o.price, o.currency)}{' '}
            <span className="text-ink-400">{PRICE_UNITS.find((u) => u.key === o.priceUnit)?.label.toLowerCase()}</span>
          </span>
        )
    },
    {
      label: 'Rating',
      value: (o) => o.rating,
      better: 'high',
      render: (o) => <Rating value={o.rating} count={o.reviewCount} />
    },
    { label: 'Area', render: (o) => o.location || <span className="text-ink-400">—</span> },
    {
      label: 'Transfer cost',
      hint: 'Counts under travel',
      value: (o) => (isTransfer(o) ? (totals.get(o.id) ?? null) : null),
      better: 'low',
      render: (o) =>
        isTransfer(o) ? (
          <span className="font-semibold tabular-nums">{formatMoney(totals.get(o.id), o.currency)}</span>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    {
      label: 'When',
      render: (o) =>
        o.startAt || o.endAt ? (
          <span className="text-xs">
            {o.startAt && when(o.startAt)} {o.endAt && <>→ {when(o.endAt)}</>}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    ...CRITERIA.filter((c) => !c.auto).map<Row>((c) => ({
      label: c.label,
      hint: c.hint,
      value: (o) => o.scores[c.key] ?? null,
      better: 'high',
      render: (o) => (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={10}
            value={o.scores[c.key] ?? ''}
            placeholder="–"
            onChange={(e) => e.target.value !== '' && setScore(o, c.key, Number(e.target.value))}
            className="h-7 w-12 rounded-md border border-sand-300 bg-white text-center text-sm tabular-nums focus:border-ocean-500 focus:outline-none"
          />
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand-200">
            <span className="block h-full rounded-full bg-ocean-500/70" style={{ width: `${(o.scores[c.key] ?? 0) * 10}%` }} />
          </span>
        </div>
      )
    })),
    {
      label: 'Pros',
      render: (o) =>
        o.pros.length ? (
          <ul className="space-y-1 text-xs text-ink-700">
            {o.pros.map((p, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-ocean-600">+</span>
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    {
      label: 'Cons',
      render: (o) =>
        o.cons.length ? (
          <ul className="space-y-1 text-xs text-ink-700">
            {o.cons.map((p, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-coral-600">−</span>
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    {
      label: 'Offers',
      render: (o) =>
        o.deals.length ? (
          <ul className="space-y-1 text-xs text-ink-700">
            {o.deals.map((p, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-sun-600">%</span>
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    {
      label: 'Details',
      render: (o) =>
        Object.keys(o.details).length ? (
          <dl className="space-y-0.5 text-xs">
            {Object.entries(o.details).map(([k, v]) => (
              <div key={k}>
                <dt className="inline text-ink-400">{k}: </dt>
                <dd className="inline text-ink-700">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <span className="text-ink-400">—</span>
        )
    },
    { label: 'Notes', render: (o) => (o.notes ? <p className="text-xs whitespace-pre-wrap text-ink-700">{o.notes}</p> : <span className="text-ink-400">—</span>) }
  ]

  function bestIds(row: Row): Set<string> {
    const out = new Set<string>()
    if (!row.value || !row.better) return out
    // Highlights compare options within the same need; "best stay" only makes sense per place.
    for (const g of groups.values()) {
      if (g.length < 2) continue
      const vals = g.map((o) => [o.id, row.value!(o)] as const).filter((v): v is readonly [string, number] => v[1] != null)
      if (vals.length < 2) continue
      const target = row.better === 'high' ? Math.max(...vals.map((v) => v[1])) : Math.min(...vals.map((v) => v[1]))
      vals.filter((v) => v[1] === target).forEach((v) => out.add(v[0]))
    }
    return out
  }

  const overallBest = bestIds(rows.find((r) => r.label === 'Overall')!)
  const shownRows = rows.filter((r) => (r.label !== 'Assistant' || columns.some((o) => recs.has(o.id))) && (r.label !== 'Transfer cost' || hasTransfers) && (r.label !== 'Offers' || columns.some((o) => o.deals.length > 0)))
  const head = crossKind
    ? { kind: crossKind, title: `All ${crossLabel.toLowerCase()}, in order`, sub: `Across ${groups.size} need${groups.size === 1 ? '' : 's'}, side by side. Best match is picked within each need.` }
    : item
      ? { kind: item.kind, title: item.title, sub: item.requirements }
      : null

  return (
    <div className="@container h-full">
    <div className="flex h-full flex-col @3xl:flex-row">
      <aside aria-label="Needs to compare" className="max-h-56 w-full shrink-0 overflow-y-auto border-b border-sand-200 px-4 py-4 @3xl:max-h-none @3xl:w-64 @3xl:border-r @3xl:border-b-0 @3xl:py-6">
        <p className="px-2 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">Compare</p>
        {KINDS.map((k) => {
          const list = items.filter((i) => i.kind === k.key)
          if (!list.length) return null
          return (
            <div key={k.key} className="mt-4">
              <p className="flex items-center gap-1.5 px-2 text-xs font-medium text-ink-500">
                {(() => {
                  const Icon = KIND_STYLE[k.key].icon
                  return <Icon className="size-3.5" />
                })()}
                {k.plural}
              </p>
              <div className="mt-1 space-y-0.5">
                {list.filter((i) => options.some((o) => o.itemId === i.id && o.status !== 'rejected')).length > 1 && (
                  <button
                    onClick={() => setParams({ kind: k.key })}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium transition',
                      crossKind === k.key ? 'bg-ink-900 text-white shadow-card' : 'text-ocean-700 hover:bg-sand-200/60'
                    )}
                  >
                    <span className="truncate">Compare all {k.plural.toLowerCase()}</span>
                    <span className="text-xs opacity-60">{list.length}</span>
                  </button>
                )}
                {list.map((i) => {
                  const count = options.filter((o) => o.itemId === i.id && o.status !== 'rejected').length
                  return (
                    <button
                      key={i.id}
                      onClick={() => setParams({ item: i.id })}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition',
                        i.id === itemId && !crossKind ? 'bg-white font-medium text-ink-900 shadow-card' : 'text-ink-700 hover:bg-sand-200/60'
                      )}
                    >
                      <span className="truncate">{i.title}</span>
                      <span className="text-xs text-ink-400">{count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}

        <div className="mt-8 rounded-xl border border-sand-200 bg-sand-50 p-3">
          <p className="text-sm font-semibold">What matters most?</p>
          <p className="text-xs text-ink-400">Weights shape the overall score.</p>
          <div className="mt-3 space-y-3">
            {CRITERIA.map((c) => (
              <div key={c.key}>
                <div className="flex justify-between text-xs">
                  <span className="text-ink-700">{c.label}</span>
                  <span className="font-medium text-ink-500 tabular-nums">{weights[c.key]}</span>
                </div>
                <Slider
                  label={`${c.label} weight`}
                  max={5}
                  value={weights[c.key]}
                  onChange={(v) => setWeights({ ...weights, [c.key]: v })}
                  onCommit={(v) => void window.api.trips.update(trip.id, { weights: { ...weights, [c.key]: v } })}
                />
              </div>
            ))}
          </div>
        </div>
      </aside>

      <div className="min-h-0 min-w-0 flex-1 overflow-auto px-4 py-5 @3xl:px-8 @3xl:py-6">
        {!head ? (
          <div className="py-20 text-center text-ink-400">Add something to plan first.</div>
        ) : (
          <>
            <div className="mb-5 flex items-center gap-3">
              <KindIcon kind={head.kind} className="size-9 rounded-xl" />
              <div className="min-w-0">
                <h2 className="truncate font-display text-2xl font-semibold">{head.title}</h2>
                {head.sub && <p className="truncate text-sm text-ink-500">{head.sub}</p>}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <Segmented<Scope>
                  value={scope}
                  onChange={setScope}
                  options={[
                    { value: 'shortlist', label: 'Shortlist' },
                    { value: 'active', label: 'All active' },
                    { value: 'all', label: 'Incl. passed' }
                  ]}
                />
                {item && (
                  <Button variant="outline" size="sm" onClick={() => newOption({ itemId: item.id, status: 'shortlist' })}>
                    <Plus /> Add
                  </Button>
                )}
                {ai && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={columns.length < 2}
                    onClick={() =>
                      askAssistant(
                        item
                          ? `Compare the options for “${item.title}” and recommend one.`
                          : `Compare my shortlisted ${crossLabel.toLowerCase()} across all places and recommend the best choice for each, noting how they fit together.`
                      )
                    }
                  >
                    <Sparkles /> AI verdict
                  </Button>
                )}
              </div>
            </div>

            {columns.length === 0 ? (
              <Card className="py-16 text-center text-ink-500">
                No options in this view yet.
                {item && (
                  <div className="mt-4 flex justify-center gap-2">
                    <Button variant="outline" onClick={() => newOption({ itemId: item.id })}>
                      <Plus /> Add manually
                    </Button>
                    {ai && (
                      <Button variant="primary" onClick={() => askAssistant(findPrompt(item))}>
                        <Sparkles /> Let AI find options
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-sand-200 bg-sand-50 shadow-card">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 w-44 min-w-44 bg-sand-50">
                        <span className="sr-only">Compare</span>
                      </th>
                      {columns.map((o) => (
                        <th
                          key={o.id}
                          className={cn(
                            'w-64 min-w-64 border-l border-sand-200 px-4 pt-4 pb-3 text-left align-top font-normal',
                            o.selected && 'bg-ocean-50/60'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {crossKind && <p className="mb-1 truncate text-[11px] font-semibold text-ocean-700">{items.find((i) => i.id === o.itemId)?.title}</p>}
                              {isTransfer(o) && (
                                <Badge tone="ocean" className="mb-1.5">
                                  <Car /> Transfer
                                </Badge>
                              )}
                              {overallBest.has(o.id) && (
                                <Badge tone="sun" className="mb-1.5">
                                  <Crown /> Best match
                                </Badge>
                              )}
                              <p className="line-clamp-2 leading-snug font-semibold text-ink-900">{o.title}</p>
                              <p className="truncate text-xs text-ink-500">{o.provider || '\u00a0'}</p>
                            </div>
                            <div className="flex shrink-0">
                              {o.url && /^https?:\/\//.test(o.url) && (
                                <Tip content="Open link">
                                  <Button variant="ghost" size="icon-sm" onClick={() => window.open(o.url, '_blank')}>
                                    <ExternalLink />
                                  </Button>
                                </Tip>
                              )}
                              <Tip content="Edit">
                                <Button variant="ghost" size="icon-sm" onClick={() => editOption(o.id)}>
                                  <Pencil />
                                </Button>
                              </Tip>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center gap-1.5">
                            <StatusMenu value={o.status} onChange={(status) => updateStatus(o, status)} />
                            <Button
                              size="sm"
                              variant={o.selected ? 'primary' : 'outline'}
                              className="h-8 min-w-0 flex-1 px-2.5 text-xs"
                              onClick={() => togglePackage(o)}
                            >
                              <Star className={cn('size-3.5', o.selected && 'fill-current')} />
                              {o.selected ? 'In package' : 'Choose'}
                            </Button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shownRows.map((row) => {
                      const best = bestIds(row)
                      return (
                        <tr key={row.label} className="border-t border-sand-200">
                          <td className="sticky left-0 z-10 bg-sand-50 px-4 py-3 align-top">
                            <p className="text-xs font-semibold text-ink-700">{row.label}</p>
                            {row.hint && <p className="text-[11px] text-ink-400">{row.hint}</p>}
                          </td>
                          {columns.map((o) => (
                            <td
                              key={o.id}
                              className={cn(
                                'selectable border-l border-sand-200 px-4 py-3 align-top text-ink-800',
                                o.selected && 'bg-ocean-50/40',
                                best.has(o.id) && 'bg-sun-50'
                              )}
                            >
                              {row.render(o)}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
    </div>
  )
}
