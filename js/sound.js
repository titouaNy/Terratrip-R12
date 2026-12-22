// Sons synthétisés (Web Audio), sans aucun fichier : ils marchent hors connexion.
// Clic des touches, bip du Terratrip, réussite / erreur, moteur de la R12 et graviers.
import { store } from './storage.js';

let ac = null, master = null, noiseBuf = null, brownBuf = null;
let engineOn = store.prefs().engine !== false;
const engineListeners = new Set();
let muted = store.prefs().sound === false;
const listeners = new Set();

/** Contexte audio, créé au premier geste de l'utilisateur (les navigateurs l'exigent). */
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // bruit brun : bruit blanc intégré, sans aigus — un grondement doux plutôt qu'un sifflement
    brownBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
    const b = brownBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < b.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// débloque l'audio au premier clic ou à la première touche
const unlock = () => { audio(); window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); };
if (typeof window !== 'undefined') { window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true); }

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  store.savePrefs(Object.assign(store.prefs(), { sound: !m }));
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.7, ac.currentTime, 0.05);
  listeners.forEach(fn => fn(m));
}
/** Baisse les autres sons pendant que la voix parle. */
export function duck(on) { if (master && !muted) master.gain.setTargetAtTime(on ? 0.22 : 0.7, ac.currentTime, on ? 0.08 : 0.3); }
export const onMute = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Moteur et graviers : réglables à part des autres sons. */
export const isEngineOn = () => engineOn;
export function setEngineOn(on) { engineOn = on; store.savePrefs(Object.assign(store.prefs(), { engine: on })); engineListeners.forEach(fn => fn(on)); }
export const onEngine = (fn) => { engineListeners.add(fn); return () => engineListeners.delete(fn); };

// enveloppe simple : montée rapide, descente exponentielle
function env(g, t, peak, dur, attack = 0.004) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(type, freq, dur, peak, when = 0, toFreq) {
  const a = audio(); if (!a || muted) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
  env(g, t, peak, dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

/** Clic mécanique d'une touche de l'appareil. */
export function click() {
  const a = audio(); if (!a || muted) return;
  const t = a.currentTime, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 1.2;
  env(g, t, 0.35, 0.025, 0.001); n.connect(f).connect(g).connect(master); n.start(t, Math.random()); n.stop(t + 0.04);
  tone('sine', 190, 0.03, 0.12);
}
/** Bip piézo du Terratrip (Erreur). */
export function beep() { tone('square', 2850, 0.16, 0.05); tone('square', 2850, 0.16, 0.05, 0.2); }
/** Réussite : deux notes montantes. */
export function ok() { tone('triangle', 784, 0.16, 0.18); tone('triangle', 1175, 0.28, 0.16, 0.11); }
/** Erreur ou pénalité : son grave et bref. */
export function bad() { tone('sawtooth', 220, 0.18, 0.06, 0, 150); }

/** Moteur de la R12 et graviers : à mettre à jour à chaque image ; stop() à la sortie.
 *  Son volontairement discret : grondement grave (bruit brun filtré) et note sinusoïdale douce qui suit le régime. */
export function engine() {
  let parts = null;
  const build = () => {
    const a = audio(); if (!a) return null;
    // grondement : bruit brun → passe-bas → volume
    const rum = a.createBufferSource(); rum.buffer = brownBuf; rum.loop = true;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 0.5;
    const rg = a.createGain(); rg.gain.value = 0;
    rum.connect(lp).connect(rg).connect(master);
    // note du moteur : sinus grave, très bas, avec une légère pulsation (les explosions)
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = 30;
    const og = a.createGain(); og.gain.value = 0;
    const lfo = a.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 15;
    const lfoG = a.createGain(); lfoG.gain.value = 0; lfo.connect(lfoG).connect(og.gain);
    o.connect(og).connect(master);
    // graviers : bruit blanc, bande médium étroite, très bas
    const nz = a.createBufferSource(); nz.buffer = noiseBuf; nz.loop = true;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.4;
    const hs = a.createBiquadFilter(); hs.type = 'lowpass'; hs.frequency.value = 1400;
    const ng = a.createGain(); ng.gain.value = 0;
    nz.connect(bp).connect(hs).connect(ng).connect(master);
    rum.start(); o.start(); lfo.start(); nz.start();
    return { rum, lp, rg, o, og, lfo, lfoG, nz, ng };
  };
  return {
    /** kmh : vitesse ; throttle 0..1 ; active : faux en pause */
    update(kmh, throttle, active = true) {
      if (!ac || ac.state !== 'running') return; // pas encore de geste utilisateur
      if (!parts) parts = build(); if (!parts) return;
      const t = ac.currentTime, on = active && !muted && engineOn;
      // boîte à 4 rapports : le régime monte dans chaque rapport puis retombe au passage du suivant
      const gears = [0, 22, 42, 65, 200];
      let k = 0; while (kmh > gears[k + 1]) k++;
      const frac = Math.min(1, (kmh - gears[k]) / (gears[k + 1] - gears[k] || 1));
      const rpm = kmh < 1 ? 850 : 1300 + frac * (k === 3 ? 1600 : 2200);
      const f = rpm / 30; // 4 cylindres : deux explosions par tour
      parts.o.frequency.setTargetAtTime(f, t, 0.15);
      parts.lfo.frequency.setTargetAtTime(f / 2, t, 0.15);
      parts.lp.frequency.setTargetAtTime(120 + rpm / 20 + throttle * 60, t, 0.2);
      parts.rg.gain.setTargetAtTime(on ? 0.05 + throttle * 0.03 : 0, t, 0.25);
      parts.og.gain.setTargetAtTime(on ? 0.012 + throttle * 0.008 : 0, t, 0.25);
      parts.lfoG.gain.setTargetAtTime(on ? 0.005 : 0, t, 0.25);
      parts.ng.gain.setTargetAtTime(on ? Math.min(0.025, kmh * 0.0005) : 0, t, 0.3);
    },
    stop() {
      if (!parts) return;
      const t = ac.currentTime;
      for (const g of [parts.rg, parts.og, parts.ng]) g.gain.setTargetAtTime(0, t, 0.08);
      const p = parts; parts = null;
      setTimeout(() => { try { p.rum.stop(); p.o.stop(); p.lfo.stop(); p.nz.stop(); } catch { /* déjà arrêté */ } }, 400);
    },
  };
}
