// Géométrie des parcours et dynamique de la voiture (sans DOM).
// Repère : x vers l'est, y vers le nord, cap 0 = nord, sens horaire, en mètres.

const D2R = Math.PI / 180;
export const dirVec = (h) => [Math.sin(h * D2R), Math.cos(h * D2R)];
export const headingOf = (dx, dy) => ((Math.atan2(dx, dy) / D2R) + 360) % 360;
export const angDiff = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };

function bezierPts(p0, p2, bend, n = 14) {
  const mx = (p0[0] + p2[0]) / 2, my = (p0[1] + p2[1]) / 2;
  const dx = p2[0] - p0[0], dy = p2[1] - p0[1];
  const L = Math.hypot(dx, dy) || 1;
  const px = dy / L, py = -dx / L; // perpendiculaire droite
  const c = [mx + px * 2 * bend, my + py * 2 * bend];
  if (!bend) return [p0, p2];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]]);
  }
  return pts;
}

function polyLen(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }

// Construit la carte à partir d'une description « tortue ».
// def = { start:{id,x,y,heading,lm}, legs:[{to,len,bend,turn,limit,surface,lm,nodeLm}], branches:[{from,turn,len,bend,to,join,limit,surface,lm,nodeLm,then:[...]}] }
export function buildMap(def) {
  const nodes = new Map();
  const edges = [];
  const arrHead = new Map();
  const addNode = (id, x, y, lm) => { if (!nodes.has(id)) nodes.set(id, { id, x, y, edges: [], lm: lm || [] }); else if (lm) nodes.get(id).lm.push(...lm); return nodes.get(id); };
  const addEdge = (a, b, pts, o = {}) => {
    const e = { id: edges.length, a: a.id, b: b.id, pts, len: polyLen(pts), limit: o.limit || 70, surface: o.surface || 'piste', lm: o.lm || [], name: o.name || '' };
    e.cum = [0]; for (let i = 1; i < pts.length; i++) e.cum.push(e.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    edges.push(e); a.edges.push(e.id); b.edges.push(e.id);
    return e;
  };
  const s = def.start;
  addNode(s.id, s.x || 0, s.y || 0, s.lm);
  arrHead.set(s.id, s.heading || 0);
  const route = { nodes: [s.id], edges: [], dirs: [] };

  const runLegs = (fromId, legs, isMain) => {
    let cur = fromId;
    for (const lg of legs) {
      const a = nodes.get(cur);
      const h = (arrHead.get(cur) + (lg.turn || 0) + 360) % 360;
      let p2;
      if (lg.join || nodes.has(lg.to)) {
        const t = nodes.get(lg.join || lg.to); p2 = [t.x, t.y];
      } else {
        const d = dirVec(h); p2 = [a.x + d[0] * lg.len, a.y + d[1] * lg.len];
      }
      // pour une jonction, on pré-courbe pour partir dans le cap demandé
      let pts;
      if (lg.join) {
        const d = dirVec(h);
        const L = Math.hypot(p2[0] - a.x, p2[1] - a.y);
        const c = [a.x + d[0] * L * 0.45, a.y + d[1] * L * 0.45];
        pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t; pts.push([u * u * a.x + 2 * u * t * c[0] + t * t * p2[0], u * u * a.y + 2 * u * t * c[1] + t * t * p2[1]]); }
      } else pts = bezierPts([a.x, a.y], p2, lg.bend || 0);
      const b = addNode(lg.join || lg.to, p2[0], p2[1], lg.nodeLm);
      if (lg.nocase) b.nocase = true;
      if (lg.halt) b.halt = true;
      const e = addEdge(a, b, pts, lg);
      const n = pts.length;
      if (!arrHead.has(b.id)) arrHead.set(b.id, headingOf(pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]));
      if (isMain) { route.nodes.push(b.id); route.edges.push(e.id); route.dirs.push(1); }
      cur = b.id;
    }
  };
  runLegs(s.id, def.legs, true);
  for (const br of def.branches || []) {
    const first = Object.assign({}, br, { then: undefined });
    runLegs(br.from, [first, ...(br.then || [])], false);
  }
  const map = { nodes, edges, route, arrHead };
  // distance cumulée le long du parcours
  map.routeCum = [0];
  for (let i = 0; i < route.edges.length; i++) map.routeCum.push(map.routeCum[i] + edges[route.edges[i]].len);
  map.routeIndexOfEdge = new Map(route.edges.map((e, i) => [e, i]));
  return map;
}

export function pointAt(edge, s) {
  s = Math.max(0, Math.min(edge.len, s));
  const c = edge.cum;
  let i = 1; while (i < c.length - 1 && c[i] < s) i++;
  const p0 = edge.pts[i - 1], p1 = edge.pts[i];
  const seg = c[i] - c[i - 1] || 1;
  const t = (s - c[i - 1]) / seg;
  return { x: p0[0] + (p1[0] - p0[0]) * t, y: p0[1] + (p1[1] - p0[1]) * t, h: headingOf(p1[0] - p0[0], p1[1] - p0[1]) };
}

// Cap de sortie d'une arête depuis un nœud (lissé sur ~30 m)
export function exitHeading(map, nodeId, edgeId) {
  const e = map.edges[edgeId];
  const fromA = e.a === nodeId;
  const d = Math.min(30, e.len * 0.5);
  const p = pointAt(e, fromA ? d : e.len - d);
  const n = map.nodes.get(nodeId);
  return headingOf(p.x - n.x, p.y - n.y);
}
// Cap d'arrivée au nœud par une arête
export function arrivalHeading(map, nodeId, edgeId) { return (exitHeading(map, nodeId, edgeId) + 180) % 360; }

export function exitsAt(map, nodeId, inEdgeId) {
  const n = map.nodes.get(nodeId);
  const hIn = arrivalHeading(map, nodeId, inEdgeId);
  const list = n.edges.filter(id => id !== inEdgeId).map(id => ({ edge: id, rel: angDiff(exitHeading(map, nodeId, id), hIn), head: exitHeading(map, nodeId, id) }));
  list.sort((a, b) => a.rel - b.rel);
  let def = 0; list.forEach((x, i) => { if (Math.abs(x.rel) < Math.abs(list[def].rel)) def = i; });
  return { list, def, hIn };
}

export const ACC = 2.2, BRAKE = 5.5, VMAX_KMH = 115;

export class Car {
  constructor(map, edgeId, s = 0, dir = 1) {
    this.map = map; this.edge = edgeId; this.s = s; this.dir = dir;
    this.v = 0; this.target = 0; this.sel = 0; this.lock = 0; this.deadEnd = false; this.picked = false; // picked : l'équipage a choisi sa piste pour la prochaine fourche
    this.odo = 0;
  }
  get e() { return this.map.edges[this.edge]; }
  nextNode() { const e = this.e; return this.dir > 0 ? e.b : e.a; }
  prevNode() { const e = this.e; return this.dir > 0 ? e.a : e.b; }
  distToNext() { return this.dir > 0 ? this.e.len - this.s : this.s; }
  pos() { const p = pointAt(this.e, this.s); if (this.dir < 0) p.h = (p.h + 180) % 360; return p; }
  upcoming() {
    const id = this.nextNode();
    const ex = exitsAt(this.map, id, this.edge);
    const idx = ex.list.length ? Math.max(0, Math.min(ex.list.length - 1, ex.def + this.sel)) : -1;
    return { node: id, ...ex, idx, dist: this.distToNext() };
  }
  steer(d) {
    const u = this.upcoming(); this.picked = u.list.length > 1;
    if (u.list.length < 2) { this.sel = 0; return; }
    const idx = Math.max(0, Math.min(u.list.length - 1, u.def + this.sel + d));
    this.sel = idx - u.def;
  }
  uturn() {
    if (this.v > 10 / 3.6) return false;
    this.dir = -this.dir; this.v = 0; this.sel = 0; this.picked = false; this.deadEnd = false;
    return true;
  }
  // avance de dt secondes ; renvoie la liste des nœuds franchis
  step(dt, maxKmh = VMAX_KMH) {
    const tgt = Math.min(this.lock > 0 ? 0 : this.target, maxKmh) / 3.6;
    if (this.lock > 0 && this.v < 0.3) this.lock -= dt;
    const dv = tgt - this.v;
    this.v += Math.max(-BRAKE * dt, Math.min(ACC * dt, dv));
    if (this.v < 0.05 && tgt === 0) this.v = 0;
    let ds = this.v * dt;
    const passed = [];
    this.odo += ds;
    let guard = 0;
    while (ds > 0 && guard++ < 10) {
      const rem = this.distToNext();
      if (ds < rem) { this.s += this.dir * ds; ds = 0; break; }
      // arrivée sur un nœud
      ds -= rem;
      const node = this.nextNode();
      const u = this.upcoming();
      if (!u.list.length) { // cul-de-sac
        this.s = this.dir > 0 ? this.e.len : 0; this.v = 0; this.target = 0; this.deadEnd = true; this.odo -= ds; ds = 0;
        passed.push({ node, from: this.edge, to: null });
        break;
      }
      const ch = u.list[u.idx];
      const from = this.edge;
      const ne = this.map.edges[ch.edge];
      this.edge = ch.edge; this.dir = ne.a === node ? 1 : -1; this.s = this.dir > 0 ? 0 : ne.len; this.sel = 0; this.picked = false;
      passed.push({ node, from, to: ch.edge });
    }
    return passed;
  }
}
