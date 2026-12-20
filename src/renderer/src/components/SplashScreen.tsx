import { useEffect, useState } from 'react'
import appIconUrl from '@/assets/app-icon.svg'
import { useSettings } from '@/lib/settings'
import { cn } from '@/lib/utils'

const SPLASH_KEY = 'caddie.splashShown'
const SPLASH_DURATION_MS = 1150
const FADE_DURATION_MS = 280

export function SplashScreen() {
  const settings = useSettings((s) => s.settings)
  const [alreadyShown] = useState(() => {
    try {
      return sessionStorage.getItem(SPLASH_KEY) === '1'
    } catch {
      return false
    }
  })
  const [minElapsed, setMinElapsed] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [done, setDone] = useState(alreadyShown)

  useEffect(() => {
    if (done) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const timer = window.setTimeout(() => setMinElapsed(true), reduced ? 240 : SPLASH_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [done])

  useEffect(() => {
    if (done || !settings) return
    if (settings.skipSplash) {
      try {
        sessionStorage.setItem(SPLASH_KEY, '1')
      } catch {
        // ignore storage errors
      }
      setDone(true)
      return
    }
    if (!minElapsed) return
    setExiting(true)
  }, [done, settings, minElapsed])

  useEffect(() => {
    if (!exiting || done) return
    try {
      sessionStorage.setItem(SPLASH_KEY, '1')
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => setDone(true), FADE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [exiting, done])

  useEffect(() => {
    if (done || exiting || !settings) return
    const dismiss = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') setExiting(true)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [done, exiting, settings])

  if (done) return null

  return (
    <div
      data-testid="splash-screen"
      role="status"
      aria-label="Loading Caddie"
      onClick={() => {
        if (settings) setExiting(true)
      }}
      className={cn(
        'fixed inset-0 z-50 flex flex-col overflow-hidden bg-sand-100 transition-opacity duration-300 ease-out',
        exiting && 'pointer-events-none opacity-0'
      )}
    >
      {/* Keep macOS window drag region active while splash is visible */}
      <div className="drag h-14 shrink-0" />

      {/* Warm porcelain backdrop with Magic Cove sunrise & lagoon washes */}
      <div className="pointer-events-none absolute inset-0">
        <div className="hero-dots absolute inset-0 opacity-80" />
        <div className="absolute top-1/2 left-1/2 h-[540px] w-[760px] -translate-x-1/2 -translate-y-1/2 animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(255,107,69,0.16),rgba(255,184,28,0.12)_48%,transparent)]" />
        <div className="absolute top-[52%] left-[54%] h-[420px] w-[520px] -translate-x-1/2 -translate-y-1/2 animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(18,165,143,0.15),transparent)] [animation-delay:-6s]" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-8 pb-14 text-center">
        <div className="animate-splash-mark relative flex items-center justify-center">
          <div className="absolute -inset-5 rounded-[34px] bg-gradient-to-tr from-coral-500/20 via-sun-400/20 to-ocean-500/20 blur-xl" />
          <img
            src={appIconUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="relative size-24 rounded-[22px] shadow-lift"
          />
        </div>

        <h1 className="animate-rise mt-6 font-display text-4xl font-extrabold tracking-tight text-ink-900 [animation-delay:80ms]">
          Caddie
        </h1>
        <p className="animate-rise mt-2 max-w-sm text-[15px] text-ink-500 [animation-delay:140ms]">
          Local-first travel planning workbench
        </p>

        <div
          aria-hidden="true"
          className="animate-rise mt-8 h-1 w-40 overflow-hidden rounded-full bg-sand-200/90 [animation-delay:180ms]"
        >
          <div className="animate-splash-bar h-full w-full origin-left rounded-full bg-gradient-to-r from-coral-500 via-sun-400 to-ocean-500" />
        </div>
      </div>
    </div>
  )
}
