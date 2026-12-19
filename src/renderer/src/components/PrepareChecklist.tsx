import { useMemo, useState } from 'react'
import { Check, CheckSquare, ListChecks, Plus, RefreshCw, Sparkles, Square, X } from 'lucide-react'
import { prepareSignature } from '@shared/package'
import type { PrepareItem } from '@shared/types'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button, Input } from './ui'
import { StaleBanner, timeAgo } from './TripSummary'

const GENERATE_PROMPT = 'Generate a prepare checklist for this trip.'
const NEW_GROUP = '__new__'

export function PrepareChecklist() {
  const { trip, items, options } = useTrip()
  const { askAssistant } = useUi()
  const { ai } = useMode()
  const [saving, setSaving] = useState(false)
  const [text, setText] = useState('')
  const [group, setGroup] = useState('')
  const [newGroup, setNewGroup] = useState('')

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
  const pct = list.length ? Math.round((done / list.length) * 100) : 0
  const write = async (next: PrepareItem[]): Promise<void> => {
    setSaving(true)
    // Show it at once, so a quick second tick builds on this one instead of the list from before the save.
    useTrip.setState((s) => (s.trip ? { trip: { ...s.trip, prepareChecklist: next } } : {}))
    try {
      await window.api.trips.update(trip.id, { prepareChecklist: next })
    } finally {
      setSaving(false)
    }
  }
  const toggle = (target: PrepareItem): Promise<void> => write(list.map((i) => (i === target ? { ...i, done: !i.done } : i)))
  const remove = (target: PrepareItem): Promise<void> => write(list.filter((i) => i !== target))
  const clearDone = (): Promise<void> => write(list.filter((i) => !i.done))
  const add = async (): Promise<void> => {
    const t = text.trim()
    if (!t) return
    const g = (group === NEW_GROUP ? newGroup.trim() : group.trim()) || knownGroups[0] || 'General'
    await write([...list, { text: t, group: g, done: false }])
    setText('')
  }

  // Add row sits at the top so entering items is the first thing you reach.
  const addRow = (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-50 p-2 ring-1 ring-sand-200">
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="Add an item to pack or arrange…"
        className="min-w-0 flex-1 border-0 bg-white shadow-none ring-1 ring-sand-200"
        aria-label="New checklist item"
      />
      {knownGroups.length > 0 && (
        <select
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          className="h-9 shrink-0 rounded-lg border-0 bg-white px-2.5 text-sm text-ink-700 ring-1 ring-sand-200 focus:ring-2 focus:ring-ocean-500 focus:outline-none"
          aria-label="Group"
        >
          <option value="">{knownGroups[0]}</option>
          {knownGroups.slice(1).map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value={NEW_GROUP}>+ New group…</option>
        </select>
      )}
      {(knownGroups.length === 0 || group === NEW_GROUP) && (
        <Input
          value={newGroup}
          onChange={(e) => setNewGroup(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Group name"
          className="w-32 shrink-0 border-0 bg-white shadow-none ring-1 ring-sand-200"
          aria-label="New group name"
        />
      )}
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
        <div className="mt-4">{addRow}</div>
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
        <div className="flex shrink-0 items-center gap-1.5">
          {done > 0 && (
            <button onClick={clearDone} disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-sand-200 disabled:opacity-60">
              <Check className="size-3.5" /> Clear packed
            </button>
          )}
          {ai && (
            <button
              onClick={() => askAssistant(GENERATE_PROMPT)}
              className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-sand-200"
            >
              <RefreshCw className="size-3.5" /> Regenerate
            </button>
          )}
        </div>
      </div>

      {/* Overall progress */}
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={pct} aria-valuemax={100} aria-label="Checklist progress">
        <div className="h-full rounded-full bg-ocean-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      {stale && ai && <StaleBanner onRegenerate={() => askAssistant(GENERATE_PROMPT)} />}

      <div className="mt-4">{addRow}</div>

      <div className="mt-5 grid gap-x-8 gap-y-5 @2xl:grid-cols-2">
        {groups.map(([groupName, groupItems]) => {
          const groupDone = groupItems.filter((i) => i.done).length
          return (
            <div key={groupName} className="rounded-xl ring-1 ring-sand-200">
              <div className="flex items-center justify-between gap-2 border-b border-sand-200 px-3.5 py-2">
                <p className="text-[12px] font-semibold tracking-wide text-ink-700 uppercase">{groupName}</p>
                <span className="text-[11px] font-medium text-ink-400 tabular-nums">
                  {groupDone}/{groupItems.length}
                </span>
              </div>
              <ul className="divide-y divide-sand-100">
                {groupItems.map((it, i) => (
                  <li key={`${groupName}-${i}`} className="group/item flex items-center gap-1 px-1.5">
                    <button
                      onClick={() => toggle(it)}
                      disabled={saving}
                      className={cn('flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-sand-50 disabled:opacity-60', it.done && 'text-ink-400')}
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
          )
        })}
      </div>
    </div>
  )
}
