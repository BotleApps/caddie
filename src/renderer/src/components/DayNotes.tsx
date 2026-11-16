import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Textarea } from './ui'
import type { Trip } from '@shared/types'
import { toast } from '@/lib/toast'
import type { DayPlan } from '@shared/itinerary'

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={i} className="font-semibold text-ink-900">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

/** Renders the day notes with `# heading`, `- bullet` and `**bold**` support. */
function Formatted({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = (): void => {
    if (!bullets.length) return
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-0.5 pl-5">
        {bullets.map((b, i) => (
          <li key={i}>
            <Inline text={b} />
          </li>
        ))}
      </ul>
    )
    bullets = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (line.startsWith('- ') || line.startsWith('* ')) {
      bullets.push(line.slice(2))
      continue
    }
    flush()
    if (!line) continue
    if (line.startsWith('# ')) blocks.push(<p key={blocks.length} className="font-semibold text-ink-900"><Inline text={line.slice(2)} /></p>)
    else blocks.push(<p key={blocks.length}><Inline text={line} /></p>)
  }
  flush()
  return <div className="space-y-1">{blocks}</div>
}

/** Day plan notes: three lines by default, click to edit, expandable with view more. */
export function DayNotes({ trip, day }: { trip: Trip; day: DayPlan }) {
  const [value, setValue] = useState(day.notes)
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => setValue(day.notes), [day.notes])

  const save = (): void => {
    setEditing(false)
    if (value !== day.notes) {
      void window.api.trips.update(trip.id, { dayNotes: { [day.date]: value } })
      toast.success('Day notes saved')
    }
  }

  if (editing)
    return (
      <div className="space-y-1">
        <Textarea
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          rows={6}
          placeholder="Plan for the day: morning, lunch spot, sunset…"
          className="text-sm leading-relaxed"
        />
        <p className="text-[11px] text-ink-400"># heading, - bullet, **bold**</p>
      </div>
    )

  if (!value.trim())
    return (
      <button type="button" onClick={() => setEditing(true)} className="w-full rounded-lg border border-dashed border-sand-300 px-3 py-2 text-left text-sm text-ink-400 hover:border-ocean-500">
        Plan for the day: morning, lunch spot, sunset…
      </button>
    )

  const long = value.split('\n').length > 3 || value.length > 160
  return (
    <div className="rounded-lg px-3 py-2 text-sm leading-relaxed text-ink-700 hover:bg-sand-100/60">
      <div onClick={() => setEditing(true)} className={cn('cursor-text', !open && long && 'line-clamp-3')}>
        <Formatted text={value} />
      </div>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-xs font-semibold text-ocean-700 hover:underline">
          {open ? 'View less' : 'View more'}
        </button>
      )}
    </div>
  )
}
