<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import {
  bandGeometry,
  hitTestHandle,
  hitTestLayers,
  paintBand,
  paintLayerHandles,
  widthFromHandle,
} from '@/lib/band'
import { paintGuides } from '@/lib/badge-render'
import { PREVIEW_DPI } from '@/lib/presets'
import { token } from '@/lib/theme'
import { useFileDrop } from '@/composables/useFileDrop'
import { useBandStore } from '@/stores/band'
import type { Point } from '@/lib/types'

const emit = defineEmits<{
  /** Files dropped on the band, with the drop point in inches. */
  drop: [files: File[], at: Point]
}>()

const band = useBandStore()

const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const scale = ref(1)
const mode = ref<'idle' | 'move' | 'scale'>('idle')
let grab: Point = { x: 0, y: 0 }
let dropPoint: Point = { x: 0, y: 0 }

const { hot } = useFileDrop(container, (files) => emit('drop', files, dropPoint))

function draw(): void {
  const element = canvas.value
  const host = container.value
  if (!element || !host) return
  const ctx = element.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  const g = bandGeometry(band.spec, PREVIEW_DPI)
  const available = {
    w: Math.max(80, host.clientWidth - 32),
    h: Math.max(80, host.clientHeight - 32),
  }
  const factor = Math.max(0.02, Math.min(available.w / g.W, available.h / g.H))
  scale.value = factor

  const pixelWidth = Math.round(g.W * dpr)
  const pixelHeight = Math.round(g.H * dpr)
  if (element.width !== pixelWidth || element.height !== pixelHeight) {
    element.width = pixelWidth
    element.height = pixelHeight
  }
  element.style.width = `${g.W * factor}px`
  element.style.height = `${g.H * factor}px`

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  paintBand(ctx, g, band.spec, {
    layers: band.resolved,
    artOnly: !band.proof.material,
  })

  if (band.proof.guides) {
    paintGuides(
      ctx,
      g,
      { radius: band.spec.radius, safeArea: band.spec.safeArea },
      {
        trim: token('--hb-lit-warn', '#ffb020'),
        safe: token('--hb-pink', '#FE0386'),
        slot: token('--hb-lit-info', '#58a6ff'),
      },
      true,
    )
  }

  if (band.selectedResolved) {
    paintLayerHandles(ctx, g, band.selectedResolved, {
      line: token('--hb-pink', '#FE0386'),
      handle: token('--hb-slime', '#a6e22e'),
    })
  }
}

/** Pointer position as inches from the trim origin. */
function toBandSpace(event: PointerEvent): Point {
  const bounds = canvas.value!.getBoundingClientRect()
  const g = bandGeometry(band.spec, PREVIEW_DPI)
  const x = (event.clientX - bounds.left) / scale.value
  const y = (event.clientY - bounds.top) / scale.value
  return { x: (x - g.off) / PREVIEW_DPI, y: (y - g.off) / PREVIEW_DPI }
}

function onPointerDown(event: PointerEvent): void {
  const point = toBandSpace(event)
  canvas.value?.focus()

  const selected = band.selectedResolved
  if (selected && hitTestHandle(selected, point, 0.12)) {
    mode.value = 'scale'
    canvas.value?.setPointerCapture(event.pointerId)
    return
  }

  const hit = hitTestLayers(band.resolved, point)
  band.selectedId = hit?.id ?? null
  if (!hit) return

  mode.value = 'move'
  grab = { x: point.x - hit.x, y: point.y - hit.y }
  canvas.value?.setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  dropPoint = toBandSpace(event)
  if (mode.value === 'idle' || !band.selectedId) return
  const point = dropPoint
  if (mode.value === 'move') {
    band.update(band.selectedId, { x: point.x - grab.x, y: point.y - grab.y })
    return
  }
  const selected = band.selectedResolved
  if (selected) band.update(band.selectedId, { width: widthFromHandle(selected, point) })
}

function onPointerUp(event: PointerEvent): void {
  if (mode.value === 'idle') return
  mode.value = 'idle'
  canvas.value?.releasePointerCapture(event.pointerId)
}

function onKeyDown(event: KeyboardEvent): void {
  const id = band.selectedId
  if (!id) return
  const step = event.shiftKey ? 0.1 : 0.01
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    band.move(id, move[0], move[1])
    return
  }
  if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    band.update(id, { width: (band.selected?.width ?? 1) * 1.05 })
  } else if (event.key === '-') {
    event.preventDefault()
    band.update(id, { width: (band.selected?.width ?? 1) / 1.05 })
  } else if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    band.remove(id)
  }
}

watch(
  () => [
    JSON.stringify(band.spec),
    JSON.stringify(band.layers),
    JSON.stringify(band.proof),
    band.selectedId,
    band.resolved.length,
  ],
  draw,
  { flush: 'post' },
)
useResizeObserver(container, draw)
onMounted(() => {
  draw()
  if (document.fonts?.ready) void document.fonts.ready.then(draw)
})
</script>

<template>
  <div ref="container" class="br-view br-view-bare" :class="{ 'is-hot': hot }">
    <canvas
      ref="canvas"
      class="br-band-canvas"
      tabindex="0"
      role="application"
      aria-label="band layout. click art to select it, drag to move it, drag the corner handle to size it. arrow keys nudge, plus and minus scale, delete removes"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeyDown"
    />
  </div>
</template>
