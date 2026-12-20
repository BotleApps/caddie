import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ExternalLink, Globe, Loader2, Lock, Plus, RotateCw, Sparkles, X } from 'lucide-react'
import type { BrowserState } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { useMode } from '@/lib/settings'
import { Button, Tip } from '@/components/ui'

const QUICK_SITES = [
  { label: 'Google Flights', url: 'https://www.google.com/travel/flights' },
  { label: 'Booking.com', url: 'https://www.booking.com' },
  { label: 'Airbnb', url: 'https://www.airbnb.co.in' },
  { label: 'MakeMyTrip', url: 'https://www.makemytrip.com' },
  { label: 'Agoda', url: 'https://www.agoda.com' },
  { label: 'Tripadvisor', url: 'https://www.tripadvisor.in' },
  { label: 'GetYourGuide', url: 'https://www.getyourguide.com' },
  { label: 'IRCTC', url: 'https://www.irctc.co.in' }
]

export default function BrowsePage() {
  const { trip, items } = useTrip()
  const { askAssistant, newOption, modals } = useUi()
  const { ai } = useMode()
  const [state, setState] = useState<BrowserState | null>(null)
  const [address, setAddress] = useState('')
  const [editing, setEditing] = useState(false)
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void window.api.browser.getState().then(setState)
    return window.api.browser.onState(setState)
  }, [])

  useEffect(() => {
    if (!editing) setAddress(state?.url ?? '')
  }, [state?.url, editing])

  const blank = !state?.url || state.url === 'about:blank'

  // Keep the native browser view glued to the placeholder; hide it under modals or when blank.
  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return
    const sync = (): void => {
      const r = el.getBoundingClientRect()
      void window.api.browser.setBounds(modals > 0 || blank ? null : { x: r.left, y: r.top, width: r.width, height: r.height })
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    window.addEventListener('resize', sync)
    // Moving the chat to the other side slides the layout without resizing this host, so re-measure after it settles.
    window.addEventListener('animationend', sync, true)
    window.addEventListener('transitionend', sync, true)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', sync)
      window.removeEventListener('animationend', sync, true)
      window.removeEventListener('transitionend', sync, true)
      void window.api.browser.setBounds(null)
    }
  }, [modals, blank])

  const go = (url: string): void => {
    if (!url.trim()) return
    setEditing(false)
    void window.api.browser.navigate(url)
  }

  const place = trip?.destinations[0] ?? 'the destination'

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-sand-200 bg-sand-50 px-3 py-2">
        <Button variant="ghost" size="icon-sm" disabled={!state?.canGoBack} onClick={() => void window.api.browser.back()} aria-label="Back">
          <ArrowLeft />
        </Button>
        <Button variant="ghost" size="icon-sm" disabled={!state?.canGoForward} onClick={() => void window.api.browser.forward()} aria-label="Forward">
          <ArrowRight />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => void (state?.loading ? window.api.browser.stop() : window.api.browser.reload())}
          aria-label={state?.loading ? 'Stop' : 'Reload'}
        >
          {state?.loading ? <X /> : <RotateCw />}
        </Button>
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            go(address)
          }}
        >
          {state?.loading ? (
            <Loader2 className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 animate-spin text-ocean-600" />
          ) : state?.url.startsWith('https://') ? (
            <Lock className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-400" />
          ) : (
            <Globe className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-400" />
          )}
          <input
            aria-label="Address or search"
            value={address}
            onFocus={(e) => {
              setEditing(true)
              e.target.select()
            }}
            onBlur={() => setEditing(false)}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Search or enter a website"
            className="h-8 w-full rounded-lg border border-sand-300 bg-white pr-3 pl-8 text-[13px] focus:border-ocean-500 focus:ring-3 focus:ring-ocean-500/15 focus:outline-none"
          />
        </form>
        <Tip content="Save this page as an option">
          <Button
            variant="outline"
            size="sm"
            disabled={blank || !items.length}
            onClick={() => newOption({ title: state?.title, url: state?.url, status: 'idea' })}
          >
            <Plus /> Save as option
          </Button>
        </Tip>
        {ai && (
          <Button
            variant="primary"
            size="sm"
            disabled={blank}
            onClick={() => askAssistant('Add the options on the page I have open in the research browser to my plan.')}
          >
            <Sparkles /> Extract options
          </Button>
        )}
        <Tip content="Open in your default browser">
          <Button variant="ghost" size="icon-sm" disabled={blank} onClick={() => state?.url && window.open(state.url, '_blank')}>
            <ExternalLink />
          </Button>
        </Tip>
      </div>

      {state?.agentActive && (
        <div className="flex shrink-0 items-center gap-2 bg-ocean-600 px-4 py-1.5 text-xs font-medium text-white">
          <Sparkles className="size-3.5" />
          The assistant is browsing. Watch along and avoid clicking in the page; it will ask you if it needs you to log in.
          <span className="ml-auto flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 animate-pulse rounded-full bg-white/80" style={{ animationDelay: `${i * 150}ms` }} />
            ))}
          </span>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        {blank && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-ocean-50 text-ocean-600">
              <Globe className="size-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-semibold">Research browser</h2>
            <p className="mt-1 max-w-lg text-sm text-ink-500">
              A real Chromium window with its own saved profile — sign in once to booking sites and stay signed in. The assistant can
              search, read pages and pull options into your plan while you watch. It never books or pays.
            </p>
            <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
              {QUICK_SITES.map((s) => (
                <button
                  key={s.label}
                  onClick={() => go(s.url)}
                  className="rounded-full border border-sand-300 bg-white/70 px-3.5 py-1.5 text-sm text-ink-700 transition hover:border-ocean-200 hover:bg-ocean-50"
                >
                  {s.label}
                </button>
              ))}
            </div>
            {ai && (
              <Button
                variant="accent"
                className="mt-6"
                onClick={() => askAssistant(`Research real stays in ${place} for my dates.`)}
              >
                <Sparkles /> Let the assistant research {place}
              </Button>
            )}
          </div>
        )}
        <div ref={hostRef} className="pointer-events-none absolute inset-0" />
      </div>
    </div>
  )
}
