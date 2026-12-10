import { SOUNDS } from './config/sounds.js';
import { TRACKS } from './config/tracks.js';
import { getTrack } from './music-store.js';
import { clamp } from './utils.js';

let audioCtx = null;

function playTones(freqs, volume) {
  if (!freqs.length) return;
  audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
  const now = audioCtx.currentTime;
  freqs.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const t = now + i * 0.16;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.25 * volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 1);
  });
}

export async function playSfx(id, volume = 0.7) {
  const sound = SOUNDS.find((s) => s.id === id);
  if (!sound || sound.id === 'none') return;
  if (sound.file) {
    try {
      const el = new Audio(sound.file);
      el.volume = clamp(volume, 0, 1);
      await el.play();
      return;
    } catch {
      
    }
  }
  playTones(sound.tones, volume);
}

/* ---------- music ---------- */

export class MusicPlayer {
  constructor() {
    this.el = new Audio();
    this.el.preload = 'none';
    this.el.loop = true;
    this.volume = 0.5;
    this.source = { kind: 'none' };
    this._objectUrl = null;
    this._pendingUrl = null;     
    this._fade = null;
  }

  get hasSource() {
    return this.source.kind !== 'none' && Boolean(this._pendingUrl || this.el.getAttribute('src'));
  }

  get playing() {
    return !this.el.paused;
  }

  async setSource(source) {
    const same = source.kind === this.source.kind && source.trackId === this.source.trackId;
    if (same && (source.kind === 'none' || this.hasSource)) return true;

    const wasPlaying = this.playing;
    this.stop();
    this._releaseUrl();
    this.el.removeAttribute('src');
    this._pendingUrl = null;
    this.source = { kind: 'none' };

    let url = null;
    if (source.kind === 'builtin') {
      url = TRACKS.find((t) => t.id === source.trackId)?.file ?? null;
    } else if (source.kind === 'upload') {
      const record = await getTrack(source.trackId).catch(() => null);
      if (record) url = this._objectUrl = URL.createObjectURL(record.blob);
    }
    if (!url) return source.kind === 'none';

    this.source = { ...source };
    this._pendingUrl = url;
    if (wasPlaying) this.play();
    return true;
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (!this._fade) this.el.volume = this.volume;
  }

  setLoop(loop) {
    this.el.loop = loop;
  }

  async play({ fadeMs = 1200 } = {}) {
    if (!this.hasSource) return false;
    if (this._pendingUrl) {
      this.el.src = this._pendingUrl; 
      this._pendingUrl = null;
    }
    this._cancelFade();
    if (this.el.paused) this.el.volume = 0;
    try {
      await this.el.play();
      this.lastError = null;
    } catch (err) {
      this.lastError = err.name;  
      if (err.name !== 'NotAllowedError') console.warn('[audio] playback failed', err);
      return false;
    }
    this._fadeTo(this.volume, fadeMs);
    return true;
  }

  pause({ fadeMs = 1200 } = {}) {
    if (this.el.paused) return;
    this._fadeTo(0, fadeMs, () => this.el.pause());
  }

  toggle() {
    this.playing ? this.pause() : this.play();
  }

  stop() {
    this._cancelFade();
    this.el.pause();
    try { this.el.currentTime = 0; } catch { /* no source loaded */ }
  }

  _fadeTo(target, ms, onDone) {
    this._cancelFade();
    const from = this.el.volume;
    const t0 = performance.now();
    this._fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      this.el.volume = clamp(from + (target - from) * k, 0, 1);
      if (k === 1) {
        this._cancelFade();
        onDone?.();
      }
    }, 30);
  }

  _cancelFade() {
    clearInterval(this._fade);
    this._fade = null;
  }

  _releaseUrl() {
    if (this._objectUrl) URL.revokeObjectURL(this._objectUrl);
    this._objectUrl = null;
  }
}

/* ---------- scene ambience ---------- */

const SILENCE_THRESHOLD = 0.003; 
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function audibleRange(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const loud = (i) => channels.some((ch) => Math.abs(ch[i]) > SILENCE_THRESHOLD);
  let first = 0;
  let last = buffer.length - 1;
  while (first < last && !loud(first)) first++;
  while (last > first && !loud(last)) last--;
  return { start: first / buffer.sampleRate, end: (last + 1) / buffer.sampleRate };
}

function fadeCurve(direction, steps = 64) {
  const curve = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const x = (i / (steps - 1)) * (Math.PI / 2);
    curve[i] = direction === 'in' ? Math.sin(x) : Math.cos(x);
  }
  return curve;
}

export class AmbiencePlayer {
  constructor({ crossfadeSec = 2.5 } = {}) {
    this.crossfadeSec = crossfadeSec;
    this.volume = 0.4;
    this.url = null;
    this.buffer = null;
    this.range = null;
    this.lastError = null;
    this.ctx = null;
    this.master = null;
    this._wanted = false;  
    this._active = false;     
    this._sources = [];
    this._nextStart = 0;
    this._schedTimer = null;
    this._stopTimer = null;
  }

  get playing() {
    return this._wanted;
  }

  _ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  async setUrl(url) {
    if (url === this.url) return Boolean(this.buffer);
    this.stop();
    this.url = url;
    this.buffer = null;
    this.lastError = null;
    if (!url) return false;

    const ctx = this._ensureContext();
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
      if (this.url !== url) return false;        
      this.buffer = decoded;
      this.range = audibleRange(decoded);
      return true;
    } catch (err) {
      if (this.url === url) {
        this.lastError = 'LoadError';
        console.warn(`[audio] could not load ambience "${url}"`, err);
      }
      return false;
    }
  }

  async play({ fadeMs = 2000 } = {}) {
    if (!this.buffer) {
      this.lastError ??= 'NoSource';
      return false;
    }
    const ctx = this._ensureContext();
    if (ctx.state !== 'running') {
      try { await Promise.race([ctx.resume(), wait(300)]); } catch { }
    }
    if (ctx.state !== 'running') {
      this.lastError = 'NotAllowedError';   
      return false;
    }
    this.lastError = null;
    clearTimeout(this._stopTimer);
    this._wanted = true;
    if (!this._active) {
      this._active = true;
      this._nextStart = ctx.currentTime + 0.05;
      this._schedule();
    }
    this._rampMaster(this.volume, fadeMs);
    return true;
  }

  pause({ fadeMs = 1200 } = {}) {
    if (!this._wanted) return;
    this._wanted = false;
    this._rampMaster(0, fadeMs);
    clearTimeout(this._stopTimer);
    this._stopTimer = setTimeout(() => this._halt(), fadeMs + 50);
  }

  toggle() {
    this._wanted ? this.pause() : this.play();
  }

  stop() {
    this._wanted = false;
    clearTimeout(this._stopTimer);
    this._halt();
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.value = 0;
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this._wanted) this._rampMaster(this.volume, 80);
  }

  /* ---------- internals ---------- */
  _schedule() {
    const { start, end } = this.range;
    const segment = end - start;
    const fade = Math.min(this.crossfadeSec, segment / 3);
    const lookahead = segment * 1.5;

    while (this._nextStart < this.ctx.currentTime + lookahead) {
      const t = this._nextStart;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = this.buffer;
      src.connect(gain).connect(this.master);
      gain.gain.setValueCurveAtTime(fadeCurve('in'), t, fade);
      gain.gain.setValueCurveAtTime(fadeCurve('out'), t + segment - fade, fade);
      src.start(t, start, segment);
      src.onended = () => {
        this._sources = this._sources.filter((s) => s !== src);
        gain.disconnect();
      };
      this._sources.push(src);
      this._nextStart = t + segment - fade; 
    }
    this._schedTimer = setTimeout(() => this._schedule(), 1000);
  }

  _halt() {
    clearTimeout(this._schedTimer);
    this._schedTimer = null;
    for (const src of this._sources) {
      try { src.stop(); } catch { }
    }
    this._sources = [];
    this._active = false;
  }

  _rampMaster(target, ms) {
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(target, now + Math.max(0.01, ms / 1000));
  }
}
