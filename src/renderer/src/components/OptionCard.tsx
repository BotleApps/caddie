import { MapPin, Sparkles, Star } from 'lucide-react'
import { formatMoney, optionTotal, partyLabel, priceBasis } from '@shared/domain'
import type { Item, Trip, TripOption } from '@shared/types'
import { KindIcon, Rating } from './kind'
import { Tip } from './ui'
import { DealBadge } from './RichCards'
import { togglePackage } from '@/lib/actions'
import { cn } from '@/lib/utils'

export function OptionCard({
  option,
  item,
  trip,
  onOpen,
  compact,
  className
}: {
  option: TripOption
  item?: Item
  trip: Trip
  onOpen?: () => void
  compact?: boolean
  className?: string
}) {
  const total = optionTotal(option, trip)
  return (
    <div
      onClick={onOpen}
      className={cn(
        'group relative cursor-pointer rounded-xl border bg-white p-3 shadow-card transition hover:border-sand-300 hover:shadow-lift',
        option.selected ? 'border-ocean-200 ring-2 ring-ocean-500/30' : 'border-sand-200',
        // Muted without fading the text below readable contrast.
        option.status === 'rejected' && 'grayscale',
        className
      )}
    >
      {!compact && item && (
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-ink-400">
          <KindIcon kind={item.kind} className="size-5 rounded-md" />
          <span className="truncate">{item.title}</span>
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm leading-snug font-semibold text-ink-900">{option.title}</p>
          {option.provider && <p className="mt-0.5 truncate text-xs text-ink-500">{option.provider}</p>}
        </div>
        <Tip content={option.selected ? 'In package — click to remove' : 'Add to package'}>
          <button
            onClick={(e) => {
              e.stopPropagation()
              togglePackage(option)
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className={cn(
              'shrink-0 rounded-md p-1 transition',
              option.selected ? 'text-sun-400' : 'text-ink-300 opacity-0 group-hover:opacity-100 hover:text-sun-400'
            )}
            aria-label="Toggle package"
          >
            <Star className={cn('size-4', option.selected && 'fill-sun-400')} />
          </button>
        </Tip>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[15px] font-semibold tracking-tight text-ink-900 tabular-nums">{formatMoney(total, option.currency)}</span>
          <p className="truncate text-[11px] text-ink-400">{[priceBasis(option, trip), `for ${partyLabel(trip)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <Rating value={option.rating} count={compact ? undefined : option.reviewCount} />
      </div>
      {option.deals.length > 0 && <div className="mt-2"><DealBadge deals={option.deals} /></div>}
      {(option.location || option.source === 'ai') && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-400">
          {option.location && (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{option.location}</span>
            </span>
          )}
          {option.source === 'ai' && (
            <span className="ml-auto flex shrink-0 items-center gap-1 text-ink-400">
              <Sparkles className="size-3" /> AI{option.edited.length > 0 && ' · edited'}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
