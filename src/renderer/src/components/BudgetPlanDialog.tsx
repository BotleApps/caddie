import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { CURRENCIES, defaultBudgetPlan, formatMoney } from '@shared/domain'
import type { BudgetPlan, ItemKind } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { toast } from '@/lib/toast'
import { useMode } from '@/lib/settings'
import { cn } from '@/lib/utils'
import { Button, Dialog, Field, Input, Select } from './ui'
import { KindIcon } from './kind'

const PARTS: { kind: ItemKind; label: string; hint: string }[] = [
  { kind: 'transport', label: 'Travel', hint: 'Flights, trains, transfers' },
  { kind: 'stay', label: 'Stay', hint: 'Hotels and rentals' },
  { kind: 'activity', label: 'Activities', hint: 'Experiences and tours' }
]

type Rows = Record<ItemKind, { min: string; max: string }>

const toRows = (plan: BudgetPlan | null): Rows =>
  Object.fromEntries(PARTS.map(({ kind }) => [kind, { min: plan ? String(plan[kind].min) : '', max: plan ? String(plan[kind].max) : '' }])) as Rows

/** Lets the user set aside a min-max range for travel, stays and activities before options are searched. */
export function BudgetPlanDialog() {
  const { trip } = useTrip()
  const { budgetDialog, closeBudgetDialog, skipBudget, askAssistant } = useUi()
  const { ai } = useMode()
  const open = !!budgetDialog
  const [total, setTotal] = useState('')
  const [currency, setCurrency] = useState('INR')
  const [rows, setRows] = useState<Rows>(toRows(null))
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !trip) return
    setTotal(trip.budget != null ? String(trip.budget) : '')
    setCurrency(trip.currency)
    setRows(toRows(trip.budgetPlan ?? (trip.budget ? defaultBudgetPlan(trip.budget) : null)))
    setTouched(!!trip.budgetPlan)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!trip || !budgetDialog) return null
  const then = budgetDialog.then
  const budget = Number(total) || 0
  const parsed = PARTS.map(({ kind }) => ({ kind, min: Number(rows[kind].min), max: Number(rows[kind].max) }))
  const valid = budget > 0 && parsed.every((p) => rows[p.kind].min !== '' && rows[p.kind].max !== '' && p.min >= 0 && p.max > 0 && p.min <= p.max)
  const mid = parsed.reduce((s, p) => s + (p.min + p.max) / 2, 0)
  const off = budget > 0 && valid && (mid > budget * 1.1 || mid < budget * 0.85)

  const setTotalAndSuggest = (v: string): void => {
    setTotal(v)
    if (!touched && Number(v) > 0) setRows(toRows(defaultBudgetPlan(Number(v))))
  }
  const setRow = (kind: ItemKind, side: 'min' | 'max', v: string): void => {
    setTouched(true)
    setRows((r) => ({ ...r, [kind]: { ...r[kind], [side]: v } }))
  }

  async function save(): Promise<void> {
    if (!valid || !trip) return
    setSaving(true)
    const budgetPlan = Object.fromEntries(parsed.map((p) => [p.kind, { min: p.min, max: p.max }])) as BudgetPlan
    try {
      await window.api.trips.update(trip.id, { budget, currency, budgetPlan })
      await useTrip.getState().refresh()
    } finally {
      setSaving(false)
    }
    closeBudgetDialog()
    toast.success('Budget saved')
    if (then) askAssistant(then)
  }

  function proceedWithout(): void {
    if (!trip) return
    skipBudget(trip.id)
    closeBudgetDialog()
    if (then) askAssistant(then)
  }

  function letAiSuggest(): void {
    if (!trip) return
    skipBudget(trip.id)
    closeBudgetDialog()
    askAssistant(then ?? 'Propose a budget split for this trip.')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && closeBudgetDialog()}
      title="Set the budget aside"
      description="Give travel, stays and activities their own range first, so one big hotel can't take it all. Food and shopping are planned separately."
      className="w-[min(640px,94vw)]"
      footer={
        <>
          {ai && (
            <Button variant="outline" onClick={letAiSuggest}>
              <Sparkles /> Let AI suggest
            </Button>
          )}
          <div className="flex-1" />
          {then ? (
            <Button variant="ghost" onClick={proceedWithout}>
              Skip for now
            </Button>
          ) : (
            <Button variant="ghost" onClick={closeBudgetDialog}>
              Cancel
            </Button>
          )}
          <Button variant="primary" onClick={() => void save()} disabled={!valid || saving}>
            {then ? 'Save and continue' : 'Save split'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-4">
        <Field label="Total budget" className="col-span-2">
          <Input type="number" min={0} step={1000} value={total} onChange={(e) => setTotalAndSuggest(e.target.value)} placeholder="e.g. 300000" autoFocus />
        </Field>
        <Field label="Currency">
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="grid grid-cols-[1fr_120px_120px] items-center gap-3 px-1 text-[11px] font-medium tracking-wide text-ink-400 uppercase">
          <span />
          <span>From</span>
          <span>To</span>
        </div>
        {PARTS.map((p) => (
          <div key={p.kind} className="grid grid-cols-[1fr_120px_120px] items-center gap-3 rounded-xl border border-sand-200 bg-white/60 px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <KindIcon kind={p.kind} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-900">{p.label}</p>
                <p className="truncate text-xs text-ink-400">{p.hint}</p>
              </div>
            </div>
            <Input type="number" min={0} step={1000} aria-label={`${p.label} minimum`} value={rows[p.kind].min} onChange={(e) => setRow(p.kind, 'min', e.target.value)} />
            <Input type="number" min={0} step={1000} aria-label={`${p.label} maximum`} value={rows[p.kind].max} onChange={(e) => setRow(p.kind, 'max', e.target.value)} />
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs">
        <p className={cn('tabular-nums', off ? 'text-coral-600' : 'text-ink-500')} aria-live="polite">
          {valid ? `Mid-points add up to ${formatMoney(mid, currency)} of ${formatMoney(budget, currency)}` : 'Enter a total and a range for each part'}
        </p>
        {budget > 0 && (
          <button
            type="button"
            onClick={() => {
              setTouched(false)
              setRows(toRows(defaultBudgetPlan(budget)))
            }}
            className="shrink-0 font-medium text-ocean-700 hover:underline"
          >
            Reset to a suggested split
          </button>
        )}
      </div>
    </Dialog>
  )
}
