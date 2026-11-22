import { describe, it, expect } from 'vitest'
import { mealOf, mealLabel, mealTiming } from '../meals'

describe('mealOf', () => {
  it('recognises meal titles', () => {
    expect(mealOf('Breakfast at the hotel')).toBe('breakfast')
    expect(mealOf('Lunch by the beach')).toBe('lunch')
    expect(mealOf('Dinner at Thalassa')).toBe('dinner')
    expect(mealOf('Coffee and dessert')).toBe('snack')
  })
  it('returns null for a non-meal activity', () => {
    expect(mealOf('Aguada Fort visit')).toBeNull()
  })
})

describe('mealLabel', () => {
  it('maps a kind to its label', () => {
    expect(mealLabel('breakfast')).toBe('Breakfast')
    expect(mealLabel('dinner')).toBe('Dinner')
  })
})

describe('mealTiming', () => {
  it('flags an early or late meal relative to its window', () => {
    expect(mealTiming('breakfast', '06:00')).toBe('Early breakfast')
    expect(mealTiming('dinner', '22:00')).toBe('Late dinner')
  })
  it('returns null inside the window or when time is unknown', () => {
    expect(mealTiming('breakfast', '08:30')).toBeNull()
    expect(mealTiming('breakfast', null)).toBeNull()
  })
  it('returns null for kinds without a window', () => {
    expect(mealTiming('snack', '23:00')).toBeNull()
  })
})
