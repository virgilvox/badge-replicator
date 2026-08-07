<script setup lang="ts">
import { computed } from 'vue'
import { HbButton, HbCheckbox, HbEmptyState, HbKv, HbPanel, HbSlider } from '@virgilvox/hackbuild-ui'
import NumberField from '@/components/common/NumberField.vue'
import { layerSize } from '@/lib/band'
import { formatLength, fromInches, stepFor, toInches } from '@/lib/units'
import { useBandStore } from '@/stores/band'
import { useSettingsStore } from '@/stores/settings'
import type { ArtLayer } from '@/lib/types'

const band = useBandStore()
const settings = useSettingsStore()

const MIL = 1000

/** A number field in the user's display units, writing inches to the layer. */
function inchField(key: 'x' | 'y' | 'width') {
  return computed({
    get: () => fromInches(band.selected?.[key] ?? 0, settings.unit),
    set: (value: number) => {
      if (band.selectedId) band.update(band.selectedId, { [key]: toInches(value, settings.unit) })
    },
  })
}

function patch(values: Partial<ArtLayer>): void {
  if (band.selectedId) band.update(band.selectedId, values)
}

const x = inchField('x')
const y = inchField('y')
const width = inchField('width')

const rotation = computed({
  get: () => band.selected?.rotation ?? 0,
  set: (value: number) => patch({ rotation: value }),
})

const opacity = computed({
  get: () => Math.round((band.selected?.opacity ?? 1) * 100),
  set: (value: number) => patch({ opacity: value / 100 }),
})

const repeat = computed({
  get: () => band.selected?.repeat ?? 1,
  set: (value: number) => patch({ repeat: Math.round(value) }),
})

const repeatGap = computed({
  get: () => Math.round((band.selected?.repeatGap ?? 0) * MIL),
  set: (value: number) => patch({ repeatGap: value / MIL }),
})

const drawnSize = computed(() => {
  const entry = band.selectedResolved
  if (!entry) return 'none'
  const size = layerSize(entry.layer, entry.art)
  return `${formatLength(size.width, settings.unit)} x ${formatLength(size.height, settings.unit)}`
})

const gapReadout = (value: number) => formatLength(value / MIL, settings.unit)
</script>

<template>
  <HbPanel heading="placement" head="instrument">
    <div class="br-body">
      <HbEmptyState v-if="!band.selected" title="nothing selected">
        click a piece on the band to move, size, turn, or repeat it.
      </HbEmptyState>

      <template v-else>
        <div class="br-readouts">
          <HbKv label="layer" :value="band.selected.label" />
          <HbKv label="drawn at" :value="drawnSize" />
        </div>

        <div class="br-size-fields">
          <NumberField v-model="x" label="center across" :step="stepFor(settings.unit)" />
          <span class="br-times" aria-hidden="true">,</span>
          <NumberField v-model="y" label="center down" :step="stepFor(settings.unit)" />
        </div>

        <NumberField
          v-model="width"
          label="width"
          :min="fromInches(0.05, settings.unit)"
          :step="stepFor(settings.unit)"
          hint="height follows the art"
        />

        <HbSlider v-model="rotation" label="rotation" :min="-180" :max="180" unit="deg" />
        <HbSlider v-model="opacity" label="opacity" :min="0" :max="100" unit="%" />

        <HbCheckbox
          :model-value="band.selected.flipX"
          @update:model-value="patch({ flipX: $event })"
        >
          mirror left to right
        </HbCheckbox>

        <HbSlider v-model="repeat" label="copies along the band" :min="1" :max="40" :step="1" />
        <HbSlider
          v-if="repeat > 1"
          v-model="repeatGap"
          label="gap between copies"
          :min="0"
          :max="2000"
          :step="10"
          :format="gapReadout"
        />

        <div class="br-row">
          <HbButton variant="secondary" size="sm" @click="band.center(band.selectedId!, 'both')">
            center
          </HbButton>
          <HbButton variant="secondary" size="sm" @click="band.center(band.selectedId!, 'y')">
            center down
          </HbButton>
          <HbButton variant="secondary" size="sm" @click="band.fitThickness(band.selectedId!)">
            fit thickness
          </HbButton>
          <HbButton variant="secondary" size="sm" @click="band.tile(band.selectedId!)">
            tile to the end
          </HbButton>
        </div>

        <p class="br-hint">
          on the band: drag to move, drag the green corner to size, arrow keys nudge, shift
          for a bigger step, delete removes.
        </p>
      </template>
    </div>
  </HbPanel>
</template>
