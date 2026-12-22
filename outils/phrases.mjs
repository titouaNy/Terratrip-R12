// Liste toutes les phrases que la voix peut dire (JSON sur la sortie standard). Utilisé par outils/voix.py et par les tests.
import { fixedTexts, looseTexts, phrases } from '../js/paroles.js';
import { clipId } from '../js/voice.js';
import { createCoach, distTxt, caseDir } from '../js/guide.js';
import { Run } from '../js/sim.js';
import { SCENARIOS, getScenario } from '../js/scenarios.js';

/** Phrases de la piste : relevées en conduisant chaque parcours de plusieurs façons, plus toutes les distances. */
export function trackTexts() {
  const T = [];
  for (let m = 10; m <= 230; m += 5) T.push(`Dans ${distTxt(m)}.`);
  for (let m = 60; m <= 2600; m += 5) T.push(`Prochaine case dans ${distTxt(m)}.`);
  for (const scn of SCENARIOS) for (const mode of ['bien', 'faux', 'sansCLR', 'vite']) {
    const run = new Run(getScenario(scn.id), { mode: 'solo', guided: true });
    for (const c of run.cases) { const d = c.outEdge == null ? 'arrivée' : caseDir(run, c).txt; T.push(`Maintenant, ${d}.`, `Prends ${d}. Appuie sur la flèche gauche. Appuie sur la flèche droite. ${d[0].toUpperCase()}${d.slice(1)}.`, `Case ${c.n} passée. C’est bien. Roule jusqu’à la case ${c.n}.`); }
    const coach = createCoach(run, (t) => T.push(t), { guided: true });
    let key = '', since = 0;
    for (let now = 0; now < 1500 && !run.finished; now += .2) {
      const c = coach.tick(now), car = run.car;
      if (c && c.key !== key) { key = c.key; since = now; }
      if (c && now - since > .8) {
        if (c.kind === 'reset') { if (mode !== 'sansCLR') run.dev.press('ENTER', now * 1000, 50); else car.target = car.e.limit; }
        else if (c.kind === 'fuse') { car.target = 0; if (car.v === 0 && run.fuse.fixing == null) run.fixFuse(); }
        else if (c.kind === 'uturn') { car.target = 0; if (car.v < .5) { car.uturn(); car.target = 30; } }
        else if (c.key.startsWith('steer')) { if (mode !== 'faux' || run.events.some(e => e.code === 'off')) car.steer(c.key.endsWith('gauche') ? -1 : 1); else car.target = 40; }
        else if (c.kind === 'clock' || c.kind === 'stop' || c.kind === 'halt') car.target = 0;
        else car.target = car.e.limit + (mode === 'vite' ? 15 : 0);
      }
      run.advance(.2);
    }
    for (const e of run.events) if (['fuse', 'fuse_ok', 'herd', 'rs_wait', 'top', 'deadend'].includes(e.code)) T.push(e.msg);
  }
  for (let d = 6; d <= 61; d++) T.push(`${d} secondes de retard. Accélère un peu si la piste le permet. ${d} secondes d’avance. Ralentis un peu.`);
  T.push('Tu es à l’heure. Garde cette vitesse. Plus d’une minute de retard. Plus d’une minute d’avance.');
  return T;
}
export const allPhrases = () => phrases(fixedTexts(), [...looseTexts(), ...trackTexts()]);
if (process.argv[1] && process.argv[1].endsWith('phrases.mjs')) console.log(JSON.stringify(allPhrases().map(p => [clipId(p), p]), null, 0));
