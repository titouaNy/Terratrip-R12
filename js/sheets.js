// Fiches à imprimer (A4 portrait) : les 12 touches, les gestes, en cas de problème, avant le départ.
// À l'écran, chaque fiche est l'aperçu exact de la page : tout est mesuré en « mm de papier » (css/fiches.css, --m).
// Contenu : FONCTIONS-CONFIRMEES.md et les leçons font référence.
import { store } from './storage.js';
import { PROBE_TYPES } from './profiles.js';
import { photoHead } from './art.js';
import { KEYPAD, KEY_NAMES, seg7 } from './device-ui.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- dessins
// Une touche, à la forme de l'appareil : bleue arrondie à gauche ou à droite, CLR rouge. En SVG, elle s'imprime
// même quand le navigateur n'imprime pas les fonds.
const LEFT = 'M26 1H69a8 8 0 0 1 8 8V45a8 8 0 0 1-8 8H26A25 26 0 0 1 26 1Z';
const RIGHT = 'M9 1H52a25 26 0 0 1 0 52H9a8 8 0 0 1-8-8V9a8 8 0 0 1 8-8Z';
function key(id) {
  const red = id === 'CLR' || id === 'ENTER';
  const [, a, b, d, col] = red ? [id, 'CLR', id === 'ENTER' ? 'ENTER' : '', '', 1] : KEYPAD.find(k => k[0] === id);
  const text = red
    ? `<text class="k-a" x="36" y="${b ? 28 : 35}" text-anchor="middle">${a}</text>${b ? `<text class="k-e" x="36" y="43" text-anchor="middle">${b}</text>` : ''}`
    : `<text class="k-a" x="${col ? 9 : 17}" y="22"${a.length > 4 ? ' textLength="50" lengthAdjust="spacingAndGlyphs"' : ''}>${a}</text>${b ? `<text class="k-s" x="${col ? 62 : 70}" y="44" text-anchor="end">${b}</text>` : ''}<circle class="k-c" cx="${col ? 20 : 28}" cy="38" r="10.5"/><text class="k-d" x="${col ? 20 : 28}" y="44" text-anchor="middle">${d}</text>`;
  return `<svg class="fk${red ? ' fk-red' : ''}" viewBox="0 0 78 54" role="img" aria-label="${KEY_NAMES[id]}"><path d="${col ? RIGHT : LEFT}"/>${text}</svg>`;
}
/** Touche avec sa légende : `hold` = à maintenir 3 s ; les deux CLR disent toujours s'il s'agit de celui du haut ou du bas. */
const press = (id, hold) => `<span class="pr">${key(id)}${hold ? '<b class="hold">3 s</b>' : ''}${id === 'CLR' ? '<small>du haut</small>' : id === 'ENTER' ? '<small>du bas</small>' : ''}</span>`;
const digits = (s) => `<span class="dg">${[...s].map(c => `<i>${c}</i>`).join('')}</span>`;
const seq = (...x) => `<div class="seq">${x.join('')}</div>`;
/** Écran de l'appareil : [libellé, valeur, marque à gauche]. Une valeur vide laisse l'écran éteint. */
const lcd = (...rows) => `<div class="fl">${rows.map(([l, v, mark = '', pad = 5]) => `<div${pad > 5 ? ' class="fl-h"' : ''}><small>${l}</small><span class="fl-m">${mark ? seg7(mark) : ''}</span><span class="fl-v">${seg7(v, pad)}</span></div>`).join('')}</div>`;
const field = (label, value, cls = '') => `<div class="fd ${cls}"><small>${label}</small><b>${esc(value) || '&nbsp;'}</b></div>`;
const check = (html) => `<li class="ck">${html}</li>`;

/** Espaces insécables du français : guillemets, ponctuation double, unités. */
const nb = (h) => h.replace(/« /g, '«\u00a0').replace(/ ([»:?!;%])/g, '\u00a0$1').replace(/(\d) (s|m|km|A|h)(?![\wà-ÿ])/g, '$1\u00a0$2');

const fiche = (id, title, lead, body, foot) => nb(`
    <article class="fiche" id="${id}"><div class="f-in">
      <header class="f-head"><h2>${title}</h2><i class="f-y"></i><i class="f-r"></i><p>${lead}</p><img src="img/piste/r12-dos.webp" alt=""></header>
      ${body}
      <footer>${foot}</footer>
    </div></article>`);

// ---------------------------------------------------------------- 1. les 12 touches
const KEY_TEXT = {
  FRZ: ['Geler', 'Fige les distances : un « F » s’affiche. Encore une fois : ça repart.'],
  CAL: ['Voir l’étalonnage', 'Montre le numéro en service. Encore, dans les 3 s : l’autre numéro.'],
  TSD: ['Régularité', 'Chrono, vitesse, moyenne. <b>3 s</b> : écran suivant.'],
  CALSET: ['Changer l’étalonnage', 'Juste après CAL : tape le nouveau numéro.'],
  DIS: ['Distances', 'L’écran normal : TOTAL en haut, PARTIEL en bas.'],
  DISSET: ['Recaler le total', 'Tape la distance d’un repère dont tu es sûr.'],
  TIME: ['Heure et chrono', 'L’heure en haut, le chrono en bas.'],
  TIMESET: ['Régler l’heure', 'Tape 4 chiffres : heures et minutes.'],
  PM: ['Compter à l’envers', 'Un « - » s’affiche. Encore une fois : sens normal.'],
  PROBE: ['Sonde', 'Change de sonde. <strong>Jamais 3 s !</strong> TOUT passerait à zéro.'],
};
const sheetKeys = () => fiche('f-touches', 'Les 12 touches', 'Placées comme sur l’appareil.', `
      <div class="t-top">
        ${lcd(['TOTAL', '5.40'], ['PARTIEL', '0.65'])}
        <div class="t-clr">
          <div>${press('CLR', true)}<p><b>TOTAL à zéro</b>Maintenu 3 s. <strong>Jamais en route&nbsp;!</strong></p></div>
          <div>${press('ENTER')}<p><b>PARTIEL à zéro</b>À chaque case. Valide aussi les chiffres tapés.</p></div>
        </div>
      </div>
      <div class="t-pad">${KEYPAD.map(([id, , , , col]) => {
    const t = `<p><b>${KEY_TEXT[id][0]}</b>${KEY_TEXT[id][1]}</p>`;
    return `<div class="${col ? 't-r' : 't-l'}">${col ? key(id) + t : t + key(id)}</div>`;
  }).join('')}</div>`,
'Rôle des deux CLR : sur l’écran des distances (DIS). Terratrip 303 PLUS, d’après son mode d’emploi.');

// ---------------------------------------------------------------- 2. les gestes, présentés comme un roadbook
const row = (title, how, screen) => `<div class="g-row"><h3>${title}</h3><div class="g-how">${how}</div><div class="g-scr">${screen}</div></div>`;
const sheetMoves = () => fiche('f-gestes', 'Les gestes', 'La situation, les touches, l’écran attendu.', `
      <div class="g-list">
        ${row('À chaque case', `${seq(press('ENTER'))}<p>Puis vérifie le TOTAL avec le roadbook.</p>`, lcd(['TOTAL', '5.40'], ['PARTIEL', '0.00']))}
        ${row('Départ d’étape', `${seq(press('CLR', true), press('ENTER'))}<p>Sur l’écran DIS, avant de partir.</p>`, lcd(['TOTAL', '0.00'], ['PARTIEL', '0.00']))}
        ${row('Recaler le total <small>Repère sûr à 3,52 km</small>', `${seq(press('DISSET'), digits('00352'), press('ENTER'))}<p>Puis CLR du bas encore : partiel à zéro.</p>`, lcd(['TOTAL', '3.52'], ['PARTIEL', '0.00']))}
        ${row('Régler l’heure <small>Exemple : 10 h 52</small>', `${seq(press('TIMESET'), digits('1052'), press('ENTER'))}<p>CLR du bas au top de la minute.</p>`, lcd(['HEURE', '10:52:00', '', 6]))}
        ${row('Chrono', `${seq(press('TIME'), press('ENTER'))}<p>Encore : figé, puis en direct. Maintenu 3 s : zéro.</p>`, lcd(['HEURE', '10:52:41', '', 6], ['CHRONO', '00:01', '', 4]))}
        ${row('Régularité <small>Écran TSD 1</small>', `<div class="g-two"><span>${press('CLR')}<p>le chrono</p></span><span>${press('ENTER')}<p>le partiel</p></span></div><p>TSD ouvre l’écran. TSD maintenue 3 s : écran suivant.</p>`, lcd(['CHRONO', '12:25', '', 4], ['PARTIEL', '0.65']))}
        ${row('Étalonner <small>Sur 1 km exact</small>', `${seq(press('CAL'), press('CALSET'), digits('0100'), press('ENTER'))}<p>Partiel à zéro, roule 1 km. Tu lis 22,84 : refais les mêmes touches avec <b>2284</b>.</p>`, lcd(['PARTIEL', '22.84']))}
      </div>`,
'Avant d’étalonner, note l’ancien numéro. Tu t’es trompé de chiffre ? CLR du haut, et recommence.');

// ---------------------------------------------------------------- 3. en cas de problème
const pb = (screen, title, body) => `<div class="p-row"><div class="g-scr">${screen}</div><div><h3>${title}</h3>${body}</div></div>`;
const sheetTrouble = () => fiche('f-probleme', 'En cas de problème', 'À lire à l’arrêt.', `
      <p class="p-first"><b>D’abord</b>Note le TOTAL et la case en cours. Ne remets rien à zéro.</p>
      <div class="p-list">
        ${pb(lcd(['TOTAL', ''], ['PARTIEL', '']), 'L’écran est éteint', '<p>Vérifie l’interrupteur, le <b>fusible 2 A</b>, puis l’alimentation.</p>')}
        ${pb(lcd(['TOTAL', '3.20', 'F'], ['PARTIEL', '0.18']), 'Les chiffres ne bougent plus', '<p><b>Un « F » ?</b> Appuie sur FRZ. <b>P OFF ?</b> Appuie sur PROBE jusqu’à P1. Sinon, regarde le câble de la sonde.</p>')}
        ${pb(lcd(['TOTAL', '88.88'], ['PARTIEL', '88.88']), 'Les chiffres s’affolent', '<p>Des parasites : <b>coupe 5 à 10 s</b> à l’interrupteur. Éloigne le câble des fils de bougie et de la bobine.</p>')}
        ${pb(lcd(['TOTAL', '0.00'], ['PARTIEL', '0.00']), 'Tout est à zéro', '<p>Sur un repère sûr : <b>DIS SET</b> pour le total. Puis <b>TIME SET</b> avec l’heure de ta montre.</p>')}
        <div class="p-row"><div class="p-gap"><span><i style="--h:3"></i><i style="--h:3"></i><i style="--h:3"></i></span><span><i style="--h:1"></i><i style="--h:3"></i><i style="--h:5"></i></span></div><div><h3>Le total ne colle pas au roadbook</h3><p><b>Écart stable :</b> DIS SET sur un repère sûr, partiel à zéro.<br><b>Écart qui grandit :</b> refais l’étalonnage, puis recale.</p></div></div>
      </div>
      <section class="p-lost"><h3>Mauvaise piste ?</h3><p>La case n’est pas là, 200 m ou 10 % après la distance prévue.</p>
        <ol><li><b>Arrête-toi.</b> Pas de raccourci.</li><li>Demi-tour jusqu’au <b>dernier repère sûr</b>.</li><li><b>DIS SET</b> sur sa distance, partiel à zéro.</li><li>Repars et annonce la case suivante.</li></ol></section>
      <div class="p-end"><p><b>Terratrip en panne</b>Compteur de la R12 (note le km au dernier repère), montre, roadbook.</p><p><b>Retard ou avance</b>Écart = chrono − temps idéal. Positif : retard. À 36 km/h, 1 km = 100 s.</p></div>`,
'Doute ou désaccord dans l’équipage : on s’arrête.');

// ---------------------------------------------------------------- 4. avant le départ
const RZU = { none: 'Aucune', inconnu: '', T008: 'T008, au pied (partiel)', T010: 'T010, à main (total ou partiel)' };
const PROBE = (p) => p === 'inconnu' ? '' : String(PROBE_TYPES[p] || p).replace(/ \(.*/, '');
function sheetStart(s) {
  return fiche('f-depart', 'Avant le départ', 'À compléter au crayon.', `
      <div class="d-row d-3">${field('Pilote', s.pilot)}${field('Copilote', s.copilot)}${field('Édition', s.edition)}</div>
      <div class="d-cols">
        <section><h3>L’appareil</h3><ul>
          ${check('Fusible 2 A en place, 2 de rechange')}${check('Interrupteur en bas : l’écran s’allume')}${check('L’écran indique <b>P1</b>, pas P OFF')}${check('Écran DIS, sans « F » ni « - »')}${check('Câbles serrés, loin de l’allumage')}</ul>
          ${field('Où est l’interrupteur ?', '')}${field('Télécommande', RZU[s.rzu] ?? s.rzu)}<div class="d-row d-2">${field('Sonde 1', PROBE(s.probe1))}${field('Sonde 2', PROBE(s.probe2))}</div></section>
        <section><h3>L’étalonnage</h3>
          <div class="d-row d-2">${field('C1', s.cal1, 'big')}${field('C2', s.cal2, 'big')}</div>
          <ul class="d-inl">${check('C1 en service')}${check('C2 en service')}</ul>
          <div class="d-row d-2">${field('Pneus', s.tyres)}${field('Pression AV / AR', s.pressure)}</div>
          <ul>${check('Contrôle sur une base connue')}</ul>
          <div class="d-row d-2">${field('Affiché', '')}${field('Réel', '')}</div>
          <p>À revérifier si tu changes les pneus, la pression, la charge ou la sonde.</p></section>
        <section><h3>Au départ</h3><ul>
          ${check('Heure officielle réglée (TIME SET)')}${check('TOTAL et PARTIEL à 0,00')}</ul>
          ${field('Départ du chrono, selon les consignes', s.swStart)}</section>
        <section><h3>Les rôles</h3>
          <p><b>Pilote :</b> conduit, respecte les limitations, répond « Compris » à chaque annonce.</p><p><b>Copilote :</b> lit le roadbook, tient le Terratrip, annonce distance, type, direction, repère.</p></section>
      </div>
      <section class="d-help"><h3>Outils de secours autorisés</h3>
        ${s.allowedTools ? field('À vérifier dans le règlement', s.allowedTools) : `<ul class="d-inl">${['Compteur R12', 'Montre', 'Boussole', 'GPS', 'Téléphone'].map(check).join('')}</ul>`}</section>`,
  `${s.allowedTools ? '' : 'Outils : vérifie le règlement de ton édition. '}Doute ou désaccord : on s’arrête.`);
}

const SHEETS = [
  ['f-touches', 'Les 12 touches', 'À afficher dans le garage'],
  ['f-gestes', 'Les gestes', 'À afficher ou à garder dans la voiture'],
  ['f-probleme', 'En cas de problème', 'À garder dans la boîte à gants'],
  ['f-depart', 'Avant le départ', 'À remplir avant chaque étape'],
];

export function renderSheets(root) {
  const s = store.setup(), html = [sheetKeys(), sheetMoves(), sheetTrouble(), sheetStart(s)];
  root.innerHTML = `
  <section class="page fiches-page">
    ${photoHead('capot', 'Fiches', 'Quatre pages A4, pour le garage et la boîte à gants. « Avant le départ » reprend ce que tu as noté dans « Mon Terratrip ».').replace('class="ph ', 'class="no-print ph ')}
    <div class="no-print row"><button class="btn primary" data-print-sheet="">Imprimer les 4 fiches</button><a class="btn" href="#/appareil">Compléter « Mon Terratrip »</a></div>
    <div class="fiches">${SHEETS.map(([id, name, use], i) => `
      <div class="f-item" data-sheet="${id}"><div class="f-bar no-print"><div><h2>${name}</h2><p>${use}</p></div><button class="btn" data-print-sheet="${id}" aria-label="Imprimer la fiche ${name}">Imprimer</button></div>${html[i]}
      </div>`).join('')}
    </div>
  </section>`;
  const items = [...root.querySelectorAll('.f-item')];
  const only = (id) => items.forEach(el => el.classList.toggle('f-skip', !!id && el.dataset.sheet !== id));
  root.querySelectorAll('[data-print-sheet]').forEach(b => {
    b.onclick = async () => {
      only(b.dataset.printSheet);
      // la photo doit être chargée avant l'impression ; sans elle (hors connexion), la fiche part quand même
      const ready = Promise.all([document.fonts.ready, ...[...root.querySelectorAll('.f-head img')].map(i => i.decode().catch(() => {}))]);
      await Promise.race([ready, new Promise(r => setTimeout(r, 3000))]);
      if (!b.isConnected) return;
      window.print();
      // Android rend la main avant la fin de l'aperçu : le choix ne s'efface qu'au geste suivant
      for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => only(''), { once: true, capture: true });
    };
  });
}
