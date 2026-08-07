<script setup lang="ts">
import { computed } from 'vue'
import { HbField, HbPanel, HbSeg, HbSlider, HbSwitch } from '@virgilvox/hackbuild-ui'
import { formatLength } from '@/lib/units'
import { useBadgeStore } from '@/stores/badge'
import { useSettingsStore } from '@/stores/settings'

const badge = useBadgeStore()
const settings = useSettingsStore()

const MIL = 1000
const readout = (value: number) => formatLength(value / MIL, settings.unit)

const count = computed({
  get: () => badge.spec.slot.count,
  set: (value: string | number) => {
    badge.spec.slot.count = Number(value) === 2 ? 2 : 1
  },
})

function slider(key: 'width' | 'height' | 'top' | 'radius' | 'gap') {
  return computed({
    get: () => Math.round(badge.spec.slot[key] * MIL),
    set: (value: number) => {
      badge.spec.slot[key] = value / MIL
    },
  })
}

const width = slider('width')
const height = slider('height')
const top = slider('top')
const radius = slider('radius')
const gap = slider('gap')

const widthCeiling = computed(() =>
  Math.round(((badge.spec.width * 0.94 - (badge.spec.slot.count === 2 ? badge.spec.slot.gap : 0)) /
    badge.spec.slot.count) * MIL),
)
const gapCeiling = computed(() => Math.round(badge.spec.width * 0.5 * MIL))
const topCeiling = computed(() =>
  Math.round((badge.spec.height - badge.spec.slot.height) * MIL),
)
const radiusCeiling = computed(() => Math.round((badge.spec.slot.height / 2) * MIL))
</script>

<template>
  <HbPanel heading="clip slot" head="instrument">
    <div class="br-body">
      <div class="br-spread">
        <span class="hb-label">punch the slot</span>
        <HbSwitch v-model="badge.spec.slot.enabled" label="punch the clip slot" />
      </div>

      <template v-if="badge.spec.slot.enabled">
        <HbField label="how many" hint="two slots sit as a centered pair, for a twin clip">
          <HbSeg
            v-model="count"
            :options="[
              { value: 1, label: 'one' },
              { value: 2, label: 'two' },
            ]"
          />
        </HbField>

        <HbSlider
          v-if="badge.spec.slot.count === 2"
          v-model="gap"
          label="gap between"
          :min="0"
          :max="gapCeiling"
          :step="25"
          :format="readout"
        />

        <HbSlider
          v-model="width"
          :label="badge.spec.slot.count === 2 ? 'each slot width' : 'slot width'"
          :min="250"
          :max="widthCeiling"
          :step="25"
          :format="readout"
        />
        <HbSlider
          v-model="height"
          label="slot height"
          :min="60"
          :max="400"
          :step="5"
          :format="readout"
        />
        <HbSlider
          v-model="top"
          label="top inset"
          :min="20"
          :max="topCeiling"
          :step="5"
          :format="readout"
        />
        <HbSlider
          v-model="radius"
          label="slot radius"
          :min="0"
          :max="radiusCeiling"
          :step="5"
          :format="readout"
        />
        <p class="br-hint">the slot is punched out of the export, it is not drawn on top.</p>
      </template>
    </div>
  </HbPanel>
</template>
