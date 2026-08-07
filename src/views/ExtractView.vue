<script setup lang="ts">
import { HbButton, HbConsole, HbKv, HbPanel, useToast } from '@virgilvox/hackbuild-ui'
import DropTarget from '@/components/common/DropTarget.vue'
import CropEditor from '@/components/extract/CropEditor.vue'
import LibraryPanel from '@/components/extract/LibraryPanel.vue'
import TransparentView from '@/components/extract/TransparentView.vue'
import { useExtractStore } from '@/stores/extract'

const extract = useExtractStore()
const { toast } = useToast()

async function accept(files: File[]): Promise<void> {
  const file = files[0]
  if (!file) return
  try {
    await extract.setSource(file, file.name)
    extract.reset()
  } catch (error) {
    toast(error instanceof Error ? error.message : 'could not load that photo')
  }
}
</script>

<template>
  <HbPanel heading="photo" head="instrument">
    <div class="br-body">
      <DropTarget
        title="drop a wristband photo"
        hint="on a wrist, curved, angled, or partial. one piece at a time is fine"
        @files="accept"
      />
      <CropEditor
        :image="extract.source"
        :crop="extract.crop"
        @update:crop="extract.setCrop($event)"
      />
      <div class="br-row">
        <span class="hb-readout">{{ extract.cropLabel }}</span>
        <span class="hb-spacer br-grow" />
        <HbButton
          variant="secondary"
          size="sm"
          :disabled="!extract.crop"
          @click="extract.setCrop(null)"
        >
          clear the crop
        </HbButton>
        <HbButton
          variant="ghost"
          size="sm"
          :disabled="!extract.hasSource"
          @click="extract.clearSource()"
        >
          clear the photo
        </HbButton>
      </div>
      <p class="br-hint">
        drag a box around one piece of the art to send only that. run it again with a
        different box for the next piece.
      </p>
    </div>
  </HbPanel>

  <HbPanel heading="result" head="instrument">
    <div class="br-body">
      <div class="br-results">
        <div class="br-stack">
          <span class="hb-label">returned</span>
          <TransparentView
            :canvas="extract.raw"
            label="what the model returned"
            empty="the model result lands here"
            pickable
            @pick="(x: number, y: number) => extract.sampleAt(x, y)"
          />
          <p class="br-hint">click the plate to pick the key color</p>
        </div>
        <div class="br-stack">
          <span class="hb-label">cut out</span>
          <TransparentView
            :canvas="extract.processed"
            label="the art with the background cut out"
            empty="the transparent png lands here"
          />
          <div class="br-row">
            <HbButton size="sm" :disabled="!extract.hasResult" @click="extract.addToLibrary()">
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
        </div>
      </div>

      <div class="br-readouts">
        <HbKv label="source" :value="extract.sourceName || 'none'" />
        <HbKv
          label="cut out"
          :value="extract.processed ? `${extract.processed.width} x ${extract.processed.height}` : 'none'"
        />
      </div>

      <HbConsole :lines="extract.lines" height="130px" />
    </div>
  </HbPanel>

  <LibraryPanel />
</template>
