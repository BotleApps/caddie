import { describe, it, expect } from 'vitest'
import { windowOf, clashFor } from '../overlap'
import { makeItem, makeOption } from './_factory'

describe('windowOf', () => {
  it('returns null without a timed start', () => {
    expect(windowOf({ startAt: '2026-12-20', endAt: null })).toBeNull()
    expect(windowOf({ startAt: null, endAt: null })).toBeNull()
  })
  it('defaults to a one-hour window when end is missing', () => {
    const w = windowOf({ startAt: '2026-12-20T10:00', endAt: null })!
    expect(w[1] - w[0]).toBe(60 * 60000)
  })
  it('uses the given end when valid', () => {
    const w = windowOf({ startAt: '2026-12-20T10:00', endAt: '2026-12-20T12:30' })!
    expect(w[1] - w[0]).toBe(150 * 60000)
  })
})

describe('clashFor', () => {
  const act = makeItem({ kind: 'activity', title: 'A' })
  const act2 = makeItem({ kind: 'activity', title: 'B' })

  it('finds an overlapping chosen activity', () => {
    const a = makeOption({ itemId: act.id, startAt: '2026-12-20T10:00', endAt: '2026-12-20T12:00', selected: true })
    const b = makeOption({ itemId: act2.id, startAt: '2026-12-20T11:00', endAt: '2026-12-20T13:00', selected: true })
    expect(clashFor(b, [a, b], [act, act2])?.id).toBe(a.id)
  })

  it('does not clash when windows are disjoint', () => {
    const a = makeOption({ itemId: act.id, startAt: '2026-12-20T10:00', endAt: '2026-12-20T11:00', selected: true })
    const b = makeOption({ itemId: act2.id, startAt: '2026-12-20T11:30', endAt: '2026-12-20T12:30', selected: true })
    expect(clashFor(b, [a, b], [act, act2])).toBeNull()
  })

  it('ignores options that are not chosen', () => {
    const a = makeOption({ itemId: act.id, startAt: '2026-12-20T10:00', endAt: '2026-12-20T12:00', status: 'idea' })
    const b = makeOption({ itemId: act2.id, startAt: '2026-12-20T11:00', endAt: '2026-12-20T13:00', selected: true })
    expect(clashFor(b, [a, b], [act, act2])).toBeNull()
  })

  it('never clashes a stay', () => {
    const stayItem = makeItem({ kind: 'stay', title: 'Hotel' })
    const stay = makeOption({ itemId: stayItem.id, startAt: '2026-12-20T14:00', endAt: '2026-12-25T11:00', selected: true })
    const activity = makeOption({ itemId: act.id, startAt: '2026-12-21T10:00', endAt: '2026-12-21T12:00', selected: true })
    expect(clashFor(activity, [stay, activity], [stayItem, act])).toBeNull()
  })
})
