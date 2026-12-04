import { createRegion, sampleRate } from '../model.ts'
import { randomGenerator } from './render.ts'

export interface Source {
  name: string
  buffer: AudioBuffer
  demo?: boolean
}

export async function decodeFile(file: File): Promise<Source> {
  if (file.size > 128_000_000) throw new Error('Il file supera il limite di 128 MB.')
  const context = new OfflineAudioContext(1, 1, sampleRate)
  let buffer: AudioBuffer
  try {
    buffer = await context.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error('Formato audio non decodificabile. Prova con un file WAV PCM o MP3.')
  }
  if (![1, 2].includes(buffer.numberOfChannels)) throw new Error('Importa una traccia mono o stereo.')
  if (buffer.length * buffer.numberOfChannels > 32_000_000) {
    throw new Error('Traccia troppo lunga. Il limite è circa 5:33 in stereo o 11:06 in mono.')
  }
  return { name: file.name, buffer }
}

export function demoSource(): Source {
  const buffer = new AudioBuffer({ numberOfChannels: 2, length: 60 * sampleRate, sampleRate })
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  const random = randomGenerator(98_348)
  const chords = [[110, 130.81, 164.81], [87.31, 130.81, 174.61], [130.81, 164.81, 196], [98, 146.83, 196]]
  const tau = 2 * Math.PI
  for (let frame = 0; frame < buffer.length; frame++) {
    const t = frame / sampleRate
    const chord = chords[Math.floor(t / 3.2) % chords.length]
    const beat = t % 0.4
    const quarter = Math.floor(t / 0.4)
    const note = tau * t * chord[quarter % chord.length] * (quarter % 8 < 4 ? 2 : 4)
    const texture = (random() * 2 - 1) * Math.exp(-beat * 30) * 0.08
    const kick = Math.sin(tau * (54 * beat + 1 - Math.exp(-beat * 33))) * Math.exp(-beat * 19) * 0.28
    const arpeggio = (Math.sin(note) + 0.25 * Math.sin(2 * note)) * Math.exp(-beat * 7) * Math.min(1, beat * 450) * 0.16
    const pad = (Math.sin(tau * t * chord[0]) + Math.sin(tau * t * chord[1])) * 0.045
    const phrase = (0.50 + 0.25 * Math.sin(t * 0.9) + 0.22 * Math.sin(t * 0.28)) * Math.min(t, 60 - t, 1)
    left[frame] = (kick + arpeggio + texture + pad) * phrase
    right[frame] = (kick + arpeggio * 0.8 - texture + pad + Math.sin(tau * t * chord[2]) * 0.026) * phrase
  }
  return { name: 'Sessione demo.wav', buffer, demo: true }
}

export const demoRegions = () => [
  createRegion('hiss', 6.5 * sampleRate, 23 * sampleRate, 'demo-hiss', 98),
  createRegion('dropout', 17 * sampleRate, 29 * sampleRate, 'demo-dropout', 75),
  createRegion('wow', 26 * sampleRate, 45 * sampleRate, 'demo-wow', 142),
  createRegion('clipping', 43 * sampleRate, 53 * sampleRate, 'demo-clipping', 108),
]

export function encodeWav(channels: readonly Float32Array[], rate: number): ArrayBuffer {
  const frames = channels[0].length
  const blockAlign = channels.length * 4
  const dataBytes = frames * blockAlign
  const buffer = new ArrayBuffer(56 + dataBytes)
  const view = new DataView(buffer)
  const ascii = (offset: number, tag: string) => {
    for (let i = 0; i < tag.length; i++) view.setUint8(offset + i, tag.charCodeAt(i))
  }
  ascii(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 3, true) // IEEE float
  view.setUint16(22, channels.length, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 32, true)
  ascii(36, 'fact')
  view.setUint32(40, 4, true)
  view.setUint32(44, frames, true)
  ascii(48, 'data')
  view.setUint32(52, dataBytes, true)
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels.length; channel++) {
      view.setFloat32(56 + frame * blockAlign + channel * 4, channels[channel][frame], true)
    }
  }
  return buffer
}

export function downloadWav(source: Source, buffer: AudioBuffer) {
  const data = encodeWav(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)), buffer.sampleRate)
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
  const link = document.createElement('a')
  link.href = url
  link.download = source.name.replace(/\.[^.]+$/, '') + '-simulata.wav'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
