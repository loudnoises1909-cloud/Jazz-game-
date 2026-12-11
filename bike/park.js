// Joey's Bike Rides: Pinkytown Park and the unicorn ranch, the second course.
// A dirt path over rolling hills, a waterfall by a little bridge, a red barn and a paddock of unicorns.
import { THREE, V3, rand, clamp, lerp, sstep, canvasTex, repeat, M, paint, G, mesh, tube, strand, instanced, bake, bakeChunks, TX, signTex, tuftGeo, tuftMat, glowTex } from './core.js';
import { tree, leafM, BLOBS, GREENS } from './town.js';
import { makeHorse, COATS, makeFish, animHorse, makeFlower, FLOWER_KINDS, makeBird, makeMilkCarrier } from './chars.js';

export const P_X0 = -40, P_X1 = 610, FALLS_X = 100, RANCH_X = 258, GROCERY_X = 330, TREE_X = 400, GARDEN_X = 470, HOME_X = 545, PARK_Z = 6;
export const TREE = { x: TREE_X + 1, z: -9.5 };
export const LEDGE = { x: FALLS_X - .2, y: 8.1, z: -11.25 }; // the lip at the top of the waterfall, where Joey jumps from
export const GATE_X = RANCH_X + 7.5;
const bumpF = (x, c, w) => { const d = (x - c) / w; return Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; };
// the height of the path: two little bumps, one big hill, one more bump; the bridge arches over the stream
export const pathH = x => .7 * bumpF(x, 28, 10) + .9 * bumpF(x, 58, 11) + 4.2 * bumpF(x, 168, 26) + .7 * bumpF(x, 222, 9) + 1.2 * bumpF(x, 366, 14) + 2.2 * bumpF(x, 508, 16);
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
  if ([GROCERY_X + 1, HOME_X + 1].some(c => Math.abs(x - c) < 4.5) && z < -4.9) return true; // porches
  if (Math.abs(x - TREE.x) < 3 && z < -6.5) return true; // the big tree
  if (Math.abs(x - GARDEN_X - 1) < 7 && z < -4.6) return true; // the garden beds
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
  const T0 = -110, T1 = 720, Z0 = -110, Z1 = 110, tufts = [];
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
  const open = (x, z) => (z > 0 && [FALLS_X, RANCH_X + 4, -3, GROCERY_X, TREE_X, GARDEN_X, HOME_X].some(s => Math.abs(x - s) < 13)) || (z < 0 && z > -24 && [GROCERY_X, TREE_X, GARDEN_X, HOME_X].some(s => Math.abs(x - s) < 10)) || (Math.abs(x - FALLS_X) < 11 && z < 0 && z > -19) || (x > PADDOCK.x0 - 4 && x < PADDOCK.x1 + 6 && z < 0 && z > -28);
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
    { const cr = makeMilkCarrier(); cr.position.set(1.0, .3, 4.1); cr.scale.setScalar(1.3); g.add(cr); const cr2 = makeMilkCarrier(); cr2.position.set(1.0, .9, 4.05); cr2.rotation.y = .2; cr2.scale.setScalar(1.3); g.add(cr2); }
    const chalk = mesh(new THREE.PlaneGeometry(.7, .9), new THREE.MeshStandardMaterial({ map: canvasTex(128, 160, (gg, w, h) => { gg.fillStyle = '#2a2e2c'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#a07a4a'; gg.lineWidth = 10; gg.strokeRect(0, 0, w, h); gg.fillStyle = '#f4f1ea'; gg.font = '700 26px Georgia, serif'; gg.textAlign = 'center'; gg.fillText('FRESH', w / 2, 60); gg.fillText('MILK', w / 2, 95); gg.font = '22px Georgia, serif'; gg.fillText('today', w / 2, 130); }), roughness: .9 }), -3.0, .9, 4.7, g); chalk.rotation.x = -.2;
    store.door = V3(GROCERY_X + 1, gy + .3, -6.8);
  }
  // the magical tree: a giant trunk with five branches to climb, a canopy in blossom, fireflies
  const magic = { steps: [] };
  { const tx = TREE.x, tz = TREE.z, gy = parkH(tx, tz), g = new THREE.Group(); g.position.set(tx, gy, tz); P.add(g);
    const bark = M(0xffffff, { map: TX.bark, normalMap: TX.barkN, roughness: .95, color: 0xa07a5a });
    strand(new THREE.CatmullRomCurve3([V3(0, -.3, 0), V3(.2, 4, 0), V3(-.2, 8, .1), V3(0, 12, 0)]), 1.25, .55, bark, g, 16, 18);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; strand(new THREE.CatmullRomCurve3([V3(0, .8, 0), V3(Math.cos(a) * 1.4, .2, Math.sin(a) * 1.4), V3(Math.cos(a) * 2.2, -.2, Math.sin(a) * 2.2)]), .45, .12, bark, g, 8, 8); }
    // the climbing branches zig-zag up the front, each with a flat pad to stand on
    const pads = [[-1.9, 2.2, 1.5], [1.8, 4.1, 1.7], [-1.7, 6.0, 1.8], [1.6, 7.9, 1.7], [0, 9.9, 1.5]];
    pads.forEach(([x, y, z], i) => {
      strand(new THREE.CatmullRomCurve3([V3(0, y - .5, 0), V3(x * .55, y - .2, z * .5), V3(x * 1.1, y - .15, z)]), .32, .2, bark, g, 10, 10);
      const pad = mesh(G.rbox, bark, x, y - .14, z, g, 1.3, .26, 1.0);
      magic.steps.push({ pos: V3(tx + x, gy + y, tz + z), pad });
    });
    // a big crown of leaves and blossoms around the back and the sides, open at the front
    const cols = [0x5aa848, 0x6ab84e, 0xf0a8c8, 0xd8b0f0, 0x4f9a3e];
    for (let i = 0; i < 26; i++) { const a = rand(-.4, Math.PI + .4), r = rand(2.2, 4.6), y = rand(8, 14.5); const x = Math.cos(a) * r, z = -Math.sin(a) * r * .9 - .4;
      mesh(BLOBS[i % 4], leafM(cols[i % 5]), x, y, z, g, rand(1.4, 2.2), rand(1.1, 1.6), rand(1.4, 2.0)); }
    for (let i = 0; i < 60; i++) { const a = rand(0, Math.PI * 2), r = rand(1.5, 4.5); mesh(G.sphLo, M([0xfff2a0, 0xffc8e0, 0xc8f0ff][i % 3], { emissive: [0xffe060, 0xff90c0, 0x80d8ff][i % 3], emissiveIntensity: 1.2 }), Math.cos(a) * r, rand(3, 14), Math.sin(a) * r * .8, g, .06); }
    magic.top = V3(tx, gy + 9.9, tz + 1.5);
  }
  // the magical garden: an arch of roses, hedges, flower beds, a birdbath, and big flowers to pick at the front
  const garden = { picks: [] };
  { const gx = GARDEN_X + 1, gy = parkH(gx, -7), g = new THREE.Group(); g.position.set(gx, gy, -9); P.add(g);
    const hedge = leafM(0x3f7a36), white = M(0xf4f1ea, { roughness: .6 }), soil = M(0x5a4030, { roughness: 1 });
    for (const sd of [-1, 1]) { mesh(G.rbox, hedge, sd * 6.5, .55, 0, g, .9, 1.1, 8); mesh(G.rbox, hedge, sd * 4, .55, -4, g, 5.5, 1.1, .9); }
    // a white arch covered in climbing roses
    const archC = new THREE.CatmullRomCurve3([V3(-1.3, 0, 3.6), V3(-1.3, 2.4, 3.6), V3(0, 3.3, 3.6), V3(1.3, 2.4, 3.6), V3(1.3, 0, 3.6)]);
    strand(archC, .07, .07, white, g, 30, 8);
    for (let i = 0; i < 30; i++) { const pt = archC.getPointAt(rand(.05, .95)); mesh(G.sphLo, M([0xc8202e, 0xf08aa8, 0xf4f1ea][i % 3], { roughness: .5 }), pt.x + rand(-.15, .15), pt.y, pt.z + rand(-.15, .15), g, .1); mesh(BLOBS[i % 4], hedge, pt.x, pt.y, pt.z - .05, g, .14); }
    // beds of flowers
    const beds = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const bx = (c ? 1 : -1) * 3, bz = -2.6 + r * 1.6; mesh(G.box, soil, bx, .06, bz, g, 4.2, .12, 1.1); for (let i = 0; i < 26; i++) beds.push([gx + bx + rand(-1.9, 1.9), gy + .3, -9 + bz + rand(-.4, .4), .09, .09, .09, 0, [0xc8202e, 0xf08aa8, 0xf6c21e, 0xfbfaf4, 0x7a4ac8, 0xff8a3a][(r * 2 + c + i) % 6]]); }
    instanced(G.sphLo, M(0xffffff, { roughness: .5 }), beds, P, false);
    mesh(G.cyl, white, 0, .5, -1, g, .12, 1, .12); mesh(new THREE.CylinderGeometry(.6, .3, .2, 24), white, 0, 1.05, -1, g); mesh(G.cyl, M(0x7fb8d0, { roughness: .05, metalness: .2 }), 0, 1.12, -1, g, .5, .02, .5);
    // the big flowers to pick, along the front
    FLOWER_KINDS.forEach((k, i) => { const f = makeFlower(k); f.scale.setScalar(1.7); f.position.set(-3.1 + i * 1.25, .1, 4.25); g.add(f); f.userData.home = { parent: g, pos: f.position.clone() }; f.userData.keep = true; garden.picks.push(f); });
    mesh(G.box, soil, 0, .06, 4.25, g, 8, .12, .7);
    garden.stand = V3(gx, gy, -3.6);
  }
  // home: a cottage with a porch, flower boxes, a picket fence and a front yard full of flowers
  const home = {};
  { const hx = HOME_X + 1, gy = parkH(hx, -8), g = new THREE.Group(); g.position.set(hx, gy, -12); P.add(g);
    const sid = TX.siding.clone(); sid.needsUpdate = true; repeat(sid, 4, 3);
    const wallM = M(0xf2dcb0, { map: sid, roughness: .85 }), trim = M(0xf8f6f0, { roughness: .6 }), roofM = M(0x8a4a3a, { roughness: .85 });
    mesh(G.box, wallM, 0, 2, 0, g, 7, 4, 5.5);
    const tri = new THREE.Shape(); tri.moveTo(-3.9, 0); tri.lineTo(3.9, 0); tri.lineTo(0, 2.6); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 6, bevelEnabled: false }), roofM, 0, 4, -3, g);
    mesh(new THREE.ExtrudeGeometry(tri, { depth: .1, bevelEnabled: false }), wallM, 0, 4, 2.76, g, .88, .88, 1);
    mesh(G.cyl, trim, 0, 5.1, 2.86, g, .45, .06, .45).rotation.x = Math.PI / 2; mesh(G.cyl, M(0x7e9cb2, { roughness: .06, metalness: .35 }), 0, 5.1, 2.9, g, .36, .04, .36).rotation.x = Math.PI / 2;
    mesh(G.box, M(0xa8584a), 2.2, 5.4, -1, g, .6, 2.4, .6);
    mesh(G.box, trim, 0, 1.2, 2.78, g, 1.1, 2.3, .08); mesh(G.box, M(0x3a6a8a, { roughness: .4, clearcoat: .5 }), 0, 1.18, 2.8, g, .9, 2.1, .06); mesh(G.sph, M(0xd8b048, { metalness: .9, roughness: .25 }), .32, 1.15, 2.86, g, .05);
    for (const sd of [-1, 1]) {
      mesh(G.box, trim, sd * 2.2, 2.1, 2.78, g, 1.3, 1.5, .08); mesh(G.box, M(0x7e9cb2, { roughness: .06, metalness: .35, envMapIntensity: 1.5 }), sd * 2.2, 2.1, 2.82, g, 1.1, 1.3, .04);
      for (const sh of [-1, 1]) mesh(G.box, M(0x3a6a8a, { roughness: .5 }), sd * 2.2 + sh * .82, 2.1, 2.8, g, .3, 1.5, .06);
      mesh(G.box, M(0x8a5a36, { map: TX.wood }), sd * 2.2, 1.25, 2.95, g, 1.3, .25, .3); // flower box
      for (let i = 0; i < 9; i++) mesh(G.sphLo, M([0xc8202e, 0xf08aa8, 0xfbfaf4][i % 3], { roughness: .5 }), sd * 2.2 - .55 + i * .14, 1.45, 2.97, g, .08);
    }
    mesh(G.box, M(0xc8b49a, { map: TX.wood }), 0, .2, 3.7, g, 4, .2, 1.8);
    for (const x of [-1.8, 1.8]) mesh(G.cyl8, trim, x, 1.7, 4.45, g, .08, 3, .08);
    mesh(G.box, roofM, 0, 3.25, 3.7, g, 4.3, .12, 2.1);
    // the front yard: a stone path, flower beds, a picket fence with a gate, a heart sign
    for (let i = 0; i < 5; i++) mesh(G.cyl, M(0xb8b0a0, { roughness: .9 }), rand(-.1, .1), .03, 5 + i * .8, g, .32, .06, .3);
    const fl = []; for (let i = 0; i < 160; i++) { const sd = i % 2 ? 1 : -1, x = sd * rand(.9, 3.4), z = rand(4.8, 8.2); fl.push([hx + x, gy + .25, -12 + z, .1, .1, .1, 0, [0xc8202e, 0xf08aa8, 0xf6c21e, 0xfbfaf4, 0x7a4ac8, 0xff8a3a][i % 6]]); }
    instanced(G.sphLo, M(0xffffff, { roughness: .5 }), fl, P, false);
    for (let i = 0; i < 40; i++) { const sd = i % 2 ? 1 : -1; mesh(BLOBS[i % 4], leafM(0x4f9a3e), sd * rand(.9, 3.4), .12, rand(4.8, 8.2), g, .25, .18, .25); }
    const pk = M(0xf8f6f0, { roughness: .6 });
    for (let x = -3.8; x <= 3.8; x += .32) if (Math.abs(x) > .75) mesh(G.box, pk, x, .4, 8.6, g, .1, .8, .05);
    for (const sd of [-1, 1]) mesh(G.box, pk, sd * 2.3, .55, 8.57, g, 3.1, .07, .04);
    home.door = V3(hx, gy, -12 + 3.2); home.gate = V3(hx, gy, -12 + 8.0); home.mama = V3(hx + .2, gy, -12 + 7.3);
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
  const birds = [0xe8423a, 0x3a8ad8, 0xf2c21e, 0x8a5ac8, 0xf08aa8].map((c, i) => { const b = makeBird(c); P.add(b); b.userData.ph = i * 1.3; b.userData.r = rand(3.5, 6); b.userData.h = rand(6, 13); b.userData.sp = rand(.5, .9) * (i % 2 ? 1 : -1); return b; });
  const bfs = []; for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: [0xf0a030, 0xf4f1ea, 0x6a9ad8][i % 3], side: THREE.DoubleSide, roughness: .6 });
    const wings = [1, -1].map(s => { const w = new THREE.Mesh(new THREE.CircleGeometry(.08, 10), m); w.geometry.translate(0, 0, 0); const p = new THREE.Group(); p.add(w); w.position.z = s * .07; w.rotation.x = Math.PI / 2; g.add(p); return p; });
    g.userData = { wings, ph: rand(0, 6), cx: i < 6 ? TREE.x + rand(-4, 4) : rand(P_X0, P_X1), cz: i < 6 ? TREE.z + 3 : rand(-5, 5), fixed: i < 6 }; P.add(g); bfs.push(g);
  }
  return {
    group: P, fall, fish, rainbow, foam, herd, stream, pond, mounts, store, magic, garden, home,
    reset() {
      herd.forEach(u => { u.x = rand(PADDOCK.x0 + 1, PADDOCK.x1 - 1); u.z = rand(PADDOCK.z0 + 1, PADDOCK.z1 - .5); pickSpot(u); u.greet = null; u.state = 'walk'; u.hop = u.rear = 0; });
      rainbow.children.forEach(r => r.material.opacity = 0); fish.visible = false;
      garden.picks.forEach(f => { const hm = f.userData.home; hm.parent.add(f); f.position.copy(hm.pos); f.rotation.set(0, 0, 0); f.scale.setScalar(1.7); });
      [[mounts.pink, GATE_X - .8, -7.6], [mounts.yellow, GATE_X + 1.4, -8.4]].forEach(([h, x, z]) => { if (h.parent !== P) P.add(h); h.userData.seat.clear(); h.userData.bag.children.filter(c => c.userData.milk).forEach(c => h.userData.bag.remove(c)); h.position.set(x, parkH(x, z), z); h.rotation.set(0, -Math.PI / 2, 0); h.userData.body.position.set(0, 0, 0); h.userData.body.rotation.set(0, 0, 0); });
    },
    update(t, dt, near) {
      fallTex.offset.y += dt * 1.1; ft2.offset.y += dt * .8; water.map.offset.x += dt * .01; sw.map.offset.y -= dt * .25;
      foam.forEach((m, i) => m.scale.setScalar(.33 + Math.sin(t * 6 + i * 1.7) * .08));
      birds.forEach(b => { const u = b.userData, a = t * u.sp + u.ph; b.position.set(TREE.x + Math.cos(a) * u.r, parkH(TREE.x, TREE.z) + u.h + Math.sin(t * 1.3 + u.ph) * .6, TREE.z + Math.sin(a) * u.r * .8);
        b.rotation.y = -a - Math.sign(u.sp) * Math.PI / 2; u.wings.forEach((w, i) => w.rotation.x = (i ? -1 : 1) * Math.sin(t * 18 + u.ph) * .9); });
      bfs.forEach(b => { const u = b.userData; if (!u.fixed && Math.abs(u.cx - near.x) > 30) u.cx = near.x + rand(-25, 25);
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
