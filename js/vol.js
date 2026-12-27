// Bravette se déplace : elle quitte sa place dans la barre et vole jusqu'à ce qu'elle explique, puis revient.
// Trois règles pour ne jamais gêner : elle ne se pose que dans un vide (ni texte, ni touche, ni écran dessous),
// elle s'en va si on touche près d'elle, et pendant la conduite elle reste à sa place : seule une braise part montrer le bouton.
import { isSpeaking } from './voice.js';
import { addSun, wake } from './soleil.js';

const BOX = 1.62; // le dessin du soleil déborde de sa sphère, pour les flammes (js/soleil.js)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mid = (r) => ({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 });
/** Distance d'un point au bord d'un rectangle, 0 s'il est dedans. */
export const gap = (x, y, r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

/** Où se poser près de la cible : le plus près possible, dans un vide assez grand ; null s'il n'y a pas la place. */
export function perch(target, blocks, zone, { max = 40, min = 15, reach = 150, step = 9 } = {}) {
  let best = null;
  const x0 = Math.max(zone.left, target.left - reach), x1 = Math.min(zone.right, target.right + reach);
  const y0 = Math.max(zone.top, target.top - reach), y1 = Math.min(zone.bottom, target.bottom + reach);
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
    const far = gap(x, y, target);
    if (!far || far > reach || (best && far * .9 - max * 3 >= best.cost)) continue;
    let free = Math.min(x - zone.left, zone.right - x, y - zone.top, zone.bottom - y, far);
    for (const b of blocks) { if (free < min * 1.24 + 6) break; free = Math.min(free, gap(x, y, b)); }
    const r = Math.min(max, (free - 6) / 1.24); // les flammes ne touchent rien non plus
    if (r < min) continue;
    const cost = far * .9 - r * 3;
    if (!best || cost < best.cost) best = { x, y, r, cost };
  }
  return best;
}
/** Trajectoire en arc, qui reste dans l'écran. */
export function arc(a, b, w, h) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = .3 * d;
  const side = (s) => ({ x: (a.x + b.x) / 2 - s * dy / d * k, y: (a.y + b.y) / 2 + s * dx / d * k });
  const out = (p) => Math.max(0, 30 - p.x, p.x - w + 30, 30 - p.y, p.y - h + 30) * 3 + p.y * .2;
  const p = [side(1), side(-1)].sort((m, n) => out(m) - out(n))[0], c = { x: clamp(p.x, 10, w - 10), y: clamp(p.y, 10, h - 10) };
  return (u) => { const v = 1 - u; return { x: v * v * a.x + 2 * v * u * c.x + u * u * b.x, y: v * v * a.y + 2 * v * u * c.y + u * u * b.y }; };
}
/** Départ franc, longue arrivée en douceur. */
export const glide = (u) => { u = clamp(u, 0, 1); return .3 * u * u * (3 - 2 * u) + .7 * (1 - (1 - u) ** 3); };
export const PREP = 190; // elle se ramasse avant de partir
export const flightTime = (d) => clamp(480 + d * .75, 560, 1100);

/** Réactions sur place : saut de joie, ou petit creux tout doux après une erreur. t en secondes. */
export function react(kind, t) {
  const z = { dy: 0, sx: 1, sy: 1, rot: 0, dim: 1, hot: 0, over: false };
  if (kind === 'bravo') {
    if (t < .16) { const k = Math.sin(t / .16 * Math.PI / 2); z.sx = 1 + .2 * k; z.sy = 1 - .22 * k; z.dy = 4 * k; }
    else if (t < .62) { const u = (t - .16) / .46; z.dy = 4 * (1 - u) - 30 * 4 * u * (1 - u); z.rot = 360 * glide(u); const s = Math.abs(1 - 2 * u) * .16; z.sy = 1 + s; z.sx = 1 - s; }
    else { const u = t - .62, e = Math.exp(-6.5 * u); z.sx = 1 + .2 * e * Math.cos(19 * u); z.sy = 1 - .2 * e * Math.cos(19 * u); }
    z.hot = clamp(1.3 - t, 0, 1); z.over = t > 1.3;
  } else if (kind === 'erreur') { // elle se penche, baisse un peu la lumière, puis se redresse
    const k = Math.sin(clamp(t / 1.1, 0, 1) * Math.PI) ** 1.5;
    z.dy = 6 * k; z.rot = 9 * Math.sin(t * 6) * k; z.dim = 1 - .3 * k; z.sx = 1 + .05 * k; z.sy = 1 - .07 * k; z.over = t > 1.1;
  } else z.over = true;
  return z;
}

const seen = (el) => {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  return r.width && r.height && r.bottom > 40 && r.top < innerHeight - 40 && r.right > 0 && r.left < innerWidth ? r : null;
};
const $ = (s) => document.querySelector(s), all = (s, root = document) => [...root.querySelectorAll(s)];

/** Ce que Bravette montre en ce moment, sur l'écran où l'on est. */
function subject() {
  if (document.documentElement.matches('.bvq-open, .in-bravette') || $('.xp-levelup, dialog[open], .modal:not([hidden])')) return null;
  if (document.body.classList.contains('in-sim')) return { el: $('.cd button.hot'), spark: true };
  const now = $('#ldev .lit') || $('#step .reading') || $('#step .beat') || $('#next.nudge');
  if (now) return { el: now };
  return isSpeaking() ? { el: all('.jour .hi-go, .jour .sh-btn, .briefing #goSimple, .arr-go .btn.primary, .done-screen .btn.primary, .sh-btn, .hi-go').find(seen), talk: true } : null;
}

/** Tout ce qu'elle n'a pas le droit de recouvrir, autour de la cible. */
function blocksNear(t, reach) {
  const z = { left: t.left - reach - 60, right: t.right + reach + 60, top: t.top - reach - 60, bottom: t.bottom + reach + 60 };
  const near = (r) => r.width > 0 && r.height > 0 && r.right > z.left && r.left < z.right && r.bottom > z.top && r.top < z.bottom;
  const out = [], root = $('#view'), big = innerWidth * innerHeight * .3;
  for (const e of all('button, a, input, select, summary, kbd, img, svg, canvas, video, dl, table, .tt-lcd, .rb-ex-c, .choice, .card .row', root)) {
    const r = e.getBoundingClientRect();
    if (near(r) && (r.width * r.height < big || e.matches('button, .tt-lcd'))) out.push(e.matches('.tt-switch') ? { left: r.left - 14, right: r.right + 10, top: r.top - 6, bottom: r.bottom + 6 } : r); // une grande photo de fond n'est pas un obstacle
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.data.trim() || !near(n.parentElement.getBoundingClientRect())) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (near(r)) out.push(r);
  }
  return out;
}
function zone() {
  const top = $('.topbar')?.getBoundingClientRect(), tab = $('.tabbar')?.getBoundingClientRect();
  return { left: 4, right: document.documentElement.clientWidth - 4, top: Math.max(4, top?.height ? top.bottom : 0), bottom: Math.min(innerHeight - 4, tab?.height && tab.top > innerHeight / 2 ? tab.top : innerHeight) };
}

// ------------------------------------------------------------------ les braises
function glow(stops) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, k]) => f.addColorStop(o, k));
  g.fillStyle = f; g.fillRect(0, 0, 64, 64); return c;
}
function embers(canvas) {
  const g = canvas.getContext('2d'), P = [];
  const hot = glow([[0, 'rgba(255,250,225,1)'], [.18, 'rgba(255,214,120,.95)'], [.42, 'rgba(255,140,40,.35)'], [1, 'rgba(255,90,10,0)']]);
  const warm = glow([[0, 'rgba(255,205,120,1)'], [.2, 'rgba(255,132,36,.9)'], [.5, 'rgba(225,60,10,.28)'], [1, 'rgba(180,30,0,0)']]);
  const cold = glow([[0, 'rgba(255,120,50,.9)'], [.25, 'rgba(200,40,12,.7)'], [1, 'rgba(120,10,0,0)']]);
  const tail = glow([[0, 'rgba(255,196,96,.9)'], [.35, 'rgba(255,120,30,.45)'], [1, 'rgba(210,40,0,0)']]);
  let dirty = null;
  const draw = (img, x, y, r, a) => {
    if (a <= .01 || r <= .2) return;
    g.globalAlpha = Math.min(1, a); g.drawImage(img, x - r, y - r, 2 * r, 2 * r);
    dirty = dirty ? [Math.min(dirty[0], x - r), Math.min(dirty[1], y - r), Math.max(dirty[2], x + r), Math.max(dirty[3], y + r)] : [x - r, y - r, x + r, y + r];
  };
  return {
    get busy() { return P.length > 0 || !!dirty; },
    add(x, y, vx, vy, size, life) { if (P.length < 150) P.push({ x, y, vx, vy, size, life, age: 0, k: Math.random() * 7 }); },
    burst(x, y, n, power) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .5, v = power * (.45 + Math.random() * .75); this.add(x, y, Math.cos(a) * v, Math.sin(a) * v - power * .35, 3 + Math.random() * 4.5, .7 + Math.random() * .7); } },
    clear() { if (dirty) { g.clearRect(Math.floor(dirty[0]) - 2, Math.floor(dirty[1]) - 2, Math.ceil(dirty[2] - dirty[0]) + 5, Math.ceil(dirty[3] - dirty[1]) + 5); dirty = null; } g.globalCompositeOperation = 'lighter'; },
    comet(at, r, power) { for (let j = 22; j > 0; j--) { const p = at(j * 10), k = 1 - j / 23; draw(tail, p.x, p.y, r * (.35 + 1.15 * k), Math.min(.62, .5 * k * k * power)); } },
    dot(x, y, r) { draw(hot, x, y, r, 1); },
    step(dt) {
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt; if (p.age >= p.life) { P.splice(i, 1); continue; }
        const u = p.age / p.life, drag = Math.exp(-2.6 * dt);
        p.vx = p.vx * drag + Math.sin(p.y * .035 + p.age * 5 + p.k) * 70 * dt; p.vy = p.vy * drag + (46 - 90 * u) * dt; // elles retombent, puis l'air chaud les porte
        p.x += p.vx * dt; p.y += p.vy * dt;
        draw(u < .3 ? hot : u < .65 ? warm : cold, p.x, p.y, p.size * (1.15 - .75 * u), (1 - u) ** .7 * (.72 + .28 * Math.sin(p.age * 31 + p.k)));
      }
    },
  };
}

// ------------------------------------------------------------------ mise en scène
/** seat : le bouton de Bravette dans la barre ; home : son soleil (addSun) ; onAsk : ouvre ses questions. */
export function startVoyage(seat, home, onAsk) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const light = document.createElement('div'); light.className = 'vol-l';
  const layer = document.createElement('div'); layer.className = 'vol'; layer.hidden = true;
  layer.innerHTML = '<canvas class="vol-b"></canvas><div class="vol-s"><div class="vol-h"></div></div>';
  for (const e of [light, layer]) { e.setAttribute('aria-hidden', 'true'); document.body.append(e); }
  const cv = layer.firstChild, body = layer.lastChild, hit = body.firstChild, E = embers(cv);
  const mood = { level: 0, awake: 0 }, SIZE = 132;
  const sun = addSun(body, { keep: true, alive: true, mood }); sun.off = true; body.style.display = 'none';
  const seatSun = home.el;

  let away = false, fly = null, rest = null, sparks = [], mime = null, raf = 0, last = 0, slow = 0, lite = false, frames = 0;
  let aim = null, aimBox = null, aimAt = 0, shown = null, shy = 0, still = 0, lit = null, B = { x: 0, y: 0, r: 20 };
  const seatAt = () => { const r = seatSun.getBoundingClientRect(); return { ...mid(r), r: r.width / 2 / BOX }; };
  const size = () => { const w = document.documentElement.clientWidth, h = innerHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  const run = () => { if (!raf) { layer.hidden = false; size(); last = performance.now(); raf = requestAnimationFrame(frame); } };

  const shine = (el) => {
    lit = el; const r = el && seen(el);
    if (!r) { light.classList.remove('on'); return; }
    const w = r.width + 90, h = r.height + 90;
    light.style.cssText = `width:${w}px;height:${h}px;transform:translate(${r.left - 45}px,${r.top - 45}px)`;
    light.classList.toggle('large', w > 330); light.classList.add('on');
  };
  function launch(to, end) {
    const from = away ? { ...B } : seatAt();
    if (!away) { away = true; seat.classList.add('partie'); home.off = true; sun.off = false; body.style.display = ''; B = { ...from }; }
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    rest = null; mime = null;
    fly = { from, to, end, t0: performance.now(), dur: flightTime(d), path: arc(from, to, innerWidth, innerHeight), dir: Math.atan2(to.y - from.y, to.x - from.x), left: 0 };
    body.classList.remove('pose'); run(); wake();
  }
  function goHome() {
    shown = null; shine(null);
    if (!away || (fly && fly.end === 'home')) return;
    launch(seatAt(), 'home');
  }
  function settle() { // de retour dans la barre : la place se rallume et rebondit un peu
    away = false; body.style.display = 'none'; body.classList.remove('pose'); seat.classList.remove('partie'); home.off = false; sun.off = true; rest = null; wake();
    seatSun.animate([{ transform: 'scale(1.16,.84)' }, { transform: 'scale(.92,1.1)' }, { transform: 'scale(1.04,.97)' }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
  }
  function spark(el) {
    const r = seen(el); if (!r) return;
    const from = away ? { ...B } : seatAt(), to = mid(r);
    sparks.push({ el, to, t0: performance.now(), dur: flightTime(Math.hypot(to.x - from.x, to.y - from.y)) * .85, path: arc(from, to, innerWidth, innerHeight) });
    run();
  }
  function play(kind) { if (calm.matches) return; mime = { kind, t0: performance.now(), done: false }; still = performance.now() + (kind === 'bravo' ? 950 : 700); run(); wake(); }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), ms = now - last; last = now;
    if (fly && ms < 200) { slow += ms; if (++frames >= 40) { if (slow / frames > 30) lite = true; frames = slow = 0; } }
    E.clear();
    let sx = 1, sy = 1, rot = 0, hot = 0, dim = 1;
    if (fly) {
      const t = now - fly.t0, f = fly;
      if (t < PREP) { // elle se ramasse à l'opposé de sa direction
        const k = Math.sin(clamp(t / PREP, 0, 1) * Math.PI / 2);
        B = { x: f.from.x - Math.cos(f.dir) * 9 * k, y: f.from.y - Math.sin(f.dir) * 9 * k, r: f.from.r * (1 + .06 * k) };
        rot = f.dir; sx = 1 - .2 * k; sy = 1 + .14 * k; hot = .5 * k;
      } else {
        const at = (back) => { const e = glide((t - PREP - back) / f.dur); const p = f.path(e); const s = (1 - Math.min(1, Math.max(0, t - PREP - back) / 90)) * 9; return { x: p.x - Math.cos(f.dir) * s, y: p.y - Math.sin(f.dir) * s, e }; };
        const u = clamp((t - PREP) / f.dur, 0, 1), p = at(0), q = at(16), vx = (p.x - q.x) / .016, vy = (p.y - q.y) / .016, v = Math.hypot(vx, vy);
        const depth = 1 + (innerWidth > 900 ? .2 : .06) * Math.sin(Math.PI * p.e); // elle passe un peu plus près de nous au milieu du vol
        const k = Math.min(.42, v / 3400); rot = Math.atan2(vy, vx); sx = 1 + k; sy = 1 / (1 + k * .8);
        B = { x: p.x, y: p.y, r: (f.from.r + (f.to.r - f.from.r) * p.e) * depth };
        hot = .35 + .5 * Math.min(1, v / 1500);
        if (!lite) E.comet(at, B.r * 1.5, Math.min(1, v / 700));
        f.left += v * dt / (lite ? 26 : 6);
        while (f.left > 1) { f.left--; const z = Math.random(), a = Math.random() * 6.283; E.add(p.x + (q.x - p.x) * z + Math.cos(a) * B.r * .6, p.y + (q.y - p.y) * z + Math.sin(a) * B.r * .6, vx * .16 + (Math.random() - .5) * 70, vy * .16 + (Math.random() - .5) * 70, 2 + Math.random() * 4.2, .5 + Math.random() * .8); }
        if (u >= 1) {
          const dir = Math.atan2(vy, vx); fly = null; B.r = f.to.r;
          if (f.end === 'home') settle();
          else { rest = { ...f.to, el: f.end, t0: now, dir, box: seen(f.end) }; E.burst(B.x, B.y, lite ? 4 : 9, 60); shine(f.end); body.classList.add('pose'); }
        }
      }
    } else if (rest) {
      const t = (now - rest.t0) / 1000, r = seen(rest.el), s = now / 1000;
      if (!r) goHome();
      else {
        const m = mid(r), b = mid(rest.box), ox = m.x - b.x, oy = m.y - b.y; // la page défile : elle suit ce qu'elle montre
        const e = Math.exp(-5.5 * t), w = 9 * e * Math.sin(15 * t), to = Math.atan2(m.y - rest.y - oy, m.x - rest.x - ox), lean = 3 * sun.voice();
        B = { x: rest.x + ox + Math.cos(rest.dir) * w + Math.cos(to) * lean, y: rest.y + oy + Math.sin(rest.dir) * w + Math.sin(to) * lean + 1.6 * Math.sin(s * 1.5) * (1 - e), r: rest.r * (1 + .025 * Math.sin(s * 1.9)) };
        rot = rest.dir; sx = 1 - .24 * e * Math.cos(17 * t); sy = 1 + .2 * e * Math.cos(17 * t);
        if (ox || oy) shine(rest.el);
      }
    }
    if (mime) {
      const t = (now - mime.t0) / 1000, z = react(mime.kind, t), h = away ? 1 : .55;
      if (mime.kind === 'bravo' && !mime.done && t > .36) { mime.done = true; const c = away ? B : seatAt(); E.burst(c.x, c.y - 26 * h, lite ? 12 : 30, 190); }
      if (away) { B = { ...B, y: B.y + z.dy }; sx *= z.sx; sy *= z.sy; dim = z.dim; hot = Math.max(hot, z.hot); }
      seatSun.style.transform = away || z.over ? '' : `translateY(${(z.dy * h).toFixed(2)}px) rotate(${z.rot.toFixed(1)}deg) scale(${z.sx.toFixed(3)},${z.sy.toFixed(3)})`;
      seatSun.style.opacity = away || z.over ? '' : z.dim;
      if (z.over) mime = null;
    }
    for (const s of [...sparks]) {
      const t = now - s.t0, at = (b) => s.path(glide((t - b) / s.dur)), p = at(0);
      E.comet(at, 11, 1.6); E.dot(p.x, p.y, 10);
      if (Math.random() < .5) E.add(p.x, p.y, (Math.random() - .5) * 60, (Math.random() - .5) * 60, 2 + Math.random() * 2.5, .6);
      if (t >= s.dur) { sparks.splice(sparks.indexOf(s), 1); E.burst(p.x, p.y, 10, 80); shine(s.el); }
    }
    E.step(dt);
    mood.level += (hot - mood.level) * (1 - Math.exp(-dt * 14)); mood.awake = Math.max(.35, mood.level);
    if (away) { const d = rot * 180 / Math.PI; body.style.transform = `translate(${(B.x - SIZE / 2).toFixed(2)}px,${(B.y - SIZE / 2).toFixed(2)}px) rotate(${d.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)}) rotate(${(-d).toFixed(2)}deg) scale(${(B.r * 2 * BOX / SIZE).toFixed(4)})`; body.style.opacity = dim; }
    if (away || sparks.length || mime || E.busy) raf = requestAnimationFrame(frame);
    else { raf = 0; layer.hidden = true; }
  }

  // ---- ce qui se passe à l'écran, regardé cinq fois par seconde
  let marks = new WeakMap(), errText = '';
  function feelings() {
    const s = $('#ldev .stamp'), c = $('#step .choice.ok, #step .choice.bad'), f = $('#fb'), done = $('.done-screen .done-badge');
    for (const [el, kind] of [[s, 'bravo'], [done, 'bravo'], [c, c && c.classList.contains('ok') ? 'bravo' : 'erreur']]) if (el && marks.get(el) !== kind) { marks.set(el, kind); return play(kind); }
    const t = f && !f.hidden ? f.textContent : ''; if (t !== errText) { errText = t; if (t) play('erreur'); }
  }
  function look() {
    if (document.hidden) return;
    const now = performance.now(); feelings();
    if (now < still) return;
    const S = subject(), el = S && S.el, box = el && seen(el);
    if (el !== aim) { aim = el; aimAt = now; aimBox = box; return; } // on attend un instant : la cible peut encore bouger
    const steady = box && aimBox && Math.abs(box.top - aimBox.top) + Math.abs(box.left - aimBox.left) < 3; aimBox = box;
    const wanted = box && (isSpeaking() || now - aimAt < 4500);
    if (!wanted) { if (shown && !fly) goHome(); else if (!box) shine(null); if (!el) shown = null; return; }
    if (!steady || fly || now < shy) return;
    if (shown !== el) {
      shown = el;
      if (S.spark) return calm.matches ? shine(el) : spark(el);
      if (calm.matches) return shine(el);
      shine(null); return place(el, box);
    }
    if (rest && now - rest.t0 > 900) { // le vide où elle s'est posée est-il toujours libre ?
      const z = zone(), free = Math.min(B.x - z.left, z.right - B.x, B.y - z.top, z.bottom - B.y, ...blocksNear(box, 150).map(b => gap(B.x, B.y, b)));
      if (free < rest.r * 1.05) place(el, box);
    }
  }
  function place(el, box) {
    const wide = innerWidth > 900, p = perch(box, blocksNear(box, 150), zone(), { max: wide ? 46 : 36 });
    if (p) launch(p, el); else { spark(el); if (away) launch(seatAt(), 'home'); }
  }
  setInterval(look, 200);

  // toucher près d'elle : elle s'écarte. La toucher, elle : on lui parle.
  addEventListener('pointerdown', (e) => {
    if (!away || e.target === hit) return;
    if (Math.hypot(e.clientX - B.x, e.clientY - B.y) < B.r + 60) { shy = performance.now() + 3500; const keep = shown; goHome(); shown = keep; }
  }, { capture: true, passive: true });
  hit.onclick = () => onAsk(seat);
  addEventListener('hashchange', () => { aim = null; goHome(); });
  addEventListener('resize', () => { if (raf) size(); if (rest) goHome(); shine(null); });
  return {
    /** Le panneau s'ouvre : elle y entre, sans repasser par sa place. */
    leaveNow() { const from = away ? { ...B } : seatAt(); fly = rest = mime = null; sparks = []; shown = null; shine(null); if (away) settle(); return from; },
    state: () => ({ away, flying: !!fly, x: B.x, y: B.y, r: B.r, lite }),
  };
}
