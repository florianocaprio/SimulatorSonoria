import { defects, type DefectId } from './catalog.ts'

export const sampleRate = 48_000

export interface Region {
  id: string
  defect: DefectId
  start: number
  end: number
  seed: number
  enabled: boolean
  params: Record<string, number>
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function createRegion(defect: DefectId, start: number, end: number, id: string = crypto.randomUUID(), seed?: number): Region {
  return {
    id, defect, start, end, seed: seed ?? crypto.getRandomValues(new Uint32Array(1))[0], enabled: true,
    params: Object.fromEntries(defects[defect].parameters.map(parameter => [parameter.key, parameter.initial])),
  }
}

export function fitRange(start: number, end: number, frames: number): Pick<Region, 'start' | 'end'> {
  const first = clamp(Math.round(start), 0, frames - 1)
  return { start: first, end: clamp(Math.round(end), first + 1, frames) }
}

export function packRegions(regions: Region[]): Region[][] {
  const rows: Region[][] = []
  for (const region of [...regions].sort((a, b) => a.start - b.start)) {
    const row = rows.find(items => items[items.length - 1].end <= region.start)
    if (row) row.push(region)
    else rows.push([region])
  }
  return rows
}

export function timecode(frame: number, rate = sampleRate, precise = true): string {
  const milliseconds = Math.floor(frame * 1000 / rate)
  const seconds = Math.floor(milliseconds / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  const clock = [hours ? pad(hours) : '', pad(minutes), pad(seconds % 60)].filter(Boolean).join(':')
  return precise ? clock + '.' + String(milliseconds % 1000).padStart(3, '0') : clock
}
