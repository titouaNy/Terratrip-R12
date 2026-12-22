// Écran d'arrivée d'un parcours : le résultat en grand, un seul conseil, un seul bouton. Les tableaux sont dans « Voir le détail ».
import { REMEDY, stepLink, LESSONS } from './lessons.js';
import { BAREME, CATS, ecartTxt, fmtS } from './sim.js';
import { say, listenButton } from './voice.js';
import { debriefTalk, courage } from './paroles.js';
import { icon } from './ui.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const km = (v, d = 2) => (v ?? 0).toFixed(d).replace('.', ',');
const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** Erreurs du parcours regroupées par exercice à refaire, les plus coûteuses d'abord. */
export function toRework(rep) {
  const seen = new Map();
  for (const e of rep.events) {
    const r = REMEDY[e.code];
    if (!r || !(e.pen > 0 || e.cat === 'manip')) continue;
    const key = r.lesson + '|' + r.step;
    const cur = seen.get(key) || { r, n: 0, pen: 0 };
    cur.n++; cur.pen += e.pen || 0; seen.set(key, cur);
  }
  return [...seen.values()].sort((a, b) => b.pen - a.pen || b.n - a.n);
}

/** Ce que l'écran d'arrivée affiche : la phrase de résultat, le conseil et le bouton principal. */
export function arrival(rep, next) {
  const reached = rep.cases.filter(c => c.reached).length, all = rep.cases.length;
  const good = rep.verdict === 'Parfait' || rep.verdict === 'Réussi';
  const work = toRework(rep)[0];
  const facts = `${reached} case${reached > 1 ? 's' : ''} sur ${all}, ${rep.total ? `${plural(rep.total, 'point')} de pénalité` : rep.verdict === 'Parfait' && !work ? 'aucune erreur' : 'aucune pénalité'}.`;
  const go = next ? { href: next.href, label: `Étape suivante : ${low(next.title)}` } : { href: '#/parcours', label: 'Choisir un autre parcours' };
  if (rep.verdict === 'Exercice non terminé') return { facts, advice: 'Reprends le parcours quand tu veux : il repart du départ.', main: { again: true, label: 'Recommencer' }, other: go };
  if (!good) return { facts, advice: work ? `À retravailler : ${low(work.r.label)}.` : 'Refais ce parcours une fois avant de passer à la suite.', main: work ? { href: stepLink(work.r.lesson, work.r.step), label: 'S’entraîner sur ce geste' } : { again: true, label: 'Refaire le parcours' }, other: go };
  const advice = work ? `La prochaine fois : ${low(work.r.label)}.`
    : rep.guided ? 'La prochaine fois, essaie en mode examen, sans aide.' : 'Tout est juste, et sans aide. Tu peux passer à la suite.';
  return { facts, advice, main: go, other: { again: true, label: 'Refaire le parcours' } };
}

export function renderDebrief(root, rep, scn, actions) {
  void scn;
  const cats = Object.entries(CATS).filter(([k]) => k !== 'info');
  const maxCat = Math.max(1, ...cats.map(([k]) => rep.by[k] || 0));
  const drop = rep.verdict === 'Parfait' ? null : rep.drop;
  const cpRows = rep.cps.map(c => `<tr><td>CP${c.cp}</td><td>case ${c.n}</td><td>${fmtS(c.ideal)}</td><td>${fmtS(c.actual)}</td><td class="${Math.abs(c.delta) <= 5 ? 'ok' : c.delta > 0 ? 'late' : 'early'}">${Math.round(c.delta) > 0 ? '+' : ''}${Math.round(c.delta)} s<br><small>${ecartTxt(c.delta)}</small></td><td>${Math.min(BAREME.cp_max, Math.round(Math.abs(c.delta)))}</td></tr>`).join('');
  const caseRows = rep.cases.map(c => `<tr class="${c.reached ? '' : 'miss'}"><td>${c.n}</td><td>${km(c.total)}</td><td>${c.reached ? (c.t != null ? mmss(c.t) : '—') : 'non atteinte'}</td><td>${c.errM == null ? (c.reached ? 'éteint' : '—') : `${c.errM > 0 ? '+' : ''}${c.errM} m`}</td><td>${c.partialOk == null ? '—' : c.partialOk ? '✓' : '✗'}</td><td>${c.rbSync == null ? '—' : c.rbSync ? '✓' : '✗'}</td><td>${c.announced ? (c.annDist != null ? `${c.annDist} m${c.confirmed ? ' ✓' : ''}` : '✓') : '—'}</td></tr>`).join('');
  const starts = rep.cases.filter(c => rep.snapshots && Object.values(rep.snapshots).some(s => s.n === c.n));
  const A = arrival(rep, actions.next);
  const act = (b, cls) => b.again ? `<button type="button" class="${cls}" data-again>${esc(b.label)}</button>` : `<a class="${cls}" href="${b.href}">${esc(b.label)}</a>`;
  const good = rep.verdict === 'Parfait' || rep.verdict === 'Réussi';
  const [w1, w2] = rep.verdict === 'Exercice non terminé' ? ['Exercice', 'non terminé'] : [rep.verdict];
  root.innerHTML = `
  <section class="page debrief">
    <header class="arr${w2 ? ' arr-camp' : ' arr-arche'}${good ? '' : ' arr-dim'}">
      <img src="img/${w2 ? 'bivouac' : 'arrivee'}.webp" alt="" decoding="async">
      <h1 class="arr-v${w2 || rep.verdict.length > 9 ? ' two' : ''}">${w2 ? `<span>${w1}</span> <span>${w2}</span>` : w1}</h1>
      <div class="arr-t">
        <h2>${esc(rep.title)}</h2>
        <p>${A.facts}</p>
        <p class="arr-a">${esc(A.advice)}</p>
        <div class="arr-go">${act(A.main, 'btn primary')}${act(A.other, 'btn')}</div>
        <p class="arr-s">${listenButton()}${rep.xp ? `<a href="#/niveau">+${rep.xp} XP</a>` : ''}</p>
      </div>
    </header>
    <details class="arr-d"><summary>Voir le détail</summary>
      <p class="small">${rep.mode === 'crew' ? 'En équipage' : 'En solo'}, ${rep.guided ? 'en mode guidé' : 'en mode examen'}${rep.replayFrom ? `, repris depuis la case ${rep.replayFrom}` : ''}. Durée : ${fmtS(rep.duration)}.</p>
      ${remedyCard(rep)}
      <div class="cols2">
        <div class="card"><h2>Pénalités par domaine</h2>${cats.map(([k, n]) => `<div class="bar"><span>${n}</span><i style="width:${(rep.by[k] || 0) / maxCat * 100}%"></i><b>${rep.by[k] || 0}</b></div>`).join('')}
          ${rep.announcements ? `<p class="small">Annonces : ${rep.announcements} faites, ${rep.annConfirmed} confirmées par le pilote.</p>` : ''}
          <p class="small">${esc(BAREME.label)}. ${esc(BAREME.note)}</p>
        </div>
        <div class="card"><h2>Rejouer</h2>
          ${drop ? `<p>Tu as décroché après la <b>case ${drop}</b> : c’est le dernier repère confirmé avant la première erreur.</p><button class="btn" data-replay="${drop}">${icon('replay')} Rejouer depuis la case ${drop}</button>` : ''}
          ${starts.length ? `<div class="row"><select id="repSel" aria-label="Case de départ">${starts.map(c => `<option value="${c.n}">Case ${c.n} (${km(c.total)} km)</option>`).join('')}</select><button class="btn" id="repAny">Rejouer depuis cette case</button></div>` : ''}
          <button class="btn ghost" data-again>Recommencer depuis le départ</button>
        </div>
      </div>
      ${rep.cps.length ? `<div class="card"><h2>Points de contrôle</h2><div class="tbl-wrap"><table class="tbl"><tr><th>Contrôle</th><th>Lieu</th><th>Temps idéal</th><th>Passage</th><th>Écart</th><th>Pts</th></tr>${cpRows}</table></div><p class="small">Écart = temps de passage − temps idéal. Positif : retard. Négatif : avance. Exemple : objectif 12 min, passage en 12 min 25 s → +25 s, soit 25 s de retard.</p></div>` : ''}
      <div class="card"><h2>Cases du roadbook</h2><div class="tbl-wrap"><table class="tbl"><tr><th>Case</th><th>Roadbook</th><th>Passage</th><th>Écart Terratrip</th><th>Partiel à 0</th><th>Roadbook à jour</th><th>Annonce</th></tr>${caseRows}</table></div>
        ${errChart(rep)}
      </div>
      <div class="card"><h2>Déroulé</h2><ol class="timeline">${rep.events.map(e => `<li class="c-${e.cat}${e.pen ? ' pen' : ''}"><time>${mmss(e.t)}</time><span class="chip">${esc(CATS[e.cat] || e.cat)}</span> ${esc(e.msg)}${e.pen ? ` <b>+${e.pen}</b>` : ''}</li>`).join('')}</ol></div>
    </details>
  </section>`;
  const todo = [...new Set(rep.events.filter(e => REMEDY[e.code] && e.pen > 0).map(e => REMEDY[e.code].label))].slice(0, 2);
  say([debriefTalk(rep.verdict, rep.total === 0, todo), courage(good ? 'reussi' : 'rate')]);
  root.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => actions.replay(Number(b.dataset.replay)));
  const rs = root.querySelector('#repAny'); if (rs) rs.onclick = () => actions.replay(Number(root.querySelector('#repSel').value));
  root.querySelectorAll('[data-again]').forEach(b => { b.onclick = () => actions.again(); });
}

/** « À retravailler » : chaque type d'erreur du parcours renvoie à l'étape de leçon qui l'entraîne. */
function remedyCard(rep) {
  const rows = toRework(rep);
  if (!rows.length) return '';
  const lt = (id) => (LESSONS.find(l => l.id === id) || {}).title || id;
  return `<div class="card remedy"><h2>À retravailler</h2>
    <p class="small">Chaque erreur renvoie à l’exercice qui l’entraîne.${(rep.toReview || []).length ? ' Les gestes concernés reviendront aussi dans ta <a href="#/seance">séance du jour</a>.' : ''}</p>
    <ul class="remedy-list">${rows.map(({ r, n, pen }) => `<li><div><b>${esc(r.label)}</b><small>${n} fois${pen ? `, ${pen} pts` : ''}, leçon « ${esc(lt(r.lesson))} »</small></div><a class="btn small" href="${stepLink(r.lesson, r.step)}">S’entraîner</a></li>`).join('')}</ul></div>`;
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
