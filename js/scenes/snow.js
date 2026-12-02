const FLAKE_FILES = [
  'snowflake-1.png',
  'snowflake-2.png',
  'snowflake-3.png',
].map((f) => `assets/scenes/snow/${f}`);

const TUNING = {
  density: 6000,
  imageFlakeShare: 0.12,
  fall: [18, 70],        
  dotRadius: [0.8, 2.6],
  imageSize: [14, 30],
  sway: [6, 22],  
};

const lerp = (a, b, t) => a + (b - a) * t;

export default {
  id: 'snow',
  name: 'Snow',
  density: TUNING.density,
  ambience: 'assets/audio/sfx/wind-blowing.mp3',  
  images: FLAKE_FILES,
  wind: { base: 0.05, gust: 0.35, every: [8, 18] },

  spawn(p, env, initial) {
    p.z = Math.random();
    p.useImage = env.images.length > 0 && p.z > 1 - TUNING.imageFlakeShare;
    p.img = p.useImage ? env.pick(env.images) : null;
    p.size = p.useImage ? lerp(...TUNING.imageSize, p.z) : lerp(...TUNING.dotRadius, p.z);
    p.fall = lerp(...TUNING.fall, p.z) * env.rand(0.8, 1.2);
    p.sway = lerp(...TUNING.sway, p.z);
    p.phase = env.rand(0, Math.PI * 2);
    p.freq = env.rand(0.3, 0.9);
    p.rot = env.rand(0, Math.PI * 2);
    p.spin = env.rand(-0.6, 0.6);
    p.alpha = lerp(0.35, 0.95, p.z);
    p.x = env.rand(0, env.width);
    p.y = initial ? env.rand(0, env.height) : -p.size * 2;
  },

  update(p, dt, env) {
    p.y += p.fall * dt;
    p.x += env.wind * 60 * (0.3 + p.z) * dt;
    p.rot += p.spin * dt;
    if (p.x < -40) p.x += env.width + 80;
    if (p.x > env.width + 40) p.x -= env.width + 80;
    return p.y < env.height + p.size * 2;
  },

  draw(ctx, p, env) {
    const x = p.x + Math.sin(env.time * p.freq + p.phase) * p.sway;
    ctx.globalAlpha = p.alpha;
    if (p.img) {
      ctx.save();
      ctx.translate(x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    } else {
      ctx.fillStyle = env.colors.onPrimary;
      ctx.beginPath();
      ctx.arc(x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};
