<script setup lang="ts">
import { ref } from 'vue'
import {
  HbButton,
  HbCallout,
  HbField,
  HbInput,
  HbKv,
  HbPanel,
  HbSelect,
  HbTextarea,
  useToast,
} from '@virgilvox/hackbuild-ui'
import { GEMINI_MODELS } from '@/services/gemini'
import { useSettingsStore } from '@/stores/settings'
import { useBadgeStore } from '@/stores/badge'
import { computed } from 'vue'

const settings = useSettingsStore()
const badge = useBadgeStore()
const { toast } = useToast()

const revealed = ref(false)
const modelOptions = GEMINI_MODELS.map((value) => ({ value, label: value }))

const model = computed({
  get: () => settings.geminiModel,
  set: (value: string | number) => {
    settings.geminiModel = String(value)
  },
})

function forget(): void {
  settings.forgetKey()
  toast('key removed from this browser')
}
</script>

<template>
  <div class="br-page">
    <HbPanel heading="gemini api key">
      <div class="br-body">
        <HbCallout>
          the key is kept in this browser's local storage so you do not paste it every
          session. anything running on this origin can read it, so use a key you can rotate
          and remove it when you are done. it is sent only to
          generativelanguage.googleapis.com.
        </HbCallout>

        <HbField label="api key" hint="get one from aistudio.google.com">
          <div class="br-row">
            <HbInput
              v-model="settings.geminiKey"
              class="br-grow br-key-input"
              :type="revealed ? 'text' : 'password'"
              autocomplete="off"
              spellcheck="false"
              placeholder="paste your key"
              aria-label="gemini api key"
            />
            <HbButton variant="secondary" size="sm" @click="revealed = !revealed">
              {{ revealed ? 'hide' : 'show' }}
            </HbButton>
          </div>
        </HbField>

        <div class="br-readouts">
          <HbKv label="stored" :value="settings.hasKey ? 'yes' : 'no'" />
          <HbKv label="fingerprint" :value="settings.keyFingerprint" />
        </div>

        <HbField label="default model">
          <HbSelect v-model="model" :options="modelOptions" />
        </HbField>

        <HbField label="cleanup instruction">
          <HbTextarea v-model="settings.cleanupPrompt" :rows="8" />
        </HbField>

        <div class="br-row">
          <HbButton variant="secondary" size="sm" @click="settings.resetPrompt()">
            reset instruction
          </HbButton>
          <HbButton variant="danger" size="sm" :disabled="!settings.hasKey" @click="forget">
            forget key
          </HbButton>
        </div>
      </div>
    </HbPanel>

    <HbPanel heading="saved sizes">
      <div class="br-body">
        <p v-if="!badge.customPresets.length" class="br-hint">
          no custom sizes yet. set a width and height on the badge tab, then save it as a
          preset.
        </p>
        <div v-for="preset in badge.customPresets" :key="preset.id" class="br-spread">
          <HbKv :label="preset.label" :value="`${preset.width} x ${preset.height} in`" />
          <HbButton variant="ghost" size="sm" @click="badge.removePreset(preset.id)">
            remove
          </HbButton>
        </div>
      </div>
    </HbPanel>

    <HbPanel heading="stored data">
      <div class="br-body">
        <p class="br-hint">
          the badge spec, saved sizes, stack settings, units, and the api key live in local
          storage under the <b>br.</b> prefix. photos and artwork are never stored, they stay
          in memory for the session.
        </p>
        <HbButton variant="secondary" size="sm" @click="badge.resetSpec()">
          reset the badge spec
        </HbButton>
      </div>
    </HbPanel>
  </div>
</template>
