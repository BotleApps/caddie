import { useEffect, useState } from 'react'
import { addDays } from '@shared/itinerary'
import { nightsBetween } from '@shared/domain'
import { sortedStops } from '@shared/route'
import type { Stop } from '@shared/types'
import { Button, Dialog, Field, Input, Textarea } from './ui'
import { toast } from '@/lib/toast'

/** Add or edit a stop: a base where the trip sleeps for a run of nights. */
export function StopDialog({
  open,
  onOpenChange,
  tripId,
  stops,
  stop,
  tripEnd
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  tripId: string
  stops: Stop[]
  stop?: Stop | null
  tripEnd?: string | null
}) {
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', notes: '' })

  useEffect(() => {
    if (!open) return
    if (stop) {
      setForm({ name: stop.name, startDate: stop.startDate ?? '', endDate: stop.endDate ?? '', notes: stop.notes })
      return
    }
    // A new stop picks up where the last one ends.
    const last = sortedStops({ stops }).at(-1)
    const start = last?.endDate ?? ''
    setForm({ name: '', startDate: start, endDate: start && tripEnd && tripEnd > start ? tripEnd : start ? addDays(start, 1) : '', notes: '' })
  }, [open, stop, stops, tripEnd])

  const nights = nightsBetween(form.startDate, form.endDate)

  async function save(): Promise<void> {
    const input = { name: form.name.trim() || 'New stop', startDate: form.startDate || null, endDate: form.endDate || null, notes: form.notes }
    if (stop) await window.api.stops.update(tripId, stop.id, input)
    else await window.api.stops.create(tripId, input)
    toast.success(stop ? 'Stop saved' : 'Stop added', { text: input.name })
    onOpenChange(false)
  }

  async function remove(): Promise<void> {
    if (stop && confirm(`Remove the stop “${stop.name}”? Its stays and activities stay in the plan.`)) {
      await window.api.stops.remove(tripId, stop.id)
      toast.info('Stop removed', { text: stop.name })
      onOpenChange(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={stop ? 'Edit stop' : 'Add a stop'}
      description="A stop is a base where you sleep for a few nights. Stops follow each other, with a transfer in between."
      footer={
        <>
          {stop && (
            <Button variant="danger" onClick={remove}>
              Remove
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {stop ? 'Save' : 'Add stop'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Where" className="col-span-2">
          <Input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. North Goa (Candolim)" />
        </Field>
        <Field label="Check in">
          <Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
        </Field>
        <Field label={nights != null ? `Check out · ${nights} night${nights === 1 ? '' : 's'}` : 'Check out'}>
          <Input type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
        </Field>
        <Field label="Why here" className="col-span-2" hint="What it's close to, the vibe, travel times">
          <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
        </Field>
      </div>
    </Dialog>
  )
}
