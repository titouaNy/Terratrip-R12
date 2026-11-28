// Vue 3D réelle (WebGL, Three.js) : terrain en relief, soleil et ombres, R12 break modélisée d'après le plan coté,
// caméra intérieure (place du copilote) ou extérieure (derrière la voiture).
// Monde du simulateur : x vers l'est, y vers le nord (m). Three.js : X = x, Y = hauteur, Z = -y.
import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from '../vendor/three/addons/loaders/HDRLoader.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/addons/postprocessing/ShaderPass.js';
import { SimplifyModifier } from '../vendor/three/addons/modifiers/SimplifyModifier.js';

// Ressources photoréalistes (Poly Haven, licence CC0) : ciels HDR, textures de sable, végétation et rochers.
const ASSETS = 'assets/3d/';
import { pointAt, dirVec, angDiff } from './world.js';
import { lmPosition } from './trackview.js';

const D2R = Math.PI / 180;
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// heures du jour : soleil (ou lune), ciel, brume, lumières, phares
export const TIMES = ['jour', 'coucher', 'nuit'];
const TOD = {
  // hdr : ciel photographié · si : soleil · bg : luminosité du ciel · env : éclairage d'ambiance · exp : exposition
  jour: { hdr: 'goegap_2k.hdr', si: 2.3, bg: 0.85, env: 0.7, exp: 0.72, lights: 0, bloom: 0.18, fog: [300, 1400] },
  coucher: { hdr: 'rogland_sunset_2k.hdr', si: 2.2, bg: 1.0, env: 0.8, exp: 0.95, lights: 0.55, bloom: 0.35, fog: [240, 1250] },
  nuit: { hdr: 'rogland_clear_night_2k.hdr', si: 0.12, bg: 0.55, env: 0.22, exp: 1.05, lights: 1, bloom: 0.75, fog: [70, 520], moon: [130, 38] },
};

// ---------------------------------------------------------------- relief
// base : ondulations douces que la piste suit ; dunes : relief marqué, seulement loin des pistes
const base = (x, y) => 1.5 * Math.sin(x / 93 + 0.7) * Math.cos(y / 127 - 0.3) + 0.9 * Math.sin((x + y) / 211 + 1.1) + 0.45 * Math.sin((x - 2 * y) / 71);
function dunes(x, y) {
  const r = Math.abs(Math.sin(x / 41 + Math.sin(y / 57) * 1.7));
  return 10 * (1 - r) * (1 - r) * (0.55 + 0.45 * Math.sin(y / 170 + x / 240)) + 2.2 * Math.sin(x / 23 + y / 31) * Math.cos(y / 19);
}

/** Distance approchée à la piste la plus proche (grille d'échantillons tous les 4 m). */
function trackField(map) {
  const C = 40, grid = new Map();
  for (const e of map.edges) for (let s = 0; s <= e.len; s += 4) {
    const q = pointAt(e, s), k = Math.floor(q.x / C) + ',' + Math.floor(q.y / C);
    if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q.x, q.y);
  }
  return (x, y) => {
    const cx = Math.floor(x / C), cy = Math.floor(y / C); let best = 1e9;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const a = grid.get((cx + i) + ',' + (cy + j)); if (!a) continue;
      for (let k = 0; k < a.length; k += 2) { const d = (a[k] - x) ** 2 + (a[k + 1] - y) ** 2; if (d < best) best = d; }
    }
    return Math.sqrt(best);
  };
}

// ---------------------------------------------------------------- textures dessinées
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const sandTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e6c492'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(120,80,40,${0.05 + v * 0.08})` : `rgba(255,240,210,${0.04 + (v - 0.5) * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 1); }
  // rides de sable
  g.strokeStyle = 'rgba(150,105,55,.08)'; g.lineWidth = 2;
  for (let y = 0; y < h; y += 9) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 19 + y) * 2.5); g.stroke(); }
}, true);
const trackTex = (dark) => canvasTex(128, 256, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, 0);
  const c0 = dark ? '84,80,76' : '204,170,122', c1 = dark ? '98,94,88' : '218,188,142';
  grd.addColorStop(0, `rgba(${c0},0)`); grd.addColorStop(0.12, `rgba(${c0},.9)`); grd.addColorStop(0.5, `rgba(${c1},1)`); grd.addColorStop(0.88, `rgba(${c0},.9)`); grd.addColorStop(1, `rgba(${c0},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${dark ? '40,40,40' : '130,90,45'},${Math.random() * 0.12})`; g.fillRect(w * 0.15 + Math.random() * w * 0.7, Math.random() * h, 1.5, 1.5); }
  if (!dark) for (const x of [0.33, 0.67]) { const r = g.createLinearGradient(w * (x - 0.07), 0, w * (x + 0.07), 0); r.addColorStop(0, 'rgba(120,80,40,0)'); r.addColorStop(0.5, 'rgba(120,80,40,.38)'); r.addColorStop(1, 'rgba(120,80,40,0)'); g.fillStyle = r; g.fillRect(w * (x - 0.07), 0, w * 0.14, h); }
}, true);
const softTex = () => canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(236,206,160,1)'); r.addColorStop(0.5, 'rgba(220,186,136,.45)'); r.addColorStop(1, 'rgba(220,186,136,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const arrowTex = (col) => canvasTex(128, 128, (g) => {
  g.translate(64, 64); g.beginPath(); g.moveTo(0, -54); g.lineTo(42, -6); g.lineTo(16, -6); g.lineTo(16, 50); g.lineTo(-16, 50); g.lineTo(-16, -6); g.lineTo(-42, -6); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(15,10,5,.75)'; g.stroke(); g.fillStyle = col; g.fill();
});

// ---------------------------------------------------------------- la R12 break
// Profil tracé sur le plan coté du break 1972 (pixels du plan, avant à gauche), converti en mètres.
const PX = 161.8, P = (px, py) => new THREE.Vector2((352.5 - px) / PX, (252 - py) / PX * 1.1);
const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, k) => { const a = (a0 + (a1 - a0) * k / n) * D2R; return [cx + Math.cos(a) * r, cy - Math.sin(a) * r]; });
const LOWER = [[22, 196], [19, 176], [21, 141], [24, 134], [34, 131], [120, 121], [222, 110], [694, 110], [718, 140], [728, 160], [730, 199], [712, 212], [611, 212], ...arc(552.5, 212, 58, 0, 180), [496, 212], [213, 214], ...arc(155.5, 212, 57.5, 0, 180), [62, 210], [32, 206]];
const UPPER = [[222, 110], [296, 50], [302, 44], [316, 41], [520, 38], [630, 40], [640, 42], [643, 47], [694, 110]];
const WINDOWS = [[[244, 110], [300, 58], [310, 55], [384, 54], [384, 110]], [[398, 54], [500, 52], [500, 110], [398, 110]], [[514, 52], [626, 50], [632, 50], [635, 55], [682, 110], [514, 110]]];
/** Polygone coupé par une horizontale (y du plan) : garde la partie en dessous. */
function clipBelow(pts, yCut) {
  const out = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k], b = pts[(k + 1) % pts.length], ina = a[1] >= yCut, inb = b[1] >= yCut;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (yCut - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, yCut]); }
  }
  return out;
}
function extrude(pts, width, mat, bevel = 0.05) {
  const sh = new THREE.Shape(pts.map(([x, y]) => P(x, y)));
  const d = Math.max(0.01, width - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 5, curveSegments: 10 });
  g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2); // avant (X du profil) → -Z ; largeur → X
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; return m; };
const L = (px) => -(352.5 - px) / PX; // position le long de la voiture (Z local, avant = négatif)
const H = (py) => (252 - py) / PX * 1.1; // hauteur

function decalTex(text, bg, fg) {
  return canvasTex(128, 128, (g) => { g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 60, 0, 6.283); g.fill(); g.lineWidth = 6; g.strokeStyle = '#111'; g.stroke(); g.fillStyle = fg; g.font = '700 54px Bahnschrift, Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68); });
}

function buildR12() {
  const M = {
    yellow: new THREE.MeshPhysicalMaterial({ color: '#f0ad00', roughness: 0.42, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    red: new THREE.MeshPhysicalMaterial({ color: '#c8221a', roughness: 0.45, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08 }),
    glass: new THREE.MeshStandardMaterial({ color: '#141b22', roughness: 0.05, metalness: 0.6 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.15, metalness: 1 }),
    black: new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 }),
    rim: new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.4, metalness: 0.7 }),
    head: new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#fff1c4', emissiveIntensity: 0.6, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: '#8c120c', emissive: '#ff2a1a', emissiveIntensity: 0.25, roughness: 0.3 }),
    amber: new THREE.MeshStandardMaterial({ color: '#ffae1a', emissive: '#ff9a00', emissiveIntensity: 0.3 }),
  };
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  // ombre de contact : la voiture est posée au sol, pas en lévitation
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5.0), new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, (g) => { const r = g.createRadialGradient(32, 64, 4, 32, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(0.6, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.save(); g.scale(1, 1); g.fillRect(0, 0, 64, 128); g.restore(); }), transparent: true, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.03; ao.renderOrder = 2; car.add(ao);
  // carrosserie : bas plus large, habitacle plus étroit (resserrement vers le toit)
  body.add(extrude(LOWER, 1.62, M.yellow, 0.08));
  body.add(extrude(UPPER, 1.40, M.yellow, 0.07));
  body.add(extrude(clipBelow(LOWER, 172), 1.645, M.red, 0.08)); // bas de caisse rouge
  for (const w of WINDOWS) body.add(extrude(w, 1.425, M.glass, 0));
  // pare-brise et lunette du hayon
  // vitre inclinée entre deux points du profil, tournée vers l'extérieur (vers l'avant ou vers l'arrière)
  const pane = (pxA, pyA, pxB, pyB, width, front) => {
    const a = new THREE.Vector3(0, H(pyA), L(pxA)), b = new THREE.Vector3(0, H(pyB), L(pxB));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, a.distanceTo(b) * 0.94), M.glass);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    const d = b.clone().sub(a);
    const n = new THREE.Vector3(0, d.z, -d.y).normalize();
    if ((front && n.z > 0) || (!front && n.z < 0)) n.negate();
    m.position.addScaledVector(n, 0.065); // au-dessus de l'arrondi de la carrosserie
    m.lookAt(m.position.clone().add(n));
    return m;
  };
  body.add(pane(226, 108, 292, 54, 1.24, true), pane(648, 52, 690, 106, 1.22, false));
  // pare-chocs, feux, écopes, numéros
  body.add(box(1.68, 0.09, 0.14, M.chrome, 0, H(181), L(14) - 0.05), box(1.68, 0.09, 0.14, M.chrome, 0, H(193), L(730) + 0.06));
  for (const s of [-1, 1]) {
    body.add(box(0.26, 0.15, 0.04, M.head, s * 0.52, H(150), L(19) - 0.06));
    body.add(box(0.07, 0.07, 0.03, M.amber, s * 0.66, H(196), L(24)));
    // feux arrière à deux étages (rouge, orange) comme sur la R12, phares entourés de chrome
    body.add(box(0.15, 0.13, 0.04, M.tail, s * 0.66, H(165), L(729) + 0.085), box(0.15, 0.06, 0.04, M.amber, s * 0.66, H(146), L(729) + 0.085));
    body.add(box(0.3, 0.19, 0.03, M.chrome, s * 0.52, H(150), L(19) - 0.045));
    // ceinture de caisse chromée, jointures de portes, poignées
    body.add(box(0.012, 0.022, 4.0, M.chrome, s * 0.832, H(122), L(390)));
    for (const px of [236, 391, 507]) body.add(box(0.008, H(122) - H(206), 0.01, M.black, s * 0.832, (H(122) + H(206)) / 2, L(px)));
    for (const px of [372, 490]) body.add(box(0.02, 0.025, 0.12, M.chrome, s * 0.84, H(132), L(px)));
    // passages de roue soulignés et bavettes de rallye
    for (const [cx, r] of [[155.5, 0.37], [552.5, 0.37]]) {
      const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 24, Math.PI), M.black); lip.rotation.y = Math.PI / 2; lip.position.set(s * 0.8, H(212) - 0.02, L(cx)); body.add(lip);
      body.add(box(0.26, 0.24, 0.012, M.black, s * 0.68, 0.2, L(cx) + 0.42));
    }
    body.add(box(0.06, 0.1, 0.18, M.black, s * 0.86, H(98), L(246))); // rétroviseurs
  }
  body.add(box(0.74, 0.2, 0.04, M.black, 0, H(152), L(19) - 0.06)); // calandre
  body.add(box(0.78, 0.025, 0.045, M.chrome, 0, H(152) + 0.11, L(19) - 0.06));
  body.add(box(0.5, 0.11, 0.38, M.black, 0, H(36), L(328)));  // écope de toit
  body.add(box(0.42, 0.06, 0.34, M.black, 0.15, H(112), L(172))); // écope de capot
  body.add(box(0.9, 0.1, 0.12, M.black, 0, H(168), L(4) - 0.06));   // rampe de phares
  const num = new THREE.MeshStandardMaterial({ map: decalTex('134', '#ffffff', '#111'), transparent: true, roughness: 0.4 });
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), num); d.position.set(s * 0.826, H(160), L(310)); d.rotation.y = s * Math.PI / 2; body.add(d); }
  const plate = new THREE.MeshStandardMaterial({ map: canvasTex(128, 32, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#111'; g.font = '700 24px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.fillText('134', 64, 25); }) });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), plate); pl.position.set(0, H(176), L(731) + 0.075); body.add(pl);
  // roues
  const wheels = [];
  const tireG = new THREE.CylinderGeometry(0.29, 0.29, 0.18, 28); tireG.rotateZ(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(0.17, 0.17, 0.185, 20); rimG.rotateZ(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(0.05, 0.05, 0.19, 10); hubG.rotateZ(Math.PI / 2);
  for (const z of [L(155), L(550)]) for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.68, 0.29, z);
    const t = new THREE.Mesh(tireG, M.rubber); t.castShadow = true; w.add(t, new THREE.Mesh(rimG, M.rim), new THREE.Mesh(hubG, M.chrome));
    for (let k = 0; k < 4; k++) { const sp = box(0.19, 0.03, 0.24, M.chrome, 0, 0, 0); sp.rotation.x = k * Math.PI / 4; w.add(sp); }
    car.add(w); wheels.push(w);
  }
  // intérieur (caméra copilote) : capot vu de l'habitacle, planche de bord, montants, volant, Terratrip
  const inside = new THREE.Group(); inside.visible = false; car.add(inside);
  const dash = new THREE.MeshStandardMaterial({ color: '#211d19', roughness: 0.75 });
  inside.add(extrude([[34, 131], [120, 121], [222, 110], [230, 128], [34, 150]], 1.5, M.yellow, 0.04)); // capot
  inside.add(box(0.42, 0.06, 0.34, M.black, 0.15, H(112), L(172)));
  inside.add(box(1.5, 0.2, 0.46, dash, 0, H(110) - 0.1, L(250)));
  for (const x of [-0.55, -0.12, 0.12]) inside.add(box(0.14, 0.04, 0.02, M.black, x, H(110) - 0.06, L(270) + 0.01)); // aérateurs
  inside.add(box(0.7, 0.32, 0.5, dash, 0.38, H(110) - 0.32, L(260)));  // boîte à gants et tablier
  // contre-porte et vitre côté copilote
  inside.add(box(0.06, 0.4, 1.1, new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.8 }), 0.74, H(112) - 0.2, L(330)));
  // arceau de sécurité (tubes gris)
  const tubeM = new THREE.MeshStandardMaterial({ color: '#5b5f63', roughness: 0.35, metalness: 0.7 });
  const tube = (ax, ay, az, bx, by, bz, r = 0.022) => { const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), tubeM); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; inside.add(m); };
  for (const sx of [-1, 1]) { tube(sx * 0.6, H(112), L(232), sx * 0.6, H(54), L(296)); tube(sx * 0.6, H(54), L(296), sx * 0.6, H(46), L(420)); }
  // pilote : bras et gants sur le volant
  const suit = new THREE.MeshStandardMaterial({ color: '#2a3550', roughness: 0.8 }), glove = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 });
  for (const [shx, gx] of [[-0.56, -0.53], [-0.18, -0.21]]) { // épaule → prise du volant
    const a = new THREE.Vector3(shx, 1.12, L(360)), b = new THREE.Vector3(gx, H(110) + 0.06, L(272) + 0.03);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, a.distanceTo(b) - 0.09, 4, 10), suit); arm.position.copy(a).add(b).multiplyScalar(0.5); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); inside.add(arm);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), glove); gl.position.copy(b); inside.add(gl);
  }
  const pillar = (x) => { const a = new THREE.Vector3(x, H(110), L(224)), b = new THREE.Vector3(x, H(50), L(298)); const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, a.distanceTo(b), 0.09), M.yellow); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m; };
  inside.add(pillar(-0.66), pillar(0.66));
  inside.add(box(1.42, 0.03, 0.06, new THREE.MeshStandardMaterial({ color: '#4a4238', roughness: 0.9 }), 0, H(46), L(298))); // haut du pare-brise
  inside.add(box(0.24, 0.07, 0.025, M.black, 0, H(60), L(296))); // rétroviseur intérieur
  for (const s of [-1, 1]) inside.add(box(0.08, 0.1, 1.6, M.yellow, s * 0.72, H(112), L(320)));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 10, 32), M.black); wheel.position.set(-0.37, H(110) + 0.04, L(272)); wheel.rotation.x = -0.35; inside.add(wheel);
  const spokeG = new THREE.BoxGeometry(0.36, 0.022, 0.012); const spoke = new THREE.Mesh(spokeG, M.black); spoke.position.copy(wheel.position); spoke.rotation.x = -0.35; inside.add(spoke);
  for (const x of [-0.47, -0.27]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), M.black); c.rotation.x = Math.PI / 2 - 0.35; c.position.set(x, H(110) + 0.03, L(250) + 0.02); inside.add(c); } // compteurs
  // porte-roadbook en alu sur la planche de bord, devant le copilote : affiche la case en cours et la suivante
  const rbCanvas = document.createElement('canvas'); rbCanvas.width = 512; rbCanvas.height = 340;
  const rbTex = new THREE.CanvasTexture(rbCanvas); rbTex.colorSpace = THREE.SRGBColorSpace; rbTex.anisotropy = 8;
  const rb = new THREE.Group(); rb.position.set(0.52, H(110) + 0.05, L(266)); rb.rotation.set(-0.75, -0.28, 0); rb.scale.setScalar(0.9); inside.add(rb);
  const alu = new THREE.MeshStandardMaterial({ color: '#c9c6bf', roughness: 0.35, metalness: 0.8 });
  rb.add(box(0.31, 0.22, 0.02, alu, 0, 0, -0.012));
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.18), new THREE.MeshBasicMaterial({ map: rbTex })); paper.position.z = 0.0; rb.add(paper);
  for (const y of [0.1, -0.1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 14), alu); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0.006); rb.add(r); }
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16), M.black); knob.rotation.z = Math.PI / 2; knob.position.set(0.17, 0.1, 0.006); rb.add(knob);
  // main du copilote (droite) : elle vient appuyer sur le Terratrip
  const hand = new THREE.Group(); inside.add(hand);
  const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.3, 4, 10), new THREE.MeshStandardMaterial({ color: '#c58f62', roughness: 0.7 })); fore.rotation.x = Math.PI / 2; fore.position.z = 0.17; hand.add(fore);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshStandardMaterial({ color: '#c58f62', roughness: 0.7 })); palm.scale.set(1, 0.6, 1.3); hand.add(palm);
  // Terratrip sur la planche de bord, côté copilote : son écran affiche les vraies valeurs
  const ttCanvas = document.createElement('canvas'); ttCanvas.width = 256; ttCanvas.height = 150;
  const ttTex = new THREE.CanvasTexture(ttCanvas); ttTex.colorSpace = THREE.SRGBColorSpace;
  const tt = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.05), [M.black, M.black, M.black, M.black, new THREE.MeshBasicMaterial({ map: ttTex }), M.black]);
  tt.position.set(0.08, H(110) + 0.04, L(258)); tt.rotation.x = -0.45; tt.rotation.y = -0.05; inside.add(tt);
  const handRest = new THREE.Vector3(0.42, H(110) - 0.25, L(330)), handKey = tt.position.clone().add(new THREE.Vector3(-0.02, 0.0, 0.07));
  hand.position.copy(handRest);
  return { car, body, wheels, inside, M, ttCanvas, ttTex, rbCanvas, rbTex, hand, handRest, handKey };
}
function drawTT(cv, view) {
  const g = cv.getContext('2d'), W = cv.width, Hh = cv.height;
  g.fillStyle = '#141311'; g.fillRect(0, 0, W, Hh);
  g.fillStyle = '#2a63c6'; for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) { g.beginPath(); g.roundRect(8 + c * 36, 8 + r * 27, 32, 22, 8); g.fill(); }
  g.fillStyle = '#d42a1c'; g.fillRect(86, 6, 112, Hh - 12);
  g.fillStyle = view.on ? '#a3b18f' : '#4c5547'; g.fillRect(91, 11, 102, Hh - 22);
  g.fillStyle = '#d42a1c'; g.beginPath(); g.roundRect(206, 24, 42, 34, 10); g.fill(); g.beginPath(); g.roundRect(206, 92, 42, 34, 10); g.fill();
  if (!view.on) return;
  g.fillStyle = '#161b12'; g.font = '700 11px Bahnschrift, sans-serif'; g.fillText((view.head || []).join(' '), 96, 26);
  (view.rows || []).slice(0, 2).forEach((r, k) => { g.font = '700 10px Bahnschrift, sans-serif'; g.fillText(r.l || '', 96, 46 + k * 48); g.font = '700 30px Bahnschrift, sans-serif'; g.textAlign = 'right'; g.fillText((r.mark || '') + r.v, 188, 76 + k * 48); g.textAlign = 'left'; });
}

// ---------------------------------------------------------------- repères en 3D
function landmark(type, mats) {
  const g = new THREE.Group();
  const m = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, mat, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const adobe = m('#c49464'), stone = m('#a88b6a'), white = m('#f2efe8'), wood = m('#6b4a2c');
  switch (type) {
    case 'panneau': add(new THREE.CylinderGeometry(0.05, 0.05, 2.6), m('#777'), 0, 1.3, 0); add(new THREE.BoxGeometry(1.4, 0.9, 0.05), white, 0, 2.4, 0); add(new THREE.BoxGeometry(1.5, 1.0, 0.03), m('#d92b22'), 0, 2.4, -0.03); break;
    case 'muret': add(new THREE.BoxGeometry(6, 1.0, 0.5), stone, 0, 0.5, 0); break;
    case 'puits': add(new THREE.CylinderGeometry(0.95, 1, 0.9, 20), stone, 0, 0.45, 0); add(new THREE.BoxGeometry(0.1, 1.4, 0.1), wood, -0.8, 1.6, 0); add(new THREE.BoxGeometry(0.1, 1.4, 0.1), wood, 0.8, 1.6, 0); add(new THREE.BoxGeometry(1.8, 0.1, 0.1), wood, 0, 2.3, 0); break;
    case 'arbre': add(new THREE.CylinderGeometry(0.25, 0.4, 3.4, 8), wood, 0, 1.7, 0); add(new THREE.SphereGeometry(3, 14, 10), mats.leaf, 0, 4.6, 0).scale.set(1, 0.8, 1); break;
    case 'palmier': {
      for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(0.2, 0.24, 1.4, 8), m('#7a5532'), k * 0.06, 0.7 + k * 1.3, 0);
      for (let k = 0; k < 9; k++) { const f = add(new THREE.BoxGeometry(0.4, 0.04, 3.2), mats.palm, 0.35, 8, 0, k * 0.7); f.translateZ(1.4); f.rotation.x = 0.45; }
      break;
    }
    case 'ruine': add(new THREE.BoxGeometry(4, 2.6, 0.5), adobe, 0, 1.3, 0); add(new THREE.BoxGeometry(0.5, 1.6, 3), adobe, 1.8, 0.8, 1.3); add(new THREE.BoxGeometry(1.2, 0.9, 0.6), adobe, -1, 0.45, 2); break;
    case 'borne': add(new THREE.BoxGeometry(0.45, 0.8, 0.25), white, 0, 0.4, 0); add(new THREE.BoxGeometry(0.46, 0.22, 0.26), m('#d92b22'), 0, 0.85, 0); break;
    case 'cairn': for (let k = 0; k < 4; k++) add(new THREE.DodecahedronGeometry(0.6 - k * 0.11), stone, 0, 0.35 + k * 0.38, 0).scale.set(1, 0.6, 1); break;
    case 'pylone': { const mt = m('#777', 0.5); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = add(new THREE.BoxGeometry(0.12, 16.4, 0.12), mt, x * 0.6, 8, z * 0.6); o.rotation.set(-z * 0.075, 0, x * 0.075); } add(new THREE.BoxGeometry(5, 0.15, 0.15), mt, 0, 13, 0); add(new THREE.BoxGeometry(3.6, 0.15, 0.15), mt, 0, 10, 0); break; }
    case 'antenne': for (let k = 0; k < 7; k++) add(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), m(k % 2 ? '#d92b22' : '#f2efe8'), 0, 1.6 + k * 3.2, 0); g.userData.blink = add(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff3b2b', emissive: '#ff2010', emissiveIntensity: 2 }), 0, 22.6, 0); break;
    case 'village': case 'mosquee':
      add(new THREE.BoxGeometry(4, 3.2, 4), adobe, -4, 1.6, 0); add(new THREE.BoxGeometry(5, 4.2, 4.5), m('#b8875a'), 1.2, 2.1, 0.5); add(new THREE.BoxGeometry(3, 2.6, 3), m('#d3a877'), 5.2, 1.3, -0.5);
      add(new THREE.BoxGeometry(0.9, 1.8, 0.05), m('#3a2618'), 1.2, 0.9, 2.78);
      if (type === 'mosquee') { add(new THREE.BoxGeometry(1.6, 12.5, 1.6), m('#d8b385'), -7, 6.25, 0); add(new THREE.ConeGeometry(1.1, 1.6, 4), m('#e9c99b'), -7, 13.3, 0, Math.PI / 4); }
      break;
    case 'gue': { const o = add(new THREE.CircleGeometry(5.5, 32), mats.water, 0, 0.08, 0); o.rotation.x = -Math.PI / 2; o.castShadow = false; break; }
    case 'oued': { const o = add(new THREE.CircleGeometry(6, 24), m('#9a7448'), 0, 0.05, 0); o.rotation.x = -Math.PI / 2; o.scale.set(1.6, 0.6, 1); o.castShadow = false; for (let k = 0; k < 5; k++) add(new THREE.DodecahedronGeometry(0.4), stone, (k - 2) * 1.8, 0.2, (k % 2) * 1.2); break; }
    case 'drapeau': add(new THREE.CylinderGeometry(0.04, 0.04, 4.5), m('#ddd', 0.4), 0, 2.25, 0); g.userData.flag = add(new THREE.PlaneGeometry(1.5, 0.9, 8, 1), new THREE.MeshStandardMaterial({ color: '#d92b22', side: THREE.DoubleSide }), 0.75, 4.0, 0); break;
    case 'arche': {
      add(new THREE.BoxGeometry(1.1, 6, 1.1), adobe, -5, 3, 0); add(new THREE.BoxGeometry(1.1, 6, 1.1), adobe, 5, 3, 0); add(new THREE.BoxGeometry(11.2, 1.1, 1.1), adobe, 0, 6.4, 0);
      const ban = new THREE.MeshStandardMaterial({ map: canvasTex(256, 48, (c) => { c.fillStyle = '#f4c20d'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#111'; c.font = '700 34px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('ARRIVÉE', 128, 37); }) });
      add(new THREE.BoxGeometry(6, 1.1, 0.1), ban, 0, 7.6, 0); break;
    }
    default: add(new THREE.BoxGeometry(0.8, 1.2, 0.8), stone, 0, 0.6, 0);
  }
  return g;
}
const LM_TOP = { panneau: 3.2, muret: 1.6, puits: 2.8, arbre: 7.5, palmier: 9, ruine: 3.2, borne: 1.4, cairn: 2, pylone: 17, antenne: 24, village: 5, mosquee: 14.5, gue: 1.2, oued: 1.2, drapeau: 5, arche: 8.6 };

// ---------------------------------------------------------------- la vue
/** Crée la vue 3D dans container. Renvoie null si WebGL n'est pas disponible. */
export function createGL(container, run, opts = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = 'gl3d'; container.prepend(cv);
  const labels = document.createElement('div'); labels.className = 'gl-labels'; container.appendChild(labels);

  const map = run.map;
  const scene = new THREE.Scene();
  const HORIZON = new THREE.Color('#f1dcb4');
  scene.fog = new THREE.Fog(HORIZON, 260, 1300);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);

  // ciel : photo HDR (fond et éclairage d'ambiance), soleil placé là où il est sur la photo
  const pm = new THREE.PMREMGenerator(renderer);
  const sunDir = new THREE.Vector3(0.5, 0.5, -0.5).normalize();
  const hemi = new THREE.HemisphereLight('#d4e4f4', '#caa070', 0.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b4', 3);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  scene.background = new THREE.Color('#cfc6b2');

  // terrain
  const dist = trackField(map);
  const height = (x, y) => base(x, y) + dunes(x, y) * smooth(16, 85, dist(x, y));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const e of map.edges) for (const [x, y] of e.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const PAD = 650, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, SW = x1 - x0 + 2 * PAD, SH = y1 - y0 + 2 * PAD;
  const segX = Math.min(280, Math.ceil(SW / 7)), segY = Math.min(280, Math.ceil(SH / 7));
  const tg = new THREE.PlaneGeometry(SW, SH, segX, segY); tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position, colors = new Float32Array(pos.count * 3), cA = new THREE.Color('#e8d2b0'), cB = new THREE.Color('#b8956a'), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, y = -pos.getZ(i) + cy, h = height(x, y);
    pos.setY(i, h);
    tmp.copy(cB).lerp(cA, clamp(0.55 + (h - base(x, y)) / 16 + (hash(Math.round(x / 9), Math.round(y / 9)) - 0.5) * 0.15, 0, 1));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(colors, 3)); tg.computeVertexNormals();
  const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * SW / 14, uv.getY(i) * SH / 14); // une dalle de sable = 14 m
  const texL = new THREE.TextureLoader();
  const tex = (f, srgb, rep) => { const t = texL.load(ASSETS + 'tex/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(rep[0], rep[1]); return t; };
  const sandMat = new THREE.MeshStandardMaterial({ map: tex('aerial_sand_diff_2k.jpg', true), normalMap: tex('aerial_sand_nor_2k.jpg'), roughnessMap: tex('aerial_sand_rough_2k.jpg'), normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, metalness: 0 });
  sandMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 s1 = texture2D( map, vMapUv ), s2 = texture2D( map, vMapUv * 0.21 + vec2( 0.31, 0.17 ) ), s3 = texture2D( map, vMapUv * 0.047 + vec2( 0.7, 0.2 ) );
      diffuseColor *= mix( mix( s1, s2, 0.42 ), s3, 0.25 );
    #endif`);
  };
  const terrain = new THREE.Mesh(tg, sandMat);
  terrain.position.set(cx, 0, -cy); terrain.receiveShadow = true; scene.add(terrain);

  // pistes : rubans qui suivent le relief de base
  const edgeA = trackTex(false), gravel = { map: tex('gravelly_sand_diff_1k.jpg', true, [1.6, 1.75]), normalMap: tex('gravelly_sand_nor_1k.jpg', false, [1.6, 1.75]), roughnessMap: tex('gravelly_sand_rough_1k.jpg', false, [1.6, 1.75]) };
  const tMats = { piste: gravel, sable: gravel, goudron: { map: trackTex(true) } };
  for (const e of map.edges) {
    const W2 = e.surface === 'goudron' ? 3.4 : 3.6, n = Math.max(2, Math.ceil(e.len / 3));
    const P3 = [], UV = [], I = [];
    for (let k = 0; k <= n; k++) {
      const s = e.len * k / n, q = pointAt(e, s), [dx, dy] = dirVec(q.h), rx = dy, ry = -dx;
      for (const side of [-1, 1]) { const x = q.x + rx * W2 * side, y = q.y + ry * W2 * side; P3.push(x, base(x, y) + 0.06, -y); UV.push(side < 0 ? 0 : 1, s / 7); }
      if (k) { const a = (k - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial(Object.assign({ alphaMap: edgeA, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, color: '#b8a184' }, tMats[e.surface] || tMats.piste));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  }

  // décor : acacias, rochers, touffes (instances)
  const leaf = new THREE.MeshStandardMaterial({ color: '#6c7a36', roughness: 0.9 });
  const mats = { leaf, palm: new THREE.MeshStandardMaterial({ color: '#4f7a2c', roughness: 0.8 }), water: new THREE.MeshStandardMaterial({ color: '#4f86a8', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.85 }) };
  // végétation et rochers : vrais modèles 3D (instances), placés au hasard mais toujours au même endroit
  const spots = { bush: [], tree: [], rock: [], stone: [], trunk: [] };
  // concentrés près des pistes (là où on regarde) : la scène reste fluide
  const CELL = 12;
  for (let i = Math.floor((cx - SW / 2) / CELL); i <= Math.ceil((cx + SW / 2) / CELL); i++) for (let j = Math.floor((cy - SH / 2) / CELL); j <= Math.ceil((cy + SH / 2) / CELL); j++) {
    const r0 = hash(i, j); if (r0 > 0.115) continue;
    const x = (i + hash(i, j, 2)) * CELL, y = (j + hash(i, j, 5)) * CELL, d = dist(x, y);
    if (d < 8 || d > 260) continue;
    const t = r0 < 0.09 ? (d < 120 ? 'bush' : null) : r0 < 0.1 ? 'tree' : r0 < 0.103 ? 'rock' : r0 < 0.107 ? 'stone' : 'trunk';
    if (t) spots[t].push([x, y, 0.75 + hash(i, j, 7) * 0.6, hash(i, j, 9) * 6.28, Math.floor(hash(i, j, 11) * 16)]);
  }
  const simplifier = new SimplifyModifier();
  // keep : part des sommets conservée (les modèles Poly Haven sont très détaillés ; on les allège pour en mettre beaucoup)
  const place = async (list, model, scale = 1, sink = 0, shadow = true, keep = 0.2) => {
    const meshes = []; model.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (let vi = 0; vi < meshes.length; vi++) {
      const m = meshes[vi];
      const mine = list.filter(sp => sp[4] % meshes.length === vi); if (!mine.length) continue;
      m.material.side = THREE.DoubleSide;
      let geo = m.geometry;
      try { geo = await simplifier.modify(geo, Math.floor(geo.attributes.position.count * (1 - keep))); geo.computeVertexNormals(); } catch (err) { console.warn('Simplification impossible :', err); }
      if (!alive) return;
      const im = new THREE.InstancedMesh(geo, m.material, mine.length), o = new THREE.Object3D();
      mine.forEach(([x, y, sc, a], k) => { o.position.set(x, height(x, y) - sink, -y); o.rotation.set(0, a, 0); o.scale.setScalar(sc * scale); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
      im.castShadow = shadow; im.receiveShadow = true; scene.add(im);
    }
  };
  const gltf = new GLTFLoader();
  const model = (name) => gltf.loadAsync(`${ASSETS}models/${name}/${name}.gltf`);
  Promise.all([model('wild_rooibos_bush'), model('othonna_cerarioides'), model('namaqualand_boulder_04'), model('namaqualand_boulder_05'), model('dead_quiver_trunk')])
    .then(async ([bush, tree, rock, stone, trunk]) => {
      if (!alive) return;
      await place(spots.bush.slice(0, 900), bush, 1.6, 0.02, false, 0.15);
      await place(spots.tree.slice(0, 120), tree, 1.5, 0.05, true, 0.15);
      await place(spots.rock.slice(0, 20), rock, 1.0, 0.3, true, 0.12);
      await place(spots.stone.slice(0, 24), stone, 1.3, 0.05, true, 0.08);
      await place(spots.trunk.slice(0, 30), trunk, 1.0, 0.0, true, 0.2);
    }).catch(err => console.warn('Modèles 3D non chargés :', err));

  // repères du roadbook
  const lms = [];
  for (const [id, n] of map.nodes) for (const m of n.lm || []) {
    const q = m.type === 'arche' ? { x: n.x, y: n.y } : lmPosition(map, id, m);
    const g = landmark(m.type, mats);
    const yy = m.type === 'gue' || m.type === 'arche' ? base(q.x, q.y) : height(q.x, q.y);
    g.position.set(q.x, yy, -q.y);
    g.rotation.y = -((map.arrHead.get(id) || 0) * D2R) + (m.type === 'arche' ? 0 : Math.PI / 2);
    scene.add(g);
    const el = document.createElement('span'); el.className = 'gl-label'; el.textContent = m.label; labels.appendChild(el);
    lms.push({ g, el, top: LM_TOP[m.type] || 2.5 });
  }

  // la voiture
  const R12 = buildR12(); scene.add(R12.car);
  // phares et rampe LED : vrais projecteurs, allumés au coucher et la nuit
  const beams = [];
  const beam = (x, y, z, ang, power) => {
    const l = new THREE.SpotLight('#fff1d2', 0, 170, ang, 0.55, 1.2); l.position.set(x, y, z);
    const tgt = new THREE.Object3D(); tgt.position.set(x * 0.6, 0, z - 28); R12.car.add(l, tgt); l.target = tgt; beams.push({ l, power }); // sur la voiture (pas la carrosserie, masquée en vue intérieure)
  };
  for (const sx of [-1, 1]) beam(sx * 0.52, H(150), L(19) - 0.1, 0.42, 420);
  beam(0, H(168), L(4) - 0.12, 0.75, 320);
  const glowTex = softTex(), glows = [];
  for (const [x, y, z] of [[-0.52, H(150), L(19) - 0.1], [0.52, H(150), L(19) - 0.1], [0, H(168), L(4) - 0.14]]) {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff3cf', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.set(x, y, z); g.scale.set(1.1, 0.8, 1); R12.body.add(g); glows.push(g);
  }
  // heure du jour
  let tod = null, envRT = null, alive = true;
  const hdrCache = new Map();
  const hdrL = new HDRLoader().setDataType(THREE.FloatType);
  /** Analyse la photo : direction du point le plus lumineux (soleil) et couleur moyenne de l'horizon. */
  const analyse = (t) => {
    const { width: w, height: h, data } = t.image; let best = -1, bi = 0; const hor = [0, 0, 0]; let n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, l = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      if (l > best) { best = l; bi = y * w + x; }
      const v = y / (h - 1); if (Math.abs(v - 0.5) < 0.025) { hor[0] += data[i]; hor[1] += data[i + 1]; hor[2] += data[i + 2]; n++; }
    }
    const u = (bi % w) / w, v = Math.floor(bi / w) / (h - 1);
    // convention équirectangulaire de Three.js (ligne 0 = haut de la photo)
    const phi = (u - 0.5) * 2 * Math.PI, th = (0.5 - v) * Math.PI;
    const dir = new THREE.Vector3(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
    const i = bi * 4, m = Math.max(data[i], data[i + 1], data[i + 2]) || 1;
    return { dir, sunCol: new THREE.Color(data[i] / m, data[i + 1] / m, data[i + 2] / m), hor: hor.map(c => c / n) };
  };
  const applyTime = (name) => {
    const T = TOD[name] || TOD.jour; tod = TOD[name] ? name : 'jour';
    const want = tod;
    renderer.toneMappingExposure = T.exp;
    beams.forEach(b => { b.l.intensity = b.power * T.lights; });
    glows.forEach(g => { g.material.opacity = T.lights * 0.9; });
    R12.M.head.emissiveIntensity = 0.6 + T.lights * 3;
    if (bloom) bloom.strength = T.bloom;
    const use = (entry) => {
      if (!alive || tod !== want) return;
      scene.background = entry.tex; scene.backgroundIntensity = T.bg;
      scene.environment = entry.env; scene.environmentIntensity = T.env;
      if (T.moon) sunDir.set(Math.sin(T.moon[0] * D2R) * Math.cos(T.moon[1] * D2R), Math.sin(T.moon[1] * D2R), -Math.cos(T.moon[0] * D2R) * Math.cos(T.moon[1] * D2R));
      else sunDir.copy(entry.info.dir.y > 0.02 ? entry.info.dir : new THREE.Vector3(0.6, 0.35, -0.7)).normalize();
      sun.color.copy(T.moon ? new THREE.Color('#9fb6ff') : entry.info.sunCol); sun.intensity = T.si;
      const fc = new THREE.Color().setRGB(entry.info.hor[0] * T.bg, entry.info.hor[1] * T.bg, entry.info.hor[2] * T.bg, THREE.LinearSRGBColorSpace);
      scene.fog = new THREE.Fog(fc, T.fog[0], T.fog[1]);
    };
    if (hdrCache.has(T.hdr)) return use(hdrCache.get(T.hdr));
    hdrL.loadAsync(ASSETS + 'hdri/' + T.hdr).then(t => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      const entry = { tex: t, env: pm.fromEquirectangular(t).texture, info: analyse(t) };
      hdrCache.set(T.hdr, entry); use(entry);
    }).catch(err => console.warn('Ciel HDR non chargé :', err));
  };
  // roadbook du porte-roadbook : case en cours et suivante (tulipes dessinées depuis le SVG du roadbook)
  const tulipImg = new Map();
  let rbShown = -1, rbDirty = true;
  const drawRB = () => {
    const g = R12.rbCanvas.getContext('2d'), Wc = 512, Hc = 340;
    g.fillStyle = '#f6eedb'; g.fillRect(0, 0, Wc, Hc);
    if (!opts.rbCase) return;
    for (let k = 0; k < 2; k++) {
      const i = run.rb + k, c = opts.rbCase(i), y = k * 170;
      if (!c) { g.fillStyle = '#e8dcc0'; g.fillRect(0, y, Wc, 170); continue; }
      if (k === 0) { g.fillStyle = '#ffe9a6'; g.fillRect(0, y, Wc, 170); g.fillStyle = '#f4c20d'; g.fillRect(0, y, 10, 170); }
      g.strokeStyle = '#1e1810'; g.lineWidth = 3; g.strokeRect(1.5, y + 1.5, Wc - 3, 167); g.beginPath(); g.moveTo(130, y); g.lineTo(130, y + 170); g.moveTo(300, y); g.lineTo(300, y + 170); g.stroke();
      g.fillStyle = k === 0 ? '#d92b22' : '#1e1810'; g.fillRect(18, y + 12, 44, 30); g.fillStyle = '#fff'; g.font = '700 24px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.fillText(String(c.n), 40, y + 36);
      g.textAlign = 'left'; g.fillStyle = '#1e1810'; g.font = '700 44px Bahnschrift, sans-serif'; g.fillText(c.total, 16, y + 96);
      g.font = '700 30px Bahnschrift, sans-serif'; g.fillStyle = '#5d4a30'; g.fillText(c.partial, 16, y + 140);
      let im = tulipImg.get(i);
      if (!im) { im = new Image(); im.onload = () => { rbDirty = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.svg); tulipImg.set(i, im); }
      if (im.complete && im.naturalWidth) g.drawImage(im, 140, y + 6, 156, 156);
      g.fillStyle = '#1e1810'; g.font = '600 22px Bahnschrift, sans-serif';
      (c.labels || []).slice(0, 4).forEach((t, n) => g.fillText('• ' + t, 312, y + 38 + n * 30));
      if (c.halt) { g.fillStyle = '#d92b22'; g.fillRect(312, y + 132, 90, 28); g.fillStyle = '#fff'; g.fillText('ARRÊT', 322, y + 154); }
    }
  };
  let handT = 0, handDur = 0.32;
  // poussière
  const dustTex = softTex(), dust = [];
  for (let k = 0; k < 140; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0, color: '#e0c49a' })); s.visible = false; scene.add(s); dust.push({ s, age: 9, life: 1 }); }
  let dustI = 0;
  // flèches de direction au-dessus des embranchements
  const arrows = { good: new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex('#2fae55'), depthTest: false, transparent: true })), pick: new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex('#ffffff'), depthTest: false, transparent: true })) };
  for (const a of Object.values(arrows)) { a.scale.set(2.6, 2.6, 1); a.renderOrder = 10; a.visible = false; scene.add(a); }

  // taille
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  var bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.2, 0.55, 0.92); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vig: { value: 0.32 }, sat: { value: 1.08 }, con: { value: 1.06 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, sat, con; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, sat);
        col = (col - 0.5) * con + 0.5;
        float d = distance(vUv, vec2(0.5)); col *= 1.0 - vig * smoothstep(0.35, 0.85, d);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`,
  });
  composer.addPass(grade);
  applyTime(opts.time || 'jour');
  const fit = () => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(fit); ro.observe(container); fit();

  let mode = 'int', last = performance.now(), t = 0, prevH = null, roll = 0, pitch = 0, prevV = 0, brake = 0, spin = 0, ttT = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v3 = new THREE.Vector3();
  let camInit = false;
  let peek = null; // diagnostic : caméra placée autour de la voiture depuis la console (angle °, distance, hauteur)

  function exitPoint(nodeId, edgeId) {
    const e = map.edges[edgeId]; if (!e) return null;
    const fromA = e.a === nodeId, q = pointAt(e, fromA ? Math.min(14, e.len * 0.6) : e.len - Math.min(14, e.len * 0.6));
    return q;
  }

  return {
    setTime(name) { applyTime(name); },
    stats() { let im = 0, n = 0, tris = 0; scene.traverse(o => { if (o.isInstancedMesh) { im++; n += o.count; tris += (o.geometry.index ? o.geometry.index.count / 3 : 0) * o.count; } }); return { instancedMeshes: im, instances: n, mtris: +(tris / 1e6).toFixed(2), calls: renderer.info.render.calls, ftris: renderer.info.render.triangles }; },
    time() { return tod; },
    tap(dur = 0.32) { handDur = dur; handT = dur; },
    handInfo() { return { t: handT, pos: R12.hand.position.toArray().map(v => +v.toFixed(3)), rest: R12.handRest.toArray().map(v => +v.toFixed(3)), key: R12.handKey.toArray().map(v => +v.toFixed(3)), visible: R12.inside.visible }; },
    peek(a, d = 6, h = 1.6) { peek = a == null ? null : { a, d, h }; },
    setMode(m) { mode = m; camInit = false; R12.inside.visible = m === 'int'; R12.body.visible = m !== 'int'; R12.wheels.forEach(w => { w.visible = m !== 'int'; }); },
    render() {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000) * (run.paused ? 0 : 1); last = now; t += dt;
      const car = run.car, p = car.pos(), v = car.v || 0;
      // pose de la voiture sur le relief
      const [fx, fy] = dirVec(p.h), gy = base(p.x, p.y);
      const slopeF = (base(p.x + fx * 1.3, p.y + fy * 1.3) - base(p.x - fx * 1.3, p.y - fy * 1.3)) / 2.6;
      const slopeR = (base(p.x + fy * 0.7, p.y - fx * 0.7) - base(p.x - fy * 0.7, p.y + fx * 0.7)) / 1.4;
      const turn = prevH == null || dt === 0 ? 0 : angDiff(p.h, prevH) / dt; prevH = p.h;
      roll += ((clamp(turn * v * 0.0009, -0.07, 0.07)) - roll) * Math.min(1, dt * 4);
      const acc = dt > 0 ? (v - prevV) / dt : 0; prevV = v;
      pitch += (clamp(acc * 0.012, -0.03, 0.03) - pitch) * Math.min(1, dt * 4);
      brake += ((acc < -0.3 || (car.target === 0 && v > 0.3)) ? 1 : -1) * dt * 6; brake = clamp(brake, 0, 1);
      R12.car.position.set(p.x, gy, -p.y);
      R12.car.rotation.set(Math.atan(slopeF), -p.h * D2R, 0, 'YXZ');
      R12.car.rotation.z = Math.atan(slopeR);
      const bob = v > 1 ? Math.sin(t * 15) * 0.008 * Math.min(1, v / 10) : 0;
      R12.body.position.y = bob; R12.body.rotation.set(pitch, 0, roll);
      R12.inside.position.y = bob; R12.inside.rotation.set(pitch, 0, roll);
      spin += v * dt / 0.29; R12.wheels.forEach(w => { w.children.forEach(c => { c.rotation.x = -spin; }); });
      R12.M.tail.emissiveIntensity = 0.25 + brake * 2.2;
      // Terratrip de la planche de bord
      ttT += dt; if (mode === 'int' && ttT > 0.2 && run.dev) { ttT = 0; drawTT(R12.ttCanvas, run.dev.view()); R12.ttTex.needsUpdate = true; }
      if (mode === 'int' && (run.rb !== rbShown || rbDirty)) { rbShown = run.rb; rbDirty = false; drawRB(); R12.rbTex.needsUpdate = true; }
      if (handT > 0) handT = Math.max(0, handT - Math.min(dt || 0.016, 0.05));
      const hk = handT > 0 ? Math.sin(Math.PI * (1 - handT / handDur)) : 0;
      R12.hand.position.lerpVectors(R12.handRest, R12.handKey, hk);
      // caméra
      if (mode === 'int') {
        camera.fov = 68;
        R12.car.updateMatrixWorld(true);
        camPos.set(0.36, 1.24, L(350)).applyMatrix4(R12.inside.matrixWorld);
        camLook.set(0.3, 0.9, L(350) - 10).applyMatrix4(R12.inside.matrixWorld);
        camera.position.copy(camPos); camera.lookAt(camLook);
      } else {
        camera.fov = 60;
        const want = v3.set(p.x - fx * 9, gy + 3.4, -(p.y - fy * 9));
        if (!camInit) { camera.position.copy(want); camInit = true; }
        camera.position.lerp(want, 1 - Math.exp(-dt * 4));
        camera.position.y = Math.max(camera.position.y, height(camera.position.x, -camera.position.z) + 1.2);
        camera.lookAt(p.x + fx * 6, gy + 1.0, -(p.y + fy * 6));
      }
      if (peek) { const a = (p.h + peek.a) * D2R; camera.position.set(p.x + Math.sin(a) * peek.d, gy + peek.h, -(p.y + Math.cos(a) * peek.d)); camera.lookAt(p.x, gy + 0.8, -p.y); }
      camera.updateProjectionMatrix();
      // soleil et ombres qui suivent la voiture
      sun.position.set(p.x + sunDir.x * 150, gy + sunDir.y * 150, -p.y + sunDir.z * 150); sun.target.position.set(p.x, gy, -p.y);
      // poussière
      if (v > 2 && dt > 0) {
        const nb = Math.min(3, v * dt * 1.4 + (Math.random() < v * dt ? 1 : 0));
        for (let k = 0; k < nb; k++) {
          const d = dust[dustI++ % dust.length], side = Math.random() < 0.5 ? -0.7 : 0.7, bx = p.x - fx * 1.9 + fy * side, by = p.y - fy * 1.9 - fx * side;
          d.s.position.set(bx, base(bx, by) + 0.3, -by); d.vx = -fx * v * 0.15 + (Math.random() - 0.5); d.vy = -fy * v * 0.15 + (Math.random() - 0.5); d.vz = 0.6 + Math.random() * 0.8; d.age = 0; d.life = 1.8 + Math.random() * 1.4; d.r = 0.8 + Math.random() * 0.6; d.s.visible = true;
        }
      }
      for (const d of dust) {
        if (d.age >= d.life) { d.s.visible = false; continue; }
        d.age += dt; const k = d.age / d.life;
        d.s.position.x += d.vx * dt; d.s.position.z -= d.vy * dt; d.s.position.y += d.vz * dt; d.vx *= 0.97; d.vy *= 0.97; d.vz *= 0.96;
        const sc = d.r + k * 3.5; d.s.scale.set(sc, sc, 1); d.s.material.opacity = 0.42 * (1 - k) * Math.min(1, k * 6 + 0.2);
      }
      // flèches de direction
      arrows.good.visible = arrows.pick.visible = false;
      const up = car.upcoming();
      const showArrow = (a, nodeId, edgeId, lift) => {
        const q = exitPoint(nodeId, edgeId); if (!q) return;
        a.position.set(q.x, base(q.x, q.y) + 2.8 + lift, -q.y);
        const rel = clamp(angDiff(q.h, p.h), -100, 100);
        a.material.rotation = -rel * D2R; a.visible = true;
        const sc = clamp(a.position.distanceTo(camera.position) * 0.075, 2.6, 13); a.scale.set(sc, sc, 1); // lisible même de loin
      };
      if (up.list.length > 1 && up.dist < 260 && up.idx >= 0) showArrow(arrows.pick, up.node, up.list[up.idx].edge, 0);
      if (run.opts.guided && !run.offRoute && up.dist < 260) {
        const ri = run.R.nodes.indexOf(up.node), good = ri >= 0 ? run.R.edges[ri] : null;
        if (good != null && up.list.some(x => x.edge === good)) showArrow(arrows.good, up.node, good, 0.05);
      }
      // drapeaux, balise d'antenne
      for (const { g } of lms) { if (g.userData.flag) g.userData.flag.rotation.y = Math.sin(t * 3) * 0.25; if (g.userData.blink) g.userData.blink.material.emissiveIntensity = Math.sin(t * 4) > 0 ? 2.5 : 0.1; }
      composer.render();
      // noms des repères
      const W = container.clientWidth, Hh = container.clientHeight;
      for (const lm of lms) {
        v3.copy(lm.g.position); v3.y += lm.top;
        const d = v3.distanceTo(camera.position);
        v3.project(camera);
        if (v3.z > 1 || d > 380 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { lm.el.style.display = 'none'; continue; }
        lm.el.style.display = 'block';
        lm.el.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v3.y) / 2 * Hh).toFixed(1)}px) translate(-50%, -100%) scale(${clamp(1.3 - d / 400, 0.65, 1.1).toFixed(2)})`;
        lm.el.style.opacity = clamp(1.5 - d / 300, 0.35, 1).toFixed(2);
      }
    },
    dispose() {
      ro.disconnect();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
      alive = false; for (const e of hdrCache.values()) { e.tex.dispose(); e.env.dispose(); } composer.dispose(); pm.dispose(); renderer.dispose(); cv.remove(); labels.remove();
    },
  };
}
