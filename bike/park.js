// Joey's Bike Rides: Pinkytown Park and the unicorn ranch, the second course.
// A dirt path over rolling hills, a waterfall by a little bridge, a red barn and a paddock of unicorns.
import { THREE, V3, rand, clamp, lerp, sstep, canvasTex, repeat, M, paint, G, mesh, tube, strand, instanced, bake, bakeChunks, TX, signTex, tuftGeo, tuftMat, glowTex } from './core.js';
import { tree, leafM, BLOBS, GREENS } from './town.js';
import { makeHorse, COATS, makeFish, animHorse } from './chars.js';

export const P_X0 = -40, P_X1 = 470, FALLS_X = 100, RANCH_X = 258, GROCERY_X = 330, PSCHOOL_X = 410, PARK_Z = 6;
export const LEDGE = { x: FALLS_X - .2, y: 8.1, z: -11.25 }; // the lip at the top of the waterfall, where Joey jumps from
export const GATE_X = RANCH_X + 7.5;
const bumpF = (x, c, w) => { const d = (x - c) / w; return Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; };
// the height of the path: two little bumps, one big hill, one more bump; the bridge arches over the stream
export const pathH = x => .7 * bumpF(x, 28, 10) + .9 * bumpF(x, 58, 11) + 4.2 * bumpF(x, 168, 26) + .7 * bumpF(x, 222, 9) + 1.2 * bumpF(x, 372, 14);
export const bridgeH = x => .4 * bumpF(x, FALLS_X, 2.1);
export const PADDOCK = { x0: RANCH_X - 5, x1: RANCH_X + 23, z0: -17.5, z1: -6.2 };
export function parkH(x, z) {
  let h = pathH(x) * Math.exp(-(Math.max(0, Math.abs(z) - 3) ** 2) / 30);
  h += sstep(9, 30, Math.abs(z)) * (3 + 2 * Math.sin(x * .07 + (z > 0 ? 2 : 0)) + 1.2 * Math.sin(x * .19 + 2)) * (z > 0 ? .8 : 1) + sstep(5, 10, Math.abs(z)) * .35 * Math.sin(x * .3) * Math.sin(z * .5);
  if (x > PADDOCK.x0 - 3 && x < PADDOCK.x1 + 3 && z > PADDOCK.z0 - 2 && z < 0) h *= .15;
  const pd = Math.hypot(x - FALLS_X, z + 8.3);
  const carve = Math.max(sstep(3.9, 3.0, pd), z > -8.5 ? sstep(1.8, 1.15, Math.abs(x - FALLS_X)) : 0);
  return lerp(h, -.6, carve);
}
// the ground under a rider: the path (and the bridge deck) or the grass
export const parkGround = (x, z) => Math.abs(z) < 2.5 && Math.abs(x - FALLS_X) < 2.3 ? bridgeH(x) : parkH(x, z);
// where riding is not allowed: the stream (except the bridge), the pond and cliffs, the paddock
export function parkBlocked(x, z) {
  if (Math.abs(z) > PARK_Z || x < P_X0 + 3 || x > P_X1 - 3) return true;
  if (Math.abs(x - FALLS_X) < 2.3 && Math.abs(z) > 2.4) return true;
  if (Math.abs(x - FALLS_X) < 9 && z < -4.4) return true;
  if (x > PADDOCK.x0 - 1.5 && x < PADDOCK.x1 + 1.5 && z < -4.4) return true;
  if (Math.abs(x - 3) < 2.2 && Math.abs(z + 3.6) < .5) return true; // the park sign
  if ([GROCERY_X + 1, PSCHOOL_X + 1.5].some(c => Math.abs(x - c) < 4.5) && z < -4.9) return true; // porches
  return false;
}

const fallTex = canvasTex(64, 256, (g, w, h) => {
  g.fillStyle = 'rgba(190,225,240,.7)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${rand(.35, .9)})`; g.fillRect(rand(0, w), rand(0, h), rand(1.5, 4), rand(20, 70)); }
});
fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
const ripple = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7f9fae'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${rand(.1, .35)})`; g.lineWidth = rand(1, 2.5); g.beginPath(); const x = rand(0, w), y = rand(0, h); g.ellipse(x, y, rand(8, 26), rand(2, 5), 0, 0, 7); g.stroke(); }
});
ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
const rockM = M(0xffffff, { map: TX.rock, normalMap: TX.rockN, roughness: .9 });
function rock(parent, x, y, z, sx, sy, sz) {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, v = V3(), o = rand(0, 9);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .18 * Math.sin(v.x * 3 + o) * Math.sin(v.y * 4 + o) + .1 * Math.sin(v.z * 7 + o)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return mesh(g, rockM, x, y, z, parent, sx, sy, sz);
}

// a craggy mountain: a cone with ridges and a crooked top
function mountainGeo(k = 1) {
  const g = new THREE.ConeGeometry(1, 1, 40, 8), p = g.attributes.position, v = V3(), o = rand(0, 9);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), h = v.y + .5, n = 1 + k * (.12 * Math.sin(a * 5 + o) + .07 * Math.sin(a * 13 + o * 2) * (1 - h)); v.x *= n; v.z *= n; v.y += k * .04 * Math.sin(a * 7 + o); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
export function buildPark() {
  const P = new THREE.Group();
  const T0 = -110, T1 = 560, Z0 = -110, Z1 = 110, tufts = [];
  // ground out to the horizon, tinted by height
  const geo = new THREE.PlaneGeometry(T1 - T0, Z1 - Z0, (T1 - T0) / 1, (Z1 - Z0) / 2); geo.rotateX(-Math.PI / 2); geo.translate((T0 + T1) / 2, 0, (Z0 + Z1) / 2);
  const pos = geo.attributes.position, cols = [], c = new THREE.Color(), uvs = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = parkH(x, z); pos.setY(i, h); uvs.setXY(i, x / 5, z / 5);
    const n = Math.sin(x * .37 + z * .21) * .5 + Math.sin(x * .11 - z * .43) * .5;
    if (h < -.3) c.setRGB(.55, .5, .4); else c.setHSL(.24 + n * .02, .45, .62 + n * .05 - Math.min(Math.max(h, 0), 6) * .01);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const gtex = TX.grass.clone(); gtex.needsUpdate = true; gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping;
  mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: gtex, roughness: .95, envMapIntensity: .5 }), 0, 0, 0, P).castShadow = false;
  // the dirt path
  const pv = [], pu = [], pi = [];
  for (let x = P_X0 - 20; x <= P_X1 + 20; x++) { const y = pathH(x) + .035; pv.push(x, y, -2.3, x, y, 2.3); pu.push(x / 3, 0, x / 3, 1.5); }
  const N = (P_X1 - P_X0 + 40);
  for (let i = 0; i < N; i++) { const x = P_X0 - 20 + i; if (Math.abs(x + .5 - FALLS_X) < 2.2) continue; const a = i * 2; pi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); pgeo.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pgeo.setIndex(pi); pgeo.computeVertexNormals();
  mesh(pgeo, M(0xffffff, { map: TX.dirt, normalMap: TX.dirtN, roughness: .95 }), 0, 0, 0, P).castShadow = false;
  for (let x = P_X0 - 20; x < P_X1 + 20; x += .45) for (const s of [-1, 1]) if (Math.abs(x - FALLS_X) > 2.5 && Math.random() < .8) { const z = s * rand(2.25, 2.7); tufts.push([x, parkH(x, z) - .02, z, rand(.3, .45), rand(.2, .34), rand(.3, .45), rand(0, 6), [0xffffff, 0xe8f0d8, 0xd8e8c0][Math.random() * 3 | 0]]); }
  for (let i = 0; i < 5000; i++) { const x = rand(P_X0 - 30, P_X1 + 30), z = (Math.random() < .5 ? -1 : 1) * rand(2.8, 30); if (Math.abs(x - FALLS_X) < 4 && z > -12) continue; tufts.push([x, parkH(x, z) - .02, z, rand(.3, .5), rand(.18, .34), rand(.3, .5), rand(0, 6), [0xffffff, 0xe8f0d8, 0xd8e8c0][i % 3]]); }
  const wild = []; for (let i = 0; i < 900; i++) { const x = rand(P_X0, P_X1), z = (Math.random() < .5 ? -1 : 1) * rand(2.9, 14); if (Math.abs(x - FALLS_X) < 4 && z > -12) continue; wild.push([x, parkH(x, z) + .22, z, .05, .05, .05, 0, [0xf4f1ea, 0xf0c23a, 0xb8a0e0, 0xe8706a][i % 4]]); }

  // pond, stream and waterfall, under rock cliffs
  const water = new THREE.MeshStandardMaterial({ color: 0x6f9fb4, map: repeat(ripple.clone(), 3, 3), roughness: .05, metalness: .15, envMapIntensity: 1.6, transparent: true, opacity: .92 });
  water.map.needsUpdate = true;
  const pond = mesh(new THREE.CircleGeometry(3.8, 48), water, FALLS_X, -.2, -8.3, P); pond.rotation.x = -Math.PI / 2; pond.castShadow = false; pond.userData.keep = true;
  const sw = water.clone(); sw.map = repeat(ripple.clone(), 1, 14); sw.map.needsUpdate = true;
  const stream = mesh(new THREE.PlaneGeometry(2.7, 120), sw, FALLS_X, -.22, 52, P); stream.rotation.x = -Math.PI / 2; stream.castShadow = false; stream.userData.keep = true;
  rock(P, FALLS_X, 3.4, -15.8, 6.5, 4.6, 3.6); rock(P, FALLS_X - 6.5, 2.2, -13.8, 3.6, 3.4, 3.2); rock(P, FALLS_X + 6.8, 2.6, -14, 3.8, 3.8, 3.2);
  rock(P, FALLS_X - 3.5, 5.5, -15.5, 3.4, 2.8, 2.8); rock(P, FALLS_X + 3.6, 5.8, -15.6, 3.2, 3, 2.8); rock(P, FALLS_X, 7, -16.5, 4.4, 2.4, 3);
  for (let i = 0; i < 12; i++) { const a = rand(-.5, 3.6); rock(P, FALLS_X + Math.cos(a) * rand(3.6, 4.4), rand(-.1, .2), -8.3 - Math.sin(a) * rand(3.4, 4.1), rand(.4, .9), rand(.3, .6), rand(.4, .8)); }
  // stepping stones up the left side of the falls, and a flat diving rock at the top
  [[FALLS_X - 5.4, 1.0, -9.4, 1, .9, .9], [FALLS_X - 5.0, 2.6, -11.2, 1, .9, .9], [FALLS_X - 3.7, 4.3, -11.9, 1, .9, .85], [FALLS_X - 2.7, 5.9, -11.9, .9, .9, .8]].forEach(([x, y, z, a, b, c]) => rock(P, x, y, z, a, b, c));
  rock(P, FALLS_X - 1.9, 6.95, -12.7, .9, .7, .8); // one more step up
  // the lip: a flat rock at the top where the stream runs out and pours over
  mesh(G.rbox, rockM, FALLS_X, 7.75, -12.3, P, 3.6, .7, 2.2);
  const lipWater = mesh(new THREE.PlaneGeometry(2.9, 2.0), water, FALLS_X, 8.12, -12.15, P); lipWater.rotation.x = -Math.PI / 2; lipWater.castShadow = false; lipWater.userData.keep = true;
  const top = leafM(0x4a8838);
  for (const [x, y, z, s] of [[FALLS_X - 3.5, 7.6, -15.5, 1.3], [FALLS_X + 3.8, 7.9, -15.8, 1.2], [FALLS_X - 7, 5, -14, 1.1], [FALLS_X + 7.4, 5.6, -14.2, 1.1]]) mesh(BLOBS[Math.random() * 4 | 0], top, x, y, z, P, s * 1.6, s * .5, s * 1.4);
  tree(P, FALLS_X - 4.5, -16.5, 1, { y: 7.4 }); tree(P, FALLS_X + 4.8, -16.8, .9, { y: 7.6, pine: true }); tree(P, FALLS_X + 8, -15, 1, { y: 5.6 });
  const fallMat = new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, depthWrite: false, color: 0xf2fbff, roughness: .2, emissive: 0x9ab8c8, emissiveIntensity: .25 });
  const fall = mesh(new THREE.PlaneGeometry(3, 8.4), fallMat, FALLS_X, 3.9, -11.12, P); fall.castShadow = false; fall.userData.keep = true;
  const ft2 = fallTex.clone(); ft2.needsUpdate = true; ft2.repeat.set(1.3, .8);
  const fall2 = mesh(new THREE.PlaneGeometry(3.6, 8.4), new THREE.MeshStandardMaterial({ map: ft2, transparent: true, depthWrite: false, opacity: .5, roughness: .2 }), FALLS_X, 3.9, -11.02, P); fall2.castShadow = false; fall2.userData.keep = true;
  const foamG = new THREE.Group(); foamG.userData.keep = true; P.add(foamG);
  const foam = []; for (let i = 0; i < 9; i++) foam.push(mesh(BLOBS[i % 4], M(0xffffff, { roughness: .5 }), FALLS_X - 1.6 + i * .4, -.08, -10.7 + rand(-.25, .35), foamG, .35));
  const fish = makeFish(); fish.visible = false; P.add(fish); fish.userData.keep = true;
  const rainbow = new THREE.Group(); rainbow.position.set(FALLS_X, -.3, -10.5); rainbow.userData.keep = true; P.add(rainbow);
  [0xd94a4a, 0xe8913a, 0xe8c43a, 0x4fae58, 0x3f86d1, 0x6a55b8].forEach((col, i) => { const r = mesh(new THREE.TorusGeometry(4.6 - i * .2, .1, 8, 60, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, rainbow); r.castShadow = false; });
  // the wooden bridge
  const wood = [M(0xb8865a, { map: TX.wood, roughness: .8 }), M(0xa4764c, { map: TX.wood, roughness: .8 })], post = M(0x7a5236, { map: TX.wood, roughness: .8 });
  for (let i = 0; i < 12; i++) { const x = FALLS_X - 2.05 + i * .37, y = bridgeH(x), sl = (bridgeH(x + .05) - bridgeH(x - .05)) / .1; const pl = mesh(G.box, wood[i % 2], x, y - .05, 0, P, .35, .1, 5.2); pl.rotation.z = Math.atan(sl); }
  for (const sd of [-1, 1]) {
    const tops = [];
    for (let i = 0; i < 5; i++) { const x = FALLS_X - 1.9 + i * .95, y = bridgeH(x); mesh(G.box, post, x, y + .32, sd * 2.5, P, .12, .66, .12); tops.push(V3(x, y + .66, sd * 2.5)); }
    strand(new THREE.CatmullRomCurve3(tops), .05, .05, post, P, 20, 8);
  }
  // trees, natural greens with a few in blossom; leave the camera's view open at the stops
  const open = (x, z) => (z > 0 && [FALLS_X, RANCH_X + 4, -3, GROCERY_X, PSCHOOL_X].some(s => Math.abs(x - s) < 13)) || (z < 0 && z > -22 && [GROCERY_X, PSCHOOL_X].some(s => Math.abs(x - s) < 9)) || (Math.abs(x - FALLS_X) < 11 && z < 0 && z > -19) || (x > PADDOCK.x0 - 4 && x < PADDOCK.x1 + 6 && z < 0 && z > -28);
  for (let x = P_X0; x < P_X1; x += rand(3, 5.5)) for (const side of [-1, 1]) {
    const z = side * rand(7, 24); if (open(x, z)) continue;
    tree(P, x, z, rand(.9, 1.35), { y: parkH(x, z) - .05, pine: Math.random() < .25, color: Math.random() < .08 ? 0xe8b4c0 : undefined });
  }
  for (let x = P_X0; x < P_X1; x += rand(7, 12)) { const z = (Math.random() < .5 ? -1 : 1) * rand(3.3, 5.5); if (open(x, z) || parkBlocked(x, z) && Math.abs(z) < 5 && Math.abs(x - FALLS_X) < 10) continue; rock(P, x, parkH(x, z), z, rand(.3, .6), rand(.2, .4), rand(.3, .5)); }
  // toadstools here and there
  for (let x = P_X0; x < P_X1; x += rand(10, 16)) { const z = (Math.random() < .5 ? -1 : 1) * rand(6.4, 9); if (open(x, z)) continue; const g = new THREE.Group(); g.position.set(x, parkH(x, z), z); g.scale.setScalar(rand(.35, .55)); P.add(g);
    mesh(new THREE.CylinderGeometry(.12, .16, .8, 12), M(0xf2eadc), 0, .4, 0, g); mesh(new THREE.SphereGeometry(.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint(0xb8302a), 0, .75, 0, g, 1, .7, 1);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, e = .6 + (i % 2) * .3; mesh(G.sphLo, M(0xf6f2ea), Math.cos(a) * Math.sin(e) * .5, .75 + Math.cos(e) * .35, Math.sin(a) * Math.sin(e) * .5, g, .06, .03, .06); } }
  // far mountains, blue with snow
  for (let x = P_X0 - 80; x < P_X1 + 100; x += rand(30, 44)) for (const side of [-1, 1]) {
    const r = rand(22, 32), h = rand(16, 26), z = side * rand(95, 115);
    mesh(mountainGeo(), M(0x6c7f96, { roughness: 1 }), x, h / 2 - 2, z, P, r, h, r).castShadow = false;
    mesh(mountainGeo(.5), M(0xf2f4f8, { roughness: 1 }), x, h - 2 - h * .14, z, P, r * .3, h * .29, r * .3).castShadow = false;
  }
  // the park sign at the start
  { const g = new THREE.Group(); g.position.set(3, 0, -3.6); P.add(g);
    for (const sd of [-1, 1]) mesh(G.cyl8, post, sd * 1.7, 1.1, 0, g, .1, 2.2, .1);
    mesh(G.box, M(0x8a5a36, { roughness: .8 }), 0, 2.05, 0, g, 3.9, 1.05, .12);
    mesh(new THREE.PlaneGeometry(3.7, .9), new THREE.MeshStandardMaterial({ map: signTex('PINKYTOWN PARK', '#8a5a36', '#f4e8cc', 512, 124, 56, { wood: true, shadow: 'rgba(40,20,10,.6)' }), roughness: .8 }), 0, 2.05, .065, g).castShadow = false;
    mesh(G.box, M(0x6a4228), 0, 2.62, 0, g, 4.1, .1, .2);
  }
  // the ranch: a red barn, a wooden paddock, hay, a water trough, and unicorns
  const posts = [], rails = [];
  const fenceLine = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.2), ang = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); posts.push([x, parkH(x, z) + .6, z, .14, 1.25, .14]); }
    for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + .5) / n), z = lerp(z0, z1, (i + .5) / n), y = parkH(x, z); for (const ry of [.45, .9]) rails.push([x, y + ry, z, L / n + .12, .12, .05, ang]); }
  };
  const f = { x0: PADDOCK.x0 - .8, x1: PADDOCK.x1 + .8, z0: PADDOCK.z0 - .8, z1: PADDOCK.z1 + 1.6 };
  fenceLine(f.x0, f.z1, GATE_X - 1.6, f.z1); fenceLine(GATE_X + 1.6, f.z1, f.x1, f.z1); fenceLine(f.x0, f.z0, f.x1, f.z0);
  for (const sd of [-1, 1]) posts.push([GATE_X + sd * 1.6, parkH(GATE_X, f.z1) + .8, f.z1, .2, 1.6, .2]); fenceLine(f.x0, f.z0, f.x0, f.z1); fenceLine(f.x1, f.z0, f.x1, f.z1);
  instanced(G.box, M(0x8a6444, { map: TX.wood, roughness: .85 }), posts, P); instanced(G.box, M(0x9a7454, { map: TX.wood, roughness: .85 }), rails, P);
  { const g = new THREE.Group(); g.position.set(RANCH_X - 4.6, 0, -3.5); P.add(g);
    for (const sd of [-1, 1]) mesh(G.cyl8, post, sd * 1.8, 1.25, 0, g, .11, 2.5, .11);
    mesh(G.box, M(0x8a5a36), 0, 2.25, 0, g, 4.1, 1.05, .12);
    mesh(new THREE.PlaneGeometry(3.9, .9), new THREE.MeshStandardMaterial({ map: signTex('UNICORN RANCH', '#8a5a36', '#f4e8cc', 512, 124, 56, { wood: true, shadow: 'rgba(40,20,10,.6)' }), roughness: .8 }), 0, 2.25, .065, g).castShadow = false;
    mesh(G.box, M(0x6a4228), 0, 2.82, 0, g, 4.3, .1, .2);
  }
  { const g = new THREE.Group(); g.position.set(RANCH_X + 19, 0, -24); P.add(g);
    const red = M(0xffffff, { map: TX.wood, color: 0xa83a2c, roughness: .8 }), white = M(0xf4f1ea, { roughness: .6 });
    mesh(G.box, red, 0, 2.6, 0, g, 9, 5.2, 7);
    const tri = new THREE.Shape(); tri.moveTo(-4.9, 0); tri.lineTo(-3.6, 2); tri.lineTo(0, 3.4); tri.lineTo(3.6, 2); tri.lineTo(4.9, 0); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 7.4, bevelEnabled: false }), M(0x4a4e58, { roughness: .8 }), 0, 5.2, -3.7, g);
    mesh(new THREE.ExtrudeGeometry(tri, { depth: .1, bevelEnabled: false }), red, 0, 5.2, 3.5, g, .97, .95, 1);
    mesh(G.box, white, 0, 1.6, 3.52, g, 3.4, 3.2, .06); mesh(G.box, red, 0, 1.6, 3.56, g, 3, 2.9, .05);
    for (const sd of [-1, 1]) { const b = mesh(G.box, white, 0, 1.6, 3.6, g, 4.1, .16, .05); b.rotation.z = sd * .76; }
    mesh(G.box, white, 0, 6.3, 3.6, g, 1.4, 1.1, .06); mesh(G.box, M(0x2a2420), 0, 6.3, 3.62, g, 1.1, .8, .04);
    for (const sd of [-1, 1]) mesh(G.box, white, sd * 4.52, 2.6, 3.5, g, .14, 5.2, .1);
    mesh(G.cone, M(0x2a2a30, { metalness: .6 }), 0, 9.1, 0, g, .25, .7, .25);
    for (let i = 0; i < 5; i++) { const h = mesh(G.cyl, M(0xd8b060, { roughness: 1 }), -6.5 + (i % 3) * 1.3, .45 + (i > 2 ? .9 : 0), 4.5, g, .45, 1.1, .45); h.rotation.x = Math.PI / 2; }
  }
  mesh(G.box, post, RANCH_X + 8, .3, -15.5, P, 2.4, .6, .8); mesh(G.box, M(0x6f9fb4, { roughness: .1, metalness: .2 }), RANCH_X + 8, .58, -15.5, P, 2.2, .05, .6);
  // the general store: a false front with a painted sign, a striped awning, big windows, crates of fruit and a milk crate
  const store = {};
  { const gy = parkH(GROCERY_X, -6.5), g = new THREE.Group(); g.position.set(GROCERY_X + 1, gy, -10); P.add(g);
    const sid = TX.siding.clone(); sid.needsUpdate = true; repeat(sid, 5, 3);
    const wallM = M(0xe8dcc0, { map: sid, roughness: .85 }), trim = M(0xf4f1ea, { roughness: .6 }), green = M(0x2f5a3e, { roughness: .6 }), woodP = M(0xa4764c, { map: TX.wood, roughness: .8 });
    mesh(G.box, wallM, 0, 1.9, 0, g, 7, 3.8, 5);
    mesh(G.box, wallM, 0, 2.6, 2.48, g, 7.6, 5.2, .1); // false front
    mesh(G.box, green, 0, 4.4, 2.56, g, 6.4, 1, .06);
    mesh(new THREE.PlaneGeometry(6.2, .9), new THREE.MeshStandardMaterial({ map: signTex('GROCERY', '#2f5a3e', '#f4e8c8', 640, 96, 70, { family: 'Georgia, serif', shadow: 'rgba(0,0,0,.4)' }), roughness: .6 }), 0, 4.4, 2.6, g).castShadow = false;
    for (const x of [-3.7, 3.7]) mesh(G.box, trim, x, 2.6, 2.5, g, .16, 5.2, .14);
    mesh(G.box, trim, 0, 5.24, 2.5, g, 7.8, .14, .18);
    for (const sd of [-1, 1]) { mesh(G.box, trim, sd * 2.1, 1.65, 2.55, g, 2.4, 1.8, .08); mesh(G.box, M(0x7e9cb2, { roughness: .06, metalness: .35, envMapIntensity: 1.5 }), sd * 2.1, 1.65, 2.6, g, 2.2, 1.6, .04); mesh(G.box, trim, sd * 2.1, 1.65, 2.63, g, .05, 1.6, .02); }
    mesh(G.box, green, 0, 1.4, 2.56, g, 1.2, 2.2, .06); mesh(G.box, M(0x7e9cb2, { roughness: .06, metalness: .35 }), 0, 1.75, 2.6, g, .8, .9, .02);
    const stripes = canvasTex(256, 64, (gg, w, h) => { for (let i = 0; i < 8; i++) { gg.fillStyle = i % 2 ? '#f4f1ea' : '#2f7a4e'; gg.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
    const aw = mesh(new THREE.BoxGeometry(6.8, .05, 1.6), M(0xffffff, { map: stripes, roughness: .8 }), 0, 2.95, 3.3, g); aw.rotation.x = .38;
    mesh(G.box, woodP, 0, .2, 3.6, g, 7.6, .2, 2.2); for (let i = 0; i < 2; i++) mesh(G.box, woodP, 0, .07 + i * .1, 4.85 - i * .2, g, 1.6, .1, .3);
    for (const x of [-3.6, 3.6]) mesh(G.cyl8, trim, x, 1.6, 4.55, g, .07, 2.8, .07);
    // crates of apples, oranges and cabbages, a barrel, a milk crate
    const crate = M(0xc89a62, { map: TX.wood, roughness: .85 });
    [[-2.6, 0xc8302a], [-1.6, 0xe8902a], [2.0, 0x6aa84f]].forEach(([x, c]) => { mesh(G.box, crate, x, .55, 4.0, g, .8, .5, .55); const fr = []; for (let i = 0; i < 14; i++) fr.push([x + rand(-.32, .32), .85 + rand(0, .1), 4.0 + rand(-.2, .2), .09, .09, .09]); instanced(G.sphLo, M(c, { roughness: .45, clearcoat: .4 }), fr, g, false); });
    mesh(G.cyl, crate, 3.1, .75, 3.9, g, .35, .9, .35); for (const y of [.45, 1.05]) mesh(new THREE.TorusGeometry(.355, .02, 6, 24), M(0x3a3438, { metalness: .5 }), 3.1, y, 3.9, g).rotation.x = Math.PI / 2;
    mesh(G.box, M(0x2f5f9a, { roughness: .5 }), 1.0, .5, 4.1, g, .6, .4, .45);
    const chalk = mesh(new THREE.PlaneGeometry(.7, .9), new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, (gg, w, h) => { gg.fillStyle = '#2a2e2c'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#a07a4a'; gg.lineWidth = 10; gg.strokeRect(0, 0, w, h); gg.fillStyle = '#f4f1ea'; gg.font = '700 26px Georgia, serif'; gg.textAlign = 'center'; gg.fillText('FRESH', w / 2, 60); gg.fillText('MILK', w / 2, 95); gg.font = '22px Georgia, serif'; gg.fillText('today', w / 2, 130); }), roughness: .9 }), -3.0, .9, 4.7, g); chalk.rotation.x = -.2;
    store.door = V3(GROCERY_X + 1, gy + .3, -6.8);
  }
  // the country schoolhouse: red boards, white trim, a bell in a little tower, a flag
  const pschool = {};
  { const gy = parkH(PSCHOOL_X, -7), g = new THREE.Group(); g.position.set(PSCHOOL_X + 1.5, gy, -11); P.add(g);
    const red = M(0xffffff, { map: TX.wood, color: 0xa83a2c, roughness: .8 }), white = M(0xf4f1ea, { roughness: .6 }), roof = M(0x4a4e58, { roughness: .85 });
    mesh(G.box, red, 0, 1.9, 0, g, 6, 3.8, 8);
    const tri = new THREE.Shape(); tri.moveTo(-3.3, 0); tri.lineTo(3.3, 0); tri.lineTo(0, 2.2); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 8.4, bevelEnabled: false }), roof, 0, 3.8, -4.2, g);
    mesh(new THREE.ExtrudeGeometry(tri, { depth: .1, bevelEnabled: false }), red, 0, 3.8, 3.95, g, .9, .9, 1);
    for (const x of [-3, 3]) mesh(G.box, white, x, 1.9, 4.02, g, .16, 3.8, .1);
    mesh(G.box, white, 0, 1.25, 4.04, g, 1.7, 2.5, .06); for (const sd of [-1, 1]) mesh(G.box, M(0x7a2a22, { roughness: .6 }), sd * .38, 1.2, 4.08, g, .7, 2.3, .04);
    for (const sd of [-1, 1]) { mesh(G.box, white, sd * 2, 2.1, 4.04, g, 1.1, 1.4, .06); mesh(G.box, M(0x7e9cb2, { roughness: .06, metalness: .35 }), sd * 2, 2.1, 4.07, g, .9, 1.2, .03); }
    mesh(G.box, M(0xd9cfb8, { roughness: .9 }), 0, .15, 4.9, g, 2.6, .3, 1.6);
    mesh(G.box, white, 0, 6.6, 2.6, g, 1.3, 1.2, 1.3); for (const [x, z] of [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]]) mesh(G.box, white, x, 7.6, 2.6 + z, g, .16, .9, .16);
    mesh(G.cone, roof, 0, 8.6, 2.6, g, 1.05, 1.2, 1.05).rotation.y = Math.PI / 4;
    const bell = new THREE.Group(); bell.position.set(0, 8.0, 2.6); bell.userData.keep = true; g.add(bell);
    mesh(new THREE.CylinderGeometry(.14, .38, .6, 20, 1, true), M(0xc8962a, { metalness: .85, roughness: .3, side: THREE.DoubleSide }), 0, -.32, 0, bell);
    pschool.bell = bell;
    const sign = mesh(new THREE.PlaneGeometry(2.4, .5), new THREE.MeshStandardMaterial({ map: signTex('SCHOOL', '#f4f1ea', '#2a2e3a', 512, 104, 70, { family: 'Georgia, serif' }), roughness: .6 }), 0, 4.6, 4.06, g); sign.castShadow = false;
    mesh(G.cyl, M(0xdddddd, { metalness: .7, roughness: .3 }), -4.4, 3.5, 4.5, g, .06, 7, .06);
    pschool.door = V3(PSCHOOL_X + 1.5, gy + .3, -6.4);
  }
  // the two saddled horses wait in the paddock, by the gate: pink for Joey, yellow for Wazzy
  const mounts = {
    pink: makeHorse({ coat: 0xf2a2c2, mane: [0xd8487e, 0xfbe0ec], horn: false, saddle: 0x2f5f9a }, 1.25),
    yellow: makeHorse({ coat: 0xf2cc58, mane: [0xfff2c8, 0xc8962a], horn: false, saddle: 0xb8302a }, 1.25),
  };
  const tm = instanced(tuftGeo, tuftMat, tufts, P, false); tm.frustumCulled = false;
  bakeChunks(P);
  Object.values(mounts).forEach(h => P.add(h));

  const herd = COATS.map((cfg, i) => {
    const s = cfg.baby ? .72 : rand(1.12, 1.25);
    const g = makeHorse(cfg, s); P.add(g);
    return { g, s, x: 0, z: 0, tx: 0, tz: 0, ph: rand(0, 6), state: 'walk', t: 0, hop: 0, rear: 0, pitch: cfg.baby ? 1.5 : rand(.85, 1.15), yaw: 0, greet: null };
  });
  const pickSpot = u => { u.tx = rand(PADDOCK.x0 + 1, PADDOCK.x1 - 1); u.tz = rand(PADDOCK.z0 + 1, PADDOCK.z1 - .5); };
  // a few butterflies near the path
  const bfs = []; for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: [0xf0a030, 0xf4f1ea, 0x6a9ad8][i % 3], side: THREE.DoubleSide, roughness: .6 });
    const wings = [1, -1].map(s => { const w = new THREE.Mesh(new THREE.CircleGeometry(.08, 10), m); w.geometry.translate(0, 0, 0); const p = new THREE.Group(); p.add(w); w.position.z = s * .07; w.rotation.x = Math.PI / 2; g.add(p); return p; });
    g.userData = { wings, ph: rand(0, 6), cx: rand(P_X0, P_X1), cz: rand(-5, 5) }; P.add(g); bfs.push(g);
  }
  return {
    group: P, fall, fish, rainbow, foam, herd, stream, pond, mounts, store, pschool,
    reset() {
      herd.forEach(u => { u.x = rand(PADDOCK.x0 + 1, PADDOCK.x1 - 1); u.z = rand(PADDOCK.z0 + 1, PADDOCK.z1 - .5); pickSpot(u); u.greet = null; u.state = 'walk'; u.hop = u.rear = 0; });
      rainbow.children.forEach(r => r.material.opacity = 0); fish.visible = false;
      [[mounts.pink, GATE_X - .8, -7.6], [mounts.yellow, GATE_X + 1.4, -8.4]].forEach(([h, x, z]) => { if (h.parent !== P) P.add(h); h.userData.seat.clear(); h.userData.bag.children.filter(c => c.userData.milk).forEach(c => h.userData.bag.remove(c)); h.position.set(x, parkH(x, z), z); h.rotation.set(0, -Math.PI / 2, 0); h.userData.body.position.set(0, 0, 0); h.userData.body.rotation.set(0, 0, 0); });
    },
    update(t, dt, near) {
      fallTex.offset.y += dt * 1.1; ft2.offset.y += dt * .8; water.map.offset.x += dt * .01; sw.map.offset.y -= dt * .25;
      foam.forEach((m, i) => m.scale.setScalar(.33 + Math.sin(t * 6 + i * 1.7) * .08));
      bfs.forEach(b => { const u = b.userData; if (Math.abs(u.cx - near.x) > 30) u.cx = near.x + rand(-25, 25);
        b.position.set(u.cx + Math.sin(t * .4 + u.ph) * 4, parkH(u.cx, u.cz) + 1.2 + Math.sin(t * 1.3 + u.ph) * .5, u.cz + Math.cos(t * .5 + u.ph) * 2);
        b.rotation.y = t * .4 + u.ph; u.wings.forEach((w, i) => w.rotation.x = (i ? -1 : 1) * Math.sin(t * 22 + u.ph) * .9); });
      herd.forEach(u => {
        if (u.greet) { u.tx = u.greet[0]; u.tz = u.greet[1]; }
        const dx = u.tx - u.x, dz = u.tz - u.z, d = Math.hypot(dx, dz);
        let v = 0, face = u.yaw;
        if (u.state === 'graze') { u.t -= dt; if (u.t <= 0) { u.state = 'walk'; pickSpot(u); } }
        else if (d > .25) { v = u.greet ? 2.6 : 1.1; const k = Math.min(d, v * dt) / d; u.x += dx * k; u.z += dz * k; u.yaw = face = Math.atan2(-dz, dx); }
        else if (u.greet) face = -Math.PI / 2;
        else { u.state = 'graze'; u.t = rand(2, 5); }
        u.g.rotation.y = lerpA(u.g.rotation.y, face, Math.min(1, dt * 5));
        u.ph += dt * (v * 5.5 / u.s);
        const sw = Math.min(1, v) * .5, ud = u.g.userData;
        ud.legs.forEach((l, i) => l.rotation.z = Math.sin(u.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * sw);
        ud.body.position.y = Math.abs(Math.sin(u.ph)) * .06 * Math.min(1, v);
        ud.body.rotation.z = u.rear;
        ud.head.rotation.z = -.35 + (u.state === 'graze' ? -1.0 + Math.sin(t * 3 + u.ph) * .08 : Math.sin(t * 2 + u.ph) * .05);
        ud.tail.rotation.y = Math.sin(t * 3 + u.ph) * .25;
        u.g.position.set(u.x, parkH(u.x, u.z) + u.hop, u.z);
        animHorse(u.g, t);
      });
    },
  };
}
function lerpA(a, b, k) { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }
