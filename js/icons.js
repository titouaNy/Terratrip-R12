// Pictogrammes des repères (chemins SVG dans une boîte 20×20, centrés sur 10,10).
// Utilisés par les tulipes (SVG) et la vue de piste (Path2D).
export const ICONS = {
  muret: 'M2 8h16v6H2z M2 11h16 M6 8v3 M12 8v3 M9 11v3 M15 11v3',
  puits: 'M10 4a6 3 0 1 0 0.01 0z M4 7v6a6 3 0 0 0 12 0V7 M3 3h14',
  arbre: 'M10 2a6 6 0 1 0 0.01 0z M10 14v5',
  palmier: 'M10 19V8 M10 8C7 4 3 5 2 7 M10 8c3-4 7-3 8-1 M10 8C8 5 8 2 10 1 M10 8c2-3 5-3 6-2',
  ruine: 'M3 18V8l3-2v12 M8 18V5h4v3l2 1v9 M2 18h16',
  borne: 'M7 18V6a3 3 0 0 1 6 0v12z M6 18h8 M8 9h4',
  cairn: 'M5 18h10l-2-4H7z M7 14h6l-1-4H8z M8.5 10h3l-1.5-4z',
  pylone: 'M10 2L5 18 M10 2l5 16 M6.5 13h7 M8 8h4 M5 18l7-5 M15 18l-7-5',
  antenne: 'M10 4v14 M6 18h8 M7 7a4 4 0 0 1 6 0 M5 5a7 7 0 0 1 10 0',
  village: 'M2 18V10l4-4 4 4v8z M10 18v-6l4-4 4 4v6z M4 18v-4h3v4',
  mosquee: 'M5 18v-7a5 5 0 0 1 10 0v7z M10 6V3 M3 18V7 M17 18V7 M2 18h16',
  gue: 'M2 9c2-2 4 2 6 0s4 2 6 0 4 2 4 0 M2 14c2-2 4 2 6 0s4 2 6 0 4 2 4 0',
  oued: 'M2 8c3-3 5 3 8 0s5 3 8 0 M2 13c3-3 5 3 8 0s5 3 8 0 M5 17l10-12',
  drapeau: 'M5 19V2 M5 3h11l-3 4 3 4H5',
  arche: 'M3 18V8a7 6 0 0 1 14 0v10 M6 18V9a4 3 0 0 1 8 0v9',
  panneau: 'M10 18v-8 M4 3h12v7H4z',
};

export const LM_NAMES = {
  muret: 'Muret', puits: 'Puits', arbre: 'Arbre', palmier: 'Palmier', ruine: 'Ruine', borne: 'Borne', cairn: 'Cairn',
  pylone: 'Pylône', antenne: 'Antenne', village: 'Village', mosquee: 'Mosquée', gue: 'Gué', oued: 'Oued', drapeau: 'Drapeau', arche: 'Arche', panneau: 'Panneau',
};

export function iconSVG(type, x, y, size = 14, cls = '') {
  const d = ICONS[type] || ICONS.panneau;
  const s = size / 20;
  return `<g class="lm-ic ${cls}" transform="translate(${x - size / 2},${y - size / 2}) scale(${s})"><path d="${d}"/></g>`;
}
