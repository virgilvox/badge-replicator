import { clamp } from './units'
import type { KnockoutOptions } from './types'

/**
 * Background removal. Models return the art on a flat plate far more reliably
 * than they return real alpha, so the default path is to ask for a key color
 * and cut it here, where the result is exact and repeatable.
 */

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

function distance(r: number, g: number, b: number, key: readonly number[]): number {
  const dr = r - key[0]
  const dg = g - key[1]
  const db = b - key[2]
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

/**
 * Alpha for one pixel: fully cut inside the tolerance, fully kept past
 * tolerance plus softness, ramped in between so edges do not stair step.
 */
function alphaFor(d: number, tolerance: number, softness: number): number {
  if (d <= tolerance) return 0
  if (softness <= 0 || d >= tolerance + softness) return 255
  return Math.round(((d - tolerance) / softness) * 255)
}

/** Cut every pixel close to the key color, wherever it sits in the image. */
export function knockoutKey(source: ImageData, options: KnockoutOptions): ImageData {
  const out = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height)
  const data = out.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    const d = distance(data[i], data[i + 1], data[i + 2], options.key)
    const alpha = alphaFor(d, options.tolerance, options.softness)
    data[i + 3] = Math.min(data[i + 3], alpha)
  }
  return out
}

/**
 * Cut only background connected to the frame edge. Keeps a key colored shape
 * that sits inside the artwork, which the flat key pass would eat.
 */
export function knockoutEdges(source: ImageData, options: KnockoutOptions): ImageData {
  const { width, height } = source
  const out = new ImageData(new Uint8ClampedArray(source.data), width, height)
  const data = out.data
  const seen = new Uint8Array(width * height)
  const stack = new Int32Array(width * height)
  let top = 0

  const seed = options.mode === 'edges' ? sampleBorder(source) : options.key

  const push = (index: number) => {
    if (index < 0 || index >= width * height || seen[index]) return
    const o = index * 4
    const d = distance(data[o], data[o + 1], data[o + 2], seed)
    if (d > options.tolerance + options.softness) return
    seen[index] = 1
    stack[top++] = index
  }

  for (let x = 0; x < width; x++) {
    push(x)
    push((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    push(y * width)
    push(y * width + width - 1)
  }

  while (top > 0) {
    const index = stack[--top]
    const o = index * 4
    const d = distance(data[o], data[o + 1], data[o + 2], seed)
    data[o + 3] = Math.min(data[o + 3], alphaFor(d, options.tolerance, options.softness))

    const x = index % width
    const y = (index / width) | 0
    if (x > 0) push(index - 1)
    if (x < width - 1) push(index + 1)
    if (y > 0) push(index - width)
    if (y < height - 1) push(index + width)
  }
  return out
}

/** The most common color around the frame, which is almost always the plate. */
export function sampleBorder(source: ImageData): [number, number, number] {
  const { width, height, data } = source
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>()
  const add = (index: number) => {
    const o = index * 4
    if (data[o + 3] < 8) return
    const key = ((data[o] >> 3) << 10) | ((data[o + 1] >> 3) << 5) | (data[o + 2] >> 3)
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bucket.count += 1
    bucket.r += data[o]
    bucket.g += data[o + 1]
    bucket.b += data[o + 2]
    buckets.set(key, bucket)
  }
  for (let x = 0; x < width; x++) {
    add(x)
    add((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    add(y * width)
    add(y * width + width - 1)
  }
  let best = { count: 0, r: 0, g: 0, b: 0 }
  buckets.forEach((bucket) => {
    if (bucket.count > best.count) best = bucket
  })
  if (!best.count) return [255, 0, 255]
  return [
    Math.round(best.r / best.count),
    Math.round(best.g / best.count),
    Math.round(best.b / best.count),
  ]
}

/** The box holding every pixel above the alpha floor, or null if all cut. */
export function contentBounds(source: ImageData, alphaFloor = 8): Bounds | null {
  const { width, height, data } = source
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < alphaFloor) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  if (maxX < 0) return null
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
}

export function applyKnockout(source: ImageData, options: KnockoutOptions): ImageData {
  if (options.mode === 'none') return source
  if (options.mode === 'edges') return knockoutEdges(source, options)
  return knockoutKey(source, options)
}

export function defaultKnockout(): KnockoutOptions {
  return {
    mode: 'key',
    // Pure magenta, what the extraction instruction asks the model to fill.
    key: [255, 0, 255],
    tolerance: 70,
    softness: 30,
    trim: true,
  }
}

/** Read a pixel as a key color, for the eyedropper. */
export function pickColor(source: ImageData, x: number, y: number): [number, number, number] {
  const px = clamp(Math.round(x), 0, source.width - 1)
  const py = clamp(Math.round(y), 0, source.height - 1)
  const o = (py * source.width + px) * 4
  return [source.data[o], source.data[o + 1], source.data[o + 2]]
}

export function toHex(color: readonly number[]): string {
  return `#${color.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

export function fromHex(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  return [
    Number.parseInt(value.slice(0, 2), 16) || 0,
    Number.parseInt(value.slice(2, 4), 16) || 0,
    Number.parseInt(value.slice(4, 6), 16) || 0,
  ]
}
