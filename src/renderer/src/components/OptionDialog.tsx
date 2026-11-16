import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ExternalLink, Globe, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { CURRENCIES, formatMoney, KINDS, optionTotal, PRICE_UNITS, STATUSES } from '@shared/domain'
import type { OptionInput, OptionStatus, PriceUnit, TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { useMode } from '@/lib/settings'
import { Button, Dialog, Field, Input, Segmented, Select, Slider, Textarea } from './ui'

type Form = Omit<OptionInput, 'pros' | 'cons' | 'details'> & {
  pros: string
  cons: string
  details: [string, string][]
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
    imageUrl: o.imageUrl ?? '',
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
    details: Object.entries(o.details ?? {})
  }
}

export function OptionDialog() {
  const { trip, items, options } = useTrip()
  const { editingOptionId, draft, editOption, newOption, askAssistant } = useUi()
  const navigate = useNavigate()
  const { ai } = useMode()
  const [more, setMore] = useState(false)
  const existing = useMemo(() => options.find((o) => o.id === editingOptionId) ?? null, [options, editingOptionId])
  const open = !!existing || !!draft
  const [form, setForm] = useState<Form>(toForm({}))

  useEffect(() => {
    setMore(!!existing)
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
    details: Object.fromEntries(form.details.filter(([k]) => k.trim()))
  })

  const preview = optionTotal({ ...(existing ?? ({} as TripOption)), ...payload() } as TripOption, trip)

  async function save(): Promise<void> {
    if (!form.itemId) return
    if (existing) {
      const next = payload()
      for (const key of Object.keys(existing.details)) if (!(key in next.details!)) next.details![key] = ''
      await window.api.options.update(existing.id, next)
    } else {
      await window.api.options.create({ ...payload(), source: 'manual' })
    }
    close()
  }

  async function remove(): Promise<void> {
    if (existing && confirm(`Delete “${existing.title}”?`)) {
      await window.api.options.remove(existing.id)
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
      onOpenChange={(o) => !o && close()}
      title={existing ? 'Edit option' : 'Add an option'}
      description={item ? `For ${item.title}` : undefined}
      className="w-[min(780px,94vw)]"
      footer={
        <>
          {existing && (
            <>
              <Button variant="danger" onClick={remove}>
                <Trash2 /> Delete
              </Button>
              {ai && (
                <Button variant="outline" onClick={askAi}>
                  <Sparkles /> Ask AI to fill details
                </Button>
              )}
            </>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={!form.itemId}>
            {existing ? 'Save' : 'Add option'}
          </Button>
        </>
      }
    >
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

        <Field label="Name" className="col-span-4">
          <Input autoFocus={!existing} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. IndiGo 6E 512, The Postcard Moira, Grande Island snorkel tour" />
        </Field>
        <Field label="Provider" className="col-span-2">
          <Input value={form.provider} onChange={(e) => set('provider', e.target.value)} placeholder="Airline, site, operator" />
        </Field>

        {item?.kind === 'transport' && (
          <Field label="Mode" className="col-span-2">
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
        <Field label="Link" className={item?.kind === 'transport' ? 'col-span-4' : 'col-span-6'}>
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

        <Field label="Price" className="col-span-2">
          <Input type="number" min={0} value={form.price ?? ''} onChange={(e) => set('price', num(e.target.value))} />
        </Field>
        <Field label="Unit" className="col-span-2">
          <Select value={form.priceUnit} onChange={(e) => set('priceUnit', e.target.value as PriceUnit)}>
            {PRICE_UNITS.map((u) => (
              <option key={u.key} value={u.key}>
                {u.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency" className="col-span-2" hint={preview != null ? `Trip total ≈ ${formatMoney(preview, form.currency ?? trip.currency)}` : undefined}>
          <Select value={form.currency ?? trip.currency} onChange={(e) => set('currency', e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>

        <button
          type="button"
          onClick={() => setMore(!more)}
          className="col-span-6 flex items-center gap-1.5 text-left text-sm font-medium text-ink-500 transition hover:text-ink-900"
        >
          <ChevronDown className={`size-4 transition ${more ? 'rotate-180' : ''}`} />
          {more ? 'Fewer details' : 'More details: rating, dates, pros & cons, notes'}
        </button>

        {more && (
          <>
        <Field label="Rating (0–5)" className="col-span-2">
          <Input type="number" min={0} max={5} step={0.1} value={form.rating ?? ''} onChange={(e) => set('rating', num(e.target.value))} />
        </Field>
        <Field label="Reviews" className="col-span-2">
          <Input type="number" min={0} value={form.reviewCount ?? ''} onChange={(e) => set('reviewCount', num(e.target.value))} />
        </Field>
        <Field label="Location" className="col-span-2">
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Area / address" />
        </Field>

        <Field label={item?.kind === 'stay' ? 'Check-in' : 'Starts'} className="col-span-3">
          <Input
            type={withTime ? 'datetime-local' : 'date'}
            value={dateValue(form.startAt, withTime)}
            onChange={(e) => set('startAt', e.target.value || null)}
          />
        </Field>
        <Field label={item?.kind === 'stay' ? 'Check-out' : 'Ends'} className="col-span-3">
          <Input
            type={withTime ? 'datetime-local' : 'date'}
            value={dateValue(form.endAt, withTime)}
            onChange={(e) => set('endAt', e.target.value || null)}
          />
        </Field>

        <div className="col-span-6 grid grid-cols-3 gap-5 rounded-xl border border-sand-200 bg-white/60 p-4">
          {(['location', 'comfort', 'flexibility'] as const).map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                {key}
                <span className="text-sm font-semibold text-ink-900 normal-case">{form.scores?.[key] ?? '–'}/10</span>
              </div>
              <Slider value={form.scores?.[key] ?? 5} onChange={(v) => set('scores', { ...form.scores, [key]: v })} />
            </div>
          ))}
        </div>

        <Field label="Pros" hint="One per line" className="col-span-3">
          <Textarea value={form.pros} onChange={(e) => set('pros', e.target.value)} placeholder="Free breakfast&#10;5 min to beach" />
        </Field>
        <Field label="Cons" hint="One per line" className="col-span-3">
          <Textarea value={form.cons} onChange={(e) => set('cons', e.target.value)} placeholder="Non-refundable" />
        </Field>

        <div className="col-span-6 flex flex-col gap-1.5">
          <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">Details</span>
          <div className="space-y-1.5">
            {form.details.map(([k, v], i) => (
              <div key={i} className="grid grid-cols-[180px_1fr_auto] gap-2">
                <Input value={k} placeholder="e.g. Baggage" onChange={(e) => set('details', form.details.map((d, j) => (j === i ? [e.target.value, d[1]] : d)))} />
                <Input value={v} placeholder="15 kg check-in" onChange={(e) => set('details', form.details.map((d, j) => (j === i ? [d[0], e.target.value] : d)))} />
                <Button variant="ghost" size="icon" type="button" onClick={() => set('details', form.details.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </div>
            ))}
            <Button variant="ghost" size="sm" type="button" onClick={() => set('details', [...form.details, ['', '']])}>
              <Plus /> Add detail
            </Button>
          </div>
        </div>

        <Field label="Photo URL" className="col-span-6" hint="A picture for the card (https link)">
          <Input value={form.imageUrl ?? ''} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://…" />
        </Field>

        <Field label="Notes" className="col-span-6">
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
          </>
        )}
      </div>
    </Dialog>
  )
}
