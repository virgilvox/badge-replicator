import { warpToRect } from './homography'
import { createReducer, stackLayers } from './stack'
import type { CompositeRequest } from './types'

/**
 * A 2D surface the caller can hand us. The worker builds these from
 * OffscreenCanvas, the main thread fallback from a detached canvas element.
 */
export interface Surface {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  read(width: number, height: number): ImageData
}

export type SurfaceFactory = (width: number, height: number) => Surface

export interface CompositeResult {
  width: number
  height: number
  pixels: Uint8ClampedArray
}

export interface CompositeProgress {
  phase: 'warp' | 'stack'
  value: number
  detail?: string
}

/**
 * Warp every shot into the same rectangle, then reject the values that move.
 * Shared by the worker and the fallback path, so both produce identical
 * output byte for byte.
 */
export async function runComposite(
  request: CompositeRequest,
  makeSurface: SurfaceFactory,
  onProgress?: (progress: CompositeProgress) => void,
): Promise<CompositeResult> {
  const { width, height, preAligned, shots, options } = request
  if (!shots.length) throw new Error('load at least one shot')
  if (width * height > 16_000_000) throw new Error('output is too large, reduce the dimensions')

  const layers: Uint8ClampedArray[] = []
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i]
    const bitmap = await createImageBitmap(shot.blob)
    try {
      if (preAligned || !shot.corners || shot.corners.length !== 4) {
        const surface = makeSurface(width, height)
        surface.ctx.imageSmoothingEnabled = true
        surface.ctx.imageSmoothingQuality = 'high'
        surface.ctx.drawImage(bitmap, 0, 0, width, height)
        layers.push(surface.read(width, height).data)
      } else {
        const surface = makeSurface(bitmap.width, bitmap.height)
        surface.ctx.drawImage(bitmap, 0, 0)
        const source = surface.read(bitmap.width, bitmap.height)
        layers.push(warpToRect(source, shot.corners, width, height))
      }
    } finally {
      bitmap.close()
    }
    onProgress?.({ phase: 'warp', value: (i + 1) / shots.length, detail: shot.id })
  }

  const reduce = createReducer(options)
  const pixels = await stackLayers(layers, width, height, reduce, (value) =>
    onProgress?.({ phase: 'stack', value }),
  )
  return { width, height, pixels }
}

/** Surfaces backed by OffscreenCanvas. Used inside the worker. */
export const offscreenSurfaces: SurfaceFactory = (width, height) => {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('offscreen 2d context is unavailable')
  return {
    ctx,
    read: (w, h) => ctx.getImageData(0, 0, w, h),
  }
}
