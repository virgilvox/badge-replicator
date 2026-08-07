/**
 * Shared value types. Everything measured on the badge is stored in inches,
 * the single internal unit. Display units are a view concern, converted at
 * the edge in src/lib/units.ts.
 */

export type Unit = 'in' | 'mm'

export interface SlotSpec {
  enabled: boolean
  /** One slot centered, or two side by side. One is the default. */
  count: 1 | 2
  /** Slot width, inches. Each slot when there are two. */
  width: number
  /** Slot height, inches. */
  height: number
  /** Distance from the trim edge to the top of the slot, inches. */
  top: number
  /** Corner radius of the slot, inches. Clamped to half its height. */
  radius: number
  /** Gap between the pair, inches. Ignored when there is one slot. */
  gap: number
}

export interface BadgeSpec {
  /** Trim width, inches. */
  width: number
  /** Trim height, inches. */
  height: number
  /** Corner radius, inches. Clamped to half the short side. */
  radius: number
  /** Bleed added on every edge, inches. Zero for no bleed. */
  bleed: number
  /** Safe area inset from the trim edge, inches. Preview guide only. */
  safeArea: number
  slot: SlotSpec
  /** Thin border baked into the export. */
  keyline: boolean
  /** Fill behind the artwork, any CSS color. */
  background: string
  /** Export resolution in dots per inch. */
  dpi: number
}

export interface Placement {
  /** Scale above the cover fit. 1 is exactly covering. */
  zoom: number
  /** Pan as a fraction of the canvas, clamped so art never uncovers. */
  panX: number
  panY: number
}

export interface BandSpec {
  /** Strip length end to end, inches. */
  length: number
  /** Strip thickness, the height of the band, inches. */
  thickness: number
  /** End radius, inches. Clamped to half the thickness. */
  radius: number
  /** The band material color, any CSS color. */
  color: string
  /** Bleed added on every edge, inches. */
  bleed: number
  /** Safe area inset from the trim edge, inches. Preview guide only. */
  safeArea: number
  /** Thin border baked into the export. */
  keyline: boolean
  /** Export resolution in dots per inch. */
  dpi: number
}

/**
 * One piece of art sitting on the band. Position and size are in inches
 * measured from the top left of the trim box, anchored at the layer's center
 * so rotation and scaling stay put.
 */
export interface ArtLayer {
  id: string
  /** Which piece in the art library this draws. */
  artId: string
  label: string
  /** Center of the layer, inches from the top left of the trim box. */
  x: number
  y: number
  /** Drawn width, inches. Height follows the art aspect ratio. */
  width: number
  /** Degrees, clockwise. */
  rotation: number
  /** Zero to one. */
  opacity: number
  flipX: boolean
  /** Copies drawn along the band, including the original. */
  repeat: number
  /** Gap between copies, inches. */
  repeatGap: number
  visible: boolean
}

export interface ArtPiece {
  id: string
  name: string
  /** Object url of the transparent png. */
  url: string
  width: number
  height: number
  origin: 'extract' | 'file' | 'composite'
}

export type KnockoutMode = 'key' | 'edges' | 'none'

export interface KnockoutOptions {
  mode: KnockoutMode
  /** The color removed in key mode, as r, g, b. */
  key: [number, number, number]
  /** Color distance treated as background, 0 to 200. */
  tolerance: number
  /** Extra distance faded rather than cut, for a softer edge. */
  softness: number
  /** Crop the result to what is left after the knockout. */
  trim: boolean
}

export interface BadgePreset {
  id: string
  label: string
  /** Inches. */
  width: number
  height: number
  /** Presets the user added are removable. */
  custom?: boolean
}

export interface Point {
  x: number
  y: number
}

/** Rejection method for the photo stack. */
export type StackMethod = 'median' | 'percentile' | 'min' | 'mean' | 'trimmed'

export interface StackOptions {
  method: StackMethod
  /** Percentile 1 to 50, used by the percentile method. */
  percentile: number
  /** Fraction trimmed from each end, used by the trimmed method. */
  trim: number
}

export interface ShotSource {
  id: string
  name: string
  blob: Blob
  width: number
  height: number
  /** Four corners in source pixels, clockwise from top left. Null until marked. */
  corners: Point[] | null
}

export interface CompositeRequest {
  shots: Array<{ id: string; blob: Blob; corners: Point[] | null }>
  width: number
  height: number
  /** Skip the perspective warp and resize instead. */
  preAligned: boolean
  options: StackOptions
}

export type CompositeMessage =
  | { type: 'progress'; phase: 'warp' | 'stack'; value: number; detail?: string }
  | { type: 'done'; width: number; height: number; pixels: ArrayBuffer }
  | { type: 'error'; message: string }
