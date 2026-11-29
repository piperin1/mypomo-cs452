export const FONTS = [
  { id: 'fraunces',      name: 'Fraunces',          css: "'Fraunces', Georgia, serif",            family: 'Fraunces:wght@300;500' },
  { id: 'playfair',      name: 'Playfair Display',  css: "'Playfair Display', Georgia, serif",    family: 'Playfair+Display:wght@400;500' },
  { id: 'dm-serif',      name: 'DM Serif Display',  css: "'DM Serif Display', Georgia, serif",    family: 'DM+Serif+Display' },
  { id: 'quicksand',     name: 'Quicksand',         css: "'Quicksand', system-ui, sans-serif",    family: 'Quicksand:wght@300;500' },
  { id: 'nunito',        name: 'Nunito',            css: "'Nunito', system-ui, sans-serif",       family: 'Nunito:wght@300;500' },
  { id: 'inter',         name: 'Inter',             css: "'Inter', system-ui, sans-serif",        family: 'Inter:wght@300;500' },
  { id: 'space-grotesk', name: 'Space Grotesk',     css: "'Space Grotesk', system-ui, sans-serif", family: 'Space+Grotesk:wght@300;500' },
  { id: 'jetbrains',     name: 'JetBrains Mono',    css: "'JetBrains Mono', ui-monospace, monospace", family: 'JetBrains+Mono:wght@300;500' },
  { id: 'system',        name: 'System default',    css: 'system-ui, sans-serif',                 family: null },
];

export const fontUrl = (font) =>
  font.family ? `https://fonts.googleapis.com/css2?family=${font.family}&display=swap` : null;
