<script setup lang="ts">
import { ref } from 'vue'
import { HbKbd, HbPanel, useToast } from '@virgilvox/hackbuild-ui'
import BadgeCanvas from '@/components/badge/BadgeCanvas.vue'
import HoloProof from '@/components/badge/HoloProof.vue'
import { isImageFile } from '@/lib/image'
import { useArtworkStore } from '@/stores/artwork'
import { useBadgeStore } from '@/stores/badge'

const badge = useBadgeStore()
const artwork = useArtworkStore()
const { toast } = useToast()

const fileInput = ref<HTMLInputElement | null>(null)

async function accept(files: File[]): Promise<void> {
  const file = files.find(isImageFile)
  if (!file) {
    toast('that was not an image')
    return
  }
  try {
    await artwork.setFromBlob(file, file.name, 'file')
    badge.resetPlacement()
  } catch (error) {
    toast(error instanceof Error ? error.message : 'could not load that file')
  }
}

function pick(): void {
  fileInput.value?.click()
}

function onChange(event: Event): void {
  const target = event.target as HTMLInputElement
  void accept(Array.from(target.files ?? []))
  target.value = ''
}
</script>

<template>
  <HbPanel heading="badge" head="instrument" class="br-fill">
    <div class="br-body">
      <div class="hb-stage br-proof">
        <BadgeCanvas
          v-if="!badge.proof.holo"
          :show-guides="badge.proof.guides"
          @pick="pick"
          @files="accept"
        />
        <HoloProof
          v-else
          :finish="badge.proof.finish"
          :strength="badge.proof.strength"
          :auto="badge.proof.auto"
        />
      </div>
      <p v-if="!badge.proof.holo" class="br-hint">
        drag to pan, <HbKbd>scroll</HbKbd> to zoom. focus the badge and the arrow keys pan,
        <HbKbd>+</HbKbd> and <HbKbd>-</HbKbd> zoom.
      </p>
      <input ref="fileInput" type="file" accept="image/*" hidden @change="onChange" />
    </div>
  </HbPanel>
</template>
