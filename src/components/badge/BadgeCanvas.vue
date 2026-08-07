<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useBadgePreview } from '@/composables/useBadgePreview'
import { useFileDrop } from '@/composables/useFileDrop'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

interface Props {
  showGuides: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  pick: []
  files: [files: File[]]
}>()

const badge = useBadgeStore()
const artwork = useArtworkStore()

const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const dragging = ref(false)

const { hot } = useFileDrop(container, (files) => emit('files', files))

useBadgePreview(canvas, container, {
  spec: toRef(badge, 'spec'),
  placement: toRef(badge, 'placement'),
  artwork: toRef(artwork, 'image'),
  showGuides: toRef(props, 'showGuides'),
})

const hasArtwork = computed(() => artwork.hasArtwork)
let last = { x: 0, y: 0 }

function onPointerDown(event: PointerEvent): void {
  if (!hasArtwork.value) {
    emit('pick')
    return
  }
  dragging.value = true
  last = { x: event.clientX, y: event.clientY }
  canvas.value?.setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value || !canvas.value) return
  const bounds = canvas.value.getBoundingClientRect()
  badge.pan((event.clientX - last.x) / bounds.width, (event.clientY - last.y) / bounds.height)
  last = { x: event.clientX, y: event.clientY }
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging.value) return
  dragging.value = false
  canvas.value?.releasePointerCapture(event.pointerId)
}

function onWheel(event: WheelEvent): void {
  if (!hasArtwork.value) return
  event.preventDefault()
  badge.setZoom(badge.placement.zoom * (1 + (event.deltaY < 0 ? 0.06 : -0.06)))
}

function onKeyDown(event: KeyboardEvent): void {
  if (!hasArtwork.value) return
  const step = event.shiftKey ? 0.05 : 0.01
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    badge.pan(move[0], move[1])
    return
  }
  if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    badge.setZoom(badge.placement.zoom * 1.06)
  } else if (event.key === '-') {
    event.preventDefault()
    badge.setZoom(badge.placement.zoom / 1.06)
  }
}
</script>

<template>
  <div ref="container" class="br-view br-view-bare" :class="{ 'is-hot': hot }">
    <canvas
      ref="canvas"
      class="br-badge-canvas"
      :class="{ 'is-empty': !hasArtwork, 'is-dragging': dragging }"
      tabindex="0"
      role="application"
      :aria-label="
        hasArtwork
          ? 'badge preview. drag or use the arrow keys to pan, scroll or press plus and minus to zoom'
          : 'badge preview, no artwork. press enter to choose a file'
      "
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
      @keydown="onKeyDown"
      @keydown.enter.prevent="emit('pick')"
    />
  </div>
</template>
