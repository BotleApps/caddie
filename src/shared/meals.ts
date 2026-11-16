export type MealKind = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'break'

interface MealSlot {
  kind: MealKind
  label: string
  re: RegExp
  /** Local clock window in minutes; outside it the meal is flagged early or late. */
  window?: [number, number]
  /** Default start and end for a new meal of this kind, as HH:MM. */
  at: [string, string]
}

export const MEAL_SLOTS: MealSlot[] = [
  { kind: 'breakfast', label: 'Breakfast', re: /breakfast/i, window: [7 * 60, 10 * 60], at: ['08:00', '09:00'] },
  { kind: 'lunch', label: 'Lunch', re: /lunch|brunch/i, window: [11 * 60 + 30, 14 * 60 + 30], at: ['13:00', '14:00'] },
  { kind: 'snack', label: 'Snack', re: /snack|coffee|dessert|ice cream/i, at: ['16:00', '16:30'] },
  { kind: 'dinner', label: 'Dinner', re: /dinner|supper/i, window: [18 * 60, 21 * 60], at: ['19:30', '21:00'] },
  { kind: 'break', label: 'Break', re: /\bbreak\b|rest stop|\bpause\b/i, at: ['15:00', '15:20'] }
]

/** The meal an activity title stands for, or null for anything else. */
export function mealOf(title: string): MealKind | null {
  return MEAL_SLOTS.find((m) => m.re.test(title))?.kind ?? null
}

export function mealLabel(kind: MealKind): string {
  return MEAL_SLOTS.find((m) => m.kind === kind)?.label ?? kind
}

/** "Early breakfast", "Late lunch" and so on, or null when the time is normal or unknown. */
export function mealTiming(kind: MealKind, hm: string | null): string | null {
  const slot = MEAL_SLOTS.find((m) => m.kind === kind)
  if (!slot?.window || !hm) return null
  const [h, m] = hm.split(':').map(Number)
  const t = h * 60 + m
  if (t < slot.window[0]) return `Early ${slot.label.toLowerCase()}`
  if (t > slot.window[1]) return `Late ${slot.label.toLowerCase()}`
  return null
}
