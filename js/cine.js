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
