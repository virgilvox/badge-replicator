import { useRafFn } from '@vueuse/core'
import { onScopeDispose, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { clamp } from '@/lib/units'

const MAX_TILT = 24

export interface HoloOptions {
  enabled: Ref<boolean>
  auto: Ref<boolean>
  strength: Ref<number>
}

/**
 * Tilt for the film proof. Pointer position drives a target angle, the card
 * eases toward it, and the iridescence layers read the eased value through
 * CSS custom properties.
 */
export function useHoloTilt(card: Ref<HTMLElement | null>, options: HoloOptions) {
  const target = { x: 0, y: 0 }
  const angle = ref({ x: 0, y: 0 })
  let pointerActive = false
  let elapsed = 0

  const { pause, resume } = useRafFn(
    ({ delta }) => {
      elapsed += delta
      if (options.auto.value && !pointerActive) {
        const a = elapsed * 0.0006
        target.x = Math.sin(a) * MAX_TILT * 0.55
        target.y = Math.cos(a * 0.8) * MAX_TILT * 0.8
      }
      angle.value = {
        x: angle.value.x + (target.x - angle.value.x) * 0.12,
        y: angle.value.y + (target.y - angle.value.y) * 0.12,
      }
      apply()
    },
    { immediate: false },
  )

  function apply(): void {
    const element = card.value
    if (!element) return
    const { x: rx, y: ry } = angle.value
    const nx = clamp(ry / MAX_TILT, -1.4, 1.4)
    const ny = clamp(-rx / MAX_TILT, -1.4, 1.4)
    const bump = Math.min(1, Math.hypot(nx, ny))
    const style = element.style
    style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
    style.setProperty('--holo-px', `${(50 + nx * 60).toFixed(1)}%`)
    style.setProperty('--holo-py', `${(50 + ny * 60).toFixed(1)}%`)
    style.setProperty('--holo-hue', `${(nx * 150 + ny * 40).toFixed(1)}deg`)
    style.setProperty('--holo-angle', `${(115 + nx * 28).toFixed(1)}deg`)
    style.setProperty('--holo-glare-x', `${(50 - nx * 42).toFixed(1)}%`)
    style.setProperty('--holo-glare-y', `${(50 - ny * 42).toFixed(1)}%`)
    style.setProperty('--holo-strength', String(options.strength.value))
    style.setProperty('--holo-bump', (1 + bump * 0.2).toFixed(3))
    style.setProperty('--holo-contrast', (1 + bump * 0.12).toFixed(3))
  }

  function track(event: PointerEvent, bounds: DOMRect): void {
    const px = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
    const py = ((event.clientY - bounds.top) / bounds.height) * 2 - 1
    pointerActive = true
    target.x = -py * MAX_TILT
    target.y = px * MAX_TILT
  }

  function release(): void {
    pointerActive = false
    if (!options.auto.value) {
      target.x = 0
      target.y = 0
    }
  }

  watch(
    options.enabled,
    (on) => {
      if (on) resume()
      else {
        pause()
        release()
      }
    },
    { immediate: true },
  )

  watch(options.strength, apply)

  onScopeDispose(pause)

  return { track, release, apply }
}
