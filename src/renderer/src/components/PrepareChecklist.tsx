import { useMemo, useState } from 'react'
import { CheckSquare, ListChecks, Plus, RefreshCw, Sparkles, Square, X } from 'lucide-react'
import { prepareSignature } from '@shared/package'
import type { PrepareItem } from '@shared/types'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button, Input } from './ui'
import { StaleBanner, timeAgo } from './TripSummary'

const GENERATE_PROMPT = 'Generate a prepare checklist for this trip.'

export function PrepareChecklist() {
  const { trip, items, options } = useTrip()
  const { askAssistant } = useUi()
  const { ai } = useMode()
  const [saving, setSaving] = useState(false)
  const [text, setText] = useState('')
  const [group, setGroup] = useState('')

  const list = trip?.prepareChecklist ?? []
  const groups = useMemo(() => {
    const map = new Map<string, PrepareItem[]>()
    for (const it of list) {
      const g = it.group || 'General'
      if (!map.has(g)) map.set(g, [])
      map.get(g)!.push(it)
    }
    return [...map.entries()]
  }, [list])
  const knownGroups = useMemo(() => [...new Set(list.map((i) => i.group || 'General'))], [list])
  const stale = useMemo(() => {
    if (!trip || list.length === 0 || !trip.prepareChecklistSig) return false
    return prepareSignature(trip, items, options) !== trip.prepareChecklistSig
  }, [trip, items, options, list.length])

  if (!trip) return null

  const done = list.filter((i) => i.done).length
  const write = async (next: PrepareItem[]): Promise<void> => {
    setSaving(true)
    try {
      await window.api.trips.update(trip.id, { prepareChecklist: next })
    } finally {
      setSaving(false)
    }
  }
  const toggle = (target: PrepareItem): Promise<void> => write(list.map((i) => (i === target ? { ...i, done: !i.done } : i)))
  const remove = (target: PrepareItem): Promise<void> => write(list.filter((i) => i !== target))
  const add = async (): Promise<void> => {
    const t = text.trim()
    if (!t) return
    await write([...list, { text: t, group: group.trim() || 'General', done: false }])
    setText('')
  }

  const addRow = (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sand-200 pt-4">
      <datalist id="prepare-groups">
        {knownGroups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="Add an item…"
        className="min-w-0 flex-1"
        aria-label="New checklist item"
      />
      <Input
        value={group}
        onChange={(e) => setGroup(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        list="prepare-groups"
        placeholder="Group"
        className="w-32 shrink-0"
        aria-label="Item group"
      />
      <Button size="sm" onClick={add} disabled={saving || !text.trim()} className="shrink-0">
        <Plus className="size-3.5" /> Add
      </Button>
    </div>
  )

  // Empty state: invite generation and/or manual entry.
  if (list.length === 0) {
    return (
      <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Prepare checklist">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-50 text-ocean-600">
            <ListChecks className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink-900">Prepare for this trip</h2>
            <p className="mt-0.5 text-sm text-ink-500">A packing and to-arrange checklist. {ai ? 'Generate it from your plan, or add items yourself.' : 'Add items yourself, or turn on the AI assistant to generate it from your plan.'}</p>
            {ai && (
              <button
                onClick={() => askAssistant(GENERATE_PROMPT)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:-translate-y-px"
              >
                <Sparkles className="size-3.5" /> Generate checklist
              </button>
            )}
          </div>
        </div>
        {addRow}
      </div>
    )
  }

  return (
    <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Prepare checklist">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink-900">
            <ListChecks className="size-5 text-ocean-600" /> Prepare for this trip
          </h2>
          <p className="mt-0.5 text-xs text-ink-400">
            {done} of {list.length} packed{trip.prepareChecklistAt ? ` · ${timeAgo(trip.prepareChecklistAt)}` : ''}
          </p>
        </div>
        {ai && (
          <button
            onClick={() => askAssistant(GENERATE_PROMPT)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-sand-200"
          >
            <RefreshCw className="size-3.5" /> Regenerate
          </button>
        )}
      </div>

      {stale && ai && <StaleBanner onRegenerate={() => askAssistant(GENERATE_PROMPT)} />}

      <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {groups.map(([group, groupItems]) => (
          <div key={group}>
            <p className="text-[11px] font-semibold tracking-wide text-ink-400 uppercase">{group}</p>
            <ul className="mt-1.5 space-y-1">
              {groupItems.map((it, i) => (
                <li key={`${group}-${i}`} className="group/item flex items-center gap-1">
                  <button
                    onClick={() => toggle(it)}
                    disabled={saving}
                    className={cn('flex min-w-0 flex-1 items-start gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition hover:bg-sand-100 disabled:opacity-60', it.done && 'text-ink-400')}
                  >
                    {it.done ? <CheckSquare className="mt-0.5 size-4 shrink-0 text-ocean-600" /> : <Square className="mt-0.5 size-4 shrink-0 text-ink-300" />}
                    <span className={cn(it.done && 'line-through')}>{it.text}</span>
                  </button>
                  <button
                    onClick={() => remove(it)}
                    disabled={saving}
                    aria-label={`Remove ${it.text}`}
                    className="shrink-0 rounded-md p-1 text-ink-300 opacity-0 transition hover:text-coral-600 group-hover/item:opacity-100 disabled:opacity-60"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {addRow}
    </div>
  )
}
