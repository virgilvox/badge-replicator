<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

interface Props {
  canvas: HTMLCanvasElement | null
  empty: string
  label: string
  /** Turns the cursor into an eyedropper and emits source pixel coordinates. */
  pickable?: boolean
}

const props = withDefaults(defineProps<Props>(), { pickable: false })

const emit = defineEmits<{
  pick: [x: number, y: number]
}>()

const host = ref<HTMLElement | null>(null)

function mount(): void {
  const element = host.value
  if (!element) return
  if (!props.canvas) {
    element.replaceChildren()
    return
  }
  props.canvas.setAttribute('role', 'img')
  props.canvas.setAttribute('aria-label', props.label)
  element.replaceChildren(props.canvas)
}

function onClick(event: MouseEvent): void {
  if (!props.pickable || !props.canvas) return
  const bounds = props.canvas.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  emit(
    'pick',
    ((event.clientX - bounds.left) / bounds.width) * props.canvas.width,
    ((event.clientY - bounds.top) / bounds.height) * props.canvas.height,
  )
}

watch(() => props.canvas, mount, { flush: 'post' })
onMounted(mount)
</script>

<template>
  <div class="br-view br-checker" :class="{ 'is-pickable': props.pickable }" @click="onClick">
    <p v-if="!props.canvas" class="br-view-empty">{{ props.empty }}</p>
    <div v-show="props.canvas" ref="host" class="br-canvas-host" />
  </div>
</template>
