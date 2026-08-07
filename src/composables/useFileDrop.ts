import { ref } from 'vue'
import type { Ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { isImageFile } from '@/lib/image'

/**
 * Drag state and image files for a drop target. Counts enter and leave so a
 * drag crossing a child element does not flicker the highlight off.
 */
export function useFileDrop(target: Ref<HTMLElement | null>, onFiles: (files: File[]) => void) {
  const hot = ref(false)
  let depth = 0

  useEventListener(target, 'dragenter', (event: DragEvent) => {
    event.preventDefault()
    depth += 1
    hot.value = true
  })

  useEventListener(target, 'dragover', (event: DragEvent) => {
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  })

  useEventListener(target, 'dragleave', (event: DragEvent) => {
    event.preventDefault()
    depth = Math.max(0, depth - 1)
    if (depth === 0) hot.value = false
  })

  useEventListener(target, 'drop', (event: DragEvent) => {
    event.preventDefault()
    depth = 0
    hot.value = false
    const files = Array.from(event.dataTransfer?.files ?? []).filter(isImageFile)
    if (files.length) onFiles(files)
  })

  return { hot }
}
