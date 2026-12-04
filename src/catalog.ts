export const groups = [
  { id: 'adds', label: 'Aggiunge', color: '#e8b56f' },
  { id: 'removes', label: 'Toglie', color: '#6cccf0' },
  { id: 'warps', label: 'Deforma', color: '#ca9dff' },
] as const

export interface Parameter {
  key: string
  label: string
  unit: string
  min: number
  max: number
  step: number
  initial: number
}

const param = (key: string, label: string, unit: string, min: number, max: number, step: number, initial: number): Parameter =>
  ({ key, label, unit, min, max, step, initial })

export const catalog = [
  { id: 'hiss', name: 'Fruscio', group: 'adds', icon: 'hiss', description: 'Rumore continuo a banda larga.', parameters: [
    param('level', 'Livello del rumore', 'dBFS', -70, -12, 1, -28),
    param('brightness', 'Brillantezza', '%', 0, 100, 1, 58),
  ] },
  { id: 'hum', name: 'Ronzio e interferenze', group: 'adds', icon: 'hum', description: 'Tono stazionario con armoniche, tipico delle interferenze elettriche.', parameters: [
    param('level', 'Livello del ronzio', 'dBFS', -65, -12, 1, -24),
    param('frequency', 'Frequenza fondamentale', 'Hz', 40, 400, 1, 50),
    param('harmonics', 'Livello delle armoniche', '%', 0, 100, 1, 35),
  ] },
  { id: 'rumble', name: 'Rumble', group: 'adds', icon: 'rumble', description: 'Rumore concentrato alle basse frequenze.', parameters: [
    param('level', 'Livello del rumore', 'dBFS', -65, -10, 1, -25),
    param('cutoff', 'Frequenza di taglio', 'Hz', 15, 160, 1, 60),
  ] },
  { id: 'click', name: 'Click, pop e crackle', group: 'adds', icon: 'click', description: 'Impulsi isolati o ravvicinati di ampiezza variabile.', parameters: [
    param('level', 'Livello di picco', 'dBFS', -45, 0, 1, -9),
    param('density', 'Densità', 'imp/s', 0.5, 90, 0.5, 15),
    param('width', 'Larghezza impulso', 'ms', 0.1, 18, 0.1, 1.2),
  ] },
  { id: 'dropout', name: 'Drop-out e discontinuità', group: 'removes', icon: 'dropout', description: 'Attenua il segnale con buchi brevi o silenzi prolungati.', parameters: [
    param('depth', 'Attenuazione', 'dB', 0, 100, 1, 55),
    param('width', 'Durata del singolo buco', 'ms', 5, 2500, 5, 180),
    param('gap', 'Pausa tra i buchi', 'ms', 0, 2000, 5, 550),
  ] },
  { id: 'band', name: 'Perdita di banda e buchi', group: 'removes', icon: 'band', description: 'Limita la banda passante e può rimuovere una zona dello spettro.', parameters: [
    param('low', 'Taglio basse frequenze', 'Hz', 0, 1250, 10, 100),
    param('high', 'Taglio alte frequenze', 'Hz', 1400, 20000, 50, 3400),
    param('notch', 'Centro del buco', 'Hz', 250, 6000, 10, 1100),
    param('depth', 'Profondità del buco', '%', 0, 100, 1, 45),
  ] },
  { id: 'codec', name: 'Compressione con perdita', group: 'removes', icon: 'codec', description: 'Simula perdita di dettaglio e pre-eco dei codec lossy.', parameters: [
    param('quality', 'Qualità della simulazione', '%', 0, 100, 1, 22),
    param('echo', 'Livello del pre-eco', '%', 0, 100, 1, 28),
  ] },
  { id: 'clipping', name: 'Clipping', group: 'removes', icon: 'clipping', description: 'Taglia i picchi del segnale sopra la soglia.', parameters: [
    param('threshold', 'Soglia di clipping', 'dBFS', -42, 0, 1, -17),
    param('drive', 'Guadagno in ingresso', 'dB', 0, 24, 0.5, 6),
  ] },
  { id: 'saturation', name: 'Saturazione e distorsione', group: 'warps', icon: 'saturation', description: 'Comprime le creste e aggiunge armoniche mediante saturazione morbida.', parameters: [
    param('drive', 'Guadagno in ingresso', 'dB', 0, 32, 0.5, 16),
    param('mix', 'Segnale distorto', '%', 0, 100, 1, 65),
  ] },
  { id: 'pumping', name: 'Breathing e pumping', group: 'warps', icon: 'pumping', description: 'Modula ciclicamente il livello del segnale e del fondo.', parameters: [
    param('depth', 'Profondità', 'dB', 0, 30, 0.5, 11),
    param('rate', 'Frequenza di modulazione', 'Hz', 0.2, 12, 0.1, 2.2),
  ] },
  { id: 'wow', name: 'Wow, flutter e velocità', group: 'warps', icon: 'wow', description: 'Oscillazioni lente e rapide dell’intonazione con variazione di velocità.', parameters: [
    param('wow', 'Intensità wow', '%', 0, 12, 0.1, 2.8),
    param('flutter', 'Intensità flutter', '%', 0, 8, 0.1, 1.4),
    param('speed', 'Scostamento di velocità', '%', -12, 12, 0.1, 0),
  ] },
  { id: 'stereo', name: 'Immagine stereo', group: 'warps', icon: 'stereo', description: 'Altera ampiezza, bilanciamento e polarità del canale destro. Richiede una traccia stereo.', parameters: [
    param('width', 'Ampiezza stereo', '%', 0, 200, 1, 35),
    param('balance', 'Bilanciamento (S ↔ D)', '%', -100, 100, 1, 35),
    param('invert', 'Inverti polarità destra', '', 0, 1, 1, 0),
  ] },
  { id: 'reverb', name: 'Riverbero', group: 'warps', icon: 'reverb', description: 'Aggiunge riflessioni e una coda che sfuma i transienti nella regione.', parameters: [
    param('mix', 'Segnale riverberato', '%', 0, 100, 1, 45),
    param('decay', 'Decadimento', 's', 0.15, 4, 0.05, 1.4),
    param('predelay', 'Pre-delay', 'ms', 0, 150, 1, 25),
  ] },
] as const satisfies readonly {
  id: string
  name: string
  group: typeof groups[number]['id']
  icon: string
  description: string
  parameters: readonly Parameter[]
}[]

export type DefectId = typeof catalog[number]['id']
export type Defect = typeof catalog[number]
export const defects = Object.fromEntries(catalog.map(defect => [defect.id, defect])) as Record<DefectId, Defect>
export const colorOf = (defect: Defect) => groups.find(group => group.id === defect.group)!.color
