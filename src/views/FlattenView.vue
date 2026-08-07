<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  HbButton,
  HbConsole,
  HbEmptyState,
  HbKv,
  HbPanel,
  useToast,
} from '@virgilvox/hackbuild-ui'
import CanvasView from '@/components/common/CanvasView.vue'
import DropTarget from '@/components/common/DropTarget.vue'
import CornerEditor from '@/components/flatten/CornerEditor.vue'
import ShotStrip from '@/components/flatten/ShotStrip.vue'
import { canvasToBlob, downloadCanvas } from '@/lib/image'
import { useArtworkStore } from '@/stores/artwork'
import { useCaptureStore } from '@/stores/capture'
import { useCleanupStore } from '@/stores/cleanup'
import type { Point } from '@/lib/types'

const capture = useCaptureStore()
const cleanup = useCleanupStore()
const artwork = useArtworkStore()
const router = useRouter()
const { toast } = useToast()

const cleanedCanvas = shallowRef<HTMLCanvasElement | null>(null)
const sending = ref(false)

const shotCount = computed(() => capture.shots.length)
const log = computed(() => [...capture.lines, ...cleanup.lines])

function onCorners(corners: Point[] | null): void {
  if (capture.current) capture.setCorners(capture.current.id, corners)
}

function step(delta: number): void {
  const next = capture.currentIndex + delta
  if (next >= 0 && next < capture.shots.length) capture.currentIndex = next
}

/** The rail runs the model pass, the store carries the result over here. */
watch(
  () => cleanup.result,
  (image) => {
    if (!image) {
      cleanedCanvas.value = null
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d')?.drawImage(image, 0, 0)
    cleanedCanvas.value = canvas
  },
  { immediate: true },
)

async function useAsArtwork(canvas: HTMLCanvasElement, label: string): Promise<void> {
  sending.value = true
  try {
    await artwork.setFromBlob(
      await canvasToBlob(canvas),
      label,
      label === 'cleanup' ? 'cleanup' : 'composite',
    )
    toast('artwork sent to the badge')
    void router.push('/badge')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <HbPanel heading="shots" head="instrument">
    <div class="br-body">
      <DropTarget
        title="drop card photos"
        hint="4 to 8 frames of the same card, moving the light between each so the glare jumps"
        multiple
        @files="capture.addFiles($event)"
      />
      <ShotStrip
        :shots="capture.shots"
        :current-index="capture.currentIndex"
        :is-ready="capture.isReady"
        @select="capture.currentIndex = $event"
        @remove="capture.removeShot($event)"
      />
      <div v-if="shotCount" class="br-row">
        <HbButton variant="secondary" size="sm" :disabled="capture.currentIndex === 0" @click="step(-1)">
          prev
        </HbButton>
        <span class="hb-readout">{{ capture.currentIndex + 1 }} / {{ shotCount }}</span>
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="capture.currentIndex >= shotCount - 1"
          @click="step(1)"
        >
          next
        </HbButton>
        <span class="hb-spacer br-grow" />
        <HbButton variant="ghost" size="sm" @click="capture.clearShots()">clear all</HbButton>
      </div>
    </div>
  </HbPanel>

  <HbPanel heading="align" head="instrument">
    <div class="br-body">
      <CornerEditor
        :shot="capture.current"
        :disabled="capture.preAligned"
        @update:corners="onCorners"
      />
      <div class="br-row">
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="!capture.current || capture.preAligned"
          @click="onCorners(null)"
        >
          reset corners
        </HbButton>
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="capture.currentIndex === 0 || capture.preAligned"
          @click="capture.copyCornersFromPrevious()"
        >
          copy from previous
        </HbButton>
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="!capture.current || capture.preAligned"
          @click="capture.markFullFrame()"
        >
          full frame
        </HbButton>
      </div>
      <p class="br-hint">
        click the corners in order: <b>1</b> top left, <b>2</b> top right, <b>3</b> bottom
        right, <b>4</b> bottom left. drag a handle to nudge it, or press 1 to 4 then use the
        arrow keys. every shot needs all four.
      </p>
    </div>
  </HbPanel>

  <HbPanel heading="result" head="instrument">
    <div class="br-body">
      <div class="br-results">
        <div class="br-stack">
          <span class="hb-label">composite</span>
          <CanvasView
            :canvas="capture.composite"
            label="stacked composite"
            empty="the composite lands here"
          />
          <div class="br-row">
            <HbButton
              size="sm"
              :disabled="!capture.composite || sending"
              @click="useAsArtwork(capture.composite!, 'composite')"
            >
              use for the badge
            </HbButton>
            <HbButton
              variant="secondary"
              size="sm"
              :disabled="!capture.composite"
              @click="downloadCanvas(capture.composite!, 'composite.png')"
            >
              download png
            </HbButton>
          </div>
        </div>

        <div class="br-stack">
          <span class="hb-label">model cleanup</span>
          <CanvasView
            :canvas="cleanedCanvas"
            label="model cleanup"
            empty="optional, the model result lands here"
          />
          <div class="br-row">
            <HbButton
              size="sm"
              :disabled="!cleanedCanvas || sending"
              @click="useAsArtwork(cleanedCanvas!, 'cleanup')"
            >
              use for the badge
            </HbButton>
            <HbButton
              variant="secondary"
              size="sm"
              :disabled="!cleanedCanvas"
              @click="downloadCanvas(cleanedCanvas!, 'cleanup.png')"
            >
              download png
            </HbButton>
          </div>
        </div>
      </div>

      <HbEmptyState v-if="!shotCount" title="no shots loaded">
        drop four to eight photos of the same card above. move the light between each frame
        so the foil glare lands somewhere different every time.
      </HbEmptyState>

      <div class="br-readouts">
        <HbKv label="shots" :value="shotCount" />
        <HbKv label="marked" :value="`${capture.readyCount} / ${shotCount}`" />
        <HbKv label="output" :value="`${capture.outputWidth} x ${capture.outputHeight}`" />
      </div>

      <HbConsole :lines="log" height="150px" />
    </div>
  </HbPanel>
</template>
