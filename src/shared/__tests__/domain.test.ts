import { describe, it, expect } from 'vitest'
import {
  nightsBetween,
  travellerCount,
  billableCount,
  optionTotal,
  priceBasis,
  scoreOptions,
  formatMoney,
  formatDateRange,
  defaultBudgetPlan,
  rangeState,
  findPrompt,
  isFindPrompt,
  partyLabel
} from '../domain'
import { makeTrip, makeOption } from './_factory'

describe('nightsBetween', () => {
  it('returns null for missing dates', () => {
    expect(nightsBetween(null, '2026-12-25')).toBeNull()
    expect(nightsBetween('2026-12-20', null)).toBeNull()
    expect(nightsBetween(undefined, undefined)).toBeNull()
  })
  it('returns null for invalid dates', () => {
    expect(nightsBetween('not-a-date', '2026-12-25')).toBeNull()
  })
  it('counts nights between two dates', () => {
    expect(nightsBetween('2026-12-20', '2026-12-25')).toBe(5)
  })
  it('clamps negative spans to 0', () => {
    expect(nightsBetween('2026-12-25', '2026-12-20')).toBe(0)
  })
  it('ignores the time portion', () => {
    expect(nightsBetween('2026-12-20T14:00', '2026-12-22T11:00')).toBe(2)
  })
})

describe('travellerCount / billableCount', () => {
  it('counts everyone, floor of 1', () => {
    expect(travellerCount(makeTrip({ adults: 2, children: 1, infants: 1, seniors: 1 }))).toBe(5)
    expect(travellerCount(makeTrip({ adults: 0, children: 0, infants: 0, seniors: 0 }))).toBe(1)
  })
  it('excludes infants from billable count', () => {
    expect(billableCount(makeTrip({ adults: 2, children: 1, infants: 2, seniors: 1 }))).toBe(4)
  })
})

describe('optionTotal', () => {
  const trip = makeTrip({ adults: 2, children: 1, infants: 1, startDate: '2026-12-20', endDate: '2026-12-25' }) // 3 billable (infant excluded), 5 nights

  it('returns null when price is null', () => {
    expect(optionTotal(makeOption({ itemId: 'i', price: null }), trip)).toBeNull()
  })
  it('per_person multiplies by billable travellers', () => {
    expect(optionTotal(makeOption({ itemId: 'i', price: 1000, priceUnit: 'per_person' }), trip)).toBe(3000)
  })
  it('per_night multiplies by nights', () => {
    expect(optionTotal(makeOption({ itemId: 'i', price: 2000, priceUnit: 'per_night', startAt: '2026-12-20', endAt: '2026-12-25' }), trip)).toBe(10000)
  })
  it('per_person_per_night multiplies by both', () => {
    expect(optionTotal(makeOption({ itemId: 'i', price: 500, priceUnit: 'per_person_per_night', startAt: '2026-12-20', endAt: '2026-12-25' }), trip)).toBe(500 * 3 * 5)
  })
  it('total is taken as-is when it covers the whole party', () => {
    expect(optionTotal(makeOption({ itemId: 'i', price: 9000, priceUnit: 'total' }), trip)).toBe(9000)
  })
  it('total scales from pricedFor to the party size', () => {
    // one fare of 3000 covers 1 → scaled to 3 billable travellers
    expect(optionTotal(makeOption({ itemId: 'i', price: 3000, priceUnit: 'total', pricedFor: 1 }), trip)).toBe(9000)
  })
})

describe('priceBasis', () => {
  const trip = makeTrip({ adults: 2, children: 0, infants: 0 })
  it('is empty for a plain total', () => {
    expect(priceBasis(makeOption({ itemId: 'i', price: 5000, priceUnit: 'total' }), trip)).toBe('')
  })
  it('describes per-person maths', () => {
    expect(priceBasis(makeOption({ itemId: 'i', price: 2400, priceUnit: 'per_person' }), trip)).toContain('× 2')
  })
})

describe('scoreOptions', () => {
  const trip = makeTrip({ weights: { price: 3, rating: 3, location: 0, comfort: 0, flexibility: 0 } })
  it('scores the cheapest option highest on price', () => {
    const cheap = makeOption({ itemId: 'i', price: 1000, priceUnit: 'total', rating: 4 })
    const dear = makeOption({ itemId: 'i', price: 2000, priceUnit: 'total', rating: 4 })
    const scores = scoreOptions([cheap, dear], trip)
    expect(scores.get(cheap.id)!.criteria.price).toBe(10)
    expect(scores.get(dear.id)!.criteria.price).toBe(5)
    expect(scores.get(cheap.id)!.overall!).toBeGreaterThan(scores.get(dear.id)!.overall!)
  })
  it('converts a /5 rating to /10', () => {
    const o = makeOption({ itemId: 'i', price: 1000, rating: 5 })
    expect(scoreOptions([o], trip).get(o.id)!.criteria.rating).toBe(10)
  })
  it('overall is null when no weighted criterion has a value', () => {
    const o = makeOption({ itemId: 'i', price: null, rating: null })
    expect(scoreOptions([o], trip).get(o.id)!.overall).toBeNull()
  })
})

describe('formatMoney', () => {
  it('renders an em dash for null/NaN', () => {
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney(NaN)).toBe('—')
  })
  it('includes the amount digits', () => {
    expect(formatMoney(48500, 'INR')).toMatch(/48,?500/)
  })
})

describe('formatDateRange', () => {
  it('shows both ends with a year on the end', () => {
    expect(formatDateRange('2026-12-20', '2026-12-25')).toMatch(/20 Dec.*25 Dec 2026/)
  })
  it('handles a single start date', () => {
    expect(formatDateRange('2026-12-20', null)).toMatch(/^From /)
  })
  it('falls back when no dates', () => {
    expect(formatDateRange(null, null)).toBe('Dates flexible')
  })
})

describe('defaultBudgetPlan', () => {
  it('splits transport/stay/activity with min < max ranges', () => {
    const plan = defaultBudgetPlan(100000)
    for (const k of ['transport', 'stay', 'activity'] as const) {
      expect(plan[k].min).toBeLessThan(plan[k].max)
      expect(plan[k].min).toBeGreaterThan(0)
    }
    // stay gets the largest share
    expect(plan.stay.max).toBeGreaterThan(plan.transport.max)
    expect(plan.stay.max).toBeGreaterThan(plan.activity.max)
  })
})

describe('rangeState', () => {
  const range = { min: 5000, max: 8000 }
  it('classifies under / within / over at the boundaries', () => {
    expect(rangeState(4999, range)).toBe('under')
    expect(rangeState(5000, range)).toBe('within')
    expect(rangeState(8000, range)).toBe('within')
    expect(rangeState(8001, range)).toBe('over')
  })
})

describe('findPrompt / isFindPrompt', () => {
  it('builds kind-specific prompts and recognises them', () => {
    const p = findPrompt({ kind: 'stay', title: 'Stay in Goa' })
    expect(p).toContain('stays')
    expect(isFindPrompt(p)).toBe(true)
  })
  it('does not flag an arbitrary prompt', () => {
    expect(isFindPrompt('Write the trip summary.')).toBe(false)
  })
})

describe('partyLabel', () => {
  it('joins present groups', () => {
    expect(partyLabel(makeTrip({ adults: 2, children: 1, infants: 0, seniors: 0 }))).toBe('2 adults · 1 child')
  })
  it('falls back to 1 traveller', () => {
    expect(partyLabel(makeTrip({ adults: 0, children: 0, infants: 0, seniors: 0 }))).toBe('1 traveller')
  })
})
