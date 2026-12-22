// Écrans des mises en situation : briefing, simulateur, débriefing.
import { isSimple } from './display.js';
import { say, stopVoice, resetVoice, listenButton, isVoiceOn, setVoiceOn, onVoice, voiceSupported } from './voice.js';
import { createCoach } from './guide.js';
import { applyRun } from './mastery.js';
import { awardRun } from './xp.js';
import { REMEDY, stepLink, LESSONS } from './lessons.js';
import { icon } from './ui.js';
import { photoHead } from './art.js';
import { briefTalk, debriefTalk, gapTalk } from './paroles.js';
import { Run, BAREME, CATS, tulipGeometry, ecartTxt, fmtS } from './sim.js';
import { mountDevice } from './device-ui.js';
import { tulipSVG } from './tulip.js';
import { drawTrack } from './trackview.js';
import { createScene } from './scene.js';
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
  const run = new Run(scn, Object.assign({}, opts, { device: cfg }));
  window.__cr12run = run; // accès pour le diagnostic depuis la console
  const prefs = store.prefs();
  const guided = run.opts.guided, crew = run.opts.mode === 'crew';
  root.innerHTML = `
  <section class="sim ${crew ? 'crew' : 'solo'} ${guided ? 'guided' : 'exam'}">
    <header class="sim-bar">
      <a class="back" href="#/parcours" id="quit">✕</a>
      <div class="sb-title"><b>${esc(scn.title)}</b><span class="badge">${crew ? 'Équipage' : 'Solo'} · ${guided ? 'Guidé' : 'Examen'}${run.replayFrom ? ` · rejeu case ${run.replayFrom}` : ''}</span></div>
      <button class="btn small ghost" id="vx" type="button"></button>
      <button class="btn small ghost" id="more" type="button" aria-expanded="false" aria-controls="simMore">${icon('menu')}<span class="lbl"> Réglages</span></button>
      <div class="sim-more" id="simMore">
      <div class="sb-ts" role="group" aria-label="Vitesse du temps">${[1, 2, 4].map(x => `<button data-ts="${x}" class="${run.opts.timeScale === x ? 'on' : ''}">×${x}</button>`).join('')}</div>
      <button class="btn small ghost snd-sim" id="snd" title="Tous les sons (touches, bips, moteur)"></button>
      <button class="btn small ghost snd-sim" id="engSnd" title="Bruit du moteur et des graviers"></button>
      <button class="btn small ghost" id="fs" title="Plein écran (F)" aria-label="Plein écran">⛶<span class="lbl"> Plein écran</span></button>
      <button class="btn small warn" id="end">Terminer</button>
      </div>
      <button class="btn small ghost" id="pause">Pause</button>
    </header>
    <nav class="mob-tabs"><button data-tab="track" class="on">Piste</button><button data-tab="rb">Roadbook</button><button data-tab="aide">${guided ? 'Conseils' : 'Annonces'}</button></nav>
    <div class="sim-grid">
      <section class="pane rb-pane" data-pane="rb">
        <div class="rb-tools"><button class="btn small" id="rbPrev">▲ Préc.</button><span id="rbPos"></span><button class="btn small" id="rbNext">Suiv. ▼</button></div>
        <div class="rb-list" id="rbList"></div>
      </section>
      <section class="pane track-pane" data-pane="track">
        ${guided ? '<button class="cue" id="cue" type="button" title="Redire la consigne"><span class="cue-ic" id="cueIc"></span><span class="cue-t"><b id="cueT"></b><small id="cueS"></small></span><span class="vx-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>' : ''}
        <div class="track-wrap"><canvas id="track"></canvas>
          <div class="view-tog" role="group" aria-label="Vue"><button data-view="route">Route</button><button data-view="map">Carte</button><span class="small vt-k">V</span><span class="vt-sep"></span><button data-tod title="Heure du jour (H)">☀ Jour</button></div>
          <div class="banner" id="banner" hidden></div>
          <div class="ann" id="ann" hidden></div>
          <div class="branch-hint" id="bhint"></div>
        </div>
        <div class="hud dash">
          <div class="dial speed" id="gSpeed">${speedDial()}<b id="hSpeed">0</b><span class="dl">km/h</span><span class="odo" id="hOdo">0</span></div>
          <div class="dash-mid"><div class="limit" id="hLimit">50</div><div class="gauge cons"><span class="g-l">Consigne</span><b id="hTarget">0</b><small>km/h</small></div>
            <div class="dash-plate"><b>RENAULT 12</b><span>Old Pistons Racing · n° 134</span></div></div>
          <div class="dial clock">${clockDial()}<b id="hTod">--:--:--</b></div>
        </div>
        <div class="drive">
          <button data-d="minus" aria-label="Ralentir de 5 km/h"><b>−5</b><small>Ralentir</small></button>
          <button data-d="stop" class="stop" aria-label="S’arrêter"><b>STOP</b><small>Freiner</small></button>
          <button data-d="plus" aria-label="Accélérer de 5 km/h"><b>+5</b><small>Accélérer</small></button>
          <span class="sep"></span>
          <button data-d="left" aria-label="Choisir la piste à gauche"><b>◀</b><small>Gauche</small></button>
          <button data-d="right" aria-label="Choisir la piste à droite"><b>▶</b><small>Droite</small></button>
          <button data-d="uturn" aria-label="Demi-tour"><b>↺</b><small>Demi-tour</small></button>
        </div>
      </section>
      <section class="pane dev-pane">
        <div class="dash-panel"><div id="dev"></div><span class="panel-tag">Terratrip 303 PLUS</span></div>
        <div class="dev-extra">
          <button class="btn warn" id="fuse" hidden>Remplacer le fusible (voiture à l’arrêt)</button>
          ${setup.rzu === 'T008' || setup.rzu === 'T010' ? `<button class="btn small" id="rzu">Télécommande ${setup.rzu === 'T008' ? 'au pied' : 'à main'} : partiel à zéro (R)</button>` : ''}
          ${setup.rzu === 'T010' ? '<button class="btn small ghost" id="rzuT">Télécommande à main : total à zéro</button>' : ''}
        </div>
      </section>
      <section class="pane aide-pane" data-pane="aide">
        <div class="card live" id="live" ${run.sector ? '' : 'hidden'}></div>
        <div class="card coach" id="coach" ${guided ? '' : 'hidden'}></div>
        <div class="card annonce">
          <h3>Annonce du copilote ${crew ? '' : '<small>(facultatif en solo)</small>'}</h3>
          <div class="chips" data-g="dist">${['Maintenant', '50 m', '100 m', '200 m', '300 m', '500 m', '1 km'].map(x => `<button>${x}</button>`).join('')}</div>
          <div class="chips" data-g="type">${['fourche', 'carrefour', 'piste', 'virage', 'gué', 'village', 'CP', 'stop'].map(x => `<button>${x}</button>`).join('')}</div>
          <div class="chips" data-g="dir">${['à gauche', 'légèrement à gauche', 'tout droit', 'légèrement à droite', 'à droite'].map(x => `<button>${x}</button>`).join('')}</div>
          <div class="chips" data-g="rep" id="repChips"></div>
          <div class="ann-prev" id="annPrev">Compose une annonce courte.</div>
          <div class="row"><button class="btn primary" id="annGo">Annoncer</button><label class="chk"><input type="checkbox" id="speech" ${prefs.speech ? 'checked' : ''}> voix</label>${guided ? '<button class="btn small" id="annSuggest">Modèle</button>' : ''}</div>
        </div>
      </section>
    </div>
    <div class="toasts" id="toasts"></div>
    <div class="modal" id="modal" hidden></div>
  </section>`;
  const $ = (s) => root.querySelector(s);
  const devUI = mountDevice($('#dev'), () => run.dev, {});
  const canvas = $('#track');
  // vue : intérieur (place du copilote, par défaut), extérieur (derrière la voiture) ou carte vue du dessus
  const VIEWS = ['route', 'map'], TIMES = ['jour', 'coucher', 'nuit'];
  let view = VIEWS.includes(store.prefs().view) ? store.prefs().view : 'route';
  let timeOfDay = TIMES.includes(store.prefs().tod) ? store.prefs().tod : 'coucher';
  const scene = createScene(canvas, run, { guided, time: timeOfDay });
  const setView = (v) => {
    view = v;
    root.querySelector('.sim').dataset.view = v;
    root.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    store.savePrefs(Object.assign(store.prefs(), { view: v }));
  };
  root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  const TOD_LABEL = { jour: '☀ Jour', coucher: '🌅 Coucher', nuit: '🌙 Nuit' };
  const todBtn = root.querySelector('[data-tod]');
  const setTod = (t) => { timeOfDay = t; scene.setTime(t); todBtn.textContent = TOD_LABEL[t]; store.savePrefs(Object.assign(store.prefs(), { tod: t })); };
  todBtn.textContent = TOD_LABEL[timeOfDay];
  todBtn.onclick = () => setTod(TIMES[(TIMES.indexOf(timeOfDay) + 1) % TIMES.length]);
  setView(view);

  // ----- roadbook -----
  const rbList = $('#rbList');
  rbList.innerHTML = run.cases.map((c, i) => {
    const geo = tulipGeometry(run, c);
    const out = c.outEdge != null ? run.map.edges[c.outEdge] : null;
    const prevOut = i > 0 && run.cases[i - 1].outEdge != null ? run.map.edges[run.cases[i - 1].outEdge] : null;
    const lim = out && (!prevOut || prevOut.limit !== out.limit) ? `<span class="rb-lim">${out.limit}</span>` : '';
    return `<div class="rb-case ${c.kind}" data-i="${i}">
      <div class="rb-dist"><span class="rb-n">${c.n}</span><b>${km(c.total)}</b><small>${i ? km(c.partial) : ''}</small></div>
      <div class="rb-tul">${tulipSVG(geo, c, { showCp: guided })}</div>
      <div class="rb-info">${lim}<ul>${c.lm.map(m => `<li>${esc(m.label)}</li>`).join('')}</ul>${c.cap != null ? `<div class="rb-cap">CAP ${String(c.cap).padStart(3, '0')}°</div>` : ''}${c.halt ? '<div class="rb-stop">ARRÊT</div>' : ''}${guided && c.cp ? `<div class="rb-cp">CP${c.cp}</div>` : ''}<p class="rb-text">${esc(c.text)}</p></div>
    </div>`;
  }).join('');
  let lastRb = -1;
  const showRb = () => {
    if (run.rb === lastRb) return;
    lastRb = run.rb;
    rbList.querySelectorAll('.rb-case').forEach((el, i) => el.classList.toggle('cur', i === run.rb));
    const cur = rbList.querySelector('.rb-case.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    $('#rbPos').textContent = `Case ${run.rb + 1} / ${run.cases.length}`;
    buildRepChips();
  };
  rbList.addEventListener('click', (e) => { const el = e.target.closest('.rb-case'); if (el) run.setRb(Number(el.dataset.i)); });
  $('#rbPrev').onclick = () => run.setRb(run.rb - 1);
  $('#rbNext').onclick = () => run.setRb(run.rb + 1);

  // ----- conduite -----
  const car = run.car;
  const drive = (d) => {
    const c = run.car;
    if (d === 'plus') c.target = Math.min(110, Math.round(c.target / 5) * 5 + 5);
    if (d === 'minus') c.target = Math.max(0, Math.round(c.target / 5) * 5 - 5);
    if (d === 'stop') c.target = 0;
    if (d === 'left') c.steer(-1);
    if (d === 'right') c.steer(1);
    if (d === 'uturn') { if (!c.uturn()) toast('Demi-tour impossible au-dessus de 10 km/h : ralentis.', 'info'); else run.log('nav', 'uturn', 'Demi-tour.'); }
  };
  void car;
  root.querySelectorAll('.drive button').forEach(b => {
    let rep = null;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); drive(b.dataset.d); if (b.dataset.d === 'plus' || b.dataset.d === 'minus') rep = setInterval(() => drive(b.dataset.d), 350); });
    const stop = () => { clearInterval(rep); rep = null; };
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
  });

  // ----- onglets mobiles -----
  const setTab = (t) => { root.querySelectorAll('.mob-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); root.querySelector('.sim').dataset.tab = t; if (t === 'rb') { lastRb = -1; showRb(); } };
  root.querySelectorAll('.mob-tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  setTab('track');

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
  const togglePause = () => { if (run.question) return; run.paused = !run.paused; $('#pause').textContent = run.paused ? 'Reprendre' : 'Pause'; root.querySelector('.sim').classList.toggle('paused', run.paused); if (run.paused) stopVoice(); else coach.again(); };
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
      if ((k === 'h' || k === 'H')) { todBtn.click(); e.preventDefault(); return; }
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
  const CUE = { left1: 'M15 21v-6L7 5M6 11V4h7', right1: 'M9 21v-6L17 5M18 11V4h-7', left: 'M17 21V12H6M10 7l-5 5 5 5', right: 'M7 21V12h11M14 7l5 5-5 5', straight: 'M12 21V4M6 10l6-6 6 6', uturn: 'M7 21V9a5 5 0 0 1 10 0v7M13 12l4 4 4-4', back: 'M12 3v17M6 14l6 6 6-6', go: 'M12 20V5M5 12l7-7 7 7', flag: 'M6 21V4h12l-3 4 3 4H6', reset: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 9v6', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2', stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8ZM8 12h8', slow: 'M12 4v16M5 13l7 7 7-7', fuse: 'M13 3 6 13h5l-1 8 7-10h-5Z', power: 'M12 3v9M7 6a8 8 0 1 0 10 0', device: 'M3 6h18v12H3ZM10 9h8v5h-8ZM6 10h1M6 14h1' };
  let cueH = '';
  const paintCue = () => {
    const c = coach.tick(performance.now() / 1000);
    const el = $('#cue'); if (!c || !el) return;
    const ic = /légèrement/.test(c.title) && CUE[c.kind + 1] ? c.kind + 1 : c.kind;
    if (ic !== cueH) { cueH = ic; el.dataset.kind = c.kind; $('#cueIc').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CUE[ic] || CUE.straight}"/></svg>`; }
    if ($('#cueT').textContent !== c.title) $('#cueT').textContent = c.title;
    if ($('#cueS').textContent !== c.sub) $('#cueS').textContent = c.sub;
    // montre où appuyer
    const hot = c.kind === 'go' ? 'plus' : c.kind === 'uturn' ? (run.car.v > 2.5 ? 'stop' : 'uturn') : c.key.startsWith('steer') ? (c.key.endsWith('gauche') ? 'left' : 'right') : c.kind === 'slow' ? 'minus' : '';
    root.querySelectorAll('.drive button').forEach(b => b.classList.toggle('hot', b.dataset.d === hot));
    root.querySelector('#dev [data-k="ENTER"]').classList.toggle('hot', c.kind === 'reset');
  };
  if ($('#cue')) $('#cue').onclick = () => coach.again();
  const vxB = $('#vx');
  const paintVx = () => { const v = isVoiceOn(); vxB.hidden = !voiceSupported(); vxB.innerHTML = `${icon(v ? 'voice' : 'novoice')}<span class="lbl"> Voix</span>`; vxB.classList.toggle('off', !v); vxB.setAttribute('aria-label', v ? 'Couper la voix' : 'Activer la voix'); vxB.setAttribute('aria-pressed', v); };
  paintVx(); const offVx = onVoice(paintVx);
  vxB.onclick = () => { const v = !isVoiceOn(); setVoiceOn(v); if (v) coach.again(); };
  const moreB = $('#more');
  const setMore = (o) => { root.querySelector('.sim').classList.toggle('more-open', o); moreB.setAttribute('aria-expanded', o); };
  moreB.onclick = () => setMore(!root.querySelector('.sim').classList.contains('more-open'));
  root.querySelector('.sim-grid').addEventListener('pointerdown', () => setMore(false));
  function toast(msg, cls = 'info') {
    const box = $('#toasts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = msg; box.prepend(d);
    setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 5800);
    while (box.children.length > 4) box.lastChild.remove();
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
  let raf = 0, last = performance.now(), slow = 0, alive = true, endScheduled = false;
  const frame = (now) => {
    if (!alive) return;
    const dt = (now - last) / 1000; last = now;
    run.advance(dt);
    eng.update((run.car.v || 0) * 3.6, run.car.target > run.car.v + 0.3 ? 1 : 0.15, !run.paused && !run.finished);
    if (view === 'map') drawTrack(canvas, run, { guided });
    else scene.render();
    devUI.render();
    hud();
    slow += dt;
    if (slow > 0.25) { slow = 0; slowUpdate(); }
    if (run.finished && !endScheduled) { endScheduled = true; setTimeout(() => end(run.endWhy), 1200); }
    raf = requestAnimationFrame(frame);
  };
  const needle = { v: 0 };
  const hud = () => {
    const c = run.car;
    $('#hSpeed').textContent = Math.round(run.r12Speed());
    $('#gSpeed').classList.toggle('over', c.v * 3.6 > c.e.limit + 2);
    $('#hTarget').textContent = c.lock > 0 ? '0' : Math.round(c.target);
    $('#hLimit').textContent = c.e.limit;
    $('#hOdo').textContent = (Math.floor(run.r12Odo() * 10) / 10).toFixed(1).replace('.', ',');
    $('#hTod').textContent = fmtHMS(run.tod());
    // aiguilles : vitesse (lissée), repère de consigne, montre
    const kmh = run.r12Speed(); needle.v += (kmh - needle.v) * 0.25;
    const ang = (x) => -135 + Math.max(0, Math.min(140, x)) / 140 * 270;
    $('#ndl').setAttribute('transform', `rotate(${ang(needle.v).toFixed(2)} 100 100)`);
    $('#cmk').setAttribute('transform', `rotate(${ang(c.lock > 0 ? 0 : c.target).toFixed(1)} 100 100)`);
    const tod = run.tod() % 86400;
    $('#hh').setAttribute('transform', `rotate(${(tod / 3600 % 12 * 30).toFixed(2)} 100 100)`);
    $('#hm').setAttribute('transform', `rotate(${(tod / 60 % 60 * 6).toFixed(2)} 100 100)`);
    $('#hs').setAttribute('transform', `rotate(${(Math.floor(tod) % 60 * 6)} 100 100)`);
    const u = c.upcoming();
    const bh = $('#bhint');
    if (u.list.length > 1 && u.dist < 240) {
      const r = u.list[u.idx].rel;
      bh.textContent = `Branche choisie : ${r < -15 ? 'gauche' : r > 15 ? 'droite' : 'tout droit'} (${u.idx + 1}/${u.list.length})`;
      bh.hidden = false;
    } else bh.hidden = true;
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
  function cleanup() { alive = false; cancelAnimationFrame(raf); eng.stop(); offMute(); offEng(); offVx(); resetVoice(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); }
  raf = requestAnimationFrame(frame);
  return { run, cleanup };
}

function liveHTML(run, guided) {
  const S = run.sector;
  if (S.startT == null) return `<h3>Régularité</h3><p>Secteur à <b>${S.avg} km/h</b> de moyenne imposée. Le chrono officiel partira au TOP.</p>`;
  if (S.ended) return '<h3>Régularité</h3><p>Secteur terminé. Résultats au débriefing.</p>';
  const L = run.live();
  if (!guided) return `<h3>Régularité</h3><p>Moyenne imposée <b>${S.avg} km/h</b>. Fais ta lecture : <i>temps idéal = distance ÷ ${S.avg} × 3600</i>, puis compare à ton chrono.</p>`;
  let h = `<h3>Régularité <small>(mode guidé)</small></h3><div class="live-grid"><div><span>Chrono officiel</span><b>${mmss(L.elapsed)}</b></div>`;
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
const pol = (a, r) => [100 + Math.sin(a * Math.PI / 180) * r, 100 - Math.cos(a * Math.PI / 180) * r];
/** Compteur de vitesse 0–140 km/h, aiguille #ndl, repère de consigne #cmk. */
function speedDial() {
  let t = '';
  for (let v = 0; v <= 140; v += 5) {
    const a = -135 + v / 140 * 270, big = v % 20 === 0, mid = v % 10 === 0;
    const [x1, y1] = pol(a, big ? 74 : mid ? 78 : 81), [x2, y2] = pol(a, 86);
    t += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${big ? 'tk-b' : 'tk'}"/>`;
    if (big) { const [lx, ly] = pol(a, 62); t += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}">${v}</text>`; }
  }
  const [r1x, r1y] = pol(-135 + 90 / 140 * 270, 88), [r2x, r2y] = pol(135, 88);
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <defs><radialGradient id="dialG" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#2a2621"/><stop offset="1" stop-color="#0d0c0a"/></radialGradient>
      <linearGradient id="bezG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e6df"/><stop offset=".5" stop-color="#8d8a83"/><stop offset="1" stop-color="#3b3935"/></linearGradient></defs>
    <circle cx="100" cy="100" r="98" fill="url(#bezG)"/><circle cx="100" cy="100" r="92" fill="url(#dialG)"/>
    <path d="M ${r1x.toFixed(1)} ${r1y.toFixed(1)} A 88 88 0 0 1 ${r2x.toFixed(1)} ${r2y.toFixed(1)}" class="red"/>
    ${t}
    <g id="cmk"><path d="M100 10 L95 2 L105 2 Z" class="cmk"/></g>
    <g id="ndl"><path d="M100 104 L98 100 L100 22 L102 100 Z" class="ndl"/></g>
    <circle cx="100" cy="100" r="8" class="hub"/>
    <ellipse cx="80" cy="55" rx="70" ry="38" class="glass"/>
  </svg>`;
}
/** Montre analogique : aiguilles #hh, #hm, #hs. */
function clockDial() {
  let t = '';
  for (let k = 0; k < 60; k++) { const big = k % 5 === 0, [x1, y1] = pol(k * 6, big ? 76 : 82), [x2, y2] = pol(k * 6, 87); t += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${big ? 'tk-b' : 'tk'}"/>`; }
  for (let h = 1; h <= 12; h++) { const [x, y] = pol(h * 30, 63); t += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${h}</text>`; }
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="98" fill="url(#bezG)"/><circle cx="100" cy="100" r="92" fill="url(#dialG)"/>${t}
    <g id="hh"><path d="M100 108 L96 100 L100 52 L104 100 Z" class="hand"/></g>
    <g id="hm"><path d="M100 110 L97.5 100 L100 26 L102.5 100 Z" class="hand"/></g>
    <g id="hs"><path d="M100 118 L100 20" class="sec"/></g>
    <circle cx="100" cy="100" r="6" class="hub"/>
    <ellipse cx="80" cy="55" rx="70" ry="38" class="glass"/>
  </svg>`;
}

// ---------------------------------------------------------------- débriefing
const vClass = (v) => v === 'Parfait' || v === 'Réussi' ? 'v-good' : v === 'À retravailler' ? 'v-mid' : 'v-bad';
export function renderDebrief(root, rep, scn, actions) {
  const cats = Object.entries(CATS).filter(([k]) => k !== 'info');
  const maxCat = Math.max(1, ...cats.map(([k]) => rep.by[k] || 0));
  const reached = rep.cases.filter(c => c.reached).length;
  const cpRows = rep.cps.map(c => `<tr><td>CP${c.cp}</td><td>case ${c.n}</td><td>${fmtS(c.ideal)}</td><td>${fmtS(c.actual)}</td><td class="${Math.abs(c.delta) <= 5 ? 'ok' : c.delta > 0 ? 'late' : 'early'}">${Math.round(c.delta) > 0 ? '+' : ''}${Math.round(c.delta)} s<br><small>${ecartTxt(c.delta)}</small></td><td>${Math.min(BAREME.cp_max, Math.round(Math.abs(c.delta)))}</td></tr>`).join('');
  const caseRows = rep.cases.map(c => `<tr class="${c.reached ? '' : 'miss'}"><td>${c.n}</td><td>${km(c.total)}</td><td>${c.reached ? (c.t != null ? mmss(c.t) : '—') : 'non atteinte'}</td><td>${c.errM == null ? (c.reached ? 'éteint' : '—') : `${c.errM > 0 ? '+' : ''}${c.errM} m`}</td><td>${c.partialOk == null ? '—' : c.partialOk ? '✓' : '✗'}</td><td>${c.rbSync == null ? '—' : c.rbSync ? '✓' : '✗'}</td><td>${c.announced ? (c.annDist != null ? `${c.annDist} m${c.confirmed ? ' ✓' : ''}` : '✓') : '—'}</td></tr>`).join('');
  const ev = rep.events.filter(e => e.code !== 'case' || true);
  root.innerHTML = `
  <section class="page debrief">
    <a class="back" href="#/parcours">← Parcours</a>
    <div class="deb-head">
      <div><span class="eyebrow">${esc(rep.title)} · ${rep.mode === 'crew' ? 'Équipage' : 'Solo'} · ${rep.guided ? 'Guidé' : 'Examen'}${rep.replayFrom ? ` · rejeu depuis la case ${rep.replayFrom}` : ''}</span>
      <h1>Débriefing</h1>${listenButton()}<span class="verdict ${vClass(rep.verdict)}">${icon(vClass(rep.verdict) === 'v-good' ? 'check' : 'flag')} ${esc(rep.verdict)}</span></div>
      <div class="score"><b>${rep.total}</b><span>points de pénalité</span>${rep.xp ? `<a class="xp-pill big" href="#/niveau">+${rep.xp} XP</a>` : ''}</div>
    </div>
    <div class="stats">
      <div class="stat"><span>Cases atteintes</span><b>${reached}/${rep.cases.length}</b></div>
      <div class="stat"><span>Durée</span><b>${fmtS(rep.duration)}</b></div>
      ${rep.cps.length ? `<div class="stat"><span>Contrôles</span><b>${rep.cps.length}</b></div><div class="stat"><span>Plus gros écart</span><b>${Math.round(Math.max(...rep.cps.map(c => Math.abs(c.delta))))} s</b></div>` : ''}
      <div class="stat"><span>Erreurs de navigation</span><b>${rep.events.filter(e => e.cat === 'nav' && e.pen).length}</b></div>
      <div class="stat"><span>Erreurs de manipulation</span><b>${rep.events.filter(e => e.cat === 'manip' && e.pen).length}</b></div>
    </div>
    ${remedyCard(rep)}
    <p class="note">${esc(BAREME.label)}. ${esc(BAREME.note)}</p>
    <div class="cols2">
      <div class="card"><h2>Par domaine</h2>${cats.map(([k, n]) => `<div class="bar"><span>${n}</span><i style="width:${(rep.by[k] || 0) / maxCat * 100}%"></i><b>${rep.by[k] || 0}</b></div>`).join('')}
        ${rep.announcements ? `<p class="small">Annonces : ${rep.announcements} faites, ${rep.annConfirmed} confirmées par le pilote.</p>` : ''}
      </div>
      <div class="card"><h2>${icon('replay')} Rejouer</h2>
        ${rep.drop ? `<p>Tu as décroché après la <b>case ${rep.drop}</b> : c’est le dernier repère confirmé avant la première erreur.</p><button class="btn primary" data-replay="${rep.drop}">${icon('replay')} Rejouer depuis la case ${rep.drop}</button>` : '<p>Aucun décrochage repéré.</p>'}
        <div class="row"><select id="repSel">${rep.cases.filter(c => rep.snapshots && Object.values(rep.snapshots).some(s => s.n === c.n)).map(c => `<option value="${c.n}">Case ${c.n} (${km(c.total)} km)</option>`).join('')}</select><button class="btn" id="repAny">Rejouer depuis cette case</button></div>
        <button class="btn ghost" id="again" style="margin-top:.6rem">Recommencer depuis le départ</button>
      </div>
    </div>
    ${rep.cps.length ? `<div class="card"><h2>Points de contrôle</h2><div class="tbl-wrap"><table class="tbl"><tr><th>Contrôle</th><th>Lieu</th><th>Temps idéal</th><th>Passage</th><th>Écart</th><th>Pts</th></tr>${cpRows}</table></div><p class="small">Écart = temps de passage − temps idéal. Positif : retard. Négatif : avance. Exemple : objectif 12 min, passage en 12 min 25 s → +25 s, soit 25 s de retard.</p></div>` : ''}
    <div class="card"><h2>Cases du roadbook</h2><div class="tbl-wrap"><table class="tbl"><tr><th>Case</th><th>Roadbook</th><th>Passage</th><th>Écart Terratrip</th><th>Partiel à 0</th><th>Roadbook à jour</th><th>Annonce</th></tr>${caseRows}</table></div>
      ${errChart(rep)}
    </div>
    <div class="card"><h2>Déroulé</h2><ol class="timeline">${ev.map(e => `<li class="c-${e.cat}${e.pen ? ' pen' : ''}"><time>${mmss(e.t)}</time><span class="chip">${esc(CATS[e.cat] || e.cat)}</span> ${esc(e.msg)}${e.pen ? ` <b>+${e.pen}</b>` : ''}</li>`).join('')}</ol></div>
  </section>`;
  const todo = [...new Set(rep.events.filter(e => REMEDY[e.code] && e.pen > 0).map(e => REMEDY[e.code].label))].slice(0, 2);
  say(debriefTalk(rep.verdict, rep.total === 0, todo));
  root.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => actions.replay(Number(b.dataset.replay)));
  const rs = root.querySelector('#repAny'); if (rs) rs.onclick = () => actions.replay(Number(root.querySelector('#repSel').value));
  root.querySelector('#again').onclick = () => actions.again();
  void scn;
}

/** « À retravailler » : chaque type d'erreur du parcours renvoie à l'étape de leçon qui l'entraîne. */
function remedyCard(rep) {
  const seen = new Map();
  for (const e of rep.events) {
    const r = REMEDY[e.code];
    if (!r || !(e.pen > 0 || e.cat === 'manip')) continue;
    const key = r.lesson + '|' + r.step;
    const cur = seen.get(key) || { r, n: 0, pen: 0 };
    cur.n++; cur.pen += e.pen || 0; seen.set(key, cur);
  }
  if (!seen.size) return `<div class="card remedy good"><h2>${icon('check')} Rien de particulier à retravailler</h2><p class="small">Aucune erreur de manipulation ni de navigation pénalisée. Rejoue en mode examen pour confirmer.</p></div>`;
  const rows = [...seen.values()].sort((a, b) => b.pen - a.pen || b.n - a.n);
  const lt = (id) => (LESSONS.find(l => l.id === id) || {}).title || id;
  return `<div class="card remedy"><h2>${icon('target')} À retravailler</h2>
    <p class="small">Chaque erreur renvoie à l’exercice qui l’entraîne.${(rep.toReview || []).length ? ' Les gestes concernés reviendront aussi dans ta <a href="#/seance">séance du jour</a>.' : ''}</p>
    <ul class="remedy-list">${rows.map(({ r, n, pen }) => `<li><div><b>${esc(r.label)}</b><small>${n} fois${pen ? ` · ${pen} pts` : ''} · leçon « ${esc(lt(r.lesson))} »</small></div><a class="btn small primary" href="${stepLink(r.lesson, r.step)}">${icon('play')} S’entraîner</a></li>`).join('')}</ul></div>`;
}

function errChart(rep) {
  const pts = rep.cases.filter(c => c.errM != null && c.n > 1);
  if (pts.length < 2) return '';
  const W = 560, H = 180, P = 34;
  const maxX = Math.max(...rep.cases.map(c => c.total)) || 1;
  const maxY = Math.max(60, ...pts.map(c => Math.abs(c.errM)));
  const x = (v) => P + v / maxX * (W - 2 * P), y = (v) => H / 2 - v / maxY * (H / 2 - 18);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Écart du Terratrip par case">`;
  s += `<line x1="${P}" y1="${y(0)}" x2="${W - P}" y2="${y(0)}" class="ax"/><text x="4" y="${y(0) + 4}" class="lb">0 m</text><text x="4" y="14" class="lb">+${maxY} m</text><text x="4" y="${H - 4}" class="lb">−${maxY} m</text>`;
  s += `<polyline class="ln" points="${pts.map(c => `${x(c.total).toFixed(1)},${y(c.errM).toFixed(1)}`).join(' ')}"/>`;
  for (const c of pts) s += `<circle cx="${x(c.total).toFixed(1)}" cy="${y(c.errM).toFixed(1)}" r="4"/><text x="${x(c.total).toFixed(1)}" y="${(y(c.errM) - 8).toFixed(1)}" class="pl">${c.n}</text>`;
  s += '</svg>';
  return `<h3>Écart du Terratrip à chaque case</h3>${s}<p class="small">Ligne qui monte ou descend régulièrement : <b>dérive</b> (étalonnage faux, pneus, pression), l’écart grandit avec les kilomètres → refaire l’étalonnage. Saut brusque puis ligne plate : <b>écart ponctuel</b> (détour, remise à zéro, panne) → un recalage DIS SET sur un repère confirmé suffit.</p>`;
}
