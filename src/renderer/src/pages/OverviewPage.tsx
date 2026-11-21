import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Circle, Pencil, Plus, Scale, Sparkles } from 'lucide-react'
import { findPrompt, formatMoney, KINDS, optionTotal } from '@shared/domain'
import type { StepKind } from '@shared/package'
import type { Item, ItemKind } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { ItemDialog } from '@/components/ItemDialog'
import { KIND_STYLE, KindIcon } from '@/components/kind'
import { OptionCard } from '@/components/OptionCard'
import { NextStep } from '@/components/NextStep'
import { RouteSummary } from '@/components/RouteSummary'
import { Button, Card } from '@/components/ui'
import { useMode } from '@/lib/settings'

const STATUS_RANK = { booked: 0, shortlist: 1, idea: 2, rejected: 3 }

/** What the guided banner asks the assistant to do for each step, in AI-enabled classic mode. */
const STEP_ASK: Record<StepKind, string> = {
  transport: 'Find ways to get to and from the destination for this trip.',
  stay: 'Find stays for every place we sleep on this trip.',
  activity: 'Suggest things to do for this trip.',
  prepare: 'Generate a prepare checklist for this trip.'
}

export default function OverviewPage() {
  const { trip, items, options } = useTrip()
  const { askAssistant, newOption, editOption } = useUi()
  const { ai } = useMode()
  const navigate = useNavigate()
  const [itemDialog, setItemDialog] = useState<{ item?: Item; kind?: ItemKind } | null>(null)
  if (!trip) return null

  const decided = items.filter((i) => options.some((o) => o.itemId === i.id && (o.selected || o.status === 'booked'))).length

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <Card className="flex items-center gap-6 overflow-hidden bg-gradient-to-r from-ink-900 to-ink-700 p-6 text-sand-50">
        <div className="flex-1">
          <p className="text-xs font-medium tracking-wider text-sand-300 uppercase">Package progress</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">
            {items.length === 0 ? 'Start by adding what you need' : `${decided} of ${items.length} needs decided`}
          </h2>
          <div className="mt-3 flex gap-1">
            {items.map((i) => {
              const done = options.some((o) => o.itemId === i.id && (o.selected || o.status === 'booked'))
              return <span key={i.id} className={`h-1.5 flex-1 rounded-full ${done ? 'bg-ocean-200' : 'bg-white/15'}`} />
            })}
          </div>
        </div>
        {ai && (
          <Button
            variant="accent"
            size="lg"
            onClick={() => askAssistant('Build the best overall package for this trip.')}
          >
            <Sparkles /> Build package with AI
          </Button>
        )}
      </Card>

      <NextStep
        ai={ai}
        onGo={(kind) =>
          kind === 'prepare'
            ? navigate('prepare')
            : document.getElementById(`sec-${kind}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
        onAdd={(kind) => kind !== 'prepare' && setItemDialog({ kind })}
        onAiAdd={(kind) => askAssistant(STEP_ASK[kind])}
      />

      <RouteSummary />


      {KINDS.map(({ key, plural }) => {
        const kindItems = items.filter((i) => i.kind === key)
        const { icon: Icon } = KIND_STYLE[key]
        return (
          <section key={key} id={`sec-${key}`} className="mt-9">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
                <Icon className="size-5 text-ink-400" /> {plural}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setItemDialog({ kind: key })}>
                <Plus /> Add {key === 'activity' ? 'activity' : key}
              </Button>
            </div>

            {kindItems.length === 0 && (
              <button
                onClick={() => setItemDialog({ kind: key })}
                className="w-full rounded-2xl border border-dashed border-sand-300 px-6 py-6 text-sm text-ink-400 transition hover:border-ocean-200 hover:bg-ocean-50/40 hover:text-ocean-700"
              >
                Nothing here yet — add a {key === 'transport' ? 'flight, train or transfer' : key === 'stay' ? 'hotel, villa or homestay' : 'tour, experience or restaurant'}
              </button>
            )}

            <div className="space-y-3">
              {kindItems.map((item) => {
                const itemOptions = options
                  .filter((o) => o.itemId === item.id && o.status !== 'rejected')
                  .sort((a, b) => Number(b.selected) - Number(a.selected) || STATUS_RANK[a.status] - STATUS_RANK[b.status])
                const chosen = itemOptions.find((o) => o.selected || o.status === 'booked')
                const shortlisted = itemOptions.filter((o) => o.status === 'shortlist').length
                return (
                  <Card key={item.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <KindIcon kind={item.kind} className="size-9 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="truncate font-semibold text-ink-900">{item.title}</h4>
                          <button className="text-ink-300 hover:text-ink-700" onClick={() => setItemDialog({ item })} aria-label="Edit need">
                            <Pencil className="size-3.5" />
                          </button>
                        </div>
                        <p className="mt-0.5 flex items-center gap-3 text-xs text-ink-500">
                          <span>
                            {itemOptions.length} option{itemOptions.length === 1 ? '' : 's'} · {shortlisted} shortlisted
                          </span>
                          {chosen ? (
                            <span className="flex items-center gap-1 font-medium text-ocean-700">
                              <CheckCircle2 className="size-3.5" /> {chosen.title} · {formatMoney(optionTotal(chosen, trip), chosen.currency)}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-ink-400">
                              <Circle className="size-3.5" /> Not decided
                            </span>
                          )}
                        </p>
                        {item.requirements && <p className="mt-1.5 line-clamp-2 text-sm text-ink-500">{item.requirements}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {ai && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              askAssistant(findPrompt(item))
                            }
                          >
                            <Sparkles /> Find options
                          </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => newOption({ itemId: item.id })}>
                          <Plus /> Add
                        </Button>
                        {itemOptions.length > 1 && (
                          <Link to={`compare?item=${item.id}`}>
                            <Button variant="subtle" size="sm">
                              <Scale /> Compare
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                    {itemOptions.length > 0 && (
                      <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        {itemOptions.slice(0, 4).map((o) => (
                          <OptionCard key={o.id} option={o} trip={trip} compact onOpen={() => editOption(o.id)} />
                        ))}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </section>
        )
      })}

      <ItemDialog
        open={!!itemDialog}
        onOpenChange={(o) => !o && setItemDialog(null)}
        tripId={trip.id}
        item={itemDialog?.item}
        defaultKind={itemDialog?.kind}
      />
    </div>
  )
}
