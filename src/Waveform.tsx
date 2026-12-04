import { useEffect, useRef } from 'react'

export function Waveform({ buffer }: { buffer: AudioBuffer }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index))
    const bins = Math.min(16384, buffer.length)
    const minimum = channels.map(() => new Float32Array(bins))
    const maximum = channels.map(() => new Float32Array(bins))
    for (let bin = 0; bin < bins; bin++) {
      const first = Math.floor(bin * buffer.length / bins)
      const last = Math.floor((bin + 1) * buffer.length / bins)
      for (let channel = 0; channel < channels.length; channel++) {
        let low = 0, high = 0
        for (let frame = first; frame < last; frame++) {
          const value = channels[channel][frame]
          low = Math.min(value, low)
          high = Math.max(value, high)
        }
        minimum[channel][bin] = low
        maximum[channel][bin] = high
      }
    }
    const draw = () => {
      const ratio = window.devicePixelRatio || 1
      const width = Math.min(16384, Math.max(1, canvas.clientWidth))
      const height = canvas.clientHeight
      const xScale = Math.min(ratio, 16384 / width)
      canvas.width = width * xScale
      canvas.height = height * ratio
      ctx.scale(xScale, ratio)
      const lane = height / channels.length
      const paint = ctx.createLinearGradient(0, 0, width, 0)
      paint.addColorStop(0, '#9e86f3')
      paint.addColorStop(.55, '#b39bff')
      paint.addColorStop(1, '#8a71dc')
      for (let channel = 0; channel < channels.length; channel++) {
        const center = lane * (channel + 0.5)
        ctx.fillStyle = '#4f426a'
        ctx.fillRect(0, center, width, .5)
        ctx.fillStyle = paint
        for (let x = 0; x < width; x++) {
          const first = Math.floor(x * bins / width)
          const last = Math.max(first + 1, Math.floor((x + 1) * bins / width))
          let low = 0, high = 0
          for (let bin = first; bin < last; bin++) {
            low = Math.min(low, minimum[channel][bin])
            high = Math.max(high, maximum[channel][bin])
          }
          // Compress the display scale so quiet passages stay visible.
          const scale = (amplitude: number) => Math.pow(Math.min(1, Math.abs(amplitude)), .61) * lane * .47
          const up = scale(high), down = scale(low)
          ctx.fillRect(x, center - up, .85, Math.max(.6, up + down))
        }
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [buffer])
  return <canvas ref={ref} className="waveform" aria-label="Forma d’onda dell’originale" role="img" />
}
