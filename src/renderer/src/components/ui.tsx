import { forwardRef, isValidElement, useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as SliderPrimitive from '@radix-ui/react-slider'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUi } from '@/lib/store'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-ink-900 text-sand-50 hover:bg-ink-800 shadow-card',
        primary: 'bg-ocean-600 text-white hover:bg-ocean-700 shadow-card',
        accent: 'bg-coral-600 text-white hover:brightness-95 shadow-card',
        outline: 'border border-sand-300 bg-sand-50 text-ink-800 hover:bg-white hover:border-sand-400',
        ghost: 'text-ink-700 hover:bg-sand-200/70',
        subtle: 'bg-sand-200/70 text-ink-800 hover:bg-sand-200',
        danger: 'text-coral-600 hover:bg-coral-50'
      },
      size: {
        sm: 'h-8 px-2.5 text-[13px]',
        md: 'h-9 px-3.5',
        lg: 'h-11 px-5 text-[15px]',
        icon: 'size-8',
        'icon-sm': 'size-7 rounded-md'
      }
    },
    defaultVariants: { variant: 'default', size: 'md' }
  }
)

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
))
Button.displayName = 'Button'

const fieldBase =
  'w-full rounded-lg border border-sand-300 bg-white/80 px-3 text-sm text-ink-900 placeholder:text-ink-400 transition focus:border-ocean-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-ocean-500/15'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldBase, 'h-9', className)} {...props} />
))
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(fieldBase, 'min-h-20 py-2 leading-relaxed', className)} {...props} />
)
Textarea.displayName = 'Textarea'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn(fieldBase, 'h-9 appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pr-8', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2365727d' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...props} />
))
Select.displayName = 'Select'

export function MarkPill({ mark }: { mark: 'changed' | 'edited' }) {
  return (
    <span className={cn('rounded-full px-1.5 py-px text-[10px] font-medium tracking-normal normal-case', mark === 'changed' ? 'bg-sun-50 text-sun-600 ring-1 ring-sun-100' : 'bg-sand-200 text-ink-500')}>
      {mark === 'changed' ? 'Changed' : 'Edited by you'}
    </span>
  )
}

export function Field({
  label,
  hint,
  mark,
  children,
  className
}: {
  label: string
  hint?: string
  /** "changed" = unsaved change in this form; "edited" = saved earlier by the user. */
  mark?: 'changed' | 'edited'
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-ink-500 uppercase">
        {label}
        {mark && <MarkPill mark={mark} />}
      </span>
      {children}
      {hint && <span className="text-xs text-ink-400">{hint}</span>}
    </label>
  )
}

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium [&_svg]:size-3', {
  variants: {
    tone: {
      neutral: 'bg-sand-200 text-ink-700',
      ocean: 'bg-ocean-50 text-ocean-700 ring-1 ring-ocean-100',
      coral: 'bg-coral-50 text-coral-600 ring-1 ring-coral-100',
      sky: 'bg-sky-50 text-sky-600 ring-1 ring-sky-100',
      sun: 'bg-sun-50 text-sun-600 ring-1 ring-sun-100',
      ink: 'bg-ink-900 text-sand-50'
    }
  },
  defaultVariants: { tone: 'neutral' }
})

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-sand-200 bg-sand-50 shadow-card', className)} {...props} />
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  const { modalOpened, modalClosed } = useUi.getState()
  useEffect(() => {
    if (!open) return
    modalOpened()
    return modalClosed
  }, [open, modalOpened, modalClosed])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-ink-900/30 backdrop-blur-[2px] animate-fade-in" />
        <DialogPrimitive.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[88vh] w-[min(640px,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-sand-200 bg-sand-50 shadow-lift animate-pop-in focus:outline-none',
            className
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-sand-200 px-6 pt-5 pb-4">
            <div>
              <DialogPrimitive.Title className="font-display text-xl font-semibold text-ink-900">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-ink-500">{description}</DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">{typeof title === 'string' ? title : 'Dialog'}</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-sand-200 px-6 py-3.5">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function Slider({
  value,
  onChange,
  onCommit,
  min = 0,
  max = 10,
  step = 1,
  className,
  label
}: {
  label: string
  value: number
  onChange: (v: number) => void
  onCommit?: (v: number) => void
  min?: number
  max?: number
  step?: number
  className?: string
}) {
  return (
    <SliderPrimitive.Root
      className={cn('relative flex h-5 w-full touch-none items-center select-none', className)}
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={(v) => onChange(v[0])}
      onValueCommit={(v) => onCommit?.(v[0])}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-sand-200">
        <SliderPrimitive.Range className="absolute h-full bg-ocean-500" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={label} className="block size-4 rounded-full border-2 border-ocean-500 bg-white shadow-card focus:outline-none focus-visible:ring-3 focus-visible:ring-ocean-500/25" />
    </SliderPrimitive.Root>
  )
}

/** True when a node renders any visible text of its own (icons alone do not count). */
const hasText = (node: ReactNode): boolean =>
  typeof node === 'string' || typeof node === 'number'
    ? String(node).trim() !== ''
    : Array.isArray(node)
      ? node.some(hasText)
      : isValidElement<{ children?: ReactNode }>(node) && hasText(node.props.children)

/**
 * The keyboard target of a clickable card: the card's title as a real button. The card itself
 * stays a plain element, so the other buttons inside it are not nested in a button.
 */
export function CardTitle({ onOpen, label, className, children }: { onOpen: () => void; label?: string; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onOpen()
      }}
      className={cn('min-w-0 cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ocean-500', className)}
    >
      {children}
    </button>
  )
}

export function Tip({ content, children }: { content: ReactNode; children: ReactNode }) {
  // Icon-only triggers get the tooltip text as their accessible name; an explicit aria-label on the child still wins.
  const label = typeof content === 'string' && !hasText(children) ? content : undefined
  return (
    <TooltipPrimitive.Root delayDuration={300}>
      <TooltipPrimitive.Trigger asChild aria-label={label}>
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 rounded-md bg-ink-900 px-2 py-1 text-xs text-sand-50 shadow-lift animate-fade-in"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) {
  return (
    <div className={cn('inline-flex rounded-lg bg-sand-200/70 p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-medium whitespace-nowrap transition [&_svg]:size-3.5',
            value === o.value ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500 hover:text-ink-800'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
