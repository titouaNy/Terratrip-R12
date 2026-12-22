// Mise en scène de l'accueil : ouverture depuis le noir, titre derrière la voiture, poussière dans la lumière.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let opened = false; // l'ouverture ne se joue qu'une fois par lancement

export const filmHero = (title, body) => `<header class="film-hero">
  <div class="film" aria-hidden="true">
    <picture><source media="(max-width: 760px)" srcset="img/piste.webp"><img class="fl-bg" src="img/canyon.webp" alt="" decoding="async"></picture>
    <div class="fl-title">${[...title].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
    <picture><source media="(max-width: 760px)" srcset="img/auto-piste.webp"><img class="fl-car" src="img/auto-canyon.webp" alt="" decoding="async"></picture>
    <i class="fl-lamp l1"></i><i class="fl-lamp l2"></i>
    <canvas class="fl-dust"></canvas>
  </div>
  <div class="film-t">${body}</div></header>`;

export function playFilm(root) {
  const hero = root.querySelector('.film-hero');
  if (!hero || calm()) return;
  if (!opened) {
    opened = true;
    hero.classList.add('open');
    const end = () => { hero.classList.remove('open'); hero.removeEventListener('pointerdown', end); };
    hero.addEventListener('pointerdown', end); setTimeout(end, 5200);
  }
  const film = hero.querySelector('.film'), cv = hero.querySelector('canvas'), g = cv.getContext('2d');
  hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; film.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); film.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3)); });
  const W = cv.width = Math.min(900, film.clientWidth), H = cv.height = Math.round(W * film.clientHeight / film.clientWidth) || 1;
  const motes = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .3 + Math.random(), p: Math.random() * 7 }));
  let seen = true, last = 0;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(hero);
  const draw = (t) => {
    if (!hero.isConnected) return;
    requestAnimationFrame(draw);
    if (!seen || document.hidden || t - last < 33) return; // 30 images par seconde suffisent, et la batterie aussi
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    g.clearRect(0, 0, W, H); g.fillStyle = '#ffd9a0';
    for (const m of motes) {
      m.x -= dt * 16 * m.z; m.y += dt * Math.sin(t / 1900 + m.p) * 7; if (m.x < -4) { m.x = W + 4; m.y = Math.random() * H; }
      g.globalAlpha = (.16 + .3 * Math.abs(Math.sin(t / 1300 + m.p))) * Math.min(1, m.z);
      g.beginPath(); g.arc(m.x, m.y, m.z * 1.5, 0, 7); g.fill();
    }
  };
  requestAnimationFrame(draw);
}

/** Accueil : une seule piste relie les étapes, du matin au soir. Le tracé suit la place réelle des repères (.jr-n). */
export function playTrack(root) {
  const box = root.querySelector('.jour'); if (!box) return;
  const svg = box.querySelector('.jr-piste'), base = svg.querySelector('.jp-b'), done = svg.querySelector('.jp-d');
  const draw = () => {
    if (!box.isConnected) return ro.disconnect();
    const o = box.getBoundingClientRect();
    const pts = [...box.querySelectorAll('.jr-n')].map(n => { const r = n.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, li: n.closest('li') }; });
    if (!pts.length) return;
    svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
    // entre deux parties du programme, la piste fait un lacet de plus
    const all = [{ x: pts[0].x + 10, y: 0 }];
    pts.forEach((p, i) => { const q = pts[i - 1]; if (q && p.y - q.y > 190) for (const k of [1, 2]) all.push({ x: (p.x + q.x) / 2 + (k === 1 ? -12 : 12), y: q.y + (p.y - q.y) * k / 3 }); all.push(p); });
    const path = (list) => list.map((p, i) => { if (!i) return `M${p.x} ${p.y}`; const q = list[i - 1], m = (p.y + q.y) / 2; return `C${q.x} ${m} ${p.x} ${m} ${p.x} ${p.y}`; }).join('');
    base.setAttribute('d', path(all));
    const now = all.findIndex(p => p.li && p.li.classList.contains('now'));
    done.setAttribute('d', path(now < 0 ? all : all.slice(0, now + 1)));
  };
  const ro = new ResizeObserver(draw); [box, ...box.querySelectorAll('.jr-in, ol')].forEach(e => ro.observe(e)); draw();
  if (calm()) return;
  box.classList.add('wait'); // la partie déjà faite se trace une fois, quand on arrive dessus
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { box.classList.remove('wait'); io.disconnect(); } }, { rootMargin: '0px 0px -35% 0px' });
  io.observe(box);
}
