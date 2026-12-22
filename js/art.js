// Bandeaux photo des pages.
/** Bandeau photo en tête de page : titre, phrase d'entrée et contenu en plus, posés sur la partie sombre de l'image. */
export const photoHead = (img, title, lead = '', extra = '') => `<header class="ph ph-${img}"><img src="img/${img}.webp" alt="" decoding="async"><div class="ph-t"><h1>${title}</h1>${lead ? `<p>${lead}</p>` : ''}${extra}</div></header>`;
