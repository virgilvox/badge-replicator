<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

interface Props {
  /** A canvas built off the document. It is moved into this host, not copied. */
  canvas: HTMLCanvasElement | null
  empty?: string
  label?: string
}

const props = withDefaults(defineProps<Props>(), { empty: 'nothing yet', label: 'result' })

const host = ref<HTMLElement | null>(null)

function mount(): void {
  const element = host.value
  if (!element) return
  if (props.canvas) {
    props.canvas.setAttribute('role', 'img')
    props.canvas.setAttribute('aria-label', props.label)
    element.replaceChildren(props.canvas)
  } else {
    element.replaceChildren()
  }
}

watch(() => props.canvas, mount, { flush: 'post' })
onMounted(mount)
</script>

<template>
  <div class="br-view">
    <p v-if="!props.canvas" class="br-view-empty">{{ props.empty }}</p>
    <div v-show="props.canvas" ref="host" class="br-canvas-host" />
  </div>
</template>
