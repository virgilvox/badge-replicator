import { useResizeObserver } from '@vueuse/core'
import { onMounted, watch } from 'vue'
import type { Ref } from 'vue'
import { geometry } from '@/lib/geometry'
import { paintBadge, paintGuides } from '@/lib/badge-render'
import { PREVIEW_DPI } from '@/lib/presets'
import { token } from '@/lib/theme'
import type { BadgeSpec, Placement } from '@/lib/types'

export interface BadgePreviewSources {
  spec: Ref<BadgeSpec>
  placement: Ref<Placement>
  artwork: Ref<HTMLImageElement | null>
  showGuides: Ref<boolean>
}

/**
 * Keeps a canvas showing the current badge. Draws at a fixed preview
 * resolution and scales down with CSS, so the picture stays crisp on any
 * display without redrawing the geometry per device pixel ratio change.
 */
export function useBadgePreview(
  canvas: Ref<HTMLCanvasElement | null>,
  container: Ref<HTMLElement | null>,
  sources: BadgePreviewSources,
) {
  function render(): void {
    const element = canvas.value
    const host = container.value
    if (!element || !host) return

    const ctx = element.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    const g = geometry(sources.spec.value, PREVIEW_DPI)

    element.width = Math.round(g.W * dpr)
    element.height = Math.round(g.H * dpr)

    const bounds = host.getBoundingClientRect()
    const available = { w: Math.max(80, bounds.width - 48), h: Math.max(80, bounds.height - 48) }
    const scale = Math.max(0.02, Math.min(available.w / g.W, available.h / g.H))
    element.style.width = `${g.W * scale}px`
    element.style.height = `${g.H * scale}px`

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    paintBadge(ctx, g, sources.spec.value, {
      artwork: sources.artwork.value,
      placement: sources.placement.value,
    })

    if (sources.showGuides.value) {
      paintGuides(
        ctx,
        g,
        sources.spec.value,
        {
          trim: token('--hb-lit-warn', '#ffb020'),
          safe: token('--hb-pink', '#FE0386'),
          slot: token('--hb-lit-info', '#58a6ff'),
        },
        true,
      )
    }
  }

  watch(
    () => [
      JSON.stringify(sources.spec.value),
      JSON.stringify(sources.placement.value),
      sources.artwork.value,
      sources.showGuides.value,
    ],
    render,
    { flush: 'post' },
  )

  useResizeObserver(container, render)
  onMounted(() => {
    render()
    if (document.fonts?.ready) void document.fonts.ready.then(render)
  })

  return { render }
}
