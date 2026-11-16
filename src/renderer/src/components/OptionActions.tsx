import { Bookmark, BadgeCheck, Check, RotateCcw, X } from 'lucide-react'
import type { TripOption } from '@shared/types'
import { clashFor } from '@shared/overlap'
import { useTrip } from '@/lib/store'
import { togglePackage, updateStatus } from '@/lib/actions'
import { useOverlapConfirm } from '@/lib/useOverlapConfirm'
import { cn } from '@/lib/utils'

function Btn({ active, onClick, icon: Icon, children, tone = 'ocean', label, disabled }: { active?: boolean; onClick: () => void; icon: typeof Check; children: string; tone?: 'ocean' | 'sun' | 'plain'; label?: string; disabled?: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:-translate-y-px disabled:pointer-events-none disabled:opacity-40',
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
  const passed = option.status === 'rejected'
  const booked = option.status === 'booked'
  const { items, options } = useTrip()
  const clash = !booked ? clashFor(option, options, items) : null
  const overlap = useOverlapConfirm(clash)
  return (
    <div role="group" aria-label="Option actions" className={cn('flex flex-wrap gap-1.5', className)}>
      {!passed && !booked && (
        <Btn tone="sun" active={option.status === 'shortlist'} icon={Bookmark} onClick={() => updateStatus(option, option.status === 'shortlist' ? 'idea' : 'shortlist')}>
          {option.status === 'shortlist' ? 'Shortlisted' : 'Shortlist'}
        </Btn>
      )}
      {!passed && (
        <Btn active={option.selected} icon={Check} onClick={() => togglePackage(option)}>
          {option.selected ? 'In package' : 'Choose'}
        </Btn>
      )}
      {option.selected && (
        <Btn active={booked} icon={BadgeCheck} onClick={() => overlap.guard(() => updateStatus(option, booked ? 'shortlist' : 'booked'))}>
          {booked ? 'Booked' : 'Mark booked'}
        </Btn>
      )}
      {option.selected && clash && overlap.armed && (
        <p className="w-full text-xs text-coral-600">Overlaps "{clash.title}". Click Mark booked again to confirm.</p>
      )}
      {passed ? (
        <Btn icon={RotateCcw} onClick={() => updateStatus(option, 'idea')}>
          Restore
        </Btn>
      ) : (
        !booked && (
          <Btn icon={X} onClick={() => updateStatus(option, 'rejected', { selected: false })}>
            Pass
          </Btn>
        )
      )}
    </div>
  )
}
