import { clamp } from './units'
import type { StackOptions } from './types'

/** Reduces one channel across the stack to a single value. */
export type Reducer = (values: Float64Array, count: number) => number

/**
 * The rejection rule. Glare moves between shots, print does not, so every
 * method here is a way of asking which value repeats.
 */
export function createReducer(options: StackOptions): Reducer {
  switch (options.method) {
    case 'min':
      return (values, count) => {
        let v = values[0]
        for (let i = 1; i < count; i++) if (values[i] < v) v = values[i]
        return v
      }
    case 'mean':
      return (values, count) => {
        let sum = 0
        for (let i = 0; i < count; i++) sum += values[i]
        return sum / count
      }
    case 'percentile': {
      const p = clamp(options.percentile, 1, 50) / 100
      return (values, count) => {
        const sorted = sortSlice(values, count)
        return sorted[clamp(Math.round(p * (count - 1)), 0, count - 1)]
      }
    }
    case 'trimmed': {
      const fraction = clamp(options.trim, 0, 0.45)
      return (values, count) => {
        const sorted = sortSlice(values, count)
        const cut = Math.floor(count * fraction)
        const low = cut
        const high = count - cut
        if (high - low < 1) return sorted[count >> 1]
        let sum = 0
        for (let i = low; i < high; i++) sum += sorted[i]
        return sum / (high - low)
      }
    }
    case 'median':
    default:
      return (values, count) => {
        const sorted = sortSlice(values, count)
        const mid = count >> 1
        return count & 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
      }
  }
}

/** Insertion sort of the first `count` entries. Stacks are small. */
function sortSlice(values: Float64Array, count: number): Float64Array {
  for (let i = 1; i < count; i++) {
    const v = values[i]
    let j = i - 1
    while (j >= 0 && values[j] > v) {
      values[j + 1] = values[j]
      j--
    }
    values[j + 1] = v
  }
  return values
}

/**
 * Combine aligned RGBA layers pixel by pixel. Yields between row chunks so a
 * caller on the main thread can still paint, and reports progress zero to one.
 */
export async function stackLayers(
  layers: Uint8ClampedArray[],
  width: number,
  height: number,
  reduce: Reducer,
  onProgress?: (value: number) => void,
): Promise<Uint8ClampedArray> {
  const count = layers.length
  if (count === 0) throw new Error('nothing to composite')

  const out = new Uint8ClampedArray(width * height * 4)
  const r = new Float64Array(count)
  const g = new Float64Array(count)
  const b = new Float64Array(count)
  const rowsPerChunk = Math.max(1, Math.floor(40000 / width))

  for (let y0 = 0; y0 < height; y0 += rowsPerChunk) {
    const y1 = Math.min(height, y0 + rowsPerChunk)
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4
        for (let k = 0; k < count; k++) {
          const layer = layers[k]
          r[k] = layer[o]
          g[k] = layer[o + 1]
          b[k] = layer[o + 2]
        }
        out[o] = reduce(r, count)
        out[o + 1] = reduce(g, count)
        out[o + 2] = reduce(b, count)
        out[o + 3] = 255
      }
    }
    onProgress?.(y1 / height)
    await yieldToHost()
  }
  return out
}

function yieldToHost(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

export const STACK_METHOD_LABELS: Record<StackOptions['method'], string> = {
  median: 'median',
  percentile: 'percentile',
  min: 'darken',
  mean: 'mean',
  trimmed: 'trimmed mean',
}
