import { useMemo, useState, type ReactNode } from 'react'
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { KINDS, STATUSES } from '@shared/domain'
import type { ItemKind, OptionStatus, TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { updateStatus } from '@/lib/actions'
import { OptionCard } from '@/components/OptionCard'
import { KIND_STYLE } from '@/components/kind'
import { Button, Segmented, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

const COLUMN_TINT: Record<OptionStatus, string> = {
  idea: 'bg-sand-200/50',
  shortlist: 'bg-sky-50/70',
  booked: 'bg-ocean-50/70',
  rejected: 'bg-sand-200/30'
}

function Draggable({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, attributes: { role: 'group', tabIndex: -1 } })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn('touch-none', isDragging && 'opacity-30')}>
      {children}
    </div>
  )
}

function Column({ status, children, count, onAdd }: { status: OptionStatus; children: ReactNode; count: number; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const meta = STATUSES.find((s) => s.key === status)!
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-0 w-[272px] shrink-0 flex-col rounded-2xl p-2 transition',
        COLUMN_TINT[status],
        isOver && 'ring-2 ring-ocean-500/40'
      )}
    >
      <div className="flex items-center justify-between px-2 pt-1 pb-2.5">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            {meta.label}
            <span className="rounded-full bg-white/80 px-1.5 text-[11px] font-medium text-ink-500">{count}</span>
          </p>
          <p className="text-[11px] text-ink-500">{meta.hint}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onAdd} aria-label={`Add to ${meta.label}`}>
          <Plus /> Add
        </Button>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-0.5 pb-1">{children}</div>
    </div>
  )
}

export default function BoardPage() {
  const { trip, items, options, patchOptionLocal } = useTrip()
  const { editOption, newOption } = useUi()
  const [kind, setKind] = useState<ItemKind | 'all'>('all')
  const [itemId, setItemId] = useState<string>('')
  const [dragging, setDragging] = useState<TripOption | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const visibleItems = items.filter((i) => kind === 'all' || i.kind === kind)
  const filtered = useMemo(
    () =>
      options.filter((o) => {
        const item = items.find((i) => i.id === o.itemId)
        if (!item) return false
        if (kind !== 'all' && item.kind !== kind) return false
        return !itemId || o.itemId === itemId
      }),
    [options, items, kind, itemId]
  )

  if (!trip) return null

  function onDragEnd(e: DragEndEvent): void {
    setDragging(null)
    const status = e.over?.id as OptionStatus | undefined
    const option = options.find((o) => o.id === e.active.id)
    if (!status || !option || option.status === status) return
    patchOptionLocal(option.id, { status })
    updateStatus(option, status)
  }

  return (
    <div className="flex h-full flex-col px-8 py-6">
      <div className="mb-5 flex items-center gap-3">
        <Segmented
          value={kind}
          onChange={(v) => {
            setKind(v)
            setItemId('')
          }}
          options={[
            { value: 'all', label: 'Everything' },
            ...KINDS.map((k) => {
              const Icon = KIND_STYLE[k.key].icon
              return { value: k.key, label: (<><Icon />{k.plural}</>) as ReactNode }
            })
          ]}
        />
        <Select aria-label="Filter by need" className="w-64" value={itemId} onChange={(e) => setItemId(e.target.value)}>
          <option value="">All needs</option>
          {visibleItems.map((i) => (
            <option key={i.id} value={i.id}>
              {i.title}
            </option>
          ))}
        </Select>
        <p className="ml-auto text-xs text-ink-500">Drag cards between columns · ★ adds to package</p>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-ink-500">Add something to plan on the Plan tab first.</div>
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={(e) => setDragging(options.find((o) => o.id === e.active.id) ?? null)}
          onDragCancel={() => setDragging(null)}
          onDragEnd={onDragEnd}
        >
          <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto pb-2">
            {STATUSES.map((s) => {
              const col = filtered.filter((o) => o.status === s.key)
              return (
                <Column
                  key={s.key}
                  status={s.key}
                  count={col.length}
                  onAdd={() => newOption({ itemId: itemId || visibleItems[0]?.id, status: s.key })}
                >
                  {col.map((o) => (
                    <Draggable key={o.id} id={o.id}>
                      <OptionCard option={o} item={items.find((i) => i.id === o.itemId)} trip={trip} onOpen={() => editOption(o.id)} />
                    </Draggable>
                  ))}
                  {col.length === 0 && (
                    <div className="rounded-xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-ink-500">Drop here</div>
                  )}
                </Column>
              )
            })}
          </div>
          <DragOverlay>
            {dragging && (
              <OptionCard
                option={dragging}
                item={items.find((i) => i.id === dragging.itemId)}
                trip={trip}
                className="w-[256px] rotate-2 shadow-lift"
              />
            )}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}
