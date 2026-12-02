import { PALETTES } from './config/palettes.js';
import { FONTS } from './config/fonts.js';
import { SOUNDS } from './config/sounds.js';
import { TRACKS } from './config/tracks.js';
import { SCENES, INTENSITIES } from './config/scenes.js';
import { COMPANIONS } from './config/companions.js';
import { paletteWarnings } from './theme.js';
import { playSfx } from './audio.js';
import { exportData, importData, resetAll, loadPrefs } from './storage.js';
import { listTracks, saveTrack, deleteTrack, usedBytes, MAX_TOTAL_BYTES } from './music-store.js';
import { h, clamp, formatBytes, dayKey } from './utils.js';

export function mountSettings(body, ctx) {
  const prefs = () => ctx.getPrefs();

  async function render() {
    body.replaceChildren(
      colorsSection(),
      fontSection(),
      companionSection(),
      sceneSection(),
      timerSection(),
      soundSection(),
      await musicSection(),
      dataSection(),
    );
  }

  const section = (title, ...children) =>
    h('section', { class: 'settings-section' }, h('h3', {}, title), ...children);

  const message = () => h('p', { class: 'settings-message', role: 'status' });
  const say = (el, text, kind = 'info') => { el.textContent = text; el.dataset.kind = kind; };

  /* ---------- colors ---------- */

  function colorsSection() {
    const warnings = h('div', { class: 'settings-warnings' });

    const swatches = PALETTES.map((p) =>
      h('button', {
        class: 'swatch',
        type: 'button',
        title: p.name,
        'aria-label': `${p.name} palette`,
        'data-preset': p.id,
        onclick: () => {
          ctx.setPrefs((pr) => { pr.colors = { presetId: p.id, primary: p.primary, secondary: p.secondary, accent: p.accent }; });
          refresh();
          syncInputs();
        },
      },
      h('span', { class: 'swatch-colors' },
        h('i', { style: { background: p.primary } }),
        h('i', { style: { background: p.secondary } }),
        h('i', { style: { background: p.accent } })),
      h('span', { class: 'swatch-name' }, p.name)));

    const inputs = {};
    const colorField = (key, label) => {
      inputs[key] = h('input', {
        type: 'color',
        value: prefs().colors[key],
        oninput: (e) => {
          ctx.setPrefs((pr) => { pr.colors[key] = e.target.value; pr.colors.presetId = 'custom'; });
          refresh();
        },
      });
      return h('label', { class: 'color-field' }, inputs[key], h('span', {}, label));
    };

    function syncInputs() {
      for (const [key, input] of Object.entries(inputs)) input.value = prefs().colors[key];
    }

    function refresh() {
      const { presetId } = prefs().colors;
      swatches.forEach((s) => s.classList.toggle('is-active', s.dataset.preset === presetId));
      warnings.replaceChildren(...paletteWarnings(prefs().colors).map((w) => h('p', {}, w)));
    }
    refresh();

    return section('Colors',
      h('div', { class: 'swatch-grid' }, swatches),
      h('p', { class: 'settings-label' }, 'Custom'),
      h('div', { class: 'color-row' },
        colorField('primary', 'Background'),
        colorField('secondary', 'Panels'),
        colorField('accent', 'Accent')),
      warnings);
  }

  /* ---------- font ---------- */

  function fontSection() {
    const cards = FONTS.map((f) =>
      h('button', {
        class: 'font-card' + (prefs().font === f.id ? ' is-active' : ''),
        type: 'button',
        'data-font': f.id,
        onclick: () => {
          ctx.setPrefs((pr) => { pr.font = f.id; });
          cards.forEach((c) => c.classList.toggle('is-active', c.dataset.font === f.id));
        },
      },
      h('span', { class: 'font-sample', style: { fontFamily: f.css } }, '25:00'),
      h('span', { class: 'font-name' }, f.name)));

    return section('Font', h('div', { class: 'font-grid' }, cards));
  }

  /* ---------- companion ---------- */

  function companionSection() {
    const cards = COMPANIONS.map((c) =>
      h('button', {
        class: 'scene-card' + (prefs().companion === c.id ? ' is-active' : ''),
        type: 'button',
        'data-companion': c.id,
        onclick: () => {
          ctx.setPrefs((pr) => { pr.companion = c.id; });
          cards.forEach((card) => card.classList.toggle('is-active', card.dataset.companion === c.id));
        },
      }, c.name));
    return section('Companion', h('div', { class: 'scene-grid' }, cards));
  }

  /* ---------- background scene ---------- */

  function sceneSection() {
    const cards = SCENES.map((sc) =>
      h('button', {
        class: 'scene-card' + (prefs().scene.id === sc.id ? ' is-active' : ''),
        type: 'button',
        'data-scene': sc.id,
        onclick: () => {
          ctx.setPrefs((pr) => { pr.scene.id = sc.id; });
          cards.forEach((c) => c.classList.toggle('is-active', c.dataset.scene === sc.id));
        },
      }, sc.name));

    return section('Background scene',
      h('div', { class: 'scene-grid' }, cards),
      h('label', { class: 'field' },
        h('span', {}, 'Amount'),
        h('select', {
          onchange: (e) => ctx.setPrefs((pr) => { pr.scene.intensity = e.target.value; }),
        }, INTENSITIES.map((i) => h('option', { value: i.id, selected: prefs().scene.intensity === i.id }, i.name)))),
      checkbox('Play scene sound (rain, wind)', prefs().scene.sound,
        (on) => ctx.setPrefs((pr) => { pr.scene.sound = on; })),
      slider('Scene sound volume', prefs().scene.soundVolume,
        (v) => ctx.setPrefs((pr) => { pr.scene.soundVolume = v; })),
      h('p', { class: 'settings-hint' }, 'Scenes pause in background tabs and stay still if your device is set to reduce motion.'));
  }

  /* ---------- timer ---------- */

  function timerSection() {
    const t = prefs().timer;
    const numberField = (key, label, min, max) =>
      h('label', { class: 'field' },
        h('span', {}, label),
        h('input', {
          type: 'number', min, max, step: 1, value: t[key], inputmode: 'numeric',
          onchange: (e) => {
            const value = clamp(Math.round(Number(e.target.value) || min), min, max);
            e.target.value = value;
            ctx.setPrefs((pr) => { pr.timer[key] = value; });
          },
        }));

    return section('Timer',
      h('div', { class: 'field-grid' },
        numberField('workMin', 'Focus (min)', 1, 180),
        numberField('shortBreakMin', 'Short break (min)', 1, 60),
        numberField('longBreakMin', 'Long break (min)', 1, 90),
        numberField('longBreakEvery', 'Long break every', 1, 12)),
      checkbox('Start the next interval automatically', t.autoStartNext,
        (on) => ctx.setPrefs((pr) => { pr.timer.autoStartNext = on; })));
  }

  /* ---------- sound effects ---------- */

  function soundSection() {
    const a = prefs().audio;
    const soundSelect = (key, label) =>
      h('label', { class: 'field' },
        h('span', {}, label),
        h('div', { class: 'inline' },
          h('select', {
            onchange: (e) => ctx.setPrefs((pr) => { pr.audio[key] = e.target.value; }),
          }, SOUNDS.map((s) => h('option', { value: s.id, selected: a[key] === s.id }, s.name))),
          h('button', {
            class: 'small-btn', type: 'button',
            onclick: () => playSfx(prefs().audio[key], prefs().audio.sfxVolume),
          }, 'Test')));

    return section('Sound effects',
      soundSelect('startSound', 'When a timer starts'),
      soundSelect('endSound', 'When a timer ends'),
      slider('Volume', a.sfxVolume, (v) => ctx.setPrefs((pr) => { pr.audio.sfxVolume = v; })));
  }

  /* ---------- music ---------- */

  async function musicSection() {
    const a = prefs().audio;
    const status = message();
    let tracks = [];
    try {
      tracks = await listTracks();
    } catch (err) {
      say(status, err.message, 'error');
    }
    const used = tracks.reduce((sum, t) => sum + t.size, 0);
    const current = `${a.source.kind}:${a.source.trackId ?? ''}`;

    const sourceSelect = h('select', {
      onchange: async (e) => {
        const [kind, trackId] = e.target.value.split(':');
        const source = kind === 'none' ? { kind } : { kind, trackId };
        ctx.setPrefs((pr) => { pr.audio.source = source; });
      },
    },
    h('option', { value: 'none:', selected: current === 'none:' }, 'No music'),
    TRACKS.length && h('optgroup', { label: 'Built-in' },
      TRACKS.map((t) => h('option', { value: `builtin:${t.id}`, selected: current === `builtin:${t.id}` }, t.name))),
    tracks.length && h('optgroup', { label: 'Your uploads' },
      tracks.map((t) => h('option', { value: `upload:${t.id}`, selected: current === `upload:${t.id}` }, t.name))));

    const fileInput = h('input', {
      type: 'file', accept: 'audio/*', multiple: true, class: 'visually-hidden',
      onchange: async (e) => {
        const files = [...e.target.files];
        e.target.value = '';
        let added = 0;
        const errors = [];
        say(status, `Saving ${files.length} file${files.length === 1 ? '' : 's'}…`);
        for (const file of files) {
          try {
            const saved = await saveTrack(file);
            added += 1;
            if (prefs().audio.source.kind === 'none') {
              ctx.setPrefs((pr) => { pr.audio.source = { kind: 'upload', trackId: saved.id }; });
            }
          } catch (err) {
            errors.push(err.message);
          }
        }
        await rerenderMusic();
        const msg = body.querySelector('.music-section .settings-message');
        if (errors.length) say(msg, `${added ? `Added ${added}. ` : ''}${errors.join(' ')}`, 'error');
        else say(msg, `Added ${added} track${added === 1 ? '' : 's'}.`);
      },
    });

    const trackList = h('ul', { class: 'track-list' },
      tracks.length
        ? tracks.map((t) => h('li', { class: 'track' },
            h('span', { class: 'track-name', title: t.name }, t.name),
            h('span', { class: 'track-size' }, formatBytes(t.size)),
            h('button', {
              class: 'small-btn danger', type: 'button', 'aria-label': `Delete ${t.name}`,
              onclick: async () => {
                if (!confirm(`Delete "${t.name}"?`)) return;
                const src = prefs().audio.source;
                if (src.kind === 'upload' && src.trackId === t.id) {
                  ctx.setPrefs((pr) => { pr.audio.source = { kind: 'none' }; });
                }
                await deleteTrack(t.id);
                await rerenderMusic();
              },
            }, 'Delete')))
        : h('li', { class: 'track empty' }, 'No uploads yet.'));

    const usage = h('div', { class: 'usage' },
      h('div', { class: 'usage-bar' }, h('i', { style: { width: `${Math.min(100, (used / MAX_TOTAL_BYTES) * 100)}%` } })),
      h('span', {}, `${formatBytes(used)} of ${formatBytes(MAX_TOTAL_BYTES)} used`));

    const previewBtn = h('button', {
      class: 'small-btn', type: 'button',
      onclick: async () => {
        if (ctx.player.playing) ctx.player.pause({ fadeMs: 300 });
        else if (!(await ctx.player.play({ fadeMs: 300 }))) say(status, 'Pick a track first.', 'error');
      },
    }, 'Play / pause');

    return h('section', { class: 'settings-section music-section' },
      h('h3', {}, 'Music'),
      h('label', { class: 'field' }, h('span', {}, 'Background music'),
        h('div', { class: 'inline' }, sourceSelect, previewBtn)),
      h('label', { class: 'upload-btn' }, fileInput, 'Upload audio files'),
      status,
      trackList,
      usage,
      slider('Volume', a.musicVolume, (v) => ctx.setPrefs((pr) => { pr.audio.musicVolume = v; })),
      checkbox('Loop the track', a.loop, (on) => ctx.setPrefs((pr) => { pr.audio.loop = on; })),
      checkbox('Pause music during breaks', a.pauseOnBreak, (on) => ctx.setPrefs((pr) => { pr.audio.pauseOnBreak = on; })));
  }

  async function rerenderMusic() {
    const old = body.querySelector('.music-section');
    if (old) old.replaceWith(await musicSection());
  }

  /* ---------- data ---------- */

  function dataSection() {
    const status = message();

    const importInput = h('input', {
      type: 'file', accept: 'application/json,.json', class: 'visually-hidden',
      onchange: async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
          const result = importData(await file.text());
          ctx.onDataReplaced(result.prefs);
          await render();
          const msg = body.querySelector('.data-section .settings-message');
          say(msg, `Imported settings and ${result.imported} session${result.imported === 1 ? '' : 's'}`
            + (result.skipped ? ` (${result.skipped} invalid entries skipped).` : '.'));
        } catch (err) {
          say(status, err.message, 'error');
        }
      },
    });

    return h('section', { class: 'settings-section data-section' },
      h('h3', {}, 'Your data'),
      h('p', { class: 'settings-hint' },
        'Settings and history are saved in this browser only. Export a backup to move them to another device. Uploaded music is not included.'),
      h('div', { class: 'button-row' },
        h('button', {
          class: 'small-btn', type: 'button',
          onclick: () => {
            const blob = new Blob([exportData()], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            h('a', { href: url, download: `mypomo-backup-${dayKey(new Date())}.json` }).click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            say(status, 'Backup downloaded.');
          },
        }, 'Export backup'),
        h('label', { class: 'small-btn' }, importInput, 'Import backup'),
        h('button', {
          class: 'small-btn danger', type: 'button',
          onclick: async () => {
            if (!confirm('Reset all settings and erase your session history? Uploaded music is kept.')) return;
            resetAll();
            ctx.onDataReplaced(loadPrefs());
            await render();
          },
        }, 'Reset everything')),
      status);
  }

  /* ---------- small controls ---------- */

  function checkbox(label, checked, onChange) {
    return h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }),
      h('span', {}, label));
  }

  function slider(label, value, onChange) {
    const out = h('output', {}, `${Math.round(value * 100)}%`);
    return h('label', { class: 'field' },
      h('span', {}, label),
      h('div', { class: 'inline' },
        h('input', {
          type: 'range', min: 0, max: 1, step: 0.01, value,
          oninput: (e) => { out.textContent = `${Math.round(e.target.value * 100)}%`; onChange(Number(e.target.value)); },
        }),
        out));
  }

  return { render };
}
