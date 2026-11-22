import { describe, it, expect } from 'vitest'
import { samePlace, sortedStops, stopNights, chosenOption, classifyTransport, legEnds, planIssues } from '../route'
import { makeTrip, makeStop, makeItem, makeOption } from './_factory'

describe('samePlace', () => {
  it('matches case-insensitively and trims', () => {
    expect(samePlace(' Goa ', 'goa')).toBe(true)
    expect(samePlace('North Goa', 'South Goa')).toBe(false)
  })
})

describe('sortedStops / stopNights', () => {
  it('orders stops by start date', () => {
    const trip = makeTrip({
      stops: [makeStop({ id: 'b', name: 'Mykonos', startDate: '2026-12-24' }), makeStop({ id: 'a', name: 'Athens', startDate: '2026-12-20' })]
    })
    expect(sortedStops(trip).map((s) => s.name)).toEqual(['Athens', 'Mykonos'])
  })
  it('counts the nights of a stop', () => {
    expect(stopNights(makeStop({ startDate: '2026-12-20', endDate: '2026-12-25' }))).toBe(5)
  })
})

describe('chosenOption', () => {
  it('returns the selected or booked option for an item', () => {
    const idea = makeOption({ itemId: 'i', status: 'idea' })
    const picked = makeOption({ itemId: 'i', selected: true })
    expect(chosenOption([idea, picked], 'i')?.id).toBe(picked.id)
    expect(chosenOption([idea], 'i')).toBeUndefined()
  })
})

describe('legEnds', () => {
  it('uses explicit from/to when present', () => {
    expect(legEnds(makeItem({ kind: 'transport', from: 'Bangalore', to: 'Goa' }))).toEqual({ from: 'Bangalore', to: 'Goa' })
  })
  it('parses an arrow title when fields are empty', () => {
    expect(legEnds(makeItem({ kind: 'transport', title: 'Flight Bangalore → Goa', from: '', to: '' }))).toEqual({ from: 'Bangalore', to: 'Goa' })
  })
  it('parses a "X to Y" title', () => {
    expect(legEnds(makeItem({ kind: 'transport', title: 'Train Athens to Mykonos', from: '', to: '' }))).toEqual({ from: 'Athens', to: 'Mykonos' })
  })
})

describe('classifyTransport', () => {
  const athens = makeStop({ id: 's1', name: 'Athens', startDate: '2026-12-20', endDate: '2026-12-23' })
  const mykonos = makeStop({ id: 's2', name: 'Mykonos', startDate: '2026-12-23', endDate: '2026-12-26' })
  const trip = makeTrip({ stops: [athens, mykonos], destinations: ['Greece'] })

  it('classifies arrival, between and departure legs', () => {
    const arrival = makeItem({ kind: 'transport', title: 'Fly to Athens', from: 'Bangalore', to: 'Athens' })
    const between = makeItem({ kind: 'transport', title: 'Ferry', from: 'Athens', to: 'Mykonos' })
    const departure = makeItem({ kind: 'transport', title: 'Fly home', from: 'Mykonos', to: 'Bangalore' })
    const legs = classifyTransport(trip, [arrival, between, departure])
    expect(legs.arrival).toHaveLength(1)
    expect(legs.between[0].items).toHaveLength(1)
    expect(legs.departure).toHaveLength(1)
  })

  it('puts a transfer bound to a stop into local', () => {
    const transfer = makeItem({ kind: 'transport', title: 'Airport → hotel', transfer: true, stopId: 's1' })
    expect(classifyTransport(trip, [transfer]).local).toHaveLength(1)
  })

  it('puts everything in "other" when there are no stops', () => {
    const noStops = makeTrip({ stops: [] })
    const leg = makeItem({ kind: 'transport', from: 'A', to: 'B' })
    expect(classifyTransport(noStops, [leg]).other).toHaveLength(1)
  })
})

describe('planIssues', () => {
  it('warns when there are nights but no stops planned', () => {
    const trip = makeTrip({ stops: [], startDate: '2026-12-20', endDate: '2026-12-25' })
    const ids = planIssues(trip, [], []).map((i) => i.id)
    expect(ids).toContain('no-route')
  })

  it('warns about a one-way plan with a single leg', () => {
    const trip = makeTrip({ stops: [] })
    const outbound = makeItem({ kind: 'transport', title: 'Fly to Goa', from: 'BLR', to: 'Goa' })
    const ids = planIssues(trip, [outbound], []).map((i) => i.id)
    expect(ids).toContain('one-way')
  })

  it('warns when chosen options exceed the budget', () => {
    const trip = makeTrip({ budget: 10000, stops: [makeStop({ id: 's1', name: 'Goa' })] })
    const stay = makeItem({ kind: 'stay', title: 'Stay in Goa', stopId: 's1' })
    const over = makeOption({ itemId: stay.id, price: 50000, priceUnit: 'total', selected: true })
    const issues = planIssues(trip, [stay], [over])
    expect(issues.some((i) => i.level === 'warn' && /budget/i.test(i.text))).toBe(true)
  })
})
