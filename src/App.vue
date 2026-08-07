<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import {
  HbAppShell,
  HbHeader,
  HbPill,
  HbStatusBar,
  HbTabs,
  HbToaster,
} from '@virgilvox/hackbuild-ui'
import { TABS } from '@/router'
import { formatLength } from '@/lib/units'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'
import { useBandStore } from '@/stores/band'
import { useCaptureStore } from '@/stores/capture'
import { useExtractStore } from '@/stores/extract'
import { useLibraryStore } from '@/stores/library'
import { useSettingsStore } from '@/stores/settings'

const route = useRoute()
const router = useRouter()
const badge = useBadgeStore()
const band = useBandStore()
const artwork = useArtworkStore()
const capture = useCaptureStore()
const extract = useExtractStore()
const library = useLibraryStore()
const settings = useSettingsStore()

const tab = computed({
  get: () => (route.name as string) ?? 'badge',
  set: (value: string | number) => {
    void router.push({ name: String(value) })
  },
})

/** The status strip follows the workspace you are in. */
const onBand = computed(() => route.name === 'band')

const size = computed(() =>
  onBand.value
    ? `${formatLength(band.spec.length, settings.unit)} x ${formatLength(band.spec.thickness, settings.unit)}`
    : `${formatLength(badge.spec.width, settings.unit)} x ${formatLength(badge.spec.height, settings.unit)}`,
)

const output = computed(() => (onBand.value ? band.output : badge.output))
const dpi = computed(() => (onBand.value ? band.spec.dpi : badge.spec.dpi))

const status = computed(() => {
  if (capture.busy) {
    return { state: 'live' as const, text: `compositing ${Math.round(capture.progress * 100)}%` }
  }
  if (extract.busy) return { state: 'live' as const, text: 'extracting' }
  if (onBand.value) {
    return band.resolved.length
      ? { state: 'ok' as const, text: `${band.resolved.length} placed` }
      : { state: 'none' as const, text: 'nothing placed' }
  }
  if (artwork.hasArtwork) return { state: 'ok' as const, text: 'artwork ready' }
  return { state: 'none' as const, text: 'no artwork' }
})
</script>

<template>
  <HbAppShell>
    <template #header>
      <HbHeader title="badge" accent=".replicator" tagline="flatten the foil, cut the badge">
        <span class="hb-spacer" style="margin-left: auto" />
        <HbPill :status="status.state">{{ status.text }}</HbPill>
      </HbHeader>
    </template>

    <template #tabs>
      <HbTabs v-model="tab" :tabs="TABS" />
    </template>

    <RouterView />

    <template #rail>
      <RouterView name="rail" />
    </template>

    <template #statusbar>
      <HbStatusBar>
        <span>cut <b>{{ size }}</b></span>
        <span>out <b>{{ output.width }} x {{ output.height }} px</b></span>
        <span>at <b>{{ dpi }} dpi</b></span>
        <span>shots <b>{{ capture.shots.length }}</b></span>
        <span>art <b>{{ library.count }}</b></span>
      </HbStatusBar>
    </template>
  </HbAppShell>
  <HbToaster />
</template>
