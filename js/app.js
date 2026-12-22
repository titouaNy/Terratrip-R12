// Copilote R12 : routeur et pages générales.
import { SCENARIOS, getScenario } from './scenarios.js';
import { renderBriefing, startSim } from './simview.js';
import { renderDebrief } from './arrivee.js';
import { renderLessonList, runLesson, LESSONS } from './lessons.js';
import { renderSheets } from './sheets.js';
import { store } from './storage.js';
import { PROFILES, PROBE_TYPES, MANUAL, profileWarnings } from './profiles.js';
import { FEATURES, STATUS_LABEL } from './features.js';
import { BAREME } from './sim.js';
import { gestures, pickSession, pickWeakest, readiness, level } from './mastery.js';
import { renderCar } from './car.js';
import { isMuted, setMuted, onMute } from './sound.js';
import { buildMap } from './world.js';
import { icon, ring } from './ui.js';
import { initFx, transition, enhance, moveNav, heroBanner } from './fx.js';
import { initXp, xpCard, renderLevel } from './xp.js';
import { say, resetVoice, listenButton, isVoiceOn, setVoiceOn, onVoice, voiceSupported } from './voice.js';
import { PITCH, PAGES, homeTalk } from './paroles.js';
import { photoHead } from './art.js';
import { filmHero, playFilm, playTrack } from './cine.js';
import { CLIPS } from './voix.js';
import { startCorner } from './soleil.js';
import { startVoyage } from './vol.js';
import { renderBravette, metBravette } from './bravette.js';
import { openQuestions } from './questions.js';
import { isSimple, applyDisplay, displayPanel, bindDisplayPanel, nextTextSize, textSize, TEXT_SIZES, onDisplay } from './display.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const root = document.getElementById('view');
let cleanup = null;
let pendingSim = null;
let deferredInstall = null;
let extraState = null; // avancement du téléchargement de la voix : { ok, total }

const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

const NAV = [
  ['home', '#/', 'Accueil', 'home'], ['lecons', '#/lecons', 'Leçons', 'book'], ['parcours', '#/parcours', 'Parcours', 'route'],
  ['appareil', '#/appareil', 'Mon Terratrip', 'device'], ['fiches', '#/fiches', 'Fiches', 'sheet'], ['historique', '#/historique', 'Historique', 'history'], ['aide', '#/aide', 'Aide', 'help'],
];
// Mode simple : seuls Accueil, Leçons, Parcours et Aide restent dans les menus (les autres pages restent accessibles depuis l'accueil).
const SIMPLE_NAV = ['home', 'lecons', 'parcours', 'aide'];
const navLink = ([k, h, t, ic], short, cls = '') => `<a href="${h}" data-nav="${k}"${cls ? ` class="${cls}"` : ''}${short ? ` aria-label="${t}"` : ''}>${icon(ic)}${short === 'icon' ? '' : `<span>${short === 'tab' && k === 'appareil' ? 'Terratrip' : t}</span>`}</a>`;
const advCls = (k) => SIMPLE_NAV.includes(k) ? '' : 'adv';
document.getElementById('topnav').innerHTML = NAV.map(n => navLink(n, '', advCls(n[0]))).join('');
document.getElementById('topicons').innerHTML = NAV.filter(n => n[0] === 'historique' || n[0] === 'aide').map(n => navLink(n, 'icon', 'adv')).join('');
document.getElementById('tabbar').innerHTML = NAV.slice(0, 5).map(n => navLink(n, 'tab', advCls(n[0]))).join('') + navLink(NAV[6], 'tab', 'simple-only');
function setNav(name) { document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === name)); moveNav(); }

function route() { resetVoice(); transition(() => { render(); welcome(); enhance(root); }); }
const welcomed = new Set(); // un mot d'accueil par page, une seule fois
function welcome() { const p = (location.hash || '#/').slice(2).split('/')[0], t = PAGES[p]; if (t) { say(t, { quiet: welcomed.has(p) }); welcomed.add(p); } }

function render() {
  if (cleanup) { try { cleanup(); } catch { /* */ } cleanup = null; }
  const parts = (location.hash || '#/').slice(2).split('/');
  const [page, a, b] = parts;
  document.body.classList.toggle('in-sim', page === 'sim');
  document.documentElement.classList.toggle('in-sim', page === 'sim');
  window.scrollTo(0, 0);
  switch (page) {
    case '': case undefined: setNav('home'); return home();
    case 'bravette': { setNav('home'); const P = programState(); cleanup = renderBravette(root, go, P.n || !P.next ? '#/' : P.next.href); return; }
    case 'lecons': setNav('lecons'); return renderLessonList(root);
    case 'lecon': setNav('lecons'); cleanup = runLesson(root, a, go, { start: b }); return;
    case 'seance': setNav('home'); return seance();
    case 'voiture': setNav('appareil'); return renderCar(root);
    case 'parcours': setNav('parcours'); return scenarios();
    case 'briefing': { setNav('parcours'); const s = getScenario(a); if (!s) return go('#/parcours'); return renderBriefing(root, s, (opts) => { pendingSim = { id: s.id, opts }; go('#/sim'); }); }
    case 'sim': {
      if (!pendingSim) return go('#/parcours');
      const s = getScenario(pendingSim.id);
      const h = startSim(root, s, pendingSim.opts, (runId) => { pendingSim = null; go('#/debrief/' + runId); });
      cleanup = h.cleanup; return;
    }
    case 'debrief': {
      setNav('parcours');
      const rep = store.run(a); if (!rep) return go('#/historique');
      const s = getScenario(rep.scnId);
      const P = programState();
      return renderDebrief(root, rep, s, {
        next: P.next,
        replay: (n) => go(`#/rejouer/${rep.id}/${n}`),
        again: () => { pendingSim = { id: rep.scnId, opts: { mode: rep.mode, guided: rep.guided, timeScale: store.prefs().timeScale } }; go('#/sim'); },
      });
    }
    case 'rejouer': {
      const rep = store.run(a); if (!rep || !rep.snapshots) return go('#/historique');
      const snap = Object.values(rep.snapshots).find(x => x.n === Number(b));
      if (!snap) return go('#/debrief/' + a);
      pendingSim = { id: rep.scnId, opts: { mode: rep.mode, guided: rep.guided, timeScale: store.prefs().timeScale, restore: snap } };
      return go('#/sim');
    }
    case 'appareil': setNav('appareil'); return device();
    case 'fiches': setNav('fiches'); return renderSheets(root);
    case 'historique': setNav('historique'); return history();
    case 'aide': setNav('aide'); return help();
    case 'niveau': setNav('home'); return renderLevel(root);
    default: return go('#/');
  }
}

// ---------------------------------------------------------------- accueil
// Programme conseillé : leçons et parcours alternés, du plus simple au plus complet.
const PROGRAM = [
  ['lecon', 'prise-en-main'], ['lecon', 'total-partiel'], ['parcours', 'premiers-km'],
  ['lecon', 'etalonnage-auto'], ['parcours', 'etalonnage'], ['lecon', 'recalage'],
  ['parcours', 'erreur-piste'], ['lecon', 'regularite'], ['parcours', 'etape-complete'],
];
function programState() {
  const done = store.lessons();
  const h = store.history();
  const items = PROGRAM.map(([k, id]) => {
    if (k === 'lecon') { const l = LESSONS.find(x => x.id === id); return { k, id, title: l.title, dur: l.dur, href: `#/lecon/${id}`, done: !!done[id] }; }
    const sc = getScenario(id);
    return { k, id, title: sc.title, dur: sc.duration, href: `#/briefing/${id}`, done: h.some(r => r.scnId === id && r.verdict !== 'Exercice non terminé') };
  });
  const next = items.find(x => !x.done) || null;
  return { items, next, n: items.filter(x => x.done).length };
}

function home() {
  if (isSimple()) return simpleHome();
  const s = store.setup();
  const p = PROFILES['303P'];
  const h = store.history();
  const done = store.lessons();
  const nDone = LESSONS.filter(l => done[l.id]).length;
  const P = programState();
  const cta = P.next
    ? `<a class="btn primary big" href="${P.next.href}">${icon('play')} ${P.n ? 'Continuer' : 'Commencer'} : ${esc(P.next.title)}</a>`
    : `<a class="btn primary big" href="#/briefing/etape-complete">${icon('replay')} Rejouer l’étape complète</a>`;
  root.innerHTML = `
  <section class="page home">
    <section class="hero-img" aria-labelledby="heroT">
      <h1 id="heroT" class="sr-only">Copilote R12 · Old Pistons Racing · Bab el Raid</h1>
      <p class="sr-only">Apprends à utiliser le Terratrip 303 PLUS et le roadbook : étalonner, suivre les cases, tenir la moyenne, te recaler après une erreur.</p>
      <div class="hi-stage">
        <img src="img/banniere.webp" width="1916" height="821" alt="La Renault 12 break jaune et rouge n° 134 de l’équipage Old Pistons Racing, dans les dunes au coucher du soleil" decoding="async">
        <i class="hi-sun" aria-hidden="true"></i>
        <i class="hi-stars" aria-hidden="true">${Array.from({ length: 16 }, (_, k) => `<b style="--x:${(38 + (k * 37) % 58).toFixed(1)}%;--y:${(3 + (k * 13) % 24).toFixed(1)}%;--d:${(k * 0.37 % 3).toFixed(2)}s"></b>`).join('')}</i>
        <i class="hi-road" aria-hidden="true"><b></b><b></b><b></b></i>
        <canvas class="hi-dust" aria-hidden="true"></canvas>
        <i class="hi-lamp l1" aria-hidden="true"></i><i class="hi-lamp l2" aria-hidden="true"></i>
        <a class="hi-btn hi-go" href="${P.next ? P.next.href : '#/briefing/etape-complete'}" aria-label="${P.next ? `${P.n ? 'Continuer' : 'Commencer'} la formation : ${esc(P.next.title)}` : 'Rejouer l’étape complète'}"><i></i></a>
        <a class="hi-btn hi-lessons" href="#/lecons" aria-label="Voir les leçons"></a>
      </div>
      <div class="hero-mob" aria-hidden="true">
        <span class="eyebrow">Old Pistons Racing · Bab el Raid</span>
        <p class="hm-t">Copilote <em>R12</em></p>
        <p class="hm-l">Le Terratrip 303 PLUS et le roadbook : étalonner, suivre les cases, tenir la moyenne, te recaler après une erreur.</p>
        <div class="hm-cta">${cta}<a class="btn ghost" href="#/lecons" tabindex="-1">${icon('book')} Leçons</a></div>
      </div>
    </section>

    <div class="card program">
      <div class="program-head">
        <div><h2>Ton programme</h2><p class="small">${P.next ? `Prochaine étape : <b>${esc(P.next.title)}</b> (${esc(P.next.dur)}).` : 'Programme terminé : rejoue en mode examen pour t’entraîner.'}</p></div>
        ${ring(P.n / P.items.length, `${P.n}/${P.items.length}`, 60)}
      </div>
      <ol class="path">${P.items.map((it, i) => `<li class="${it.done ? 'done' : it === P.next ? 'next' : ''}"><a href="${it.href}">
        <span class="p-n"><span class="dot">${it.done ? icon('check') : i + 1}</span>${it.k === 'lecon' ? 'Leçon' : 'Parcours'}</span>
        <b>${esc(it.title)}</b><span class="kind">${icon(it.k === 'lecon' ? 'clock' : 'route')} ${esc(it.dur)}</span></a></li>`).join('')}</ol>
    </div>

    ${xpCard()}

    ${trainCards()}

    <h2 class="section-t">${icon('compass')} Tout l’atelier</h2>
    <div class="grid">
      <a class="card nav-card" href="#/lecons"><span class="tile-ic">${icon('book')}</span><h2>Leçons</h2><p>${LESSONS.length} mini-leçons de 3 à 8 min · ${nDone} terminée${nDone > 1 ? 's' : ''}.</p></a>
      <a class="card nav-card" href="#/parcours"><span class="tile-ic amber">${icon('route')}</span><h2>Parcours</h2><p>${SCENARIOS.length} mises en situation, solo ou équipage, guidé ou examen.</p></a>
      <a class="card nav-card" href="#/appareil"><span class="tile-ic blue">${icon('device')}</span><h2>Mon Terratrip</h2><p>Identification, accessoires, sonde et fonctions confirmées.</p></a>
      <a class="card nav-card" href="#/fiches"><span class="tile-ic cream">${icon('sheet')}</span><h2>Fiches</h2><p>Les touches, les gestes, les pannes et le départ, à imprimer.</p></a>
      <a class="card nav-card" href="#/historique"><span class="tile-ic green">${icon('history')}</span><h2>Historique</h2><p>${h.length} exercice${h.length > 1 ? 's' : ''} enregistré${h.length > 1 ? 's' : ''} sur cet appareil, sans compte.</p></a>
      <a class="card nav-card" href="#/voiture"><span class="tile-ic">${icon('wrench')}</span><h2>Sur la R12</h2><p>Les contrôles à faire sur la vraie voiture et le calcul du numéro d’étalonnage.</p></a>
      <a class="card nav-card" href="#/aide"><span class="tile-ic cream">${icon('help')}</span><h2>Aide</h2><p>Lancer l’app, l’installer, l’utiliser hors connexion.</p></a>
    </div>
    ${deferredInstall ? `<div class="row" style="margin-top:1rem"><button class="btn primary" id="install">${icon('download')} Installer l’application</button></div>` : ''}
    <div style="margin-top:1.5rem">${displayPanel()}</div>
    <p class="note" style="margin-top:1.5rem">Outil d’entraînement à l’arrêt. Utiliser un téléphone, un GPS ou un autre équipement pendant le raid dépend du règlement de ton édition. ${esc(BAREME.label)}.</p>
  </section>`;
  const talk = homeTalk(P.n, P.next ? P.items.indexOf(P.next) : -1, P.items.length, P.next);
  say(talk, { quiet: talk === greeted }); greeted = talk;
  heroBanner(root);
  bindDisplayPanel(root, home);
  const ib = root.querySelector('#install'); if (ib) ib.onclick = async () => { deferredInstall.prompt(); deferredInstall = null; ib.remove(); };
}

// ---------------------------------------------------------------- accueil simple
// Une seule chose à faire à la fois : la prochaine étape, en grand. Le reste vient après.
const KIND = { lecon: ['Leçon', 'book'], parcours: ['Sur la piste', 'route'] };
const ACTS = [ // [photo, moment, titre, première étape, fin] : le programme se lit comme une journée de raid
  ['matin', 'Le matin', 'Prendre la piste', 0, 3],
  ['oasis', 'L’après-midi', 'Garder le cap', 3, 7],
  ['bivouac', 'Le soir', 'Tenir jusqu’au bout', 7, 9],
];
let greeted = ''; // l'accueil n'est lu qu'une fois tant que rien n'a changé
function simpleHome() {
  const s = store.setup();
  const P = programState();
  const total = P.items.length;
  const name = String(s.copilot || '').trim().split(/\s+/)[0];
  const next = P.next;
  const idx = next ? P.items.indexOf(next) : -1;
  const due = sessionPlan().due;
  const hello = `Bonjour${name ? ' ' + name : ''}`;
  const talk = homeTalk(P.n, idx, total, next);
  const goHref = next ? next.href : '#/briefing/etape-complete';
  root.innerHTML = `
  <section class="sh">
    ${filmHero('Copilote', `
      <h1 class="sh-hello">${esc(hello)}</h1>
      <p class="sh-step">${next ? `Étape ${idx + 1} sur ${total}<span>${KIND[next.k][0]}, ${esc(next.dur)}</span>` : 'Programme terminé'}</p>
      <h2 id="shNextT">${next ? esc(next.title) : `Bravo, les ${total} étapes sont faites`}</h2>
      <p class="sh-pitch">${next ? esc(PITCH[next.id] || '') : 'Pour garder la main, refais l’étape complète de temps en temps, ou une révision rapide.'}</p>
      <div class="sh-go">
        <a class="btn primary sh-btn" href="${goHref}">${icon(next ? 'play' : 'replay')} ${next ? (P.n ? 'Continuer' : 'Commencer') : 'Refaire l’étape complète'}</a>
        ${listenButton()}
      </div>`)}

    ${due.length ? `<a class="sh-rev" href="#/seance"><span class="sh-rev-ic">${icon('replay')}</span><span><b>Révision rapide</b><small>${due.length} geste${due.length > 1 ? 's' : ''} à revoir pour ne pas les oublier, 5 min</small></span>${icon('arrow')}</a>` : ''}

    <div class="jour">
      ${ACTS.map(([img, when, title, a, b]) => `<section class="jr jr-${img}" aria-labelledby="jr-${img}">
        <img src="img/${img}.webp" alt="" loading="lazy" decoding="async">
        <div class="jr-in">
          <h2 id="jr-${img}"><small>${when}</small>${title}</h2>
          <ol start="${a + 1}">${P.items.slice(a, b).map(it => `<li class="${it.done ? 'done' : it === next ? 'now' : 'later'}"><a href="${it.href}"${it === next ? ' aria-current="step"' : ''}><i class="jr-n" aria-hidden="true">${it.done ? icon('check') : ''}</i><b>${esc(it.title)}</b><small>${KIND[it.k][0]}, ${esc(it.dur)}${it.done ? ', fait' : ''}</small></a></li>`).join('')}</ol>
        </div></section>`).join('')}
      <svg class="jr-piste" aria-hidden="true"><path class="jp-b"/><path class="jp-d" pathLength="1"/></svg>
    </div>

    <h2 class="sh-t sh-more">Au garage</h2>
    <div class="sh-in">
      <div class="sh-tools">
        <a class="sh-tool" href="#/fiches">${icon('sheet')}<span><b>Fiches à imprimer</b><small>Pour le garage et la voiture</small></span></a>
        <a class="sh-tool" href="#/voiture">${icon('wrench')}<span><b>Sur la vraie R12</b><small>Les contrôles à faire au garage</small></span></a>
        <a class="sh-tool" href="#/appareil">${icon('device')}<span><b>Mon Terratrip</b><small>Réglages et noms de l’équipage</small></span></a>
        <a class="sh-tool" href="#/historique">${icon('history')}<span><b>Mes résultats</b><small>Les exercices déjà faits</small></span></a>
        <a class="sh-tool" href="#/niveau">${icon('sparkle')}<span><b>Mon niveau</b><small>Les points gagnés en s’entraînant</small></span></a>
        <a class="sh-tool" href="#/aide">${icon('help')}<span><b>Voix et affichage</b><small>La voix, la taille du texte, les menus</small></span></a>
      </div>
      ${deferredInstall ? `<div class="row" style="margin-top:1rem"><button class="btn primary" id="install">${icon('download')} Installer l’application</button></div>` : ''}
      <p class="note">Outil d’entraînement, à utiliser à l’arrêt, jamais en roulant.</p>
    </div>
  </section>`;
  if (talk !== greeted) { greeted = talk; say(talk); } else say(talk, { quiet: true });
  playFilm(root); playTrack(root);
  const ib = root.querySelector('#install'); if (ib) ib.onclick = async () => { deferredInstall.prompt(); deferredInstall = null; ib.remove(); };
}

// ---------------------------------------------------------------- séance du jour et « Prêt pour le départ »
function sessionPlan() {
  const m = store.mastery(), list = gestures();
  const due = pickSession(m, list, store.lessons());
  return { m, list, due, free: due.length ? null : pickWeakest(m, list.filter(x => m[x.g] || store.lessons()[x.lesson.id])) };
}
function trainCards() {
  const { m, list, due, free } = sessionPlan();
  const R = readiness();
  const pct = Math.round(R.score * 100);
  const solid = list.filter(x => level(m[x.g]) >= 1).length;
  const sess = due.length
    ? `<p class="big-n">${due.length}<small> geste${due.length > 1 ? 's' : ''} à revoir</small></p><p class="small">Révisions espacées : ce que tu as appris revient juste avant que tu l’oublies. 5 minutes, sans aide.</p><a class="btn primary" href="#/seance">${icon('play')} Commencer la séance</a>`
    : free && free.length ? `<p class="big-n">✓<small> rien à revoir aujourd’hui</small></p><p class="small">Tu peux t’entraîner librement sur tes gestes les moins sûrs.</p><a class="btn ghost" href="#/seance">${icon('target')} Entraînement libre</a>`
      : '<p class="small">Termine une première leçon : ses gestes viendront alimenter ta séance du jour.</p><a class="btn ghost" href="#/lecons">Voir les leçons</a>';
  return `<div class="cols2 train">
    <div class="card sess-card"><h2>${icon('stopwatch')} Séance du jour</h2>${sess}<p class="small">${solid}/${list.length} gestes solides (révisés à une semaine).</p></div>
    <div class="card ready-card"><div class="ready-head"><div><h2>${icon('flag')} Prêt pour le départ&nbsp;?</h2><p class="small">${pct >= 90 ? 'L’équipage n° 134 est prêt. Garde le rythme des séances jusqu’au départ.' : 'Ce qu’il reste pour arriver prêt au Bab el Raid :'}</p></div>${ring(R.score, pct + '%', 72)}</div>
      <ul class="ready-list">${R.parts.map(p => `<li><a href="${p.href}"><span>${esc(p.k)}</span><i class="progress"><i style="width:${Math.round(p.v * 100)}%"></i></i><b>${Math.round(p.v * 100)} %</b></a></li>`).join('')}</ul></div>
  </div>`;
}
function seance() {
  const { due, free } = sessionPlan();
  const items = due.length ? due : free || [];
  if (!items.length) { location.hash = '#/lecons'; return; }
  cleanup = runLesson(root, null, go, { practice: { title: due.length ? 'Séance du jour' : 'Entraînement libre', free: !due.length, items } });
}

// ---------------------------------------------------------------- parcours
const mapCache = {};
/** Carte d'un parcours : courbes de niveau, toutes les pistes, et la route du roadbook avec ses cases numérotées. */
function routeMap(scn) {
  if (mapCache[scn.id]) return mapCache[scn.id];
  const m = buildMap(scn.map);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const e of m.edges) for (const [x, y] of e.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const W = 600, H = 400, pad = 56;
  const k = Math.min((W - 2 * pad) / Math.max(1, x1 - x0), (H - 2 * pad) / Math.max(1, y1 - y0));
  const ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2;
  const X = (x) => (ox + (x - x0) * k).toFixed(1), Y = (y) => (oy + (y1 - y) * k).toFixed(1);
  const d = (e) => 'M' + e.pts.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L');
  const all = m.edges.map(d).join(''), main = m.route.edges.map(i => d(m.edges[i])).join('');
  // relief : trois collines dessinées à partir du nom du parcours, toujours les mêmes
  let seed = [...scn.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const rnd = () => (seed = (seed * 137 + 29) % 9973) / 9973;
  const hills = [[.12, .2], [.86, .3], [.5, .95]].map(([hx, hy]) => {
    const cx = W * hx + rnd() * 60 - 30, cy = H * hy + rnd() * 40 - 20, p1 = rnd() * 6, p2 = rnd() * 6;
    return Array.from({ length: 7 }, (_, r) => {
      const R = 24 + r * 27, pts = Array.from({ length: 40 }, (_, a) => { const t = a / 40 * 2 * Math.PI, q = R * (1 + .16 * Math.sin(2 * t + p1) + .09 * Math.sin(3 * t + p2 + r * .2)); return `${(cx + q * 1.35 * Math.cos(t)).toFixed(0)} ${(cy + q * Math.sin(t)).toFixed(0)}`; });
      return 'M' + pts.join('L') + 'Z';
    }).join('');
  }).join('');
  const nodes = m.route.nodes.filter(id => !m.nodes.get(id).nocase), last = nodes.length - 1;
  const cases = nodes.map((id, i) => { const n = m.nodes.get(id), x = X(n.x), y = Y(n.y); return i === last ? `<g class="mp-end" transform="translate(${x} ${y})"><circle r="6"/><path d="M0 0V-34"/><path class="mp-flag" d="M0 -34H26L19 -26L26 -18H0Z"/></g>` : `<g class="mp-c${i ? '' : ' mp-start'}" transform="translate(${x} ${y})"><circle r="${i ? 11 : 13}"/><text y="5">${i + 1}</text></g>`; }).join('');
  return (mapCache[scn.id] = { n: nodes.length, km: (m.route.edges.reduce((a, i) => a + m.edges[i].len, 0) / 1000).toFixed(1).replace('.', ','), svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="mp-h" d="${hills}"/><path class="mp-o" d="${all}"/><path class="mp-r" d="${main}"/><path class="mp-g" pathLength="1" d="${main}"/>${cases}</svg>` });
}
const LIGHT = { 'premiers-km': 'matin', etalonnage: 'midi', 'erreur-piste': 'soir', 'etape-complete': 'nuit' }; // la lumière de la carte, de la plus facile à la plus longue

function scenarios() {
  const h = store.history();
  root.innerHTML = `<section class="page">${photoHead('oasis', 'Parcours', 'Prends la piste avec le roadbook et le Terratrip. Rejoue chaque parcours autant que tu veux.')}
  <div class="cartes">${SCENARIOS.map(s => {
    const runs = h.filter(r => r.scnId === s.id && !r.replayFrom && r.verdict !== 'Exercice non terminé');
    const best = runs.sort((a, b) => a.total - b.total)[0], m = routeMap(s);
    return `<a class="carte" data-light="${LIGHT[s.id] || 'midi'}" href="#/briefing/${s.id}"><div class="mp">${m.svg}</div>
      <div class="carte-t"><h2>${esc(s.title)}</h2><p class="carte-m">${esc(s.level)}, ${m.km} km, ${m.n} cases, ${esc(s.duration)}</p><p>${esc(s.summary)}</p>
        <span class="carte-go">${best ? 'Rejouer' : 'Préparer le départ'} ${icon('arrow')}</span>${best ? `<span class="carte-b">Meilleur résultat : ${esc(best.verdict.toLowerCase())}, ${best.total} point${best.total > 1 ? 's' : ''}</span>` : ''}</div></a>`;
  }).join('')}</div></section>`;
}

// ---------------------------------------------------------------- historique
const vClass = (v) => v === 'Parfait' || v === 'Réussi' ? 'v-good' : v === 'À retravailler' ? 'v-mid' : 'v-bad';
function history() {
  const h = store.history();
  const L = store.lessons();
  root.innerHTML = `<section class="page"><div class="page-head"><div><span class="eyebrow">Sur cet appareil</span><h1>Historique</h1><p class="lead">Tout reste dans ce navigateur : aucun compte, rien n’est envoyé.</p></div></div>
    ${h.length ? `<div class="hist-list">${h.map(r => `<a class="card hist-item" href="#/debrief/${r.id}">
        <span class="tile-ic ${r.verdict === 'Parfait' || r.verdict === 'Réussi' ? 'green' : 'amber'}">${icon(r.verdict === 'Exercice non terminé' ? 'flag' : 'route')}</span>
        <div><h3>${esc(r.title)}${r.replayFrom ? ` <small class="small">· rejeu case ${r.replayFrom}</small>` : ''}</h3>
        <p>${new Date(r.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} · ${r.mode === 'crew' ? 'Équipage' : 'Solo'} · ${r.guided ? 'guidé' : 'examen'} · <span class="verdict ${vClass(r.verdict)}" style="font-size:.72rem;padding:.1rem .5rem">${esc(r.verdict)}</span></p></div>
        <div class="pts">${r.total}<small>points</small></div></a>`).join('')}</div>
    <div class="row" style="margin-top:1rem"><button class="btn ghost" id="clr">Effacer l’historique</button></div>`
    : `<div class="card empty"><span class="tile-ic amber">${icon('route')}</span><h2>Aucun exercice pour l’instant</h2><p class="small">Tes parcours terminés apparaîtront ici, avec leur débriefing.</p><a class="btn primary" href="#/briefing/premiers-km">${icon('play')} Premier parcours</a></div>`}
    <h2 class="section-t">${icon('book')} Leçons terminées <span class="count">${LESSONS.filter(l => L[l.id]).length}/${LESSONS.length}</span></h2>
    <ul class="lesson-checks">${LESSONS.map(l => `<li class="${L[l.id] ? 'on' : ''}">${icon(L[l.id] ? 'check' : 'clock')} <a href="#/lecon/${l.id}">${esc(l.title)}</a></li>`).join('')}</ul></section>`;
  const c = root.querySelector('#clr'); if (c) c.onclick = () => { if (confirm('Effacer tout l’historique des exercices ? Cette action est définitive.')) { store.clearHistory(); history(); } };
}

// ---------------------------------------------------------------- mon terratrip
function device() {
  const s = store.setup();
  const p = PROFILES['303P'];
  const sel = (name, opts, val) => `<select name="${name}">${Object.entries(opts).map(([k, t]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const warns = profileWarnings(s);
  root.innerHTML = `
  <section class="page device-page">
    <div class="page-head"><div><span class="eyebrow">Identification et réglages</span><h1>Mon Terratrip</h1></div></div>
    <div class="cols2">
      <div class="card"><h2>Identification</h2>
        <table class="tbl kv"><tr><th>Modèle</th><td><b>${esc(p.name)}</b> <span class="badge green">${esc(p.status)}</span></td></tr>
        <tr><th>Preuve</th><td>Ta photo de l’appareil monté : façade « Terratrip 303 plus – RALLY COMPUTER ». ${esc(p.note)}</td></tr>
        <tr><th>Référence</th><td>${esc(MANUAL.title)}, versions anglaise et française. Ce document n’a pas de paragraphes numérotés : le tableau ci-dessous cite ses rubriques.</td></tr>
        <tr><th>Sur la voiture</th><td><a href="#/voiture">Contrôles à faire sur la R12</a> : interrupteur, essai d’affichage, C1 / C2, base de 1 km.</td></tr>
        <tr><th>Sources</th><td><a href="${MANUAL.url}" target="_blank" rel="noopener">terratrip.com, page manuels</a> (rubrique des modèles arrêtés, « Discontinued »)</td></tr></table>
        <h3>Ce qui change par rapport au GeoTrip</h3>
        <ul><li>Pas de touche marche/arrêt : on allume avec un <b>interrupteur</b>. Le mode d’emploi le place sur le boîtier, en haut à droite ; sur ta voiture, il peut être caché par le panneau d’encastrement ou remplacé par un interrupteur ajouté au tableau de bord.</li><li><b>Pas de menu</b> : chaque fonction a sa touche (CAL, CAL SET, TIME SET…).</li><li><b>Deux afficheurs</b> : en haut le total (ou l’heure, le chrono…), en bas le partiel.</li><li>Appuis longs de <b>3 s</b>. Pas de correction fine ▲▼, pas d’AVS, pas de GPS.</li></ul>
        ${warns.length ? `<div class="warn-box"><b>À vérifier sur ta voiture :</b><ul>${warns.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : '<p class="ok-t">Profil complet.</p>'}
      </div>
      <form class="card" id="f"><h2>Ma configuration</h2>
        <p class="small">Enregistré automatiquement sur cet appareil.</p>
        <div class="form2">
          <label>Sonde 1 ${sel('probe1', PROBE_TYPES, s.probe1)}</label>
          <label>Sonde 2 ${sel('probe2', PROBE_TYPES, s.probe2)}</label>
          <label class="wide">Télécommande ${sel('rzu', { inconnu: 'Je ne sais pas', none: 'Aucune', T008: 'T008 au pied (partiel à zéro)', T010: 'T010 à main (total / partiel à zéro)' }, s.rzu)}</label>
          <label>C1 (imp./km, touche CAL) <input name="cal1" value="${esc(s.cal1)}" inputmode="numeric" maxlength="4"></label>
          <label>C2 (imp./km) <input name="cal2" value="${esc(s.cal2)}" inputmode="numeric" maxlength="4"></label>
          <label>Pneus <input name="tyres" value="${esc(s.tyres)}"></label>
          <label>Pression AV/AR <input name="pressure" value="${esc(s.pressure)}"></label>
          <label>Pilote <input name="pilot" value="${esc(s.pilot)}"></label>
          <label>Copilote <input name="copilot" value="${esc(s.copilot)}"></label>
          <label>Édition du raid <input name="edition" value="${esc(s.edition)}" placeholder="ex. 2027"></label>
          <label class="wide">Départ du chrono selon les consignes <input name="swStart" value="${esc(s.swStart)}" placeholder="ex. au panneau départ, au TOP du commissaire"></label>
          <label class="wide">Outils de secours autorisés (règlement) <input name="allowedTools" value="${esc(s.allowedTools)}" placeholder="à compléter quand le règlement est connu"></label>
        </div>
        <p class="small">« Je ne sais pas » : la sonde est simulée sur l’entrée 1, la télécommande comme absente.</p>
      </form>
    </div>
    <div class="card"><h2>Fonctions du 303 PLUS</h2>
      <p class="small">D’après le ${esc(MANUAL.short)}. « Hypothèse de simulation » : le mode d’emploi ne donne pas ce détail ; le simulateur fait un choix, indiqué ici.</p>
      <div class="tbl-wrap"><table class="tbl feat"><tr><th>Fonction</th><th>Manipulation</th><th>Rubrique</th><th>Statut</th></tr>${FEATURES.map(f => `<tr class="st-${f[3]}"><td>${esc(f[0])}</td><td>${esc(f[1])}</td><td>${esc(f[2])}</td><td>${esc(STATUS_LABEL[f[3]])}</td></tr>`).join('')}</table></div>
    </div>
  </section>`;
  const f = root.querySelector('#f');
  const save = () => store.saveSetup(Object.assign(store.setup(), Object.fromEntries(new FormData(f).entries())));
  f.addEventListener('change', () => { save(); device(); });
  f.addEventListener('input', (e) => { if (e.target.tagName === 'INPUT') save(); });
}

// ---------------------------------------------------------------- aide
function help() {
  root.innerHTML = `<section class="page help">${photoHead('capot', 'Aide')}
  <div class="card how"><h2>Comment ça marche&nbsp;?</h2>
    <ol class="how-list">
      <li><span class="how-n" aria-hidden="true">1</span><div><b>Ouvre l’accueil</b><p>La prochaine étape est écrite en grand. Appuie sur « Commencer » ou « Continuer ».</p></div></li>
      <li><span class="how-n" aria-hidden="true">2</span><div><b>Suis les consignes</b><p>La voix lit chaque consigne. Le bouton « Écouter » la répète, et « Voix » en haut de l’écran la coupe. Tu peux revenir en arrière à tout moment.</p></div></li>
      <li><span class="how-n" aria-hidden="true">3</span><div><b>Entraîne-toi sur la piste</b><p>Les exercices « Sur la piste » te font rouler avec le roadbook. En mode guidé, une flèche et la voix te disent quoi faire, au bon moment.</p></div></li>
    </ol>
    <p>Une question ? Touche le petit soleil en haut de l’écran : Bravette te répond, même sans réseau.</p>
    <p><a class="btn ghost" href="#/bravette">${icon('voice')} Revoir la présentation de Bravette</a></p>
    <p class="small">Rien n’est envoyé sur Internet : ta progression reste sur cet appareil.</p>
  </div>
  ${displayPanel()}
  <details class="card help-tech"${isSimple() ? '' : ' open'}><summary>Installer l’application et la lancer sur le PC</summary>
  <h2>Lancer l’application</h2><ol><li>Sur le PC : double-clic sur <code>Lancer Copilote R12.cmd</code> (ou <code>npm start</code>). Le navigateur s’ouvre sur <code>http://localhost:8303</code>.</li><li>Au premier chargement, tout est mis en cache : ensuite l’app marche <b>sans connexion</b>.</li><li>Pour l’installer : bouton « Installer » du navigateur (Chrome, Edge) ou menu ⋮ → « Installer l’application ».</li></ol>
  <h3>Sur Android</h3><p>Un téléphone ne peut installer l’app que si elle est servie en <b>https</b>. Le plus simple : héberger le dossier sur un hébergement statique gratuit (GitHub Pages, Netlify…), l’ouvrir une fois dans Chrome, puis « Ajouter à l’écran d’accueil ». Les instructions détaillées sont dans <code>LISEZMOI.md</code>.</p></details>
  <div class="card"><h2>Hors connexion et progression</h2><p>Les parcours, les leçons, l’historique et ton profil sont enregistrés dans le navigateur de l’appareil (stockage local, sans compte). Vider les données du site efface la progression.</p><p>État : <b id="sw">vérification…</b></p></div>
  <div class="card"><h2>Ce qu’est et n’est pas cette application</h2><ul><li>Un simulateur d’entraînement, à utiliser à l’arrêt. Ce n’est pas un outil de navigation en course.</li><li>Le comportement de l’appareil suit le mode d’emploi officiel du Terratrip 303 PLUS. Les détails absents du mode d’emploi sont listés comme hypothèses dans « Mon Terratrip ».</li><li>Le barème est un barème d’entraînement : le règlement de ton édition du Bab el Raid n’était pas accessible. Ajoute ses consignes dans « Mon Terratrip » et sur la fiche « Avant le départ ».</li></ul></div>
  </section>`;
  bindDisplayPanel(root, help);
  const el = root.querySelector('#sw');
  if (!('serviceWorker' in navigator)) el.textContent = 'navigateur sans service worker (pas de mode hors connexion)';
  else navigator.serviceWorker.getRegistration().then(r => {
    if (!r || !r.active) { el.textContent = 'mise en cache en cours (recharge la page)'; return; }
    const x = extraState;
    el.textContent = 'prête hors connexion ✓' + (!x ? '' : x.ok >= x.total ? ' · voix complète' : ` · voix : ${x.ok} phrases sur ${x.total}, la suite se télécharge quand tu as du réseau`);
  });
}

// ---------------------------------------------------------------- démarrage
window.addEventListener('hashchange', route);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if ((location.hash || '#/') === '#/') home(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* pas de mode hors connexion */ });
  // Complète en arrière-plan les phrases de la voix pas encore en cache (voir sw.js).
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'voice') extraState = e.data; });
  // Lors d’une mise à jour, ready peut encore désigner l’ancien service worker.
  let filling = null;
  const fill = worker => {
    if (!worker || worker === filling) return;
    filling = worker;
    extraState = null;
    worker.postMessage({ type: 'fill', urls: [...CLIPS].map(id => `./voix/${id}.mp3`) });
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => fill(navigator.serviceWorker.controller));
  navigator.serviceWorker.ready.then(r => fill(navigator.serviceWorker.controller || r.active));
}
applyDisplay();
initFx();
initXp(LESSONS, SCENARIOS);
// bouton « taille du texte » de la barre du haut
const tsBtn = document.getElementById('tsBtn');
const paintTs = () => { const t = TEXT_SIZES[textSize() - 1]; tsBtn.innerHTML = `<span aria-hidden="true">A<small>A</small></span>`; tsBtn.title = `Taille du texte : ${t.label.toLowerCase()}. Clique pour changer.`; tsBtn.setAttribute('aria-label', tsBtn.title); tsBtn.dataset.ts = t.n; };
paintTs(); tsBtn.onclick = () => nextTextSize();
// bouton « voix » de la barre du haut
const vxBtn = document.getElementById('vxBtn');
const paintVx = () => { const v = isVoiceOn(); vxBtn.hidden = !voiceSupported(); vxBtn.innerHTML = `${icon(v ? 'voice' : 'novoice')}<span>Voix</span>`; vxBtn.setAttribute('aria-pressed', v); vxBtn.title = v ? 'La voix te guide : clique pour la couper' : 'Voix coupée : clique pour l’activer'; vxBtn.setAttribute('aria-label', vxBtn.title); };
paintVx(); onVoice(paintVx);
vxBtn.onclick = () => { const v = !isVoiceOn(); setVoiceOn(v); if (v) say('Voix activée. Je te guide.', { keep: true }); };
onDisplay(() => { paintTs(); moveNav(true); });
// bouton son de la barre du haut
const sndBtn = document.getElementById('sndBtn');
const paintSnd = (m) => { sndBtn.innerHTML = icon(m ? 'mute' : 'sound'); sndBtn.title = m ? 'Son coupé : clique pour l’activer' : 'Son activé : clique pour le couper'; sndBtn.setAttribute('aria-label', sndBtn.title); sndBtn.classList.toggle('off', m); };
paintSnd(isMuted()); onMute(paintSnd); sndBtn.onclick = () => setMuted(!isMuted());
const net = () => document.body.classList.toggle('offline', !navigator.onLine);
window.addEventListener('online', net); window.addEventListener('offline', net); net();
// Bravette : sa place dans la barre, ses voyages vers ce qu'elle montre, et ses questions quand on la touche
let voyage = null;
const askHer = (from) => openQuestions(from, voyage && voyage.leaveNow());
const place = startCorner(askHer);
voyage = startVoyage(place.el, place.home, askHer);
// première ouverture : Bravette se présente
if (!metBravette() && (location.hash || '#/') === '#/') window.history.replaceState(null, '', '#/bravette');
route();
