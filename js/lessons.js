// Mini-leçons interactives : quand l'utiliser → démonstration → à toi → résultat attendu → effet d'un mauvais appui.
import { icon } from './ui.js';
import { caseHTML, compareHTML } from './tulip.js';
import { photoHead } from './art.js';
import { confetti } from './fx.js';
import { record } from './mastery.js';
import { ok as sndOk, bad as sndBad } from './sound.js';
import { Terratrip, fmtDist, fmtHMS, fmtMS } from './device.js';
import { mountDevice, KEY_NAMES } from './device-ui.js';
import { deviceConfig } from './profiles.js';
import { store } from './storage.js';
import { say as speak, htmlToText, listenButton } from './voice.js';
import { hintTalk, quizTalk, doneTalk, courage } from './paroles.js';
import { award, flushLevelUp, PTS, lessonXp, xpState } from './xp.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const has = (ev, type, f = () => true) => ev.some(e => e.type === type && f(e));
const near = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;

// Effet concret des appuis, pour expliquer un mauvais appui
export const EFFECTS = {
  clear_total: 'TOTAL effacé (CLR du haut maintenu 3 s). En piste, tu perds la référence de toutes les cases du roadbook : il faudra recaler avec DIS SET sur un repère confirmé.',
  clear_inter: 'PARTIEL remis à zéro (CLR du bas). Au bon moment (à la case) c’est le bon geste ; trop tôt ou trop tard, la distance vers la case suivante est fausse.',
  frz_on: 'Affichage gelé (FRZ, « F » à gauche du total). Les chiffres ne bougent plus alors que l’appareil continue de compter, et le partiel repart de zéro en interne : appuie à nouveau sur FRZ pour relancer l’affichage.',
  frz_off: 'Affichage relancé (FRZ) : tu revois les compteurs en direct.',
  dir: 'Sens de comptage inversé (±) : avec le signe « - » à gauche du total, les distances diminuent quand tu avances.',
  probe: 'Sonde changée (PROBE). Sur « P OFF », plus rien n’est compté.',
  power_off: 'Terratrip éteint à l’interrupteur. Éteint, il ne compte plus rien.',
  reset_all: 'TOUT remis à zéro (touche 0 / PROBE maintenue 3 s) : heure, chrono, total et partiel. En piste : recale le total avec DIS SET et l’heure avec TIME SET.',
  disset: 'Total réglé avec DIS SET.',
  disset_restart: 'CLR du haut pendant DIS SET : la saisie repart de 0,00.',
  sw_reset: 'Chrono remis à zéro (et la moyenne avec lui).',
  screen: 'Écran changé.',
  calsel: 'Numéro d’étalonnage en service changé (C1 ↔ C2) : toutes les distances seront comptées avec l’autre numéro.',
  cal_set: 'Numéro d’étalonnage modifié.',
  test_on: 'Essai d’affichage : tous les segments s’allument. N’importe quelle touche pour sortir.',
};
export const NOOP = {
  clr_short: 'Le CLR du haut ne fait rien en appui court sur cet écran. Maintenu 3 s, il efface le TOTAL : à éviter en route !',
  screen: 'Cette touche n’a pas d’effet sur cet écran.',
  off: 'L’appareil est éteint : allume-le avec l’interrupteur (le petit levier à droite du boîtier simulé).',
  tsd_short: 'Tu es déjà en TSD : maintiens TSD 3 s pour passer au TSD suivant.',
  entry: 'Pendant une saisie, seuls servent les chiffres, le CLR du bas (valider) et le CLR du haut (corriger).',
  test_mode: 'L’essai d’affichage se lance depuis l’écran DIS (touche DIS, puis ± maintenu 3 s).',
};

// Chiffre rouge de chaque touche bleue
const DIG = { 0: 'PROBE', 1: 'FRZ', 2: 'CAL', 3: 'TSD', 4: 'CALSET', 5: 'DIS', 6: 'DISSET', 7: 'TIME', 8: 'TIMESET', 9: 'PM' };
const N = (k) => `<kbd>${esc(KEY_NAMES[k] || k)}</kbd>`;
// Mise en forme des consignes : une phrase d'entrée, des lignes « touche → effet », un encadré « À retenir ».
const lead = (h) => `<p class="lead-in">${h}</p>`;
const keys = (rows) => `<dl class="keymap">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const howto = (items) => `<ol class="howto">${items.map(x => `<li>${x}</li>`).join('')}</ol>`;
const cycle = (items) => `<p class="cycle">${items.map(x => `<span>${x}</span>`).join('<i aria-hidden="true">→</i>')}</p>`;
const retiens = (h) => `<p class="retiens"><b>À retenir</b>${h}</p>`;
const piege = (h) => `<p class="piege"><b>Piège</b>${h}</p>`;
/** Chiffres à taper : chacun est une touche bleue, qui s'allume à son tour comme les autres. */
const num = (digits) => [...digits].map(c => `<kbd class="dg" data-key="${DIG[c]}">${c}</kbd>`).join(' ');
const ROULER = '<kbd class="rl" data-key="ROLL">Rouler</kbd>';
const etapes = (items) => `<ol>${items.map(x => `<li>${x}</li>`).join('')}</ol>`;
const more = (h) => `<details class="more"><summary>Pour aller plus loin</summary>${h}</details>`;
/** Vrai si l'appareil a été coupé au moins 5 s (temps simulé) puis rallumé. */
export const powerCycled = (ev) => { let off = null; for (const e of ev) { if (e.type === 'power_off') off = e; else if (e.type === 'power_on' && off && e.simT - off.simT >= 5) return true; } return false; };
const ensureC2 = (d, v) => { if (Math.abs(d.cal[1] - v) > 3) d.cal[1] = v; d.calSel = 1; };

// Cases de roadbook montrées pendant les leçons (rb d'une étape). Elles ne sont pas lues par la voix.
// Les distances sont celles de la consigne ; un test vérifie que les deux ne se contredisent pas.
export const CASES = {
  7: { n: 7, total: 5.40, partial: 0.65, out: 45, others: [-40], lm: [{ type: 'puits', side: 'G' }], name: 'Puits', text: 'Fourche : DROITE.' },
  9: { n: 9, total: 3.52, partial: 0.80, out: -90, others: [0, 90], lm: [{ type: 'borne', side: 'D' }], name: 'Borne', text: 'Carrefour : GAUCHE.' },
  12: { n: 12, total: 7.85, partial: 0.42, out: -45, others: [40], lm: [{ type: 'cairn', side: 'D' }], name: 'Cairn', text: 'Fourche : GAUCHE.' },
  14: { n: 14, total: 12.40, partial: 0.30, out: 0, others: [90], lm: [{ type: 'arbre', side: 'G' }], name: 'Arbre', text: 'Piste à droite : TOUT DROIT.' },
};

// Règle de rédaction : l'élève découvre l'appareil et n'a lu aucun mode d'emploi. Une étape à lire dit à quoi ça sert et ce que veulent
// dire les mots ; les gestes s'apprennent dans l'exercice, touche par touche, avec ce que l'écran montre (tests/debutant.test.mjs).
/** Les trois états de l'appareil pendant l'étalonnage, et la touche qui mène de l'un à l'autre. */
const MODES = [['compte', 'Il compte', 'CAL'], ['numero', 'Numéro affiché', 'CAL SET'], ['reglage', 'Réglage', 'CLR du bas']];
export const calMode = (dev) => dev.entry && dev.entry.kind === 'calset' ? 'reglage' : dev.calShow ? 'numero' : 'compte';
const modesHTML = () => `<ol class="modes" aria-label="Du comptage au réglage, et retour">${MODES.map(([id, nom, k]) => `<li data-m="${id}"><b>${nom}</b><small>${k}${id === 'reglage' ? ' ↺' : ' →'}</small></li>`).join('')}</ol>`;
export const LESSONS = [
  {
    id: 'prise-en-main', cat: 'Appareil', title: 'Prise en main', dur: '4 min',
    steps: [
      { t: 'info', title: 'Le boîtier en un coup d’œil', html: `${lead('Le Terratrip est un compteur de kilomètres très précis. Un capteur, la <b>sonde</b>, suit la rotation des roues, et l’écran affiche la distance.')}<p>Toi, le copilote, tu compares cette distance à celle du <b>roadbook</b>, le carnet qui décrit la route case par case.</p>${keys([
        ['Interrupteur', 'Le petit levier à droite du boîtier. En bas, c’est allumé. En haut, c’est éteint.'],
        [N('DIS'), 'Les distances. En haut, le <b>total</b>, depuis le départ. En bas, le <b>partiel</b>, depuis le dernier repère.'],
        [N('TIME'), 'L’heure et le chrono.'],
        [N('TSD'), 'Des écrans pour tenir une vitesse moyenne. Tu les verras plus tard.'],
        [N('CLR'), 'Efface le <b>total</b>, si tu le maintiens 3 secondes.'],
        [N('ENTER'), 'Remet le <b>partiel</b> à zéro, tout de suite. Il sert aussi à valider un nombre que tu tapes.'],
        [N('PROBE'), 'Un appui bref change de sonde. Mais maintenu 3 secondes, il remet <b>tout</b> à zéro : n’y laisse jamais le doigt.']])}${retiens('Les chiffres rouges servent à taper un nombre. Les autres touches, tu les apprendras une par une.')}${more('<p>Sur ta voiture, l’interrupteur peut être caché par le panneau où le boîtier est encastré, ou remplacé par un interrupteur au tableau de bord.</p><p>À l’allumage, le Terratrip reprend ce qu’il affichait : il garde l’heure, le chrono, le total et le partiel.</p>')}` },
      { t: 'task', title: 'À toi : allume l’appareil', html: `<p>L’appareil est éteint. Appuie sur le petit levier, à droite du boîtier, pour le mettre en bas.</p>`, setup: (d) => { d.setSwitch(false); }, check: (c) => c.dev.on, expect: 'Écran allumé : TOTAL en haut, PARTIEL en bas.', hint: `Clique sur le petit interrupteur noir à droite du boîtier (ou touche I du clavier).` },
      { t: 'task', title: 'À toi : fais le tour des écrans', html: `${etapes([`${N('TIME')} : l’heure et le chrono s’affichent.`, `${N('TSD')} : un écran pour la vitesse moyenne.`, `${N('DIS')} : tu retrouves tes distances.`])}`, check: (c) => c.ev.some(e => e.type === 'screen' && e.screen === 'TIME') && c.ev.some(e => e.type === 'screen' && /^TSD/.test(e.screen)) && c.dev.mode === 'DIS', expect: 'Retour sur DIS après TIME et TSD.', hint: 'Chaque écran a sa touche : TIME (7), TSD (3), DIS (5).' },
      { t: 'quiz', title: 'La touche piège', q: 'Que fait la touche « 0 » (PROBE) maintenue 3 secondes ?', choices: [
        { t: 'Elle remet TOUT à zéro : heure, chrono, total et partiel', ok: true, why: 'C’est le raccourci pour tout effacer. En course, ne laisse jamais le doigt sur PROBE.' },
        { t: 'Elle passe sur la sonde 2', why: 'C’est l’appui bref qui change de sonde.' },
        { t: 'Elle éteint l’appareil', why: 'Le 303 PLUS n’a pas de touche marche/arrêt : il s’éteint seulement à l’interrupteur.' }] },
    ],
  },
  {
    id: 'total-partiel', cat: 'Roadbook', title: 'Total et partiel', dur: '5 min', always: true,
    steps: [
      { t: 'info', title: 'Deux distances par case', rb: { c: 7, legend: true, hl: ['debut', 'total', 'partiel', 'partiel', '', ''] }, setup: (d) => { d.total = 5.40; d.inter = 0.65; }, html: `${lead('Le roadbook est une suite de <b>cases</b>. Chaque case décrit un endroit de la route, avec deux distances à gauche.')}${keys([
        ['<b>Gros chiffre</b><small>distance totale</small>', 'Les kilomètres depuis le départ. Sur le Terratrip, c’est le <b>TOTAL</b>, en haut.'],
        ['<b>Petit chiffre</b><small>distance partielle</small>', 'Les kilomètres depuis la case d’avant. Sur le Terratrip, c’est le <b>PARTIEL</b>, en bas.']])}<p>Quand ton partiel arrive au petit chiffre, tu es à la case : cherche le repère dessiné.</p><p>En route, suis surtout le partiel. Il repart de zéro à chaque case, donc une petite erreur ne s’ajoute pas aux suivantes. Le total sert à vérifier.</p>${retiens(`À <b>chaque case</b>, remets le partiel à zéro avec ${N('ENTER')}. Le total se remet à zéro <b>au départ seulement</b>, avec ${N('CLR')} maintenu 3 s.`)}` },
      { t: 'demo', title: 'Démonstration', rb: { c: 7 }, html: `<p>La voiture roule 0,65 km jusqu’à la case, puis on appuie sur CLR du bas. Regarde : le partiel revient à zéro, et le total ne bouge pas.</p>`, setup: (d) => { d.total = 4.75; d.inter = 0; }, seq: [{ roll: 0.65, say: 'On roule 0,65 km : TOTAL 5,40, PARTIEL 0,65.' }, { k: 'ENTER', say: 'CLR du bas : PARTIEL 0,00. Le TOTAL reste à 5,40.' }] },
      { t: 'task', title: 'À toi : la case 7', rb: { c: 7 }, html: `<p>La case 7 est à <b>5,40 km</b> du départ et à <b>0,65 km</b> de la case d’avant.</p>${etapes([`Appuie sur ${ROULER}, sous l’appareil. La voiture avance, puis s’arrête toute seule quand le partiel affiche 0,65.`, `Tu es à la case. ${N('ENTER')} : le partiel repart de zéro pour la case suivante.`])}`, setup: (d, b) => { d.total = 4.75; d.inter = 0; b.stopAt = 0.65; }, check: (c) => has(c.ev, 'clear_inter', e => e.before > 0.6 && e.before < 0.7) && near(c.dev.total, 5.40, 0.02) && near(c.dev.inter, 0, 0.005), expect: 'TOTAL 5,40 · PARTIEL 0,00', hint: `Appuie sur Rouler : la voiture s’arrête toute seule à 0,65. Ensuite, ${N('ENTER')}.` },
      { t: 'quiz', title: 'À l’approche', rb: { c: 7 }, setup: (d) => { d.total = 5.25; d.inter = 0.50; }, q: 'La case 7 est à 5,40 km du départ et à 0,65 km de la case précédente. Quel compteur regardes-tu à l’approche ?', choices: [
        { t: 'Le PARTIEL, qui doit approcher 0,65', ok: true, why: 'Il repart de zéro à chaque case. Une petite erreur à une case précédente ne s’accumule donc pas, et le chiffre est petit et facile à suivre. Le total sert à vérifier.' },
        { t: 'Le TOTAL seulement', why: 'Le total sert de contrôle. Une erreur faite plus tôt (détour, dérive) s’y accumule.' },
        { t: 'Le compteur de la R12', why: 'Il n’est précis qu’à 100 m près. C’est un outil de secours.' }] },
      { t: 'quiz', title: 'Au bon embranchement', rb: { c: 7 }, setup: (d) => { d.total = 5.40; d.inter = 0.65; }, q: 'Tu es au bon embranchement de la case 7. Que fais-tu pour préparer la case suivante ?', choices: [
        { t: 'Partiel à zéro (CLR du bas), je vérifie que le total ≈ 5,40, puis je lis la case 8', ok: true, why: 'Le partiel compte alors la distance vers la case 8. Le total confirme que tu es bien recalé.' },
        { t: 'Je maintiens le CLR du haut 3 s', why: 'Tu effaces le TOTAL : toutes les distances suivantes du roadbook ne correspondent plus.' },
        { t: 'Rien, je soustrais de tête', why: 'Possible mais source d’erreur, surtout en piste cassante.' }] },
    ],
  },
  {
    id: 'etalonnage-auto', cat: 'Appareil', title: 'Étalonner sur 1 km', dur: '8 min',
    steps: [
      { t: 'info', title: 'Le numéro d’étalonnage', modes: ['', '', '', '', '', '', 'compte', 'numero', 'reglage', 'compte', 'compte'], html: `${lead('Quand la roue tourne, la sonde envoie des petits signaux au Terratrip : des <b>impulsions</b>. Son <b>numéro d’étalonnage</b> lui dit combien d’impulsions font 1 km.')}<p>Ce numéro dépend de tes pneus. Pour trouver le tien, il faut compter les impulsions sur <b>1 km exact</b>, par exemple entre deux bornes.</p><p>Pourquoi <b>0100</b> ? Ce n’est pas ton vrai numéro. C’est un numéro provisoire, qui transforme l’écran en compteur d’impulsions.</p><p>Avec 0100, chaque impulsion ajoute <b>0,01</b> à l’écran. Pendant ce temps, il n’affiche plus des kilomètres.</p><p class="ex">Au bout de 1 km, tu lis par exemple 22,84. La sonde a envoyé 2284 impulsions : ton vrai numéro est <b>2284</b>.</p><p>Tu tapes ce vrai numéro à la place de 0100, et l’écran affiche de nouveau des kilomètres.</p><p>D’habitude, l’appareil <b>compte</b>. Pour changer son numéro, tu passes par trois touches.</p>${keys([
        [N('CAL'), 'L’écran <b>montre le numéro</b> pendant 3 secondes. Si tu ne fais rien, il se remet à compter.'],
        [N('CALSET'), 'Pendant ces 3 secondes, cette touche ouvre le <b>réglage</b>. Les touches bleues servent alors à taper des chiffres.'],
        [N('ENTER'), 'Le numéro est enregistré. Le réglage se ferme, et l’appareil <b>compte</b> de nouveau.']])}${retiens('Recommence si tu changes de pneus, de pression ou de sonde, si la voiture est bien plus chargée, ou si l’écart avec le roadbook grandit au fil des kilomètres.')}${more('<p>Il n’y a pas de réglage d’unité : un numéro compté sur 1 km donne des kilomètres.</p>')}` },
      { t: 'task', title: 'À toi : 0100 dans C2', modes: true, html: `<p>Le Terratrip a deux mémoires, C1 et C2. Mets 0100 dans C2 : ton ancien numéro reste dans C1.</p>${etapes([`${N('CAL')} : l’écran montre C1, le numéro qui sert.`, `${N('CAL')} encore, avant 3 secondes : l’écran montre C2.`, `${N('CALSET')}, avant 3 secondes : le réglage s’ouvre.`, `Tape ${num('0100')} avec les chiffres rouges.`, `${N('ENTER')} : le réglage se ferme, et l’appareil compte les impulsions.`])}`, setup: (d) => { d.cal = [2196, 2196]; d.calSel = 0; }, check: (c) => c.dev.cal[1] === 100 && c.dev.calSel === 1 && !c.dev.entry, expect: 'Indicateur C2 en haut de l’écran ; C2 = 0100.', hint: 'Si tu attends plus de 3 s entre CAL et CAL SET, l’affichage CAL disparaît : recommence.' },
      { t: 'task', title: 'À toi : roule 1,000 km', modes: true, html: `<p>Tu es à la première borne. La seconde est exactement à 1 km. Avec 0100, l’écran va compter les impulsions.</p>${etapes([`${N('ENTER')} : le partiel repart de zéro, et la voiture démarre.`, 'Elle s’arrête toute seule à la seconde borne. Lis le partiel : 23,10 veut dire 2310 impulsions.'])}`, setup: (d, b) => { b.ppk = 2310; ensureC2(d, 100); b.stopAt = 1.0; b.dist = 0; b.armOnClear = true; b.rolling = true; }, check: (c) => c.bench.done && near(c.dev.inter, 23.10, 0.03), expect: 'PARTIEL ≈ 23,10 : ta sonde donne 2310 impulsions par km.', hint: `${N('ENTER')} : le partiel repart de zéro, et la voiture démarre.` },
      { t: 'task', title: 'À toi : tape le numéro lu', modes: true, html: `<p>Le partiel affiche <b>23,10</b>, donc 2310 impulsions pour 1 km. Remplace 0100 par ton vrai numéro, <b>2310</b>.</p>${etapes([`${N('CAL')} : l’écran montre C2, encore à 0100.`, `${N('CALSET')}, avant 3 secondes : le réglage s’ouvre.`, `Tape ${num('2310')}.`, `${N('ENTER')} : le réglage se ferme, et l’écran affiche de nouveau des kilomètres.`])}`, setup: (d, b) => { b.ppk = 2310; d.cal[1] = 100; d.calSel = 1; d.inter = 23.10; }, check: (c) => Math.abs(c.dev.cal[1] - 2310) <= 3 && c.dev.calSel === 1 && !c.dev.entry, expect: 'C2 = 2310, en service.', hint: 'Une erreur de chiffre ? CLR du haut, puis recommence par CAL.' },
      { t: 'task', title: 'À toi : contrôle sur un second passage', modes: true, html: `<p>On vérifie. La voiture refait le même kilomètre, avec ton nouveau numéro.</p>${etapes([`${N('ENTER')} : le partiel repart de zéro, et la voiture démarre.`, 'À l’arrivée, le partiel doit afficher <b>1,00</b>. Le Terratrip mesure juste.'])}`, setup: (d, b) => { b.ppk = 2310; if (Math.abs(d.cal[1] - 2310) > 3) d.cal[1] = 2310; d.calSel = 1; b.stopAt = 1.0; b.dist = 0; b.armOnClear = true; b.rolling = true; }, check: (c) => c.bench.done && near(c.dev.inter, 1.0, 0.01), expect: 'PARTIEL 1,00 (± 0,01) au bout de la base.', hint: `${N('ENTER')} : le partiel repart de zéro, et la voiture démarre.` },
      { t: 'quiz', title: 'Lire un écart', q: 'Sur une base de 2,00 km, ton Terratrip affiche 2,07. Que conclus-tu ?', choices: [
        { t: 'Il compte trop : 35 m de trop à chaque kilomètre', ok: true, why: 'Il y a 70 m de trop sur 2 km, et l’écart grandira avec la distance. C’est le numéro d’étalonnage qu’il faut corriger.' },
        { t: 'Il ne compte pas assez', why: '2,07 > 2,00 : il compte trop.' },
        { t: 'Il suffit de corriger le total une fois', why: 'Le total serait juste un instant, puis l’erreur reviendrait : 70 m de plus tous les 2 km.' }] },
    ],
  },
  {
    id: 'etalonnage-manuel', cat: 'Appareil', title: 'Deux numéros : C1 et C2', dur: '5 min',
    steps: [
      { t: 'info', title: 'C1, C2 et la touche CAL', html: `${lead('Le numéro d’étalonnage dit au Terratrip combien d’impulsions de la sonde font 1 km. Il en garde deux en mémoire, <b>C1</b> et <b>C2</b>, mais un seul sert à la fois.')}<p>Par exemple, C1 pour tes pneus neufs, et C2 pour tes pneus usés.</p>${keys([
        [N('CAL'), 'Montre pendant 3 secondes le numéro qui sert.'],
        [`${N('CAL')} <small>encore, dans les 3 s</small>`, 'Montre l’autre numéro.'],
        [N('CALSET'), 'Change le numéro affiché. Tu tapes 4 chiffres, puis tu valides avec CLR du bas.']])}<p>Le numéro doit être de 100 ou plus. Sinon, l’écran affiche « Erreur » et l’appareil bipe.</p>${retiens('Le numéro resté affiché 3 s sans appui devient celui utilisé.')}<p>Si tes distances sont fausses, tu peux calculer le bon numéro.</p><p class="formule"><small>Pour corriger un numéro</small>nouveau = ancien × distance affichée ÷ distance réelle</p><p class="ex">Avec le numéro 2200, l’écran affiche 2,10 km pour 2,00 km réels. Le bon numéro est 2200 × 2,10 ÷ 2,00 = 2310.</p>` },
      { t: 'quiz', title: 'Calcul', q: 'Base de 1,50 km. Le Terratrip affiche 1,45 avec un numéro de 2200. Nouveau numéro ?', choices: [
        { t: '2127', ok: true, why: '2200 × 1,45 ÷ 1,50 = 2126,7 → 2127. Il ne comptait pas assez : il faut moins d’impulsions par km.' },
        { t: '2276', why: 'C’est le calcul inverse (× 1,50 ÷ 1,45).' },
        { t: '2200, on corrige seulement le total', why: 'L’écart reviendrait à chaque kilomètre.' }] },
      { t: 'task', title: 'À toi : C2 = 2273, en service', modes: true, html: `<p>Le numéro 2273 doit aller dans C2.</p>${etapes([`${N('CAL')} : l’écran montre C1.`, `${N('CAL')} encore, avant 3 secondes : l’écran montre C2.`, `${N('CALSET')}, avant 3 secondes : le réglage s’ouvre.`, `Tape ${num('2273')}.`, `${N('ENTER')} : le réglage se ferme, et C2 sert maintenant.`])}`, setup: (d) => { d.cal = [2196, 2196]; d.calSel = 0; }, check: (c) => c.dev.cal[1] === 2273 && c.dev.calSel === 1 && !c.dev.entry, expect: 'Indicateur C2 en haut de l’écran ; C2 = 2273.', hint: 'Les chiffres défilent depuis la droite : en cas d’erreur, CLR du haut et recommence.' },
      { t: 'task', title: 'À toi : reviens sur C1', modes: true, html: `<p>En ce moment, c’est C2 qui sert. Reviens sur <b>C1</b>, sans changer son numéro.</p>${etapes([`${N('CAL')} : l’écran montre C2.`, `${N('CAL')} encore, avant 3 secondes : l’écran montre C1.`, 'Ne touche plus à rien pendant 3 secondes : C1 est choisi.'])}`, setup: (d) => { d.cal = [2196, 2273]; d.calSel = 1; }, check: (c) => c.dev.calSel === 0 && !c.dev.calShow && c.dev.cal[0] === 2196, expect: 'Indicateur C1 ; C1 = 2196 inchangé.', hint: 'CAL (C2 s’affiche), CAL encore (C1), puis ne touche à rien pendant 3 s.' },
      { t: 'quiz', title: 'Erreur', q: 'Tu tapes 0050 puis CLR du bas.', choices: [
        { t: 'L’écran affiche « Erreur » et bipe : il faut un numéro de 100 ou plus', ok: true, why: 'Un numéro trop petit est toujours refusé. Tape un numéro de 100 ou plus, et valide à nouveau.' },
        { t: 'Le numéro 0050 est enregistré', why: 'Refusé : moins de 100.' },
        { t: 'L’appareil repasse sur 0100', why: 'Non, il attend un numéro valide.' }] },
    ],
  },
  {
    id: 'gel', cat: 'Appareil', title: 'Geler l’affichage (FRZ)', dur: '4 min',
    steps: [
      { t: 'info', title: 'Ce que fait FRZ', html: `${lead(`${N('FRZ')} fige les deux distances, comme une photo de l’écran. Tu peux lire ou noter un chiffre calmement. Un <b>« F »</b> s’affiche à gauche du total.`)}${keys([
        ['Pendant le gel', 'L’appareil continue de compter sans le montrer. Le total avance, et le partiel est reparti de zéro.'],
        [`${N('FRZ')} <small>à nouveau</small>`, 'L’affichage reprend en direct.']])}${piege('Si tu oublies de relancer, les chiffres restent immobiles et tu rates la case.')}<p class="tip">Regarde le panneau <b>Mémoire interne</b> sous l’appareil : il montre ce que le boîtier compte vraiment.</p>${more('<p>FRZ remet aussi à zéro la vitesse moyenne, que tu verras dans la leçon « Vitesse et moyenne ».</p>')}` },
      { t: 'task', title: 'À toi : gèle, roule, relance', html: `${etapes([`Appuie sur ${ROULER}, sous l’appareil : la voiture avance.`, `${N('FRZ')} : un « F » apparaît, et les chiffres se figent.`, 'Laisse rouler au moins 300 m. La mémoire interne, elle, continue d’avancer.', `${N('FRZ')} encore : l’affichage reprend.`])}`, setup: (d, b) => { d.total = 2.10; d.inter = 0.45; b.stopAt = null; }, check: (c) => { let on = null; for (const e of c.ev) { if (e.type === 'frz_on') on = e; else if (e.type === 'frz_off' && on && e.total - on.total >= 0.29) return true; } return false; }, expect: 'Après la relance : le TOTAL a avancé de 0,30 au moins ; le PARTIEL indique la distance parcourue depuis le gel.', hint: 'Le premier FRZ fige, le second relance.' },
      { t: 'quiz', title: 'Le piège', q: 'Le « F » est affiché depuis 2 km sans que tu t’en rendes compte. Que se passe-t-il ?', choices: [
        { t: 'Je lis des chiffres immobiles alors que la voiture avance : je rate la case', ok: true, why: 'Surveille le « F ». Le comptage interne, lui, n’est pas perdu : relance avec FRZ.' },
        { t: 'Les distances sont perdues', why: 'Non, le comptage continue en interne.' },
        { t: 'Rien, le gel s’arrête seul', why: 'Non, il faut appuyer à nouveau sur FRZ.' }] },
    ],
  },
  {
    id: 'correction', cat: 'Appareil', title: 'Recaler le total : DIS SET', dur: '5 min',
    steps: [
      { t: 'info', title: 'Recaler sur un repère sûr', rb: { c: 9 }, setup: (d) => { d.total = 3.47; d.inter = 0.80; }, html: `${lead('Après un détour ou une fausse manœuvre, ton TOTAL ne correspond plus au roadbook. <b>Recaler</b>, c’est lui redonner la bonne distance.')}<p>Fais-le à l’arrêt, devant un repère du roadbook que tu reconnais sans aucun doute.</p><p>Ici, tu es à la case 9. Le roadbook dit 3,52 km, mais ton total affiche 3,47.</p><p>La touche ${N('DISSET')} sert à taper la bonne distance. On va le faire ensemble.</p>${retiens(`Faute de frappe ? ${N('CLR')}, et la saisie repart de 0,00.`)}${more('<p>Le 303 PLUS n’a pas de touche pour ajouter ou enlever 10 m : on retape toujours la distance d’un repère.</p>')}` },
      { t: 'task', title: 'À toi : recale sur la case 9', rb: { c: 9 }, html: `<p>Tu es arrêté à la case 9, à <b>3,52 km</b> au roadbook. Ton total affiche 3,47.</p>${etapes([`${N('DISSET')} : le total passe à 0,00 et attend tes chiffres.`, `Tape ${num('00352')} : trois chiffres pour les kilomètres, deux après la virgule.`, `${N('ENTER')} : c’est validé.`])}`, setup: (d) => { d.total = 3.47; d.inter = 0; }, check: (c) => near(c.dev.total, 3.52, 0.0005) && has(c.ev, 'disset'), expect: 'TOTAL 3,52', hint: `${N('DISSET')}, puis 0 0 3 5 2, puis ${N('ENTER')}.` },
      { t: 'quiz', title: 'Erreur de frappe', q: 'Pendant DIS SET, tu tapes un mauvais chiffre.', choices: [
        { t: 'CLR du haut : la saisie repart de 0,00, je retape', ok: true, why: 'CLR du haut efface seulement ta saisie. Tu peux retaper tranquillement.' },
        { t: 'CLR du bas, puis je recommence', why: 'Le CLR du bas valide : le mauvais total serait enregistré.' },
        { t: 'J’attends que la saisie s’annule', why: 'Le 303 PLUS ne l’annule pas tout seul.' }] },
      { t: 'quiz', title: 'Écart de 200 m en roulant', q: 'Ton total a 200 m d’avance sur le roadbook depuis un détour. Que fais-tu ?', choices: [
        { t: 'Au prochain repère sûr, DIS SET sur sa distance, puis partiel à zéro', ok: true, why: 'Un recalage se fait sur un repère confirmé, pas « à peu près » en roulant.' },
        { t: 'J’attends, ça va se corriger tout seul', why: 'Un écart dû à un détour reste le même jusqu’à ce que tu recales.' },
        { t: 'Je refais l’étalonnage', why: 'Un détour ne dérègle pas l’appareil : il mesure toujours juste.' }] },
    ],
  },
  {
    id: 'inverse', cat: 'Appareil', title: 'Comptage inverse (±)', dur: '3 min',
    steps: [
      { t: 'info', title: 'Compter à l’envers', html: `${lead(`D’habitude, les distances augmentent quand la voiture avance. Avec ${N('PM')}, elles diminuent, et un <b>« - »</b> s’affiche à gauche du total.`)}<p>C’est utile quand tu as dépassé un repère. Tu fais demi-tour, le partiel redescend, et à 0,00 tu es revenu au repère.</p>${piege('Oublier d’appuyer encore sur ± pour revenir au comptage normal.')}${more('<p>Dans ce simulateur, le total et le partiel comptent tous les deux à l’envers. Ce point n’est pas confirmé pour le vrai appareil : essaie-le sur ta voiture.</p>')}` },
      { t: 'task', title: 'À toi : revenir de 0,40', html: `<p>Tu as dépassé le repère de <b>0,40 km</b>, et tu as fait demi-tour.</p>${etapes([`${N('PM')} : un « - » apparaît, et la voiture repart vers le repère.`, 'Elle s’arrête toute seule quand le partiel affiche 0,00.', `${N('PM')} encore : le « - » disparaît, et tu comptes normalement.`])}`, setup: (d, b) => { d.inter = 0.40; d.total = 6.30; d.dir = 1; b.stopAt = 0.40; b.armOnDir = true; b.rolling = true; }, check: (c) => has(c.ev, 'dir', e => e.dir === -1) && c.bench.done && near(c.dev.inter, 0, 0.01) && c.dev.dir === 1, expect: 'PARTIEL 0,00, plus de « - » à gauche du total.', hint: '± une fois (appui bref), rouler, puis ± à nouveau.' },
    ],
  },
  {
    id: 'sonde', cat: 'Appareil', title: 'Sélection de la sonde (PROBE)', dur: '3 min',
    steps: [
      { t: 'info', title: 'La touche PROBE', html: `${lead('La <b>sonde</b> est le capteur qui suit la rotation des roues. Sans elle, le Terratrip ne compte plus rien.')}<p>En haut à gauche, l’écran indique la sonde qui sert. Un appui bref sur ${N('PROBE')} passe à la suivante.</p>${cycle(['<b>P1</b> sonde 1', '<b>P OFF</b> rien ne compte', '<b>P2</b> sonde 2, si installée'])}${piege('Un appui de trop en roulant, et plus rien n’est compté. Maintenue 3 s, cette même touche (le « 0 ») remet <b>tout</b> à zéro.')}` },
      { t: 'task', title: 'À toi : le compteur ne bouge plus', html: `<p>La voiture roule, mais la distance n’augmente pas. Regarde en haut à gauche de l’écran : <b>P OFF</b>, la sonde est coupée.</p>${etapes([`${N('PROBE')}, un appui bref : <b>P1</b> s’affiche, et la distance repart.`])}`, setup: (d, b) => { d.probe = 'off'; b.rolling = true; b.stopAt = null; }, check: (c) => c.dev.probe === '1' && c.bench.rolling && !has(c.ev, 'reset_all'), expect: 'Indicateur P1 et distance qui augmente.', hint: 'Regarde l’indicateur en haut à gauche de l’écran. Appui bref sur PROBE.' },
      { t: 'quiz', title: 'Le doigt resté sur PROBE', q: 'En course, tu as maintenu PROBE 3 s par erreur : tout est à zéro. Que fais-tu ?', choices: [
        { t: 'Au prochain repère sûr, je redonne au total la distance du roadbook, et je remets le partiel à zéro', ok: true, why: 'Le total se règle avec DIS SET, et l’heure avec TIME SET. Le chrono, lui, est perdu : utilise ta montre.' },
        { t: 'J’éteins et je rallume', why: 'L’appareil garde ce qu’il avait : les zéros restent.' },
        { t: 'Je continue avec le compteur de la R12', why: 'Seulement en attendant le prochain repère sûr.' }] },
    ],
  },
  {
    id: 'chrono', cat: 'Appareil', title: 'Heure et chronomètre', dur: '6 min',
    steps: [
      { t: 'info', title: 'Heure et chrono', html: `${lead('Sur certaines portions du raid, il faut tenir une vitesse moyenne précise : c’est la <b>régularité</b>.')}<p>Le temps se compte à partir d’un signal de l’organisation, le <b>TOP</b>. Ton chrono doit partir au même moment.</p>${keys([
        [N('TIME'), 'Montre l’heure en haut et le chrono en bas.'],
        [`${N('ENTER')} <small>sur l’écran TIME</small>`, 'Lance le chrono. Un autre appui le fige à l’écran, et encore un le remet en direct. Maintenu 3 secondes, il le remet à zéro.'],
        [N('TIMESET'), 'Règle l’heure. Tu tapes 4 chiffres, puis CLR du bas la fait démarrer.']])}<p>Il existe aussi un écran avec le chrono et le partiel ensemble : <b>TSD 1</b>. Tu l’ouvres avec la touche TSD.</p>${retiens(`Sur <b>TSD 1</b>, les rôles changent : ${N('CLR')} commande le chrono, ${N('ENTER')} remet le partiel à zéro.`)}` },
      { t: 'task', title: 'À toi : règle l’heure à 09:41', html: `${etapes([`${N('TIMESET')} : l’appareil attend l’heure.`, `Tape ${num('0941')} : deux chiffres pour les heures, deux pour les minutes.`, `${N('ENTER')} : l’heure démarre.`])}`, setup: (d) => { d.clockOffset = 7 * 3600 + 12 * 60 - d.simT; }, check: (c) => has(c.ev, 'time_set', e => e.tod === 9 * 3600 + 41 * 60) && !c.dev.entry, expect: 'Heure 09:41:00 qui tourne (écran TIME).', hint: 'Pour voir l’heure : TIME.' },
      { t: 'task', title: 'À toi : départ, figé, direct, zéro', html: `${etapes([`${N('TIME')} : l’écran montre l’heure et le chrono.`, `${N('ENTER')} : le chrono part.`, `${N('ENTER')} : il se fige à l’écran, mais continue à l’intérieur.`, `${N('ENTER')} : tu le revois en direct.`, `${N('ENTER')} maintenu 3 secondes : il revient à zéro.`])}`, setup: (d) => { d.mode = 'DIS'; d.sw = { running: false, start: 0, acc: 0, held: null }; }, check: (c) => { const i = c.ev.findIndex(e => e.type === 'sw_start'); const j = c.ev.findIndex((e, k) => k > i && e.type === 'sw_hold'); const k2 = c.ev.findIndex((e, k) => k > j && e.type === 'sw_live'); const z = c.ev.findIndex((e, k) => k > k2 && e.type === 'sw_reset'); return i >= 0 && j > i && k2 > j && z > k2 && !c.dev.sw.running; }, expect: 'CHRONO 00:00, arrêté.', hint: 'CLR du bas : départ, figé, direct. Zéro : CLR du bas maintenu 3 s.' },
      { t: 'task', title: 'À toi : le TOP sur TSD 1', html: `<p>Au TOP, il faut deux gestes, en moins de 5 secondes.</p>${etapes([`${N('TSD')} : l’écran TSD 1 s’ouvre.`, `${N('CLR')} : le chrono part.`, `${N('ENTER')}, juste après : le partiel repart de zéro.`])}`, setup: (d) => { d.mode = 'DIS'; d.tsd = 1; d.sw = { running: false, start: 0, acc: 0, held: null }; d.inter = 0.73; }, check: (c) => { const S = c.ev.filter(e => e.type === 'sw_start' && e.screen === 'TSD1'); const Z = c.ev.filter(e => e.type === 'clear_inter' && e.screen === 'TSD1'); return c.dev.sw.running && S.some(s => Z.some(z => Math.abs(s.simT - z.simT) <= 5)); }, expect: 'CHRONO qui tourne, PARTIEL 0,00.', hint: 'TSD (3) ; CLR du haut = chrono ; CLR du bas = partiel.' },
    ],
  },
  {
    id: 'moyenne', cat: 'Appareil', title: 'Vitesse et moyenne (TSD 3 et 4)', dur: '5 min',
    steps: [
      { t: 'info', title: 'Les écrans TSD', html: `${lead('En régularité, il faut tenir une <b>vitesse moyenne</b>. Quatre écrans servent à la surveiller.')}<p>${N('TSD')} ouvre le premier. Maintiens-la 3 secondes pour passer au suivant.</p>${cycle(['<b>TSD 1</b> chrono + partiel', '<b>TSD 2</b> heure + partiel', '<b>TSD 3</b> total + vitesse', '<b>TSD 4</b> moyenne + partiel'])}<p>Au départ, il faut remettre la moyenne à zéro. Sinon, elle compte aussi la route d’avant.</p>${retiens(`La moyenne repart de zéro avec ${N('FRZ')}, ou quand tu remets le chrono à zéro.`)}${more('<p>Le 303 PLUS ne dit pas si tu es en avance ou en retard. Tu le calcules avec le chrono et la distance (leçon « Temps idéal, avance et retard »).</p>')}` },
      { t: 'task', title: 'À toi : moyenne remise à zéro', html: `${etapes([`${N('TSD')} : l’écran TSD 1 s’ouvre.`, 'Maintiens TSD 3 secondes, puis relâche. Fais-le trois fois, jusqu’à <kbd>TSD 4</kbd>.', `${N('FRZ')} : la moyenne revient à zéro, et l’écran se fige.`, `${N('FRZ')} encore : l’affichage reprend.`, `Appuie sur ${ROULER}, sous l’appareil : la moyenne remonte.`])}`, setup: (d, b) => { d.mode = 'DIS'; d.tsd = 1; b.stopAt = null; }, check: (c) => c.dev.screenId() === 'TSD4' && has(c.ev, 'frz_on', e => e.screen === 'TSD4') && !c.dev.frz && c.bench.rolling, expect: 'MOYENNE qui remonte depuis 0 vers ta vitesse.', hint: 'TSD, puis TSD maintenu 3 s trois fois (TSD 2, 3, 4).' },
      { t: 'quiz', title: 'Moyenne remise à zéro', q: 'Qu’est-ce qui remet la moyenne (TSD 4) à zéro ?', choices: [
        { t: 'FRZ, ou la remise à zéro du chrono', ok: true, why: 'Les deux font repartir le calcul. Après FRZ, appuie encore une fois dessus pour relancer l’affichage.' },
        { t: 'Le CLR du bas', why: 'Il remet le partiel à zéro, pas la moyenne.' },
        { t: 'Rien : elle se calcule depuis l’allumage', why: 'Non, FRZ et le chrono la remettent à zéro.' }] },
    ],
  },
  {
    id: 'pannes', cat: 'Appareil', title: 'Pannes et pièges en course', dur: '6 min',
    steps: [
      { t: 'info', title: 'Le bon réflexe', html: `${retiens('Quand le Terratrip « fait n’importe quoi » : <b>note le total et la case en cours</b>, puis cherche la cause avant de toucher à quoi que ce soit.')}${keys([
        ['Les chiffres ne bougent plus', `Un « F » à gauche du total ? L’affichage est figé : appuie sur ${N('FRZ')}. P OFF en haut à gauche ? La sonde est coupée : appuie brièvement sur ${N('PROBE')}.`],
        ['Ça compte à l’arrêt', 'Ce sont des <b>parasites</b> électriques, souvent dus à l’allumage du moteur. Coupe l’appareil <b>5 à 10 s</b> à l’interrupteur.'],
        ['Écran éclairé mais vide', `Appuie sur ${N('DIS')}, puis maintiens ${N('PM')} 3 s : tous les segments doivent s’allumer. Sinon, vérifie l’interrupteur et l’alimentation.`],
        ['Tout est à zéro', `Quelqu’un a gardé le doigt sur ${N('PROBE')}. Devant un repère sûr, retape le total avec DIS SET. Puis retape l’heure avec TIME SET.`]])}` },
      { t: 'task', title: 'À toi : le « F » oublié', html: `<p>Tu roules depuis un moment et les distances ne bougent plus. Regarde à gauche du total : tu vois un <b>« F »</b> ?</p>${etapes([`${N('FRZ')} : le « F » disparaît, et les distances repartent.`])}`, setup: (d, b) => { d.total = 3.20; d.inter = 0.18; d.freeze(); b.rolling = true; b.stopAt = null; }, check: (c) => !c.dev.frz && has(c.ev, 'frz_off') && c.bench.rolling, expect: 'Plus de « F » : les distances avancent de nouveau.', hint: `Un « F » à gauche du total : l’affichage est gelé. ${N('FRZ')} pour le relancer.` },
      { t: 'task', title: 'À toi : des chiffres affolés', html: `<p>La voiture est arrêtée, mais le partiel avance tout seul : ce sont des <b>parasites</b>.</p>${etapes(['Coupe l’appareil avec l’interrupteur, à droite du boîtier.', 'Compte lentement jusqu’à 6. Il faut au moins 5 secondes.', 'Rallume-le : le partiel ne bouge plus.'])}`, setup: (d, b) => { b.ghost = true; }, check: (c) => c.dev.on && powerCycled(c.ev), expect: 'Appareil rallumé après au moins 5 s coupé : le partiel ne bouge plus à l’arrêt.', hint: 'Interrupteur sur arrêt (touche I), compte jusqu’à 6, puis remets sur marche.' },
      { t: 'task', title: 'À toi : l’essai d’affichage', html: `<p>L’écran s’éclaire, mais tu doutes de ce qu’il affiche. L’<b>essai d’affichage</b> allume tous les segments d’un coup : tu vois tout de suite s’il en manque.</p>${etapes([`${N('DIS')} : l’essai part de cet écran.`, `${N('PM')} maintenu 3 secondes : tout s’allume.`])}<p class="small">Sur ta R12, si l’éclairage marche mais que l’essai n’allume rien, vérifie l’interrupteur et l’alimentation (page « Sur la R12 »).</p>`, setup: (d) => { d.mode = 'TIME'; }, check: (c) => has(c.ev, 'test_on'), expect: 'Tous les segments allumés (n’importe quelle touche pour sortir).', hint: `${N('DIS')}, puis ${N('PM')} maintenu 3 s.` },
      { t: 'task', title: 'À toi : tout est à zéro', rb: { c: 14 }, html: `<p>Quelqu’un a gardé le doigt sur PROBE : <b>tout est à zéro</b>. Tu es arrêté à la <b>case 14, à 12,40 km</b> au roadbook. Ta montre indique <b>10:52</b>.</p>${etapes([`${N('DISSET')}, puis ${num('01240')} : la distance de la case.`, `${N('ENTER')} : le total est bon.`, `${N('TIMESET')}, puis ${num('1052')} : l’heure de ta montre.`, `${N('ENTER')} : l’heure démarre.`])}`, setup: (d) => { d.total = 12.1; d.inter = 0.3; d.resetAll(); }, check: (c) => near(c.dev.total, 12.40, 0.0005) && has(c.ev, 'disset') && has(c.ev, 'time_set', e => e.tod === 10 * 3600 + 52 * 60) && !c.dev.entry, expect: 'TOTAL 12,40 · heure 10:52.', hint: `${N('DISSET')} 0 1 2 4 0 ${N('ENTER')}, puis ${N('TIMESET')} 1 0 5 2 ${N('ENTER')}.` },
      { t: 'quiz', title: 'Le premier réflexe', q: 'En course, le Terratrip affiche des chiffres incohérents. Ton premier réflexe ?', choices: [
        { t: 'Noter le total affiché et la case en cours, puis diagnostiquer (F ? sonde ? parasites ?)', ok: true, why: 'Tu gardes une référence pour recaler ensuite, quoi qu’il arrive.' },
        { t: 'Tout remettre à zéro (PROBE maintenu 3 s)', why: 'Tu perds le total et l’heure : c’est la pire option.' },
        { t: 'Éteindre et rallumer aussitôt', why: 'Contre les parasites, il faut rester coupé 5 à 10 s. Et ça ne règle ni un « F », ni une sonde coupée.' }] },
    ],
  },
  {
    id: 'regularite', cat: 'Régularité', title: 'Temps idéal, avance et retard', dur: '6 min', always: true,
    steps: [
      { t: 'info', title: 'Les quatre grandeurs', html: `${lead('En régularité, on te donne une vitesse à tenir en moyenne, la <b>moyenne imposée</b>. Il ne faut arriver ni trop tôt, ni trop tard.')}${keys([
        ['Temps idéal', 'Le temps que tu devrais avoir mis. En secondes : <i>distance ÷ moyenne imposée × 3600</i>.'],
        ['Temps écoulé', 'Ton chrono depuis le <b>TOP</b>, le signal de départ.'],
        ['Vitesse instantanée', 'Ta vitesse à cet instant. Elle bouge tout le temps.'],
        ['Moyenne', 'Distance ÷ temps écoulé. <b>C’est elle qui compte</b> en régularité.']])}<p class="ex">À 36 km/h, 1 km prend 100 s. Pour 2 km, le temps idéal est donc de 200 s, soit 3 min 20 s.</p><p class="formule"><small>Ton écart</small>écart = temps écoulé − temps idéal</p><p>Positif : tu es en <b>retard</b>. Négatif : tu es en <b>avance</b>.</p><p class="ex">Objectif 12 min, passage en 12 min 25 s : 25 s de retard.</p>` },
      { t: 'quiz', title: 'Temps idéal', q: 'Moyenne imposée 36 km/h. Tu es à 3,00 km du départ du secteur. Temps idéal ?', choices: [{ t: '5 min 00 s', ok: true, why: '3,00 ÷ 36 × 3600 = 300 s. À 36 km/h, 1 km prend 100 s.' }, { t: '4 min 30 s', why: 'Ce serait 40 km/h.' }, { t: '6 min 00 s', why: 'Ce serait 30 km/h.' }] },
      { t: 'drill', title: 'À toi : fais la lecture', html: '<p>Prends une calculatrice. Calcule d’abord le temps idéal : distance ÷ moyenne × 3600. Puis l’écart : chrono moins temps idéal.</p><p>Il faut trois bonnes réponses d’affilée, à 2 secondes près.</p>', count: 3 },
      { t: 'quiz', title: 'Retard dans un village', q: '30 s de retard à l’entrée d’un village limité à 30 km/h. Que fais-tu ?', choices: [{ t: 'Je respecte la limitation. Je rattrape seulement là où c’est permis, sinon j’accepte la pénalité', ok: true, why: 'Les limitations passent avant le chrono. Un excès est pénalisé et dangereux.' }, { t: 'Je roule à 45 pour rattraper', why: 'Interdit : excès de vitesse.' }, { t: 'Je coupe par une autre piste', why: 'Hors roadbook : contrôles manqués et pénalités.' }] },
      { t: 'quiz', title: 'Instantanée et moyenne', q: 'Secteur à 36 km/h. Le compteur indique 45 km/h, ta moyenne depuis le TOP est 32 km/h.', choices: [{ t: 'Je suis en retard malgré ma vitesse actuelle', ok: true, why: 'Seule la moyenne dit si tu es dans le temps. 32 < 36 : retard, que tu es en train de réduire.' }, { t: 'Je suis en avance', why: 'La vitesse instantanée ne dit rien du cumul.' }, { t: 'Impossible à dire', why: 'La moyenne suffit : 32 < 36.' }] },
    ],
  },
  {
    id: 'recalage', cat: 'Roadbook', title: 'Retrouver ses repères après une erreur', dur: '7 min', always: true,
    steps: [
      { t: 'info', title: 'Écart ponctuel ou dérive ?', rb: { c: 12 }, setup: (d) => { d.total = 7.95; d.inter = 0.42; }, html: `${lead('À chaque case, compare ton TOTAL à la distance du roadbook. S’ils sont différents, il y a deux causes possibles.')}${keys([
        ['Écart ponctuel', 'Il apparaît d’un coup (détour, mauvaise piste, remise à zéro, panne) puis reste stable. <b>Recale</b> : redonne au total la distance d’un repère sûr, avec la touche DIS SET.'],
        ['Dérive', 'L’écart grandit avec les kilomètres (pneus, pression, étalonnage). <b>Refais l’étalonnage</b>, puis recale.']])}<p class="sub">Après une erreur :</p>${howto(['Arrête-toi.', 'Reviens au <b>dernier repère</b> que tu as reconnu sans aucun doute.', 'Règle le total sur sa distance, avec DIS SET.', 'Remets le partiel à zéro avec CLR du bas, et repars.'])}` },
      { t: 'quiz', title: 'Diagnostic 1', rb: { rows: [[2, 1.20, 1.25], [3, 2.60, 2.70], [4, 4.00, 4.15]] }, q: 'Roadbook / Terratrip : case 2 = 1,20 / 1,25 · case 3 = 2,60 / 2,70 · case 4 = 4,00 / 4,15', choices: [{ t: 'Dérive : environ +3,7 %, l’écart grandit', ok: true, why: '+50 m, +100 m, +150 m : l’écart grandit avec la distance. Il faut refaire l’étalonnage.' }, { t: 'Écart ponctuel', why: 'Un écart ponctuel resterait stable d’une case à l’autre.' }, { t: 'Tout va bien', why: '150 m à 4 km, c’est trop pour trouver une case.' }] },
      { t: 'quiz', title: 'Diagnostic 2', rb: { rows: [[2, 1.20, 1.20], [3, 2.60, 2.95], [4, 4.00, 4.35]] }, q: 'Roadbook / Terratrip : case 2 = 1,20 / 1,20 · case 3 = 2,60 / 2,95 · case 4 = 4,00 / 4,35', choices: [{ t: 'Écart ponctuel de 350 m entre les cases 2 et 3 : un détour', ok: true, why: 'L’écart saute puis reste stable. Il suffit de recaler sur un repère sûr.' }, { t: 'Dérive', why: 'Une dérive grandirait encore entre les cases 3 et 4.' }, { t: 'Il faut refaire l’étalonnage', why: 'Non : l’étalonnage est bon (1,20 / 1,20, puis écart constant).' }] },
      { t: 'task', title: 'À toi : total effacé par erreur', rb: { c: 12 }, html: `<p>Le total a été effacé par erreur. Tu es arrêté à la <b>case 12, à 7,85 km</b> au roadbook.</p>${etapes([`${N('DISSET')} : le total passe à 0,00 et attend tes chiffres.`, `Tape ${num('00785')} : trois chiffres pour les kilomètres, deux après la virgule.`, `${N('ENTER')} : le total est bon.`, `${N('ENTER')} encore : le partiel repart de zéro pour la case suivante.`])}`, setup: (d) => { d.total = 1.65; d.inter = 0.42; }, check: (c) => near(c.dev.total, 7.85, 0.0005) && near(c.dev.inter, 0, 0.005) && has(c.ev, 'disset'), expect: 'TOTAL 7,85 · PARTIEL 0,00', hint: 'DIS SET, 0 0 7 8 5, CLR du bas ; puis CLR du bas encore pour le partiel.' },
      { t: 'quiz', title: 'Où se recaler ?', q: 'Après une mauvaise piste, sur quoi te recales-tu ?', choices: [{ t: 'Sur le dernier repère du roadbook que tu as reconnu avec certitude', ok: true, why: 'Seul un repère confirmé donne une distance sûre. Ensuite, DIS SET sur sa distance et partiel à zéro.' }, { t: 'Sur l’endroit où je me rends compte de l’erreur', why: 'Sa distance au roadbook est inconnue.' }, { t: 'Je remets tout à zéro', why: 'Tu perdrais le lien avec les distances totales du roadbook.' }] },
    ],
  },
];

// ---------------------------------------------------------------- gestes : consigne courte, piste, « Montre-moi »
// Chaque exercice est un « geste » suivi dans la maîtrise (séance du jour).
// brief : consigne courte, sans aide (séance du jour) · clue : premier indice, sans donner la solution
// show : séquence rejouée sur l'appareil par « Montre-moi » (k touche, hold ms, say texte, wait ms, roll 'start' | 'done').
const D = (digits, say) => [...digits].map((c, k) => ({ k: DIG[c], say: k === 0 ? say : undefined }));
const K = (k, say, hold) => ({ k, say, hold });
const GESTES = {
  'À toi : allume l’appareil': { g: 'allumer', brief: 'Allume le Terratrip.', clue: 'Le 303 PLUS n’a pas de touche marche/arrêt.', show: [K('SWITCH', 'Interrupteur sur marche (levier en bas).')] },
  'À toi : fais le tour des écrans': { g: 'ecrans', brief: 'Affiche l’écran TIME, puis un écran TSD, puis reviens sur DIS.', clue: 'Chaque écran a sa propre touche bleue.', show: [K('TIME', 'TIME : heure et chrono.'), K('TSD', 'TSD : écrans de régularité.'), K('DIS', 'DIS : total et partiel.')] },
  'À toi : la case 7': { g: 'case7', brief: 'Case 7 : 5,40 km du départ, 0,65 km depuis la précédente. Roule jusqu’à la case et prépare la suivante.', clue: 'Quel afficheur compte depuis la case précédente ? Et à quel moment le remettre à zéro ?', show: [{ roll: 'done', say: 'On roule jusqu’à la case : partiel 0,65.' }, K('ENTER', 'À la case : CLR du bas, partiel à zéro. Le total reste à 5,40.')] },
  'À toi : 0100 dans C2': { g: 'cal-0100', brief: 'Mets le numéro 0100 dans C2 et laisse C2 en service.', clue: 'CAL affiche le numéro en service ; un second CAL dans les 3 s affiche l’autre.', show: [K('CAL', 'CAL : C1 s’affiche.'), K('CAL', 'CAL encore : C2.'), K('CALSET', 'CAL SET : saisie du numéro.'), ...D('0100', 'On tape 0 1 0 0.'), K('ENTER', 'CLR du bas : validé, C2 en service.')] },
  'À toi : roule 1,000 km': { g: 'base-1km', brief: 'C2 est sur 0100. Compte les impulsions sur 1 km, et lis le partiel à l’arrivée.', clue: 'La voiture démarre quand le partiel repart de zéro.', show: [K('ENTER', 'Sur la borne : partiel à zéro, la voiture démarre.'), { roll: 'done', say: 'La voiture roule 1 km, puis tu lis le partiel.' }] },
  'À toi : tape le numéro lu': { g: 'cal-saisie', brief: 'Après la base, le partiel affiche 23,10. Enregistre le bon numéro dans C2.', clue: '23,10 sur le partiel donne un numéro à 4 chiffres, sans la virgule.', show: [K('CAL', 'CAL : C2 = 0100 s’affiche.'), K('CALSET', 'CAL SET.'), ...D('2310', 'On tape 2 3 1 0.'), K('ENTER', 'CLR du bas : validé.')] },
  'À toi : contrôle sur un second passage': { g: 'base-controle', brief: 'Refais le même kilomètre pour contrôler ton nouveau numéro.', clue: 'Comme la première fois : la voiture démarre quand le partiel repart de zéro.', show: [K('ENTER', 'Partiel à zéro : la voiture démarre.'), { roll: 'done', say: 'Arrivée : le partiel doit afficher 1,00.' }] },
  'À toi : C2 = 2273, en service': { g: 'cal-2273', brief: 'Mets 2273 dans C2 et laisse C2 en service.', clue: 'CAL, puis CAL encore pour atteindre C2.', show: [K('CAL', 'CAL : C1.'), K('CAL', 'CAL : C2.'), K('CALSET', 'CAL SET.'), ...D('2273', 'On tape 2 2 7 3.'), K('ENTER', 'Validé.')] },
  'À toi : reviens sur C1': { g: 'cal-c1', brief: 'Remets C1 en service sans changer son numéro.', clue: 'Le numéro resté affiché 3 s sans appui devient celui utilisé.', show: [K('CAL', 'CAL : C2, en service.'), K('CAL', 'CAL encore : C1.'), { wait: 3600, say: 'On ne touche plus à rien pendant 3 s : C1 en service.' }] },
  'À toi : gèle, roule, relance': { g: 'gel', brief: 'En roulant : gèle l’affichage, laisse passer au moins 300 m, puis relance-le.', clue: 'Une seule touche gèle et relance.', show: [{ roll: 'start', say: 'La voiture roule.' }, K('FRZ', 'FRZ : « F », affichage figé.'), { wait: 8000, say: 'On laisse passer 300 m… regarde la mémoire interne.' }, K('FRZ', 'FRZ : affichage relancé.')] },
  'À toi : recale sur la case 9': { g: 'disset', brief: 'Tu es à la case 9, confirmée à 3,52 km. Recale le total.', clue: 'La touche de réglage du total est à côté de DIS.', show: [K('DISSET', 'DIS SET : le total affiche 0,00.'), ...D('00352', 'On tape 0 0 3 5 2.'), K('ENTER', 'CLR du bas : validé.')] },
  'À toi : revenir de 0,40': { g: 'inverse', brief: 'Tu as dépassé le repère de 0,40 km : reviens-y en comptage décroissant, puis repasse en croissant.', clue: 'Une touche inverse le sens de comptage ; un « - » s’affiche.', show: [K('PM', '± : comptage décroissant, la voiture revient.'), { roll: 'done', say: 'Partiel 0,00 : on est au repère.' }, K('PM', '± : retour en croissant.')] },
  'À toi : le compteur ne bouge plus': { g: 'sonde', brief: 'La voiture roule, mais rien ne compte. Répare.', clue: 'Regarde l’indicateur en haut à gauche de l’écran.', show: [K('PROBE', 'Appui bref sur PROBE : sonde 1.')] },
  'À toi : règle l’heure à 09:41': { g: 'timeset', brief: 'Règle l’heure à 09:41.', clue: 'Il y a une touche SET pour l’heure.', show: [K('TIMESET', 'TIME SET.'), ...D('0941', 'On tape 0 9 4 1.'), K('ENTER', 'CLR du bas : l’heure démarre.')] },
  'À toi : départ, figé, direct, zéro': { g: 'chrono', brief: 'Sur l’écran TIME : lance le chrono, fige-le, remets-le en direct, puis à zéro.', clue: 'Sur l’écran TIME, tout passe par le CLR du bas.', show: [K('TIME', 'TIME.'), K('ENTER', 'CLR du bas : départ.'), { wait: 1500 }, K('ENTER', 'Figé à l’écran.'), { wait: 1200 }, K('ENTER', 'En direct.'), K('ENTER', 'Maintenu 3 s : zéro.', 3300)] },
  'À toi : le TOP sur TSD 1': { g: 'top', brief: 'Au TOP, sur TSD 1 : chrono lancé et partiel à zéro, en moins de 5 s.', clue: 'Sur TSD 1, chaque CLR a son rôle : l’un le chrono, l’autre le partiel.', show: [K('TSD', 'TSD : écran TSD 1.'), K('CLR', 'CLR du haut : départ du chrono.'), K('ENTER', 'CLR du bas : partiel à zéro.')] },
  'À toi : moyenne remise à zéro': { g: 'moyenne', brief: 'Affiche TSD 4, remets la moyenne à zéro, relance l’affichage et roule.', clue: 'Maintenir TSD 3 s passe à l’écran TSD suivant.', show: [K('TSD', 'TSD : TSD 1.'), K('TSD', 'Maintenu 3 s : TSD 2.', 3300), K('TSD', 'TSD 3.', 3300), K('TSD', 'TSD 4.', 3300), K('FRZ', 'FRZ : moyenne à zéro (et gel).'), K('FRZ', 'FRZ : affichage relancé.'), { roll: 'start', say: 'On roule : la moyenne remonte.' }] },
  'À toi : total effacé par erreur': { g: 'total-efface', brief: 'Total effacé par erreur. Tu es à la case 12, confirmée à 7,85 km : recale et prépare la case suivante.', clue: 'Deux gestes : régler le total, puis le partiel.', show: [K('DISSET', 'DIS SET.'), ...D('00785', 'On tape 0 0 7 8 5.'), K('ENTER', 'Total recalé.'), K('ENTER', 'CLR du bas : partiel à zéro.')] },
  'À toi : le « F » oublié': { g: 'f-oublie', brief: 'En roulant, les distances ne bougent plus. Répare.', clue: 'Regarde à gauche du total.', show: [K('FRZ', 'FRZ : plus de « F », les distances repartent.')] },
  'À toi : des chiffres affolés': { g: 'parasites', brief: 'À l’arrêt, le partiel avance tout seul : traite les parasites.', clue: 'Il faut couper l’appareil quelques secondes.', show: [K('SWITCH', 'Interrupteur sur arrêt.'), { wait: 6000, say: 'On attend 5 à 10 s…' }, K('SWITCH', 'On rallume : plus de parasites.')] },
  'À toi : l’essai d’affichage': { g: 'essai', brief: 'Lance l’essai d’affichage.', clue: 'Il se lance depuis l’écran DIS, par un appui long.', show: [K('DIS', 'DIS.'), K('PM', '± maintenu 3 s : tous les segments.', 3300)] },
  'À toi : tout est à zéro': { g: 'reset-recal', brief: 'Tout est à zéro. Case 14 confirmée à 12,40 km, il est 10:52 : recale le total et l’heure.', clue: 'Deux touches SET : une pour la distance, une pour l’heure.', show: [K('DISSET', 'DIS SET.'), ...D('01240', 'On tape 0 1 2 4 0.'), K('ENTER', 'Total recalé.'), K('TIMESET', 'TIME SET.'), ...D('1052', 'On tape 1 0 5 2.'), K('ENTER', 'Heure réglée.')] },
};
for (const L of LESSONS) for (const s of L.steps) { if (s.t === 'task' && GESTES[s.title]) Object.assign(s, GESTES[s.title]); }

// Mauvais résultat : dire ce qui manque (texte écrit, pas enregistré). miss(e, c) : message, ou rien si tout va bien.
const km = (v) => v.toFixed(2).replace('.', ',') + ' km';
const wrongTotal = (goal) => (e) => e.type === 'disset' && !near(e.value, goal, 0.0005) ? `Tu as réglé le total sur ${km(e.value)} : il faut ${km(goal)}. Appuie sur DIS SET et retape les 5 chiffres.` : '';
const hhmm = (t) => `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`;
const wrongTime = (goal) => (e) => e.type === 'time_set' && hhmm(e.tod) !== goal ? `Tu as réglé ${hhmm(e.tod)} : il faut ${goal}. Appuie sur TIME SET et retape les 4 chiffres.` : '';
const wrongCal = (goal, tol = 0) => (e) => {
  if (e.type !== 'cal_set') return '';
  if (e.idx !== 1) return `Tu as changé C${e.idx + 1} : ici, c’est C2. Appuie sur CAL jusqu’à voir C2, puis sur CAL SET dans les 3 secondes.`;
  return Math.abs(e.value - goal) > tol ? `Tu as tapé ${String(e.value).padStart(4, '0')} : il faut ${String(goal).padStart(4, '0')}. Appuie sur CAL, puis CAL SET, et retape le numéro.` : '';
};
const MISS = {
  'cal-0100': wrongCal(100), 'cal-saisie': wrongCal(2310, 3), 'cal-2273': wrongCal(2273),
  disset: wrongTotal(3.52), 'total-efface': wrongTotal(7.85), timeset: wrongTime('09:41'),
  'reset-recal': (e) => wrongTotal(12.40)(e) || wrongTime('10:52')(e),
  gel: (e, c) => {
    if (e.type !== 'frz_off') return '';
    const on = c.ev.filter(x => x.type === 'frz_on').pop(), m = on ? Math.round((e.total - on.total) * 1000) : 0;
    return m >= 290 ? '' : `Relancé trop tôt : la voiture a roulé ${m} m depuis le gel, il en faut 300.${c.bench.rolling ? '' : ' Appuie sur Rouler.'} Gèle à nouveau avec FRZ, attends, puis relance.`;
  },
  moyenne: (e) => e.type === 'frz_on' && e.screen !== 'TSD4' ? 'Tu n’es pas sur l’écran TSD 4. Relance avec FRZ, puis maintiens TSD 3 secondes pour passer à l’écran suivant, jusqu’à TSD 4.' : '',
  top: (e, c) => {
    if (e.type !== 'clear_inter' || !c.dev.sw.running) return '';
    const st = c.ev.filter(x => x.type === 'sw_start').pop();
    return st && e.simT - st.simT > 5 ? 'Plus de 5 secondes après le départ du chrono. Remets-le à zéro (CLR du haut maintenu 3 secondes), puis refais les deux gestes à la suite.' : '';
  },
};
for (const L of LESSONS) for (const s of L.steps) if (MISS[s.g]) s.miss = MISS[s.g];

// Effets qui demandent un appui long : un appui court n'y mène pas, et inversement.
const LONG_FX = new Set(['clear_total', 'sw_reset', 'reset_all', 'test_on']);
/** Suit les touches attendues par l'exercice (celles de « Montre-moi ») : un bon appui, au bon moment, n'est pas une erreur. */
export function keyTrack(show = []) {
  const seq = []; let roll = false;
  for (const x of show) { if (x.roll === 'done') roll = true; if (x.k) { seq.push({ k: x.k, long: !!x.hold, roll }); roll = false; } }
  let at = 0, good = null, early = false;
  return {
    /** À chaque événement de l'appareil ; renvoie vrai si l'effet vient du bon appui. */
    expected(e, bench) {
      const k = e.type === 'key' ? e.key : e.type === 'power_off' || e.type === 'power_on' ? 'SWITCH' : null;
      if (k) {
        const n = seq[at] && seq[at].k === k ? at : seq[0] && seq[0].k === k ? 0 : -1;
        early = n >= 0 && seq[n].roll && !bench.done;
        good = n >= 0 && !early ? seq[n] : null;
        if (good) at = n + 1;
      }
      return !!good && e.type !== 'noop' && good.long === LONG_FX.has(e.type);
    },
    /** Vrai si la bonne touche a été appuyée avant la fin du roulage. */
    early: () => early,
  };
}

/** Ce qu'il faut retravailler après une erreur de parcours : geste suivi (g) et étape de leçon. */
export const REMEDY = {
  partial_missed: { g: 'case7', lesson: 'total-partiel', step: 'À toi : la case 7', label: 'Remettre le partiel à zéro à chaque case' },
  total_cleared: { g: 'total-efface', lesson: 'recalage', step: 'À toi : total effacé par erreur', label: 'Recaler après un total effacé' },
  recal_missing: { g: 'disset', lesson: 'correction', step: 'À toi : recale sur la case 9', label: 'Recaler le total sur un repère sûr' },
  recal_bad: { g: 'disset', lesson: 'correction', step: 'À toi : recale sur la case 9', label: 'Recaler le total sur un repère sûr' },
  recal_off: { g: 'disset', lesson: 'correction', step: 'À toi : recale sur la case 9', label: 'Recaler le total sur un repère sûr' },
  frz_long: { g: 'f-oublie', lesson: 'pannes', step: 'À toi : le « F » oublié', label: 'Repérer et relancer un affichage gelé' },
  probe_off: { g: 'sonde', lesson: 'sonde', step: 'À toi : le compteur ne bouge plus', label: 'Remettre la bonne sonde' },
  dev_off: { g: 'allumer', lesson: 'prise-en-main', step: 'À toi : allume l’appareil', label: 'Allumer et vérifier l’appareil' },
  pwr: { g: 'allumer', lesson: 'prise-en-main', step: 'À toi : allume l’appareil', label: 'Allumer et vérifier l’appareil' },
  sw_top: { g: 'top', lesson: 'chrono', step: 'À toi : le TOP sur TSD 1', label: 'Lancer le chrono au TOP' },
  cal_bad: { g: 'cal-saisie', lesson: 'etalonnage-auto', step: 'À toi : tape le numéro lu', label: 'Entrer le numéro d’étalonnage' },
  rb_desync: { lesson: 'total-partiel', step: 'Au bon embranchement', label: 'Faire avancer le roadbook à chaque case' },
  case_missed: { lesson: 'total-partiel', step: 'À l’approche', label: 'Surveiller le partiel à l’approche d’une case' },
  nav_wrong: { lesson: 'recalage', step: 'Où se recaler ?', label: 'Se recaler après une mauvaise piste' },
  back: { lesson: 'recalage', step: 'Où se recaler ?', label: 'Se recaler après une mauvaise piste' },
  off: { lesson: 'recalage', step: 'Où se recaler ?', label: 'Se recaler après une mauvaise piste' },
  end_off: { lesson: 'recalage', step: 'Où se recaler ?', label: 'Se recaler après une mauvaise piste' },
  cp: { lesson: 'regularite', step: 'À toi : fais la lecture', label: 'Calculer son avance ou son retard' },
  cp_missed: { lesson: 'regularite', step: 'À toi : fais la lecture', label: 'Calculer son avance ou son retard' },
  overspeed: { lesson: 'regularite', step: 'Retard dans un village', label: 'Gérer un retard sans excès de vitesse' },
};
/** Ce que la voix dit en arrivant sur une étape. */
const BLOCK = /<p\b[^>]*>[\s\S]*?<\/p>|<li\b[^>]*>[\s\S]*?<\/li>|<div><dt>[\s\S]*?<\/div>/g;
/** Découpe une consigne en morceaux lus un par un : le HTML reçoit un repère data-seg par morceau, et la voix le texte de chacun. */
export function segments(html) {
  const talk = []; const [main, ...rest] = String(html || '').split(/(?=<details)/);
  const out = main.replace(BLOCK, (m) => { const t = htmlToText(m); if (!t) return m; talk.push(t); return m.replace(/^<(\w+)/, `<$1 data-seg="${talk.length - 1}"`); });
  return { html: out + rest.join(''), talk };
}
const KEY_RE = [['SWITCH', /interrupteur/i], ['ENTER', /CLR du bas/], ['CLR', /CLR du haut/], ['CALSET', /CAL SET/], ['DISSET', /DIS SET/], ['TIMESET', /TIME SET/], ['CAL', /\bCAL\b(?! SET)/], ['DIS', /\bDIS\b(?! SET)/], ['TIME', /\bTIME\b(?! SET)/], ['TSD', /\bTSD\b/], ['FRZ', /\bFRZ\b/], ['PROBE', /\bPROBE\b/], ['PM', /\+\/−|±/]];
/** Touches de l'appareil citées dans un texte. */
export const keysIn = (text) => KEY_RE.filter(([, re]) => re.test(text)).map(([k]) => k);

export function stepTalk(s, practice = false) {
  const title = s.title.replace(/^À toi : (.)/, (_, c) => 'À toi. ' + c.toUpperCase());
  if (practice && s.t === 'task') return `${s.brief || title}`;
  if (s.t === 'quiz') return `Question. ${s.q} ${s.choices.map((c, k) => `Réponse ${k + 1} : ${c.t}.`).join(' ')}`;
  const end = s.t === 'demo' ? ' Appuie sur Voir la démonstration.' : '';
  return `${title}. ${htmlToText(s.html)}${end}`;
}
/** Morceaux dits à l'arrivée sur une étape : le titre, puis chaque bloc de la consigne. */
export function stepSpeech(s) {
  const title = s.title.replace(/^À toi : (.)/, (_, c) => 'À toi. ' + c.toUpperCase()) + '.';
  if (s.t === 'quiz') return ['Question.', s.q, ...s.choices.map((c, k) => `Réponse ${k + 1}. ${c.t}.`)];
  return [title, ...segments(s.html).talk];
}
/** Lien vers une étape de leçon, par son titre. */
export function stepLink(lessonId, title) {
  const L = LESSONS.find(l => l.id === lessonId);
  const k = L ? L.steps.findIndex(s => s.title === title) : -1;
  return L ? `#/lecon/${L.id}${k > 0 ? '/' + k : ''}` : '#/lecons';
}

// ---------------------------------------------------------------- banc de roulage
/** Remet le banc à zéro et à l'arrêt au début de chaque étape (avant le réglage propre à l'étape).
 *  La distance repart de 0 : sinon une démonstration terminée à l'arrêt automatique
 *  laisserait le banc « déjà arrivé » à l'étape suivante. */
export function resetBench(bench) {
  Object.assign(bench, { rolling: false, dist: 0, stopAt: null, done: false, armOnClear: false, armOnDir: false, armed: false, armSeen: 0, ppk: 2196 });
}

/** Prépare une étape : banc à zéro ; pour un exercice, une démonstration ou une étape qui a son réglage, appareil allumé dans un état
 *  propre (écran DIS, sans saisie ni gel, sonde 1, comptage croissant, aucune touche tenue), puis réglage de l'étape.
 *  Appelée à l'arrivée sur l'étape et par « Recommencer l'étape » : on peut toujours repartir de zéro. */
export function prepareStep(dev, bench, step, active = true) {
  resetBench(bench);
  if (!active || (step.t !== 'task' && step.t !== 'demo' && !step.setup)) return;
  dev.held.clear();
  dev.powered = true; dev.setSwitch(true); dev.on = true;
  Object.assign(dev, { mode: 'DIS', entry: null, calShow: null, frz: null, test: false, err: null, dir: 1, probe: '1' });
  if (step.setup) step.setup(dev, bench);
}

/** Démarre (ou redémarre) une base de mesure à chaque nouvelle manipulation attendue :
 *  remise à zéro du partiel (armOnClear) ou passage en comptage décroissant (armOnDir).
 *  Un second appui par erreur relance donc la base au lieu de bloquer l'exercice. */
export function armBench(bench, ev, dev) {
  if (bench.armOnClear) {
    const n = ev.filter(e => e.type === 'clear_inter').length;
    if (n > bench.armSeen) { bench.armSeen = n; Object.assign(bench, { armed: true, dist: 0, done: false, rolling: true }); }
  }
  if (bench.armOnDir) {
    const n = ev.filter(e => e.type === 'dir' && e.dir === -1).length;
    if (n > bench.armSeen) { bench.armSeen = n; Object.assign(bench, { armed: true, dist: 0, done: false, rolling: true, stopAt: Math.max(0, Math.abs(dev.inter)) }); }
  }
  if (bench.ghost && powerCycled(ev)) bench.ghost = false; // parasites : disparus après 5 s coupé
  return (bench.armOnClear || bench.armOnDir) && !bench.armed; // true : en attente de la manipulation
}

/** Fait avancer le banc de dt secondes (accéléré ×4) ; renvoie les km parcourus. S'arrête tout seul à stopAt. */
export function benchAdvance(bench, dt) {
  if (!bench.rolling) return 0;
  let km = bench.speed / 3600 * dt * 4;
  if (bench.stopAt != null && bench.dist + km >= bench.stopAt) { km = Math.max(0, bench.stopAt - bench.dist); bench.rolling = false; bench.done = true; }
  bench.dist += km;
  return km;
}

// ---------------------------------------------------------------- lecteur
export function renderLessonList(root) {
  const setup = store.setup();
  const cfg = deviceConfig(setup);
  const done = store.lessons();
  const groups = {};
  for (const l of LESSONS) (groups[l.cat] = groups[l.cat] || []).push(l);
  const nAll = LESSONS.filter(l => done[l.id]).length;
  const xpKeys = xpState().keys;
  const GEN = { Appareil: 'L’appareil', Roadbook: 'Le roadbook', 'Régularité': 'La régularité' };
  const first = LESSONS.find(l => !done[l.id] && !(l.need && l.need(cfg)));
  root.innerHTML = `<section class="page">${photoHead('copilote', 'Leçons', 'Une manipulation à la fois, 3 à 8 minutes chacune. La voix te guide et la touche à regarder s’allume.', `<div class="ph-p"><b>${nAll} sur ${LESSONS.length}</b> terminées<div class="progress"><i style="width:${nAll / LESSONS.length * 100}%"></i></div></div>`)}
    ${Object.entries(groups).map(([g, ls]) => `<section class="gen"><header><h2>${esc(GEN[g] || g)}</h2><p>${ls.filter(l => done[l.id]).length} sur ${ls.length}</p></header><ol>${ls.map(l => {
      const why = l.need ? l.need(cfg) : null, { got, max } = lessonXp(l, xpKeys), pc = done[l.id] ? 100 : Math.round(got / max * 100);
      return `<li class="${done[l.id] ? 'done' : l === first ? 'now' : ''}${why ? ' na' : ''}"><a href="#/lecon/${l.id}"><b>${esc(l.title)}</b><small>${why ? esc(why) : `${l.dur}${done[l.id] ? ', faite' : l === first ? ', à faire maintenant' : ''}`}</small>${done[l.id] ? icon('check') : icon('arrow')}<i class="gen-p"><i style="width:${pc}%"></i></i></a></li>`; }).join('')}</ol></section>`).join('')}</section>`;
}

/**
 * Lecteur de leçon. opts.start : étape de départ. opts.practice : séance du jour (liste de gestes à faire sans aide).
 * Renvoie une fonction de nettoyage.
 */
export function runLesson(root, id, go, opts = {}) {
  const practice = opts.practice || null;
  const L = practice ? { id: 'seance', cat: 'Séance du jour', title: practice.title, dur: `${practice.items.length} gestes`, steps: practice.items.map(x => Object.assign({}, x.step, { lid: x.lesson.id, k: x.k })) }
    : LESSONS.find(l => l.id === id);
  if (!L) { root.innerHTML = '<p>Leçon introuvable.</p>'; return () => {}; }
  const setup = store.setup();
  const cfg = deviceConfig(setup);
  const lessonNA = !practice && L.need ? L.need(cfg) : null;
  const dev = new Terratrip({ caps: cfg.caps, acc: Object.assign({}, cfg.acc, { probe1: 'roue', probe2: 'none' }), cal: [2196, 2196] });
  dev.clockOffset = 10 * 3600;
  const bench = { speed: 40, rolling: false, dist: 0, ppk: 2196, stopAt: null, done: false };
  let ev = [];
  let i = Math.max(0, Math.min(L.steps.length - 1, Number(opts.start) || 0));
  let stepDone = false;
  let lastFeedback = '';
  let wins = 0; // exercices réussis, pour varier les félicitations
  let errors = 0; // appuis à effet indésirable dans l'étape en cours
  let t0 = 0; // début de l'étape (séance : chrono)
  const helped = new Set(); // étapes où une aide a été utilisée (indice, « Montre-moi », « Je ne sais pas »)
  const results = {}; // séance : résultat par étape
  const quizMiss = new Set(); // questions ratées au moins une fois (moins d'XP)
  let preparing = false; // préparation d'une étape : ses appuis ne sont pas des erreurs de l'élève
  const prep = (s) => { preparing = true; try { prepareStep(dev, bench, s); } finally { preparing = false; } };
  const stepKey = (k = i) => `${L.id}:${k}`;
  const shortT = (s) => s.title.replace(/^À toi : (.)/, (_, c) => c.toUpperCase());
  dev.onEvent(e => { ev.push(e); tick(e); explain(e); });

  root.innerHTML = `<section class="page lesson-page${practice ? ' practice' : ''}" data-lieu="${esc(L.cat)}" data-lecon="${esc(L.id)}">
    <a class="back" href="${practice ? '#/' : '#/lecons'}">← ${practice ? 'Accueil' : 'Leçons'}</a>
    <div class="lesson-grid">
      <div class="lesson-text">
        <span class="eyebrow">${esc(L.title)}</span><h1>${esc(L.title)}</h1>
        ${practice ? '<p class="small">Seul face à l’appareil : une consigne courte, comme en course. Aucun indice tant que tu n’as pas cliqué sur « Je ne sais pas ».</p>' : ''}
        ${lessonNA ? `<p class="warn-t">${esc(lessonNA)} Tu peux lire la leçon ; les exercices de cette fonction sont désactivés pour ton profil.</p>` : ''}
        <ol class="steps" id="steps">${L.steps.map((s, k) => `<li data-k="${k}"><button type="button" data-go="${k}" title="Aller à l’étape ${k + 1} : ${esc(s.title)}">${k + 1}. ${esc(s.title.replace(/^À toi : (.)/, (_, c) => c.toUpperCase()))}</button></li>`).join('')}</ol>
        <div class="step card" id="step"></div>
        <div class="feedback" id="fb" hidden></div>
        <div class="row nav"><button class="btn ghost" id="prev" aria-label="Étape précédente">←<span> Précédent</span></button><button class="btn ghost" id="redo" title="Remet l’appareil et la voiture comme au début de l’étape" aria-label="Recommencer l’étape">↺<span> Recommencer l’étape</span></button><button class="btn primary" id="next">Suivant →</button></div>
      </div>
      <div class="lesson-dev">
        <div class="mission-pin" id="pin" hidden></div>
        <div class="rb-ex" id="rbx" hidden></div>
        <div id="modes" hidden></div>
        <div id="ldev"></div>
        <div class="bench card"><h3>Faire rouler la voiture</h3>
          <div class="row"><button class="btn" id="roll">▶ Rouler</button><label>Vitesse <input type="range" id="spd" min="10" max="90" step="5" value="40"> <b id="spdv">40</b> km/h</label><span id="bKm"></span></div>
          <p class="b-mem" id="bMem"></p><p class="small" id="bInfo"></p>
        </div>
        <div class="internal card"${practice ? ' hidden' : ''}><h3>Mémoire interne <small>(ce que l’appareil compte vraiment)</small></h3><div id="mem"></div></div>
      </div>
    </div></section>`;
  const $ = (q) => root.querySelector(q);
  const ui = mountDevice($('#ldev'), () => dev, { locked: () => playing || showing });
  $('#ldev').prepend($('#modes')); // sur téléphone, le schéma reste collé à l'appareil
  const fb = $('#fb');

  function explain(e) {
    const s = L.steps[i];
    if (!s || s.t !== 'task' || stepDone || playing || showing || preparing) return;
    const good = track.expected(e, bench), missed = s.miss ? s.miss(e, { dev, bench, ev }) : '';
    let msg = '';
    if (missed) msg = missed;
    else if (good) { if (e.type !== 'key') fb.hidden = true; return; }
    else if (s.miss && ['cal_set', 'calsel'].includes(e.type)) return; // bon réglage, atteint par un autre chemin
    else if (e.type === 'noop') msg = NOOP[e.why] || '';
    else if (EFFECTS[e.type] && !['screen', 'menu_open', 'nudge', 'frz_off', 'disset', 'power_on'].includes(e.type)) msg = EFFECTS[e.type];
    if (!msg) return;
    errors++;
    if (practice) return; // en séance, pas d'explication en direct
    const stuck = track.early() && !bench.armOnDir; // la base est faussée : il faut la refaire
    if (msg !== lastFeedback || fb.hidden || errors === 3) {
      lastFeedback = msg; fb.hidden = false; fb.className = 'feedback';
      fb.innerHTML = `<b>${missed ? 'Presque :' : 'Ce que ton appui a fait :'}</b> ${esc(msg)}${stuck ? ' <button class="linkish" data-redo>Recommencer l’étape</button>' : ''}` + (errors >= 3 && !helped.has(i)
        ? `<p class="help-nudge">${icon('sparkle')} Plusieurs essais sans succès : prends une <button class="linkish" data-hint="1">piste</button>, ou regarde <button class="linkish" data-hint="3">« Montre-moi »</button>. Tu peux aussi <button class="linkish" data-redo>recommencer l’étape</button>.</p>` : '');
      speak(errors % 3 ? msg : [msg, courage('erreur')], { keep: true }); // un mot gentil au bout de trois essais
      fb.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => openHint(Number(b.dataset.hint)));
      fb.querySelectorAll('[data-redo]').forEach(b => b.onclick = () => showStep());
    }
  }

  // les touches écrites dans la consigne se cochent dans l'ordre ; la prochaine est entourée sur l'appareil
  let cited = [], citedAt = 0, enRoute = false, track = keyTrack();
  const pasEncore = () => {
    const s = L.steps[i];
    return citedAt > 0 && !stepDone && (bench.stopAt != null && !bench.done || !!(s && s.g === 'gel' && dev.frz && cited[citedAt] && citedAt === 2 && gelKm() < .3));
  };
  const gelKm = () => { const on = ev.filter(e => e.type === 'frz_on').pop(); return on ? dev.total - on.total : 0; };
  const paintCited = () => {
    cited.forEach((c, k) => { c.el.classList.toggle('fait', k < citedAt); c.el.classList.toggle('apres', k > citedAt); });
    // pendant un trajet mesuré, le geste suivant attend l'arrivée : la touche ne s'allume qu'une fois la voiture arrêtée
    enRoute = pasEncore();
    lightKeys(cited[citedAt] && !stepDone && !enRoute ? [cited[citedAt].key] : []);
  };
  /** Après un geste réussi, la ligne suivante de la consigne reste visible. */
  const nextLine = () => { const c = cited[citedAt]; if (c && c.key === 'ROLL' && small.matches) return window.scrollTo({ top: 0, behavior: 'smooth' }); const li = c && c.el.closest('[data-seg]'); if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  function tick(e) {
    if (preparing || stepDone) return;
    // correction (CLR du haut) ou saisie rouverte : on revient au premier chiffre à taper
    const back = /^(calset|disset|timeset)_(open|restart|cancel)$/.exec(e.type);
    if (back) {
      const k = cited.findIndex(x => x.key === back[1].toUpperCase()) + (back[2] === 'cancel' ? 0 : 1);
      if (k > 0 && k < citedAt) { citedAt = k; paintCited(); }
      return;
    }
    if (e.type === 'frz_on') return paintCited();
    // gel relancé trop tôt : il faut le refaire
    if (e.type === 'frz_off' && L.steps[i].g === 'gel' && gelKm() < .29) { citedAt = 1; paintCited(); return; }
    const c = cited[citedAt];
    if (!c) return;
    if (c.screen ? e.type !== 'screen' || e.screen !== c.screen : e.type !== 'key' || c.key !== e.key) return;
    citedAt++; $('#step').classList.remove('follow'); paintCited(); nextLine();
  }

  const doneSteps = new Set(); // étapes validées dans cette session
  let token = 0; // change à chaque affichage d'étape : annule une démonstration en cours
  let playing = false; // une séquence (démonstration, « Montre-moi ») joue sur l'appareil
  let showing = false; // « Montre-moi » en cours, pause comprise : rien n'est vérifié avant que l'étape reparte de zéro

  const paintSteps = () => root.querySelectorAll('#steps li').forEach((li, k) => {
    li.classList.toggle('cur', k === i); li.classList.toggle('ok', doneSteps.has(k)); li.classList.toggle('ko', results[k] === 'ko'); li.classList.remove('past');
  });
  const markDone = () => { stepDone = true; if (cited.length) { citedAt = cited.length; paintCited(); } doneSteps.add(i); paintSteps(); updNav(); };

  // indices progressifs : 1 = une piste, 2 = la solution, 3 = « Montre-moi » sur l'appareil
  const openHint = (lv, quiet) => {
    const s = L.steps[i];
    if (!s || s.t !== 'task') return;
    helped.add(i);
    const box = $('#hintBox'); if (!box) return;
    if (lv >= 1 && s.clue) box.querySelector('[data-l="1"]').hidden = false;
    if (lv >= 2) box.querySelector('[data-l="2"]').hidden = false;
    box.querySelectorAll('[data-hint]').forEach(b => { if (Number(b.dataset.hint) <= lv && Number(b.dataset.hint) < 3) b.classList.add('used'); });
    if (lv === 3 && s.show) showMe(s);
    else if (!quiet) speak(hintTalk(s, lv >= 2), { keep: true });
  };

  // la voix lit un morceau : il passe au premier plan, et les touches citées s'allument sur l'appareil
  const lightKeys = (list) => { root.querySelectorAll('#ldev .lit, #roll.lit').forEach(b => b.classList.remove('lit')); list.forEach(k => { const b = k === 'ROLL' ? $('#roll') : ui.keyEl(k); if (b) b.classList.add('lit'); }); };
  const follow = (k) => {
    const box = $('#step'); if (!box) return;
    box.querySelectorAll('.reading').forEach(e => e.classList.remove('reading'));
    const el = k > 0 ? box.querySelector(`[data-seg="${k - 1}"]`) : null;
    box.classList.toggle('follow', !!el && !citedAt); // dès le premier geste, plus rien n'est estompé : l'élève suit ses touches
    if (!el) return paintCited();
    el.classList.add('reading');
    if (cited.length) paintCited(); else lightKeys(L.steps[i] && L.steps[i].t === 'quiz' ? [] : keysIn((el.querySelector('dt') || el).textContent));
    el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); // les marges de défilement laissent voir l'appareil
  };

  let lastAct = 0, offered = false; // élève immobile sur un exercice : la voix propose de l'aide, une seule fois
  root.addEventListener('pointerdown', () => { lastAct = performance.now(); });

  // la case de roadbook dont parle l'étape : au-dessus de l'appareil sur grand écran, juste avant la consigne sur téléphone
  const small = window.matchMedia('(max-width: 900px), (max-width: 1000px) and (max-height: 520px) and (orientation: landscape)');
  const rbx = $('#rbx');
  const placeCase = () => { (small.matches ? $('#step') : $('#ldev')).before(rbx); };
  const pointCase = (what) => { $('.lesson-page').dataset.hl = what || ''; };
  const showCase = (rb) => {
    pointCase(''); rbx.hidden = !rb; $('.lesson-page').classList.toggle('has-rb', !!rb);
    rbx.innerHTML = !rb ? '' : rb.rows ? compareHTML(rb.rows) : caseHTML(CASES[rb.c], rb.legend);
  };
  placeCase(); small.addEventListener('change', placeCase);

  // étalonnage : où en est l'appareil (il compte, il montre son numéro, il attend un nombre)
  let mode = null;
  const paintMode = (m) => { if (m === mode) return; mode = m; root.querySelectorAll('#modes li').forEach(li => { li.classList.toggle('on', li.dataset.m === m); }); };
  const showStep = (quiet) => {
    lastAct = performance.now(); offered = false;
    token++; lightKeys([]); $('#step').classList.remove('follow'); playing = false; showing = false;
    const s = L.steps[i];
    stepDone = false; lastFeedback = ''; fb.hidden = true; errors = 0; t0 = performance.now();
    $('.lesson-text .nav').hidden = false;
    $('#step').classList.remove('done-screen');
    root.querySelectorAll('.tt-key.down').forEach(b => b.classList.remove('down'));
    const na = (s.need && s.need(cfg)) || (s.t === 'task' && lessonNA);
    preparing = true; try { prepareStep(dev, bench, s, !na); } finally { preparing = false; }
    bench.speed = Number($('#spd').value);
    ev = []; // les événements de la préparation ne comptent pas
    showCase(s.rb);
    $('#modes').hidden = !s.modes; $('.lesson-page').classList.toggle('has-modes', !!s.modes); $('#modes').innerHTML = s.modes ? modesHTML() : ''; mode = null;
    const sg = segments(s.t === 'quiz' ? `<p class="q">${esc(s.q)}</p>` : s.html);
    const usesBench = s.t !== 'info' && s.t !== 'quiz' && s.t !== 'drill' && (bench.stopAt != null || bench.rolling || bench.armOnClear || bench.armOnDir || (s.seq || []).some(x => x.roll) || /banc|roule/i.test(s.html || ''));
    const page = $('.lesson-page'); page.dataset.t = na ? 'info' : s.t; page.classList.toggle('no-bench', !usesBench);
    const isTask = s.t === 'task' && !na;
    let h = `<span class="step-n">${practice ? `Geste ${i + 1} sur ${L.steps.length}` : `Étape ${i + 1} sur ${L.steps.length}`}${doneSteps.has(i) ? ' · <span class="ok-t">déjà validée</span>' : ''}</span><h2>${esc(shortT(s))}</h2>${isTask && !practice ? '' : listenButton()}`;
    if (na) { h += `${sg.html}<p class="warn-t">${esc(na)}</p>`; }
    else if (practice && s.t === 'task') {
      h += `<p class="brief">${esc(s.brief || '')}</p><p class="status" id="status">À toi de jouer… <span class="timer" id="timer">0 s</span></p>
        <div class="row"><button class="btn ghost small" id="giveup">Je ne sais pas</button></div><div id="solution" hidden></div>`;
    }
    else if (s.t === 'info') { h += sg.html; }
    else if (s.t === 'demo') { h += sg.html + '<button class="btn primary" id="play">▶ Voir la démonstration</button><p class="demo-say" id="say"></p>'; }
    else if (s.t === 'task') {
      h += `<div class="mission"><span class="m-l">${icon('target')} Ta mission</span>${sg.html}</div><div class="expect"><span class="m-l">${icon('check')} Réussi quand l’écran montre</span><span class="exp-v">${esc(s.expect)}</span></div>
        <div class="hints" id="hintBox"><span class="small">Besoin d’aide ?</span>
          ${s.show ? '<button class="btn ghost small" data-hint="3">Montre-moi</button>' : ''}${s.clue ? '<button class="btn ghost small" data-hint="1">Une piste</button>' : ''}<button class="btn ghost small" data-hint="2">La solution</button>${listenButton()}
          ${s.clue ? `<p class="hint-l" data-l="1" hidden><b>Piste :</b> ${esc(s.clue)}</p>` : ''}<p class="hint-l" data-l="2" hidden><b>Solution :</b> ${s.hint}</p></div>
        <p class="demo-say" id="say"></p><p class="status" id="status">À toi de jouer sur l’appareil…</p>`;
    }
    else if (s.t === 'quiz') {
      h += `${sg.html}<div class="choices">${s.choices.map((c, k) => `<button class="choice" data-k="${k}" data-seg="${k + 1}"><i>${k + 1}</i><span>${esc(c.t)}</span></button>`).join('')}</div><p class="why" id="why"></p>`;
    } else if (s.t === 'drill') { h += sg.html + '<div id="drill"></div>'; }
    $('#step').innerHTML = h;
    cited = isTask && !practice ? [...$('#step').querySelectorAll('.mission kbd')].map(el => ({ el, key: el.dataset.key || keysIn(el.textContent)[0], digit: !!el.dataset.key, screen: (/^TSD \d$/.exec(el.textContent) || [''])[0].replace(' ', '') })).filter(c => c.key) : []; citedAt = 0; paintCited(); track = keyTrack(s.show);
    const pin = $('#pin');
    pin.hidden = !isTask;
    if (isTask) { pin.className = 'mission-pin'; pin.innerHTML = `${icon('target')}<span><small>${practice ? `Geste ${i + 1}/${L.steps.length}` : `Ta mission · étape ${i + 1}/${L.steps.length}`}</small>${esc(s.brief || shortT(s))}</span>`; }
    const stEl = $('#step'); stEl.classList.remove('swap'); void stEl.offsetWidth; stEl.classList.add('swap');
    $('#redo').hidden = na || s.t === 'info';
    if (na || s.t === 'demo' || (s.t === 'info' && (practice || sg.talk.length <= 2))) markDone(); // une démonstration compte dès qu'elle est ouverte
    $('#step').querySelectorAll('[data-hint]').forEach(b => b.onclick = () => openHint(Number(b.dataset.hint)));
    if (practice && s.t === 'task' && !na) $('#giveup').onclick = () => giveUp(s);
    if (s.t === 'quiz' && !na) {
      $('#step').querySelectorAll('.choice').forEach(b => b.onclick = () => {
        const c = s.choices[Number(b.dataset.k)];
        b.classList.remove('ok', 'bad'); void b.offsetWidth; b.classList.add(c.ok ? 'ok' : 'bad');
        speak(!c.ok && quizMiss.has(i) ? [quizTalk(c), courage('erreur')] : quizTalk(c), { keep: true });
        $('#why').innerHTML = `${c.ok ? '✓ ' : '✗ '}${esc(c.why)}`;
        if (c.ok) {
          markDone(); sndOk();
          if (!practice && !quizMiss.has(i)) { if (!xpState().keys[`retry:${stepKey()}`]) award(`step:${stepKey()}`, PTS.quiz, 'Bonne réponse du premier coup'); }
          else if (!practice) { if (!xpState().keys[`step:${stepKey()}`]) award(`retry:${stepKey()}`, PTS.quizRetry, 'Bonne réponse'); }
        } else { sndBad(); quizMiss.add(i); }
      });
    }
    if (na) speak(`${s.title}. ${na}`, { quiet });
    else if (practice && s.t === 'task') speak(stepTalk(s, true), { quiet });
    else if (s.t !== 'info' || sg.talk.length <= 2) { // lecture suivie ; une démonstration s'enchaîne toute seule après sa consigne
      const my = token;
      speak(stepSpeech(s), { quiet, onSeg: follow, onEnd: () => { if (my !== token) return; if (s.t === 'demo') playDemo(s); else if (s.t === 'info') $('#next').classList.add('nudge'); } });
    }
    if (s.t === 'demo' && !na) $('#play').onclick = () => playDemo(s);
    if (s.t === 'drill' && !na) drill(s);
    paintSteps();
    updNav();
    beats = 0; beat = -1; $('#step').classList.remove('beats', 'last');
    if (!practice && !na && s.t === 'info' && sg.talk.length > 2) {
      beats = sg.talk.length; $('#step').classList.add('beats');
      $('#step').insertAdjacentHTML('beforeend', '<p class="beat-f"><span id="beatN"></span><button type="button" class="linkish" id="beatAll">Tout afficher</button></p>');
      $('#beatAll').onclick = allBeats; showBeat(0, quiet);
    }
  };
  // Une étape à lire se découvre une idée à la fois : le texte en grand, et la touche dont on parle allumée.
  let beats = 0, beat = -1;
  const showBeat = (k, quiet) => {
    beat = k; const box = $('#step'), s = L.steps[i];
    box.querySelectorAll('.beat').forEach(e => e.classList.remove('beat'));
    const el = box.querySelector(`[data-seg="${k}"]`); if (el) el.classList.add('beat');
    if (small.matches) window.scrollTo({ top: 0, behavior: 'instant' });
    box.classList.toggle('last', k === beats - 1);
    lightKeys(el ? keysIn((el.querySelector('dt') || el).textContent) : []); pointCase(s.rb && s.rb.hl && s.rb.hl[k]);
    if (Array.isArray(s.modes)) { $('#modes').hidden = !s.modes[k]; paintMode(s.modes[k]); }
    if (el && small.matches) el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const li = root.querySelector('#steps li.cur'); if (li) li.style.setProperty('--p', `${(k + 1) / beats * 100}%`);
    const n = $('#beatN'); if (n) n.textContent = `${k + 1} sur ${beats}`;
    const T = stepSpeech(s); speak(k ? [T[k + 1]] : T.slice(0, 2), { quiet });
    if (k === beats - 1) markDone(); else { updNav(); $('#next').className = 'btn primary'; $('#next').textContent = 'Suivant →'; }
    $('#prev').disabled = i === 0 && k === 0;
  };
  const allBeats = () => { beats = 0; beat = -1; $('#step').classList.remove('beats'); lightKeys([]); pointCase(''); markDone(); };
  const goStep = (k) => { if (k < 0 || k >= L.steps.length) return; i = k; window.scrollTo({ top: 0, behavior: 'instant' }); showStep(); }; // chaque étape commence en haut : sinon la question ou le bouton Rouler restent cachés

  // Rejoue une séquence de touches sur l'appareil. Annulée dès qu'on change d'étape.
  const runSeq = async (seq, say) => {
    const my = token;
    const live = () => alive && my === token;
    playing = true;
    try {
      for (const st of seq) {
        if (!live()) return false;
        let narration;
        if (st.say && say) { say.textContent = st.say; narration = speak(st.say, { keep: true }); }
        if (st.roll === 'start') bench.rolling = true;
        if (st.roll === 'done') {
          const sp = bench.speed; bench.speed = 110; bench.rolling = true;
          while (live() && !bench.done) await wait(100);
          if (!live()) return false;
          bench.speed = sp;
        }
        if (st.k === 'SWITCH') { ui.flash('SWITCH'); dev.toggleSwitch(); }
        else if (st.k) { ui.flash(st.k); dev.keyDown(st.k, performance.now()); await wait(st.hold || 220); if (!live()) return false; dev.keyUp(st.k, performance.now()); }
        // Le délai règle le geste. La piste audio peut durer plus longtemps, surtout en lecture lente.
        // CAL ne reste affiché que 3 s : on le garde tant que la voix parle, sinon la démonstration règle l'autre numéro.
        const nx = seq[seq.indexOf(st) + 1], keep = nx && (nx.k === 'CAL' || nx.k === 'CALSET') ? setInterval(() => { if (live() && dev.calShow) dev.calShow.last = performance.now(); }, 200) : 0;
        try { await Promise.all([wait(st.wait || (st.say ? 1400 : 450)), narration && Promise.race([narration, wait(20000)])]); } finally { clearInterval(keep); }
      }
      return live();
    } finally { if (my === token) playing = false; }
  };

  const playDemo = async (s) => {
    $('#play').disabled = true;
    prep(s); ev = [];
    const roll = s.seq.map(st => st.roll ? Object.assign({}, st, { roll: 'done' }) : st);
    for (const st of s.seq) if (st.roll) { bench.stopAt = st.roll; break; }
    if (!(await runSeq(roll, $('#say')))) return;
    markDone(); $('#play').disabled = false; $('#play').textContent = '↺ Revoir';
    if (!practice) award(`step:${stepKey()}`, PTS.demo, 'Démonstration regardée');
  };

  // « Montre-moi » : l'appareil joue la solution, puis l'étape repart de zéro pour que tu la refasses.
  const showMe = async (s) => {
    root.querySelectorAll('[data-hint]').forEach(b => { b.disabled = true; });
    fb.hidden = true; showing = true;
    prep(s); ev = [];
    const say = $('#say');
    const ok = await runSeq(s.show, say);
    if (!ok) return;
    // L'étape repart avant l'annonce : un appui fait dès « À toi » compte.
    showStep(true); helped.add(i); openHint(2, true);
    $('#say').textContent = 'À toi maintenant : l’étape repart de zéro.';
    speak('À toi maintenant. L’étape repart de zéro.', { keep: true });
  };

  // séance : « Je ne sais pas » compte comme un échec et montre la solution
  const giveUp = (s) => {
    if (stepDone || results[i]) return;
    helped.add(i); results[i] = 'ko'; record(s.g, false);
    const box = $('#solution'); box.hidden = false;
    box.innerHTML = `<div class="expect"><b>Solution :</b> ${s.hint}</div>${s.show ? '<button class="btn small" id="showMe">▶ Montre-moi</button> ' : ''}<a class="btn ghost small" href="${stepLink(s.lid, s.title)}">Revoir la leçon</a><p class="demo-say" id="say"></p>`;
    const sm = $('#showMe'); if (sm) sm.onclick = () => { sm.disabled = true; prep(s); ev = []; runSeq(s.show, $('#say')).then(ok => { if (ok) { $('#say').textContent = 'À toi : refais-le pour t’entraîner (il reviendra dans ta prochaine séance).'; prep(s); ev = []; } }); };
    $('#giveup').disabled = true; paintSteps(); updNav();
  };

  const drill = (s) => {
    const my = token;
    let streak = 0;
    const box = $('#drill');
    const gen = () => {
      const avg = [30, 32, 36, 40, 42, 45, 48, 50][Math.floor(Math.random() * 8)];
      const d = Math.round((1 + Math.random() * 7) * 100) / 100;
      const ideal = d / avg * 3600;
      const delta = Math.round((Math.random() - 0.5) * 120);
      const chrono = Math.round(ideal + delta);
      return { avg, d, chrono, delta: chrono - ideal };
    };
    const ask = () => {
      if (my !== token) return;
      const q = gen();
      box.innerHTML = `<div class="drill-q"><p>Moyenne imposée <b>${q.avg} km/h</b>. Distance depuis le TOP : <b>${q.d.toFixed(2).replace('.', ',')} km</b>. Chrono : <b>${fmtHMS(q.chrono).slice(3)}</b> (min:s).</p>
        <div class="row"><input type="number" id="dv" min="0" inputmode="numeric" placeholder="s"> s <label><input type="radio" name="ds" value="1" checked> retard</label><label><input type="radio" name="ds" value="-1"> avance</label><button class="btn primary" id="dok">Vérifier</button></div><p id="dres"></p><p class="small">Série : ${streak}/${s.count}</p></div>`;
      const ok_ = box.querySelector('#dok');
      const dv = box.querySelector('#dv');
      dv.onkeydown = (e) => { if (e.key === 'Enter' && !ok_.disabled) { e.preventDefault(); ok_.click(); } };
      ok_.onclick = () => {
        if (dv.value.trim() === '') { box.querySelector('#dres').textContent = 'Tape ton écart en secondes, puis Vérifier.'; dv.focus(); return; }
        ok_.disabled = true; // un seul contrôle par question
        const g = Number(box.querySelector('#dv').value) * Number(box.querySelector('[name="ds"]:checked').value);
        const ok = Math.abs(g - q.delta) <= 2;
        streak = ok ? streak + 1 : 0;
        const ideal = q.d / q.avg * 3600;
        box.querySelector('#dres').innerHTML = `${ok ? '✓' : '✗'} Idéal = ${q.d.toFixed(2).replace('.', ',')} ÷ ${q.avg} × 3600 = ${Math.round(ideal)} s (${fmtHMS(ideal).slice(3)}). Écart = ${q.chrono} − ${Math.round(ideal)} = ${Math.round(q.delta)} s → <b>${q.delta > 0 ? `${Math.round(q.delta)} s de retard` : `${Math.round(-q.delta)} s d’avance`}</b>.`;
        if (streak >= s.count) { markDone(); box.querySelector('#dres').innerHTML += '<br><b>Série réussie !</b>'; if (!practice) award(`step:${stepKey()}`, PTS.drill, 'Série de calcul réussie'); }
        else if (ok) setTimeout(ask, 2600);
        else { box.querySelector('#dres').insertAdjacentHTML('beforeend', '<br><button type="button" class="btn" id="dnext">Question suivante</button>'); box.querySelector('#dnext').onclick = ask; } // le temps de lire la correction
      };
    };
    ask();
  };

  const updNav = () => {
    const last = i === L.steps.length - 1;
    const ok = stepDone || doneSteps.has(i) || !!results[i];
    $('#prev').disabled = i === 0;
    $('#prev').hidden = !!practice;
    $('#next').disabled = false;
    $('#next').className = ok ? `btn primary${stepDone && L.steps[i] && L.steps[i].t !== 'info' && L.steps[i].t !== 'demo' ? ' nudge' : ''}` : 'btn ghost';
    $('#next').innerHTML = last ? `Terminer ${icon('check')}` : ok ? 'Suivant →' : 'Passer<span class="p-long"> cette étape</span> →';
  };
  // toucher une ligne ou une touche citée la montre sur l'appareil
  $('#step').addEventListener('click', (e) => { const el = e.target.closest('kbd, .keymap > div'); if (!el || e.target.closest('button, a, summary')) return; const ks = el.dataset.key ? [el.dataset.key] : keysIn((el.querySelector('dt') || el).textContent); lightKeys(ks); setTimeout(paintCited, 1800); });
  $('#prev').onclick = () => beats && beat > 0 ? showBeat(beat - 1) : goStep(i - 1);
  $('#redo').onclick = () => showStep();
  $('#next').onclick = () => {
    if (beats && beat < beats - 1) return showBeat(beat + 1);
    if (practice && !stepDone && !results[i] && L.steps[i].t === 'task') { results[i] = 'ko'; record(L.steps[i].g, false); } // passé = à revoir
    if (i < L.steps.length - 1) goStep(i + 1); else finished();
  };
  $('#steps').onclick = (e) => { const li = e.target.closest('li'); const b = li && li.querySelector('[data-go]'); if (b && !practice) goStep(Number(b.dataset.go)); };

  // réussite d'un exercice
  const succeed = (s) => {
    const secs = Math.round((performance.now() - t0) / 1000);
    const st = $('#status');
    if (st) { st.innerHTML = practice ? `✓ Réussi en ${secs} s` : '✓ Réussi !'; st.className = 'status ok'; }
    fb.hidden = true;
    sndOk();
    const suite = i < L.steps.length - 1 ? 'Appuie sur Suivant.' : 'Appuie sur Terminer.';
    const narration = speak(practice ? 'Réussi.' : wins++ % 2 ? `Bravo, réussi ! ${suite}` : [courage('bravo'), suite], { keep: true });
    const stamp = document.createElement('div'); stamp.className = 'stamp'; stamp.innerHTML = icon('check'); $('#ldev').appendChild(stamp); setTimeout(() => stamp.remove(), 1900); confetti($('#ldev'));
    const pin = $('#pin'); if (pin) { pin.classList.add('ok'); const sm = pin.querySelector('small'); if (sm) sm.textContent = '✓ Réussi'; }
    if (!results[i]) {
      const clean = !helped.has(i); results[i] = clean ? 'ok' : 'help'; if (practice || clean) record(s.g, clean);
      if (practice) { if (clean) award(null, practice.free ? PTS.gestureFree : PTS.gesture, `Séance : ${shortT(s)}`); }
      else { award(`step:${stepKey()}`, PTS.task, `Réussi : ${shortT(s)}`); if (clean) award(`clean:${stepKey()}`, PTS.clean, 'Bonus : sans aide'); }
    }
    markDone();
    if (practice && i < L.steps.length - 1) { const my = token; Promise.all([wait(1500), narration]).then(() => { if (alive && my === token) goStep(i + 1); }); }
  };

  const finished = () => {
    token++;
    bench.rolling = false;
    fb.hidden = true; showCase(null); $('#modes').hidden = true;
    $('.lesson-text .nav').hidden = true;
    $('#step').classList.add('done-screen'); $('#step').classList.remove('beats'); $('.lesson-page').dataset.t = 'done';
    const last = i; i = -1; paintSteps(); flushLevelUp();
    if (practice) {
      const ok = L.steps.filter((_, k) => results[k] === 'ok').length;
      $('#step').innerHTML = `<div class="done-badge">${icon('check')}</div><h2>Séance terminée : ${ok}/${L.steps.length} sans aide</h2>
        <ul class="sess-res">${L.steps.map((s, k) => `<li class="${results[k] || 'ko'}">${results[k] === 'ok' ? icon('check') : icon('replay')} ${esc(s.title.replace(/^À toi : (.)/, (_, c) => c.toUpperCase()))}<small>${results[k] === 'ok' ? 'revient plus tard' : 'revient dans ta prochaine séance'}</small> <a href="${stepLink(s.lid, s.title)}">leçon</a></li>`).join('')}</ul>
        <div class="row"><a class="btn primary" href="#/">${icon('home')} Accueil</a><a class="btn ghost" href="#/lecons">Leçons</a></div>`;
      if (ok === L.steps.length) { confetti($('#step')); award(null, PTS.session, 'Séance terminée sans faute'); }
      return;
    }
    void last;
    const todo = L.steps.map((s, k) => k).filter(k => !doneSteps.has(k));
    if (todo.length) {
      $('#step').innerHTML = `<h2>Encore ${todo.length} étape${todo.length > 1 ? 's' : ''} à valider</h2>
        <p>La leçon sera enregistrée comme terminée quand toutes ses étapes seront validées. Clique sur une étape pour y aller :</p>
        <div class="row">${todo.map(k => `<button class="btn ghost" data-go="${k}">${k + 1}. ${esc(L.steps[k].title)}</button>`).join('')}</div>
        <div class="row"><a class="btn ghost" href="#/lecons">Toutes les leçons</a></div>`;
      $('#step').querySelectorAll('[data-go]').forEach(b => b.onclick = () => goStep(Number(b.dataset.go)));
      return;
    }
    store.lessonDone(L.id);
    award(`lesson:${L.id}`, PTS.lesson, `Leçon terminée : ${L.title}`);
    const lx = lessonXp(L, xpState().keys);
    const done = store.lessons();
    const nxt = LESSONS.find(l => !done[l.id] && !(l.need && l.need(cfg)));
    root.querySelectorAll('#steps li').forEach(li => li.classList.add('ok'));
    $('#step').innerHTML = `<div class="done-badge">${icon('check')}</div><h2>Leçon terminée</h2>
      <p>« ${esc(L.title)} » est enregistrée dans ta progression. Ses gestes reviendront dans ta séance du jour pour que tu ne les oublies pas.</p>
      <p class="xp-sum"><b>${lx.got}/${lx.max} XP</b> dans cette leçon${lx.got < lx.max ? ' · refais les exercices sans aide pour gagner le reste' : ' · toute l’expérience est gagnée'}. <a href="#/niveau">Mon niveau</a></p>
      <div class="row">${nxt ? `<a class="btn primary" href="#/lecon/${nxt.id}">${icon('play')} Leçon suivante : ${esc(nxt.title)}</a>` : `<a class="btn primary" href="#/parcours">${icon('route')} Passer aux parcours</a>`}
      <a class="btn ghost" href="#/lecons">Toutes les leçons</a><a class="btn ghost" href="#/">Mon programme</a></div>`;
    speak(doneTalk(nxt));
    confetti($('#step'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('#roll').onclick = () => { if (playing || showing) return; bench.rolling = !bench.rolling; if (bench.rolling && bench.done) { bench.done = false; } if (bench.rolling) tick({ type: 'key', key: 'ROLL' }); };
  $('#spd').oninput = () => { bench.speed = Number($('#spd').value); $('#spdv').textContent = bench.speed; };

  const keyH = (e, down) => { if (/INPUT/.test(e.target.tagName) && e.target.type !== 'range') return; if (document.querySelector('.xp-levelup')) return; if (ui.keyboard(e, down)) e.preventDefault(); };
  const kd = (e) => keyH(e, true), ku = (e) => keyH(e, false);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  let alive = true, lastT = performance.now(), slowT = 0;
  const frame = (now) => {
    if (!alive) return;
    const dt = Math.min(0.5, (now - lastT) / 1000); lastT = now;
    const waiting = armBench(bench, ev, dev);
    const km = waiting ? 0 : benchAdvance(bench, dt);
    const ghost = bench.ghost && !bench.rolling ? 0.004 * dt : 0; // parasites : impulsions à l'arrêt
    dev.feed(dt * (bench.rolling || km ? 4 : 1), { p1: (km + ghost) * bench.ppk });
    ui.render();
    slowT += dt;
    if (slowT > 0.15) {
      slowT = 0;
      $('#roll').textContent = bench.rolling ? '■ Arrêter' : '▶ Rouler';
      if (enRoute && !pasEncore()) paintCited();
      if (L.steps[i] && L.steps[i].modes === true) paintMode(calMode(dev));
      if (citedAt && cited[0].key === 'CAL' && !stepDone && !playing && !dev.calShow && !dev.entry) { citedAt = 0; paintCited(); } // CAL a disparu de l'écran : on reprend au début
      $('#bKm').textContent = `${bench.dist.toFixed(2).replace('.', ',')} km${bench.done && bench.stopAt != null ? ', arrivé' : ''}`;
      if (L.id === 'gel') $('#bMem').textContent = `Mémoire interne : ${fmtDist(dev.total).replace('.', ',')} / ${fmtDist(dev.inter).replace('.', ',')}`;
      $('#bInfo').textContent = `Distance réelle parcourue : ${bench.dist.toFixed(3).replace('.', ',')} km${bench.stopAt != null ? ` · arrêt automatique à ${bench.stopAt.toFixed(3).replace('.', ',')} km` : ''}${waiting ? ' · la voiture attend ton geste pour partir' : ''}${bench.done && bench.stopAt != null ? ' · arrivé (↺ Recommencer l’étape pour refaire le trajet)' : ''}. Temps accéléré ×4.`;
      if (!practice) $('#mem').innerHTML = `<table class="tbl"><tr><th></th><th>Affiché</th><th>Interne</th></tr>
        <tr><td>Total</td><td>${dev.on ? fmtDist(dev.shownTotal()) : '—'}</td><td>${dev.total.toFixed(3)}</td></tr>
        <tr><td>Partiel</td><td>${dev.on ? fmtDist(dev.shownInter()) : '—'}</td><td>${dev.inter.toFixed(3)}</td></tr>
        <tr><td>Chrono</td><td>${dev.on ? fmtMS(dev.swShown()) : '—'}</td><td>${dev.swValue().toFixed(1)} s ${dev.sw.running ? '▸' : ''}</td></tr>
        <tr><td>Heure</td><td colspan="2">${fmtHMS(dev.tod())}</td></tr>
        <tr><td>Étalonnage</td><td colspan="2">C${dev.calSel + 1} = ${String(dev.activeCal()).padStart(4, '0')} imp./km (C1 ${dev.cal[0]} · C2 ${dev.cal[1]}) · sonde ${dev.probeLabel()}${dev.frz ? ' · <b>FRZ actif</b>' : ''}</td></tr></table>`;
      const tm = $('#timer'); if (tm && !stepDone && !results[i]) tm.textContent = Math.round((now - t0) / 1000) + ' s';
      const s = L.steps[i];
      if (s && s.t === 'task' && !stepDone && !playing && !showing && s.check && !(s.need && s.need(cfg)) && !lessonNA) {
        let ok = false;
        try { ok = s.check({ dev, bench, ev }); } catch { ok = false; }
        if (ok) succeed(s);
        else if (!practice && !offered && !helped.has(i) && now - lastAct > 30000) { offered = true; const hb = $('#hintBox'); if (hb) hb.classList.add('offer'); if (s.clue && s.show) speak('Besoin d’aide ? Appuie sur Une piste, ou sur Montre-moi.', { keep: true }); }
      }
    }
    requestAnimationFrame(frame);
  };
  showStep();
  requestAnimationFrame(frame);
  return () => { alive = false; token++; small.removeEventListener('change', placeCase); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
}

const wait = (ms) => new Promise(r => setTimeout(r, ms));
