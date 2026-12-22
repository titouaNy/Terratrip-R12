// Petits éléments d'interface partagés : icônes au trait (SVG), anneau de progression.

const P = {
  home: '<path d="M3 11 12 4l9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5Z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5Z"/><path d="M11 19c.6.7 1.4 1 2 0"/>',
  route: '<circle cx="6" cy="18" r="2.2"/><path d="M8 18h7.5a3.5 3.5 0 0 0 0-7H8.5a3.5 3.5 0 0 1 0-7H16"/><path d="M16 2v6l4-3Z" fill="currentColor"/>',
  device: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="9" y="8" width="9" height="6" rx="1"/><path d="M5.5 9h1.5M5.5 12h1.5M5.5 15h1.5M10 17h7"/>',
  sheet: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4"/><path d="M9 11h6M9 14.5h6M9 18h3.5"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  play: '<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor" stroke="none"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="m12 15 4-6"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8Z"/>',
  tulip: '<circle cx="12" cy="19" r="2"/><path d="M12 17V6"/><path d="m8.5 9.5 3.5-4 3.5 4"/><path d="M12 12 6 9"/>',
  stopwatch: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M10 3h4M12 3v2.5M18.5 6.5l1.3-1.3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2 2 0 0 1-3-3l7.5-7.5"/><path d="M14.5 6.5 17 4a4 4 0 0 1 3 3l-2.5 2.5"/>',
  probe: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 4.5v3M12 16.5v3M4.5 12h3M16.5 12h3"/>',
  swap: '<path d="M7 4v14M3.5 14.5 7 18l3.5-3.5"/><path d="M17 20V6M13.5 9.5 17 6l3.5 3.5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7Z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  sparkle: '<path d="M12 3.5 13.8 10 20.5 12l-6.7 2L12 20.5 10.2 14 3.5 12l6.7-2Z"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  voice: '<circle cx="9" cy="8" r="3.6"/><path d="M2.8 20c.5-3.8 3-5.8 6.2-5.8s5.7 2 6.2 5.8"/><path d="M16 5.5a4.5 4.5 0 0 1 0 5M19 3.5a8 8 0 0 1 0 9"/>',
  novoice: '<circle cx="9" cy="8" r="3.6"/><path d="M2.8 20c.5-3.8 3-5.8 6.2-5.8s5.7 2 6.2 5.8"/><path d="m16.5 6 4.5 4.5M21 6l-4.5 4.5"/>',
  menu: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  piston: '<rect x="6.5" y="3" width="11" height="8" rx="1.6"/><path d="M6.5 6h11M6.5 8.5h11M10.5 11l-1.2 6.5M13.5 11l1.2 6.5"/><circle cx="12" cy="18.8" r="2.2"/>',
};

export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] || P.sparkle}</svg>`;

/** Anneau de progression (0..1) avec un texte au centre ; il se remplit à l'affichage. */
export function ring(frac, label, size = 64) {
  const r = 26, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  return `<svg class="ring" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" style="--c:${c.toFixed(1)};--off:${(c * (1 - f)).toFixed(1)}">
    <defs><linearGradient id="ringG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset=".6" stop-color="#f4c20d"/><stop offset="1" stop-color="#e0302a"/></linearGradient></defs>
    <circle cx="32" cy="32" r="${r}" class="ring-bg"/>
    <circle cx="32" cy="32" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)}" transform="rotate(-90 32 32)"/>
    <text x="32" y="37" text-anchor="middle">${label}</text></svg>`;
}
