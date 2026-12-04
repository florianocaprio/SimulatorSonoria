import { useEffect, useRef, useState } from 'react'
import { clamp } from '../model.ts'

export function useTransport(initialFrame: number) {
  const [frame, setFrame] = useState(initialFrame)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(0.65)
  const position = useRef(initialFrame)
  const context = useRef<AudioContext | null>(null)
  const monitor = useRef<GainNode | null>(null)
  const source = useRef<AudioBufferSourceNode | null>(null)
  const start = useRef({ time: 0, frame: 0, sampleRate: 1, length: 0 })
  const animation = useRef(0)
  const command = useRef(0)

  function setPosition(next: number) {
    position.current = next
    setFrame(next)
  }

  function clock() {
    if (!source.current || !context.current) return position.current
    const { frame, time, length, sampleRate } = start.current
    return clamp(Math.floor(frame + (context.current.currentTime - time) * sampleRate), 0, length)
  }

  function disconnect() {
    cancelAnimationFrame(animation.current)
    if (!source.current) return
    source.current.onended = null
    source.current.stop()
    source.current.disconnect()
    source.current = null
  }

  function pause() {
    command.current++
    const next = clock()
    disconnect()
    setPosition(next)
    setPlaying(false)
  }

  function launch(buffer: AudioBuffer, from: number) {
    const audio = context.current!
    const node = audio.createBufferSource()
    node.buffer = buffer
    node.connect(monitor.current!)
    source.current = node
    const time = audio.currentTime
    start.current = { time, frame: from, sampleRate: buffer.sampleRate, length: buffer.length }
    setPosition(from)
    node.onended = () => {
      node.disconnect()
      source.current = null
      cancelAnimationFrame(animation.current)
      setPosition(buffer.length)
      setPlaying(false)
    }
    node.start(time, from / buffer.sampleRate)
    setPlaying(true)
    const tick = () => {
      setPosition(clock())
      animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
  }

  async function toggle(buffer: AudioBuffer) {
    if (source.current) {
      pause()
      return
    }
    const id = ++command.current
    if (!context.current) {
      const audio = new AudioContext()
      context.current = audio
      monitor.current = audio.createGain()
      monitor.current.gain.value = volume
      monitor.current.connect(audio.destination)
    }
    await context.current.resume()
    if (id !== command.current) return
    launch(buffer, position.current >= buffer.length ? 0 : position.current)
  }

  function seek(next: number, buffer?: AudioBuffer) {
    command.current++
    const active = source.current !== null
    disconnect()
    if (active && buffer && next < buffer.length) launch(buffer, next)
    else {
      setPosition(next)
      setPlaying(false)
    }
  }

  function switchBuffer(buffer: AudioBuffer) {
    if (source.current) seek(clock(), buffer)
  }

  function changeVolume(value: number) {
    setVolume(value)
    if (monitor.current && context.current) monitor.current.gain.setTargetAtTime(value, context.current.currentTime, .02)
  }

  useEffect(() => () => {
    command.current++
    disconnect()
    if (context.current) void context.current.close()
  }, [])

  return { frame, playing, volume, toggle, seek, switchBuffer, pause, changeVolume }
}
