const paths: Record<string, string> = {
  brand: 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
  upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
  export: 'M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3',
  file: 'M6 3h8l4 4v14H6zM14 3v5h5m-10 5 2-2v6m3-4 2-2v6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  fit: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m4-3h8',
  sliders: 'M4 7h16M4 12h16M4 17h16M9 5v4m6 1v4m-7 1v4',
  library: 'M4 5h16M4 12h16M4 19h16m-12-9v4m7-11v4m0 10v4',
  play: 'M8 5l11 7-11 7z',
  pause: 'M9 5v14m6-14v14',
  back: 'M6 5v14m13-14L9 12l10 7z',
  volume: 'M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zm10-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  off: 'M3 3l18 18M2 12s4-6 10-6 10 6 10 6a20 20 0 0 1-3 3m-3 2a11 11 0 0 1-4 1C6 18 2 12 2 12',
  undo: 'M9 6l-5 5 5 5m-5-5h10a5 5 0 0 1 5 5v2',
  redo: 'M15 6l5 5-5 5m5-5H10a5 5 0 0 0-5 5v2',
  close: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
  grip: 'M9 5h.01M15 5h.01M9 12h.01m6 0h.01M9 19h.01m6 0h.01',
  mouse: 'M6 3l13 10-7 1-3 6z',
  headphones: 'M3 13v-2a9 9 0 0 1 18 0v2m-18 0h4v7H5a2 2 0 0 1-2-2zm18 0h-4v7h2a2 2 0 0 0 2-2z',
  hiss: 'M2 13l3-4 2 6 3-10 3 14 2-10 3 6 4-5',
  hum: 'M2 12c3-10 7-10 10 0s7 10 10 0',
  rumble: 'M2 10c3 0 3 6 6 6s4-8 7-8 4 2 7 2',
  click: 'M2 12h5l2-7 3 14 3-9 2 2h5',
  dropout: 'M2 12h4l2-5 2 5m4 0 2-5 2 5h4',
  band: 'M3 16h3V8h12v8h3',
  codec: 'M3 6h18M6 12h12m-9 6h6',
  clipping: 'M2 16l5-8h10l5 8',
  saturation: 'M2 17c5 0 6 0 9-5s5-5 11-5',
  pumping: 'M2 12l3-2 2 4 3-9 3 14 2-11 3 6 4-2',
  wow: 'M2 11c3-7 5-7 8 2s5-11 8-2 3 1 4-1',
  stereo: 'M3 7l4 5-4 5m18-10-4 5 4 5M12 5v14',
  reverb: 'M4 9a4 4 0 0 1 0 6m4-9a8 8 0 0 1 0 12M13 3a12 12 0 0 1 0 18',
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth={name === 'grip' ? 3 : 1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}
