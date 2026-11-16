import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LayoutGrid, Settings, Sparkles } from 'lucide-react'
import { useMode, useSettings } from '@/lib/settings'
import { Button, Tip } from './ui'
import { cn } from '@/lib/utils'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-ink-900">
      <span className="ai-orb relative flex size-7 items-center justify-center rounded-full">
        <span className="absolute inset-[3px] rounded-full bg-sand-100" />
        <span className="relative size-2 rounded-full bg-ink-900" />
      </span>
      <span className="font-display text-[17px] font-bold tracking-tight">Wayfinder</span>
    </Link>
  )
}

function ModeSwitch() {
  const navigate = useNavigate()
  const { ai, mode } = useMode()
  const update = useSettings((s) => s.update)
  const btn = 'flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium transition [&_svg]:size-3.5'
  return (
    <div className="flex rounded-full bg-sand-200/70 p-0.5" role="group" aria-label="Interface">
      <Tip content={ai ? 'Chat-first planning' : 'Set up an AI model to plan by chat'}>
        <button
          className={cn(btn, mode === 'ai' ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-800')}
          onClick={() => (ai ? void update({ uiMode: 'ai' }) : navigate('/settings'))}
        >
          <Sparkles /> AI
        </button>
      </Tip>
      <Tip content="Forms, boards and tables">
        <button
          className={cn(btn, mode === 'classic' ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-800')}
          onClick={() => void update({ uiMode: 'classic' })}
        >
          <LayoutGrid /> Classic
        </button>
      </Tip>
    </div>
  )
}

/** Top bar that doubles as the macOS window drag region. */
export function TopBar({ children, right }: { children?: ReactNode; right?: ReactNode }) {
  return (
    <header className="drag flex h-14 shrink-0 items-center gap-4 pr-4 pl-24">
      <Logo />
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <div className="flex items-center gap-2">
        {right}
        <ModeSwitch />
        <Link to="/settings">
          <Button variant="ghost" size="icon" aria-label="Settings">
            <Settings />
          </Button>
        </Link>
      </div>
    </header>
  )
}
