// Dessins de l'accueil (SVG, sans fichier) : dunes, la R12 break de profil, la porte d'arrivée et la piste du programme.

/** Ligne de dunes sur toute la largeur ; se pose en haut ou en bas d'un bandeau de sable. */
export const dunes = (cls = '') => `<svg class="dunes ${cls}" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
  <path class="d1" d="M0 92C130 40 250 34 392 78c96 30 170 34 262 4 120-39 236-66 372-26 122 36 254 46 414-12v126H0Z"/>
  <path class="d2" d="M0 128c170-52 316-40 470-6 142 31 262 20 398-16 152-40 338-50 572 10v54H0Z"/>
  <path class="d3" d="M392 78c96 30 170 34 262 4 40-13 80-25 122-32-76 34-118 66-226 70-66 2-112-18-158-42Z"/></svg>`;

/** Bandeau photo en tête de page : titre, phrase d'entrée et contenu en plus, posés sur la partie sombre de l'image. */
export const photoHead = (img, title, lead = '', extra = '') => `<header class="ph ph-${img}"><img src="img/${img}.webp" alt="" decoding="async"><div class="ph-t"><h1>${title}</h1>${lead ? `<p>${lead}</p>` : ''}${extra}</div></header>`;

/** « Bab » : la porte d'arrivée. */
export const gate = () => `<svg class="gate" viewBox="0 0 120 110" aria-hidden="true">
  <path d="M8 110V26h10V14h12v12h14V14h12v12h8V14h12v12h14V14h12v12h10v84H86V74c0-18-11-28-26-34-15 6-26 16-26 34v36Z" fill="#7a4420"/>
  <path d="M28 110V72c0-22 14-34 32-41 18 7 32 19 32 41v38h-6V74c0-18-11-28-26-34-15 6-26 16-26 34v36Z" fill="#0d0b11"/>
  <path d="M8 26h104v7H8Z" fill="#9c5a2b"/></svg>`;

/** Portion de piste derrière l'étape i sur n : elle serpente d'un côté à l'autre. */
export function track(i, n) {
  const x = i % 2 ? 78 : 22;
  const top = i ? `M50 0C50 28 ${x} 20 ${x} 50` : `M${x} 50`;
  const d = top + (i < n - 1 ? `C${x} 80 50 72 50 100` : '');
  return `<svg class="tr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="tr-b" d="${d}"/><path class="tr-l" d="${d}"/></svg>`;
}
