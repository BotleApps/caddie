import { useState } from 'react'
import type { DayPlan } from '@shared/itinerary'
import { clashFor } from '@shared/overlap'
import type { Trip } from '@shared/types'
import { useTrip } from '@/lib/store'
import { toast } from '@/lib/toast'
import { useOverlapConfirm } from '@/lib/useOverlapConfirm'
import { Button, Input, Textarea } from './ui'

/** Starting values, used when a meal slot opens the form. */
export interface ActivityPreset {
  title: string
  start?: string
  end?: string
}

/** Adds a timed activity to one day as a chosen package item. Start and end times are optional. An overlap needs a second click. */
export function AddActivity({ trip, day, preset, onDone }: { trip: Trip; day: DayPlan; preset?: ActivityPreset; onDone: () => void }) {
  const { options, items } = useTrip()
  const [title, setTitle] = useState(preset?.title ?? '')
  const [start, setStart] = useState(preset?.start ?? '')
  const [end, setEnd] = useState(preset?.end ?? '')
  const [location, setLocation] = useState('')
  const [prepare, setPrepare] = useState('')
  const [saving, setSaving] = useState(false)
  const startAt = start ? `${day.date}T${start}` : day.date
  const endAt = start && end ? `${day.date}T${end}` : null
  const clash = clashFor({ id: '', itemId: '', startAt, endAt }, options, items)
  const overlap = useOverlapConfirm(clash)

  async function save(): Promise<void> {
    const name = title.trim()
    if (!name) return
    setSaving(true)
    const item = await window.api.items.create(trip.id, {
      kind: 'activity',
      title: name,
      stopId: day.stop?.id ?? null,
      startDate: day.date
    })
    await window.api.options.create({
      itemId: item.id,
      title: name,
      location: location.trim(),
      startAt,
      endAt,
      prepare: prepare.trim(),
      status: 'shortlist',
      selected: true,
      source: 'manual'
    })
    toast.success('Activity added to the day')
    onDone()
  }

  return (
    <div className="mb-3 space-y-2 rounded-xl border border-sand-300 bg-sand-50 p-3">
      <Input
        autoFocus
        placeholder="Activity or experience, e.g. Sunset cruise"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Input type="time" aria-label="Start time" value={start} onChange={(e) => setStart(e.target.value)} className="h-8 w-[110px] px-2 text-xs" />
        <span className="text-xs text-ink-400">–</span>
        <Input type="time" aria-label="End time" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8 w-[110px] px-2 text-xs" />
        <Input
          placeholder="Where"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="h-8 min-w-[160px] flex-1 text-xs"
        />
      </div>
      <Textarea
        rows={3}
        placeholder="What to prepare, one item per line"
        value={prepare}
        onChange={(e) => setPrepare(e.target.value)}
        className="text-xs"
      />
      {clash && overlap.armed && (
        <p className="text-xs text-coral-600">Overlaps "{clash.title}". Click Add anyway to confirm.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" disabled={!title.trim() || saving} onClick={() => overlap.guard(() => void save())}>
          {overlap.armed ? 'Add anyway' : 'Add to day'}
        </Button>
      </div>
    </div>
  )
}
