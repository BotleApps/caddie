import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeCheck, Check, CheckCircle2, ChevronDown, Circle, CircleDot, Plus, Sparkles } from 'lucide-react'
import { formatMoney } from '@shared/domain'
import { summarizePackage, type MissingSlot, type PackageLine, type PackageSection } from '@shared/package'
import { formatDay } from '@shared/itinerary'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { KindIcon } from './kind'
import { cn } from '@/lib/utils'

const STATUS: Record<PackageLine['status'], { icon: typeof Check; cls: string; label: string }> = {
  booked: { icon: BadgeCheck, cls: 'text-ocean-600', label: 'Booked' },
  chosen: { icon: CheckCircle2, cls: 'text-ocean-500', label: 'Chosen' },
  shortlisted: { icon: CircleDot, cls: 'text-sun-600', label: 'Shortlisted, not chosen' },
  open: { icon: Circle, cls: 'text-ink-300', label: 'Not decided' },
  missing: { icon: Circle, cls: 'text-coral-500', label: 'Not planned' }
}

const STORAGE_KEY = 'wayfinder.packageCollapsed'

const unitShort = (s: PackageSection): string => (s.unit === 'nights' ? 'nights' : s.unit === 'legs' ? 'legs' : '')

function Progress({ section }: { section: PackageSection }) {
  const segments = section.unit !== 'nights' && section.expected > 0 && section.expected <= 12
  if (segments)
    return (
      <div className="mt-2.5 flex gap-1" role="progressbar" aria-valuenow={section.done} aria-valuemax={section.expected} aria-label={`${section.label} progress`}>
        {Array.from({ length: section.expected }, (_, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < section.done ? 'bg-ocean-500' : 'bg-sand-200')} />
        ))}
      </div>
    )
  return (
    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={section.pct} aria-valuemax={100} aria-label={`${section.label} progress`}>
      <div className={cn('h-full rounded-full transition-all', section.pct >= 100 ? 'bg-ocean-500' : 'bg-sky-500')} style={{ width: `${section.pct}%` }} />
    </div>
  )
}

/** Compact status of one part of the package, readable at a glance when the card is collapsed. */
function Chip({ section }: { section: PackageSection }) {
  const complete = section.expected > 0 && section.done >= section.expected
  const gaps = section.lines.filter((l) => l.status === 'missing').length
  const text = section.expected > 0 ? `${section.done}/${section.expected}` : '\u2013'
  return (
    <div
      className={cn('flex items-center gap-2 rounded-full py-1 pr-3 pl-1.5 text-xs', complete ? 'bg-ocean-600/30 text-ocean-100' : 'bg-white/10 text-white/85')}
      title={`${section.label}: ${section.expected > 0 ? `${section.done} of ${section.expected} ${section.unit}` : 'nothing planned'}${gaps ? `, ${gaps} not planned` : ''}`}
      aria-label={`${section.label} ${text}`}
    >
      <KindIcon kind={section.kind} className="size-5 rounded-full" />
      <span className="font-semibold tabular-nums">{text}</span>
      <span className="hidden text-white/50 @md:inline">{unitShort(section) || section.label.toLowerCase()}</span>
      {complete ? <Check className="size-3.5 text-ocean-200" /> : gaps > 0 ? <span className="size-1.5 rounded-full bg-coral-500" aria-hidden /> : null}
    </div>
  )
}

/** What the package holds and how complete each part is. Collapses to a one-row status bar. */
export function PackageCard() {
  const { trip, items, options } = useTrip()
  const { askAssistant } = useUi()
  const { ai } = useMode()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === '1')
  const summary = useMemo(() => (trip ? summarizePackage(trip, items, options) : null), [trip, items, options])
  if (!trip || !summary) return null
  const pct = trip.budget ? Math.min(100, (summary.total / trip.budget) * 100) : 0

  const toggle = (): void => {
    localStorage.setItem(STORAGE_KEY, collapsed ? '0' : '1')
    setCollapsed(!collapsed)
  }

  async function addMissing(section: PackageSection, slot: MissingSlot): Promise<void> {
    const item = await window.api.items.create(trip!.id, {
      kind: section.kind,
      title: slot.label,
      from: slot.from ?? '',
      to: slot.to ?? '',
      startDate: slot.date ?? null,
      stopId: slot.stopId ?? null
    })
    navigate(`/trip/${trip!.id}/need/${item.id}`)
  }

  return (
    <div className="@container overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-sand-200" aria-label="Package">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-ink-900 px-5 py-4 text-white @md:px-6">
        <div className="min-w-0">
          <p className="text-xs text-white/60">Your package</p>
          <p className="font-display text-2xl font-bold tabular-nums @md:text-3xl">{formatMoney(summary.total, trip.currency)}</p>
        </div>
        {trip.budget != null && (
          <div className="min-w-32 flex-1">
            <p className="truncate text-xs text-white/60">of {formatMoney(trip.budget, trip.currency)} budget</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className={cn('h-full rounded-full transition-all', summary.total > trip.budget ? 'bg-coral-500' : 'bg-ocean-200')} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        {collapsed && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Package status">
            {summary.sections.map((s) => (
              <Chip key={s.kind} section={s} />
            ))}
          </div>
        )}
        <button
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand package' : 'Collapse package'}
          className="ml-auto flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/20"
        >
          {collapsed ? 'Details' : 'Collapse'}
          <ChevronDown className={cn('size-3.5 transition-transform', !collapsed && 'rotate-180')} />
        </button>
        {!collapsed && summary.shortlisted > 0 && (
          <p className="basis-full rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">{summary.shortlisted} shortlisted, not in the package until chosen</p>
        )}
      </div>

      {!collapsed && (
        <div className="grid gap-px bg-sand-200 @2xl:grid-cols-3">
          {summary.sections.map((section) => (
            <div key={section.kind} className="bg-white p-5" aria-label={`${section.label} in package`}>
              <div className="flex items-center gap-2">
                <KindIcon kind={section.kind} className="size-7 rounded-lg" />
                <h3 className="font-display text-lg font-bold">{section.label}</h3>
                {section.expected > 0 && section.done >= section.expected && <CheckCircle2 className="size-4 text-ocean-600" />}
                <span className="ml-auto text-sm font-semibold text-ink-700 tabular-nums">{section.total > 0 ? formatMoney(section.total, trip.currency) : ''}</span>
              </div>
              {section.expected > 0 ? (
                <>
                  <p className="mt-3 font-display text-2xl font-bold tabular-nums">
                    {section.done}
                    <span className="text-base font-medium text-ink-400">
                      {' '}
                      of {section.expected} {section.unit}
                    </span>
                  </p>
                  <Progress section={section} />
                </>
              ) : (
                <p className="mt-3 text-sm text-ink-400">Nothing planned yet</p>
              )}

              <ul className="mt-4 space-y-1">
                {section.lines.map((line, i) => {
                  const s = STATUS[line.status]
                  const Icon = s.icon
                  const content = (
                    <>
                      <Icon className={cn('mt-0.5 size-4 shrink-0', s.cls)} aria-label={s.label} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[13px] leading-snug', line.status === 'missing' ? 'font-medium text-coral-600' : 'font-medium text-ink-900')}>
                          {line.option ? line.option.title : line.title}
                        </span>
                        <span className="block text-[11px] text-ink-400">
                          {[line.option ? line.title : '', line.when ? formatDay(line.when) : '', line.nights != null ? `${line.nights} night${line.nights === 1 ? '' : 's'}` : '', line.status === 'shortlisted' ? 'shortlisted' : '', line.status === 'missing' ? 'not planned' : '']
                            .filter(Boolean)
                            .join(' \u00b7 ')}
                        </span>
                      </span>
                      {line.total > 0 && <span className="shrink-0 text-xs text-ink-500 tabular-nums">{formatMoney(line.total, trip.currency)}</span>}
                    </>
                  )
                  return (
                    <li key={`${line.itemId ?? 'missing'}-${i}`}>
                      {line.itemId ? (
                        <button onClick={() => navigate(`/trip/${trip.id}/need/${line.itemId}`)} className="flex w-full items-start gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-sand-100">
                          {content}
                        </button>
                      ) : (
                        <div className="rounded-lg border border-dashed border-coral-500/40 bg-coral-50/40 px-1.5 py-1">
                          <div className="flex items-start gap-2">{content}</div>
                          <div className="mt-1 flex gap-1.5 pl-6">
                            {ai && line.missing && (
                              <button onClick={() => askAssistant(line.missing!.ask)} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
                                <Sparkles className="size-3 text-coral-500" /> Plan
                              </button>
                            )}
                            {line.missing && (
                              <button onClick={() => void addMissing(section, line.missing!)} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-ink-700 shadow-card transition hover:-translate-y-px">
                                <Plus className="size-3" /> Add
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
