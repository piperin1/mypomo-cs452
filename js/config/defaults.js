export const SCHEMA_VERSION = 1;

export const DEFAULT_PREFS = {
  colors: {
    presetId: 'forest',
    primary: '#26322A',
    secondary: '#3F5544',
    accent: '#E8B04B',
  },
  font: 'fraunces',
  timer: {
    workMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    longBreakEvery: 4,
    autoStartNext: false,
  },
  audio: {
    source: { kind: 'none' },
    musicVolume: 0.5,
    loop: true,
    pauseOnBreak: true,
    startSound: 'soft-pop',
    endSound: 'chime',
    sfxVolume: 0.7,
  },
  companion: 'cat',        
  scene: {
    id: 'none',           
    intensity: 'medium',  
    sound: true,            
    soundVolume: 0.4,
  },
};
