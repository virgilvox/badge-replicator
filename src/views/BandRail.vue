<script setup lang="ts">
import BandExportPanel from '@/components/band/BandExportPanel.vue'
import BandSizePanel from '@/components/band/BandSizePanel.vue'
import LayersPanel from '@/components/band/LayersPanel.vue'
import PlacementPanel from '@/components/band/PlacementPanel.vue'
</script>

<template>
  <BandSizePanel />
  <LayersPanel />
  <PlacementPanel />
  <BandExportPanel />
</template>
