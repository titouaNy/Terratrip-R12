// Fiches imprimables : « Avant le départ » (une page) et mémo « en cas de problème ».
import { store } from './storage.js';
import { PROFILES, PROBE_TYPES } from './profiles.js';
import { photoHead } from './art.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const v = (s, ph = '……………………') => s ? esc(s) : `<span class="blank">${ph}</span>`;

export function renderSheets(root) {
  const s = store.setup();
  const p = PROFILES['303P'];
  root.innerHTML = `
  <section class="page sheets">
    ${photoHead('canyon', 'Fiches', 'Fiches à imprimer et à garder dans la boîte à gants. Elles reprennent ce que tu as renseigné dans « Mon Terratrip ». Les blancs sont à compléter au crayon.').replace('class="ph ', 'class="no-print ph ')}
    <div class="no-print"><div class="row"><button class="btn primary" id="p1">Imprimer « Avant le départ »</button><button class="btn" id="p2">Imprimer le mémo</button><a class="btn" href="#/appareil">Compléter mon profil</a></div></div>

    <article class="sheet" id="sheet1">
      <header class="sh-head"><h2>Avant le départ · Renault 12 · Terratrip</h2><span>Équipage : ${v(s.pilot, 'pilote')} / ${v(s.copilot, 'copilote')} · Édition : ${v(s.edition, '……')}</span></header>
      <div class="sh-cols">
        <section><h3>1. Profil de l’appareil</h3>
          <ul class="box"><li>Modèle : <b>${esc(p.name)}</b> (12 touches) · interrupteur : ______________</li>
          <li>Télécommande : ${esc(s.rzu === 'none' ? 'aucune' : s.rzu === 'inconnu' ? 'à vérifier' : s.rzu === 'T008' ? 'T008 au pied (partiel)' : 'T010 à main (total / partiel)')}</li>
          <li>Sonde 1 : ${esc(PROBE_TYPES[s.probe1] || s.probe1)} · Sonde 2 : ${esc(PROBE_TYPES[s.probe2] || s.probe2)}</li></ul></section>
        <section><h3>2. Affichage et alimentation</h3>
          <ul class="box"><li>☐ Fusible 2 A en place + 2 de rechange</li><li>☐ Interrupteur en bas (marche) : l’écran s’allume, lisible au soleil</li><li>☐ Indicateur de sonde = P1 (pas P OFF)</li><li>☐ Écran DIS, pas de « F » (gel) ni de « - » (décompte) à gauche du total</li><li>☐ Câble de sonde et bornier serrés, loin des fils d’allumage</li></ul></section>
        <section><h3>3. Étalonnage</h3>
          <ul class="box"><li>☐ Touche CAL : numéro en service = celui de la fiche (km, pas miles)</li><li>C1 = ${v(s.cal1, '_____')} · C2 = ${v(s.cal2, '_____')} · en service : ☐C1 ☐C2</li><li>Pneus : ${v(s.tyres)} · pression AV/AR : ${v(s.pressure, '___ / ___')}</li><li>☐ Contrôle sur base connue : affiché ____ / réel ____</li><li>☐ Revérifier après pneus, pression, charge, sonde</li></ul></section>
        <section><h3>4. Remises à zéro</h3>
          <ul class="box"><li>Départ d’étape : TOTAL et PARTIEL à 0,00</li><li>Chaque case : PARTIEL seulement (CLR du bas)</li><li>TOTAL = CLR du haut <b>maintenu 3 s</b> : jamais en route</li><li>Touche 0 (PROBE) <b>maintenue 3 s</b> = TOUT à zéro : jamais</li><li>Recalage : DIS SET sur un repère confirmé</li></ul></section>
        <section><h3>5. Chronomètre</h3>
          <ul class="box"><li>Départ du chrono selon les consignes : ${v(s.swStart, '_____________________________')}</li><li>☐ Heure réglée sur l’heure officielle (TIME SET, HHMM, CLR du bas)</li><li>TIME : CLR du bas = départ, puis figé / direct ; 3 s = zéro</li><li>TSD 1 : CLR du haut = chrono, CLR du bas = partiel</li></ul></section>
        <section><h3>6. Rôles</h3>
          <ul class="box"><li><b>Pilote</b> (${v(s.pilot, '______')}) : conduite, limitations, confirme chaque annonce (« Compris »).</li><li><b>Copilote</b> (${v(s.copilot, '______')}) : roadbook, Terratrip, annonces courtes : distance, type, direction, repère.</li><li>Désaccord ou doute : <b>on s’arrête</b>.</li></ul></section>
        <section class="wide"><h3>7. Outils de secours autorisés (à vérifier dans le règlement de l’édition)</h3>
          <ul class="box"><li>${v(s.allowedTools, 'compteur de la R12 ☐ · montre ☐ · boussole ☐ · GPS ☐ · téléphone ☐ · autres : ________')}</li>
          <li>Utiliser un téléphone, un GPS ou un autre équipement pendant le raid dépend du règlement de ton édition. Cette application sert à s’entraîner à l’arrêt.</li></ul></section>
      </div>
    </article>

    <article class="sheet memo" id="sheet2">
      <header class="sh-head"><h2>Mémo copilote · en cas de problème</h2><span>À relire à l’arrêt</span></header>
      <div class="memo-cols">
        <section><h3>Écart de distance</h3><ol><li>Comparer TOTAL et roadbook à <b>chaque case</b>.</li><li><b>Écart stable</b> (ponctuel) : DIS SET sur la distance de la case confirmée, partiel à zéro.</li><li><b>Écart qui grandit</b> (dérive) : refaire l’étalonnage sur une base connue, puis recaler.</li><li>Pas de correction fine sur le 303 PLUS : toujours recaler sur un repère sûr.</li></ol></section>
        <section><h3>Mauvaise piste</h3><ol><li>Case absente à la distance prévue + 10 % ou 200 m : <b>douter</b>.</li><li>S’arrêter. Pas de raccourci.</li><li>Demi-tour vers le <b>dernier repère confirmé</b>.</li><li>Sur le repère : DIS SET = sa distance, partiel à zéro.</li><li>Repartir, annoncer la case suivante.</li></ol></section>
        <section><h3>Compteur indisponible</h3><ol><li>Écran éteint : interrupteur, fusible 2 A, alimentation.</li><li>Distance figée : sonde (P OFF ?), « F » de FRZ ?, câble.</li><li>Chiffres faux ou figés en roulant : parasites (fils de bougie, bobine) ; couper 5 à 10 s à l’interrupteur.</li><li>En attendant : compteur de la R12 (relever le km au dernier repère), montre, repères du roadbook.</li><li>Dès que possible : recaler sur un repère confirmé.</li></ol></section>
      </div>
      <p class="memo-foot">Écart de temps = chrono − temps idéal. Positif : retard. Négatif : avance. Temps idéal = distance ÷ moyenne × 3600. À 36 km/h, 1 km = 100 s.</p>
    </article>
  </section>`;
  const print = (id) => { document.body.dataset.print = id; window.print(); setTimeout(() => { delete document.body.dataset.print; }, 500); };
  root.querySelector('#p1').onclick = () => print('sheet1');
  root.querySelector('#p2').onclick = () => print('sheet2');
}
