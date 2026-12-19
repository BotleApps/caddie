import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Globe, MapPin, Pencil, Plus, Shirt, Sparkles, Tag, Trash2, X } from 'lucide-react'
import { CURRENCIES, formatMoney, KINDS, optionTotal, PRICE_UNITS, STATUSES } from '@shared/domain'
import type { Item, OptionInput, OptionStatus, PriceUnit, Trip, TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { toast } from '@/lib/toast'
import { useMode } from '@/lib/settings'
import { Badge, Button, Dialog, Field, Input, MarkPill, Segmented, Select, Slider, Textarea } from './ui'
import { Rating, SourceBadge } from './kind'
import { BookButton } from './RichCards'
import { BookingControl } from './BookingControl'
import { cn } from '@/lib/utils'

type Form = Omit<OptionInput, 'pros' | 'cons' | 'deals' | 'details' | 'imageUrl' | 'imageUrls'> & {
  pros: string
  cons: string
  deals: string
  details: [string, string][]
  imageUrls: string
}

const toLines = (v?: string[]): string => (v ?? []).join('\n')
const fromLines = (v: string): string[] => v.split('\n').map((s) => s.trim()).filter(Boolean)
const num = (v: string): number | null => (v.trim() === '' || Number.isNaN(Number(v)) ? null : Number(v))

function dateValue(v: string | null | undefined, withTime: boolean): string {
  if (!v) return ''
  if (!withTime) return v.slice(0, 10)
  return v.length <= 10 ? `${v}T00:00` : v.slice(0, 16)
}

function toForm(o: Partial<TripOption>): Form {
  return {
    itemId: o.itemId ?? '',
    title: o.title ?? '',
    provider: o.provider ?? '',
    url: o.url ?? '',
    price: o.price ?? null,
    currency: o.currency,
    priceUnit: o.priceUnit ?? 'total',
    mode: o.mode ?? null,
    imageUrls: toLines(o.imageUrls),
    rating: o.rating ?? null,
    reviewCount: o.reviewCount ?? null,
    location: o.location ?? '',
    startAt: o.startAt ?? null,
    endAt: o.endAt ?? null,
    scores: { ...o.scores },
    status: o.status ?? 'idea',
    notes: o.notes ?? '',
    pros: toLines(o.pros),
    cons: toLines(o.cons),
    deals: toLines(o.deals),
    prepare: o.prepare ?? '',
    highlight: o.highlight ?? '',
    details: Object.entries(o.details ?? {})
  }
}

const FIELD_LABELS: Record<string, string> = {
  title: 'name',
  provider: 'provider',
  url: 'link',
  price: 'price',
  currency: 'currency',
  priceUnit: 'price unit',
  rating: 'rating',
  reviewCount: 'reviews',
  location: 'location',
  mode: 'mode',
  imageUrls: 'photos',
  startAt: 'start',
  endAt: 'end',
  pros: 'pros',
  cons: 'cons',
  deals: 'deals',
  notes: 'notes',
  details: 'details',
  scores: 'scores',
  prepare: 'prepare',
  highlight: 'highlight'
}

function when(v?: string | null): string {
  if (!v) return ''
  const d = new Date(v.length <= 10 ? `${v}T00:00:00` : v)
  if (Number.isNaN(d.getTime())) return v
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return v.length > 10 ? `${day}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : day
}

function Row({ label, mark, className, children }: { label: string; mark?: 'edited'; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-ink-400 uppercase">
        {label}
        {mark && <MarkPill mark={mark} />}
      </dt>
      <dd className="mt-0.5 text-sm text-ink-900">{children}</dd>
    </div>
  )
}

const shift = (i: number, d: number, n: number): number => (i + d + n) % n

/** Photo strip with a full-screen viewer; broken images are skipped. */
function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const [active, setActive] = useState(0)
  const [broken, setBroken] = useState<string[]>([])
  const [full, setFull] = useState<number | null>(null)
  const shown = photos.filter((p) => !broken.includes(p))
  const count = shown.length
  const fail = (p: string) => setBroken((b) => [...b, p])

  useEffect(() => {
    if (full == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(null)
      else if (e.key === 'ArrowRight') setFull((f) => (f == null ? f : shift(f, 1, count)))
      else if (e.key === 'ArrowLeft') setFull((f) => (f == null ? f : shift(f, -1, count)))
      else return
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [full, count])

  if (!count) return null
  const index = Math.min(active, count - 1)
  const current = shown[index]
  const viewing = full == null ? null : Math.min(full, count - 1)
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setFull(index)} aria-label="View photos full screen" className="block w-full cursor-zoom-in">
        <img src={current} alt={title} referrerPolicy="no-referrer" className="h-40 w-full rounded-xl object-cover" onError={() => fail(current)} />
      </button>
      {count > 1 && (
        <div className="flex gap-1.5 overflow-x-auto">
          {shown.map((p, i) => (
            <button key={p} type="button" onClick={() => setActive(i)} className={cn('h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2', i === index ? 'border-ocean-500' : 'border-transparent opacity-70 hover:opacity-100')}>
              <img src={p} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => fail(p)} />
            </button>
          ))}
        </div>
      )}
      {/* A nested dialog, so focus moves into the viewer and Tab reaches its buttons. */}
      <DialogPrimitive.Root open={viewing != null} onOpenChange={(o) => !o && setFull(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setFull(null)}
            className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-6 animate-fade-in"
          >
            <DialogPrimitive.Title className="sr-only">{title} photos</DialogPrimitive.Title>
            {viewing != null && (
              <>
            <img
              src={shown[viewing]}
              alt={title}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              onError={() => fail(shown[viewing])}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            <button type="button" aria-label="Close" onClick={() => setFull(null)} className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
              <X className="size-5" />
            </button>
            {count > 1 && (
              <>
                <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); setFull((f) => (f == null ? f : shift(f, -1, count))) }} className="absolute left-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
                  <ChevronLeft className="size-6" />
                </button>
                <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); setFull((f) => (f == null ? f : shift(f, 1, count))) }} className="absolute right-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
                  <ChevronRight className="size-6" />
                </button>
                <p className="absolute bottom-4 text-sm text-white/80 tabular-nums">
                  {viewing + 1} / {count}
                </p>
              </>
            )}
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  )
}

/** Read-only view: the few facts that matter, with the rest behind "more". */
function DetailView({ option: o, item, trip, more, onToggleMore }: { option: TripOption; item?: Item; trip: Trip; more: boolean; onToggleMore: () => void }) {
  const total = optionTotal(o, trip)
  const edited = (...keys: string[]): 'edited' | undefined => (keys.some((k) => o.edited.includes(k)) ? 'edited' : undefined)
  const unit = PRICE_UNITS.find((u) => u.key === o.priceUnit)?.label.toLowerCase()
  const stay = item?.kind === 'stay'
  const status = STATUSES.find((s) => s.key === o.status)
  const scores = (['location', 'comfort', 'flexibility'] as const).filter((k) => o.scores[k] != null)
  const details = Object.entries(o.details)
  const changed = o.edited.map((k) => FIELD_LABELS[k] ?? k)
  const hasMore = !!(o.url || o.cons.length || scores.length || details.length || o.notes)

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceBadge option={o} />
          {o.source === 'ai' && o.edited.length > 0 && (
            <Badge tone="sun">
              <Pencil /> Edited by you
            </Badge>
          )}
          {status && <Badge tone={o.status === 'booked' ? 'ocean' : 'neutral'}>{status.label}</Badge>}
        </div>
        {o.source === 'ai' && (
          <p className="text-xs text-ink-500">{changed.length ? `You changed: ${changed.join(', ')}.` : 'Exactly as the assistant suggested it.'}</p>
        )}
      </div>

      <Gallery photos={o.imageUrls} title={o.title} />

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
        <Row label="Total" mark={edited('price', 'priceUnit', 'currency')}>
          <span className="font-display text-xl font-bold tabular-nums">{formatMoney(total, o.currency)}</span>
          {o.price != null && o.priceUnit !== 'total' && (
            <span className="block text-xs text-ink-500">
              {formatMoney(o.price, o.currency)} {unit}
            </span>
          )}
        </Row>
        <Row label="Rating" mark={edited('rating', 'reviewCount')}>
          <Rating value={o.rating} count={o.reviewCount} className="text-sm" />
        </Row>
        <Row label="Provider" mark={edited('provider', 'mode')}>
          {o.provider || <span className="text-ink-400">—</span>}
          {o.mode && <span className="ml-1.5 text-xs text-ink-500 capitalize">{o.mode}</span>}
        </Row>
        <Row label="Location" mark={edited('location')} className="sm:col-span-1">
          {o.location ? (
            <span className="flex items-start gap-1">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-ink-400" />
              {o.location}
            </span>
          ) : (
            <span className="text-ink-400">—</span>
          )}
        </Row>
        <Row label={stay ? 'Check-in' : 'Starts'} mark={edited('startAt')}>
          {when(o.startAt) || <span className="text-ink-400">—</span>}
        </Row>
        <Row label={stay ? 'Check-out' : 'Ends'} mark={edited('endAt')}>
          {when(o.endAt) || <span className="text-ink-400">—</span>}
        </Row>
      </dl>

      {o.highlight && (
        <div className="flex items-start gap-2.5 rounded-xl bg-coral-50 px-3.5 py-2.5 ring-1 ring-coral-100">
          <Shirt className="mt-0.5 size-4 shrink-0 text-coral-600" />
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-coral-600 uppercase">Before you go {edited('highlight') && <MarkPill mark="edited" />}</p>
            <p className="mt-0.5 text-sm font-medium text-ink-900">{o.highlight}</p>
          </div>
        </div>
      )}

      {o.pros.length > 0 && (
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-ink-400 uppercase">Key highlights {edited('pros') && <MarkPill mark="edited" />}</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {o.pros.map((p, i) => (
              <li key={i} className="rounded-full bg-ocean-50 px-2.5 py-1 text-xs text-ocean-700">
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}

      {o.deals.length > 0 && (
        <div className="rounded-xl bg-sun-50 px-3.5 py-2.5 ring-1 ring-sun-100">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-sun-600 uppercase">
            <Tag className="size-3" /> Offers & deals {edited('deals') && <MarkPill mark="edited" />}
          </p>
          <ul className="mt-1.5 space-y-1 text-sm text-ink-800">
            {o.deals.map((d, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-sun-600">•</span>
                {d}
              </li>
            ))}
          </ul>
        </div>
      )}

      {o.recommendReason && (
        <div className="rounded-xl bg-sun-50 px-3.5 py-2.5 text-sm text-ink-800 ring-1 ring-sun-100">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-sun-600 uppercase">
            <Sparkles className="size-3" /> Why the assistant recommends it
          </p>
          <p className="mt-1">{o.recommendReason}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <BookButton option={o} />
        <BookingControl option={o} className="min-w-0 flex-1" />
      </div>

      {o.prepare && (
        <div>
          <p className="text-[11px] font-medium tracking-wide text-ink-400 uppercase">What to prepare</p>
          <ul className="mt-1 space-y-1 text-sm text-ink-800">
            {o.prepare
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="text-ocean-600">•</span>
                  {l}
                </li>
              ))}
          </ul>
        </div>
      )}

      <button type="button" onClick={onToggleMore} aria-expanded={more} className="flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-ink-900">
        <ChevronDown className={`size-4 transition ${more ? 'rotate-180' : ''}`} />
        {more ? 'Fewer details' : hasMore ? 'More details: cons, scores, notes, link' : 'More details'}
      </button>

      {more && (
        <div className="space-y-5 border-t border-sand-200 pt-5">
          {o.cons.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {o.cons.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-ink-400 uppercase">Cons {edited('cons') && <MarkPill mark="edited" />}</p>
                  <ul className="mt-1 space-y-1 text-sm text-ink-800">
                    {o.cons.map((c, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span className="text-coral-600">−</span>
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {scores.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-ink-400 uppercase">Scores {edited('scores') && <MarkPill mark="edited" />}</p>
              <div className="mt-1.5 grid grid-cols-3 gap-4">
                {scores.map((k) => (
                  <div key={k}>
                    <div className="flex justify-between text-xs text-ink-600 capitalize">
                      {k}
                      <span className="font-semibold text-ink-900 tabular-nums">{o.scores[k]}/10</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand-200">
                      <div className="h-full rounded-full bg-ocean-500/70" style={{ width: `${(o.scores[k] ?? 0) * 10}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {details.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {details.map(([k, v]) => (
                <Row key={k} label={k}>
                  {v}
                </Row>
              ))}
            </dl>
          )}

          {o.notes && (
            <Row label="Notes" mark={edited('notes')}>
              <span className="whitespace-pre-wrap">{o.notes}</span>
            </Row>
          )}

          {o.url && (
            <Row label="Link" mark={edited('url')}>
              <a href={o.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 break-all text-ocean-700 hover:underline">
                {o.url} <ExternalLink className="size-3 shrink-0" />
              </a>
            </Row>
          )}

          <p className="text-xs text-ink-400">
            {o.source === 'ai' ? 'Suggested by AI' : 'Added by you'} on {new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            {o.updatedAt !== o.createdAt && ` · last changed ${new Date(o.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
          </p>
        </div>
      )}
    </div>
  )
}

export function OptionDialog() {
  const { trip, items, options } = useTrip()
  // Always mounted, so subscribe only to what it uses rather than every UI-store change.
  const { editingOptionId, draft, editOption, newOption, askAssistant } = useUi(
    useShallow((s) => ({ editingOptionId: s.editingOptionId, draft: s.draft, editOption: s.editOption, newOption: s.newOption, askAssistant: s.askAssistant }))
  )
  const navigate = useNavigate()
  const { ai } = useMode()
  const [more, setMore] = useState(false)
  const [editing, setEditing] = useState(true)
  const [saving, setSaving] = useState(false)
  const existing = useMemo(() => options.find((o) => o.id === editingOptionId) ?? null, [options, editingOptionId])
  const open = !!existing || !!draft
  const [form, setForm] = useState<Form>(toForm({}))
  const base = useMemo(() => (existing ? toForm(existing) : null), [existing])

  useEffect(() => {
    setMore(false)
    setEditing(!existing)
    if (existing) setForm(toForm(existing))
    else if (draft)
      setForm(
        toForm({ itemId: draft.itemId ?? items[0]?.id, status: draft.status, currency: trip?.currency, title: draft.title, url: draft.url })
      )
  }, [editingOptionId, draft])

  if (!trip) return null
  const item = items.find((i) => i.id === form.itemId)
  const withTime = true
  const set = <K extends keyof Form>(key: K, value: Form[K]): void => setForm((f) => ({ ...f, [key]: value }))
  const close = (): void => {
    editOption(null)
    newOption(null)
  }

  const payload = (): OptionInput => ({
    ...form,
    itemId: form.itemId,
    title: form.title?.trim() || 'Untitled option',
    pros: fromLines(form.pros),
    cons: fromLines(form.cons),
    deals: fromLines(form.deals),
    imageUrls: fromLines(form.imageUrls),
    details: Object.fromEntries(form.details.filter(([k]) => k.trim()))
  })

  const preview = optionTotal({ ...(existing ?? ({} as TripOption)), ...payload() } as TripOption, trip)
  const showMore = more || (editing && !!existing)
  const differs = (k: keyof Form): boolean => !!base && JSON.stringify(form[k]) !== JSON.stringify(base[k])
  const unsaved = base ? (Object.keys(form) as (keyof Form)[]).filter(differs).length : 0
  const mark = (...keys: (keyof Form)[]): 'changed' | 'edited' | undefined =>
    keys.some(differs) ? 'changed' : keys.some((k) => existing?.edited.includes(k)) ? 'edited' : undefined

  function startEdit(): void {
    if (!existing) return
    setForm(toForm(existing))
    setEditing(true)
  }

  function cancelEdit(): void {
    if (!existing) return close()
    setForm(toForm(existing))
    setEditing(false)
  }

  async function save(): Promise<void> {
    if (!form.itemId || saving) return
    setSaving(true)
    try {
      await persist()
    } finally {
      setSaving(false)
    }
  }

  async function persist(): Promise<void> {
    if (existing) {
      const next = payload()
      for (const key of Object.keys(existing.details)) if (!(key in next.details!)) next.details![key] = ''
      await window.api.options.update(existing.id, next)
      toast.success('Option saved', { text: next.title })
      setEditing(false)
      return
    }
    await window.api.options.create({ ...payload(), source: 'manual' })
    toast.success('Option added', { text: payload().title })
    close()
  }

  async function remove(): Promise<void> {
    if (existing && confirm(`Delete “${existing.title}”?`)) {
      await window.api.options.remove(existing.id)
      toast.info('Option deleted', { text: existing.title })
      close()
    }
  }

  function askAi(): void {
    if (!existing) return
    askAssistant(`Fill in the missing details for “${existing.title}”.`)
    close()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && (!editing || unsaved === 0 || confirm('Discard your unsaved changes?')) && close()}
      title={existing ? (editing ? `Edit · ${existing.title}` : existing.title) : 'Add an option'}
      description={item ? `For ${item.title}` : undefined}
      className="w-[min(780px,94vw)]"
      footer={
        editing ? (
          <>
            {existing && unsaved > 0 && <span className="text-xs text-sun-600">{unsaved} unsaved change{unsaved === 1 ? '' : 's'}</span>}
            <div className="flex-1" />
            <Button variant="ghost" onClick={cancelEdit}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save} disabled={saving || !form.itemId || (!!existing && unsaved === 0)}>
              {existing ? 'Save changes' : 'Add option'}
            </Button>
          </>
        ) : (
          <>
            <Button variant="danger" onClick={remove}>
              <Trash2 /> Delete
            </Button>
            {ai && (
              <Button variant="outline" onClick={askAi}>
                <Sparkles /> Ask AI to fill details
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="ghost" onClick={close}>
              Close
            </Button>
            <Button variant="primary" onClick={startEdit}>
              <Pencil /> Edit
            </Button>
          </>
        )
      }
    >
      {existing && !editing ? (
        <DetailView option={existing} item={item} trip={trip} more={more} onToggleMore={() => setMore(!more)} />
      ) : (
      <div className="grid grid-cols-6 gap-x-4 gap-y-4">
        <Field label="For" className="col-span-3">
          <Select value={form.itemId} onChange={(e) => set('itemId', e.target.value)}>
            {KINDS.map((k) => (
              <optgroup key={k.key} label={k.plural}>
                {items
                  .filter((i) => i.kind === k.key)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <div className="col-span-3 flex flex-col gap-1.5">
          <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">Status</span>
          <Segmented<OptionStatus>
            value={form.status ?? 'idea'}
            onChange={(v) => set('status', v)}
            options={STATUSES.map((s) => ({ value: s.key, label: s.label }))}
          />
        </div>

        <Field label="Name" mark={mark('title')} className="col-span-4">
          <Input autoFocus={!existing} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. IndiGo 6E 512, The Postcard Moira, Grande Island snorkel tour" />
        </Field>
        <Field label="Provider" mark={mark('provider')} className="col-span-2">
          <Input value={form.provider} onChange={(e) => set('provider', e.target.value)} placeholder="Airline, site, operator" />
        </Field>

        {item?.kind === 'transport' && (
          <Field label="Mode" mark={mark('mode')} className="col-span-2">
            <Select value={form.mode ?? ''} onChange={(e) => set('mode', (e.target.value || null) as Form['mode'])}>
              <option value="">Not set</option>
              {(['flight', 'train', 'bus', 'car', 'ferry', 'other'] as const).map((m) => (
                <option key={m} value={m}>
                  {m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Link" mark={mark('url')} className={item?.kind === 'transport' ? 'col-span-4' : 'col-span-6'}>
          <div className="flex gap-2">
            <Input value={form.url} onChange={(e) => set('url', e.target.value)} placeholder="https://…" />
            {form.url && /^https?:\/\//.test(form.url) && (
              <>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    void window.api.browser.navigate(form.url!)
                    close()
                    navigate(`/trip/${trip.id}/browse`)
                  }}
                >
                  <Globe /> Research
                </Button>
                <Button variant="ghost" size="icon" type="button" aria-label="Open in default browser" onClick={() => window.open(form.url, '_blank')}>
                  <ExternalLink />
                </Button>
              </>
            )}
          </div>
        </Field>

        <Field label="Price" mark={mark('price')} className="col-span-2">
          <Input type="number" min={0} value={form.price ?? ''} onChange={(e) => set('price', num(e.target.value))} />
        </Field>
        <Field label="Unit" mark={mark('priceUnit')} className="col-span-2">
          <Select value={form.priceUnit} onChange={(e) => set('priceUnit', e.target.value as PriceUnit)}>
            {PRICE_UNITS.map((u) => (
              <option key={u.key} value={u.key}>
                {u.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency" mark={mark('currency')} className="col-span-2" hint={preview != null ? `Trip total ≈ ${formatMoney(preview, form.currency ?? trip.currency)}` : undefined}>
          <Select value={form.currency ?? trip.currency} onChange={(e) => set('currency', e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>

        {!existing && (
        <button
          type="button"
          onClick={() => setMore(!more)}
          className="col-span-6 flex items-center gap-1.5 text-left text-sm font-medium text-ink-500 transition hover:text-ink-900"
        >
          <ChevronDown className={`size-4 transition ${more ? 'rotate-180' : ''}`} />
          {more ? 'Fewer details' : 'More details: rating, dates, pros & cons, notes'}
        </button>
        )}

        {showMore && (
          <>
        <Field label="Rating (0–5)" mark={mark('rating')} className="col-span-2">
          <Input type="number" min={0} max={5} step={0.1} value={form.rating ?? ''} onChange={(e) => set('rating', num(e.target.value))} />
        </Field>
        <Field label="Reviews" mark={mark('reviewCount')} className="col-span-2">
          <Input type="number" min={0} value={form.reviewCount ?? ''} onChange={(e) => set('reviewCount', num(e.target.value))} />
        </Field>
        <Field label="Location" mark={mark('location')} className="col-span-2">
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Area / address" />
        </Field>

        <Field label={item?.kind === 'stay' ? 'Check-in' : 'Starts'} mark={mark('startAt')} className="col-span-3">
          <Input
            type={withTime ? 'datetime-local' : 'date'}
            value={dateValue(form.startAt, withTime)}
            onChange={(e) => set('startAt', e.target.value || null)}
          />
        </Field>
        <Field label={item?.kind === 'stay' ? 'Check-out' : 'Ends'} mark={mark('endAt')} className="col-span-3">
          <Input
            type={withTime ? 'datetime-local' : 'date'}
            value={dateValue(form.endAt, withTime)}
            onChange={(e) => set('endAt', e.target.value || null)}
          />
        </Field>

        <div className="col-span-6 grid grid-cols-3 gap-5 rounded-xl border border-sand-200 bg-white/60 p-4">
          {mark('scores') && (
            <div className="col-span-3 -mb-2">
              <MarkPill mark={mark('scores')!} />
            </div>
          )}
          {(['location', 'comfort', 'flexibility'] as const).map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                {key}
                <span className="text-sm font-semibold text-ink-900 normal-case">{form.scores?.[key] ?? '–'}/10</span>
              </div>
              <Slider label={`${key} score`} value={form.scores?.[key] ?? 5} onChange={(v) => set('scores', { ...form.scores, [key]: v })} />
            </div>
          ))}
        </div>

        <Field label="Pros" hint="One per line" mark={mark('pros')} className="col-span-3">
          <Textarea value={form.pros} onChange={(e) => set('pros', e.target.value)} placeholder="Free breakfast&#10;5 min to beach" />
        </Field>
        <Field label="Cons" hint="One per line" mark={mark('cons')} className="col-span-3">
          <Textarea value={form.cons} onChange={(e) => set('cons', e.target.value)} placeholder="Non-refundable" />
        </Field>
        <Field label="Offers & deals" hint="One per line" mark={mark('deals')} className="col-span-3">
          <Textarea value={form.deals} onChange={(e) => set('deals', e.target.value)} placeholder="15% off until 1 Dec&#10;Free airport transfer" />
        </Field>
        <Field label="Before you go" hint="One short line: attire, a must-bring, an entry rule" mark={mark('highlight')} className="col-span-6">
          <Input value={form.highlight ?? ''} onChange={(e) => set('highlight', e.target.value)} placeholder="Wear sports gear and closed shoes" />
        </Field>
        <Field label="What to prepare" hint="One per line" mark={mark('prepare')} className="col-span-6">
          <Textarea value={form.prepare ?? ''} onChange={(e) => set('prepare', e.target.value)} placeholder="Bring water shoes&#10;Book a slot by 8am" />
        </Field>

        <div className="col-span-6 flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-ink-500 uppercase">
            Details {mark('details') && <MarkPill mark={mark('details')!} />}
          </span>
          <div className="space-y-1.5">
            {form.details.map(([k, v], i) => (
              <div key={i} className="grid grid-cols-[180px_1fr_auto] gap-2">
                <Input value={k} placeholder="e.g. Baggage" onChange={(e) => set('details', form.details.map((d, j) => (j === i ? [e.target.value, d[1]] : d)))} />
                <Input value={v} placeholder="15 kg check-in" onChange={(e) => set('details', form.details.map((d, j) => (j === i ? [d[0], e.target.value] : d)))} />
                <Button variant="ghost" size="icon" type="button" aria-label="Remove detail" onClick={() => set('details', form.details.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </div>
            ))}
            <Button variant="ghost" size="sm" type="button" onClick={() => set('details', [...form.details, ['', '']])}>
              <Plus /> Add detail
            </Button>
          </div>
        </div>

        <Field label="Photos" mark={mark('imageUrls')} className="col-span-6" hint="Up to 10 photo links, one per line; the first is the cover">
          <Textarea value={form.imageUrls} onChange={(e) => set('imageUrls', e.target.value)} placeholder="https://…" />
        </Field>

        <Field label="Notes" mark={mark('notes')} className="col-span-6">
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
          </>
        )}
      </div>
      )}
    </Dialog>
  )
}
