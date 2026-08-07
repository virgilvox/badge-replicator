import { clamp } from './units'
import type { BadgeSpec, Placement } from './types'

/** Everything the renderer needs, resolved to pixels at one resolution. */
export interface BadgeGeometry {
  /** Full canvas including bleed. */
  W: number
  H: number
  /** Trim origin inside the canvas. */
  off: number
  /** Trim size. */
  tw: number
  th: number
  dpi: number
  bleed: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Anything with a trim size and a bleed can resolve to pixel geometry. */
export interface TrimSpec {
  width: number
  height: number
  bleed: number
}

/** Resolve a spec to pixel geometry at the given resolution. */
export function geometry(spec: TrimSpec, dpi: number): BadgeGeometry {
  const bleed = Math.max(0, spec.bleed)
  return {
    W: (spec.width + bleed * 2) * dpi,
    H: (spec.height + bleed * 2) * dpi,
    off: bleed * dpi,
    tw: spec.width * dpi,
    th: spec.height * dpi,
    dpi,
    bleed,
  }
}

/** Largest radius the trim box can carry. */
export function maxRadius(spec: { width: number; height: number }): number {
  return Math.min(spec.width, spec.height) / 2
}

/**
 * The clip slots in pixels, clamped so they never leave the trim box and
 * always keep a sliver of material around themselves. One slot sits centered.
 * Two sit as a centered pair with the gap between them, each shrunk if the
 * pair would not otherwise fit.
 */
export function slotRects(spec: BadgeSpec, g: BadgeGeometry): Rect[] {
  const margin = g.dpi * 0.06
  const available = Math.max(g.dpi * 0.1, g.tw - margin * 2)
  const count = spec.slot.count === 2 ? 2 : 1
  const number = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback)
  const gap = count === 2 ? clamp(number(spec.slot.gap, 0) * g.dpi, 0, available / 2) : 0

  const w = clamp(
    number(spec.slot.width, 1) * g.dpi,
    g.dpi * 0.1,
    Math.max(g.dpi * 0.1, (available - gap) / count),
  )
  const h = clamp(number(spec.slot.height, 0.14) * g.dpi, g.dpi * 0.02, g.th - margin * 2)
  const y = clamp(
    g.off + number(spec.slot.top, 0.16) * g.dpi,
    g.off + margin,
    g.off + g.th - h - margin,
  )

  const total = w * count + gap * (count - 1)
  const left = g.off + (g.tw - total) / 2
  return Array.from({ length: count }, (_unused, index) => ({
    x: left + index * (w + gap),
    y,
    w,
    h,
  }))
}

/** The first slot. Kept for callers that only need one box. */
export function slotRect(spec: BadgeSpec, g: BadgeGeometry): Rect {
  return slotRects(spec, g)[0]
}

/** Corner radius of the slot in pixels, clamped to a pill at most. */
export function slotRadius(spec: BadgeSpec, rect: Rect, dpi: number): number {
  return clamp(spec.slot.radius * dpi, 0, Math.min(rect.w, rect.h) / 2)
}

/** A rounded rectangle path. Works on any 2D context, main thread or worker. */
export function roundRectPath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = clamp(r, 0, Math.min(w, h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/**
 * Where the artwork lands. The base scale covers the whole canvas including
 * bleed, so bleed never shows a gap, and pan is clamped to the overhang so
 * the art can never slide off the trim box.
 */
export function placeImage(
  g: BadgeGeometry,
  placement: Placement,
  imageWidth: number,
  imageHeight: number,
): Rect {
  const cover = Math.max(g.W / imageWidth, g.H / imageHeight)
  const w = imageWidth * cover * placement.zoom
  const h = imageHeight * cover * placement.zoom
  const overhangX = (w - g.W) / 2
  const overhangY = (h - g.H) / 2
  const panX = clamp(clamp(placement.panX, -0.5, 0.5) * g.W, -overhangX, overhangX)
  const panY = clamp(clamp(placement.panY, -0.5, 0.5) * g.H, -overhangY, overhangY)
  return {
    x: (g.W - w) / 2 + panX,
    y: (g.H - h) / 2 + panY,
    w,
    h,
  }
}

/** Output pixel size at the export resolution. */
export function outputSize(spec: BadgeSpec): { width: number; height: number } {
  const g = geometry(spec, spec.dpi)
  return { width: Math.round(g.W), height: Math.round(g.H) }
}
