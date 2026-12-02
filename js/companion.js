import { COMPANIONS } from './config/companions.js';
import { h } from './utils.js';

function parseSequence(seq) {
  const list = typeof seq === 'string' ? [...seq].map(Number) : seq;
  return list.map((n) => n - 1);
}

const sequenceFor = (timerMode) => (timerMode === 'work' ? 'focus' : 'break');

export function createCompanion(host) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const el = h('div', { class: 'companion', 'aria-hidden': 'true' });
  host.append(el);

  let def = null;
  let imgs = [];
  let sequences = {};
  let key = 'focus';
  let tick = 0;
  let shown = -1;
  let raf = null;
  let last = 0;
  let acc = 0;
  let loadId = 0;

  function show(frameIndex) {
    if (frameIndex === shown) return;
    imgs[shown]?.classList.remove('is-current');
    imgs[frameIndex]?.classList.add('is-current');
    shown = frameIndex;
  }

  function loop(now) {
    const frameMs = 1000 / def.fps;
    acc += Math.min(now - last, 250);  
    last = now;
    const seq = sequences[key];
    while (acc >= frameMs) {
      acc -= frameMs;
      tick = (tick + 1) % seq.length;
    }
    show(seq[tick]);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    stop();
    if (!def || !imgs.length) return;
    show(sequences[key][tick]);
    if (reducedMotion.matches || document.hidden) return;
    last = performance.now();
    acc = 0;
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = null;
  }

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reducedMotion.addEventListener('change', start);

  return {
  
    async setCompanion(id) {
      if (def?.id === id || (!def && id === 'none')) return;
      const myLoad = ++loadId;
      stop();
      el.classList.remove('is-visible');
      const next = COMPANIONS.find((c) => c.id === id && c.frames);
      if (!next) {
        def = null;
        imgs = [];
        el.replaceChildren();
        return;
      }

      const loaded = await Promise.all(next.frames.map((src) => {
        const img = h('img', { src, alt: '', draggable: false, decoding: 'async' });
        return img.decode().then(() => img, () => {
          console.warn(`[companion] missing frame ${src}`);
          return img;
        });
      }));
      if (myLoad !== loadId) return; 

      def = next;
      imgs = loaded;
      sequences = Object.fromEntries(
        Object.entries(def.sequences).map(([k, seq]) => [k, parseSequence(seq)]));
      shown = -1;
      tick = 0;
      el.replaceChildren(...imgs);
      start();
      requestAnimationFrame(() => el.classList.add('is-visible'));
    },

    setMode(timerMode) {
      const next = sequenceFor(timerMode);
      if (next === key) return;
      key = next;
      tick = 0;
      el.dataset.sequence = key;
      start();
    },
  };
}
