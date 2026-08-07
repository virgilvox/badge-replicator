<script setup lang="ts">
import { computed } from 'vue'
import { HbField, HbPanel, HbSeg, HbSlider, HbSwitch } from '@virgilvox/hackbuild-ui'
import { useBadgeStore } from '@/stores/badge'
import type { HoloFinish } from '@/stores/badge'

const badge = useBadgeStore()

const finish = computed({
  get: () => badge.proof.finish,
  set: (value: string | number) => {
    badge.proof.finish = value as HoloFinish
  },
})

const strength = computed({
  get: () => Math.round(badge.proof.strength * 100),
  set: (value: number) => {
    badge.proof.strength = value / 100
  },
})
</script>

<template>
  <HbPanel heading="proof" head="instrument">
    <div class="br-body">
      <div class="br-spread">
        <span class="hb-label">cut and safe guides</span>
        <HbSwitch v-model="badge.proof.guides" label="show cut and safe guides" />
      </div>
      <div class="br-spread">
        <span class="hb-label">holographic film</span>
        <HbSwitch v-model="badge.proof.holo" label="preview holographic film" />
      </div>

      <template v-if="badge.proof.holo">
        <HbField label="finish">
          <HbSeg
            v-model="finish"
            :options="[
              { value: 'rainbow', label: 'rainbow' },
              { value: 'linear', label: 'linear' },
              { value: 'scatter', label: 'scatter' },
            ]"
          />
        </HbField>
        <HbSlider v-model="strength" label="intensity" :min="0" :max="100" unit="%" />
        <div class="br-spread">
          <span class="hb-label">auto tilt</span>
          <HbSwitch v-model="badge.proof.auto" label="auto tilt" />
        </div>
        <p class="br-hint">
          screen proof only. the film is a physical overlay you apply after printing, none of
          it is baked into the export.
        </p>
      </template>
    </div>
  </HbPanel>
</template>
