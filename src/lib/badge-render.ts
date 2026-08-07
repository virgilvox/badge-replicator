import { geometry, placeImage, roundRectPath, slotRadius, slotRects } from './geometry'
import type { BadgeGeometry } from './geometry'
import type { BadgeSpec, Placement } from './types'

/** Anything a canvas can draw as an image, in either thread. */
export type Artwork = CanvasImageSource & { width: number; height: number }

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface PaintOptions {
  artwork?: Artwork | null
  placement?: Placement
}

const DEFAULT_PLACEMENT: Placement = { zoom: 1, panX: 0, panY: 0 }

/**
 * The badge itself and nothing else: silhouette, artwork, punched slot,
 * optional keyline. Corners and slot are transparent. Preview and export both
 * go through here, so what is on screen is what lands in the file.
 */
export function paintBadge(ctx: Ctx, g: BadgeGeometry, spec: BadgeSpec, options: PaintOptions = {}): void {
  const placement = options.placement ?? DEFAULT_PLACEMENT
  const radius = spec.radius * g.dpi

  ctx.clearRect(0, 0, g.W, g.H)

  ctx.save()
  roundRectPath(ctx, g.off, g.off, g.tw, g.th, radius)
  ctx.clip()

  ctx.fillStyle = spec.background
  ctx.fillRect(0, 0, g.W, g.H)

  if (options.artwork) {
    const rect = placeImage(g, placement, options.artwork.width, options.artwork.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(options.artwork, rect.x, rect.y, rect.w, rect.h)
  } else {
    paintPlaceholder(ctx, g)
  }
  ctx.restore()

  if (spec.slot.enabled) {
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    for (const rect of slotRects(spec, g)) {
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, slotRadius(spec, rect, g.dpi))
      ctx.fill()
    }
    ctx.restore()
  }

  if (spec.keyline) {
    const width = Math.max(1, g.dpi / 150)
    ctx.save()
    ctx.lineWidth = width
    ctx.strokeStyle = 'rgba(0,0,0,.35)'
    roundRectPath(
      ctx,
      g.off + width / 2,
      g.off + width / 2,
      g.tw - width,
      g.th - width,
      Math.max(0, radius - width / 2),
    )
    ctx.stroke()
    if (spec.slot.enabled) {
      for (const rect of slotRects(spec, g)) {
        roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, slotRadius(spec, rect, g.dpi))
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}

/** Diagonal hatch so an empty badge still reads as a shape. */
function paintPlaceholder(ctx: Ctx, g: BadgeGeometry): void {
  ctx.save()
  ctx.strokeStyle = 'rgba(122,122,122,.22)'
  ctx.lineWidth = Math.max(1, g.dpi / 150)
  const step = g.dpi * 0.18
  for (let x = -g.th; x < g.tw; x += step) {
    ctx.beginPath()
    ctx.moveTo(g.off + x, g.off)
    ctx.lineTo(g.off + x + g.th, g.off + g.th)
    ctx.stroke()
  }
  ctx.restore()
}

export interface GuideColors {
  trim: string
  safe: string
  slot: string
}

/**
 * Cut line, safe area, and slot outline. Preview only, never exported, drawn
 * on top of the painted badge.
 */
export function paintGuides(
  ctx: Ctx,
  g: BadgeGeometry,
  spec: { radius: number; safeArea: number },
  colors: GuideColors,
  showSafe: boolean,
): void {
  ctx.save()
  ctx.lineWidth = 1

  if (g.bleed > 0) {
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = colors.trim
    roundRectPath(ctx, g.off, g.off, g.tw, g.th, spec.radius * g.dpi)
    ctx.stroke()
  }

  if (showSafe && spec.safeArea > 0) {
    const inset = spec.safeArea * g.dpi
    ctx.setLineDash([4, 6])
    ctx.strokeStyle = colors.safe
    roundRectPath(
      ctx,
      g.off + inset,
      g.off + inset,
      Math.max(0, g.tw - inset * 2),
      Math.max(0, g.th - inset * 2),
      Math.max(0, spec.radius * g.dpi - inset),
    )
    ctx.stroke()
  }

  ctx.setLineDash([])
  ctx.restore()
}

/** Render a badge at any resolution into a fresh canvas. */
export function renderToCanvas(spec: BadgeSpec, dpi: number, options: PaintOptions = {}): HTMLCanvasElement {
  const g = geometry(spec, dpi)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(g.W)
  canvas.height = Math.round(g.H)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas is unavailable in this browser')
  paintBadge(ctx, g, spec, options)
  return canvas
}
