import { describe, it, expect } from 'vitest'
import { stepStates, nextStep, summarizePackage, prepareSignature, sortItemsChrono } from '../package'
import { makeTrip, makeStop, makeItem, makeOption } from './_factory'

// A trip with one stop and the three core needs, each with an option (none chosen).
function tripWithNeeds() {
  const stop = makeStop({ id: 'stop-goa', name: 'Goa', startDate: '2026-12-20', endDate: '2026-12-25' })
  const trip = makeTrip({ stops: [stop], destinations: ['Goa'] })
  const transport = makeItem({ kind: 'transport', title: 'Bangalore → Goa', from: 'Bangalore', to: 'Goa', startDate: '2026-12-20' })
  const stay = makeItem({ kind: 'stay', title: 'Stay in Goa', stopId: 'stop-goa', startDate: '2026-12-20', endDate: '2026-12-25' })
  const activity = makeItem({ kind: 'activity', title: 'Beach day', stopId: 'stop-goa', startDate: '2026-12-21' })
  return { trip, stop, transport, stay, activity }
}

describe('stepStates', () => {
  it('marks a kind empty when it has no options', () => {
    const { trip, transport } = tripWithNeeds()
    const states = stepStates(trip, [transport], [])
    expect(states.transport).toBe('empty')
    expect(states.stay).toBe('empty')
    expect(states.prepare).toBe('empty')
  })

  it('marks a kind "options" when it has options but none chosen', () => {
    const { trip, transport } = tripWithNeeds()
    const opt = makeOption({ itemId: transport.id, price: 10000, selected: false, status: 'idea' })
    expect(stepStates(trip, [transport], [opt]).transport).toBe('options')
  })

  it('marks a kind "done" when an option is selected or booked', () => {
    const { trip, transport, stay } = tripWithNeeds()
    const chosen = makeOption({ itemId: transport.id, price: 10000, selected: true })
    const booked = makeOption({ itemId: stay.id, price: 30000, status: 'booked' })
    const states = stepStates(trip, [transport, stay], [chosen, booked])
    expect(states.transport).toBe('done')
    expect(states.stay).toBe('done')
  })

  it('ignores rejected options when deciding state', () => {
    const { trip, transport } = tripWithNeeds()
    const rejected = makeOption({ itemId: transport.id, price: 10000, status: 'rejected' })
    expect(stepStates(trip, [transport], [rejected]).transport).toBe('empty')
  })

  it('derives prepare state from the checklist, not options', () => {
    const base = tripWithNeeds()
    expect(stepStates(base.trip, [], []).prepare).toBe('empty')
    const withList = makeTrip({ prepareChecklist: [{ text: 'Passport', group: 'Documents', done: false }] })
    expect(stepStates(withList, [], []).prepare).toBe('done')
  })
})

describe('nextStep', () => {
  it('points at the first not-done step (empty counts as not-done)', () => {
    const { trip, transport, stay } = tripWithNeeds()
    // transport chosen, stay has only ideas → next is stay
    const chosen = makeOption({ itemId: transport.id, price: 10000, selected: true })
    const stayIdea = makeOption({ itemId: stay.id, price: 30000, status: 'idea' })
    expect(nextStep(trip, [transport, stay], [chosen, stayIdea])).toBe('stay')
  })

  it('advances to activity once travel and stay are decided', () => {
    const { trip, transport, stay, activity } = tripWithNeeds()
    const t = makeOption({ itemId: transport.id, price: 10000, selected: true })
    const s = makeOption({ itemId: stay.id, price: 30000, selected: true })
    expect(nextStep(trip, [transport, stay, activity], [t, s])).toBe('activity')
  })

  it('falls through to prepare when travel/stay/activity are done but no checklist', () => {
    const { trip, transport, stay, activity } = tripWithNeeds()
    const opts = [transport, stay, activity].map((i) => makeOption({ itemId: i.id, price: 1000, selected: true }))
    expect(nextStep(trip, [transport, stay, activity], opts)).toBe('prepare')
  })

  it('returns null when everything including the checklist is done', () => {
    const { transport, stay, activity } = tripWithNeeds()
    const trip = makeTrip({ stops: [makeStop({ id: 'stop-goa' })], prepareChecklist: [{ text: 'x', group: 'g', done: false }] })
    const opts = [transport, stay, activity].map((i) => makeOption({ itemId: i.id, price: 1000, selected: true }))
    expect(nextStep(trip, [transport, stay, activity], opts)).toBeNull()
  })
})

describe('summarizePackage', () => {
  it('counts a stay as done over the stop nights when chosen', () => {
    const { trip, stay } = tripWithNeeds()
    const chosen = makeOption({ itemId: stay.id, price: 30000, priceUnit: 'per_night', selected: true, startAt: '2026-12-20', endAt: '2026-12-25' })
    const summary = summarizePackage(trip, [stay], [chosen])
    const stayS = summary.sections.find((s) => s.kind === 'stay')!
    expect(stayS.expected).toBe(5) // 5 stop-nights
    expect(stayS.done).toBe(5)
  })

  it('reports a missing stay when a stop has no stay need', () => {
    const { trip } = tripWithNeeds()
    const summary = summarizePackage(trip, [], [])
    const stayS = summary.sections.find((s) => s.kind === 'stay')!
    expect(stayS.lines.some((l) => l.status === 'missing')).toBe(true)
  })

  it('totals only options that are chosen/counted', () => {
    const { trip, stay } = tripWithNeeds()
    const chosen = makeOption({ itemId: stay.id, price: 30000, priceUnit: 'total', selected: true })
    const total = summarizePackage(trip, [stay], [chosen]).total
    expect(total).toBeGreaterThanOrEqual(30000)
  })
})

describe('sortItemsChrono', () => {
  it('orders needs by their date', () => {
    const { trip, stop } = tripWithNeeds()
    const later = makeItem({ kind: 'activity', title: 'Late', stopId: stop.id, startDate: '2026-12-24' })
    const earlier = makeItem({ kind: 'activity', title: 'Early', stopId: stop.id, startDate: '2026-12-21' })
    const sorted = sortItemsChrono([later, earlier], [], trip)
    expect(sorted.map((i) => i.title)).toEqual(['Early', 'Late'])
  })
})

describe('prepareSignature', () => {
  it('is stable for the same plan', () => {
    const { trip, stay } = tripWithNeeds()
    const opt = makeOption({ itemId: stay.id, price: 30000, selected: true })
    const a = prepareSignature(trip, [stay], [opt])
    const b = prepareSignature(trip, [stay], [opt])
    expect(a).toBe(b)
  })

  it('changes when a chosen leg changes', () => {
    const { trip, stay } = tripWithNeeds()
    const opt = makeOption({ itemId: stay.id, price: 30000, selected: true })
    const before = prepareSignature(trip, [stay], [opt])
    const after = prepareSignature(trip, [stay], [{ ...opt, price: 45000 }])
    expect(after).not.toBe(before)
  })

  it('ignores idea options that are neither shortlisted nor chosen', () => {
    const { trip, stay } = tripWithNeeds()
    const idea = makeOption({ itemId: stay.id, price: 30000, status: 'idea', selected: false })
    expect(prepareSignature(trip, [stay], [idea])).toBe(prepareSignature(trip, [stay], []))
  })
})
