import { useState, type CSSProperties } from 'react'
import { colorOf, defects, groups, type Parameter } from './catalog.ts'
import { Icon } from './icons.tsx'
import { clamp, fitRange, timecode, type Region } from './model.ts'

function NumberField({ label, value, min, max, step, unit, onChange }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (value: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  return <span className="number-field">
    <input type="number" aria-label={label} min={min} max={max} step={step} value={draft ?? value}
      onFocus={event => event.currentTarget.select()} onChange={event => setDraft(event.currentTarget.value)}
      onBlur={() => {
        if (draft?.trim() && Number.isFinite(Number(draft))) onChange(clamp(Number(draft), min, max))
        setDraft(undefined)
      }}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
    {unit && <span>{unit}</span>}
  </span>
}

function ParameterControl({ parameter, value, onChange }: { parameter: Parameter; value: number; onChange: (value: number) => void }) {
  const { key, label, min, max, step, unit } = parameter
  if (key === 'invert') {
    return <label className="parameter check-field">
      {label}<input type="checkbox" checked={Boolean(value)} onChange={event => onChange(Number(event.currentTarget.checked))} />
    </label>
  }
  return <div className="parameter">
    <div className="parameter-line"><label htmlFor={`parameter-${key}`}>{label}</label>
      <NumberField label={`${label} (valore)`} value={value} min={min} max={max} step={step} unit={unit} onChange={onChange} />
    </div>
    <input id={`parameter-${key}`} type="range" min={min} max={max} step={step} value={value}
      style={{ '--fill': `${100 * (value - min) / (max - min)}%` } as CSSProperties}
      onChange={event => onChange(Number(event.currentTarget.value))} />
  </div>
}

export function Inspector({ region, buffer, onEdit, onClose, onDelete }: {
  region?: Region
  buffer: AudioBuffer
  onEdit: (id: string, patch: Partial<Region>, mergeKey?: string) => void
  onClose: () => void
  onDelete: (id: string) => void
}) {
  const defect = region && defects[region.defect]
  const rate = buffer.sampleRate
  const toSeconds = (samples: number) => Number((samples / rate).toFixed(6))
  return <aside className="inspector panel" aria-label="Parametri del difetto">
    <div className="panel-title"><Icon name="sliders" size={17} /><h2>Parametri</h2>
      {region && <button className="icon-btn subtle" aria-label="Deseleziona regione" onClick={onClose}><Icon name="close" size={16} /></button>}
    </div>
    {region && defect ? <div className="inspector-content" key={region.id} style={{ '--tint': colorOf(defect) } as CSSProperties}>
      <div className="effect-summary">
        <span className="effect-icon"><Icon name={defect.icon} size={24} /></span>
        <div><small>{groups.find(group => group.id === defect.group)!.label}</small><h3>{defect.name}</h3></div>
        <button className="icon-btn bypass-control" aria-label={region.enabled ? 'Disattiva difetto' : 'Attiva difetto'}
          title={region.enabled ? 'Disattiva difetto' : 'Attiva difetto'} aria-pressed={region.enabled}
          onClick={() => onEdit(region.id, { enabled: !region.enabled })}><Icon name={region.enabled ? 'eye' : 'off'} size={17} /></button>
      </div>
      <p className="effect-description">{defect.description}</p>
      <section className="inspector-section"><h4>Intervallo</h4>
        <div className="range-fields">
          <div><span>Inizio</span><NumberField label="Inizio regione in secondi" value={toSeconds(region.start)} min={0} max={toSeconds(region.end - 1)} step={.001} unit="s"
            onChange={value => onEdit(region.id, fitRange(Math.min(value * rate, region.end - 1), region.end, buffer.length))} /></div>
          <div><span>Fine</span><NumberField label="Fine regione in secondi" value={toSeconds(region.end)} min={toSeconds(region.start + 1)} max={toSeconds(buffer.length)} step={.001} unit="s"
            onChange={value => onEdit(region.id, fitRange(region.start, value * rate, buffer.length))} /></div>
        </div>
        <div className="duration"><span>Durata</span><output>{timecode(region.end - region.start, rate)}</output></div>
      </section>
      <section className="inspector-section"><h4>Impostazioni del difetto</h4>
        {defect.parameters.map(parameter => <ParameterControl key={parameter.key} parameter={parameter} value={region.params[parameter.key]}
          onChange={value => onEdit(region.id, { params: { ...region.params, [parameter.key]: value } }, parameter.key)} />)}
        {defect.id === 'stereo' && buffer.numberOfChannels === 1 && <p className="note">Il difetto non modifica una traccia mono.</p>}
        {defect.id === 'codec' && <p className="note">Simulazione DSP di un codec lossy.</p>}
      </section>
      <button className="delete-region" onClick={() => onDelete(region.id)}><Icon name="trash" size={16} />Elimina regione</button>
    </div> : <div className="empty-inspector"><Icon name="mouse" size={24} /><p>Seleziona una regione sulla timeline per modificarla.</p></div>}
  </aside>
}
