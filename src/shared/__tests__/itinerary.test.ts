import { describe, it, expect } from 'vitest'
import { addDays, dayRange, buildItinerary, packageOptions, formatDay } from '../itinerary'
import { makeTrip, makeStop, makeItem, makeOption } from './_factory'

describe('addDays', () => {
  it('adds and subtracts days across month boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })
})

describe('dayRange', () => {
  it('lists each day inclusive of both ends', () => {
    expect(dayRange('2026-12-20', '2026-12-23')).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'])
  })
})

describe('packageOptions', () => {
  it('keeps chosen and booked, optionally shortlisted', () => {
    const chosen = makeOption({ itemId: 'i', selected: true })
    const booked = makeOption({ itemId: 'i', status: 'booked' })
    const short = makeOption({ itemId: 'i', status: 'shortlist' })
    const idea = makeOption({ itemId: 'i', status: 'idea' })
    expect(packageOptions([chosen, booked, short, idea]).map((o) => o.id).sort()).toEqual([chosen.id, booked.id].sort())
    expect(packageOptions([chosen, short], true)).toHaveLength(2)
  })
})

describe('formatDay', () => {
  it('shows weekday, day and month', () => {
    expect(formatDay('2026-12-20')).toMatch(/Sun 20 Dec/)
  })
})

describe('buildItinerary', () => {
  it('spans one day per calendar date and places a stay check-in', () => {
    const stop = makeStop({ id: 's1', name: 'Goa', startDate: '2026-12-20', endDate: '2026-12-23' })
    const trip = makeTrip({ stops: [stop], startDate: '2026-12-20', endDate: '2026-12-23' })
    const stay = makeItem({ kind: 'stay', title: 'Stay in Goa', stopId: 's1', startDate: '2026-12-20', endDate: '2026-12-23' })
    const pick = makeOption({ itemId: stay.id, selected: true, startAt: '2026-12-20T14:00', endAt: '2026-12-23T11:00' })
    const it = buildItinerary(trip, [stay], [pick])
    expect(it.days).toHaveLength(4) // 20,21,22,23
    const checkIn = it.days[0].events.find((e) => e.kind === 'checkin')
    expect(checkIn).toBeTruthy()
  })

  it('puts an undated option into unscheduled', () => {
    const trip = makeTrip({ stops: [makeStop({ id: 's1', startDate: '2026-12-20', endDate: '2026-12-23' })], startDate: '2026-12-20', endDate: '2026-12-23' })
    const act = makeItem({ kind: 'activity', title: 'Loose activity', stopId: 's1', startDate: null })
    const opt = makeOption({ itemId: act.id, selected: true, startAt: null })
    const it = buildItinerary(trip, [act], [opt])
    expect(it.unscheduled.length).toBeGreaterThanOrEqual(1)
  })
})
