<script setup lang="ts">
import { nextTick, ref, useId, watch } from 'vue'

interface Props {
  label?: string
  hint?: string
  min?: number
  max?: number
  step?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  step: 1,
  disabled: false,
})

const model = defineModel<number>({ required: true })

const id = useId()
const text = ref(String(model.value))

/**
 * Commit on change, not on every keystroke. Typing "1" into a field with a
 * minimum of 64 must not snap to 64 before the second digit arrives.
 */
watch(model, (value) => {
  if (Number.parseFloat(text.value) !== value) text.value = String(value)
})

async function commit(): Promise<void> {
  const parsed = Number.parseFloat(text.value)
  if (Number.isFinite(parsed)) model.value = parsed
  await nextTick()
  text.value = String(model.value)
}
</script>

<template>
  <div class="hb-field">
    <label v-if="props.label" class="hb-label" :for="id">{{ props.label }}</label>
    <input
      :id="id"
      v-model="text"
      class="hb-input"
      type="number"
      inputmode="decimal"
      :min="props.min"
      :max="props.max"
      :step="props.step"
      :disabled="props.disabled"
      @change="commit"
      @blur="commit"
      @keydown.enter.prevent="commit"
    />
    <span v-if="props.hint" class="hb-hint">{{ props.hint }}</span>
  </div>
</template>
