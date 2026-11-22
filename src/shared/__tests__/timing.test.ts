import { describe, it, expect } from 'vitest'
import { clockMinutes, clockString, hasTime, airportDirection, isInternational, flightsOf } from '../timing'
import { makeItem, makeOption } from './_factory'

describe('clockMinutes / clockString', () => {
  it('round-trips a date-time', () => {
    const s = '2026-12-20T14:30'
    expect(clockString(clockMinutes(s))).toBe(s)
  })
  it('treats a date-only value as midnight', () => {
    expect(clockString(clockMinutes('2026-12-20'))).toBe('2026-12-20T00:00')
  })
})

describe('hasTime', () => {
  it('is true only when a time is present', () => {
    expect(hasTime('2026-12-20T09:00')).toBe(true)
    expect(hasTime('2026-12-20')).toBe(false)
    expect(hasTime(null)).toBe(false)
  })
})

describe('airportDirection', () => {
  it('detects a run toward the airport', () => {
    expect(airportDirection({ from: 'Hotel', to: 'Dabolim Airport', title: '' })).toBe('to')
  })
  it('detects a run from the airport', () => {
    expect(airportDirection({ from: 'BLR Airport', to: 'Home', title: '' })).toBe('from')
  })
  it('returns null when neither end is an airport', () => {
    expect(airportDirection({ from: 'Hotel', to: 'Beach', title: '' })).toBeNull()
  })
})

describe('isInternational', () => {
  it('defaults to international when unknown', () => {
    expect(isInternational({ details: {} })).toBe(true)
    expect(isInternational(null)).toBe(true)
  })
  it('respects an explicit domestic flag', () => {
    expect(isInternational({ details: { International: 'no' } })).toBe(false)
    expect(isInternational({ details: { International: 'domestic' } })).toBe(false)
  })
})

describe('flightsOf', () => {
  it('reads chosen times for non-transfer legs only', () => {
    const flight = makeItem({ kind: 'transport', title: 'BLR → GOI', transfer: false })
    const transfer = makeItem({ kind: 'transport', title: 'Airport → hotel', transfer: true })
    const pick = makeOption({ itemId: flight.id, startAt: '2026-12-20T06:00', endAt: '2026-12-20T07:15', selected: true })
    const flights = flightsOf([flight, transfer], [pick])
    expect(flights).toHaveLength(1)
    expect(flights[0].start).not.toBeNull()
  })
})
