<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { HbButton, HbCallout, HbPanel, HbSelect, HbSwitch } from '@virgilvox/hackbuild-ui'
import { useBandStore } from '@/stores/band'
import { useLibraryStore } from '@/stores/library'

const band = useBandStore()
const library = useLibraryStore()

const addOptions = computed(() => [
  { value: '', label: library.count ? 'add a piece' : 'library is empty' },
  ...library.pieces.map((piece) => ({ value: piece.id, label: piece.name })),
])

const pick = computed({
  get: () => '',
  set: (value: string | number) => {
    if (value) band.addLayer(String(value))
  },
})

/** Top of the list is the top of the stack, so the list is drawn reversed. */
const stacked = computed(() => [...band.layers].reverse())
</script>

<template>
  <HbPanel heading="layers" head="instrument">
    <div class="br-body">
      <HbSelect v-model="pick" :options="addOptions" :disabled="!library.count" />

      <HbCallout v-if="band.orphanCount > 0" variant="warn">
        {{ band.orphanCount }} layer(s) point at art that is no longer in the library. the
        library is cleared when the tab closes. extract the piece again and it comes back.
      </HbCallout>

      <p v-if="!band.layers.length" class="br-hint">
        nothing placed yet. drop an image straight onto the band to patch a spot, or
        <RouterLink class="hb-link" to="/extract">pull art out of a photo</RouterLink>
        and place it from here.
      </p>

      <ul v-else class="br-layers">
        <li
          v-for="layer in stacked"
          :key="layer.id"
          class="br-layer"
          :class="{ 'is-selected': layer.id === band.selectedId }"
        >
          <button
            type="button"
            class="br-layer-name"
            :aria-current="layer.id === band.selectedId"
            @click="band.selectedId = layer.id"
          >
            {{ layer.label }}
          </button>
          <HbSwitch
            :model-value="layer.visible"
            :label="`show ${layer.label}`"
            @update:model-value="band.update(layer.id, { visible: $event })"
          />
          <div class="br-row br-row-tight">
            <HbButton
              variant="secondary"
              size="sm"
              :disabled="layer.id === band.layers.at(-1)?.id"
              @click="band.reorder(layer.id, 1)"
            >
              up
            </HbButton>
            <HbButton
              variant="secondary"
              size="sm"
              :disabled="layer.id === band.layers[0]?.id"
              @click="band.reorder(layer.id, -1)"
            >
              down
            </HbButton>
            <HbButton variant="secondary" size="sm" @click="band.duplicate(layer.id)">
              copy
            </HbButton>
            <HbButton variant="ghost" size="sm" @click="band.remove(layer.id)">drop</HbButton>
          </div>
        </li>
      </ul>

      <HbButton
        v-if="band.layers.length"
        variant="ghost"
        size="sm"
        @click="band.clearLayers()"
      >
        clear every layer
      </HbButton>
    </div>
  </HbPanel>
</template>
