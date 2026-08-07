<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { token } from '@/lib/theme'
import { clamp } from '@/lib/units'
import type { CropRect } from '@/stores/extract'

interface Props {
  image: HTMLImageElement | null
  crop: CropRect | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:crop': [crop: CropRect | null]
}>()

const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const scale = ref(1)
let start: { x: number; y: number } | null = null

function fit(): void {
  const element = canvas.value
  const host = container.value
  const image = props.image
  if (!element || !host || !image) return
  const factor = Math.min(
    Math.max(120, host.clientWidth - 24) / image.naturalWidth,
    520 / image.naturalHeight,
  )
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  const cssWidth = Math.round(image.naturalWidth * factor)
  const cssHeight = Math.round(image.naturalHeight * factor)
  scale.value = factor
  const pixelWidth = Math.round(cssWidth * dpr)
  const pixelHeight = Math.round(cssHeight * dpr)
  if (element.width !== pixelWidth || element.height !== pixelHeight) {
    element.style.width = `${cssWidth}px`
    element.style.height = `${cssHeight}px`
    element.width = pixelWidth
    element.height = pixelHeight
  }
  element.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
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
  if (!props.image) return
  ctx.drawImage(props.image, 0, 0, width, height)

  const rect = props.crop
  if (!rect) return
  const x = rect.x * scale.value
  const y = rect.y * scale.value
  const w = rect.width * scale.value
  const h = rect.height * scale.value

  ctx.save()
  ctx.fillStyle = 'rgba(10,10,10,.62)'
  ctx.fillRect(0, 0, width, y)
  ctx.fillRect(0, y + h, width, height - y - h)
  ctx.fillRect(0, y, x, h)
  ctx.fillRect(x + w, y, width - x - w, h)
  ctx.restore()

  ctx.lineWidth = 2
  ctx.strokeStyle = token('--hb-pink', '#FE0386')
  ctx.setLineDash([6, 4])
  ctx.strokeRect(x, y, w, h)
  ctx.setLineDash([])
}

function toImage(event: PointerEvent): { x: number; y: number } {
  const bounds = canvas.value!.getBoundingClientRect()
  const image = props.image!
  return {
    x: clamp((event.clientX - bounds.left) / scale.value, 0, image.naturalWidth),
    y: clamp((event.clientY - bounds.top) / scale.value, 0, image.naturalHeight),
  }
}

function onPointerDown(event: PointerEvent): void {
  if (!props.image) return
  start = toImage(event)
  canvas.value?.setPointerCapture(event.pointerId)
  emit('update:crop', null)
}

function onPointerMove(event: PointerEvent): void {
  if (!start || !props.image) return
  const point = toImage(event)
  emit('update:crop', {
    x: Math.min(start.x, point.x),
    y: Math.min(start.y, point.y),
    width: Math.abs(point.x - start.x),
    height: Math.abs(point.y - start.y),
  })
}

function onPointerUp(event: PointerEvent): void {
  if (!start) return
  start = null
  canvas.value?.releasePointerCapture(event.pointerId)
}

watch(() => [props.image, props.crop], draw, { deep: true, flush: 'post' })
useResizeObserver(container, draw)
onMounted(draw)
</script>

<template>
  <div ref="container" class="hb-stage br-view">
    <p v-if="!props.image" class="br-view-empty">
      drop a photo of the wristband. it can be on a wrist, curved, or partial.
    </p>
    <canvas
      v-show="props.image"
      ref="canvas"
      class="br-editor-canvas"
      role="application"
      aria-label="crop the region to send. drag a box around the part of the art you want"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    />
  </div>
</template>
