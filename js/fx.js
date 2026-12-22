// Effets visuels : transitions de page, apparitions au défilement, reflet sous la souris,
// curseur du menu, compteurs animés, parallaxe de l'accueil, confettis.
// Tout est décoratif : si un navigateur ne gère pas un effet, la page reste utilisable.

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Change de page avec une transition fondue (View Transitions) si le navigateur la gère. */
let firstPaint = true;
export function transition(render) {
  if (firstPaint || reduced() || !document.startViewTransition) { firstPaint = false; render(); return; }
  const t = document.startViewTransition(render);
  // une transition interrompue (onglet en arrière-plan, navigation rapide) n'est pas une erreur
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) if (p) p.catch(() => {});
}

// ---------------------------------------------------------------- apparitions au défilement
const REVEAL = [
  '.page > .page-head', '.page > .hero', '.page > .brief-head', '.page > .deb-head', '.page > .card', '.page > details', '.page > .note',
  '.page > .section-t', '.grid > *', '.path > li', '.stats > *', '.cols2 > *', '.hist-list > *', '.lesson-checks > li', '.page > .row',
  '.page > .sheet', '.lesson-text > *', '.lesson-dev > *', '.page > .back',
].join(',');
let io = null;
function reveal(root) {
  if (reduced() || !('IntersectionObserver' in window)) return;
  if (!io) {
    io = new IntersectionObserver((entries) => {
      let k = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.style.setProperty('--i', Math.min(k++, 12));
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -6% 0px' });
  }
  root.querySelectorAll(REVEAL).forEach(el => { if (el.classList.contains('rv')) return; el.classList.add('rv'); io.observe(el); });
}

// ---------------------------------------------------------------- compteurs
function countUp(root) {
  if (reduced()) return;
  root.querySelectorAll('.score b, .stat b, .hist-item .pts, [data-count]').forEach(el => {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.textContent));
    if (!node) return;
    const m = node.textContent.match(/^(\s*)(\d+)(.*)$/s);
    if (!m) return;
    const to = Number(m[2]);
    if (!to) return;
    const t0 = performance.now(), dur = Math.min(1400, 500 + to * 12);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      node.textContent = m[1] + Math.round(to * e) + m[3];
      if (p < 1 && node.isConnected) requestAnimationFrame(step);
    };
    node.textContent = m[1] + '0' + m[3];
    setTimeout(() => requestAnimationFrame(step), 250);
  });
}

// ---------------------------------------------------------------- parallaxe de l'accueil
function heroParallax(root) {
  const hero = root.querySelector('.hero');
  if (!hero || reduced()) return;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
  hero.addEventListener('pointerleave', () => { hero.style.setProperty('--px', 0); hero.style.setProperty('--py', 0); });
}

/** À appeler après chaque rendu de page. */
export function enhance(root) {
  if (document.body.classList.contains('in-sim')) return;
  reveal(root);
  countUp(root);
  heroParallax(root);
  moveNav();
}

// ---------------------------------------------------------------- curseur du menu
let ind = null;
export function moveNav(instant) {
  const nav = document.getElementById('topnav');
  if (!nav) return;
  if (!ind) { ind = document.createElement('span'); ind.className = 'nav-ind'; nav.prepend(ind); instant = true; }
  const on = nav.querySelector('a.on');
  if (!on || !nav.offsetParent) { ind.style.opacity = 0; return; }
  if (instant) ind.style.transition = 'none';
  ind.style.opacity = 1;
  ind.style.width = on.offsetWidth + 'px';
  ind.style.transform = `translateX(${on.offsetLeft}px)`;
  if (instant) { void ind.offsetWidth; ind.style.transition = ''; }
}

// ---------------------------------------------------------------- confettis
export function confetti(host) {
  if (reduced()) return;
  const C = ['#f4c20d', '#ffe066', '#d92b22', '#fff', '#5cc27a', '#111'];
  const box = document.createElement('div');
  box.className = 'confetti';
  // Calque fixe et coupé aux bords : des confettis hors de l'écran élargissaient la page sur téléphone, et « Suivant » disparaissait 2 s.
  const r = host.getBoundingClientRect();
  box.style.cssText = `--cx:${Math.round(r.left + r.width / 2)}px;--cy:${Math.round(r.top + 70)}px`;
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i');
    const a = Math.random() * Math.PI * 2, v = 140 + Math.random() * 260;
    s.style.cssText = `--x:${(Math.cos(a) * v).toFixed(0)}px;--y:${(Math.sin(a) * v * 0.7 - 120).toFixed(0)}px;--r:${(Math.random() * 900 - 450).toFixed(0)}deg;--d:${(Math.random() * 0.25).toFixed(2)}s;background:${C[i % C.length]};${i % 3 ? '' : 'border-radius:50%;'}`;
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

// ---------------------------------------------------------------- initialisation globale
export function initFx() {
  // fond animé : lueurs et courbes de niveau
  const bg = document.createElement('div');
  bg.className = 'bgfx'; bg.setAttribute('aria-hidden', 'true');
  bg.innerHTML = '<i class="glow g1"></i><i class="glow g2"></i><i class="glow g3"></i>' + contours();
  document.body.prepend(bg);

  // reflet qui suit la souris sur les cartes et les boutons
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('.card, .path a, .btn, .scn');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  // ombre de la barre du haut dès qu'on fait défiler
  const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  window.addEventListener('resize', () => moveNav(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveNav(true));
  if (!document.startViewTransition || reduced()) document.documentElement.classList.add('no-vt');
}

/** Courbes de niveau (carte topographique) générées une fois, en SVG. */
function contours() {
  const lines = [];
  const W = 1600, H = 1000;
  const blobs = [[420, 300, 1], [1180, 640, 1.3], [1250, 180, .8]];
  for (const [cx, cy, s] of blobs) {
    for (let k = 1; k <= 9; k++) {
      const r = k * 34 * s;
      let d = '';
      for (let a = 0; a <= 64; a++) {
        const t = a / 64 * Math.PI * 2;
        const w = 1 + 0.16 * Math.sin(3 * t + k * 0.6) + 0.08 * Math.sin(5 * t - k);
        d += (a ? 'L' : 'M') + (cx + Math.cos(t) * r * w * 1.25).toFixed(1) + ' ' + (cy + Math.sin(t) * r * w).toFixed(1);
      }
      lines.push(`<path d="${d}Z"/>`);
    }
  }
  return `<svg class="topo" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${lines.join('')}</svg>`;
}

// ---------------------------------------------------------------- bannière d'accueil : poussière des roues
/** Anime la poussière soulevée par la R12 de la bannière (canvas). S'arrête tout seul quand on quitte l'accueil. */
export function heroBanner(root) {
  const stage = root.querySelector('.hi-stage');
  if (!stage) return;
  const img = stage.querySelector('img');
  const go = () => setTimeout(() => stage.classList.add('live'), 500);
  if (img.complete) go(); else img.addEventListener('load', go, { once: true });
  if (reduced()) return;
  const cv = stage.querySelector('.hi-dust');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;
  const fit = () => {
    const r = stage.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(stage);
  // pastille de poussière floue, dessinée une fois
  const sp = document.createElement('canvas'); sp.width = sp.height = 64;
  const sg = sp.getContext('2d'), g = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(222,160,96,1)'); g.addColorStop(.45, 'rgba(196,128,72,.55)'); g.addColorStop(1, 'rgba(160,100,55,0)');
  sg.fillStyle = g; sg.fillRect(0, 0, 64, 64);
  // émetteurs en % de l'image : roue arrière (forte), roue avant (légère)
  const EM = [{ x: .493, y: .80, rate: 34, k: 1 }, { x: .652, y: .84, rate: 10, k: .55 }];
  const P = [];
  let last = performance.now(), acc = [0, 0];
  const frame = (now) => {
    if (!stage.isConnected) { ro.disconnect(); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    EM.forEach((e, n) => {
      acc[n] += e.rate * dt;
      while (acc[n] >= 1) {
        acc[n]--;
        P.push({ x: e.x * W + (Math.random() - .5) * W * .02, y: e.y * H + (Math.random() - .5) * H * .02,
          vx: -(0.05 + Math.random() * 0.09) * W * e.k, vy: -(0.01 + Math.random() * 0.05) * H, r0: W * (0.006 + Math.random() * 0.006), age: 0, life: 1.1 + Math.random() * 1.3, k: e.k });
      }
    });
    ctx.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.age += dt;
      if (p.age > p.life) { P.splice(i, 1); continue; }
      const t = p.age / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.99;
      const r = p.r0 + W * 0.045 * p.k * t;
      ctx.globalAlpha = 0.42 * p.k * Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.05)) * (1 - t);
      ctx.drawImage(sp, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
