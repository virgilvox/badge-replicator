<script setup lang="ts">
import { computed, ref } from 'vue'
import { HbButton, HbField, HbKv, HbPanel, HbSelect, HbSwitch, useToast } from '@virgilvox/hackbuild-ui'
import { renderBandToCanvas } from '@/lib/band'
import { downloadCanvas } from '@/lib/image'
import { DPI_CHOICES } from '@/lib/presets'
import { formatNumber } from '@/lib/units'
import { useBandStore } from '@/stores/band'

const band = useBandStore()
const { toast } = useToast()

const busy = ref(false)
const dpiOptions = DPI_CHOICES.map((value) => ({ value, label: `${value} dpi` }))

const dpi = computed({
  get: () => band.spec.dpi,
  set: (value: string | number) => {
    band.spec.dpi = Number(value)
  },
})

const filename = computed(() => {
  const size = `${formatNumber(band.spec.length)}x${formatNumber(band.spec.thickness)}in`
  const art = band.proof.material ? '' : '-art-only'
  return `band_${size}_${band.spec.dpi}dpi${art}.png`
})

async function exportPng(): Promise<void> {
  busy.value = true
  try {
    const canvas = renderBandToCanvas(band.spec, band.spec.dpi, {
      layers: band.resolved,
      artOnly: !band.proof.material,
    })
    await downloadCanvas(canvas, filename.value)
    toast('png saved')
  } catch (error) {
    toast(error instanceof Error ? error.message : 'export failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <HbPanel heading="proof and export" head="instrument">
    <div class="br-body">
      <div class="br-spread">
        <span class="hb-label">cut and safe guides</span>
        <HbSwitch v-model="band.proof.guides" label="show cut and safe guides" />
      </div>
      <div class="br-spread">
        <span class="hb-label">paint the band material</span>
        <HbSwitch v-model="band.proof.material" label="paint the band material" />
      </div>
      <p class="br-hint">
        turn the material off to export the art alone on transparency, for printing onto
        stock that is already the right color.
      </p>

      <HbField label="resolution">
        <HbSelect v-model="dpi" :options="dpiOptions" />
      </HbField>

      <div class="br-readouts">
        <HbKv label="output" :value="`${band.output.width} x ${band.output.height} px`" />
        <HbKv label="layers" :value="band.resolved.length" />
        <HbKv label="file" :value="filename" />
      </div>

      <HbButton variant="danger" block :loading="busy" @click="exportPng">download png</HbButton>
    </div>
  </HbPanel>
</template>
