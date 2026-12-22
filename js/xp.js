// Expérience (XP) et niveaux. Chaque exercice réussi rapporte des points, une seule fois par exercice
// (sauf la séance du jour et les parcours, qui se refont). Les niveaux reprennent les rôles d'un raid.
// Les fonctions pures (levelOf, grant, runAward, seed) sont testées ; le reste touche au stockage et à l'écran.
import { store } from './storage.js';
import { photoHead } from './art.js';

export const PTS = {
  task: 20, clean: 10, quiz: 10, quizRetry: 4, drill: 30, demo: 5, lesson: 50,
  gesture: 10, gestureFree: 5, session: 20, day: 10, runRepeat: 15,
};
// parcours : premier « Parfait », « Réussi » ou « À retravailler » de chaque parcours (moitié en mode guidé)
export const RUN_PTS = { Parfait: 150, 'Réussi': 100, 'À retravailler': 40 };

// [XP minimum, nom du niveau, ce qu'il veut dire]
export const RANKS = [
  [0, 'Spectateur', 'Tu découvres le Terratrip.'],
  [100, 'Bénévole au CP', 'Tu sais allumer et lire les deux distances.'],
  [250, 'Lecteur de cases', 'Total, partiel, cases : tu suis le roadbook.'],
  [450, 'Copilote débutant', 'Tu étalonnes et tu recales sans paniquer.'],
  [700, 'Copilote', 'Les touches n’ont plus de secret pour toi.'],
  [1000, 'Copilote confirmé', 'Tu tiens une moyenne et tu lis ton écart.'],
  [1350, 'Navigateur', 'Tu réussis les parcours en mode examen.'],
  [1750, 'Navigateur expert', 'Pannes, erreurs de piste : tu gères.'],
  [2200, 'Maître du roadbook', 'Prêt pour les spéciales du Bab el Raid.'],
  [3000, 'Légende du Bab el Raid', 'L’équipage n° 134 peut partir tranquille.'],
];

/** Niveau atteint pour un total d'XP (fonction pure). */
export function levelOf(total) {
  let n = 0;
  while (n + 1 < RANKS.length && total >= RANKS[n + 1][0]) n++;
  const floor = RANKS[n][0];
  const next = n + 1 < RANKS.length ? RANKS[n + 1][0] : null;
  return {
    n: n + 1, name: RANKS[n][1], desc: RANKS[n][2], floor, next,
    nextName: next != null ? RANKS[n + 1][1] : null,
    pct: next == null ? 1 : (total - floor) / (next - floor),
    toNext: next == null ? 0 : next - total,
  };
}

const EMPTY = () => ({ total: 0, keys: {}, streak: 0, best: 0, lastDay: null, log: [] });
const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * Ajoute des points (fonction pure). key : un exercice ne rapporte qu'une fois (null = renouvelable).
 * Le premier gain de la journée ajoute le bonus de jour et fait avancer la série de jours.
 * Renvoie { state, gains: [{ pts, label }] }.
 */
export function grant(st, key, pts, label, now = Date.now()) {
  const s = Object.assign(EMPTY(), st, { keys: Object.assign({}, st && st.keys), log: ((st && st.log) || []).slice(0, 19), seeded: true });
  const gains = [];
  if (!pts || (key && s.keys[key])) return { state: s, gains };
  if (key) s.keys[key] = now;
  gains.push({ pts, label });
  const day = dayOf(now);
  if (s.lastDay !== day) {
    const yesterday = dayOf(now - 864e5);
    s.streak = s.lastDay === yesterday ? s.streak + 1 : 1;
    s.best = Math.max(s.best, s.streak);
    s.lastDay = day;
    gains.push({ pts: PTS.day, label: s.streak > 1 ? `Entraînement du jour · ${s.streak} jours de suite` : 'Entraînement du jour' });
  }
  for (const g of gains) { s.total += g.pts; s.log.unshift({ t: now, pts: g.pts, label: g.label }); }
  s.log = s.log.slice(0, 20);
  return { state: s, gains };
}

/** Points d'un parcours terminé (fonction pure) : [clé, points, libellé] ou null. */
export function runAward(rep, keys = {}) {
  if (!rep || rep.replayFrom || rep.verdict === 'Exercice non terminé') return null;
  const base = RUN_PTS[rep.verdict];
  if (!base) return null;
  const key = `run:${rep.scnId}:${rep.guided ? 'g' : 'x'}:${rep.verdict}`;
  const label = `${rep.title} · ${rep.verdict}${rep.guided ? ' (guidé)' : ' en examen'}`;
  if (!keys[key]) return [key, rep.guided ? Math.round(base / 2) : base, label];
  return [null, PTS.runRepeat, `${rep.title} · parcours refait`];
}

/** Ce que rapporte une étape de leçon au maximum. */
export function stepMax(s) {
  return s.t === 'task' ? PTS.task + PTS.clean : s.t === 'quiz' ? PTS.quiz : s.t === 'drill' ? PTS.drill : s.t === 'demo' ? PTS.demo : 0;
}
/** XP d'une leçon : { got, max } d'après les clés déjà gagnées. */
export function lessonXp(L, keys) {
  let got = 0, max = PTS.lesson;
  L.steps.forEach((s, k) => {
    max += stepMax(s);
    if (s.t === 'task') { if (keys[`step:${L.id}:${k}`]) got += PTS.task; if (keys[`clean:${L.id}:${k}`]) got += PTS.clean; }
    else if (keys[`step:${L.id}:${k}`]) got += s.t === 'quiz' ? (keys[`step:${L.id}:${k}`] && keys[`retry:${L.id}:${k}`] ? PTS.quizRetry : PTS.quiz) : stepMax(s);
  });
  if (keys[`lesson:${L.id}`]) got += PTS.lesson;
  return { got, max };
}

/**
 * Première ouverture après la mise à jour : on crédite ce qui était déjà fait (leçons terminées, parcours réussis)
 * pour que personne ne reparte de zéro. Fonction pure, sans bonus de jour.
 */
export function seed(lessons, done, history) {
  const s = EMPTY();
  const add = (key, pts) => { if (!s.keys[key]) { s.keys[key] = 1; s.total += pts; } };
  for (const L of lessons) {
    if (!done[L.id]) continue;
    L.steps.forEach((st, k) => { if (stepMax(st)) { add(`step:${L.id}:${k}`, st.t === 'task' ? PTS.task : stepMax(st)); if (st.t === 'task') add(`clean:${L.id}:${k}`, PTS.clean); } });
    add(`lesson:${L.id}`, PTS.lesson);
  }
  for (const r of history.slice().reverse()) { const a = runAward(r, s.keys); if (a && a[0]) add(a[0], a[1]); }
  s.seeded = true;
  return s;
}

// ---------------------------------------------------------------- état et écran
let lessonsRef = [], runsRef = [];
/** À appeler une fois au démarrage, avec la liste des leçons (évite une dépendance circulaire). */
export function initXp(lessons, scenarios = []) {
  lessonsRef = lessons; runsRef = scenarios;
  const cur = store.xp();
  if (!cur || !cur.seeded) store.saveXp(seed(lessons, store.lessons(), store.history()));
  mountChip();
}
export const xpState = () => Object.assign(EMPTY(), store.xp());
export const hasKey = (key) => !!xpState().keys[key];

/** Gagne des points, les enregistre et les annonce. Renvoie les points gagnés (0 si déjà obtenus). */
export function award(key, pts, label, opts = {}) {
  const before = xpState();
  const { state, gains } = grant(before, key, pts, label);
  if (!gains.length) return 0;
  store.saveXp(state);
  const up = levelOf(state.total).n > levelOf(before.total).n;
  if (typeof document !== 'undefined') { if (!opts.silent) showGains(gains); paintChip(); if (up) { waiting = levelOf(state.total); flushLevelUp(); } }
  return gains.reduce((a, g) => a + g.pts, 0);
}

/** Points d'un parcours, à appeler une fois à la fin. Renvoie les points gagnés. */
export function awardRun(rep) {
  const a = runAward(rep, xpState().keys);
  return a ? award(a[0], a[1], a[2], { silent: true }) : 0;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function mountChip() {
  if (typeof document === 'undefined' || document.getElementById('xpChip')) return;
  const bar = document.querySelector('.topbar'); if (!bar) return;
  const a = document.createElement('a');
  a.id = 'xpChip'; a.className = 'xp-chip'; a.href = '#/niveau';
  bar.insertBefore(a, document.getElementById('sndBtn'));
  paintChip();
}
function paintChip() {
  const a = document.getElementById('xpChip'); if (!a) return;
  const st = xpState(), L = levelOf(st.total);
  a.title = `Niveau ${L.n} · ${L.name} · ${fmt(st.total)} XP${L.next != null ? ` (encore ${fmt(L.toNext)} XP pour « ${L.nextName} »)` : ''}`;
  a.setAttribute('aria-label', a.title);
  a.innerHTML = `<span class="xp-lv">${L.n}</span><span class="xp-txt"><b>${esc(L.name)}</b><i class="xp-bar"><i style="width:${Math.round(L.pct * 100)}%"></i></i></span>`;
  a.classList.remove('bump'); void a.offsetWidth; a.classList.add('bump');
}

function toastBox() {
  let box = document.getElementById('xpToasts');
  if (!box) { box = document.createElement('div'); box.id = 'xpToasts'; box.className = 'xp-toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  return box;
}
function showGains(gains) {
  const box = toastBox();
  gains.forEach((g, k) => setTimeout(() => {
    const t = document.createElement('div');
    t.className = 'xp-toast';
    t.innerHTML = `<b>+${g.pts} XP</b><span>${esc(g.label)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 2600);
  }, k * 350));
}
/** La fenêtre « Niveau supérieur » attend la fin de la leçon : au milieu, elle recouvrait « Suivant » pendant que la voix disait d'appuyer dessus. */
let waiting = null;
export function flushLevelUp() {
  if (!waiting || document.querySelector('.lesson-page:not([data-t="done"])')) return;
  const L = waiting; waiting = null; showLevelUp(L);
}
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => setTimeout(flushLevelUp, 600));
function showLevelUp(L) {
  const d = document.createElement('div');
  d.className = 'xp-levelup';
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', `Niveau ${L.n} atteint`);
  d.innerHTML = `<div class="xp-lu-card"><span class="eyebrow">Niveau supérieur</span><div class="xp-lu-n">${L.n}</div><h2>${esc(L.name)}</h2><p>${esc(L.desc)}</p>${L.next != null ? `<p class="small">Prochain niveau : <b>${esc(L.nextName)}</b> dans ${fmt(L.toNext)} XP.</p>` : ''}<button class="btn primary" type="button">Continuer</button></div>`;
  document.body.appendChild(d);
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 300); };
  d.querySelector('button').onclick = close;
  d.onclick = (e) => { if (e.target === d) close(); };
  d.querySelector('button').focus();
  import('./fx.js').then(m => m.confetti && m.confetti(d.querySelector('.xp-lu-card'))).catch(() => {});
}

/** Carte « Ton niveau » de l'accueil. */
export function xpCard() {
  const st = xpState(), L = levelOf(st.total);
  return `<a class="card xp-card" href="#/niveau">
    <span class="xp-badge" aria-hidden="true">${L.n}</span>
    <div class="xp-main"><span class="eyebrow">Niveau ${L.n} sur ${RANKS.length}</span><h2>${esc(L.name)}</h2>
      <i class="xp-bar big"><i style="width:${Math.round(L.pct * 100)}%"></i></i>
      <p class="small">${L.next != null ? `<b>${fmt(st.total)} XP</b> · encore ${fmt(L.toNext)} XP pour « ${esc(L.nextName)} »` : `<b>${fmt(st.total)} XP</b> · niveau maximum atteint`}</p></div>
    <div class="xp-streak${st.streak > 1 ? ' hot' : ''}"><b>${st.streak || 0}</b><span>jour${st.streak > 1 ? 's' : ''} de suite</span></div>
  </a>`;
}

/** Carnet de route : un tampon par leçon et par parcours, posé le jour où c'est réussi. */
function stampBook(lessons, keys) {
  const done = store.lessons(), runs = store.history();
  const day = (t) => (t > 1e12 ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'fait');
  const best = (id) => runs.filter(r => r.scnId === id && !r.replayFrom && (r.verdict === 'Parfait' || r.verdict === 'Réussi')).sort((a, b) => RUN_PTS[b.verdict] - RUN_PTS[a.verdict])[0];
  const items = [
    ...lessons.map(({ l, x }) => ({ href: `#/lecon/${l.id}`, name: l.title, ok: !!done[l.id], when: day(keys[`lesson:${l.id}`] || 0), left: x.got ? `${x.got} XP sur ${x.max}` : '' })),
    ...runsRef.map(s => { const b = best(s.id); return { href: `#/briefing/${s.id}`, name: s.title, ok: !!b, run: true, when: b ? b.verdict : '', left: 'sur la piste' }; }),
  ];
  const n = items.filter(x => x.ok).length;
  return `<section class="carnet" aria-labelledby="carnetT"><header><h2 id="carnetT">Carnet de route</h2><p>${n} tampon${n > 1 ? 's' : ''} sur ${items.length}</p></header>
    <ul>${items.map(it => `<li><a class="${it.ok ? 'tampon' : 'vide'}${it.run ? ' run' : ''}" href="${it.href}"><b>${esc(it.name)}</b><small>${esc(it.ok ? it.when : it.left)}</small></a></li>`).join('')}</ul></section>`;
}

/** Page « Mon niveau » : carnet, barème, échelle des niveaux, derniers gains. */
export function renderLevel(root) {
  const st = xpState(), L = levelOf(st.total);
  const keys = st.keys;
  const lessons = lessonsRef.map(l => ({ l, x: lessonXp(l, keys) }));
  root.innerHTML = `<section class="page level-page">
    ${photoHead('bivouac', 'Mon niveau', 'Chaque exercice réussi rapporte de l’expérience (XP). Fais-le sans aide pour gagner le bonus.')}
    ${xpCard().replace('<a class="card xp-card" href="#/niveau">', '<div class="card xp-card">').replace(/<\/a>\s*$/, '</div>')}
    ${stampBook(lessons, keys)}
    <div class="cols2">
      <div class="card"><h2>Les niveaux</h2><ol class="ranks">${RANKS.map(([min, name, desc], k) => `<li class="${k + 1 < L.n ? 'past' : k + 1 === L.n ? 'cur' : ''}"><span class="rk-n">${k + 1}</span><span class="rk-t"><b>${esc(name)}</b><small>${esc(desc)}</small></span><span class="rk-xp">${fmt(min)} XP</span></li>`).join('')}</ol></div>
      <div>
        <div class="card"><h2>Comment gagner de l’XP</h2><table class="tbl xp-tbl">
          <tr><td>Exercice « À toi » réussi</td><td>+${PTS.task}</td></tr>
          <tr><td>… sans indice ni « Montre-moi »</td><td>+${PTS.clean}</td></tr>
          <tr><td>Question juste du premier coup</td><td>+${PTS.quiz}</td></tr>
          <tr><td>Série de calcul réussie</td><td>+${PTS.drill}</td></tr>
          <tr><td>Leçon terminée</td><td>+${PTS.lesson}</td></tr>
          <tr><td>Geste réussi en séance du jour</td><td>+${PTS.gesture}</td></tr>
          <tr><td>Parcours : Parfait / Réussi en examen</td><td>+${RUN_PTS.Parfait} / +${RUN_PTS['Réussi']}</td></tr>
          <tr><td>Premier entraînement de la journée</td><td>+${PTS.day}</td></tr></table>
          <p class="small">Un exercice de leçon ne rapporte qu’une fois. La séance du jour et les parcours se refont autant que tu veux.</p></div>
        <div class="card"><h2>Derniers gains</h2>${st.log.length ? `<ul class="xp-log">${st.log.slice(0, 8).map(g => `<li><b>+${g.pts}</b> ${esc(g.label)}</li>`).join('')}</ul>` : '<p class="small">Rien pour l’instant : commence une leçon.</p>'}</div>
      </div>
    </div>
  </section>`;
}
