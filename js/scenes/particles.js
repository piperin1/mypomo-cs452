const MAX_DPR = 2;
const MAX_DT = 0.05;         
const INTENSITY = { light: 0.5, medium: 1, heavy: 1.8 };

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function readColors() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return {
    primary: get('--primary'),
    secondary: get('--secondary'),
    accent: get('--accent'),
    onPrimary: get('--on-primary'),
  };
}

export function loadImages(urls = []) {
  return Promise.all(urls.map((url) => new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  }))).then((imgs) => imgs.filter(Boolean));
}

export function createParticleScene(def, { intensity = 'medium' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas';
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const env = {
    width: 0,
    height: 0,
    time: 0,
    wind: def.wind?.base ?? 0,
    images: [],
    colors: readColors(),
    state: {},
    intensity: INTENSITY[intensity] ?? 1,
    rand,
    pick,
  };

  let particles = [];
  let frame = null;
  let last = 0;
  let mounted = false;
  let gust = 0;
  let gustTarget = 0;
  let nextGust = rand(...(def.wind?.every ?? [6, 14]));

  function targetCount() {
    return Math.round((env.width * env.height) / (def.density ?? 5000) * env.intensity);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    env.width = window.innerWidth;
    env.height = window.innerHeight;
    canvas.width = Math.round(env.width * dpr);
    canvas.height = Math.round(env.height * dpr);
    canvas.style.width = `${env.width}px`;
    canvas.style.height = `${env.height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const want = targetCount();
    while (particles.length < want) {
      const p = {};
      def.spawn(p, env, true);
      particles.push(p);
    }
    particles.length = want;
    if (reducedMotion.matches) render(0);
  }

  function updateWind(dt) {
    const w = def.wind;
    if (!w) return;
    nextGust -= dt;
    if (nextGust <= 0) {
      gustTarget = rand(-1, 1) * (w.gust ?? 0);
      nextGust = rand(...(w.every ?? [6, 14]));
    }
    gust += (gustTarget - gust) * Math.min(1, dt * 1.2);  
    gustTarget *= Math.max(0, 1 - dt * 0.35);            
    env.wind = (w.base ?? 0) + gust;
  }

  function render(dt) {
    ctx.clearRect(0, 0, env.width, env.height);
    for (const p of particles) def.draw(ctx, p, env);
    def.afterDraw?.(ctx, dt, env);
  }

  function step(now) {
    const dt = Math.min(MAX_DT, (now - last) / 1000 || 0);
    last = now;
    env.time += dt;
    updateWind(dt);
    for (const p of particles) {
      if (!def.update(p, dt, env)) def.spawn(p, env, false);
    }
    render(dt);
    frame = requestAnimationFrame(step);
  }

  function start() {
    if (frame || !mounted || document.hidden || reducedMotion.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
  }

  const onVisibility = () => (document.hidden ? stop() : start());
  const onMotionPref = () => (reducedMotion.matches ? (stop(), render(0)) : start());

  return {
    async mount(layer) {
      mounted = true;
      env.images = await loadImages(def.images);
      if (!mounted) return;               
      def.setup?.(env);
      layer.append(canvas);
      resize();
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', onVisibility);
      reducedMotion.addEventListener('change', onMotionPref);
      requestAnimationFrame(() => canvas.classList.add('is-visible'));
      if (reducedMotion.matches) render(0); 
      else start();
    },

    unmount() {
      mounted = false;
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotion.removeEventListener('change', onMotionPref);
      canvas.remove();
    },

    refreshColors() {
      env.colors = readColors();
      if (!frame) render(0);
    },

    setIntensity(level) {
      env.intensity = INTENSITY[level] ?? 1;
      resize();
    },
  };
}
