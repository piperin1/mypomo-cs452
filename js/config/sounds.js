// Built-in sound effects for timer start/end.
// Drop matching .mp3 files into assets/audio/sfx/. Until a file exists,
// the app synthesizes a fallback tone (`tones` = frequencies in Hz).

export const SOUNDS = [
  { id: 'none',     name: 'None',      file: null,                              tones: [] },
  { id: 'chime',    name: 'Chime',     file: 'assets/audio/sfx/chime.mp3',      tones: [880, 1320] },
  { id: 'bell',     name: 'Bell',      file: 'assets/audio/sfx/bell.mp3',       tones: [660, 990, 1320] },
  { id: 'soft-pop', name: 'Soft pop',  file: 'assets/audio/sfx/soft-pop.mp3',   tones: [520] },
  { id: 'birds',    name: 'Birdsong',  file: 'assets/audio/sfx/birds.mp3',      tones: [1760, 2093] },
];
