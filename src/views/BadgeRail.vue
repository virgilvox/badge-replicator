<script setup lang="ts">
import { useToast } from '@virgilvox/hackbuild-ui'
import ArtworkPanel from '@/components/badge/ArtworkPanel.vue'
import ExportPanel from '@/components/badge/ExportPanel.vue'
import ProofPanel from '@/components/badge/ProofPanel.vue'
import ShapePanel from '@/components/badge/ShapePanel.vue'
import SizePanel from '@/components/badge/SizePanel.vue'
import SlotPanel from '@/components/badge/SlotPanel.vue'
import { isImageFile } from '@/lib/image'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

const artwork = useArtworkStore()
const badge = useBadgeStore()
const { toast } = useToast()

async function accept(files: File[]): Promise<void> {
  const file = files.find(isImageFile)
  if (!file) return
  try {
    await artwork.setFromBlob(file, file.name, 'file')
    badge.resetPlacement()
  } catch (error) {
    toast(error instanceof Error ? error.message : 'could not load that file')
  }
}
</script>

<template>
  <ArtworkPanel @files="accept" />
  <SizePanel />
  <ShapePanel />
  <SlotPanel />
  <ProofPanel />
  <ExportPanel />
</template>
