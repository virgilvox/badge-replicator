<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRef, watch } from 'vue'
import { useDebounceFn, useResizeObserver } from '@vueuse/core'
import { renderToCanvas } from '@/lib/badge-render'
import { PREVIEW_DPI } from '@/lib/presets'
import { useHoloTilt } from '@/composables/useHoloTilt'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

export type HoloFinish = 'rainbow' | 'linear' | 'scatter'

interface Props {
  finish: HoloFinish
  /** Zero to one. */
  strength: number
  auto: boolean
}

const props = defineProps<Props>()

const badge = useBadgeStore()
const artwork = useArtworkStore()

const stage = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const source = ref('')
const size = ref({ width: 0, height: 0 })

const { track, release, apply } = useHoloTilt(card, {
  enabled: ref(true),
  auto: toRef(props, 'auto'),
  strength: toRef(props, 'strength'),
})

const cardStyle = computed(() => ({
  width: `${size.value.width}px`,
  height: `${size.value.height}px`,
  '--holo-mask': `url("${source.value}")`,
}))

/** Repaint the badge into a flat image the film layers can mask against. */
const repaint = useDebounceFn(() => {
  const canvas = renderToCanvas(badge.spec, PREVIEW_DPI, {
    artwork: artwork.image,
    placement: badge.placement,
  })
  source.value = canvas.toDataURL('image/png')
  layout()
}, 80)

function layout(): void {
  const host = stage.value
  if (!host) return
  const bounds = host.getBoundingClientRect()
  const availableWidth = Math.max(80, bounds.width - 72)
  const availableHeight = Math.max(80, bounds.height - 72)
  const aspect = badge.aspect
  let width = availableWidth
  let height = width / aspect
  if (height > availableHeight) {
    height = availableHeight
    width = height * aspect
  }
  size.value = { width, height }
  apply()
}

watch(
  () => [JSON.stringify(badge.spec), JSON.stringify(badge.placement), artwork.image],
  () => void repaint(),
  { immediate: true },
)
useResizeObserver(stage, layout)
onBeforeUnmount(release)

function onPointerMove(event: PointerEvent): void {
  const host = stage.value
  if (host) track(event, host.getBoundingClientRect())
}
</script>

<template>
  <div
    ref="stage"
    class="br-holo-stage"
    @pointermove="onPointerMove"
    @pointerleave="release"
  >
    <div ref="card" class="br-holo-card" :class="`is-${props.finish}`" :style="cardStyle">
      <img class="br-holo-art" :src="source" alt="badge with simulated holographic film" />
      <div class="br-holo-layer br-holo-spectrum" />
      <div class="br-holo-layer br-holo-bands" />
      <div class="br-holo-layer br-holo-glare" />
      <div class="br-holo-layer br-holo-grain" />
    </div>
    <p class="br-holo-tip">move across the badge to catch the light</p>
  </div>
</template>
