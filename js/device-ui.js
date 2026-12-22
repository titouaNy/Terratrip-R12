// Façade interactive du Terratrip 303 PLUS simulé (DOM). Disposition d'après la photo de l'appareil monté.
import { LONG_MS } from './device.js';
import { click, beep } from './sound.js';

const hooked = new WeakSet(); // appareils dont le bip est déjà relié au haut-parleur

export const KEYPAD = [
  // [id, libellé, sous-libellé, chiffre, colonne, ligne]
  ['FRZ', 'FRZ', '', '1', 0, 0],
  ['CAL', 'CAL', '', '2', 1, 0],
  ['TSD', 'TSD', '', '3', 0, 1],
  ['CALSET', 'CAL', 'SET', '4', 1, 1],
  ['DIS', 'DIS', '', '5', 0, 2],
  ['DISSET', 'DIS', 'SET', '6', 1, 2],
  ['TIME', 'TIME', '', '7', 0, 3],
  ['TIMESET', 'TIME', 'SET', '8', 1, 3],
  ['PM', '+/-', '', '9', 0, 4],
  ['PROBE', 'PROBE', '', '0', 1, 4],
];

export const KEY_NAMES = {
  FRZ: 'FRZ (1)', CAL: 'CAL (2)', TSD: 'TSD (3)', CALSET: 'CAL SET (4)', DIS: 'DIS (5)', DISSET: 'DIS SET (6)', TIME: 'TIME (7)', TIMESET: 'TIME SET (8)', PM: '+/− (9)', PROBE: 'PROBE (0)',
  CLR: 'CLR du haut', ENTER: 'CLR du bas (ENTER)', SWITCH: 'interrupteur marche/arrêt',
};

// Clavier physique → touches (mode solo)
export function keyFromKeyboard(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const map = { '1': 'FRZ', '2': 'CAL', '3': 'TSD', '4': 'CALSET', '5': 'DIS', '6': 'DISSET', '7': 'TIME', '8': 'TIMESET', '9': 'PM', '0': 'PROBE', Enter: 'ENTER', NumpadEnter: 'ENTER', Delete: 'CLR', Backspace: 'CLR', i: 'SWITCH', I: 'SWITCH' };
  if (e.code && e.code.startsWith('Numpad') && /\d$/.test(e.code)) return map[e.code.slice(-1)];
  return map[e.key] || null;
}

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- afficheur à 7 segments
// Chaque caractère est dessiné en segments (a haut, b haut droit, c bas droit, d bas, e bas gauche, f haut gauche, g milieu).
// Les segments éteints restent visibles en fantôme, comme sur un vrai LCD.
const SEGS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', ' ': '', _: 'd', E: 'afged', r: 'eg', o: 'cdeg', O: 'abcdef', P: 'abefg', F: 'aefg', C: 'adef', A: 'abcefg', L: 'def', S: 'afgcd',
  t: 'defg', d: 'bcdeg', n: 'ceg', b: 'cdefg', H: 'bcefg', U: 'bcdef', u: 'cde', h: 'cefg', Y: 'bcdfg', I: 'bc', i: 'c', J: 'bcde', c: 'deg',
};
const hseg = (x1, x2, y, t = 10) => `${x1},${y} ${x1 + t / 2},${y - t / 2} ${x2 - t / 2},${y - t / 2} ${x2},${y} ${x2 - t / 2},${y + t / 2} ${x1 + t / 2},${y + t / 2}`;
const vseg = (x, y1, y2, t = 10) => `${x},${y1} ${x + t / 2},${y1 + t / 2} ${x + t / 2},${y2 - t / 2} ${x},${y2} ${x - t / 2},${y2 - t / 2} ${x - t / 2},${y1 + t / 2}`;
const SEG_POLY = { a: hseg(9, 47, 6), g: hseg(9, 47, 50), d: hseg(9, 47, 94), f: vseg(6, 9, 47), b: vseg(50, 9, 47), e: vseg(6, 53, 91), c: vseg(50, 53, 91) };
const CELL = 64, NARROW = 22;
/** Chaîne → SVG 7 segments. width : nombre minimal de cases (complété à gauche par des cases éteintes). */
export function seg7(str, width = 0) {
  const chars = [...String(str)];
  const cells = chars.filter(ch => ch !== '.' && ch !== ':').length;
  for (let k = cells; k < width; k++) chars.unshift(' ');
  let x = 0, body = '';
  for (const ch of chars) {
    if (ch === '.' || ch === ':') {
      const dots = ch === '.' ? [[x + 8, 92]] : [[x + 10, 32], [x + 10, 70]];
      body += dots.map(([cx, cy]) => `<circle class="on" cx="${cx}" cy="${cy}" r="6"/>`).join('');
      x += NARROW; continue;
    }
    const on = SEGS[ch] ?? SEGS[String(ch).toUpperCase()] ?? '';
    body += `<g transform="translate(${x + 10} 0) skewX(-7)">${Object.entries(SEG_POLY).map(([k, pts]) => `<polygon class="${on.includes(k) ? 'on' : 'off'}" points="${pts}"/>`).join('')}</g>`;
    x += CELL;
  }
  return `<svg class="seg7" viewBox="0 0 ${Math.max(1, x)} 100" aria-label="${esc(str)}" role="img">${body}</svg>`;
}
// nombre de cases par valeur, pour garder des chiffres fantômes à leur place
const PAD = { total: 5, inter: 5, sw: 4, tod: 6, speed: 3, avg: 4 };

export function lcdHTML(v) {
  if (!v.on) return '<div class="lcd-off"></div>';
  let h = `<div class="lcd-head">${v.head.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
  if (v.title) h += `<div class="lcd-title">${esc(v.title)}</div>`;
  if (v.list) {
    h += '<ul class="lcd-list">' + v.list.map(it => `<li class="${it.sel ? 'sel' : ''}">${esc(it.t)}</li>`).join('') + '</ul>';
  }
  for (const r of v.rows) {
    const segOk = r.size !== 's' && /^[0-9 .:\-]*$/.test(r.v);
    const val = segOk ? seg7(r.v, PAD[r.key] || 0) : esc(r.v);
    const mk = r.size === 'xl' || r.size === 'l' ? `<span class="lcd-mark">${r.mark && /^[F8\-]+$/.test(r.mark) ? seg7(r.mark) : esc(r.mark || '')}</span>` : '';
    h += `<div class="lcd-row sz-${r.size}${r.inv ? ' inv' : ''}${r.anim ? ' anim' : ''}">${r.l ? `<span class="lcd-l">${esc(r.l)}${r.run ? ' ▸' : ''}</span>` : ''}${mk}<span class="lcd-v">${val}</span>${r.unit ? `<span class="lcd-u">${esc(r.unit)}</span>` : ''}</div>`;
  }
  if (v.msg) h += `<div class="lcd-msg">${esc(v.msg)}</div>`;
  return h;
}

export function mountDevice(el, getDev, opts = {}) {
  el.classList.add('tt');
  el.innerHTML = `
    <div class="tt-body">
      <button class="tt-switch" data-sw aria-label="${KEY_NAMES.SWITCH}" title="Interrupteur marche/arrêt · touche I"><i></i></button>
      <div class="tt-pad">${KEYPAD.map(([id, a, b, d, c, r]) => `
        <button class="tt-key ${c ? 'col-r' : 'col-l'}" data-k="${id}" style="grid-column:${c + 1};grid-row:${r + 1}" aria-label="${KEY_NAMES[id]}">
          <span class="k-main">${a}</span>${b ? `<span class="k-sub">${b}</span>` : ''}<span class="k-dig">${d}</span><i class="k-hold"></i>
        </button>`).join('')}
      </div>
      <div class="tt-center">
        <div class="tt-lcd" aria-live="off"></div>
        <div class="tt-plate"><span class="tp-name">Terratrip</span><span class="tp-model">303</span><span class="tp-band">RALLY COMPUTER</span><span class="tp-plus">plus</span></div>
      </div>
      <div class="tt-right">
        <button class="tt-key red" data-k="CLR" aria-label="${KEY_NAMES.CLR}"><span class="k-main">CLR</span><i class="k-hold"></i></button>
        <button class="tt-key red" data-k="ENTER" aria-label="${KEY_NAMES.ENTER}"><span class="k-main">CLR</span><span class="k-sub2 or">ENTER</span><i class="k-hold"></i></button>
      </div>
    </div>`;
  const lcd = el.querySelector('.tt-lcd');
  const sw = el.querySelector('.tt-switch');
  const keys = [...el.querySelectorAll('.tt-key')];
  const press = (k, down) => {
    const dev = getDev(); if (!dev || (opts.locked && opts.locked())) return; // une démonstration joue : l'appareil est à elle
    const now = performance.now();
    if (down) click();
    if (k === 'SWITCH') { if (down) { dev.toggleSwitch(); opts.onKey && opts.onKey(k); } return; }
    if (down) { dev.keyDown(k, now); opts.onKey && opts.onKey(k); } else dev.keyUp(k, now);
  };
  sw.addEventListener('click', () => press('SWITCH', true));
  for (const b of keys) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); press(k, true); });
    const up = () => { if (!b.classList.contains('down')) return; b.classList.remove('down'); press(k, false); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); b.classList.add('down'); press(k, true); } });
    b.addEventListener('keyup', (e) => { if (e.key === ' ') { b.classList.remove('down'); press(k, false); } });
  }
  let lastHTML = '';
  return {
    keyboard(e, down) { const k = keyFromKeyboard(e); if (!k) return false; if (down && e.repeat) return true; const b = el.querySelector(`[data-k="${k}"]`); b && b.classList.toggle('down', down); press(k, down); return true; },
    render() {
      const dev = getDev(); if (!dev) return;
      if (!hooked.has(dev)) { hooked.add(dev); dev.onEvent(e => { if (e.type === 'beep') beep(); }); }
      dev.tick(performance.now());
      const v = dev.view();
      const html = lcdHTML(v);
      if (html !== lastHTML) { lcd.innerHTML = html; lastHTML = html; }
      lcd.classList.toggle('off', !v.on);
      sw.classList.toggle('on', dev.switchOn());
      sw.setAttribute('aria-pressed', dev.switchOn() ? 'true' : 'false');
      // appuis longs : jauge de maintien
      for (const b of keys) {
        const h = dev.held.get(b.dataset.k);
        const bar = b.querySelector('.k-hold');
        if (!bar) continue;
        if (h && h.long && !h.fired) bar.style.width = Math.min(100, (performance.now() - h.t0) / h.long.ms * 100) + '%';
        else bar.style.width = '0';
      }
    },
    flash(k) { const b = k === 'SWITCH' ? sw : el.querySelector(`[data-k="${k}"]`); if (!b) return; b.classList.add('demo'); setTimeout(() => b.classList.remove('demo'), 700); },
    keyEl(k) { return k === 'SWITCH' ? sw : el.querySelector(`[data-k="${k}"]`); },
  };
}

export { LONG_MS };
