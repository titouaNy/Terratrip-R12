// Voix qui guide : les consignes sont enregistrées d'avance (dossier voix/), avec la même voix partout et hors connexion.
// La voix de l'appareil ne sert que si elle est sélectionnée ou si la banque est vide.
import { CLIPS } from './voix.js';
import { store } from './storage.js';
import { isMuted, setMuted, onMute, duck } from './sound.js';

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
export const RATES = [{ v: 0.85, label: 'Lente' }, { v: 1, label: 'Normale' }, { v: 1.2, label: 'Rapide' }];

// ---------------------------------------------------------------- texte → parole (fonctions pures)
const SAY = [
  [/« ?- ?»/g, 'moins'], [/ ?↔ ?/g, ' ou '], [/ > /g, ' est plus grand que '], [/ < /g, ' est plus petit que '], [/ · /g, ', '], [/ − /g, ' moins '], [/ \+(?=[ .]|$)/g, ' plus'], [/(\d)…(\d)/g, '$1 à $2'], [/…(?=\s*(?:\)|,|[a-zà-ü]))/g, ','],
  [/CLR du bas \(ENTER\)/g, 'C L R du bas'], [/\s*\(CLR du bas\)/g, ', touche C L R du bas'],
  [/\b(FRZ|CAL SET|CAL|TSD|DIS SET|DIS|TIME SET|TIME|PROBE) \(\d\)/g, '$1'],
  [/\+\/− \(9\)/g, 'plus moins'], [/±/g, 'plus moins'],
  [/\bTSD (\d)/g, 'T S D $1'], [/\bTSD\b/g, 'T S D'], [/\bFRZ\b/g, 'F R Z'], [/\bCLR\b/g, 'C L R'],
  [/\bDIS SET\b/g, 'D I S sète'], [/\bDIS\b/g, 'D I S'], [/\bCAL SET\b/g, 'Cal sète'], [/\bCAL\b/g, 'Cal'],
  [/\bTIME SET\b/g, 'Taïme sète'], [/\bTIME\b/g, 'Taïme'], [/\bPROBE\b/g, 'Probe'], [/\bENTER\b/g, 'Enter'],
  [/\bTOP\b/g, 'top'], [/\bPLUS\b/g, 'plus'], [/\bTOUT\b/g, 'tout'], [/\bOFF\b/g, 'off'], [/\bSET\b/g, 'sète'], [/\bTOTAL\b/g, 'total'], [/\bPARTIEL\b/g, 'partiel'], [/\bGAUCHE\b/g, 'gauche'], [/\bDROITE\b/g, 'droite'],
  [/\bC([12])\b/g, 'C $1'], [/\bCP ?(\d)/g, 'contrôle $1'], [/\bCP\b/g, 'contrôle'], [/\bXP\b/g, 'points'], [/\bR12\b/g, 'R 12'],
  [/(\d) ?km\/h/g, '$1 kilomètres-heure'], [/km\/h/g, 'kilomètres-heure'], [/imp\.\/km/g, 'impulsions par kilomètre'],
  [/(\d) ?km\b/g, '$1 kilomètres'], [/(\d) ?min\b/g, '$1 minutes'], [/(\d) ?m\b/g, '$1 mètres'], [/(\d) ?s\b(?![’'])/g, '$1 secondes'],
  [/≈/g, ' environ '], [/÷/g, ' divisé par '], [/×/g, ' fois '], [/ = /g, ' égale '], [/≥/g, ' au moins '], [/(\d) ?→ ?(?=\d)/g, '$1, soit '], [/→/g, ', '],
  [/n°/g, 'numéro'], [/(\d) %/g, '$1 pour cent'], [/−(\d)/g, 'moins $1'], [/\+(\d)/g, 'plus $1'],
  [/[«»✓✗✔💡▶↺▸◀⋮]/gu, ' '], [/ ?\/ ?/g, ' ou '], [/[()]/g, ', '], [/…/g, '.'],
];
/** Prépare un texte pour l'oreille : unités en toutes lettres, sigles épelés, symboles enlevés. */
export function speakable(text) {
  let s = String(text ?? '').replace(/[\u00a0\u202f]/g, ' ');
  for (const [re, to] of SAY) s = s.replace(re, to);
  return s.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/,(\s*,)+/g, ',').replace(/,\s*([.!?:;])/g, '$1').replace(/([.!?:;])(\s*[.,])+/g, '$1').trim();
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
/** Texte à lire d'un bout de page : les blocs deviennent des phrases, « Pour aller plus loin » n'est pas lu. */
export function htmlToText(html) {
  return String(html ?? '')
    .replace(/<details[\s\S]*?<\/details>/g, '')
    .replace(/<\/dt>/g, ' : ').replace(/<\/b>(?=[A-ZÉÀ])/g, ' : ')
    .replace(/<small[^>]*>/g, ', ').replace(/<\/(p|li|dd|div|h[1-4]|span)>|<br\s*\/?>/g, (m) => m === '</span>' ? ' ' : '. ')
    .replace(/<[^>]+>/g, '').replace(/&(\w+);/g, (m, k) => ENT[k] ?? ' ')
    .replace(/\s+/g, ' ').replace(/([.!?:;])(\s*\.)+/g, '$1').replace(/\s+([.,])/g, '$1').trim();
}
/** Coupe en phrases courtes : certaines voix s'arrêtent au milieu d'un texte de plus de 15 secondes. */
export function chunks(text, max = 180) {
  const out = [];
  for (const p of String(text).match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+|$)/g) || []) {
    const s = p.trim(); if (!s) continue;
    const last = out[out.length - 1];
    if (last && (last + ' ' + s).length <= max && !/[.!?]$/.test(last)) out[out.length - 1] = last + ' ' + s;
    else if (s.length <= max) out.push(s);
    else { let cur = ''; for (const w of s.split(/(?<=[,:;])\s+/)) { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } if (cur) out.push(cur); }
  }
  return out;
}
/** Regroupe les phrases d'un même bloc : dites d'un seul souffle, elles sonnent plus naturel. */
export function flow(text, max = 240) {
  const out = [];
  for (const p of chunks(text)) { const k = out.length - 1; if (k >= 0 && (out[k] + ' ' + p).length <= max) out[k] += ' ' + p; else out.push(p); }
  return out;
}
/** Nom de fichier d'une phrase enregistrée (FNV-1a sur la phrase prête à dire). */
export function clipId(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
const hasClip = (s) => CLIPS.has(clipId(s));
const isFr = (v) => /^fr([-_]|$)/i.test(v.lang || '');
/** Meilleure voix française d'une liste : le choix de la personne d'abord, puis les voix naturelles, puis celles de France. */
export function pickVoice(list, name, online = true) {
  const fr = list.filter(v => isFr(v) && (online || v.localService));
  const chosen = fr.find(v => v.name === name);
  if (chosen) return chosen;
  const score = (v) => (/natural|neural|premium|enhanced|amélior/i.test(v.name) ? 8 : 0) + (/^fr[-_]fr/i.test(v.lang) ? 4 : 0) + (/google|siri|audrey|thomas|denise/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
  return fr.sort((a, b) => score(b) - score(a))[0] || null;
}

// ---------------------------------------------------------------- état
let on = store.prefs().voice !== false;
let speaking = false;
let current = null, next = null; // un seul morceau en cours, une seule destination en attente
let pending = null; // texte en attente du premier geste (les navigateurs refusent de parler avant)
let last = '', lastOpts = {}; // dernier texte de la page, pour « Réécouter »
const listeners = new Set();
const emit = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('speaking', speaking); listeners.forEach(fn => fn()); };
export const onVoice = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const player = typeof Audio !== 'undefined' && CLIPS.size ? new Audio() : null;
export const voiceSupported = () => !!(synth || player);
export const isVoiceOn = () => on && !isMuted();
export const isSpeaking = () => speaking;
/** Phrase enregistrée en cours de lecture, pour l'animation (js/soleil.js) : fichier et position en secondes. */
export const nowPlaying = () => speaking && player && player.src && !player.paused ? { url: player.src, time: player.currentTime } : null;
export const frenchVoices = () => synth ? synth.getVoices().filter(isFr) : [];
/** Vrai si l'appareil a des voix mais aucune en français. */
export const noFrench = () => { if (!synth) return true; const l = synth.getVoices(); return l.length > 0 && !l.some(isFr); };

export function setVoiceOn(v) {
  on = !!v; store.savePrefs(Object.assign(store.prefs(), { voice: on }));
  if (on && isMuted()) setMuted(false);
  if (!on) stopVoice();
  emit();
}
export const voiceRate = () => { const r = Number(store.prefs().voiceRate); return RATES.some(x => x.v === r) ? r : 1; };
export function setVoiceRate(r) { store.savePrefs(Object.assign(store.prefs(), { voiceRate: Number(r) })); emit(); }
export function setVoiceName(n) { store.savePrefs(Object.assign(store.prefs(), { voiceName: n })); emit(); }

const setSpeaking = (v) => { if (speaking === v) return; speaking = v; duck(v); emit(); };

// ---------------------------------------------------------------- phrases enregistrées
const blobs = new Map();
// Le lecteur peut rester ouvert pendant le remplacement de toute la banque hors ligne.
if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const obsolete = Promise.allSettled([...blobs.values()]);
    blobs.clear();
    // Une URL en cours de chargement reste valide jusqu’à la fin de la lecture.
    Promise.all([obsolete, current?.finished]).then(([urls]) => {
      for (const url of urls) if (url.status === 'fulfilled') URL.revokeObjectURL(url.value);
    });
  });
}
/** Les MP3 comprennent déjà une respiration. Une distance et sa direction forment une seule annonce. */
export function pauseMs(part, next, rate = 1) {
  if (!next) return 0;
  if (part.seg !== next.seg) return Math.round(235 / rate);
  if (/^(?:Dans|Prochaine case dans) \d/.test(part.p)) return 0;
  return Math.round((/[?!]$/.test(part.p) ? 135 : 65) / rate);
}
function clip(s) {
  const id = clipId(s);
  if (!blobs.has(id)) {
    const request = fetch(`voix/${id}.mp3`).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(b => URL.createObjectURL(b)).catch(e => {
      if (blobs.get(id) === request) blobs.delete(id);
      throw e;
    });
    blobs.set(id, request);
  }
  return blobs.get(id);
}
const partsOf = (text) => (Array.isArray(text) ? text : [text]).flatMap((t, seg) => { const s = speakable(t), f = own() ? flow(s) : null; return (f && f.every(hasClip) ? f : chunks(s)).map(p => ({ p, seg })); });
/** La voix enregistrée est utilisée, sauf si une voix de l'appareil a été choisie. */
const own = () => !!player && !store.prefs().voiceName;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Installer les écouteurs avant play(), y compris pour les MP3 très courts.
function playFile(job, url) {
  return new Promise((resolve, reject) => {
    const done = error => {
      if (job.release !== done) return;
      job.release = player.onended = player.onerror = null;
      if (error) reject(error); else resolve();
    };
    job.release = done;
    player.onended = player.onerror = () => done();
    player.src = url;
    player.playbackRate = voiceRate();
    player.preservesPitch = true;
    player.play().catch(done);
  });
}

// Soumettre une seule phrase à la fois pour ne pas avoir à annuler la synthèse en pleine phrase.
function speakPart(job, part, voice) {
  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(part.p);
    job.utterance = u; // Chrome peut perdre une phrase sans référence active.
    u.lang = voice?.lang || 'fr-FR';
    if (voice) u.voice = voice;
    u.rate = voiceRate();
    job.release = u.onend = resolve;
    u.onerror = e => reject(e);
    synth.speak(u);
  });
}

async function read(job) {
  const { text, opts } = job, parts = partsOf(text), recorded = own();
  if (!parts.length || (recorded && !parts.some(({ p }) => hasClip(p)))) return false;
  const voice = recorded ? null : pickVoice(frenchVoices(), store.prefs().voiceName, typeof navigator === 'undefined' || navigator.onLine !== false);
  if (!recorded && !voice) return true;
  if (!recorded) await wait(60); // délai après cancel() sur certains navigateurs
  for (let i = 0; i < parts.length && job === current && !job.obsolete; i++) {
    const part = parts[i], after = parts[i + 1];
    let url;
    if (recorded) {
      if (hasClip(part.p)) url = await clip(part.p).catch(() => null);
      if (job !== current || job.obsolete) return false;
      if (after && hasClip(after.p)) clip(after.p).catch(() => {});
    }
    if (!i || part.seg !== parts[i - 1].seg) opts.onSeg?.(part.seg);
    if (recorded && !url) {
      await wait(Math.min(5000, part.p.length * 55));
      continue;
    }
    try {
      if (recorded) await playFile(job, url);
      else await speakPart(job, part, voice);
    } catch (e) {
      if (e.name === 'NotAllowedError' || e.error === 'not-allowed') {
        if (job === current && !job.obsolete) pending = [text, opts];
        return false;
      }
      if (!recorded) return false;
    } finally { job.release = job.utterance = null; }
    if (job !== current || job.obsolete) return false;
    const gap = recorded && pauseMs(part, after, player.playbackRate);
    if (gap) await wait(gap);
  }
  return !job.obsolete;
}

function start(job) {
  current = job;
  setSpeaking(true);
  read(job).catch(() => false).then(completed => {
    if (current !== job) return;
    current = null;
    job.resolve(completed);
    if (!job.obsolete) job.opts.onSeg?.(-1);
    if (next) {
      const waiting = next; next = null;
      start(waiting);
    } else setSpeaking(false);
    if (completed && !job.obsolete) job.opts.onEnd?.();
  });
}

/** Détache l’ancienne page immédiatement. Le son déjà lancé peut aller à son terme. */
function retire(interrupt) {
  pending = null;
  if (next) { next.resolve(false); next = null; }
  const job = current;
  if (!job) return;
  if (!job.obsolete) job.opts.onSeg?.(-1);
  job.obsolete = true;
  if (!interrupt && job.release) return;
  current = null;
  job.release?.();
  if (job.utterance) synth.cancel();
  if (player && !player.paused) player.pause();
  job.resolve(false);
  setSpeaking(false);
}

function run(text, opts) {
  retire(opts.interrupt);
  const job = { text, opts };
  job.finished = new Promise(resolve => { job.resolve = resolve; });
  if (current) next = job;
  else start(job);
  return job.finished;
}
const activated = () => { const a = typeof navigator !== 'undefined' && navigator.userActivation; return a ? a.hasBeenActive : true; };

let held = false; // le panneau de questions est ouvert : seule sa réponse est dite
export function holdVoice(v) { held = !!v; if (held) stopVoice(); }
/** Vrai si ce texte peut être entendu en entier : phrases enregistrées, ou voix de l'appareil si elle a été choisie. */
export const canSay = (text) => own() ? partsOf(text).every(({ p }) => hasClip(p)) : !!pickVoice(frenchVoices());

/** Termine le morceau en cours puis lit la demande la plus récente. La promesse permet aux démonstrations d'attendre la voix. */
export function say(text, opts = {}) {
  if (!text) return;
  if (!opts.keep) { last = text; lastOpts = { onSeg: opts.onSeg }; if (typeof document !== 'undefined') document.documentElement.classList.toggle('vx-none', own() && !partsOf(text).some(x => hasClip(x.p))); }
  if (held && !opts.panel) return;
  if (opts.quiet || !voiceSupported() || (!isVoiceOn() && !opts.force)) return;
  if (!activated()) { pending = [text, opts]; return; }
  return run(text, opts);
}
/** Pause, arrêt volontaire, son coupé ou application en arrière-plan. */
export function stopVoice() { retire(true); }
/** Une navigation ne coupe pas le morceau audible et oublie le reste de la page. */
export function resetVoice() { retire(false); last = ''; lastOpts = {}; }
/** Bouton « Écouter » : relit la page, ou arrête si la voix parle. */
export function replay() { if (speaking) return stopVoice(); if (last) say(last, { force: true, ...lastOpts }); }

const ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
/** Bouton « Écouter » à poser dans une page ; il devient « Arrêter » pendant que la voix parle. */
export const listenButton = (label = 'Écouter') => voiceSupported() ? `<button type="button" class="vx-btn" data-vx="replay">${ICON}<span class="vx-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="vx-play">${label}</span><span class="vx-stop">Arrêter</span></button>` : '';

/** Réglages de la voix, dans le bloc « Affichage et voix ». */
export function voicePanel() {
  if (!voiceSupported()) return '<p class="small">Ce navigateur ne sait pas lire les textes à voix haute. Essaie avec Chrome ou Edge.</p>';
  const r = voiceRate(), list = frenchVoices(), name = store.prefs().voiceName, cur = name || !player ? pickVoice(list, name) : null;
  return `<div class="disp-row"><span class="disp-l" id="vxL">Voix qui guide</span>
      <div class="disp-seg" role="group" aria-labelledby="vxL">
        <button type="button" data-vx-on="1" aria-pressed="${isVoiceOn()}"><span>Activée</span><small>Les consignes sont lues</small></button>
        <button type="button" data-vx-on="0" aria-pressed="${!isVoiceOn()}"><span>Coupée</span><small>Tout reste écrit</small></button>
      </div></div>
    ${player ? '<p class="small">La voix de l’application est générée par IA et enregistrée pour une écoute hors connexion.</p>' : ''}
    <div class="disp-row"><span class="disp-l" id="vxR">Vitesse de la voix</span>
      <div class="disp-seg" role="group" aria-labelledby="vxR">${RATES.map(x => `<button type="button" data-vx-rate="${x.v}" aria-pressed="${x.v === r}"><span>${x.label}</span></button>`).join('')}</div></div>
    ${list.length > (player ? 0 : 1) ? `<div class="disp-row"><label class="disp-l" for="vxV">Choix de la voix</label><select id="vxV" class="disp-sel">${player ? `<option value="">Voix de l’application (conseillée)</option>` : ''}${list.map(v => `<option${v === cur ? ' selected' : ''}>${v.name.replace(/[&<>"]/g, '')}</option>`).join('')}</select></div>` : ''}
    ${!player && noFrench() ? '<p class="warn-t vx-no">Aucune voix française n’est installée sur cet appareil. Sur Android : Paramètres, puis Synthèse vocale, puis installe le français. Sur Windows : Paramètres, Heure et langue, Voix.</p>' : ''}`;
}
export function bindVoicePanel(root, rerender) {
  const test = 'Voilà ma voix. Je te guide pendant les leçons et sur la piste.';
  root.querySelectorAll('[data-vx-on]').forEach(b => { b.onclick = () => { setVoiceOn(b.dataset.vxOn === '1'); rerender(); say(test, { keep: true }); }; });
  root.querySelectorAll('[data-vx-rate]').forEach(b => { b.onclick = () => { setVoiceRate(b.dataset.vxRate); rerender(); say(test, { keep: true }); }; });
  const s = root.querySelector('#vxV'); if (s) s.onchange = () => { setVoiceName(s.value); say(test, { keep: true }); };
}

if (voiceSupported() && typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-vx="replay"]')) replay(); });
  // premier geste : dit le texte en attente, sauf si ce geste change de page
  const first = () => setTimeout(() => { if (pending && isVoiceOn()) { const [t, o] = pending; pending = null; run(t, o); } }, 250);
  window.addEventListener('pointerup', first); window.addEventListener('keyup', first);
  // la voix se tait quand l'app passe en arrière-plan
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoice(); });
  onMute((m) => { if (m) stopVoice(); emit(); });
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', emit);
}
