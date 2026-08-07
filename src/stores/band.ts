import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'
import { bandGeometry, layerSize } from '@/lib/band'
import type { ResolvedLayer } from '@/lib/band'
import {
  BAND_LIMITS,
  BAND_PRESETS,
  PREVIEW_DPI,
  defaultBandSpec,
  matchPreset,
  normalizeBandSpec,
} from '@/lib/presets'
import { clamp } from '@/lib/units'
import type { ArtLayer, BandSpec, Point } from '@/lib/types'
import { useLibraryStore } from './library'

export interface BandProof {
  guides: boolean
  /** Paint the band material, or leave it off for printing on colored stock. */
  material: boolean
}

/**
 * The band and the art placed on it. The spec and the placement both persist,
 * since layers reference library pieces by id and the library is per session:
 * a layer whose piece is gone is skipped rather than dropped, so re-extracting
 * under the same name is not required to keep working.
 */
export const useBandStore = defineStore('band', () => {
  const library = useLibraryStore()

  const spec = useLocalStorage<BandSpec>('br.band.spec', defaultBandSpec(), { mergeDefaults: true })
  spec.value = normalizeBandSpec(spec.value)
  const layers = ref<ArtLayer[]>([])
  const selectedId = ref<string | null>(null)
  const proof = useLocalStorage<BandProof>(
    'br.band.proof',
    { guides: true, material: true },
    { mergeDefaults: true },
  )

  const presets = computed(() => BAND_PRESETS)
  const activePreset = computed(() => matchPreset(BAND_PRESETS, spec.value.length, spec.value.thickness))
  const previewGeometry = computed(() => bandGeometry(spec.value, PREVIEW_DPI))
  const output = computed(() => {
    const g = bandGeometry(spec.value, spec.value.dpi)
    return { width: Math.round(g.W), height: Math.round(g.H) }
  })

  /** Layers paired with their art. Pieces missing from the library drop out. */
  const resolved = computed<ResolvedLayer[]>(() => {
    const entries: ResolvedLayer[] = []
    for (const layer of layers.value) {
      const art = library.image(layer.artId)
      if (art) entries.push({ layer, art })
    }
    return entries
  })

  const selected = computed(() => layers.value.find((layer) => layer.id === selectedId.value) ?? null)
  const selectedResolved = computed(
    () => resolved.value.find((entry) => entry.layer.id === selectedId.value) ?? null,
  )
  const orphanCount = computed(() => layers.value.length - resolved.value.length)

  watch(
    () => [spec.value.length, spec.value.thickness] as const,
    () => {
      spec.value.radius = clamp(spec.value.radius, 0, spec.value.thickness / 2)
      spec.value.safeArea = clamp(spec.value.safeArea, 0, spec.value.thickness / 3)
      layers.value = layers.value.map((layer) => clampLayer(layer))
    },
  )

  function setSize(length: number, thickness: number): void {
    spec.value.length = clamp(length, BAND_LIMITS.minLength, BAND_LIMITS.maxLength)
    spec.value.thickness = clamp(thickness, BAND_LIMITS.minThickness, BAND_LIMITS.maxThickness)
  }

  function applyPreset(id: string): void {
    const preset = BAND_PRESETS.find((entry) => entry.id === id)
    if (preset) setSize(preset.width, preset.height)
  }

  /** Keep a layer's center on the strip. Art may hang over the edge on purpose. */
  function clampLayer(layer: ArtLayer): ArtLayer {
    return {
      ...layer,
      x: clamp(layer.x, 0, spec.value.length),
      y: clamp(layer.y, 0, spec.value.thickness),
      width: clamp(layer.width, 0.05, spec.value.length * 2),
    }
  }

  /**
   * Place a library piece. Sized to sit inside the band thickness with a
   * margin, centered on the drop point or on the strip when there is none.
   */
  function addLayer(artId: string, at?: Point, label?: string): ArtLayer | null {
    const art = library.image(artId)
    if (!art) return null
    const piece = library.pieces.find((entry) => entry.id === artId)
    const aspect = art.height / Math.max(1, art.width)
    const fitHeight = spec.value.thickness * 0.7
    const width = clamp(fitHeight / Math.max(aspect, 0.0001), 0.1, spec.value.length * 0.9)

    const layer: ArtLayer = clampLayer({
      id: `layer-${Date.now().toString(36)}-${layers.value.length}`,
      artId,
      label: label ?? piece?.name ?? 'art',
      x: at?.x ?? spec.value.length / 2,
      y: at?.y ?? spec.value.thickness / 2,
      width,
      rotation: 0,
      opacity: 1,
      flipX: false,
      repeat: 1,
      repeatGap: 0.25,
      visible: true,
    })
    layers.value = [...layers.value, layer]
    selectedId.value = layer.id
    return layer
  }

  function update(id: string, patch: Partial<ArtLayer>): void {
    layers.value = layers.value.map((layer) =>
      layer.id === id ? clampLayer({ ...layer, ...patch }) : layer,
    )
  }

  function move(id: string, dx: number, dy: number): void {
    const layer = layers.value.find((entry) => entry.id === id)
    if (layer) update(id, { x: layer.x + dx, y: layer.y + dy })
  }

  function remove(id: string): void {
    layers.value = layers.value.filter((layer) => layer.id !== id)
    if (selectedId.value === id) selectedId.value = layers.value.at(-1)?.id ?? null
  }

  function duplicate(id: string): void {
    const layer = layers.value.find((entry) => entry.id === id)
    if (!layer) return
    const copy: ArtLayer = {
      ...layer,
      id: `layer-${Date.now().toString(36)}-${layers.value.length}`,
      x: clamp(layer.x + 0.25, 0, spec.value.length),
    }
    layers.value = [...layers.value, copy]
    selectedId.value = copy.id
  }

  /** Later in the array means drawn later, so forward is toward the end. */
  function reorder(id: string, delta: number): void {
    const index = layers.value.findIndex((layer) => layer.id === id)
    if (index < 0) return
    const target = clamp(index + delta, 0, layers.value.length - 1)
    if (target === index) return
    const next = [...layers.value]
    const [layer] = next.splice(index, 1)
    next.splice(target, 0, layer)
    layers.value = next
  }

  /** Snap the selected layer to the middle of the strip, or to its center. */
  function center(id: string, axis: 'x' | 'y' | 'both'): void {
    const patch: Partial<ArtLayer> = {}
    if (axis === 'x' || axis === 'both') patch.x = spec.value.length / 2
    if (axis === 'y' || axis === 'both') patch.y = spec.value.thickness / 2
    update(id, patch)
  }

  /** Scale a layer so it fills the thickness minus a margin. */
  function fitThickness(id: string, margin = 0.08): void {
    const entry = resolved.value.find((item) => item.layer.id === id)
    if (!entry) return
    const aspect = entry.art.height / Math.max(1, entry.art.width)
    const height = Math.max(0.05, spec.value.thickness - margin * 2)
    update(id, { width: height / Math.max(aspect, 0.0001) })
  }

  /** Repeat the selected layer end to end across the strip. */
  function tile(id: string): void {
    const entry = resolved.value.find((item) => item.layer.id === id)
    if (!entry) return
    const size = layerSize(entry.layer, entry.art)
    const step = size.width + entry.layer.repeatGap
    const count = Math.max(1, Math.floor((spec.value.length - entry.layer.x) / step) + 1)
    update(id, { repeat: count })
  }

  function clearLayers(): void {
    layers.value = []
    selectedId.value = null
  }

  function resetSpec(): void {
    spec.value = defaultBandSpec()
  }

  return {
    spec,
    layers,
    selectedId,
    proof,
    presets,
    activePreset,
    previewGeometry,
    output,
    resolved,
    selected,
    selectedResolved,
    orphanCount,
    setSize,
    applyPreset,
    addLayer,
    update,
    move,
    remove,
    duplicate,
    reorder,
    center,
    fitThickness,
    tile,
    clearLayers,
    resetSpec,
  }
})
