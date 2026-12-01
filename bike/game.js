// Joey's Bike Rides: Joey the T-Rex and Rosy the unicorn ride their bikes. Helmets first, every time.
// Course 1, to school through Pinkytown: a kitty in a tree, ice cream, and picking up Joey's friend Wazzy.
// Course 2, through the magical park to the unicorn ranch: up and down hills, a waterfall, lots of unicorns.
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
  { k: 'intro', t: "Good morning, Joey! It's time to ride to school, with Rosy!", m: 'happy' },
  { k: 'intro2', t: "Good morning, Joey! Today, Joey, Rosy and Wazzy are riding through the magical park, all the way to the unicorn ranch!", m: 'happy' },
  { k: 'helmetJoey', t: 'But wait! Joey, you need to wear your helmet! Which helmet do you want?', m: 'question' },
  { k: 'helmetOn', t: 'Click! Helmet on. Safe and snug!', m: 'happy' },
  { k: 'helmetUni', t: 'Rosy needs a helmet too! Which one for Rosy?', m: 'question' },
  { k: 'wazzyHelmet', t: 'And Wazzy is wearing his helmet too. Good job, Wazzy!', m: 'happy' },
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
  { k: 'iceUni', t: 'And a rainbow one for Rosy!', m: 'happy' },
  { k: 'iceLick', t: 'Yummy! Tap the ice cream, to take a lick!', m: 'happy' },
  { k: 'iceDone', t: 'All gone! That was delicious!', m: 'celebrate' },
  { k: 'friend', t: "This is where Joey's friend Wazzy lives! Knock on the door!", m: 'happy' },
  { k: 'doorHint', t: 'Tap the door, knock knock!', m: 'gentle' },
  { k: 'friendHi', t: "Hi, Wazzy! Let's ride to school together!", m: 'excited' },
  { k: 'friendHelmet', t: 'Wazzy is putting on his helmet too. Good job, Wazzy!', m: 'happy' },
  { k: 'wait', t: "Now let's wait for Wazzy, to get on his bike.", m: 'gentle' },
  { k: 'ready', t: "Everybody's ready! Let's go!", m: 'excited' },
  { k: 'school', t: "Look! There's the school!", m: 'excited' },
  { k: 'yay', t: 'Hooray! Joey made it to school! Great job!', m: 'celebrate' },
  { k: 'hillUp', t: 'Up, up, up the big hill! Keep pedaling!', m: 'excited' },
  { k: 'hillDown', t: 'Wheee! Down the hill we go!', m: 'celebrate' },
  { k: 'falls', t: 'Look! A big waterfall! Tap the water!', m: 'excited' },
  { k: 'fallsHint', t: 'Tap the waterfall!', m: 'gentle' },
  { k: 'rainbow', t: 'Splash! A rainbow! How magical!', m: 'celebrate' },
  { k: 'ranch', t: 'We made it to the unicorn ranch! So many unicorns! Tap the unicorns, to say hello!', m: 'excited' },
  { k: 'ranchHint', t: 'Tap a unicorn, to say hello!', m: 'gentle' },
  { k: 'ranchYay', t: 'Hooray! The unicorns are so happy to see Rosy! Great job, Joey!', m: 'celebrate' },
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
const HAZE = 0xdcf1ff;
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

// the sky: a dome that follows the camera, light blue at the horizon (matching the haze), deeper blue above
const skyDome = (() => {
  const geo = new THREE.SphereGeometry(330, 32, 20), pos = geo.attributes.position, cols = [], lo = new THREE.Color(0xd6eeff), hi = new THREE.Color(0x3f9fe8), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const k = clamp(pos.getY(i) / 330 * 2.6, 0, 1); c.lerpColors(lo, hi, Math.pow(k, .6)); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  m.renderOrder = -10; scene.add(m); return m;
})();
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
function instanced(geo, mat, list, shadow = true, parent = scene) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[6] || 0, 0); o.scale.set(p[3], p[4], p[5]); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); if (p[7] !== undefined) im.setColorAt(i, new THREE.Color(p[7]));
  });
  im.castShadow = shadow; im.receiveShadow = true; parent.add(im); return im;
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
  neigh: (p = 1) => { for (let i = 0; i < 8; i++) tone({ f: (760 + (i % 2) * 150 - i * 40) * p, at: now() + i * .055, d: .09, v: .05, type: 'sawtooth', a: .01 }); noise({ at: now() + .5, d: .25, v: .2, f1: 500, f2: 250, q: .8 }); },
  splash: () => { noise({ d: .7, v: .35, f1: 1800, f2: 400, q: .7 }); for (let i = 0; i < 5; i++) tone({ f: rand(900, 1700), f2: rand(400, 700), at: now() + .1 + i * .06, d: .12, v: .04 }); },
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

// ───────────────────────── the town (first course) ─────────────────────────
const preTown = new Set(scene.children);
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
// Wazzy's house, with a door that opens
const friendHouse = house(FRIEND_X - 2, -9, { color: 0xe7dcff, roof: 0x5a3f9a, w: 5, gableFront: true, porch: true, twoStory: false, shutter: 0xffcf3f, flag: false, name: 'WAZZY', noDoor: true });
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

{ // water tower "PINKYTOWN" on a hill, a red barn, a white church
  const g = new THREE.Group(); g.position.set(60, 0, -34); scene.add(g);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tube(V3(a * 1.6, 0, b * 1.6), V3(a * .9, 6, b * .9), .12, M(0x9aa7b5, { metalness: .4 }), g);
  mesh(G.cyl, M(0xe9eef3, { metalness: .3, roughness: .5 }), 0, 7.4, 0, g, 2.6, 3, 2.6);
  mesh(G.cone, M(0xd94c43), 0, 9.5, 0, g, 2.8, 1.3, 2.8);
  const lbl = mesh(new THREE.CylinderGeometry(2.62, 2.62, 1.1, 40, 1, true, -Math.PI * .45, Math.PI * .9), new THREE.MeshStandardMaterial({ map: signTex('PINKYTOWN', '#e9eef3', '#e2407f', 1024, 160, 120, '#e9eef3'), transparent: true }), 0, 7.5, 0, g);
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

// everything built above goes in one group, shown only on the school course
const townG = new THREE.Group();
scene.children.filter(c => !preTown.has(c)).forEach(c => townG.add(c));
scene.add(townG, sunSprite, sunDisc); clouds.forEach(c => scene.add(c));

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

// ───────────────────────── the magical park and the unicorn ranch (second course) ─────────────────────────
const FALLS_X = 70, RANCH_X = 170;
const bumpF = (x, c, w) => { const d = (x - c) / w; return Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; };
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// the height of the park path: two little bumps, one big hill, one more bump; the bridge arches over the stream
const pathH = x => .7 * bumpF(x, 22, 9) + .9 * bumpF(x, 42, 9) + 4.2 * bumpF(x, 110, 24) + .7 * bumpF(x, 147, 8);
const bridgeH = x => .4 * bumpF(x, FALLS_X, 2.1);
const parkY = x => pathH(x) + bridgeH(x);
const PADDOCK = { x0: RANCH_X - 5, x1: RANCH_X + 23, z0: -17.5, z1: -6.2 };
function parkH(x, z) {
  let h = pathH(x) * Math.exp(-(Math.max(0, Math.abs(z) - 3) ** 2) / 30);
  if (z < 0) h += sstep(9, 30, -z) * (3 + 2 * Math.sin(x * .07) + 1.2 * Math.sin(x * .19 + 2)) + sstep(4, 9, -z) * .35 * Math.sin(x * .3) * Math.sin(z * .5);
  if (x > PADDOCK.x0 - 3 && x < PADDOCK.x1 + 3 && z > PADDOCK.z0 - 2) h *= .15; // the paddock is flat
  const pd = Math.hypot(x - FALLS_X, z + 8.3); // the pond, and the stream under the bridge
  const carve = Math.max(sstep(3.9, 3.0, pd), z > -8.5 ? sstep(1.8, 1.15, Math.abs(x - FALLS_X)) : 0);
  return lerp(h, -.6, carve);
}
const fallTex = canvasTex(64, 256, (g, w, h) => {
  g.fillStyle = 'rgba(200,240,255,.75)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${rand(.4, .95)})`; g.fillRect(rand(0, w), rand(0, h), rand(1.5, 4), rand(20, 70)); }
});
fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
const streamTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#62c3f5'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${rand(.25, .6)})`; g.lineWidth = rand(1, 3); g.beginPath(); const x = rand(0, w), y = rand(0, h); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + 8, x, y + 18); g.stroke(); }
});
streamTex.wrapS = streamTex.wrapT = THREE.RepeatWrapping;
const RAINBOW = [0xff5a6e, 0xffa24a, 0xffe14d, 0x6fd66f, 0x5ab8ff, 0xa97bff];
const MANES = [[0xff8fc7, 0xb98cff, 0x7ad7ff], [0xff6b8b, 0xffb347, 0xffe066], [0x9b7bff, 0x7ad7ff, 0x7fd67f], [0xffb3e0, 0xffffff, 0xff8fc7], [0x7fd67f, 0xffe066, 0x6ec6ff]];

// a unicorn on four legs (the ranch unicorns; Rosy rides a bike)
function makeHorse(coat, mane, s = 1) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.scale.setScalar(s);
  const cm = M(coat, { roughness: .55 }), hoof = M(0xffd54f, { metalness: .4, roughness: .35 });
  mesh(G.sph, cm, 0, 1.05, 0, body, .62, .38, .33);
  tube(V3(.42, 1.12, 0), V3(.68, 1.62, 0), .17, cm, body);
  const head = new THREE.Group(); head.position.set(.76, 1.7, 0); body.add(head);
  mesh(G.sph, cm, 0, 0, 0, head, .24, .2, .18);
  mesh(G.sph, cm, .2, -.08, 0, head, .18, .13, .14);
  mesh(G.sph, M(0xffc6dc, { roughness: .6 }), .32, -.1, 0, head, .08, .09, .11);
  for (const sd of [1, -1]) {
    eye(head, .04, .05, sd * .15, .065, true);
    const e = mesh(G.cone, cm, -.07, .2, sd * .09, head, .05, .15, .04); e.rotation.x = sd * -.25;
  }
  const horn = mesh(G.cone, M(0xffd54f, { metalness: .5, roughness: .25, emissive: 0xffb300, emissiveIntensity: .2 }), .08, .32, 0, head, .05, .42, .05); horn.rotation.z = -.5;
  for (let i = 0; i < 7; i++) { const k = i / 6; mesh(G.sph, M(mane[i % mane.length], { roughness: .6 }), lerp(.58, .26, k) - .04, lerp(1.86, 1.22, k), 0, body, .12, .12, .1); }
  mesh(G.sph, M(mane[0], { roughness: .6 }), .02, .16, 0, head, .1);
  const tail = new THREE.Group(); tail.position.set(-.6, 1.15, 0); body.add(tail);
  [[-.05, 0, .12], [-.2, -.12, .12], [-.3, -.28, .11], [-.35, -.44, .1], [-.36, -.58, .08]].forEach(([x, y, r], i) => mesh(G.sph, M(mane[i % mane.length], { roughness: .6 }), x, y, 0, tail, r));
  const legs = [[.36, .17], [.36, -.17], [-.36, .17], [-.36, -.17]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, .95, z); body.add(p);
    mesh(G.cyl, cm, 0, -.42, 0, p, .075, .84, .075); mesh(G.cyl, hoof, 0, -.87, 0, p, .09, .1, .09);
    return p;
  });
  g.userData = { body, head, legs, tail };
  return g;
}
function makeFish() {
  const g = new THREE.Group(), m = M(0xff8fb1, { roughness: .4 });
  mesh(G.sph, m, 0, 0, 0, g, .22, .12, .08);
  const t = mesh(G.cone, m, -.26, 0, 0, g, .1, .16, .03); t.rotation.z = Math.PI / 2;
  for (const sd of [1, -1]) mesh(G.sph, M(0x111111), .12, .03, sd * .07, g, .025);
  return g;
}

let parkG = null, park = null;
function buildPark() {
  if (parkG) return;
  const P = parkG = new THREE.Group(); scene.add(P);
  const W0 = X0, W1 = X1, Z1 = 30, T0 = -110, T1 = 300, TZ0 = -110;
  // the ground, out to the horizon: rolling hills, carved for the pond and the stream
  const geo = new THREE.PlaneGeometry(T1 - T0, Z1 - TZ0, T1 - T0, (Z1 - TZ0) / 2); geo.rotateX(-Math.PI / 2); geo.translate((T0 + T1) / 2, 0, (TZ0 + Z1) / 2);
  const pos = geo.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = parkH(x, z); pos.setY(i, h);
    const n = Math.sin(x * .37 + z * .21) * .5 + Math.sin(x * .11 - z * .43) * .5;
    if (h < -.3) c.set(0x8fd0e8); else c.setHSL(.27 + n * .03, .58, .55 + n * .05 + Math.min(h, 6) * .008);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const ground = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 0, 0, 0, P); ground.castShadow = false;
  // the path, a soft pink ribbon over the hills (the bridge takes over at the stream)
  const pv = [], pi = [];
  for (let x = W0; x <= W1; x++) { const y = pathH(x) + .04; pv.push(x, y, -2.3, x, y, 2.3); }
  for (let i = 0; i < W1 - W0; i++) { const x = W0 + i; if (Math.abs(x + .5 - FALLS_X) < 2.2) continue; const a = i * 2; pi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); pgeo.setIndex(pi); pgeo.computeVertexNormals();
  mesh(pgeo, M(0xf7d5cf, { roughness: .95 }), 0, 0, 0, P).castShadow = false;
  const pebbles = [];
  for (let x = W0; x < W1; x += .55) for (const sd of [-1, 1]) if (Math.abs(x - FALLS_X) > 2.4) pebbles.push([x, pathH(x) + .05, sd * 2.35, .09, .06, .09, 0, [0xffffff, 0xffd6e8, 0xe8dcff][Math.random() * 3 | 0]]);
  instanced(G.sphLo, M(0xffffff, { roughness: .6 }), pebbles, false, P);

  // pond, stream and waterfall
  const water = new THREE.MeshStandardMaterial({ color: 0x7fd3ff, map: streamTex, roughness: .1, metalness: .1, emissive: 0x2a8fc0, emissiveIntensity: .15 });
  const pond = mesh(new THREE.CircleGeometry(3.7, 40), water, FALLS_X, -.18, -8.3, P); pond.rotation.x = -Math.PI / 2; pond.castShadow = false;
  const stream = mesh(new THREE.PlaneGeometry(2.6, Z1 + 6), water.clone(), FALLS_X, -.2, (Z1 - 6) / 2, P); stream.rotation.x = -Math.PI / 2; stream.castShadow = false;
  stream.material.map = streamTex.clone(); stream.material.map.repeat.set(1, 12); stream.material.map.needsUpdate = true;
  const rock = M(0xb9a8dc, { roughness: .9 }), top = M(0x8fdc7a, { roughness: .9 });
  mesh(G.rbox, rock, FALLS_X, 3.6, -14.3, P, 11, 7.8, 5.6); mesh(G.rbox, top, FALLS_X, 7.55, -14.3, P, 11.4, .5, 5.9);
  mesh(G.rbox, rock, FALLS_X - 7.2, 2.2, -13.6, P, 5.4, 5, 5); mesh(G.rbox, top, FALLS_X - 7.2, 4.75, -13.6, P, 5.7, .45, 5.3);
  mesh(G.rbox, rock, FALLS_X + 7.4, 2.8, -13.8, P, 5.6, 6, 5); mesh(G.rbox, top, FALLS_X + 7.4, 5.85, -13.8, P, 5.9, .45, 5.3);
  for (let i = 0; i < 9; i++) mesh(G.sphLo, rock, FALLS_X + rand(-5.5, 5.5), rand(0, .4), rand(-12, -11.3), P, rand(.5, 1), rand(.4, .8), rand(.5, .8));
  const fallMat = new THREE.MeshBasicMaterial({ map: fallTex, transparent: true, depthWrite: false, color: 0xeefaff });
  const fall = mesh(new THREE.PlaneGeometry(3, 7.6), fallMat, FALLS_X, 3.7, -11.42, P); fall.castShadow = false;
  const fallTex2 = fallTex.clone(); fallTex2.needsUpdate = true; fallTex2.repeat.set(1.3, .8);
  const fall2 = mesh(new THREE.PlaneGeometry(3.5, 7.6), new THREE.MeshBasicMaterial({ map: fallTex2, transparent: true, depthWrite: false, opacity: .55 }), FALLS_X, 3.7, -11.3, P); fall2.castShadow = false;
  const foam = []; for (let i = 0; i < 6; i++) foam.push(mesh(G.sphLo, M(0xffffff, { roughness: .4 }), FALLS_X - 1.5 + i * .6, -.05, -10.9 + rand(-.2, .3), P, .45));
  const fish = makeFish(); fish.visible = false; P.add(fish);
  const rainbow = new THREE.Group(); rainbow.position.set(FALLS_X, -.3, -10.6); P.add(rainbow);
  RAINBOW.forEach((col, i) => { const r = mesh(new THREE.TorusGeometry(4.6 - i * .26, .13, 8, 60, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0 }), 0, 0, 0, rainbow); r.castShadow = false; });
  // the little bridge
  const wood = [M(0xd29a66, { roughness: .8 }), M(0xc08552, { roughness: .8 })], rail = M(0xffffff, { roughness: .5 });
  for (let i = 0; i < 12; i++) {
    const x = FALLS_X - 2.05 + i * .37, y = bridgeH(x), sl = (bridgeH(x + .05) - bridgeH(x - .05)) / .1;
    const pl = mesh(G.box, wood[i % 2], x, y - .05, 0, P, .36, .1, 5.2); pl.rotation.z = Math.atan(sl);
  }
  for (const sd of [-1, 1]) {
    const tops = [];
    for (let i = 0; i < 5; i++) { const x = FALLS_X - 1.9 + i * .95, y = bridgeH(x); mesh(G.box, rail, x, y + .3, sd * 2.5, P, .1, .62, .1); tops.push(V3(x, y + .62, sd * 2.5)); }
    for (let i = 0; i < 4; i++) tube(tops[i], tops[i + 1], .05, M(0xff8fc7, { roughness: .5 }), P);
  }

  // magical trees, giant mushrooms and flowers
  const canopies = [0xffb7d5, 0xd0b3ff, 0x9fe3c8, 0xffd59e, 0x7fcf6e, 0xb6e88a, 0xff9ec4];
  function puffTree(x, z, s, y = parkH(x, z) - .1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); P.add(g);
    mesh(G.cyl8, M(0x9b6b4f), 0, .8, 0, g, .17, 1.6, .17);
    const cm = M(canopies[Math.random() * canopies.length | 0], { roughness: .7 });
    mesh(G.sph, cm, 0, 2.2, 0, g, 1.1, .95, 1.1); mesh(G.sph, cm, .6, 1.95, .3, g, .7); mesh(G.sph, cm, -.55, 2, -.2, g, .75); mesh(G.sph, cm, .1, 2.75, .1, g, .65);
    if (Math.random() < .5) for (let i = 0; i < 5; i++) mesh(G.sph, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .2 }), rand(-.9, .9), rand(1.7, 2.9), rand(.5, 1), g, .08);
  }
  function mushroom(x, z, s) {
    const g = new THREE.Group(); g.position.set(x, parkH(x, z), z); g.scale.setScalar(s); P.add(g);
    mesh(G.cyl, M(0xfff6e8), 0, .4, 0, g, .14, .8, .14);
    mesh(new THREE.SphereGeometry(.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M([0xff5d7a, 0xb98cff, 0xff9ec4][Math.random() * 3 | 0], { roughness: .5 }), 0, .75, 0, g, 1, .75, 1);
    for (let i = 0; i < 5; i++) { const a = i * 1.26, e = .7; mesh(G.sph, M(0xffffff), Math.cos(a) * Math.sin(e) * .5, .75 + Math.cos(e) * .37, Math.sin(a) * Math.sin(e) * .5, g, .07); }
  }
  function bigFlower(x, z, s) {
    const g = new THREE.Group(); g.position.set(x, parkH(x, z), z); g.scale.setScalar(s); P.add(g);
    mesh(G.cyl8, M(0x5cb85c), 0, .6, 0, g, .04, 1.2, .04);
    const head = new THREE.Group(); head.position.y = 1.2; head.rotation.x = .5; g.add(head);
    const pc = M([0xff8fc7, 0xffe066, 0xb98cff, 0x7ad7ff, 0xffffff][Math.random() * 5 | 0], { roughness: .6 });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; mesh(G.sph, pc, Math.cos(a) * .17, 0, Math.sin(a) * .17, head, .12, .04, .12); }
    mesh(G.sph, M(0xffb02e), 0, .03, 0, head, .08, .05, .08);
  }
  const busy = (x, z) => (Math.abs(x - FALLS_X) < 10 && z > -19) || (x > PADDOCK.x0 - 4 && x < PADDOCK.x1 + 6 && z > -27) || (Math.abs(x - 3) < 3 && z > -6);
  for (let x = W0; x < W1; x += rand(2.5, 5)) { const z = rand(-24, -6); if (!busy(x, z)) puffTree(x, z, rand(.9, 1.4)); }
  for (let x = W0; x < W1; x += rand(5, 9)) { const z = rand(-5.2, -3.4); if (!busy(x, z)) (Math.random() < .5 ? mushroom : bigFlower)(x, z, rand(.9, 1.5)); }
  for (let x = W0; x < W1; x += rand(6, 10)) { const z = rand(4.5, 7); if (Math.abs(x - FALLS_X) > 3) mushroom(x, z, rand(.5, .8)); }
  for (const [x, z, y] of [[FALLS_X - 3.6, -14.8, 7.7], [FALLS_X + 3.4, -15.2, 7.7], [FALLS_X - 7.6, -14, 4.9], [FALLS_X + 8, -14.5, 6]]) puffTree(x, z, .9, y); // on the cliff tops
  const flw = [];
  for (let x = W0; x < W1; x += rand(.2, .5)) for (const z of [rand(-3.2, -2.6), rand(2.6, 3.4), ...(Math.random() < .35 ? [rand(3.8, 6)] : [])]) if (Math.abs(x - FALLS_X) > 2.6) flw.push([x, parkH(x, z) + .12, z, .09, .09, .09, 0, [0xff6b8b, 0xffd23f, 0xffffff, 0xb57bff, 0x6ec6ff, 0xff9ec4][Math.random() * 6 | 0]]);
  instanced(G.sph, M(0xffffff, { roughness: .6 }), flw, false, P);
  // far away: pastel mountains with snowy tops, and a rainbow in the sky
  for (let x = W0 - 40; x < W1 + 60; x += rand(26, 40)) {
    const r = rand(16, 24), h = rand(11, 17), z = rand(-100, -85), col = [0xc9b6f2, 0xf5b8d6, 0xa9d8f0][Math.random() * 3 | 0];
    mesh(G.cone, M(col, { roughness: 1 }), x, h / 2 - 2, z, P, r, h, r).castShadow = false;
    mesh(G.cone, M(0xffffff, { roughness: 1 }), x, h - 2 - h * .12, z, P, r * .25, h * .25, r * .25).castShadow = false;
  }
  const skyBow = new THREE.Group(); skyBow.position.set(RANCH_X + 8, -6, -105); P.add(skyBow);
  RAINBOW.forEach((col, i) => mesh(new THREE.TorusGeometry(55 - i * 1.6, .8, 6, 80, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .4, fog: false, depthWrite: false }), 0, 0, 0, skyBow).castShadow = false);
  // park sign at the start
  { const g = new THREE.Group(); g.position.set(3, 0, -3.6); P.add(g);
    for (const sd of [-1, 1]) mesh(G.cyl8, M(0xffffff), sd * 1.6, 1, 0, g, .1, 2, .1);
    mesh(G.rbox, M(0xff8fc7), 0, 2.05, 0, g, 3.8, 1, .14);
    mesh(new THREE.PlaneGeometry(3.5, .8), new THREE.MeshBasicMaterial({ map: signTex('PINKYTOWN PARK', '#ff8fc7', '#fff', 512, 120, 58) }), 0, 2.05, .075, g).castShadow = false;
    for (let i = 0; i < 3; i++) { const b = mesh(G.sph, M([0xff5d7a, 0xffe066, 0x7ad7ff][i], { roughness: .3 }), -1.6 + (i - 1) * .3, 3.1 + i * .15, 0, g, .28, .34, .28); tube(V3(-1.6, 2.1, 0), b.position, .01, M(0xffffff), g); }
  }

  // the unicorn ranch: a white paddock, a pink barn, hay, and lots of unicorns
  const posts = [], rails = [];
  const fenceLine = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2), ang = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); posts.push([x, parkH(x, z) + .6, z, .16, 1.2, .16]); }
    for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + .5) / n), z = lerp(z0, z1, (i + .5) / n), y = parkH(x, z); for (const ry of [.5, .95]) rails.push([x, y + ry, z, L / n + .1, .1, .06, ang]); }
  };
  const f = { x0: PADDOCK.x0 - .8, x1: PADDOCK.x1 + .8, z0: PADDOCK.z0 - .8, z1: PADDOCK.z1 + 1.6 };
  fenceLine(f.x0, f.z1, f.x1, f.z1); fenceLine(f.x0, f.z0, f.x1, f.z0); fenceLine(f.x0, f.z0, f.x0, f.z1); fenceLine(f.x1, f.z0, f.x1, f.z1);
  instanced(G.box, M(0xffffff, { roughness: .6 }), posts, true, P); instanced(G.box, M(0xffffff, { roughness: .6 }), rails, true, P);
  { const g = new THREE.Group(); g.position.set(RANCH_X - 4.6, 0, -3.5); P.add(g);
    for (const sd of [-1, 1]) mesh(G.cyl8, M(0x9b6b4f), sd * 1.7, 1.2, 0, g, .1, 2.4, .1);
    mesh(G.rbox, M(0xffffff), 0, 2.2, 0, g, 4, 1, .14);
    mesh(new THREE.PlaneGeometry(3.7, .8), new THREE.MeshBasicMaterial({ map: signTex('UNICORN RANCH', '#ffffff', '#e2407f', 512, 120, 60, '#ff8fc7') }), 0, 2.2, .075, g).castShadow = false;
    mesh(G.cone, M(0xffd54f, { metalness: .5, roughness: .3 }), 0, 3.05, 0, g, .12, .7, .12);
  }
  { const g = new THREE.Group(); g.position.set(RANCH_X + 19, 0, -24); P.add(g);
    const pink = M(0xff8fb8, { roughness: .8 }), white = M(0xffffff, { roughness: .6 });
    mesh(G.box, pink, 0, 2.6, 0, g, 9, 5.2, 7);
    const tri = new THREE.Shape(); tri.moveTo(-4.9, 0); tri.lineTo(-3.6, 2); tri.lineTo(0, 3.4); tri.lineTo(3.6, 2); tri.lineTo(4.9, 0); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 7.4, bevelEnabled: false }), M(0x9b7bd8, { roughness: .8 }), 0, 5.2, -3.7, g);
    mesh(G.box, white, 0, 1.6, 3.52, g, 3.4, 3.2, .06); mesh(G.box, pink, 0, 1.6, 3.56, g, 3, 2.9, .05);
    for (const sd of [-1, 1]) { const b = mesh(G.box, white, 0, 1.6, 3.6, g, 4.1, .16, .05); b.rotation.z = sd * .76; }
    mesh(G.box, white, 0, 4.3, 3.52, g, 1.4, 1.1, .06);
    const ht = mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: heartTex, transparent: true }), 0, 6.6, 3.72, g); ht.castShadow = false;
    for (let i = 0; i < 4; i++) { const h = mesh(G.cyl, M(0xf2cf63, { roughness: 1 }), -6.5 + (i % 2) * 1.3, .45 + (i > 1 ? .9 : 0), 4.5 - (i > 1 ? .3 : 0), g, .45, 1.1, .45); h.rotation.x = Math.PI / 2; }
  }
  mesh(G.box, M(0x9b6b4f), RANCH_X + 8, .3, -15.5, P, 2.4, .6, .8); mesh(G.box, M(0x7fd3ff, { roughness: .1 }), RANCH_X + 8, .58, -15.5, P, 2.2, .05, .6);
  const coats = [0xffffff, 0xffd6ea, 0xe3d4ff, 0xd2f5e6, 0xd8ecff, 0xffe6c9, 0xfff3b5, 0xffffff, 0xffd6ea];
  const herd = coats.map((col, i) => {
    const s = i === coats.length - 1 ? .75 : rand(1.15, 1.3); // the last one is a baby
    const g = makeHorse(col, MANES[i % MANES.length], s); P.add(g);
    const u = { g, s, x: 0, z: 0, tx: 0, tz: 0, ph: rand(0, 6), state: 'walk', t: 0, hop: 0, rear: 0, pitch: s < .7 ? 1.5 : rand(.85, 1.15), yaw: 0, greet: null };
    return u;
  });
  const pickSpot = u => { u.tx = rand(PADDOCK.x0 + 1, PADDOCK.x1 - 1); u.tz = rand(PADDOCK.z0 + 1, PADDOCK.z1 - .5); };
  park = {
    fall, fish, rainbow, foam, herd, stream, pond,
    reset() {
      herd.forEach(u => { u.x = rand(PADDOCK.x0 + 1, PADDOCK.x1 - 1); u.z = rand(PADDOCK.z0 + 1, PADDOCK.z1 - .5); pickSpot(u); u.greet = null; u.state = 'walk'; u.hop = u.rear = 0; });
      rainbow.children.forEach(r => r.material.opacity = 0); fish.visible = false;
    },
    update(t, dt) {
      fallTex.offset.y += dt * 1.1; fallTex2.offset.y += dt * .8; streamTex.offset.y -= dt * .15; stream.material.map.offset.y -= dt * .5;
      foam.forEach((m, i) => m.scale.setScalar(.4 + Math.sin(t * 6 + i * 1.7) * .1));
      herd.forEach(u => {
        if (u.greet) { u.tx = u.greet[0]; u.tz = u.greet[1]; }
        const dx = u.tx - u.x, dz = u.tz - u.z, d = Math.hypot(dx, dz);
        let v = 0, face = u.yaw;
        if (u.state === 'graze') { u.t -= dt; if (u.t <= 0) { u.state = 'walk'; pickSpot(u); } }
        else if (d > .25) { v = u.greet ? 2.6 : 1.1; const k = Math.min(d, v * dt) / d; u.x += dx * k; u.z += dz * k; u.yaw = face = Math.atan2(-dz, dx); }
        else if (u.greet) face = -Math.PI / 2; // at the fence: look at the riders
        else { u.state = 'graze'; u.t = rand(2, 5); }
        u.g.rotation.y = lerpAngle(u.g.rotation.y, face, Math.min(1, dt * 5));
        u.ph += dt * (v * 5.5 / u.s);
        const sw = Math.min(1, v) * .5, ud = u.g.userData;
        ud.legs.forEach((l, i) => l.rotation.z = Math.sin(u.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * sw);
        ud.body.position.y = Math.abs(Math.sin(u.ph)) * .06 * Math.min(1, v);
        ud.body.rotation.z = u.rear;
        ud.head.rotation.z = u.state === 'graze' ? -1.0 + Math.sin(t * 3 + u.ph) * .08 : Math.sin(t * 2 + u.ph) * .05;
        ud.tail.rotation.y = Math.sin(t * 3 + u.ph) * .25;
        u.g.position.set(u.x, parkH(u.x, u.z) + u.hop, u.z);
      });
    },
  };
  park.reset();
}
function lerpAngle(a, b, k) { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }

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
const track = $('#track');
let course = 'school', STOPS = [], END_X = SCHOOL_X, hill = {};
const ICONS = {
  cat: '<svg viewBox="0 0 40 40"><path d="M8 34V14l5-8 4 8h6l4-8 5 8v20z" fill="#f4a340"/><circle cx="15" cy="21" r="2.6" fill="#222"/><circle cx="25" cy="21" r="2.6" fill="#222"/><path d="M17 27q3 3 6 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  ice: '<svg viewBox="0 0 40 40"><path d="M12 18l8 20 8-20z" fill="#e8a95a"/><circle cx="20" cy="14" r="9" fill="#ffa3c4"/><circle cx="20" cy="5" r="3" fill="#d0312d"/></svg>',
  friend: '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="13" fill="#9a7ee0"/><path d="M6 16q14-16 28 0" fill="#ffcf3f"/><path d="M14 10l-2-8 6 6zM26 10l2-8-6 6z" fill="#fff"/><circle cx="15" cy="21" r="2.6" fill="#222"/><circle cx="25" cy="21" r="2.6" fill="#222"/><path d="M15 28q5 4 10 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  school: '<svg viewBox="0 0 40 40"><path d="M4 18h32v18H4z" fill="#c2342b"/><path d="M2 19L20 8l18 11z" fill="#5b5f6e"/><path d="M16 4h8v8h-8z" fill="#fff"/><path d="M17 26h6v10h-6z" fill="#fff"/></svg>',
  falls: '<svg viewBox="0 0 40 40"><path d="M5 5h30v9H5z" fill="#b9a8dc"/><path d="M14 13h12v19H14z" fill="#7fd3ff"/><path d="M17 15v15M23 15v15" stroke="#fff" stroke-width="2"/><ellipse cx="20" cy="33" rx="16" ry="5" fill="#62c3f5"/></svg>',
  ranch: '<svg viewBox="0 0 40 40"><path d="M27 4l-3 11" stroke="#ffc93c" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="20" cy="22" rx="12" ry="11" fill="#f4eaff"/><ellipse cx="29" cy="28" rx="7" ry="5.5" fill="#ffd0e2"/><path d="M10 14q-6 6-2 16q2-8 6-10z" fill="#ff8fc7"/><path d="M12 11q-2 6 2 9q2-5 5-6z" fill="#b98cff"/><circle cx="22" cy="20" r="2.4" fill="#222"/></svg>',
};
function setupTrack(stops, end) {
  STOPS = stops; END_X = end;
  track.querySelectorAll('.stop').forEach(e => e.remove());
  STOPS.forEach(s => { const d = document.createElement('div'); d.className = 'stop'; d.style.left = ((s.x - START_X) / (END_X - START_X) * 100) + '%'; d.innerHTML = ICONS[s.icon]; track.appendChild(d); s.el = d; });
}
const doneStop = icon => { const s = STOPS.find(s => s.icon === icon); if (s) s.el.classList.add('done'); };
// the ground under the riders, and its slope (the park has hills; the town is flat)
const groundY = x => course === 'ranch' ? parkY(x) : 0;
const slopeAt = x => (groundY(x + .3) - groundY(x - .3)) / .6;

function buildCast(c) {
  course = c;
  scene.remove(dyn); dyn = new THREE.Group(); scene.add(dyn);
  joey = makeRider('joey', 0xe23b3b); uni = makeRider('uni', 0xff7bc0); friend = makeRider('friend', 0x2f7fe0);
  joey.x = START_X; joey.z = .85; uni.x = START_X + UNI_DX; uni.z = -.85;
  catSaved = false; speed = 0; hill = {};
  townG.visible = c === 'school';
  if (c === 'school') {
    // Wazzy waits inside his house; his bike leans on the sidewalk
    friend.x = FRIEND_X - 3.6; friend.z = -2.75; friend.onBike = false; friend.body.visible = false; friendRiding = false;
    cat = makeCat(); cat.position.copy(CAT_SPOT); cat.rotation.y = -Math.PI / 2 + .3; dyn.add(cat);
    friendDoor.rotation.y = 0;
    setupTrack([{ x: CAT_X, icon: 'cat' }, { x: ICE_X, icon: 'ice' }, { x: FRIEND_X, icon: 'friend' }, { x: SCHOOL_X, icon: 'school' }], SCHOOL_X);
  } else {
    buildPark(); park.reset();
    // Wazzy rides along from the start, just behind
    friend.x = START_X - 2.4; friend.z = 0; friendRiding = true;
    setupTrack([{ x: FALLS_X, icon: 'falls' }, { x: RANCH_X, icon: 'ranch' }], RANCH_X);
  }
  if (parkG) parkG.visible = c === 'ranch';
}
function placeRider(r) {
  const onPath = r.onBike && Math.abs(r.z) < 2.5;
  r.root.position.set(r.x, onPath ? groundY(r.x) : 0, r.z);
  r.root.rotation.z = onPath ? Math.atan(slopeAt(r.x)) : 0;
}

// ride until Joey reaches x (he slows down by himself just before it)
function rideTo(x) { goalX = x; return new Promise(r => goalRes = r); }

onFrame((t, dt) => {
  if (!joey) return;
  const riding = mode === 'ride' && goalX !== null;
  // uphill is slow, downhill is fast
  let want = riding && held ? 4.3 * clamp(1 - slopeAt(joey.x) * 1.8, .45, 1.7) : 0;
  if (FAST && riding) want = 40;
  if (riding) {
    const left = goalX - joey.x;
    want = Math.min(want, Math.max(.4, left * 1.6));
    if (left <= .03) { joey.x = goalX; speed = 0; const r = goalRes; goalX = null; goalRes = null; r && r(); }
  }
  speed += (want - speed) * Math.min(1, dt * (want > speed ? 2.2 : 3.5));
  if (speed < .01 && !want) speed = 0;
  if (course === 'ranch' && riding) {
    if (!hill.up && joey.x > 90) { hill.up = true; say('hillUp'); }
    if (!hill.down && joey.x > 111) { hill.down = true; say('hillDown'); SFX.whee(); }
  }
  if (course === 'ranch' && park) park.update(t, dt);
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
  const k = clamp((joey.x - START_X) / (END_X - START_X), 0, 1);
  track.querySelector('.me').style.left = (k * 100) + '%'; track.querySelector('.fill').style.width = (k * 100) + '%';
  if (rideCam) frame(V3(joey.x + 1.6, 1.3 + groundY(joey.x + 1.6) * .85, -.4), 12.5, .24, 10.5);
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
  doneStop('cat');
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
  doneStop('ice');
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
  doneStop('friend');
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
  doneStop('school');
  frame(V3(SCHOOL_X + 3, 3.2, -5), 17, .16, 19);
  SFX.schoolBell();
  const swing = onFrame(t => school.bell.rotation.z = Math.sin(t * 9) * .45);
  await say('school');
  confetti(V3(SCHOOL_X + 1, 4, -1)); confetti(V3(SCHOOL_X + 6, 4, -2)); SFX.yay();
  const hop = onFrame(t => { joey.bounce = Math.abs(Math.sin(t * 6)) * .15; uni.bounce = Math.abs(Math.sin(t * 6 + 1)) * .15; friend.bounce = Math.abs(Math.sin(t * 6 + 2)) * .15; });
  await say('yay');
  setTimeout(() => offFrame(swing), 2500);
  await sleep(1500); offFrame(hop); joey.bounce = uni.bounce = friend.bounce = 0;
  showTitle();
}

// a helmet floats down onto Wazzy's head (he brought his own)
async function giveHelmet(r, design, line) {
  placeRider(r); poseRider(r, 0, 0); scene.updateMatrixWorld();
  const head = V3(); r.head.getWorldPosition(head);
  frame(V3(head.x + .6, head.y, r.z + .3), 6.5, .12, 6);
  const h = makeHelmet(design); wearHelmet(r, h);
  const to = V3(), toQ = new THREE.Quaternion(); h.getWorldPosition(to); h.getWorldQuaternion(toQ);
  scene.attach(h); const from = to.clone().add(V3(0, 1.6, 0)); h.position.copy(from);
  await sleep(500); SFX.pop();
  await tween(.8, k => { h.position.lerpVectors(from, to, k); }, E.out);
  wearHelmet(r, h); SFX.click(); burst(to.clone().add(V3(0, .3, 0)), { n: 14 }); SFX.sparkle();
  await tween(.4, k => r.bounce = Math.sin(k * Math.PI) * .12);
  await say(line);
}

async function fallsStop() {
  rideCam = false; doneStop('falls');
  frame(V3(FALLS_X + .8, 3, -5.2), 13.5, .1, 13.5);
  await say('falls');
  const ring = glowRing(park.fall, -2.8, 1.8);
  await waitTap([{ obj: park.fall, id: 'falls', r: 2.6 }], 'fallsHint');
  ring();
  // splash, a fish jumps, and a rainbow appears over the water
  SFX.splash();
  burst(V3(FALLS_X, .3, -10.4), { n: 30, tex: glowTex, colors: [0xffffff, 0xbfeaff, 0x7fd3ff], size: .35, up: 4, speed: 2.5, grav: -7 });
  const f = park.fish; f.visible = true;
  tween(1.1, k => { f.position.set(FALLS_X + lerp(1.4, -1.6, k), -.2 + Math.sin(k * Math.PI) * 2.4, -7.6); f.rotation.z = lerp(.9, -.9, k); }, E.lin).then(() => { f.visible = false; SFX.splash(); burst(V3(FALLS_X - 1.6, 0, -7.6), { n: 14, tex: glowTex, colors: [0xffffff, 0x7fd3ff], size: .25, up: 3, speed: 1.5, grav: -7 }); });
  await sleep(500); SFX.chime(); SFX.sparkle();
  await tween(1.4, k => park.rainbow.children.forEach((r, i) => r.material.opacity = clamp(k * 1.6 - i * .1, 0, .8)));
  burst(V3(FALLS_X, 4.3, -10.6), { n: 24, colors: [0xffe066, 0xffffff, 0xff9ec7, 0x9fe3ff], size: .4, up: 1.5, speed: 3 });
  await say('rainbow');
  await say('onward');
  rideCam = true;
}

async function ranchEnd() {
  rideCam = false; doneStop('ranch');
  frame(V3(RANCH_X + 4, 2, -5.5), 14.5, .2, 19);
  // the unicorns come running to the fence to meet Rosy
  park.herd.forEach((u, i) => { u.greet = [RANCH_X - 2.5 + i * 2.1 + rand(-.2, .2), PADDOCK.z1 - .3 - (i % 2) * 1.8]; u.state = 'walk'; });
  SFX.neigh(1); setTimeout(() => SFX.neigh(1.25), 400);
  await sleep(1200);
  await say('ranch');
  // tap the unicorns: each one hops up, neighs and sparkles
  let taps = 0, done;
  const finished = new Promise(r => done = r);
  let hintT = setTimeout(function hint() { say('ranchHint'); hintT = setTimeout(hint, 9000); }, 9000);
  park.herd.forEach((u, i) => addTarget(u.g, async () => {
    if (u.hop > 0) return;
    clearTimeout(hintT); hintT = setTimeout(function hint() { say('ranchHint'); hintT = setTimeout(hint, 9000); }, 9000);
    SFX.neigh(u.pitch);
    const p = u.g.position.clone(); p.y += 1.8 * u.s;
    burst(p, { n: 16, colors: [0xffe066, 0xffffff, 0xff9ec7, 0xb98cff], size: .3 });
    burst(p, { n: 6, tex: heartTex, colors: [0xffffff], size: .3, up: 2.5, speed: .8 });
    uni.bounce = 0; tween(.5, k => uni.bounce = Math.sin(k * Math.PI) * .14);
    await tween(.7, k => { u.hop = Math.sin(k * Math.PI) * .8 * u.s; u.rear = Math.sin(k * Math.PI) * .45; });
    u.hop = u.rear = 0;
    if (++taps === 5) done();
  }, 'u' + i, 1.2));
  await finished;
  clearTimeout(hintT); clearTargets();
  // everyone celebrates
  SFX.yay(); confetti(V3(RANCH_X + 2, 5, -4)); confetti(V3(RANCH_X + 10, 5, -8));
  park.herd.forEach((u, i) => setTimeout(() => { SFX.neigh(u.pitch); tween(.6, k => { u.hop = Math.sin(k * Math.PI) * .9 * u.s; }).then(() => u.hop = 0); }, i * 160));
  const hop = onFrame(t => { joey.bounce = Math.abs(Math.sin(t * 6)) * .15; uni.bounce = Math.abs(Math.sin(t * 6 + 1)) * .15; friend.bounce = Math.abs(Math.sin(t * 6 + 2)) * .15; });
  await say('ranchYay');
  await sleep(1500); offFrame(hop); joey.bounce = uni.bounce = friend.bounce = 0;
  showTitle();
}
function showTitle() { $('#pedal').style.display = 'none'; $('#bell').style.display = 'none'; track.style.display = 'none'; $('#title').classList.remove('hide'); mode = 'title'; }

async function run(c) {
  buildCast(c);
  rideCam = false;
  $('#pedal').style.display = 'none'; $('#bell').style.display = 'none'; track.style.display = 'none';
  mode = 'story';
  frame(V3(START_X + (c === 'ranch' ? 0 : .6), 1.6, 0), 9, .16, c === 'ranch' ? 10 : 8); snapCam();
  await say(c === 'ranch' ? 'intro2' : 'intro');
  // helmets first, every ride
  await chooseHelmet(joey, HELMETS.joey, 'helmetJoey', 'helmetOn');
  await chooseHelmet(uni, HELMETS.uni, 'helmetUni', 'uniOn');
  if (c === 'ranch') await giveHelmet(friend, HELMETS.friend, 'wazzyHelmet');
  rideCam = true; track.style.display = 'block';
  $('#pedal').style.display = 'flex'; $('#bell').style.display = 'flex';
  mode = 'ride'; say('go'); pedalBtn.classList.add('hint');
  const stops = c === 'ranch' ? [[FALLS_X, fallsStop], [RANCH_X, ranchEnd]] : [[CAT_X, catStop], [ICE_X, iceStop], [FRIEND_X, friendStop], [SCHOOL_X, schoolEnd]];
  for (const [x, fn] of stops) {
    mode = 'ride';
    await rideTo(x);
    mode = 'story'; held = false; pedalBtn.style.display = 'none';
    await fn();
    if (x !== stops[stops.length - 1][0]) { pedalBtn.style.display = 'flex'; mode = 'ride'; }
  }
}

document.querySelectorAll('.course').forEach(b => b.addEventListener('click', () => { if (mode !== 'title') return; audioOn(); $('#title').classList.add('hide'); run(b.dataset.c); }));

// ───────────────────────── frame loop ─────────────────────────
buildCast('school');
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
  skyDome.position.copy(camera.position);
  renderer.render(scene, camera);
  if (!TEST && !lowQ) { qT += dt; qN++; if (qN === 120 && qT / qN > 1 / 35) { lowQ = true; renderer.setPixelRatio(1); resize(); } }
}
requestAnimationFrame(loop);

if (TEST) window.__bike = {
  get mode() { return mode; }, get x() { return joey.x; }, get targets() { return targets.map(t => t.id); },
  tap(id) { const t = targets.find(t => t.id === id); if (t) tapTarget(t); return !!t; },
  hold(b) { held = b; }, play(c = 'school') { document.querySelector(`.course[data-c="${c}"]`).click(); }, snap: snapCam,
};
