<script setup lang="ts">
import { ref } from 'vue'
import { useFileDrop } from '@/composables/useFileDrop'
import { isImageFile } from '@/lib/image'

interface Props {
  title: string
  hint?: string
  multiple?: boolean
  accept?: string
}

const props = withDefaults(defineProps<Props>(), {
  hint: '',
  multiple: false,
  accept: 'image/*',
})

const emit = defineEmits<{
  files: [files: File[]]
}>()

const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)

const { hot } = useFileDrop(root, (files) => emit('files', files))

function pick(): void {
  input.value?.click()
}

function onChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files ?? []).filter(isImageFile)
  if (files.length) emit('files', files)
  target.value = ''
}
</script>

<template>
  <div ref="root">
    <button type="button" class="br-drop" :class="{ 'is-hot': hot }" @click="pick">
      <span class="br-drop-title">{{ props.title }}</span>
      <span v-if="props.hint" class="br-drop-sub">{{ props.hint }}</span>
    </button>
    <input
      ref="input"
      type="file"
      hidden
      :accept="props.accept"
      :multiple="props.multiple"
      @change="onChange"
    />
  </div>
</template>
