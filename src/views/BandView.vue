<script setup lang="ts">
import { HbKbd, HbPanel, useToast } from '@virgilvox/hackbuild-ui'
import BandCanvas from '@/components/band/BandCanvas.vue'
import { isImageFile } from '@/lib/image'
import { useBandStore } from '@/stores/band'
import { useLibraryStore } from '@/stores/library'
import type { Point } from '@/lib/types'

const band = useBandStore()
const library = useLibraryStore()
const { toast } = useToast()

/**
 * Art dropped on the band lands where it was dropped, as its own layer. This
 * is the patch path: drop a piece over the spot that needs fixing and move it
 * into place.
 */
async function accept(files: File[], at: Point): Promise<void> {
  const images = files.filter(isImageFile)
  if (!images.length) {
    toast('that was not an image')
    return
  }
  for (const [index, file] of images.entries()) {
    try {
      const piece = await library.add(file, file.name, 'file')
      band.addLayer(piece.id, { x: at.x + index * 0.15, y: at.y })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'could not load that file')
    }
  }
  toast(images.length === 1 ? 'placed where you dropped it' : `placed ${images.length} pieces`)
}
</script>

<template>
  <HbPanel heading="band" head="instrument" class="br-fill">
    <div class="br-body">
      <div class="hb-stage br-proof">
        <BandCanvas @drop="accept" />
      </div>
      <p class="br-hint">
        drop art anywhere on the band to patch that spot. click a piece to select it, drag to
        move, drag the green corner to size. <HbKbd>arrows</HbKbd> nudge,
        <HbKbd>shift</HbKbd> takes a bigger step, <HbKbd>delete</HbKbd> removes.
      </p>
    </div>
  </HbPanel>
</template>
