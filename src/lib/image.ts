/** Browser side image plumbing. Nothing here is pure, all of it is DOM. */

export interface LoadedImage {
  element: HTMLImageElement
  url: string
  width: number
  height: number
}

/** Decode a blob into an image element, keeping the object url for revoking. */
export function loadImage(blob: Blob): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const element = new Image()
    element.onload = () =>
      resolve({ element, url, width: element.naturalWidth, height: element.naturalHeight })
    element.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('could not decode that image'))
    }
    element.src = url
  })
}

/** Decode a data url or remote url into an image element. */
export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const element = new Image()
    element.onload = () => resolve(element)
    element.onerror = () => reject(new Error('could not decode that image'))
    element.src = url
  })
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/')
}

/** A canvas holding raw RGBA pixels. */
export function canvasFromPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas is unavailable in this browser')
  // Copied into a fresh array: ImageData only accepts an ArrayBuffer backed
  // view, and pixels may arrive as a worker transfer of unknown provenance.
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0)
  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('could not encode the canvas'))
    }, type)
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export async function downloadCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  downloadBlob(await canvasToBlob(canvas), filename)
}

/** Base64 payload of a canvas, without the data url prefix. */
export function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png').split(',')[1] ?? ''
}

/** Surfaces backed by a detached canvas element, for the no-worker fallback. */
export function domSurfaces(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d canvas is unavailable in this browser')
  return {
    ctx,
    read: (w: number, h: number) => ctx.getImageData(0, 0, w, h),
  }
}

export const supportsCompositeWorker =
  typeof Worker !== 'undefined' &&
  typeof OffscreenCanvas !== 'undefined' &&
  typeof createImageBitmap === 'function'
