<script setup lang="ts">
import { useRouter } from 'vue-router'
import { HbButton, HbEmptyState, HbPanel, useToast } from '@virgilvox/hackbuild-ui'
import { useArtworkStore } from '@/stores/artwork'
import { useBandStore } from '@/stores/band'
import { useLibraryStore } from '@/stores/library'

const library = useLibraryStore()
const band = useBandStore()
const artwork = useArtworkStore()
const router = useRouter()
const { toast } = useToast()

function toBand(id: string): void {
  if (band.addLayer(id)) {
    toast('placed on the band')
    void router.push('/band')
  }
}

async function toBadge(id: string): Promise<void> {
  const piece = library.pieces.find((entry) => entry.id === id)
  if (!piece) return
  const response = await fetch(piece.url)
  await artwork.setFromBlob(await response.blob(), piece.name, 'file')
  toast('sent to the badge')
  void router.push('/badge')
}
</script>

<template>
  <HbPanel heading="art library" head="instrument">
    <div class="br-body">
      <HbEmptyState v-if="!library.count" title="nothing extracted yet">
        pieces you pull out land here. run the extraction once per piece, then place them on
        the band in any order.
      </HbEmptyState>

      <div v-else class="br-library">
        <figure v-for="piece in library.pieces" :key="piece.id" class="br-art">
          <div class="br-art-plate br-checker">
            <img :src="piece.url" :alt="piece.name" />
          </div>
          <figcaption>
            <span class="br-art-name">{{ piece.name }}</span>
            <span class="hb-readout">{{ piece.width }} x {{ piece.height }}</span>
          </figcaption>
          <div class="br-row br-row-tight">
            <HbButton size="sm" @click="toBand(piece.id)">to band</HbButton>
            <HbButton variant="secondary" size="sm" @click="toBadge(piece.id)">to badge</HbButton>
            <HbButton variant="secondary" size="sm" @click="library.download(piece.id)">
              png
            </HbButton>
            <HbButton variant="ghost" size="sm" @click="library.remove(piece.id)">drop</HbButton>
          </div>
        </figure>
      </div>

      <div v-if="library.count" class="br-row">
        <HbButton variant="ghost" size="sm" @click="library.clear()">clear the library</HbButton>
      </div>
    </div>
  </HbPanel>
</template>
