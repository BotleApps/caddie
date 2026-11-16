import { useEffect, useRef } from 'react'
import { useUi } from '@/lib/store'

const RING_FROM = '0 0 0 0 rgba(255, 107, 69, 0.55)'
const RING_TO = '0 0 0 12px rgba(255, 107, 69, 0)'

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function ping(el: Element | null): void {
  el?.animate([{ boxShadow: RING_FROM }, { boxShadow: RING_TO }], { duration: 700, easing: 'ease-out' })
}

/** Shows where a UI action went: a chip flies from the clicked control into the chat and the composer pulses. */
export function AskCue() {
  const cue = useUi((s) => s.askCue)
  const last = useRef<{ el: Element; at: number } | null>(null)

  useEffect(() => {
    const onDown = (e: PointerEvent): void => {
      const el = (e.target as Element | null)?.closest('button, a, [role="button"]')
      if (el) last.current = { el, at: Date.now() }
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [])

  useEffect(() => {
    if (!cue) return
    const clicked = last.current && Date.now() - last.current.at < 1500 && last.current.el.isConnected ? last.current.el : null
    const source = clicked ?? (document.activeElement instanceof HTMLButtonElement ? document.activeElement : null)
    const from = source?.getBoundingClientRect()
    if (source && !reduced()) ping(source)

    let tries = 0
    let timer: number
    let chip: HTMLElement | undefined
    const run = (): void => {
      const target = document.querySelector('[data-chat-composer]')
      if (!target) {
        if (++tries < 10) timer = window.setTimeout(run, 60)
        return
      }
      const to = target.getBoundingClientRect()
      if (reduced() || !from || !to.width) return ping(target)

      chip = document.createElement('div')
      chip.setAttribute('aria-hidden', 'true')
      chip.dataset.askCue = ''
      chip.className = 'pointer-events-none fixed z-[200] flex max-w-[280px] items-center gap-2 rounded-full bg-ink-900 px-3.5 py-2 text-xs font-medium text-white shadow-lift'
      const text = cue.prompt.length > 42 ? `${cue.prompt.slice(0, 42)}\u2026` : cue.prompt
      chip.innerHTML = '<span style="color:#ff6b45">\u2726</span><span class="truncate"></span>'
      chip.lastElementChild!.textContent = text
      Object.assign(chip.style, { left: `${from.left + from.width / 2}px`, top: `${from.top + from.height / 2}px` })
      document.body.appendChild(chip)

      const dx = to.left + Math.min(to.width / 2, 120) - (from.left + from.width / 2)
      const dy = to.top + to.height / 2 - (from.top + from.height / 2)
      const at = (x: number, y: number, s: number): string => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})`
      const anim = chip.animate(
        [
          { transform: at(0, 0, 0.8), opacity: 0 },
          { transform: at(0, -8, 1), opacity: 1, offset: 0.15 },
          { transform: at(dx * 0.55, dy * 0.55 - 70, 1), opacity: 1, offset: 0.55 },
          { transform: at(dx, dy, 0.55), opacity: 0.15 }
        ],
        { duration: 850, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
      )
      anim.onfinish = () => {
        chip?.remove()
        ping(target)
      }
    }
    timer = window.setTimeout(run, 30)
    return () => {
      window.clearTimeout(timer)
      chip?.remove()
    }
  }, [cue])

  return null
}
