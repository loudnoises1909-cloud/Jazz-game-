// Joey's Bike Rides: the characters. Bikes, Joey the T-Rex, Rosy the unicorn, Wazzy the triceratops,
// helmets, the kitty, ice cream, the ranch unicorns.
import { THREE, V3, rand, clamp, lerp, sstep, canvasTex, normalTex, repeat, M, skin, paint, chrome, rubber, G, mesh, tube, setTube, strand, TX, starPath, heartPath, noTinyShadows, bake } from './core.js';

// merge several [geometry, matrix] pairs into one geometry (spokes and such: fewer draw calls)
function mergeGeos(list) {
  const P = [], N = [], U = [];
  list.forEach(([g0, m]) => { const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return geo;
}
const mat4 = (pos, quat, scale) => new THREE.Matrix4().compose(pos, quat || new THREE.Quaternion(), scale || V3(1, 1, 1));
// a sphere reshaped by a function, so a head is one smooth surface rather than balls stuck together
function sculpt(fn, ws = 64, hs = 48, colorFn) {
  const g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position, v = V3(), cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone(); fn(v); p.setXYZ(i, v.x, v.y, v.z); if (colorFn) { colorFn(n, c); cols.push(c.r, c.g, c.b); } }
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals(); return g;
}
// find a point on a mesh's surface by shooting a ray at it (local coordinates of the mesh's parent)
const _ray = new THREE.Raycaster();
function onSurface(m, x, y, side, push = 0) {
  m.updateMatrix(); m.matrixWorld.copy(m.matrix);
  _ray.set(V3(x, y, side * 3), V3(0, 0, -side)); const h = _ray.intersectObject(m, false)[0];
  if (!h) return { p: V3(x, y, 0), n: V3(0, 0, side) };
  const n = h.face.normal.clone().transformDirection(m.matrix).normalize();
  return { p: h.point.clone().addScaledVector(n, push), n };
}

// ───────────────────────── eyes ─────────────────────────
const irisCache = {};
function irisTex(col) { // polar: top of the canvas is the centre of the eye, bottom its rim
  return irisCache[col] ||= (() => { const t = canvasTex(256, 128, (g, w, h) => {
    const c = new THREE.Color(col), d = c.clone().multiplyScalar(.45), l = c.clone().lerp(new THREE.Color(0xffffff), .35);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#060406'); gr.addColorStop(.44, '#08060a'); gr.addColorStop(.5, '#' + d.getHexString()); gr.addColorStop(.66, '#' + l.getHexString());
    gr.addColorStop(.82, '#' + c.getHexString()); gr.addColorStop(.93, '#' + d.getHexString()); gr.addColorStop(1, '#0a0608');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { const x = rand(0, w), y0 = rand(.5, .6) * h, y1 = rand(.75, .95) * h; g.strokeStyle = Math.random() < .5 ? `rgba(255,255,255,${rand(.06, .2)})` : `rgba(0,0,0,${rand(.1, .3)})`; g.lineWidth = rand(.5, 1.5); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + rand(-3, 3), y1); g.stroke(); }
  }); t.wrapS = THREE.RepeatWrapping; return t; })();
}
const eyeWhite = new THREE.MeshPhysicalMaterial({ color: 0xf6f2ec, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .9 });
const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const lashMat = M(0x1d1418, { roughness: .5 });
// an eye looking along dir (in the parent's space), with an eyelid that blinks
function makeEye(parent, pos, dir, r, irisCol, lidMat, lashes = false) {
  const g = new THREE.Group(); g.position.copy(pos); g.quaternion.setFromUnitVectors(V3(0, 0, 1), dir.clone().normalize()); parent.add(g);
  mesh(new THREE.SphereGeometry(r, 32, 24), eyeWhite, 0, 0, 0, g).castShadow = false;
  const iris = mesh(new THREE.SphereGeometry(r * 1.008, 40, 16, 0, Math.PI * 2, 0, .66).rotateX(Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ map: irisTex(irisCol), roughness: .2, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8 }), 0, 0, 0, g);
  iris.castShadow = false;
  mesh(new THREE.SphereGeometry(r * .17, 12, 8), hlMat, r * .32, r * .36, r * .93, g).castShadow = false;
  mesh(new THREE.SphereGeometry(r * .08, 8, 6), hlMat, -r * .25, -r * .28, r * .95, g).castShadow = false;
  const lid = mesh(new THREE.SphereGeometry(r * 1.07, 32, 16, 0, Math.PI * 2, 0, 1.05), lidMat, 0, 0, 0, g); lid.castShadow = false; lid.rotation.x = -.5;
  const lash = mesh(new THREE.TorusGeometry(r * 1.07 * Math.sin(1.05), r * (lashes ? .07 : .04), 6, 32), lashMat, 0, r * 1.07 * Math.cos(1.05), 0, lid); lash.rotation.x = Math.PI / 2;
  if (lashes) for (let i = 0; i < 3; i++) { const l = mesh(G.cone, lashMat, 0, 0, 0, lid, r * .06, r * .45, r * .06); const a = -.5 + i * .5; l.position.set(Math.sin(a) * r * .92, r * .62, Math.cos(a) * r * .5 - r * .2); l.rotation.set(-.5, 0, -a * .8); }
  return { g, lid };
}
function blink(eyes, t, st) {
  st.next ??= t + rand(2, 4);
  let close = 0;
  if (t > st.next) { const k = (t - st.next) / .16; close = k < 1 ? Math.sin(k * Math.PI) : 0; if (k >= 1) st.next = t + rand(2.2, 5); }
  eyes.forEach(e => e.lid.rotation.x = -.5 + close * 2.05 + (st.squint || 0));
}

// ───────────────────────── a bike ─────────────────────────
// in bike space: x forward, y up, z to the rider's right
export const WR = .38, REAR = V3(-.62, WR, 0), FRONT = V3(.62, WR, 0), CRANK = V3(-.02, .36, 0), SEAT = V3(-.3, 1.0, 0), HEAD = V3(.46, .96, 0);
export const GRIP_Y = 1.42, GRIP_X = .36, GRIP_Z = .3, CRANK_R = .16, HIP = V3(-.3, 1.08, 0);
const wicker = repeat(canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#c89a62'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16 + y / 8) % 2 ? '#a87a46' : '#dcb27a'; g.beginPath(); g.ellipse(x + 8, y + 4, 8, 3.4, 0, 0, 7); g.fill(); } }), 6, 2);
const wickerN = repeat(normalTex(128, 64, (g, w, h) => { g.fillStyle = '#404040'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 16) { const gr = g.createRadialGradient(x + 8, y + 4, 0, x + 8, y + 4, 8); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#404040'); g.fillStyle = gr; g.beginPath(); g.ellipse(x + 8 + ((y / 8) % 2) * 8, y + 4, 8, 3.4, 0, 0, 7); g.fill(); } }, 2.5), 6, 2);
const tireMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, map: repeat(TX.tire, 6, 1), normalMap: repeat(TX.tireN, 6, 1), roughness: .9, envMapIntensity: .3 });
const spokeGeo = (() => {
  const list = []; for (let i = 0; i < 16; i++) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(i % 2 ? .06 : -.06, 0, i * Math.PI / 8)); list.push([new THREE.CylinderGeometry(.006, .006, WR - .08, 4).translate(0, (WR - .08) / 2, 0), mat4(V3(), q)]); }
  return mergeGeos(list);
})();
export function makeBike(color, o = {}) {
  const g = new THREE.Group(), pt = paint(color), seat = M(0x3a2a22, { roughness: .5 });
  const wheels = [];
  for (const p of [REAR, FRONT]) {
    const w = new THREE.Group(); w.position.copy(p); g.add(w);
    mesh(new THREE.TorusGeometry(WR - .05, .052, 12, 40), tireMat, 0, 0, 0, w);
    mesh(new THREE.TorusGeometry(WR - .1, .016, 6, 40), chrome, 0, 0, 0, w);
    mesh(spokeGeo, chrome, 0, 0, 0, w).castShadow = false;
    mesh(G.cyl, chrome, 0, 0, 0, w, .035, .16, .035).rotation.x = Math.PI / 2;
    wheels.push(w);
  }
  const tubes = [[REAR, CRANK], [CRANK, SEAT], [SEAT, HEAD], [CRANK, V3(.42, .78, 0)], [V3(.42, .78, 0), HEAD]];
  tubes.forEach(([a, b]) => tube(a, b, .034, pt, g));
  for (const s of [-1, 1]) { tube(V3(SEAT.x, SEAT.y - .05, s * .06), V3(REAR.x, REAR.y, s * .06), .02, pt, g); tube(V3(CRANK.x, CRANK.y, s * .06), V3(REAR.x, REAR.y, s * .06), .02, pt, g); tube(V3(HEAD.x, HEAD.y, s * .05), V3(FRONT.x, FRONT.y, s * .06), .024, pt, g); }
  // tall handlebars so short arms can reach, a bell, grips
  tube(HEAD, V3(GRIP_X + .04, GRIP_Y, 0), .026, chrome, g);
  tube(V3(GRIP_X, GRIP_Y, -GRIP_Z - .06), V3(GRIP_X, GRIP_Y, GRIP_Z + .06), .022, chrome, g);
  for (const s of [-1, 1]) tube(V3(GRIP_X, GRIP_Y, s * (GRIP_Z - .04)), V3(GRIP_X, GRIP_Y, s * (GRIP_Z + .1)), .04, rubber, g);
  const bell = new THREE.Group(); bell.position.set(GRIP_X + .02, GRIP_Y + .04, -.16); g.add(bell);
  mesh(new THREE.SphereGeometry(.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome, 0, 0, 0, bell);
  // fenders, seat, crank, chain guard, rear reflector
  for (const p of [REAR, FRONT]) { const f = mesh(new THREE.TorusGeometry(WR + .03, .045, 8, 24, Math.PI * .7), pt, p.x, p.y, 0, g, 1, 1, 1.5); f.rotation.z = p === REAR ? Math.PI * .3 : 0; }
  mesh(G.rbox, seat, SEAT.x - .02, SEAT.y + .04, 0, g, .34, .08, .2);
  mesh(G.cyl, chrome, SEAT.x, SEAT.y - .02, 0, g, .02, .08, .02);
  mesh(G.rbox, pt, (CRANK.x + REAR.x) / 2, .38, .1, g, .58, .12, .02);
  mesh(G.sph, M(0xd02020, { roughness: .2, emissive: 0x400000 }), REAR.x - .08, REAR.y + .42, 0, g, .03, .05, .05);
  const crank = new THREE.Group(); crank.position.copy(CRANK); g.add(crank);
  mesh(new THREE.TorusGeometry(.11, .02, 6, 24), chrome, 0, 0, .1, crank);
  const arms = [];
  for (const s of [1, -1]) {
    const a = new THREE.Group(); a.position.z = s * .12; crank.add(a);
    mesh(G.box, chrome, CRANK_R / 2, 0, 0, a, CRANK_R, .028, .02);
    mesh(G.rbox, rubber, CRANK_R, 0, s * .05, a, .1, .03, .1);
    arms.push(a);
  }
  let basket = null;
  if (o.basket) {
    basket = new THREE.Group(); basket.position.set(GRIP_X + .2, GRIP_Y - .3, 0); basket.userData.keep = true; g.add(basket);
    const wk = M(0xffffff, { map: wicker, normalMap: wickerN, roughness: .85 });
    mesh(new THREE.CylinderGeometry(.21, .16, .24, 24, 1, true), wk, 0, 0, 0, basket, 1, 1, 1.35).material.side = THREE.DoubleSide;
    mesh(new THREE.CircleGeometry(.16, 20), wk, 0, -.12, 0, basket, 1, 1, 1.35).rotation.x = -Math.PI / 2;
    mesh(new THREE.TorusGeometry(.21, .018, 6, 28), M(0xa8784a, { roughness: .7 }), 0, .12, 0, basket, 1, 1.35, 1).rotation.x = Math.PI / 2;
    tube(V3(GRIP_X + .04, GRIP_Y - .05, 0), V3(GRIP_X + .12, GRIP_Y - .28, 0), .012, chrome, g);
  }
  return { g, wheels, crank, arms, bell, basket };
}

// ───────────────────────── limbs ─────────────────────────
const TAPER = new THREE.CylinderGeometry(.72, 1, 1, 18, 1);
const clawM = M(0xf2ead8, { roughness: .35 });
function limbSet(p, mat, rLeg, rArm, footMat, claws = false) {
  const L = { legs: [], arms: [] };
  for (const s of [1, -1]) {
    const thigh = mesh(TAPER, mat, 0, 0, 0, p); thigh.userData.r = rLeg;
    const shin = mesh(TAPER, mat, 0, 0, 0, p); shin.userData.r = rLeg * .8;
    const knee = mesh(G.sph, mat, 0, 0, 0, p, rLeg * .8);
    const foot = new THREE.Group(); p.add(foot);
    mesh(G.sph, footMat, 0, 0, 0, foot, rLeg * 1.45, rLeg * .68, rLeg * 1.05);
    if (claws) for (let i = -1; i <= 1; i++) { const c = mesh(G.cone, clawM, rLeg * 1.35, -rLeg * .25, i * rLeg * .55, foot, rLeg * .2, rLeg * .5, rLeg * .2); c.rotation.z = -Math.PI / 2 - .3; }
    const arm = mesh(TAPER, mat, 0, 0, 0, p); arm.userData.r = rArm;
    const hand = new THREE.Group(); p.add(hand);
    mesh(G.sph, footMat, 0, 0, 0, hand, rArm * 1.25, rArm * 1.45, rArm * 1.15);
    mesh(G.sph, footMat, rArm * .2, rArm * .9, s * rArm * .5, hand, rArm * .5, rArm * .75, rArm * .5); // thumb
    L.legs.push({ s, thigh, shin, knee, foot }); L.arms.push({ s, arm, hand });
  }
  return L;
}
const L1 = .44, L2 = .44, _v = V3();
function aimLeg(l, hip, foot) {
  _v.subVectors(foot, hip); let d = Math.hypot(_v.x, _v.y); d = clamp(d, .05, L1 + L2 - .005);
  const th = Math.atan2(_v.y, _v.x), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const knee = V3(hip.x + Math.cos(th + a) * L1, hip.y + Math.sin(th + a) * L1, (hip.z + foot.z) / 2);
  setTube(l.thigh, hip, knee); setTube(l.shin, knee, foot); l.knee.position.copy(knee); l.foot.position.set(foot.x + .06, foot.y + .02, foot.z);
}

// ───────────────────────── Joey the T-Rex ─────────────────────────
const JOEY = { skin: new THREE.Color(0x5fae48), belly: new THREE.Color(0xe9dcaa), dark: new THREE.Color(0x3f8434) };
function makeJoey() {
  const b = new THREE.Group();
  const skinM = skin(0xffffff, { vertexColors: true, normalMap: TX.skinN, normalScale: new THREE.Vector2(.35, .35) });
  const plain = skin(0x5fae48, { normalMap: TX.skinN, normalScale: new THREE.Vector2(.35, .35) });
  const torso = mesh(sculpt(v => { v.y *= 1.15; if (v.y < 0) { v.x *= 1.12; v.z *= 1.08; } }, 48, 36, (n, c) => c.copy(JOEY.skin).lerp(JOEY.belly, sstep(.1, .6, n.x - n.y * .15) * (1 - sstep(.4, .9, Math.abs(n.z))))), skinM, .03, .42, 0, b, .4, .44, .36);
  torso.rotation.z = -.32;
  mesh(G.sph, plain, .24, .82, 0, b, .22, .28, .22).rotation.z = -.5; // neck
  const head = new THREE.Group(); head.position.set(.36, 1.12, 0); b.add(head);
  const hm = mesh(sculpt(v => { const f = Math.max(0, v.x); v.x *= 1 + .95 * f * f; v.y *= v.y < 0 ? .78 : 1; v.y -= .2 * f * f; v.z *= 1 - .28 * f; if (v.y > .3 && v.x > -.2 && v.x < .5) v.y += .06 * Math.sin((v.x + .2) / .7 * Math.PI); },
    64, 48, (n, c) => c.copy(JOEY.skin).lerp(JOEY.belly, sstep(-.15, -.5, n.y) * sstep(-.3, .3, n.x)).lerp(JOEY.dark, sstep(.6, .95, n.y) * .4)), skinM, 0, 0, 0, head, .34, .32, .3);
  const eyes = [];
  for (const s of [1, -1]) {
    const e = onSurface(hm, .1, .14, s, -.05);
    eyes.push(makeEye(head, e.p, V3(.5, .22, s * .82), .105, 0x8a5a1c, plain));
    const ch = onSurface(hm, .3, -.06, s, .002); const bl = mesh(G.sph, M(0xf09a8a, { roughness: .8, transparent: true, opacity: .55 }), ch.p.x, ch.p.y, ch.p.z, head, .05, .03, .012); bl.lookAt(ch.p.clone().add(ch.n).applyMatrix4(head.matrix)); bl.quaternion.setFromUnitVectors(V3(0, 0, 1), ch.n);
    // the smile follows the snout, with little teeth under it
    const pts = [[.58, -.12], [.46, -.14], [.32, -.13], [.2, -.09]].map(([x, y]) => onSurface(hm, x, y, s, .004).p);
    strand(new THREE.CatmullRomCurve3(pts), .019, .012, M(0x3a2018, { roughness: .5 }), head, 12, 6);
    mesh(G.sph, M(0x3a2018, { roughness: .5 }), pts[3].x, pts[3].y + .008, pts[3].z, head, .016);
    [.52, .42, .32].forEach(x => { const tp = onSurface(hm, x, -.155, s, -.004).p; const t = mesh(G.cone, M(0xfffbf0, { roughness: .3 }), tp.x, tp.y - .012, tp.z, head, .014, .04, .014); t.rotation.x = Math.PI; });
    const no = onSurface(hm, .6, .04, s * .35, -.005).p; mesh(G.sph, M(0x2a3a22), no.x, no.y, no.z, head, .016, .01, .014);
  }
  // brows: small ridges for expression
  for (const s of [1, -1]) { const bp = onSurface(hm, .08, .245, s * .9, .005).p; const br = mesh(G.cap ||= new THREE.CapsuleGeometry(1, 2, 4, 8), plain, bp.x, bp.y, bp.z, head, .015, .03, .015); br.rotation.set(s * .3, 0, Math.PI / 2 - .25); }
  // tail and back spikes
  const tail = new THREE.Group(); tail.position.set(-.3, .25, 0); b.add(tail);
  strand(new THREE.CatmullRomCurve3([V3(.15, .12, 0), V3(-.25, 0, 0), V3(-.7, -.12, 0), V3(-1.15, -.18, 0)]), .22, .02, plain, tail, 20, 12);
  const spikeM = skin(0xe08a36, { roughness: .4, clearcoat: .4 });
  [[.1, 1.48, .065, .3], [-.06, 1.42, .07, .55], [-.12, .96, .07, .9], [-.24, .7, .08, 1], [-.36, .44, .08, 1.1], [-.6, .36, .065, 1.4], [-.88, .26, .055, 1.5], [-1.12, .18, .04, 1.55]].forEach(([x, y, r, rot]) => { const c = mesh(G.cone, spikeM, x, y, 0, b, r, r * 2.2, r * .55); c.rotation.z = rot; });
  const limbs = limbSet(b, plain, .12, .062, skin(0x4f9a3c), true);
  for (const s of [1, -1]) mesh(G.sph, plain, .02, .07, s * .19, b, .26, .22, .17);
  return { body: b, head, tail, limbs, eyes, shoulder: V3(.3, .62, .25), helmetAt: V3(-.03, .12, 0), helmetScale: 1.0, helmetTilt: .25, eyeY: .1 };
}

// ───────────────────────── Rosy the unicorn ─────────────────────────
const MANE = [0x6a4fb3, 0x5269c9, 0x3d8fc9, 0x4fb0c0];
function makeRosy() {
  const b = new THREE.Group(), coatC = new THREE.Color(0xf6f2ee), muzzleC = new THREE.Color(0xe6cfd2);
  const coat = skin(0xf6f2ee, { sheenColor: new THREE.Color(0xd8d4f0), roughness: .5 }), hoof = M(0x5a5470, { roughness: .35, metalness: .1 });
  const coatV = skin(0xffffff, { vertexColors: true, sheenColor: new THREE.Color(0xd8d4f0), roughness: .5 });
  mesh(sculpt(v => { v.y *= 1.2; if (v.y < 0) v.x *= 1.08; }, 48, 36), coat, 0, .45, 0, b, .32, .42, .3).rotation.z = -.15;
  mesh(G.sph, coat, .12, .88, 0, b, .17, .3, .17).rotation.z = -.5;
  const head = new THREE.Group(); head.position.set(.24, 1.14, 0); b.add(head);
  const hm = mesh(sculpt(v => { const f = Math.max(0, v.x); v.x *= 1 + .8 * f * f; v.y -= .25 * f * f; v.z *= 1 - .3 * f; v.y *= v.y < 0 ? .85 : 1; }, 64, 48,
    (n, c) => c.copy(coatC).lerp(muzzleC, sstep(.45, .85, n.x))), coatV, 0, 0, 0, head, .27, .26, .23);
  const eyes = [];
  for (const s of [1, -1]) {
    const e = onSurface(hm, .03, .08, s, -.045);
    eyes.push(makeEye(head, e.p, V3(.42, .16, s * .88), .1, 0x3d4fb0, coat, true));
    const no = onSurface(hm, .5, -.12, s * .4, -.004).p; mesh(G.sph, M(0x8a5a68), no.x, no.y, no.z, head, .018, .012, .014);
    const sm = [[.42, -.2], [.34, -.21], [.26, -.19]].map(([x, y]) => onSurface(hm, x, y, s, .003).p);
    strand(new THREE.CatmullRomCurve3(sm), .013, .009, M(0x6a3a48, { roughness: .5 }), head, 8, 6);
    const ear = new THREE.Group(); ear.position.set(-.06, .24, s * .11); ear.rotation.set(s * -.3, 0, .15); head.add(ear);
    mesh(G.cone, coat, 0, .08, 0, ear, .06, .18, .04); mesh(G.cone, M(0xe6bfc8, { roughness: .7 }), .012, .07, 0, ear, .035, .13, .02);
  }
  // a golden spiral horn
  const horn = new THREE.Group(); horn.position.set(.07, .25, 0); horn.rotation.z = -.32; head.add(horn);
  const gold = M(0xe8b84a, { metalness: .85, roughness: .22, envMapIntensity: 1.3 });
  mesh(G.cone, gold, 0, .3, 0, horn, .065, .6, .065);
  const sp = []; for (let i = 0; i <= 30; i++) { const t = i / 30, r = lerp(.064, .008, t); sp.push(V3(Math.cos(t * 18) * r, .02 + t * .56, Math.sin(t * 18) * r)); }
  strand(new THREE.CatmullRomCurve3(sp), .016, .004, gold, horn, 60, 5);
  // flowing mane and tail: tapered strands in deep violet to blue
  for (let i = 0; i < 9; i++) {
    const t = i / 8, y0 = lerp(.28, -.3, t), x0 = lerp(-.02, -.2, t), z = (i % 2 ? 1 : -1) * rand(.02, .07);
    const m = skin(MANE[i % 4], { roughness: .4, sheen: 1, sheenColor: new THREE.Color(0xffffff) });
    strand(new THREE.CatmullRomCurve3([V3(x0 + .02, y0 + .05, z), V3(x0 - .1, y0 - .04, z * 1.5), V3(x0 - .14, y0 - .2, z * 1.8), V3(x0 - .12, y0 - .38, z * 2)]), .065, .014, m, head, 14, 8);
  }
  strand(new THREE.CatmullRomCurve3([V3(.02, .22, 0), V3(.14, .26, 0), V3(.22, .18, .02)]), .05, .01, skin(MANE[0], { roughness: .4, sheen: 1 }), head, 10, 8); // forelock
  const tail = new THREE.Group(); tail.position.set(-.3, .2, 0); b.add(tail);
  for (let i = 0; i < 6; i++) { const z = (i - 2.5) * .03; strand(new THREE.CatmullRomCurve3([V3(0, 0, z), V3(-.25, .05, z * 1.5), V3(-.45, -.15, z * 2), V3(-.55, -.45, z * 2.4)]), .07, .01, skin(MANE[i % 4], { roughness: .4, sheen: 1 }), tail, 14, 8); }
  const limbs = limbSet(b, coat, .095, .06, hoof);
  return { body: b, head, tail, limbs, eyes, shoulder: V3(.2, .66, .22), helmetAt: V3(-.03, .09, 0), helmetScale: .8, helmetTilt: .2, eyeY: .07 };
}

// ───────────────────────── Wazzy the triceratops ─────────────────────────
const WAZ = { skin: new THREE.Color(0x3f8fa6), belly: new THREE.Color(0xe6dcc0), stripe: new THREE.Color(0x2c6a80) };
function makeWazzy() {
  const b = new THREE.Group();
  const skinV = skin(0xffffff, { vertexColors: true, normalMap: TX.skinN, normalScale: new THREE.Vector2(.35, .35) });
  const plain = skin(0x3f8fa6, { normalMap: TX.skinN, normalScale: new THREE.Vector2(.35, .35) }), horn = M(0xf3ead6, { roughness: .3 });
  mesh(sculpt(v => { v.y *= 1.1; if (v.y < 0) { v.x *= 1.1; v.z *= 1.06; } }, 48, 36, (n, c) => c.copy(WAZ.skin).lerp(WAZ.stripe, (Math.sin(n.x * 14) > .4 ? 1 : 0) * sstep(.3, .7, n.y) - 0).lerp(WAZ.belly, sstep(.1, .6, n.x - n.y * .2) * (1 - sstep(.4, .9, Math.abs(n.z))))), skinV, 0, .42, 0, b, .44, .46, .4).rotation.z = -.25;
  const head = new THREE.Group(); head.position.set(.38, .98, 0); b.add(head);
  const hm = mesh(sculpt(v => { const f = Math.max(0, v.x); v.x *= 1 + .7 * f * f; v.y *= v.y < 0 ? .8 : 1; v.y -= .15 * f * f; v.z *= 1 - .3 * f; }, 64, 48,
    (n, c) => c.copy(WAZ.skin).lerp(WAZ.belly, sstep(-.2, -.55, n.y) * sstep(-.2, .3, n.x))), skinV, 0, 0, 0, head, .32, .27, .27);
  mesh(G.cone, M(0xc9b98a, { roughness: .4 }), .5, -.08, 0, head, .07, .14, .07).rotation.z = -Math.PI / 2; // beak
  // the frill: a scalloped shield behind the head
  const fr = new THREE.Shape(); const N = 9;
  fr.moveTo(0, 0); for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, r = i % 2 ? .44 : .5; fr.lineTo(Math.cos(a) * r, Math.sin(a) * r); } fr.lineTo(0, 0);
  const frill = mesh(new THREE.ExtrudeGeometry(fr, { depth: .04, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2 }), skin(0xe0883a, { roughness: .5 }), -.2, .02, 0, head);
  frill.rotation.set(0, Math.PI / 2, 0); frill.rotateX(-.55);
  for (let i = 1; i < N; i += 2) { const a = Math.PI * i / N; const sp = mesh(G.sph, M(0xa85a24), 0, 0, 0, frill, .05, .05, .02); sp.position.set(Math.cos(a) * .34, Math.sin(a) * .34, .055); }
  const eyes = [];
  for (const s of [1, -1]) {
    const e = onSurface(hm, .1, .08, s, -.045);
    eyes.push(makeEye(head, e.p, V3(.45, .2, s * .84), .098, 0x5a8a30, plain));
    const h = mesh(G.cone, horn, .12, .26, s * .12, head, .045, .28, .045); h.rotation.z = -.95;
    const sm = [[.5, -.13], [.38, -.15], [.24, -.12]].map(([x, y]) => onSurface(hm, x, y, s, .004).p);
    strand(new THREE.CatmullRomCurve3(sm), .016, .011, M(0x1a2a30, { roughness: .5 }), head, 8, 6);
  }
  mesh(G.cone, horn, .44, .08, 0, head, .04, .14, .04).rotation.z = -.5;
  const tail = new THREE.Group(); tail.position.set(-.34, .22, 0); b.add(tail);
  strand(new THREE.CatmullRomCurve3([V3(.1, .05, 0), V3(-.25, -.03, 0), V3(-.7, -.18, 0)]), .18, .03, plain, tail, 16, 10);
  const limbs = limbSet(b, plain, .12, .065, skin(0x2f7388), true);
  for (const s of [1, -1]) mesh(G.sph, plain, .02, .07, s * .19, b, .24, .2, .16);
  return { body: b, head, tail, limbs, eyes, shoulder: V3(.3, .6, .24), helmetAt: V3(0, .09, 0), helmetScale: .92, helmetTilt: .2, eyeY: .07 };
}

// a rider = a character on a bike; root sits on the ground, turned by heading and tilted by the slope
export function makeRider(kind, bikeColor) {
  const root = new THREE.Group(); root.rotation.order = 'YZX';
  const bike = makeBike(bikeColor, { basket: kind === 'joey' }); root.add(bike.g);
  const ch = kind === 'joey' ? makeJoey() : kind === 'uni' ? makeRosy() : makeWazzy();
  ch.body.position.copy(HIP); bike.g.add(ch.body);
  // a soft contact shadow under the bike keeps it grounded even where the sun's shadow is faint
  const cs = mesh(new THREE.PlaneGeometry(2, .9), contactMat, 0, .02, 0, root); cs.rotation.x = -Math.PI / 2; cs.castShadow = cs.receiveShadow = false; cs.renderOrder = 1;
  noTinyShadows(root, .08); root.traverse(o => { if (o.isMesh && o.geometry.type === 'TubeGeometry') o.castShadow = false; });
  // merge what moves together into a few meshes: far fewer draw calls for three riders
  const keep = o => { o.userData.keep = true; o.userData.cull = true; };
  [...bike.wheels, bike.crank, bike.bell, ch.body, ch.head, ch.tail, ...(bike.basket ? [bike.basket] : [])].forEach(keep); ch.eyes.forEach(e => keep(e.lid));
  ch.limbs.legs.forEach(l => [l.thigh, l.shin, l.knee, l.foot].forEach(keep)); ch.limbs.arms.forEach(a => [a.arm, a.hand].forEach(keep));
  bike.wheels.forEach(w => { w.userData.keep = false; bake(w); w.userData.keep = true; });
  bake(bike.g); ch.body.userData.keep = false; bake(ch.body); ch.body.userData.keep = true;
  ch.head.userData.keep = false; bake(ch.head); ch.head.userData.keep = true; ch.tail.userData.keep = false; bake(ch.tail); ch.tail.userData.keep = true;
  const mats = new Map(); ch.body.traverse(o => { if (o.isMesh) { if (!mats.has(o.material)) mats.set(o.material, o.material.clone()); o.material = mats.get(o.material); } });
  return { kind, root, bike, ...ch, mats: [...mats.values()], wet: 0, contact: cs, x: 0, z: 0, heading: 0, wheelA: 0, onBike: true, walk: 0, walkAmt: 0, handOverride: [null, null], bounce: 0, helmet: null, blinkSt: {} };
}
const contactMat = new THREE.MeshBasicMaterial({ map: canvasTex(128, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.38)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, .5, 0, h / 4); g.fillStyle = r; g.fillRect(0, 0, w, h * 2); }), transparent: true, depthWrite: false });
const _h = V3(), _f = V3(), _s = V3();
export function poseRider(r, t) {
  const pa = r.wheelA * .55;
  if (!r.horse) {
    r.bike.wheels.forEach(w => w.rotation.z = -r.wheelA);
    r.bike.crank.rotation.z = -pa;
    r.bike.arms.forEach((a, i) => a.rotation.z = i ? Math.PI : 0);
  }
  const body = r.body;
  if (r.horse) {
    const ud = r.horse.userData, sp = Math.min(1, Math.abs(r.v || 0) / 6);
    r.gait = lerp(r.gait || 0, sp, .08);
    const ph = r.wheelA * .75, g = r.gait;
    ud.legs.forEach((l, i) => l.rotation.z = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI) + (i > 1 ? .5 : 0)) * .6 * g);
    ud.body.position.y = Math.abs(Math.sin(ph)) * .08 * g + (r.horseHop || 0);
    ud.body.rotation.z = Math.sin(ph) * .05 * g + (r.horseRear || 0);
    ud.head.rotation.z = -.35 + Math.sin(ph + 1) * .08 * g + Math.sin(t * 1.3) * .03;
    ud.tail.rotation.y = Math.sin(t * 3) * .25; ud.tail.rotation.z = g * .4;
    blink(ud.eyes, t, ud.blinkSt);
  }
  if (r.horse && r.seated) {
    body.position.set(0, Math.abs(Math.sin(r.wheelA * .75)) * .05 * (r.gait || 0) + r.bounce, 0);
    r.limbs.legs.forEach(l => { _f.set(.06, -.6 - body.position.y, l.s * .42); _h.set(0, 0, l.s * .18); aimLeg(l, _h, _f); });
  } else if (r.onBike) {
    body.position.set(HIP.x, HIP.y + Math.abs(Math.sin(pa)) * .02 + r.bounce, 0);
    r.limbs.legs.forEach((l, i) => {
      const ang = -pa + (i ? Math.PI : 0);
      _f.set(CRANK.x + Math.cos(ang) * CRANK_R - body.position.x, CRANK.y + Math.sin(ang) * CRANK_R - body.position.y, l.s * .2);
      _h.set(0, 0, l.s * .18); aimLeg(l, _h, _f);
    });
  } else {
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
    else if (r.horse && r.seated) _f.set(.46, .16 - body.position.y, a.s * .14);
    else if (r.onBike) _f.set(GRIP_X - body.position.x, GRIP_Y - body.position.y, a.s * GRIP_Z);
    else _f.set(r.shoulder.x + .12, r.shoulder.y - .25 + Math.sin(r.walk * 7 + i * Math.PI) * .04, a.s * (r.shoulder.z + .05));
    setTube(a.arm, _s, _f); a.hand.position.copy(_f);
  });
  if (r.tail) r.tail.rotation.y = Math.sin(t * 2.2 + r.x) * .12;
  if (r.head) r.head.rotation.z = Math.sin(t * 1.7 + r.x * .3) * .03 + (r.headNod || 0);
  if (r.head) r.head.rotation.y = r.lookYaw || 0;
  blink(r.eyes, t, r.blinkSt);
}

// wet fur and skin: glossier and a touch darker (k from 0, dry, to 1, soaked)
export function setWet(r, k) {
  r.wet = k;
  r.mats.forEach(m => {
    const b = m.userData.dry ||= { rough: m.roughness, coat: m.clearcoat || 0, color: m.color.clone() };
    m.roughness = lerp(b.rough, .14, k); if ('clearcoat' in m) { m.clearcoat = lerp(b.coat, 1, k); m.clearcoatRoughness = lerp(.5, .05, k); }
    m.color.copy(b.color).multiplyScalar(1 - .2 * k);
  });
}

// ───────────────────────── helmets ─────────────────────────
function helmetTex(d) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = d.color; g.fillRect(0, 0, w, h);
    if (d.pattern === 'stripes') { g.fillStyle = d.accent; [-26, 26].forEach(o => g.fillRect(w * .75 + o - 10, 0, 20, h)); g.fillRect(w * .25 - 10, 0, 20, h); }
    if (d.pattern === 'bolt') for (const cx of [w * .25, w * .75]) { g.fillStyle = d.accent; g.beginPath(); g.moveTo(cx + 10, 30); g.lineTo(cx - 30, 130); g.lineTo(cx, 125); g.lineTo(cx - 20, 230); g.lineTo(cx + 35, 105); g.lineTo(cx + 5, 110); g.closePath(); g.fill(); }
    if (d.pattern === 'spikes') { g.fillStyle = d.accent; g.fillRect(0, h - 30, w, 16); }
    if (d.pattern === 'stars') { g.fillStyle = d.accent; for (let i = 0; i < 9; i++) { starPath(g, (i * 57 + 30) % w, 70 + (i * 41) % 130, 15); g.fill(); } }
    if (d.pattern === 'waves') { g.strokeStyle = d.accent; g.lineWidth = 12; for (const y of [110, 160]) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * Math.PI * 8) * 12); g.stroke(); } }
    if (d.pattern === 'band') { ['#d94a4a', '#e8913a', '#e8c43a', '#4fae58', '#3f86d1', '#6a55b8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, 150 + i * 12, w, 12); }); }
    if (d.pattern === 'hazard') { g.fillStyle = d.accent; g.fillRect(0, 120, w, 34); }
    // a soft vertical shading so the shell reads round even before lighting
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
export const HELMETS = {
  joey: [
    { color: '#c8302a', accent: '#f4efe6', pattern: 'stripes', name: 'racing' },
    { color: '#1f3f86', accent: '#f2c230', pattern: 'bolt', name: 'lightning' },
    { color: '#3f8a3c', accent: '#e08a36', pattern: 'spikes', name: 'spikes', spikes: 0xe08a36 },
  ],
  uni: [
    { color: '#5a3f9e', accent: '#e8e6f0', pattern: 'stars', name: 'stars' },
    { color: '#2f8fb0', accent: '#f4f8fa', pattern: 'waves', name: 'waves' },
    { color: '#f4f1ea', accent: '#000', pattern: 'band', name: 'rainbow' },
  ],
  friend: { color: '#f0b62a', accent: '#262626', pattern: 'hazard', name: 'yellow' },
};
const domeGeo = new THREE.SphereGeometry(.42, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
export function makeHelmet(d) {
  const g = new THREE.Group();
  mesh(domeGeo, new THREE.MeshPhysicalMaterial({ map: helmetTex(d), roughness: .28, metalness: .05, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 }), 0, 0, 0, g, 1.05, .86, 1);
  mesh(new THREE.TorusGeometry(.42, .03, 8, 48), M(0x2a2a30, { roughness: .6 }), 0, .01, 0, g, 1.05, 1, 1).rotation.x = Math.PI / 2;
  const vis = mesh(new THREE.SphereGeometry(.44, 24, 6, -Math.PI * .28, Math.PI * .56, Math.PI * .45, Math.PI * .1), M(0x2a2a30, { roughness: .35 }), 0, 0, 0, g, 1.08, .9, 1);
  vis.rotation.y = Math.PI;
  if (d.spikes) for (let i = 0; i < 5; i++) { const a = -.9 + i * .45, c = mesh(G.cone, paint(d.spikes), Math.sin(a) * .4, Math.cos(a) * .34 + .02, 0, g, .07, .22, .05); c.rotation.z = -a; }
  const straps = new THREE.Group(); straps.visible = false; g.add(straps);
  for (const s of [1, -1]) { const st = mesh(G.box, M(0x2a2a30), .04, -.16, s * .38, straps, .04, .32, .02); st.rotation.x = s * .25; }
  g.userData = { design: d, straps };
  return g;
}
export function wearHelmet(r, h) {
  r.head.add(h); h.position.copy(r.helmetAt); h.rotation.set(0, 0, r.helmetTilt); h.scale.setScalar(r.helmetScale); r.helmet = h; h.userData.straps.visible = true;
}

// ───────────────────────── the kitty ─────────────────────────
// short fur as stacked shells (as on the bats in Bat Cave): each shell a little further out, strands cut by a noise texture
const strandTex = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = Math.pow(Math.random(), .5) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
})();
function furShells(geo, { n = 14, len = .03, den = 10, droop = .004, faceDir = null, face = 0, root = .62, tip = 1.1 } = {}) {
  if (!geo.attributes.furUv) geo.setAttribute('furUv', geo.attributes.uv);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: !!geo.attributes.color, roughness: .85, envMapIntensity: .35 });
  const U = { uN: { value: n }, uLen: { value: len }, uDroop: { value: droop }, uStr: { value: strandTex }, uDen: { value: den }, uFace: { value: face }, uFaceDir: { value: faceDir || V3(1, 0, 0) }, uRoot: { value: root }, uTip: { value: tip } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uN, uLen, uDroop, uFace; uniform vec3 uFaceDir;\nattribute vec2 furUv;\nvarying float vLayer; varying float vMask; varying vec2 vFurUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fl = float(gl_InstanceID + 1) / uN; vLayer = fl; vFurUv = furUv;
      vMask = 1. - smoothstep(.55, .9, dot(normalize(objectNormal), uFaceDir)) * uFace * .85;
      transformed += objectNormal * uLen * fl; transformed.y -= uDroop * fl * fl;`);
    sh.fragmentShader = 'uniform sampler2D uStr; uniform float uDen, uRoot, uTip;\nvarying float vLayer; varying float vMask; varying vec2 vFurUv;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float hs = texture2D(uStr, vFurUv * vec2(uDen * 2., uDen)).r;
      if (hs < vLayer || vLayer > vMask) discard;
      diffuseColor.rgb *= mix(uRoot, uTip, vLayer);`);
  };
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.raycast = () => {};
  return im;
}
// the kitty: an orange tabby with a cream chest and socks, real fur, big green eyes
export function makeCat() {
  const g = new THREE.Group(), furC = new THREE.Color(0xe4893a), stripeC = new THREE.Color(0xa8561c), creamC = new THREE.Color(0xf8ecd8);
  const furM = skin(0xffffff, { vertexColors: true, roughness: .8, sheen: 1, sheenRoughness: .6, sheenColor: new THREE.Color(0xffd8a8) });
  const plain = skin(0xe4893a, { roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffd8a8) }), cream = skin(0xf8ecd8, { roughness: .8, sheen: 1 });
  const tabby = (n, c, k = 1) => { const band = Math.sin(n.x * 15 + Math.sin(n.z * 4) * 1.5); c.copy(furC); if (band > .35 && n.y > -.25) c.lerp(stripeC, .75 * k); };
  // body: a long soft bean with a raised chest and rounded haunches
  const bodyGeo = sculpt(v => { v.x *= 1.55; if (v.x > .5) v.y += (v.x - .5) * .18; if (v.x < -.6) v.y += .06; }, 48, 32,
    (n, c) => { tabby(n, c); c.lerp(creamC, Math.max(sstep(-.15, -.65, n.y), sstep(.55, .85, n.x) * sstep(.1, -.4, n.y))); });
  const body = mesh(bodyGeo, furM, 0, .25, 0, g, .17, .15, .13);
  const bf = furShells(bodyGeo, { len: .16, den: 9 }); bf.position.copy(body.position); bf.scale.copy(body.scale); g.add(bf);
  // head: round with full cheeks, a tabby M on the brow, a cream muzzle
  const head = new THREE.Group(); head.position.set(.26, .43, 0); g.add(head);
  const headGeo = sculpt(v => { v.y *= .9; if (v.y < .1) v.z *= 1.14; if (v.x > .55) v.x = .55 + (v.x - .55) * .6; }, 48, 36,
    (n, c) => { c.copy(furC); if (n.y > .35 && Math.sin(n.z * 16) > .2 && n.x > -.2) c.lerp(stripeC, .8); if (n.x < -.3 && Math.sin(n.y * 12) > .3) c.lerp(stripeC, .6); c.lerp(creamC, sstep(.55, .85, n.x) * sstep(.15, -.35, n.y)); });
  const hm = mesh(headGeo, furM, 0, 0, 0, head, .15, .14, .15);
  const hf = furShells(headGeo, { len: .14, den: 8, face: 1, faceDir: V3(1, .1, 0).normalize() }); hf.scale.copy(hm.scale); head.add(hf);
  const eyes = [];
  for (const s of [1, -1]) {
    const e = onSurface(hm, .095, .035, s * .5, -.022);
    eyes.push(makeEye(head, V3(.1, .035, s * .06), V3(.78, .08, s * .62), .05, 0x7fae2a, plain));
    // ears with pink insides and pale tufts
    const ear = new THREE.Group(); ear.position.set(-.01, .115, s * .085); ear.rotation.set(s * -.32, 0, .12); head.add(ear);
    mesh(new THREE.ConeGeometry(1, 1, 3), plain, 0, .055, 0, ear, .065, .13, .035).rotation.y = Math.PI / 6;
    mesh(new THREE.ConeGeometry(1, 1, 3), M(0xe8a0a8, { roughness: .7 }), .012, .05, 0, ear, .042, .095, .02).rotation.y = Math.PI / 6;
    for (let i = 0; i < 3; i++) mesh(G.cone, cream, .02, .03 + i * .015, (i - 1) * .01, ear, .006, .05, .006).rotation.z = -.4;
    // whisker pads and whiskers
    mesh(G.sph, cream, .145, -.045, s * .028, head, .036, .03, .034);
    for (let w = 0; w < 3; w++) strand(new THREE.CatmullRomCurve3([V3(.15, -.045 + w * .012, s * .04), V3(.19, -.04 + w * .02, s * .13), V3(.21, -.05 + w * .03, s * .22)]), .0025, .001, M(0xffffff, { roughness: .4 }), head, 6, 3).castShadow = false;
  }
  // nose and mouth
  const nose = mesh(new THREE.ConeGeometry(1, 1, 3), M(0xd8707e, { roughness: .35, clearcoat: .5 }), .162, -.012, 0, head, .02, .022, .016); nose.rotation.set(0, Math.PI / 6, Math.PI);
  for (const s of [1, -1]) strand(new THREE.CatmullRomCurve3([V3(.158, -.035, 0), V3(.16, -.06, s * .012), V3(.152, -.066, s * .03)]), .004, .003, M(0x5a3028), head, 6, 3);
  mesh(G.sph, cream, .125, -.085, 0, head, .03, .02, .03); // chin
  // legs with cream socks
  for (const [x, z] of [[.17, .07], [.17, -.07], [-.16, .07], [-.16, -.07]]) {
    tube(V3(x, .22, z), V3(x + .01, .04, z), .032, plain, g, new THREE.CylinderGeometry(.8, 1, 1, 12));
    mesh(G.sph, cream, x + .02, .03, z, g, .042, .032, .04);
  }
  // a thick tail that curls up at the end
  const tail = new THREE.Group(); tail.position.set(-.24, .28, 0); g.add(tail);
  const tc = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(-.14, .05, 0), V3(-.22, .2, .02), V3(-.18, .36, .03), V3(-.1, .42, .02)]);
  const tm = strand(tc, .042, .026, plain, tail, 20, 10);
  const tf = furShells(tm.geometry, { len: .025, den: 6, n: 10 }); tail.add(tf); tf.material.color.set(0xe4893a);
  noTinyShadows(g, .05);
  g.userData = { head, tail, body, eyes, blinkSt: {} };
  return g;
}

// ───────────────────────── ice cream ─────────────────────────
export const FLAVORS = [{ name: 'strawberry', color: 0xf3a0b0 }, { name: 'chocolate', color: 0x6e4228 }, { name: 'mint', color: 0xa8e0c4, chips: true }];
const waffle = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d89a52'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a86a30'; g.lineWidth = 5; for (let i = -w; i < w * 2; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } });
const waffleN = normalTex(128, 128, (g, w, h) => { g.fillStyle = '#c0c0c0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#303030'; g.lineWidth = 5; for (let i = -w; i < w * 2; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } }, 2);
export const waffleTex = waffle;
export function makeCone(color, { chips = false, sprinkles = false, scoops = 1 } = {}) {
  const g = new THREE.Group();
  const c = mesh(G.cone, new THREE.MeshStandardMaterial({ map: waffle, normalMap: waffleN, roughness: .8 }), 0, -.2, 0, g, .11, .4, .11); c.rotation.x = Math.PI;
  const scoopG = new THREE.Group(); g.add(scoopG);
  for (let i = 0; i < scoops; i++) {
    const sc = Array.isArray(color) ? color[i] : color, m = skin(sc, { roughness: .45, sheen: .3, clearcoat: .3 });
    mesh(sculpt(v => { v.y *= v.y < 0 ? .6 : 1; const a = Math.atan2(v.z, v.x); if (v.y < .1) { v.x *= 1 + .08 * Math.sin(a * 7); v.z *= 1 + .08 * Math.sin(a * 7); } }, 24, 16), m, 0, .07 + i * .17, 0, scoopG, .145, .13, .145);
  }
  if (chips || sprinkles) {
    const cols = sprinkles ? [0xe8425f, 0xffc93c, 0x3c8fe8, 0x4cb85c, 0xffffff] : [0x3a2416];
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), el = rand(.15, 1.3), top = .07 + (scoops - 1) * .17;
      const p = mesh(G.box, M(cols[i % cols.length], { roughness: .4 }), Math.cos(a) * Math.sin(el) * .14, top + Math.cos(el) * .12, Math.sin(a) * Math.sin(el) * .14, scoopG, .045, .014, .014);
      p.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    }
  }
  mesh(G.sph, paint(0xb01828), 0, .21 + (scoops - 1) * .17, 0, scoopG, .045);
  g.userData.scoops = scoopG;
  return g;
}

// ───────────────────────── the teacher: a wise owl with glasses, and books ─────────────────────────
const featherN = repeat(normalTex(128, 128, (g, w, h) => { g.fillStyle = '#606060'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 10; r++) for (let c = -1; c < 9; c++) { const x = c * 16 + (r % 2) * 8, y = r * 14; const gr = g.createRadialGradient(x + 8, y + 2, 0, x + 8, y + 2, 11); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.85, '#808080'); gr.addColorStop(1, '#303030'); g.fillStyle = gr; g.beginPath(); g.arc(x + 8, y + 2, 10, 0, Math.PI); g.fill(); } }, 1.6), 4, 4);
export function makeOwl(o = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const brown = new THREE.Color(o.grocer ? 0xa07850 : 0x8a5c3c), cream = new THREE.Color(0xf0e0c4), dark = new THREE.Color(o.grocer ? 0x6a4a30 : 0x5c3a26);
  const fv = skin(0xffffff, { vertexColors: true, roughness: .75, sheen: 1, sheenColor: new THREE.Color(0xffe6c8), normalMap: featherN, normalScale: new THREE.Vector2(.14, .14) });
  const fb = skin(o.grocer ? 0x8a6444 : 0x7a4e32, { roughness: .75, normalMap: featherN, normalScale: new THREE.Vector2(.25, .25) });
  mesh(sculpt(v => { v.y *= 1.22; if (v.y < 0) { v.x *= 1.1; v.z *= 1.1; } }, 48, 36, (n, c) => c.copy(brown).lerp(cream, sstep(.15, .6, n.x) * (1 - sstep(.5, .9, Math.abs(n.z))) * sstep(.75, .2, n.y)).lerp(dark, sstep(.5, .95, n.y) * .5)), fv, 0, .78, 0, body, .52, .56, .5);
  const head = new THREE.Group(); head.position.set(.04, 1.48, 0); body.add(head);
  mesh(sculpt(v => { v.z *= 1.1; v.y *= .88; if (v.y > .5) v.y += (Math.abs(v.z) > .5 ? .08 : 0); }, 48, 36, (n, c) => c.copy(brown).lerp(dark, sstep(.4, .9, n.y) * .6)), fv, 0, 0, 0, head, .44, .42, .46);
  const disc = skin(0xf2e4cc, { roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffffff) });
  const eyes = [];
  for (const s of [1, -1]) {
    mesh(G.sph, disc, .3, .0, s * .17, head, .12, .2, .19).rotation.y = s * .35;
    eyes.push(makeEye(head, V3(.37, .03, s * .165), V3(1, .06, s * .22), .115, 0xd89420, fb));
    if (!o.grocer) { // round glasses
    const fr = mesh(new THREE.TorusGeometry(.14, .013, 8, 32), M(0xb8902a, { metalness: .9, roughness: .25 }), .49, .03, s * .165, head); fr.rotation.y = Math.PI / 2 - s * .2;
    const gl = mesh(new THREE.CircleGeometry(.135, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .14, roughness: .05, clearcoat: 1 }), .49, .03, s * .165, head); gl.rotation.y = Math.PI / 2 - s * .2; gl.castShadow = false;
    tube(V3(.47, .05, s * .3), V3(.15, .06, s * .42), .008, M(0xb8902a, { metalness: .9, roughness: .25 }), head); }
    const tuft = mesh(G.cone, fb, -.02, .4, s * .27, head, .07, .22, .05); tuft.rotation.x = s * -.35;
  }
  if (!o.grocer) tube(V3(.5, .05, .03), V3(.5, .05, -.03), .01, M(0xb8902a, { metalness: .9, roughness: .25 }), head);
  const beak = mesh(G.cone, M(0xe0a030, { roughness: .35 }), .47, -.12, 0, head, .05, .14, .05); beak.rotation.z = Math.PI * .82;
  if (o.grocer) {
    // an old-time grocer's bib apron (white with thin blue stripes), a red bow tie and a folded paper cap
    const apronTex = canvasTex(256, 256, (gg, w, h) => { gg.fillStyle = '#fbfaf5'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#2f5aa8'; for (let x = 6; x < w; x += 18) gg.fillRect(x, 0, 4, h);
      for (let i = 0; i < 2500; i++) { gg.fillStyle = `rgba(0,0,0,${rand(0, .05)})`; gg.fillRect(rand(0, w), rand(0, h), 1, 1); } });
    repeat(apronTex, 2, 2);
    const ap = M(0xffffff, { map: apronTex, roughness: .95, emissive: 0xffffff, emissiveMap: apronTex, emissiveIntensity: .28 });
    mesh(sculpt(v => { v.x = Math.max(v.x, .1) ; v.z *= 1.0; }, 36, 28), ap, .07, .7, 0, body, .5, .5, .43);
    mesh(G.rbox, ap, .38, 1.06, 0, body, .08, .24, .3);
    mesh(new THREE.TorusGeometry(.5, .02, 6, 40, Math.PI), M(0x2f5aa8, { roughness: .9 }), .12, .32, 0, body, 1, .5, .86).rotation.set(Math.PI / 2, 0, -Math.PI / 2); // hem
    mesh(G.rbox, ap, .52, .62, .12, body, .04, .16, .2); mesh(G.box, M(0x2f5aa8), .545, .7, .12, body, .01, .02, .2); // pocket
    for (const sd of [1, -1]) tube(V3(.4, 1.17, sd * .13), V3(.05, 1.25, sd * .4), .02, ap, body);
    const bow = M(0xb8242c, { roughness: .5 });
    for (const sd of [1, -1]) { const b = mesh(G.cone, bow, .46, 1.18, sd * .07, body, .05, .1, .035); b.rotation.x = sd * Math.PI / 2; }
    mesh(G.sph, bow, .47, 1.18, 0, body, .03);
    const capSh = new THREE.Shape(); capSh.moveTo(-.34, 0); capSh.lineTo(.34, 0); capSh.lineTo(.2, .16); capSh.lineTo(-.2, .16); capSh.closePath();
    const cap = mesh(new THREE.ExtrudeGeometry(capSh, { depth: .32, bevelEnabled: false }), M(0xf8f6f0, { roughness: .8 }), 0, .34, -.16, head); cap.rotation.y = Math.PI / 2; cap.position.x = -.16;
    mesh(G.box, M(0xb8242c), 0, .37, 0, head, .3, .035, .69);
  } else {
    // a knitted scarf
    const knit = M(0xa8302a, { map: wicker, roughness: .95 });
    mesh(new THREE.TorusGeometry(.33, .075, 10, 32), knit, .02, 1.16, 0, body).rotation.x = Math.PI / 2;
    const tail = mesh(G.rbox, knit, .32, .9, .22, body, .1, .38, .14); tail.rotation.z = -.15;
    for (let i = 0; i < 3; i++) mesh(G.box, M(0xf0e0c4), .32 + i * .002, .97 - i * .1, .22, body, .105, .025, .145);
  }
  // wings that can hold, wave and fly
  const wings = [1, -1].map(s => {
    const p = new THREE.Group(); p.position.set(-.02, 1.08, s * .44); body.add(p);
    const w = mesh(sculpt(v => { v.y *= 1.6; v.y -= .3 * Math.max(0, -v.y) ** 2; }, 24, 18), fb, 0, -.34, 0, p, .2, .3, .07); w.rotation.x = s * .12;
    for (let i = 0; i < 3; i++) mesh(G.sph, skin(0x5c3a26, { roughness: .8 }), .02 - i * .06, -.68 - i * .03, s * .02, p, .05, .12, .03);
    return p;
  });
  for (const s of [1, -1]) { const f = new THREE.Group(); f.position.set(.12, .06, s * .18); body.add(f); for (let i = -1; i <= 1; i++) { const t = mesh(G.cyl, M(0xe0a030, { roughness: .5 }), .08, 0, i * .05, f, .025, .17, .025); t.rotation.set(i * .3, 0, Math.PI / 2); } }
  noTinyShadows(g, .06);
  g.userData = { body, head, wings, eyes, blinkSt: {} };
  return g;
}
export function makeMilk() {
  const g = new THREE.Group();
  const prof = [[0, 0], [.07, 0], [.078, .015], [.078, .17], [.06, .22], [.04, .26], [.038, .3], [.043, .31], [0, .31]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .04, transmission: .6, thickness: .02, transparent: true, opacity: .45, clearcoat: 1 }), 0, 0, 0, g).castShadow = false;
  mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(v.x * .9, Math.min(v.y, .27))), 32), M(0xfbfaf6, { roughness: .3 }), 0, .004, 0, g);
  mesh(G.cyl, M(0xc8302a, { roughness: .4 }), 0, .315, 0, g, .045, .03, .045);
  const lbl = mesh(new THREE.CylinderGeometry(.08, .08, .07, 32, 1, true), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (gg, w, h) => { gg.fillStyle = '#2f5f9a'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#fff'; gg.font = '700 40px Fredoka, Arial, sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('MILK', w / 2, h / 2 + 2); }), roughness: .5 }), 0, .1, 0, g); lbl.castShadow = false;
  return g;
}
// six glass bottles in an old-time wire milk carrier, with a handle
export function makeMilkCarrier() {
  const g = new THREE.Group(), wire = M(0xc8ccd2, { metalness: .9, roughness: .25 });
  for (let i = 0; i < 6; i++) { const b = makeMilk(); b.position.set((i % 3 - 1) * .17, .03, (i < 3 ? -1 : 1) * .085); g.add(b); }
  for (const y of [.02, .14]) { mesh(G.box, wire, 0, y, .17, g, .54, .012, .012); mesh(G.box, wire, 0, y, -.17, g, .54, .012, .012); mesh(G.box, wire, .27, y, 0, g, .012, .012, .35); mesh(G.box, wire, -.27, y, 0, g, .012, .012, .35); }
  for (const x of [-.27, .27]) for (const z of [-.17, .17]) mesh(G.box, wire, x, .08, z, g, .012, .13, .012);
  mesh(G.box, wire, 0, .01, 0, g, .54, .006, .35);
  const handle = mesh(new THREE.TorusGeometry(.2, .012, 6, 24, Math.PI), wire, 0, .3, 0, g); handle.scale.set(1.3, 1, 1);
  mesh(G.cyl, M(0x8a5a36, { roughness: .6 }), 0, .5, 0, g, .03, .2, .03).rotation.z = Math.PI / 2;
  return g;
}
export function makeTowel() {
  const g = new THREE.Group();
  const tex = canvasTex(256, 128, (gg, w, h) => { const c = ['#e8545a', '#f6f1e6', '#3c8fd0', '#f6f1e6']; for (let i = 0; i < 8; i++) { gg.fillStyle = c[i % 4]; gg.fillRect(i * w / 8, 0, w / 8 + 1, h); } for (let i = 0; i < 3000; i++) { gg.fillStyle = `rgba(0,0,0,${rand(0, .06)})`; gg.fillRect(rand(0, w), rand(0, h), 1, 1); } });
  const geo = new THREE.PlaneGeometry(1, .6, 16, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4) * .05 + Math.sin(p.getY(i) * 5) * .03);
  geo.computeVertexNormals();
  mesh(geo, skin(0xffffff, { map: tex, roughness: .95, sheen: 1, sheenRoughness: .8, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide }), 0, 0, 0, g);
  return g;
}
export function animOwl(o, t) { blink(o.userData.eyes, t, o.userData.blinkSt); o.userData.head.rotation.y = Math.sin(t * .7) * .15; }
const BOOK_COLORS = [0x2f5f9a, 0xa8302a, 0x3a7a4a, 0xd8a838];
export function makeBook(i) {
  const g = new THREE.Group();
  mesh(G.rbox, paint(BOOK_COLORS[i % 4], { clearcoat: .3, roughness: .5 }), 0, 0, 0, g, .34, .065, .26);
  mesh(G.box, M(0xf6f0e2, { roughness: .9 }), .012, 0, 0, g, .33, .05, .24);
  mesh(G.box, M(0xf0d890, { metalness: .6, roughness: .3 }), -.165, 0, 0, g, .012, .06, .2);
  return g;
}

// ───────────────────────── ranch unicorns, on four legs ─────────────────────────
export const COATS = [
  { coat: 0xf4f1ec, mane: [0xd8dde8, 0xb0bccf] }, { coat: 0xd9b27a, mane: [0xf4e6c4, 0xe6d2a6] }, { coat: 0x9a9aa0, mane: [0xf2f2f2, 0xd8d8d8], dapple: true },
  { coat: 0x2c2a30, mane: [0xc8ccd8, 0x9aa4b8] }, { coat: 0x8a4f2c, mane: [0xe8d0a0, 0xd6b47a] }, { coat: 0xf4f1ec, mane: [0x6a4fb3, 0x3d8fc9] },
  { coat: 0xece2cc, mane: [0xe8b84a, 0xd09a30] }, { coat: 0x6b4430, mane: [0x2a1d18, 0x3a2a22] }, { coat: 0xf4f1ec, mane: [0x9ac0e0, 0xc8dcef], baby: true },
];
export function makeHorse(cfg, s = 1) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.scale.setScalar(s);
  const base = new THREE.Color(cfg.coat), cm = skin(0xffffff, { vertexColors: true, roughness: .5, sheenColor: base.clone().lerp(new THREE.Color(0xffffff), .5) });
  const plain = skin(cfg.coat, { roughness: .5 }), hoof = M(0x3a3438, { roughness: .4 });
  const col = (n, c) => { c.copy(base); if (cfg.dapple) { const d = Math.sin(n.x * 23 + n.z * 11) * Math.sin(n.y * 19 - n.x * 7); if (d > .45) c.lerp(new THREE.Color(0xffffff), .35); } };
  mesh(sculpt(v => { v.x *= 1.7; if (v.x > .3) v.y += (v.x - .3) * .15; }, 48, 32, col), cm, 0, 1.05, 0, body, .38, .36, .32);
  tube(V3(.42, 1.15, 0), V3(.68, 1.66, 0), .17, plain, body, new THREE.CylinderGeometry(.75, 1, 1, 20));
  const head = new THREE.Group(); head.position.set(.78, 1.74, 0); head.rotation.z = -.35; body.add(head);
  const hm = mesh(sculpt(v => { const f = Math.max(0, v.x); v.x *= 1 + 1.1 * f; v.z *= 1 - .3 * f; v.y *= 1 - .15 * f; }, 48, 32, (n, c) => { col(n, c); c.lerp(new THREE.Color(0x3a3034), sstep(.7, .95, n.x) * .5); }), cm, 0, 0, 0, head, .22, .2, .17);
  const eyes = [];
  for (const sd of [1, -1]) {
    eyes.push(makeEye(head, V3(.0, .06, sd * .13), V3(.3, .1, sd * .95), .06, 0x4a3018, plain, true));
    const e = mesh(G.cone, plain, -.08, .2, sd * .08, head, .045, .15, .035); e.rotation.x = sd * -.25;
  }
  if (cfg.horn !== false) { const horn = mesh(G.cone, M(0xe8c066, { metalness: .8, roughness: .25, envMapIntensity: 1.3 }), .02, .3, 0, head, .045, .4, .045); horn.rotation.z = -.15; }
  const mm = cfg.mane.map(c => skin(c, { roughness: .45, sheen: 1, sheenColor: new THREE.Color(0xffffff) }));
  for (let i = 0; i < 8; i++) { const t = i / 7, x = lerp(.68, .4, t), y = lerp(1.86, 1.22, t), z = (i % 2 ? 1 : -1) * .05; strand(new THREE.CatmullRomCurve3([V3(x, y, 0), V3(x - .1, y - .02, z), V3(x - .16, y - .14, z * 1.6), V3(x - .18, y - .28, z * 2)]), .065, .012, mm[i % mm.length], body, 12, 7); }
  const tail = new THREE.Group(); tail.position.set(-.6, 1.18, 0); body.add(tail);
  for (let i = 0; i < 5; i++) { const z = (i - 2) * .03; strand(new THREE.CatmullRomCurve3([V3(0, 0, z), V3(-.18, .02, z * 1.4), V3(-.3, -.25, z * 2), V3(-.32, -.6, z * 2.4)]), .07, .012, mm[i % mm.length], tail, 14, 7); }
  const legs = [[.4, .15], [.4, -.15], [-.4, .15], [-.4, -.15]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, .98, z); body.add(p);
    mesh(new THREE.CylinderGeometry(.06, .09, .5, 14), plain, 0, -.22, 0, p);
    mesh(G.sph, plain, 0, -.47, 0, p, .065);
    mesh(new THREE.CylinderGeometry(.05, .06, .38, 12), plain, 0, -.66, 0, p);
    mesh(new THREE.CylinderGeometry(.075, .085, .1, 14), hoof, 0, -.88, 0, p);
    return p;
  });
  let seat = null, bag = null;
  if (cfg.saddle) {
    // a saddle blanket, a leather saddle with a horn, stirrups, a bridle and reins, and a saddlebag
    const leather = M(0x6a3a22, { roughness: .42, clearcoat: .3 }), dark = M(0x3a2216, { roughness: .5 }), brass = M(0xd8b048, { metalness: .9, roughness: .25 });
    mesh(G.rbox, M(cfg.saddle, { roughness: .9 }), -.05, 1.36, 0, body, .5, .05, .66);
    mesh(sculpt(v => { v.y *= .35; if (v.x < -.4) v.y += (-.4 - v.x) * .5; if (v.x > .55) v.y += (v.x - .55) * .6; }, 32, 20), leather, -.06, 1.42, 0, body, .26, .14, .24);
    mesh(G.cyl, leather, .17, 1.52, 0, body, .03, .12, .03); mesh(G.sph, leather, .17, 1.58, 0, body, .045, .03, .045);
    for (const sd of [1, -1]) {
      mesh(G.box, dark, -.05, 1.2, sd * .33, body, .05, .4, .015).rotation.x = sd * .12;
      mesh(new THREE.TorusGeometry(.055, .012, 6, 16), brass, -.05, .98, sd * .36, body).rotation.y = Math.PI / 2;
      strand(new THREE.CatmullRomCurve3([V3(.98, 1.62, sd * .09), V3(.62, 1.6, sd * .14), V3(.32, 1.54, sd * .14)]), .01, .01, dark, body, 10, 4);
    }
    mesh(new THREE.TorusGeometry(.15, .016, 6, 24), dark, .2, -.06, 0, head, 1, 1, .95).rotation.y = Math.PI / 2;   // noseband
    mesh(new THREE.TorusGeometry(.19, .016, 6, 24), dark, -.06, .04, 0, head, .6, 1, 1).rotation.x = Math.PI / 2 * 0; // headstall
    bag = new THREE.Group(); bag.position.set(-.38, 1.22, .3); body.add(bag);
    mesh(G.rbox, leather, 0, 0, 0, bag, .26, .22, .1); mesh(G.box, dark, 0, .06, .052, bag, .26, .1, .01); mesh(G.sph, brass, 0, .02, .06, bag, .02);
    seat = new THREE.Group(); seat.position.set(-.07, 1.5, 0); body.add(seat); seat.userData.keep = true; bag.userData.keep = true;
  }
  noTinyShadows(g, .12); g.traverse(o => { if (o.isMesh && o.geometry.type === 'TubeGeometry') o.castShadow = false; });
  [...legs, head, tail].forEach(o => o.userData.keep = true); eyes.forEach(e => e.lid.userData.keep = true);
  bake(body); head.userData.keep = false; bake(head); head.userData.keep = true; tail.userData.keep = false; bake(tail); tail.userData.keep = true;
  legs.forEach(l => { l.userData.keep = false; bake(l); l.userData.keep = true; });
  g.userData = { body, head, legs, tail, eyes, blinkSt: {}, seat, bag, s };
  return g;
}
export function animHorse(h, t) { blink(h.userData.eyes, t, h.userData.blinkSt); }
export function makeFish() {
  const g = new THREE.Group(), m = paint(0xe8862a);
  mesh(sculpt(v => { v.x *= 1.8; }, 20, 12), m, 0, 0, 0, g, .13, .1, .06);
  const t = mesh(G.cone, m, -.28, 0, 0, g, .1, .14, .025); t.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) mesh(G.sph, M(0x111111, { roughness: .2 }), .14, .03, s * .045, g, .02);
  return g;
}
// ───────────────────────── the magical tree: monkeys, birds, a popsicle ─────────────────────────
export function makeMonkey() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const furC = new THREE.Color(0x7a4a2a), faceC = new THREE.Color(0xe8c49a);
  const fm = skin(0xffffff, { vertexColors: true, roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffd8b0) });
  const plain = skin(0x7a4a2a, { roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffd8b0) }), face = skin(0xe8c49a, { roughness: .7 });
  const bodyGeo = sculpt(v => { v.y *= 1.2; if (v.y < 0) { v.x *= 1.08; v.z *= 1.08; } }, 32, 24, (n, c) => c.copy(furC).lerp(faceC, sstep(.3, .8, n.x) * sstep(.3, -.4, n.y) * .85));
  const bm = mesh(bodyGeo, fm, 0, .42, 0, body, .2, .22, .19);
  const bf = furShells(bodyGeo, { len: .13, den: 8 }); bf.position.copy(bm.position); bf.scale.copy(bm.scale); body.add(bf);
  const head = new THREE.Group(); head.position.set(.03, .8, 0); body.add(head);
  const headGeo = sculpt(v => { v.z *= 1.06; }, 32, 24, (n, c) => c.copy(furC).lerp(faceC, sstep(.25, .65, n.x)));
  const hm = mesh(headGeo, fm, 0, 0, 0, head, .19, .18, .19);
  const hf = furShells(headGeo, { len: .12, den: 8, face: 1, faceDir: V3(1, 0, 0) }); hf.scale.copy(hm.scale); head.add(hf);
  mesh(G.sph, face, .13, -.06, 0, head, .1, .075, .12);
  const eyes = [];
  for (const sd of [1, -1]) {
    eyes.push(makeEye(head, V3(.13, .045, sd * .068), V3(.85, .06, sd * .5), .05, 0x5a3418, plain));
    mesh(G.sph, plain, -.01, .03, sd * .2, head, .075, .085, .035); mesh(G.sph, face, .005, .03, sd * .215, head, .05, .06, .02);
    mesh(G.sph, M(0x3a2216), .225, -.03, sd * .022, head, .012);
  }
  strand(new THREE.CatmullRomCurve3([V3(.2, -.09, .06), V3(.23, -.11, 0), V3(.2, -.09, -.06)]), .01, .01, M(0x5a2a1a), head, 8, 4);
  const arms = [1, -1].map(sd => { const p = new THREE.Group(); p.position.set(.02, .62, sd * .18); body.add(p);
    tube(V3(0, 0, 0), V3(.05, -.42, sd * .05), .045, plain, p); mesh(G.sph, face, .06, -.46, sd * .05, p, .06, .05, .05); return p; });
  for (const sd of [1, -1]) { tube(V3(0, .26, sd * .1), V3(.24, .2, sd * .14), .055, plain, body); tube(V3(.24, .2, sd * .14), V3(.26, .02, sd * .14), .045, plain, body); mesh(G.sph, face, .3, .01, sd * .14, body, .07, .035, .05); }
  const tail = strand(new THREE.CatmullRomCurve3([V3(-.18, .3, 0), V3(-.42, .25, 0), V3(-.55, .45, .05), V3(-.46, .62, .05), V3(-.36, .55, .04)]), .03, .02, plain, body, 20, 6);
  noTinyShadows(g, .05);
  g.userData = { body, head, arms, eyes, blinkSt: {} };
  return g;
}
export function makeBird(color) {
  const g = new THREE.Group(), m = skin(color, { roughness: .55, sheen: .8, sheenColor: new THREE.Color(0xffffff) });
  mesh(sculpt(v => { v.x *= 1.6; }, 20, 14), m, 0, 0, 0, g, .1, .075, .075);
  mesh(G.sph, m, .13, .05, 0, g, .065);
  mesh(G.cone, M(0xf0a020, { roughness: .4 }), .2, .045, 0, g, .02, .06, .02).rotation.z = -Math.PI / 2;
  for (const sd of [1, -1]) mesh(G.sph, M(0x111111, { roughness: .2 }), .16, .07, sd * .04, g, .013);
  mesh(G.cone, m, -.17, .01, 0, g, .05, .12, .02).rotation.z = Math.PI / 2;
  const wings = [1, -1].map(sd => { const p = new THREE.Group(); p.position.set(0, .03, sd * .05); g.add(p); mesh(G.sph, m, -.02, 0, sd * .1, p, .08, .015, .11); return p; });
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.userData = { wings };
  return g;
}
export function makePopsicle() {
  const g = new THREE.Group();
  mesh(G.rbox, M(0xe8cfa0, { map: TX.wood, roughness: .7 }), 0, 0, 0, g, .06, .34, .025);
  const tex = canvasTex(128, 256, (gg, w, h) => { const c = ['#f0506e', '#ff9a4a', '#ffd84a', '#6ad07a', '#4aa8f0']; c.forEach((col, i) => { gg.fillStyle = col; gg.fillRect(0, i * h / 5, w, h / 5 + 1); }); });
  mesh(G.rbox, new THREE.MeshPhysicalMaterial({ map: tex, roughness: .25, clearcoat: 1, clearcoatRoughness: .05, emissive: 0x402018, emissiveIntensity: .25 }), 0, .32, 0, g, .24, .36, .1);
  return g;
}

// ───────────────────────── the magical garden: flowers to pick ─────────────────────────
export const FLOWER_KINDS = ['rose', 'tulip', 'daisy', 'sunflower', 'iris', 'pinkrose'];
export function makeFlower(kind) {
  const g = new THREE.Group(), stemM = M(0x3f8a3a, { roughness: .6 });
  tube(V3(0, 0, 0), V3(.02, .55, 0), .016, stemM, g);
  for (const sd of [1, -1]) { const l = mesh(G.sph, stemM, sd * .06, .2, 0, g, .07, .02, .03); l.rotation.z = sd * .6; }
  const head = new THREE.Group(); head.position.set(.02, .58, 0); g.add(head);
  if (kind === 'rose' || kind === 'pinkrose') {
    const c = kind === 'rose' ? 0xc8202e : 0xf08aa8, pm = skin(c, { roughness: .5, sheen: 1, sheenColor: new THREE.Color(0xffd0d8) });
    for (let ring = 0; ring < 3; ring++) { const n = 5 + ring, r = .03 + ring * .028; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + ring; const p = mesh(G.sph, pm, Math.cos(a) * r, .04 - ring * .02, Math.sin(a) * r, head, .045 + ring * .012, .05, .025); p.lookAt(head.position.clone().add(V3(Math.cos(a) * 2, 2.6 - ring, Math.sin(a) * 2))); } }
    mesh(G.sph, pm, 0, .05, 0, head, .03);
  } else if (kind === 'tulip') {
    const pm = skin(0xf2b81e, { roughness: .45, sheen: 1 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const p = mesh(G.sph, pm, Math.cos(a) * .035, .05, Math.sin(a) * .035, head, .045, .09, .03); p.rotation.set(Math.sin(a) * .25, -a, -Math.cos(a) * .25); }
  } else if (kind === 'daisy' || kind === 'sunflower') {
    const sun = kind === 'sunflower', pm = skin(sun ? 0xf6c21e : 0xfbfaf4, { roughness: .6 }), n = sun ? 16 : 12, R = sun ? .11 : .07;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const p = mesh(G.sph, pm, Math.cos(a) * R, 0, Math.sin(a) * R, head, R * .6, .008, R * .2); p.rotation.y = -a; }
    mesh(G.sph, M(sun ? 0x5a3418 : 0xf0b820, { roughness: .8 }), 0, .01, 0, head, R * .5, R * .25, R * .5);
    head.rotation.x = .5;
  } else {
    const pm = skin(0x7a4ac8, { roughness: .5, sheen: 1 });
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const up = mesh(G.sph, pm, Math.cos(a) * .02, .07, Math.sin(a) * .02, head, .025, .07, .02); up.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3);
      const dn = mesh(G.sph, pm, Math.cos(a + 1) * .06, .02, Math.sin(a + 1) * .06, head, .05, .02, .035); dn.rotation.y = -a - 1; }
    mesh(G.sph, M(0xf0c020), 0, .04, 0, head, .015);
  }
  g.userData = { head, kind };
  return g;
}

// ───────────────────────── Mama Bear ─────────────────────────
export function makeBear() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const furC = new THREE.Color(0x8a5634), lightC = new THREE.Color(0xd8a878);
  const fm = skin(0xffffff, { vertexColors: true, roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffd8b0) });
  const plain = skin(0x8a5634, { roughness: .8, sheen: 1, sheenColor: new THREE.Color(0xffd8b0) }), light = skin(0xd8a878, { roughness: .75 });
  // a flowery dress, then the bear inside it
  const floral = canvasTex(256, 256, (gg, w, h) => { gg.fillStyle = '#6a9ad0'; gg.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = rand(0, w), y = rand(0, h), c = ['#f4f1ea', '#f8c8d8', '#f6d860'][i % 3]; gg.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.256; gg.beginPath(); gg.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, 7); gg.fill(); } gg.fillStyle = '#f0b020'; gg.beginPath(); gg.arc(x, y, 3, 0, 7); gg.fill(); } });
  repeat(floral, 3, 2);
  const dress = skin(0xffffff, { map: floral, roughness: .85, sheen: .6, sheenColor: new THREE.Color(0xffffff) });
  const prof = [[.0, .25], [.5, .25], [.46, .6], [.38, 1.0], [.34, 1.3], [.3, 1.42], [0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 40), dress, 0, 0, 0, body);
  mesh(new THREE.TorusGeometry(.49, .025, 6, 40), M(0xf4f1ea), 0, .27, 0, body).rotation.x = Math.PI / 2; // a white hem
  const head = new THREE.Group(); head.position.set(.05, 1.78, 0); body.add(head);
  const headGeo = sculpt(v => { v.y *= .95; const f = Math.max(0, v.x); v.x *= 1 + .25 * f; }, 40, 30, (n, c) => c.copy(furC).lerp(lightC, sstep(.55, .9, n.x) * sstep(.25, -.35, n.y)));
  const hm = mesh(headGeo, fm, 0, 0, 0, head, .34, .32, .33);
  const hf = furShells(headGeo, { len: .1, den: 8, face: 1, faceDir: V3(1, -.2, 0).normalize() }); hf.scale.copy(hm.scale); head.add(hf);
  mesh(G.sph, light, .3, -.09, 0, head, .13, .1, .14);
  mesh(G.sph, M(0x2a1a14, { roughness: .3, clearcoat: .6 }), .42, -.06, 0, head, .045, .035, .055);
  strand(new THREE.CatmullRomCurve3([V3(.39, -.16, .08), V3(.42, -.19, 0), V3(.39, -.16, -.08)]), .012, .012, M(0x4a2418), head, 8, 4);
  const eyes = [];
  for (const sd of [1, -1]) {
    eyes.push(makeEye(head, V3(.24, .08, sd * .12), V3(.85, .08, sd * .5), .07, 0x6a3a18, plain, true));
    mesh(G.sph, plain, -.02, .27, sd * .22, head, .1, .1, .05); mesh(G.sph, light, .0, .27, sd * .235, head, .06, .06, .02);
    mesh(G.sph, M(0xf09a8a, { roughness: .8, transparent: true, opacity: .5 }), .28, -.03, sd * .2, head, .05, .03, .015);
  }
  const bloom = makeFlower('pinkrose'); bloom.userData.head.position.set(0, 0, 0); head.add(bloom.userData.head); bloom.userData.head.position.set(-.02, .24, .2); bloom.userData.head.scale.setScalar(1.2); // a rose by her ear
  mesh(G.sph, fm, .04, 1.55, 0, body, .2, .14, .2); // neck
  const arms = [1, -1].map(sd => { const p = new THREE.Group(); p.position.set(.04, 1.36, sd * .33); body.add(p);
    tube(V3(0, 0, 0), V3(.08, -.5, sd * .08), .09, plain, p); mesh(G.sph, light, .1, -.56, sd * .09, p, .1, .08, .09); return p; });
  for (const sd of [1, -1]) mesh(G.sph, plain, .08, .12, sd * .2, body, .17, .12, .14);
  noTinyShadows(g, .05);
  g.userData = { body, head, arms, eyes, blinkSt: {} };
  return g;
}
export { blink };
