import { useState } from 'react'
import type { OptionStatus, TripOption } from '@shared/types'
import { STATUSES } from '@shared/domain'
import { clashFor } from '@shared/overlap'
import { useTrip } from '@/lib/store'
import { updateStatus } from '@/lib/actions'
import { useOverlapConfirm } from '@/lib/useOverlapConfirm'
import { cn } from '@/lib/utils'
import { Button, Input, Segmented, Select } from './ui'

type Answer = 'yes' | 'no' | 'unknown'
const toAnswer = (v: boolean | null): Answer => (v === true ? 'yes' : v === false ? 'no' : 'unknown')
const fromAnswer = (a: Answer): boolean | null => (a === 'yes' ? true : a === 'no' ? false : null)

const fmtDate = (ymd: string): string => new Date(`${ymd}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** Short summary of the cancellation terms for a booked option. */
export function cancelNote(o: TripOption): string {
  if (o.cancellable === false) return 'Non-refundable'
  if (o.cancellable === null) return 'Cancellation unknown'
  return o.cancelBy ? `Cancellable until ${fmtDate(o.cancelBy)}` : 'Cancellable'
}

/** Status control with a booking form that records cancellation terms. Blocks booking when times overlap. */
export function BookingControl({ option, className }: { option: TripOption; className?: string }) {
  const { items, options } = useTrip()
  const [form, setForm] = useState<null | { answer: Answer; by: string }>(null)
  const booked = option.status === 'booked'
  const clash = booked ? null : clashFor(option, options, items)
  const overlap = useOverlapConfirm(clash)

  const setStatus = (status: OptionStatus): void => {
    if (status === 'booked') {
      setForm({ answer: toAnswer(option.cancellable), by: option.cancelBy ?? '' })
      return
    }
    setForm(null)
    updateStatus(option, status, { cancellable: null, cancelBy: null, ...(status === 'rejected' ? { selected: false } : {}) })
  }

  const confirm = (): void => {
    if (!form) return
    overlap.guard(() => {
      updateStatus(option, 'booked', {
        cancellable: fromAnswer(form.answer),
        cancelBy: form.answer === 'yes' && form.by ? form.by : null
      })
      setForm(null)
    })
  }

  return (
    <div className={cn('flex flex-col gap-2', className)} onClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Status" className="h-8 w-auto py-0 text-[13px]" value={option.status} onChange={(e) => setStatus(e.target.value as OptionStatus)}>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </Select>
        {booked && (
          <>
            <span className="text-xs font-medium text-ocean-700">{cancelNote(option)}</span>
            <Button variant="ghost" size="sm" onClick={() => setForm({ answer: toAnswer(option.cancellable), by: option.cancelBy ?? '' })}>
              Change
            </Button>
          </>
        )}
      </div>
      {clash && overlap.armed && <p className="text-xs text-coral-600">Overlaps "{clash.title}". Click Book anyway to confirm.</p>}
      {form && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-sand-300 bg-sand-50 p-3">
          <p className="text-xs font-semibold text-ink-700">Can this be cancelled?</p>
          <Segmented<Answer>
            value={form.answer}
            onChange={(answer) => setForm({ ...form, answer })}
            options={[
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
              { value: 'unknown', label: 'Not sure' }
            ]}
          />
          {form.answer === 'yes' && (
            <label className="flex flex-col gap-1 text-xs text-ink-600">
              Free cancellation until (optional)
              <Input type="date" value={form.by} onChange={(e) => setForm({ ...form, by: e.target.value })} className="h-8 max-w-[200px]" />
            </label>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="primary" onClick={confirm}>
              {booked ? 'Save booking' : overlap.armed ? 'Book anyway' : 'Confirm booking'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
