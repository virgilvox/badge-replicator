import type { Unit } from './types'

export const MM_PER_INCH = 25.4

export function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value))
}

/** Convert a value the user typed in `unit` into inches. */
export function toInches(value: number, unit: Unit): number {
  return unit === 'mm' ? value / MM_PER_INCH : value
}

/** Convert inches into `unit`, rounded to a sane number of places for input. */
export function fromInches(inches: number, unit: Unit): number {
  return unit === 'mm'
    ? Math.round(inches * MM_PER_INCH * 10) / 10
    : Math.round(inches * 1000) / 1000
}

/** Inches formatted for a readout, with the unit appended. */
export function formatLength(inches: number, unit: Unit): string {
  return unit === 'mm'
    ? `${(Math.round(inches * MM_PER_INCH * 10) / 10).toFixed(1)} mm`
    : `${(Math.round(inches * 1000) / 1000).toFixed(3)} in`
}

/** Inches formatted bare, for filenames and compact labels. */
export function formatNumber(inches: number): string {
  return String(Math.round(inches * 1000) / 1000)
}

/** Step size for a numeric input in the given unit. */
export function stepFor(unit: Unit): number {
  return unit === 'mm' ? 0.5 : 0.125
}
