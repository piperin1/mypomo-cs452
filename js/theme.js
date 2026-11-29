import { FONTS, fontUrl } from './config/fonts.js';
// These functions are developed with the assistance of AI
const DARK_TEXT = '#1B1B1F';
const LIGHT_TEXT = '#FAF8F3';

export function hexToRgb(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function readableTextOn(bg) {
  return contrastRatio(bg, LIGHT_TEXT) >= contrastRatio(bg, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
}

export function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex(ca.map((v, i) => v + (cb[i] - v) * t));
}

export function applyColors({ primary, secondary, accent }) {
  const root = document.documentElement.style;
  const onPrimary = readableTextOn(primary);
  root.setProperty('--primary', primary);
  root.setProperty('--secondary', secondary);
  root.setProperty('--accent', accent);
  root.setProperty('--on-primary', onPrimary);
  root.setProperty('--on-secondary', readableTextOn(secondary));
  root.setProperty('--on-accent', readableTextOn(accent));
  root.setProperty('--muted', mix(onPrimary, primary, 0.4));
  root.setProperty('--track', mix(primary, onPrimary, 0.12));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', primary);
}

export function paletteWarnings({ primary, secondary, accent }) {
  const warnings = [];
  if (contrastRatio(primary, accent) < 2) warnings.push('The accent color is close to the background, so the progress ring may be hard to see.');
  if (contrastRatio(primary, secondary) < 1.15) warnings.push('Primary and secondary are nearly identical, so panels will blend into the background.');
  return warnings;
}

const loadedFonts = new Set();

export function loadFont(id) {
  const font = FONTS.find((f) => f.id === id);
  const url = font && fontUrl(font);
  if (!url || loadedFonts.has(id)) return;
  loadedFonts.add(id);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url }));
}

export function loadAllFonts() {
  FONTS.forEach((f) => loadFont(f.id));
}

export function applyFont(id) {
  const font = FONTS.find((f) => f.id === id) ?? FONTS[0];
  loadFont(font.id);
  document.documentElement.style.setProperty('--font-display', font.css);
}

export function applyTheme(prefs) {
  applyColors(prefs.colors);
  applyFont(prefs.font);
}
