// Joey Rides to School: a T-Rex (Joey) and a unicorn ride their bikes through a little American town.
// Helmets first, then three stops on the way: a kitty in a tree, ice cream, and picking up Joey's dino friend.
import * as THREE from '../v2/three.module.min.js';
import { RoundedBoxGeometry } from '../v2/addons/geometries/RoundedBoxGeometry.js';

const TEST = location.hash.includes('test');
const FAST = TEST && !location.hash.includes('real');
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const E = {
  io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  lin: t => t,
};
const sleep = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 60) : ms));

// ───────────────────────── voice lines (Kokoro mp3s in voice/, device voice as a fallback) ─────────────────────────
// m = moods, used for the pace when the lines are generated (tools/generate-bike-voice.py)
const LINES = [
  { k: 'intro', t: "Good morning, Joey! It's time to ride to school, with Unicorn!", m: 'happy' },
  { k: 'helmetJoey', t: 'But wait! Joey, you need to wear your helmet! Which helmet do you want?', m: 'question' },
  { k: 'helmetOn', t: 'Click! Helmet on. Safe and snug!', m: 'happy' },
  { k: 'helmetUni', t: 'Unicorn needs a helmet too! Which one for Unicorn?', m: 'question' },
  { k: 'uniOn', t: 'Click! Now everybody is safe.', m: 'happy' },
  { k: 'go', t: "Ready, set, let's ride! Hold the green button to pedal!", m: 'excited' },
  { k: 'holdHint', t: 'Press and hold the green button, to ride!', m: 'gentle' },
  { k: 'pickHint', t: 'Tap a helmet!', m: 'gentle' },
  { k: 'cat', t: "Oh no! A kitty is stuck in the tree! The kitty can't get down. Tap the kitty!", m: 'worried' },
  { k: 'catHint', t: 'Tap the kitty, to help!', m: 'gentle' },
  { k: 'catJump', t: 'Jump, kitty! Joey will catch you!', m: 'excited' },
  { k: 'catSaved', t: 'You saved the kitty! Thank you, Joey!', m: 'celebrate' },
  { k: 'onward', t: "Let's keep riding!", m: 'happy' },
  { k: 'ice', t: 'Look! Ice cream! Which flavor do you want?', m: 'excited' },
  { k: 'iceHint', t: 'Tap an ice cream!', m: 'gentle' },
  { k: 'iceUni', t: 'And a rainbow one for Unicorn!', m: 'happy' },
  { k: 'iceLick', t: 'Yummy! Tap the ice cream, to take a lick!', m: 'happy' },
  { k: 'iceDone', t: 'All gone! That was delicious!', m: 'celebrate' },
  { k: 'friend', t: "This is where Joey's dino friend lives! Knock on the door!", m: 'happy' },
  { k: 'doorHint', t: 'Tap the door, knock knock!', m: 'gentle' },
  { k: 'friendHi', t: "Hi, friend! Let's ride to school together!", m: 'excited' },
  { k: 'friendHelmet', t: 'Our friend is putting on his helmet too. Good job!', m: 'happy' },
  { k: 'wait', t: "Now let's wait for our friend, to get on his bike.", m: 'gentle' },
  { k: 'ready', t: "Everybody's ready! Let's go!", m: 'excited' },
  { k: 'school', t: "Look! There's the school!", m: 'excited' },
  { k: 'yay', t: 'Hooray! Joey made it to school! Great job!', m: 'celebrate' },
];
const LINE = Object.fromEntries(LINES.map(l => [l.k, l.t]));

// ───────────────────────── renderer, scene, camera ─────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const HAZE = 0xd9efff;
scene.fog = new THREE.Fog(HAZE, 45, 125);
const camera = new THREE.PerspectiveCamera(35, 1, .1, 400);
const cam = { look: V3(), pos: V3(), wantLook: V3(), wantPos: V3(), speed: 2.5, last: null };
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (cam.last) frame(...cam.last); }
addEventListener('resize', resize); resize();

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
scene.background = canvasTex(4, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#4aa8f0'); gr.addColorStop(.55, '#8fd0ff'); gr.addColorStop(1, '#e4f5ff');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});

const hemi = new THREE.HemisphereLight(0xcfeaff, 0x7fb25a, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -.0008; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);

// ───────────────────────── materials and shapes ─────────────────────────
const matCache = {};
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  return matCache[k] ||= new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...o });
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 28, 18),
  sphLo: new THREE.IcosahedronGeometry(1, 2),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 20),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, .12),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
const UP = V3(0, 1, 0), _v = V3(), _w = V3();
// a cylinder (or cone) stretched between two points
function tube(a, b, r, mat, parent, geo = G.cyl) {
  const m = mesh(geo, mat, 0, 0, 0, parent); m.userData.r = r; setTube(m, a, b); return m;
}
function setTube(m, a, b) {
  _v.subVectors(b, a); const L = _v.length();
  m.position.addVectors(a, b).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(UP, _v.normalize());
  m.scale.set(m.userData.r, L, m.userData.r);
}
// instanced copies of one shape (fences, flowers, lane marks)
function instanced(geo, mat, list, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[6] || 0, 0); o.scale.set(p[3], p[4], p[5]); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); if (p[7] !== undefined) im.setColorAt(i, new THREE.Color(p[7]));
  });
  im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
}

// ───────────────────────── textures drawn in code ─────────────────────────
const glowTex = canvasTex(128, 128, g => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
function starPath(g, cx, cy, R, r = R * .45, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath();
}
function heartPath(g, cx, cy, s) {
  g.beginPath(); g.moveTo(cx, cy + s * .5);
  g.bezierCurveTo(cx - s * .15, cy + s * .32, cx - s * .55, cy + s * .1, cx - s * .55, cy - s * .18);
  g.bezierCurveTo(cx - s * .55, cy - s * .45, cx - s * .2, cy - s * .55, cx, cy - s * .3);
  g.bezierCurveTo(cx + s * .2, cy - s * .55, cx + s * .55, cy - s * .45, cx + s * .55, cy - s * .18);
  g.bezierCurveTo(cx + s * .55, cy + s * .1, cx + s * .15, cy + s * .32, cx, cy + s * .5);
}
const starTex = canvasTex(128, 128, g => { starPath(g, 64, 68, 58, 26); g.fillStyle = '#fff'; g.fill(); });
const heartTex = canvasTex(128, 128, g => { heartPath(g, 64, 66, 112); g.fillStyle = '#ff5d8f'; g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(42, 44, 12, 8, -.6, 0, 7); g.fill(); });
const flagTex = canvasTex(260, 140, (g, w, h) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#c8202f'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
  g.fillStyle = '#20307a'; g.fillRect(0, 0, w * .42, h * 7 / 13);
  g.fillStyle = '#fff';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(9 + c * 17 + (r % 2) * 6, 8 + r * 14.5, 2.6, 0, 7); g.fill(); }
});
function signTex(text, bg, fg, w = 512, h = 128, font = 72, border = '#fff') {
  return canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.font = `700 ${font}px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4);
  });
}
const awningTex = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#ff7bb0'; g.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
const waffleTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#e8a95a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8743a'; g.lineWidth = 5;
  for (let i = -w; i < w * 2; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
});
const brickTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e9d9c4'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
    const x = c * 32 + (r % 2) * 16, y = r * 16; g.fillStyle = `hsl(${rand(4, 12)},${rand(50, 62)}%,${rand(42, 50)}%)`; g.fillRect(x + 1.5, y + 1.5, 29, 13);
  }
});
brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping; brickTex.repeat.set(4, 2);
const clockTex = canvasTex(128, 128, g => {
  g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#2a2a3a'; g.stroke();
  g.fillStyle = '#2a2a3a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(64 + Math.cos(a) * 48 - 3, 64 + Math.sin(a) * 48 - 3, 6, 6); }
  g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 26); g.stroke(); g.beginPath(); g.moveTo(64, 64); g.lineTo(90, 64); g.stroke();
});

// ───────────────────────── sound ─────────────────────────
let AC = null, master, musicGain, voiceGain, unlockEl = null;
function silentWavURL() {
  const n = 800, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
}
// called on taps: wake the audio, and make iPhones/iPads treat the page as media so the silent switch does not mute it
function audioOn() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  try {
    if (!unlockEl) { unlockEl = new Audio(silentWavURL()); unlockEl.loop = true; unlockEl.setAttribute('playsinline', ''); unlockEl.volume = .01; }
    if (unlockEl.paused) { const p = unlockEl.play(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) {}
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    voiceGain = AC.createGain(); voiceGain.gain.value = 1.05; voiceGain.connect(master);
    startMusic();
  }
  if (AC.state !== 'running') AC.resume();
  const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0);
}
const now = () => AC ? AC.currentTime : 0;
function tone({ f = 440, f2 = 0, type = 'sine', at = 0, d = .2, v = .2, a = .006, dest = master }) {
  if (!AC) return;
  const s = at || AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.connect(g).connect(dest); o.start(s); o.stop(s + d + .05);
}
function noise({ at = 0, d = .4, v = .2, f1 = 400, f2 = 2400, q = 1.4 }) {
  if (!AC) return;
  const s = at || AC.currentTime, len = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f1, s); bp.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + d * .3); g.gain.linearRampToValueAtTime(0, s + d);
  src.connect(bp).connect(g).connect(master); src.start(s);
}
const SFX = {
  bell: () => [0, .22].forEach(t => { tone({ f: 2093, at: now() + t, d: .9, v: .12, type: 'triangle' }); tone({ f: 5230, at: now() + t, d: .35, v: .03 }); tone({ f: 2793, at: now() + t, d: .6, v: .03 }); }),
  click: () => { noise({ d: .05, v: .3, f1: 3000, f2: 2000, q: 2 }); tone({ f: 1800, f2: 900, d: .06, v: .1, type: 'square' }); },
  pop: () => tone({ f: 380, f2: 1100, d: .1, v: .16, type: 'triangle' }),
  pick: () => tone({ f: 520, f2: 880, d: .12, v: .12, type: 'triangle' }),
  chime: () => [1318.5, 1568, 2093, 2637].forEach((f, i) => { tone({ f, at: now() + i * .075, d: .7, v: .06 }); tone({ f: f * 2, at: now() + i * .075, d: .25, v: .015 }); }),
  sparkle: () => [2093, 2637, 3136, 2637, 3520].forEach((f, i) => tone({ f, at: now() + i * .05, d: .3, v: .035 })),
  meow: () => { tone({ f: 620, f2: 1050, d: .16, v: .09, type: 'sawtooth', a: .03 }); tone({ f: 1050, f2: 520, at: now() + .15, d: .42, v: .08, type: 'sawtooth', a: .02 }); tone({ f: 1240, f2: 1040, at: now() + .15, d: .4, v: .04, type: 'triangle' }); },
  purr: () => { for (let i = 0; i < 10; i++) noise({ at: now() + i * .09, d: .07, v: .22, f1: 120, f2: 90, q: .8 }); },
  boing: () => tone({ f: 330, f2: 130, d: .38, v: .14, type: 'triangle' }),
  whee: () => { tone({ f: 500, f2: 1600, d: .55, v: .08, type: 'triangle' }); noise({ d: .6, v: .1, f1: 300, f2: 2600 }); },
  lick: () => { noise({ d: .22, v: .25, f1: 900, f2: 3500, q: 3 }); tone({ f: 300, f2: 700, d: .15, v: .05, type: 'triangle' }); },
  crunch: () => { for (let i = 0; i < 4; i++) noise({ at: now() + i * .07, d: .06, v: .3, f1: 2500, f2: 1200, q: 1 }); },
  knock: () => [0, .28].forEach(t => { tone({ f: 160, f2: 70, at: now() + t, d: .14, v: .5, type: 'sine' }); noise({ at: now() + t, d: .05, v: .25, f1: 700, f2: 400 }); }),
  creak: () => tone({ f: 180, f2: 260, d: .5, v: .05, type: 'sawtooth', a: .1 }),
  hop: () => tone({ f: 300, f2: 620, d: .14, v: .1, type: 'triangle' }),
  yay: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone({ f, at: now() + i * .09, d: .6, v: .08, type: 'triangle' }); }),
  schoolBell: () => { for (let i = 0; i < 8; i++) { tone({ f: 1568, at: now() + i * .16, d: .5, v: .1, type: 'triangle' }); tone({ f: 3920, at: now() + i * .16, d: .2, v: .025 }); } },
  ding: () => { tone({ f: 1760, d: .6, v: .1, type: 'triangle' }); tone({ f: 2637, d: .4, v: .04 }); },
};
// a bouncy little tune (original), quiet under the voice
let musicOn = false, musicBase = .5;
function startMusic() {
  if (musicOn || !AC) return; musicOn = true;
  musicGain.gain.setTargetAtTime(musicBase, AC.currentTime, 1.5);
  const sc = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
  const mel = [3, 5, 6, 5, 3, -1, 4, 5, 4, 2, 0, -1, 1, 2, 3, 4, 5, 6, 7, 6, 5, -1, 3, 4, 2, 1, 0, -1, 3, -1, -1, -1];
  const bass = [130.81, 196, 174.61, 196, 130.81, 174.61, 196, 130.81], step = 60 / 112 / 2;
  let nextT = AC.currentTime + .1, i = 0;
  setInterval(() => {
    while (nextT < AC.currentTime + .4) {
      const m = mel[i % 32];
      if (m >= 0) { tone({ f: sc[m], at: nextT, d: .32, v: .04, type: 'triangle', dest: musicGain }); tone({ f: sc[m] * 2, at: nextT, d: .08, v: .008, dest: musicGain }); }
      if (i % 4 === 0) tone({ f: bass[(i / 4 | 0) % 8], at: nextT, d: .35, v: .07, type: 'triangle', dest: musicGain });
      if (i % 4 === 2) tone({ f: bass[(i / 4 | 0) % 8] * 1.5, at: nextT, d: .2, v: .035, type: 'triangle', dest: musicGain });
      nextT += step; i++;
    }
  }, 100);
}
function duck(on) { if (musicGain) musicGain.gain.setTargetAtTime(on ? .15 : musicBase, AC.currentTime, .15); }

let VMAP = null; const vbuf = {};
fetch('voice/voices.json').then(r => r.ok ? r.json() : null).then(j => VMAP = j).catch(() => {});
function loadVoice(k) {
  if (!AC || !VMAP || !VMAP[k]) return Promise.resolve(null);
  return vbuf[k] ||= fetch('voice/' + VMAP[k]).then(r => r.arrayBuffer()).then(b => new Promise((res, rej) => AC.decodeAudioData(b, res, rej))).catch(() => null);
}
let devVoice = null;
function pickDeviceVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); if (!vs.length) return;
  const score = v => (/premium|enhanced|natural|neural/i.test(v.name) ? 4 : 0) + (/en-US/i.test(v.lang) ? 2 : 0) + (/samantha|ava|allison|zoe|jenny|aria/i.test(v.name) ? 1 : 0);
  devVoice = vs.sort((a, b) => score(b) - score(a))[0];
}
if ('speechSynthesis' in window) { pickDeviceVoice(); speechSynthesis.onvoiceschanged = pickDeviceVoice; }
let voiceSrc = null, speaking = 0;
async function say(k) {
  if (FAST) { await sleep(40); return; }
  speaking++; duck(true);
  const buf = await loadVoice(k);
  await new Promise(res => {
    if (voiceSrc) { try { voiceSrc.stop(); } catch (e) {} voiceSrc = null; }
    if (buf) { const s = AC.createBufferSource(); s.buffer = buf; s.connect(voiceGain); s.onended = res; s.start(); voiceSrc = s; return; }
    if ('speechSynthesis' in window && LINE[k]) {
      const u = new SpeechSynthesisUtterance(LINE[k]); u.rate = .95; u.pitch = 1.15; if (devVoice) u.voice = devVoice;
      u.onend = res; u.onerror = res; speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(res, 8000); return;
    }
    setTimeout(res, 1800);
  });
  if (--speaking === 0) duck(false);
}

// ───────────────────────── tweens, particles, frame loop ─────────────────────────
let clockT = 0;
const tweens = [];
function tween(dur, fn, ease = E.io) { return new Promise(res => tweens.push({ t0: clockT, dur: FAST ? Math.min(dur, .08) : dur, fn, ease, res })); }
const hooks = [];
const onFrame = fn => { hooks.push(fn); return fn; };
const offFrame = fn => { const i = hooks.indexOf(fn); if (i >= 0) hooks.splice(i, 1); };

const parts = [];
function burst(pos, { n = 20, tex = starTex, colors = [0xffe066, 0xffffff, 0xff9ec7], speed = 3, life = 1.1, size = .32, up = 2, grav = -4 } = {}) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colors[i % colors.length], transparent: true, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(size); scene.add(s);
    const a = rand(0, Math.PI * 2), e = rand(-.3, 1);
    parts.push({ o: s, v: V3(Math.cos(a) * speed * rand(.4, 1), up * rand(.6, 1.3) + e, Math.sin(a) * speed * rand(.4, 1) * .6), life, t: 0, grav, size, spin: rand(-4, 4) });
  }
}
const confGeo = new THREE.PlaneGeometry(.12, .2);
function confetti(pos, n = 70) {
  const cols = [0xff4d6d, 0xffd23f, 0x3fa7ff, 0x5cd65c, 0xffffff, 0xb57bff];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confGeo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, transparent: true }));
    m.position.copy(pos); scene.add(m);
    parts.push({ o: m, v: V3(rand(-4, 4), rand(4, 9), rand(-3, 3)), life: 3.2, t: 0, grav: -6, drag: 1.6, spinV: V3(rand(-9, 9), rand(-9, 9), rand(-9, 9)) });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { scene.remove(p.o); p.o.material.dispose(); parts.splice(i, 1); continue; }
    p.v.y += p.grav * dt; if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * dt));
    p.o.position.addScaledVector(p.v, dt);
    const k = p.t / p.life;
    if (p.spinV) { p.o.rotation.x += p.spinV.x * dt; p.o.rotation.y += p.spinV.y * dt; p.o.rotation.z += p.spinV.z * dt; }
    else { p.o.material.rotation += p.spin * dt; p.o.scale.setScalar(p.size * (k < .2 ? k / .2 : 1)); }
    p.o.material.opacity = k > .7 ? (1 - k) / .3 : 1;
  }
}

// ───────────────────────── the town ─────────────────────────
const ROAD_Z = 0, ROAD_W = 4.4;
const X0 = -40, X1 = 230;
// the course: where Joey starts, and where he stops
const UNI_DX = 1.5, START_X = -3, CAT_X = 40, ICE_X = 85, FRIEND_X = 127, SCHOOL_X = 168;

{ // ground, road, sidewalks
  const grass = mesh(new THREE.PlaneGeometry(600, 300), M(0x8fd067), 95, 0, -60, scene); grass.rotation.x = -Math.PI / 2; grass.castShadow = false;
  const road = mesh(new THREE.PlaneGeometry(X1 - X0, ROAD_W), M(0x707684, { roughness: .9 }), (X0 + X1) / 2, .012, ROAD_Z, scene); road.rotation.x = -Math.PI / 2; road.castShadow = false;
  for (const s of [-1, 1]) {
    mesh(G.box, M(0xe9e1cf), (X0 + X1) / 2, .06, ROAD_Z + s * (ROAD_W / 2 + .65), scene, X1 - X0, .12, 1.3).castShadow = false;
    mesh(G.box, M(0xd5ccb8), (X0 + X1) / 2, .07, ROAD_Z + s * (ROAD_W / 2 + .02), scene, X1 - X0, .14, .14).castShadow = false; // curb
  }
  const dashes = []; for (let x = X0 + 1; x < X1; x += 3) dashes.push([x, .02, ROAD_Z, 1.5, .01, .14]);
  instanced(G.box, M(0xffd23f, { roughness: .6 }), dashes, false);
  const zebra = []; for (let i = 0; i < 7; i++) zebra.push([SCHOOL_X - 6, .02, ROAD_Z - ROAD_W / 2 + .35 + i * .62, 1.6, .01, .38]);
  instanced(G.box, M(0xffffff), zebra, false);
}

const pickets = [], flowers = [], bushes = [];
const flowerCols = [0xff6b8b, 0xffd23f, 0xffffff, 0xb57bff, 0xff9f43, 0x6ec6ff];
function fence(x0, x1, z) {
  for (let x = x0; x <= x1; x += .34) pickets.push([x, .38, z, .11, .76, .05]);
  pickets.push([(x0 + x1) / 2, .25, z - .04, x1 - x0, .07, .04], [(x0 + x1) / 2, .55, z - .04, x1 - x0, .07, .04]);
}
function garden(x0, x1, z) {
  for (let x = x0; x < x1; x += rand(.25, .45)) flowers.push([x, .18, z + rand(-.25, .25), .09, .09, .09, 0, flowerCols[Math.random() * 6 | 0]]);
}

function tree(x, z, s = 1, kind = Math.random() < .7 ? 'round' : 'pine', parent = scene) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  mesh(G.cyl8, M(0x8a5a35), 0, .7, 0, g, .16, 1.4, .16);
  if (kind === 'pine') {
    const c = M(0x3f9a55); [[1.7, 1.1, 1.6], [2.4, .85, 1.3], [3.0, .6, 1.0]].forEach(([y, r, h]) => mesh(G.cone, c, 0, y, 0, g, r, h, r));
  } else {
    const c = M([0x5cb85c, 0x6cc36a, 0x4fae5a][Math.random() * 3 | 0]);
    mesh(G.sph, c, 0, 2.1, 0, g, 1.05, .95, 1.05); mesh(G.sph, c, .55, 1.85, .25, g, .7); mesh(G.sph, c, -.5, 1.9, -.2, g, .72); mesh(G.sph, c, .1, 2.65, .1, g, .65);
  }
  return g;
}
function flagMesh(w = 1.1, h = .62) {
  const geo = new THREE.PlaneGeometry(w, h, 12, 6); geo.translate(w / 2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: .8 }));
  m.castShadow = true; const base = geo.attributes.position.array.slice();
  flags.push({ m, base, ph: rand(0, 6), w }); return m;
}
const flags = [];

function window_(p, x, y, z, w = .8, h = .95, shutter) {
  mesh(G.box, M(0xffffff), x, y, z, p, w + .14, h + .14, .08);
  mesh(G.box, M(0x9fd4f2, { roughness: .2, metalness: .1 }), x, y, z + .03, p, w, h, .06);
  mesh(G.box, M(0xffffff), x, y, z + .07, p, .05, h, .02); mesh(G.box, M(0xffffff), x, y, z + .07, p, w, .05, .02);
  if (shutter) for (const s of [-1, 1]) mesh(G.box, M(shutter), x + s * (w / 2 + .2), y, z, p, .24, h + .1, .06);
}
// a clapboard house facing the street (+z); gable to the street or to the side
function house(x, z, o = {}) {
  const { w = rand(4.2, 5.2), d = 4, h = rand(2.6, 3.1), color = 0xfff3c4, roof = 0xb9473c, trim = 0xffffff, door = 0xc8352e, gableFront = Math.random() < .5,
    shutter = Math.random() < .6 ? [0x2f6fa8, 0x3a8a52, 0x9b3b34, 0x335070][Math.random() * 4 | 0] : 0, porch = Math.random() < .7, flag = Math.random() < .4, twoStory = Math.random() < .3 } = o;
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const H = twoStory ? h * 1.5 : h, wall = M(color, { roughness: .85 });
  mesh(G.box, wall, 0, H / 2, 0, g, w, H, d);
  mesh(G.box, M(0xd9d2c0), 0, .12, 0, g, w + .2, .24, d + .2); // foundation
  // roof: two slanted planks and a wall-colored gable
  const rh = gableFront ? w * .38 : d * .45, span = gableFront ? w : d, len = gableFront ? d + .5 : w + .5;
  const rg = new THREE.Group(); rg.position.y = H; if (!gableFront) rg.rotation.y = Math.PI / 2; g.add(rg);
  const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh); tri.closePath();
  const gable = mesh(new THREE.ExtrudeGeometry(tri, { depth: len - .5, bevelEnabled: false }), wall, 0, 0, -(len - .5) / 2, rg);
  const slope = Math.atan2(rh, span / 2), hyp = Math.hypot(rh, span / 2) + .35;
  for (const s of [-1, 1]) { const p = mesh(G.box, M(roof, { roughness: .9 }), s * span / 4 + s * .05, rh / 2 + .08, 0, rg, hyp, .14, len); p.rotation.z = -s * slope; }
  if (gableFront) { mesh(G.cyl, M(0xffffff), 0, H + rh * .45, d / 2 + .01, g, .32, .06, .32).rotation.x = Math.PI / 2; mesh(G.cyl, M(0x9fd4f2), 0, H + rh * .45, d / 2 + .05, g, .25, .04, .25).rotation.x = Math.PI / 2; }
  mesh(G.box, M(0xa8584a), w * .28, H + rh * .7, -.4, g, .45, rh * 1.1, .45); // chimney
  // trim at the corners
  for (const s of [-1, 1]) mesh(G.box, M(trim), s * (w / 2 + .01), H / 2, d / 2 + .01, g, .14, H, .08);
  // door and windows
  const dx = porch ? 0 : -w * .18, fz = d / 2 + .02;
  mesh(G.box, M(trim), dx, .75, fz, g, .86, 1.42, .06);
  if (!o.noDoor) { mesh(G.box, M(door), dx, .72, fz + .03, g, .7, 1.3, .06); mesh(G.sph, M(0xffd23f, { metalness: .6, roughness: .3 }), dx + .24, .72, fz + .08, g, .045); }
  const wy = h * .55;
  for (const s of [-1, 1]) window_(g, dx + s * Math.min(w * .32, 1.55), wy + .1, fz, .8, .95, shutter);
  if (twoStory) for (const s of [-1, 0, 1]) window_(g, s * w * .3, h * 1.15, fz, .7, .8, shutter);
  if (porch) {
    const pd = 1.3, pw = Math.min(w * .7, 3.2);
    mesh(G.box, M(0xf1ebe0), 0, .2, d / 2 + pd / 2, g, pw, .18, pd);
    mesh(G.box, M(0xf1ebe0), 0, .07, d / 2 + pd + .2, g, 1, .14, .4); // step
    for (const s of [-1, 1]) mesh(G.cyl, M(trim), s * (pw / 2 - .12), 1.15, d / 2 + pd - .12, g, .07, 1.9, .07);
    mesh(G.box, M(trim), 0, 2.12, d / 2 + pd / 2, g, pw + .2, .12, pd + .15);
    mesh(G.box, M(roof, { roughness: .9 }), 0, 2.24, d / 2 + pd / 2, g, pw + .3, .1, pd + .3);
    // porch railing
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mesh(G.box, M(trim), s * (pw / 2 - .12), .5, d / 2 + .2 + i * .3, g, .05, .45, .05);
    if (flag) { const f = flagMesh(.8, .46); f.position.set(pw / 2 - .12, 1.85, d / 2 + pd - .12); f.rotation.set(0, -.5, -.5); g.add(f); }
  }
  // walkway, fence, garden, mailbox
  const walk = mesh(G.box, M(0xd7cdb8), x + dx, .02, (z + d / 2 + (-ROAD_W / 2 - 1.3)) / 2 + .6, scene, 1, .03, Math.abs(-ROAD_W / 2 - 1.3 - (z + d / 2)) - .9); walk.castShadow = false;
  const fz2 = -ROAD_W / 2 - 1.55;
  fence(x - w / 2 - .6, x + dx - .65, fz2); fence(x + dx + .65, x + w / 2 + .6, fz2);
  garden(x - w / 2, x + dx - .8, z + d / 2 + .5); garden(x + dx + .8, x + w / 2, z + d / 2 + .5);
  for (const s of [-1, 1]) bushes.push([x + dx + s * (w * .38), .35, z + d / 2 + .5, .5, .42, .45]);
  mailbox(x + dx + .9, fz2 + .25, o.name);
  return g;
}
function mailbox(x, z, name) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(G.box, M(0x7a5236), 0, .45, 0, g, .08, .9, .08);
  mesh(G.rbox, M(name ? 0x2f6fa8 : 0x3d4a5c, { metalness: .3, roughness: .5 }), 0, .98, 0, g, .5, .26, .26);
  mesh(G.box, M(0xd0312d), .1, 1.12, .14, g, .04, .18, .03);
  if (name) { const s = mesh(new THREE.PlaneGeometry(.42, .14), new THREE.MeshBasicMaterial({ map: signTex(name, '#2f6fa8', '#fff', 256, 84, 52) }), 0, .98, .135, g); s.castShadow = false; }
}
function lamp(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(G.cyl8, M(0x2f4f3f, { metalness: .3 }), 0, 1.5, 0, g, .06, 3, .06);
  mesh(G.cyl8, M(0x2f4f3f, { metalness: .3 }), 0, .12, 0, g, .14, .24, .14);
  mesh(G.sph, M(0xfff4c9, { emissive: 0xffe9a0, emissiveIntensity: .5 }), 0, 3.15, 0, g, .2, .24, .2);
  mesh(G.cone, M(0x2f4f3f, { metalness: .3 }), 0, 3.42, 0, g, .22, .2, .22);
}
function hydrant(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); const r = M(0xe23b3b, { roughness: .5 });
  mesh(G.cyl, r, 0, .28, 0, g, .14, .5, .14); mesh(G.sph, r, 0, .55, 0, g, .14, .1, .14); mesh(G.cyl, r, 0, .35, 0, g, .05, .3, .05).rotation.x = Math.PI / 2;
}

// Joey's house (yellow), the street, and the far-away hills
const SPECIAL = [[START_X - 1, 'joey'], [CAT_X + 1, 'tree'], [ICE_X + 1, 'ice'], [FRIEND_X - 2, 'friend']];
const palette = [0xfff3c4, 0xcdeee0, 0xcfe6ff, 0xffd9de, 0xffffff, 0xe7dcff, 0xffe3c2, 0xd8f0c0];
const roofs = [0xb9473c, 0x4f6a8a, 0x6d6d78, 0x8a5a44, 0x3f6f5a];
let houseN = 0;
for (let x = X0 + 4; x < SCHOOL_X - 6; x += rand(8.5, 10)) {
  if (SPECIAL.some(([sx]) => Math.abs(x - sx) < 6.5)) continue;
  house(x, -9, { color: palette[houseN % palette.length], roof: roofs[houseN % roofs.length] }); houseN++;
  if (Math.random() < .8) tree(x + 4.6, -6.5, rand(.8, 1.05));
}
house(START_X - 1, -9, { color: 0xffe27a, roof: 0xb9473c, w: 5, gableFront: true, porch: true, flag: true, twoStory: false, shutter: 0x3a8a52, name: 'JOEY' });
// the dino friend's house, with a door that opens
const friendHouse = house(FRIEND_X - 2, -9, { color: 0xe7dcff, roof: 0x5a3f9a, w: 5, gableFront: true, porch: true, twoStory: false, shutter: 0xffcf3f, flag: false, name: 'DINO', noDoor: true });
const friendDoor = new THREE.Group(); friendDoor.position.set(-.35, 0, 2.07); friendHouse.add(friendDoor);
mesh(G.box, M(0x2f7fe0), .35, .72, .03, friendDoor, .7, 1.3, .06);
mesh(G.sph, M(0xffd23f, { metalness: .6, roughness: .3 }), .6, .72, .08, friendDoor, .045);
mesh(G.box, M(0x2b2233), 0, .72, 2.04, friendHouse, .7, 1.3, .02);
for (let x = X0 + 2; x < X1; x += 12) if (Math.abs(x - SCHOOL_X) > 6) lamp(x, -ROAD_W / 2 - .7);
for (let x = X0 + 7; x < X1; x += rand(14, 20)) { if (Math.abs(x - SCHOOL_X) > 8) hydrant(x, ROAD_W / 2 + .9); }
// near side: low fences, flowers and a few trees far enough from the camera
for (let x = X0; x < X1; x += 10) { garden(x, x + 6, ROAD_W / 2 + 2.2); garden(x + 1, x + 5, ROAD_W / 2 + 2.6); }
for (let x = X0 + 5; x < X1; x += rand(7, 11)) bushes.push([x, .3, ROAD_W / 2 + 3.4, rand(.4, .6), rand(.35, .5), rand(.4, .55)]);
// hills, distant trees, clouds
const hillMats = [M(0x86c763), M(0x7dbd5c), M(0x94d06e)];
for (let x = X0 - 30; x < X1 + 40; x += rand(22, 34)) {
  const s = rand(18, 30); const h = mesh(G.sph, hillMats[Math.random() * 3 | 0], x, -s * .12, rand(-55, -42), scene, s, s * .32, s * .55); h.castShadow = false;
  for (let i = 0; i < 4; i++) tree(x + rand(-s * .6, s * .6), h.position.z + rand(4, 10), rand(1.3, 2), undefined);
}
for (let x = X0; x < X1; x += rand(7, 12)) tree(x, rand(-16, -13), rand(1, 1.4));
const clouds = [];
for (let x = X0 - 20; x < X1 + 40; x += rand(16, 26)) {
  const c = new THREE.Group(); c.position.set(x, rand(15, 22), rand(-70, -50)); scene.add(c);
  const cm = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .25, roughness: 1 });
  for (let i = 0; i < 5; i++) { const m = mesh(G.sph, cm, (i - 2) * 1.6 + rand(-.4, .4), rand(0, 1) * (i % 2 ? 1 : .6), rand(-.5, .5), c, rand(1.6, 2.4), rand(1.2, 1.7), rand(1.3, 1.8)); m.castShadow = false; }
  clouds.push(c);
}
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3b0, fog: false, depthWrite: false }));
sunSprite.scale.setScalar(18); scene.add(sunSprite);
const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, fog: false, depthWrite: false })); sunDisc.scale.setScalar(5); scene.add(sunDisc);

{ // water tower "JAZZYVILLE" on a hill, a red barn, a white church
  const g = new THREE.Group(); g.position.set(60, 0, -34); scene.add(g);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tube(V3(a * 1.6, 0, b * 1.6), V3(a * .9, 6, b * .9), .12, M(0x9aa7b5, { metalness: .4 }), g);
  mesh(G.cyl, M(0xe9eef3, { metalness: .3, roughness: .5 }), 0, 7.4, 0, g, 2.6, 3, 2.6);
  mesh(G.cone, M(0xd94c43), 0, 9.5, 0, g, 2.8, 1.3, 2.8);
  const lbl = mesh(new THREE.CylinderGeometry(2.62, 2.62, 1.1, 40, 1, true, -Math.PI * .45, Math.PI * .9), new THREE.MeshStandardMaterial({ map: signTex('JAZZYVILLE', '#e9eef3', '#d0312d', 1024, 160, 120, '#e9eef3'), transparent: true }), 0, 7.5, 0, g);
  lbl.castShadow = false;
  const b = new THREE.Group(); b.position.set(102, 0, -36); b.rotation.y = -.3; scene.add(b);
  mesh(G.box, M(0xc4372f), 0, 2.2, 0, b, 7, 4.4, 5);
  const tri = new THREE.Shape(); tri.moveTo(-3.6, 0); tri.lineTo(3.6, 0); tri.lineTo(0, 2.6); tri.closePath();
  mesh(new THREE.ExtrudeGeometry(tri, { depth: 5.2, bevelEnabled: false }), M(0x8d8d96), 0, 4.4, -2.6, b);
  mesh(G.box, M(0xffffff), 0, 1.5, 2.52, b, 2.6, 3, .05); mesh(G.box, M(0xc4372f), 0, 1.5, 2.56, b, 2.2, 2.6, .05);
  const ch = new THREE.Group(); ch.position.set(142, 0, -30); scene.add(ch);
  mesh(G.box, M(0xffffff), 0, 2, 0, ch, 4, 4, 6); mesh(G.box, M(0xffffff), 0, 5, 2.2, ch, 1.4, 3, 1.4);
  mesh(G.cone, M(0x4f6a8a), 0, 7.6, 2.2, ch, 1.1, 2.4, 1.1); window_(ch, 0, 5.3, 2.92, .5, .8);
  const tri2 = new THREE.Shape(); tri2.moveTo(-2.2, 0); tri2.lineTo(2.2, 0); tri2.lineTo(0, 1.8); tri2.closePath();
  mesh(new THREE.ExtrudeGeometry(tri2, { depth: 6, bevelEnabled: false }), M(0x4f6a8a), 0, 4, -3, ch);
}

// the cat tree: a big oak with one long branch over the sidewalk
const catTree = (() => {
  const g = new THREE.Group(); g.position.set(CAT_X + 1.4, 0, -4.4); scene.add(g);
  const bark = M(0x8a5a35);
  mesh(G.cyl8, bark, 0, 1.6, 0, g, .32, 3.2, .32);
  tube(V3(0, 2.4, 0), V3(-.6, 3.0, 2.3), .13, bark, g, G.cyl8); mesh(G.sph, M(0x58b45a), -.6, 3.05, 2.4, g, .22, .16, .22);
  tube(V3(0, 2.8, 0), V3(1.1, 3.6, .6), .1, bark, g, G.cyl8);
  const c = M(0x58b45a);
  [[0, 4.4, -.4, 1.7], [1.1, 4.0, .1, 1.15], [-1.1, 4.1, -.2, 1.2], [.3, 5.2, -.2, 1.1]].forEach(([x, y, z, r]) => mesh(G.sph, c, x, y, z, g, r, r * .85, r));
  return g;
})();
const CAT_SPOT = V3(CAT_X + 1.4 - .75, 3.16, -4.4 + 2.2); // where the kitty sits, at the end of the branch

// the ice cream shop
{
  const g = new THREE.Group(); g.position.set(ICE_X + 1.2, 0, -8.2); scene.add(g);
  mesh(G.box, M(0xffffff, { roughness: .8 }), 0, 1.8, 0, g, 6.4, 3.6, 4);
  mesh(G.box, M(0xff7bb0), 0, 3.72, 0, g, 6.6, .3, 4.2);
  mesh(G.box, M(0x9fd4f2, { roughness: .2 }), 0, 1.7, 2.02, g, 3.2, 1.3, .05);
  mesh(G.box, M(0xffc2dc), 0, 1.02, 2.3, g, 3.6, .14, .7); // counter
  const aw = mesh(new THREE.BoxGeometry(4, .06, 1.4), [M(0xff7bb0), M(0xff7bb0), new THREE.MeshStandardMaterial({ map: awningTex }), M(0xff7bb0), M(0xff7bb0), M(0xff7bb0)], 0, 2.75, 2.65, g);
  aw.rotation.x = .42;
  const fr = mesh(new THREE.PlaneGeometry(4, .3), new THREE.MeshStandardMaterial({ map: awningTex }), 0, 2.38, 3.3, g); fr.castShadow = false;
  const sg = mesh(new THREE.PlaneGeometry(4.2, 1), new THREE.MeshBasicMaterial({ map: signTex('ICE CREAM', '#ff5d9e', '#fff') }), 0, 4.45, 1.2, g); sg.castShadow = false;
  mesh(G.box, M(0xff5d9e), 0, 4.45, 1.15, g, 4.3, 1.1, .06);
  // the giant cone on the roof
  const cone = mesh(G.cone, new THREE.MeshStandardMaterial({ map: waffleTex }), 2.4, 4.6, -.6, g, .55, 1.4, .55); cone.rotation.x = Math.PI;
  mesh(G.sph, M(0xffb3d1), 2.4, 5.55, -.6, g, .62); mesh(G.sph, M(0xff3b5c), 2.4, 6.2, -.6, g, .14);
  for (const s of [-1, 1]) { mesh(G.box, M(0x7a5236), s * 2.3 + .3, .45, 3.6, g, 1.4, .08, .45); mesh(G.box, M(0x7a5236), s * 2.3 + .3, .22, 3.6, g, .08, .45, .08); }
  fence(ICE_X - 4.5, ICE_X - 2.2, -ROAD_W / 2 - 1.55); garden(ICE_X - 4.3, ICE_X - 2.5, -ROAD_W / 2 - 1.9);
}

// the school: red brick, white bell tower, a flag, a yellow school bus and a bike rack
const school = {};
{
  const g = new THREE.Group(); g.position.set(SCHOOL_X + 4, 0, -12); scene.add(g);
  const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: .9 });
  mesh(G.box, brick, 0, 2.8, 0, g, 15, 5.6, 6);
  mesh(G.box, M(0xffffff), 0, 5.7, 0, g, 15.4, .3, 6.4);
  const tri = new THREE.Shape(); tri.moveTo(-7.7, 0); tri.lineTo(7.7, 0); tri.lineTo(0, 2.2); tri.closePath();
  mesh(new THREE.ExtrudeGeometry(tri, { depth: 6.4, bevelEnabled: false }), M(0x5b5f6e), 0, 5.85, -3.2, g);
  for (let r = 0; r < 2; r++) for (let i = -3; i <= 3; i++) if (i !== 0 || r === 1) window_(g, i * 2, 1.8 + r * 2.4, 3.02, 1, 1.4);
  // entrance portico
  mesh(G.box, M(0xf3efe6), 0, .2, 4.1, g, 4.6, .4, 2.4);
  for (let i = -1; i <= 1; i += 2) for (const s of [-1, 1]) mesh(G.cyl, M(0xffffff), s * (1 + (i > 0 ? 1 : 0) * .9), 2.1, 5, g, .14, 3.6, .14);
  const ptri = new THREE.Shape(); ptri.moveTo(-2.5, 0); ptri.lineTo(2.5, 0); ptri.lineTo(0, 1.2); ptri.closePath();
  mesh(new THREE.ExtrudeGeometry(ptri, { depth: 2.4, bevelEnabled: false }), M(0xffffff), 0, 3.9, 3, g);
  mesh(G.box, M(0x8f2a22), 0, 1.4, 3.05, g, 1.8, 2.4, .1);
  const sgn = mesh(new THREE.PlaneGeometry(3.2, .8), new THREE.MeshBasicMaterial({ map: signTex('SCHOOL', '#ffffff', '#c2342b', 512, 128, 84, '#c2342b') }), 0, 3.45, 5.12, g); sgn.castShadow = false;
  // bell tower
  mesh(G.box, M(0xffffff), 0, 8.4, 0, g, 2, 2.2, 2);
  const cl = mesh(new THREE.CircleGeometry(.6, 32), new THREE.MeshBasicMaterial({ map: clockTex }), 0, 8.4, 1.02, g); cl.castShadow = false;
  for (const [x, z] of [[-.85, -.85], [.85, -.85], [-.85, .85], [.85, .85]]) mesh(G.box, M(0xffffff), x, 10.1, z, g, .3, 1.4, .3);
  mesh(G.box, M(0xffffff), 0, 10.9, 0, g, 2.3, .25, 2.3);
  mesh(G.cone, M(0x5b5f6e), 0, 12, 0, g, 1.6, 2, 1.6).rotation.y = Math.PI / 4;
  const bell = new THREE.Group(); bell.position.set(0, 10.75, 0); g.add(bell);
  mesh(new THREE.CylinderGeometry(.18, .5, .8, 20, 1, true), M(0xf0b93a, { metalness: .8, roughness: .3, side: THREE.DoubleSide }), 0, -.45, 0, bell);
  school.bell = bell;
  // flagpole and flag
  mesh(G.cyl, M(0xdddddd, { metalness: .6, roughness: .3 }), -9.5, 4, 5.5, g, .07, 8, .07);
  mesh(G.sph, M(0xf0b93a, { metalness: .8, roughness: .3 }), -9.5, 8.05, 5.5, g, .14);
  const f = flagMesh(2.2, 1.25); f.position.set(-9.45, 7.2, 5.5); g.add(f);
  // school bus
  const bus = new THREE.Group(); bus.position.set(SCHOOL_X + 13, 0, -4.4); scene.add(bus);
  const yel = M(0xffc21a, { roughness: .5 });
  mesh(G.rbox, yel, 0, 1.6, 0, bus, 7, 2.2, 2.4); mesh(G.rbox, yel, 3.9, 1.05, 0, bus, 1.4, 1.2, 2.3);
  mesh(G.box, M(0x222222), 0, 1.05, 0, bus, 7.05, .14, 2.45);
  for (let i = 0; i < 6; i++) mesh(G.box, M(0x9fd4f2, { roughness: .2 }), -2.8 + i * 1.05, 2.05, 1.21, bus, .8, .7, .04);
  mesh(G.box, M(0x9fd4f2, { roughness: .2 }), 3.25, 2, 0, bus, .05, .8, 2);
  const bl = mesh(new THREE.PlaneGeometry(2.6, .32), new THREE.MeshBasicMaterial({ map: signTex('SCHOOL BUS', '#ffc21a', '#222', 512, 64, 50, '#ffc21a') }), -.5, 2.55, 1.215, bus); bl.castShadow = false;
  for (const x of [-2.4, 2.9]) for (const z of [-1.15, 1.15]) { const w = mesh(G.cyl, M(0x2a2a2a), x, .45, z, bus, .45, .3, .45); w.rotation.x = Math.PI / 2; }
  mesh(G.sph, M(0xfff8d0, { emissive: 0xfff3a0, emissiveIntensity: .6 }), 4.62, 1.1, .8, bus, .14); mesh(G.sph, M(0xfff8d0, { emissive: 0xfff3a0, emissiveIntensity: .6 }), 4.62, 1.1, -.8, bus, .14);
  mesh(G.box, M(0xd0312d), -1.5, 1.6, 1.25, bus, .4, .4, .03); // stop sign arm
  // bike rack on the sidewalk
  for (let i = 0; i < 4; i++) { const r = mesh(new THREE.TorusGeometry(.35, .04, 8, 20, Math.PI), M(0x9aa7b5, { metalness: .6, roughness: .3 }), SCHOOL_X + 1 + i * .6, .1, -3.05, scene); }
  fence(SCHOOL_X - 4, SCHOOL_X - 1, -ROAD_W / 2 - 1.55); fence(SCHOOL_X + 8, SCHOOL_X + 13, -ROAD_W / 2 - 1.55);
  tree(SCHOOL_X - 6, -8, 1.1); tree(SCHOOL_X + 15, -9, 1.2);
  // bunting across the front
  const bun = []; for (let i = 0; i < 24; i++) { const t = i / 23, x = -6.8 + t * 13.6, y = 5.35 - Math.sin(t * Math.PI) * .6; bun.push([SCHOOL_X + 4 + x, y, -8.9, .28, .32, .02, 0, [0xc8202f, 0xffffff, 0x20307a][i % 3]]); }
  instanced(new THREE.ConeGeometry(.5, 1, 3).rotateZ(Math.PI), M(0xffffff, { side: THREE.DoubleSide }), bun, false);
}
instanced(G.box, M(0xffffff, { roughness: .6 }), pickets);
instanced(G.sph, M(0xffffff, { roughness: .6 }), flowers, false);
instanced(G.sphLo, M(0x4ea24f), bushes);

// ───────────────────────── a bike ─────────────────────────
// in bike space: x forward, y up, z to the rider's right (towards the camera when riding along +x)
const WR = .38, REAR = V3(-.62, WR, 0), FRONT = V3(.62, WR, 0), CRANK = V3(-.02, .36, 0), SEAT = V3(-.3, 1.0, 0), HEAD = V3(.46, .96, 0);
const GRIP_Y = 1.42, GRIP_X = .36, GRIP_Z = .3, CRANK_R = .16, HIP = V3(-.3, 1.08, 0);
function makeBike(color) {
  const g = new THREE.Group(), paint = M(color, { roughness: .35, metalness: .25 }), chrome = M(0xd8dde3, { metalness: .9, roughness: .25 }), dark = M(0x2b2b33, { roughness: .8 });
  const wheels = [];
  for (const p of [REAR, FRONT]) {
    const w = new THREE.Group(); w.position.copy(p); g.add(w);
    mesh(new THREE.TorusGeometry(WR - .05, .055, 10, 32), dark, 0, 0, 0, w);
    mesh(new THREE.TorusGeometry(WR - .1, .018, 6, 32), chrome, 0, 0, 0, w);
    for (let i = 0; i < 4; i++) { const s = mesh(G.box, chrome, 0, 0, 0, w, .012, (WR - .1) * 2, .012); s.rotation.z = i * Math.PI / 4; }
    mesh(G.cyl, chrome, 0, 0, 0, w, .05, .14, .05).rotation.x = Math.PI / 2;
    // a coloured disc so the spinning reads from far away
    const disc = mesh(new THREE.CircleGeometry(.1, 16), M(0xffffff), 0, 0, .075, w); disc.castShadow = false;
    wheels.push(w);
  }
  const tubes = [[REAR, CRANK], [CRANK, SEAT], [SEAT, HEAD], [CRANK, V3(.42, .78, 0)], [V3(.42, .78, 0), HEAD], [SEAT, REAR]];
  tubes.forEach(([a, b]) => { tube(V3(a.x, a.y, .07), V3(b.x, b.y, .07), .036, paint, g); if (a === REAR || b === REAR) tube(V3(a.x, a.y, -.07), V3(b.x, b.y, -.07), .03, paint, g); });
  tube(V3(HEAD.x, HEAD.y, .07), V3(FRONT.x, FRONT.y, .07), .032, paint, g); tube(V3(HEAD.x, HEAD.y, -.07), V3(FRONT.x, FRONT.y, -.07), .032, paint, g);
  // tall handlebars, so short arms can reach
  tube(HEAD, V3(GRIP_X + .04, GRIP_Y, 0), .03, chrome, g);
  tube(V3(GRIP_X, GRIP_Y, -GRIP_Z - .06), V3(GRIP_X, GRIP_Y, GRIP_Z + .06), .026, chrome, g);
  for (const s of [-1, 1]) tube(V3(GRIP_X, GRIP_Y, s * (GRIP_Z - .04)), V3(GRIP_X, GRIP_Y, s * (GRIP_Z + .1)), .045, M(0xffffff), g);
  // fenders
  for (const p of [REAR, FRONT]) { const f = mesh(new THREE.TorusGeometry(WR + .03, .05, 6, 20, Math.PI * .7), paint, p.x, p.y, 0, g, 1, 1, 1.6); f.rotation.z = p === REAR ? Math.PI * .3 : 0; }
  mesh(G.rbox, dark, SEAT.x - .02, SEAT.y + .04, 0, g, .34, .08, .22);
  const crank = new THREE.Group(); crank.position.copy(CRANK); g.add(crank);
  mesh(new THREE.TorusGeometry(.12, .025, 6, 20), chrome, 0, 0, .1, crank);
  const arms = [];
  for (const s of [1, -1]) {
    const a = new THREE.Group(); a.position.z = s * .12; crank.add(a);
    mesh(G.box, chrome, CRANK_R / 2, 0, 0, a, CRANK_R, .03, .02);
    mesh(G.box, dark, CRANK_R, 0, s * .05, a, .1, .03, .1);
    arms.push(a);
  }
  return { g, wheels, crank, arms };
}

// ───────────────────────── characters ─────────────────────────
// body space: origin at the hip, x forward. Legs and arms are re-aimed every frame (feet on the pedals, hands on the grips).
function eye(p, x, y, z, r = .1, lashes = false) {
  const side = Math.sign(z), g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  mesh(G.sph, M(0xffffff, { roughness: .3 }), 0, 0, 0, g, r, r * 1.1, r * .7);
  mesh(G.sph, M(0x1b1b24, { roughness: .2 }), r * .35, 0, side * r * .42, g, r * .58, r * .68, r * .45);
  mesh(G.sph, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .6 }), r * .55, r * .25, side * r * .72, g, r * .2);
  if (lashes) for (let i = 0; i < 3; i++) { const l = mesh(G.box, M(0x1b1b24), -r * .2 + i * r * .3, r * 1.05, side * r * .35, g, .015, r * .5, .015); l.rotation.z = .4 - i * .4; }
  return g;
}
function limbSet(p, mat, rLeg, rArm, footMat, kind) {
  const L = { legs: [], arms: [] };
  for (const s of [1, -1]) {
    const thigh = mesh(G.cyl, mat, 0, 0, 0, p); thigh.userData.r = rLeg;
    const shin = mesh(G.cyl, mat, 0, 0, 0, p); shin.userData.r = rLeg * .85;
    const knee = mesh(G.sph, mat, 0, 0, 0, p, rLeg * .9);
    const foot = mesh(G.sph, footMat, 0, 0, 0, p, rLeg * 1.4, rLeg * .7, rLeg * 1.05);
    const arm = mesh(G.cyl, mat, 0, 0, 0, p); arm.userData.r = rArm;
    const hand = mesh(G.sph, footMat, 0, 0, 0, p, rArm * 1.3);
    L.legs.push({ s, thigh, shin, knee, foot }); L.arms.push({ s, arm, hand, target: V3() });
  }
  return L;
}
const L1 = .44, L2 = .44;
function aimLeg(l, hip, foot) {
  _v.subVectors(foot, hip); let d = Math.hypot(_v.x, _v.y); d = clamp(d, .05, L1 + L2 - .005);
  const th = Math.atan2(_v.y, _v.x), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const knee = V3(hip.x + Math.cos(th + a) * L1, hip.y + Math.sin(th + a) * L1, (hip.z + foot.z) / 2);
  setTube(l.thigh, hip, knee); setTube(l.shin, knee, foot); l.knee.position.copy(knee);
  l.foot.position.set(foot.x + .06, foot.y + .02, foot.z);
}

function makeJoey() {
  const b = new THREE.Group(), skin = M(0x5cc46a, { roughness: .6 }), belly = M(0xd9f2a0, { roughness: .7 }), spike = M(0xffa64d, { roughness: .6 });
  const torso = mesh(G.sph, skin, .02, .42, 0, b, .42, .5, .38); torso.rotation.z = -.35;
  mesh(G.sph, belly, .2, .4, 0, b, .28, .4, .3).rotation.z = -.35;
  mesh(G.sph, skin, .26, .82, 0, b, .23, .3, .23);
  const head = new THREE.Group(); head.position.set(.36, 1.12, 0); b.add(head);
  mesh(G.sph, skin, 0, 0, 0, head, .36, .32, .31);
  mesh(G.sph, skin, .3, -.08, 0, head, .3, .2, .25);
  mesh(G.sph, belly, .3, -.19, 0, head, .27, .09, .22); // lower jaw
  for (const s of [1, -1]) {
    eye(head, .14, .1, s * .21, .1);
    mesh(G.sph, M(0xff9eb5, { roughness: .8 }), .2, -.12, s * .22, head, .07, .045, .03); // blush
    mesh(G.sph, M(0x2f7a3c), .55, -.03, s * .08, head, .025); // nostril
    for (let i = 0; i < 4; i++) mesh(G.cone, M(0xffffff), .18 + i * .1, -.17, s * .2, head, .025, .06, .025).rotation.x = Math.PI; // little teeth
  }
  const smile = mesh(new THREE.TorusGeometry(.16, .014, 6, 20, Math.PI * .7), M(0x2f7a3c), .32, -.12, .235, head); smile.rotation.z = Math.PI * 1.15;
  const smile2 = smile.clone(); smile2.position.z = -.235; head.add(smile2);
  // tail and back spikes
  const tail = new THREE.Group(); tail.position.set(-.32, .22, 0); b.add(tail);
  const tm = mesh(G.cone, skin, 0, 0, 0, tail); tm.userData.r = .2; setTube(tm, V3(.05, .08, 0), V3(-1.05, -.25, 0));
  [[-.05, .98, .07], [-.12, .78, .08], [-.22, .55, .08], [-.36, .3, .07], [-.6, .18, .06], [-.85, .02, .05]].forEach(([x, y, r]) => { const c = mesh(G.cone, spike, x, y, 0, b, r, r * 2.1, r * .5); c.rotation.z = .5; });
  [[.25, 1.47, .06], [.08, 1.43, .07]].forEach(([x, y, r]) => { const c = mesh(G.cone, spike, x, y, 0, b, r, r * 2, r * .5); c.rotation.z = .2; });
  const limbs = limbSet(b, skin, .12, .065, M(0x4fb05c), 'dino');
  // big dino thighs
  for (const s of [1, -1]) mesh(G.sph, skin, .02, .06, s * .19, b, .26, .22, .17);
  return { body: b, head, tail, limbs, shoulder: V3(.3, .62, .25), helmetAt: V3(-.04, .13, 0), helmetScale: 1.02, helmetTilt: .25, headR: .36 };
}
function makeUnicorn() {
  const b = new THREE.Group(), coat = M(0xfdf7ff, { roughness: .55 }), hoof = M(0xb79cf0, { roughness: .5 });
  const torso = mesh(G.sph, coat, 0, .45, 0, b, .34, .5, .32); torso.rotation.z = -.15;
  mesh(G.sph, coat, .12, .88, 0, b, .19, .3, .19).rotation.z = -.5;
  const head = new THREE.Group(); head.position.set(.24, 1.14, 0); b.add(head);
  mesh(G.sph, coat, 0, 0, 0, head, .27, .27, .24);
  mesh(G.sph, coat, .26, -.1, 0, head, .24, .17, .19);
  mesh(G.sph, M(0xffc6dc, { roughness: .6 }), .4, -.13, 0, head, .13, .12, .16);
  for (const s of [1, -1]) {
    eye(head, .1, .06, s * .19, .085, true);
    mesh(G.sph, M(0xff9eb5, { roughness: .8 }), .2, -.1, s * .17, head, .06, .04, .03);
    mesh(G.sph, M(0xd77aa0), .49, -.1, s * .06, head, .022);
    const ear = mesh(G.cone, coat, -.06, .27, s * .13, head, .07, .2, .05); ear.rotation.x = s * -.25;
  }
  const smile = mesh(new THREE.TorusGeometry(.09, .012, 6, 16, Math.PI * .7), M(0xd77aa0), .34, -.17, .17, head); smile.rotation.z = Math.PI * 1.15;
  const horn = new THREE.Group(); horn.position.set(.08, .26, 0); horn.rotation.z = -.32; head.add(horn);
  const hm = M(0xffd54f, { metalness: .5, roughness: .25, emissive: 0xffb300, emissiveIntensity: .15 });
  mesh(G.cone, hm, 0, .3, 0, horn, .075, .62, .075);
  for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(.065 - i * .013, .012, 6, 16), hm, 0, .07 + i * .12, 0, horn).rotation.x = Math.PI / 2 + .25;
  const maneC = [0xff8fc7, 0xb98cff, 0x7ad7ff, 0xffb3e0, 0x9b7bff];
  [[-.12, .26, .16], [-.2, .12, .15], [-.24, -.04, .14], [-.2, -.2, .13], [-.12, -.36, .12], [.05, .3, .12]].forEach(([x, y, r], i) => mesh(G.sph, M(maneC[i % 5], { roughness: .6 }), x, y, 0, head, r, r, r * .9));
  const tail = new THREE.Group(); tail.position.set(-.32, .18, 0); b.add(tail);
  [[-.1, .02, .14], [-.28, -.06, .15], [-.45, -.18, .14], [-.58, -.33, .12], [-.66, -.48, .1]].forEach(([x, y, r], i) => mesh(G.sph, M([0xff6b8b, 0xffb347, 0xffe066, 0x7fd67f, 0x6ec6ff][i], { roughness: .6 }), x, y, 0, tail, r));
  const limbs = limbSet(b, coat, .095, .06, hoof, 'uni');
  return { body: b, head, tail, limbs, shoulder: V3(.2, .66, .22), helmetAt: V3(-.03, .1, 0), helmetScale: .8, helmetTilt: .2, headR: .27 };
}
function makeFriend() {
  const b = new THREE.Group(), skin = M(0x9a7ee0, { roughness: .6 }), belly = M(0xe8dcff, { roughness: .7 }), frillM = M(0xffcf3f, { roughness: .6 }), horn = M(0xfffaf0, { roughness: .4 });
  mesh(G.sph, skin, 0, .42, 0, b, .44, .48, .4).rotation.z = -.25;
  mesh(G.sph, belly, .18, .38, 0, b, .28, .36, .3).rotation.z = -.25;
  const head = new THREE.Group(); head.position.set(.38, .98, 0); b.add(head);
  mesh(G.sph, skin, 0, 0, 0, head, .32, .27, .27);
  mesh(G.sph, skin, .26, -.07, 0, head, .22, .16, .2);
  mesh(G.cone, M(0xd8c8a0), .47, -.1, 0, head, .07, .14, .07).rotation.z = -Math.PI / 2; // beak
  const frill = mesh(new THREE.CylinderGeometry(.44, .44, .06, 24, 1, false, 0, Math.PI), frillM, -.3, 0, 0, head); frill.rotation.set(0, 0, Math.PI / 2 + .6);
  for (let i = 0; i < 5; i++) { const a = .45 + i * .56, r = .33; mesh(G.sph, M(0xff8f3f), -.3 - Math.sin(.6) * Math.sin(a) * r - .035, Math.cos(.6) * Math.sin(a) * r, Math.cos(a) * r, head, .06, .06, .06); }
  for (const s of [1, -1]) {
    eye(head, .12, .06, s * .19, .09);
    mesh(G.sph, M(0xff9eb5, { roughness: .8 }), .18, -.1, s * .19, head, .06, .04, .03);
    const h = mesh(G.cone, horn, .14, .26, s * .12, head, .045, .26, .045); h.rotation.z = -.9;
  }
  mesh(G.cone, horn, .4, .06, 0, head, .04, .14, .04).rotation.z = -.5;
  const smile = mesh(new THREE.TorusGeometry(.12, .013, 6, 16, Math.PI * .7), M(0x5a3f9a), .26, -.13, .2, head); smile.rotation.z = Math.PI * 1.15;
  const tail = new THREE.Group(); tail.position.set(-.32, .2, 0); b.add(tail);
  const tm = mesh(G.cone, skin, 0, 0, 0, tail); tm.userData.r = .18; setTube(tm, V3(.05, .05, 0), V3(-.75, -.2, 0));
  const limbs = limbSet(b, skin, .12, .065, M(0x8467c9), 'dino');
  for (const s of [1, -1]) mesh(G.sph, skin, .02, .06, s * .19, b, .24, .2, .16);
  return { body: b, head, tail, limbs, shoulder: V3(.3, .6, .24), helmetAt: V3(0, .1, 0), helmetScale: .92, helmetTilt: .2, headR: .32 };
}

// a rider = a character on a bike; root sits on the road
function makeRider(kind, bikeColor) {
  const root = new THREE.Group(); dyn.add(root);
  const bike = makeBike(bikeColor); root.add(bike.g);
  const ch = kind === 'joey' ? makeJoey() : kind === 'uni' ? makeUnicorn() : makeFriend();
  ch.body.position.copy(HIP); bike.g.add(ch.body);
  const r = { kind, root, bike, ...ch, x: 0, z: 0, wheelA: 0, onBike: true, walk: 0, handOverride: [null, null], bounce: 0, helmet: null };
  r.feetOnPedals = true;
  return r;
}
const _h = V3(), _f = V3(), _s = V3();
function poseRider(r, t, dt) {
  const pa = r.wheelA * .55; // crank turns a bit slower than the wheels
  r.bike.wheels.forEach(w => w.rotation.z = -r.wheelA);
  r.bike.crank.rotation.z = -pa;
  r.bike.arms.forEach((a, i) => a.rotation.z = i ? Math.PI : 0);
  const body = r.body;
  if (r.onBike) {
    body.position.set(HIP.x, HIP.y + Math.abs(Math.sin(pa)) * .02 + r.bounce, 0);
    r.limbs.legs.forEach((l, i) => {
      const ang = -pa + (i ? Math.PI : 0);
      _f.set(CRANK.x + Math.cos(ang) * CRANK_R - body.position.x, CRANK.y + Math.sin(ang) * CRANK_R - body.position.y, l.s * .2);
      _h.set(0, 0, l.s * .18); aimLeg(l, _h, _f);
    });
  } else { // walking (or standing) on the ground, body placed by the caller
    r.limbs.legs.forEach((l, i) => {
      const ph = r.walk * 7 + (i ? Math.PI : 0), step = r.walkAmt || 0;
      _f.set(Math.sin(ph) * .18 * step, -.82 + Math.max(0, Math.cos(ph)) * .12 * step, l.s * .18);
      _h.set(0, 0, l.s * .18); aimLeg(l, _h, _f);
    });
  }
  r.limbs.arms.forEach((a, i) => {
    _s.set(r.shoulder.x, r.shoulder.y, a.s * r.shoulder.z);
    const o = r.handOverride[i];
    if (o) _f.copy(o);
    else if (r.onBike) _f.set(GRIP_X - body.position.x, GRIP_Y - body.position.y, a.s * GRIP_Z);
    else _f.set(r.shoulder.x + .12, r.shoulder.y - .25 + Math.sin(r.walk * 7 + i * Math.PI) * .04, a.s * (r.shoulder.z + .05));
    setTube(a.arm, _s, _f); a.hand.position.copy(_f);
  });
  if (r.tail) r.tail.rotation.y = Math.sin(t * 2.2 + r.x) * .12;
  if (r.head) r.head.rotation.z = Math.sin(t * 1.7 + r.x * .3) * .03 + (r.headNod || 0);
}

// ───────────────────────── helmets ─────────────────────────
function helmetTex(design) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = design.color; g.fillRect(0, 0, w, h);
    if (design.pattern === 'stars') { g.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { starPath(g, (i * 37 + 20) % w, 40 + (i * 53) % 150, 16); g.fill(); } g.fillStyle = '#2348a8'; g.fillRect(0, h - 40, w, 26); }
    if (design.pattern === 'bolt') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(0, 120); for (let x = 0; x <= w; x += 64) { g.lineTo(x + 32, 70); g.lineTo(x + 64, 120); } for (let x = w; x >= 0; x -= 64) { g.lineTo(x - 32, 150); g.lineTo(x - 64, 110); } g.fill(); }
    if (design.pattern === 'spikes') { g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 60 + 20, 160, 14, 0, 7); g.fill(); } g.fillStyle = '#2f8a3e'; g.fillRect(0, h - 36, w, 22); }
    if (design.pattern === 'hearts') { for (let i = 0; i < 14; i++) { heartPath(g, (i * 41 + 18) % w, 50 + (i * 47) % 140, 36); g.fillStyle = i % 2 ? '#fff' : '#ff3b7a'; g.fill(); } }
    if (design.pattern === 'sparkle') { g.fillStyle = '#ffe066'; for (let i = 0; i < 18; i++) { starPath(g, (i * 31 + 10) % w, 30 + (i * 59) % 170, 12, 4, 4); g.fill(); } }
    if (design.pattern === 'rainbow') { const c = ['#ff5a6e', '#ffa24a', '#ffe14d', '#6fd66f', '#5ab8ff', '#a97bff']; c.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, h - (i + 1) * h / 6.5, w, h / 6.5 + 1); }); }
  });
}
const HELMETS = {
  joey: [
    { color: '#e23b3b', pattern: 'stars', name: 'stars' },
    { color: '#2f7fe0', pattern: 'bolt', name: 'lightning' },
    { color: '#ffb02e', pattern: 'spikes', name: 'spikes', spikes: 0x5cc46a },
  ],
  uni: [
    { color: '#ff8fc7', pattern: 'hearts', name: 'hearts' },
    { color: '#8e6cf0', pattern: 'sparkle', name: 'sparkles' },
    { color: '#ffffff', pattern: 'rainbow', name: 'rainbow' },
  ],
  friend: { color: '#ffd23f', pattern: 'stars', name: 'yellow' },
};
const domeGeo = new THREE.SphereGeometry(.42, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
function makeHelmet(d) {
  const g = new THREE.Group(), tex = helmetTex(d);
  mesh(domeGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: .3, metalness: .05 }), 0, 0, 0, g, 1.05, .86, 1);
  mesh(new THREE.TorusGeometry(.42, .035, 8, 36), M(0x2b2b33, { roughness: .6 }), 0, .01, 0, g, 1.05, 1, 1).rotation.x = Math.PI / 2;
  const vis = mesh(new THREE.SphereGeometry(.44, 20, 6, -Math.PI * .28, Math.PI * .56, Math.PI * .45, Math.PI * .1), M(0x2b2b33, { roughness: .4 }), 0, 0, 0, g, 1.08, .9, 1);
  vis.rotation.y = Math.PI;
  if (!d.spikes) for (let i = -1; i <= 1; i++) { const z = i * .16; mesh(G.rbox, M(0x2b2b33), -.02, .86 * Math.sqrt(.42 * .42 - z * z) - .01, z, g, .34, .045, .05); }
  if (d.spikes) for (let i = 0; i < 5; i++) { const a = -.9 + i * .45, c = mesh(G.cone, M(d.spikes, { roughness: .5 }), Math.sin(a) * .4, Math.cos(a) * .34 + .02, 0, g, .07, .22, .05); c.rotation.z = -a; }
  // chin straps
  const straps = new THREE.Group(); straps.visible = false; g.add(straps);
  for (const s of [1, -1]) { const st = mesh(G.box, M(0x2b2b33), .04, -.16, s * .38, straps, .04, .32, .02); st.rotation.x = s * .25; }
  g.userData = { design: d, straps };
  return g;
}
function wearHelmet(r, h) {
  r.head.add(h); h.position.copy(r.helmetAt); h.rotation.set(0, 0, r.helmetTilt); h.scale.setScalar(r.helmetScale); r.helmet = h; h.userData.straps.visible = true;
}

// ───────────────────────── small props: cat, ice cream ─────────────────────────
function makeCat() {
  const g = new THREE.Group(), fur = M(0xf4a340, { roughness: .8 }), white = M(0xfff6e8, { roughness: .8 }), stripe = M(0xd9782a, { roughness: .8 });
  const body = mesh(G.sph, fur, 0, .2, 0, g, .26, .19, .17);
  for (let i = 0; i < 3; i++) mesh(G.box, stripe, -.12 + i * .1, .36, 0, g, .04, .04, .2);
  const head = new THREE.Group(); head.position.set(.24, .38, 0); g.add(head);
  mesh(G.sph, fur, 0, 0, 0, head, .17, .15, .16);
  mesh(G.sph, white, .1, -.05, 0, head, .08, .06, .1);
  mesh(G.sph, M(0xff8fa8), .17, -.02, 0, head, .025);
  for (const s of [1, -1]) {
    const e = mesh(G.cone, fur, -.02, .15, s * .09, head, .06, .12, .04); e.rotation.x = s * -.2;
    mesh(G.cone, M(0xffb3c6), -.01, .14, s * .095, head, .035, .08, .02).rotation.x = s * -.2;
    mesh(G.sph, M(0x2b6b2b, { roughness: .2 }), .11, .04, s * .065, head, .03, .04, .02);
    mesh(G.sph, M(0x111111), .125, .04, s * .07, head, .016, .03, .012);
    for (let w = 0; w < 2; w++) { const wh = mesh(G.box, M(0xffffff), .15, -.04 + w * .02, s * .1, head, .005, .005, .12); wh.rotation.x = s * (.3 - w * .4); }
  }
  for (const [x, z] of [[.15, .09], [.15, -.09], [-.15, .09], [-.15, -.09]]) mesh(G.sph, white, x, .05, z, g, .06, .06, .06);
  const tailCurve = new THREE.CatmullRomCurve3([V3(-.22, .22, 0), V3(-.38, .3, 0), V3(-.42, .5, 0), V3(-.34, .62, 0)]);
  const tail = mesh(new THREE.TubeGeometry(tailCurve, 12, .035, 6), fur, 0, 0, 0, g);
  g.userData = { head, tail, body };
  return g;
}
const FLAVORS = [
  { name: 'strawberry', color: 0xffa3c4 },
  { name: 'chocolate', color: 0x8a5232 },
  { name: 'mint', color: 0x9ff0cf, chips: true },
];
function makeCone(color, { chips = false, sprinkles = false, scoops = 1 } = {}) {
  const g = new THREE.Group();
  const c = mesh(G.cone, new THREE.MeshStandardMaterial({ map: waffleTex, roughness: .8 }), 0, -.2, 0, g, .11, .4, .11); c.rotation.x = Math.PI;
  const scoopG = new THREE.Group(); g.add(scoopG);
  for (let i = 0; i < scoops; i++) {
    const sc = Array.isArray(color) ? color[i] : color;
    mesh(G.sph, M(sc, { roughness: .55 }), 0, .06 + i * .17, 0, scoopG, .14, .12, .14);
    mesh(new THREE.TorusGeometry(.12, .035, 6, 16), M(sc, { roughness: .55 }), 0, .0 + i * .17, 0, scoopG).rotation.x = Math.PI / 2;
  }
  if (chips || sprinkles) {
    const cols = sprinkles ? [0xff4d6d, 0xffd23f, 0x3fa7ff, 0x5cd65c, 0xffffff] : [0x4a2a18];
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), el = rand(.15, 1.3), top = .06 + (scoops - 1) * .17;
      const p = mesh(G.box, M(cols[i % cols.length]), Math.cos(a) * Math.sin(el) * .14, top + Math.cos(el) * .12, Math.sin(a) * Math.sin(el) * .14, scoopG, .05, .015, .015);
      p.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    }
  }
  mesh(G.sph, M(0xd0312d, { roughness: .3 }), 0, .2 + (scoops - 1) * .17, 0, scoopG, .045); // cherry
  g.userData.scoops = scoopG;
  return g;
}

// ───────────────────────── input: taps on 3D things, and holding to pedal ─────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let targets = []; // { obj, fn, id }
function addTarget(obj, fn, id, hitR = 0) {
  let hit = obj;
  if (hitR) { hit = new THREE.Mesh(G.sphLo, new THREE.MeshBasicMaterial({ visible: false })); hit.scale.setScalar(hitR); obj.add(hit); }
  const t = { obj: hit, fn, id, owner: obj }; targets.push(t); return t;
}
const clearTargets = () => { targets.forEach(t => t.obj !== t.owner && t.owner.remove(t.obj)); targets = []; };
function tapTarget(t) { audioOn(); const fn = t.fn; fn(); }
let held = false, mode = 'title';
renderer.domElement.addEventListener('pointerdown', e => {
  audioOn();
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(targets.map(t => t.obj), true);
  if (hits.length) { const t = targets.find(t => { let o = hits[0].object; while (o) { if (o === t.obj) return true; o = o.parent; } return false; }); if (t) { tapTarget(t); return; } }
  if (mode === 'ride') held = true;
});
addEventListener('pointerup', () => held = false); addEventListener('pointercancel', () => held = false);
const pedalBtn = $('#pedal');
pedalBtn.addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); if (mode === 'ride') held = true; });
$('#bell').addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); SFX.bell(); bellWiggle = 1; });
let bellWiggle = 0;

// a soft glowing ring under something to tap
function glowRing(parent, y = 0, r = .8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3a0, transparent: true, depthWrite: false, opacity: .8 }));
  s.position.y = y; s.scale.setScalar(r * 2); parent.add(s); s.renderOrder = -1;
  const f = onFrame(t => { s.material.opacity = .45 + Math.sin(t * 5) * .3; s.scale.setScalar(r * 2 * (1 + Math.sin(t * 5) * .08)); });
  return () => { parent.remove(s); offFrame(f); };
}
// wait for a tap on one of these, repeating a hint if nothing happens
function waitTap(list, hintKey, hintEvery = 9000) {
  return new Promise(res => {
    let done = false, hintT = null;
    const hint = () => { if (done) return; say(hintKey); hintT = setTimeout(hint, hintEvery); };
    hintT = setTimeout(hint, hintEvery);
    list.forEach(({ obj, id, r }) => addTarget(obj, () => { if (done) return; done = true; clearTimeout(hintT); clearTargets(); res(id); }, id, r));
  });
}

// ───────────────────────── camera ─────────────────────────
// frame a spot: look at it, from this far, this high; narrow screens back off so the width still fits
function frame(look, dist, height = .3, needW = dist * .9, side = 0) {
  cam.last = [look.clone(), dist, height, needW, side];
  cam.wantLook.copy(look);
  if (camera.aspect < .8) needW *= .68; // phones held upright: crop the sides a little so the riders stay big
  const hFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17.5)) * camera.aspect);
  const d = Math.max(dist, needW / (2 * Math.tan(hFov / 2)));
  cam.wantPos.set(look.x + side, look.y + d * height, look.z + d);
  if (camera.aspect < .8) { const up = (d - dist) * .14; cam.wantLook.y += up; cam.wantPos.y += up; } // tall screens: less empty grass below
}
function snapCam() { cam.look.copy(cam.wantLook); cam.pos.copy(cam.wantPos); }

// ───────────────────────── the game ─────────────────────────
let dyn = new THREE.Group(); scene.add(dyn);
let joey, uni, friend, cat, catSaved = false;
let speed = 0, goalX = null, goalRes = null, rideCam = true, friendRiding = false, idleT = 0;
const track = $('#track'), STOPS = [{ x: CAT_X, icon: 'cat' }, { x: ICE_X, icon: 'ice' }, { x: FRIEND_X, icon: 'friend' }, { x: SCHOOL_X, icon: 'school' }];
const ICONS = {
  cat: '<svg viewBox="0 0 40 40"><path d="M8 34V14l5-8 4 8h6l4-8 5 8v20z" fill="#f4a340"/><circle cx="15" cy="21" r="2.6" fill="#222"/><circle cx="25" cy="21" r="2.6" fill="#222"/><path d="M17 27q3 3 6 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  ice: '<svg viewBox="0 0 40 40"><path d="M12 18l8 20 8-20z" fill="#e8a95a"/><circle cx="20" cy="14" r="9" fill="#ffa3c4"/><circle cx="20" cy="5" r="3" fill="#d0312d"/></svg>',
  friend: '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="13" fill="#9a7ee0"/><path d="M6 16q14-16 28 0" fill="#ffcf3f"/><path d="M14 10l-2-8 6 6zM26 10l2-8-6 6z" fill="#fff"/><circle cx="15" cy="21" r="2.6" fill="#222"/><circle cx="25" cy="21" r="2.6" fill="#222"/><path d="M15 28q5 4 10 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  school: '<svg viewBox="0 0 40 40"><path d="M4 18h32v18H4z" fill="#c2342b"/><path d="M2 19L20 8l18 11z" fill="#5b5f6e"/><path d="M16 4h8v8h-8z" fill="#fff"/><path d="M17 26h6v10h-6z" fill="#fff"/></svg>',
};
STOPS.forEach((s, i) => { const d = document.createElement('div'); d.className = 'stop'; d.style.left = ((s.x - START_X) / (SCHOOL_X - START_X) * 100) + '%'; d.innerHTML = ICONS[s.icon]; track.appendChild(d); s.el = d; });

function buildCast() {
  scene.remove(dyn); dyn = new THREE.Group(); scene.add(dyn);
  joey = makeRider('joey', 0xe23b3b); uni = makeRider('uni', 0xff7bc0); friend = makeRider('friend', 0x2f7fe0);
  joey.x = START_X; joey.z = .85; uni.x = START_X + UNI_DX; uni.z = -.85;
  // the friend waits inside his house; his bike leans on the sidewalk
  friend.x = FRIEND_X - 3.6; friend.z = -2.75; friend.onBike = false; friend.body.visible = false;
  cat = makeCat(); cat.position.copy(CAT_SPOT); cat.rotation.y = -Math.PI / 2 + .3; dyn.add(cat);
  catSaved = false; friendRiding = false; speed = 0;
  // the friend's house, with a door that opens
  friendDoor.rotation.y = 0;
  STOPS.forEach(s => s.el.classList.remove('done'));
}
function placeRider(r) {
  r.root.position.set(r.x, 0, r.z);
}

// ride until Joey reaches x (he slows down by himself just before it)
function rideTo(x) { goalX = x; return new Promise(r => goalRes = r); }

onFrame((t, dt) => {
  if (!joey) return;
  const riding = mode === 'ride' && goalX !== null;
  let want = riding && held ? 4.3 : 0;
  if (FAST && riding) want = 40;
  if (riding) {
    const left = goalX - joey.x;
    want = Math.min(want, Math.max(.4, left * 1.6));
    if (left <= .03) { joey.x = goalX; speed = 0; const r = goalRes; goalX = null; goalRes = null; r && r(); }
  }
  speed += (want - speed) * Math.min(1, dt * (want > speed ? 2.2 : 3.5));
  if (speed < .01 && !want) speed = 0;
  if (riding || speed > 0) {
    const dx = speed * dt; joey.x += dx; joey.wheelA += dx / WR;
    uni.x = joey.x + UNI_DX; uni.wheelA = joey.wheelA + .8;
    if (friendRiding) { friend.x = joey.x - 2.4; friend.wheelA = joey.wheelA + 1.7; }
  }
  // pedal-button hint when nobody pedals
  if (riding && !held) { idleT += dt; if (idleT > 6) { idleT = -4; pedalBtn.classList.add('hint'); say('holdHint'); } } else { idleT = 0; if (held) pedalBtn.classList.remove('hint'); }
  pedalBtn.classList.toggle('on', held && riding);
  [joey, uni, friend].forEach(r => { placeRider(r); poseRider(r, t, dt); });
  if (bellWiggle > 0) { bellWiggle = Math.max(0, bellWiggle - dt * 2); }
  // progress
  const k = clamp((joey.x - START_X) / (SCHOOL_X - START_X), 0, 1);
  track.querySelector('.me').style.left = (k * 100) + '%'; track.querySelector('.fill').style.width = (k * 100) + '%';
  if (rideCam) frame(V3(joey.x + 1.6, 1.3, -.4), 12.5, .24, 10.5);
});

async function chooseHelmet(r, designs, line, doneLine, idPrefix) {
  // the three helmets float in front of the rider
  placeRider(r); poseRider(r, 0, 0); scene.updateMatrixWorld();
  const head = new THREE.Vector3(); r.head.getWorldPosition(head);
  frame(V3(head.x + .4, head.y + .2, r.z + .4), 6.2, .12, 5.4, r === uni ? 1.2 : 0);
  const hs = designs.map((d, i) => {
    const h = makeHelmet(d); const p = V3(head.x - 1.35 + i * 1.35 + .4, head.y + 1.25, r.z + 1.3);
    h.position.copy(p); h.scale.setScalar(.01); scene.add(h); h.userData.home = p;
    tween(.5, k => h.scale.setScalar(.01 + k * 1.15), E.back);
    const spin = onFrame(t => { if (h.parent !== scene) return; h.rotation.set(.4, Math.sin(t * 1.2 + i) * .7 - Math.PI / 2, 0, 'XYZ'); h.position.y = p.y + Math.sin(t * 2 + i) * .06; });
    h.userData.spin = spin; return h;
  });
  SFX.pop();
  const rings = hs.map(h => glowRing(h, .1, .55));
  await say(line);
  const id = await waitTap(hs.map((h, i) => ({ obj: h, id: i, r: .55 })), 'pickHint');
  rings.forEach(f => f());
  const pick = hs[id]; SFX.pick();
  hs.forEach((h, i) => { offFrame(h.userData.spin); if (i !== id) tween(.35, k => h.scale.setScalar((1 - k) * 1.15 + .001)).then(() => scene.remove(h)); });
  // fly onto the head
  const from = pick.position.clone(), fromQ = pick.quaternion.clone(), to = V3(), toQ = new THREE.Quaternion();
  wearHelmet(r, pick); pick.getWorldPosition(to); pick.getWorldQuaternion(toQ); const sc = pick.scale.x;
  scene.attach(pick); pick.position.copy(from);
  await tween(.8, k => {
    pick.position.lerpVectors(from, to, k); pick.position.y += Math.sin(k * Math.PI) * .6;
    pick.quaternion.slerpQuaternions(fromQ, toQ, k); pick.scale.setScalar(lerp(1.15, sc, k));
  });
  wearHelmet(r, pick);
  SFX.click(); burst(to.clone().add(V3(0, .3, 0)), { n: 16 }); SFX.sparkle();
  r.bounce = 0; await tween(.4, k => r.bounce = Math.sin(k * Math.PI) * .12);
  await say(doneLine);
}

async function catStop() {
  rideCam = false;
  frame(V3(CAT_X + .8, 2.1, -1.2), 9, .14, 8.5);
  STOPS[0].el.classList.add('done');
  const meowing = setInterval(() => SFX.meow(), 3200); SFX.meow();
  const wig = onFrame(t => { cat.userData.tail.rotation.x = Math.sin(t * 6) * .3; cat.userData.head.rotation.z = Math.sin(t * 3) * .1; });
  const ring = glowRing(cat, .25, .55);
  await say('cat');
  await waitTap([{ obj: cat, id: 'cat', r: .7 }], 'catHint');
  clearInterval(meowing); ring(); SFX.meow();
  say('catJump');
  // crouch, then jump onto Joey's helmet
  await tween(.3, k => cat.scale.set(1 + k * .1, 1 - k * .25, 1));
  const top = V3(); joey.helmet.getWorldPosition(top); top.y += .38;
  const from = cat.position.clone(); SFX.hop();
  await tween(.9, k => { cat.position.lerpVectors(from, top, k); cat.position.y += Math.sin(k * Math.PI) * 1.1; cat.scale.set(1, 1 + Math.sin(k * Math.PI) * .15, 1); cat.rotation.y = lerp(-Math.PI / 2 + .3, 0, k); }, E.lin);
  SFX.boing(); joey.bounce = 0;
  await tween(.35, k => { joey.bounce = -Math.sin(k * Math.PI) * .1; cat.scale.set(1 + Math.sin(k * Math.PI) * .2, 1 - Math.sin(k * Math.PI) * .2, 1); });
  await sleep(500);
  // slide down Joey's back and tail
  SFX.whee();
  const pth = new THREE.CatmullRomCurve3([top.clone(), V3(joey.x - .5, 1.95, joey.z), V3(joey.x - .95, 1.5, joey.z), V3(joey.x - 1.5, .95, joey.z + .05), V3(joey.x - 2.1, .05, joey.z + .3)]);
  await tween(1.4, k => { pth.getPoint(k, cat.position); cat.rotation.y = Math.PI; cat.rotation.z = -.4 * Math.sin(k * Math.PI); }, E.io);
  cat.rotation.z = 0; SFX.hop();
  // a happy hop, then sit by the curb
  const f2 = cat.position.clone(), to2 = V3(joey.x - 2.6, .12, 2.4);
  await tween(.7, k => { cat.position.lerpVectors(f2, to2, k); cat.position.y = Math.sin(k * Math.PI) * .5; cat.rotation.y = lerp(Math.PI, Math.PI * 1.5 - .4, k); });
  catSaved = true; SFX.purr();
  burst(cat.position.clone().add(V3(0, .6, 0)), { n: 14, tex: heartTex, colors: [0xffffff], size: .3, up: 2.5, speed: 1.2 });
  await say('catSaved'); SFX.meow();
  await sleep(300);
  await say('onward');
  rideCam = true;
}

async function iceStop() {
  rideCam = false;
  STOPS[1].el.classList.add('done');
  frame(V3(ICE_X + 1, 2, -.4), 7.4, .12, 6.8);
  const cones = FLAVORS.map((f, i) => {
    const c = makeCone(f.color, { chips: f.chips }); const p = V3(ICE_X - 1.3 + i * 1.3 + 1, 3.3, 1.2);
    c.position.copy(p); c.scale.setScalar(.01); scene.add(c);
    tween(.5, k => c.scale.setScalar(.01 + k * 1.6), E.back);
    c.userData.spin = onFrame(t => { if (c.parent !== scene) return; c.position.y = p.y + Math.sin(t * 2 + i) * .07; c.rotation.y = t * .8 + i; });
    return c;
  });
  SFX.pop();
  const rings = cones.map(c => glowRing(c, 0, .45));
  await say('ice');
  const id = await waitTap(cones.map((c, i) => ({ obj: c, id: i, r: .4 })), 'iceHint');
  rings.forEach(f => f()); SFX.pick();
  cones.forEach((c, i) => { offFrame(c.userData.spin); if (i !== id) tween(.35, k => c.scale.setScalar((1 - k) * 1.6 + .001)).then(() => scene.remove(c)); });
  // Joey's near hand takes the cone up to his mouth; Unicorn gets a rainbow one
  const mine = cones[id];
  const hand = V3(.62, .82, .3), uHand = V3(.5, .82, .26);
  const holder = new THREE.Group(); joey.body.add(holder); holder.position.copy(hand);
  const from = mine.position.clone(), fromS = mine.scale.x;
  const to = V3(); holder.getWorldPosition(to); to.y += .22;
  await tween(.7, k => { mine.position.lerpVectors(from, to, k); mine.position.y += Math.sin(k * Math.PI) * .3; mine.scale.setScalar(lerp(fromS, 1, k)); }, E.io);
  offFrame(mine.userData.spin); holder.add(mine); mine.position.set(0, .2, 0); mine.rotation.set(0, 0, 0); mine.scale.setScalar(1);
  const j0 = V3(GRIP_X - HIP.x, GRIP_Y - HIP.y, GRIP_Z);
  await tween(.4, k => joey.handOverride[0] = j0.clone().lerp(hand, k));
  say('iceUni');
  const uc = makeCone([0xff8fc7, 0xffe066], { sprinkles: true, scoops: 2 }); const uh = new THREE.Group(); uni.body.add(uh); uh.position.copy(uHand); uh.add(uc); uc.position.y = .2; uc.scale.setScalar(.01);
  SFX.sparkle(); const u0 = V3(GRIP_X - HIP.x, GRIP_Y - HIP.y, GRIP_Z);
  await tween(.5, k => { uc.scale.setScalar(.01 + k); uni.handOverride[0] = u0.clone().lerp(uHand, k); }, E.back);
  await sleep(1400);
  await say('iceLick');
  // three licks
  for (let n = 0; n < 3; n++) {
    const ring = glowRing(mine, .1, .35);
    await waitTap([{ obj: mine, id: 'lick', r: .55 }, { obj: joey.head, id: 'lick2', r: .5 }], 'iceLick', 10000);
    ring();
    SFX.lick();
    await tween(.25, k => { joey.headNod = -Math.sin(k * Math.PI) * .35; uni.headNod = -Math.sin(k * Math.PI) * .3; });
    const sc = mine.userData.scoops, us = uc.userData.scoops, s0 = sc.scale.x;
    await tween(.2, k => { sc.scale.setScalar(lerp(s0, s0 - .3, k)); us.scale.setScalar(lerp(s0, s0 - .3, k)); });
    burst(V3().setFromMatrixPosition(mine.matrixWorld).add(V3(0, .3, 0)), { n: 8, tex: heartTex, colors: [0xffffff], size: .22, up: 2, speed: .8 });
  }
  SFX.crunch();
  await tween(.4, k => { mine.scale.setScalar(1 - k + .001); uc.scale.setScalar(1 - k + .001); });
  holder.remove(mine); uh.remove(uc);
  await tween(.4, k => { joey.handOverride[0] = hand.clone().lerp(j0, k); uni.handOverride[0] = uHand.clone().lerp(u0, k); });
  joey.handOverride[0] = uni.handOverride[0] = null;
  SFX.yay(); await say('iceDone');
  await say('onward');
  rideCam = true;
}

async function friendStop() {
  rideCam = false;
  STOPS[2].el.classList.add('done');
  const hx = FRIEND_X - 2;
  frame(V3(hx + .4, 1.6, -3.2), 10.5, .18, 9.5);
  await say('friend');
  const ring = glowRing(friendDoor, .72, .9); ring.parentObj = friendDoor;
  await waitTap([{ obj: friendDoor, id: 'door', r: .9 }], 'doorHint');
  ring();
  SFX.knock(); await sleep(900);
  SFX.creak();
  await tween(.8, k => friendDoor.rotation.y = -k * 1.6);
  // the friend steps out and waves
  const f = friend; f.body.visible = true;
  f.body.removeFromParent(); dyn.add(f.body);
  const doorP = V3(hx, .85, -9 + 2 + .3), gate = V3(hx, .85, -3.3);
  f.body.position.copy(doorP); f.body.rotation.y = -Math.PI / 2; f.walkAmt = 0;
  // hold the helmet
  const fh = makeHelmet(HELMETS.friend); f.body.add(fh); fh.position.set(.45, .55, .32); fh.scale.setScalar(.7);
  SFX.chime();
  const wave = onFrame(t => { f.handOverride[1] = V3(.3, 1.05 + Math.sin(t * 9) * .12, -.4); });
  await say('friendHi');
  offFrame(wave); f.handOverride[1] = null;
  f.handOverride[0] = V3(.42, .5, .35);
  // walk down the path, then to the bike
  const walk = onFrame((t, dt) => { f.walk += dt; });
  f.walkAmt = 1;
  await tween(1.6, k => { f.body.position.lerpVectors(doorP, gate, k); f.body.position.y = .85 + Math.abs(Math.sin(k * 22)) * .04; }, E.lin);
  const bikeSpot = V3(f.x - .25, .85, f.z - .55);
  await tween(.3, k => f.body.rotation.y = lerp(-Math.PI / 2, -Math.PI, k));
  await tween(.9, k => { f.body.position.lerpVectors(gate, bikeSpot, k); f.body.position.y = .85 + Math.abs(Math.sin(k * 12)) * .04; }, E.lin);
  await tween(.5, k => f.body.rotation.y = lerp(-Math.PI, 0, k));
  f.walkAmt = 0;
  // the helmet goes on
  await say('friendHelmet');
  const hp = V3(); fh.getWorldPosition(hp); const hq = fh.getWorldQuaternion(new THREE.Quaternion());
  wearHelmet(f, fh); const tp = V3(), tq = new THREE.Quaternion(); fh.getWorldPosition(tp); fh.getWorldQuaternion(tq); const ts = fh.scale.x;
  scene.attach(fh); fh.position.copy(hp);
  await tween(.7, k => { fh.position.lerpVectors(hp, tp, k); fh.position.y += Math.sin(k * Math.PI) * .4; fh.quaternion.slerpQuaternions(hq, tq, k); fh.scale.setScalar(lerp(.7, ts, k)); });
  wearHelmet(f, fh); f.handOverride[0] = null; SFX.click(); burst(tp.clone().add(V3(0, .3, 0)), { n: 14 });
  // wait for him to climb on: a hop, a wobble, a try again, and he's on
  say('wait');
  await sleep(600);
  const seatW = V3(f.x + HIP.x, HIP.y, f.z), b0 = f.body.position.clone();
  SFX.hop();
  await tween(.6, k => { f.body.position.lerpVectors(b0, V3().lerpVectors(b0, seatW, .5), k); f.body.position.y += Math.sin(k * Math.PI) * .35; });
  SFX.boing();
  await tween(.5, k => { f.body.position.lerpVectors(V3().lerpVectors(b0, seatW, .5), b0, k); f.bike.g.rotation.x = Math.sin(k * Math.PI * 3) * .12; });
  f.bike.g.rotation.x = 0;
  await sleep(700);
  SFX.hop();
  await tween(.7, k => { f.body.position.lerpVectors(b0, seatW, k); f.body.position.y += Math.sin(k * Math.PI) * .5; });
  offFrame(walk);
  f.body.removeFromParent(); f.bike.g.add(f.body); f.body.position.copy(HIP); f.body.rotation.y = 0; f.onBike = true;
  SFX.ding();
  await tween(.4, k => f.bounce = Math.sin(k * Math.PI) * .1);
  // roll onto the road behind Joey
  const x0 = f.x, z0 = f.z, x1 = joey.x - 2.4, z1 = 0;
  await tween(1.4, k => { const px = f.x; f.x = lerp(x0, x1, k); f.z = lerp(z0, z1, k); f.root.rotation.y = -Math.sin(k * Math.PI) * .5; f.wheelA += Math.hypot(f.x - px, .02) / WR; });
  f.root.rotation.y = 0; friendRiding = true; SFX.bell();
  await say('ready');
  rideCam = true;
}

async function schoolEnd() {
  rideCam = false;
  STOPS[3].el.classList.add('done');
  frame(V3(SCHOOL_X + 3, 3.2, -5), 17, .16, 19);
  SFX.schoolBell();
  const swing = onFrame(t => school.bell.rotation.z = Math.sin(t * 9) * .45);
  await say('school');
  confetti(V3(SCHOOL_X + 1, 4, -1)); confetti(V3(SCHOOL_X + 6, 4, -2)); SFX.yay();
  const hop = onFrame(t => { joey.bounce = Math.abs(Math.sin(t * 6)) * .15; uni.bounce = Math.abs(Math.sin(t * 6 + 1)) * .15; friend.bounce = Math.abs(Math.sin(t * 6 + 2)) * .15; });
  await say('yay');
  setTimeout(() => offFrame(swing), 2500);
  await sleep(1500); offFrame(hop); joey.bounce = uni.bounce = friend.bounce = 0;
  $('#again').classList.remove('hide');
}

async function run() {
  buildCast();
  rideCam = false;
  $('#pedal').style.display = 'none'; $('#bell').style.display = 'none'; track.style.display = 'none';
  mode = 'story';
  frame(V3(START_X + .6, 1.6, 0), 9, .16, 8); snapCam();
  await say('intro');
  await chooseHelmet(joey, HELMETS.joey, 'helmetJoey', 'helmetOn');
  await chooseHelmet(uni, HELMETS.uni, 'helmetUni', 'uniOn');
  rideCam = true; track.style.display = 'block';
  $('#pedal').style.display = 'flex'; $('#bell').style.display = 'flex';
  mode = 'ride'; say('go'); pedalBtn.classList.add('hint');
  for (const [x, fn] of [[CAT_X, catStop], [ICE_X, iceStop], [FRIEND_X, friendStop], [SCHOOL_X, schoolEnd]]) {
    mode = 'ride';
    await rideTo(x);
    mode = 'story'; held = false; pedalBtn.style.display = 'none';
    await fn();
    if (fn !== schoolEnd) { pedalBtn.style.display = 'flex'; mode = 'ride'; }
  }
}

$('#play').addEventListener('click', () => { audioOn(); $('#title').classList.add('hide'); run(); });
$('#againBtn').addEventListener('click', () => { audioOn(); $('#again').classList.add('hide'); run(); });

// ───────────────────────── frame loop ─────────────────────────
buildCast();
frame(V3(START_X + 1, 1.8, -1), 11, .22, 10); snapCam();
let last = performance.now(), lowQ = false, qT = 0, qN = 0;
function loop(ms) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (ms - last) / 1000); last = ms; clockT += dt; const t = clockT;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const w = tweens[i], k = clamp((t - w.t0) / w.dur, 0, 1); w.fn(w.ease(k));
    if (k >= 1) { tweens.splice(i, 1); w.res(); }
  }
  hooks.slice().forEach(f => f(t, dt));
  flags.forEach(f => {
    const p = f.m.geometry.attributes.position, a = p.array;
    for (let i = 0; i < a.length; i += 3) { const x = f.base[i]; a[i + 2] = Math.sin(x * 4 - t * 5 + f.ph) * .07 * (x / f.w); }
    p.needsUpdate = true;
  });
  clouds.forEach((c, i) => { c.position.x += dt * .3; if (c.position.x > X1 + 50) c.position.x = X0 - 30; });
  updateParts(dt);
  const ease = 1 - Math.exp(-dt * cam.speed);
  cam.look.lerp(cam.wantLook, ease); cam.pos.lerp(cam.wantPos, ease);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  // the sun and its shadow follow the action
  sun.target.position.copy(cam.look); sun.position.copy(cam.look).add(V3(-7, 16, 9));
  sunSprite.position.set(cam.look.x - 40, 38, -90); sunDisc.position.copy(sunSprite.position);
  renderer.render(scene, camera);
  if (!TEST && !lowQ) { qT += dt; qN++; if (qN === 120 && qT / qN > 1 / 35) { lowQ = true; renderer.setPixelRatio(1); resize(); } }
}
requestAnimationFrame(loop);

if (TEST) window.__bike = {
  get mode() { return mode; }, get x() { return joey.x; }, get targets() { return targets.map(t => t.id); },
  tap(id) { const t = targets.find(t => t.id === id); if (t) tapTarget(t); return !!t; },
  hold(b) { held = b; }, play() { $('#play').click(); }, snap: snapCam,
};
