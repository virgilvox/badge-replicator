<script setup lang="ts">
import { computed } from 'vue'
import { HbButton, HbCheckbox, HbField, HbPanel, HbSeg, HbSlider } from '@virgilvox/hackbuild-ui'
import { fromHex, toHex } from '@/lib/knockout'
import { useExtractStore } from '@/stores/extract'
import type { KnockoutMode } from '@/lib/types'

const extract = useExtractStore()

const mode = computed({
  get: () => extract.knockout.mode,
  set: (value: string | number) => {
    extract.knockout.mode = value as KnockoutMode
    extract.refine()
  },
})

const keyHex = computed({
  get: () => toHex(extract.knockout.key),
  set: (value: string) => {
    extract.knockout.key = fromHex(value)
    extract.refine()
  },
})

const tolerance = computed({
  get: () => extract.knockout.tolerance,
  set: (value: number) => {
    extract.knockout.tolerance = value
    extract.refine()
  },
})

const softness = computed({
  get: () => extract.knockout.softness,
  set: (value: number) => {
    extract.knockout.softness = value
    extract.refine()
  },
})

const trim = computed({
  get: () => extract.knockout.trim,
  set: (value: boolean) => {
    extract.knockout.trim = value
    extract.refine()
  },
})

const modeHint = computed(() => {
  switch (extract.knockout.mode) {
    case 'edges':
      return 'cuts only background touching the frame edge. keeps a plate colored shape that sits inside the art.'
    case 'none':
      return 'keeps whatever alpha the model returned. use it when the result already has real transparency.'
    default:
      return 'cuts every pixel near the key color, wherever it is. the default, matched to the magenta plate.'
  }
})
</script>

<template>
  <HbPanel heading="knock out" head="instrument">
    <div class="br-body">
      <HbField label="mode" :hint="modeHint">
        <HbSeg
          v-model="mode"
          :options="[
            { value: 'key', label: 'key color' },
            { value: 'edges', label: 'edges' },
            { value: 'none', label: 'none' },
          ]"
        />
      </HbField>

      <template v-if="extract.knockout.mode !== 'none'">
        <HbField label="key color" hint="click the returned image to pick it off the plate">
          <div class="br-row">
            <input v-model="keyHex" type="color" class="br-swatch" aria-label="key color" />
            <span class="hb-readout br-grow">{{ keyHex }}</span>
            <HbButton
              variant="secondary"
              size="sm"
              :disabled="!extract.raw"
              @click="extract.autoKey()"
            >
              auto
            </HbButton>
          </div>
        </HbField>

        <HbSlider v-model="tolerance" label="tolerance" :min="0" :max="200" :step="1" />
        <HbSlider v-model="softness" label="edge softness" :min="0" :max="120" :step="1" />
        <HbCheckbox v-model="trim">crop to what is left</HbCheckbox>
      </template>

      <div class="br-row">
        <HbButton
          size="sm"
          :disabled="!extract.hasResult"
          @click="extract.addToLibrary()"
        >
          add to library
        </HbButton>
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="!extract.hasResult"
          @click="extract.downloadResult()"
        >
          download png
        </HbButton>
      </div>
      <p class="br-hint">
        the download is a transparent png. it does not have to go on a band, and nothing
        here changes the returned image, so you can re-cut it as many times as you like.
      </p>
    </div>
  </HbPanel>
</template>
