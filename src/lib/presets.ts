import type { BadgePreset, BadgeSpec, BandSpec } from './types'

/** Sizes in inches. Anything not in here is a custom size. */
export const BUILT_IN_PRESETS: BadgePreset[] = [
  { id: 'fan-fusion', label: 'fan fusion', width: 2.375, height: 4.375 },
  { id: 'name-badge', label: 'name badge', width: 3, height: 4 },
  { id: 'insert', label: 'insert', width: 4, height: 3 },
  { id: 'large', label: 'large', width: 4, height: 6 },
  { id: 'id-card', label: 'id card', width: 2.125, height: 3.375 },
  { id: 'mini', label: 'mini', width: 2.25, height: 3.5 },
  { id: 'trading-card', label: 'trading card', width: 2.5, height: 3.5 },
  { id: 'square-4', label: 'square', width: 4, height: 4 },
]

export const DPI_CHOICES = [150, 300, 600, 1200] as const

/** Rendering resolution of the on screen preview. */
export const PREVIEW_DPI = 200

export const SIZE_LIMITS = { min: 0.25, max: 24 }

export function defaultSpec(): BadgeSpec {
  return {
    width: 2.375,
    height: 4.375,
    radius: 0.125,
    bleed: 0,
    safeArea: 0.125,
    slot: { enabled: true, count: 1, width: 1, height: 0.14, top: 0.16, radius: 0.07, gap: 0.5 },
    keyline: false,
    background: '#111111',
    dpi: 300,
  }
}

/** Wristband strip sizes in inches: length across, thickness down. */
export const BAND_PRESETS: BadgePreset[] = [
  { id: 'tyvek-075', label: 'tyvek event', width: 10, height: 0.75 },
  { id: 'tyvek-1', label: 'tyvek wide', width: 10, height: 1 },
  { id: 'vinyl-075', label: 'vinyl', width: 10, height: 0.75 },
  { id: 'silicone-adult', label: 'silicone adult', width: 8, height: 0.5 },
  { id: 'silicone-youth', label: 'silicone youth', width: 7, height: 0.5 },
  { id: 'silicone-wide', label: 'silicone wide', width: 8, height: 1 },
  { id: 'fabric', label: 'fabric festival', width: 13.75, height: 0.6 },
]

export const BAND_LIMITS = { minLength: 2, maxLength: 24, minThickness: 0.125, maxThickness: 4 }

export function defaultBandSpec(): BandSpec {
  return {
    length: 10,
    thickness: 0.75,
    radius: 0.1,
    color: '#f5f0e6',
    bleed: 0,
    safeArea: 0.0625,
    keyline: false,
    dpi: 300,
  }
}

/**
 * Fill in anything a stored spec is missing. The storage merge is shallow, so
 * a spec saved before a nested field existed would otherwise arrive with that
 * field undefined and poison the geometry with NaN.
 */
export function normalizeBadgeSpec(spec: Partial<BadgeSpec> | null | undefined): BadgeSpec {
  const base = defaultSpec()
  return {
    ...base,
    ...(spec ?? {}),
    slot: { ...base.slot, ...(spec?.slot ?? {}) },
  }
}

export function normalizeBandSpec(spec: Partial<BandSpec> | null | undefined): BandSpec {
  return { ...defaultBandSpec(), ...(spec ?? {}) }
}

/** Which preset a size matches, or null when it is custom. */
export function matchPreset(
  presets: BadgePreset[],
  width: number,
  height: number,
): BadgePreset | null {
  return (
    presets.find(
      (preset) => Math.abs(preset.width - width) < 1e-6 && Math.abs(preset.height - height) < 1e-6,
    ) ?? null
  )
}
