<script setup lang="ts">
import { computed } from 'vue'
import { HbCheckbox, HbField, HbPanel, HbSlider } from '@virgilvox/hackbuild-ui'
import { maxRadius } from '@/lib/geometry'
import { formatLength } from '@/lib/units'
import { useBadgeStore } from '@/stores/badge'
import { useSettingsStore } from '@/stores/settings'

const badge = useBadgeStore()
const settings = useSettingsStore()

/** Sliders work in thousandths of an inch, which keeps them unit agnostic. */
const MIL = 1000

const readout = (value: number) => formatLength(value / MIL, settings.unit)

const radius = computed({
  get: () => Math.round(badge.spec.radius * MIL),
  set: (value: number) => {
    badge.spec.radius = value / MIL
  },
})

const bleed = computed({
  get: () => Math.round(badge.spec.bleed * MIL),
  set: (value: number) => {
    badge.spec.bleed = value / MIL
  },
})

const safeArea = computed({
  get: () => Math.round(badge.spec.safeArea * MIL),
  set: (value: number) => {
    badge.spec.safeArea = value / MIL
  },
})

const radiusCeiling = computed(() => Math.round(maxRadius(badge.spec) * MIL))
</script>

<template>
  <HbPanel heading="shape" head="instrument">
    <div class="br-body">
      <HbSlider
        v-model="radius"
        label="corner radius"
        :min="0"
        :max="radiusCeiling"
        :step="5"
        :format="readout"
      />
      <HbSlider
        v-model="bleed"
        label="bleed"
        :min="0"
        :max="250"
        :step="5"
        :format="readout"
      />
      <HbSlider
        v-model="safeArea"
        label="safe area"
        :min="0"
        :max="500"
        :step="5"
        :format="readout"
      />
      <HbField label="background" hint="shows wherever the artwork does not reach">
        <div class="br-row">
          <input
            v-model="badge.spec.background"
            type="color"
            class="br-swatch"
            aria-label="background color"
          />
          <span class="hb-readout">{{ badge.spec.background }}</span>
        </div>
      </HbField>
      <HbCheckbox v-model="badge.spec.keyline">bake a thin edge keyline</HbCheckbox>
      <p class="br-hint">
        bleed extends the artwork past the cut line so a trimmer that drifts never leaves a
        white edge. the safe area is a preview guide, it is never exported.
      </p>
    </div>
  </HbPanel>
</template>
