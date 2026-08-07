<script setup lang="ts">
import type { Shot } from '@/stores/capture'

interface Props {
  shots: Shot[]
  currentIndex: number
  isReady: (shot: Shot) => boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  select: [index: number]
  remove: [id: string]
}>()
</script>

<template>
  <div v-if="props.shots.length" class="br-shots">
    <div
      v-for="(shot, index) in props.shots"
      :key="shot.id"
      class="br-shot"
      :class="{ 'is-ready': props.isReady(shot), 'is-current': index === props.currentIndex }"
    >
      <button
        type="button"
        class="br-shot-button"
        :aria-label="`select shot ${index + 1}, ${shot.name}`"
        :aria-current="index === props.currentIndex"
        @click="emit('select', index)"
      >
        <img :src="shot.url" :alt="shot.name" />
      </button>
      <div class="br-shot-bar">
        <span>{{ index + 1 }}</span>
        <span :class="props.isReady(shot) ? 'is-marked' : 'is-unmarked'">
          {{ props.isReady(shot) ? 'ok' : `${shot.corners?.length ?? 0}/4` }}
        </span>
      </div>
      <button
        type="button"
        class="br-shot-remove"
        :aria-label="`remove shot ${index + 1}`"
        @click="emit('remove', shot.id)"
      >
        x
      </button>
    </div>
  </div>
</template>
