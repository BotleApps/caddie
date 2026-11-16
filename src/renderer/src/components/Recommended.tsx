import { useMemo, useState } from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { Award } from 'lucide-react'
import { recommendationsFor, type Recommendation } from '@shared/recommend'
import { useTrip } from '@/lib/store'
import { cn } from '@/lib/utils'

export function useRecommendations(): Map<string, Recommendation> {
  const { options } = useTrip()
  return useMemo(() => recommendationsFor(options), [options])
}

export const useRecommendation = (optionId: string): Recommendation | undefined => useRecommendations().get(optionId)

export const recommendLabel = (rec: Recommendation): string => (rec.of > 1 ? `Recommended #${rec.rank}` : 'Recommended')

/** Marks an option the assistant picked; hover, focus or click shows why. */
export function RecommendedBadge({ rec, className }: { rec: Recommendation; className?: string }) {
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false)
  return (
    <TooltipPrimitive.Root open={hover || pinned} onOpenChange={setHover} delayDuration={120}>
      <TooltipPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={`${recommendLabel(rec)}: why`}
          aria-expanded={hover || pinned}
          onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
            setPinned((p) => !p)
          }}
          className={cn('flex items-center gap-1 rounded-full bg-sun-400 px-2.5 py-1 text-[11px] font-semibold text-ink-900 shadow-card transition hover:scale-105', className)}
        >
          <Award className="size-3.5" /> {rec.of > 1 ? `#${rec.rank}` : null}
        </button>
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={8}
          collisionPadding={12}
          onPointerDownOutside={() => setPinned(false)}
          onEscapeKeyDown={() => setPinned(false)}
          className="z-[60] max-w-[300px] animate-fade-in rounded-2xl bg-ink-900 px-4 py-3 text-white shadow-lift"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-sun-400 uppercase">
            <Award className="size-3.5" /> {recommendLabel(rec)} · picked from {rec.options}
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-white/90">{rec.reason || 'The assistant picked this as one of the best fits for your trip.'}</p>
          <TooltipPrimitive.Arrow className="fill-ink-900" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
