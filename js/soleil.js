// Bravette, la voix qui guide : un soleil en feu qui bouge avec le vrai son.
// L'analyse se fait sur le fichier de la phrase, sans toucher à sa lecture : l'animation ne peut pas couper la voix.
import { nowPlaying, isSpeaking, onVoice } from './voice.js';
import { store } from './storage.js';

export const FPS = 60;
/** Découpe le son en images : force de la voix, graves, médiums, aigus, chacun entre 0 et 1. */
export function measure(samples, rate) {
  const step = rate / FPS, n = Math.ceil(samples.length / step);
  const out = { level: new Float32Array(n), grave: new Float32Array(n), medium: new Float32Array(n), aigu: new Float32Array(n) };
  const k1 = 1 - Math.exp(-2 * Math.PI * 350 / rate), k2 = 1 - Math.exp(-2 * Math.PI * 1800 / rate);
  let a = 0, b = 0;
  for (let f = 0; f < n; f++) {
    let l = 0, g = 0, m = 0, h = 0, c = 0;
    for (let i = Math.floor(f * step), end = Math.min(samples.length, Math.floor((f + 1) * step)); i < end; i++) {
      const x = samples[i]; a += k1 * (x - a); b += k2 * (x - b);
      l += x * x; g += a * a; m += (b - a) * (b - a); h += (x - b) * (x - b); c++;
    }
    c ||= 1; out.level[f] = Math.sqrt(l / c); out.grave[f] = Math.sqrt(g / c); out.medium[f] = Math.sqrt(m / c); out.aigu[f] = Math.sqrt(h / c);
  }
  for (const k in out) {
    const top = [...out[k]].sort((p, q) => p - q)[Math.floor(n * .96)] || 1;
    for (let f = 0; f < n; f++) out[k][f] = Math.min(1, out[k][f] / top) ** .8;
  }
  return out;
}

const sounds = new Map();
/** Analyse d'une phrase, faite une seule fois ; null tant qu'elle n'est pas prête. */
function soundOf(url) {
  if (!sounds.has(url)) {
    if (sounds.size > 30) sounds.delete(sounds.keys().next().value);
    sounds.set(url, null);
    fetch(url).then(r => r.arrayBuffer()).then(b => new OfflineAudioContext(1, 1, 24000).decodeAudioData(b))
      .then(a => { sounds.set(url, measure(a.getChannelData(0), a.sampleRate)); }).catch(() => { /* le soleil suit alors un rythme de parole */ });
  }
  return sounds.get(url);
}
const recorded = () => !store.prefs().voiceName;
const KEYS = ['level', 'grave', 'medium', 'aigu'];
/** Force du son à cet instant. Sans fichier (voix de l'appareil), un rythme de parole approché. */
export function soundAt(playing, speaking, t) {
  if (!speaking) return null;
  if (playing) {
    const s = soundOf(playing.url), i = Math.floor(playing.time * FPS);
    if (s) return Object.fromEntries(KEYS.map(k => [k, s[k][Math.max(0, Math.min(s[k].length - 1, i))]]));
  } else if (recorded()) return null; // silence entre deux phrases
  const v = .45 * Math.max(0, Math.sin(t * 13)) * (.6 + .4 * Math.sin(t * 3.1));
  return { level: v, grave: v, medium: v * .8, aigu: v * .5 };
}

/** Suit la voix en douceur : monte vite, redescend lentement, s'endort en silence. */
export function createPulse(calm = false) {
  const s = { t: 0, level: 0, grave: 0, medium: 0, aigu: 0, awake: 0 };
  s.step = (dt, now, awake) => {
    dt = Math.min(Math.max(dt, 0), .05); if (!calm) s.t += dt;
    for (const k of KEYS) {
      const x = now ? now[k] * (calm ? .4 : 1) : 0;
      s[k] += (x - s[k]) * (1 - Math.exp(-dt * (x > s[k] ? 26 : 9)));
    }
    s.awake += ((awake ? 1 : 0) - s.awake) * (1 - Math.exp(-dt * (awake ? 7 : 2.2)));
    return s;
  };
  return s;
}

let quality = 1, frames = 0, spent = 0; // baisse la finesse si l'appareil ne suit pas
function measureSpeed(ms) {
  if (ms > 200) return; // onglet resté en arrière-plan
  spent += ms;
  if (++frames < 30) return;
  if (spent / frames > 26 && quality > .4) quality *= .75;
  frames = spent = 0;
}
function fit(canvas) {
  const d = Math.min(3, window.devicePixelRatio || 1), px = Math.max(1, Math.round(Math.min(640, canvas.clientWidth * d) * (canvas.clientWidth > 150 ? quality : 1)));
  if (canvas.width !== px) canvas.width = canvas.height = px;
  return px;
}


// Un astre en feu : une sphère de plasma qui tourne, un anneau brillant, des flammes sur le bord et un halo rouge.
// La voix souffle dessus : les flammes s'allongent (graves en bas, aigus en haut), la surface s'embrase, l'anneau blanchit.
const VERT = 'attribute vec2 p;varying vec2 u;void main(){u=p*1.62;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 u;uniform float t,l,g,m,a,w,px;
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 R=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fb(vec3 p){float s=0.,k=.5;for(int i=0;i<5;i++){s+=k*n(p);p=R*p*2.05;k*=.5;}return s;}
float veins(vec3 p){float s=0.,k=.55;for(int i=0;i<3;i++){float q=1.-abs(2.*n(p)-1.);s+=k*q*q*q*q;p=R*p*2.1;k*=.55;}return s;}
vec3 fire(float x){x=max(x,0.);return vec3(1.-exp(-2.7*x),1.-exp(-.95*x*x),1.-exp(-.16*x*x*x));}
void main(){
  float life=.55+.45*w,r=length(u)*(1.-.035*l);vec2 v=u*(1.-.035*l);
  vec2 dir=v/max(r,.001);
  float heat=0.,cover=smoothstep(1.+px,1.-px,r);
  if(r<1.02){
    float z=sqrt(max(0.,1.-r*r)),s=t*.16,c=cos(s),k=sin(s);
    vec3 q=vec3(v,z);q=vec3(c*q.x+k*q.z,q.y,c*q.z-k*q.x);
    vec3 e=q*2.3+vec3(0.,0.,t*.05);
    vec3 o=vec3(fb(e+t*.09),fb(e+5.2),fb(e+9.7-t*.07))-.48;
    float big=fb(q*1.7+o*1.5+3.),fine=fb(q*8.5+o*4.6+vec3(0.,t*.16,0.)),ve=veins(q*10.+o*4.2+t*.06);
    float body=smoothstep(.30,.72,big*.62+fine*.42);
    heat=body*(.50+.16*w+.34*l)+ve*(.34+.22*w+.70*m)*(.22+body);
    heat*=.62+.55*smoothstep(1.,.35,z);
    float rim=1.-z;
    heat+=(pow(rim,2.)*.85+pow(rim,7.)*.9)*(.62+.22*w+.28*l);
  }
  float edge=abs(r-1.);
  heat=heat*cover+exp(-edge*(52.-16.*l))*(1.5+.6*w+.9*l);
  float d=max(r-1.,0.);
  if(r>.985&&length(u)<1.6){
  // flammes : la même matière, étirée vers l'extérieur et emportée par le souffle
  float up=mix(g,a,smoothstep(-.7,.8,dir.y)),len=.10+.05*w+.20*l*(.5+.7*up);
  vec3 fp=vec3(dir*3.1,d*2.6-t*(.34+.2*w));
  vec3 fo=vec3(fb(fp),fb(fp+4.1),0.)-.48;
  float tongues=fb(vec3(dir*6.2+fo.xy*2.6,d*5.5-t*.62)),wisps=veins(vec3(dir*5.4+fo.yx*3.2,d*6.5-t*.75));
  float reach=len*(.35+1.5*smoothstep(.30,.72,fb(vec3(dir*2.1,t*.22))));
  float fl=smoothstep(.10,.75,tongues+.42-d/max(reach,.01)*.62)*exp(-d/max(reach,.01)*1.25);
  heat+=(1.-cover)*(fl*(.72+.42*l)+wisps*fl*(1.1+.7*l));
  }
  heat*=smoothstep(1.60,1.34,length(u));
  vec3 col=fire(heat*life*1.28);
  float halo=exp(-d*(3.4-1.*l))*(.34+.18*w+.36*l)*smoothstep(1.6,1.05,length(u));
  col+=(1.-cover)*vec3(.78,.105,.012)*halo;
  float al=max(cover,clamp(max(col.r,max(col.g,col.b)),0.,1.));
  gl_FragColor=vec4(min(col,1.),al);
}`;
/** Prépare le dessin ; null si l'appareil n'a pas WebGL (le CSS affiche alors un soleil simple). */
export function soleil(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['t', 'l', 'g', 'm', 'a', 'w', 'px'].map(k => [k, gl.getUniformLocation(prog, k)]));
  return (s) => {
    if (gl.isContextLost()) return;
    const px = fit(canvas); gl.viewport(0, 0, px, px);
    for (const [k, v] of Object.entries({ t: s.t % 600, l: s.level, g: s.grave, m: s.medium, a: s.aigu, w: s.awake, px: 2.6 / px })) gl.uniform1f(U[k], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}


// ------------------------------------------------------------------ mise en place
const suns = new Set();
const pulse = typeof matchMedia === 'undefined' ? null : createPulse(matchMedia('(prefers-reduced-motion: reduce)').matches);
let raf = 0, last = 0;
function tick(now) {
  const speaking = isSpeaking(), playing = nowPlaying();
  if (now > last) measureSpeed(now - last);
  pulse.step((now - last) / 1000, soundAt(playing, speaking, now / 1000), speaking); last = now;
  let alive = false;
  for (const s of suns) {
    if (!s.el.isConnected) { if (!s.keep) { s.free(); suns.delete(s); } continue; }
    if (!s.off && s.el.offsetWidth) { s.paint(); alive ||= s.alive && !document.hidden; }
  }
  // endormi : plus aucune image à calculer jusqu'à la prochaine phrase
  raf = suns.size && (alive || speaking || pulse.awake > .004 || pulse.level > .004) ? requestAnimationFrame(tick) : 0;
}
export function wake() { if (!raf && suns.size) { last = performance.now(); raf = requestAnimationFrame(tick); } }

/** Un soleil dans un élément de la page. keep : il reste prêt même détaché. alive : il ondule doucement même en silence.
    mood { level, awake } : son humeur, ajoutée à la voix. s.off : il n'est plus dessiné. */
export function addSun(el, { keep = false, alive = false, mood = null } = {}) {
  const canvas = document.createElement('canvas');
  el.append(canvas);
  let draw = soleil(canvas);
  el.classList.toggle('no-gl', !draw);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { draw = soleil(canvas); wake(); });
  const look = () => mood ? { ...pulse, level: Math.max(pulse.level, mood.level), medium: Math.max(pulse.medium, mood.level * .8), awake: Math.max(pulse.awake, mood.awake) } : pulse;
  const s = { el, keep, alive, off: false, voice: () => pulse.level, paint() { if (draw) draw(look()); else el.style.setProperty('--l', pulse.level.toFixed(3)); }, free() { canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); } };
  suns.add(s); wake();
  return s;
}

/** Bravette, toujours là : barre du haut, ou à côté du bouton de la voix pendant la conduite. La toucher ouvre ses questions. */
export function startCorner(onAsk) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'soleil'; el.setAttribute('aria-label', 'Poser une question à Bravette'); el.title = 'Pose ta question à Bravette';
  el.innerHTML = '<span class="soleil-t">Une question ?</span><i class="soleil-q" aria-hidden="true">?</i>';
  const sun = document.createElement('span'); sun.className = 'soleil-o'; el.append(sun);
  el.onclick = () => onAsk(el);
  const place = () => {
    const vx = document.body.classList.contains('in-sim') && document.querySelector('.cd #vx');
    const host = vx ? vx.parentNode : document.querySelector('.topbar');
    el.dataset.lieu = vx ? 'conduite' : 'barre';
    if (el.parentNode !== host) { if (vx) vx.before(el); else host.append(el); }
    wake();
  };
  place(); const home = addSun(sun, { keep: true });
  document.addEventListener('visibilitychange', wake);
  onVoice(place); addEventListener('resize', wake);
  // à chaque changement de page, elle reprend sa place
  new MutationObserver(place).observe(document.getElementById('view'), { childList: true });
  return { el, home };
}
