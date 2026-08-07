/// <reference lib="webworker" />
import { offscreenSurfaces, runComposite } from '@/lib/composite'
import type { CompositeMessage, CompositeRequest } from '@/lib/types'

const ctx = self as unknown as DedicatedWorkerGlobalScope

function post(message: CompositeMessage, transfer?: Transferable[]): void {
  if (transfer) ctx.postMessage(message, transfer)
  else ctx.postMessage(message)
}

ctx.addEventListener('message', (event: MessageEvent<CompositeRequest>) => {
  void (async () => {
    try {
      const result = await runComposite(event.data, offscreenSurfaces, (progress) => {
        post({ type: 'progress', ...progress })
      })
      const buffer = result.pixels.buffer as ArrayBuffer
      post({ type: 'done', width: result.width, height: result.height, pixels: buffer }, [buffer])
    } catch (error) {
      post({ type: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  })()
})
