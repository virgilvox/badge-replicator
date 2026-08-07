import { useLocalStorage } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { geometry, maxRadius, outputSize } from '@/lib/geometry'
import {
  BUILT_IN_PRESETS,
  PREVIEW_DPI,
  SIZE_LIMITS,
  defaultSpec,
  matchPreset,
  normalizeBadgeSpec,
} from '@/lib/presets'
import { clamp } from '@/lib/units'
import type { BadgePreset, BadgeSpec, Placement } from '@/lib/types'

export type HoloFinish = 'rainbow' | 'linear' | 'scatter'

export interface ProofSettings {
  /** Cut line and safe area overlay. Preview only. */
  guides: boolean
  holo: boolean
  finish: HoloFinish
  /** Zero to one. */
  strength: number
  auto: boolean
}

/**
 * The badge spec and how the artwork sits inside it. The spec persists, the
 * placement does not: it means nothing without the artwork it was framed for.
 */
export const useBadgeStore = defineStore('badge', () => {
  const spec = useLocalStorage<BadgeSpec>('br.badge.spec', defaultSpec(), { mergeDefaults: true })
  // The storage merge is shallow. Nested fields added after a spec was stored
  // arrive undefined, so fill them in once on load.
  spec.value = normalizeBadgeSpec(spec.value)
  const customPresets = useLocalStorage<BadgePreset[]>('br.badge.presets', [])
  const placement = ref<Placement>({ zoom: 1, panX: 0, panY: 0 })
  const proof = useLocalStorage<ProofSettings>(
    'br.badge.proof',
    { guides: true, holo: false, finish: 'rainbow', strength: 0.85, auto: false },
    { mergeDefaults: true },
  )

  const presets = computed<BadgePreset[]>(() => [...BUILT_IN_PRESETS, ...customPresets.value])
  const activePreset = computed(() => matchPreset(presets.value, spec.value.width, spec.value.height))
  const previewGeometry = computed(() => geometry(spec.value, PREVIEW_DPI))
  const output = computed(() => outputSize(spec.value))
  const aspect = computed(() => spec.value.width / spec.value.height)

  /** Keep dependent measurements inside the badge whenever the size changes. */
  watch(
    () => [spec.value.width, spec.value.height] as const,
    () => {
      const limit = maxRadius(spec.value)
      spec.value.radius = clamp(spec.value.radius, 0, limit)
      const slots = spec.value.slot.count === 2 ? 2 : 1
      const pairGap = slots === 2 ? spec.value.slot.gap : 0
      spec.value.slot.width = clamp(
        spec.value.slot.width,
        0.1,
        Math.max(0.1, (spec.value.width * 0.94 - pairGap) / slots),
      )
      spec.value.slot.height = clamp(spec.value.slot.height, 0.02, spec.value.height * 0.5)
      spec.value.slot.top = clamp(spec.value.slot.top, 0.02, spec.value.height - spec.value.slot.height)
      spec.value.safeArea = clamp(spec.value.safeArea, 0, Math.min(spec.value.width, spec.value.height) / 4)
    },
  )

  function setSize(width: number, height: number): void {
    spec.value.width = clamp(width, SIZE_LIMITS.min, SIZE_LIMITS.max)
    spec.value.height = clamp(height, SIZE_LIMITS.min, SIZE_LIMITS.max)
    resetPlacement()
  }

  function applyPreset(id: string): void {
    const preset = presets.value.find((entry) => entry.id === id)
    if (preset) setSize(preset.width, preset.height)
  }

  function swapSides(): void {
    setSize(spec.value.height, spec.value.width)
  }

  function savePreset(label: string): BadgePreset {
    const preset: BadgePreset = {
      id: `custom-${Date.now().toString(36)}`,
      label: label.trim() || `${spec.value.width} x ${spec.value.height}`,
      width: spec.value.width,
      height: spec.value.height,
      custom: true,
    }
    customPresets.value = [...customPresets.value, preset]
    return preset
  }

  function removePreset(id: string): void {
    customPresets.value = customPresets.value.filter((preset) => preset.id !== id)
  }

  function resetPlacement(): void {
    placement.value = { zoom: 1, panX: 0, panY: 0 }
  }

  function pan(dx: number, dy: number): void {
    placement.value = {
      ...placement.value,
      panX: clamp(placement.value.panX + dx, -0.5, 0.5),
      panY: clamp(placement.value.panY + dy, -0.5, 0.5),
    }
  }

  function setZoom(zoom: number): void {
    placement.value = { ...placement.value, zoom: clamp(zoom, 1, 6) }
  }

  function resetSpec(): void {
    spec.value = defaultSpec()
    resetPlacement()
  }

  return {
    spec,
    placement,
    proof,
    customPresets,
    presets,
    activePreset,
    previewGeometry,
    output,
    aspect,
    setSize,
    applyPreset,
    swapSides,
    savePreset,
    removePreset,
    resetPlacement,
    resetSpec,
    pan,
    setZoom,
  }
})
