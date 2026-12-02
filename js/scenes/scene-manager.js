import { SCENES } from '../config/scenes.js';
import { createParticleScene } from './particles.js';

export function createSceneManager(layer, { onAmbienceChange = () => {} } = {}) {
  let current = null;
  let requestId = 0;

  async function setScene(id, intensity = 'medium') {
    if (current?.id === id) {
      if (current.intensity !== intensity) {
        current.instance?.setIntensity(intensity);
        current.intensity = intensity;
      }
      return;
    }

    const myRequest = ++requestId;
    current?.instance?.unmount();
    current = { id, intensity, instance: null };

    const entry = SCENES.find((s) => s.id === id);
    if (!entry?.load) {
      onAmbienceChange(null);
      return;
    }

    try {
      const { default: def } = await entry.load();
      if (myRequest !== requestId) return;
      const instance = entry.type === 'particles' ? createParticleScene(def, { intensity }) : null;
      current.instance = instance;
      onAmbienceChange(def.ambience ?? null);
      await instance?.mount(layer);
    } catch (err) {
      console.warn(`[scenes] could not load "${id}"`, err);
    }
  }

  return {
    setScene,
    refreshColors: () => current?.instance?.refreshColors(),
  };
}
