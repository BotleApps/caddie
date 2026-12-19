import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/lib/toast'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import { setWorkerUrl } from 'maplibre-gl'
import mapWorkerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw'
import { Loader2, LocateFixed, MapPinOff } from 'lucide-react'
import { formatMoney, optionTotal } from '@shared/domain'
import { chosenOption, legEnds } from '@shared/route'
import type { ItemKind, TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { KindIcon, Rating } from '@/components/kind'
import { Button, Segmented } from '@/components/ui'
import { cn } from '@/lib/utils'

type Scope = 'package' | 'shortlist' | 'all'

const PIN_COLOR: Record<ItemKind, string> = { transport: '#3b7cc4', stay: '#1f8a85', activity: '#e0704f' }

function pin(kind: ItemKind, chosen: boolean, active: boolean, shortlisted: boolean): L.DivIcon {
  const size = chosen ? 30 : 22
  const ring = active ? '0 0 0 4px rgba(21,34,45,.25),' : ''
  const opacity = chosen ? 1 : shortlisted ? 0.95 : 0.55
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${PIN_COLOR[kind]};border:2px solid #fff;box-shadow:${ring}0 3px 8px rgba(0,0,0,.3);opacity:${opacity}"></div>`
  })
}

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

// The packaged page is file://, where MapLibre cannot resolve its own worker; load it from a blob.
setWorkerUrl(URL.createObjectURL(new Blob([mapWorkerSource], { type: 'text/javascript' })))

/** Tile attribute for the English name, then the style's own English key, then the local name. */
const ENGLISH_NAME = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']]

const fetchStyle = (): Promise<unknown> =>
  fetch(STYLE_URL)
    .then((r) => r.json())
    .then((style) => {
      for (const layer of style.layers ?? []) {
        const field = layer.layout?.['text-field']
        if (field === undefined) continue
        if (typeof field === 'string') layer.layout['text-field'] = field.replace(/\{name:nonlatin\}\n?/g, '').replace(/\{name(:latin|_en)?\}/g, '{name:en}')
        else if (JSON.stringify(field).includes('"name')) layer.layout['text-field'] = ENGLISH_NAME
      }
      return style
    })

const inScope = (o: TripOption, scope: Scope): boolean =>
  scope === 'all' ? o.status !== 'rejected' : scope === 'shortlist' ? o.selected || o.status === 'booked' || o.status === 'shortlist' : o.selected || o.status === 'booked'

export default function MapPage() {
  const { trip, items, options } = useTrip()
  const { editOption } = useUi()
  const [scope, setScope] = useState<Scope>('all')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const mapEl = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const markers = useRef(new Map<string, L.Marker>())
  const attempted = useRef(new Set<string>())
  const fittedKey = useRef('')

  const visible = useMemo(() => options.filter((o) => inScope(o, scope)), [options, scope])
  const placed = visible.filter((o) => o.lat != null && o.lng != null)
  const missing = visible.filter((o) => o.lat == null || o.lng == null)
  const legs = useMemo(
    () =>
      items
        .filter((i) => i.kind === 'transport')
        .map((i) => ({ id: i.id, title: i.title, ...legEnds(i), chosen: !!chosenOption(options, i.id) }))
        .filter((l) => l.from && l.to),
    [items, options]
  )
  const [coords, setCoords] = useState<Record<string, { lat: number; lng: number } | null>>({})

  useEffect(() => {
    if (!mapEl.current || map.current) return
    const m = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView([20, 78], 4)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    fetchStyle()
      .then((style) => {
        if (map.current === m) maplibreGL({ style: style as never }).addTo(m)
      })
      .catch(() => toast.error('Map tiles unavailable', { text: 'Check your internet connection; pins still show.' }))
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  // Centre on the destination until there are pins to fit.
  useEffect(() => {
    const dest = trip?.destinations[0]
    if (!dest || placed.length) return
    let stale = false
    void window.api.geo.lookup(dest).then((c) => !stale && c && map.current?.setView([c.lat, c.lng], 11))
    return () => {
      stale = true
    }
  }, [trip?.destinations[0], placed.length === 0])

  // Geocode transport endpoints; lookups are cached in the main process.
  useEffect(() => {
    const names = [...new Set(legs.flatMap((l) => [l.from, l.to]))].filter((n) => !(n in coords))
    if (!names.length) return
    let cancelled = false
    void (async () => {
      for (const n of names) {
        const c = await window.api.geo.lookup(n)
        if (cancelled) return
        setCoords((prev) => ({ ...prev, [n]: c ? { lat: c.lat, lng: c.lng } : null }))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [legs])

  // Geocode options that have a location but no coordinates (once per option per visit).
  useEffect(() => {
    const todo = missing.filter((o) => !attempted.current.has(o.id)).map((o) => o.id)
    if (!todo.length) return
    todo.forEach((id) => attempted.current.add(id))
    setLocating(true)
    void window.api.geo.locateOptions(todo).finally(() => setLocating(false))
  }, [missing])

  const placedKey = placed.map((o) => `${o.id}:${o.lat},${o.lng}:${o.selected}:${o.status}`).join('|')
  useEffect(() => {
    const m = map.current
    const group = layer.current
    if (!m || !group || !trip) return
    group.clearLayers()
    markers.current.clear()
    for (const o of placed) {
      const item = items.find((i) => i.id === o.itemId)
      if (!item) continue
      const chosen = o.selected || o.status === 'booked'
      const marker = L.marker([o.lat!, o.lng!], { icon: pin(item.kind, chosen, o.id === activeId, o.status === 'shortlist'), title: o.title, zIndexOffset: chosen ? 500 : 0 })
      marker.on('click', () => setActiveId(o.id))
      marker.bindTooltip(o.title, { direction: 'top', offset: [0, -24] })
      marker.addTo(group)
      markers.current.set(o.id, marker)
    }
    for (const l of legs) {
      const a = coords[l.from]
      const b = coords[l.to]
      if (!a || !b) continue
      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng]
        ],
        { color: PIN_COLOR.transport, weight: l.chosen ? 3 : 2, opacity: l.chosen ? 0.9 : 0.5, dashArray: l.chosen ? undefined : '6 6' }
      )
        .bindTooltip(`${l.title}: ${l.from} → ${l.to}`)
        .addTo(group)
    }
    if (placed.length && fittedKey.current !== placedKey) {
      fittedKey.current = placedKey
      m.fitBounds(L.latLngBounds(placed.map((o) => [o.lat!, o.lng!])), { padding: [60, 60], maxZoom: 14 })
    }
  }, [placedKey, activeId, legs, coords])

  if (!trip) return null
  const active = options.find((o) => o.id === activeId)
  const activeItem = items.find((i) => i.id === active?.itemId)

  return (
    <div className="flex h-full">
      <aside aria-label="Places" className="flex w-80 shrink-0 flex-col border-r border-sand-200">
        <div className="space-y-2 border-b border-sand-200 p-4">
          <Segmented<Scope>
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All' },
              { value: 'shortlist', label: 'Shortlist' },
              { value: 'package', label: 'Package' }
            ]}
          />
          <p className="flex items-center gap-1.5 text-xs text-ink-400">
            {locating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" /> Finding places on the map…
              </>
            ) : (
              <>
                {placed.length} on map{missing.length ? ` · ${missing.length} without a findable location` : ''}
              </>
            )}
          </p>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {visible.map((o) => {
            const item = items.find((i) => i.id === o.itemId)
            if (!item) return null
            const onMap = o.lat != null && o.lng != null
            return (
              <button
                key={o.id}
                onClick={() => {
                  setActiveId(o.id)
                  if (onMap) map.current?.flyTo([o.lat!, o.lng!], Math.max(map.current.getZoom(), 14), { duration: 0.6 })
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition',
                  o.id === activeId ? 'bg-white shadow-card' : 'hover:bg-sand-200/60'
                )}
              >
                <KindIcon kind={item.kind} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm', o.selected || o.status === 'booked' ? 'font-semibold' : 'font-medium text-ink-700')}>{o.title}</span>
                  <span className="block truncate text-xs text-ink-400">{o.location || item.title}</span>
                </span>
                {!onMap && <MapPinOff className="size-3.5 shrink-0 text-ink-300" />}
              </button>
            )
          })}
          {visible.length === 0 && <p className="px-3 py-8 text-center text-sm text-ink-400">No options in this view.</p>}
        </div>
      </aside>

      <div className="relative min-w-0 flex-1">
        <div ref={mapEl} className="absolute inset-0 z-0" />
        <div className="pointer-events-none absolute top-4 left-4 z-[500] flex gap-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs shadow-card backdrop-blur">
          {(Object.keys(PIN_COLOR) as ItemKind[]).map((k) => (
            <span key={k} className="flex items-center gap-1.5 capitalize">
              <span className="size-2.5 rounded-full" style={{ background: PIN_COLOR[k] }} /> {k}
            </span>
          ))}
        </div>
        {active && activeItem && (
          <div className="absolute right-4 bottom-4 z-[500] w-80 animate-pop-in rounded-2xl border border-sand-200 bg-sand-50 p-4 shadow-lift">
            <div className="flex items-start gap-3">
              <KindIcon kind={activeItem.kind} className="size-9 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{active.title}</p>
                <p className="truncate text-xs text-ink-500">{active.location || activeItem.title}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="font-semibold tabular-nums">{formatMoney(optionTotal(active, trip), active.currency)}</span>
              <Rating value={active.rating} count={active.reviewCount} />
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => editOption(active.id)}>
                Details
              </Button>
              {active.lat == null && (
                <Button size="sm" variant="ghost" onClick={() => void window.api.geo.locateOptions([active.id])}>
                  <LocateFixed /> Locate
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
