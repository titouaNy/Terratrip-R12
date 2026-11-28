// Stockage local (sans compte) : profil, historique, leçons, maîtrise, voiture, préférences.
import { DEFAULT_SETUP, migrateSetup } from './profiles.js';

const K = { setup: 'cr12.setup', hist: 'cr12.history', lessons: 'cr12.lessons', prefs: 'cr12.prefs', mastery: 'cr12.mastery', car: 'cr12.car', xp: 'cr12.xp' };
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const store = {
  setup() { return migrateSetup(Object.assign({}, DEFAULT_SETUP, read(K.setup, {}))); },
  saveSetup(s) { write(K.setup, s); },
  history() { return read(K.hist, []); },
  addRun(rep) {
    const h = this.history();
    rep.id = rep.id || 'r' + Date.now().toString(36);
    h.unshift(rep);
    // on garde les points de rejeu seulement pour les 8 derniers exercices
    h.forEach((r, i) => { if (i >= 8) delete r.snapshots; });
    write(K.hist, h.slice(0, 40));
    return rep.id;
  },
  run(id) { return this.history().find(r => r.id === id); },
  clearHistory() { write(K.hist, []); },
  lessons() { return read(K.lessons, {}); },
  lessonDone(id, score) { const l = this.lessons(); l[id] = { done: true, date: Date.now(), score }; write(K.lessons, l); },
  // maîtrise des gestes (séance du jour) et exercices faits sur la vraie voiture
  mastery() { return read(K.mastery, {}); },
  saveMastery(m) { write(K.mastery, m); },
  car() { return Object.assign({ items: {} }, read(K.car, {})); },
  saveCar(c) { write(K.car, c); },
  // expérience et niveaux (js/xp.js)
  xp() { return read(K.xp, null); },
  saveXp(x) { write(K.xp, x); },
  prefs() { return Object.assign({ speech: false, timeScale: 1 }, read(K.prefs, {})); },
  savePrefs(p) { write(K.prefs, p); },
};
