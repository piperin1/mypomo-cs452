import { uid } from './utils.js';

export const MODE_LABELS = {
  work: 'Focus',
  short_break: 'Short break',
  long_break: 'Long break',
};

export class PomodoroTimer extends EventTarget {
  constructor(settings) {
    super();
    this.settings = { ...settings };
    this.mode = 'work';
    this.completedWork = 0;
    this.running = false;
    this.remainingMs = this.durationFor('work');
    this.endAt = null;
    this.startedAt = null;
    this._interval = null;
  }

  durationFor(mode) {
    const s = this.settings;
    const minutes = mode === 'work' ? s.workMin
      : mode === 'short_break' ? s.shortBreakMin
      : s.longBreakMin;
    return Math.max(1, Math.round(minutes * 60_000));
  }
  get totalMs() { return this.durationFor(this.mode); }
  get progress() { return 1 - this.remainingMs / this.totalMs; }

  start() {
    if (this.running || this.remainingMs <= 0) return;
    const resumed = this.startedAt !== null;
    this.startedAt ??= new Date();
    this.running = true;
    this.endAt = Date.now() + this.remainingMs;
    this._interval = setInterval(() => this._tick(), 250);
    this._emit('start', { mode: this.mode, resumed });
    this._tick();
  }

  pause() {
    if (!this.running) return;
    this._tick();
    this._stop();
    this._emit('pause', { mode: this.mode });
  }

  toggle() {
    this.running ? this.pause() : this.start();
  }

  reset() {
    this._stop();
    this.remainingMs = this.totalMs;
    this.startedAt = null;
    this._emit('reset', { mode: this.mode });
    this._emitTick();
  }

  skip() {
    this._stop();
    if (this.startedAt) this._record(false);
    this._advance(false);
  }

  setMode(mode) {
    if (!(mode in MODE_LABELS) || mode === this.mode) return;
    this._stop();
    if (this.startedAt) this._record(false);
    this._enter(mode);
  }

  updateSettings(settings) {
    this.settings = { ...settings };
    if (!this.running && !this.startedAt) {
      this.remainingMs = this.totalMs;
      this._emitTick();
    }
  }

  _tick() {
    if (!this.running) return;
    this.remainingMs = Math.max(0, this.endAt - Date.now());
    this._emitTick();
    if (this.remainingMs === 0) this._complete();
  }

  _complete() {
    this._stop();
    const session = this._record(true);
    const finishedMode = this.mode;
    this._advance(true);
    this._emit('complete', { mode: finishedMode, session });
    if (this.settings.autoStartNext) this.start();
  }

  _record(completed) {
    const now = new Date();
    const session = {
      id: uid(),
      type: this.mode,
      plannedMin: this.totalMs / 60_000,
      startedAt: (this.startedAt ?? now).toISOString(),
      endedAt: now.toISOString(),
      completed,
    };
    this._emit('session', session);
    return session;
  }

  _advance(finishedNaturally) {
    let next = 'work';
    if (this.mode === 'work') {
      if (finishedNaturally) this.completedWork += 1;
      const every = Math.max(1, this.settings.longBreakEvery);
      next = finishedNaturally && this.completedWork % every === 0 ? 'long_break' : 'short_break';
    }
    this._enter(next);
  }

  _enter(mode) {
    this.mode = mode;
    this.remainingMs = this.totalMs;
    this.startedAt = null;
    this._emit('modechange', { mode, completedWork: this.completedWork });
    this._emitTick();
  }

  _stop() {
    clearInterval(this._interval);
    this._interval = null;
    this.running = false;
    this.endAt = null;
  }

  _emitTick() {
    this._emit('tick', { remainingMs: this.remainingMs, totalMs: this.totalMs, progress: this.progress });
  }

  _emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }
}
