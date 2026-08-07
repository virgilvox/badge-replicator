import type { Point } from './types'

export type Homography = readonly [number, number, number, number, number, number, number, number, number]

/**
 * Solve the 8 unknowns of the projective transform taking src[4] to dst[4].
 * h33 is pinned to 1, which is the usual normalisation and fine for the
 * quadrilaterals a hand-marked card gives us.
 */
export function solveHomography(src: Point[], dst: Point[]): Homography {
  if (src.length !== 4 || dst.length !== 4) {
    throw new Error('a homography needs exactly four point pairs')
  }
  const a: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]
    const { x: X, y: Y } = dst[i]
    a.push([x, y, 1, 0, 0, 0, -x * X, -y * X])
    b.push(X)
    a.push([0, 0, 0, x, y, 1, -x * Y, -y * Y])
    b.push(Y)
  }
  const h = gaussianSolve(a, b)
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1] as const
}

/** Gauss-Jordan with partial pivoting. Square systems only. */
export function gaussianSolve(a: number[][], b: number[]): number[] {
  const n = b.length
  const m = a.map((row, i) => row.concat([b[i]]))
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row
    }
    const swap = m[col]
    m[col] = m[pivot]
    m[pivot] = swap
    const d = m[col][col] || 1e-12
    for (let c = col; c <= n; c++) m[col][c] /= d
    for (let row = 0; row < n; row++) {
      if (row === col) continue
      const f = m[row][col]
      for (let c = col; c <= n; c++) m[row][c] -= f * m[col][c]
    }
  }
  return m.map((row) => row[n])
}

/**
 * Sample the source through the inverse transform into a W by H rectangle,
 * bilinear, with anything outside the source left black and opaque.
 */
export function warpToRect(
  source: ImageData,
  corners: Point[],
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  const sd = source.data
  const sw = source.width
  const sh = source.height
  const destRect: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ]
  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = solveHomography(destRect, corners)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const w = h6 * x + h7 * y + h8
      const sx = (h0 * x + h1 * y + h2) / w
      const sy = (h3 * x + h4 * y + h5) / w
      const o = (y * width + x) * 4
      if (sx < 0 || sy < 0 || sx > sw - 1 || sy > sh - 1) {
        out[o + 3] = 255
        continue
      }
      const x0 = sx | 0
      const y0 = sy | 0
      const x1 = Math.min(x0 + 1, sw - 1)
      const y1 = Math.min(y0 + 1, sh - 1)
      const fx = sx - x0
      const fy = sy - y0
      const i00 = (y0 * sw + x0) * 4
      const i10 = (y0 * sw + x1) * 4
      const i01 = (y1 * sw + x0) * 4
      const i11 = (y1 * sw + x1) * 4
      for (let ch = 0; ch < 3; ch++) {
        const top = sd[i00 + ch] + (sd[i10 + ch] - sd[i00 + ch]) * fx
        const bottom = sd[i01 + ch] + (sd[i11 + ch] - sd[i01 + ch]) * fx
        out[o + ch] = top + (bottom - top) * fy
      }
      out[o + 3] = 255
    }
  }
  return out
}

/** Suggest an output size from marked corners, capped on the long edge. */
export function suggestSize(corners: Point[], cap = 1600): { width: number; height: number } {
  const d = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  let width = Math.round((d(corners[0], corners[1]) + d(corners[3], corners[2])) / 2)
  let height = Math.round((d(corners[0], corners[3]) + d(corners[1], corners[2])) / 2)
  const long = Math.max(width, height)
  if (long > cap) {
    const scale = cap / long
    width = Math.round(width * scale)
    height = Math.round(height * scale)
  }
  return { width: Math.max(64, width), height: Math.max(64, height) }
}
