<script setup lang="ts">
import { computed, ref } from 'vue'
import { HbButton, HbField, HbInput, HbPanel, HbSeg, HbSelect } from '@virgilvox/hackbuild-ui'
import NumberField from '@/components/common/NumberField.vue'
import { SIZE_LIMITS } from '@/lib/presets'
import { fromInches, stepFor, toInches } from '@/lib/units'
import { useBadgeStore } from '@/stores/badge'
import { useSettingsStore } from '@/stores/settings'
import type { Unit } from '@/lib/types'

const badge = useBadgeStore()
const settings = useSettingsStore()

const newPresetName = ref('')
const showSave = ref(false)

const unit = computed({
  get: () => settings.unit,
  set: (value: string | number) => {
    settings.unit = value as Unit
  },
})

const step = computed(() => stepFor(settings.unit))
const bounds = computed(() => ({
  min: fromInches(SIZE_LIMITS.min, settings.unit),
  max: fromInches(SIZE_LIMITS.max, settings.unit),
}))

const width = computed({
  get: () => fromInches(badge.spec.width, settings.unit),
  set: (value: number) => badge.setSize(toInches(value, settings.unit), badge.spec.height),
})

const height = computed({
  get: () => fromInches(badge.spec.height, settings.unit),
  set: (value: number) => badge.setSize(badge.spec.width, toInches(value, settings.unit)),
})

const presetOptions = computed(() => [
  { value: '', label: badge.activePreset ? 'presets' : 'custom size' },
  ...badge.presets.map((preset) => ({
    value: preset.id,
    label: `${preset.label}  ${preset.width} x ${preset.height} in`,
  })),
])

const selectedPreset = computed({
  get: () => badge.activePreset?.id ?? '',
  set: (value: string | number) => {
    if (value) badge.applyPreset(String(value))
  },
})

function save(): void {
  badge.savePreset(newPresetName.value)
  newPresetName.value = ''
  showSave.value = false
}
</script>

<template>
  <HbPanel heading="size" head="instrument">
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
        <div class="br-preset-row">
          <HbSelect v-model="selectedPreset" :options="presetOptions" />
          <HbButton
            variant="secondary"
            size="sm"
            :disabled="!badge.activePreset?.custom"
            @click="badge.removePreset(badge.activePreset!.id)"
          >
            drop
          </HbButton>
        </div>
      </HbField>

      <div class="br-size-fields">
        <NumberField
          v-model="width"
          label="width"
          :min="bounds.min"
          :max="bounds.max"
          :step="step"
        />
        <span class="br-times" aria-hidden="true">x</span>
        <NumberField
          v-model="height"
          label="height"
          :min="bounds.min"
          :max="bounds.max"
          :step="step"
        />
      </div>

      <div class="br-row">
        <HbButton variant="secondary" size="sm" @click="badge.swapSides()">swap sides</HbButton>
        <HbButton variant="secondary" size="sm" @click="showSave = !showSave">
          save as preset
        </HbButton>
      </div>

      <div v-if="showSave" class="br-row">
        <HbInput
          v-model="newPresetName"
          class="br-grow"
          placeholder="preset name"
          aria-label="preset name"
          @keydown.enter="save"
        />
        <HbButton size="sm" @click="save">keep</HbButton>
      </div>
    </div>
  </HbPanel>
</template>
