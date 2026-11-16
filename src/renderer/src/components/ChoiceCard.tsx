import { useState } from 'react'
import { Check, Minus, Plus, Sparkles } from 'lucide-react'
import type { ChoiceOption, ChoiceRequest } from '@shared/types'
import { Button } from './ui'
import { cn } from '@/lib/utils'

interface Picked {
  option: ChoiceOption
  amount: number
}

const amountText = (n: number, unit: string): string => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`

/** Turns a pick into the message sent back to the assistant. */
export function choiceAnswer(picks: Picked[], unit?: string): string {
  return `My choice: ${picks.map((p) => (unit ? `${p.option.label} (${amountText(p.amount, unit)})` : p.option.label)).join(', ')}`
}

/** Generic pick-from-options card: single or multiple, optional per-pick amount, optional custom entry. */
export function ChoiceCard({ choice, onSubmit }: { choice: ChoiceRequest; onSubmit: (text: string) => void }) {
  const { options: given, multiple, unit, total, allowCustom } = choice
  const [custom, setCustom] = useState<ChoiceOption[]>([])
  const [picked, setPicked] = useState<Map<string, number>>(new Map())
  const [draft, setDraft] = useState('')
  const options = [...given, ...custom]

  const sum = [...picked.values()].reduce((a, b) => a + b, 0)
  const left = total != null ? total - sum : null
  const startAmount = (o: ChoiceOption): number => o.amount ?? Math.max(1, left ?? 1)

  const toggle = (o: ChoiceOption): void => {
    setPicked((prev) => {
      const next = multiple ? new Map(prev) : new Map<string, number>()
      if (prev.has(o.label)) next.delete(o.label)
      else next.set(o.label, startAmount(o))
      return next
    })
  }

  const step = (label: string, by: number): void =>
    setPicked((prev) => new Map(prev).set(label, Math.max(1, (prev.get(label) ?? 1) + by)))

  const addCustom = (): void => {
    const label = draft.trim()
    if (!label || options.some((o) => o.label.toLowerCase() === label.toLowerCase())) return
    const o: ChoiceOption = { label }
    setCustom((c) => [...c, o])
    setPicked((prev) => {
      const next = multiple ? new Map(prev) : new Map<string, number>()
      return next.set(label, startAmount(o))
    })
    setDraft('')
  }

  const picks: Picked[] = options.filter((o) => picked.has(o.label)).map((option) => ({ option, amount: picked.get(option.label)! }))
  const mismatch = unit && total != null && picks.length > 0 && left !== 0

  return (
    <div className="animate-rise pl-9" role="group" aria-label={choice.question}>
      <div className="rounded-2xl border border-sand-300 bg-white p-3 shadow-card">
        <p className="px-1 pb-2 text-[13px] font-medium text-ink-500">
          {multiple ? 'Pick one or more' : 'Pick one'}
          {unit && total != null ? ` · ${amountText(total, unit)} in total` : ''}
        </p>

        <ul className="space-y-1.5">
          {options.map((o) => {
            const on = picked.has(o.label)
            return (
              <li key={o.label}>
                <div className={cn('flex items-center gap-2 rounded-xl border px-2.5 py-2 transition', on ? 'border-ocean-500 bg-ocean-50/60' : 'border-sand-200 hover:border-sand-400')}>
                  <button
                    type="button"
                    role={multiple ? 'checkbox' : 'radio'}
                    aria-checked={on}
                    onClick={() => toggle(o)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center border',
                        multiple ? 'rounded' : 'rounded-full',
                        on ? 'border-ocean-600 bg-ocean-600 text-white' : 'border-sand-400 bg-white'
                      )}
                    >
                      {on && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14px] leading-snug font-medium text-ink-900">{o.label}</span>
                      {o.detail && <span className="block text-xs leading-snug text-ink-500">{o.detail}</span>}
                    </span>
                  </button>
                  {unit && on && (
                    <span className="flex shrink-0 items-center gap-1 rounded-lg bg-white px-1 py-0.5 shadow-card" aria-label={`${o.label} ${unit}`}>
                      <button type="button" aria-label={`Fewer ${unit} for ${o.label}`} onClick={() => step(o.label, -1)} className="rounded p-1 text-ink-500 hover:bg-sand-200">
                        <Minus className="size-3" />
                      </button>
                      <span className="min-w-12 text-center text-xs font-medium text-ink-800 tabular-nums">{amountText(picked.get(o.label)!, unit)}</span>
                      <button type="button" aria-label={`More ${unit} for ${o.label}`} onClick={() => step(o.label, 1)} className="rounded p-1 text-ink-500 hover:bg-sand-200">
                        <Plus className="size-3" />
                      </button>
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        {allowCustom && (
          <form
            className="mt-2 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              addCustom()
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add your own…"
              aria-label="Add your own option"
              className="h-8 min-w-0 flex-1 rounded-lg border border-sand-300 bg-white px-2.5 text-[13px] placeholder:text-ink-400 focus:border-ocean-500 focus:outline-none"
            />
            <Button type="submit" variant="outline" size="sm" disabled={!draft.trim()}>
              <Plus /> Add
            </Button>
          </form>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" disabled={picks.length === 0} onClick={() => onSubmit(choiceAnswer(picks, unit))}>
            Confirm{picks.length > 0 ? ` (${picks.length})` : ''}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onSubmit('You pick for me: choose what you would recommend.')}>
            <Sparkles /> You pick
          </Button>
          {unit && total != null && picks.length > 0 && (
            <span className={cn('ml-auto text-xs tabular-nums', mismatch ? 'text-coral-600' : 'text-ink-500')} aria-live="polite">
              {left === 0 ? `All ${amountText(total, unit)} planned` : left! > 0 ? `${amountText(left!, unit)} left to place` : `${amountText(-left!, unit)} over`}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
