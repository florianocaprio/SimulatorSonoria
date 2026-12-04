import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { decodeFile, demoRegions, demoSource, downloadWav, type Source } from './audio/files.ts'
import { useRender } from './audio/useRender.ts'
import { useTransport } from './audio/useTransport.ts'
import { catalog, defects, groups, type DefectId } from './catalog.ts'
import { Icon } from './icons.tsx'
import { Inspector } from './Inspector.tsx'
import { createRegion, sampleRate, timecode, type Region } from './model.ts'
import { defectMime, Timeline } from './Timeline.tsx'
import './styles.css'

type History = { past: Region[][]; current: Region[]; future: Region[][]; merge?: { key: string; at: number } }

function App() {
  const [source, setSource] = useState(demoSource)
  const [history, setHistory] = useState<History>(() => ({ past: [], current: demoRegions(), future: [] }))
  const [selected, setSelected] = useState<string>()
  const [armed, setArmed] = useState<DefectId>()
  const [zoom, setZoom] = useState(1)
  const [listen, setListen] = useState<'dry' | 'wet'>('wet')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [fileOver, setFileOver] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const importId = useRef(0)
  const regions = history.current
  const region = regions.find(item => item.id === selected) ?? (selected === undefined && source.demo ? regions.find(item => item.id === 'demo-hiss') : undefined)
  const transport = useTransport(13.45 * sampleRate)
  const render = useRender(source.buffer, regions)
  const preview = listen === 'dry' ? source.buffer : render.buffer ?? render.lastBuffer
  const canPlay = listen === 'dry' || Boolean(render.buffer)
  const { frame, playing } = transport

  useEffect(() => {
    if (preview) transport.switchBuffer(preview)
  }, [preview])

  function commit(change: (current: Region[]) => Region[], key?: string) {
    const at = performance.now()
    setHistory(previous => {
      const current = change(previous.current)
      if (current === previous.current) return previous
      const merge = key && previous.merge?.key === key && at - previous.merge.at < 500
      return {
        current,
        past: merge ? previous.past : [...previous.past.slice(-49), previous.current],
        future: [],
        merge: key ? { key, at } : undefined,
      }
    })
  }

  function undo() {
    setHistory(previous => previous.past.length ? {
      past: previous.past.slice(0, -1), current: previous.past.at(-1)!, future: [previous.current, ...previous.future],
    } : previous)
  }

  function redo() {
    setHistory(previous => previous.future.length ? {
      past: [...previous.past, previous.current], current: previous.future[0], future: previous.future.slice(1),
    } : previous)
  }

  function select(id: string, open?: boolean) {
    setSelected(id)
    if (open) requestAnimationFrame(() => {
      const field = document.querySelector<HTMLInputElement>('.inspector-content input[type="range"]')
      field?.focus({ preventScroll: true })
      if (window.innerWidth < 1040) field?.closest('.inspector')?.scrollIntoView({ block: 'nearest' })
    })
  }

  function add(defect: DefectId, range: Pick<Region, 'start' | 'end'>) {
    const item = createRegion(defect, range.start, range.end)
    commit(current => [...current, item])
    select(item.id)
    setArmed(undefined)
  }

  function edit(id: string, patch: Partial<Region>, mergeKey?: string) {
    commit(current => {
      const item = current.find(candidate => candidate.id === id)
      if (!item || Object.entries(patch).every(([key, value]) => item[key as keyof Region] === value)) return current
      return current.map(candidate => candidate.id === id ? { ...candidate, ...patch } : candidate)
    }, mergeKey ? `${id}:${mergeKey}` : undefined)
  }

  function remove(id: string) {
    commit(current => current.filter(item => item.id !== id))
    setSelected('')
  }

  async function togglePlayback() {
    if (!preview || !canPlay && !playing) return
    try {
      await transport.toggle(preview)
    } catch {
      setMessage('Impossibile avviare l’uscita audio del browser.')
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setArmed(undefined)
        return
      }
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable]')) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      }
      if (event.code === 'Space' && !target.closest('button, [role="button"]')) {
        event.preventDefault()
        void togglePlayback()
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && region && !target.closest('button')) {
        event.preventDefault()
        remove(region.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function load(file: File) {
    const id = ++importId.current
    setLoading(true)
    setMessage('')
    try {
      const next = await decodeFile(file)
      if (id !== importId.current) return
      transport.seek(0)
      setSource(next)
      setHistory({ past: [], current: [], future: [] })
      setSelected('')
      setArmed(undefined)
      setZoom(1)
    } catch (error) {
      if (id === importId.current) setMessage(error instanceof Error ? error.message : 'Impossibile importare il file.')
    } finally {
      if (id === importId.current) setLoading(false)
    }
  }

  function dropFile(event: DragEvent) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setFileOver(false)
    const file = event.dataTransfer.files[0]
    if (file) void load(file)
  }

  function exportFile() {
    if (!render.buffer) return
    try {
      downloadWav(source, render.buffer)
    } catch {
      setMessage('Esportazione non riuscita. Prova con una traccia più breve.')
    }
  }

  return <div className="studio" onDragOver={event => {
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault()
      setFileOver(true)
    }
  }} onDragLeave={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFileOver(false)
  }} onDrop={dropFile}>
    <header className="topbar">
      <div className="identity">
        <span className="brand-icon"><Icon name="brand" size={24} /></span>
        <div><h1>Simulator<span>Sonoria</span></h1><p>Studio di simulazione audio</p></div>
      </div>
      <div className="current-file" title={source.name}><Icon name="file" size={17} /><span>{source.name}</span>{source.demo && <small>Demo</small>}</div>
      <div className="file-actions">
        <input ref={fileInput} type="file" accept="audio/*,.wav,.flac,.aif,.aiff,.mp3,.m4a,.aac,.ogg,.opus" hidden
          onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void load(file)
          }} />
        <button className="btn secondary" onClick={() => fileInput.current?.click()} disabled={loading}><Icon name="upload" size={16} />{loading ? 'Importazione…' : 'Importa audio'}</button>
        <button className="btn primary" onClick={exportFile} disabled={!render.buffer || loading}><Icon name="export" size={16} />Esporta WAV</button>
      </div>
    </header>

    {(message || render.error) && <div className="alert" role="alert">{message || render.error}{message && <button className="icon-btn" aria-label="Chiudi avviso" onClick={() => setMessage('')}><Icon name="close" size={15} /></button>}</div>}

    <main className="editor">
      <aside className="catalog panel" aria-label="Catalogo difetti">
        <div className="panel-title"><Icon name="library" size={17} /><h2>Catalogo difetti</h2><span className="catalog-count">{catalog.length}</span></div>
        <p className="catalog-help">Trascina un difetto sulla timeline oppure selezionalo e disegna la regione.</p>
        <div className="catalog-list">
          {groups.map(group => <section key={group.id} style={{ '--tint': group.color } as CSSProperties}>
            <h3><span />{group.label}</h3>
            {catalog.filter(item => item.group === group.id).map(item =>
              <button key={item.id} className={`defect ${armed === item.id ? 'armed' : ''}`} type="button" draggable
                title={item.description} aria-pressed={armed === item.id}
                onClick={() => setArmed(armed === item.id ? undefined : item.id)}
                onDragStart={event => {
                  event.dataTransfer.setData(defectMime, item.id)
                  event.dataTransfer.effectAllowed = 'copy'
                }}>
                <span className="catalog-icon"><Icon name={item.icon} size={16} /></span><span>{item.name}</span><Icon name="grip" size={13} />
              </button>)}
          </section>)}
        </div>
      </aside>

      <section className="workspace panel" aria-label="Editor della timeline">
        <div className="workspace-heading">
          <div><h2>Timeline</h2><p>{source.buffer.numberOfChannels === 2 ? 'Stereo' : 'Mono'}<span>·</span>48 kHz<span>·</span>{timecode(source.buffer.length)}</p></div>
          <div className="editing-tools">
            <div className="tool-group">
              <button className="icon-btn" title="Annulla (⌘/Ctrl+Z)" aria-label="Annulla" disabled={!history.past.length} onClick={undo}><Icon name="undo" size={16} /></button>
              <button className="icon-btn" title="Ripristina (⌘/Ctrl+Maiusc+Z)" aria-label="Ripristina" disabled={!history.future.length} onClick={redo}><Icon name="redo" size={16} /></button>
            </div>
            <div className="tool-group zoom-tools">
              <button className="icon-btn" title="Riduci zoom" aria-label="Riduci zoom" disabled={zoom === 1} onClick={() => setZoom(Math.max(1, zoom / 2))}><Icon name="minus" size={15} /></button>
              <span>{zoom}×</span>
              <button className="icon-btn" title="Aumenta zoom" aria-label="Aumenta zoom" disabled={zoom === 16} onClick={() => setZoom(Math.min(16, zoom * 2))}><Icon name="plus" size={15} /></button>
              <button className="icon-btn" title="Adatta timeline" aria-label="Adatta timeline" onClick={() => setZoom(1)}><Icon name="fit" size={15} /></button>
            </div>
          </div>
        </div>

        <div className="transport">
          <button className="icon-btn rewind" aria-label="Torna all’inizio" title="Torna all’inizio" onClick={() => transport.seek(0, preview)}><Icon name="back" size={18} /></button>
          <button className="play-btn" aria-label={playing ? 'Pausa' : 'Riproduci'} title={playing ? 'Pausa (Spazio)' : 'Riproduci (Spazio)'}
            disabled={!canPlay && !playing} onClick={() => void togglePlayback()}><Icon name={playing ? 'pause' : 'play'} size={20} /></button>
          <div className="transport-time"><span aria-label="Posizione di riproduzione">{timecode(frame)}</span><small>/ {timecode(source.buffer.length, sampleRate, false)}</small></div>
          <div className="listen-switch" role="group" aria-label="Confronto A/B">
            <button type="button" aria-pressed={listen === 'dry'} onClick={() => setListen('dry')}><span>A</span>Originale</button>
            <button type="button" aria-pressed={listen === 'wet'} onClick={() => setListen('wet')}><span>B</span>Simulata</button>
          </div>
          <label className="monitor"><Icon name="volume" size={18} /><input type="range" aria-label="Volume di ascolto" min={0} max={1} step={0.01} value={transport.volume}
            style={{ '--fill': `${100 * transport.volume}%` } as CSSProperties} onChange={event => transport.changeVolume(Number(event.currentTarget.value))} /></label>
        </div>

        <Timeline buffer={source.buffer} frame={frame} regions={regions} selected={region?.id} armed={armed} zoom={zoom}
          onSeek={next => transport.seek(next, preview)} onAdd={add} onEdit={edit} onSelect={select} />
        <div className="timeline-status">
          <span><span className={`state-dot ${render.pending ? 'rendering' : ''}`} />{loading ? 'Importazione audio' : render.pending ? 'Elaborazione audio' : render.error ? 'Errore di rendering' : 'Elaborazione locale'}</span>
          <span>{regions.length} {regions.length === 1 ? 'regione' : 'regioni'}</span>
        </div>
      </section>

      <Inspector region={region} buffer={source.buffer} onEdit={edit} onClose={() => setSelected('')} onDelete={remove} />
    </main>
    <footer className="statusbar"><span><Icon name="headphones" size={14} />{listen === 'dry' ? 'Monitor: originale' : 'Monitor: simulata'}</span>
      <span>WAV float 32 bit · 48 kHz</span></footer>
    {fileOver && <div className="file-overlay"><Icon name="upload" size={32} /><strong>Rilascia il file per importare l’audio</strong></div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
