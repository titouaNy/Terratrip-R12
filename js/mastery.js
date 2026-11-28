// Maîtrise des gestes et révisions espacées (séance du jour), indicateur « Prêt pour le départ ».
// Un geste = un exercice de leçon (champ g). Chaque réussite sans aide le fait monter d'une boîte ;
// la boîte fixe la prochaine révision (J+1, J+3, J+7, J+15, J+30). Un échec le fait redescendre.
import { LESSONS, REMEDY } from './lessons.js';
import { SCENARIOS } from './scenarios.js';
import { CAR_ITEMS } from './car.js';
import { store } from './storage.js';

export const DAY = 864e5;
export const INTERVALS = [0, 1, 3, 7, 15, 30]; // jours, par boîte
export const MAX_BOX = INTERVALS.length - 1;

/** Tous les gestes suivis : { g, lesson, k (index de l'étape), step }. */
export function gestures() {
  const out = [];
  for (const L of LESSONS) L.steps.forEach((s, k) => { if (s.t === 'task' && s.g) out.push({ g: s.g, lesson: L, k, step: s }); });
  return out;
}

/** Nouvel état d'un geste après un essai (fonction pure). */
export function review(st, ok, now = Date.now()) {
  const r = Object.assign({ box: 0, ok: 0, ko: 0 }, st);
  if (ok) { r.box = Math.min(MAX_BOX, r.box + 1); r.ok++; r.due = now + INTERVALS[r.box] * DAY; }
  else { r.box = Math.max(0, r.box - 2); r.ko++; r.due = now + 10 * 60e3; } // raté : revient dans 10 min
  r.last = now;
  return r;
}

/** Enregistre un essai. ok = réussi sans aide. */
export function record(g, ok, now = Date.now()) {
  if (!g) return;
  const m = store.mastery();
  m[g] = review(m[g], ok, now);
  store.saveMastery(m);
}

/** Gestes à revoir aujourd'hui, puis gestes jamais tentés des leçons déjà faites (fonction pure). */
export function pickSession(m, list, done, now = Date.now(), n = 6) {
  const due = list.filter(x => m[x.g] && m[x.g].due <= now).sort((a, b) => m[a.g].box - m[b.g].box || m[a.g].due - m[b.g].due);
  const fresh = list.filter(x => !m[x.g] && done[x.lesson.id]);
  return due.concat(fresh).slice(0, n);
}
/** Entraînement libre : les gestes les moins maîtrisés (quand rien n'est dû). */
export function pickWeakest(m, list, n = 6) {
  return list.slice().sort((a, b) => ((m[a.g] || {}).box || 0) - ((m[b.g] || {}).box || 0) || Math.random() - 0.5).slice(0, n);
}

/** Niveau d'un geste, 0..1 (boîte 3 = révisé à une semaine : considéré solide). */
export const level = (st) => Math.min(1, ((st && st.box) || 0) / 3);

/** Après un parcours : les erreurs pénalisées font redescendre le geste correspondant. */
export function applyRun(rep, now = Date.now()) {
  const gs = new Set();
  for (const e of rep.events || []) { const r = REMEDY[e.code]; if (r && r.g && (e.pen > 0 || e.cat === 'manip')) gs.add(r.g); }
  for (const g of gs) record(g, false, now);
  return [...gs];
}

/** « Prêt pour le départ » : leçons, maîtrise des gestes, parcours réussis en examen, contrôles sur la voiture. */
export function readiness() {
  const done = store.lessons();
  const m = store.mastery();
  const list = gestures();
  const hist = store.history();
  const car = store.car();
  const lessons = LESSONS.filter(l => done[l.id]).length / LESSONS.length;
  const gest = list.reduce((a, x) => a + level(m[x.g]), 0) / list.length;
  const passed = new Set(hist.filter(r => !r.guided && !r.replayFrom && (r.verdict === 'Parfait' || r.verdict === 'Réussi')).map(r => r.scnId));
  const exam = SCENARIOS.filter(s => passed.has(s.id)).length / SCENARIOS.length;
  const carF = CAR_ITEMS.filter(it => car.items[it.id] && car.items[it.id].done).length / CAR_ITEMS.length;
  const score = 0.25 * lessons + 0.4 * gest + 0.25 * exam + 0.1 * carF;
  return { score, parts: [
    { k: 'Leçons terminées', v: lessons, href: '#/lecons' },
    { k: 'Gestes maîtrisés (révisés à une semaine)', v: gest, href: '#/seance' },
    { k: 'Parcours réussis en mode examen', v: exam, href: '#/parcours' },
    { k: 'Contrôles faits sur la R12', v: carF, href: '#/voiture' },
  ] };
}
