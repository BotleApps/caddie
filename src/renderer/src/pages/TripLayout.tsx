import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Columns3,
  FileDown,
  Globe,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  MapPin,
  PanelRightClose,
  Pencil,
  Scale,
  Sparkles,
  Sun,
  Ticket,
  Users,
  Wallet
} from 'lucide-react'
import { formatDateRange, formatMoney, nightsBetween, optionTotal, travellerCount } from '@shared/domain'
import type { Item, Trip, TripOption } from '@shared/types'
import { TopBar } from '@/components/TopBar'
import { BrandMark } from '@/components/BrandMark'
import { TripDialog } from '@/components/TripDialog'
import { ChatPanel } from '@/components/ChatPanel'
import { OptionDialog } from '@/components/OptionDialog'
import { BudgetPlanDialog } from '@/components/BudgetPlanDialog'
import { Button, Tip } from '@/components/ui'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { toast, useToasts } from '@/lib/toast'
import { cn } from '@/lib/utils'
import OverviewPage from './OverviewPage'
import TripHome from './TripHome'

const CLASSIC_TABS = [
  { to: '', label: 'Plan', icon: LayoutDashboard, end: true },
  { to: 'board', label: 'Board', icon: Columns3 },
  { to: 'compare', label: 'Compare', icon: Scale },
  { to: 'itinerary', label: 'Itinerary', icon: CalendarRange },
  { to: 'prepare', label: 'Prepare', icon: ListChecks },
  { to: 'summary', label: 'Summary', icon: Sun },
  { to: 'offers', label: 'Offers', icon: Ticket },
  { to: 'map', label: 'Map', icon: MapIcon },
  { to: 'budget', label: 'Budget', icon: Wallet },
  { to: 'browse', label: 'Browse', icon: Globe }
]

export function TripIndex() {
  return useMode().mode === 'ai' ? <TripHome /> : <OverviewPage />
}

function useAgentBrowsing(): boolean {
  const [active, setActive] = useState(false)
  useEffect(() => window.api.browser.onState((s) => setActive(s.agentActive)), [])
  return active
}

function useExportPdf(trip: Trip): { exporting: boolean; run: (scope?: 'itinerary' | 'everything') => Promise<void> } {
  const [exporting, setExporting] = useState(false)
  return {
    exporting,
    run: async (scope: 'itinerary' | 'everything' = 'itinerary') => {
      setExporting(true)
      try {
        await window.api.exportPdf(trip.id, scope)
      } finally {
        setExporting(false)
      }
    }
  }
}

export default function TripLayout() {
  const { tripId } = useParams<{ tripId: string }>()
  const { trip, loading, load, refresh } = useTrip()
  const { mode } = useMode()
  const tripDialog = useUi((s) => s.tripDialog)
  const setTripDialog = useUi((s) => s.setTripDialog)

  useEffect(() => {
    if (!tripId) return
    void load(tripId)
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = window.api.onDataChanged((id) => {
      if (id !== tripId) return
      clearTimeout(timer)
      timer = setTimeout(() => void refresh(), 60)
    })
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [tripId, load, refresh])

  if (!trip) {
    return (
      <div className="flex h-full flex-col">
        <TopBar />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-ink-400">
          {loading ? (
            'Loading trip…'
          ) : (
            <>
              <span>This trip no longer exists.</span>
              <Link to="/" className="font-semibold text-ocean-700 hover:underline">
                Back to all trips
              </Link>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {mode === 'ai' ? <AiLayout trip={trip} /> : <ClassicLayout trip={trip} />}
      <TripDialog
        open={tripDialog}
        onOpenChange={setTripDialog}
        trip={trip}
        onSubmit={async (input) => {
          await window.api.trips.update(trip.id, input)
          toast.success('Trip details saved')
        }}
      />
      <OptionDialog />
      <BudgetPlanDialog />
    </>
  )
}

type PanelView = 'split' | 'chat' | 'canvas'
type ChatSide = 'left' | 'right'
type Layout = { chatWidth: number; view: PanelView; side: ChatSide; sized: boolean }
const LAYOUT_KEY = 'wayfinder.layout'
const DEFAULT_CHAT_WIDTH = 440
const MIN_CHAT = 320
const MIN_CANVAS = 480

function loadLayout(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}') as { chatWidth?: number; view?: PanelView; side?: ChatSide; sized?: boolean }
    return {
      chatWidth: Math.min(900, Math.max(MIN_CHAT, saved.chatWidth ?? DEFAULT_CHAT_WIDTH)),
      view: saved.view === 'chat' || saved.view === 'canvas' ? saved.view : 'split',
      side: saved.side === 'right' ? 'right' : 'left',
      sized: saved.sized === true
    }
  } catch {
    return { chatWidth: DEFAULT_CHAT_WIDTH, view: 'split', side: 'left', sized: false }
  }
}

/** Item ids whose record or any option under them differs between two snapshots. */
function changedItemIds(before: { items: Item[]; options: TripOption[] }, after: { items: Item[]; options: TripOption[] }): string[] {
  const ids = new Set<string>()
  const prevItems = new Map(before.items.map((i) => [i.id, JSON.stringify(i)]))
  for (const i of after.items) if (prevItems.get(i.id) !== JSON.stringify(i)) ids.add(i.id)
  for (const i of before.items) if (!after.items.some((n) => n.id === i.id)) ids.add(i.id)
  const prevOptions = new Map(before.options.map((o) => [o.id, JSON.stringify(o)]))
  for (const o of after.options) if (prevOptions.get(o.id) !== JSON.stringify(o)) ids.add(o.itemId)
  for (const o of before.options) if (!after.options.some((n) => n.id === o.id)) ids.add(o.itemId)
  return [...ids]
}

/** Chat on the left, a live trip canvas on the right. Drag the divider to resize; either side can take the whole window. */
function AiLayout({ trip }: { trip: Trip }) {
  const { items, options } = useTrip()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const agentBrowsing = useAgentBrowsing()
  const pdf = useExportPdf(trip)
  const setTripDialog = useUi((s) => s.setTripDialog)
  const [layout, setLayout] = useState(loadLayout)
  const [resizing, setResizing] = useState(false)
  const rowRef = useRef<HTMLElement>(null)
  const { chatWidth, view, side, sized: userSized } = layout
  const [sliding, setSliding] = useState(false)
  const busy = useUi((s) => s.assistantBusy)
  const pathRef = useRef(pathname)
  pathRef.current = pathname
  const originRef = useRef<string | null>(null)
  const [flashTab, setFlashTab] = useState<string | null>(null)
  const flashTimer = useRef<number>(0)
  const focusTimer = useRef<number>(0)
  const snapRef = useRef<{ items: Item[]; options: TripOption[] } | null>(null)
  const setFocusIds = useUi((s) => s.setFocusIds)

  // Changes the assistant makes to what you are looking at are announced, with a way back.
  function announce(tab: string | null, text: string, back?: string): void {
    window.clearTimeout(flashTimer.current)
    setFlashTab(tab)
    flashTimer.current = window.setTimeout(() => setFlashTab(null), 2200)
    toast.info(text, { action: back ? { label: 'Go back', run: () => navigate(back) } : undefined })
  }
  useEffect(() => () => window.clearTimeout(flashTimer.current), [])
  const [rowWidth, setRowWidth] = useState(0)
  const shownChat = rowWidth ? Math.max(MIN_CHAT, Math.min(chatWidth, rowWidth - MIN_CANVAS)) : chatWidth
  const busyChat = rowWidth ? Math.max(MIN_CHAT, Math.min(Math.round(rowWidth / 2), rowWidth - MIN_CANVAS)) : chatWidth
  const effectiveChat = busy && !userSized ? Math.max(shownChat, busyChat) : shownChat

  useEffect(() => {
    const el = rowRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setRowWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)), [layout])
  useEffect(() => {
    useToasts.getState().setChatSide(view === 'canvas' ? null : side)
    return () => useToasts.getState().setChatSide(null)
  }, [side, view])
  const setView = (v: PanelView): void => setLayout((l) => ({ ...l, view: v }))
  const setWidth = (w: number): void => setLayout((l) => ({ ...l, chatWidth: w, sized: true }))
  // Moves the chat between the left and right edges; the chat slides in from the side it lands on.
  function switchSide(): void {
    setLayout((l) => ({ ...l, side: l.side === 'left' ? 'right' : 'left' }))
    setSliding(true)
  }
  useEffect(() => {
    if (!sliding) return
    const t = window.setTimeout(() => setSliding(false), 340)
    return () => window.clearTimeout(t)
  }, [sliding])

  function startResize(e: ReactPointerEvent): void {
    e.preventDefault()
    const row = rowRef.current
    if (!row) return
    const box = row.getBoundingClientRect()
    const max = box.width - MIN_CANVAS
    const { modalOpened, modalClosed } = useUi.getState()
    setResizing(true)
    modalOpened() // the native research view would swallow the drag, so hide it meanwhile
    const move = (ev: PointerEvent): void => {
      const span = side === 'left' ? ev.clientX - box.left : box.right - ev.clientX
      setWidth(Math.round(Math.min(Math.max(span, MIN_CHAT), Math.max(MIN_CHAT, max))))
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setResizing(false)
      modalClosed()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const here = pathname.split('/')[3] ?? ''
  const tabs = useMemo(() => {
    const hasCompare = items.some((i) => options.filter((o) => o.itemId === i.id && o.status !== 'rejected').length > 1)
    const hasDates = !!trip.startDate && !!trip.endDate
    return [
      { to: '', label: 'Trip', icon: LayoutDashboard, show: true, end: true },
      { to: 'compare', label: 'Compare', icon: Scale, show: hasCompare },
      { to: 'itinerary', label: 'Itinerary', icon: CalendarRange, show: hasDates },
      { to: 'prepare', label: 'Prepare', icon: ListChecks, show: items.length > 0 || trip.stops.length > 0 || trip.prepareChecklist.length > 0 },
      { to: 'summary', label: 'Summary', icon: Sun, show: items.length > 0 || trip.stops.length > 0 || !!trip.summary },
      { to: 'offers', label: 'Offers', icon: Ticket, show: items.length > 0 || trip.stops.length > 0 || trip.passes.length > 0 },
      { to: 'map', label: 'Map', icon: MapIcon, show: options.length > 0 },
      { to: 'budget', label: 'Budget', icon: Wallet, show: options.some((o) => o.selected || o.status === 'booked') },
      { to: 'browse', label: 'Browser', icon: Globe, show: true }
    ].filter((t) => t.show || t.to === here)
  }, [items, options, trip.startDate, trip.endDate, trip.stops, trip.prepareChecklist, trip.summary, trip.passes, here])

  // While the assistant works the trip view is locked; when it finishes, go back to where the request came from.
  useEffect(() => {
    if (busy) {
      originRef.current = pathRef.current
      snapRef.current = { items, options }
      return
    }
    const origin = originRef.current
    originRef.current = null
    const before = snapRef.current
    snapRef.current = null
    if (!origin) return
    const tab = tabs.find((t) => t.to === (origin.split('/')[3] ?? ''))?.label ?? null
    if (origin !== pathRef.current) navigate(origin)
    announce(tab, 'Done. Here is what I found')
    const changed = before ? changedItemIds(before, { items, options }) : []
    if (changed.length) {
      setFocusIds(changed)
      window.clearTimeout(focusTimer.current)
      focusTimer.current = window.setTimeout(() => setFocusIds([]), 2600)
    }
    // only on the busy transition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy])

  // When the assistant starts researching, bring its browser into view, and say so.
  useEffect(() => {
    if (!agentBrowsing) return
    const wasChat = view === 'chat'
    if (wasChat) setView('split')
    if (here !== 'browse') {
      announce('Browser', 'The assistant opened the browser to research')
      navigate('browse')
    } else if (wasChat) announce(null, 'Showing the trip next to the chat')
    // only on the false -> true transition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentBrowsing])

  // An ask from the trip view must be able to reach the chat.
  const askCue = useUi((s) => s.askCue)
  useEffect(() => {
    if (askCue && view === 'canvas') setView('split')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askCue])

  const hasPackage = options.some((o) => o.selected || o.status === 'booked')
  const rail = 'flex w-11 shrink-0 flex-col items-center gap-3 rounded-3xl border border-sand-200 bg-white py-3 shadow-card'

  return (
    <div className="flex h-full flex-col">
      <TopBar>
        <ChevronRight className="size-4 shrink-0 text-ink-300" />
        <span className="min-w-0 truncate font-medium text-ink-800">{trip.name === 'New trip' ? 'New trip' : trip.name}</span>
      </TopBar>
      {/* The whole chat-and-canvas row is the page's main landmark, so the resize handle sits inside it too. */}
      <main ref={rowRef} className={cn('flex min-h-0 flex-1 pb-3', side === 'left' ? 'pr-3 pl-1' : 'flex-row-reverse pr-1 pl-3')}>
        <h1 className="sr-only">{trip.name}</h1>
        {view === 'canvas' && (
          <div className={cn(rail, side === 'left' ? 'mr-3' : 'ml-3')}>
            <Tip content="Open the assistant">
              <button aria-label="Open assistant" onClick={() => setView('split')} className="flex size-8 items-center justify-center rounded-full">
                <BrandMark className="size-8" />
              </button>
            </Tip>
          </div>
        )}

        {/* The chat stays mounted in every view so drafts, attachments and scroll position survive. */}
        <div
          className={cn('min-w-0', view === 'chat' ? 'flex-1' : 'shrink-0', view === 'canvas' && 'hidden', !resizing && 'transition-[width] duration-300', sliding && (side === 'left' ? 'animate-slide-in-left' : 'animate-slide-in-right'))}
          style={view === 'split' ? { width: effectiveChat } : undefined}
        >
          <ChatPanel
            trip={trip}
            variant="main"
            maximized={view === 'chat'}
            onToggleMax={() => setView(view === 'chat' ? 'split' : 'chat')}
            onSwitchSide={switchSide}
            switchTip={side === 'left' ? 'Move the assistant to the right' : 'Move the assistant to the left'}
          />
        </div>

        {view === 'split' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize chat"
            aria-valuenow={chatWidth}
            aria-valuemin={MIN_CHAT}
            tabIndex={0}
            onPointerDown={startResize}
            onDoubleClick={() => setWidth(DEFAULT_CHAT_WIDTH)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setWidth(Math.max(MIN_CHAT, chatWidth - (side === 'left' ? 24 : -24)))
              if (e.key === 'ArrowRight') setWidth(chatWidth + (side === 'left' ? 24 : -24))
            }}
            className="group relative w-3 shrink-0 cursor-col-resize focus:outline-none"
          >
            <span className={cn('absolute inset-y-6 left-1/2 w-1 -translate-x-1/2 rounded-full transition', resizing ? 'bg-ocean-500' : 'bg-transparent group-hover:bg-sand-300 group-focus-visible:bg-ocean-500')} />
          </div>
        )}

        <section className={cn('@container min-w-0 flex-col overflow-hidden rounded-3xl border border-sand-200 bg-white shadow-lift', view === 'chat' ? 'hidden' : 'flex flex-1')}>
          <div className="flex shrink-0 items-center gap-1 border-b border-sand-200 px-3">
            <nav className="no-scrollbar flex items-center overflow-x-auto" inert={busy}>
              {tabs.map(({ to, label, end }) => (
                <NavLink
                  key={label}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'animate-pop-in -mb-px border-b-2 px-3.5 py-3 text-[13.5px] font-medium whitespace-nowrap transition',
                      flashTab === label && 'animate-tab-flash rounded-t-lg',
                      isActive || (label === 'Trip' && here === 'need') ? 'border-ink-900 text-ink-900' : 'border-transparent text-ink-500 hover:text-ink-900'
                    )
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {busy && (
                <div role="status" className="mr-1 flex items-center gap-2 rounded-full bg-ink-900 py-1 pr-1 pl-3 text-xs font-medium text-white shadow-card">
                  <Loader2 className="size-3.5 animate-spin" />
                  <span className="hidden @3xl:inline">Working on your plan. The view is locked until it is done</span>
                  <button onClick={() => void window.api.chat.stop(trip.id)} className="rounded-full bg-white/15 px-2.5 py-1 transition hover:bg-white/25">
                    Stop
                  </button>
                </div>
              )}
              <div className="flex items-center gap-1" inert={busy}>
              <Tip content="Edit trip details">
                <Button variant="ghost" size="icon" aria-label="Edit trip details" onClick={() => setTripDialog(true)}>
                  <Pencil />
                </Button>
              </Tip>
              {hasPackage && (
                <Tip content="Download itinerary PDF">
                  <Button variant="ghost" size="icon" aria-label="Download itinerary PDF" disabled={pdf.exporting} onClick={() => void pdf.run('itinerary')}>
                    {pdf.exporting ? <Loader2 className="animate-spin" /> : <FileDown />}
                  </Button>
                </Tip>
              )}
              <Tip content="Download everything as PDF">
                <Button variant="ghost" size="icon" aria-label="Download everything PDF" disabled={pdf.exporting} onClick={() => void pdf.run('everything')}>
                  <Archive />
                </Button>
              </Tip>
              <Tip content={view === 'canvas' ? 'Restore split view' : 'Maximize trip view'}>
                <Button variant="ghost" size="icon" aria-label={view === 'canvas' ? 'Restore trip view' : 'Maximize trip view'} onClick={() => setView(view === 'canvas' ? 'split' : 'canvas')}>
                  {view === 'canvas' ? <Minimize2 /> : <Maximize2 />}
                </Button>
              </Tip>
              </div>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <div key={here} className="h-full animate-fade-in" inert={busy}>
              <Outlet />
            </div>
          </div>
        </section>

        {view === 'chat' && (
          <div className={cn(rail, side === 'left' ? 'ml-3' : 'mr-3')}>
            <Tip content="Show the trip">
              <button aria-label="Show trip" onClick={() => setView('split')} className="flex size-8 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition hover:bg-sand-200">
                <LayoutDashboard className="size-4" />
              </button>
            </Tip>
          </div>
        )}
      </main>
    </div>
  )
}

/** The conventional layout: every view as a tab, with the assistant as an optional side panel. */
function ClassicLayout({ trip }: { trip: Trip }) {
  const options = useTrip((s) => s.options)
  const { ai } = useMode()
  const chatOpen = useUi((s) => s.chatOpen)
  const setChatOpen = useUi((s) => s.setChatOpen)
  const setTripDialog = useUi((s) => s.setTripDialog)
  const { pathname } = useLocation()
  const agentBrowsing = useAgentBrowsing()
  const pdf = useExportPdf(trip)

  useEffect(() => {
    useToasts.getState().setChatSide(ai && chatOpen ? 'right' : null)
    return () => useToasts.getState().setChatSide(null)
  }, [ai, chatOpen])

  const packageTotal = useMemo(
    () => options.filter((o) => o.selected || o.status === 'booked').reduce((sum, o) => sum + (optionTotal(o, trip) ?? 0), 0),
    [trip, options]
  )
  const nights = nightsBetween(trip.startDate, trip.endDate)
  const budgetPct = trip.budget ? Math.min(100, (packageTotal / trip.budget) * 100) : null

  return (
    <div className="flex h-full flex-col">
      <TopBar
        right={
          <>
            {agentBrowsing && !pathname.endsWith('/browse') && (
              <Link to="browse">
                <Button variant="outline" size="sm" className="border-ocean-200 text-ocean-700">
                  <span className="size-2 animate-pulse rounded-full bg-ocean-500" /> Browsing live
                </Button>
              </Link>
            )}
            {ai && (
              <Button variant={chatOpen ? 'subtle' : 'primary'} size="sm" onClick={() => setChatOpen(!chatOpen)}>
                {chatOpen ? <PanelRightClose /> : <Sparkles />}
                {chatOpen ? 'Hide assistant' : 'Assistant'}
              </Button>
            )}
          </>
        }
      >
        <ChevronRight className="size-4 shrink-0 text-ink-300" />
        <span className="min-w-0 truncate font-medium text-ink-800">{trip.name}</span>
        <nav className="ml-2 flex shrink-0 items-center gap-0.5 rounded-lg bg-sand-200/60 p-0.5">
          {CLASSIC_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={label}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium transition',
                  isActive ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-800'
                )
              }
            >
              <Icon className="size-3.5" />
              {label}
            </NavLink>
          ))}
        </nav>
      </TopBar>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <section aria-label="Trip details" className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-y border-sand-200 bg-white px-6 py-1.5 text-xs text-ink-600">
            <span className="flex items-center gap-1">
              <MapPin className="size-3.5 text-ocean-600" />
              {trip.destinations.join(' · ') || <span className="text-ink-400">Add a destination</span>}
            </span>
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5 text-ocean-600" />
              {formatDateRange(trip.startDate, trip.endDate)}
              {nights != null && <span className="text-ink-400">· {nights} nights</span>}
            </span>
            <span className="flex items-center gap-1">
              <Users className="size-3.5 text-ocean-600" />
              {travellerCount(trip)} traveller{travellerCount(trip) === 1 ? '' : 's'}
            </span>
            <span className="flex items-center gap-1.5">
              <Wallet className="size-3.5 text-ocean-600" />
              <span className="font-semibold text-ink-900">{formatMoney(packageTotal, trip.currency)}</span>
              {trip.budget != null && (
                <>
                  <span className="text-ink-400">of {formatMoney(trip.budget, trip.currency)}</span>
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-sand-200">
                    <span className={cn('block h-full rounded-full', packageTotal > trip.budget ? 'bg-coral-500' : 'bg-ocean-500')} style={{ width: `${budgetPct}%` }} />
                  </span>
                </>
              )}
            </span>
            <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs" onClick={() => setTripDialog(true)}>
              <Pencil /> Edit trip
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" disabled={pdf.exporting} onClick={() => void pdf.run('itinerary')}>
              {pdf.exporting ? <Loader2 className="animate-spin" /> : <FileDown />} Itinerary PDF
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" disabled={pdf.exporting} onClick={() => void pdf.run('everything')}>
              <Archive /> Everything PDF
            </Button>
          </section>
          <main className="min-h-0 flex-1 overflow-auto">
            {/* One page heading on every tab; the visible trip title is a level-two heading. */}
            <h1 className="sr-only">{trip.name}</h1>
            <Outlet />
          </main>
        </div>
        {ai && chatOpen && (
          <div className="fixed right-4 bottom-4 z-40 flex h-[90%] w-[440px] max-w-[calc(100vw-2rem)] origin-bottom-right animate-pop-in overflow-hidden rounded-3xl border border-sand-200 bg-sand-50 shadow-lift">
            <ChatPanel trip={trip} variant="side" onClose={() => setChatOpen(false)} />
          </div>
        )}
      </div>
    </div>
  )
}
