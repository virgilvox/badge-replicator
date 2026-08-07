import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import { defineStore } from 'pinia'
import { DEFAULT_CLEANUP_PROMPT, GEMINI_MODELS } from '@/services/gemini'
import type { ImageSize } from '@/services/gemini'
import type { Unit } from '@/lib/types'

/**
 * Keys and preferences. All of it lives in localStorage on this machine.
 * Anything running on this origin can read a key stored here, which is the
 * trade for not having to paste it every session.
 */
export const useSettingsStore = defineStore('settings', () => {
  const geminiKey = useLocalStorage('br.gemini.key', '')
  const geminiModel = useLocalStorage<string>('br.gemini.model', GEMINI_MODELS[0])
  const imageSize = useLocalStorage<ImageSize>('br.gemini.size', '2K')
  const cleanupPrompt = useLocalStorage('br.gemini.prompt', DEFAULT_CLEANUP_PROMPT)
  const unit = useLocalStorage<Unit>('br.unit', 'in')

  const hasKey = computed(() => geminiKey.value.trim().length > 0)
  /** Enough of the key to recognise it, never the whole thing. */
  const keyFingerprint = computed(() => {
    const value = geminiKey.value.trim()
    if (!value) return 'none'
    return `${value.slice(0, 4)}...${value.slice(-4)}`
  })

  function resetPrompt(): void {
    cleanupPrompt.value = DEFAULT_CLEANUP_PROMPT
  }

  function forgetKey(): void {
    geminiKey.value = ''
  }

  return {
    geminiKey,
    geminiModel,
    imageSize,
    cleanupPrompt,
    unit,
    hasKey,
    keyFingerprint,
    resetPrompt,
    forgetKey,
  }
})
