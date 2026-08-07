import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { canvasToBlob, downloadBlob, loadImage } from '@/lib/image'
import type { ArtPiece } from '@/lib/types'

/**
 * Extracted art, in memory for the session. Every piece is a transparent png
 * the band workspace can place, the badge workspace can use whole, or you can
 * download and never touch the layout at all.
 */
export const useLibraryStore = defineStore('library', () => {
  const pieces = ref<ArtPiece[]>([])
  const images = shallowRef(new Map<string, HTMLImageElement>())

  const count = computed(() => pieces.value.length)

  function image(id: string): HTMLImageElement | null {
    return images.value.get(id) ?? null
  }

  async function add(blob: Blob, name: string, origin: ArtPiece['origin']): Promise<ArtPiece> {
    const loaded = await loadImage(blob)
    const piece: ArtPiece = {
      id: `art-${Date.now().toString(36)}-${pieces.value.length}`,
      name,
      url: loaded.url,
      width: loaded.width,
      height: loaded.height,
      origin,
    }
    const next = new Map(images.value)
    next.set(piece.id, loaded.element)
    images.value = next
    pieces.value = [...pieces.value, piece]
    return piece
  }

  async function addCanvas(
    canvas: HTMLCanvasElement,
    name: string,
    origin: ArtPiece['origin'],
  ): Promise<ArtPiece> {
    return add(await canvasToBlob(canvas), name, origin)
  }

  function remove(id: string): void {
    const piece = pieces.value.find((entry) => entry.id === id)
    if (piece) URL.revokeObjectURL(piece.url)
    pieces.value = pieces.value.filter((entry) => entry.id !== id)
    const next = new Map(images.value)
    next.delete(id)
    images.value = next
  }

  function clear(): void {
    pieces.value.forEach((piece) => URL.revokeObjectURL(piece.url))
    pieces.value = []
    images.value = new Map()
  }

  function rename(id: string, name: string): void {
    pieces.value = pieces.value.map((piece) => (piece.id === id ? { ...piece, name } : piece))
  }

  async function download(id: string): Promise<void> {
    const piece = pieces.value.find((entry) => entry.id === id)
    if (!piece) return
    const response = await fetch(piece.url)
    downloadBlob(await response.blob(), `${piece.name.replace(/\.[^.]+$/, '')}.png`)
  }

  return { pieces, count, image, add, addCanvas, remove, clear, rename, download }
})
