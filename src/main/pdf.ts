import { BrowserWindow, dialog, shell } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as repo from './db'
import { formatDateRange, formatMoney, KINDS, optionTotal, PRICE_UNITS, travellerCount } from '../shared/domain'
import { buildItinerary, formatDay, packageOptions } from '../shared/itinerary'
import { sortedStops, stopNights } from '../shared/route'
import type { Item, Trip, TripOption } from '../shared/types'

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const safeUrl = (u: string): string | null => (/^https?:\/\//i.test(u) ? u : null)

// Every option the user considered but did not choose, grouped by item.
function considered(trip: Trip, items: Item[], options: TripOption[], chosen: TripOption[]): string {
  const picked = new Set(chosen.map((c) => c.id))
  const blocks = items
    .map((item) => {
      const rest = options.filter((o) => o.itemId === item.id && !picked.has(o.id))
      if (!rest.length) return ''
      const rows = rest
        .map(
          (o) => `<tr><td><strong>${esc(o.title)}</strong>${o.provider ? `<br><small>${esc(o.provider)}</small>` : ''}</td>
            <td>${esc(o.location)}</td><td>${esc(o.status)}</td><td class="num">${esc(formatMoney(optionTotal(o, trip), o.currency))}</td></tr>`
        )
        .join('')
      return `<h3>${esc(item.title)}</h3><table><tbody>${rows}</tbody></table>`
    })
    .join('')
  return blocks ? `<h2>Other options considered</h2>${blocks}` : ''
}

function renderHtml(trip: Trip, items: Item[], options: TripOption[], full: boolean): string {
  const chosen = packageOptions(options)
  const itemById = new Map(items.map((i) => [i.id, i]))
  const total = chosen.reduce((s, o) => s + (optionTotal(o, trip) ?? 0), 0)
  const people = travellerCount(trip)
  const { days, unscheduled } = buildItinerary(trip, items, chosen)

  const stopList = sortedStops(trip)
  const routeRows = stopList
    .map((s, i) => {
      const stay = items.filter((it) => it.kind === 'stay' && it.stopId === s.id).map((it) => chosen.find((c) => c.itemId === it.id)).find(Boolean)
      const n = stopNights(s)
      return `<tr><td class="num">${i + 1}</td><td><strong>${esc(s.name)}</strong>${s.notes ? `<br><small>${esc(s.notes)}</small>` : ''}</td>
        <td>${esc(s.startDate ? formatDay(s.startDate) : '?')} → ${esc(s.endDate ? formatDay(s.endDate) : '?')}${n != null ? `<br><small>${n} night${n === 1 ? '' : 's'}</small>` : ''}</td>
        <td>${stay ? `<strong>${esc(stay.title)}</strong>${stay.details.Confirmation ? `<br><small>Ref ${esc(stay.details.Confirmation)}</small>` : ''}` : '<em>No stay chosen</em>'}</td></tr>`
    })
    .join('')

  const packageRows = KINDS.flatMap((k) =>
    items
      .filter((i) => i.kind === k.key)
      .map((i) => {
        const o = chosen.find((c) => c.itemId === i.id)
        return `<tr><td><span class="kind ${k.key}">${esc(k.label)}</span></td><td>${esc(i.title)}</td>
          <td>${o ? `<strong>${esc(o.title)}</strong>${o.provider ? `<br><small>${esc(o.provider)}</small>` : ''}` : '<em>Not decided</em>'}</td>
          <td class="num">${o ? esc(formatMoney(optionTotal(o, trip), o.currency)) : '—'}</td></tr>`
      })
  ).join('')

  const dayBlocks = days
    .map((d) => {
      const events = d.events
        .map(
          (e) => `<li><span class="time">${esc(e.time ?? '')}</span>
            <span class="kind ${e.item.kind}">${e.kind === 'checkin' ? 'Check-in' : e.kind === 'checkout' ? 'Check-out' : esc(KINDS.find((k) => k.key === e.item.kind)?.label)}</span>
            <strong>${esc(e.option.title)}</strong>${e.item.kind === 'transport' && (e.item.from || e.item.to) ? ` · ${esc(e.item.from)} → ${esc(e.item.to)}` : e.option.location ? ` · ${esc(e.option.location)}` : ''}</li>`
        )
        .join('')
      const stay = d.stays.map((s) => esc(s.option.title)).join(', ')
      const moving = d.movingFrom && d.stop ? `<p class="stay">Moving day: ${esc(d.movingFrom.name)} → ${esc(d.stop.name)}</p>` : ''
      return `<section class="day"><h3>Day ${d.index + 1} <span>${esc(formatDay(d.date))}${d.stop ? ` · ${esc(d.stop.name)}` : ''}</span></h3>
        ${moving}
        ${events ? `<ul>${events}</ul>` : ''}
        ${d.notes ? `<p class="notes">${esc(d.notes).replace(/\n/g, '<br>')}</p>` : ''}
        ${stay ? `<p class="stay">Night at ${stay}</p>` : ''}
        ${!events && !d.notes && !stay ? '<p class="muted">Free day</p>' : ''}</section>`
    })
    .join('')

  const detailBlocks = chosen
    .map((o) => {
      const item = itemById.get(o.itemId)
      const url = safeUrl(o.url)
      const unit = PRICE_UNITS.find((u) => u.key === o.priceUnit)?.label.toLowerCase()
      const details = Object.entries(o.details)
        .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
        .join('')
      return `<section class="opt"><h3>${esc(o.title)} <small>${esc(item?.title)}</small></h3>
        <p class="meta">${[o.provider, o.location, o.rating != null ? `★ ${o.rating.toFixed(1)}` : '', o.price != null ? `${formatMoney(o.price, o.currency)} ${unit}` : '', formatDateRange(o.startAt, o.endAt) !== 'Dates flexible' ? formatDateRange(o.startAt, o.endAt) : '']
          .filter(Boolean)
          .map(esc)
          .join(' · ')}${o.status === 'booked' ? ' · <strong>Booked</strong>' : ''}</p>
        ${o.pros.length ? `<p class="pc"><b>+</b> ${o.pros.map(esc).join(' · ')}</p>` : ''}
        ${o.cons.length ? `<p class="pc"><b>−</b> ${o.cons.map(esc).join(' · ')}</p>` : ''}
        ${o.deals.length ? `<p class="deals"><b>Offers:</b> ${o.deals.map(esc).join(' · ')}</p>` : ''}
        ${details ? `<dl>${details}</dl>` : ''}
        ${o.notes ? `<p class="notes">${esc(o.notes).replace(/\n/g, '<br>')}</p>` : ''}
        ${url ? `<p class="link"><a href="${esc(url)}">${esc(url.length > 90 ? url.slice(0, 90) + '…' : url)}</a></p>` : ''}</section>`
    })
    .join('')

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(trip.name)}</title><style>
  body { font: 10.5pt/1.45 -apple-system, 'Helvetica Neue', sans-serif; color: #15222d; margin: 0; }
  h1, h2, h3 { font-family: 'New York', ui-serif, Georgia, serif; margin: 0; }
  .cover { background: linear-gradient(120deg, #115b58, #1f8a85 60%, #3b7cc4); color: #fff; padding: 22px 26px; border-radius: 14px; }
  .cover h1 { font-size: 28pt; } .cover p { margin: 6px 0 0; opacity: .9; }
  .stats { display: flex; gap: 10px; margin: 14px 0 6px; } .stat { flex: 1; border: 1px solid #ece4d6; border-radius: 10px; padding: 8px 12px; }
  .stat b { display: block; font-size: 14pt; } .stat span { font-size: 8pt; text-transform: uppercase; color: #65727d; letter-spacing: .04em; }
  h2 { font-size: 15pt; margin: 22px 0 8px; border-bottom: 1px solid #ece4d6; padding-bottom: 4px; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; } td, th { padding: 6px 8px; border-bottom: 1px solid #f0ebe2; text-align: left; vertical-align: top; }
  td.num { text-align: right; white-space: nowrap; } tfoot td { font-weight: 700; border-bottom: 0; }
  .kind { display: inline-block; font-size: 7.5pt; padding: 1px 6px; border-radius: 99px; text-transform: uppercase; letter-spacing: .04em; margin-right: 4px; }
  .kind.transport { background: #edf4fb; color: #2c66a6; } .kind.stay { background: #eaf5f4; color: #115b58; } .kind.activity { background: #fdf1ec; color: #c65937; }
  .day { break-inside: avoid; border-left: 3px solid #1f8a85; padding: 2px 0 6px 12px; margin: 10px 0; }
  .day h3 { font-size: 12pt; } .day h3 span { font-family: -apple-system, sans-serif; font-size: 9pt; color: #65727d; font-weight: 400; margin-left: 6px; }
  .day ul { list-style: none; padding: 0; margin: 4px 0; } .day li { margin: 3px 0; } .time { display: inline-block; width: 38px; color: #65727d; font-variant-numeric: tabular-nums; }
  .stay { color: #115b58; font-size: 9pt; margin: 4px 0 0; } .notes { white-space: normal; background: #fcfaf6; border: 1px solid #ece4d6; border-radius: 8px; padding: 6px 9px; margin: 6px 0; }
  .muted { color: #8a949c; margin: 4px 0; } .opt { break-inside: avoid; margin: 12px 0; } .opt h3 { font-size: 12pt; } .opt h3 small { font: 9pt -apple-system, sans-serif; color: #8a949c; }
  .meta { color: #364552; margin: 3px 0; } .pc { margin: 2px 0; font-size: 9.5pt; } .deals { margin: 2px 0; font-size: 9.5pt; color: #b27a00; } dl { display: grid; grid-template-columns: max-content 1fr; gap: 1px 10px; font-size: 9pt; margin: 4px 0; }
  dt { color: #65727d; } dd { margin: 0; } .link a { color: #17736f; font-size: 8.5pt; word-break: break-all; }
  footer { margin-top: 24px; font-size: 8pt; color: #8a949c; }
  </style></head><body>
  <div class="cover"><h1>${esc(trip.name)}</h1>
    <p>${esc(trip.destinations.join(' · ') || 'Destination open')} &nbsp;|&nbsp; ${esc(formatDateRange(trip.startDate, trip.endDate))} &nbsp;|&nbsp; ${people} traveller${people === 1 ? '' : 's'} &nbsp;|&nbsp; ${esc(trip.tripType)}</p></div>
  <div class="stats">
    <div class="stat"><span>Package total</span><b>${esc(formatMoney(total, trip.currency))}</b></div>
    <div class="stat"><span>Budget</span><b>${esc(trip.budget != null ? formatMoney(trip.budget, trip.currency) : '—')}</b></div>
    <div class="stat"><span>Per person</span><b>${esc(formatMoney(total / people, trip.currency))}</b></div>
  </div>
  ${routeRows ? `<h2>Route</h2><table><tbody>${routeRows}</tbody></table>` : ''}
  <h2>Package</h2>
  <table><tbody>${packageRows || '<tr><td colspan="4" class="muted">Nothing planned yet.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="3">Total</td><td class="num">${esc(formatMoney(total, trip.currency))}</td></tr></tfoot></table>
  ${days.length ? `<h2>Day by day</h2>${dayBlocks}` : ''}
  ${unscheduled.length ? `<h2>Not yet scheduled</h2><ul>${unscheduled.map((u) => `<li>${esc(u.option.title)} <small>(${esc(u.item.title)})</small></li>`).join('')}</ul>` : ''}
  ${detailBlocks ? `<h2>Details</h2>${detailBlocks}` : ''}
  ${trip.preferences ? `<h2>Preferences</h2><p>${esc(trip.preferences)}</p>` : ''}
  ${full ? considered(trip, items, options, chosen) : ''}
  <footer>Generated by Caddie on ${esc(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}. Prices are estimates unless marked booked — verify before paying.</footer>
  </body></html>`
}

export async function exportPdf(
  tripId: string,
  parent: BrowserWindow | null,
  scope: 'itinerary' | 'everything' = 'itinerary'
): Promise<string | null> {
  const trip = repo.getTrip(tripId)
  if (!trip) throw new Error('Trip not found')
  const full = scope === 'everything'
  const html = renderHtml(trip, repo.listItems(tripId), repo.listOptions(tripId), full)
  const stamp = new Date().toLocaleString('sv-SE').slice(0, 16).replace(':', '-')
  const label = full ? 'full trip' : 'itinerary'
  const fileName = `${trip.name.replace(/[^\w\- ]+/g, '').trim() || 'trip'} ${label} ${stamp}.pdf`

  // Tests set this to skip the native save dialog.
  const outDir = process.env['WAYFINDER_PDF_OUT']
  let target: string | undefined
  if (outDir) target = join(outDir, fileName)
  else {
    const opts = { defaultPath: fileName, filters: [{ name: 'PDF', extensions: ['pdf'] }] }
    const res = parent ? await dialog.showSaveDialog(parent, opts) : await dialog.showSaveDialog(opts)
    if (res.canceled || !res.filePath) return null
    target = res.filePath
  }

  const printer = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } })
  try {
    await printer.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    const pdf = await printer.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: { top: 0.6, bottom: 0.6, left: 0.55, right: 0.55 }
    })
    writeFileSync(target, pdf)
  } finally {
    printer.destroy()
  }
  if (!outDir) void shell.openPath(target)
  return target
}
