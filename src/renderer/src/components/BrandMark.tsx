import logoUrl from '@/assets/logo.svg'
import { cn } from '@/lib/utils'

/** Porcelain's transparent Magic Cove mark for the light app interface. */
export function BrandMark({ className }: { className?: string }) {
  return <img src={logoUrl} alt="" aria-hidden="true" draggable={false} className={cn('inline-block size-6 shrink-0 object-contain', className)} />
}
