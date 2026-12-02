import { initStorage, loadPrefs, savePrefs, addSession, loadSessions } from './storage.js';
import { applyTheme, loadAllFonts } from './theme.js';
import { PomodoroTimer, MODE_LABELS } from './timer.js';
import { MusicPlayer, AmbiencePlayer, playSfx } from './audio.js';
import { mountSettings } from './settings-ui.js';
import { createSceneManager } from './scenes/scene-manager.js';
import { createCompanion } from './companion.js';
import { formatTime, dayKey } from './utils.js';

const STATUS_TEXT = {
  work: 'Time to focus',
  short_break: 'Take a short break',
  long_break: 'Take a long break',
};

/* ---------- state ---------- */

const { persistent } = initStorage();
let prefs = loadPrefs();
applyTheme(prefs);

const timer = new PomodoroTimer(prefs.timer);
const player = new MusicPlayer();
const companion = createCompanion(document.querySelector('.dial'));
const ambience = new AmbiencePlayer();
let ambienceUrl = null;
const scenes = createSceneManager(document.querySelector('#scene-layer'), {
  onAmbienceChange: (url) => { ambienceUrl = url; syncAmbience(); },
});

function applyScenePrefs() {
  scenes.setScene(prefs.scene.id, prefs.scene.intensity);
  scenes.refreshColors();
  syncAmbience();
}

async function syncAmbience() {
  ambience.setVolume(prefs.scene.soundVolume);
  if (!ambienceUrl || !prefs.scene.sound) {
    ambience.pause({ fadeMs: 600 });
    return;
  }
  await ambience.setUrl(ambienceUrl);
  if (ambience.playing) return;
  const ok = await ambience.play({ fadeMs: 2000 });
  if (!ok && ambience.lastError === 'NotAllowedError') {
    const retry = () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      syncAmbience();
    };
    window.addEventListener('pointerdown', retry, { once: true });
    window.addEventListener('keydown', retry, { once: true });
  }
}

function applyAudioPrefs() {
  player.setVolume(prefs.audio.musicVolume);
  player.setLoop(prefs.audio.loop);
  return player.setSource(prefs.audio.source).then(updateMusicButton);
}

function setPrefs(mutate) {
  mutate(prefs);
  savePrefs(prefs);
  applyTheme(prefs);
  timer.updateSettings(prefs.timer);
  applyAudioPrefs();
  applyScenePrefs();
  companion.setCompanion(prefs.companion);
}

function replacePrefs(next) {
  prefs = next;
  setPrefs(() => {});
  refreshToday();
}

/* ---------- elements ---------- */

const $ = (sel) => document.querySelector(sel);
const els = {
  time: $('#time'),
  status: $('#status'),
  start: $('#start'),
  reset: $('#reset'),
  skip: $('#skip'),
  counter: $('#counter'),
  today: $('#today'),
  ring: $('.ring-progress'),
  tabs: [...document.querySelectorAll('.mode-tab')],
  musicToggle: $('#music-toggle'),
  settingsOpen: $('#settings-open'),
  settingsClose: $('#settings-close'),
  settingsPanel: $('#settings-panel'),
  backdrop: $('#settings-backdrop'),
};

const RING_LENGTH = 2 * Math.PI * Number(els.ring.getAttribute('r'));
els.ring.style.strokeDasharray = RING_LENGTH;

/* ---------- rendering ---------- */

function renderTick({ remainingMs, progress }) {
  const text = formatTime(remainingMs);
  els.time.textContent = text;
  els.ring.style.strokeDashoffset = RING_LENGTH * progress;
  document.title = timer.running || timer.startedAt
    ? `${text} · ${MODE_LABELS[timer.mode]} — MyPomo`
    : 'MyPomo';
}

function renderMode() {
  document.body.dataset.mode = timer.mode;
  companion.setMode(timer.mode);
  els.status.textContent = STATUS_TEXT[timer.mode];
  els.tabs.forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.mode === timer.mode)));
  els.counter.textContent = timer.mode === 'work'
    ? `Pomodoro #${timer.completedWork + 1}`
    : `${timer.completedWork} done — nice work`;
}

function renderRunning() {
  els.start.textContent = timer.running ? 'Pause' : (timer.startedAt ? 'Resume' : 'Start');
  els.start.setAttribute('aria-pressed', String(timer.running));
  document.body.classList.toggle('is-running', timer.running);
}

function refreshToday() {
  const today = dayKey(new Date());
  const minutes = loadSessions()
    .filter((s) => s.type === 'work' && s.completed && dayKey(s.startedAt) === today)
    .reduce((sum, s) => sum + s.plannedMin, 0);
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  els.today.textContent = minutes
    ? `Focused today: ${hrs ? `${hrs} h ` : ''}${mins} min`
    : persistent ? '' : 'Saving is unavailable in this browser mode.';
}

function updateMusicButton() {
  els.musicToggle.hidden = !player.hasSource;
  els.musicToggle.setAttribute('aria-pressed', String(player.playing));
  els.musicToggle.setAttribute('aria-label', player.playing ? 'Pause music' : 'Play music');
}

/* ---------- timer events ---------- */

const musicAllowed = () => timer.mode === 'work' || !prefs.audio.pauseOnBreak;

timer.addEventListener('tick', (e) => renderTick(e.detail));
timer.addEventListener('modechange', () => { renderMode(); renderRunning(); });
timer.addEventListener('reset', renderRunning);

timer.addEventListener('start', async (e) => {
  renderRunning();
  if (!e.detail.resumed) playSfx(prefs.audio.startSound, prefs.audio.sfxVolume);
  if (musicAllowed()) await player.play();
  updateMusicButton();
});

timer.addEventListener('pause', () => {
  renderRunning();
  player.pause();
});

timer.addEventListener('complete', () => {
  playSfx(prefs.audio.endSound, prefs.audio.sfxVolume);
  if (!musicAllowed()) player.pause();
  renderRunning();
});

timer.addEventListener('session', (e) => {
  addSession(e.detail);
  refreshToday();
});

player.el.addEventListener('play', updateMusicButton);
player.el.addEventListener('pause', updateMusicButton);

/* ---------- controls ---------- */

els.start.addEventListener('click', () => timer.toggle());
els.reset.addEventListener('click', () => { timer.reset(); player.pause(); });
els.skip.addEventListener('click', () => timer.skip());
els.tabs.forEach((tab) => tab.addEventListener('click', () => timer.setMode(tab.dataset.mode)));
els.musicToggle.addEventListener('click', () => player.toggle());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return closeSettings();
  if (e.target.closest('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ') {
    if (e.target.closest('button, label')) return;
    e.preventDefault();
    timer.toggle();
  }
  else if (e.key.toLowerCase() === 'r') timer.reset();
  else if (e.key.toLowerCase() === 's') timer.skip();
  else if (e.key.toLowerCase() === 'm') player.toggle();
});

/* ---------- settings panel ---------- */

const settings = mountSettings(els.settingsPanel.querySelector('.settings-body'), {
  getPrefs: () => prefs,
  setPrefs,
  player,
  onDataReplaced: replacePrefs,
});

function openSettings() {
  loadAllFonts();
  settings.render();
  els.settingsPanel.classList.add('is-open');
  els.settingsPanel.inert = false;
  els.backdrop.classList.add('is-open');
  els.settingsClose.focus();
}

function closeSettings() {
  els.settingsPanel.classList.remove('is-open');
  els.settingsPanel.inert = true;
  els.backdrop.classList.remove('is-open');
  els.settingsOpen.focus({ preventScroll: true });
}

els.settingsPanel.inert = true;
els.settingsOpen.addEventListener('click', openSettings);
els.settingsClose.addEventListener('click', closeSettings);
els.backdrop.addEventListener('click', closeSettings);

/* ---------- first paint ---------- */

renderMode();
renderRunning();
renderTick({ remainingMs: timer.remainingMs, progress: 0 });
refreshToday();
applyAudioPrefs();
applyScenePrefs();
companion.setCompanion(prefs.companion);
window.addEventListener('beforeunload', (e) => {
  if (timer.running) e.preventDefault();
});
