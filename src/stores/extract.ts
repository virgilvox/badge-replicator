import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'
import { applyKnockout, contentBounds, defaultKnockout, pickColor, sampleBorder } from '@/lib/knockout'
import { canvasToBase64, canvasToBlob, downloadBlob, loadImage, loadImageFromUrl } from '@/lib/image'
import { DEFAULT_EXTRACT_PROMPT, extractArt } from '@/services/gemini'
import { clamp } from '@/lib/units'
import { useLog } from '@/composables/useLog'
import { useLibraryStore } from './library'
import { useSettingsStore } from './settings'
import type { KnockoutOptions } from '@/lib/types'

export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Pull one piece of art out of one photo. Run it again with a different crop
 * or a different instruction to pull the next piece.
 */
export const useExtractStore = defineStore('extract', () => {
  const settings = useSettingsStore()
  const library = useLibraryStore()
  const log = useLog()

  const source = shallowRef<HTMLImageElement | null>(null)
  const sourceName = ref('')
  const sourceUrl = ref<string | null>(null)
  const crop = ref<CropRect | null>(null)

  const instruction = useLocalStorage('br.extract.prompt', DEFAULT_EXTRACT_PROMPT)
  const focus = ref('')
  const knockout = useLocalStorage<KnockoutOptions>('br.extract.knockout', defaultKnockout(), {
    mergeDefaults: true,
  })

  const raw = shallowRef<HTMLCanvasElement | null>(null)
  const processed = shallowRef<HTMLCanvasElement | null>(null)
  const busy = ref(false)
  let controller: AbortController | null = null

  const hasSource = computed(() => source.value !== null)
  const hasResult = computed(() => processed.value !== null)
  const cropLabel = computed(() =>
    crop.value
      ? `${Math.round(crop.value.width)} x ${Math.round(crop.value.height)} px`
      : 'whole photo',
  )

  async function setSource(blob: Blob, name: string): Promise<void> {
    const loaded = await loadImage(blob)
    if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
    source.value = loaded.element
    sourceUrl.value = loaded.url
    sourceName.value = name
    crop.value = null
    log.ok(`loaded ${name} at ${loaded.width} x ${loaded.height}`)
  }

  function clearSource(): void {
    if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
    sourceUrl.value = null
    source.value = null
    sourceName.value = ''
    crop.value = null
  }

  function setCrop(rect: CropRect | null): void {
    const image = source.value
    if (!rect || !image) {
      crop.value = null
      return
    }
    const x = clamp(rect.x, 0, image.naturalWidth)
    const y = clamp(rect.y, 0, image.naturalHeight)
    const width = clamp(rect.width, 1, image.naturalWidth - x)
    const height = clamp(rect.height, 1, image.naturalHeight - y)
    crop.value = width > 8 && height > 8 ? { x, y, width, height } : null
  }

  /** The pixels actually sent: the crop if there is one, else the whole photo. */
  function sourceCanvas(): HTMLCanvasElement {
    const image = source.value
    if (!image) throw new Error('load a photo first')
    const area = crop.value ?? {
      x: 0,
      y: 0,
      width: image.naturalWidth,
      height: image.naturalHeight,
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(area.width)
    canvas.height = Math.round(area.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d canvas is unavailable in this browser')
    ctx.drawImage(
      image,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    return canvas
  }

  function prompt(): string {
    const extra = focus.value.trim()
    return extra ? `${instruction.value}\n\nPull this part only: ${extra}` : instruction.value
  }

  async function extract(): Promise<void> {
    if (busy.value) return
    if (!settings.hasKey) {
      log.err('no api key, add one in settings')
      return
    }
    let input: HTMLCanvasElement
    try {
      input = sourceCanvas()
    } catch (error) {
      log.err(error instanceof Error ? error.message : String(error))
      return
    }

    busy.value = true
    controller = new AbortController()
    log.log(`sending ${input.width} x ${input.height} to ${settings.geminiModel}`)
    try {
      const response = await extractArt({
        apiKey: settings.geminiKey,
        model: settings.geminiModel,
        prompt: prompt(),
        imageBase64: canvasToBase64(input),
        imageSize: settings.imageSize,
        signal: controller.signal,
      })
      const image = await loadImageFromUrl(response.dataUrl)
      raw.value = toCanvas(image)
      log.ok(`received ${image.naturalWidth} x ${image.naturalHeight}`)
      if (response.note) log.info(`model note: ${response.note}`)
      refine()
    } catch (error) {
      log.err(error instanceof Error ? error.message : String(error))
    } finally {
      busy.value = false
      controller = null
    }
  }

  /** Skip the model and knock the background out of the photo as it stands. */
  function useSourceDirect(): void {
    try {
      raw.value = sourceCanvas()
      log.log('using the photo as it is, no model pass')
      refine()
    } catch (error) {
      log.err(error instanceof Error ? error.message : String(error))
    }
  }

  function cancel(): void {
    controller?.abort()
    log.warn('cancelled')
  }

  /** Re-cut the transparency from the untouched result. Cheap to redo. */
  function refine(): void {
    const input = raw.value
    if (!input) return
    const ctx = input.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const data = ctx.getImageData(0, 0, input.width, input.height)
    const cut = applyKnockout(data, knockout.value)

    let output = cut
    let width = input.width
    let height = input.height
    if (knockout.value.trim) {
      const bounds = contentBounds(cut)
      if (bounds && (bounds.width < width || bounds.height < height)) {
        const trimmed = new ImageData(bounds.width, bounds.height)
        for (let y = 0; y < bounds.height; y++) {
          const from = ((y + bounds.y) * width + bounds.x) * 4
          trimmed.data.set(cut.data.subarray(from, from + bounds.width * 4), y * bounds.width * 4)
        }
        output = trimmed
        width = bounds.width
        height = bounds.height
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.putImageData(output, 0, 0)
    processed.value = canvas
  }

  /** Read a key color out of the untouched result, for the eyedropper. */
  function sampleAt(x: number, y: number): void {
    const input = raw.value
    if (!input) return
    const ctx = input.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    knockout.value.key = pickColor(ctx.getImageData(0, 0, input.width, input.height), x, y)
    knockout.value.mode = 'key'
    refine()
  }

  function autoKey(): void {
    const input = raw.value
    if (!input) return
    const ctx = input.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    knockout.value.key = sampleBorder(ctx.getImageData(0, 0, input.width, input.height))
    refine()
  }

  async function addToLibrary(name?: string): Promise<void> {
    const canvas = processed.value
    if (!canvas) return
    const label = name?.trim() || `${sourceName.value.replace(/\.[^.]+$/, '') || 'art'}-${library.count + 1}`
    await library.addCanvas(canvas, label, 'extract')
    log.ok(`added ${label} to the library`)
  }

  async function downloadResult(): Promise<void> {
    const canvas = processed.value
    if (!canvas) return
    downloadBlob(await canvasToBlob(canvas), `${sourceName.value.replace(/\.[^.]+$/, '') || 'art'}.png`)
  }

  function reset(): void {
    raw.value = null
    processed.value = null
  }

  return {
    source,
    sourceName,
    sourceUrl,
    crop,
    cropLabel,
    instruction,
    focus,
    knockout,
    raw,
    processed,
    busy,
    hasSource,
    hasResult,
    lines: log.lines,
    setSource,
    clearSource,
    setCrop,
    extract,
    useSourceDirect,
    cancel,
    refine,
    sampleAt,
    autoKey,
    addToLibrary,
    downloadResult,
    reset,
  }
})

function toCanvas(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')?.drawImage(image, 0, 0)
  return canvas
}
