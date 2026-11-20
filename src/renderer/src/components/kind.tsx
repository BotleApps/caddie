import { BedDouble, Car, Compass, Pencil, Plane, Sparkles, Star, User } from 'lucide-react'
import type { ItemKind, TripOption } from '@shared/types'
import { cn } from '@/lib/utils'

/** Who made an option: the assistant or the user, and whether the user changed an AI suggestion. */
export function SourceBadge({ option, compact, className }: { option: Pick<TripOption, 'source' | 'edited'>; compact?: boolean; className?: string }) {
  const ai = option.source === 'ai'
  const edited = ai && option.edited.length > 0
  const Icon = ai ? Sparkles : User
  const label = compact ? (ai ? (edited ? 'AI · edited' : 'AI') : 'You') : ai ? 'Suggested by AI' : 'Added by you'
  return (
    <span
      title={ai ? (edited ? 'Suggested by AI, edited by you' : 'Suggested by AI') : 'Added by you'}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
        compact ? 'bg-white/90 text-ink-700 shadow-card' : ai ? 'bg-ocean-50 text-ocean-700 ring-1 ring-ocean-100' : 'bg-sand-200 text-ink-700',
        className
      )}
    >
      <Icon className="size-3" />
      {label}
      {edited && compact && <Pencil className="size-2.5" />}
    </span>
  )
}

export const KIND_STYLE: Record<ItemKind, { icon: typeof Plane; chip: string; dot: string; label: string }> = {
  transport: { icon: Plane, chip: 'bg-sky-50 text-sky-600 ring-sky-100', dot: 'bg-sky-500', label: 'Transport' },
  stay: { icon: BedDouble, chip: 'bg-ocean-50 text-ocean-700 ring-ocean-100', dot: 'bg-ocean-500', label: 'Stay' },
  activity: { icon: Compass, chip: 'bg-coral-50 text-coral-600 ring-coral-100', dot: 'bg-coral-500', label: 'Activity' }
}

export function KindIcon({ kind, className, transfer }: { kind: ItemKind; className?: string; transfer?: boolean }) {
  if (transfer) {
    return (
      <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 ring-1 ring-sky-200', className)}>
        <Car className="size-3.5" />
      </span>
    )
  }
  const { icon: Icon, chip } = KIND_STYLE[kind]
  return (
    <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-lg ring-1', chip, className)}>
      <Icon className="size-3.5" />
    </span>
  )
}

export function Rating({ value, count, className }: { value: number | null; count?: number | null; className?: string }) {
  if (value == null) return <span className={cn('text-xs text-ink-400', className)}>No rating</span>
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium text-ink-700', className)}>
      <Star className="size-3.5 fill-sun-400 text-sun-400" />
      {value.toFixed(1)}
      {count != null && <span className="font-normal text-ink-400">({count.toLocaleString()})</span>}
    </span>
  )
}

export function ScoreRing({ value, size = 36 }: { value: number | null; size?: number }) {
  const r = size / 2 - 3
  const c = 2 * Math.PI * r
  const pct = value == null ? 0 : Math.max(0, Math.min(1, value / 10))
  const color = value == null ? 'var(--color-sand-300)' : value >= 7.5 ? 'var(--color-ocean-500)' : value >= 5 ? 'var(--color-sun-400)' : 'var(--color-coral-500)'
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-sand-200)" strokeWidth={3} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 300ms ease' }}
        />
      </svg>
      <span className="absolute text-[11px] font-semibold text-ink-800">{value == null ? '–' : value.toFixed(1)}</span>
    </span>
  )
}
