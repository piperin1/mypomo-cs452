const TUNING = {
  density: 2600,          // lower = more drops
  speed: [700, 1500],     // px/s, far drop -> near drop
  length: [8, 26],        // streak length, far -> near
  width: [0.6, 1.4],
  alpha: [0.12, 0.4],
  windSlant: 0.45,        // how much wind tilts the rain
  splashChance: 0.35,     // chance a near drop splashes at the bottom
};

const lerp = (a, b, t) => a + (b - a) * t;

export default {
  id: 'rain',
  name: 'Rain',
  density: TUNING.density,
  ambience: 'assets/audio/sfx/light-rain.mp3',
  wind: { base: 0.12, gust: 0.5, every: [7, 16] },

  setup(env) {
    env.state.splashes = [];
  },

  spawn(p, env, initial) {
    p.z = Math.random() ** 1.5;          
    p.speed = lerp(...TUNING.speed, p.z) * env.rand(0.9, 1.1);
    p.len = lerp(...TUNING.length, p.z);
    p.width = lerp(...TUNING.width, p.z);
    p.alpha = lerp(...TUNING.alpha, p.z);
    p.x = env.rand(-env.width * 0.2, env.width * 1.2);
    p.y = initial ? env.rand(-env.height, env.height) : env.rand(-env.height * 0.3, -p.len);
    p.groundY = env.height - env.rand(0, 40) * (1 - p.z);
  },

  update(p, dt, env) {
    p.vx = env.wind * TUNING.windSlant * p.speed;
    p.x += p.vx * dt;
    p.y += p.speed * dt;
    if (p.y >= p.groundY) {
      if (p.z > 0.55 && Math.random() < TUNING.splashChance) {
        env.state.splashes.push({ x: p.x, y: p.groundY, age: 0, size: 2 + p.z * 4, alpha: p.alpha });
      }
      return false;
    }
    return true;
  },

  draw(ctx, p, env) {
    const dx = (p.vx / p.speed) * p.len;
    ctx.strokeStyle = env.colors.onPrimary;
    ctx.globalAlpha = p.alpha;
    ctx.lineWidth = p.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - dx, p.y - p.len);
    ctx.stroke();
    ctx.globalAlpha = 1;
  },

  afterDraw(ctx, dt, env) {
    const splashes = env.state.splashes;
    ctx.strokeStyle = env.colors.onPrimary;
    ctx.lineWidth = 0.8;
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.age += dt;
      const t = s.age / 0.35;
      if (t >= 1) { splashes.splice(i, 1); continue; }
      ctx.globalAlpha = s.alpha * (1 - t);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.size * (0.4 + t * 1.6), s.size * 0.35 * (0.4 + t), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
};
