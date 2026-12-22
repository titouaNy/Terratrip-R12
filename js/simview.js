// Écrans des mises en situation : briefing et simulateur (l'arrivée est dans arrivee.js).
import { isSimple } from './display.js';
import { say, stopVoice, resetVoice, listenButton, isVoiceOn, setVoiceOn, onVoice, voiceSupported } from './voice.js';
import { createCoach } from './guide.js';
import { applyRun } from './mastery.js';
import { awardRun } from './xp.js';
import { icon } from './ui.js';
import { photoHead } from './art.js';
import { briefTalk, gapTalk } from './paroles.js';
import { Run, BAREME, tulipGeometry, ecartTxt } from './sim.js';
import { mountDevice } from './device-ui.js';
import { tulipSVG } from './tulip.js';
import { drawTrack } from './trackview.js';
import { createScene } from './piste.js';
import { createScene as createDrawn } from './scene.js';
import { engine, bad as sndBad, isMuted, setMuted, onMute, isEngineOn, setEngineOn, onEngine } from './sound.js';
import { deviceConfig } from './profiles.js';
import { store } from './storage.js';
import { fmtHMS } from './device.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const km = (v, d = 2) => (v ?? 0).toFixed(d).replace('.', ',');
const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

// ---------------------------------------------------------------- briefing
export function renderBriefing(root, scn, go) {
  const prefs = store.prefs();
  const hasReg = !!scn.regularity;
  const simple = isSimple();
  root.innerHTML = `
  <section class="page briefing">
    <a class="back" href="#/parcours">← Parcours</a>
    ${photoHead('dune', esc(scn.title), esc(scn.summary), `<p class="ph-m">Parcours ${scn.num}, ${esc(scn.level.toLowerCase())}, ${esc(scn.duration)}</p>${listenButton()}`)}
    ${simple ? `<div class="card brief-simple">
      <h2>${icon('target')} Ce que tu vas faire</h2>
      <ol class="brief-steps">${scn.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ol>
      <p class="brief-help">${icon('sparkle')} Une flèche et la voix te disent quoi faire, au bon moment. Tu peux faire une pause quand tu veux.</p>
      <button class="btn primary sh-btn" id="goSimple">${icon('play')} Démarrer l’exercice</button>
    </div>` : ''}
    <${simple ? 'details' : 'div'} class="${simple ? 'card brief-more' : 'cols2'}">${simple ? '<summary>Réglages et consignes (facultatif)</summary><div class="cols2">' : ''}
      <div class="card"><h2>${icon('target')} Objectifs</h2><ul class="checks">${scn.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
        <h2>Consignes simulées</h2><ul>${scn.rules.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
        <p class="note">${esc(BAREME.label)}. ${esc(BAREME.note)}</p></div>
      <div class="card">
        <h2>Réglages de l’exercice</h2>
        <fieldset class="seg"><legend>Équipage</legend>
          <label><input type="radio" name="mode" value="solo" checked> <b>Solo</b><small>Tu gères la voiture, le Terratrip, le roadbook et le temps.</small></label>
          <label><input type="radio" name="mode" value="crew"> <b>Équipage</b><small>Pilote au clavier (flèches, espace, U, Entrée pour confirmer). Copilote à la souris ou au toucher : roadbook, Terratrip, annonces.</small></label>
        </fieldset>
        <fieldset class="seg"><legend>Aide</legend>
          <label><input type="radio" name="help" value="guide" checked> <b>Guidé</b><small>Bonne sortie surlignée, conseils, avance/retard calculés en direct.</small></label>
          <label><input type="radio" name="help" value="exam"> <b>Examen</b><small>Ni bonne direction, ni indices, ni texte d’instruction : tulipes, repères et instruments seulement.</small></label>
        </fieldset>
        ${hasReg ? `<label class="chk"><input type="checkbox" name="readcp"> Lecture obligatoire : à chaque contrôle, j’annonce moi-même mon avance ou mon retard</label>` : ''}
        <fieldset class="seg inline"><legend>Écoulement du temps</legend>
          ${[1, 2, 4].map(x => `<label><input type="radio" name="ts" value="${x}" ${prefs.timeScale === x ? 'checked' : ''}> ×${x}</label>`).join('')}
        </fieldset>
        <p class="small">Le chrono, la moyenne et les contrôles suivent le temps simulé : accélérer le temps ne fausse pas la régularité.</p>
        <button class="btn primary big" id="go">${icon('play')} Démarrer</button>
      </div>
    ${simple ? '</div></details>' : '</div>'}
    <details class="card keys"><summary>Commandes clavier</summary>
      <table><tr><th>Voiture</th><td>↑ / W : consigne +5 km/h · ↓ / S : −5 · Espace : arrêt · ← → / A D : choisir la branche · U : demi-tour (&lt; 10 km/h)</td></tr>
      <tr><th>Roadbook</th><td>N ou Page↓ : case suivante · B ou Page↑ : case précédente</td></tr>
      <tr><th>Terratrip (solo)</th><td>Touches 1…0 = touches 1…0 de l’appareil (FRZ, CAL, TSD, CAL SET, DIS, DIS SET, TIME, TIME SET, ±, PROBE) · Entrée = CLR du bas · Suppr = CLR du haut (maintenir 3 s pour le total) · I = interrupteur marche/arrêt</td></tr>
      <tr><th>Équipage</th><td>Entrée ou C : le pilote confirme l’annonce · R : télécommande, partiel à zéro (si déclarée)</td></tr>
      <tr><th>Divers</th><td>P ou Échap : pause · V : vue de la route ou carte · H : jour, coucher, nuit · F : plein écran</td></tr></table>
    </details>
  </section>`;
  say(briefTalk(scn));
  const gs = root.querySelector('#goSimple'); if (gs) gs.onclick = () => root.querySelector('#go').click();
  root.querySelector('#go').onclick = () => {
    const f = (n) => (root.querySelector(`[name="${n}"]:checked`) || {}).value;
    const ts = Number(f('ts') || 1);
    store.savePrefs(Object.assign(store.prefs(), { timeScale: ts }));
    const cp = root.querySelector('[name="readcp"]');
    go({ mode: f('mode'), guided: f('help') === 'guide', readCP: cp ? cp.checked : false, timeScale: ts });
  };
}

// ---------------------------------------------------------------- simulateur
export function startSim(root, scn, opts, onEnd) {
  const setup = store.setup();
  const cfg = deviceConfig(setup);
  let alive = true;
  const run = new Run(scn, Object.assign({}, opts, { device: cfg }));
  window.__cr12run = run; // accès pour le diagnostic depuis la console
  const prefs = store.prefs();
  const guided = run.opts.guided, crew = run.opts.mode === 'crew';
  root.innerHTML = `
  <section class="cd ${crew ? 'crew' : 'solo'} ${guided ? 'guided' : 'exam'}">
    <div class="cd-scene"><canvas id="track"></canvas><canvas id="plan"></canvas><div class="cd-voile"></div><div class="cd-noir" id="noir"><b>${esc(scn.title)}</b></div></div>
    <header class="cd-haut">
      <a class="rond" href="#/parcours" id="quit" aria-label="Quitter">✕</a>
      <div class="cd-titre"><b>${esc(scn.title)}</b><span>${crew ? 'Équipage' : 'Solo'}, ${guided ? 'guidé' : 'examen'}${run.replayFrom ? `, reprise case ${run.replayFrom}` : ''}</span></div>
      ${crew ? '<button class="cd-ann" id="annOpen" type="button">Annoncer</button>' : ''}
      <button class="rond" id="vx" type="button"></button>
      <button class="rond" id="more" type="button" aria-label="Réglages" aria-expanded="false" aria-controls="simMore">${icon('menu')}</button>
      <button class="rond" id="pause" type="button" aria-label="Pause"><i class="pz" aria-hidden="true"></i></button>
    </header>
    ${guided ? '<button class="cue" id="cue" type="button" title="Redire la consigne"><span class="cue-ic" id="cueIc"></span><span class="cue-t"><b id="cueT"></b><small id="cueS"></small></span></button>' : ''}
    <div class="cd-avis"><div class="banner" id="banner" hidden></div><div class="ann" id="ann" hidden></div><div class="toasts" id="toasts"></div></div>
    <section class="rbk" id="rbk" aria-label="Roadbook">
      <div class="rb-list" id="rbList"></div>
      <div class="rb-tools"><button id="rbPrev" type="button" aria-label="Case précédente">▲</button><button id="rbPos" type="button" aria-expanded="false" title="Voir tout le roadbook"></button><button id="rbNext" type="button" aria-label="Case suivante">▼</button></div>
    </section>
    <div class="cd-live" id="live" ${run.sector ? '' : 'hidden'}></div>
    <div class="cd-vit" id="gSpeed">
      <b id="hSpeed">0</b>
      <div class="cd-reg"><span class="unit">km/h</span><span class="pas"><button data-d="minus" type="button" aria-label="Ralentir de 5 km/h">−</button><i id="hTarget" title="Vitesse visée">0</i><button data-d="plus" type="button" aria-label="Accélérer de 5 km/h">+</button></span></div>
      <em id="hLimit" title="Vitesse limitée">50</em>
      <p class="cd-odo">Compteur <span id="hOdo">0</span><span class="h"> · <span id="hTod"></span></span></p>
    </div>
    <div class="drive" id="drive">
      <button data-d="uturn" class="demi" type="button" aria-label="Demi-tour"><b>↺</b><small>Demi-tour</small></button>
      <button data-d="left" type="button" aria-label="Choisir la piste à gauche"><b>◀</b>Gauche</button>
      <button data-d="go" class="go" id="goBtn" type="button">Accélérer</button>
      <button data-d="right" type="button" aria-label="Choisir la piste à droite">Droite<b>▶</b></button>
    </div>
    <div class="branch-hint" id="bhint" hidden></div>
    <section class="cd-dev">
      <div class="dev-extra">
        <button class="btn warn" id="fuse" hidden>Remplacer le fusible</button>
        ${setup.rzu === 'T008' || setup.rzu === 'T010' ? `<button class="btn small" id="rzu">Télécommande ${setup.rzu === 'T008' ? 'au pied' : 'à main'} : partiel à zéro (R)</button>` : ''}
        ${setup.rzu === 'T010' ? '<button class="btn small ghost" id="rzuT">Télécommande à main : total à zéro</button>' : ''}
      </div>
      <div id="dev"></div>
    </section>
    <aside class="cd-tiroir" id="simMore" aria-label="Réglages de l’exercice">
      <button class="rond" id="moreX" type="button" aria-label="Fermer">✕</button>
      <section class="annonce ${crew ? 'first' : ''}">
        <h3>Annonce du copilote${crew ? '' : ' <small>facultatif en solo</small>'}</h3>
        <div class="chips" data-g="dist">${['Maintenant', '50 m', '100 m', '200 m', '300 m', '500 m', '1 km'].map(x => `<button>${x}</button>`).join('')}</div>
        <div class="chips" data-g="type">${['fourche', 'carrefour', 'piste', 'virage', 'gué', 'village', 'CP', 'stop'].map(x => `<button>${x}</button>`).join('')}</div>
        <div class="chips" data-g="dir">${['à gauche', 'légèrement à gauche', 'tout droit', 'légèrement à droite', 'à droite'].map(x => `<button>${x}</button>`).join('')}</div>
        <div class="chips" data-g="rep" id="repChips"></div>
        <p class="ann-prev" id="annPrev">Compose une annonce courte.</p>
        <div class="row"><button class="btn primary" id="annGo">Annoncer</button><label class="chk"><input type="checkbox" id="speech" ${prefs.speech ? 'checked' : ''}> voix</label>${guided ? '<button class="btn small" id="annSuggest">Modèle</button>' : ''}</div>
      </section>
      <section>
        <h3>Affichage</h3>
        <div class="seg2" role="group" aria-label="Vue"><button data-view="route">Route</button><button data-view="map">Carte</button></div>
        <div class="seg2" role="group" aria-label="Heure du jour"><button data-tod="jour">Jour</button><button data-tod="coucher">Coucher</button><button data-tod="nuit">Nuit</button></div>
        <button class="btn small ghost" id="fs" title="Plein écran (F)">Plein écran</button>
      </section>
      <section>
        <h3>Vitesse du temps</h3>
        <div class="seg2 sb-ts" role="group" aria-label="Vitesse du temps">${[1, 2, 4].map(x => `<button data-ts="${x}" class="${run.opts.timeScale === x ? 'on' : ''}">×${x}</button>`).join('')}</div>
      </section>
      <section>
        <h3>Sons</h3>
        <button class="btn small ghost snd-sim" id="snd" title="Tous les sons (touches, bips, moteur)"></button>
        <button class="btn small ghost snd-sim" id="engSnd" title="Bruit du moteur et des graviers"></button>
      </section>
      <section id="coach" ${guided ? '' : 'hidden'}></section>
      <button class="btn small warn" id="end">Terminer l’exercice</button>
    </aside>
    <div class="modal" id="modal" hidden></div>
  </section>`;
  const $ = (s) => root.querySelector(s);
  const devUI = mountDevice($('#dev'), () => run.dev, {});
  const plan = $('#plan');
  // vue : intérieur (place du copilote, par défaut), extérieur (derrière la voiture) ou carte vue du dessus
  const VIEWS = ['route', 'map'], TIMES = ['jour', 'coucher', 'nuit'];
  let view = VIEWS.includes(store.prefs().view) ? store.prefs().view : 'route';
  let timeOfDay = TIMES.includes(store.prefs().tod) ? store.prefs().tod : 'coucher';
  // la route en photos (WebGL) ; si le téléphone ne peut pas, la route dessinée prend le relais
  const phone = matchMedia('(max-width: 1000px) and (orientation: portrait)'), flatScreen = matchMedia('(max-height: 620px) and (orientation: landscape), (max-width: 1000px) and (orientation: landscape)');
  const sceneOpts = { guided, time: timeOfDay, framing: () => phone.matches ? { lift: .1, up: 1.1, shift: 0, back: 1.55, top: 330 } : flatScreen.matches ? { lift: .13, up: .5, shift: -.26, back: 1.1, top: 120 } : innerWidth > 1000 ? { lift: .17, up: 0, shift: -.26 } : { lift: .04, up: 1.6, shift: 0 } };
  const drawn = () => { const old = $('#track'), c = document.createElement('canvas'); c.id = 'track'; root.querySelectorAll('.scene-etq').forEach(x => x.remove()); old.replaceWith(c); photo = false; $('#noir').classList.add('out'); return createDrawn(c, run, { guided, time: timeOfDay }); };
  let photo = true, scene = createScene($('#track'), run, Object.assign(sceneOpts, { onFail: () => { if (alive) scene = drawn(); }, onReady: () => $('#noir').classList.add('out') })) || drawn();
  const setView = (v) => {
    view = v;
    root.querySelector('.cd').dataset.view = v;
    root.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    store.savePrefs(Object.assign(store.prefs(), { view: v }));
  };
  root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  const paintTod = () => root.querySelectorAll('[data-tod]').forEach(b => b.classList.toggle('on', b.dataset.tod === timeOfDay));
  const setTod = (t) => { timeOfDay = t; scene.setTime(t); paintTod(); store.savePrefs(Object.assign(store.prefs(), { tod: t })); };
  root.querySelectorAll('[data-tod]').forEach(b => b.onclick = () => setTod(b.dataset.tod)); paintTod();
  setView(view);

  // ----- roadbook -----
  const rbList = $('#rbList'), rbk = $('#rbk');
  const rbCase = (c, i) => {
    const out = c.outEdge != null ? run.map.edges[c.outEdge] : null;
    const prevOut = i > 0 && run.cases[i - 1].outEdge != null ? run.map.edges[run.cases[i - 1].outEdge] : null;
    const lim = out && (!prevOut || prevOut.limit !== out.limit) ? `<span class="rb-lim">${out.limit}</span>` : '';
    return `<article class="rb-case ${c.kind} ${i === run.rb ? 'cur' : ''}" data-i="${i}">
      <div class="d"><b>${km(c.total)}</b><span>${i ? km(c.partial) : ''}</span><i>${c.n}</i></div>
      <div class="t">${tulipSVG(tulipGeometry(run, c), c, { showCp: guided })}</div>
      <div class="n">${lim}<b>${c.lm.map(m => esc(m.label)).join(', ')}</b>${c.cap != null ? `<span class="cap">CAP ${String(c.cap).padStart(3, '0')}°</span>` : ''}${c.halt ? '<span class="halt">Arrêt</span>' : ''}${guided && c.cp ? `<span class="cp">CP${c.cp}</span>` : ''}<p>${esc(c.text)}</p></div>
    </article>`;
  };
  let lastRb = -1;
  const showRb = () => { // la case à lire et la suivante ; tout le roadbook si on le déplie
    if (run.rb === lastRb) return;
    const open = rbk.classList.contains('open'), back = run.rb < lastRb; lastRb = run.rb;
    rbList.innerHTML = run.cases.map((c, i) => open || i === run.rb || i === run.rb + 1 ? rbCase(c, i) : '').join('');
    if (open) rbList.querySelector('.cur').scrollIntoView({ block: 'nearest' }); else if (rbList.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) rbList.animate([{ transform: `translateY(${back ? -34 : 34}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('#rbPos').textContent = `${run.rb + 1}/${run.cases.length}`; $('#rbPos').setAttribute('aria-label', `Case ${run.rb + 1} sur ${run.cases.length} : voir tout le roadbook`);
    buildRepChips();
  };
  const openRb = (o) => { rbk.classList.toggle('open', o); $('#rbPos').setAttribute('aria-expanded', o); lastRb = -1; showRb(); };
  $('#rbPos').onclick = () => openRb(!rbk.classList.contains('open'));
  rbList.addEventListener('click', (e) => { const el = e.target.closest('.rb-case'); if (!el) return; if (!rbk.classList.contains('open')) return openRb(true); run.setRb(Number(el.dataset.i)); openRb(false); });
  $('#rbPrev').onclick = () => run.setRb(run.rb - 1);
  $('#rbNext').onclick = () => run.setRb(run.rb + 1);

  // ----- conduite -----
  const car = run.car;
  let cruise = false; // « Accélérer » amène à la vitesse autorisée et y reste ; − et + règlent à la main
  const drive = (d) => {
    const c = run.car;
    if (d === 'go') d = c.target > 0 ? 'stop' : 'cruise';
    if (d === 'plus' && c.target === 0) d = 'cruise';
    cruise = d === 'cruise' || (cruise && !['plus', 'minus', 'stop'].includes(d));
    if (d === 'cruise') c.target = c.e.limit;
    if (d === 'plus') c.target = Math.min(110, Math.round(c.target / 5) * 5 + 5);
    if (d === 'minus') c.target = Math.max(0, Math.round(c.target / 5) * 5 - 5);
    if (d === 'stop') c.target = 0;
    if (d === 'left') c.steer(-1);
    if (d === 'right') c.steer(1);
    if (d === 'uturn') { if (!c.uturn()) toast('Demi-tour impossible au-dessus de 10 km/h : ralentis.', 'info'); else run.log('nav', 'uturn', 'Demi-tour.'); }
  };
  void car;
  root.querySelectorAll('[data-d]').forEach(b => {
    let rep = null;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); clearInterval(rep); drive(b.dataset.d); if (b.dataset.d === 'plus' || b.dataset.d === 'minus') rep = setInterval(() => drive(b.dataset.d), 350); });
    const stop = () => { clearInterval(rep); rep = null; };
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
  });

  // ----- annonces -----
  const ann = { dist: null, type: null, dir: null, rep: null };
  const annText = () => {
    const p = [];
    if (ann.dist) p.push(ann.dist === 'Maintenant' ? 'Maintenant' : `Dans ${ann.dist}`);
    if (ann.type) p.push(ann.type === 'CP' ? 'contrôle' : ann.type);
    if (ann.dir) p.push(ann.dir);
    if (ann.rep) p.push(`après ${ann.rep}`);
    let s = p.join(', ').replace(/^Dans ([^,]+), /, 'Dans $1, ');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) + '.' : '';
  };
  const refreshAnn = () => { $('#annPrev').textContent = annText() || 'Compose une annonce courte.'; root.querySelectorAll('.chips button').forEach(b => { const g = b.parentElement.dataset.g; b.classList.toggle('on', ann[g] === b.textContent); }); };
  function buildRepChips() {
    const nc = run.cases[Math.min(run.cases.length - 1, run.rb + 1)] || run.cases[run.rb];
    const names = [...new Set([...(nc ? nc.lm : []), ...((run.cases[run.rb + 2] || {}).lm || [])].map(m => m.label.toLowerCase()))].slice(0, 4);
    $('#repChips').innerHTML = names.map(n => `<button>${esc(n.startsWith('l') || /^[aeiouéèh]/.test(n) ? 'l’' + n : 'le ' + n)}</button>`).join('');
  }
  root.querySelector('.annonce').addEventListener('click', (e) => {
    const b = e.target.closest('.chips button'); if (!b) return;
    const g = b.parentElement.dataset.g; ann[g] = ann[g] === b.textContent ? null : b.textContent; refreshAnn();
  });
  const speak = (txt) => { if ($('#speech').checked) say(txt, { keep: true, force: true }); };
  $('#speech').onchange = () => store.savePrefs(Object.assign(store.prefs(), { speech: $('#speech').checked }));
  let annTimer = null;
  const doAnnounce = (txt) => {
    if (!txt) return toast('Choisis au moins une distance et une direction.', 'info');
    run.announce(txt);
    speak(txt);
    const box = $('#ann');
    box.hidden = false; box.className = 'ann';
    box.innerHTML = `<b>« ${esc(txt)} »</b><small>${crew ? 'Pilote : Entrée ou C pour confirmer' : 'Toucher pour confirmer'}</small>`;
    clearTimeout(annTimer); annTimer = setTimeout(() => { box.hidden = true; }, 9000);
    Object.assign(ann, { dist: null, type: null, dir: null, rep: null }); refreshAnn();
  };
  $('#annGo').onclick = () => doAnnounce(annText());
  $('#ann').onclick = () => confirmAnn();
  const confirmAnn = () => { const a = run.confirmAnnouncement(); if (!a) return; const box = $('#ann'); box.classList.add('ok'); box.innerHTML = `<b>✔ Compris</b><small>« ${esc(a.text)} »</small>`; clearTimeout(annTimer); annTimer = setTimeout(() => { box.hidden = true; }, 1800); };
  if ($('#annSuggest')) $('#annSuggest').onclick = () => { const s = suggestion(run); if (s) { $('#annPrev').textContent = s; doAnnounce(s); } };

  // ----- autres commandes -----
  root.querySelectorAll('.sb-ts button').forEach(b => b.onclick = () => { run.opts.timeScale = Number(b.dataset.ts); root.querySelectorAll('.sb-ts button').forEach(x => x.classList.toggle('on', x === b)); });
  const togglePause = () => { if (run.question) return; run.paused = !run.paused; $('#pause').setAttribute('aria-label', run.paused ? 'Reprendre' : 'Pause'); $('#pause').classList.toggle('on', run.paused); root.querySelector('.cd').classList.toggle('paused', run.paused); if (run.paused) stopVoice(); else coach.again(); };
  $('#pause').onclick = togglePause;
  $('#fuse').onclick = () => { if (!run.fixFuse()) toast('Arrête complètement la voiture pour changer le fusible.', 'info'); };
  if ($('#rzu')) $('#rzu').onclick = () => run.dev.rzu('inter');
  if ($('#rzuT')) $('#rzuT').onclick = () => run.dev.rzu('total');
  let ended = false;
  const end = (why) => {
    if (ended) return; ended = true;
    run.finish(why);
    const rep = run.report();
    if (!rep.replayFrom) rep.toReview = applyRun(rep); // les erreurs font revenir les gestes dans la séance du jour
    rep.xp = awardRun(rep); // expérience gagnée, affichée au débriefing
    const id = store.addRun(rep);
    cleanup();
    onEnd(id);
  };
  $('#end').onclick = () => { if (confirm('Terminer l’exercice et voir le débriefing ?')) end('abandon'); };
  $('#quit').onclick = (e) => { if (!confirm('Quitter sans débriefing ?')) e.preventDefault(); else cleanup(); };

  // ----- clavier -----
  const onKey = (e, down) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'radio') return;
    const k = e.key;
    if (down) {
      if (k === 'p' || k === 'P' || k === 'Escape') { togglePause(); e.preventDefault(); return; }
      if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'z' || k === 'Z') { drive('plus'); e.preventDefault(); return; }
      if (k === 'ArrowDown' || k === 's' || k === 'S') { drive('minus'); e.preventDefault(); return; }
      if (k === ' ') { drive('stop'); e.preventDefault(); return; }
      if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'q' || k === 'Q') { drive('left'); e.preventDefault(); return; }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') { drive('right'); e.preventDefault(); return; }
      if (k === 'u' || k === 'U') { drive('uturn'); e.preventDefault(); return; }
      if (k === 'v' || k === 'V') { setView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]); e.preventDefault(); return; }
      if (k === 'f' || k === 'F') { toggleFs(); e.preventDefault(); return; }
      if ((k === 'h' || k === 'H')) { setTod(TIMES[(TIMES.indexOf(timeOfDay) + 1) % TIMES.length]); e.preventDefault(); return; }
      if (k === 'n' || k === 'N' || k === 'PageDown') { run.setRb(run.rb + 1); e.preventDefault(); return; }
      if (k === 'b' || k === 'B' || k === 'PageUp') { run.setRb(run.rb - 1); e.preventDefault(); return; }
      if (crew && (k === 'Enter' || k === 'c' || k === 'C')) { confirmAnn(); e.preventDefault(); return; }
      if ((k === 'r' || k === 'R') && $('#rzu')) { $('#rzu').click(); e.preventDefault(); return; }
      if (!crew && (k === 'c' || k === 'C')) { confirmAnn(); return; }
    }
    if (!crew && devUI.keyboard(e, down)) e.preventDefault();
  };
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  // ----- messages -----
  const SHOW_EXAM = new Set(['fuse', 'fuse_ok', 'fuse_abort', 'herd', 'top', 'rs_wait', 'deadend', 'replay', 'start', 'read']);
  run.on((ev) => {
    if (ev.code === 'case' || ev.code === 'announce' || ev.code === 'confirm' || ev.code === 'uturn') return;
    if (!guided && !SHOW_EXAM.has(ev.code)) return;
    toast(ev.msg + (ev.pen ? ` (+${ev.pen} pts)` : ''), ev.pen ? 'bad' : ev.cat);
    if (ev.pen) sndBad();
    // la voix annonce les contrôles et, en examen, les événements que tout le monde voit
    if (ev.code === 'cp' && guided) { coach.hold(performance.now() / 1000, 3.5); say(`Contrôle ${ev.cp}. ${gapTalk(ev.delta)}`, { keep: true }); }
    else if (!guided && ['fuse', 'fuse_ok', 'herd', 'rs_wait', 'top', 'deadend'].includes(ev.code)) say(ev.msg, { keep: true });
  });

  // mode simple : le roadbook déroule tout seul jusqu'à la prochaine case
  if (isSimple() && guided && !crew) { const roll = () => run.setRb(run.lastCase.n); roll(); run.on((ev) => { if (ev.code === 'case') roll(); }); }

  // ----- voix et consigne du moment -----
  const coach = createCoach(run, (t) => say(t, { keep: true }), { guided, crew });
  const CUE = { read: 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4ZM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6Z', left1: 'M15 21v-6L7 5M6 11V4h7', right1: 'M9 21v-6L17 5M18 11V4h-7', left: 'M17 21V12H6M10 7l-5 5 5 5', right: 'M7 21V12h11M14 7l5 5-5 5', straight: 'M12 21V4M6 10l6-6 6 6', uturn: 'M7 21V9a5 5 0 0 1 10 0v7M13 12l4 4 4-4', back: 'M12 3v17M6 14l6 6 6-6', go: 'M12 20V5M5 12l7-7 7 7', flag: 'M6 21V4h12l-3 4 3 4H6', reset: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 9v6', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2', stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8ZM8 12h8', slow: 'M12 4v16M5 13l7 7 7-7', fuse: 'M13 3 6 13h5l-1 8 7-10h-5Z', power: 'M12 3v9M7 6a8 8 0 1 0 10 0', device: 'M3 6h18v12H3ZM10 9h8v5h-8ZM6 10h1M6 14h1' };
  let cueH = '';
  const paintCue = () => {
    const c = coach.tick(performance.now() / 1000);
    const el = $('#cue'); if (!c || !el) return;
    const ic = /légèrement/.test(c.title) && CUE[c.kind + 1] ? c.kind + 1 : c.kind;
    if (ic !== cueH) { cueH = ic; el.dataset.kind = c.kind; $('#cueIc').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CUE[ic] || CUE.straight}"/></svg>`; }
    if ($('#cueT').textContent !== c.title) $('#cueT').textContent = c.title;
    if ($('#cueS').textContent !== c.sub) $('#cueS').textContent = c.sub;
    // montre où appuyer
    const hot = c.kind === 'go' ? 'go' : c.kind === 'uturn' ? (run.car.v > 2.5 ? (run.car.target > 0 ? 'go' : '') : 'uturn') : c.key.startsWith('steer') ? (c.key.endsWith('gauche') ? 'left' : 'right') : c.kind === 'slow' ? 'minus' : '';
    root.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('hot', b.dataset.d === hot));
    root.querySelector('#dev [data-k="ENTER"]').classList.toggle('hot', c.kind === 'reset');
  };
  if ($('#cue')) $('#cue').onclick = () => coach.again();
  const vxB = $('#vx');
  const paintVx = () => { const v = isVoiceOn(); vxB.hidden = !voiceSupported(); vxB.innerHTML = `${icon(v ? 'voice' : 'novoice')}`; vxB.classList.toggle('off', !v); vxB.setAttribute('aria-label', v ? 'Couper la voix' : 'Activer la voix'); vxB.setAttribute('aria-pressed', v); };
  paintVx(); const offVx = onVoice(paintVx);
  vxB.onclick = () => { const v = !isVoiceOn(); setVoiceOn(v); if (v) coach.again(); };
  const moreB = $('#more');
  const setMore = (o) => { root.querySelector('.cd').classList.toggle('more-open', o); moreB.setAttribute('aria-expanded', o); };
  moreB.onclick = () => setMore(!root.querySelector('.cd').classList.contains('more-open'));
  $('#moreX').onclick = () => setMore(false);
  if ($('#annOpen')) $('#annOpen').onclick = () => { setMore(true); $('.annonce').scrollIntoView({ block: 'start' }); };
  root.querySelector('.cd').addEventListener('pointerdown', (e) => { if (!e.target.closest('#simMore, #more, #annOpen')) setMore(false); if (!e.target.closest('#rbk') && rbk.classList.contains('open')) openRb(false); });
  function toast(msg, cls = 'info') {
    const box = $('#toasts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = msg; box.prepend(d);
    setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 5800);
    while (box.children.length > 2) box.lastChild.remove();
  }

  // ----- son et plein écran -----
  const eng = engine();
  const sndBtn = $('#snd');
  const paintSnd = (m) => { sndBtn.innerHTML = `${icon(m ? 'mute' : 'sound')}<span class="lbl"> ${m ? 'Son coupé' : 'Son'}</span>`; sndBtn.setAttribute('aria-label', m ? 'Son coupé' : 'Son'); sndBtn.classList.toggle('off', m); };
  paintSnd(isMuted());
  const offMute = onMute(paintSnd);
  sndBtn.onclick = () => setMuted(!isMuted());
  const engBtn = $('#engSnd');
  const paintEng = (on) => { engBtn.innerHTML = `${icon('piston')}<span class="lbl"> Moteur : ${on ? 'oui' : 'non'}</span>`; engBtn.setAttribute('aria-label', on ? 'Bruit du moteur : oui' : 'Bruit du moteur : non'); engBtn.classList.toggle('off', !on); };
  paintEng(isEngineOn());
  const offEng = onEngine(paintEng);
  engBtn.onclick = () => setEngineOn(!isEngineOn());
  const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen().catch(() => {}); };
  $('#fs').onclick = toggleFs;

  // ----- boucle -----
  let raf = 0, last = performance.now(), slow = 0, endScheduled = false;
  const frame = (now) => {
    if (!alive) return;
    const dt = (now - last) / 1000; last = now;
    run.advance(dt);
    eng.update((run.car.v || 0) * 3.6, run.car.target > run.car.v + 0.3 ? 1 : 0.15, !run.paused && !run.finished);
    if (cruise && !run.sector && run.car.target > 0 && run.car.target < run.car.e.limit) run.car.target = run.car.e.limit;
    if (view === 'map') drawTrack(plan, run, { guided });
    else scene.render();
    devUI.render();
    hud();
    slow += dt;
    if (slow > 0.25) { slow = 0; slowUpdate(); }
    if (run.finished && !endScheduled) { endScheduled = true; setTimeout(() => end(run.endWhy), 1200); }
    raf = requestAnimationFrame(frame);
  };
  let goH = '';
  const hud = () => {
    const c = run.car;
    $('#hSpeed').textContent = Math.round(run.r12Speed());
    $('#gSpeed').classList.toggle('over', c.v * 3.6 > c.e.limit + 2);
    $('#hTarget').textContent = c.lock > 0 ? '0' : Math.round(c.target); root.querySelector('.cd').classList.toggle('sans-tt', !run.dev.on);
    $('#hLimit').textContent = c.e.limit;
    $('#hOdo').textContent = (Math.floor(run.r12Odo() * 10) / 10).toFixed(1).replace('.', ',');
    $('#hTod').textContent = fmtHMS(run.tod());
    const g = c.target > 0 && !c.lock ? 'Freiner' : 'Accélérer';
    if (g !== goH) { goH = g; const b = $('#goBtn'); b.textContent = g; b.classList.toggle('frein', g === 'Freiner'); }
    const u = c.upcoming();
    const bh = $('#bhint'), fork = u.list.length > 1 && u.dist < 230, rel = fork ? u.list[u.idx].rel : 0, show = fork && (c.picked || u.dist < 110);
    root.querySelector('[data-d="left"]').classList.toggle('on', show && rel < -15); root.querySelector('[data-d="right"]').classList.toggle('on', show && rel > 15);
    bh.hidden = !fork; if (fork) bh.textContent = show ? `Ta piste : ${rel < -15 ? 'à gauche' : rel > 15 ? 'à droite' : 'tout droit'}` : 'Choisis ta piste';
  };
  const slowUpdate = () => {
    showRb();
    paintCue();
    // bandeau
    const b = $('#banner');
    let txt = '';
    if (run.sector && run.sector.countdown != null) txt = `Départ RS : TOP dans ${Math.ceil(run.sector.countdown)} s`;
    else if (run.car.lock > 0) txt = `Arrêt imposé : encore ${Math.ceil(run.car.lock)} s`;
    else if (run.fuse && run.fuse.broken) txt = run.fuse.fixing != null ? `Remplacement du fusible… ${Math.ceil(run.fuse.fixing)} s` : 'Terratrip sans alimentation';
    else if (run.car.deadEnd) txt = 'Fin de piste : demi-tour (U / ↺)';
    else if (run.paused && !run.question) txt = 'Pause';
    if (guided && txt !== 'Pause') txt = ''; // en guidé, la consigne le dit déjà
    b.hidden = !txt; b.textContent = txt;
    $('#fuse').hidden = !(run.fuse && run.fuse.broken && run.fuse.fixing == null);
    // conseils
    if (guided) {
      // réécrit seulement si le texte change (sinon le cadre est redessiné en boucle et clignote)
      const h = '<h3>Conseils</h3>' + (run.coach().map(t => `<p class="tip ${t.k}">${esc(t.t)}</p>`).join('') || '<p class="tip">Roule, lis ton partiel et prépare la prochaine case.</p>');
      const co = $('#coach'); if (co.dataset.h !== h) { co.innerHTML = h; co.dataset.h = h; }
    }
    // régularité
    if (run.sector) $('#live').innerHTML = liveHTML(run, guided);
    // question au CP
    if (run.question && $('#modal').hidden) askCP();
  };
  const askCP = () => {
    const q = run.question, m = $('#modal');
    m.hidden = false;
    m.innerHTML = `<div class="modal-box"><h3>Contrôle CP${q.cp} (case ${q.n})</h3><p>Avec ton chrono et ton total, annonce ton écart par rapport au temps idéal.</p>
      <div class="row"><input type="number" id="qs" min="0" max="3600" value="0" inputmode="numeric"> secondes
      <label><input type="radio" name="qsg" value="1" checked> de retard</label><label><input type="radio" name="qsg" value="-1"> d’avance</label></div>
      <button class="btn primary" id="qok">Valider</button></div>`;
    m.querySelector('#qok').onclick = () => {
      const s = Number(m.querySelector('#qs').value) || 0;
      const sg = Number(m.querySelector('[name="qsg"]:checked').value);
      const ok = run.answerQuestion(s, sg);
      m.innerHTML = `<div class="modal-box"><h3>${ok ? 'Bonne lecture ✓' : 'Lecture à revoir'}</h3><p>Réalité : <b>${ecartTxt(q.delta)}</b>.</p><p class="small">Écart = temps réel − temps idéal. Positif : retard. Négatif : avance.</p><button class="btn primary" id="qc">Continuer</button></div>`;
      m.querySelector('#qc').onclick = () => { m.hidden = true; };
    };
  };
  function cleanup() { alive = false; cancelAnimationFrame(raf); eng.stop(); offMute(); offEng(); offVx(); if (scene && scene.dispose) scene.dispose(); resetVoice(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); }
  raf = requestAnimationFrame(frame);
  return { run, cleanup };
}

function liveHTML(run, guided) {
  const S = run.sector;
  if (S.startT == null) return `<h3>Régularité</h3><p>Secteur à <b>${S.avg} km/h</b> de moyenne imposée. Le chrono officiel partira au TOP.</p>`;
  if (S.ended) return '<h3>Régularité</h3><p>Secteur terminé. Résultats au débriefing.</p>';
  const L = run.live();
  if (!guided) return `<h3>Régularité</h3><p>Moyenne imposée <b>${S.avg} km/h</b>. Fais ta lecture : <i>temps idéal = distance ÷ ${S.avg} × 3600</i>, puis compare à ton chrono.</p>`;
  let h = `<h3>Régularité <small>(mode guidé)</small></h3><div class="live-grid"><div><span>Chrono</span><b>${mmss(L.elapsed)}</b></div>`;
  if (L.dDev != null) {
    const cls = Math.abs(L.delta) <= 5 ? 'ok' : L.delta > 0 ? 'late' : 'early';
    h += `<div><span>Total depuis le TOP</span><b>${km(L.dDev)} km</b></div><div><span>Temps idéal</span><b>${mmss(L.idealDev)}</b></div><div class="${cls}"><span>Écart</span><b>${Math.round(L.delta) > 0 ? '+' : ''}${Math.round(L.delta)} s</b><em>${ecartTxt(L.delta)}</em></div></div>`;
    h += `<p class="calc">Idéal = ${km(L.dDev)} ÷ ${S.avg} × 3600 = ${Math.round(L.idealDev)} s. Écart = ${Math.round(L.elapsed)} − ${Math.round(L.idealDev)} = ${Math.round(L.delta)} s.</p>`;
    if (L.deltaTrue != null && Math.abs(L.deltaTrue - L.delta) > 8) h += `<p class="warn-t">Attention : ton total est faux, l’écart réel est de ${Math.round(L.deltaTrue)} s.</p>`;
  } else h += '</div><p class="warn-t">Terratrip indisponible : estime la distance avec le compteur de la R12 et les repères du roadbook.</p>';
  return h;
}

// Annonce modèle construite à partir de la prochaine case
export function suggestion(run) {
  const nc = run.nextCase(); const prog = run.progress();
  if (!nc || prog == null || nc.outEdge == null) return '';
  const rest = Math.max(0, nc.totalM - prog);
  const d = rest < 40 ? 'Maintenant' : `Dans ${rest > 700 ? (Math.round(rest / 100) * 100) : Math.round(rest / 50) * 50} m`;
  const geo = tulipGeometry(run, nc);
  const out = geo.branches.find(b => b.out);
  const n = geo.branches.length;
  const r = out ? out.rel : 0;
  const dir = Math.abs(r) < 15 ? 'tout droit' : Math.abs(r) < 50 ? (r < 0 ? 'légèrement à gauche' : 'légèrement à droite') : (r < 0 ? 'à gauche' : 'à droite');
  const type = n >= 3 ? 'carrefour' : n === 2 ? (Math.abs(r) < 15 ? 'piste' : 'fourche') : '';
  const m = nc.lm[0];
  return `${d}, ${type ? type + ' ' : ''}${dir}${m ? `, ${m.label.toLowerCase()} ${m.side === 'G' ? 'à gauche' : 'à droite'}` : ''}.`;
}

// ---------------------------------------------------------------- cadrans de la planche de bord
