import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { CURRENCIES, KINDS, nightsBetween, TRIP_TYPES } from '@shared/domain'
import type { ItemInput, ItemKind, Trip, TripInput } from '@shared/types'
import { Button, Dialog, Field, Input, Segmented, Select, Textarea } from './ui'
import { KIND_STYLE } from './kind'
import { cn } from '@/lib/utils'

function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="flex h-9 items-center justify-between rounded-lg border border-sand-300 bg-white/80 px-1">
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Decrease" onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus />
      </Button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums">{value}</span>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Increase" onClick={() => onChange(value + 1)}>
        <Plus />
      </Button>
    </div>
  )
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  trip?: Trip | null
  defaultCurrency?: string
  onSubmit: (input: TripInput, seeds: ItemInput[]) => Promise<void>
}

export function TripDialog({ open, onOpenChange, trip, defaultCurrency = 'INR', onSubmit }: Props) {
  const editing = !!trip
  const [form, setForm] = useState<TripInput>({})
  const [destText, setDestText] = useState('')
  const [scope, setScope] = useState<'package' | 'single'>('package')
  const [kinds, setKinds] = useState<ItemKind[]>(['transport', 'stay', 'activity'])
  const [single, setSingle] = useState<{ kind: ItemKind; title: string }>({ kind: 'stay', title: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(
      trip
        ? { ...trip }
        : { name: '', adults: 2, children: 0, infants: 0, seniors: 0, tripType: 'Leisure', currency: defaultCurrency, preferences: '', budget: null }
    )
    setDestText(trip?.destinations.join(', ') ?? '')
    setScope('package')
    setKinds(['transport', 'stay', 'activity'])
    setSingle({ kind: 'stay', title: '' })
  }, [open, trip, defaultCurrency])

  const set = <K extends keyof TripInput>(key: K, value: TripInput[K]): void => setForm((f) => ({ ...f, [key]: value }))
  const destinations = destText.split(',').map((d) => d.trim()).filter(Boolean)
  const nights = nightsBetween(form.startDate, form.endDate)

  async function submit(): Promise<void> {
    setSaving(true)
    const place = destinations[0] ?? 'destination'
    const name = form.name?.trim() || (destinations.length ? `${destinations.join(' & ')} trip` : 'New trip')
    const seeds: ItemInput[] = editing
      ? []
      : scope === 'single'
        ? [{ kind: single.kind, title: single.title.trim() || `${KIND_STYLE[single.kind].label} in ${place}` }]
        : kinds.map((kind) => ({
            kind,
            title: kind === 'transport' ? `Getting to ${place}` : kind === 'stay' ? `Stay in ${place}` : `Things to do in ${place}`
          }))
    try {
      await onSubmit({ ...form, name, destinations }, seeds)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Trip details' : 'Plan a new trip'}
      description={editing ? 'Everything here stays editable — plans change.' : 'Rough is fine. You and the assistant can refine it later.'}
      className="w-[min(720px,94vw)]"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {editing ? 'Save changes' : 'Create trip'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Field label="Where to?" hint="Comma separated, e.g. Goa, Gokarna" className="col-span-2">
          <Input autoFocus value={destText} onChange={(e) => setDestText(e.target.value)} placeholder="Destinations" />
        </Field>
        <Field label="Travelling from" hint="Home city or airport" className="col-span-2">
          <Input value={form.origin ?? ''} onChange={(e) => set('origin', e.target.value)} placeholder="City or airport" />
        </Field>
        <Field label="Trip name" className="col-span-2">
          <Input
            value={form.name ?? ''}
            onChange={(e) => set('name', e.target.value)}
            placeholder={destinations.length ? `${destinations.join(' & ')} trip` : 'Monsoon getaway'}
          />
        </Field>
        <Field label="Start">
          <Input type="date" value={form.startDate ?? ''} onChange={(e) => set('startDate', e.target.value || null)} />
        </Field>
        <Field label={nights != null ? `End · ${nights} night${nights === 1 ? '' : 's'}` : 'End'}>
          <Input type="date" min={form.startDate ?? undefined} value={form.endDate ?? ''} onChange={(e) => set('endDate', e.target.value || null)} />
        </Field>
        <Field label="Adults">
          <Stepper value={form.adults ?? 2} onChange={(v) => set('adults', v)} min={1} />
        </Field>
        <Field label="Children">
          <Stepper value={form.children ?? 0} onChange={(v) => set('children', v)} />
        </Field>
        <Field label="Infants">
          <Stepper value={form.infants ?? 0} onChange={(v) => set('infants', v)} />
        </Field>
        <Field label="Seniors">
          <Stepper value={form.seniors ?? 0} onChange={(v) => set('seniors', v)} />
        </Field>
        <Field label="Total budget">
          <Input
            type="number"
            min={0}
            value={form.budget ?? ''}
            onChange={(e) => set('budget', e.target.value === '' ? null : Number(e.target.value))}
            placeholder="Optional"
          />
        </Field>
        <Field label="Currency">
          <Select value={form.currency ?? defaultCurrency} onChange={(e) => set('currency', e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2 flex flex-col gap-1.5">
          <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">Kind of trip</span>
          <div className="flex flex-wrap gap-1.5">
            {TRIP_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set('tripType', t)}
                className={cn(
                  'rounded-full border px-3 py-1 text-[13px] transition',
                  form.tripType === t
                    ? 'border-ink-900 bg-ink-900 text-sand-50'
                    : 'border-sand-300 bg-white/70 text-ink-700 hover:border-sand-400'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Field label="Preferences & must-haves" className="col-span-2">
          <Textarea
            value={form.preferences ?? ''}
            onChange={(e) => set('preferences', e.target.value)}
            placeholder="e.g. Vegetarian food nearby, pool for kids, no red-eye flights, walkable to beach, prefer boutique stays…"
          />
        </Field>
        <Field label="Point-to-point transfers" hint="Airport, hotel and day-trip rides. Home area is set in Travel." className="col-span-2">
          <Segmented<'ask' | 'on' | 'off'>
            value={form.transfers === true ? 'on' : form.transfers === false ? 'off' : 'ask'}
            onChange={(v) => set('transfers', v === 'ask' ? null : v === 'on')}
            options={[
              { value: 'ask', label: 'Not asked' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' }
            ]}
          />
        </Field>

        {!editing && (
          <div className="col-span-2 rounded-xl border border-sand-200 bg-white/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-ink-800">What are we planning?</span>
              <Segmented
                value={scope}
                onChange={setScope}
                options={[
                  { value: 'package', label: 'Whole package' },
                  { value: 'single', label: 'Just one thing' }
                ]}
              />
            </div>
            {scope === 'package' ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {KINDS.map(({ key, plural }) => {
                  const on = kinds.includes(key)
                  const { icon: Icon } = KIND_STYLE[key]
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setKinds((ks) => (on ? ks.filter((k) => k !== key) : [...ks, key]))}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition',
                        on ? 'border-ocean-500 bg-ocean-50 text-ocean-700' : 'border-sand-300 text-ink-500 hover:border-sand-400'
                      )}
                    >
                      <Icon className="size-4" />
                      {plural}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-[160px_1fr] gap-2">
                <Select value={single.kind} onChange={(e) => setSingle((s) => ({ ...s, kind: e.target.value as ItemKind }))}>
                  {KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.label}
                    </option>
                  ))}
                </Select>
                <Input
                  value={single.title}
                  onChange={(e) => setSingle((s) => ({ ...s, title: e.target.value }))}
                  placeholder="e.g. Beachfront hotel for 3 nights"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}
