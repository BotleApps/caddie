import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowLeftRight, ArrowUp, Check, ChevronDown, Eraser, FileText, Loader2, Maximize2, Minimize2, Paperclip, Square, X } from 'lucide-react'
import type { Attachment, AttachmentInput, ChatMessage, Trip } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { ACCEPT, MAX_ATTACHMENTS, processFile, useAttachmentSlots } from '@/lib/attachments'
import { Button, Tip } from './ui'
import { ChoiceCard } from './ChoiceCard'
import { BrandMark } from './BrandMark'
import { cn } from '@/lib/utils'

type Row = { kind: 'msg'; m: ChatMessage } | { kind: 'acts'; items: ChatMessage[]; id: string }

/** Messages loaded when a conversation opens, and per "earlier messages" step. */
const PAGE_SIZE = 30

function toRows(messages: ChatMessage[]): Row[] {
  const rows: Row[] = []
  for (const m of messages) {
    const last = rows[rows.length - 1]
    if (m.role !== 'tool') rows.push({ kind: 'msg', m })
    else if (last?.kind === 'acts') last.items.push(m)
    else rows.push({ kind: 'acts', items: [m], id: m.id })
  }
  return rows
}

/** Replies are offered only while the user hasn't answered the assistant's last message. */
function offeredReplies(messages: ChatMessage[]): string[] {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role === 'user') return []
    if (m.role === 'assistant' && m.replies?.length) return m.replies
  }
  return []
}

/** A choice card stays open until the user answers it. */
function openChoiceId(messages: ChatMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role === 'user') return null
    if (m.role === 'assistant' && m.choice) return m.id
  }
  return null
}

const asMeta = ({ images: _images, text: _text, ...meta }: AttachmentInput): Attachment => meta

interface Pending {
  text: string
  /** User messages already stored when this was sent; it stays visible until a new one arrives. */
  base: number
  attachments: Attachment[]
}

export function ChatPanel({
  trip,
  variant = 'side',
  maximized,
  onToggleMax,
  onClose,
  onSwitchSide,
  switchTip
}: {
  trip: Trip
  variant?: 'main' | 'side'
  maximized?: boolean
  onToggleMax?: () => void
  onClose?: () => void
  onSwitchSide?: () => void
  switchTip?: string
}) {
  const items = useTrip((s) => s.items)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [streaming, setStreaming] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [model, setModel] = useState('')
  const [attachments, setAttachments] = useState<AttachmentInput[]>([])
  const [reading, setReading] = useState(0)
  const slots = useAttachmentSlots(attachments.length)
  const [dragging, setDragging] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const messagesRef = useRef<ChatMessage[]>([])
  // The oldest message loaded so far; reloads fetch from here on, so newer messages join without dropping older pages.
  const oldestRef = useRef<string | null>(null)
  const restoreRef = useRef<{ height: number; top: number } | null>(null)
  const loadingRef = useRef(false)
  const firstScrollRef = useRef(true)
  const [hasMore, setHasMore] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const pendingPrompt = useUi((s) => s.pendingPrompt)
  const consumePrompt = useUi((s) => s.consumePrompt)
  const main = variant === 'main'

  const reload = useCallback(
    () =>
      window.api.chat.page(trip.id, oldestRef.current ? { since: oldestRef.current } : { limit: PAGE_SIZE }).then(({ messages: list, hasMore: more }) => {
        oldestRef.current = list[0]?.id ?? null
        messagesRef.current = list
        setMessages(list)
        setHasMore(more)
      }),
    [trip.id]
  )

  useEffect(() => {
    oldestRef.current = null
    firstScrollRef.current = true
    setHasMore(false)
    void reload()
    void window.api.settings.get().then((s) => setModel(s.llmModel))
    return window.api.chat.onEvent((e) => {
      if (e.tripId !== trip.id) return
      // A run may be under way from before this panel mounted (e.g. after leaving and reopening the trip).
      if (e.type === 'delta' || e.type === 'segment') setBusy(true)
      if (e.type === 'delta') setStreaming((s) => s + e.delta)
      else {
        void reload().then(() => setStreaming(''))
        if (e.type === 'error') setError(e.message)
        if (e.type === 'done') {
          setBusy(false)
          setPending(null)
        }
      }
    })
  }, [trip.id, reload])

  const userCount = messages.filter((m) => m.role === 'user').length
  const shownPending: Pending | null = pending ?? (pendingPrompt ? { text: pendingPrompt, base: userCount, attachments: [] } : null)
  const showPending = !!shownPending && userCount <= shownPending.base

  // Follow new content, but not when older messages are added above it.
  const tail = messages[messages.length - 1]
  const tailKey = tail ? `${tail.id}:${tail.replies?.length ?? 0}` : ''
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const first = firstScrollRef.current && messages.length > 0
    if (first) firstScrollRef.current = false
    el.scrollTo({ top: el.scrollHeight, behavior: first ? 'auto' : 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tailKey, streaming, busy, showPending])

  const loadOlder = useCallback(async () => {
    const el = scrollRef.current
    const oldest = oldestRef.current
    // Not while the assistant is answering: the pending message is matched against the loaded ones.
    if (!el || !oldest || loadingRef.current || busy) return
    loadingRef.current = true
    setLoadingOlder(true)
    try {
      const page = await window.api.chat.page(trip.id, { before: oldest, limit: PAGE_SIZE })
      if (!page.messages.length) {
        setHasMore(false)
        return
      }
      restoreRef.current = { height: el.scrollHeight, top: el.scrollTop }
      oldestRef.current = page.messages[0].id
      messagesRef.current = [...page.messages, ...messagesRef.current]
      setMessages(messagesRef.current)
      setHasMore(page.hasMore)
    } finally {
      loadingRef.current = false
      setLoadingOlder(false)
    }
  }, [trip.id, busy])

  // Keep what the user was reading in place when older messages are inserted above it.
  useLayoutEffect(() => {
    const el = scrollRef.current
    const r = restoreRef.current
    if (!el || !r) return
    restoreRef.current = null
    el.scrollTop = r.top + (el.scrollHeight - r.height)
  }, [messages])

  // Scrolling near the top loads the next older page; re-armed after each page so a short list keeps filling.
  useEffect(() => {
    const target = topRef.current
    const root = scrollRef.current
    if (!target || !root || !hasMore) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && void loadOlder(), { root, rootMargin: '300px 0px 0px 0px' })
    io.observe(target)
    return () => io.disconnect()
  }, [hasMore, loadOlder, messages.length])

  useEffect(() => {
    useUi.setState({ assistantBusy: busy })
  }, [busy])
  useEffect(() => () => useUi.setState({ assistantBusy: false }), [])

  const send = useCallback(
    async (text: string, atts: AttachmentInput[] = []) => {
      const t = text.trim()
      if ((!t && !atts.length) || busy) return
      setInput('')
      setAttachments([])
      setError(null)
      setBusy(true)
      setPending({ text: t, base: messagesRef.current.filter((m) => m.role === 'user').length, attachments: atts.map(asMeta) })
      try {
        await window.api.chat.send(trip.id, t, atts)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        setBusy(false)
        setPending(null)
      }
    },
    [busy, trip.id]
  )

  useEffect(() => {
    if (pendingPrompt && !busy) {
      const p = consumePrompt()
      if (p) void send(p, useUi.getState().consumeAttachments())
    }
  }, [pendingPrompt, busy, consumePrompt, send])

  const addFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return
      setError(null)
      const take = files.slice(0, slots.claim(files.length))
      if (take.length < files.length) setError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`)
      setReading((n) => n + take.length)
      for (const file of take) {
        let ok = false
        try {
          const processed = await processFile(file)
          setAttachments((a) => [...a, processed])
          ok = true
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          slots.release(ok)
          setReading((n) => n - 1)
        }
      }
    },
    [slots]
  )

  const onDrop = (e: DragEvent): void => {
    e.preventDefault()
    setDragging(false)
    void addFiles([...e.dataTransfer.files])
  }

  const onPaste = (e: ClipboardEvent): void => {
    const files = [...e.clipboardData.files]
    if (files.length) {
      e.preventDefault()
      void addFiles(files)
    }
  }

  const rows = useMemo(() => toRows(messages), [messages])
  const replies = busy ? [] : offeredReplies(messages)
  const openChoice = busy ? null : openChoiceId(messages)
  const empty = !messages.length && !streaming && !busy && !showPending
  const starters = items.length
    ? ['Compare my shortlist and recommend', 'Plan the days', 'Research real stays on the web and add the best 3']
    : ['Plan a full package for this trip', 'Just find me a stay', 'Suggest things to do']
  const canSend = (!!input.trim() || attachments.length > 0) && reading === 0

  return (
    <section
      aria-label="Assistant"
      className={cn('relative flex h-full w-full flex-col', !main && 'bg-sand-50')}
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
      onDrop={onDrop}
    >
      <div className="flex h-10 shrink-0 items-center justify-between px-5">
        <Link to="/settings" className="flex min-w-0 items-center gap-2 text-xs text-ink-400 hover:text-ink-700">
          <BrandMark className="size-4" />
          <span className="truncate font-mono">{model || 'no model set'}</span>
        </Link>
        <div className="flex items-center">
          <Tip content="Clear conversation">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear conversation"
              disabled={busy || !messages.length}
              onClick={async () => {
                if (!confirm('Clear this conversation? The trip itself is kept.')) return
                await window.api.chat.clear(trip.id)
                void reload()
              }}
            >
              <Eraser />
            </Button>
          </Tip>
          {onSwitchSide && (
            <Tip content={switchTip ?? 'Switch sides'}>
              <Button variant="ghost" size="icon-sm" aria-label="Switch assistant side" onClick={onSwitchSide}>
                <ArrowLeftRight />
              </Button>
            </Tip>
          )}
          {onClose && (
            <Tip content="Hide assistant">
              <Button variant="ghost" size="icon-sm" aria-label="Hide assistant" onClick={onClose}>
                <X />
              </Button>
            </Tip>
          )}
          {onToggleMax && (
            <Tip content={maximized ? 'Restore split view' : 'Maximize chat'}>
              <Button variant="ghost" size="icon-sm" aria-label={maximized ? 'Restore chat' : 'Maximize chat'} onClick={onToggleMax}>
                {maximized ? <Minimize2 /> : <Maximize2 />}
              </Button>
            </Tip>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className={cn('space-y-4 px-5 pt-2 pb-4', maximized && 'mx-auto max-w-3xl')}>
          {hasMore && (
            <div ref={topRef} className="flex justify-center">
              <button
                onClick={() => void loadOlder()}
                disabled={loadingOlder}
                className="flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1 text-xs font-medium text-ink-500 transition hover:bg-sand-200 hover:text-ink-800"
              >
                {loadingOlder ? (
                  <>
                    <Loader2 className="size-3 animate-spin" /> Loading earlier messages…
                  </>
                ) : (
                  'Load earlier messages'
                )}
              </button>
            </div>
          )}
          {empty && (
            <div className="animate-rise pt-6">
              <BrandMark className="size-9" />
              <h2 className="mt-4 font-display text-[26px] leading-tight font-bold text-ink-900">
                {trip.destinations[0] ? `What should we plan for ${trip.destinations[0]}?` : 'Where do you want to go?'}
              </h2>
              <p className="mt-2 text-[15px] text-ink-500">
                Tell me in your own words, or drop in a booking confirmation, ticket or screenshot. I'll fill in the details, ask only what I need, and research real options.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {starters.map((p) => (
                  <Chip key={p} onClick={() => void send(p)}>
                    {p}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {rows.map((row, i) =>
            row.kind === 'acts' ? (
              <Activity key={row.id} items={row.items} live={busy && !streaming && !showPending && i === rows.length - 1} />
            ) : (
              <div key={row.m.id} className="space-y-3">
                <Message message={row.m} first={rows[i - 1]?.kind !== 'msg' || (rows[i - 1] as { m: ChatMessage }).m.role !== row.m.role} />
                {row.m.choice && row.m.id === openChoice && <ChoiceCard choice={row.m.choice} onSubmit={(t) => void send(t)} />}
              </div>
            )
          )}

          {showPending && shownPending && (
            <Message
              message={{ id: 'pending', tripId: trip.id, role: 'user', content: shownPending.text, attachments: shownPending.attachments, createdAt: '' }}
              first
            />
          )}
          {streaming && (
            <Message message={{ id: 'stream', tripId: trip.id, role: 'assistant', content: streaming, createdAt: '' }} first={rows[rows.length - 1]?.kind !== 'msg'} />
          )}
          {busy && !streaming && rows[rows.length - 1]?.kind !== 'acts' && (
            <div className="flex items-center gap-1.5 pl-9 text-ink-400">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 animate-bounce rounded-full bg-ink-300" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          )}

          {replies.length > 0 && (
            <div className="flex animate-rise flex-wrap gap-2 pl-9" aria-label="Suggested replies">
              {replies.map((r) => (
                <Chip key={r} onClick={() => void send(r)}>
                  {r}
                </Chip>
              ))}
            </div>
          )}

          {error && (
            <div className="selectable rounded-2xl bg-coral-50 px-4 py-3 text-sm text-coral-600">
              {error}
              {/model|connect|fetch|key|401|403/i.test(error) && (
                <Link to="/settings" className="mt-1 block font-medium underline">
                  Check AI settings
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      <form
        className="shrink-0 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (canSend) void send(input, attachments)
        }}
      >
        <div className={cn(maximized && 'mx-auto max-w-3xl')}>
          <div data-chat-composer className="ai-edge rounded-3xl p-2 pl-3 shadow-glow">
            {(attachments.length > 0 || reading > 0) && (
              <div className="flex flex-wrap gap-2 px-1 pt-1 pb-2" aria-label="Attachments">
                {attachments.map((a) => (
                  <div key={a.id} className="group flex max-w-[210px] items-center gap-2 rounded-xl bg-sand-100 py-1 pr-1.5 pl-1">
                    {a.thumb ? (
                      <img src={a.thumb} alt="" className="size-9 rounded-lg object-cover" />
                    ) : (
                      <span className="flex size-9 items-center justify-center rounded-lg bg-sand-200 text-ink-500">
                        <FileText className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 text-xs">
                      <span className="block truncate font-medium text-ink-800">{a.name}</span>
                      <span className="block text-ink-400">{a.kind === 'image' ? 'Image' : a.pages ? `${a.pages} page${a.pages === 1 ? '' : 's'}` : 'Document'}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${a.name}`}
                      onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}
                      className="rounded-full p-1 text-ink-400 hover:bg-sand-200 hover:text-ink-900"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {reading > 0 && (
                  <div className="flex items-center gap-2 rounded-xl bg-sand-100 px-3 py-2 text-xs text-ink-500">
                    <Loader2 className="size-3.5 animate-spin" /> Reading {reading} file{reading === 1 ? '' : 's'}…
                  </div>
                )}
              </div>
            )}
            <div className="flex items-end gap-1.5">
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={ACCEPT}
                aria-label="Attach files"
                className="hidden"
                onChange={(e) => {
                  void addFiles([...(e.target.files ?? [])])
                  e.target.value = ''
                }}
              />
              <Tip content="Attach a PDF, screenshot or document">
                <button
                  type="button"
                  aria-label="Attach"
                  onClick={() => fileRef.current?.click()}
                  className="mb-0.5 flex size-9 shrink-0 items-center justify-center rounded-full text-ink-500 transition hover:bg-sand-200 hover:text-ink-900"
                >
                  <Paperclip className="size-[18px]" />
                </button>
              </Tip>
              <textarea
                aria-label="Message the assistant"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={onPaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    if (canSend) void send(input, attachments)
                  }
                }}
                rows={Math.min(6, Math.max(1, input.split('\n').length))}
                placeholder={empty ? 'Describe your trip, or drop a booking here…' : 'Reply, refine, or attach a file…'}
                className="max-h-40 flex-1 resize-none bg-transparent py-2 text-[15px] placeholder:text-ink-400 focus:outline-none"
              />
              {busy ? (
                <button
                  type="button"
                  onClick={() => void window.api.chat.stop(trip.id)}
                  aria-label="Stop"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sand-200 text-ink-700 transition hover:bg-sand-300"
                >
                  <Square className="size-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white transition hover:bg-ink-700 disabled:bg-sand-200 disabled:text-ink-300"
                >
                  <ArrowUp className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 flex animate-fade-in items-center justify-center rounded-3xl border-2 border-dashed border-ocean-500 bg-ocean-50/90 text-center">
          <div>
            <Paperclip className="mx-auto size-8 text-ocean-600" />
            <p className="mt-2 font-display text-xl font-bold text-ocean-700">Drop to attach</p>
            <p className="text-sm text-ocean-700/80">Bookings, tickets, itineraries, screenshots</p>
          </div>
        </div>
      )}
    </section>
  )
}

function Chip({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-[13.5px] font-medium text-ink-800 shadow-card transition hover:-translate-y-px hover:border-ink-900 hover:shadow-lift active:translate-y-0"
    >
      {children}
    </button>
  )
}

function AttachmentThumbs({ attachments }: { attachments: Attachment[] }) {
  return (
    <div className="mb-2 flex flex-wrap justify-end gap-1.5">
      {attachments.map((a) => (
        <div key={a.id} className="flex items-center gap-2 rounded-xl bg-white/10 p-1 pr-2.5">
          {a.thumb ? (
            <img src={a.thumb} alt="" className="size-12 rounded-lg object-cover" />
          ) : (
            <span className="flex size-12 items-center justify-center rounded-lg bg-white/10">
              <FileText className="size-5" />
            </span>
          )}
          <span className="max-w-[130px] min-w-0 text-left text-xs">
            <span className="block truncate font-medium">{a.name}</span>
            <span className="block text-white/60">{a.kind === 'image' ? 'Image' : a.pages ? `${a.pages} pages` : 'Document'}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

// Memoized so a streamed token does not re-parse the markdown of every earlier message.
const Message = memo(function Message({ message, first }: { message: ChatMessage; first: boolean }) {
  if (message.role === 'user') {
    return (
      <div className="flex animate-fade-in justify-end">
        <div className="selectable max-w-[88%] rounded-3xl rounded-br-lg bg-ink-900 px-4 py-2.5 text-[15px] leading-relaxed text-white">
          {message.attachments?.length ? <AttachmentThumbs attachments={message.attachments} /> : null}
          {message.content && <span className="whitespace-pre-wrap">{message.content}</span>}
        </div>
      </div>
    )
  }
  return (
    <div className="flex animate-fade-in gap-3">
      <div className="w-6 shrink-0 pt-0.5">{first && <BrandMark />}</div>
      <div className="prose-chat selectable min-w-0 flex-1 text-[15px] text-ink-800">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
      </div>
    </div>
  )
})

const Activity = memo(function Activity({ items, live }: { items: ChatMessage[]; live: boolean }) {
  const [open, setOpen] = useState(false)
  const last = items[items.length - 1]
  const summary = live || items.length === 1 ? last.content : `Updated your plan · ${items.length} steps`
  return (
    <div className="animate-fade-in pl-9">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 rounded-xl bg-sand-200/60 px-3 py-2 text-left text-[13px] text-ink-700 transition hover:bg-sand-200"
      >
        {live ? <Loader2 className="size-3.5 shrink-0 animate-spin text-ocean-600" /> : <Check className="size-3.5 shrink-0 text-ocean-600" />}
        <span className="prose-chat min-w-0 flex-1 truncate [&_p]:m-0">
          <ReactMarkdown>{summary}</ReactMarkdown>
        </span>
        <ChevronDown className={cn('size-3.5 shrink-0 text-ink-400 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="mt-1.5 space-y-1 border-l border-sand-300 pl-3 text-[12.5px] text-ink-500">
          {items.map((m) => (
            <li key={m.id} className="prose-chat [&_p]:m-0">
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
