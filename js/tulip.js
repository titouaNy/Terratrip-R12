// Dessin des tulipes du roadbook (SVG). Le point = d'où l'on arrive, la flèche = par où l'on repart.
import { iconSVG } from './icons.js';

const D2R = Math.PI / 180;

export function tulipSVG(geo, c, opts = {}) {
  const cx = 50, cy = 54, L = 38;
  const pt = (rel, l = L) => [cx + Math.sin(rel * D2R) * l, cy - Math.cos(rel * D2R) * l];
  let s = `<svg class="tulip" viewBox="0 0 100 100" role="img" aria-label="Tulipe case ${c.n}">`;
  s += '<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>';
  // autres pistes
  for (const b of geo.branches) {
    if (b.out) continue;
    const [x, y] = pt(b.rel, L * 0.82);
    s += `<line class="tl-other" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
  }
  // arrivée
  if (geo.entry) {
    s += `<line class="tl-main" x1="${cx}" y1="96" x2="${cx}" y2="${cy}"/>`;
    s += `<circle class="tl-dot" cx="${cx}" cy="94" r="4"/>`;
  } else {
    s += `<circle class="tl-dot" cx="${cx}" cy="${cy}" r="4.5"/>`;
  }
  const out = geo.branches.find(b => b.out);
  if (out) {
    const [x, y] = pt(out.rel, L);
    s += `<line class="tl-main tl-out" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" marker-end="url(#ah)"/>`;
  }
  // repères
  let gi = 0, di = 0;
  for (const m of c.lm || []) {
    const left = m.side === 'G';
    const x = left ? 16 : 84, y = left ? 30 + 22 * gi++ : 30 + 22 * di++;
    s += iconSVG(m.type, x, y, 15);
  }
  if (c.cp && opts.showCp) s += `<text class="tl-cp" x="6" y="96">CP</text>`;
  s += '</svg>';
  return s;
}
