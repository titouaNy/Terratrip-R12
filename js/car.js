// « Sur la R12 » : les contrôles à faire sur la vraie voiture, et le calcul du numéro d'étalonnage.
// C'est le pont entre le simulateur et le Terratrip réel : chaque contrôle se coche et garde ses notes.
import { icon } from './ui.js';
import { store } from './storage.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const CAR_ITEMS = [
  { id: 'switch', title: 'Trouver l’interrupteur de l’électronique', how: 'Le mode d’emploi le place « sur la partie supérieure droite de l’ensemble » (en haut = arrêt, en bas = marche). Sur ta R12, il peut être caché par le panneau d’encastrement (boîtier tenu par 3 vis M5), ou remplacé par un interrupteur ajouté au tableau de bord.', fields: [['place', 'Où est-il ?', 'ex. derrière le panneau, côté droit']] },
  { id: 'test', title: 'Allumer et faire l’essai d’affichage', how: 'DIS, puis ± maintenu 3 s : tous les segments doivent s’allumer. N’importe quelle touche pour sortir.', fields: [['result', 'Résultat', '', ['', 'Tous les segments s’allument', 'Éclairage seul, aucun chiffre', 'Rien ne s’allume']]] },
  { id: 'cal', title: 'Lire les numéros C1 et C2', how: 'CAL : le numéro en service s’affiche 3 s (C1 ou C2). CAL à nouveau dans les 3 s : l’autre numéro. Attention : le numéro resté affiché 3 s devient celui utilisé.', fields: [['c1', 'C1', '4 chiffres'], ['c2', 'C2', '4 chiffres']] },
  { id: 'probe', title: 'Vérifier la sonde', how: 'L’écran indique P1 (sonde 1). En roulant au pas, le partiel doit augmenter. S’il ne bouge pas : PROBE (appui bref), puis vérifie le câble de sonde.', fields: [['note', 'Constat', 'ex. P1, compte bien']] },
  { id: 'base', title: 'Étalonner sur une vraie base de 1 km', how: 'Deux bornes à 1 km exact (bornes kilométriques ou base mesurée). C2 = 0100, partiel à zéro sur la première borne, rouler jusqu’à la seconde : le partiel lu donne le numéro (22,84 → 2284). Fais-le à vitesse régulière, pneus à la pression de course.', fields: [['read', 'Partiel lu à l’arrivée', 'ex. 22,84']] },
  { id: 'time', title: 'Mettre l’heure à la montre de l’organisation', how: 'TIME SET, 4 chiffres (HHMM), CLR du bas au top de la minute. Contrôle l’écart après une heure de route.', fields: [['note', 'Écart constaté', 'ex. 0 s après 1 h']] },
  { id: 'remote', title: 'Tester la télécommande (si montée)', how: 'T008 au pied : partiel à zéro. T010 à main : total ou partiel à zéro. Vérifie qu’elle tombe sous la main ou le pied du bon équipier.', fields: [['note', 'Constat', 'ex. T008, fonctionne']] },
  { id: 'sheet', title: 'Imprimer et remplir la fiche « Avant le départ »', how: 'Elle reprend l’emplacement de l’interrupteur, les numéros C1 / C2, les pneus et les consignes de départ du chrono.', link: ['#/fiches', 'Ouvrir les fiches'] },
];

/** Numéro d'étalonnage à partir du partiel lu après 1 km avec 0100 (22,84 → 2284). */
export const calFrom0100 = (read) => { const v = Number(String(read).replace(',', '.')); return v > 0 ? Math.round(v * 100) : null; };
/** Correction d'un numéro : nouveau = ancien × distance affichée ÷ distance réelle. */
export const calCorrect = (old, shown, real) => { const o = Number(old), s = Number(String(shown).replace(',', '.')), r = Number(String(real).replace(',', '.')); return o > 0 && s > 0 && r > 0 ? Math.round(o * s / r) : null; };

export function renderCar(root) {
  const car = store.car();
  const setup = store.setup();
  const it = (id) => (car.items[id] = car.items[id] || {});
  const nDone = CAR_ITEMS.filter(x => it(x.id).done).length;
  const field = (x, [name, label, ph, opts]) => {
    const v = it(x.id)[name] ?? (x.id === 'cal' ? (name === 'c1' ? setup.cal1 : setup.cal2) : '') ?? '';
    return `<label>${esc(label)} ${opts ? `<select data-i="${x.id}" data-f="${name}">${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input data-i="${x.id}" data-f="${name}" value="${esc(v)}" placeholder="${esc(ph)}">`}</label>`;
  };
  const advice = (x) => {
    const r = it(x.id);
    if (x.id === 'test' && r.result === 'Éclairage seul, aucun chiffre') return '<p class="warn-t small">L’éclairage est alimenté mais pas l’électronique : vérifie l’interrupteur de l’électronique (levier en bas = marche), le +12 V et le 0 V au bornier, et le fusible. N’ouvre pas le boîtier.</p>';
    if (x.id === 'test' && r.result === 'Rien ne s’allume') return '<p class="warn-t small">Aucune alimentation : fusible, câblage 12 V et masse au bornier, puis interrupteur.</p>';
    if (x.id === 'base') { const n = calFrom0100(r.read); return n ? `<p class="ok-t">Numéro à entrer : <b>${String(n).padStart(4, '0')}</b> (CAL, CAL SET, ${String(n).padStart(4, '0').split('').join(' ')}, CLR du bas). <button class="btn small" data-save="${n}">Le noter comme C2 dans Mon Terratrip</button></p>` : ''; }
    return '';
  };
  root.innerHTML = `<section class="page car-page">
    <div class="page-head"><div><span class="eyebrow">Du simulateur à la vraie voiture</span><h1>Sur la R12</h1><p class="lead">À faire à l’arrêt ou sur un parking, avec ton copilote. Coche chaque contrôle et garde tes notes : elles restent sur cet appareil.</p></div>
      <div style="min-width:200px"><p class="small" style="margin:0 0 .3rem">${nDone}/${CAR_ITEMS.length} contrôles faits</p><div class="progress"><i style="width:${nDone / CAR_ITEMS.length * 100}%"></i></div></div></div>
    <div class="car-list">${CAR_ITEMS.map((x, k) => `<div class="card car-item ${it(x.id).done ? 'done' : ''}">
      <label class="car-check"><input type="checkbox" data-done="${x.id}" ${it(x.id).done ? 'checked' : ''}><span class="car-n">${k + 1}</span><b>${esc(x.title)}</b></label>
      <p class="small">${esc(x.how)}</p>
      ${x.fields ? `<div class="form2">${x.fields.map(f => field(x, f)).join('')}</div>` : ''}
      ${x.link ? `<a class="btn ghost small" href="${x.link[0]}">${esc(x.link[1])} ${icon('arrow')}</a>` : ''}
      <div class="car-adv">${advice(x)}</div></div>`).join('')}</div>
    <div class="card"><h2>${icon('gauge')} Corriger un numéro d’étalonnage</h2>
      <p class="small">Sur une base connue (bornes, roadbook confirmé) : <b>nouveau = ancien × distance affichée ÷ distance réelle</b>.</p>
      <div class="form2" id="corr"><label>Numéro actuel <input id="cOld" inputmode="numeric" placeholder="ex. 2200" value="${esc(setup.cal1 || '')}"></label><label>Distance affichée (km) <input id="cShown" placeholder="ex. 1,45"></label><label>Distance réelle (km) <input id="cReal" placeholder="ex. 1,50"></label><div class="calc-out" id="cOut"></div></div>
    </div></section>`;
  const save = () => store.saveCar(car);
  root.querySelectorAll('[data-done]').forEach(b => b.onchange = () => { it(b.dataset.done).done = b.checked; save(); renderCar(root); });
  root.querySelectorAll('[data-f]').forEach(inp => {
    const upd = () => {
      it(inp.dataset.i)[inp.dataset.f] = inp.value; save();
      if (inp.dataset.i === 'cal') { const s = store.setup(); if (/^\d{3,4}$/.test(inp.value)) { s[inp.dataset.f === 'c1' ? 'cal1' : 'cal2'] = inp.value.padStart(4, '0'); store.saveSetup(s); } }
      const box = inp.closest('.car-item').querySelector('.car-adv'); box.innerHTML = advice(CAR_ITEMS.find(x => x.id === inp.dataset.i)); bindSave();
    };
    inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', upd);
  });
  const bindSave = () => root.querySelectorAll('[data-save]').forEach(b => b.onclick = () => { const s = store.setup(); s.cal2 = String(b.dataset.save).padStart(4, '0'); store.saveSetup(s); b.textContent = '✓ Noté dans Mon Terratrip'; b.disabled = true; });
  bindSave();
  const corr = () => { const n = calCorrect(root.querySelector('#cOld').value, root.querySelector('#cShown').value, root.querySelector('#cReal').value); root.querySelector('#cOut').innerHTML = n ? `Nouveau numéro : <b>${String(n).padStart(4, '0')}</b>` : '<span class="small">Remplis les trois champs.</span>'; };
  root.querySelectorAll('#corr input').forEach(i => i.addEventListener('input', corr)); corr();
}
