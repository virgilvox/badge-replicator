<script setup lang="ts">
import { computed } from 'vue'
import { HbButton, HbCheckbox, HbField, HbPanel, HbSelect, HbSlider } from '@virgilvox/hackbuild-ui'
import NumberField from '@/components/common/NumberField.vue'
import ProgressBar from '@/components/common/ProgressBar.vue'
import { STACK_METHOD_LABELS } from '@/lib/stack'
import { useCaptureStore } from '@/stores/capture'
import type { StackMethod } from '@/lib/types'

const capture = useCaptureStore()

const methodOptions = (Object.keys(STACK_METHOD_LABELS) as StackMethod[]).map((value) => ({
  value,
  label: STACK_METHOD_LABELS[value],
}))

const method = computed({
  get: () => capture.options.method,
  set: (value: string | number) => {
    capture.options.method = value as StackMethod
  },
})

const width = computed({
  get: () => capture.outputWidth,
  set: (value: number) => capture.setOutputSize(value, capture.outputHeight),
})

const height = computed({
  get: () => capture.outputHeight,
  set: (value: number) => capture.setOutputSize(capture.outputWidth, value),
})

const percentile = computed({
  get: () => capture.options.percentile,
  set: (value: number) => {
    capture.options.percentile = value
  },
})

const trim = computed({
  get: () => Math.round(capture.options.trim * 100),
  set: (value: number) => {
    capture.options.trim = value / 100
  },
})

const methodHint = computed(() => {
  switch (capture.options.method) {
    case 'min':
      return 'keeps the darkest value per pixel. works when glare is always brighter than the print.'
    case 'mean':
      return 'averages everything. smooth, but glare bleeds into the result.'
    case 'percentile':
      return 'lower percentile rejects bright foil harder. try 20 to 35 for heavy holo.'
    case 'trimmed':
      return 'drops the brightest and darkest tails, then averages the rest. less noisy than median on large stacks.'
    default:
      return 'median is the safe default. more shots means a cleaner result.'
  }
})
</script>

<template>
  <HbPanel heading="composite" head="instrument">
    <div class="br-body">
      <HbField label="rejection method" :hint="methodHint">
        <HbSelect v-model="method" :options="methodOptions" />
      </HbField>

      <HbSlider
        v-if="capture.options.method === 'percentile'"
        v-model="percentile"
        label="percentile"
        :min="1"
        :max="50"
        unit="%"
      />

      <HbSlider
        v-if="capture.options.method === 'trimmed'"
        v-model="trim"
        label="trim per end"
        :min="0"
        :max="45"
        unit="%"
      />

      <HbCheckbox v-model="capture.preAligned">
        shots are already aligned, skip corner marking
      </HbCheckbox>

      <div class="br-size-fields">
        <NumberField v-model="width" label="output width" :min="64" :max="6000" :step="1" />
        <span class="br-times" aria-hidden="true">x</span>
        <NumberField v-model="height" label="output height" :min="64" :max="6000" :step="1" />
      </div>
      <p class="br-hint">
        filled from the first card you mark. raise it for a higher resolution master, which
        takes longer to build.
      </p>

      <HbButton block :disabled="!capture.canBuild" :loading="capture.busy" @click="capture.build()">
        build composite
      </HbButton>
      <p class="br-hint">{{ capture.canBuildDetail }}</p>
      <ProgressBar v-if="capture.busy" :value="capture.progress" :label="`${capture.phase} progress`" />
    </div>
  </HbPanel>
</template>
