import { geometry, roundRectPath } from './geometry'
import type { BadgeGeometry, TrimSpec } from './geometry'
import { clamp } from './units'
import type { ArtLayer, BandSpec, Point } from './types'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export type LayerArt = CanvasImageSource & { width: number; height: number }

export interface ResolvedLayer {
  layer: ArtLayer
  art: LayerArt
}

/** A band is a trim box like any other: length across, thickness down. */
export function bandTrim(spec: BandSpec): TrimSpec {
  return { width: spec.length, height: spec.thickness, bleed: spec.bleed }
}

export function bandGeometry(spec: BandSpec, dpi: number): BadgeGeometry {
  return geometry(bandTrim(spec), dpi)
}

/** Drawn size of a layer in inches. Height follows the art aspect ratio. */
export function layerSize(layer: ArtLayer, art: LayerArt): { width: number; height: number } {
  const aspect = art.height / Math.max(1, art.width)
  return { width: layer.width, height: layer.width * aspect }
}

/** Center of copy `index` of a layer, in inches from the trim origin. */
export function copyCenter(layer: ArtLayer, art: LayerArt, index: number): Point {
  const size = layerSize(layer, art)
  return { x: layer.x + index * (size.width + layer.repeatGap), y: layer.y }
}

export interface PaintBandOptions {
  layers: ResolvedLayer[]
  /** Leave the band material unpainted, for printing onto colored stock. */
  artOnly?: boolean
}

/**
 * The band and the art on it. Everything outside the strip stays transparent,
 * so the export drops straight onto a cutter.
 */
export function paintBand(
  ctx: Ctx,
  g: BadgeGeometry,
  spec: BandSpec,
  options: PaintBandOptions,
): void {
  const radius = spec.radius * g.dpi

  ctx.clearRect(0, 0, g.W, g.H)
  ctx.save()
  roundRectPath(ctx, g.off, g.off, g.tw, g.th, radius)
  ctx.clip()

  if (!options.artOnly) {
    ctx.fillStyle = spec.color
    ctx.fillRect(0, 0, g.W, g.H)
  }

  for (const entry of options.layers) {
    if (!entry.layer.visible) continue
    paintLayer(ctx, g, entry)
  }
  ctx.restore()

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
    ctx.restore()
  }
}

function paintLayer(ctx: Ctx, g: BadgeGeometry, entry: ResolvedLayer): void {
  const { layer, art } = entry
  const size = layerSize(layer, art)
  const copies = Math.max(1, Math.round(layer.repeat))

  ctx.save()
  ctx.globalAlpha = clamp(layer.opacity, 0, 1)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  for (let index = 0; index < copies; index++) {
    const center = copyCenter(layer, art, index)
    const cx = g.off + center.x * g.dpi
    const cy = g.off + center.y * g.dpi
    const w = size.width * g.dpi
    const h = size.height * g.dpi

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((layer.rotation * Math.PI) / 180)
    if (layer.flipX) ctx.scale(-1, 1)
    ctx.drawImage(art, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
  ctx.restore()
}

/** Selection outline and the scale handle. Preview only, never exported. */
export function paintLayerHandles(
  ctx: Ctx,
  g: BadgeGeometry,
  entry: ResolvedLayer,
  colors: { line: string; handle: string },
): void {
  const { layer, art } = entry
  const size = layerSize(layer, art)
  const cx = g.off + layer.x * g.dpi
  const cy = g.off + layer.y * g.dpi
  const w = size.width * g.dpi
  const h = size.height * g.dpi

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((layer.rotation * Math.PI) / 180)
  ctx.lineWidth = 2
  ctx.setLineDash([6, 4])
  ctx.strokeStyle = colors.line
  ctx.strokeRect(-w / 2, -h / 2, w, h)
  ctx.setLineDash([])
  ctx.fillStyle = colors.handle
  ctx.fillRect(w / 2 - 7, h / 2 - 7, 14, 14)
  ctx.restore()
}

/** Point in inches from the trim origin, expressed in the layer's own frame. */
export function toLayerSpace(layer: ArtLayer, point: Point): Point {
  const dx = point.x - layer.x
  const dy = point.y - layer.y
  const angle = (-layer.rotation * Math.PI) / 180
  return {
    x: dx * Math.cos(angle) - dy * Math.sin(angle),
    y: dx * Math.sin(angle) + dy * Math.cos(angle),
  }
}

/** Topmost layer under a point, or null. Layers are drawn in array order. */
export function hitTestLayers(
  entries: ResolvedLayer[],
  point: Point,
  padding = 0,
): ArtLayer | null {
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index]
    if (!entry.layer.visible) continue
    const size = layerSize(entry.layer, entry.art)
    const copies = Math.max(1, Math.round(entry.layer.repeat))
    for (let copy = 0; copy < copies; copy++) {
      const center = copyCenter(entry.layer, entry.art, copy)
      const local = toLayerSpace({ ...entry.layer, x: center.x, y: center.y }, point)
      if (
        Math.abs(local.x) <= size.width / 2 + padding &&
        Math.abs(local.y) <= size.height / 2 + padding
      ) {
        return entry.layer
      }
    }
  }
  return null
}

/** Is the point on the scale handle of this layer, in inches. */
export function hitTestHandle(entry: ResolvedLayer, point: Point, radius: number): boolean {
  const size = layerSize(entry.layer, entry.art)
  const local = toLayerSpace(entry.layer, point)
  return (
    Math.hypot(local.x - size.width / 2, local.y - size.height / 2) <= radius
  )
}

/** Scale so the handle follows the pointer, keeping the center fixed. */
export function widthFromHandle(entry: ResolvedLayer, point: Point, minimum = 0.05): number {
  const aspect = entry.art.height / Math.max(1, entry.art.width)
  const local = toLayerSpace(entry.layer, point)
  const half = Math.max(Math.abs(local.x), Math.abs(local.y) / Math.max(aspect, 0.0001))
  return Math.max(minimum, half * 2)
}

export function renderBandToCanvas(
  spec: BandSpec,
  dpi: number,
  options: PaintBandOptions,
): HTMLCanvasElement {
  const g = bandGeometry(spec, dpi)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(g.W)
  canvas.height = Math.round(g.H)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas is unavailable in this browser')
  paintBand(ctx, g, spec, options)
  return canvas
}
