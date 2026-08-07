<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from '@/lib/units'

interface Props {
  /** Zero to one. */
  value: number
  label?: string
}

const props = withDefaults(defineProps<Props>(), { label: 'progress' })

const percent = computed(() => `${(clamp(props.value, 0, 1) * 100).toFixed(1)}%`)
</script>

<template>
  <div
    class="br-progress"
    role="progressbar"
    :aria-label="props.label"
    :aria-valuenow="Math.round(clamp(props.value, 0, 1) * 100)"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <i :style="{ width: percent }" />
  </div>
</template>
