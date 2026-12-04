import { clamp, type Region } from '../model.ts'

const tau = Math.PI * 2
const gain = (db: number) => 10 ** (db / 20)

export function randomGenerator(seed: number) {
  let state = seed | 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

function lowPass(hz: number, rate: number) {
  const coefficient = 1 - Math.exp(-tau * Math.min(hz, rate * 0.45) / rate)
  let state = 0
  return (value: number) => state += coefficient * (value - state)
}

function notch(hz: number, rate: number) {
  const omega = tau * Math.min(hz, rate * 0.45) / rate
  const cosine = -2 * Math.cos(omega)
  const alpha = Math.sin(omega) / 4
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x: number) => {
    const value = (x + cosine * (x1 - y1) + x2 - (1 - alpha) * y2) / (1 + alpha)
    x2 = x1
    x1 = x
    y2 = y1
    y1 = value
    return value
  }
}

function reverb(rate: number, decay: number, predelay: number) {
  const delay = new Float32Array(Math.max(1, Math.round(rate * predelay / 1000)))
  let position = 0
  const combs = [0.0297, 0.0371, 0.0411, 0.0437].map(seconds => ({
    buffer: new Float32Array(Math.max(1, Math.round(seconds * rate))),
    index: 0,
    feedback: 10 ** (-3 * seconds / decay),
  }))
  return (dry: number) => {
    const input = predelay === 0 ? dry : delay[position]
    delay[position] = dry
    position = (position + 1) % delay.length
    let wet = 0
    for (const comb of combs) {
      const reflection = comb.buffer[comb.index]
      comb.buffer[comb.index] = input + reflection * comb.feedback
      comb.index = (comb.index + 1) % comb.buffer.length
      wet += reflection * 0.25
    }
    return wet
  }
}

function processor(region: Region, rate: number, signal: Float32Array, channel: number) {
  const p = region.params
  const rng = randomGenerator(region.seed ^ Math.imul(channel + 1, 2654435761))
  const level = gain(p.level ?? 0)
  switch (region.defect) {
    case 'hiss': {
      const smooth = lowPass(900, rate)
      const emphasis = p.brightness / 100
      return (x: number) => {
        const white = 2 * rng() - 1
        const dark = smooth(white)
        return x + Math.SQRT1_2 * level * ((1 - emphasis) * dark * 4 + emphasis * (white - dark) * 2.5)
      }
    }
    case 'hum': {
      const omega = tau * p.frequency / rate
      const harmonics = p.harmonics / 100
      return (x: number, i: number) => {
        const phase = i * omega
        return x + level * (Math.sin(phase) + harmonics * (0.5 * Math.sin(2 * phase) + 0.32 * Math.sin(3 * phase))) / (1 + 0.82 * harmonics)
      }
    }
    case 'rumble': {
      const smooth = lowPass(p.cutoff, rate)
      const dc = lowPass(9, rate)
      const scale = level * Math.sqrt(3 * rate / (Math.PI * 2 * p.cutoff))
      return (x: number) => {
        const noise = smooth(2 * rng() - 1)
        return x + scale * (noise - dc(noise))
      }
    }
    case 'click': {
      const width = Math.max(1, Math.round(p.width * rate / 1000))
      const interval = () => Math.max(1, Math.round(-Math.log(1 - rng()) * rate / p.density))
      let next = Math.min(interval(), Math.floor((region.end - region.start) / 2))
      let elapsed = width
      let peak = 0
      return (x: number, i: number) => {
        if (i >= next) {
          peak = (rng() < 0.5 ? -1 : 1) * (0.3 + 0.7 * rng()) * level
          elapsed = 0
          next = i + interval()
        }
        if (elapsed >= width) return x
        const phase = elapsed++ / width
        return x + peak * Math.exp(-5 * phase) * Math.cos(tau * phase)
      }
    }
    case 'dropout': {
      const width = Math.max(1, Math.round(rate * p.width / 1000))
      const gap = Math.round(rate * p.gap / 1000)
      const edge = Math.max(1, Math.min(Math.round(rate / 500), Math.floor(width / 3)))
      const depth = 1 - (p.depth === 100 ? 0 : gain(-p.depth))
      return (x: number, i: number) => {
        if (!gap) return x * (1 - depth)
        const offset = i % (width + gap)
        return x * (1 - depth * clamp(Math.min(offset / edge, (width - offset) / edge), 0, 1))
      }
    }
    case 'band': {
      const lows = lowPass(p.low, rate)
      const highs = lowPass(p.high, rate)
      const highsSecond = lowPass(p.high, rate)
      const remove = notch(p.notch, rate)
      const depth = p.depth / 100
      return (x: number) => {
        const limited = highsSecond(highs(x - lows(x)))
        return limited + depth * (remove(limited) - limited)
      }
    }
    case 'codec': {
      const severity = 1 - p.quality / 100
      const bandwidth = p.quality * 0.01 * 12000 + 3000
      const smooth = lowPass(bandwidth, rate)
      const step = Math.max(1, Math.round(rate / (bandwidth * 2.25)))
      const quantization = 2 ** Math.round(14 - 9 * severity)
      const ahead = Math.round(rate * 0.008)
      const echo = p.echo / 100 * 0.3
      let hold = 0
      return (x: number, i: number) => {
        if (!severity && !echo) return x
        const filtered = smooth(x)
        if (i % step === 0) hold = Math.round(filtered * quantization) / quantization
        const future = Math.min(signal.length - 1, i + ahead)
        const transient = signal[future] - signal[Math.max(0, future - 1)]
        return x + Math.min(1, severity * 1.6) * (hold - x) + echo * transient
      }
    }
    case 'clipping': {
      const ceiling = gain(p.threshold)
      const drive = gain(p.drive)
      return (x: number) => clamp(x * drive, -ceiling, ceiling)
    }
    case 'saturation': {
      const drive = gain(p.drive)
      const scale = Math.tanh(drive)
      const mix = p.mix / 100
      return (x: number) => x + mix * (Math.tanh(x * drive) / scale - x)
    }
    case 'pumping': {
      const omega = tau * p.rate / rate
      const depth = -p.depth / 2
      return (x: number, i: number) => x * gain(depth * (1 - Math.cos(omega * i)))
    }
    case 'wow': {
      const slowRate = 0.68
      const fastRate = 7.3
      const slowDepth = rate * p.wow / (100 * slowRate * tau)
      const fastDepth = rate * p.flutter / (100 * fastRate * tau)
      return (dry: number, i: number) => {
        const t = i / rate
        const source = i * (1 + p.speed / 100) + slowDepth * Math.sin(tau * slowRate * t) + fastDepth * Math.sin(tau * fastRate * t)
        if (source < 0 || source >= signal.length - 1) return dry
        const base = Math.floor(source)
        const shifted = signal[base] + (source - base) * (signal[base + 1] - signal[base])
        const available = Math.min(1, (signal.length - 1 - source) / Math.max(1, rate * .004))
        return dry + available * (shifted - dry)
      }
    }
    case 'reverb': {
      const tail = reverb(rate, p.decay, p.predelay)
      const mix = p.mix / 100
      return (x: number) => x + mix * (tail(x) - x)
    }
    case 'stereo':
      return (x: number) => x
  }
}

export function renderAudio(source: Float32Array[], rate: number, regions: readonly Region[]): Float32Array<ArrayBuffer>[] {
  const output = source.map(channel => channel.slice())
  for (const region of regions) {
    if (!region.enabled) continue
    const { start, end } = region
    const length = end - start
    const edge = Math.max(1, Math.min(Math.round(rate * 0.004), Math.floor(length / 4)))
    const blend = (i: number) => Math.min(1, (i + 1) / edge, (length - i) / edge)
    if (region.defect === 'stereo') {
      if (output.length !== 2) continue
      const [left, right] = output
      const { width, balance, invert } = region.params
      for (let i = 0; i < length; i++) {
        const index = start + i
        const mid = (left[index] + right[index]) * 0.5
        const side = (left[index] - right[index]) * width / 200
        const nextLeft = (mid + side) * (1 - Math.max(0, balance / 100))
        const nextRight = (mid - side) * (1 + Math.min(0, balance / 100)) * (invert ? -1 : 1)
        const wet = blend(i)
        left[index] += (nextLeft - left[index]) * wet
        right[index] += (nextRight - right[index]) * wet
      }
      continue
    }
    for (const [channel, data] of output.entries()) {
      // Snapshot processors that read ahead so they see the input of this layer.
      const needsSnapshot = region.defect === 'wow' || region.defect === 'codec'
      const lookahead = region.defect === 'wow' ? Math.ceil(length * .12 + rate * .04) : 0
      const signal = needsSnapshot ? data.slice(start, end + lookahead) : data.subarray(start, end)
      const process = processor(region, rate, signal, channel)
      for (let i = 0; i < length; i++) {
        const input = data[start + i]
        const wet = process(input, i)
        data[start + i] = input + (wet - input) * blend(i)
      }
    }
  }
  return output
}
