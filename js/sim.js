// Moteur d'une mise en situation (sans DOM) : voiture, Terratrip, roadbook, régularité, barème.
import { buildMap, Car, exitsAt, exitHeading, angDiff } from './world.js';
import { Terratrip } from './device.js';

export const BAREME = {
  label: 'Barème d’entraînement Copilote R12 — non officiel',
  note: 'Le règlement de ton édition du Bab el Raid n’a pas été vérifié : ces points servent seulement à comparer tes entraînements. Comme au Bab el Raid, moins tu as de points, mieux c’est.',
  nav_wrong: 100, case_missed: 300, cp_missed: 600, cp_max: 300,
  partial_missed: 20, total_cleared: 50, recal_missing: 30, recal_bad: 20, sw_top: 30, probe_off: 30, dev_off: 30,
  overspeed: 50, read_wrong: 10, cal_bad: 30,
};

export const CATS = { nav: 'Navigation', reg: 'Régularité', manip: 'Maîtrise de l’appareil', secu: 'Consignes et sécurité', crew: 'Équipage', info: 'Information' };

const fmtKm = (km) => km.toFixed(2).replace('.', ',');
export const fmtS = (s) => { s = Math.round(Math.abs(s)); const m = Math.floor(s / 60); return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`; };
export const ecartTxt = (d) => Math.round(d) === 0 ? 'pile à l’heure' : (d > 0 ? `${fmtS(d)} de retard` : `${fmtS(d)} d’avance`);

export class Run {
  constructor(scn, opts = {}) {
    this.scn = scn;
    this.opts = Object.assign({ mode: 'solo', guided: true, readCP: false, timeScale: 1 }, opts);
    this.map = buildMap(scn.map);
    const R = this.map.route;
    this.R = R;
    this.cases = [];
    R.nodes.forEach((id, ri) => {
      const node = this.map.nodes.get(id);
      if (node.nocase) return;
      const info = (scn.cases && scn.cases[id]) || {};
      const c = { n: this.cases.length + 1, node: id, ri, totalM: this.map.routeCum[ri], text: info.text || '', kind: info.kind || '', lm: node.lm || [], halt: !!node.halt };
      c.total = c.totalM / 1000;
      c.inEdge = ri > 0 ? R.edges[ri - 1] : null;
      c.outEdge = ri < R.edges.length ? R.edges[ri] : null;
      if (c.outEdge != null && info.cap) c.cap = Math.round(exitHeading(this.map, id, c.outEdge));
      this.cases.push(c);
    });
    this.cases.forEach((c, i) => { c.partial = i ? c.total - this.cases[i - 1].total : 0; });
    this.caseByNode = new Map(this.cases.map(c => [c.node, c]));
    const reg = scn.regularity;
    if (reg) {
      this.sector = { avg: reg.avg, fromRi: R.nodes.indexOf(reg.from), toRi: R.nodes.indexOf(reg.to), cps: reg.cps.slice(), startT: null, countdown: null, ended: false, startDev: 0 };
      this.cases.forEach(c => { const k = reg.cps.indexOf(c.node); if (k >= 0) c.cp = k + 1; });
    }
    this.triggers = (scn.events || []).map(ev => Object.assign({}, ev, { prog: this.map.routeCum[R.nodes.indexOf(ev.after)] + ev.at, done: false }));

    const cfg = this.opts.device || {};
    this.dev = new Terratrip({ caps: cfg.caps, acc: cfg.acc, cal: scn.deviceCal || [2196, 2196] });
    this.dev.clockOffset = scn.startTod || 9 * 3600;
    this.pulsesPerKm = scn.pulsesPerKm || 2196;
    this.car = new Car(this.map, R.edges[0], 0, 1);
    this.t = 0;
    this.nextRi = 1;
    this.offRoute = null;
    this.events = [];
    this.rec = new Map();
    this.snapshots = {};
    this.clears = [];
    this.pendingPartial = null;
    this.pendingRecal = null;
    this.halted = new Set();
    this.over = { t: 0, flagged: false };
    this.motionChecks = { probeOff: 0, devOff: 0, frz: 0, probeFlag: false, devFlag: false, frzFlag: false };
    this.announcements = [];
    this.rb = 0;
    this.finished = false;
    this.paused = false;
    this.fuse = null;
    this.question = null;
    this.forced = false;
    this.r12Odo0 = 84512.3;
    this.listeners = [];
    this.replayFrom = null;
    this.realT = 0;

    this.dev.onEvent(ev => this.onDevEvent(ev));
    if (this.opts.restore) this.applyRestore(this.opts.restore);
    else this.reachCase(this.cases[0], true);
  }

  on(fn) { this.listeners.push(fn); }
  log(cat, code, msg, pen = 0, extra = {}) {
    const ev = Object.assign({ t: this.t, odo: this.car.odo, cat, code, msg, pen, caseN: this.lastCase ? this.lastCase.n : 1 }, extra);
    this.events.push(ev);
    for (const fn of this.listeners) fn(ev);
    return ev;
  }

  // ---------- état dérivé ----------
  onTrack() {
    const e = this.R.edges[this.nextRi - 1];
    return this.car.edge === e && this.car.dir === 1;
  }
  progress() { // distance vraie le long du parcours (m) si sur le parcours
    if (!this.onTrack()) return null;
    return this.map.routeCum[this.nextRi - 1] + this.car.s;
  }
  nextCase() { return this.cases.find(c => c.ri >= this.nextRi) || null; }
  r12Odo() { return this.r12Odo0 + this.car.odo * 1.03 / 1000; }
  r12Speed() { return this.car.v * 3.6 * 1.05; }
  tod() { return ((this.scn.startTod || 0) + this.t) % 86400; }

  // ---------- boucle ----------
  advance(dtReal) {
    if (this.finished || this.paused) return;
    let dt = Math.min(0.25, dtReal) * (this.opts.timeScale || 1);
    while (dt > 1e-6) { const h = Math.min(0.05, dt); this.step(h); dt -= h; if (this.finished || this.paused) break; }
  }

  step(dt) {
    const car = this.car;
    // départ arrêté du secteur
    if (this.sector && this.sector.countdown != null) {
      car.target = 0;
      this.sector.countdown -= dt;
      if (this.sector.countdown <= 0) this.top();
    }
    // erreur imposée (scénario « Erreur de piste »)
    const fw = this.scn.forceWrong;
    if (fw && !this.forced && car.nextNode() === fw.node && car.distToNext() < 80) {
      const u = car.upcoming();
      const idx = u.list.findIndex(x => { const e = this.map.edges[x.edge]; return e.a === fw.to || e.b === fw.to; });
      if (idx >= 0) car.sel = idx - u.def;
    }
    const odo0 = car.odo;
    const passed = car.step(dt);
    for (const p of passed) this.handleNode(p);
    const d = car.odo - odo0;
    // impulsions de la sonde (fausses si le Terratrip est mal étalonné)
    this.dev.feed(dt, { p1: (d / 1000) * this.pulsesPerKm, p2: 0, gpsKm: d / 1000, gpsOk: true });
    this.t += dt;
    if (this.fuse && this.fuse.fixing != null) {
      this.fuse.fixing -= dt;
      if (car.v > 0.5) { this.fuse.fixing = null; this.log('info', 'fuse_abort', 'Remplacement du fusible interrompu : la voiture doit rester à l’arrêt.'); }
      else if (this.fuse.fixing <= 0) { this.fuse = { fixed: true }; this.dev.restorePower(); this.pendingRecal = { why: 'panne' }; this.log('info', 'fuse_ok', 'Fusible remplacé : le Terratrip se rallume (interrupteur resté sur marche). Il n’a rien compté pendant la panne : recale le total sur le prochain repère sûr.'); }
    }
    this.trackRoute();
    this.checkTriggers();
    this.checkSpeed(dt);
    this.checkMotion(dt);
    this.checkPartial();
  }

  handleNode({ node, from, to }) {
    const R = this.R;
    const ri = R.nodes.indexOf(node);
    if (this.scn.forceWrong && node === this.scn.forceWrong.node) this.forced = true;
    const n = this.map.nodes.get(node);
    if (n.halt && !this.halted.has(node) && to != null) {
      this.halted.add(node);
      const e = this.map.edges[to];
      this.car.s = this.car.dir > 0 ? 0 : e.len; this.car.v = 0; this.car.target = 0;
    }
    if (!this.offRoute && ri === this.nextRi && from === R.edges[ri - 1]) {
      const c = this.caseByNode.get(node);
      if (c) this.reachCase(c);
      if (to == null || ri === R.nodes.length - 1) { this.nextRi = ri + 1; return this.finish('arrivee'); }
      if (to !== R.edges[ri]) {
        const where = c ? `à la case ${c.n}` : `après la case ${this.lastCase.n} (embranchement non décrit au roadbook)`;
        this.log('nav', 'nav_wrong', `Mauvaise piste ${where}.`, BAREME.nav_wrong, { node });
      }
      this.nextRi = ri + 1;
      return;
    }
    if (this.offRoute && ri >= 0 && ri === this.nextRi - 1 && to === R.edges[ri]) {
      const c = this.caseByNode.get(node);
      this.log('info', 'repass', c ? `Retour sur le repère confirmé de la case ${c.n}.` : 'Retour à l’embranchement où la piste a été quittée.');
    }
    if (to == null && !this.offRoute) return;
    if (to == null) this.log('info', 'deadend', 'Fin de piste : demi-tour nécessaire.');
  }

  reachCase(c, start = false) {
    const prevRec = this.lastCase;
    this.lastCase = c;
    // numéro d'étalonnage de mesure (0100) : le total n'est pas en km, l'écart n'a pas de sens
    const measuring = this.dev.on && this.dev.activeCal() < 500;
    const devKm = this.dev.on && !measuring ? this.dev.total : null;
    const r = { n: c.n, t: this.t, odo: this.car.odo, devTotal: devKm, errM: devKm == null ? null : Math.round((devKm - c.total) * 1000), devOn: this.dev.on, measuring, rbSync: this.rb === c.n - 1 };
    this.rec.set(c.n, r);
    this.snapshots[c.ri] = { ri: c.ri, n: c.n, t: this.t, odo: this.car.odo, dev: this.dev.serialize(), sector: this.sector ? { startT: this.sector.startT, ended: this.sector.ended } : null };
    if (start) { this.log('info', 'start', `Départ – case ${c.n}.`); return; }
    this.log('info', 'case', `Case ${c.n} atteinte (${fmtKm(c.total)} km au roadbook${devKm != null ? `, Terratrip ${fmtKm(devKm)}` : measuring ? ', Terratrip en mesure d’étalonnage (0100)' : ', Terratrip éteint'}).`, 0, { errM: r.errM });
    if (!r.rbSync) this.log('manip', 'rb_desync', `Roadbook pas sur la case ${c.n} à son passage (case affichée : ${this.rb + 1}).`, 0);
    if (this.pendingRecal && devKm != null) {
      const ok = Math.abs(r.errM) <= 50;
      if (!ok) this.log('manip', 'recal_missing', `Total non recalé ${this.pendingRecal.why === 'panne' ? 'après la panne' : this.pendingRecal.why === 'clear' ? 'après l’effacement du total' : this.pendingRecal.why === 'cal' ? 'après l’étalonnage' : 'après le détour'} : écart de ${Math.abs(r.errM)} m à la case ${c.n}.`, BAREME.recal_missing);
      else this.log('info', 'recal_ok', `Terratrip recalé : écart de ${Math.abs(r.errM)} m seulement à la case ${c.n}.`);
      this.pendingRecal = null;
    }
    if (c.kind !== 'arrivee') this.pendingPartial = { n: c.n, odo: this.car.odo, devOn: this.dev.on };
    // régularité
    const S = this.sector;
    if (S && c.ri === S.fromRi && S.startT == null) {
      S.countdown = 15; this.car.target = 0;
      this.log('info', 'rs_wait', `Départ du secteur de régularité : TOP dans 15 s. Moyenne imposée ${S.avg} km/h.`);
    }
    if (S && c.cp && S.startT != null) {
      const actual = this.t - S.startT;
      const ideal = (this.map.routeCum[c.ri] - this.map.routeCum[S.fromRi]) / 1000 / S.avg * 3600;
      const delta = actual - ideal;
      const pen = Math.min(BAREME.cp_max, Math.round(Math.abs(delta)));
      const ev = this.log('reg', 'cp', `CP${c.cp} (case ${c.n}) : temps idéal ${fmtS(ideal)}, passage en ${fmtS(actual)} → ${ecartTxt(delta)}.`, pen, { cp: c.cp, ideal, actual, delta });
      r.cp = { cp: c.cp, ideal, actual, delta };
      if (this.opts.readCP) { this.question = { cp: c.cp, n: c.n, delta, ev }; this.paused = true; }
    }
    if (S && c.ri === S.toRi) S.ended = true;
  }

  answerQuestion(sec, sign) { // sign : +1 retard, −1 avance
    const q = this.question; if (!q) return;
    const guess = sec * sign;
    const ok = Math.abs(guess - q.delta) <= 5;
    this.log(ok ? 'info' : 'manip', 'read', `Lecture au CP${q.cp} : tu as annoncé ${ecartTxt(guess)}, réalité ${ecartTxt(q.delta)}${ok ? ' ✓' : ''}.`, ok ? 0 : BAREME.read_wrong);
    this.question = null; this.paused = false;
    return ok;
  }

  top() {
    const S = this.sector;
    S.countdown = null; S.startT = this.t; S.startDev = this.dev.on ? this.dev.total : 0;
    this.log('info', 'top', 'TOP départ ! Le chrono officiel du secteur démarre.');
    S.topChecked = false;
  }

  trackRoute() {
    if (this.finished) return; // arrivé : la voiture sort du tracé, ce n'est pas une erreur
    const car = this.car;
    const k = this.map.routeIndexOfEdge.get(car.edge);
    if (k != null && car.dir === 1 && k >= this.nextRi) { // raccourci : cases sautées
      for (const c of this.cases) if (c.ri >= this.nextRi && c.ri <= k) this.log('nav', 'case_missed', `Case ${c.n} manquée.`, BAREME.case_missed);
      this.nextRi = k + 1;
    }
    const on = this.onTrack();
    if (!on && !this.offRoute) {
      this.offRoute = { t: this.t, odo: car.odo, prog: this.lastProg ?? 0, from: this.lastCase ? this.lastCase.n : 1, reason: car.dir === -1 && k != null ? 'uturn' : 'branch' };
      this.log('nav', 'off', this.offRoute.reason === 'uturn' ? 'Demi-tour sur le parcours : tu roules à contresens du roadbook.' : 'Hors parcours : la voiture n’est plus sur la piste du roadbook.');
    } else if (on && this.offRoute) {
      const prog = this.progress();
      const detour = Math.max(0, (car.odo - this.offRoute.odo) - (prog - this.offRoute.prog));
      const lost = this.t - this.offRoute.t;
      this.log('nav', 'back', `Retour sur le parcours : détour de ${Math.round(detour)} m, ${fmtS(lost)} passées hors parcours.`, 0, { detour, lost });
      if (detour > 30) this.pendingRecal = { why: 'detour' };
      this.offRoute = null;
    }
    if (on) this.lastProg = this.progress();
  }

  checkTriggers() {
    const prog = this.progress();
    if (prog == null) return;
    for (const tr of this.triggers) {
      if (tr.done || prog < tr.prog) continue;
      tr.done = true;
      if (tr.type === 'fusible') { this.dev.cutPower(); this.fuse = { broken: true, fixing: null }; this.log('info', 'fuse', tr.text); }
      if (tr.type === 'troupeau') { this.car.lock = tr.duration; this.log('info', 'herd', tr.text); }
    }
  }
  fixFuse() {
    if (!this.fuse || !this.fuse.broken) return false;
    if (this.car.v > 0.5) return false;
    this.fuse.fixing = 20; return true;
  }

  checkSpeed(dt) {
    // délai de grâce de 5 s quand la limitation change (le temps de ralentir après le panneau)
    if (this.over.edge !== this.car.edge) { const prev = this.over.lim; this.over.edge = this.car.edge; this.over.lim = this.car.e.limit; if (prev != null && this.car.e.limit < prev) this.over.grace = 5; }
    if (this.over.grace > 0) { this.over.grace -= dt; return; }
    const lim = this.car.e.limit;
    const v = this.car.v * 3.6;
    if (v > lim + 3) {
      this.over.t += dt;
      if (this.over.t > 2 && !this.over.flagged) { this.over.flagged = true; this.log('secu', 'overspeed', `Excès de vitesse : ${Math.round(v)} km/h pour ${lim} km/h.`, BAREME.overspeed); }
    } else if (v < lim) { this.over.t = 0; this.over.flagged = false; }
  }

  checkMotion(dt) {
    const m = this.motionChecks, moving = this.car.v > 2;
    const dev = this.dev;
    if (moving && dev.on && dev.probe === 'off') { m.probeOff += dt; if (m.probeOff > 5 && !m.probeFlag) { m.probeFlag = true; this.log('manip', 'probe_off', 'Sonde désactivée (PROBE OFF) en roulant : le Terratrip ne compte plus.', BAREME.probe_off); } }
    else if (dev.probe !== 'off') { m.probeOff = 0; m.probeFlag = false; }
    if (moving && !dev.on && dev.powered) { m.devOff += dt; if (m.devOff > 5 && !m.devFlag) { m.devFlag = true; this.pendingRecal = { why: 'panne' }; this.log('manip', 'dev_off', 'Terratrip éteint en roulant : aucune distance n’est comptée.', BAREME.dev_off); } }
    else if (dev.on) { m.devOff = 0; m.devFlag = false; }
    if (moving && dev.frz && dev.frz.kind === 'dist') { m.frz += dt; if (m.frz > 90 && !m.frzFlag) { m.frzFlag = true; this.log('manip', 'frz_long', 'Affichage gelé (FRZ) depuis plus de 90 s en roulant : pense à relancer avec FRZ.', 0); } }
    else { m.frz = 0; m.frzFlag = false; }
    // chrono au TOP
    const S = this.sector;
    if (S && S.startT != null && !S.topChecked && this.t - S.startT > 8) {
      S.topChecked = true;
      const near = this.devEvents.filter(e => (e.type === 'sw_start' || (e.type === 'sw_reset' && e.running)) && Math.abs(e.runT - S.startT) <= 4);
      if (!near.length) this.log('manip', 'sw_top', 'Chrono du Terratrip non lancé au TOP (TSD 1 : CLR du haut ; ou TIME : CLR du bas).', BAREME.sw_top);
      else this.log('info', 'sw_ok', `Chrono lancé au TOP (écart ${Math.abs(near[0].runT - S.startT).toFixed(1)} s).`);
    }
  }

  checkPartial() {
    const p = this.pendingPartial;
    if (!p) return;
    const nc = this.nextCase();
    const far = this.car.odo - p.odo > 150 || (this.lastCase && this.lastCase.n !== p.n);
    if (!far) return;
    this.pendingPartial = null;
    if (!p.devOn || !this.dev.powered) return;
    const ok = this.clears.some(o => o >= p.odo - 60 && o <= p.odo + 150);
    const r = this.rec.get(p.n); if (r) r.partialOk = ok;
    if (!ok) this.log('manip', 'partial_missed', `Partiel non remis à zéro à la case ${p.n}${nc ? ` : la distance vers la case ${nc.n} sera fausse` : ''}.`, BAREME.partial_missed, { caseN: p.n });
    void nc;
  }

  get devEvents() { return this._devEvents || (this._devEvents = []); }

  onDevEvent(ev) {
    ev.runT = this.t; ev.odo = this.car.odo;
    this.devEvents.push(ev);
    const prog = this.progress();
    switch (ev.type) {
      case 'clear_inter': case 'rzu':
        if (ev.type === 'rzu' && ev.action === 'screen') break;
        this.clears.push(this.car.odo); break;
      case 'frz_on': if (ev.kind === 'dist' && ev.clearsInt) this.clears.push(this.car.odo); break;
      case 'clear_total':
        if (this.car.odo > 50) { this.log('manip', 'total_cleared', `TOTAL effacé (CLR du haut maintenu 3 s) à ${fmtKm(ev.before)} km : toutes les distances du roadbook sont perdues jusqu’au recalage (DIS SET).`, BAREME.total_cleared); this.pendingRecal = { why: 'clear' }; }
        break;
      case 'disset': {
        if (prog == null) { this.log('manip', 'recal_off', `DIS SET réglé à ${fmtKm(ev.value)} km hors parcours : recale plutôt sur un repère confirmé.`, 0); break; }
        const diff = Math.round((ev.value - prog / 1000) * 1000);
        if (Math.abs(diff) <= 30) this.log('info', 'recal', `Recalage DIS SET à ${fmtKm(ev.value)} km : correct (écart ${Math.abs(diff)} m).`);
        else this.log('manip', 'recal_bad', `Recalage DIS SET à ${fmtKm(ev.value)} km alors que tu étais à ${fmtKm(prog / 1000)} km du départ (écart ${Math.abs(diff)} m).`, BAREME.recal_bad);
        break;
      }
      case 'cal_set': {
        if (ev.value < 500) { this.log('info', 'cal_measure', `Numéro d’étalonnage ${String(ev.value).padStart(4, '0')} en C${ev.idx + 1} : mode mesure. Partiel à zéro sur la première borne, puis lis le partiel sur la seconde.`); this.measureCal = true; break; }
        const err = (ev.value / this.pulsesPerKm - 1) * 100;
        if (Math.abs(err) <= 0.6) this.log('info', 'cal_ok', `Étalonnage enregistré : ${ev.value} impulsions/km (erreur ${err.toFixed(1)} %).`);
        else this.log('manip', 'cal_bad', `Étalonnage enregistré : ${ev.value} impulsions/km, soit ${err.toFixed(1)} % d’erreur (${Math.round(Math.abs(err) * 10)} m par km).`, BAREME.cal_bad);
        if (this.measureCal) { this.measureCal = false; this.pendingRecal = { why: 'cal' }; }
        break;
      }
      case 'calsel': this.log('info', 'calsel', `Numéro d’étalonnage en service : C${ev.calSel + 1} (${ev.value}).`); break;
      case 'power_off': if (this.car.v > 1) this.log('manip', 'pwr', 'Terratrip éteint à l’interrupteur en roulant.', 0); break;
      case 'reset_all':
        this.clears.push(this.car.odo);
        if (this.car.odo > 50) { this.log('manip', 'total_cleared', `Tout remis à zéro (touche 0 / PROBE maintenue 3 s) à ${fmtKm(ev.before)} km : total, partiel, chrono et heure perdus. Recale avec DIS SET et TIME SET.`, BAREME.total_cleared); this.pendingRecal = { why: 'clear' }; }
        break;
    }
  }

  // ---------- commandes ----------
  setRb(i) { this.rb = Math.max(0, Math.min(this.cases.length - 1, i)); }
  announce(text, meta = {}) {
    const nc = this.nextCase();
    const prog = this.progress();
    const a = { id: this.announcements.length + 1, t: this.t, text, caseN: nc ? nc.n : null, distTrue: nc && prog != null ? Math.round(nc.totalM - prog) : null, confirmedT: null, meta };
    this.announcements.push(a);
    this.log('crew', 'announce', `Annonce : « ${text} »${a.distTrue != null ? ` (case ${a.caseN} réellement à ${a.distTrue} m)` : ''}.`);
    return a;
  }
  confirmAnnouncement() {
    const a = [...this.announcements].reverse().find(x => x.confirmedT == null);
    if (!a) return null;
    a.confirmedT = this.t;
    this.log('crew', 'confirm', `Pilote : « Compris » (${(a.confirmedT - a.t).toFixed(1)} s).`);
    return a;
  }

  // ---------- fin / débriefing ----------
  finish(why = 'abandon') {
    if (this.finished) return;
    this.finished = true;
    this.endWhy = why;
    if (why !== 'arrivee') {
      for (const c of this.cases) if (!this.rec.has(c.n)) this.log('nav', 'case_missed', `Case ${c.n} non atteinte.`, BAREME.case_missed);
    }
    if (this.sector) for (const c of this.cases) if (c.cp && !(this.rec.get(c.n) || {}).cp) this.log('reg', 'cp_missed', `CP${c.cp} (case ${c.n}) manqué.`, BAREME.cp_missed);
    if (this.offRoute) this.log('nav', 'end_off', 'Fin de l’exercice hors parcours.');
    this.log('info', 'end', why === 'arrivee' ? 'Arrivée.' : 'Exercice arrêté.');
  }

  report() {
    const by = {}; let total = 0;
    for (const k of Object.keys(CATS)) by[k] = 0;
    for (const e of this.events) { by[e.cat] = (by[e.cat] || 0) + (e.pen || 0); total += e.pen || 0; }
    const cases = this.cases.map(c => {
      const r = this.rec.get(c.n) || {};
      const ann = this.announcements.filter(a => a.caseN === c.n);
      return { n: c.n, total: c.total, partial: c.partial, reached: this.rec.has(c.n), t: r.t, errM: r.errM, partialOk: r.partialOk, rbSync: r.rbSync, devOn: r.devOn, announced: ann.length > 0, annDist: ann.length ? ann[ann.length - 1].distTrue : null, confirmed: ann.some(a => a.confirmedT != null), cp: r.cp };
    });
    const cps = cases.filter(c => c.cp).map(c => Object.assign({ n: c.n }, c.cp));
    // case où l'équipage a décroché : dernière case confirmée avant la première erreur de navigation ou de recalage
    const firstErr = this.events.find(e => (e.cat === 'nav' && e.pen) || e.code === 'off' || e.code === 'total_cleared' || e.code === 'recal_missing' || e.code === 'partial_missed');
    let drop = null;
    if (firstErr) {
      const n = firstErr.code === 'partial_missed' ? firstErr.caseN : firstErr.caseN;
      const c = this.cases.find(x => x.n === n);
      if (c && this.snapshots[c.ri]) drop = c.n;
    }
    const navOk = !this.events.some(e => e.cat === 'nav' && e.pen);
    const regOk = !this.sector || cps.every(c => Math.abs(c.delta) <= 30);
    const verdict = this.endWhy !== 'arrivee' ? 'Exercice non terminé' : (total === 0 ? 'Parfait' : (navOk && regOk && total <= 100 ? 'Réussi' : 'À retravailler'));
    if (verdict === 'Parfait') drop = null;
    return {
      scnId: this.scn.id, title: this.scn.title, mode: this.opts.mode, guided: this.opts.guided, replayFrom: this.replayFrom,
      date: Date.now(), duration: this.t, total, by, verdict, cases, cps, drop,
      events: this.events.map(e => ({ t: e.t, odo: e.odo, cat: e.cat, code: e.code, msg: e.msg, pen: e.pen, caseN: e.caseN })),
      snapshots: this.snapshots, announcements: this.announcements.length,
      annConfirmed: this.announcements.filter(a => a.confirmedT != null).length,
    };
  }

  // ---------- rejeu depuis une case ----------
  applyRestore(rs) {
    const c = this.cases.find(x => x.ri === rs.ri);
    const R = this.R;
    this.car = new Car(this.map, R.edges[rs.ri], 0, 1);
    this.car.odo = rs.odo;
    this.dev.restore(rs.dev);
    this.dev.total = c.total; this.dev.inter = 0;
    this.dev.on = true; this.dev.powered = true;
    this.t = rs.t;
    this.nextRi = rs.ri + 1;
    this.replayFrom = c.n;
    this.lastCase = c;
    this.halted = new Set(R.nodes.slice(0, rs.ri + 1));
    for (const tr of this.triggers) if (tr.prog <= this.map.routeCum[rs.ri]) tr.done = true;
    if (this.sector) {
      if (rs.sector && rs.sector.startT != null) { this.sector.startT = rs.sector.startT; this.sector.startDev = this.map.routeCum[this.sector.fromRi] / 1000; this.sector.topChecked = true; }
      if (rs.sector && rs.sector.ended) this.sector.ended = true;
    }
    for (const x of this.cases) if (x.ri < rs.ri) this.rec.set(x.n, { n: x.n, replaySkip: true });
    this.rb = c.n - 1;
    this.rec.set(c.n, { n: c.n, t: this.t, odo: this.car.odo, devTotal: c.total, errM: 0, devOn: true, rbSync: true });
    this.snapshots[c.ri] = rs;
    this.log('info', 'replay', `Rejeu depuis la case ${c.n} : Terratrip recalé à ${fmtKm(c.total)} km, partiel à zéro.`);
    if (this.sector && c.ri === this.sector.fromRi && this.sector.startT == null) { this.sector.countdown = 15; }
    else if (c.kind !== 'arrivee') this.pendingPartial = null;
  }

  // ---------- aide du mode guidé ----------
  live() {
    const S = this.sector;
    if (!S || S.startT == null || S.ended) return null;
    const elapsed = this.t - S.startT;
    const out = { elapsed, avg: S.avg };
    if (this.dev.on) {
      const d = this.dev.total - S.startDev;
      out.dDev = d; out.idealDev = d / S.avg * 3600; out.delta = elapsed - out.idealDev;
    }
    const prog = this.progress();
    if (prog != null) { const dT = (prog - this.map.routeCum[S.fromRi]) / 1000; out.dTrue = dT; out.deltaTrue = elapsed - dT / S.avg * 3600; }
    return out;
  }

  coach() {
    const tips = [];
    const nc = this.nextCase();
    const prog = this.progress();
    if (this.sector && this.sector.countdown != null) tips.push({ k: 'top', t: `TOP dans ${Math.ceil(this.sector.countdown)} s : passe sur TSD 1. Au TOP : CLR du haut (chrono) puis CLR du bas (partiel).` });
    if (this.offRoute) {
      const lc = this.lastCase;
      tips.push({ k: 'off', t: `Tu n’es plus sur la piste du roadbook. Reviens au dernier repère confirmé (case ${lc.n}, ${fmtKm(lc.total)} km), recale le total avec DIS SET et remets le partiel à zéro.` });
    } else if (nc && prog != null) {
      const rest = nc.totalM - prog;
      tips.push({ k: 'next', t: `Case ${nc.n} dans ${Math.max(0, Math.round(rest))} m (partiel attendu ${fmtKm(nc.partial)}).` });
      if (rest < -200) tips.push({ k: 'late', t: `La case ${nc.n} aurait dû arriver il y a ${Math.round(-rest)} m.` });
    }
    if (this.pendingPartial && this.dev.on && !this.clears.some(o => o >= this.pendingPartial.odo - 60)) tips.push({ k: 'reset', t: `Case ${this.pendingPartial.n} passée : remets le PARTIEL à zéro (CLR du bas).` });
    if (this.lastCase && this.dev.on && prog != null) {
      const err = Math.round((this.dev.total - prog / 1000) * 1000);
      if (Math.abs(err) > 40) tips.push({ k: 'err', t: `Ton total s’écarte de la distance réelle de ${Math.abs(err)} m (${err > 0 ? 'il compte trop' : 'il ne compte pas assez'}).` });
    }
    if (this.fuse && this.fuse.broken) tips.push({ k: 'fuse', t: this.fuse.fixing != null ? `Remplacement du fusible : ${Math.ceil(this.fuse.fixing)} s…` : 'Terratrip sans alimentation : arrête-toi et remplace le fusible. En attendant, utilise le compteur de la R12 et la montre.' });
    if (!this.dev.on && this.dev.powered && !(this.fuse && this.fuse.broken)) tips.push({ k: 'pwr', t: 'Terratrip éteint : rallume-le à l’interrupteur (touche I ou levier à droite du boîtier).' });
    if (this.car.deadEnd) tips.push({ k: 'dead', t: 'Fin de piste : fais demi-tour (U ou ↺).' });
    return tips;
  }
}

// Utilitaire pour le dessin des tulipes : angles relatifs des branches à une case.
export function tulipGeometry(run, c) {
  const map = run.map;
  const node = map.nodes.get(c.node);
  if (c.inEdge == null) { // départ : pas de piste d'arrivée
    const h0 = c.outEdge != null ? exitHeading(map, c.node, c.outEdge) : 0;
    return { branches: node.edges.map(e => ({ rel: angDiff(exitHeading(map, c.node, e), h0), out: e === c.outEdge })), entry: false };
  }
  const ex = exitsAt(map, c.node, c.inEdge);
  return { branches: ex.list.map(b => ({ rel: b.rel, out: b.edge === c.outEdge })), entry: true, hIn: ex.hIn };
}
