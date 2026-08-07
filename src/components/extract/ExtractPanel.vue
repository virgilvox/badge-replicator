<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { HbButton, HbCallout, HbField, HbInput, HbKv, HbPanel, HbTextarea } from '@virgilvox/hackbuild-ui'
import { DEFAULT_EXTRACT_PROMPT } from '@/services/gemini'
import { useExtractStore } from '@/stores/extract'
import { useSettingsStore } from '@/stores/settings'

const extract = useExtractStore()
const settings = useSettingsStore()

const canSend = computed(() => extract.hasSource && settings.hasKey && !extract.busy)
</script>

<template>
  <HbPanel heading="extract" head="instrument">
    <div class="br-body">
      <HbCallout v-if="!settings.hasKey" variant="warn">
        no api key stored.
        <RouterLink class="hb-link" to="/settings">add one in settings</RouterLink>
        , or knock the background out of a flat photo without the model.
      </HbCallout>

      <div class="br-readouts">
        <HbKv label="sending" :value="extract.cropLabel" />
      </div>

      <HbField
        label="pull this part only"
        hint="leave empty for the whole band. name one piece to pull it on its own, then run it again for the next"
      >
        <HbInput v-model="extract.focus" placeholder="the logo on the left" />
      </HbField>

      <HbButton block :disabled="!canSend" :loading="extract.busy" @click="extract.extract()">
        extract the art
      </HbButton>
      <HbButton v-if="extract.busy" variant="secondary" size="sm" block @click="extract.cancel()">
        cancel
      </HbButton>
      <HbButton
        variant="secondary"
        size="sm"
        block
        :disabled="!extract.hasSource"
        @click="extract.useSourceDirect()"
      >
        skip the model, cut this photo
      </HbButton>
      <p class="br-hint">
        the model flattens the curve and rebuilds what a finger or a fold hid, then puts the
        art on a flat magenta plate. the transparency is cut here, against that plate, so it
        is exact.
      </p>

      <HbField label="instruction">
        <HbTextarea v-model="extract.instruction" :rows="8" />
      </HbField>
      <HbButton
        variant="secondary"
        size="sm"
        @click="extract.instruction = DEFAULT_EXTRACT_PROMPT"
      >
        reset instruction
      </HbButton>
    </div>
  </HbPanel>
</template>
