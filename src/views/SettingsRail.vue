<script setup lang="ts">
import { HbKv, HbPanel } from '@virgilvox/hackbuild-ui'
import { supportsCompositeWorker } from '@/lib/image'
import { useCaptureStore } from '@/stores/capture'
import { useSettingsStore } from '@/stores/settings'

const capture = useCaptureStore()
const settings = useSettingsStore()
</script>

<template>
  <HbPanel heading="environment" head="instrument">
    <div class="br-body">
      <div class="br-readouts">
        <HbKv label="compositing" :value="supportsCompositeWorker ? 'worker' : 'main thread'" />
        <HbKv label="units" :value="settings.unit" />
        <HbKv label="stack method" :value="capture.options.method" />
        <HbKv label="shots in memory" :value="capture.shots.length" />
      </div>
      <p class="br-hint">
        without offscreen canvas the composite runs on the main thread and the page will
        stall while it works. chrome, edge, firefox, and safari 17 and up have the worker
        path.
      </p>
    </div>
  </HbPanel>
</template>
