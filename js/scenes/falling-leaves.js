const LEAF_FILES = [
  'leaf-1.png',
  'leaf-2.png',
  'leaf-3.png',
].map((f) => `assets/scenes/leaves/${f}`);

const TUNING = {
  density: 38000,         // lower = more leaves
  size: [18, 50],         // px, far -> near
  fall: [28, 75],         // px/s, far -> near
  sway: [25, 90],         // side-to-side swing in px
  swaySpeed: [0.5, 1.2],  // swings per second-ish
  spin: [-1.4, 1.4],      // radians/s
  tumble: [1.2, 3.2],     // how fast leaves "flip over" (3D effect)
  windPush: 140,          // px/s of sideways drift per unit of wind
  alpha: [0.55, 1],
};

const lerp = (a, b, t) => a + (b - a) * t;

export default {
  id: 'falling-leaves',
  name: 'Falling leaves',
  density: TUNING.density,
  ambience: 'assets/audio/sfx/wind-blowing.mp3',
  images: LEAF_FILES,
  wind: { base: 0.15, gust: 0.9, every: [5, 12] },

  spawn(p, env, initial) {
    p.z = Math.random();
    p.size = lerp(...TUNING.size, p.z);
    p.fall = lerp(...TUNING.fall, p.z) * env.rand(0.85, 1.15);
    p.sway = lerp(...TUNING.sway, p.z) * env.rand(0.7, 1.2);
    p.swaySpeed = env.rand(...TUNING.swaySpeed);
    p.phase = env.rand(0, Math.PI * 2);
    p.rot = env.rand(0, Math.PI * 2);
    p.spin = env.rand(...TUNING.spin);
    p.flip = env.rand(0, Math.PI * 2);
    p.flipSpeed = env.rand(...TUNING.tumble);
    p.alpha = lerp(...TUNING.alpha, p.z);
    p.img = env.images.length ? env.pick(env.images) : null;
    p.x = env.rand(-50, env.width + 50);
    p.y = initial ? env.rand(-env.height * 0.2, env.height) : -p.size * 2;
  },

  update(p, dt, env) {
    const swing = Math.cos(env.time * p.swaySpeed + p.phase);
    p.y += p.fall * (0.75 + 0.25 * Math.abs(swing)) * dt;
    p.x += env.wind * TUNING.windPush * (0.4 + p.z) * dt;
    p.rot += p.spin * dt;
    p.flip += p.flipSpeed * dt;
    if (p.x < -80) p.x += env.width + 160;
    if (p.x > env.width + 80) p.x -= env.width + 160;
    return p.y < env.height + p.size * 2;
  },

  draw(ctx, p, env) {
    const x = p.x + Math.sin(env.time * p.swaySpeed + p.phase) * p.sway;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(Math.cos(p.flip), 1);        
    if (p.img) {
      const ratio = p.img.naturalWidth / p.img.naturalHeight || 1;
      ctx.drawImage(p.img, (-p.size * ratio) / 2, -p.size / 2, p.size * ratio, p.size);
    } else {
      return;
    }
    ctx.restore();
  },
};
