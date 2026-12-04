import { useRef, useState, type CSSProperties, type DragEvent, type PointerEvent } from 'react'
import { colorOf, defects, type DefectId } from './catalog.ts'
import { Icon } from './icons.tsx'
import { clamp, fitRange, packRegions, timecode, type Region } from './model.ts'
import { Waveform } from './Waveform.tsx'

export const defectMime = 'application/x-simulator-sonoria-defect'

type Range = Pick<Region, 'start' | 'end'>
type Gesture = {
  pointer: number
  downX: number
  anchor: number
  defect: DefectId
  original?: Region
  mode: 'draw' | 'move' | 'start' | 'end'
  target: HTMLElement
}

interface Props {
  buffer: AudioBuffer
  frame: number
  regions: Region[]
  selected?: string
  armed?: DefectId
  zoom: number
  onSeek: (frame: number) => void
  onAdd: (defect: DefectId, range: Range) => void
  onEdit: (id: string, range: Range) => void
  onSelect: (id: string, open?: boolean) => void
}

export function Timeline({ buffer, frame, regions, selected, armed, zoom, onSeek, onAdd, onEdit, onSelect }: Props) {
  const ruler = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<{ defect: DefectId; range: Range; id?: string }>()
  const [dragOver, setDragOver] = useState(false)
  const frames = buffer.length
  const rate = buffer.sampleRate
  const tickTarget = frames / rate / (10 * zoom)
  const power = 10 ** Math.floor(Math.log10(tickTarget))
  const tickSeconds = ([1, 2, 2.5, 5, 10].find(value => value * power >= tickTarget) ?? 10) * power
  const ticks = Array.from({ length: Math.floor(frames / (rate * tickSeconds)) + 1 }, (_, index) => index * tickSeconds * rate)
  const tracks = [...new Set([...regions.map(region => region.defect), ...(armed ? [armed] : [])])]
  const position = (x: number) => {
    const bounds = ruler.current!.getBoundingClientRect()
    return clamp(Math.round((x - bounds.left) * frames / bounds.width), 0, frames)
  }
  const clipStyle = (range: Range, defect: DefectId, row = 0) => ({
    '--tint': colorOf(defects[defect]),
    left: `${100 * range.start / frames}%`,
    width: `${100 * (range.end - range.start) / frames}%`,
    top: 8 + row * 35,
  }) as CSSProperties

  function rangeAt(g: Gesture, x: number) {
    const at = position(x)
    const origin = g.original
    switch (g.mode) {
      case 'start': return fitRange(Math.min(at, origin!.end - 1), origin!.end, frames)
      case 'end': return fitRange(origin!.start, Math.max(origin!.start + 1, at), frames)
      case 'move': {
        const length = origin!.end - origin!.start
        const start = clamp(origin!.start + at - g.anchor, 0, frames - length)
        return fitRange(start, start + length, frames)
      }
      case 'draw': return fitRange(Math.min(g.anchor, at), Math.max(g.anchor, at), frames)
    }
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    const target = event.target as HTMLElement
    const zone = target.closest<HTMLElement>('[data-time-zone]')
    if (!zone) return
    const clip = target.closest<HTMLElement>('[data-clip]')
    const region = clip && regions.find(item => item.id === clip.dataset.clip)
    const anchor = position(event.clientX)
    if (region) {
      onSelect(region.id)
      if (!target.closest('[data-edge]')) clip.focus({ preventScroll: true })
      gesture.current = {
        pointer: event.pointerId, downX: event.clientX, anchor,
        defect: region.defect, original: region, target: clip,
        mode: (target.closest<HTMLElement>('[data-edge]')?.dataset.edge as 'start' | 'end') ?? 'move',
      }
    } else {
      const defect = (zone.dataset.lane as DefectId | undefined) ?? (zone.dataset.timeZone !== 'ruler' ? armed : undefined)
      if (!defect) {
        onSeek(anchor)
        return
      }
      gesture.current = { pointer: event.pointerId, downX: event.clientX, anchor, defect, mode: 'draw', target: zone }
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || g.pointer !== event.pointerId || Math.abs(g.downX - event.clientX) < 3 && !g.target.hasPointerCapture(g.pointer)) return
    if (!g.target.hasPointerCapture(g.pointer)) g.target.setPointerCapture(g.pointer)
    setPreview({ defect: g.defect, range: rangeAt(g, event.clientX), id: g.original?.id })
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || g.pointer !== event.pointerId) return
    gesture.current = null
    setPreview(undefined)
    if (event.type === 'pointercancel' || event.type === 'lostpointercapture') return
    if (g.target.hasPointerCapture(g.pointer)) g.target.releasePointerCapture(g.pointer)
    if (Math.abs(g.downX - event.clientX) < 3) {
      if (!g.original) onSeek(g.anchor)
      return
    }
    const range = rangeAt(g, event.clientX)
    if (g.original) onEdit(g.original.id, range)
    else onAdd(g.defect, range)
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes(defectMime)) return
    event.preventDefault()
    event.stopPropagation()
    setDragOver(false)
    const defect = event.dataTransfer.getData(defectMime) as DefectId
    if (!Object.hasOwn(defects, defect)) return
    const length = Math.min(frames, Math.round(rate * 3))
    const start = Math.min(position(event.clientX), frames - 1)
    onAdd(defect, fitRange(start, start + length, frames))
  }

  return <div className="timeline-scroll">
    <div className={`timeline-grid ${dragOver ? 'receiving' : ''}`}
      style={{ width: `calc(${zoom * 100}% - ${zoom - 1} * var(--label-width))`, '--tick': `${100 * rate * tickSeconds / frames}%` } as CSSProperties}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd} onPointerLeave={event => {
        if (gesture.current && !gesture.current.target.hasPointerCapture(event.pointerId)) {
          gesture.current = null
          setPreview(undefined)
        }
      }}
      onDragOver={event => {
        if (event.dataTransfer.types.includes(defectMime) && (event.target as HTMLElement).closest('[data-time-zone]')) {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
          setDragOver(true)
        }
      }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false) }}
      onDrop={drop}>
      <div className="timeline-row ruler">
        <div className="track-label ruler-label">TRACCE</div>
        <div className="time-zone ruler-time" data-time-zone="ruler" ref={ruler} aria-label="Righello temporale">
          {ticks.map(tick => <span className={`tick ${tick > frames * .97 ? 'last-tick' : ''}`} key={tick}
            style={{ left: `${100 * tick / frames}%` }}>{timecode(tick, rate, tickSeconds < 1)}</span>)}
        </div>
      </div>
      <div className="timeline-row">
        <div className="track-label source-label">
          <span className="track-mark source-mark"><Icon name="brand" size={16} /></span>
          <div><strong>Originale</strong><small>{buffer.numberOfChannels === 2 ? 'Stereo' : 'Mono'}</small></div>
        </div>
        <div className={`time-zone wave-zone ${armed ? 'drawing' : ''}`} data-time-zone="wave">
          <Waveform buffer={buffer} />
        </div>
      </div>
      {tracks.map(defect => {
        const track = defects[defect]
        const inTrack = regions.filter(region => region.defect === defect)
        const packed = packRegions(inTrack)
        const drawing = preview?.defect === defect && !preview.id
        const height = Math.max(1, packed.length + Number(!!drawing && packed.length > 0)) * 35 + 17
        return <div className="timeline-row" key={defect} style={{ '--tint': colorOf(track) } as CSSProperties}>
          <div className="track-label">
            <span className="track-mark"><Icon name={track.icon} size={16} /></span>
            <div><strong title={track.name}>{track.name}</strong><small>{inTrack.length} {inTrack.length === 1 ? 'regione' : 'regioni'}</small></div>
          </div>
          <div className={`time-zone clip-zone ${armed === defect ? 'drawing' : ''}`} data-time-zone="lane" data-lane={defect} style={{ height }}>
            {packed.flatMap((row, index) => row.map(region => {
              const range = preview?.id === region.id ? preview.range : region
              return <div key={region.id} data-clip={region.id} tabIndex={0} role="button"
                aria-label={`${track.name}, ${timecode(range.start)}–${timecode(range.end)}`}
                aria-pressed={selected === region.id}
                className={`region ${selected === region.id ? 'selected' : ''} ${region.enabled ? '' : 'bypassed'}`}
                style={clipStyle(range, defect, index)} onClick={() => onSelect(region.id)} onDoubleClick={() => onSelect(region.id, true)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(region.id, true)
                  }
                }}>
                <span className="edge edge-start" data-edge="start" title="Trascina per spostare l’inizio" />
                <span className="region-title"><Icon name={track.icon} size={14} /><span>{track.name}</span></span>
                <span className="edge edge-end" data-edge="end" title="Trascina per spostare la fine" />
              </div>
            }))}
            {drawing && <div className="region ghost" style={clipStyle(preview.range, defect, Math.max(0, packed.length))} />}
          </div>
        </div>
      })}
      <div className="timeline-row drop-row">
        <div className="track-label" />
        <div className={`time-zone drop-zone ${armed ? 'drawing' : ''}`} data-time-zone="drop" role={armed ? 'button' : undefined} tabIndex={armed ? 0 : undefined}
          aria-label={armed ? 'Inserisci il difetto alla posizione di riproduzione' : undefined}
          onKeyDown={event => {
            if (armed && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              onAdd(armed, fitRange(frame, frame + 3 * rate, frames))
            }
          }}>
          <span><Icon name="plus" size={15} />{armed ? `Disegna una regione: ${defects[armed].name}` : 'Trascina qui un difetto dal catalogo'}</span>
        </div>
      </div>
      <div className="playhead" aria-hidden="true" style={{ left: `calc(${frame * 100 / frames}% + ${1 - frame / frames} * var(--label-width))` }} />
    </div>
  </div>
}
