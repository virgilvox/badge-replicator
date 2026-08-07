<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { HbButton, HbKv, HbPanel, HbSlider } from '@virgilvox/hackbuild-ui'
import DropTarget from '@/components/common/DropTarget.vue'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

const artwork = useArtworkStore()
const badge = useBadgeStore()

const emit = defineEmits<{
  files: [files: File[]]
}>()

const zoom = computed({
  get: () => Math.round(badge.placement.zoom * 100),
  set: (value: number) => badge.setZoom(value / 100),
})
</script>

<template>
  <HbPanel heading="artwork" head="instrument">
    <div class="br-body">
      <DropTarget
        title="drop artwork"
        hint="png, jpg, webp, or svg"
        @files="emit('files', $event)"
      />

      <template v-if="artwork.hasArtwork">
        <div class="br-readouts">
          <HbKv label="file" :value="artwork.name" />
          <HbKv label="source" :value="artwork.originLabel" />
          <HbKv label="pixels" :value="artwork.dimensions" />
        </div>
        <HbSlider v-model="zoom" label="zoom" :min="100" :max="600" unit="%" />
        <div class="br-row">
          <HbButton variant="secondary" size="sm" @click="badge.resetPlacement()">
            recenter
          </HbButton>
          <HbButton variant="ghost" size="sm" @click="artwork.clear()">clear</HbButton>
        </div>
      </template>

      <p v-else class="br-hint">
        no artwork yet. drop a file here, or
        <RouterLink class="hb-link" to="/flatten">flatten a stack of photos first</RouterLink>.
      </p>
    </div>
  </HbPanel>
</template>
