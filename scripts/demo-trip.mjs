// Illustrative data for documentation captures; all names/prices are examples.
// This function runs inside the renderer via page.evaluate, using the real IPC API.
export async function seedDemoTrip() {
  const api = window.api
  const trip = await api.trips.create({
    name: 'Goa, at our own pace', destinations: ['Goa'], origin: 'Bengaluru',
    startDate: '2026-12-20', endDate: '2026-12-24', currency: 'INR',
    adults: 2, children: 1, seniors: 1, budget: 180000, transfers: true,
    preferences: 'Easy mornings, beach sunsets and short walks. Family rooms, breakfast and flexible cancellation.',
    budgetPlan: { transport: { min: 45000, max: 65000 }, stay: { min: 30000, max: 50000 }, activity: { min: 10000, max: 25000 } },
    weights: { price: 25, rating: 15, location: 25, comfort: 25, flexibility: 10 },
    dayNotes: {
      '2026-12-20': 'Arrive, settle in and keep the afternoon free. Sunset on Candolim Beach.',
      '2026-12-21': 'A gentle morning at Fort Aguada, followed by a long lunch and pool time.',
      '2026-12-22': 'Move to Panaji after breakfast. Explore Fontainhas in the cooler late afternoon.',
      '2026-12-23': 'Old Goa in the morning. Keep the afternoon open for cafés and souvenir shopping.',
      '2026-12-24': 'Breakfast, one last riverside stroll and an easy transfer to the airport.'
    },
    prepareChecklist: [
      { text: 'Photo ID for all four travellers', group: 'Documents', done: true },
      { text: 'Flight tickets saved offline', group: 'Documents', done: true },
      { text: 'Hotel confirmations and check-in times', group: 'Documents', done: true },
      { text: 'Travel insurance and emergency contacts', group: 'Documents', done: false },
      { text: 'Light cotton clothes for warm days', group: 'Clothing', done: true },
      { text: 'Swimwear and a beach cover-up', group: 'Clothing', done: false },
      { text: 'Comfortable shoes for the heritage walk', group: 'Clothing', done: false },
      { text: 'Sun hats for everyone', group: 'Clothing', done: false },
      { text: 'Sunscreen and insect repellent', group: 'Health & comfort', done: true },
      { text: 'Regular medicines and a small first-aid kit', group: 'Health & comfort', done: false },
      { text: 'Refillable water bottles', group: 'Health & comfort', done: false },
      { text: 'Snacks for the flight and transfers', group: 'Health & comfort', done: false },
      { text: 'Confirm an airport pickup with a child seat', group: 'Before departure', done: true },
      { text: 'Request ground-floor rooms for the family', group: 'Before departure', done: false },
      { text: 'Share the itinerary with everyone', group: 'Before departure', done: false },
      { text: 'Download maps for offline use', group: 'Before departure', done: false }
    ],
    summary: 'Four relaxed nights in Goa, with two bases and room to slow down.\n\nGetting there: a morning flight from Bengaluru, followed by a pre-arranged airport pickup.\n\nWhere to stay: two nights near Candolim Beach, then two in Panaji for cafés and heritage walks.\n\nDo not miss: sunset at Candolim, Fort Aguada and the colourful lanes of Fontainhas.\n\nBefore you go: pack sun protection, keep IDs handy and reconfirm timings with each provider.'
  })
  const north = await api.stops.create(trip.id, { name: 'Candolim', startDate: '2026-12-20', endDate: '2026-12-22', notes: 'Beach time, easy walks and relaxed mornings.' })
  const city = await api.stops.create(trip.id, { name: 'Panaji', startDate: '2026-12-22', endDate: '2026-12-24', notes: 'Heritage lanes, cafés and a riverside base.' })
  async function need(input, options) {
    const item = await api.items.create(trip.id, input)
    for (const option of options) {
      await api.options.create({
        tripId: trip.id, itemId: item.id, currency: 'INR', source: 'ai', status: 'idea',
        notes: 'Illustrative documentation example; not a live quote.', ...option
      })
    }
    return item
  }
  await need({ kind: 'transport', title: 'Bengaluru → Goa', from: 'Bengaluru', to: 'Goa Airport', startDate: '2026-12-20' }, [
    { title: 'Morning nonstop · BLR → GOI', provider: 'Sample Air', mode: 'flight', price: 6200, priceUnit: 'per_person', startAt: '2026-12-20T08:10', endAt: '2026-12-20T09:25', status: 'booked', selected: true, location: 'Goa Airport', lat: 15.3808, lng: 73.8314, rating: 4.5, details: { From: 'BLR', To: 'GOI', Duration: '1h 15m', Baggage: '15 kg + cabin bag' }, pros: ['Nonstop', 'Easy morning departure'], recommendRank: 1, recommendReason: 'Arrive before lunch and enjoy the first afternoon.' },
    { title: 'Afternoon nonstop · BLR → GOI', provider: 'Sample Air', mode: 'flight', price: 5800, priceUnit: 'per_person', startAt: '2026-12-20T14:00', endAt: '2026-12-20T15:20', location: 'Goa Airport', lat: 15.3808, lng: 73.8314, status: 'shortlist', pros: ['Lower fare'], cons: ['Less beach time on arrival'] }
  ])
  await need({ kind: 'transport', title: 'Airport pickup to Candolim', from: 'Goa Airport', to: 'Candolim', transfer: true, startDate: '2026-12-20' }, [
    { title: 'Private family airport pickup', provider: 'Sample Transfers', mode: 'car', price: 2200, priceUnit: 'total', startAt: '2026-12-20T10:00', endAt: '2026-12-20T11:00', selected: true, status: 'shortlist', location: 'Candolim', lat: 15.5185, lng: 73.7626, details: { Vehicle: 'Air-conditioned family car', Includes: 'Meet & greet, child seat' } }
  ])
  const stay = await need({ kind: 'stay', title: 'Two nights in Candolim', stopId: north.id, startDate: '2026-12-20', endDate: '2026-12-22', requirements: 'Family room, breakfast, easy beach access.' }, [
    { title: 'Cove Garden Stay', provider: 'Example stay', price: 7800, priceUnit: 'per_night', startAt: '2026-12-20T12:00', endAt: '2026-12-22T11:00', selected: true, status: 'booked', rating: 4.7, reviewCount: 324, location: 'Candolim · 5-minute walk to the beach', lat: 15.5198, lng: 73.7638, scores: { location: 9, comfort: 9, flexibility: 8 }, pros: ['Family suite', 'Breakfast included', 'Quiet garden'], cons: ['No sea view'], recommendRank: 1, recommendReason: 'Best balance for your family: calm rooms, breakfast and a short beach walk.', cancellable: true, cancelBy: '2026-12-15', deals: ['Breakfast included in the example rate'], details: { Room: 'Family garden suite', Meals: 'Breakfast included', Cancellation: 'Flexible until 15 Dec' } },
    { title: 'Palm Court Retreat', provider: 'Example stay', price: 6200, priceUnit: 'per_night', startAt: '2026-12-20T12:00', endAt: '2026-12-22T11:00', status: 'shortlist', rating: 4.3, reviewCount: 218, location: 'Candolim · 12-minute walk to the beach', lat: 15.525, lng: 73.768, scores: { location: 7, comfort: 7, flexibility: 9 }, pros: ['Lower nightly rate', 'Flexible booking'], cons: ['Longer walk to the beach'], recommendRank: 2, recommendReason: 'A good value alternative if the extra walk is comfortable for everyone.' },
    { title: 'Sea Glass Suites', provider: 'Example stay', price: 11200, priceUnit: 'per_night', startAt: '2026-12-20T12:00', endAt: '2026-12-22T11:00', status: 'idea', rating: 4.8, reviewCount: 486, location: 'Candolim beachfront', lat: 15.5158, lng: 73.761, scores: { location: 10, comfort: 9, flexibility: 5 }, pros: ['Sea views', 'Direct beach access'], cons: ['Higher price', 'Less flexible cancellation'] }
  ])
  await need({ kind: 'transport', title: 'Candolim → Panaji', from: 'Candolim', to: 'Panaji', transfer: true, startDate: '2026-12-22' }, [
    { title: 'Private transfer to Panaji', provider: 'Sample Transfers', mode: 'car', price: 1200, priceUnit: 'total', startAt: '2026-12-22T11:00', endAt: '2026-12-22T11:45', selected: true, status: 'shortlist', location: 'Panaji', lat: 15.4909, lng: 73.8278 }
  ])
  await need({ kind: 'stay', title: 'Two nights in Panaji', stopId: city.id, startDate: '2026-12-22', endDate: '2026-12-24' }, [
    { title: 'Courtyard House', provider: 'Example stay', price: 8600, priceUnit: 'per_night', startAt: '2026-12-22T12:00', endAt: '2026-12-24T11:00', selected: true, status: 'shortlist', rating: 4.6, reviewCount: 182, location: 'Fontainhas, Panaji', lat: 15.4935, lng: 73.8311, scores: { location: 9, comfort: 8, flexibility: 9 }, pros: ['Walkable heritage quarter', 'Ground-floor family room'], cons: ['Limited parking'], recommendRank: 1, recommendReason: 'An easy base for short walks, cafés and a relaxed final two days.' },
    { title: 'Riverside Loft', provider: 'Example stay', price: 12400, priceUnit: 'per_night', startAt: '2026-12-22T12:00', endAt: '2026-12-24T11:00', status: 'rejected', rating: 4.5, location: 'Panaji riverfront', lat: 15.499, lng: 73.831, cons: ['Stairs to the room', 'Over the preferred stay budget'] }
  ])
  const activities = [
    ['Candolim sunset walk', north.id, '2026-12-20', '17:00', '18:00', 0, 15.517, 73.761, 'Bring hats and water; keep the pace gentle.'],
    ['Fort Aguada morning visit', north.id, '2026-12-21', '09:00', '10:30', 800, 15.4925, 73.7739, 'Comfortable shoes and sun protection.'],
    ['Fontainhas heritage walk', city.id, '2026-12-22', '16:00', '17:30', 1600, 15.493, 73.832, 'Respect private homes and ask before taking portraits.'],
    ['Old Goa churches & museums', city.id, '2026-12-23', '09:30', '12:00', 1200, 15.5008, 73.9116, 'Modest clothing for churches; bring water.']
  ]
  for (const [title, stopId, date, start, end, price, lat, lng, highlight] of activities) {
    await need({ kind: 'activity', title, stopId, startDate: date }, [
      { title, price, priceUnit: 'total', startAt: `${date}T${start}`, endAt: `${date}T${end}`, selected: true, status: 'shortlist', lat, lng, location: title, highlight, rating: 4.7, prepare: highlight }
    ])
  }
  for (const [title, start, end, price] of [['Breakfast before departure', '06:30', '07:00', 800], ['Lunch near the beach', '13:00', '14:00', 1600], ['Family dinner in Candolim', '19:00', '20:00', 2400]]) {
    await need({ kind: 'activity', title, stopId: north.id, startDate: '2026-12-20' }, [
      { title, price, priceUnit: 'total', startAt: `2026-12-20T${start}`, endAt: `2026-12-20T${end}`, selected: true, status: 'shortlist', lat: 15.519, lng: 73.765, location: 'Candolim', details: { Note: 'Illustrative meal allowance' } }
    ])
  }
  await need({ kind: 'transport', title: 'Panaji → Goa Airport', from: 'Panaji', to: 'Goa Airport', transfer: true, startDate: '2026-12-24' }, [
    { title: 'Family airport drop-off', provider: 'Sample Transfers', mode: 'car', price: 1800, priceUnit: 'total', startAt: '2026-12-24T12:00', endAt: '2026-12-24T13:00', selected: true, status: 'shortlist', lat: 15.3808, lng: 73.8314, location: 'Goa Airport' }
  ])
  await need({ kind: 'transport', title: 'Goa → Bengaluru', from: 'Goa Airport', to: 'Bengaluru', startDate: '2026-12-24' }, [
    { title: 'Afternoon nonstop · GOI → BLR', provider: 'Sample Air', mode: 'flight', price: 5900, priceUnit: 'per_person', startAt: '2026-12-24T15:00', endAt: '2026-12-24T16:15', selected: true, status: 'booked', lat: 15.3808, lng: 73.8314, location: 'Goa Airport', details: { From: 'GOI', To: 'BLR', Duration: '1h 15m' } }
  ])
  return { tripId: trip.id, stayId: stay.id }
}

// Cache known endpoints in the isolated screenshot profile; no live geocoding needed.
export const demoCoordinates = [
  ['bengaluru', 12.9716, 77.5946],
  ['goa airport', 15.3808, 73.8314],
  ['candolim', 15.5185, 73.7626],
  ['panaji', 15.4909, 73.8278]
]
