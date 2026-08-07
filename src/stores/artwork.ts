import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { canvasToBlob, loadImage } from '@/lib/image'

export type ArtworkOrigin = 'file' | 'composite' | 'cleanup'

const ORIGIN_LABELS: Record<ArtworkOrigin, string> = {
  file: 'loaded file',
  composite: 'stacked composite',
  cleanup: 'model cleanup',
}

/**
 * The single piece of artwork the badge is laid out from. The flatten
 * workspace writes to it, the badge workspace reads it. Not persisted:
 * image data does not belong in localStorage.
 */
export const useArtworkStore = defineStore('artwork', () => {
  const image = shallowRef<HTMLImageElement | null>(null)
  const name = ref('')
  const origin = ref<ArtworkOrigin>('file')
  const objectUrl = ref<string | null>(null)

  const hasArtwork = computed(() => image.value !== null)
  const originLabel = computed(() => ORIGIN_LABELS[origin.value])
  const dimensions = computed(() =>
    image.value ? `${image.value.naturalWidth} x ${image.value.naturalHeight}` : 'none',
  )

  function release(): void {
    if (objectUrl.value) URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = null
  }

  async function setFromBlob(blob: Blob, label: string, from: ArtworkOrigin): Promise<void> {
    const loaded = await loadImage(blob)
    release()
    image.value = loaded.element
    objectUrl.value = loaded.url
    name.value = label
    origin.value = from
  }

  async function setFromCanvas(
    canvas: HTMLCanvasElement,
    label: string,
    from: ArtworkOrigin,
  ): Promise<void> {
    await setFromBlob(await canvasToBlob(canvas), label, from)
  }

  function clear(): void {
    release()
    image.value = null
    name.value = ''
  }

  return {
    image,
    name,
    origin,
    hasArtwork,
    originLabel,
    dimensions,
    setFromBlob,
    setFromCanvas,
    clear,
  }
})
