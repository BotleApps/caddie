import type { Item, ItemKind, Stop, Trip, TripOption } from '../types'

// Minimal valid fixtures with overrides, so each test states only what matters.

let seq = 0
const id = (p: string): string => `${p}-${++seq}`

export function makeTrip(over: Partial<Trip> = {}): Trip {
  return {
    id: 'trip-1',
    name: 'Test Trip',
    destinations: ['Goa'],
    origin: 'Bangalore',
    startDate: '2026-12-20',
    endDate: '2026-12-25',
    adults: 2,
    children: 0,
    infants: 0,
    seniors: 0,
    tripType: 'beach',
    budget: 100000,
    budgetPlan: null,
    transfers: null,
    currency: 'INR',
    preferences: '',
    weights: { price: 3, rating: 3, location: 2, comfort: 2, flexibility: 1 },
    dayNotes: {},
    stops: [],
    prepareChecklist: [],
    prepareChecklistAt: null,
    prepareChecklistSig: null,
    summary: '',
    summaryAt: null,
    summarySig: null,
    passes: [],
    passesAt: null,
    passesSig: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...over
  }
}

export function makeStop(over: Partial<Stop> = {}): Stop {
  return { id: id('stop'), name: 'Goa', startDate: '2026-12-20', endDate: '2026-12-25', notes: '', ...over }
}

export function makeItem(over: Partial<Item> & { kind: ItemKind }): Item {
  return {
    id: id('item'),
    tripId: 'trip-1',
    title: 'Need',
    requirements: '',
    stopId: null,
    startDate: null,
    endDate: null,
    from: '',
    to: '',
    transfer: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    ...over
  }
}

export function makeOption(over: Partial<TripOption> & { itemId: string }): TripOption {
  return {
    id: id('opt'),
    tripId: 'trip-1',
    title: 'Option',
    provider: '',
    url: '',
    price: null,
    currency: 'INR',
    priceUnit: 'total',
    pricedFor: null,
    rating: null,
    reviewCount: null,
    location: '',
    lat: null,
    lng: null,
    mode: null,
    imageUrls: [],
    imageUrl: '',
    startAt: null,
    endAt: null,
    pros: [],
    cons: [],
    deals: [],
    notes: '',
    details: {},
    scores: {},
    status: 'idea',
    selected: false,
    source: 'manual',
    edited: [],
    recommendRank: null,
    recommendReason: '',
    prepare: '',
    highlight: '',
    cancellable: null,
    cancelBy: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...over
  }
}
