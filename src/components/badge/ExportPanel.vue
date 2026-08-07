<script setup lang="ts">
import { computed, ref } from 'vue'
import { HbButton, HbField, HbKv, HbPanel, HbSelect, useToast } from '@virgilvox/hackbuild-ui'
import { renderToCanvas } from '@/lib/badge-render'
import { downloadCanvas } from '@/lib/image'
import { DPI_CHOICES } from '@/lib/presets'
import { formatNumber } from '@/lib/units'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

const badge = useBadgeStore()
const artwork = useArtworkStore()
const { toast } = useToast()

const busy = ref(false)

const dpiOptions = DPI_CHOICES.map((value) => ({ value, label: `${value} dpi` }))

const dpi = computed({
  get: () => badge.spec.dpi,
  set: (value: string | number) => {
    badge.spec.dpi = Number(value)
  },
})

const filename = computed(() => {
  const size = `${formatNumber(badge.spec.width)}x${formatNumber(badge.spec.height)}in`
  const bleed = badge.spec.bleed > 0 ? '-bleed' : ''
  const template = artwork.hasArtwork ? '' : '-template'
  return `badge_${size}_${badge.spec.dpi}dpi${bleed}${template}.png`
})

const megapixels = computed(() => (badge.output.width * badge.output.height) / 1_000_000)

async function exportPng(): Promise<void> {
  busy.value = true
  try {
    const canvas = renderToCanvas(badge.spec, badge.spec.dpi, {
      artwork: artwork.image,
      placement: badge.placement,
    })
    await downloadCanvas(canvas, filename.value)
    toast(artwork.hasArtwork ? 'png saved' : 'blank template saved')
  } catch (error) {
    toast(error instanceof Error ? error.message : 'export failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <HbPanel heading="export" head="instrument">
    <div class="br-body">
      <HbField label="resolution">
        <HbSelect v-model="dpi" :options="dpiOptions" />
      </HbField>

      <div class="br-readouts">
        <HbKv label="output" :value="`${badge.output.width} x ${badge.output.height} px`" />
        <HbKv label="megapixels" :value="megapixels.toFixed(1)" />
        <HbKv label="file" :value="filename" />
      </div>

      <HbButton variant="danger" block :loading="busy" @click="exportPng">
        download png
      </HbButton>
      <p class="br-hint">
        transparent corners and a punched slot. guides are never exported. with no artwork
        loaded you get a blank template at the same size.
      </p>
    </div>
  </HbPanel>
</template>
