import { useState } from 'react'
import type { TripOption } from '@shared/types'

/**
 * Two-step overlap check. The first call on a clash only arms the warning; the second call on the same clash runs `proceed`.
 * Without a clash, `guard` runs `proceed` straight away.
 */
export function useOverlapConfirm(clash: TripOption | null): { armed: boolean; guard: (proceed: () => void) => void } {
  const [armedFor, setArmedFor] = useState<string | null>(null)
  const armed = !!clash && armedFor === clash.id
  return {
    armed,
    guard(proceed: () => void): void {
      if (!clash || armed) {
        setArmedFor(null)
        proceed()
      } else {
        setArmedFor(clash.id)
      }
    }
  }
}

