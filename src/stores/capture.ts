import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'
import { runComposite } from '@/lib/composite'
import { suggestSize } from '@/lib/homography'
import { STACK_METHOD_LABELS } from '@/lib/stack'
import { canvasFromPixels, domSurfaces, isImageFile, loadImage, supportsCompositeWorker } from '@/lib/image'
import { clamp } from '@/lib/units'
import { useLog } from '@/composables/useLog'
import type { CompositeMessage, CompositeRequest, Point, StackOptions } from '@/lib/types'

export interface Shot {
  id: string
  name: string
  blob: Blob
  url: string
  width: number
  height: number
  corners: Point[] | null
}

const MAX_OUTPUT = 6000

/**
 * The photo stack: shots, the corners marking the card face in each, and the
 * rejection pass that turns them into one flat image.
 */
export const useCaptureStore = defineStore('capture', () => {
  const shots = ref<Shot[]>([])
  const currentIndex = ref(0)
  const preAligned = ref(false)
  const options = useLocalStorage<StackOptions>(
    'br.stack.options',
    { method: 'median', percentile: 25, trim: 0.25 },
    { mergeDefaults: true },
  )
  const outputWidth = ref(750)
  const outputHeight = ref(1050)
  const sizeSuggested = ref(false)

  const busy = ref(false)
  const progress = ref(0)
  const phase = ref<'idle' | 'warp' | 'stack'>('idle')
  const composite = shallowRef<HTMLCanvasElement | null>(null)

  const log = useLog()

  const current = computed<Shot | null>(() => shots.value[currentIndex.value] ?? null)
  const readyCount = computed(() => shots.value.filter(isReady).length)
  const allReady = computed(
    () => shots.value.length > 0 && shots.value.every((shot) => isReady(shot)),
  )
  const canBuild = computed(() => shots.value.length > 0 && allReady.value && !busy.value)
  const canBuildDetail = computed(() => {
    if (busy.value) return 'working'
    if (!shots.value.length) return 'load shots first'
    if (!allReady.value) return `${readyCount.value} of ${shots.value.length} marked`
    if (shots.value.length < 2) return 'one shot rejects nothing, load more'
    return `${shots.value.length} shots, ${STACK_METHOD_LABELS[options.value.method]}`
  })

  function isReady(shot: Shot): boolean {
    return preAligned.value || (shot.corners?.length === 4)
  }

  async function addFiles(files: Iterable<File>): Promise<void> {
    const images = Array.from(files).filter(isImageFile)
    if (!images.length) {
      log.warn('nothing added, those were not images')
      return
    }
    for (const file of images) {
      try {
        const loaded = await loadImage(file)
        shots.value = [
          ...shots.value,
          {
            id: `${Date.now().toString(36)}-${shots.value.length}`,
            name: file.name,
            blob: file,
            url: loaded.url,
            width: loaded.width,
            height: loaded.height,
            corners: null,
          },
        ]
      } catch {
        log.err(`could not decode ${file.name}`)
      }
    }
    log.ok(`${shots.value.length} shot${shots.value.length === 1 ? '' : 's'} loaded`)
  }

  function removeShot(id: string): void {
    const shot = shots.value.find((entry) => entry.id === id)
    if (shot) URL.revokeObjectURL(shot.url)
    shots.value = shots.value.filter((entry) => entry.id !== id)
    currentIndex.value = clamp(currentIndex.value, 0, Math.max(0, shots.value.length - 1))
  }

  function clearShots(): void {
    shots.value.forEach((shot) => URL.revokeObjectURL(shot.url))
    shots.value = []
    currentIndex.value = 0
    sizeSuggested.value = false
  }

  function setCorners(id: string, corners: Point[] | null): void {
    shots.value = shots.value.map((shot) => (shot.id === id ? { ...shot, corners } : shot))
    if (corners?.length === 4) suggestOutputSize(corners)
  }

  /** The first fully marked card sets the output size, unless the user typed one. */
  function suggestOutputSize(corners: Point[]): void {
    if (sizeSuggested.value) return
    const size = suggestSize(corners)
    outputWidth.value = size.width
    outputHeight.value = size.height
    sizeSuggested.value = true
    log.log(`output set to ${size.width} x ${size.height} from the first marked card`)
  }

  function setOutputSize(width: number, height: number): void {
    outputWidth.value = Math.round(clamp(width, 64, MAX_OUTPUT))
    outputHeight.value = Math.round(clamp(height, 64, MAX_OUTPUT))
    sizeSuggested.value = true
  }

  function copyCornersFromPrevious(): void {
    const index = currentIndex.value
    const previous = shots.value[index - 1]
    const target = shots.value[index]
    if (!previous?.corners || !target) return
    setCorners(target.id, previous.corners.map((point) => ({ ...point })))
  }

  function markFullFrame(): void {
    const shot = current.value
    if (!shot) return
    setCorners(shot.id, [
      { x: 0, y: 0 },
      { x: shot.width, y: 0 },
      { x: shot.width, y: shot.height },
      { x: 0, y: shot.height },
    ])
  }

  /**
   * Reactive proxies are not structured cloneable, so everything crossing the
   * worker boundary is rebuilt as plain values first.
   */
  function buildRequest(): CompositeRequest {
    return {
      shots: shots.value.map((shot) => ({
        id: shot.id,
        blob: shot.blob,
        corners: shot.corners ? shot.corners.map((point) => ({ x: point.x, y: point.y })) : null,
      })),
      width: outputWidth.value,
      height: outputHeight.value,
      preAligned: preAligned.value,
      options: {
        method: options.value.method,
        percentile: options.value.percentile,
        trim: options.value.trim,
      },
    }
  }

  async function build(): Promise<void> {
    if (busy.value || !shots.value.length) return
    busy.value = true
    progress.value = 0
    phase.value = 'warp'
    log.log(
      `warping ${shots.value.length} shot(s) to ${outputWidth.value} x ${outputHeight.value}`,
    )

    try {
      const result = supportsCompositeWorker
        ? await runInWorker(buildRequest())
        : await runOnMainThread()
      composite.value = canvasFromPixels(result.pixels, result.width, result.height)
      log.ok(
        `composite ready at ${result.width} x ${result.height} using ${STACK_METHOD_LABELS[options.value.method]}`,
      )
    } catch (error) {
      log.err(error instanceof Error ? error.message : String(error))
    } finally {
      busy.value = false
      phase.value = 'idle'
      progress.value = 0
    }
  }

  function runInWorker(
    request: CompositeRequest,
  ): Promise<{ width: number; height: number; pixels: Uint8ClampedArray }> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('../workers/composite.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = (event: MessageEvent<CompositeMessage>) => {
        const message = event.data
        if (message.type === 'progress') {
          phase.value = message.phase
          progress.value = message.phase === 'warp' ? message.value * 0.6 : 0.6 + message.value * 0.4
        } else if (message.type === 'done') {
          worker.terminate()
          resolve({
            width: message.width,
            height: message.height,
            pixels: new Uint8ClampedArray(message.pixels),
          })
        } else {
          worker.terminate()
          reject(new Error(message.message))
        }
      }
      worker.onerror = (event) => {
        worker.terminate()
        reject(new Error(event.message || 'the composite worker failed'))
      }
      worker.postMessage(request)
    })
  }

  async function runOnMainThread() {
    log.warn('this browser has no offscreen canvas, compositing on the main thread')
    return runComposite(buildRequest(), domSurfaces, (update) => {
      phase.value = update.phase
      progress.value = update.phase === 'warp' ? update.value * 0.6 : 0.6 + update.value * 0.4
    })
  }

  return {
    shots,
    currentIndex,
    preAligned,
    options,
    outputWidth,
    outputHeight,
    busy,
    progress,
    phase,
    composite,
    lines: log.lines,
    current,
    readyCount,
    allReady,
    canBuild,
    canBuildDetail,
    isReady,
    addFiles,
    removeShot,
    clearShots,
    setCorners,
    setOutputSize,
    copyCornersFromPrevious,
    markFullFrame,
    build,
  }
})
