// Guide de piste : à chaque instant, la seule chose à faire maintenant (affichée en grand et dite par la voix).
// Sans DOM : tout est déduit de l'état de la mise en situation (js/sim.js).
import { tulipGeometry } from './sim.js';

const km = (v) => v.toFixed(2).replace('.', ',');
const round = (m) => m >= 1000 ? Math.round(m / 100) * 100 : m >= 300 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10);
export const distTxt = (m) => { const r = round(Math.max(0, m)); return r >= 1000 ? `${String(r / 1000).replace('.', ',')} km` : `${r} m`; };

/** Direction à prendre à une case : { rel, dir: left | right | straight, txt }. */
export function caseDir(run, c) {
  const out = tulipGeometry(run, c).branches.find(b => b.out);
  const r = out ? out.rel : 0;
  if (Math.abs(r) < 15) return { rel: r, dir: 'straight', txt: 'tout droit' };
  const side = r < 0 ? 'gauche' : 'droite';
  return { rel: r, dir: r < 0 ? 'left' : 'right', txt: `${Math.abs(r) < 50 ? 'légèrement ' : ''}à ${side}` };
}
const repere = (c) => { const m = c.lm[0]; return m ? `repère : ${m.label.toLowerCase()}${m.side === 'G' ? ' à gauche' : m.side === 'D' ? ' à droite' : ''}` : ''; };
const Cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Nombre de pistes entre chaque embranchement et l'embranchement goal. */
function hops(map, goal) {
  const d = new Map([[goal, 0]]), q = [goal];
  while (q.length) { const n = q.shift(); for (const e of map.nodes.get(n).edges) { const x = map.edges[e], o = x.a === n ? x.b : x.a; if (!d.has(o)) { d.set(o, d.get(n) + 1); q.push(o); } } }
  return d;
}
/** Hors parcours : demi-tour, puis retour à l'embranchement où la bonne piste a été quittée. */
function wayBack(run) {
  const car = run.car, c = run.lastCase, good = run.R.edges[run.nextRi - 1], goal = run.R.nodes[run.nextRi - 1];
  const id = run.offRoute.t.toFixed(1), d = hops(run.map, goal);
  const away = car.edge === good || (d.get(car.nextNode()) ?? 99) > (d.get(car.prevNode()) ?? 99);
  if (away) return { key: 'off' + id, kind: 'uturn', title: 'Mauvaise piste', sub: car.v > 2.5 ? 'Freine, puis appuie sur Demi-tour' : 'Appuie sur Demi-tour', say: `Tu n’es plus sur la bonne piste. Arrête-toi, puis fais demi-tour.`, prio: 3 };
  const u = car.upcoming();
  const want = u.list.findIndex(b => u.node === goal ? b.edge === good : (() => { const e = run.map.edges[b.edge], o = e.a === u.node ? e.b : e.a; return (d.get(o) ?? 99) < (d.get(u.node) ?? 99); })());
  if (want >= 0 && want !== u.idx && u.dist < 220) { const side = want < u.idx ? 'gauche' : 'droite'; return { key: `steer-back${id}${side}`, kind: side === 'gauche' ? 'left' : 'right', title: `Flèche ${side}`, sub: `Pour retrouver la bonne piste, dans ${distTxt(u.dist)}`, say: `Dans ${distTxt(u.dist)}. Appuie sur la flèche ${side} pour retrouver la bonne piste.`, prio: 2 }; }
  return { key: 'back' + id, kind: 'back', title: 'Reviens sur tes pas', sub: car.v < 0.5 && car.target === 0 ? `Appuie sur Accélérer · case ${c.n} dans ${distTxt(u.dist)}` : `Retour à la case ${c.n} dans ${distTxt(u.dist)}`, say: `C’est bien. Roule jusqu’à la case ${c.n}.`, prio: 2 };
}

/** La consigne du moment : { key, kind, title, sub, say, prio }. key change quand il faut la redire. */
export function cue(run) {
  const car = run.car, dev = run.dev, S = run.sector;
  if (run.finished) return { key: 'end', kind: 'flag', title: run.endWhy === 'arrivee' ? 'Arrivée !' : 'Exercice terminé', sub: '', say: run.endWhy === 'arrivee' ? 'Arrivée ! Bravo.' : '', prio: 3 };
  if (run.question) return { key: 'q' + run.question.cp, kind: 'clock', title: `Contrôle ${run.question.cp}`, sub: 'Annonce ton écart', say: `Contrôle ${run.question.cp}. Annonce ton avance ou ton retard.`, prio: 3 };
  if (S && S.countdown != null) return { key: 'top', kind: 'clock', title: `TOP dans ${Math.ceil(S.countdown)} s`, sub: 'Touche TSD, puis au TOP : CLR du haut et CLR du bas', say: `Départ de régularité dans quelques secondes. Appuie sur TSD. Au top, appuie sur CLR du haut, puis sur CLR du bas.`, prio: 3 };
  if (run.fuse && run.fuse.broken) return run.fuse.fixing != null
    ? { key: 'fix', kind: 'fuse', title: `Fusible : ${Math.ceil(run.fuse.fixing)} s`, sub: 'Reste à l’arrêt', say: 'Remplacement du fusible en cours. Reste à l’arrêt.', prio: 3 }
    : { key: 'fuse', kind: 'fuse', title: 'Terratrip en panne', sub: 'Arrête-toi, puis « Remplacer le fusible »', say: 'Le Terratrip n’a plus de courant. Arrête-toi, puis appuie sur Remplacer le fusible.', prio: 3 };
  if (car.lock > 0) return { key: 'lock', kind: 'stop', title: `Arrêt : ${Math.ceil(car.lock)} s`, sub: 'La piste est occupée', say: 'Arrêt obligatoire. Attends que la piste se libère.', prio: 3 };
  if (car.deadEnd) return { key: 'dead' + run.nextRi, kind: 'uturn', title: 'Fais demi-tour', sub: 'La piste s’arrête ici', say: 'La piste s’arrête ici. Fais demi-tour.', prio: 3 };
  if (run.offRoute) return wayBack(run);
  if (!dev.on && dev.powered) return { key: 'devoff', kind: 'power', title: 'Rallume le Terratrip', sub: 'Le petit interrupteur, à droite du boîtier', say: 'Le Terratrip est éteint. Rallume-le avec l’interrupteur, à droite du boîtier.', prio: 3 };
  if (car.v * 3.6 > car.e.limit + 3) return { key: `slow${car.edge}`, kind: 'slow', title: `Ralentis : ${car.e.limit} km/h`, sub: 'Vitesse limitée ici', say: `Ralentis. La vitesse est limitée à ${car.e.limit} kilomètres-heure.`, prio: 2 };
  const pp = run.pendingPartial;
  // borne d'étalonnage : le geste demandé est celui de la case (lire le partiel AVANT de le remettre à zéro)
  if (run.lastCase.kind === 'cal' && car.v < 0.5 && car.target === 0) return { key: 'halt' + run.lastCase.n, kind: 'device', title: `Case ${run.lastCase.n} : à l’arrêt`, sub: 'Fais les gestes écrits dans la case, puis Accélérer', say: `Case ${run.lastCase.n}, arrêt. ${run.lastCase.text} Quand c’est fait, appuie sur Accélérer.`, prio: 2 };
  if (pp && run.lastCase.kind !== 'cal' && dev.on && !run.clears.some(o => o >= pp.odo - 60)) return { key: 'reset' + pp.n, kind: 'reset', title: 'Partiel à zéro', sub: `Case ${pp.n} passée : CLR du bas`, say: `Case ${pp.n} passée. Remets le partiel à zéro : touche CLR du bas.`, prio: 2 };
  const nc = run.nextCase(), prog = run.progress();
  if (!nc || prog == null) return { key: 'roll', kind: 'straight', title: 'Continue', sub: '', say: '', prio: 0 };
  const rest = Math.max(0, nc.totalM - prog), end = nc.kind === 'arrivee' || nc.outEdge == null;
  const d = end ? { dir: 'flag', txt: 'arrivée' } : caseDir(run, nc);
  const where = [`case ${nc.n}`, repere(nc)].filter(Boolean);
  const faux = run.pendingRecal && run.pendingRecal.why !== 'cal' && dev.on && Math.abs(dev.total - prog / 1000) > 0.03;
  // le recalage se fait à l'arrêt : le demander une fois, loin d'une case ; celui qui repart sans recaler n'est plus arrêté
  if (faux && !run.pendingRecal.vu && rest > 150 && !(car.v < 0.5 && car.target === 0)) return { key: 'recal-stop' + nc.n, kind: 'halt', title: 'Le total est faux', sub: 'Arrête-toi pour le recaler', say: 'Le total est faux. Arrête-toi.', prio: 2 };
  if (faux && car.v < 0.5 && car.target === 0) {
    run.pendingRecal.vu = true;
    const v = prog / 1000, dig = String(Math.round(v * 100)).padStart(5, '0').split('').join(' ');
    return { key: 'recal' + nc.n, kind: 'device', title: `Recale le total : ${km(v)}`, sub: `DIS SET, ${dig}, puis CLR du bas. Ensuite : Accélérer.`, say: 'Le total est faux. Recale-le avec la touche DIS SET. Tape le nombre affiché, puis appuie sur CLR du bas.', prio: 2 };
  }
  // à une fourche : d'abord lire la case et choisir ; l'aide ne vient que si le choix est faux ou tarde
  const u = car.upcoming(), fork = !end && u.node === nc.node && u.list.length > 1;
  const want = fork ? u.list.findIndex(b => b.edge === nc.outEdge) : -1;
  if (want >= 0 && want !== u.idx && (rest < 110 || (car.picked && rest < 260))) {
    const side = want < u.idx ? 'gauche' : 'droite';
    return { key: `steer${nc.n}${side}`, kind: d.dir, dir: true, title: `Prends ${d.txt}`, sub: `Appuie sur la flèche ${side} · dans ${distTxt(rest)}`, say: `Dans ${distTxt(rest)}. Prends ${d.txt}. Appuie sur la flèche ${side}.`, prio: 2 };
  }
  if (car.v < 0.5 && car.target === 0) return { key: `go${nc.n}`, kind: 'go', title: run.lastCase.n === 1 ? 'Prêt ? Démarre' : 'Repars', sub: `Bouton Accélérer · prochaine case dans ${distTxt(rest)}`, say: `${run.lastCase.n === 1 ? 'C’est parti. ' : ''}Appuie sur Accélérer pour ${run.lastCase.n === 1 ? 'démarrer' : 'repartir'}. Prochaine case dans ${distTxt(rest)}.`, prio: 1 };
  if (end || !fork) {
    const step = rest < 70 ? 'now' : rest < 220 ? 'near' : 'far';
    const say = step === 'now' ? (end ? 'Arrivée devant toi.' : `Maintenant, ${d.txt}.`) : `${step === 'far' ? 'Prochaine case dans' : 'Dans'} ${distTxt(rest)}. ${Cap(d.txt)}.${step === 'far' && nc.lm.length ? ` ${Cap(repere(nc))}.` : ''}`;
    return { key: `next${nc.n}${step}`, kind: d.dir, dir: true, title: `${step === 'now' ? 'Maintenant' : distTxt(rest)} : ${d.txt}`, sub: `${Cap(where.join(', '))} · partiel ${km(nc.partial)}`, say, prio: 1 };
  }
  const seen = nc.lm.length ? ` ${Cap(repere(nc))}.` : '';
  if (rest < 70) return { key: `next${nc.n}now`, kind: d.dir, dir: true, title: `Maintenant : ${d.txt}`, sub: Cap(where.join(', ')), say: `Maintenant, ${d.txt}.`, prio: 1 };
  if (rest < 260 && car.picked) return { key: `ok${nc.n}`, kind: d.dir, dir: true, title: `Bien lu : ${d.txt}`, sub: `Dans ${distTxt(rest)}`, say: `C’est bien. ${Cap(d.txt)}.`, prio: 1 };
  if (rest < 110) return { key: `next${nc.n}near`, kind: d.dir, dir: true, title: `${distTxt(rest)} : ${d.txt}`, sub: Cap(where.join(', ')), say: `Dans ${distTxt(rest)}. ${Cap(d.txt)}.`, prio: 1 };
  if (rest < 230) return { key: `read${nc.n}`, kind: 'read', dir: true, title: `Embranchement dans ${distTxt(rest)}`, sub: `Lis la case ${nc.n}, puis choisis ta piste`, say: `Dans ${distTxt(rest)}.${seen}`, prio: 1 };
  return { key: `next${nc.n}far`, kind: 'read', dir: true, title: `Case ${nc.n} dans ${distTxt(rest)}`, sub: `Surveille le partiel : ${km(nc.partial)}`, say: `Prochaine case dans ${distTxt(rest)}.${seen}`, prio: 1 };
}

/** Rappel de régularité dit de temps en temps : avance ou retard, et quoi faire. */
export function regularityCall(run) {
  const L = run.live && run.live();
  if (!L || L.delta == null || L.elapsed < 20) return '';
  const d = Math.round(L.delta);
  if (Math.abs(d) > 60) return d > 0 ? 'Plus d’une minute de retard. Accélère un peu si la piste le permet.' : 'Plus d’une minute d’avance. Ralentis un peu.';
  if (Math.abs(d) <= 5) return 'Tu es à l’heure. Garde cette vitesse.';
  return d > 0 ? `${d} secondes de retard. Accélère un peu si la piste le permet.` : `${-d} secondes d’avance. Ralentis un peu.`;
}

/**
 * Décide quoi dire et quand. say(texte) parle ; opts : { guided, crew }.
 * En équipage, les directions restent au copilote ; en examen, seuls les événements sont dits.
 */
export function createCoach(run, say, opts) {
  const done = new Set();
  let current = '', since = 0, lastReg = -Infinity, lastSay = -Infinity, lastPrio = 0, quiet = -Infinity;
  const speak = (txt, prio, now, urgent = false) => { if (!txt) return; lastSay = now; lastPrio = prio; say(txt, urgent); };
  return {
    /** À appeler plusieurs fois par seconde ; now en secondes réelles. Renvoie la consigne à afficher (ou null). */
    tick(now) {
      if (!opts.guided) return null;
      const c = cue(run);
      if (run.paused && !run.question) return c;
      if (c.key !== current) { current = c.key; since = now; }
      const mute = opts.crew && (c.dir || c.kind === 'go');
      // une consigne n'est dite qu'une fois, et seulement si elle tient un instant (évite de bégayer)
      if (now < quiet && c.prio < 3) return c;
      if (!mute && !done.has(c.key) && now - since >= (c.prio >= 3 ? 0 : 0.3) && (c.prio >= 2 || now - lastSay > (lastPrio >= 2 ? 2.5 : 1) || c.key.endsWith('now'))) {
        done.add(c.key); speak(c.say, c.prio, now, c.prio >= 2 || c.key.endsWith('now'));
      } else if (c.prio <= 1 && now - lastReg > 40 && now - lastSay > 6) {
        const r = regularityCall(run); if (r) { lastReg = now; speak(r, 1, now); }
      }
      return c;
    },
    /** Redit la consigne en cours. */
    again() { const c = cue(run); if (c.say) say(c.say, true); },
    /** Laisse finir un message avant la prochaine consigne. */
    hold(now, secs) { quiet = now + secs; },
  };
}
