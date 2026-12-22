// Modèle logique du tripmaster simulé (sans DOM) : Terratrip 303 PLUS.
// Source : mode d'emploi Terratrip « Tripmeters – Fitting and Operating Instructions »
// (fichiers « Discontinued-English.pdf » / « Discontinued-FRENCH.PDF » de terratrip.com, rubrique
// « 202 PLUS et 303 PLUS »). Les sections citées sont celles de ce document :
// FONCTIONNEMENT, ÉTALONNAGE, SECTION DISTANCE, SECTION HEURE, SECTION TSD, ESSAI D'AFFICHAGE,
// INTERRUPTEUR GÉNÉRAL. Les détails absents du mode d'emploi sont marqués « SIMULATION »
// et listés dans FONCTIONS-CONFIRMEES.md.

// Les 10 touches de gauche portent aussi un chiffre (photo de l'appareil monté).
export const DIGIT_OF = { FRZ: 1, CAL: 2, TSD: 3, CALSET: 4, DIS: 5, DISSET: 6, TIME: 7, TIMESET: 8, PM: 9, PROBE: 0 };
export const KEY_IDS = ['FRZ', 'CAL', 'TSD', 'CALSET', 'DIS', 'DISSET', 'TIME', 'TIMESET', 'PM', 'PROBE', 'CLR', 'ENTER'];

export const MODEL_CAPS = {
  '303P': { model: '303P', name: '303 PLUS', time: true, avg: true, speed: true, twoCal: true },
};

const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');

export function fmtDist(v, prec = 2) {
  const f = Math.pow(10, prec);
  const a = Math.floor(Math.abs(v) * f + 1e-7) / f; // un compteur tronque, il n'arrondit pas
  return (v < 0 && a > 0 ? '-' : '') + a.toFixed(prec); // jamais « -0,00 »
}

export function fmtHMS(sec) {
  sec = Math.max(0, sec) + 1e-6; // absorbe les erreurs d'arrondi (9,99999 s → 10 s)
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}`;
}
// Chronomètre du 303 PLUS : « jusqu'à 59:59 » (SECTION HEURE). Au-delà : repart de 00:00 (SIMULATION).
export function fmtMS(sec) {
  sec = (Math.max(0, sec) + 1e-6) % 3600;
  return `${pad(sec / 60, 2)}:${pad(sec % 60, 2)}`;
}

// Appuis longs : « pendant 3 secondes » partout dans le mode d'emploi
// (CLR du haut → total, CLR du bas → chrono, TSD → écran TSD suivant, « 0 » → tout à zéro, ± → essai d'affichage).
export const LONG_MS = { CLR: 3000, ENTER: 3000, TSD: 3000, PROBE: 3000, PM: 3000 };
const CAL_SHOW_MS = 3000; // ÉTALONNAGE : le numéro affiché est retenu après 3 s sans appui

export class Terratrip {
  constructor({ caps = MODEL_CAPS['303P'], acc = {}, cal = [2196, 2196], on = true } = {}) {
    this.caps = caps;
    this.acc = Object.assign({ rzu: 'none', probe1: 'T005', probe2: 'none' }, acc);
    this.on = on; // interrupteur général (sur le boîtier d'après le mode d'emploi, ou ajouté au montage)
    this.powered = true; // alimentation 12 V présente (fusible OK)
    this.units = 'km'; // km ou miles selon le numéro d'étalonnage, pas de réglage d'unité
    this.precision = 2;
    this.cal = [...cal];
    this.calSel = 0;
    this.probe = '1';
    this.dir = 1;
    this.total = 0; this.inter = 0;
    this.frz = null;
    this.mode = 'DIS'; // DIS, TIME, TSD
    this.tsd = 1;
    this.entry = null; // saisie : disset, calset, timeset
    this.calShow = null; // affichage CAL de 3 s
    this.test = false; // essai d'affichage
    this.err = null; // « Erreur » après une saisie invalide
    this.sw = { running: false, start: 0, acc: 0, held: null }; // held : valeur figée à l'écran
    this.clockOffset = 9 * 3600;
    this.avg = { dist: 0, time: 0 };
    this.speed = 0;
    this.simT = 0; this.realT = 0;
    this.held = new Map();
    this.msg = null;
    this.listeners = [];
  }

  onEvent(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter(f => f !== fn); }; }
  emit(type, detail = {}) {
    const ev = Object.assign({ type, simT: this.simT, total: this.total, inter: this.inter, screen: this.screenId() }, detail);
    for (const fn of this.listeners) fn(ev);
  }
  say(text, ms = 1500) { this.msg = { text, until: this.realT + ms }; }
  beep() { this.emit('beep'); }

  // ----- Valeurs courantes -----
  swValue() { return this.sw.running ? this.sw.acc + (this.simT - this.sw.start) : this.sw.acc; }
  swShown() { return this.sw.held != null ? this.sw.held : this.swValue(); }
  tod() { return (((this.clockOffset + this.simT) % 86400) + 86400) % 86400; }
  avgValue() { return this.avg.time > 1 ? this.avg.dist / (this.avg.time / 3600) : 0; }
  activeCal() { return this.cal[this.calSel]; }
  shownTotal() { return this.frz ? this.frz.total : this.total; }
  shownInter() { return this.frz ? this.frz.inter : this.inter; }
  screenId() { return this.mode === 'TSD' ? 'TSD' + this.tsd : this.mode; }

  // ----- Impulsions de la sonde (appelé par la simulation) -----
  feed(dt, input = {}) {
    this.simT += dt;
    if (!this.on) { this.speed = 0; return; }
    const p1 = this.acc.probe1 !== 'none' ? (input.p1 || 0) : 0;
    const p2 = this.acc.probe2 !== 'none' ? (input.p2 || 0) : 0;
    const raw = this.probe === '1' ? p1 : this.probe === '2' ? p2 : 0;
    const inc = raw / this.activeCal();
    const d = inc * this.dir;
    this.total += d;
    this.inter += d;
    this.avg.dist += inc; this.avg.time += dt;
    const inst = dt > 0 ? (inc / dt) * 3600 : 0;
    this.speed = this.speed * 0.8 + inst * 0.2;
    if (this.speed < 0.3 && inst === 0) this.speed = 0;
  }

  // ----- Horloge temps réel (appuis longs, délais) -----
  tick(realT) {
    this.realT = realT;
    if (this.msg && realT > this.msg.until) this.msg = null;
    if (this.err && realT > this.err.until) this.err = null;
    for (const [, h] of this.held) {
      if (h.fired || !h.long) continue;
      if (realT - h.t0 >= h.long.ms) { h.fired = true; h.long.fn(); }
    }
    // ÉTALONNAGE : sans appui pendant 3 s, le numéro affiché devient celui utilisé
    if (this.calShow && !this.entry && realT - this.calShow.last >= CAL_SHOW_MS) {
      const idx = this.calShow.idx; this.calShow = null;
      if (idx !== this.calSel) { this.calSel = idx; this.emit('calsel', { calSel: idx, value: this.cal[idx] }); }
    }
  }

  // ----- Clavier -----
  keyDown(key, realT = this.realT) {
    this.realT = realT;
    if (this.held.has(key)) return;
    const h = { t0: realT, fired: false, long: null };
    this.held.set(key, h);
    if (!this.on) { this.emit('noop', { key, why: 'off' }); h.fired = true; return; }
    if (this.msg) this.msg = null;
    this.emit('key', { key, mode: this.mode });
    if (this.test) { this.test = false; h.fired = true; return this.emit('test_off'); } // « n'importe quelle touche pour quitter »
    const lg = this.longAction(key);
    if (lg) { h.long = lg; return; }
    h.fired = true;
    this.shortAction(key);
  }

  keyUp(key, realT = this.realT) {
    this.realT = realT;
    const h = this.held.get(key);
    if (!h) return;
    this.held.delete(key);
    if (h.fired) return;
    if (h.long && realT - h.t0 < h.long.ms) { if (h.long.short) h.long.short(); }
  }

  press(key, realT = this.realT, holdMs = 0) {
    this.keyDown(key, realT);
    if (holdMs) this.tick(realT + holdMs);
    this.keyUp(key, realT + holdMs);
  }

  // ----- Interrupteur général (INTERRUPTEUR GÉNÉRAL : en haut = arrêt, en bas = marche) -----
  // FONCTIONNEMENT : à l'allumage, l'appareil reprend ce qu'il affichait et se souvient de l'heure,
  // du chrono, du total et du partiel.
  setSwitch(on) {
    if (on === this.switchOn()) return;
    this.switchPos = on ? 'on' : 'off';
    if (on && this.powered) { this.on = true; this.emit('power_on'); }
    else if (!on && this.on) { this.on = false; this.entry = null; this.calShow = null; this.test = false; this.emit('power_off'); }
  }
  switchOn() { return (this.switchPos || 'on') === 'on'; }
  toggleSwitch() { this.setSwitch(!this.switchOn()); }
  cutPower() { this.powered = false; if (this.on) { this.on = false; this.entry = null; this.calShow = null; this.test = false; this.emit('power_cut'); } }
  restorePower() { this.powered = true; if (this.switchOn()) { this.on = true; this.emit('power_on'); } this.emit('power_restored'); }

  // Actions longues selon le contexte (null = action immédiate)
  longAction(key) {
    if (this.entry) return null;
    const s = this.screenId();
    if (key === 'PROBE') return { ms: LONG_MS.PROBE, fn: () => this.resetAll(), short: () => this.probeShort() };
    if (key === 'PM') return { ms: LONG_MS.PM, fn: () => this.displayTest(), short: () => this.toggleDir() };
    if (key === 'TSD' && this.mode === 'TSD') return { ms: LONG_MS.TSD, fn: () => this.nextTsd(), short: () => this.emit('noop', { key, why: 'tsd_short' }) };
    if (key === 'CLR') {
      if (s === 'DIS' || s === 'TSD3') return { ms: LONG_MS.CLR, fn: () => this.clearTotal(), short: () => { this.say('3 s pour effacer', 1200); this.emit('noop', { key, why: 'clr_short' }); } };
      if (s === 'TSD1' || s === 'TSD2') return { ms: LONG_MS.CLR, fn: () => this.swReset(), short: () => this.swButton() };
    }
    if (key === 'ENTER' && s === 'TIME') return { ms: LONG_MS.ENTER, fn: () => this.swReset(), short: () => this.swButton() };
    return null;
  }

  shortAction(key) {
    if (this.entry) return this.entryKey(key);
    if (this.calShow && key !== 'CAL' && key !== 'CALSET') this.calShow = null;
    switch (key) {
      case 'FRZ': return this.freeze();
      case 'DIS': return this.setMode('DIS');
      case 'TIME': return this.setMode('TIME');
      case 'TSD': return this.setMode('TSD');
      case 'CAL': return this.calKey();
      case 'CALSET': return this.openCalSet();
      case 'DISSET': return this.openDisSet();
      case 'TIMESET': return this.openTimeSet();
      case 'ENTER': return this.clearInter(); // CLR du bas : partiel à zéro immédiatement
      case 'CLR': return this.emit('noop', { key, why: 'screen' });
      default: return this.emit('noop', { key });
    }
  }

  setMode(m) {
    this.mode = m;
    this.emit('screen', { screen: this.screenId() });
  }
  nextTsd() { this.tsd = this.tsd % 4 + 1; this.emit('screen', { screen: this.screenId() }); }

  // SECTION DISTANCE : FRZ fige les deux affichages, « F » à gauche du total ;
  // en interne le partiel repart de zéro et le total continue. La moyenne est remise à zéro (SECTION TSD).
  freeze() {
    if (this.frz) { this.frz = null; return this.emit('frz_off', { kind: 'dist' }); }
    this.frz = { kind: 'dist', total: this.total, inter: this.inter };
    this.inter = 0;
    this.avg = { dist: 0, time: 0 };
    this.emit('frz_on', { kind: 'dist', clearsInt: true });
  }

  toggleDir() {
    this.dir = -this.dir;
    this.emit('dir', { dir: this.dir });
  }

  // PROBE : sonde 1 → sondes coupées → sonde 2 (si installée) → sonde 1
  probeShort() {
    const order = this.acc.probe2 !== 'none' ? ['1', 'off', '2'] : ['1', 'off'];
    const i = order.indexOf(this.probe);
    this.probe = order[(i + 1) % order.length];
    this.emit('probe', { probe: this.probe });
  }
  probeLabel() { return { off: 'P OFF', '1': 'P1', '2': 'P2' }[this.probe]; }

  // FONCTIONNEMENT : « 0 » pendant 3 s remet à zéro l'heure, le chrono, le total et le partiel.
  resetAll() {
    const before = this.total;
    this.total = 0; this.inter = 0; this.frz = null;
    this.sw = { running: false, start: 0, acc: 0, held: null };
    this.clockOffset = -this.simT; // heure 00:00:00
    this.avg = { dist: 0, time: 0 };
    this.emit('reset_all', { before });
  }

  // ESSAI D'AFFICHAGE : DIS, puis ± pendant 3 s ; n'importe quelle touche pour sortir.
  displayTest() {
    if (this.mode !== 'DIS') { this.emit('noop', { key: 'PM', why: 'test_mode' }); return; }
    this.test = true; // l'appui long ne change pas le sens de comptage (SIMULATION)
    this.emit('test_on');
  }

  clearTotal() { const before = this.total; this.total = 0; if (this.frz) this.frz.total = 0; this.emit('clear_total', { before }); }
  clearInter() { const before = this.inter; this.inter = 0; if (this.frz) this.frz.inter = 0; this.emit('clear_inter', { before }); }
  rzu(action = 'inter') { // télécommande : T008 au pied (partiel), T010 à main (total ou partiel)
    if (!this.on) return;
    if (action === 'inter') this.clearInter();
    else if (action === 'total') this.clearTotal();
    this.emit('rzu', { action });
  }

  // SECTION HEURE : CLR du bas = départ, puis alternativement chrono figé à l'écran (il continue
  // en interne) et chrono en direct ; 3 s = remise à zéro. Même fonctionnement sur TSD 1 avec le CLR du haut.
  swButton() {
    if (!this.sw.running) {
      this.sw.start = this.simT; this.sw.running = true; this.sw.held = null;
      return this.emit('sw_start', { value: this.sw.acc });
    }
    if (this.sw.held == null) { this.sw.held = this.swValue(); return this.emit('sw_hold', { value: this.sw.held }); }
    this.sw.held = null; this.emit('sw_live', { value: this.swValue() });
  }
  swReset() {
    this.sw = { running: false, start: this.simT, acc: 0, held: null };
    this.avg = { dist: 0, time: 0 }; // « la moyenne est remise à zéro quand le chrono est remis à zéro »
    this.emit('sw_reset', { running: false });
  }

  // ----- ÉTALONNAGE -----
  calKey() {
    if (!this.calShow) this.calShow = { idx: this.calSel, last: this.realT };
    else { this.calShow.idx = 1 - this.calShow.idx; this.calShow.last = this.realT; }
    this.emit('cal_show', { idx: this.calShow.idx, value: this.cal[this.calShow.idx] });
  }

  // ----- Saisies -----
  // Les chiffres entrent par la droite (SIMULATION : le mode d'emploi dit seulement « introduire »).
  startEntry(kind, digits, onSet, opts = {}) {
    this.entry = { kind, digits, val: 0, n: 0, onSet, title: opts.title || '', dec: opts.dec ?? 0, orig: opts.orig, fmt: opts.fmt || null };
  }
  entryKey(key) {
    const e = this.entry;
    if (key in DIGIT_OF) {
      const d = DIGIT_OF[key];
      e.val = (e.val * 10 + d) % Math.pow(10, e.digits); e.n++;
      this.err = null;
      return this.emit('digit', { d, kind: e.kind });
    }
    if (key === 'ENTER') return e.onSet(e.val);
    if (key === 'CLR') { // CLR du haut : erreur de saisie
      if (e.kind === 'disset') { e.val = 0; e.n = 0; return this.emit('disset_restart'); }
      this.entry = null; this.err = null;
      return this.emit(e.kind + '_cancel');
    }
    if (key === 'DIS' || key === 'TIME' || key === 'TSD') { // SIMULATION : changer d'écran abandonne la saisie
      this.entry = null; this.emit(e.kind + '_cancel');
      return this.shortAction(key);
    }
    return this.emit('noop', { key, why: 'entry' });
  }
  error(text = 'Erreur') { this.err = { text, until: this.realT + 2500 }; this.beep(); }

  // DIS SET : le total affiche 0,00 ; jusqu'à 5 chiffres ; CLR du bas valide ; CLR du haut = recommencer.
  openDisSet() {
    this.startEntry('disset', 5, (v) => {
      const before = this.total;
      this.total = v / 100;
      if (this.frz) this.frz.total = this.total;
      this.entry = null;
      this.emit('disset', { before, value: this.total });
    }, { title: 'DIS SET', dec: 2 });
    this.emit('disset_open');
  }

  // CAL SET : modifie le numéro affiché par CAL (sinon celui utilisé, SIMULATION). Moins de 100 : « Erreur ».
  openCalSet() {
    const idx = this.calShow ? this.calShow.idx : this.calSel;
    this.calShow = null;
    this.startEntry('calset', 4, (v) => {
      if (v < 100) { this.entry.val = 0; this.entry.n = 0; this.error(); return this.emit('cal_error', { value: v }); }
      const before = this.cal[idx];
      this.cal[idx] = v; this.entry = null;
      // le numéro qui vient d'être affiché et validé devient celui utilisé
      const changed = this.calSel !== idx; this.calSel = idx;
      if (changed) this.emit('calsel', { calSel: idx, value: v });
      this.emit('cal_set', { before, value: v, idx });
    }, { title: `CAL ${idx + 1}`, orig: this.cal[idx], idx });
    this.entry.idx = idx;
    this.emit('calset_open', { idx });
  }

  // TIME SET : jusqu'à 4 chiffres (HHMM) ; CLR du bas démarre l'heure ; heure invalide : « Erreur ».
  openTimeSet() {
    this.startEntry('timeset', 4, (v) => {
      const h = Math.floor(v / 100), m = v % 100;
      if (h > 23 || m > 59) { this.error(); return this.emit('time_error', { value: v }); }
      this.clockOffset = h * 3600 + m * 60 - this.simT;
      this.entry = null;
      this.emit('time_set', { tod: h * 3600 + m * 60 });
    }, { title: 'TIME SET' });
    this.emit('timeset_open');
  }

  // ----- Vue des deux afficheurs (structure neutre, rendue par device-ui.js) -----
  view() {
    if (!this.on) return { on: false };
    const v = { on: true, rows: [], head: [], msg: this.msg ? this.msg.text : null };
    v.head.push(this.probeLabel());
    v.head.push('C' + (this.calSel + 1));
    if (this.test) { v.title = 'TEST'; v.rows = [{ l: '', v: '88888', size: 'xl', mark: '8' }, { l: '', v: '88888', size: 'xl', mark: '8' }]; return v; }
    const e = this.entry;
    const totRow = (val) => ({ l: 'TOTAL', v: fmtDist(val, 2), size: 'xl', key: 'total', mark: (this.frz ? 'F' : '') + (this.dir < 0 ? '-' : '') });
    const intRow = { l: 'PARTIEL', v: fmtDist(this.shownInter(), 2), size: 'xl', key: 'inter' };
    if (e) {
      if (e.kind === 'disset') {
        const s = pad(e.val, 5);
        v.title = 'DIS SET';
        v.rows = [{ l: 'TOTAL', v: `${Number(s.slice(0, 3))}.${s.slice(3)}`, size: 'xl', inv: true, cursor: true }, intRow];
      } else if (e.kind === 'calset') {
        v.title = `CAL SET · C${e.idx + 1}`;
        v.rows = [{ l: `C${e.idx + 1}`, v: e.n ? pad(e.val, 4) : pad(e.orig, 4), size: 'xl', inv: true, cursor: true }, { l: '', v: e.n ? 'CLR bas = valider' : 'Tape le numéro', size: 's' }];
      } else if (e.kind === 'timeset') {
        const s = pad(e.val, 4);
        v.title = 'TIME SET';
        v.rows = [{ l: 'HEURE', v: e.n ? `${s.slice(0, 2)}:${s.slice(2)}:00` : '  :  :  ', size: 'l', inv: true, cursor: true }, { l: '', v: 'CLR bas = démarrer l’heure', size: 's' }];
      }
      if (this.err) v.msg = this.err.text;
      return v;
    }
    if (this.err) v.msg = this.err.text;
    if (this.calShow) {
      const i = this.calShow.idx;
      v.title = 'CAL';
      v.rows = [{ l: `C${i + 1}`, v: pad(this.cal[i], 4), size: 'xl', inv: true }, { l: '', v: i === this.calSel ? 'en service' : 'retenu dans 3 s', size: 's' }];
      return v;
    }
    const sp = String(Math.round(this.speed));
    const sw = { l: 'CHRONO', v: fmtMS(this.swShown()), size: 'xl', run: this.sw.running, key: 'sw', mark: this.sw.held != null ? '‖' : '' };
    const tod = { l: 'HEURE', v: fmtHMS(this.tod()), size: 'l', key: 'tod' };
    switch (this.screenId()) {
      case 'DIS': v.title = 'DIS'; v.rows = [totRow(this.shownTotal()), intRow]; break;
      case 'TIME': v.title = 'TIME'; v.rows = [tod, sw]; break;
      case 'TSD1': v.title = 'TSD 1'; v.rows = [sw, intRow]; break;
      case 'TSD2': v.title = 'TSD 2'; v.rows = [tod, intRow]; break;
      case 'TSD3': v.title = 'TSD 3'; v.rows = [totRow(this.shownTotal()), { l: 'VITESSE', v: sp, size: 'xl', unit: 'km/h', key: 'speed' }]; break;
      case 'TSD4': v.title = 'TSD 4'; v.rows = [{ l: 'MOYENNE', v: this.avgValue().toFixed(1), size: 'xl', unit: 'km/h', key: 'avg' }, intRow]; break;
    }
    return v;
  }

  remoteView() { return null; } // pas d'afficheur déporté sur le 303 PLUS

  // Sauvegarde / restauration (rejeu depuis une case)
  serialize() {
    const o = {};
    for (const k of ['on', 'cal', 'calSel', 'probe', 'dir', 'total', 'inter', 'mode', 'tsd', 'sw', 'clockOffset', 'avg', 'simT'])
      o[k] = JSON.parse(JSON.stringify(this[k]));
    return o;
  }
  restore(o) {
    for (const k in o) this[k] = JSON.parse(JSON.stringify(o[k]));
    if (!['DIS', 'TIME', 'TSD'].includes(this.mode)) this.mode = 'DIS';
    if (this.sw && this.sw.held === undefined) this.sw.held = null;
    this.entry = null; this.calShow = null; this.frz = null; this.test = false; this.err = null;
  }
}
