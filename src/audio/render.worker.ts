import { renderAudio } from './render.ts'
import type { Region } from '../model.ts'

export type RenderRequest =
  | { kind: 'source'; channels: Float32Array[]; rate: number }
  | { kind: 'render'; request: number; regions: Region[] }

export type RenderResult =
  | { request: number; channels: Float32Array<ArrayBuffer>[] }
  | { request: number; error: string }

let source: Float32Array[] = []
let rate = 0

self.onmessage = ({ data }: MessageEvent<RenderRequest>) => {
  if (data.kind === 'source') {
    source = data.channels
    rate = data.rate
    return
  }
  try {
    const channels = renderAudio(source, rate, data.regions)
    const result: RenderResult = { request: data.request, channels }
    self.postMessage(result, { transfer: channels.map(channel => channel.buffer) })
  } catch {
    const result: RenderResult = { request: data.request, error: 'Elaborazione interrotta. Prova con una traccia più breve.' }
    self.postMessage(result)
  }
}
