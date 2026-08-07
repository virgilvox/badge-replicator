<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { HbButton, HbCallout, HbField, HbPanel, HbSelect, HbTextarea } from '@virgilvox/hackbuild-ui'
import { GEMINI_MODELS, IMAGE_SIZES } from '@/services/gemini'
import { useCaptureStore } from '@/stores/capture'
import { useCleanupStore } from '@/stores/cleanup'
import { useSettingsStore } from '@/stores/settings'
import type { ImageSize } from '@/services/gemini'

const capture = useCaptureStore()
const cleanup = useCleanupStore()
const settings = useSettingsStore()

const modelOptions = GEMINI_MODELS.map((value) => ({ value, label: value }))
const sizeOptions = IMAGE_SIZES.map((value) => ({
  value,
  label: value || 'match input',
}))

const model = computed({
  get: () => settings.geminiModel,
  set: (value: string | number) => {
    settings.geminiModel = String(value)
  },
})

const size = computed({
  get: () => settings.imageSize,
  set: (value: string | number) => {
    settings.imageSize = value as ImageSize
  },
})

const canSend = computed(() => Boolean(capture.composite) && settings.hasKey && !cleanup.busy)

async function send(): Promise<void> {
  if (!capture.composite) return
  await cleanup.run(capture.composite)
}
</script>

<template>
  <HbPanel heading="model cleanup" head="instrument">
    <div class="br-body">
      <HbCallout variant="warn">
        this step redraws the image. it alters fine detail, small text, and numbers, and
        google stamps an invisible watermark on the result. the composite from the stack is
        the faithful master. use this only for residual sheen, then compare the two.
      </HbCallout>

      <HbField v-if="!settings.hasKey" label="api key">
        <p class="br-hint">
          no key stored.
          <RouterLink class="hb-link" to="/settings">add one in settings</RouterLink>
        </p>
      </HbField>

      <HbField label="model">
        <HbSelect v-model="model" :options="modelOptions" />
      </HbField>

      <HbField label="output resolution" hint="flash models ignore this and return 1K">
        <HbSelect v-model="size" :options="sizeOptions" />
      </HbField>

      <HbField label="instruction">
        <HbTextarea v-model="settings.cleanupPrompt" :rows="7" />
      </HbField>

      <div class="br-row">
        <HbButton variant="secondary" size="sm" @click="settings.resetPrompt()">
          reset instruction
        </HbButton>
        <HbButton v-if="cleanup.busy" variant="secondary" size="sm" @click="cleanup.cancel()">
          cancel
        </HbButton>
      </div>

      <HbButton block :disabled="!canSend" :loading="cleanup.busy" @click="send">
        send composite to the model
      </HbButton>
      <p v-if="!capture.composite" class="br-hint">build a composite first</p>
    </div>
  </HbPanel>
</template>
