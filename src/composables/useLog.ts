import { ref } from 'vue'
import type { HbConsoleLine } from '@virgilvox/hackbuild-ui'

export type LogLevel = HbConsoleLine['level']

/** A bounded, timestamped line buffer for the console panels. */
export function useLog(limit = 120) {
  const lines = ref<HbConsoleLine[]>([])

  function stamp(): string {
    return new Date().toTimeString().slice(0, 8)
  }

  function push(text: string, level?: LogLevel): void {
    lines.value = [...lines.value, { text, t: stamp(), level }].slice(-limit)
  }

  return {
    lines,
    log: (text: string) => push(text),
    ok: (text: string) => push(text, 'ok'),
    warn: (text: string) => push(text, 'warn'),
    err: (text: string) => push(text, 'err'),
    info: (text: string) => push(text, 'info'),
    clear: () => {
      lines.value = []
    },
  }
}

export type Log = ReturnType<typeof useLog>
