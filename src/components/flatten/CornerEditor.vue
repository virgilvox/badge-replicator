<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { loadImageFromUrl } from '@/lib/image'
import { token } from '@/lib/theme'
import { clamp } from '@/lib/units'
import type { Point } from '@/lib/types'
import type { Shot } from '@/stores/capture'

interface Props {
  shot: Shot | null
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), { disabled: false })

const emit = defineEmits<{
  'update:corners': [corners: Point[] | null]
}>()

const LABELS = ['1', '2', '3', '4']
const HANDLE = 7
const HIT_RADIUS = 16

const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const selected = ref(-1)
const scale = ref(1)
let bitmap: HTMLImageElement | null = null
let dragging = -1

const corners = computed(() => props.shot?.corners ?? [])
const status = computed(() => {
  if (!props.shot) return 'no shot selected'
  if (props.disabled) return 'corner marking skipped, shots are pre aligned'
  return `${corners.value.length} of 4 corners marked`
})

async function loadCurrent(): Promise<void> {
  if (!props.shot) {
    bitmap = null
    draw()
    return
  }
  bitmap = await loadImageFromUrl(props.shot.url)
  draw()
}

function fit(): void {
  const element = canvas.value
  const host = container.value
  if (!element || !host || !props.shot) return
  const maxWidth = Math.max(120, host.clientWidth - 24)
  const maxHeight = 560
  const factor = Math.min(maxWidth / props.shot.width, maxHeight / props.shot.height)
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  const cssWidth = Math.round(props.shot.width * factor)
  const cssHeight = Math.round(props.shot.height * factor)
  scale.value = factor

  const pixelWidth = Math.round(cssWidth * dpr)
  const pixelHeight = Math.round(cssHeight * dpr)
  // Reassigning width or height reallocates the backing store, so only touch
  // it when the fit actually changed. Dragging a corner must not thrash it.
  if (element.width !== pixelWidth || element.height !== pixelHeight) {
    element.style.width = `${cssWidth}px`
    element.style.height = `${cssHeight}px`
    element.width = pixelWidth
    element.height = pixelHeight
  }
  const ctx = element.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function draw(): void {
  const element = canvas.value
  if (!element) return
  const ctx = element.getContext('2d')
  if (!ctx) return

  fit()
  const width = element.clientWidth
  const height = element.clientHeight
  ctx.clearRect(0, 0, width, height)
  if (!bitmap || !props.shot) return
  ctx.drawImage(bitmap, 0, 0, width, height)

  const points = corners.value.map((point) => ({
    x: point.x * scale.value,
    y: point.y * scale.value,
  }))
  if (!points.length) return

  const pink = token('--hb-pink', '#FE0386')
  ctx.lineWidth = 2
  ctx.strokeStyle = pink
  ctx.fillStyle = token('--hb-pink-18', 'rgba(254,3,134,.18)')
  ctx.beginPath()
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y)
    else ctx.lineTo(point.x, point.y)
  })
  if (points.length === 4) {
    ctx.closePath()
    ctx.fill()
  }
  ctx.stroke()

  points.forEach((point, index) => {
    ctx.fillStyle = index === selected.value ? token('--hb-slime', '#a6e22e') : pink
    ctx.strokeStyle = token('--hb-void', '#0a0a0a')
    ctx.lineWidth = 2
    ctx.fillRect(point.x - HANDLE, point.y - HANDLE, HANDLE * 2, HANDLE * 2)
    ctx.strokeRect(point.x - HANDLE, point.y - HANDLE, HANDLE * 2, HANDLE * 2)
    ctx.fillStyle = token('--hb-void', '#0a0a0a')
    ctx.font = `700 11px ${token('--hb-utility', 'monospace')}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(LABELS[index], point.x, point.y + 0.5)
  })
}

function toImageSpace(event: PointerEvent): Point & { cssX: number; cssY: number } {
  const bounds = canvas.value!.getBoundingClientRect()
  const cssX = event.clientX - bounds.left
  const cssY = event.clientY - bounds.top
  return { x: cssX / scale.value, y: cssY / scale.value, cssX, cssY }
}

function hitTest(cssX: number, cssY: number): number {
  let best = -1
  let bestDistance = HIT_RADIUS
  corners.value.forEach((point, index) => {
    const distance = Math.hypot(point.x * scale.value - cssX, point.y * scale.value - cssY)
    if (distance < bestDistance) {
      bestDistance = distance
      best = index
    }
  })
  return best
}

function commit(next: Point[]): void {
  emit('update:corners', next.length ? next : null)
}

function onPointerDown(event: PointerEvent): void {
  const shot = props.shot
  if (!shot || props.disabled) return
  const point = toImageSpace(event)
  const hit = hitTest(point.cssX, point.cssY)
  canvas.value?.focus()

  if (hit >= 0) {
    dragging = hit
    selected.value = hit
    canvas.value?.setPointerCapture(event.pointerId)
    draw()
    return
  }
  if (corners.value.length >= 4) return

  const next = [
    ...corners.value,
    { x: clamp(point.x, 0, shot.width), y: clamp(point.y, 0, shot.height) },
  ]
  selected.value = next.length - 1
  commit(next)
}

function onPointerMove(event: PointerEvent): void {
  const shot = props.shot
  if (dragging < 0 || !shot) return
  const point = toImageSpace(event)
  const next = corners.value.map((corner, index) =>
    index === dragging
      ? { x: clamp(point.x, 0, shot.width), y: clamp(point.y, 0, shot.height) }
      : corner,
  )
  commit(next)
}

function onPointerUp(event: PointerEvent): void {
  if (dragging < 0) return
  dragging = -1
  canvas.value?.releasePointerCapture(event.pointerId)
}

function onKeyDown(event: KeyboardEvent): void {
  const shot = props.shot
  if (!shot || props.disabled) return

  if (event.key >= '1' && event.key <= '4') {
    const index = Number(event.key) - 1
    if (index < corners.value.length) {
      selected.value = index
      draw()
      event.preventDefault()
    }
    return
  }

  const step = event.shiftKey ? 10 : 1
  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const delta = deltas[event.key]
  if (!delta || selected.value < 0 || selected.value >= corners.value.length) return
  event.preventDefault()
  const next = corners.value.map((corner, index) =>
    index === selected.value
      ? {
          x: clamp(corner.x + delta[0] / scale.value, 0, shot.width),
          y: clamp(corner.y + delta[1] / scale.value, 0, shot.height),
        }
      : corner,
  )
  commit(next)
}

watch(() => props.shot?.id, loadCurrent)
watch(
  () => [props.shot?.corners, selected.value, props.disabled] as const,
  draw,
  { deep: true, flush: 'post' },
)
useResizeObserver(container, draw)
onMounted(loadCurrent)
</script>

<template>
  <div ref="container" class="hb-stage br-view">
    <p v-if="!props.shot" class="br-view-empty">load shots to start marking corners</p>
    <canvas
      v-show="props.shot"
      ref="canvas"
      class="br-editor-canvas"
      tabindex="0"
      role="application"
      :aria-label="`corner editor, ${status}. click to place corners, arrow keys nudge the selected corner`"
      :aria-disabled="props.disabled"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeyDown"
    />
  </div>
</template>
