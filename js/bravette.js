// Présentation de Bravette, la coach : à la première ouverture, puis à la demande depuis l'aide.
import { say, stopVoice, isVoiceOn, voiceSupported } from './voice.js';
import { addSun } from './soleil.js';
import { INTRO } from './paroles.js';
import { store } from './storage.js';
import { icon } from './ui.js';

export const metBravette = () => !!store.prefs().bravette;

/** next : adresse ouverte par « Commencer ». */
export function renderBravette(root, go, next) {
  const mute = !voiceSupported() || !isVoiceOn();
  root.innerHTML = `<section class="bv${mute ? ' bv-lu' : ''}" aria-labelledby="bvT">
    <div class="bv-sun" aria-hidden="true"></div>
    <h1 id="bvT">Bravette</h1>
    <div class="bv-say">
      <p class="bv-hello">Ta coach pour le raid</p>
      ${INTRO.map(t => `<p class="bv-l">${t}</p>`).join('')}
    </div>
    <div class="bv-go">
      <button class="btn primary bv-play" type="button">${icon('play')} Faire connaissance</button>
      <button class="btn primary bv-start" type="button">Commencer ${icon('arrow')}</button>
      <button class="btn ghost bv-again" type="button">${icon('replay')} Réécouter</button>
      <button class="bv-skip" type="button">Passer</button>
    </div>
  </section>`;
  const $ = (s) => root.querySelector(s), box = $('.bv'), lines = [...root.querySelectorAll('.bv-l')];
  addSun($('.bv-sun'), { alive: true });
  document.documentElement.classList.add('in-bravette');
  const speak = () => {
    if (!isVoiceOn()) { box.classList.add('bv-lu'); return; }
    box.classList.remove('bv-lu'); box.classList.add('bv-dit');
    let heard = false;
    say(INTRO, {
      onSeg: (i) => { heard = true; if (i >= 0) lines.forEach((p, k) => p.classList.toggle('on', k === i)); },
    });
    setTimeout(() => { if (!heard) box.classList.add('bv-lu'); }, 1500); // voix indisponible : le texte s'affiche
  };
  const leave = (to) => { store.savePrefs(Object.assign(store.prefs(), { bravette: true })); stopVoice(); go(to); };
  $('.bv-play').onclick = () => { speak(); $('.bv-start').focus({ preventScroll: true }); };
  $('.bv-again').onclick = speak;
  $('.bv-start').onclick = () => leave(next);
  $('.bv-skip').onclick = () => leave('#/');
  return () => document.documentElement.classList.remove('in-bravette');
}
