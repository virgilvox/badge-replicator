import { ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { cleanupImage } from '@/services/gemini'
import { canvasToBase64, loadImageFromUrl } from '@/lib/image'
import { useLog } from '@/composables/useLog'
import { useSettingsStore } from './settings'

/**
 * The optional model pass. It redraws the image, so it is a cosmetic step and
 * never the master. The composite from the stack is the faithful one.
 */
export const useCleanupStore = defineStore('cleanup', () => {
  const settings = useSettingsStore()
  const busy = ref(false)
  const result = shallowRef<HTMLImageElement | null>(null)
  const log = useLog()
  let controller: AbortController | null = null

  async function run(source: HTMLCanvasElement): Promise<HTMLImageElement | null> {
    if (busy.value) return null
    if (!settings.hasKey) {
      log.err('no api key, add one in settings')
      return null
    }
    busy.value = true
    controller = new AbortController()
    log.log(`sending ${source.width} x ${source.height} to ${settings.geminiModel}`)

    try {
      const response = await cleanupImage({
        apiKey: settings.geminiKey,
        model: settings.geminiModel,
        prompt: settings.cleanupPrompt,
        imageBase64: canvasToBase64(source),
        imageSize: settings.imageSize,
        signal: controller.signal,
      })
      const image = await loadImageFromUrl(response.dataUrl)
      result.value = image
      log.ok(`received ${image.naturalWidth} x ${image.naturalHeight}, compare it against the composite`)
      if (response.note) log.info(`model note: ${response.note}`)
      return image
    } catch (error) {
      log.err(error instanceof Error ? error.message : String(error))
      return null
    } finally {
      busy.value = false
      controller = null
    }
  }

  function cancel(): void {
    controller?.abort()
    log.warn('cancelled')
  }

  function clear(): void {
    result.value = null
  }

  return { busy, result, lines: log.lines, run, cancel, clear }
})
