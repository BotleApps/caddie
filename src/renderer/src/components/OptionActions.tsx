import { Bookmark, BadgeCheck, Check, RotateCcw, X } from 'lucide-react'
import type { TripOption } from '@shared/types'
import { cn } from '@/lib/utils'

function Btn({ active, onClick, icon: Icon, children, tone = 'ocean', label }: { active?: boolean; onClick: () => void; icon: typeof Check; children: string; tone?: 'ocean' | 'sun' | 'plain'; label?: string }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:-translate-y-px',
        active
          ? tone === 'sun'
            ? 'bg-sun-100 text-sun-600'
            : 'bg-ocean-600 text-white'
          : 'border border-sand-300 bg-white text-ink-700 hover:border-ink-900'
      )}
    >
      <Icon className="size-3.5" /> {children}
    </button>
  )
}

/** Shortlist, choose, mark as booked or pass on one option. */
export function OptionActions({ option, className }: { option: TripOption; className?: string }) {
  const update = (patch: Partial<TripOption>): void => void window.api.options.update(option.id, patch)
  const passed = option.status === 'rejected'
  const booked = option.status === 'booked'
  return (
    <div role="group" aria-label="Option actions" className={cn('flex flex-wrap gap-1.5', className)}>
      {!passed && !booked && (
        <Btn tone="sun" active={option.status === 'shortlist'} icon={Bookmark} onClick={() => update({ status: option.status === 'shortlist' ? 'idea' : 'shortlist' })}>
          {option.status === 'shortlist' ? 'Shortlisted' : 'Shortlist'}
        </Btn>
      )}
      {!passed && (
        <Btn active={option.selected} icon={Check} onClick={() => (option.selected ? update({ selected: false }) : void window.api.options.choose(option.id))}>
          {option.selected ? 'In package' : 'Choose'}
        </Btn>
      )}
      {option.selected && <Btn active={booked} icon={BadgeCheck} onClick={() => update({ status: booked ? 'shortlist' : 'booked' })}>{booked ? 'Booked' : 'Mark booked'}</Btn>}
      {passed ? (
        <Btn icon={RotateCcw} onClick={() => update({ status: 'idea' })}>
          Restore
        </Btn>
      ) : (
        !booked && (
          <Btn icon={X} onClick={() => update({ status: 'rejected', selected: false })}>
            Pass
          </Btn>
        )
      )}
    </div>
  )
}
