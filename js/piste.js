// Vue de route photographique (WebGL 2, aucune bibliothèque) : panorama réel, sol en photos, relief doux,
// cailloux et herbes détourés, et la vraie R12 vue de dos. La géométrie est celle du parcours : virages et fourches exacts.
// Monde : x vers l'est, y vers le nord, z vers le haut, en mètres. Cap h : 0 = nord, 90 = est.
import { pointAt, dirVec, angDiff } from './world.js';
import { lmPosition } from './trackview.js';

const D2R = Math.PI / 180, DIR = 'img/piste/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), p), mix(hash(i, j + 1), hash(i + 1, j + 1), p), q); };
export const ROAD = 3.1; // demi-largeur de la piste
const CAM = { back: 8.6, up: 3.1, look: .9, ahead: 30 };
const SUN_AZ = 300; // le soleil des panoramas (à u = .6155 dans la photo) est placé à ce cap
// lumière selon l'heure : hauteur du soleil, sa couleur, l'ambiance, la brume (teinte et force), le halo, la teinte des objets détourés, les phares
const TIME = {
  jour: { el: 46, sun: [1.02, .95, .84], amb: [.30, .33, .40], haze: [.93, .86, .78, .10], glow: [.35, .33, .28], sky: [1, 1, 1], obj: [1.02, 1, .98], beam: 0 },
  coucher: { el: 13, sun: [1.15, .87, .61], amb: [.21, .25, .35], haze: [1, .55, .24, .25], glow: [1, .55, .22], sky: [1.18, .92, .74], obj: [1, 1, 1], beam: 0 },
  nuit: { el: 38, sun: [.075, .09, .15], amb: [.035, .043, .078], haze: [.10, .12, .22, .55], glow: [0, 0, 0], sky: [.62, .72, 1.05], obj: [.10, .12, .19], beam: 1 },
};
// emprise dans la planche : x, y, largeur, hauteur, pied (fraction depuis le haut) ; b : 1 = planche des repères
const SPR = { t1: [0, 0, 512, 512, .88], t2: [512, 0, 512, 512, .88], t3: [1024, 0, 512, 512, .88], t4: [1536, 0, 512, 512, .88], r1: [0, 512, 512, 512, .88], r2: [512, 512, 512, 512, .88], r3: [1024, 512, 512, 512, .88], r4: [1536, 512, 512, 512, .88], r5: [0, 1024, 512, 512, .88], r6: [512, 1024, 512, 512, .88], r7: [1024, 1024, 512, 512, .88], wall: [0, 1536, 1024, 404, .696] };
const REP = { palmier: [10, 10, 401, 603], antenne: [421, 10, 131, 601], pylone: [562, 10, 244, 596], drapeau: [816, 10, 299, 588], mosquee: [1125, 10, 537, 569], puits: [10, 623, 442, 547], panneau: [462, 623, 474, 485], acacia: [946, 623, 691, 465], ruine: [10, 1180, 643, 462], arche: [663, 1180, 610, 429], village: [1283, 1180, 594, 355], borne: [10, 1652, 177, 349], cairn: [197, 1652, 259, 315] };
for (const [k, v] of Object.entries(REP)) SPR[k] = [...v, k === 'puits' ? .93 : .975, 1];
const TH = [2048, 2011]; // hauteur des deux planches

const VS = `#version 300 es
precision highp float; layout(location=0) in vec2 a; uniform vec3 uC; uniform vec4 uF; uniform vec4 uB; uniform sampler2D uD; uniform mat4 uM; out vec3 w; out vec2 df;
void main(){ float t=a.y*a.y*a.y; float d=mix(uF.z,1400.,t); float an=a.x*uF.w; vec2 f=uF.xy; vec2 r=vec2(f.y,-f.x);
 vec2 p=uC.xy+(f+r*an)*d; vec2 q=texture(uD,(p-uB.xy)*uB.zw).rg; df=q; w=vec3(p,q.g); gl_Position=uM*vec4(w,1.); }`;
const COMMON = `
uniform vec3 uC,uS,uSun,uAmb,uGlow,uTint,uObj; uniform vec4 uHaze,uBeam; uniform float uBn; uniform sampler2D uP; uniform float uA;
vec3 beam(vec3 w){ if(uBn<=0.) return vec3(0.); vec2 q=w.xy-uBeam.xy; float f=dot(q,uBeam.zw), s=abs(q.x*uBeam.w-q.y*uBeam.z); if(f<.5) return vec3(0.); float a=s/f; return vec3(1.,.84,.58)*uBn*(smoothstep(.62,.12,a)*.75+smoothstep(.2,.0,a)*.6)*smoothstep(1.,6.,f)*exp(-f/42.)*2.1; }
vec3 sky(vec3 d,float l){ float u=(atan(d.x,d.y)-uA)/6.2831853; float el=asin(clamp(d.z,-1.,1.))/3.14159265; float v=(.5-el-.1875)*2.; return textureLod(uP,vec2(u,clamp(v,.002,.998)),l).rgb; }
vec3 lin(vec3 c){return c*c;}
vec3 haze(vec3 c,vec3 w){ vec3 d=w-uC; float t=length(d); d/=t; float s=max(0.,dot(normalize(vec3(d.xy,0.)),normalize(vec3(uS.xy,0.)))); vec3 h=lin(sky(normalize(vec3(d.xy,.05)),6.)); h=mix(h,uHaze.rgb,uHaze.a*(1.+1.2*s*s*s)); float f=1.-exp(-t*t/520000.-t/1900.); return mix(c,h*.92,f); }
vec3 grade(vec3 c,vec2 uv){ c=c*vec3(1.03,.985,.92); c=c*(1.+c*.12)/(1.+c*.42)*1.22; c=sqrt(max(c,0.)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.42); c+=vec3(-.012,-.004,.018)*(1.-l); vec2 q=uv-.5; c*=1.-dot(q,q)*.75; return c; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 w; in vec2 df; out vec4 o; uniform sampler2D uG,uGn,uK,uKn,uR,uRn,uN,uD; uniform vec4 uNb; uniform vec4 uB; uniform vec2 uV; ${COMMON}
float n2(vec2 p){ return texture(uK,p).g; }
void main(){ vec2 p=w.xy; float t=length(w-uC); vec2 uv=gl_FragCoord.xy/uV;
 vec2 dg=texture(uD,(p-uB.xy)*uB.zw).rg; float d=dg.r;
 float br=(n2(p*.031)-.5)*2.4+(n2(p*.11)-.5)*1.3; float road=1.-smoothstep(${ROAD.toFixed(1)}-.5,${ROAD.toFixed(1)}+.9,d+br);
 vec2 nu=(p-uNb.xy)*uNb.zw; float rut=0.,berm=0.; if(all(greaterThan(nu,vec2(.01)))&&all(lessThan(nu,vec2(.99)))){ vec4 m=texture(uN,nu); rut=m.g; berm=m.b; }
 float far=smoothstep(30.,160.,t);
 vec3 g1=texture(uG,p*.21).rgb, g2=texture(uG,mat2(.8,.6,-.6,.8)*p*.053).rgb, k1=texture(uK,p*.27).rgb;
 float mk=smoothstep(.36,.6,texture(uK,p*.013).g+(texture(uG,p*.04).g-.45)*.6);
 vec3 gr=mix(lin(g1),lin(g2),.35+.45*far); gr=mix(gr,lin(k1)*vec3(1.12,.86,.62),mk*.7*(1.-.6*far));
 vec3 rd=mix(lin(texture(uR,p*.34).rgb),lin(texture(uR,p*.071).rgb),.4+.4*far)*vec3(1.72,1.62,1.5);
 float pebble=smoothstep(.5,.62,n2(p*.6))*(1.-rut)*.5; rd=mix(rd,lin(k1)*vec3(1.2,.95,.72),pebble*.55*(1.-far));
 rd=mix(vec3(dot(rd,vec3(.33))),rd,.70); rd*=mix(1.,.62,rut*.9); rd*=1.+berm*.22;
 gr=mix(vec3(dot(gr,vec3(.33))),gr,.60)*vec3(.72,.62,.55); gr*=.72+.55*smoothstep(.3,.7,n2(p*.007)); vec3 al=mix(gr,rd,road);
 vec3 n=mix(texture(uGn,p*.21).rgb,texture(uKn,p*.27).rgb,mk*.7)*2.-1.; vec3 nr=texture(uRn,p*.34).rgb*2.-1.; n=mix(n*vec3(1.7,1.7,1.),nr*vec3(1.2,1.2,1.),road); n.xy*=1.-.85*far;
 float e=1.6; float hx=texture(uD,(p+vec2(e,0.)-uB.xy)*uB.zw).g-texture(uD,(p-vec2(e,0.)-uB.xy)*uB.zw).g, hy=texture(uD,(p+vec2(0.,e)-uB.xy)*uB.zw).g-texture(uD,(p-vec2(0.,e)-uB.xy)*uB.zw).g;
 vec2 rg=vec2(dFdx(rut),dFdy(rut)); vec3 N=normalize(vec3(-hx/(2.*e)*1.5+n.x*.75,-hy/(2.*e)*1.5+n.y*.75,1.));
 float lum=max(0.,dot(N,uS))/max(.18,uS.z); if(uNb.w>0.) al*=mix(1.,.5,smoothstep(-.02,-.16,dg.g)*(1.-smoothstep(5.,9.,d)));
 vec3 c=al*(uSun*lum+uAmb+beam(w)*(.55+.45*N.z+n.y*.3));
 c=haze(c,w); o=vec4(grade(c,uv),1.); }`;
const SV = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 uM; out vec2 u; out vec4 k; out vec3 w; out float m;
void main(){ u=b.xy; k=c; w=a.xyz; m=b.z; gl_Position=uM*vec4(a.xyz,1.); gl_Position.z-=b.w*gl_Position.w; }`;
const SF = `#version 300 es
precision highp float; in vec2 u; in vec4 k; in vec3 w; in float m; out vec4 o; uniform sampler2D uT,uL,uQ,uW,uX; uniform float uTm; uniform vec2 uV; ${COMMON}
void main(){ vec2 uv=gl_FragCoord.xy/uV;
 if(m<.5){ vec4 t=texture(uT,u,-1.); if(t.a<.03)discard; vec3 c=haze(lin(t.rgb)*k.rgb*(uObj+beam(w)*.8),w); o=vec4(grade(c,uv),t.a*k.a); }        // détourage de la planche
 else if(m<1.5){ float a=texture(uT,u).a; o=vec4(.05,.03,.05,a*k.a); }                                                    // ombre portée
 else if(m<2.5){ vec4 t=texture(uQ,u); if(t.a<.02)discard; vec3 c=lin(t.rgb); c*=mix(vec3(.50,.46,.52),vec3(1.24,1.08,.9),smoothstep(1.02,.25,u.y)); c+=vec3(1.,.5,.2)*.10*smoothstep(.5,0.,u.x)*c*uGlow.r; o=vec4(grade(c*k.rgb*(uObj*mix(1.,1.9,uBn)),uv),t.a*k.a); } // la voiture
 else if(m<3.5){ vec2 q=u*2.-1.; float r=dot(q,q); if(r>1.)discard; float n=texture(uW,u*.35+k.rg*7.).g*.6+texture(uW,u*.8+k.gr*3.).g*.4; float a=(1.-r)*(1.-r)*smoothstep(.18,.62,n+.22*(1.-r)); vec3 c=vec3(.62,.44,.30)*(1.15+.5*(.5-u.y))*uObj+vec3(.10,.012,.004)*uBn; o=vec4(grade(haze(c,w),uv),a*k.a); } // poussière
 else if(m<4.5){ vec2 q=u*2.-1.; float r=clamp(1.-dot(q,q),0.,1.); o=vec4(.035,.022,.03,r*r*k.a); }                      // ombre douce
 else if(m<5.5){ float a=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x); o=vec4(k.rgb,a*k.a); }                       // piste choisie
 else if(m<6.5){ vec4 t=texture(uL,u,-1.); if(t.a<.03)discard; vec3 c=haze(lin(t.rgb)*k.rgb*(uObj+beam(w)*.8),w); o=vec4(grade(c,uv),t.a*k.a); } // repère
 else if(m<7.5){ float a=texture(uL,u).a; o=vec4(.05,.03,.05,a*k.a); }
 else if(m<8.5){ float a=texture(uX,u).a; if(a<.03)discard; o=vec4(grade(haze(k.rgb*(uObj+beam(w)*.8),w),uv),a*.94); }     // texte peint
 else if(m<9.5){ vec3 d=normalize(w-uC); float t=length(w-uC); vec2 p=w.xy; float f=pow(1.-abs(d.z),3.);
  vec2 g=vec2(textureLod(uW,p*.06+vec2(uTm*.010,0.),4.5).g+textureLod(uW,p*.17-vec2(0.,uTm*.022),4.5).g, textureLod(uW,p*.11-vec2(uTm*.016,0.),4.5).g+textureLod(uW,p*.23+vec2(uTm*.02,uTm*.03),4.).g)-2.*textureLod(uW,p,9.).g; g*=mix(4.5,2.,smoothstep(20.,120.,t));
  float n=textureLod(uW,p*.035,5.).g-textureLod(uW,p,9.).g, x=k.r+n*2.6+(texture(uW,p*.4).g-.45)*.12; float a=smoothstep(.34,.42,x), e=smoothstep(.02,.30,x);          // rive irrégulière
  vec3 q=normalize(vec3(d.xy+g*.10,max(.02,abs(d.z)*.55+.035+g.y*.11))); vec3 rf=lin(sky(q,2.))*uTint;
  vec3 bed=lin(texture(uW,p*.27).rgb)*vec3(.55,.46,.30)*(uSun+uAmb+beam(w)); vec3 c=mix(bed,vec3(.05,.045,.03)*(uSun+uAmb+beam(w)),smoothstep(.4,.95,x)*.8);
  c=mix(c,rf*mix(.95,.5,uBn),clamp(.12+f*.75,0.,.88)); c+=uSun*pow(max(0.,dot(q,uS)),60.)*(.25+1.6*smoothstep(-.1,.5,g.y));
  c+=(uSun+uAmb)*.22*smoothstep(.40,.425,x)*smoothstep(.47,.43,x)*smoothstep(-.15,.2,g.x);                                              // écume au bord
  vec3 mud=lin(texture(uW,p*.27).rgb)*vec3(.40,.31,.21)*(uSun+uAmb+beam(w)); o=vec4(grade(haze(mix(mud,c,a),w),uv),mix(e*.8,1.,a)*k.a); } // eau et berge mouillée
 else { vec2 q=u*2.-1.; float r=clamp(1.-dot(q,q),0.,1.); o=vec4(k.rgb*(r*r*r+smoothstep(.75,1.,r)*1.5),r*r*k.a); } }`; // feux
const PV = `#version 300 es
layout(location=0) in vec2 a; out vec2 q; void main(){ q=a; gl_Position=vec4(a,.9999,1.); }`;
const PF = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec3 uX,uY,uZ; uniform vec2 uV; uniform vec2 uO; ${COMMON}
void main(){ vec3 d=normalize(uZ+uX*(q.x-uO.x)+uY*(q.y-uO.y)); vec3 c=lin(sky(d,0.)); float s=max(0.,dot(d,uS)); c*=mix(vec3(1.),uTint,smoothstep(.35,0.,d.z)); c+=uGlow*(pow(s,24.)*.5+pow(s,5.)*.13); if(uBn>0.)c*=.55; c*=mix(1.,.72,smoothstep(.05,.6,d.z)); o=vec4(grade(c,gl_FragCoord.xy/uV),1.); }`;

/** Gués et oueds : un lit en travers de la piste, un peu avant le repère (gué) ou juste derrière (oued infranchissable). */
const waters = (map) => { const r = []; for (const [id, n] of map.nodes) for (const m of n.lm || []) if (m.type === 'gue' || m.type === 'oued') { const h = map.arrHead.get(id) || 0, [dx, dy] = dirVec(h), k = m.type === 'gue' ? -17 : 15, [ux, uy] = dirVec(h + 82); r.push({ id, x: n.x + dx * k, y: n.y + dy * k, ux, uy, w: m.type === 'gue' ? 5.4 : 9 }); } return r; };
const SEEN = new WeakMap(); // carte -> texture distance + hauteur
function field(map) {
  if (SEEN.has(map)) return SEEN.get(map);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const e of map.edges) for (const [x, y] of e.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 -= 500; y0 -= 500; const S = Math.max(x1 - x0, y1 - y0) + 500, N = Math.min(1536, Math.ceil(S / 2.4)), q = S / N, D = new Float32Array(N * N).fill(90), R = 90;
  for (const e of map.edges) for (let i = 1; i < e.pts.length; i++) {
    const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - x0) / q)), i1 = Math.min(N - 1, Math.ceil((Math.max(a[0], b[0]) + R - x0) / q)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - y0) / q)), j1 = Math.min(N - 1, Math.ceil((Math.max(a[1], b[1]) + R - y0) / q));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const px = x0 + (k + .5) * q, py = y0 + (j + .5) * q, t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / L, 0, 1), d = Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py), o = j * N + k; if (d < D[o]) D[o] = d; }
  }
  const T = new Float32Array(N * N * 2);
  const WA = waters(map);
  for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const o = j * N + k, x = x0 + k * q, y = y0 + j * q, d = D[o]; const hill = (noise(x / 64, y / 64) * .62 + noise(x / 27 + 9, y / 27) * .3 + noise(x / 11, y / 11 + 5) * .08); T[o * 2] = d; T[o * 2 + 1] = sst(6, 85, d) * (hill * 11 - 3.2) + sst(3.5, 9, d) * (.25 + (noise(x / 7, y / 7) - .5) * .7);
    for (const a of WA) { const ex = x - a.x, ey = y - a.y, l = ex * a.ux + ey * a.uy; if (Math.abs(l) > 190) continue; const c = Math.abs(ex * a.uy - ey * a.ux + Math.sin(l / 17) * 2.2 * sst(8, 30, Math.abs(l))), g = sst(a.w * .55, a.w * 1.6 + 5, c); T[o * 2 + 1] = mix(-.42, T[o * 2 + 1], mix(1, g, sst(190, 130, Math.abs(l)))); } }
  const at = (x, y) => { const u = clamp((x - x0) / q - .5, 0, N - 2), v = clamp((y - y0) / q - .5, 0, N - 2), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (c) => mix(mix(T[(j * N + i) * 2 + c], T[(j * N + i + 1) * 2 + c], a), mix(T[((j + 1) * N + i) * 2 + c], T[((j + 1) * N + i + 1) * 2 + c], a), b); return { d: g(0), z: g(1) }; };
  const f = { T, N, x0, y0, S, at, WA }; SEEN.set(map, f); return f;
}

/** Crée la scène dans un canvas. Options : guided, time (jour, coucher, nuit), framing() (place laissée aux commandes), onReady, onFail (photos ou WebGL absents). */
export function createScene(canvas, run, opts = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl || gl.isContextLost()) return null;
  let dead = false; const fail = () => { if (dead) return; dead = true; clearTimeout(late); overlay.remove(); if (opts.onFail) opts.onFail(); };
  const overlay = document.createElement('canvas'), late = setTimeout(() => { if (wait > 0) fail(); }, 15000);
  canvas.addEventListener('webglcontextlost', fail);
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); const ani = gl.getExtension('EXT_texture_filter_anisotropic');
  const map = run.map, F = field(map), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let bad = false;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(h)); bad = true; } gl.attachShader(p, h); } gl.linkProgram(p); const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; U[a] = gl.getUniformLocation(p, a); } return { p, U }; };
  const ground = prog(VS, FS), spr = prog(SV, SF), pano = prog(PV, PF); if (bad) { clearTimeout(late); return null; }
  let wait = 0;
  const tex = (src, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(o.dot || [128, 110, 90, 255])); wait++; const im = new Image(); im.onerror = fail; im.onload = () => { if (dead) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const c = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.clamp === 2 ? gl.REPEAT : c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, c); if (ani && !o.clamp) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8); wait--; if (o.done) o.done(); if (!wait && opts.onReady) { clearTimeout(late); render(); opts.onReady(); opts.onReady = null; } }; im.src = DIR + src; return t; };
  const flatN = { dot: [128, 128, 255, 255] }, clear = { clamp: 1, dot: [0, 0, 0, 0] }, PANO = {};
  let tod = TIME[opts.time] ? opts.time : 'coucher', sky = tod;
  const sun = () => { const a = SUN_AZ * D2R, e = TIME[sky].el * D2R; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };
  const loadSky = (t) => { if (!PANO[t]) PANO[t] = tex(`ciel-${t}.webp`, { clamp: 2, dot: [90, 74, 70, 255], done: () => { if (tod === t) { sky = t; sd = sun(); } } }); else { sky = t; sd = sun(); } };
  let sd = sun(); loadSky(tod);
  const Z = { G: tex('sol.webp'), Gn: tex('sol-relief.webp', flatN), K: tex('pierres.webp'), Kn: tex('pierres-relief.webp', flatN), R: tex('piste.webp'), Rn: tex('piste-relief.webp', flatN), T: tex('nature.webp', clear), L: tex('reperes.webp', clear), Q: tex('r12-dos.webp', clear) };
  const D = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, D); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, F.N, F.N, 0, gl.RG, gl.FLOAT, F.T); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  // ornières et bourrelets autour de la voiture, dessinés vus de dessus
  const NS = 150, NP = 1024, nc = document.createElement('canvas'); nc.width = nc.height = NP; const ng = nc.getContext('2d'), NT = gl.createTexture(); let nx = 1e9, ny = 1e9;
  const near = (x, y) => {
    if (Math.hypot(x - nx, y - ny) < 14) return; nx = x; ny = y; const s = NP / NS, X = (a) => (a - nx + NS / 2) * s, Y = (b) => (b - ny + NS / 2) * s;
    ng.globalCompositeOperation = 'source-over'; ng.fillStyle = '#000'; ng.fillRect(0, 0, NP, NP); ng.globalCompositeOperation = 'lighter'; ng.lineCap = ng.lineJoin = 'round';
    const line = (off, w, col) => { ng.strokeStyle = col; ng.lineWidth = w * s; ng.beginPath(); for (const e of map.edges) e.pts.forEach((p, i) => { const a = e.pts[Math.max(0, i - 1)], b = e.pts[Math.min(e.pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = off + Math.sin((p[0] + p[1]) * .045) * .22, qx = p[0] + (b[1] - a[1]) / L * o, qy = p[1] - (b[0] - a[0]) / L * o; i ? ng.lineTo(X(qx), Y(qy)) : ng.moveTo(X(qx), Y(qy)); }); ng.stroke(); };
    for (const o of [-.78, .78]) { line(o, .56, 'rgb(0,60,0)'); line(o, .34, 'rgb(0,80,0)'); line(o * 1.55, .2, 'rgb(0,60,0)'); line(o * .55, .16, 'rgb(0,45,0)'); } line(0, .5, 'rgb(0,0,150)'); for (const o of [-1.45, 1.45]) line(o, .34, 'rgb(0,0,120)');
    gl.bindTexture(gl.TEXTURE_2D, NT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nc); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  // maillage du sol : rangées serrées près de la caméra
  const GX = 150, GY = 230, gv = new Float32Array((GX + 1) * (GY + 1) * 2), gi = new Uint32Array(GX * GY * 6); let o = 0; for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { gv[o++] = i / GX * 2 - 1; gv[o++] = j / GY; } o = 0; for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + GX + 1; gi.set([a, a + 1, b, b, a + 1, b + 1], o); o += 6; }
  const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const va = gl.createVertexArray(); gl.bindVertexArray(va); buf(gl.ARRAY_BUFFER, gv); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, gi);
  const vp = gl.createVertexArray(); gl.bindVertexArray(vp); buf(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const vs = gl.createVertexArray(), sb = gl.createBuffer(); gl.bindVertexArray(vs); gl.bindBuffer(gl.ARRAY_BUFFER, sb); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); }
  const turnOf = { jour: .6155, coucher: .6155, nuit: .19 }, uAz = () => (SUN_AZ * D2R - turnOf[sky] * 6.2831853); // la nuit, la Voie lactée est du côté du départ
  // textes peints sur les repères : panneaux, banderole d'arrivée, bornes
  const texts = [], tc = document.createElement('canvas'); tc.width = 1024; tc.height = 1024; const DEC = gl.createTexture();
  const written = (txt, col) => { let k = texts.findIndex(t => t.txt === txt); if (k < 0 && texts.length < 8) { k = texts.length; texts.push({ txt }); const g = tc.getContext('2d'); g.font = '800 104px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; texts[k].w = Math.min(980, g.measureText(txt).width + 24); g.fillText(txt, 512, k * 128 + 68, 980); } return k < 0 ? null : { k, w: texts[k].w, col }; };
  const items0 = []; // les repères du parcours, posés une fois pour toutes
  for (const [id, n] of map.nodes) for (const m of n.lm || []) { const q = place(map, id, m), A = LM[m.type]; if (A) A(q, n, map.arrHead.get(id) || 0, m).forEach(t => { if (t.txt) t.dec = written(t.txt, t.col); items0.push(Object.assign({ z: t.h != null ? Math.min(0, F.at(t.x, t.y).z) : F.at(t.x, t.y).z }, t)); }); }
  gl.bindTexture(gl.TEXTURE_2D, DEC); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // l'eau : une bande qui suit le lit, à niveau
  const WL = -.2, water = F.WA.map(a => { const P = [], n = 60, L = 130; for (let i = 0; i <= n; i++) { const l = (i / n * 2 - 1) * L, off = -Math.sin(l / 17) * 2.2 * sst(8, 30, Math.abs(l)), row = []; for (let j = 0; j <= 8; j++) { const c = (j / 8 * 2 - 1) * a.w * 1.45 + off, x = a.x + a.ux * l + a.uy * c, y = a.y + a.uy * l - a.ux * c; row.push([[x, y, Math.max(WL, F.at(x, y).z + .035)], sst(1, .1, Math.abs(j / 4 - 1)) * sst(L, L * .8, Math.abs(l))]); } P.push(row); } return Object.assign({ P }, a); });
  const cells = new Map(), CS = 9;
  const deco = (i, j) => { const k = i + ',' + j; if (cells.has(k)) return cells.get(k); const r = []; const n = 3; for (let q = 0; q < n; q++) { const h = hash(i, j, q + 1), x = (i + hash(i, j, q + 20)) * CS, y = (j + hash(i, j, q + 40)) * CS, f = F.at(x, y); if (f.d < ROAD + .9 || F.WA.some(a => Math.abs((x - a.x) * a.uy - (y - a.y) * a.ux) < a.w * 1.5 + 2.5)) continue; const patch = noise(x / 38, y / 38), v = hash(i, j, q + 60), s = hash(i, j, q + 80);
    let t = null, w = 1; if (h < .38) { t = ['t1', 't2', 't3', 't3', 't2', 't4'][Math.floor(v * 6)]; w = (.9 + s * 1.3) * (.6 + patch * .8); } else if (h < .62) { t = ['r1', 'r2', 'r3', 'r7'][Math.floor(v * 4)]; w = .16 + s * s * s * .9; } else if (h < .66 && f.d > 9) { t = ['r4', 'r5', 'r6', 'r5'][Math.floor(v * 4)]; w = .9 + s * s * 2.2; if (f.d > 40) w *= 1.5; }
    if (t) r.push({ x, y, z: f.z, t, w, f: hash(i, j, q + 99) < .5 }); } cells.set(k, r); return r; };
  const cam = { h: run.car.pos().h, t: 0, last: 0, roll: 0, ph: run.car.pos().h, z: 0, side: 0 }, dust = []; let verts = [];
  overlay.className = 'scene-etq'; canvas.after(overlay);
  const LK = [1, 1, 1, 1];
  const quad = (P, uv, mode, bias, col = LK) => { const v = (i) => verts.push(P[i][0], P[i][1], P[i][2], 0, uv[i][0], uv[i][1], mode, bias, col[0], col[1], col[2], col[3]); v(0); v(1); v(2); v(2); v(1); v(3); };
  const flush = () => { if (!verts.length) return; gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, verts.length / 12); verts = []; };

  // finesse adaptée au téléphone : baisse si l'image saccade, ne remonte pas (évite les va-et-vient)
  let fine = 1, slow = 0, count = 0;
  function render() {
    if (dead) return;
    const dpr = Math.max(.5, Math.min(opts.dpr || 1.6, window.devicePixelRatio || 1) * fine), od = Math.min(2, window.devicePixelRatio || 1), fr = opts.framing ? opts.framing() : opts, W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    for (const [c, k] of [[canvas, dpr], [overlay, od]]) if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    const now = performance.now(), gap = now - cam.last;
    if (cam.last && !wait && gap < 1500) { slow += gap; if (++count >= 45) { if (slow / count > 27 && fine > .5) fine *= .84; slow = count = 0; } }
    const dt = cam.last ? Math.min(.1, (now - cam.last) / 1000) * (run.paused ? 0 : 1) : 0; cam.last = now; cam.t += dt;
    const car = run.car, p = car.pos(), v = car.v || 0, up = car.upcoming();
    cam.h = opts.snap ? p.h : (cam.h + angDiff(p.h, cam.h) * (1 - Math.exp(-dt * (still ? 6 : 2.4))) + 360) % 360;
    const turn = dt > 0 ? angDiff(p.h, cam.ph) / dt : 0; cam.ph = p.h; cam.roll += (clamp(turn * .0022, -.035, .035) - cam.roll) * Math.min(1, dt * 5);
    const lift = sst(95, 35, up.dist) * (up.list.length > 1 ? 1 : 0); cam.z += (lift - cam.z) * (opts.snap ? 1 : Math.min(1, dt * 1.2)); // la caméra monte un peu à l'approche d'une fourche
    const [fx, fy] = dirVec(cam.h), rx = fy, ry = -fx, back = CAM.back * (fr.back || 1) + cam.z * 2.2, C = [p.x - fx * back, p.y - fy * back, 0]; C[2] = Math.max(F.at(p.x, p.y).z, F.at(C[0], C[1]).z) + CAM.up * (fr.back || 1) ** 1.25 + cam.z * 2;
    const look = [p.x + fx * CAM.ahead, p.y + fy * CAM.ahead, CAM.look - cam.z * .9 + (fr.up || 0)]; let zz = [look[0] - C[0], look[1] - C[1], look[2] - C[2]]; const L = Math.hypot(...zz); zz = zz.map(q => q / L); const X = [rx, ry, 0], Y = [X[1] * zz[2] - X[2] * zz[1], X[2] * zz[0] - X[0] * zz[2], X[0] * zz[1] - X[1] * zz[0]];
    const asp = W / H, fv = asp > 1.2 ? .40 : .56, fxx = fv * asp, oy = fr.lift || 0, ox = fr.shift || 0, B = TIME[sky], pd = dirVec(p.h); // décalage vertical : laisse la place aux commandes
    const N0 = .5, N1 = 3000, a = (N1 + N0) / (N1 - N0), b = -2 * N1 * N0 / (N1 - N0), dd = (q) => -(q[0] * C[0] + q[1] * C[1] + q[2] * C[2]);
    const row = [[...X.map((q, i) => q / fxx + zz[i] * ox), dd(X) / fxx + dd(zz) * ox], [...Y.map((q, i) => q / fv + zz[i] * oy), dd(Y) / fv + dd(zz) * oy], [...zz.map(q => q * a), dd(zz) * a + b], [...zz, dd(zz)]], M = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) M[j * 4 + i] = row[i][j];
    const proj = (q) => { const g = (r) => r[0] * q[0] + r[1] * q[1] + r[2] * q[2] + r[3], w = g(row[3]); return [(g(row[0]) / w + 1) / 2 * W, (1 - g(row[1]) / w) / 2 * H, w]; };
    near(p.x + fx * 45, p.y + fy * 45);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const use = ({ p: pr, U }, T) => { gl.useProgram(pr); gl.uniform3fv(U.uC, C); gl.uniform3fv(U.uS, sd); if (U.uA) gl.uniform1f(U.uA, uAz()); gl.uniform3fv(U.uSun, B.sun); gl.uniform3fv(U.uAmb, B.amb); gl.uniform3fv(U.uGlow, B.glow); gl.uniform3fv(U.uTint, B.sky); gl.uniform3fv(U.uObj, B.obj); gl.uniform4fv(U.uHaze, B.haze); gl.uniform1f(U.uBn, B.beam); gl.uniform4f(U.uBeam, p.x, p.y, pd[0], pd[1]); if (U.uTm) gl.uniform1f(U.uTm, cam.t); gl.uniform2f(U.uV, canvas.width, canvas.height); if (U.uM) gl.uniformMatrix4fv(U.uM, false, M); let i = 0; for (const [k, t] of Object.entries(T)) { if (!U[k]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U[k], i++); } gl.activeTexture(gl.TEXTURE0 + 15); return U; };
    let U = use(pano, { uP: PANO[sky] }); gl.uniform3fv(U.uX, X.map(q => q * fxx)); gl.uniform3fv(U.uY, Y.map(q => q * fv)); gl.uniform3fv(U.uZ, zz); gl.uniform2f(U.uO, ox, oy); gl.depthMask(false); gl.bindVertexArray(vp); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    U = use(ground, { uP: PANO[sky], uD: D, uG: Z.G, uGn: Z.Gn, uK: Z.K, uKn: Z.Kn, uR: Z.R, uRn: Z.Rn, uN: NT }); gl.uniform4f(U.uF, fx, fy, 1.2, fxx * (1.12 + Math.abs(ox) * .8)); gl.uniform4f(U.uB, F.x0, F.y0, 1 / F.S, 1 / F.S); gl.uniform4f(U.uNb, nx - NS / 2, ny - NS / 2, 1 / NS, 1 / NS); gl.bindVertexArray(va); gl.drawElements(gl.TRIANGLES, gi.length, gl.UNSIGNED_INT, 0);

    // ---- objets détourés, du plus loin au plus près
    use(spr, { uP: PANO[sky], uT: Z.T, uL: Z.L, uQ: Z.Q, uW: Z.K, uX: DEC }); gl.bindVertexArray(vs); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const items = [], ci = Math.floor(C[0] / CS), cj = Math.floor(C[1] / CS), RR = Math.ceil(190 / CS), tn = fxx * (1.25 + Math.abs(ox) * .8);
    for (let i = -RR; i <= RR; i++) for (let j = -RR; j <= RR; j++) { const ex = (ci + i + .5) * CS - C[0], ey = (cj + j + .5) * CS - C[1], fw = ex * fx + ey * fy, sr = ex * rx + ey * ry; if (fw < -CS || fw > 190 || Math.abs(sr) > fw * tn + CS * 1.5) continue; for (const d of deco(ci + i, cj + j)) { if (d.w < .3 && fw > 60) continue; items.push(d); } }
    for (const t of items0) if (Math.hypot(t.x - C[0], t.y - C[1]) < 900) items.push(t);
    for (const a of water) { if (Math.hypot(a.x - C[0], a.y - C[1]) > 420) continue; for (let i = 1; i < a.P.length; i++) for (let j = 1; j < 9; j++) { const q = [a.P[i - 1][j - 1], a.P[i - 1][j], a.P[i][j - 1], a.P[i][j]]; [0, 1, 2, 2, 1, 3].forEach(k => verts.push(...q[k][0], 0, 0, 0, 9, .0004, q[k][1], 0, 0, 1)); } } flush();
    const list = items.map(d => ({ d, w: (d.x - C[0]) * fx + (d.y - C[1]) * fy })).filter(o => o.w > 1.2 && o.w < 900).sort((a, b) => b.w - a.w);
    for (const { d, w } of list) { const s = SPR[d.t], k = d.w, big = d.w > 3, lim = big ? 260 : 80; if (w > lim || d.h != null || B.beam) continue; const hs = TH[s[5] || 0], wd = k, hg = k * s[3] / s[2], sl = Math.min(2.6, 1 / Math.tan(B.el * D2R)); const u0 = s[0] / 2048, u1 = (s[0] + s[2]) / 2048, v0 = s[1] / hs, vf = (s[1] + s[3] * s[4]) / hs, uu = d.f ? [u1, u0] : [u0, u1], al = .55 * sst(lim, lim * .55, w); const px = -sd[0] / Math.hypot(sd[0], sd[1]), py = -sd[1] / Math.hypot(sd[0], sd[1]), sx = -py, sy = px, sg = (sx * rx + sy * ry) < 0 ? -1 : 1, z = d.z + .04, hh = hg * s[4] * sl;
      const zt = F.at(d.x + px * hh, d.y + py * hh).z + .06, q = (e, f, g) => [d.x + sx * sg * e + px * f, d.y + sy * sg * e + py * f, g]; quad([q(-wd / 2, hh, zt), q(wd / 2, hh, zt), q(-wd / 2, 0, z), q(wd / 2, 0, z)], [[uu[0], v0], [uu[1], v0], [uu[0], vf], [uu[1], vf]], s[5] ? 7 : 1, .0006, [0, 0, 0, al]); }
    flush();

    // ---- la piste choisie s'éclaire au sol. On ne montre jamais la bonne à la place du copilote : c'est à lui de lire la case.
    const sel = up.idx >= 0 && up.list.length ? up.list[up.idx].edge : null, ri = run.R.nodes.indexOf(up.node), good = !run.offRoute && ri >= 0 ? run.R.edges[ri] ?? null : null;
    const lane = (edge, col, al) => { const e = map.edges[edge], fwd = e.a === car.nextNode(); let pv = null; const n = 26; for (let i = 0; i <= n; i++) { const s = 3 + i * 1.7; if (s > e.len) break; const q = pointAt(e, fwd ? s : e.len - s), h = fwd ? q.h : q.h + 180, [dx, dy] = dirVec(h), z = F.at(q.x, q.y).z + .05, wd = 2.1, cur = [[q.x - dy * wd, q.y + dx * wd, z], [q.x + dy * wd, q.y - dx * wd, z]]; if (pv) { const f = Math.sin(i / n * Math.PI) * al; quad([pv[0], pv[1], cur[0], cur[1]], [[0, 0], [1, 0], [0, 1], [1, 1]], 5, .0008, [...col, f]); } pv = cur; } };
    if (up.list.length > 1 && sel != null && (car.picked ? up.dist < 230 : up.dist < 110)) {
      const k = car.picked ? sst(230, 190, up.dist) : sst(110, 80, up.dist), al = B.beam ? .2 : .48, wrong = opts.guided && good != null && sel !== good && up.dist < 110;
      lane(sel, wrong ? [1, .2, .12] : opts.guided ? [1, .74, .2] : [1, .93, .8], al * k);
      if (wrong) lane(good, [1, .74, .2], al * sst(110, 80, up.dist)); // en guidé, on corrige seulement à la fin
    }
    flush();
    const carW = (p.x - C[0]) * fx + (p.y - C[1]) * fy;
    const put = ({ d, w }) => {
      const s = SPR[d.t], k = d.w, hg = k * s[3] / s[2], hs = TH[s[5] || 0], u0 = (s[0] + 1) / 2048, u1 = (s[0] + s[2] - 1) / 2048, v0 = (s[1] + 1) / hs, v1 = (s[1] + s[3] - 1) / hs, uu = d.f ? [u1, u0] : [u0, u1], t = hg * s[4], bt = hg * (1 - s[4]), al = d.w < 3 && !s[5] ? sst(190, 150, w) : 1;
      const [ax, ay] = d.h != null ? [Math.cos(d.h * D2R), -Math.sin(d.h * D2R)] : [rx, ry], sway = still || !['palmier', 'acacia', 'drapeau'].includes(d.t) ? 0 : Math.sin(cam.t * 1.1 + d.x) * k * .006;
      const q = (e, z, c = 0) => [d.x + ax * (e + sway * z / t) - fx * c, d.y + ay * (e + sway * z / t) - fy * c, d.z + z];
      quad([q(-k / 2, t), q(k / 2, t), q(-k / 2, -bt), q(k / 2, -bt)], [[uu[0], v0], [uu[1], v0], [uu[0], v1], [uu[1], v1]], s[5] ? 6 : 0, .0012, d.t === 'wall' ? [1.05, 1.06, 1, al] : d.t[0] === 't' && d.t.length === 2 ? [.74, .66, .58, al] : [.95, .92, .84, al]);
      if (d.dec) { const a = TXT[d.t], y = t - hg * a[0], h = hg * a[1], n = Math.min(k * a[2], h * d.dec.w / 128), r = d.dec, U0 = (512 - r.w / 2) / 1024, V0 = r.k / 8; quad([q(-n / 2, y + h / 2, .03), q(n / 2, y + h / 2, .03), q(-n / 2, y - h / 2, .03), q(n / 2, y - h / 2, .03)], [[U0, V0], [1 - U0, V0], [U0, V0 + .125], [1 - U0, V0 + .125]], 8, .0016, [...r.col, 1]); }
    };
    list.filter(o => o.w >= carW).forEach(put); flush();

    // ---- poussière et voiture
    const [dx, dy] = dirVec(p.h), bw = 1.98, bz = F.at(p.x, p.y).z, bob = still ? 0 : (Math.sin(cam.t * 15) * .008 + Math.sin(cam.t * 5.3) * .012) * Math.min(1, v / 9);
    const flat = (cx, cy, l, w, al) => { const q = (e, f) => [cx + rx * e + fx * f, cy + ry * e + fy * f, bz + .06]; quad([q(-w, l), q(w, l), q(-w, -l), q(w, -l)], [[0, 0], [1, 0], [0, 1], [1, 1]], 4, .001, [0, 0, 0, al]); };
    const rx2 = p.x - dx * 1.3, ry2 = p.y - dy * 1.3; flat(p.x - sd[0] * 1.1, p.y - sd[1] * 1.1, 3.4, 1.9, .85); flat(p.x, p.y, 2.9, 1.15, 1); flat(rx2 - rx * .72, ry2 - ry * .72, .5, .34, 1); flat(rx2 + rx * .72, ry2 + ry * .72, .5, .34, 1); flush();
    const emit = v * dt * (opts.dust || 3.2); let n = Math.floor(emit) + (Math.random() < emit % 1 ? 1 : 0); while (n-- > 0 && !still) { const s = Math.random() < .5 ? -.75 : .75; dust.length < 90 && dust.push({ x: rx2 - dx * .3 + rx * s, y: ry2 - dy * .3 + ry * s, z: .15, a: 0, l: 1.6 + Math.random() * 1.8, r: .3 + Math.random() * .3, s: s * (1.6 + Math.random() * 1.6), k: Math.random() }); }
    for (let i = dust.length - 1; i >= 0; i--) { const q = dust[i]; q.a += dt; q.z += dt * .28; q.x += (rx * q.s - sd[0] * .5 + dx * v * .05) * dt; q.y += (ry * q.s - sd[1] * .5 + dy * v * .05) * dt; if (q.a > q.l) dust.splice(i, 1); }
    const puff = (q) => { const k = q.a / q.l, r = q.r + k * 2.6, w = (q.x - C[0]) * fx + (q.y - C[1]) * fy; if (w < .8) return; const g = (e, z) => [q.x + rx * e + Y[0] * z, q.y + ry * e + Y[1] * z, q.z + r * .55 + Y[2] * z]; quad([g(-r, r), g(r, r), g(-r, -r), g(r, -r)], [[0, 0], [1, 0], [0, 1], [1, 1]], 3, .002, [q.k, 1 - q.k * .6, 0, .13 * sst(0, .2, k) * (1 - k) * sst(.8, 3, w)]); };
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll), cq = (e, z) => { const E = e * cr - (z - .4) * sr, Zz = e * sr + (z - .4) * cr + .4; return [rx2 + rx * E + Y[0] * Zz, ry2 + ry * E + Y[1] * Zz, bz + bob + Y[2] * Zz]; }, foot = .975, ch = bw;
    quad([cq(-bw / 2, ch * foot), cq(bw / 2, ch * foot), cq(-bw / 2, ch * (foot - 1)), cq(bw / 2, ch * (foot - 1))], [[0, 0], [1, 0], [0, 1], [1, 1]], 2, .004); flush();
    const brake = car.target < v * 3.6 - 2 && v > .3; // feux : allumés la nuit, plus forts au freinage
    if (B.beam || brake) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE); for (const e of LAMP) { const R = brake ? .42 : .26, a = brake ? .8 : .5; quad([cq(e[0] - R, e[1] + R), cq(e[0] + R, e[1] + R), cq(e[0] - R, e[1] - R), cq(e[0] + R, e[1] - R)], [[0, 0], [1, 0], [0, 1], [1, 1]], 10, .006, [1, .1, .04, a]); } flush(); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    dust.forEach(puff); list.filter(o => o.w < carW).forEach(put); flush();

    // ---- étiquette du repère, écrite sur un calque
    const g = overlay.getContext('2d'); g.setTransform(od, 0, 0, od, 0, 0); g.clearRect(0, 0, W, H);
    if (up.dist < 260) for (const m of (map.nodes.get(up.node).lm || [])) { const q = place(map, up.node, m), A = TOP[m.type] ?? 3, [x, y0, w] = proj([q.x, q.y, F.at(q.x, q.y).z + A]); if (w < 6 || x < 40 || x > W - 40) continue; const top = fr.top || 170, under = y0 < top, y = under ? Math.max(proj([q.x, q.y, F.at(q.x, q.y).z])[1] + 64, top - 6) : y0; /* sous l'objet si la consigne occupe le dessus */ g.globalAlpha = sst(260, 210, up.dist); g.font = `700 ${clamp(W * .013, 15, 20)}px "Bricolage Grotesque", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.strokeStyle = 'rgba(255,240,214,.9)'; g.lineWidth = 1.5; if (!under) { g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y - 30); g.stroke(); } g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 8; g.fillStyle = '#fff3dc'; g.fillText(m.label, x, y - 38); g.shadowBlur = 0; }
  }
  return { render, ready: () => wait === 0, setTime(t) { if (TIME[t]) { tod = t; loadSky(t); } }, dispose() { dead = true; clearTimeout(late); overlay.remove(); canvas.removeEventListener('webglcontextlost', fail); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
}
// à quelle distance de l'axe de la piste chaque repère se dresse (en mètres) : assez près pour rester dans l'image jusqu'au bout
const ASIDE = { muret: 10.5, puits: 8, arbre: 10.5, palmier: 8, ruine: 11.5, borne: 5.4, cairn: 6, drapeau: 7, antenne: 15, pylone: 16, village: 15, mosquee: 16, panneau: 7.6 };
const place = (map, id, m) => m.type === 'gue' || m.type === 'oued' ? waters(map).find(w => w.id === id) : lmPosition(map, id, ASIDE[m.type] ? { ...m, d: ASIDE[m.type] } : m);
const LAMP = [[-.6, .78], [.6, .78]]; // feux arrière, en mètres depuis l'axe et le sol
const TXT = { panneau: [.158, .2, .84], arche: [.225, .15, .5], borne: [.44, .19, .72] }; // place du texte : hauteur du centre depuis le haut, taille, largeur maximale
const INK = [.03, .025, .03], WHITE = [.95, .95, .95];
const TOP = { muret: 1.5, panneau: 4.2, arche: 12.2, puits: 4.4, arbre: 7, palmier: 8.4, ruine: 6.8, borne: 2.2, cairn: 2.7, drapeau: 7.6, antenne: 31, pylone: 27, village: 8, mosquee: 15.5, gue: .6, oued: .8 };
// repères : objets posés autour de la position donnée par le roadbook. h : cap, pour ce qui a une orientation fixe
const LM = {
  muret: (q) => [{ x: q.x, y: q.y, t: 'wall', w: 10.5 }, { x: q.x + 5, y: q.y - 3, t: 't2', w: 1.1 }, { x: q.x - 6, y: q.y + 1, t: 'r5', w: 1.6 }],
  panneau: (q, n, h, m) => [{ x: q.x, y: q.y, t: 'panneau', w: 4, txt: /RS1/.test(m.label) ? 'DÉPART RS1' : 'DÉPART', col: WHITE }],
  arche: (q, n, h) => [{ x: n.x, y: n.y, h, t: 'arche', w: 17.5, txt: 'ARRIVÉE', col: INK }],
  puits: (q) => [{ x: q.x, y: q.y, t: 'puits', w: 3.6 }, { x: q.x + 3, y: q.y + 2.4, t: 't1', w: 1.2 }],
  arbre: (q) => [{ x: q.x, y: q.y, t: 'acacia', w: 10 }],
  palmier: (q) => [{ x: q.x, y: q.y, t: 'palmier', w: 5.6 }, { x: q.x + 5, y: q.y + 6, t: 'palmier', w: 4.4, f: true }, { x: q.x - 4, y: q.y + 9, t: 'palmier', w: 4.9 }],
  ruine: (q) => [{ x: q.x, y: q.y, t: 'ruine', w: 9.2 }],
  borne: (q, n, h, m) => [{ x: q.x, y: q.y, t: 'borne', w: 1, txt: (m.label.match(/[\d,]+/) || [''])[0], col: INK }],
  cairn: (q) => [{ x: q.x, y: q.y, t: 'cairn', w: 2.1 }],
  drapeau: (q) => [{ x: q.x, y: q.y, t: 'drapeau', w: 3.7 }],
  antenne: (q) => [{ x: q.x, y: q.y, t: 'antenne', w: 6.7 }],
  pylone: (q) => [{ x: q.x, y: q.y, t: 'pylone', w: 10.8 }],
  village: (q, n, h) => { const [dx, dy] = dirVec(h), at = (a, b) => ({ x: q.x + dx * a + dy * b, y: q.y + dy * a - dx * b }); return [{ ...at(4, 6), t: 'village', w: 13 }, { ...at(24, 4), t: 'village', w: 11.5, f: true }, { ...at(44, 9), t: 'village', w: 14 }, { ...at(2, -3), t: 'palmier', w: 4.6 }, { ...at(34, -1), t: 'palmier', w: 5.2, f: true }]; },
  mosquee: (q) => [{ x: q.x, y: q.y, t: 'mosquee', w: 14.5 }],
};
