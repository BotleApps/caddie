import { useEffect, useMemo, useState } from 'react'
import type { Item, ItemInput, ItemKind } from '@shared/types'
import { KINDS } from '@shared/domain'
import { sortedStops } from '@shared/route'
import { useTrip } from '@/lib/store'
import { toast } from '@/lib/toast'
import { Button, Dialog, Field, Input, Select, Textarea } from './ui'

const empty = (kind: ItemKind, stopId: string | null = null): ItemInput => ({
  kind,
  title: '',
  requirements: '',
  stopId,
  startDate: null,
  endDate: null,
  from: '',
  to: '',
  transfer: false
})

export function ItemDialog({
  open,
  onOpenChange,
  tripId,
  item,
  defaultKind = 'stay',
  defaultStopId = null,
  defaultFrom,
  defaultTo,
  defaultDate,
  defaultTransfer = false
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  tripId: string
  item?: Item | null
  defaultKind?: ItemKind
  defaultStopId?: string | null
  defaultFrom?: string
  defaultTo?: string
  defaultDate?: string | null
  /** Opens a transport need as a local transfer tied to a stop. */
  defaultTransfer?: boolean
}) {
  const rawStops = useTrip((s) => s.trip?.stops)
  const stops = useMemo(() => sortedStops({ stops: rawStops ?? [] }), [rawStops])
  const [form, setForm] = useState<ItemInput>(empty(defaultKind))

  useEffect(() => {
    if (!open) return
    if (item) {
      setForm({ kind: item.kind, title: item.title, requirements: item.requirements, stopId: item.stopId, startDate: item.startDate, endDate: item.endDate, from: item.from, to: item.to, transfer: item.transfer })
      return
    }
    const stop = stops.find((s) => s.id === defaultStopId)
    setForm({
      ...empty(defaultKind, defaultStopId),
      from: defaultFrom ?? '',
      to: defaultTo ?? '',
      startDate: defaultDate ?? null,
      transfer: defaultKind === 'transport' && defaultTransfer,
      ...(defaultKind === 'stay' && stop ? { startDate: stop.startDate, endDate: stop.endDate } : {})
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item, defaultKind, defaultStopId, defaultFrom, defaultTo, defaultDate, defaultTransfer])

  const set = <K extends keyof ItemInput>(key: K, value: ItemInput[K]): void => setForm((f) => ({ ...f, [key]: value }))

  function pickStop(id: string): void {
    const stop = stops.find((s) => s.id === id)
    setForm((f) => ({
      ...f,
      stopId: id || null,
      ...(stop && f.kind === 'stay' && !f.startDate ? { startDate: stop.startDate, endDate: stop.endDate } : {}),
      ...(stop && f.kind === 'activity' && !f.startDate ? { startDate: stop.startDate } : {})
    }))
  }

  async function save(): Promise<void> {
    const input = { ...form, title: form.title?.trim() || 'Untitled' }
    if (item) await window.api.items.update(item.id, input)
    else await window.api.items.create(tripId, input)
    toast.success(item ? 'Item saved' : 'Item added', { text: input.title })
    onOpenChange(false)
  }

  async function remove(): Promise<void> {
    if (item && confirm(`Remove “${item.title}” and all its options?`)) {
      await window.api.items.remove(item.id)
      toast.info('Item deleted', { text: item.title })
      onOpenChange(false)
    }
  }

  const transport = form.kind === 'transport'
  const stay = form.kind === 'stay'

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? 'Edit need' : 'Add something to plan'}
      description="A need is one slot in the package: a stay at a stop, a leg of the journey, an experience. Options compete for it."
      footer={
        <>
          {item && (
            <Button variant="danger" onClick={remove}>
              Remove
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {item ? 'Save' : 'Add'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 grid grid-cols-[160px_1fr] gap-4">
          <Field label="Type">
            <Select value={form.kind} onChange={(e) => set('kind', e.target.value as ItemKind)}>
              {KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="What">
            <Input
              autoFocus
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder={transport ? 'e.g. Transfer Candolim → Palolem' : stay ? 'e.g. Stay in Candolim' : 'e.g. Dudhsagar trek'}
            />
          </Field>
        </div>

        {transport ? (
          <>
            <label className="col-span-2 flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={!!form.transfer} onChange={(e) => set('transfer', e.target.checked)} className="size-4 accent-sky-600" />
              Local transfer within a stop (airport, station, hotel, activities)
            </label>
            {form.transfer && stops.length > 0 && (
              <Field label="Stop" className="col-span-2">
                <Select value={form.stopId ?? ''} onChange={(e) => pickStop(e.target.value)}>
                  <option value="">Not tied to a stop</option>
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="From">
              <Input value={form.from ?? ''} onChange={(e) => set('from', e.target.value)} placeholder="Bengaluru" />
            </Field>
            <Field label="To">
              <Input value={form.to ?? ''} onChange={(e) => set('to', e.target.value)} placeholder="Candolim" />
            </Field>
            <Field label="Travel day">
              <Input type="date" value={form.startDate ?? ''} onChange={(e) => set('startDate', e.target.value || null)} />
            </Field>
          </>
        ) : (
          <>
            {stops.length > 0 && (
              <Field label="Stop" className="col-span-2">
                <Select value={form.stopId ?? ''} onChange={(e) => pickStop(e.target.value)}>
                  <option value="">Not tied to a stop</option>
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label={stay ? 'Check in' : 'Day'}>
              <Input type="date" value={form.startDate ?? ''} onChange={(e) => set('startDate', e.target.value || null)} />
            </Field>
            {stay && (
              <Field label="Check out">
                <Input type="date" min={form.startDate ?? undefined} value={form.endDate ?? ''} onChange={(e) => set('endDate', e.target.value || null)} />
              </Field>
            )}
          </>
        )}

        <Field label="Requirements" className="col-span-2" hint="The assistant uses these when researching and scoring.">
          <Textarea
            value={form.requirements}
            onChange={(e) => set('requirements', e.target.value)}
            placeholder="e.g. Morning departure, 2 rooms, pool, under ₹8,000/night, free cancellation"
          />
        </Field>
      </div>
    </Dialog>
  )
}
