<script setup lang="ts">
import { computed } from 'vue'
import { HbCheckbox, HbField, HbPanel, HbSeg, HbSelect, HbSlider } from '@virgilvox/hackbuild-ui'
import NumberField from '@/components/common/NumberField.vue'
import { BAND_LIMITS } from '@/lib/presets'
import { formatLength, fromInches, stepFor, toInches } from '@/lib/units'
import { useBandStore } from '@/stores/band'
import { useSettingsStore } from '@/stores/settings'
import type { Unit } from '@/lib/types'

const band = useBandStore()
const settings = useSettingsStore()

const MIL = 1000
const readout = (value: number) => formatLength(value / MIL, settings.unit)

const unit = computed({
  get: () => settings.unit,
  set: (value: string | number) => {
    settings.unit = value as Unit
  },
})

const length = computed({
  get: () => fromInches(band.spec.length, settings.unit),
  set: (value: number) => band.setSize(toInches(value, settings.unit), band.spec.thickness),
})

const thickness = computed({
  get: () => fromInches(band.spec.thickness, settings.unit),
  set: (value: number) => band.setSize(band.spec.length, toInches(value, settings.unit)),
})

const radius = computed({
  get: () => Math.round(band.spec.radius * MIL),
  set: (value: number) => {
    band.spec.radius = value / MIL
  },
})

const safeArea = computed({
  get: () => Math.round(band.spec.safeArea * MIL),
  set: (value: number) => {
    band.spec.safeArea = value / MIL
  },
})

const presetOptions = computed(() => [
  { value: '', label: band.activePreset ? 'presets' : 'custom size' },
  ...band.presets.map((preset) => ({
    value: preset.id,
    label: `${preset.label}  ${preset.width} x ${preset.height} in`,
  })),
])

const selectedPreset = computed({
  get: () => band.activePreset?.id ?? '',
  set: (value: string | number) => {
    if (value) band.applyPreset(String(value))
  },
})

const radiusCeiling = computed(() => Math.round((band.spec.thickness / 2) * MIL))
const safeCeiling = computed(() => Math.round((band.spec.thickness / 3) * MIL))
</script>

<template>
  <HbPanel heading="band" head="instrument">
    <div class="br-body">
      <HbField label="units">
        <HbSeg
          v-model="unit"
          :options="[
            { value: 'in', label: 'inches' },
            { value: 'mm', label: 'mm' },
          ]"
        />
      </HbField>

      <HbField label="preset">
        <HbSelect v-model="selectedPreset" :options="presetOptions" />
      </HbField>

      <div class="br-size-fields">
        <NumberField
          v-model="length"
          label="length"
          :min="fromInches(BAND_LIMITS.minLength, settings.unit)"
          :max="fromInches(BAND_LIMITS.maxLength, settings.unit)"
          :step="stepFor(settings.unit)"
        />
        <span class="br-times" aria-hidden="true">x</span>
        <NumberField
          v-model="thickness"
          label="thickness"
          :min="fromInches(BAND_LIMITS.minThickness, settings.unit)"
          :max="fromInches(BAND_LIMITS.maxThickness, settings.unit)"
          :step="stepFor(settings.unit)"
        />
      </div>
      <p class="br-hint">
        thickness is the height of the strip. length is end to end before any overlap for
        the fastening.
      </p>

      <HbField label="band color" hint="what the material is, under the art">
        <div class="br-row">
          <input
            v-model="band.spec.color"
            type="color"
            class="br-swatch"
            aria-label="band color"
          />
          <span class="hb-readout">{{ band.spec.color }}</span>
        </div>
      </HbField>

      <HbSlider
        v-model="radius"
        label="end radius"
        :min="0"
        :max="radiusCeiling"
        :step="5"
        :format="readout"
      />
      <HbSlider
        v-model="safeArea"
        label="safe area"
        :min="0"
        :max="safeCeiling"
        :step="5"
        :format="readout"
      />
      <HbCheckbox v-model="band.spec.keyline">bake a thin edge keyline</HbCheckbox>
    </div>
  </HbPanel>
</template>
