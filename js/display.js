// Affichage : mode simple (par défaut) et taille du texte, enregistrés sur l'appareil.
import { store } from './storage.js';
import { voicePanel, bindVoicePanel } from './voice.js';

export const TEXT_SIZES = [
  { n: 1, label: 'Normal', short: 'A' },
  { n: 2, label: 'Grand', short: 'A+' },
  { n: 3, label: 'Très grand', short: 'A++' },
];

const listeners = new Set();

/** Mode simple : moins de menus, un parcours guidé pas à pas. Activé tant qu'on ne l'a pas coupé. */
export function isSimple() { return store.prefs().simple !== false; }
/** Taille du texte : 1 normal, 2 grand (par défaut), 3 très grand. */
export function textSize() { const n = Number(store.prefs().textSize); return n >= 1 && n <= 3 ? n : 2; }

export function setSimple(on) { save({ simple: !!on }); }
export function setTextSize(n) { save({ textSize: Math.max(1, Math.min(3, Number(n) || 2)) }); }
export function nextTextSize() { setTextSize(textSize() % 3 + 1); }
export function onDisplay(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function save(p) { store.savePrefs(Object.assign(store.prefs(), p)); applyDisplay(); listeners.forEach(fn => fn()); }

/** Pose les classes sur <html> : .simple et .ts-1/2/3. */
export function applyDisplay() {
  if (typeof document === 'undefined') return;
  const c = document.documentElement.classList;
  c.toggle('simple', isSimple());
  for (const t of TEXT_SIZES) c.toggle('ts-' + t.n, t.n === textSize());
}

/** Bloc « Affichage » : taille du texte et choix simple / complet. */
export function displayPanel() {
  const ts = textSize(), simple = isSimple();
  return `<section class="card disp" aria-labelledby="dispT">
    <h2 id="dispT">Voix et affichage</h2>
    ${voicePanel()}
    <div class="disp-row">
      <span class="disp-l" id="tsL">Taille du texte</span>
      <div class="disp-seg" role="group" aria-labelledby="tsL">${TEXT_SIZES.map(t => `<button type="button" data-ts="${t.n}" aria-pressed="${t.n === ts}" class="ts-b ts-b${t.n}"><span aria-hidden="true">${t.short}</span><small>${t.label}</small></button>`).join('')}</div>
    </div>
    <div class="disp-row">
      <span class="disp-l" id="modeL">Menus</span>
      <div class="disp-seg" role="group" aria-labelledby="modeL">
        <button type="button" data-simple="1" aria-pressed="${simple}"><span>Simple</span><small>L’essentiel, pas à pas</small></button>
        <button type="button" data-simple="0" aria-pressed="${!simple}"><span>Complet</span><small>Toutes les fonctions</small></button>
      </div>
    </div>
  </section>`;
}

/** Branche les boutons d'un displayPanel() ; rerender est appelé après chaque choix. */
export function bindDisplayPanel(root, rerender) {
  bindVoicePanel(root, rerender);
  root.querySelectorAll('.disp [data-ts]').forEach(b => { b.onclick = () => { setTextSize(b.dataset.ts); rerender(); }; });
  root.querySelectorAll('.disp [data-simple]').forEach(b => { b.onclick = () => { setSimple(b.dataset.simple === '1'); rerender(); }; });
}
