// Joey's Bike Rides: what everything shares. Renderer, sky and light, the material and texture kit,
// sound and voice, tweens and particles.
import * as THREE from '../v2/three.module.min.js';
import { RoundedBoxGeometry } from '../v2/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from '../v2/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from '../v2/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../v2/addons/postprocessing/ShaderPass.js';
import { OutputPass } from '../v2/addons/postprocessing/OutputPass.js';
import { SMAAPass } from '../v2/addons/postprocessing/SMAAPass.js';
import { N8AOPass } from './vendor/N8AO.js';
export { THREE, RoundedBoxGeometry };

export const TEST = location.hash.includes('test');
export const FAST = TEST && !location.hash.includes('real');
export const $ = s => document.querySelector(s);
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const E = {
  io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  lin: t => t,
};
export const sleep = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 60) : ms));
export function lerpAngle(a, b, k) { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }

// ───────────────────────── renderer, scene, camera ─────────────────────────
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
export const HAZE = 0xcfe3ee;
scene.fog = new THREE.Fog(HAZE, 50, 170);
export const camera = new THREE.PerspectiveCamera(40, 1, .05, 600);
const resizers = [];
export const onResize = f => resizers.push(f);
function resize() {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) { const pr = renderer.getPixelRatio(); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
  resizers.forEach(f => f());
}
// ───────────────────────── the film look: ambient occlusion, a soft glow, a gentle grade, anti-aliasing ─────────────────────────
// soft contact shading where things meet (N8AO, ISC licence, bike/vendor), a little bloom on bright highlights,
// a warm grade with a vignette, then SMAA (hardware anti-aliasing does not work together with the AO pass)
let composer = null, aoPass = null, post = !location.hash.includes('nopost');
const GradeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() { vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.2126, .7152, .0722));
      c.rgb = mix(vec3(l), c.rgb, 1.08) * vec3(1.03, 1.0, .965);
      vec2 d = (vUv - .5) * vec2(1.0, .85); c.rgb *= mix(.8, 1.0, smoothstep(.78, .3, length(d)));
      gl_FragColor = c; }`,
};
function setupPost() {
  const w = innerWidth, h = innerHeight;
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
  aoPass = new N8AOPass(scene, camera, w, h);
  Object.assign(aoPass.configuration, { aoRadius: 1.1, distanceFalloff: 1.0, intensity: 2.4, halfRes: true, gammaCorrection: false, color: new THREE.Color(0x101820) });
  aoPass.setQualityMode('Medium');
  composer.addPass(aoPass);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), .16, .55, .95));
  composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()));
}
try { if (post) setupPost(); } catch (e) { console.warn('post-processing off:', e); post = false; composer = null; }
export function renderFrame() { if (post && composer) composer.render(); else renderer.render(scene, camera); }
// on a device that cannot keep up: no post-processing, lower resolution
resize();
export function lowQuality() { post = false; renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.canvas = c; return t;
}
// a normal map from a height drawing (white = high)
export function normalTex(w, h, draw, strength = 2) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), d = out.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}
export function repeat(t, x, y) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; }
const noise2 = (() => { // smooth value noise for textures
  const P = new Float32Array(512); for (let i = 0; i < 512; i++) P[i] = Math.random();
  const h = (x, y) => P[((x * 73 + y * 151) & 511)];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
})();
export const fbm = (x, y) => noise2(x, y) * .5 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .2;
function speckle(g, w, h, n, cols, r0, r1) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.random() * cols.length | 0]; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(r0, r1), 0, 7); g.fill(); } }
function mottle(g, w, h, n, col, a0, a1, r0, r1) {
  for (let i = 0; i < n; i++) { const x = rand(0, w), y = rand(0, h), r = rand(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col.replace('A', rand(a0, a1).toFixed(3))); gr.addColorStop(1, col.replace('A', '0')); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
}

// ───────────────────────── sky, sun, environment light ─────────────────────────
const SKY_TOP = new THREE.Color(0x3a8ad8), SKY_MID = new THREE.Color(0x8cc3ec), SKY_LOW = new THREE.Color(0xd8ebf3), GROUND = new THREE.Color(0x6f8f4e);
function skyGeo(R, withGround) {
  const geo = new THREE.SphereGeometry(R, 48, 24), pos = geo.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / R;
    if (y < 0) c.copy(withGround ? GROUND : SKY_LOW).lerp(SKY_LOW, withGround ? clamp(1 + y * 8, 0, 1) : 1);
    else if (y < .25) c.lerpColors(SKY_LOW, SKY_MID, Math.pow(y / .25, .8)); else c.lerpColors(SKY_MID, SKY_TOP, Math.pow((y - .25) / .75, .7));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return geo;
}
export const skyDome = new THREE.Mesh(skyGeo(500, false), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
skyDome.renderOrder = -10; scene.add(skyDome);
// image-based light: the same sky, a green ground and a warm sun, so paint and chrome reflect the day
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(skyGeo(10, true), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const s = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(18) })); s.position.set(-5, 6, 5); env.add(s);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .02).texture; pm.dispose();
}
export const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x7a8a55, .55); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xffe2b8, 3.0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
// a cool rim light from behind, so the characters' edges catch the light the way they do in animated films
export const rim = new THREE.DirectionalLight(0xcfe0ff, 1.3); scene.add(rim, rim.target);
export const SUN_DIR = V3(-.45, .75, .48).normalize();
export const glowTex = canvasTex(128, 128, g => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0c8, fog: false, depthWrite: false, toneMapped: false, opacity: .9 }));
sunGlow.scale.setScalar(90); scene.add(sunGlow);
// clouds: soft clusters with flat bottoms, drifting
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdfe8f5, emissiveIntensity: .35, envMapIntensity: .3 });
export const clouds = new THREE.Group(); scene.add(clouds);
const cloudGeo = new THREE.SphereGeometry(1, 16, 10);
for (let i = 0; i < 26; i++) {
  const c = new THREE.Group(), n = 5 + (Math.random() * 5 | 0), s = rand(2.5, 5);
  for (let j = 0; j < n; j++) { const m = new THREE.Mesh(cloudGeo, cloudMat); m.position.set((j - n / 2) * s * .5 + rand(-.5, .5), rand(0, s * .35), rand(-s * .3, s * .3)); m.scale.set(s * rand(.5, .8), s * rand(.35, .55), s * rand(.45, .7)); c.add(m); }
  const a = rand(0, Math.PI * 2), d = rand(140, 300); c.position.set(Math.cos(a) * d + 90, rand(45, 80), Math.sin(a) * d * .7 - 60); c.lookAt(90, c.position.y, 0);
  clouds.add(c);
}
bake(clouds); // one mesh for all of them
export function updateSky(dt) {
  skyDome.position.copy(camera.position); windT.value += dt;
  sunGlow.position.copy(camera.position).addScaledVector(SUN_DIR, 420);
  clouds.position.x = Math.sin(performance.now() / 60000) * 25;
}

// ───────────────────────── materials ─────────────────────────
const cache = {};
// plain surfaces of the world
export function M(color, o = {}) {
  const k = 'm' + color + JSON.stringify(o, (key, v) => v && v.isTexture ? v.uuid : v);
  return cache[k] ||= new THREE.MeshStandardMaterial({ color, roughness: .8, envMapIntensity: .55, ...o });
}
// soft character skin: a velvet sheen at the edges, a hint of gloss
export function skin(color, o = {}) {
  const k = 's' + color + JSON.stringify(o, (key, v) => v && v.isTexture ? v.uuid : v);
  return cache[k] ||= new THREE.MeshPhysicalMaterial({ color, roughness: .55, sheen: .7, sheenRoughness: .45, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .55),
    clearcoat: .12, clearcoatRoughness: .5, envMapIntensity: .55, ...o });
}
export const paint = (color, o = {}) => cache['p' + color] ||= new THREE.MeshPhysicalMaterial({ color, roughness: .32, metalness: .15, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1, ...o });
export const chrome = M(0xe6e9ee, { metalness: 1, roughness: .16, envMapIntensity: 1.2 });
export const rubber = M(0x24242a, { roughness: .92 });
export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 32, 22),
  sphLo: new THREE.IcosahedronGeometry(1, 2),
  blob: new THREE.IcosahedronGeometry(1, 3),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 24),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, .1),
};
// tiny parts (eyes, teeth, strands) need no shadow of their own: far fewer draw calls in the shadow pass
export function noTinyShadows(root, r = .07) {
  const s = V3(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.getWorldScale(s); if (o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < r) o.castShadow = false; });
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
const UP = V3(0, 1, 0), _v = V3();
export function tube(a, b, r, mat, parent, geo = G.cyl) { const m = mesh(geo, mat, 0, 0, 0, parent); m.userData.r = r; setTube(m, a, b); return m; }
export function setTube(m, a, b) {
  _v.subVectors(b, a); const L = _v.length() || 1e-4;
  m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, _v.normalize()); m.scale.set(m.userData.r, L, m.userData.r);
}
// a tapered tube along a curve (manes, tails, branches)
export function strand(curve, r0, r1, mat, parent, segs = 16, radial = 8) {
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial, false), pos = geo.attributes.position, p = V3(), c = V3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, r = lerp(r0, r1, t); curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, p.x, p.y, p.z); }
  }
  geo.computeVertexNormals();
  return mesh(geo, mat, 0, 0, 0, parent);
}
// instanced copies of one shape: [x, y, z, sx, sy, sz, rotY, color]
export function instanced(geo, mat, list, parent, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[6] || 0, 0); o.scale.set(p[3], p[4], p[5]); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); if (p[7] !== undefined) im.setColorAt(i, new THREE.Color(p[7]));
  });
  im.castShadow = shadow; im.receiveShadow = true; parent.add(im); return im;
}
// merge every still mesh of a group into one mesh per material: far fewer draw calls on a tablet
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), buckets = new Map(), gone = [];
  const kept = o => { for (let p = o; p && p !== group; p = p.parent) if (p.userData.keep) return true; return false; };
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || kept(o)) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (o.material.vertexColors && !g.attributes.color) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); }
    const key = o.material.uuid + (o.castShadow ? 'c' : 'n');
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, geos: [] });
    buckets.get(key).geos.push(g); gone.push(o);
  });
  gone.forEach(o => o.parent.remove(o));
  buckets.forEach(({ mat, cast, geos }) => {
    let n = 0; geos.forEach(g => n += g.attributes.position.count);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Cc = mat.vertexColors ? new Float32Array(n * 3) : null; let o = 0;
    geos.forEach(g => {
      const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3);
      if (Cc) Cc.set(g.attributes.color.array, o * 3);
      if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      o += c; g.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (Cc) geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = !!group.userData.cull; group.add(m);
  });
}

// bake in sections along the street, so the camera only draws the sections it can see; long things (road, ground) in one piece
export function bakeChunks(group, size = 36) {
  group.updateMatrixWorld(true);
  const chunks = new Map(), whole = new THREE.Group(), box = new THREE.Box3(), c = V3(), sz = V3();
  [...group.children].forEach(o => {
    if (o.isInstancedMesh || o.userData.keep) return;
    box.setFromObject(o); box.getSize(sz); box.getCenter(c);
    if (!isFinite(sz.x) || sz.x > size * 1.2) { whole.add(o); return; }
    const k = Math.floor(c.x / size); if (!chunks.has(k)) { const g = new THREE.Group(); g.userData.cull = true; chunks.set(k, g); }
    chunks.get(k).add(o);
  });
  group.add(whole); bake(whole);
  chunks.forEach(g => { group.add(g); bake(g); });
}

// ───────────────────────── textures drawn in code ─────────────────────────
export const TX = {};
TX.asphalt = repeat(canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5a5d63'; g.fillRect(0, 0, w, h);
  mottle(g, w, h, 60, 'rgba(40,42,48,A)', .05, .18, 30, 120); mottle(g, w, h, 40, 'rgba(120,118,112,A)', .04, .1, 30, 100);
  speckle(g, w, h, 9000, ['rgba(30,30,34,.5)', 'rgba(150,148,140,.45)', 'rgba(90,90,96,.5)'], .4, 1.4);
  g.strokeStyle = 'rgba(25,25,28,.5)'; g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) { let x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 12; j++) { x += rand(-14, 14); y += rand(4, 14); g.lineTo(x, y); } g.stroke(); }
}), 1, 1);
TX.asphaltN = repeat(normalTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['#a0a0a0', '#606060', '#b8b8b8'], .5, 1.6); }, 1.5), 1, 1);
TX.concrete = repeat(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c9c3b6'; g.fillRect(0, 0, w, h); mottle(g, w, h, 30, 'rgba(150,140,125,A)', .05, .15, 20, 80);
  speckle(g, w, h, 2500, ['rgba(120,115,105,.35)', 'rgba(230,225,215,.4)'], .4, 1.1);
  g.fillStyle = 'rgba(90,85,75,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
}), 1, 1);
TX.concreteN = repeat(normalTex(128, 128, (g, w, h) => { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); g.fillStyle = '#303030'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); speckle(g, w, h, 800, ['#a8a8a8', '#787878'], .5, 1); }, 2.5), 1, 1);
TX.grass = repeat(canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6f9a45'; g.fillRect(0, 0, w, h);
  mottle(g, w, h, 70, 'rgba(70,110,40,A)', .1, .3, 30, 110); mottle(g, w, h, 50, 'rgba(150,175,80,A)', .08, .22, 30, 90);
  for (let i = 0; i < 7000; i++) { const x = rand(0, w), y = rand(0, h); g.strokeStyle = Math.random() < .5 ? 'rgba(60,95,35,.45)' : 'rgba(150,185,90,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y - rand(3, 7)); g.stroke(); }
}), 1, 1);
TX.siding = canvasTex(256, 256, (g, w, h) => { // clapboard: white so a material color tints it
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.82, 'rgba(0,0,0,.05)'); gr.addColorStop(.9, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(255,255,255,.2)'); g.fillStyle = gr; g.fillRect(0, y, w, 32); }
  speckle(g, w, h, 600, ['rgba(0,0,0,.04)'], .5, 1.5);
});
TX.sidingN = normalTex(128, 128, (g, w, h) => { for (let y = 0; y < h; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#202020'); g.fillStyle = gr; g.fillRect(0, y, w, 16); } }, 3);
TX.shingle = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) { const x = c * 32 + (r % 2) * 16, y = r * 32, v = rand(.75, 1); g.fillStyle = `rgb(${v * 255},${v * 255},${v * 255})`; g.fillRect(x + 1, y + 1, 30, 30); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 28, 32, 4); }
});
TX.shingleN = normalTex(128, 128, (g, w, h) => { for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) { const x = c * 16 + (r % 2) * 8, y = r * 16, gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#404040'); gr.addColorStop(1, '#e0e0e0'); g.fillStyle = gr; g.fillRect(x + 1, y, 14, 16); } }, 2.5);
TX.bark = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6b4a33'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rand(0, w); g.strokeStyle = Math.random() < .5 ? 'rgba(40,26,16,.5)' : 'rgba(140,105,75,.35)'; g.lineWidth = rand(1, 4); g.beginPath(); g.moveTo(x, 0); let xx = x; for (let y = 0; y <= h; y += 16) { xx += rand(-3, 3); g.lineTo(xx, y); } g.stroke(); }
});
TX.barkN = normalTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { g.strokeStyle = Math.random() < .5 ? '#303030' : '#d0d0d0'; g.lineWidth = rand(1, 3); const x = rand(0, w); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rand(-6, 6), h); g.stroke(); } }, 2.5);
TX.leaf = canvasTex(256, 256, (g, w, h) => { // white-ish clumps; the canopy material tints it
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = rand(0, w), y = rand(0, h), v = rand(150, 255); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x, y, rand(3, 7), rand(2, 4), rand(0, 3), 0, 7); g.fill(); }
});
TX.leafN = normalTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); const x = rand(0, w), y = rand(0, h), s = rand(2, 5); const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } }, 3);
TX.wood = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const y = rand(0, h); g.strokeStyle = `rgba(80,50,30,${rand(.05, .2)})`; g.lineWidth = rand(.5, 2.5); g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .03 + i) * 3); g.stroke(); }
});
TX.rock = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h); mottle(g, w, h, 60, 'rgba(60,58,55,A)', .1, .3, 10, 60); mottle(g, w, h, 40, 'rgba(180,175,165,A)', .08, .2, 10, 50);
  speckle(g, w, h, 3000, ['rgba(40,40,40,.3)', 'rgba(210,205,195,.3)'], .4, 1.2);
  g.strokeStyle = 'rgba(40,38,35,.5)'; for (let i = 0; i < 14; i++) { let x = rand(0, w), y = rand(0, h); g.lineWidth = rand(1, 2.5); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += rand(-18, 18); y += rand(-18, 18); g.lineTo(x, y); } g.stroke(); }
});
TX.rockN = normalTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); mottle(g, w, h, 80, 'rgba(255,255,255,A)', .1, .4, 5, 30); mottle(g, w, h, 80, 'rgba(0,0,0,A)', .1, .4, 5, 30); }, 3);
TX.dirt = repeat(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#b69a72'; g.fillRect(0, 0, w, h); mottle(g, w, h, 50, 'rgba(120,95,65,A)', .08, .25, 15, 60); mottle(g, w, h, 30, 'rgba(210,190,150,A)', .08, .2, 15, 50);
  speckle(g, w, h, 4000, ['rgba(90,70,45,.45)', 'rgba(230,215,185,.45)', 'rgba(140,120,95,.5)'], .5, 1.8);
}), 1, 1);
TX.dirtN = repeat(normalTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['#c0c0c0', '#404040'], .5, 1.5); }, 2), 1, 1);
TX.skinN = normalTex(256, 256, (g, w, h) => { // little scales for the dinosaurs
  g.fillStyle = '#707070'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const x = rand(0, w), y = rand(0, h), s = rand(2.5, 5); const gr = g.createRadialGradient(x, y - s * .3, 0, x, y, s); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.7, '#909090'); gr.addColorStop(1, 'rgba(112,112,112,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
}, 1.4);
repeat(TX.skinN, 3, 3);
TX.brick = repeat(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d9cdb8'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) { const x = c * 32 + (r % 2) * 16, y = r * 16; g.fillStyle = `hsl(${rand(6, 14)},${rand(45, 58)}%,${rand(36, 46)}%)`; g.fillRect(x + 1.5, y + 1.5, 29, 13); }
  speckle(g, w, h, 1500, ['rgba(0,0,0,.12)', 'rgba(255,255,255,.08)'], .5, 1.2);
}), 4, 2);
TX.brickN = repeat(normalTex(128, 128, (g, w, h) => { g.fillStyle = '#202020'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0c0c0'; for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) g.fillRect(c * 16 + (r % 2) * 8 + 1, r * 8 + 1, 14, 6); }, 2), 4, 2);
TX.tire = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#26262b'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = '#18181c'; g.fillRect(x, 4, 4, h - 8); } });
TX.tireN = normalTex(256, 32, (g, w, h) => { g.fillStyle = '#c0c0c0'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = '#404040'; g.fillRect(x, 3, 4, h - 6); } }, 2);
export const starTex = canvasTex(128, 128, g => { starPath(g, 64, 68, 58, 26); g.fillStyle = '#fff'; g.fill(); });
export const heartTex = canvasTex(128, 128, g => { heartPath(g, 64, 66, 112); g.fillStyle = '#e8425f'; g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(42, 44, 12, 8, -.6, 0, 7); g.fill(); });
export function starPath(g, cx, cy, R, r = R * .45, n = 5) {
  g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath();
}
export function heartPath(g, cx, cy, s) {
  g.beginPath(); g.moveTo(cx, cy + s * .5);
  g.bezierCurveTo(cx - s * .15, cy + s * .32, cx - s * .55, cy + s * .1, cx - s * .55, cy - s * .18);
  g.bezierCurveTo(cx - s * .55, cy - s * .45, cx - s * .2, cy - s * .55, cx, cy - s * .3);
  g.bezierCurveTo(cx + s * .2, cy - s * .55, cx + s * .55, cy - s * .45, cx + s * .55, cy - s * .18);
  g.bezierCurveTo(cx + s * .55, cy + s * .1, cx + s * .15, cy + s * .32, cx, cy + s * .5);
}
// painted signs: a board color, a lettering color, a font
export function signTex(text, bg, fg, w = 512, h = 128, font = 72, o = {}) {
  return canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (o.wood) { for (let i = 0; i < 40; i++) { const y = rand(0, h); g.strokeStyle = `rgba(60,35,20,${rand(.08, .25)})`; g.lineWidth = rand(.5, 2); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rand(-6, 6), w * .6, y + rand(-6, 6), w, y); g.stroke(); } }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); }
    g.font = `${o.weight || 700} ${font}px ${o.family || 'Fredoka, "Arial Rounded MT Bold", Arial, sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.shadow) { g.fillStyle = o.shadow; g.fillText(text, w / 2 + 3, h / 2 + 6); }
    g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 3);
  });
}
// a grass tuft: three crossed blades cards with a cut-out texture
const bladeTex = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = rand(10, w - 10), top = rand(10, 60), lean = rand(-18, 18), wd = rand(3, 6); const gr = g.createLinearGradient(0, h, 0, top); gr.addColorStop(0, '#6a9a44'); gr.addColorStop(1, Math.random() < .5 ? '#b4d27a' : '#94bc5c'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - wd, h); g.quadraticCurveTo(x + lean * .3, (h + top) / 2, x + lean, top); g.quadraticCurveTo(x + lean * .3 + wd * .3, (h + top) / 2, x + wd, h); g.fill(); }
});
export const tuftGeo = (() => {
  const geos = [0, 1, 2].map(i => { const p = new THREE.PlaneGeometry(1, 1); p.translate(0, .5, 0); p.rotateY(i * Math.PI / 3); return p; });
  const P = [], N = [], U = [], I = []; let o = 0;
  geos.forEach(g => { const n = g.attributes.position.count; P.push(...g.attributes.position.array); U.push(...g.attributes.uv.array); for (let k = 0; k < n; k++) N.push(0, 1, 0); g.index.array.forEach(i => I.push(i + o)); o += n; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
  return geo;
})();
export const tuftMat = new THREE.MeshStandardMaterial({ map: bladeTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .4 });
// the grass sways in a soft breeze, each tuft a little out of step with its neighbours
const windT = { value: 0 };
tuftMat.onBeforeCompile = sh => {
  sh.uniforms.uWind = windT;
  sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float ph = instanceMatrix[3].x * .35 + instanceMatrix[3].z * .5;
    float sw = position.y * position.y * (.18 * sin(uWind * 1.7 + ph) + .06 * sin(uWind * 4.1 + ph * 2.0));
    transformed.x += sw; transformed.z += sw * .5;`);
};

// ───────────────────────── sound ─────────────────────────
let AC = null, master, musicGain, voiceGain, unlockEl = null;
function silentWavURL() {
  const n = 800, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
}
// called on taps: wake the audio, and make iPhones/iPads treat the page as media so the silent switch does not mute it
export function audioOn() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  try {
    if (!unlockEl) { unlockEl = new Audio(silentWavURL()); unlockEl.loop = true; unlockEl.setAttribute('playsinline', ''); unlockEl.volume = .01; }
    if (unlockEl.paused) { const p = unlockEl.play(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) {}
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
      musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
      voiceGain = AC.createGain(); voiceGain.gain.value = 1.05; voiceGain.connect(master);
      startMusic();
    }
    if (AC.state !== 'running') AC.resume();
    const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0);
  } catch (e) {}
}
const live = () => AC && AC.state === 'running';
export const now = () => AC ? AC.currentTime : 0;
export function tone({ f = 440, f2 = 0, type = 'sine', at = 0, d = .2, v = .2, a = .006, dest = master }) {
  if (!live()) return;
  const s = at || AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.connect(g).connect(dest); o.start(s); o.stop(s + d + .05);
}
export function noise({ at = 0, d = .4, v = .2, f1 = 400, f2 = 2400, q = 1.4 }) {
  if (!live()) return;
  const s = at || AC.currentTime, len = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f1, s); bp.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + d * .3); g.gain.linearRampToValueAtTime(0, s + d);
  src.connect(bp).connect(g).connect(master); src.start(s);
}
export const SFX = {
  bell: () => [0, .22].forEach(t => { tone({ f: 2093, at: now() + t, d: .9, v: .12, type: 'triangle' }); tone({ f: 5230, at: now() + t, d: .35, v: .03 }); tone({ f: 2793, at: now() + t, d: .6, v: .03 }); }),
  click: () => { noise({ d: .05, v: .3, f1: 3000, f2: 2000, q: 2 }); tone({ f: 1800, f2: 900, d: .06, v: .1, type: 'square' }); },
  pop: () => tone({ f: 380, f2: 1100, d: .1, v: .16, type: 'triangle' }),
  pick: () => tone({ f: 520, f2: 880, d: .12, v: .12, type: 'triangle' }),
  chime: () => [1318.5, 1568, 2093, 2637].forEach((f, i) => { tone({ f, at: now() + i * .075, d: .7, v: .06 }); tone({ f: f * 2, at: now() + i * .075, d: .25, v: .015 }); }),
  sparkle: () => [2093, 2637, 3136, 2637, 3520].forEach((f, i) => tone({ f, at: now() + i * .05, d: .3, v: .035 })),
  meow: () => { tone({ f: 620, f2: 1050, d: .16, v: .09, type: 'sawtooth', a: .03 }); tone({ f: 1050, f2: 520, at: now() + .15, d: .42, v: .08, type: 'sawtooth', a: .02 }); tone({ f: 1240, f2: 1040, at: now() + .15, d: .4, v: .04, type: 'triangle' }); },
  purr: () => { for (let i = 0; i < 10; i++) noise({ at: now() + i * .09, d: .07, v: .22, f1: 120, f2: 90, q: .8 }); },
  boing: () => tone({ f: 330, f2: 130, d: .38, v: .14, type: 'triangle' }),
  bump: () => { tone({ f: 140, f2: 70, d: .18, v: .3 }); noise({ d: .12, v: .12, f1: 500, f2: 200 }); },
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
  bigSplash: () => { tone({ f: 120, f2: 45, d: .45, v: .5 }); noise({ d: 1.1, v: .5, f1: 2600, f2: 300, q: .6 }); noise({ at: now() + .1, d: .8, v: .3, f1: 900, f2: 200, q: .8 });
    for (let i = 0; i < 12; i++) tone({ f: rand(500, 1500), f2: rand(250, 600), at: now() + .25 + i * rand(.04, .09), d: .1, v: .05 }); },
  giggle: () => [0, .08, .16, .24, .32].forEach((t, i) => tone({ f: 900 + i * 110, f2: 1400 + i * 90, at: now() + t, d: .07, v: .05, type: 'triangle' })),
  rub: () => noise({ d: .2, v: .18, f1: 1800, f2: 3200, q: .9 }),
  monkey: () => [0, .14, .28, .5, .62].forEach((t, i) => tone({ f: i < 3 ? 520 + i * 60 : 900, f2: i < 3 ? 760 + i * 60 : 1300, at: now() + t, d: .11, v: .07, type: 'triangle' })),
  tweet: () => [0, .09, .18].forEach(t => tone({ f: rand(2600, 3400), f2: rand(3600, 4200), at: now() + t, d: .06, v: .035 })),
  arrive: () => [784, 988, 1175].forEach((f, i) => tone({ f, at: now() + i * .09, d: .4, v: .07, type: 'triangle' })),
};
// a bouncy little tune (original), quiet under the voice
let musicOn = false, musicBase = .45;
function startMusic() {
  if (musicOn || !AC) return; musicOn = true;
  musicGain.gain.setTargetAtTime(musicBase, AC.currentTime, 1.5);
  const sc = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
  const mel = [3, 5, 6, 5, 3, -1, 4, 5, 4, 2, 0, -1, 1, 2, 3, 4, 5, 6, 7, 6, 5, -1, 3, 4, 2, 1, 0, -1, 3, -1, -1, -1];
  const bass = [130.81, 196, 174.61, 196, 130.81, 174.61, 196, 130.81], step = 60 / 112 / 2;
  let nextT = AC.currentTime + .1, i = 0;
  setInterval(() => {
    if (!live()) { nextT = AC.currentTime + .1; return; }
    while (nextT < AC.currentTime + .4) {
      const m = mel[i % 32];
      if (m >= 0) { tone({ f: sc[m], at: nextT, d: .32, v: .04, type: 'triangle', dest: musicGain }); tone({ f: sc[m] * 2, at: nextT, d: .08, v: .008, dest: musicGain }); }
      if (i % 4 === 0) tone({ f: bass[(i / 4 | 0) % 8], at: nextT, d: .35, v: .07, type: 'triangle', dest: musicGain });
      if (i % 4 === 2) tone({ f: bass[(i / 4 | 0) % 8] * 1.5, at: nextT, d: .2, v: .035, type: 'triangle', dest: musicGain });
      nextT += step; i++;
    }
  }, 100);
}
function duck(on) { if (musicGain && AC) musicGain.gain.setTargetAtTime(on ? .15 : musicBase, AC.currentTime, .15); }

// ───────────────────────── voice (Kokoro mp3s in voice/, the device voice as a fallback) ─────────────────────────
// say() never holds the game up for long: every line ends by a time limit, even if the audio never reports back
let LINE = {}, VMAP = null; const vbuf = {};
export const setLines = lines => { LINE = Object.fromEntries(lines.map(l => [l.k, l.t])); };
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
const est = k => 1200 + (LINE[k] || '').length * 75; // how long a line takes to say, roughly
export async function say(k) {
  if (FAST) { await sleep(30); return; }
  speaking++; duck(true);
  const buf = await Promise.race([loadVoice(k), new Promise(r => setTimeout(() => r(null), 2500))]);
  await new Promise(res => {
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    if (voiceSrc) { try { voiceSrc.stop(); } catch (e) {} voiceSrc = null; }
    if (buf && live()) {
      const s = AC.createBufferSource(); s.buffer = buf; s.connect(voiceGain); s.onended = fin; s.start(); voiceSrc = s;
      setTimeout(fin, buf.duration * 1000 + 600); return;
    }
    if ('speechSynthesis' in window && LINE[k]) {
      try {
        const u = new SpeechSynthesisUtterance(LINE[k]); u.rate = .95; u.pitch = 1.1; if (devVoice) u.voice = devVoice;
        u.onend = fin; u.onerror = fin; speechSynthesis.cancel(); speechSynthesis.speak(u);
      } catch (e) {}
    }
    setTimeout(fin, est(k));
  });
  if (--speaking === 0) duck(false);
}

// ───────────────────────── tweens, frame hooks, particles ─────────────────────────
export const clock = { t: 0 };
const tweens = [];
export function tween(dur, fn, ease = E.io) { return new Promise(res => tweens.push({ t0: clock.t, dur: FAST ? Math.min(dur, .08) : dur, fn, ease, res })); }
const hooks = [];
export const onFrame = fn => { hooks.push(fn); return fn; };
export const offFrame = fn => { const i = hooks.indexOf(fn); if (i >= 0) hooks.splice(i, 1); };
export function runFrame(dt) {
  clock.t += dt; const t = clock.t;
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i], k = clamp((t - w.t0) / w.dur, 0, 1); w.fn(w.ease(k)); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
  hooks.slice().forEach(f => f(t, dt));
  updateParts(dt); updateSky(dt);
}
const parts = [];
export function burst(pos, { n = 20, tex = glowTex, colors = [0xfff2c8, 0xffffff, 0xffd98a], speed = 2.4, life = 1.0, size = .2, up = 1.8, grav = -3 } = {}) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colors[i % colors.length], transparent: true, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(size); scene.add(s);
    const a = rand(0, Math.PI * 2), e = rand(-.3, 1);
    parts.push({ o: s, v: V3(Math.cos(a) * speed * rand(.4, 1), up * rand(.6, 1.3) + e, Math.sin(a) * speed * rand(.4, 1) * .6), life, t: 0, grav, size, spin: rand(-4, 4) });
  }
}
const confGeo = new THREE.PlaneGeometry(.12, .2);
export function confetti(pos, n = 70) {
  const cols = [0xe8425f, 0xffc93c, 0x3c8fe8, 0x4cb85c, 0xffffff, 0xff8a3c];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confGeo, new THREE.MeshStandardMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, transparent: true, roughness: .5 }));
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
