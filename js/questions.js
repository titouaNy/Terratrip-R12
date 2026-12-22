// Le panneau « Pose ta question à Bravette » : on touche le petit soleil, on choisit ou on écrit sa question, elle répond.
import { FAQ, THEMES, SANS_REPONSE, PAS_SURE, ECOUTE, ask, search, faq, answerTalk, suggested } from './faq.js';
import { say, stopVoice, isSpeaking, isVoiceOn, holdVoice, canSay } from './voice.js';
import { addSun } from './soleil.js';
import { stepLink, keysIn } from './lessons.js';
import { icon } from './ui.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Les touches citées ressortent dans le texte, aux couleurs du boîtier. */
const rich = (s) => esc(s).replace(/±/g, '+/-').replace(/CLR du (?:bas|haut)|(?:DIS|CAL|TIME) SET|\+\/-|\b(?:FRZ|CAL|TSD(?: \d)?|DIS|TIME|PROBE)\b/g, k => `<kbd${k.startsWith('CLR') ? ' class="r"' : ''}>${k}</kbd>`);
const item = (f) => `<li><button type="button" data-q="${f.id}"><span>${esc(f.q)}</span>${icon('arrow')}</button></li>`;
const list = (title, l) => `<h3>${esc(title)}</h3><ul>${l.map(item).join('')}</ul>`;

// son humeur dans le panneau : elle s'anime quand on écrit, et tourbillonne quand elle cherche
const mood = { level: 0, awake: .5 };
let box = null;
/** from : le bouton touché. start : où se trouve le soleil à cet instant ; il entre dans le panneau depuis là. */
export function openQuestions(from, start) {
  if (box) return;
  const hash = location.hash, sim = document.querySelector('.cd'), step = document.querySelector('#step h2');
  const here = step ? [step.textContent, keysIn(document.querySelector('#step').textContent)] : [];
  const pause = sim && sim.querySelector('#pause'), resume = pause && !pause.classList.contains('on');
  if (resume) pause.click(); // la voiture attend pendant qu'on lit
  holdVoice(true);
  box = document.createElement('dialog');
  box.className = 'bvq'; box.setAttribute('aria-labelledby', 'bvqT');
  box.innerHTML = `<header><div class="bvq-sun" aria-hidden="true"></div><h2 id="bvqT" tabindex="-1">Pose-moi ta question</h2><button type="button" class="bvq-x" aria-label="Fermer">✕</button></header>
    <form class="bvq-f" role="search"><input type="search" enterkeyhint="send" autocomplete="off" maxlength="160" aria-label="Ta question" placeholder="Écris-la ici"><button class="btn primary" type="submit">Demander</button></form>
    <div class="bvq-c" aria-live="polite"></div>`;
  document.body.append(box);
  const $ = (s) => box.querySelector(s), body = $('.bvq-c'), input = $('input');
  const show = (html) => { stopVoice(); body.innerHTML = html; body.scrollTop = 0; };
  const speak = (t, force) => say(t, { keep: true, panel: true, force, onSeg: (i) => body.querySelectorAll('[data-s]').forEach(p => p.classList.toggle('dit', Number(p.dataset.s) === i)) });

  const home = () => {
    const S = suggested(hash, ...here);
    show(list(S.here ? 'Pour ce que tu fais là' : 'On me demande souvent', S.list)
      + THEMES.map(([id, t]) => `<details><summary>${t}</summary><ul>${FAQ.filter(f => f.th === id).map(item).join('')}</ul></details>`).join(''));
  };
  const answer = (f) => {
    const link = f.lien || [stepLink(...f.lecon), 'Voir la leçon'], T = answerTalk(f), n = (f.etapes || []).length;
    const here = !sim && !hash.startsWith(link[0].split('/').slice(0, 3).join('/')); // un parcours en cours n'est pas quitté
    show(`<button type="button" class="bvq-b" data-home>← Les questions</button>
      <h3 class="bvq-q" tabindex="-1">${esc(f.q)}</h3>
      <p class="bvq-a" data-s="0">${rich(f.a)}</p>
      ${n ? `<ol${f.numeros === false ? ' class="puces"' : ''}>${f.etapes.map((e, k) => `<li data-s="${k + 1}"><span>${rich(e)}</span></li>`).join('')}</ol>` : ''}
      ${f.note ? `<p class="bvq-n" data-s="${n + 1}">${rich(f.note)}</p>` : ''}
      <div class="bvq-go">${canSay(T) ? '<button type="button" class="vx-btn" data-say><span class="vx-play">Écouter</span><span class="vx-stop">Arrêter</span></button>' : ''}${here ? `<a class="btn ghost" href="${link[0]}">${esc(link[1])}</a>` : ''}</div>
      ${list('À voir aussi', f.voir.map(faq))}`);
    const b = body.querySelector('[data-say]'); if (b) b.onclick = () => isSpeaking() ? stopVoice() : speak(T, true);
    $('.bvq-q').focus({ preventScroll: true });
    if (isVoiceOn() && canSay(T)) speak(T);
  };
  const unsure = (near) => {
    const t = near.length ? PAS_SURE : SANS_REPONSE;
    show(`<button type="button" class="bvq-b" data-home>← Les questions</button><p class="bvq-a" data-s="0">${t}</p>${near.length ? `<ul>${near.map(item).join('')}</ul>` : list('On me demande souvent', suggested().list)}`);
    if (isVoiceOn()) speak([t]);
  };

  $('form').onsubmit = (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return home(); input.blur(); const r = ask(t); think(); if (r.f) answer(r.f); else unsure(r.near); };
  input.oninput = () => { nod(1.06, .5); const l = search(input.value).filter(r => r.sure > .45).slice(0, 5); if (l.length) show(list('Tu veux dire', l.map(r => r.f))); else if (!input.value.trim()) home(); };
  const lively = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heat = (v) => { mood.level = v; clearTimeout(heat.t); heat.t = setTimeout(() => { mood.level = 0; }, 240); };
  const nod = (s, v) => { heat(v); if (lively) $('.bvq-sun').animate([{ scale: 1 }, { scale: s, translate: '0 2px' }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); };
  const think = () => { heat(.9); if (lively) $('.bvq-sun').animate([{ rotate: '0deg', scale: 1 }, { rotate: '-14deg', scale: .9, offset: .2 }, { rotate: '374deg', scale: 1.12, offset: .72 }, { rotate: '360deg', scale: 1 }], { duration: 780, easing: 'ease-in-out' }); };
  const close = () => box && box.close();
  box.addEventListener('click', (e) => {
    if (e.target === box) return close(); // à côté du panneau
    const q = e.target.closest('[data-q]'); if (q) return answer(faq(q.dataset.q));
    if (e.target.closest('[data-home]')) { input.value = ''; return home(); }
    if (e.target.closest('.bvq-x, a[href]')) close();
  });
  for (const t of ['keydown', 'keyup']) box.addEventListener(t, (e) => e.stopPropagation()); // les touches tapées ici ne vont pas au Terratrip
  window.addEventListener('hashchange', close);
  box.addEventListener('close', () => {
    window.removeEventListener('hashchange', close);
    stopVoice(); box.remove(); box = null; holdVoice(false);
    document.documentElement.classList.remove('bvq-open');
    if (resume && pause.isConnected && pause.classList.contains('on')) pause.click();
    if (from && from.isConnected) from.focus({ preventScroll: true });
  });
  document.documentElement.classList.add('bvq-open');
  home(); box.showModal();
  const sun = $('.bvq-sun'); addSun(sun, { alive: true, mood });
  if (isVoiceOn()) speak([ECOUTE]);
  if (start && !matchMedia('(prefers-reduced-motion: reduce)').matches) { // elle vole de l'écran jusqu'au panneau
    const r = sun.getBoundingClientRect(), x = start.x - r.left - r.width / 2, y = start.y - r.top - r.height / 2, k = start.r * 3.24 / r.width;
    const p = (u, s, sx = 1, sy = 1) => ({ transform: `translate(${x * (1 - u)}px,${y * (1 - u) + Math.sin(u * Math.PI) * 34}px) scale(${s * sx},${s * sy})` });
    sun.animate([p(0, k), { ...p(.08, k, 1.15, .84), offset: .14 }, { ...p(.6, k + (1 - k) * .7, .92, 1.1), offset: .42 }, { ...p(1, 1, 1.14, .86), offset: .66 }, { ...p(1, 1, .95, 1.05), offset: .82 }, p(1, 1)], { duration: 720, easing: 'ease-in-out' });
  }
  (matchMedia('(hover: hover) and (pointer: fine)').matches ? input : $('#bvqT')).focus(); // au téléphone, le clavier ne s'ouvre que si on touche le champ
}
