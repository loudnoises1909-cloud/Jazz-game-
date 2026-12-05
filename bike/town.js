// Joey's Bike Rides: Pinkytown, the first course. A main street with houses on both sides, the kitty's tree,
// the ice cream parlor, Wazzy's house and the school.
import { THREE, V3, rand, clamp, lerp, canvasTex, repeat, M, paint, chrome, G, mesh, tube, strand, instanced, bake, bakeChunks, TX, signTex, tuftGeo, tuftMat, heartTex } from './core.js';

export const ROAD_W = 4.4, X0 = -40, X1 = 322;
export const START_X = -3, CAT_X = 52, TEACH_X = 104, ICE_X = 154, FRIEND_X = 205, SCHOOL_X = 258;
export const WAZZY_DOOR = { w: 1.25, h: 2.5 };
export const TOWN_Z = 3.35; // how far from the middle of the road you can ride (road and sidewalks)
const STOPS_X = [START_X, CAT_X, TEACH_X, ICE_X, FRIEND_X, SCHOOL_X + 4];
const nearStop = (x, d = 12) => STOPS_X.some(s => Math.abs(x - s) < d);

// shared surfaces
const tex = (t, x, y) => { const c = t.clone(); c.needsUpdate = true; return repeat(c, x, y); };
const sidingBox = tex(TX.siding, 4, 3), sidingNBox = tex(TX.sidingN, 4, 3), sidingTri = tex(TX.siding, .8, .8), sidingNTri = tex(TX.sidingN, .8, .8);
const shingle = tex(TX.shingle, 4, 4), shingleN = tex(TX.shingleN, 4, 4);
const wall = c => M(c, { map: sidingBox, normalMap: sidingNBox, roughness: .85 });
const gableWall = c => M(c, { map: sidingTri, normalMap: sidingNTri, roughness: .85 });
const roofM = c => M(c, { map: shingle, normalMap: shingleN, roughness: .9 });
const trimM = M(0xf6f3ec, { roughness: .6 }), glassM = M(0x7e9cb2, { roughness: .06, metalness: .35, envMapIntensity: 1.5 });
const barkM = M(0xffffff, { map: TX.bark, normalMap: TX.barkN, roughness: .95 });
const leafTex = tex(TX.leaf, 2, 2), leafN = tex(TX.leafN, 2, 2);
export const leafM = c => M(c, { map: leafTex, normalMap: leafN, normalScale: new THREE.Vector2(.8, .8), roughness: .85 });
const concrete = (x, y) => M(0xffffff, { map: tex(TX.concrete, x, y), normalMap: tex(TX.concreteN, x, y), roughness: .9 });
const chimneyM = M(0xffffff, { map: repeat(TX.brick.clone(), .6, 1.2), roughness: .9 }); chimneyM.map.needsUpdate = true;
const woodM = c => M(c, { map: TX.wood, roughness: .75 });
// lumpy canopy blobs, a few shapes reused everywhere
export const BLOBS = [0, 1, 2, 3].map(() => { const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position, v = V3(), o = rand(0, 10);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .13 * Math.sin(v.x * 4 + o) * Math.sin(v.y * 5 + o * 2) * Math.sin(v.z * 4.5 + o) + .06 * Math.sin(v.x * 9 + v.z * 7); v.multiplyScalar(n); if (v.y < -.3) v.y = -.3 + (v.y + .3) * .5; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; });
export const GREENS = [0x4f8f3a, 0x5c9a3e, 0x46833a, 0x689f45, 0x3f7a36];
// a tree: a tapering trunk with branches and a clumpy crown
export function tree(parent, x, z, s = 1, o = {}) {
  const g = new THREE.Group(); g.position.set(x, o.y || 0, z); g.scale.setScalar(s); g.rotation.y = rand(0, 6); parent.add(g);
  if (o.pine) {
    mesh(new THREE.CylinderGeometry(.1, .2, 1.4, 10), barkM, 0, .7, 0, g);
    const c = leafM(o.color || 0x2f6a3a);
    [[1.4, 1.25, 1.5], [2.2, 1, 1.3], [2.9, .75, 1.1], [3.5, .45, .9]].forEach(([y, r, h]) => mesh(new THREE.ConeGeometry(1, 1, 12, 3), c, 0, y, 0, g, r, h, r));
    return g;
  }
  const H = o.h || 2.2;
  strand(new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(.05, H * .5, 0), V3(-.05, H, .05)]), .22, .12, barkM, g, 8, 10);
  mesh(new THREE.CylinderGeometry(.22, .34, .3, 10), barkM, 0, .1, 0, g);
  const crown = [];
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rand(-.3, .3), e = V3(Math.cos(a) * .9, H + .6 + rand(-.1, .3), Math.sin(a) * .9); strand(new THREE.CatmullRomCurve3([V3(0, H * .75, 0), V3(e.x * .5, H * .9 + .2, e.z * .5), e]), .1, .04, barkM, g, 8, 6); crown.push(e); }
  const c = leafM(o.color || GREENS[Math.random() * GREENS.length | 0]);
  const pts = [V3(0, H + 1.1, 0), V3(0, H + 1.8, .1), ...crown.map(p => p.clone().setY(p.y + .3)), V3(.5, H + 1.5, -.5), V3(-.5, H + 1.6, .4)];
  pts.forEach((p, i) => mesh(BLOBS[i % 4], c, p.x, p.y, p.z, g, rand(.8, 1.05) * (i < 2 ? 1.25 : 1)));
  return g;
}
const flagTex = canvasTex(260, 140, (g, w, h) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#b8242f'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
  g.fillStyle = '#1f2f6a'; g.fillRect(0, 0, w * .42, h * 7 / 13);
  g.fillStyle = '#f4f1ea'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(9 + c * 17 + (r % 2) * 6, 8 + r * 14.5, 2.6, 0, 7); g.fill(); }
});
export const flags = [];
function flagMesh(w = 1.1, h = .62) {
  const geo = new THREE.PlaneGeometry(w, h, 12, 6); geo.translate(w / 2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: .8 }));
  m.castShadow = true; m.userData.keep = true; flags.push({ m, base: geo.attributes.position.array.slice(), ph: rand(0, 6), w }); return m;
}
export function waveFlags(t) {
  flags.forEach(f => { const p = f.m.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { const x = f.base[i]; a[i + 2] = Math.sin(x * 4 - t * 5 + f.ph) * .07 * (x / f.w); } p.needsUpdate = true; });
}

export function buildTown() {
  const T = new THREE.Group();
  const pickets = [], tufts = [], colliders = [];
  // ground, road, curbs, sidewalks
  const grass = mesh(new THREE.PlaneGeometry(700, 400), M(0xffffff, { map: tex(TX.grass, 90, 50), roughness: .95 }), 95, 0, 0, T); grass.rotation.x = -Math.PI / 2; grass.castShadow = false;
  const road = mesh(new THREE.PlaneGeometry(X1 - X0 + 40, ROAD_W), M(0xffffff, { map: tex(TX.asphalt, (X1 - X0 + 40) / 8, 1), normalMap: tex(TX.asphaltN, (X1 - X0 + 40) / 8, 1), roughness: .92 }), (X0 + X1) / 2, .012, 0, T);
  road.rotation.x = -Math.PI / 2; road.castShadow = false;
  const L = X1 - X0 + 40, sw = concrete(L / 1.4, 1);
  for (const s of [-1, 1]) {
    mesh(G.box, sw, (X0 + X1) / 2, .06, s * (ROAD_W / 2 + .65), T, L, .12, 1.3).castShadow = false;
    mesh(G.box, M(0xbdb6a8, { roughness: .9 }), (X0 + X1) / 2, .07, s * (ROAD_W / 2 + .02), T, L, .14, .16).castShadow = false;
  }
  const dashes = []; for (let x = X0 - 18; x < X1 + 18; x += 3) dashes.push([x, .02, 0, 1.5, .01, .12]);
  instanced(G.box, M(0xe8b830, { roughness: .7 }), dashes, T, false);
  for (const s of [-1, 1]) instanced(G.box, M(0xe8e4dc, { roughness: .7 }), [[(X0 + X1) / 2, .02, s * (ROAD_W / 2 - .2), L, .01, .08]], T, false);
  const zebra = []; for (let i = 0; i < 7; i++) zebra.push([SCHOOL_X - 6, .022, -ROAD_W / 2 + .35 + i * .62, 1.6, .01, .38]);
  instanced(G.box, M(0xf0ede6, { roughness: .7 }), zebra, T, false);

  const fence = (x0, x1, z) => { for (let x = x0; x <= x1; x += .34) pickets.push([x, .38, z, .1, .76, .045]); pickets.push([(x0 + x1) / 2, .25, z - Math.sign(z) * .04, x1 - x0, .06, .035], [(x0 + x1) / 2, .55, z - Math.sign(z) * .04, x1 - x0, .06, .035]); };
  const bush = (p, x, y, z, s) => { const c = leafM(GREENS[Math.random() * 5 | 0]); mesh(BLOBS[Math.random() * 4 | 0], c, x, y + s * .45, z, p, s, s * .8, s); };
  const flowers = (p, x0, x1, z) => { const cols = [0xd9475a, 0xf0c23a, 0xf6f2ea, 0x8a5ac0, 0xe8803a]; const c = cols[Math.random() * 5 | 0]; for (let x = x0; x < x1; x += rand(.35, .6)) { bush(p, x, 0, z + rand(-.15, .15), rand(.18, .26)); mesh(G.sphLo, M(c, { roughness: .6 }), x + rand(-.05, .05), .38, z + rand(-.1, .1), p, .07); } };
  function window_(p, x, y, z, w = .8, h = .95, shutter) {
    mesh(G.box, trimM, x, y, z, p, w + .16, h + .16, .08);
    mesh(G.box, glassM, x, y, z + .03, p, w, h, .05);
    mesh(G.box, M(0xf2ead8, { roughness: .9 }), x - w * .3, y + .05, z + .01, p, w * .35, h * .85, .02); // a curtain inside
    mesh(G.box, trimM, x, y, z + .07, p, .05, h, .02); mesh(G.box, trimM, x, y, z + .07, p, w, .05, .02);
    mesh(G.box, trimM, x, y - h / 2 - .1, z + .08, p, w + .3, .06, .14); // sill
    if (shutter) for (const s of [-1, 1]) { const sh = mesh(G.box, M(shutter, { roughness: .6 }), x + s * (w / 2 + .22), y, z, p, .26, h + .1, .06); for (let i = 0; i < 6; i++) mesh(G.box, M(new THREE.Color(shutter).multiplyScalar(.8).getHex()), x + s * (w / 2 + .22), y - h / 2 + .12 + i * h / 6.5, z + .035, p, .22, .03, .02); }
  }
  // a clapboard house facing the street; side -1 = across the street, +1 = this side
  function house(x, side, o = {}) {
    const { w = rand(4.4, 5.2), d = 4, h = rand(2.7, 3.1), color = 0xf2ead4, roof = 0x5a4a44, door = 0xa8322c, gableFront = Math.random() < .5,
      shutter = Math.random() < .65 ? [0x2f4f6a, 0x3a5f45, 0x7a2e2a, 0x2a2a30][Math.random() * 4 | 0] : 0, porch = Math.random() < .75, flag = Math.random() < .35, twoStory = Math.random() < .35, name, doorH = 1.36, doorW = .72, porchH = 2.28 } = o;
    const z = side * 9.2, g = new THREE.Group(); g.position.set(x, 0, z); if (side > 0) g.rotation.y = Math.PI; T.add(g);
    const H = twoStory ? h * 1.55 : h, wm = wall(color);
    if (o.doorHole) { // walls around a real opening (porch houses have the door in the middle)
      const l = -o.doorW / 2, r = o.doorW / 2, top = .3 + o.doorH;
      mesh(G.box, wm, (-w / 2 + l) / 2, H / 2 + .25, 0, g, l + w / 2, H, d);
      mesh(G.box, wm, (w / 2 + r) / 2, H / 2 + .25, 0, g, w / 2 - r, H, d);
      mesh(G.box, wm, 0, (top + H + .25) / 2, 0, g, o.doorW + .02, H + .25 - top, d);
    } else mesh(G.box, wm, 0, H / 2 + .25, 0, g, w, H, d);
    mesh(G.box, M(0x8a8278, { map: TX.rock, roughness: .95 }), 0, .14, 0, g, w + .16, .3, d + .16);
    const rh = gableFront ? w * .4 : d * .48, span = gableFront ? w : d, len = gableFront ? d + .5 : w + .6;
    const rg = new THREE.Group(); rg.position.y = H + .25; if (!gableFront) rg.rotation.y = Math.PI / 2; g.add(rg);
    const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: len - .5, bevelEnabled: false }), gableWall(color), 0, 0, -(len - .5) / 2, rg);
    const slope = Math.atan2(rh, span / 2), hyp = Math.hypot(rh, span / 2) + .4;
    for (const s of [-1, 1]) { const p = mesh(G.box, roofM(roof), s * span / 4 + s * .06, rh / 2 + .08, 0, rg, hyp, .12, len); p.rotation.z = -s * slope; }
    mesh(G.box, trimM, 0, rh + .1, 0, rg, .16, .1, len + .02); // ridge cap
    for (const s of [-1, 1]) { const f = mesh(G.box, trimM, s * span / 4, rh / 2 - .02, len / 2 - .02, rg, hyp - .2, .14, .06); f.rotation.z = -s * slope; } // fascia boards
    if (gableFront) { const wy = H + .25 + rh * .42; mesh(G.cyl, trimM, 0, wy, d / 2 + .02, g, .34, .06, .34).rotation.x = Math.PI / 2; mesh(G.cyl, glassM, 0, wy, d / 2 + .06, g, .26, .04, .26).rotation.x = Math.PI / 2; }
    mesh(G.box, chimneyM, w * .28, H + .25 + rh * .75, -.4, g, .5, rh * 1.2, .5);
    for (const s of [-1, 1]) mesh(G.box, trimM, s * (w / 2 + .01), H / 2 + .25, d / 2 + .01, g, .14, H, .08);
    const dx = porch ? 0 : -w * .18, fz = d / 2 + .02;
    if (o.doorHole) { for (const sx of [-1, 1]) mesh(G.box, trimM, dx + sx * (doorW / 2 + .05), .3 + doorH / 2, fz, g, .1, doorH + .02, .1); mesh(G.box, trimM, dx, .36 + doorH, fz, g, doorW + .3, .12, .1); }
    else mesh(G.box, trimM, dx, .32 + doorH / 2, fz, g, doorW + .18, doorH + .14, .06);
    if (!o.noDoor) {
      mesh(G.box, paint(door), dx, .97, fz + .03, g, .72, 1.36, .05);
      for (const yy of [.7, 1.2]) for (const s of [-1, 1]) mesh(G.box, paint(new THREE.Color(door).multiplyScalar(.85).getHex()), dx + s * .17, yy, fz + .06, g, .24, .34, .02);
      mesh(G.sph, M(0xd8b048, { metalness: .9, roughness: .25 }), dx + .25, .95, fz + .09, g, .04);
    }
    mesh(G.box, M(0xfff0c0, { emissive: 0xffd080, emissiveIntensity: .4 }), dx + doorW / 2 + .22, .29 + doorH * .9, fz + .06, g, .1, .18, .1); // porch light
    const wy = h * .55 + .25;
    for (const s of [-1, 1]) window_(g, dx + s * Math.min(w * .32, 1.55), wy + .1, fz, .82, .98, shutter);
    if (twoStory) for (const s of [-1, 0, 1]) window_(g, s * w * .3, h * 1.18 + .25, fz, .72, .82, shutter);
    if (porch) {
      const pd = 1.4, pw = Math.min(w * .72, 3.3), deck = woodM(0xc9b49a);
      mesh(G.box, deck, 0, .32, d / 2 + pd / 2, g, pw, .12, pd);
      for (let i = 0; i < 2; i++) mesh(G.box, deck, 0, .1 + i * .1, d / 2 + pd + .25 - i * .2, g, 1.1, .1, .3);
      for (const s of [-1, 1]) { mesh(G.cyl, trimM, s * (pw / 2 - .12), (porchH + .36) / 2, d / 2 + pd - .12, g, .075, porchH - .36, .075); mesh(G.box, trimM, s * (pw / 2 - .12), .42, d / 2 + pd - .12, g, .2, .12, .2); }
      mesh(G.box, trimM, 0, porchH, d / 2 + pd / 2, g, pw + .2, .14, pd + .15);
      mesh(G.box, roofM(roof), 0, porchH + .12, d / 2 + pd / 2, g, pw + .34, .1, pd + .34);
      for (const s of [-1, 1]) { mesh(G.box, trimM, s * (pw / 4 + .4), .82, d / 2 + pd - .12, g, pw / 2 - .8, .06, .06); for (let i = 0; i < 6; i++) mesh(G.box, trimM, s * (.55 + i * (pw / 2 - .8) / 6 + .1), .6, d / 2 + pd - .12, g, .04, .42, .04); }
      if (flag) { const f = flagMesh(.8, .46); f.position.set(pw / 2 - .12, porchH - .28, d / 2 + pd - .1); f.rotation.set(0, -.5, -.5); g.add(f); }
      if (Math.random() < .5) { // a rocking chair
        const c = new THREE.Group(); c.position.set(-pw / 2 + .5, .38, d / 2 + .5); c.rotation.y = .4; g.add(c);
        mesh(G.box, woodM(0xffffff), 0, .3, 0, c, .44, .05, .44); mesh(G.box, woodM(0xffffff), -.2, .62, 0, c, .05, .62, .44);
        for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(.4, .02, 4, 12, Math.PI * .5), woodM(0xffffff), 0, .4, s * .2, c); r.rotation.z = Math.PI * 1.25; }
      }
    }
    // walkway, fence, garden, mailbox (in street coordinates)
    const fz2 = side * (ROAD_W / 2 + 1.55), front = z - side * (d / 2 + (porch ? 1.7 : .3));
    const wkx = side > 0 ? x - dx : x + dx;
    mesh(G.box, concrete(1, Math.abs(front - fz2) / 1.2), wkx, .02, (front + fz2) / 2, T, 1, .03, Math.abs(front - fz2)).castShadow = false;
    fence(x - w / 2 - .7, wkx - .7, fz2); fence(wkx + .7, x + w / 2 + .7, fz2);
    for (const s of [-1, 1]) bush(T, wkx + s * (w * .38), 0, z - side * (d / 2 + .55), rand(.45, .6));
    flowers(T, x - w / 2 + .2, wkx - 1, z - side * (d / 2 + .3)); flowers(T, wkx + 1, x + w / 2 - .2, z - side * (d / 2 + .3));
    mailbox(wkx + .95, fz2 + side * .28, name);
    for (let i = 0; i < 40; i++) { const tx = x + rand(-w / 2 - 1, w / 2 + 1), tz = rand(fz2 + side * .4, z - side * (d / 2 + .7)); if (Math.abs(tx - wkx) > .7) tufts.push([tx, 0, tz, rand(.25, .4), rand(.18, .32), rand(.25, .4), rand(0, 6), [0xffffff, 0xe8f0d8, 0xd8e8c0][i % 3]]); }
    return g;
  }
  function mailbox(x, z, name) {
    const g = new THREE.Group(); g.position.set(x, 0, z); T.add(g);
    mesh(G.box, woodM(0x8a6040), 0, .45, 0, g, .08, .9, .08);
    mesh(new THREE.CylinderGeometry(.13, .13, .45, 16, 1, false, 0, Math.PI), paint(name ? 0x2f5f9a : 0x2a2a30), 0, .95, 0, g).rotation.set(0, 0, Math.PI / 2);
    mesh(G.box, paint(name ? 0x2f5f9a : 0x2a2a30), 0, .9, 0, g, .45, .1, .26);
    mesh(G.box, paint(0xc8302a), .1, 1.12, .14, g, .03, .18, .03);
    if (name) { const s = mesh(new THREE.PlaneGeometry(.4, .12), new THREE.MeshStandardMaterial({ map: signTex(name, '#2f5f9a', '#f6f2ea', 256, 76, 48), roughness: .5 }), 0, .95, .135, g); s.castShadow = false; const s2 = s.clone(); s2.position.z = -.135; s2.rotation.y = Math.PI; g.add(s2); }
  }
  function lamp(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); T.add(g); const iron = M(0x1f2a26, { metalness: .5, roughness: .45 });
    mesh(new THREE.CylinderGeometry(.05, .09, 3, 10), iron, 0, 1.6, 0, g); mesh(new THREE.CylinderGeometry(.16, .2, .3, 10), iron, 0, .15, 0, g);
    mesh(new THREE.CylinderGeometry(.16, .12, .4, 8), M(0xfff2cc, { emissive: 0xffdc8a, emissiveIntensity: .5, roughness: .2 }), 0, 3.3, 0, g);
    mesh(new THREE.ConeGeometry(.24, .24, 8), iron, 0, 3.62, 0, g); mesh(G.sph, iron, 0, 3.78, 0, g, .05);
    colliders.push([x, z, .3]);
  }
  function hydrant(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); T.add(g); const r = paint(0xc8302a);
    mesh(G.cyl, r, 0, .28, 0, g, .12, .48, .12); mesh(G.sph, r, 0, .53, 0, g, .13, .09, .13); mesh(G.cyl, r, 0, .06, 0, g, .17, .1, .17);
    for (const s of [-1, 1]) mesh(G.cyl, chrome, s * .14, .35, 0, g, .045, .08, .045).rotation.z = Math.PI / 2;
    colliders.push([x, z, .35]);
  }

  // the houses
  const SPECIAL = [START_X - 1, CAT_X + 1, ICE_X + 1, FRIEND_X - 2];
  const palette = [0xf2ead4, 0xc9d8c4, 0xc4d4e0, 0xe8d2c0, 0xf4f1ea, 0xd8cfe0, 0xead9b0, 0xb8c8b8, 0xe0c8a8];
  const roofs = [0x5a4a44, 0x3e4650, 0x5c5c62, 0x6a4232, 0x3d4a3e];
  let n = 0;
  for (let x = X0 + 4; x < SCHOOL_X - 6; x += rand(8.5, 10)) {
    if (SPECIAL.some(s => Math.abs(x - s) < 6.5)) continue;
    house(x, -1, { color: palette[n % palette.length], roof: roofs[n % roofs.length], door: [0xa8322c, 0x2f4f6a, 0x3a5f45, 0x2a2a30, 0xd8a838][n % 5] }); n++;
    if (Math.random() < .8) tree(T, x + 4.7, -6.6, rand(.85, 1.05));
  }
  for (let x = X0 + 8; x < X1 + 8; x += rand(9, 11)) {
    if (nearStop(x, 13)) { if (Math.random() < .5 && !nearStop(x, 9)) tree(T, x, 14, rand(1, 1.2)); continue; }
    house(x, 1, { color: palette[(n + 3) % palette.length], roof: roofs[(n + 2) % roofs.length], door: [0x2f4f6a, 0xa8322c, 0x3a5f45, 0xd8a838][n % 4] }); n++;
    if (Math.random() < .8) tree(T, x + 4.8, 6.6, rand(.85, 1.05));
  }
  house(START_X - 1, -1, { color: 0xead9b0, roof: 0x6a4232, w: 5, gableFront: true, porch: true, flag: true, twoStory: false, shutter: 0x3a5f45, name: 'JOEY' });
  for (let x = X0 + 2; x < X1; x += 12) if (Math.abs(x - SCHOOL_X) > 6) { lamp(x, -ROAD_W / 2 - .75); if (!nearStop(x + 6, 9)) lamp(x + 6, ROAD_W / 2 + .75); }
  for (let x = X0 + 7; x < X1; x += rand(14, 20)) if (Math.abs(x - SCHOOL_X) > 8 && !nearStop(x, 3)) hydrant(x, ROAD_W / 2 + 1.0);
  // background: rolling hills with trees, a water tower, a red barn, a white church, on both sides
  for (const side of [-1, 1]) for (let x = X0 - 40; x < X1 + 60; x += rand(24, 36)) {
    const s = rand(20, 32), h = mesh(G.sph, M([0x6f9a45, 0x77a14b, 0x668f40][Math.random() * 3 | 0], { roughness: 1 }), x, -s * .12, side * rand(46, 60), T, s, s * .3, s * .55); h.castShadow = false;
    for (let i = 0; i < 5; i++) tree(T, x + rand(-s * .6, s * .6), h.position.z - side * rand(6, 12), rand(1.4, 2), { pine: Math.random() < .4 });
  }
  for (let x = X0; x < X1; x += rand(5, 9)) { tree(T, x, rand(-19, -15), rand(1, 1.4), { pine: Math.random() < .3 }); if (!nearStop(x, 13)) tree(T, x, rand(16, 20), rand(1, 1.4), { pine: Math.random() < .3 }); }
  { const g = new THREE.Group(); g.position.set(80, 0, -36); T.add(g); const steel = M(0xb8bfc6, { metalness: .6, roughness: .4 });
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tube(V3(a * 1.6, 0, b * 1.6), V3(a * .9, 6, b * .9), .12, steel, g);
    mesh(G.cyl, M(0xe4e8ec, { metalness: .4, roughness: .4 }), 0, 7.4, 0, g, 2.6, 3, 2.6);
    mesh(G.cone, M(0xa83a32, { roughness: .6 }), 0, 9.5, 0, g, 2.8, 1.3, 2.8);
    mesh(new THREE.TorusGeometry(2.62, .05, 6, 40), steel, 0, 5.95, 0, g).rotation.x = Math.PI / 2;
    const lbl = mesh(new THREE.CylinderGeometry(2.63, 2.63, 1.1, 40, 1, true, -Math.PI * .45, Math.PI * .9), new THREE.MeshStandardMaterial({ map: signTex('PINKYTOWN', '#e4e8ec', '#b8302a', 1024, 160, 120, { weight: 700 }), roughness: .4 }), 0, 7.5, 0, g); lbl.castShadow = false;
    const b = new THREE.Group(); b.position.set(180, 0, -36); b.rotation.y = -.3; T.add(b);
    mesh(G.box, woodM(0xa83a2c), 0, 2.2, 0, b, 7, 4.4, 5);
    const tri = new THREE.Shape(); tri.moveTo(-3.6, 0); tri.lineTo(3.6, 0); tri.lineTo(0, 2.6); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 5.2, bevelEnabled: false }), M(0x5c5c62), 0, 4.4, -2.6, b);
    mesh(G.box, trimM, 0, 1.5, 2.52, b, 2.6, 3, .05); mesh(G.box, woodM(0xa83a2c), 0, 1.5, 2.56, b, 2.2, 2.6, .05);
    for (const s of [-1, 1]) mesh(G.box, trimM, 0, 1.5, 2.6, b, 3.2, .12, .04).rotation.z = s * .9;
    const chu = new THREE.Group(); chu.position.set(232, 0, 30); chu.rotation.y = Math.PI; T.add(chu);
    mesh(G.box, wall(0xf4f1ea), 0, 2, 0, chu, 4, 4, 6); mesh(G.box, wall(0xf4f1ea), 0, 5, 2.2, chu, 1.4, 3, 1.4);
    mesh(G.cone, M(0x3e4650), 0, 7.6, 2.2, chu, 1.1, 2.4, 1.1); window_(chu, 0, 5.3, 2.92, .5, .8);
    const tri2 = new THREE.Shape(); tri2.moveTo(-2.2, 0); tri2.lineTo(2.2, 0); tri2.lineTo(0, 1.8); tri2.closePath();
    mesh(new THREE.ExtrudeGeometry(tri2, { depth: 6, bevelEnabled: false }), roofM(0x3e4650), 0, 4, -3, chu);
  }

  // the kitty's tree: a big oak with one long branch over the sidewalk
  const catTree = new THREE.Group(); catTree.position.set(CAT_X + 1.4, 0, -4.4); T.add(catTree);
  strand(new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(.05, 1.6, 0), V3(-.05, 3.2, 0)]), .38, .22, barkM, catTree, 10, 12);
  mesh(new THREE.CylinderGeometry(.38, .55, .4, 12), barkM, 0, .15, 0, catTree);
  strand(new THREE.CatmullRomCurve3([V3(0, 2.3, 0), V3(-.3, 2.8, 1.2), V3(-.6, 3.0, 2.3)]), .14, .08, barkM, catTree, 10, 8);
  strand(new THREE.CatmullRomCurve3([V3(0, 2.8, 0), V3(.6, 3.3, .3), V3(1.2, 3.7, .6)]), .12, .05, barkM, catTree, 8, 8);
  mesh(BLOBS[0], leafM(0x4f8f3a), -.65, 3.1, 2.45, catTree, .3, .22, .3);
  const oak = leafM(0x4a8838);
  [[0, 4.5, -.4, 1.7], [1.2, 4.1, .1, 1.15], [-1.2, 4.2, -.3, 1.2], [.3, 5.4, -.2, 1.1], [-.2, 4.4, -1.4, 1.2], [1, 4.8, -1, 1]].forEach(([x, y, z, r], i) => mesh(BLOBS[i % 4], oak, x, y, z, catTree, r, r * .85, r));
  const CAT_SPOT = V3(CAT_X + 1.4 - .75, 3.13, -4.4 + 2.25);

  // the ice cream parlor: white clapboard, a red and white awning, a giant cone on the roof
  { const g = new THREE.Group(); g.position.set(ICE_X + 1.2, 0, -8.2); T.add(g);
    mesh(G.box, wall(0xf4f1ea), 0, 1.9, 0, g, 6.4, 3.8, 4);
    mesh(G.box, trimM, 0, 3.86, 0, g, 6.6, .2, 4.2);
    mesh(G.box, glassM, 0, 1.75, 2.02, g, 3.4, 1.4, .05); mesh(G.box, trimM, 0, 1.75, 2.0, g, 3.6, 1.6, .04);
    mesh(G.box, woodM(0xe9e2d6), 0, 1.0, 2.3, g, 3.8, .12, .7);
    const stripes = canvasTex(256, 64, (gg, w, h) => { for (let i = 0; i < 8; i++) { gg.fillStyle = i % 2 ? '#f4f1ea' : '#b8302a'; gg.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
    const aw = mesh(new THREE.BoxGeometry(4.2, .05, 1.5), M(0xffffff, { map: stripes, roughness: .8 }), 0, 2.85, 2.7, g); aw.rotation.x = .42;
    const fr = mesh(new THREE.PlaneGeometry(4.2, .3), M(0xffffff, { map: stripes, roughness: .8, side: THREE.DoubleSide }), 0, 2.42, 3.38, g); fr.castShadow = false;
    const sg = mesh(new THREE.PlaneGeometry(4.4, 1), new THREE.MeshStandardMaterial({ map: signTex('Ice Cream', '#f4efe2', '#b8302a', 512, 116, 78, { border: '#b8302a', family: 'Georgia, serif', weight: 'italic 700' }), roughness: .6 }), 0, 4.55, 1.3, g); sg.castShadow = false;
    mesh(G.box, woodM(0x8a5a3a), 0, 4.55, 1.25, g, 4.6, 1.15, .08);
    const cone = mesh(G.cone, M(0xd89a52, { roughness: .8 }), 2.4, 4.7, -.6, g, .55, 1.4, .55); cone.rotation.x = Math.PI;
    mesh(BLOBS[1], M(0xf3a0b0, { roughness: .5 }), 2.4, 5.65, -.6, g, .6, .5, .6); mesh(G.sph, paint(0xb01828), 2.4, 6.2, -.6, g, .14);
    for (const s of [-1, 1]) { mesh(G.box, woodM(0x7a5236), s * 2.3 + .3, .45, 3.6, g, 1.4, .07, .45); for (const e of [-1, 1]) mesh(G.box, M(0x2a2a30, { metalness: .4 }), s * 2.3 + .3 + e * .55, .22, 3.6, g, .05, .45, .4); }
    fence(ICE_X - 4.5, ICE_X - 2.2, -ROAD_W / 2 - 1.55);
  }

  // Wazzy's house, with a door that opens
  // a dinosaur-sized door and porch, so Wazzy walks out without bumping his head
  const DW = WAZZY_DOOR.w, DH = WAZZY_DOOR.h;
  const fh = house(FRIEND_X - 2, -1, { color: 0xb8cfdc, roof: 0x3e4650, w: 5.4, h: 3.7, gableFront: true, porch: true, twoStory: false, shutter: 0xd8a838, flag: false, name: 'WAZZY', door: 0xd8a838, noDoor: true, doorHole: true, doorW: DW, doorH: DH, porchH: 3.3 });
  const friendDoor = new THREE.Group(); friendDoor.position.set(-DW / 2, .3, 2.1); friendDoor.userData.keep = true; fh.add(friendDoor);
  mesh(G.box, paint(0xd8a838), DW / 2, DH / 2, .02, friendDoor, DW, DH, .05);
  mesh(G.sph, M(0xd8b048, { metalness: .9, roughness: .25 }), DW - .14, DH * .47, .07, friendDoor, .045);
  for (const yy of [DH * .28, DH * .7]) for (const s of [-1, 1]) mesh(G.box, paint(0xb88a28), DW / 2 + s * DW * .23, yy, .06, friendDoor, DW * .34, DH * .27, .02);
  // inside the door: a little hallway with wallpaper, a wooden floor, a runner, a staircase going up, a picture and a lamp
  const hall = new THREE.Group(); hall.position.set(0, .3, 2.0); fh.add(hall);
  const paper = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#efe2c8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,120,70,.18)';
    for (let x = 8; x < w; x += 32) for (let y = 10; y < h; y += 28) { g.beginPath(); g.ellipse(x + (y / 28 % 2) * 16, y, 4, 7, 0, 0, 7); g.fill(); }
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(170,130,80,.12)'; g.fillRect(x + 14, 0, 4, h); } });
  repeat(paper, 2, 2);
  const HD = 2.4, wallM = M(0xffffff, { map: paper, roughness: .9, side: THREE.BackSide, emissive: 0x3a2a18, emissiveIntensity: .35 });
  const room = mesh(G.box, wallM, 0, DH / 2 + .05, -HD / 2 - .02, hall, DW - .02, DH + .1, HD); room.castShadow = false;
  const floorM = M(0xffffff, { map: repeat(TX.wood.clone(), 1, 3), color: 0xa8784c, roughness: .6, emissive: 0x2a1a0c, emissiveIntensity: .3 }); floorM.map.needsUpdate = true;
  mesh(G.box, floorM, 0, .01, -HD / 2, hall, DW - .04, .02, HD - .02).castShadow = false;
  mesh(G.box, M(0x8a2a2a, { roughness: .95, emissive: 0x2a0808, emissiveIntensity: .3 }), -DW * .2, .025, -HD * .45, hall, DW * .34, .01, HD * .7).castShadow = false; // runner
  // the staircase climbs away from the door along the right wall, with a white banister
  const stairM = M(0xb8885a, { map: TX.wood, roughness: .6, emissive: 0x2a1a0c, emissiveIntensity: .3 }), riserM = M(0xf4efe4, { roughness: .7, emissive: 0x2a2620, emissiveIntensity: .3 });
  for (let i = 0; i < 9; i++) { const z = -.9 - i * .17, y = .1 + i * .2;
    mesh(G.box, riserM, DW * .22, y - .1, z + .085, hall, DW * .5, .2, .02).castShadow = false;
    mesh(G.box, stairM, DW * .22, y + .01, z, hall, DW * .52, .04, .2).castShadow = false; }
  for (let i = 0; i < 8; i++) mesh(G.cyl, riserM, DW * -.02, .3 + i * .2, -.95 - i * .17, hall, .015, .42, .015).castShadow = false;
  tube(V3(DW * -.02, .52, -.85), V3(DW * -.02, 2.0, -2.3), .03, M(0x6a4228, { roughness: .4 }), hall).castShadow = false;
  mesh(G.box, M(0x6a4228, { roughness: .4 }), DW * -.02, .4, -.82, hall, .07, .8, .07).castShadow = false; // newel post
  // a framed picture on the left wall and a warm ceiling lamp
  mesh(G.box, M(0xb8902a, { metalness: .6, roughness: .3 }), -DW / 2 + .03, 1.45, -.9, hall, .02, .42, .52).castShadow = false;
  mesh(G.box, M(0xffffff, { map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9ec8e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4d26a'; g.beginPath(); g.arc(92, 34, 14, 0, 7); g.fill();
    g.fillStyle = '#6aa84f'; g.beginPath(); g.moveTo(0, 90); g.quadraticCurveTo(50, 55, 128, 85); g.lineTo(128, 128); g.lineTo(0, 128); g.fill(); g.fillStyle = '#3f8fa6'; g.beginPath(); g.ellipse(52, 80, 16, 10, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(68, 70, 8, 7, 0, 0, 7); g.fill(); }), emissive: 0x333333, emissiveIntensity: .5 }), -DW / 2 + .045, 1.45, -.9, hall, .01, .34, .44).castShadow = false;
  mesh(G.sph, M(0xfff0c8, { emissive: 0xffd890, emissiveIntensity: 1.6 }), 0, DH - .12, -.7, hall, .1, .07, .1).castShadow = false;
  const hl = new THREE.PointLight(0xffd8a0, 2.2, 3.2, 1.6); hl.position.set(0, DH - .3, -.8); hall.add(hl);
  hall.userData.keep = true;

  // the bench where the teacher waits, with a little bus-stop sign
  { const g = new THREE.Group(); g.position.set(TEACH_X + 2.1, 0, -3.15); T.add(g); const iron = M(0x1f2a26, { metalness: .5, roughness: .45 });
    for (let i = 0; i < 3; i++) mesh(G.box, woodM(0x9a6a44), 0, .46, -.1 + i * .14, g, 1.6, .05, .1);
    for (let i = 0; i < 2; i++) mesh(G.box, woodM(0x9a6a44), 0, .7 + i * .16, -.26, g, 1.6, .1, .04);
    for (const s of [-1, 1]) { mesh(G.box, iron, s * .72, .23, 0, g, .06, .46, .4); mesh(G.box, iron, s * .72, .62, -.27, g, .06, .5, .05); }
    mesh(G.cyl, iron, 1.2, 1.2, -.2, g, .04, 2.4, .04);
    const sg = mesh(new THREE.CircleGeometry(.3, 24), new THREE.MeshStandardMaterial({ map: signTex('BUS', '#1f5a9a', '#ffffff', 128, 128, 44), roughness: .4 }), 1.2, 2.25, -.17, g); sg.castShadow = false;
    colliders.push([TEACH_X + 2.1, -3.15, .95]); }

  // the school: red brick, white bell tower, a flag, a yellow school bus, a bike rack
  const school = {};
  { const g = new THREE.Group(); g.position.set(SCHOOL_X + 4, 0, -12); T.add(g);
    const brick = M(0xffffff, { map: TX.brick, normalMap: TX.brickN, roughness: .9 });
    mesh(G.box, brick, 0, 2.8, 0, g, 15, 5.6, 6);
    mesh(G.box, trimM, 0, 5.7, 0, g, 15.4, .3, 6.4); mesh(G.box, M(0x9a9088, { map: TX.rock }), 0, .2, 0, g, 15.2, .4, 6.2);
    const tri = new THREE.Shape(); tri.moveTo(-7.7, 0); tri.lineTo(7.7, 0); tri.lineTo(0, 2.2); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 6.4, bevelEnabled: false }), M(0x4a4e58), 0, 5.85, -3.2, g);
    for (const s of [-1, 1]) { const p = mesh(G.box, roofM(0x4a4e58), s * 3.85, 6.95, 0, g, 8.1, .12, 6.6); p.rotation.z = -s * Math.atan2(2.2, 7.7); }
    for (let r = 0; r < 2; r++) for (let i = -3; i <= 3; i++) if (i !== 0 || r === 1) window_(g, i * 2, 1.9 + r * 2.4, 3.02, 1, 1.4);
    mesh(G.box, M(0xe6e0d4, { roughness: .9 }), 0, .2, 4.1, g, 4.6, .4, 2.4);
    for (const x of [-1.9, -1, 1, 1.9]) mesh(G.cyl, trimM, x, 2.1, 5, g, .14, 3.6, .14);
    const ptri = new THREE.Shape(); ptri.moveTo(-2.5, 0); ptri.lineTo(2.5, 0); ptri.lineTo(0, 1.2); ptri.closePath();
    mesh(new THREE.ExtrudeGeometry(ptri, { depth: 2.4, bevelEnabled: false }), trimM, 0, 3.9, 3, g);
    mesh(G.box, paint(0x7a2a22), 0, 1.4, 3.05, g, 1.8, 2.4, .1);
    const sgn = mesh(new THREE.PlaneGeometry(3.2, .7), new THREE.MeshStandardMaterial({ map: signTex('PINKYTOWN SCHOOL', '#f4f1ea', '#2a2e3a', 768, 150, 74, { family: 'Georgia, serif' }), roughness: .6 }), 0, 3.5, 5.12, g); sgn.castShadow = false;
    mesh(G.box, trimM, 0, 8.4, 0, g, 2, 2.2, 2);
    const clockTex = canvasTex(128, 128, gg => { gg.fillStyle = '#fffaf0'; gg.beginPath(); gg.arc(64, 64, 60, 0, 7); gg.fill(); gg.lineWidth = 6; gg.strokeStyle = '#2a2a3a'; gg.stroke(); gg.fillStyle = '#2a2a3a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; gg.fillRect(64 + Math.cos(a) * 48 - 3, 64 + Math.sin(a) * 48 - 3, 6, 6); } gg.lineCap = 'round'; gg.lineWidth = 7; gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(64, 26); gg.stroke(); gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(90, 64); gg.stroke(); });
    const cl = mesh(new THREE.CircleGeometry(.6, 32), new THREE.MeshStandardMaterial({ map: clockTex, roughness: .4 }), 0, 8.4, 1.02, g); cl.castShadow = false;
    for (const [x, z] of [[-.85, -.85], [.85, -.85], [-.85, .85], [.85, .85]]) mesh(G.box, trimM, x, 10.1, z, g, .3, 1.4, .3);
    mesh(G.box, trimM, 0, 10.9, 0, g, 2.3, .25, 2.3);
    mesh(G.cone, M(0x4a4e58), 0, 12, 0, g, 1.6, 2, 1.6).rotation.y = Math.PI / 4;
    const bell = new THREE.Group(); bell.position.set(0, 10.75, 0); bell.userData.keep = true; g.add(bell);
    mesh(new THREE.CylinderGeometry(.18, .5, .8, 20, 1, true), M(0xc8962a, { metalness: .85, roughness: .3, side: THREE.DoubleSide }), 0, -.45, 0, bell);
    school.bell = bell;
    mesh(G.cyl, M(0xdddddd, { metalness: .7, roughness: .3 }), -9.5, 4, 5.5, g, .07, 8, .07);
    mesh(G.sph, M(0xc8962a, { metalness: .85, roughness: .3 }), -9.5, 8.05, 5.5, g, .14);
    const f = flagMesh(2.2, 1.25); f.position.set(-9.45, 7.2, 5.5); g.add(f);
    const bus = new THREE.Group(); bus.position.set(SCHOOL_X + 13, 0, -4.6); T.add(bus);
    const yel = paint(0xf0aa18);
    mesh(G.rbox, yel, 0, 1.6, 0, bus, 7, 2.2, 2.4); mesh(G.rbox, yel, 3.9, 1.05, 0, bus, 1.4, 1.2, 2.3);
    mesh(G.box, M(0x1d1d22), 0, 1.05, 0, bus, 7.05, .12, 2.45); mesh(G.box, M(0x1d1d22), 0, 1.35, 0, bus, 7.05, .06, 2.45);
    for (let i = 0; i < 6; i++) mesh(G.box, glassM, -2.8 + i * 1.05, 2.05, 1.21, bus, .8, .7, .04);
    mesh(G.box, glassM, 4.6, 1.5, 0, bus, .05, .7, 2);
    const bl = mesh(new THREE.PlaneGeometry(2.6, .32), new THREE.MeshStandardMaterial({ map: signTex('SCHOOL BUS', '#f0aa18', '#1d1d22', 512, 64, 50), roughness: .4 }), -.5, 2.55, 1.215, bus); bl.castShadow = false;
    for (const x of [-2.4, 2.9]) for (const z of [-1.15, 1.15]) { const w = mesh(G.cyl, M(0x22222a, { roughness: .9 }), x, .45, z, bus, .45, .3, .45); w.rotation.x = Math.PI / 2; mesh(G.cyl, chrome, x, .45, z * 1.14, bus, .2, .02, .2).rotation.x = Math.PI / 2; }
    for (const z of [-.8, .8]) mesh(G.sph, M(0xfff8d0, { emissive: 0xfff3a0, emissiveIntensity: .6 }), 4.62, 1.1, z, bus, .14);
    for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(.35, .035, 8, 20, Math.PI), chrome, SCHOOL_X + 1 + i * .6, .12, -3.6, T);
    fence(SCHOOL_X - 4, SCHOOL_X - 1, -ROAD_W / 2 - 1.55); fence(SCHOOL_X + 8, SCHOOL_X + 13, -ROAD_W / 2 - 1.55);
    tree(T, SCHOOL_X - 6, -8, 1.1); tree(T, SCHOOL_X + 15, -9, 1.2);
    const bun = []; for (let i = 0; i < 24; i++) { const t = i / 23, x = -6.8 + t * 13.6, y = 5.35 - Math.sin(t * Math.PI) * .6; bun.push([SCHOOL_X + 4 + x, y, -8.9, .28, .32, .02, 0, [0xb8242f, 0xf4f1ea, 0x1f2f6a][i % 3]]); }
    instanced(new THREE.ConeGeometry(.5, 1, 3).rotateZ(Math.PI), M(0xffffff, { side: THREE.DoubleSide }), bun, T, false);
  }
  // verges along the curbs and the lawns
  for (let x = X0 - 10; x < X1 + 10; x += .5) for (const s of [-1, 1]) if (Math.random() < .55) tufts.push([x + rand(-.2, .2), 0, s * rand(3.65, 3.9), rand(.25, .4), rand(.15, .28), rand(.25, .4), rand(0, 6), [0xffffff, 0xe8f0d8, 0xd8e8c0][Math.random() * 3 | 0]]);
  for (let i = 0; i < 2200; i++) { const x = rand(X0 - 10, X1 + 10), s = Math.random() < .5 ? -1 : 1, z = s * rand(4, 16); tufts.push([x, 0, z, rand(.25, .45), rand(.16, .3), rand(.25, .45), rand(0, 6), [0xffffff, 0xe8f0d8, 0xd8e8c0][i % 3]]); }
  instanced(G.box, M(0xf6f3ec, { roughness: .6 }), pickets, T);
  const tm = instanced(tuftGeo, tuftMat, tufts, T, false); tm.frustumCulled = false;
  bakeChunks(T);
  return { group: T, catSpot: CAT_SPOT, friendDoor, school, colliders };
}
