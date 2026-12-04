import { useEffect, useRef, useState } from 'react'
import type { Region } from '../model.ts'
import type { RenderRequest, RenderResult } from './render.worker.ts'

export function useRender(source: AudioBuffer, regions: Region[]) {
  const worker = useRef<{ renderer: Worker; initialized: boolean } | null>(null)
  const nextId = useRef(0)
  const [result, setResult] = useState<{
    source: AudioBuffer
    regions: Region[]
    buffer?: AudioBuffer
    error?: string
  } | null>(null)

  useEffect(() => {
    const renderer = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    worker.current = { renderer, initialized: false }
    return () => {
      renderer.terminate()
      worker.current = null
    }
  }, [source])

  // Keep the source in the worker across edits. Superseded render results are ignored.
  useEffect(() => {
    if (!regions.some(region => region.enabled)) return
    const session = worker.current!
    const { renderer } = session
    const request = ++nextId.current
    let current = true
    const fail = (error: string) => { if (current) setResult({ source, regions, error }) }
    const timer = window.setTimeout(() => {
      try {
        if (!session.initialized) {
          const channels = Array.from({ length: source.numberOfChannels }, (_, index) => source.getChannelData(index).slice())
          renderer.postMessage({ kind: 'source', channels, rate: source.sampleRate } satisfies RenderRequest, channels.map(channel => channel.buffer))
          session.initialized = true
        }
        renderer.postMessage({ kind: 'render', request, regions } satisfies RenderRequest)
      } catch {
        fail('Elaborazione non disponibile. Ricarica la traccia o prova con un file più breve.')
      }
    }, 140)
    const onMessage = ({ data }: MessageEvent<RenderResult>) => {
      if (!current || data.request !== request) return
      if ('error' in data) {
        fail(data.error)
        return
      }
      try {
        const buffer = new AudioBuffer({ length: source.length, numberOfChannels: source.numberOfChannels, sampleRate: source.sampleRate })
        data.channels.forEach((channel, index) => buffer.copyToChannel(channel, index))
        setResult({ source, regions, buffer })
      } catch {
        fail('Memoria insufficiente per l’anteprima. Prova con una traccia più breve.')
      }
    }
    const onError = () => fail('Il motore audio si è interrotto. Ricarica la traccia per riprovare.')
    renderer.addEventListener('message', onMessage)
    renderer.addEventListener('error', onError)
    return () => {
      current = false
      window.clearTimeout(timer)
      renderer.removeEventListener('message', onMessage)
      renderer.removeEventListener('error', onError)
    }
  }, [regions, source])

  const active = regions.some(region => region.enabled)
  const match = result?.source === source && result.regions === regions ? result : null
  return {
    buffer: active ? match?.buffer : source,
    lastBuffer: active && result?.source === source ? result.buffer : source,
    pending: active && !match,
    error: match?.error,
  }
}
