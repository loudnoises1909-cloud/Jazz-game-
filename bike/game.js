// Joey's Bike Rides: the game. Joey the T-Rex and Rosy the unicorn ride their bikes; you steer.
// Helmets first, every ride. School: a kitty in a tree, ice cream, picking up Wazzy, then school.
// Unicorn Ranch: through Pinkytown Park: a waterfall jump, horses at the ranch, milk, a magical tree, a garden, home to Mama.
import { THREE, TEST, FAST, $, rand, clamp, lerp, V3, E, sleep, lerpAngle, renderer, scene, camera, onResize, sun, rim, SUN_DIR, paint, G, M, mesh, glowTex, heartTex, renderFrame, lowQuality,
  SFX, audioOn, say, setLines, tween, onFrame, offFrame, runFrame, clock, burst, confetti } from './core.js';
import { makeRider, poseRider, makeHelmet, wearHelmet, HELMETS, makeCat, makeCone, FLAVORS, HIP, SEAT, GRIP_X, GRIP_Y, GRIP_Z, WR, blink, makeOwl, animOwl, makeBook, setWet, makeMilk, makeTowel,
  makeMilkCarrier, makeMonkey, makePopsicle, makeBear } from './chars.js';
import { buildTown, waveFlags, START_X, CAT_X, TEACH_X, ICE_X, FRIEND_X, SCHOOL_X, TOWN_Z, X0, X1, WAZZY_DOOR } from './town.js';
import { buildPark, parkGround, parkBlocked, parkH, bridgeH, FALLS_X, RANCH_X, GROCERY_X, TREE_X, TREE, GARDEN_X, HOME_X, LEDGE, GATE_X, PADDOCK } from './park.js';

// ───────────────────────── voice lines ─────────────────────────
// m = moods, used for the pace when the lines are generated (tools/generate-bike-voice.py)
const LINES = [
  { k: 'intro', t: "Good morning, Joey! It's time to ride to school, with Rosy!", m: 'happy' },
  { k: 'intro2', t: 'Good morning, Joey! Today, Joey, Rosy and Wazzy are riding through the magical park, past the unicorn ranch, and all the way home to Mama!', m: 'happy' },
  { k: 'helmetJoey', t: 'But wait! Joey, you need to wear your helmet! Which helmet do you want?', m: 'question' },
  { k: 'helmetOn', t: 'Click! Helmet on. Safe and snug!', m: 'happy' },
  { k: 'helmetUni', t: 'Rosy needs a helmet too! Which one for Rosy?', m: 'question' },
  { k: 'wazzyHelmet', t: 'And Wazzy is wearing his helmet too. Good job, Wazzy!', m: 'happy' },
  { k: 'uniOn', t: 'Click! Now everybody is safe.', m: 'happy' },
  { k: 'go', t: "Ready, set, let's ride! Tap the green arrow to go, and steer with the arrows. Follow the yellow arrow!", m: 'excited' },
  { k: 'driveHint', t: 'Tap the green arrow to ride! Follow the yellow arrow.', m: 'gentle' },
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
  { k: 'teacher', t: "Look! It's our teacher, with a big pile of books!", m: 'excited' },
  { k: 'teacherAsk', t: "Can you bring these books to school? Tap the books, to put them in Joey's basket!", m: 'question' },
  { k: 'booksHint', t: 'Tap the books!', m: 'gentle' },
  { k: 'booksIn', t: 'Thank you! See you at school!', m: 'happy' },
  { k: 'schoolBell', t: 'Ding dong! The school bell is ringing. School is starting!', m: 'excited' },
  { k: 'teacherWait', t: 'The teacher is waiting at the door! Tap the teacher, to give her the books.', m: 'happy' },
  { k: 'booksGiven', t: 'Thank you for bringing the books! Welcome to school, everybody!', m: 'celebrate' },
  { k: 'hillUp', t: 'Up, up, up the big hill! Keep pedaling!', m: 'excited' },
  { k: 'hillDown', t: 'Wheee! Down the hill we go!', m: 'celebrate' },
  { k: 'fallsJump', t: 'Look at the big waterfall! Joey wants to jump in! First, the helmet comes off.', m: 'excited' },
  { k: 'jumpPick', t: 'Joey is at the top! How should Joey jump? A cannonball, a twirl, or a big flip?', m: 'question' },
  { k: 'jumpHint', t: 'Pick a jump!', m: 'gentle' },
  { k: 'jumpBall', t: 'Cannonball!', m: 'celebrate' },
  { k: 'jumpTwirl', t: 'Twirly, twirly, whee!', m: 'celebrate' },
  { k: 'jumpFlip', t: 'A big, big flip!', m: 'celebrate' },
  { k: 'splash', t: 'Splash! Oh no, Rosy and Wazzy got all wet too!', m: 'celebrate' },
  { k: 'towel', t: 'Joey is soaking wet! Tap the towel, to dry him off!', m: 'happy' },
  { k: 'towelHint', t: 'Tap the towel!', m: 'gentle' },
  { k: 'dry', t: "All dry! Now, put Joey's helmet back on. Tap the helmet!", m: 'happy' },
  { k: 'helmetHint', t: 'Tap the helmet!', m: 'gentle' },
  { k: 'helmetBack', t: 'Click! Helmet on. Back on the road!', m: 'happy' },
  { k: 'ranch', t: 'We made it to the unicorn ranch! Look, two horses are ready to ride. A pink one for Joey, and a yellow one for Wazzy!', m: 'excited' },
  { k: 'horseHint', t: 'Tap the pink horse, to climb on!', m: 'gentle' },
  { k: 'horseOn', t: 'Giddy up! Joey rides the pink horse, and Wazzy the yellow one. Rosy keeps riding the bike!', m: 'celebrate' },
  { k: 'grocery', t: "Here's the grocery store. Mama needs some milk! Let's get some.", m: 'happy' },
  { k: 'grocerHi', t: 'Good morning! Fresh milk for Mama? Tap the milk!', m: 'happy' },
  { k: 'milkHint', t: 'Tap the milk!', m: 'gentle' },
  { k: 'milkGot', t: 'Here you go, Joey! Six bottles of fresh milk, for your Mama. Thank you!', m: 'happy' },
  { k: 'milkBag', t: "Into the saddle bag it goes. Let's keep riding!", m: 'excited' },
  { k: 'tree', t: "Wow! Look at the magical tree! Birds and butterflies everywhere! Let's help Joey climb, all the way to the top!", m: 'excited' },
  { k: 'climbHint', t: 'Tap the glowing branch, to climb!', m: 'gentle' },
  { k: 'monkeys', t: 'Monkeys! Hello, monkeys! Ooh ooh, ah ah!', m: 'celebrate' },
  { k: 'treeTop', t: 'Joey made it to the very top! And look! A popsicle, just for Jazzy! Tap the popsicle!', m: 'excited' },
  { k: 'popHint', t: 'Tap the popsicle!', m: 'gentle' },
  { k: 'popYum', t: 'Mmm, a rainbow popsicle! Thank you, Jazzy! Now, back down we go!', m: 'happy' },
  { k: 'garden', t: "What a beautiful garden! Let's pick flowers for Mama. Tap a flower!", m: 'happy' },
  { k: 'flowerHint', t: 'Tap a flower!', m: 'gentle' },
  { k: 'flowerMore', t: 'So pretty! Pick another one!', m: 'happy' },
  { k: 'bouquet', t: 'What a beautiful bouquet, for Mama!', m: 'celebrate' },
  { k: 'home', t: "We're home! Look, Mama Bear is waiting for Joey! Say hello to Mama! Tap Mama!", m: 'excited' },
  { k: 'mamaHintHi', t: 'Tap Mama, to say hello!', m: 'gentle' },
  { k: 'mamaHi', t: "Hello, Joey! Hello, Rosy and Wazzy! I'm so happy to see you!", m: 'happy' },
  { k: 'mamaMilk', t: 'Joey has a surprise for Mama! Tap the milk, to give it to Mama!', m: 'happy' },
  { k: 'milkHint2', t: 'Tap the milk!', m: 'gentle' },
  { k: 'mamaThanks', t: 'Thank you for the milk, Joey!', m: 'happy' },
  { k: 'mamaFlowers', t: 'And now, the flowers! Tap the flowers, for Mama!', m: 'happy' },
  { k: 'flowersHint', t: 'Tap the flowers!', m: 'gentle' },
  { k: 'mamaYay', t: 'Oh, what beautiful flowers! Thank you, Joey. I love you! Welcome home, everybody!', m: 'celebrate' },
];
setLines(LINES);

// ───────────────────────── worlds ─────────────────────────
let town = null, park = null, course = 'school';
function showWorld(c) {
  if (c === 'school' && !town) { town = buildTown(); scene.add(town.group); }
  if (c === 'ranch' && !park) { park = buildPark(); scene.add(park.group); }
  if (town) town.group.visible = c === 'school';
  if (park) park.group.visible = c === 'ranch';
}
const groundAt = (x, z) => course === 'ranch' ? parkGround(x, z) : 0;
let extraColliders = [];
function blocked(x, z) {
  if (course === 'ranch') return parkBlocked(x, z);
  if (Math.abs(z) > TOWN_Z || x < X0 + 3 || x > X1 - 3) return true;
  for (const [cx, cz, r] of town.colliders) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  for (const [cx, cz, r] of extraColliders) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  return false;
}
const fwdOf = h => V3(Math.cos(h), 0, -Math.sin(h)), leftOf = h => V3(-Math.sin(h), 0, -Math.cos(h));

// ───────────────────────── input: taps on 3D things, the driving buttons, the keyboard ─────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let targets = [];
const bubbleMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
function addTarget(obj, fn, id, hitR = 0) {
  let hit = obj;
  if (hitR) { hit = new THREE.Mesh(G.sphLo, bubbleMat); hit.scale.setScalar(hitR); scene.add(hit); obj.getWorldPosition(hit.position); }
  const t = { obj: hit, fn, id, owner: obj }; targets.push(t); return t;
}
const clearTargets = () => { targets.forEach(t => t.obj !== t.owner && scene.remove(t.obj)); targets = []; };
onFrame(() => targets.forEach(t => { if (t.obj !== t.owner) t.owner.getWorldPosition(t.obj.position); }));
function tapTarget(t) { audioOn(); t.fn(); }
renderer.domElement.addEventListener('pointerdown', e => {
  audioOn();
  if (!targets.length) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(targets.map(t => t.obj), true);
  for (const h of hits) { const t = targets.find(t => { for (let o = h.object; o; o = o.parent) if (o === t.obj) return true; return false; }); if (t) { tapTarget(t); return; } }
  // forgiving taps for small fingers: the nearest target on screen within a thumb's reach
  let best = null, bd = 1e9; const p = V3();
  targets.forEach(t => { t.owner.getWorldPosition(p); p.project(camera); const dx = (p.x - ndc.x) * innerWidth / 2, dy = (p.y - ndc.y) * innerHeight / 2, d = Math.hypot(dx, dy); if (p.z < 1 && d < bd) { bd = d; best = t; } });
  if (best && bd < Math.min(innerWidth, innerHeight) * .12) tapTarget(best);
});
const input = { left: false, right: false };
let lastInput = 0, cruise = false;
const GO_SVG = '<svg viewBox="0 0 24 24"><path d="M5 15l7-8 7 8" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STOP_SVG = '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="#fff"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="#fff"/></svg>';
function setCruise(on) { cruise = on; const g = $('#go'); g.classList.toggle('riding', on); g.innerHTML = on ? STOP_SVG : GO_SVG; lastInput = clock.t; if (on) g.classList.remove('hint'); }
$('#go').addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); if (mode === 'drive') { setCruise(!cruise); SFX.pick(); } });
document.querySelectorAll('[data-key]').forEach(b => {
  const k = b.dataset.key, on = e => { e.preventDefault(); audioOn(); input[k] = true; b.classList.add('on'); lastInput = clock.t; try { b.setPointerCapture(e.pointerId); } catch (x) {} },
    off = () => { input[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
});
const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
addEventListener('keydown', e => { const k = KEYS[e.key]; if (k) { input[k] = true; lastInput = clock.t; e.preventDefault(); }
  if ((e.key === 'ArrowUp' || e.key === 'w') && !e.repeat && mode === 'drive') { setCruise(!cruise); e.preventDefault(); } if ((e.key === 'ArrowDown' || e.key === 's') && mode === 'drive') setCruise(false);
  if (e.key === ' ') ringBell(); if (e.key === 'c') cycleCam(); });
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k) input[k] = false; });
addEventListener('blur', () => Object.keys(input).forEach(k => input[k] = false));
function ringBell() { audioOn(); SFX.bell(); if (joey) tween(.4, k => joey.bike.bell.rotation.y = Math.sin(k * Math.PI * 6) * .4); }
$('#bell').addEventListener('pointerdown', e => { e.preventDefault(); ringBell(); });

// ───────────────────────── camera ─────────────────────────
const CAMS = ['behind', 'above', 'eyes'];
let camMode = 'behind';
const cam = { look: V3(), pos: V3(), wantLook: V3(), wantPos: V3(), speed: 2.5, last: null, story: true };
// a story shot: look at a spot from the side, from this far, this high; narrow screens back off so the width fits
function frame(look, dist, height = .3, needW = dist * .9, side = 0, crop = true) {
  cam.last = [look.clone(), dist, height, needW, side, crop]; cam.story = true; cam.speed = 2.5; cam.push = 0;
  if (camera.aspect < .8 && crop) needW *= .68;
  const hFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * camera.aspect);
  const d = Math.max(dist, needW / (2 * Math.tan(hFov / 2)));
  cam.wantLook.copy(look); cam.wantPos.set(look.x + side, look.y + d * height, look.z + d);
  if (camera.aspect < .8) { const up = (d - dist) * .14; cam.wantLook.y += up; cam.wantPos.y += up; }
  if (FAST) snapCam(); // tests: no camera travel, so screen taps land where expected
}
onResize(() => { if (cam.story && cam.last) frame(...cam.last); });
// a camera angle for a scene: a cut (or a glide) to a position looking at a point, with an optional slow push in
function shot(pos, look, { cut = true, push = 0, speed = 2.5 } = {}) {
  cam.story = true; cam.last = null; cam.speed = speed; cam.push = push;
  if (camera.aspect < .8) pos = look.clone().add(pos.clone().sub(look).multiplyScalar(1.5)); // tall screens: step back
  cam.wantPos.copy(pos); cam.wantLook.copy(look);
  if (cut || FAST) snapCam();
}
const snapCam = () => { cam.look.copy(cam.wantLook); cam.pos.copy(cam.wantPos); };
const CAM_ICONS = {
  behind: '<svg viewBox="0 0 48 48"><circle cx="24" cy="20" r="7" fill="#fff"/><path d="M11 42c0-7 6-12 13-12s13 5 13 12z" fill="#fff"/><path d="M17 8l7-6 7 6" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  above: '<svg viewBox="0 0 48 48"><rect x="9" y="14" width="30" height="26" rx="4" fill="none" stroke="#fff" stroke-width="3.5"/><circle cx="24" cy="27" r="6" fill="#fff"/><path d="M17 3l7 6 7-6" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  eyes: '<svg viewBox="0 0 48 48"><path d="M3 24q21-20 42 0q-21 20-42 0z" fill="#fff"/><circle cx="24" cy="24" r="8" fill="#22324a"/><circle cx="27" cy="21" r="3" fill="#fff"/></svg>',
};
function cycleCam() { audioOn(); camMode = CAMS[(CAMS.indexOf(camMode) + 1) % 3]; $('#cam').innerHTML = CAM_ICONS[camMode]; SFX.pick(); }
$('#cam').innerHTML = CAM_ICONS[camMode];
$('#cam').addEventListener('pointerdown', e => { e.preventDefault(); cycleCam(); });
function setFov(f) { if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } }
function driveCam(dt) {
  const f = fwdOf(joey.heading), gy = joey.root.position.y;
  joey.head.visible = camMode !== 'eyes';
  if (camMode === 'eyes') {
    const h = V3(); joey.head.getWorldPosition(h);
    cam.pos.copy(h).addScaledVector(f, .2).add(V3(0, .12, 0)); cam.look.copy(cam.pos).addScaledVector(f, 6).add(V3(0, -2.1, 0));
    setFov(62); return;
  }
  setFov(40);
  const tall = camera.aspect < .8 ? 1.55 : 1;
  const up = joey.horse ? .9 : 0;
  if (camMode === 'behind') { cam.wantPos.set(joey.x, gy + up + 3.1 * tall, joey.z).addScaledVector(f, -6.6 * tall); cam.wantLook.set(joey.x, gy + 1.3, joey.z).addScaledVector(f, 3.5); }
  else { cam.wantPos.set(joey.x, gy + 10.5 * tall, joey.z).addScaledVector(f, -4.5 * tall); cam.wantLook.set(joey.x, gy + .4, joey.z).addScaledVector(f, 1.6); }
  if (course === 'school') cam.wantPos.z = clamp(cam.wantPos.z, -6.5, 6.5);
  cam.wantPos.y = Math.max(cam.wantPos.y, groundAt(cam.wantPos.x, cam.wantPos.z) + 1.2);
  const k = 1 - Math.exp(-dt * 4); cam.pos.lerp(cam.wantPos, k); cam.look.lerp(cam.wantLook, k);
}

// ───────────────────────── the guide arrow and the stop ring ─────────────────────────
const arrow = new THREE.Group(); scene.add(arrow); arrow.visible = false;
{ const am = paint(0xf2b81e, { emissive: 0x7a5200, emissiveIntensity: .5 }), sh = new THREE.Shape();
  sh.moveTo(.55, 0); sh.lineTo(-.05, .5); sh.lineTo(-.05, .2); sh.lineTo(-.5, .2); sh.lineTo(-.5, -.2); sh.lineTo(-.05, -.2); sh.lineTo(-.05, -.5); sh.closePath();
  const a = mesh(new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 }), am, 0, 0, 0, arrow); a.rotation.x = -Math.PI / 2; a.castShadow = false;
  arrow.userData.plate = a; }
const ring = new THREE.Group(); scene.add(ring); ring.visible = false;
{ const rm = new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: .85, toneMapped: false, depthWrite: false });
  const r = mesh(new THREE.TorusGeometry(1.7, .09, 8, 48), rm, 0, .08, 0, ring); r.rotation.x = Math.PI / 2; r.castShadow = false;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(1, 'rgba(255,226,150,.32)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const beam = mesh(new THREE.CylinderGeometry(1.55, 1.7, 3.2, 32, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 0, 1.6, 0, ring); beam.castShadow = false; }
arrow.scale.setScalar(.75);

// ───────────────────────── the riders ─────────────────────────
let dyn = new THREE.Group(); scene.add(dyn);
let joey, uni, friend, cat, owl = null, owlBooks = null, grocer = null, mama = null, monkeys = [], friendRiding = false, mode = 'title';
const riders = () => [joey, uni, friend];
function placeRider(r) {
  const y = groundAt(r.x, r.z), f = fwdOf(r.heading);
  r.root.position.set(r.x, y, r.z); r.root.rotation.y = r.heading;
  if (r.onBike || r.horse) { const s = (groundAt(r.x + f.x * .45, r.z + f.z * .45) - groundAt(r.x - f.x * .45, r.z - f.z * .45)) / .9; r.root.rotation.z = Math.atan(s); } else r.root.rotation.z = 0;
}
function buildCast(c) {
  course = c; showWorld(c);
  scene.remove(dyn); dyn = new THREE.Group(); scene.add(dyn);
  joey = makeRider('joey', 0xc8302a); uni = makeRider('uni', 0x2a8f94); friend = makeRider('friend', 0xe8862a);
  [joey, uni, friend].forEach(r => dyn.add(r.root));
  Object.assign(joey, { x: START_X, z: .85, heading: 0, v: 0 }); Object.assign(uni, { x: START_X + 1.5, z: -.85, heading: 0, v: 0 });
  extraColliders = []; cat = null; owl = null; grocer = null; mama = null; monkeys = [];
  if (c === 'school') {
    // Wazzy waits inside his house; his bike leans on the sidewalk
    Object.assign(friend, { x: FRIEND_X - 3.6, z: -2.75, heading: 0, v: 0 }); friend.onBike = false; friend.body.visible = false; friendRiding = false;
    extraColliders.push([FRIEND_X - 3.6, -2.75, .9]);
    cat = makeCat(); cat.position.copy(town.catSpot); cat.rotation.y = -Math.PI / 2 + .3; dyn.add(cat);
    town.friendDoor.rotation.y = 0;
    owl = makeOwl(); owl.position.set(TEACH_X + 3.4, .12, -3.0); owl.rotation.y = -Math.PI / 2; dyn.add(owl);
    owlBooks = new THREE.Group(); owlBooks.position.set(.66, .8, 0); owl.userData.body.add(owlBooks);
    for (let i = 0; i < 4; i++) { const b = makeBook(i); b.position.set(rand(-.02, .02), i * .066, 0); b.rotation.y = rand(-.15, .15) + Math.PI / 2; owlBooks.add(b); }
    owl.userData.wings.forEach(w => w.rotation.z = .95);
  } else {
    park.reset();
    // the grocer, holding a carrier of six milk bottles, at the store's door
    grocer = makeOwl({ grocer: true }); grocer.position.copy(park.store.door); grocer.rotation.y = -Math.PI / 2; dyn.add(grocer);
    const milk = makeMilkCarrier(); milk.position.set(.7, .62, 0); milk.rotation.y = Math.PI / 2; grocer.userData.body.add(milk); grocer.userData.milk = milk;
    grocer.userData.wings.forEach(w => w.rotation.z = .95);
    // monkeys on two of the magical tree's branches
    monkeys = [1, 3].map(i => { const st = park.magic.steps[i], m = makeMonkey(), side = Math.sign(st.pos.x - TREE.x) || 1;
      m.position.set(TREE.x + (st.pos.x - TREE.x) * .45, st.pos.y - .3, TREE.z + (st.pos.z - TREE.z) * .45 + .2); m.rotation.y = -Math.PI / 2 - side * .4; m.scale.setScalar(1.2); dyn.add(m); m.userData.wave = 0; return m; });
    // Mama Bear waits in her front yard
    mama = makeBear(); mama.position.copy(park.home.mama); mama.rotation.y = -Math.PI / 2; dyn.add(mama); mama.userData.wave = 0;
    Object.assign(friend, { x: START_X - 2.4, z: 0, heading: 0, v: 0 }); friendRiding = true;
  }
  riders().forEach(placeRider);
}

// ───────────────────────── the course: stops in order ─────────────────────────
let STOPS = [], stopIdx = 0, hill = {};
const track = $('#track');
const ICONS = {
  cat: '<svg viewBox="0 0 40 40"><path d="M8 34V14l5-8 4 8h6l4-8 5 8v20z" fill="#e8923a"/><circle cx="15" cy="21" r="2.6" fill="#222"/><circle cx="25" cy="21" r="2.6" fill="#222"/><path d="M17 27q3 3 6 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  ice: '<svg viewBox="0 0 40 40"><path d="M12 18l8 20 8-20z" fill="#d89a52"/><circle cx="20" cy="14" r="9" fill="#f3a0b0"/><circle cx="20" cy="5" r="3" fill="#b01828"/></svg>',
  friend: '<svg viewBox="0 0 40 40"><path d="M5 18q15-18 30 0" fill="#e0883a"/><circle cx="20" cy="23" r="12" fill="#3f8fa6"/><path d="M14 12l-2-8 6 6zM26 12l2-8-6 6z" fill="#f3ead6"/><circle cx="15" cy="22" r="2.6" fill="#222"/><circle cx="25" cy="22" r="2.6" fill="#222"/><path d="M15 29q5 4 10 0" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  teacher: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="24" rx="12" ry="13" fill="#8a5c3c"/><circle cx="15" cy="19" r="5" fill="#f2e4cc"/><circle cx="25" cy="19" r="5" fill="#f2e4cc"/><circle cx="15" cy="19" r="2.4" fill="#222"/><circle cx="25" cy="19" r="2.4" fill="#222"/><circle cx="15" cy="19" r="5.6" fill="none" stroke="#b8902a" stroke-width="1.4"/><circle cx="25" cy="19" r="5.6" fill="none" stroke="#b8902a" stroke-width="1.4"/><path d="M18 24l2 4 2-4z" fill="#e0a030"/><path d="M10 9l3 6M30 9l-3 6" stroke="#5c3a26" stroke-width="3" stroke-linecap="round"/><rect x="12" y="30" width="16" height="4" rx="1" fill="#2f5f9a"/></svg>',
  school: '<svg viewBox="0 0 40 40"><path d="M4 18h32v18H4z" fill="#a83a2c"/><path d="M2 19L20 8l18 11z" fill="#4a4e58"/><path d="M16 4h8v8h-8z" fill="#f4f1ea"/><path d="M17 26h6v10h-6z" fill="#f4f1ea"/></svg>',
  falls: '<svg viewBox="0 0 40 40"><path d="M5 5h30v9H5z" fill="#8d8a84"/><path d="M14 13h12v19H14z" fill="#9fd0e8"/><path d="M17 15v15M23 15v15" stroke="#fff" stroke-width="2"/><ellipse cx="20" cy="33" rx="16" ry="5" fill="#6f9fb4"/></svg>',
  ranch: '<svg viewBox="0 0 40 40"><path d="M13 36l2-14q-5-3-4-10l7-6 4-3 2 4q6 2 8 9l2 9-5 2-4-6-2 19z" fill="#f2a2c2"/><path d="M18 6q-6 5-5 14l4-6z" fill="#d8487e"/><circle cx="27" cy="13" r="1.8" fill="#222"/></svg>',
  tree: '<svg viewBox="0 0 40 40"><path d="M17 38l1-14h4l1 14z" fill="#8a5a36"/><circle cx="20" cy="15" r="12" fill="#5aa848"/><circle cx="13" cy="12" r="2.4" fill="#f0a8c8"/><circle cx="26" cy="18" r="2.4" fill="#f0a8c8"/><circle cx="22" cy="9" r="2" fill="#fff2a0"/><rect x="25" y="2" width="6" height="9" rx="2" fill="#f0506e"/><path d="M28 11v4" stroke="#d8b080" stroke-width="2"/></svg>',
  garden: '<svg viewBox="0 0 40 40"><path d="M20 38V18M20 28q-6-2-8-7M20 26q6-1 8-6" stroke="#3f8a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="20" cy="13" r="7" fill="#c8202e"/><circle cx="20" cy="13" r="3.4" fill="#9a1020"/><circle cx="10" cy="20" r="4" fill="#f6c21e"/><circle cx="30" cy="19" r="4" fill="#f08aa8"/></svg>',
  home: '<svg viewBox="0 0 40 40"><path d="M6 20h28v16H6z" fill="#f2dcb0"/><path d="M3 21L20 7l17 14z" fill="#8a4a3a"/><path d="M17 26h6v10h-6z" fill="#3a6a8a"/><path d="M20 15c-2-3-6-1-4 2l4 3 4-3c2-3-2-5-4-2z" fill="#e8425a"/></svg>',
  grocery: '<svg viewBox="0 0 40 40"><path d="M15 4h10v5l3 5v22H12V14l3-5z" fill="#f6f3ea" stroke="#9ab" stroke-width="1"/><path d="M15 3h10v4H15z" fill="#c8302a"/><path d="M12 20h16v8H12z" fill="#2f5f9a"/><text x="20" y="26.5" font-size="6" fill="#fff" text-anchor="middle" font-family="Arial" font-weight="700">MILK</text></svg>',
};
function setupTrack() {
  track.querySelectorAll('.stop').forEach(e => e.remove());
  const end = STOPS[STOPS.length - 1].x;
  STOPS.forEach(s => { const d = document.createElement('div'); d.className = 'stop'; d.style.left = ((s.x - START_X) / (end - START_X) * 100) + '%'; d.innerHTML = ICONS[s.icon]; track.appendChild(d); s.el = d; });
}
const doneStop = () => STOPS[stopIdx] && STOPS[stopIdx].el.classList.add('done');

// drive the three riders into their places for a scene (Joey at x, facing along the street)
async function parkRiders(x, uniDx = 1.5) {
  const slots = [[joey, x, .85], [uni, x + uniDx, -.85]]; if (friendRiding) slots.push([friend, x - (friend.horse ? 4.2 : 2.4), friend.horse ? -.4 : 0]);
  const from = slots.map(([r]) => [r.x, r.z, r.heading]);
  await tween(1.2, k => slots.forEach(([r, tx, tz], i) => {
    const [x0, z0, h0] = from[i], px = r.x, pz = r.z;
    r.x = lerp(x0, tx, k); r.z = lerp(z0, tz, k); r.heading = lerpAngle(h0, 0, k);
    r.wheelA += Math.hypot(r.x - px, r.z - pz) / WR;
  }));
  slots.forEach(([r, tx, tz]) => { r.x = tx; r.z = tz; r.heading = 0; r.v = 0; });
}

// ───────────────────────── driving, every frame ─────────────────────────
let bumpT = 0, wantHint = 0;
function follow(r, tx, tz, dt) {
  const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
  const want = d < .12 ? 0 : clamp(d * 3, 0, 28);
  r.v = (r.v || 0) + (want - (r.v || 0)) * Math.min(1, dt * 4);
  if (d < .01 || r.v < .01) return;
  const dir = Math.atan2(-dz, dx), diff = Math.abs(((dir - r.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI), back = diff > 2.2 && d < 2.5;
  if (!back) r.heading = lerpAngle(r.heading, dir, Math.min(1, dt * 4));
  const step = Math.min(d, r.v * dt), nx = r.x + dx / d * step, nz = r.z + dz / d * step;
  if (!blocked(nx, nz)) { r.x = nx; r.z = nz; } else if (!blocked(nx, r.z)) r.x = nx; else if (!blocked(r.x, nz)) r.z = nz;
  r.wheelA += (back ? -1 : 1) * step / WR;
}
onFrame((t, dt) => {
  if (!joey) return;
  if (course === 'school' && town) waveFlags(t);
  if (course === 'ranch' && park) park.update(t, dt, joey);
  if (cat) blink(cat.userData.eyes, t, cat.userData.blinkSt);
  if (owl) animOwl(owl, t);
  if (grocer) animOwl(grocer, t);
  monkeys.forEach((m, i) => { const u = m.userData; blink(u.eyes, t, u.blinkSt); u.body.rotation.x = Math.sin(t * 1.6 + i) * .08;
    u.arms.forEach((a, j) => a.rotation.x = (j ? 1 : -1) * (u.wave * (2.3 + Math.sin(t * 9 + j) * .35) + (1 - u.wave) * .1)); u.head.rotation.y = Math.sin(t * .9 + i) * .3; });
  if (mama) { const u = mama.userData; blink(u.eyes, t, u.blinkSt); u.arms[1].rotation.x = u.wave * (2.4 + Math.sin(t * 8) * .35); u.head.rotation.z = Math.sin(t * 1.1) * .05; }
  riders().forEach(r => {
    if (r.dryRate && r.wet > 0) setWet(r, Math.max(0, r.wet - dt * r.dryRate));
    if (r.wet > .05 && Math.random() < r.wet * dt * 40) { const p = V3(); r.body.getWorldPosition(p); burst(p.add(V3(rand(-.3, .3), rand(.1, 1.1), rand(-.3, .3))), { n: 1, colors: [0xcfeaf8], size: .05, speed: .05, up: -.3, grav: -9, life: .5 }); }
  });
  if (mode === 'drive') {
    const f = fwdOf(joey.heading);
    const slope = (groundAt(joey.x + f.x * .4, joey.z + f.z * .4) - groundAt(joey.x - f.x * .4, joey.z - f.z * .4)) / .8;
    // uphill is a little slower; downhill is much faster, wheee!
    let want = cruise ? 10.5 * (slope < 0 ? Math.min(2.4, 1 - slope * 3.2) : Math.max(.55, 1 - slope * 1.4)) : 0;
    if (FAST && cruise) want = 30;
    joey.v += (want - joey.v) * Math.min(1, dt * (Math.abs(want) > Math.abs(joey.v) ? 1.8 : 3.5));
    if (Math.abs(joey.v) < .02 && !want) joey.v = 0;
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    joey.heading += steer * 1.8 * (.45 + .55 * Math.min(1, Math.abs(joey.v) / 2.5)) * dt;
    const nx = joey.x + Math.cos(joey.heading) * joey.v * dt, nz = joey.z - Math.sin(joey.heading) * joey.v * dt;
    let moved = Math.abs(joey.v * dt);
    if (!blocked(nx, nz)) { joey.x = nx; joey.z = nz; }
    else if (!blocked(nx, joey.z)) { joey.x = nx; moved *= .7; }
    else if (!blocked(joey.x, nz)) { joey.z = nz; moved *= .7; }
    else { moved = 0; if (Math.abs(joey.v) > 1 && t > bumpT) { SFX.bump(); bumpT = t + .8; } joey.v = 0; }
    joey.wheelA += Math.sign(joey.v) * moved / WR;
    // Rosy rides beside Joey, Wazzy behind
    const fw = fwdOf(joey.heading), lf = leftOf(joey.heading);
    let rx = joey.x + fw.x * .2 + lf.x * 1.5, rz = joey.z + fw.z * .2 + lf.z * 1.5;
    if (blocked(rx, rz)) { rx = joey.x - fw.x * 1.8; rz = joey.z - fw.z * 1.8; }
    follow(uni, rx, rz, dt);
    if (friendRiding) { let wx = joey.x - fw.x * .4 - lf.x * 1.5, wz = joey.z - fw.z * .4 - lf.z * 1.5; if (blocked(wx, wz)) { wx = joey.x - fw.x * 2.8; wz = joey.z - fw.z * 2.8; } follow(friend, wx, wz, dt); }
    // keep them from riding through each other
    const team = friendRiding ? riders() : [joey, uni];
    for (const a of team) for (const b of team) if (a !== b && b !== joey) {
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const R = a.horse || b.horse ? 1.7 : 1.05;
      if (d < R && d > 1e-4) { const p = (R - d) / d; if (!blocked(b.x + dx * p, b.z + dz * p)) { b.x += dx * p; b.z += dz * p; } }
    }
    if (course === 'ranch') {
      if (!hill.up && joey.x > 146 && joey.x < 166) { hill.up = true; say('hillUp'); }
      if (!hill.down && joey.x > 169 && joey.x < 185) { hill.down = true; say('hillDown'); SFX.whee(); }
      if (!hill.down2 && joey.x > 511 && joey.x < 528) { hill.down2 = true; say('hillDown'); SFX.whee(); }
    }
    // the next stop: a glowing ring there, and an arrow pointing the way
    const s = STOPS[stopIdx];
    if (s) {
      ring.visible = true; ring.position.set(s.x, groundAt(s.x, s.z), s.z); ring.rotation.y = t;
      ring.children[0].material.opacity = .65 + Math.sin(t * 5) * .25;
      const dx = s.x - joey.x, dz = s.z - joey.z, dd = Math.hypot(dx, dz);
      arrow.visible = dd > 5;
      const eyes = camMode === 'eyes';
      arrow.position.set(joey.x, joey.root.position.y + (eyes ? 2.6 : 3.2) + Math.sin(t * 4) * .08, joey.z).addScaledVector(fw, eyes ? 5.5 : 2.6);
      arrow.rotation.set(0, Math.atan2(-dz, dx), 0); arrow.userData.plate.rotation.set(-Math.PI / 2, 0, 0); arrow.rotation.z = eyes ? .9 : camMode === 'above' ? 0 : 1.0;
      if (dd < 2.1) { mode = 'story'; setCruise(false); ring.visible = arrow.visible = false; Object.keys(input).forEach(k => input[k] = false); document.querySelectorAll('[data-key]').forEach(b => b.classList.remove('on')); runStop(s.fn); }
    }
    // a gentle reminder when nobody drives for a while
    if (cruise || input.left || input.right) { lastInput = t; $('#go').classList.remove('hint'); }
    else if (t - lastInput > 9 && t > wantHint) { wantHint = t + 12; $('#go').classList.add('hint'); say('driveHint'); }
    if (mode === 'drive') driveCam(dt); // (not on the frame a stop begins: the stop has set its own shot)
  } else {
    joey.head.visible = true; setFov(40);
    if (cam.push) { const d = V3().subVectors(cam.wantLook, cam.wantPos); cam.wantPos.addScaledVector(d, cam.push * dt); }
    const k = 1 - Math.exp(-dt * cam.speed); cam.look.lerp(cam.wantLook, k); cam.pos.lerp(cam.wantPos, k);
  }
  riders().forEach(r => { placeRider(r); poseRider(r, t); });
  const end = STOPS.length ? STOPS[STOPS.length - 1].x : SCHOOL_X;
  const kk = clamp((joey.x - START_X) / (end - START_X), 0, 1);
  track.querySelector('.me').style.left = (kk * 100) + '%'; track.querySelector('.fill').style.width = (kk * 100) + '%';
});
async function runStop(fn) {
  showDrive(false);
  try { await fn(); } catch (e) { console.error('stop failed', e && e.stack || e); clearTargets(); }
  stopIdx++;
  if (stopIdx < STOPS.length) { cam.story = false; showDrive(true); mode = 'drive'; lastInput = clock.t; }
}
function showDrive(on) { document.querySelectorAll('.drive').forEach(e => e.classList.toggle('off', !on)); track.classList.toggle('off', !on && mode === 'title'); }

// ───────────────────────── helpers for the scenes ─────────────────────────
function glowRing(parent, y = 0, r = .8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0b0, transparent: true, depthWrite: false, opacity: .8 }));
  s.position.y = y; s.scale.setScalar(r * 2); parent.add(s); s.renderOrder = -1;
  const f = onFrame(t => { s.material.opacity = .4 + Math.sin(t * 5) * .3; s.scale.setScalar(r * 2 * (1 + Math.sin(t * 5) * .08)); });
  return () => { parent.remove(s); offFrame(f); };
}
// wait for a tap on one of these: they can be tapped right away, and a hint repeats if nothing happens
function waitTap(list, hintKey, hintEvery = 10000) {
  return new Promise(res => {
    let done = false, hintT = null;
    const hint = () => { if (done) return; say(hintKey); hintT = setTimeout(hint, hintEvery); };
    hintT = setTimeout(hint, hintEvery);
    list.forEach(({ obj, id, r }) => addTarget(obj, () => { if (done) return; done = true; clearTimeout(hintT); clearTargets(); res(id); }, id, r));
  });
}

async function chooseHelmet(r, designs, line, doneLine) {
  placeRider(r); poseRider(r, clock.t); scene.updateMatrixWorld();
  const head = V3(); r.head.getWorldPosition(head);
  frame(V3(head.x + .45, head.y + .35, r.z + .5), 6.8, .1, 5.8, r === uni ? 1.2 : 0, false);
  const hs = designs.map((d, i) => {
    const h = makeHelmet(d); const p = V3(head.x - 1.12 + i * 1.12 + .45, head.y + 1.1, r.z + 1.3);
    h.position.copy(p); h.scale.setScalar(.01); scene.add(h);
    tween(.5, k => h.scale.setScalar(.01 + k * .92), E.back);
    h.userData.spin = onFrame(t => { if (h.parent !== scene) return; h.rotation.set(.4, Math.sin(t * 1.2 + i) * .7 - Math.PI / 2, 0, 'XYZ'); h.position.y = p.y + Math.sin(t * 2 + i) * .06; });
    return h;
  });
  SFX.pop();
  const rings = hs.map(h => glowRing(h, .1, .55));
  say(line); // the helmets can be tapped while the question is still being asked
  const id = await waitTap(hs.map((h, i) => ({ obj: h, id: i, r: .62 })), 'pickHint');
  rings.forEach(f => f());
  const pick = hs[id]; SFX.pick();
  hs.forEach((h, i) => { offFrame(h.userData.spin); if (i !== id) tween(.35, k => h.scale.setScalar((1 - k) * .92 + .001)).then(() => scene.remove(h)); });
  const from = pick.position.clone(), fromQ = pick.quaternion.clone(), to = V3(), toQ = new THREE.Quaternion();
  wearHelmet(r, pick); pick.getWorldPosition(to); pick.getWorldQuaternion(toQ); const sc = pick.scale.x;
  scene.attach(pick); pick.position.copy(from);
  await tween(.8, k => { pick.position.lerpVectors(from, to, k); pick.position.y += Math.sin(k * Math.PI) * .6; pick.quaternion.slerpQuaternions(fromQ, toQ, k); pick.scale.setScalar(lerp(.92, sc, k)); });
  wearHelmet(r, pick);
  SFX.click(); burst(to.clone().add(V3(0, .3, 0)), { n: 16 }); SFX.sparkle();
  r.bounce = 0; await tween(.4, k => r.bounce = Math.sin(k * Math.PI) * .12);
  await say(doneLine);
}
async function giveHelmet(r, design, line) {
  placeRider(r); poseRider(r, clock.t); scene.updateMatrixWorld();
  const head = V3(); r.head.getWorldPosition(head);
  frame(V3(head.x + .6, head.y, r.z + .3), 6.5, .12, 6);
  const h = makeHelmet(design); wearHelmet(r, h);
  const to = V3(); h.getWorldPosition(to);
  scene.attach(h); const from = to.clone().add(V3(0, 1.6, 0)); h.position.copy(from);
  await sleep(500); SFX.pop();
  await tween(.8, k => h.position.lerpVectors(from, to, k), E.out);
  wearHelmet(r, h); SFX.click(); burst(to.clone().add(V3(0, .3, 0)), { n: 14 }); SFX.sparkle();
  await tween(.4, k => r.bounce = Math.sin(k * Math.PI) * .12);
  await say(line);
}

// ───────────────────────── the stops ─────────────────────────
async function catStop() {
  frame(V3(CAT_X + .8, 2.1, -1.2), 9, .14, 8.5);
  await parkRiders(CAT_X);
  const meowing = setInterval(() => SFX.meow(), 3200); SFX.meow();
  const wig = onFrame(t => { cat.userData.tail.rotation.x = Math.sin(t * 6) * .3; cat.userData.head.rotation.z = Math.sin(t * 3) * .1; });
  const rg = glowRing(cat, .25, .55);
  say('cat');
  // after a moment, a second angle: low under the branch, looking up at the kitty's face
  const kitty = cat.position.clone().add(V3(0, .25, 0));
  const angle2 = setTimeout(() => shot(V3(CAT_X + 2.4, .7, 2.0), kitty, { push: .03 }), FAST ? 20 : 3800);
  await waitTap([{ obj: cat, id: 'cat', r: .8 }], 'catHint');
  clearTimeout(angle2); clearInterval(meowing); rg(); offFrame(wig); SFX.meow();
  shot(V3(CAT_X - .4, 2.4, 7.6), V3(CAT_X - .2, 2.1, -.8), { push: .02 });
  say('catJump');
  await tween(.3, k => cat.scale.set(1 + k * .1, 1 - k * .25, 1));
  scene.updateMatrixWorld();
  const top = V3(); joey.helmet.getWorldPosition(top); top.y += .38;
  const from = cat.position.clone(); SFX.hop();
  await tween(.9, k => { cat.position.lerpVectors(from, top, k); cat.position.y += Math.sin(k * Math.PI) * 1.1; cat.scale.set(1, 1 + Math.sin(k * Math.PI) * .15, 1); cat.rotation.y = lerp(-Math.PI / 2 + .3, 0, k); }, E.lin);
  SFX.boing();
  await tween(.35, k => { joey.bounce = -Math.sin(k * Math.PI) * .1; cat.scale.set(1 + Math.sin(k * Math.PI) * .2, 1 - Math.sin(k * Math.PI) * .2, 1); });
  await sleep(500);
  SFX.whee();
  const pth = new THREE.CatmullRomCurve3([top.clone(), V3(joey.x - .5, 1.95, joey.z), V3(joey.x - .95, 1.5, joey.z), V3(joey.x - 1.5, .95, joey.z + .05), V3(joey.x - 2.1, .05, joey.z + .3)]);
  await tween(1.4, k => { pth.getPoint(k, cat.position); cat.rotation.y = Math.PI; cat.rotation.z = -.4 * Math.sin(k * Math.PI); });
  cat.rotation.z = 0; SFX.hop();
  const f2 = cat.position.clone(), to2 = V3(joey.x - 2.6, .12, 2.4);
  await tween(.7, k => { cat.position.lerpVectors(f2, to2, k); cat.position.y = .12 + Math.sin(k * Math.PI) * .5; cat.rotation.y = lerp(Math.PI, Math.PI * 1.5 - .4, k); });
  // a close look at the kitty, safe on the sidewalk
  shot(to2.clone().add(V3(1.1, .55, 2.3)), to2.clone().add(V3(0, .3, 0)), { push: .04 });
  SFX.purr();
  burst(cat.position.clone().add(V3(0, .6, 0)), { n: 10, tex: heartTex, colors: [0xffffff], size: .2, up: 2, speed: .8 });
  doneStop();
  await say('catSaved'); SFX.meow();
  await say('onward');
}

async function teacherStop() {
  const ox = TEACH_X + 3.4, ow = owl.userData;
  frame(V3(TEACH_X + 1.8, 1.5, -1.4), 9, .14, 9);
  await parkRiders(TEACH_X, -2.2);
  // one wing waves hello while the other keeps hold of the books
  const wave = onFrame(t => { ow.wings[1].rotation.set(Math.sin(t * 7) * .35 + .9, 0, -.2); });
  const rg = glowRing(owlBooks, .12, .5);
  const tapped = waitTap([{ obj: owlBooks, id: 'books', r: .75 }], 'booksHint');
  await Promise.race([say('teacher'), tapped]);
  offFrame(wave); ow.wings[1].rotation.set(0, 0, .95);
  shot(V3(ox + 2.9, 1.45, 1.6), V3(ox - .2, 1.2, -3.0), { push: .03 }); // closer on the teacher, from up the street
  say('teacherAsk');
  await tapped;
  rg();
  // one by one, the books hop into Joey's basket
  const basket = joey.bike.basket, books = [...owlBooks.children].reverse();
  shot(V3(TEACH_X + 1.4, 2.2, 6.6), V3(TEACH_X + 1.6, 1.15, -1.0), { push: .01 });
  for (let i = 0; i < books.length; i++) {
    const b = books[i]; scene.updateMatrixWorld();
    const from = V3(); b.getWorldPosition(from); scene.attach(b);
    const to = V3(); basket.localToWorld(to.set(0, -.05 + i * .066, 0));
    const q0 = b.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand(-.2, .2), 0)).premultiply(basket.getWorldQuaternion(new THREE.Quaternion()));
    SFX.hop();
    await tween(.55, k => { b.position.lerpVectors(from, to, k); b.position.y += Math.sin(k * Math.PI) * 1.1; b.quaternion.slerpQuaternions(q0, q1, k); b.rotation.z += Math.sin(k * Math.PI) * .6; });
    basket.attach(b); SFX.pop();
  }
  burst(V3().setFromMatrixPosition(basket.matrixWorld).add(V3(0, .4, 0)), { n: 12 });
  doneStop();
  await say('booksIn');
  // the teacher flies off ahead, to be at school first
  const p0 = owl.position.clone(), flap = onFrame(t => ow.wings.forEach((w, i) => w.rotation.set((i ? 1 : -1) * (1.1 + Math.sin(t * 16) * .9), 0, .2)));
  SFX.whee();
  await tween(2.2, k => { owl.position.set(p0.x + k * 14, p0.y + Math.pow(k, 1.4) * 9, p0.z - k * 6); owl.rotation.y = lerp(-Math.PI / 2, 0, Math.min(1, k * 2)); }, E.lin);
  offFrame(flap); owl.visible = false;
  await say('onward');
}

async function iceStop() {
  frame(V3(ICE_X + 1, 2, -.4), 7.4, .12, 6.8);
  await parkRiders(ICE_X);
  const cones = FLAVORS.map((f, i) => {
    const c = makeCone(f.color, { chips: f.chips }); const p = V3(ICE_X - 1.3 + i * 1.3 + 1, 3.0, 1.4);
    c.position.copy(p); c.scale.setScalar(.01); scene.add(c);
    tween(.5, k => c.scale.setScalar(.01 + k * 1.6), E.back);
    c.userData.spin = onFrame(t => { if (c.parent !== scene) return; c.position.y = p.y + Math.sin(t * 2 + i) * .07; c.rotation.y = t * .8 + i; });
    return c;
  });
  SFX.pop();
  const rings = cones.map(c => glowRing(c, 0, .45));
  say('ice');
  const id = await waitTap(cones.map((c, i) => ({ obj: c, id: i, r: .62 })), 'iceHint');
  rings.forEach(f => f()); SFX.pick();
  cones.forEach((c, i) => { offFrame(c.userData.spin); if (i !== id) tween(.35, k => c.scale.setScalar((1 - k) * 1.6 + .001)).then(() => scene.remove(c)); });
  const mine = cones[id], hand = V3(.62, .82, .3), uHand = V3(.5, .82, .26);
  const holder = new THREE.Group(); joey.body.add(holder); holder.position.copy(hand); scene.updateMatrixWorld();
  const from = mine.position.clone(), fromS = mine.scale.x, to = V3(); holder.getWorldPosition(to); to.y += .22;
  await tween(.7, k => { mine.position.lerpVectors(from, to, k); mine.position.y += Math.sin(k * Math.PI) * .3; mine.scale.setScalar(lerp(fromS, 1, k)); });
  holder.add(mine); mine.position.set(0, .2, 0); mine.rotation.set(0, 0, 0); mine.scale.setScalar(1);
  const j0 = V3(GRIP_X - HIP.x, GRIP_Y - HIP.y, GRIP_Z);
  await tween(.4, k => joey.handOverride[0] = j0.clone().lerp(hand, k));
  say('iceUni');
  const uc = makeCone([0xf3a0b0, 0xf2d27a], { sprinkles: true, scoops: 2 }); const uh = new THREE.Group(); uni.body.add(uh); uh.position.copy(uHand); uh.add(uc); uc.position.y = .2; uc.scale.setScalar(.01);
  SFX.sparkle(); const u0 = V3(GRIP_X - HIP.x, GRIP_Y - HIP.y, GRIP_Z);
  await tween(.5, k => { uc.scale.setScalar(.01 + k); uni.handOverride[0] = u0.clone().lerp(uHand, k); }, E.back);
  await sleep(1200);
  shot(V3(ICE_X + 1.5, 2.15, 3.3), V3(ICE_X + .35, 1.95, .7), { push: .03 });
  say('iceLick');
  for (let n = 0; n < 3; n++) {
    const rg = glowRing(mine, .1, .35);
    await waitTap([{ obj: mine, id: 'lick', r: .6 }, { obj: joey.head, id: 'lick2', r: .55 }], 'iceLick');
    rg(); SFX.lick();
    await tween(.25, k => { joey.headNod = -Math.sin(k * Math.PI) * .35; uni.headNod = -Math.sin(k * Math.PI) * .3; });
    const sc = mine.userData.scoops, us = uc.userData.scoops, s0 = sc.scale.x;
    await tween(.2, k => { sc.scale.setScalar(lerp(s0, s0 - .3, k)); us.scale.setScalar(lerp(s0, s0 - .3, k)); });
    burst(V3().setFromMatrixPosition(mine.matrixWorld).add(V3(0, .3, 0)), { n: 8, tex: heartTex, colors: [0xffffff], size: .2, up: 2, speed: .8 });
  }
  SFX.crunch();
  await tween(.4, k => { mine.scale.setScalar(1 - k + .001); uc.scale.setScalar(1 - k + .001); });
  holder.remove(mine); uh.remove(uc);
  await tween(.4, k => { joey.handOverride[0] = hand.clone().lerp(j0, k); uni.handOverride[0] = uHand.clone().lerp(u0, k); });
  joey.handOverride[0] = uni.handOverride[0] = null;
  SFX.yay(); doneStop();
  await say('iceDone'); await say('onward');
}

async function friendStop() {
  const hx = FRIEND_X - 2, door = town.friendDoor;
  frame(V3(hx + .4, 1.9, -3.6), 11, .18, 10);
  await parkRiders(FRIEND_X);
  const rg = glowRing(door, .7, .9);
  say('friend');
  await waitTap([{ obj: door, id: 'door', r: 1 }], 'doorHint');
  rg();
  SFX.knock();
  shot(V3(hx + 2.2, 2.0, -1.4), V3(hx, 1.75, -7.0), { push: .03 }); // closer on the door
  await sleep(900); SFX.creak();
  await tween(.8, k => door.rotation.y = -k * 1.65);
  // Wazzy comes out of the hallway, onto the porch
  const f = friend; f.body.visible = true;
  f.body.removeFromParent(); dyn.add(f.body);
  const front = -9.2 + 2, inside = V3(hx, 1.16, front - .55), porch = V3(hx, 1.23, front + .75), step = V3(hx, .85, front + 2.1), gate = V3(hx, .85, -3.3);
  f.body.position.copy(inside); f.body.rotation.y = -Math.PI / 2; f.walkAmt = 1;
  const fh = makeHelmet(HELMETS.friend); f.body.add(fh); fh.position.set(.45, .55, .32); fh.scale.setScalar(.7);
  f.handOverride[0] = V3(.42, .5, .35);
  const walk = onFrame((t, dt) => { f.walk += dt; });
  await tween(1.2, k => { f.body.position.lerpVectors(inside, porch, k); f.body.position.y += Math.abs(Math.sin(k * 14)) * .03; }, E.lin);
  f.walkAmt = 0; SFX.chime();
  const wave = onFrame(t => { f.handOverride[1] = V3(.3, 1.05 + Math.sin(t * 9) * .12, -.4); });
  await say('friendHi');
  offFrame(wave); f.handOverride[1] = null; f.walkAmt = 1;
  frame(V3(hx + .4, 1.9, -3.6), 11, .18, 10);
  await tween(.7, k => { f.body.position.lerpVectors(porch, step, k); f.body.position.y += Math.abs(Math.sin(k * 10)) * .03; }, E.lin);
  await tween(1.0, k => { f.body.position.lerpVectors(step, gate, k); f.body.position.y += Math.abs(Math.sin(k * 14)) * .04; }, E.lin);
  const bikeSpot = V3(f.x - .25, .85, f.z - .55);
  await tween(.3, k => f.body.rotation.y = lerp(-Math.PI / 2, -Math.PI, k));
  await tween(.9, k => { f.body.position.lerpVectors(gate, bikeSpot, k); f.body.position.y = .85 + Math.abs(Math.sin(k * 12)) * .04; }, E.lin);
  await tween(.5, k => f.body.rotation.y = lerp(-Math.PI, 0, k));
  f.walkAmt = 0;
  say('friendHelmet');
  scene.updateMatrixWorld();
  const hp = V3(); fh.getWorldPosition(hp); const hq = fh.getWorldQuaternion(new THREE.Quaternion());
  wearHelmet(f, fh); const tp = V3(), tq = new THREE.Quaternion(); fh.getWorldPosition(tp); fh.getWorldQuaternion(tq); const ts = fh.scale.x;
  scene.attach(fh); fh.position.copy(hp);
  await tween(.7, k => { fh.position.lerpVectors(hp, tp, k); fh.position.y += Math.sin(k * Math.PI) * .4; fh.quaternion.slerpQuaternions(hq, tq, k); fh.scale.setScalar(lerp(.7, ts, k)); });
  wearHelmet(f, fh); f.handOverride[0] = null; SFX.click(); burst(tp.clone().add(V3(0, .3, 0)), { n: 14 });
  await sleep(1500);
  say('wait');
  await sleep(600);
  const seatW = V3(f.x + HIP.x, HIP.y, f.z), b0 = f.body.position.clone(), mid = V3().lerpVectors(b0, seatW, .5);
  SFX.hop();
  await tween(.6, k => { f.body.position.lerpVectors(b0, mid, k); f.body.position.y += Math.sin(k * Math.PI) * .35; });
  SFX.boing();
  await tween(.5, k => { f.body.position.lerpVectors(mid, b0, k); f.bike.g.rotation.x = Math.sin(k * Math.PI * 3) * .12; });
  f.bike.g.rotation.x = 0;
  await sleep(700); SFX.hop();
  await tween(.7, k => { f.body.position.lerpVectors(b0, seatW, k); f.body.position.y += Math.sin(k * Math.PI) * .5; });
  offFrame(walk);
  f.body.removeFromParent(); f.bike.g.add(f.body); f.body.position.copy(HIP); f.body.rotation.y = 0; f.onBike = true;
  extraColliders = [];
  SFX.ding();
  await tween(.4, k => f.bounce = Math.sin(k * Math.PI) * .1);
  const x0 = f.x, z0 = f.z, x1 = joey.x - 2.4;
  await tween(1.4, k => { const px = f.x, pz = f.z; f.x = lerp(x0, x1, k); f.z = lerp(z0, 0, k); f.heading = -Math.sin(k * Math.PI) * .5; f.wheelA += Math.hypot(f.x - px, f.z - pz) / WR; });
  f.heading = 0; friendRiding = true; SFX.bell();
  doneStop();
  await say('ready');
}

async function schoolEnd() {
  const sx = SCHOOL_X + 4, ow = owl.userData;
  // the teacher got here first, and waits at the entrance
  owl.visible = true; owl.position.set(sx, .4, -7.1); owl.rotation.y = -Math.PI / 2; ow.wings.forEach(w => w.rotation.set(0, 0, .25));
  frame(V3(sx, 3.6, -6), 17, .16, 19);
  await parkRiders(SCHOOL_X + 3, -2.2);
  doneStop();
  say('school');
  await sleep(1600);
  // the bell in the tower: school is starting
  shot(V3(sx + 3.8, 8.4, -3.2), V3(sx, 10.4, -12), { push: .05 });
  SFX.schoolBell();
  const bell = town.school.bell, swing = onFrame(t => bell.rotation.z = Math.sin(t * 9) * .45);
  setTimeout(() => SFX.schoolBell(), 1400);
  await say('schoolBell');
  // the teacher at the door
  shot(V3(sx + 1.0, 3.0, 6.0), V3(sx - .4, 1.0, -3.6), { push: .01 });
  const wave = onFrame(t => ow.wings[0].rotation.set(-Math.sin(t * 7) * .35 - .9, 0, -.2));
  const basket = joey.bike.basket, rg = glowRing(basket, .2, .45);
  say('teacherWait');
  await waitTap([{ obj: basket, id: 'basket', r: .75 }, { obj: ow.body, id: 'teacher', r: 1.1 }], 'teacherWait', 12000); // the basket or the teacher: both hand over the books
  rg(); offFrame(wave); ow.wings.forEach(w => w.rotation.set(0, 0, .95));
  // the books hop from the basket to the teacher
  const stack = new THREE.Group(); stack.position.set(.66, .8, 0); ow.body.add(stack);
  const books = [...basket.children].filter(c => c.isGroup).reverse();
  shot(V3(sx + .6, 2.8, 6.4), V3(sx - .5, 1.1, -3.4), { push: .01 });
  for (let i = 0; i < books.length; i++) {
    const b = books[i]; scene.updateMatrixWorld();
    const from = V3(); b.getWorldPosition(from); scene.attach(b);
    const to = V3(); stack.localToWorld(to.set(0, i * .066, 0));
    SFX.hop();
    await tween(.6, k => { b.position.lerpVectors(from, to, k); b.position.y += Math.sin(k * Math.PI) * 1.3; b.rotation.z += Math.sin(k * Math.PI) * .5; });
    stack.attach(b); b.position.set(0, i * .066, 0); b.rotation.set(0, Math.PI / 2 + rand(-.15, .15), 0); SFX.pop();
  }
  burst(V3(sx + .4, 2.4, -6.8), { n: 10, tex: heartTex, colors: [0xffffff], size: .22, up: 2, speed: .8 });
  await say('booksGiven');
  frame(V3(sx - 1, 3, -4), 16, .15, 18);
  confetti(V3(SCHOOL_X + 1, 4, -1)); confetti(V3(SCHOOL_X + 6, 4, -2)); SFX.yay();
  const hop = onFrame(t => { joey.bounce = Math.abs(Math.sin(t * 6)) * .15; uni.bounce = Math.abs(Math.sin(t * 6 + 1)) * .15; friend.bounce = Math.abs(Math.sin(t * 6 + 2)) * .15; });
  await say('yay');
  setTimeout(() => offFrame(swing), 2500);
  await sleep(1500); offFrame(hop); joey.bounce = uni.bounce = friend.bounce = 0;
  showTitle();
}

// ───────────────────────── getting off and on: walking, hopping, bikes and horses ─────────────────────────
// a rider's body leaves its seat and stands where it is (its legs then walk); the bike or horse stays put
function standUp(r) {
  scene.updateMatrixWorld(); const p = V3(); r.body.getWorldPosition(p);
  dyn.attach(r.body); r.body.scale.setScalar(1); r.body.rotation.set(0, r.heading, 0); r.body.position.copy(p);
  r.onBike = false; r.seated = false; r.walkAmt = 0;
}
const hip = (x, z, y) => V3(x, (y ?? groundAt(x, z)) + .85, z);
async function turnBody(r, yaw, dur = .3) { const y0 = r.body.rotation.y; await tween(dur, k => r.body.rotation.y = lerpAngle(y0, yaw, k)); }
async function walkTo(r, pts, speed = 2.4) {
  const walk = onFrame((t, dt) => r.walk += dt); r.walkAmt = 1;
  for (const p of pts) {
    const a = r.body.position.clone(), d = a.distanceTo(p); if (d < .02) continue;
    const yaw = Math.atan2(-(p.z - a.z), p.x - a.x), y0 = r.body.rotation.y;
    await tween(d / speed, k => { r.body.position.lerpVectors(a, p, k); r.body.position.y += Math.abs(Math.sin(k * d * 4)) * .03; r.body.rotation.y = lerpAngle(y0, yaw, Math.min(1, k * 4)); }, E.lin);
  }
  offFrame(walk); r.walkAmt = 0;
}
async function hopTo(r, p, h = .7, dur = .5, yaw = null) {
  const a = r.body.position.clone(), y0 = r.body.rotation.y, yw = yaw ?? Math.atan2(-(p.z - a.z), p.x - a.x);
  SFX.hop(); await tween(dur, k => { r.body.position.lerpVectors(a, p, k); r.body.position.y += Math.sin(k * Math.PI) * h; r.body.rotation.y = lerpAngle(y0, yw, Math.min(1, k * 3)); }, E.lin);
}
async function mountBike(r) {
  scene.updateMatrixWorld(); const seat = r.bike.g.localToWorld(HIP.clone());
  await hopTo(r, seat, .45, .5, r.heading);
  r.bike.g.attach(r.body); r.body.position.copy(HIP); r.body.rotation.set(0, 0, 0); r.onBike = true;
}
// climb into a horse's saddle; the first time, the bike is left behind and the rider's x, z and heading now move the horse
async function mountHorse(r, horse) {
  scene.updateMatrixWorld(); const seat = V3(); horse.userData.seat.getWorldPosition(seat);
  await hopTo(r, seat, .8, .6, r.horse ? r.heading : horse.rotation.y);
  if (!r.horse) {
    dyn.attach(r.bike.g); r.parkedBike = r.bike.g;
    r.x = horse.position.x; r.z = horse.position.z; r.heading = horse.rotation.y; r.v = 0;
    r.root.add(horse); horse.position.set(0, 0, 0); horse.rotation.set(0, 0, 0); r.horse = horse;
    r.contact.scale.set(1.2, 1.5, 1);
  }
  horse.userData.seat.attach(r.body); r.body.position.set(0, 0, 0); r.body.rotation.set(0, 0, 0); r.body.scale.setScalar(1 / horse.userData.s);
  r.seated = true; r.onBike = false; SFX.neigh(r === joey ? 1.15 : 1);
}
// ride a bike (still in its rider's root) to a spot, turning to a heading
async function rollTo(r, x, z, h, dur = 1.3) {
  const x0 = r.x, z0 = r.z, h0 = r.heading;
  await tween(dur, k => { const px = r.x, pz = r.z; r.x = lerp(x0, x, k); r.z = lerp(z0, z, k); r.heading = lerpAngle(h0, h, k); r.wheelA += Math.hypot(r.x - px, r.z - pz) / WR; });
}
// a horse walks along points (its legs stepping), ending facing along the path
async function walkHorse(h, pts, speed = 2) {
  const ud = h.userData; let ph = 0;
  for (const p of pts) {
    const a = h.position.clone(), d = a.distanceTo(p); if (d < .02) continue;
    const yaw = Math.atan2(-(p.z - a.z), p.x - a.x), y0 = h.rotation.y;
    await tween(d / speed, k => { h.position.lerpVectors(a, p, k); h.rotation.y = lerpAngle(y0, yaw, Math.min(1, k * 3)); ph = k * d * 3.2;
      ud.legs.forEach((l, i) => l.rotation.z = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .45); ud.body.position.y = Math.abs(Math.sin(ph)) * .05; }, E.lin);
  }
  ud.legs.forEach(l => l.rotation.z = 0); ud.body.position.y = 0;
  const y0 = h.rotation.y; await tween(.5, k => h.rotation.y = lerpAngle(y0, 0, k));
}
// friends shake off the water, and dry by themselves
async function shakeOff(r) {
  setWet(r, 1); r.dryRate = .16;
  const b = r.body, z0 = b.rotation.z; SFX.giggle && SFX.giggle();
  for (let i = 0; i < 3; i++) { const p = V3(); b.getWorldPosition(p); burst(p.add(V3(0, .8, 0)), { n: 10, colors: [0xd8eef8, 0xffffff], size: .08, speed: 2, up: 1.2, grav: -7, life: .7 }); }
  await tween(.9, k => b.rotation.x = Math.sin(k * Math.PI * 8) * .14 * (1 - k));
  b.rotation.x = 0; b.rotation.z = z0;
}

// ───────────────────────── the waterfall: Joey jumps in ─────────────────────────
async function fallsStop() {
  frame(V3(FALLS_X - .5, 3.4, -5.5), 14, .12, 15);
  await parkRiders(FALLS_X);
  say('fallsJump');
  // Rosy and Wazzy roll down to the edge of the pond to watch
  rollTo(uni, FALLS_X + 3.0, -4.5, Math.PI / 2 + .35); rollTo(friend, FALLS_X - 3.0, -4.6, Math.PI / 2 - .35);
  // Joey gets off and leaves his helmet on the bike's seat
  standUp(joey); const bridgeY = bridgeH(FALLS_X - .6);
  await hopTo(joey, hip(FALLS_X - .6, 1.9, bridgeY), .5, .5);
  const helmet = joey.helmet; scene.updateMatrixWorld();
  const hp = V3(); helmet.getWorldPosition(hp); scene.attach(helmet); joey.helmet = null;
  const seat = joey.bike.g.localToWorld(V3(SEAT.x, SEAT.y + .1, 0)), q0 = helmet.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, joey.heading, 0));
  await tween(.6, k => { helmet.position.lerpVectors(hp, seat, k); helmet.position.y += Math.sin(k * Math.PI) * .4; helmet.quaternion.slerpQuaternions(q0, q1, k); });
  joey.bike.g.attach(helmet); SFX.click();
  // across the bank and up the stepping stones to the diving rock
  await walkTo(joey, [hip(FALLS_X - 2.6, 1.1), hip(FALLS_X - 3.6, -2.6), hip(FALLS_X - 5.2, -7.0)]);
  shot(V3(FALLS_X + 6.0, 4.6, -2.6), V3(FALLS_X - 3.0, 5.0, -11), { push: .02 });
  for (const [x, y, z] of [[FALLS_X - 5.4, 1.9, -9.4], [FALLS_X - 5.0, 3.45, -11.2], [FALLS_X - 3.7, 5.1, -11.9], [FALLS_X - 2.7, 6.7, -11.9], [FALLS_X - 1.9, 7.6, -12.7], [FALLS_X - .9, 8.1, -12.4]]) await hopTo(joey, hip(x, z, y), .6, .45);
  await walkTo(joey, [hip(LEDGE.x, LEDGE.z, LEDGE.y)], 1.6); // to the edge, where the water pours over
  await turnBody(joey, -Math.PI / 2);
  // from the side of the pond, level with the top: Joey on the lip, the water pouring down under him
  shot(V3(FALLS_X + 8.5, 9.4, -2.2), V3(LEDGE.x - .2, 7.9, LEDGE.z), { push: .01 });
  const wave = onFrame(t => joey.handOverride[1] = V3(.3, 1.0 + Math.sin(t * 9) * .12, -.4));
  say('jumpPick');
  const kind = await pickJump();
  offFrame(wave); joey.handOverride[1] = null;
  say({ ball: 'jumpBall', twirl: 'jumpTwirl', flip: 'jumpFlip' }[kind]);
  // the jump: a wide view from the pond's side, with Rosy and Wazzy on either side
  shot(V3(FALLS_X + 7.5, 4.6, -1.0), V3(FALLS_X - .8, 3.2, -9), { push: .01 });
  const crouch = kind === 'flip' ? .14 : .08, b = joey.body;
  await tween(.3, k => b.position.y -= crouch / 18);
  const from = b.position.clone(), into = V3(FALLS_X - .4, -.5, -8.2), y0 = b.rotation.y; SFX.whee();
  const H = { ball: 1.8, twirl: 1.3, flip: 3.2 }[kind], dur = { ball: 1.0, twirl: 1.15, flip: 1.4 }[kind];
  await tween(dur, k => { b.position.lerpVectors(from, into, k); b.position.y += Math.sin(k * Math.PI) * H;
    if (kind === 'ball') { b.rotation.z = -k * Math.PI * 2; b.scale.setScalar(1 - Math.sin(k * Math.PI) * .15); }
    else if (kind === 'twirl') { b.rotation.y = y0 + k * Math.PI * 6; joey.handOverride[0] = V3(.1, 1.5, .25); joey.handOverride[1] = V3(.1, 1.5, -.25); }
    else b.rotation.z = k * Math.PI * 2; }, E.lin);
  b.scale.setScalar(1); b.rotation.y = y0; joey.handOverride[0] = joey.handOverride[1] = null;
  joey.body.rotation.z = 0; joey.body.position.y = -1.6;  joey.body.rotation.z = 0; joey.body.position.y = -1.6;
  // SPLASH
  SFX.bigSplash();
  const centre = V3(FALLS_X - .4, -.1, -8.2), big = { ball: 1.2, twirl: .8, flip: 1.5 }[kind];
  burst(centre, { n: Math.round(80 * big), colors: [0xffffff, 0xd8eef8, 0xa8d4ea], size: .22, up: 8, speed: 4, grav: -12, life: 1.4 });
  burst(centre, { n: 30, colors: [0xffffff], size: .4, up: 4, speed: 1.5, grav: -9, life: 1 });
  const col = mesh(new THREE.CylinderGeometry(.5, .9, 1, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f6fc, transparent: true, opacity: .7, roughness: .1, side: THREE.DoubleSide, depthWrite: false }), centre.x, 0, centre.z, scene); col.castShadow = false;
  tween(1.1, k => { col.scale.set(1 + k * .6, Math.sin(k * Math.PI) * 3.4 * big + .01, 1 + k * .6); col.position.y = col.scale.y / 2 - .2; col.material.opacity = .7 * (1 - k); }).then(() => scene.remove(col));
  for (let i = 0; i < 3; i++) { const rg = mesh(new THREE.TorusGeometry(1, .05, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false }), centre.x, -.15, centre.z, scene); rg.rotation.x = Math.PI / 2; rg.castShadow = false;
    tween(1.8 + i * .3, k => { rg.scale.setScalar(.3 + k * (3 + i * .5)); rg.material.opacity = .8 * (1 - k); }, E.out).then(() => scene.remove(rg)); }
  // big drops fly over and soak Rosy and Wazzy
  for (const f of [uni, friend]) {
    const head = V3(f.x, groundAt(f.x, f.z) + 2.2, f.z);
    for (let i = 0; i < 14; i++) { const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8eef8, transparent: true, depthWrite: false })); d.scale.setScalar(rand(.12, .22)); scene.add(d);
      const a = centre.clone(), b = head.clone().add(V3(rand(-.4, .4), rand(-.6, .3), rand(-.4, .4))), hgt = rand(2.5, 4);
      tween(rand(.7, .95), k => { d.position.lerpVectors(a, b, k); d.position.y += Math.sin(k * Math.PI) * hgt; }, E.lin).then(() => scene.remove(d)); }
    setTimeout(() => { shakeOff(f); }, FAST ? 10 : 850);
  }
  setWet(joey, 1);
  await sleep(900);
  // Joey pops up, swims to the edge and climbs out, dripping
  const up = V3(FALLS_X - .4, -.95, -8.2), edge = V3(FALLS_X - 1.4, -.95, -5.2), out = hip(FALLS_X - 1.9, -3.0);
  joey.body.position.copy(up); SFX.pop();
  const bob = onFrame(t => joey.body.position.y = -.95 + Math.sin(t * 5) * .06);
  await sleep(500);
  offFrame(bob);
  await tween(1.6, k => { joey.body.position.lerpVectors(up, edge, k); joey.body.position.y = -.95 + Math.sin(k * 18) * .06; joey.body.rotation.y = lerpAngle(joey.body.rotation.y, Math.atan2(-(edge.z - up.z), edge.x - up.x), .2); }, E.lin);
  await hopTo(joey, out, .6, .5);
  await turnBody(joey, -Math.PI / 2 + .3);
  // the splash leaves a rainbow over the pond
  SFX.chime(); tween(1.4, k => park.rainbow.children.forEach((rb, i) => rb.material.opacity = clamp(k * 1.4 - i * .08, 0, .55)));
  shot(V3(FALLS_X - 1.4, 2.0, 2.6), V3(FALLS_X - 1.8, 1.3, -3.6), { push: .02 });
  await say('splash');
  // dry him with the towel: three rubs
  const towel = makeTowel(); scene.add(towel);
  const tHome = out.clone().add(V3(1.0, .6, 1.0)); towel.position.copy(tHome); towel.scale.setScalar(.01);
  await tween(.4, k => towel.scale.setScalar(.01 + k), E.back);
  const tspin = onFrame(t => { if (!towel.userData.busy) { towel.position.y = tHome.y + Math.sin(t * 2.5) * .06; towel.rotation.set(.2, Math.sin(t) * .3 - .3, Math.sin(t * 1.7) * .1); } });
  say('towel');
  for (let n = 0; n < 3; n++) {
    const rg = glowRing(towel, 0, .5);
    await waitTap([{ obj: towel, id: 'towel', r: .75 }, { obj: joey.body, id: 'joeyDry', r: .9 }], 'towelHint');
    rg(); towel.userData.busy = true;
    const over = V3(); joey.body.getWorldPosition(over); over.y += .7 + (n === 2 ? .4 : 0); over.z += .35;
    await tween(.3, k => towel.position.lerpVectors(tHome, over, k));
    for (let i = 0; i < 3; i++) { noiseRub(); await tween(.22, k => { towel.position.x = over.x + Math.sin(k * Math.PI * 2) * .25; towel.rotation.z = Math.sin(k * Math.PI * 2) * .3; joey.body.rotation.z = Math.sin(k * Math.PI * 2) * .05; }); }
    joey.body.rotation.z = 0;
    setWet(joey, Math.max(0, 1 - (n + 1) / 3));
    await tween(.3, k => towel.position.lerpVectors(over, tHome, k)); towel.userData.busy = false;
  }
  SFX.sparkle(); const jp = V3(); joey.body.getWorldPosition(jp); burst(jp.add(V3(0, 1, 0)), { n: 16 });
  offFrame(tspin); tween(.4, k => towel.scale.setScalar(1 - k + .001)).then(() => scene.remove(towel));
  // and the helmet back on
  shot(V3(FALLS_X - .8, 2.6, 6.4), V3(FALLS_X - 1.0, 1.0, -1.3), { push: .01 });
  say('dry');
  const hr = glowRing(helmet, .2, .5);
  await waitTap([{ obj: helmet, id: 'helmet', r: .6 }], 'helmetHint');
  hr();
  scene.updateMatrixWorld(); const h0 = V3(); helmet.getWorldPosition(h0); const hq0 = helmet.getWorldQuaternion(new THREE.Quaternion());
  wearHelmet(joey, helmet); scene.updateMatrixWorld(); const h1 = V3(), hq1 = new THREE.Quaternion(); helmet.getWorldPosition(h1); helmet.getWorldQuaternion(hq1); const hs = helmet.scale.x;
  scene.attach(helmet); helmet.position.copy(h0);
  await tween(.8, k => { helmet.position.lerpVectors(h0, h1, k); helmet.position.y += Math.sin(k * Math.PI) * .8; helmet.quaternion.slerpQuaternions(hq0, hq1, k); });
  wearHelmet(joey, helmet); SFX.click(); burst(h1.clone().add(V3(0, .3, 0)), { n: 14 });
  await say('helmetBack');
  // back to the bikes
  await walkTo(joey, [hip(FALLS_X - 2.4, -1.0), hip(FALLS_X - .6, 1.9, bridgeY)]);
  await mountBike(joey);
  park.rainbow.children.forEach(rb => tween(1, k => rb.material.opacity = Math.min(rb.material.opacity, .55 * (1 - k))));
  await Promise.all([rollTo(uni, FALLS_X + 1.5, -.85, 0), rollTo(friend, FALLS_X - 2.4, 0, 0)]);
  doneStop();
}
function noiseRub() { SFX.rub && SFX.rub(); }

// ───────────────────────── the ranch: from bikes to horses ─────────────────────────
async function ranchStop() {
  frame(V3(RANCH_X + 4, 2, -5.5), 14.5, .2, 19);
  await parkRiders(RANCH_X);
  park.herd.forEach((u, i) => { u.greet = [RANCH_X - 3.5 + i * 2.0 + rand(-.2, .2), PADDOCK.z1 - .3 - (i % 2) * 1.8]; if (Math.abs(u.greet[0] - GATE_X) < 2.2) u.greet[0] += 4.5; u.state = 'walk'; });
  SFX.neigh(1); setTimeout(() => SFX.neigh(1.25), 400);
  say('ranch');
  // the two saddled horses walk out through the gate
  const pink = park.mounts.pink, yellow = park.mounts.yellow;
  await Promise.all([walkHorse(pink, [V3(GATE_X, parkH(GATE_X, -4.6), -4.6), V3(RANCH_X + 4.4, groundAt(RANCH_X + 4.4, .9), .9)]),
    sleep(700).then(() => walkHorse(yellow, [V3(GATE_X, parkH(GATE_X, -4.6), -4.6), V3(RANCH_X + 4.4, groundAt(RANCH_X + 4.4, -1.8), -1.8)]))]);
  frame(V3(RANCH_X + 5.0, 1.5, .4), 6.5, .16, 5.6, -.6, false); // the whole pink horse, nose to tail
  const rg = glowRing(pink.userData.body, 1.4, .55);
  say('horseHint');
  await waitTap([{ obj: pink.userData.body, id: 'pinkHorse', r: 1.4 }], 'horseHint');
  rg();
  // Joey climbs onto the pink horse, Wazzy onto the yellow one; the bikes wait by the fence
  standUp(joey); await walkTo(joey, [hip(RANCH_X + 4.1, 2.0)]); await mountHorse(joey, pink);
  standUp(friend); await walkTo(friend, [hip(RANCH_X + 4.1, -.5)]); await mountHorse(friend, yellow);
  const parkBike = (b, x) => { const p0 = b.position.clone(), p1 = V3(x, groundAt(x, -3.7), -3.7); return tween(.9, k => b.position.lerpVectors(p0, p1, k)); };
  parkBike(joey.parkedBike, RANCH_X - 1.2); parkBike(friend.parkedBike, RANCH_X - 2.8);
  await tween(.8, k => { joey.horseRear = Math.sin(k * Math.PI) * .45; friend.horseRear = Math.sin(k * Math.PI) * .35; });
  joey.horseRear = friend.horseRear = 0;
  doneStop();
  await say('horseOn');
}

// ───────────────────────── the grocery store: milk for Mama ─────────────────────────
async function groceryStop() {
  frame(V3(GROCERY_X + 1.5, 1.8, -3.5), 12, .16, 12);
  await parkRiders(GROCERY_X, -2.4);
  say('grocery');
  // Joey hops down and walks to the store, where the grocer holds out the milk
  standUp(joey);
  const door = park.store.door, gy = groundAt(GROCERY_X + 1, -4.6);
  await hopTo(joey, hip(GROCERY_X + .3, 1.9), .6, .55);
  await walkTo(joey, [hip(GROCERY_X + .8, -1.5), hip(door.x, -4.7, gy)]);
  await turnBody(joey, Math.PI / 2);
  shot(V3(GROCERY_X + 3.6, 1.9, -1.3), V3(door.x - .1, 1.45, door.z - .2), { push: .02 });
  const gu = grocer.userData, milk = gu.milk, rg = glowRing(milk, .15, .38);
  const wave = onFrame(t => gu.wings[1].rotation.set(Math.sin(t * 7) * .35 + .9, 0, -.2));
  say('grocerHi');
  await waitTap([{ obj: milk, id: 'milk', r: .55 }, { obj: gu.body, id: 'grocer', r: 1.0 }], 'milkHint');
  rg(); offFrame(wave); gu.wings[1].rotation.set(0, 0, .95);
  // the milk into Joey's hand
  scene.updateMatrixWorld(); const m0 = V3(); milk.getWorldPosition(m0); scene.attach(milk);
  const hand = V3(.55, .55, .3); joey.handOverride[0] = hand;
  const holder = new THREE.Group(); holder.position.copy(hand).add(V3(0, .05, 0)); joey.body.add(holder); scene.updateMatrixWorld();
  const m1 = V3(); holder.getWorldPosition(m1); SFX.pick();
  await tween(.6, k => { milk.position.lerpVectors(m0, m1, k); milk.position.y += Math.sin(k * Math.PI) * .5; });
  holder.attach(milk); milk.position.set(.05, -.2, 0); milk.rotation.set(0, Math.PI / 2, 0);
  await say('milkGot');
  // back to the horse; the milk goes in the saddlebag, and up Joey climbs
  frame(V3(GROCERY_X + 1.5, 1.8, -3.5), 12, .16, 12);
  await walkTo(joey, [hip(GROCERY_X + .8, -1.6), hip(GROCERY_X - .4, 1.9)]);
  await turnBody(joey, Math.PI / 2);
  scene.updateMatrixWorld(); const b0 = V3(); milk.getWorldPosition(b0); const bag = joey.horse.userData.bag, b1 = V3(); bag.getWorldPosition(b1); b1.y += .12;
  scene.attach(milk); joey.handOverride[0] = null; joey.body.remove(holder);
  await tween(.6, k => { milk.position.lerpVectors(b0, b1, k); milk.position.y += Math.sin(k * Math.PI) * .4; });
  bag.attach(milk); milk.position.set(0, .14, 0); milk.rotation.set(0, Math.PI / 2, 0); milk.scale.setScalar(.8 / joey.horse.userData.s); milk.userData.milk = true; milk.userData.carrier = true; SFX.pop();
  await mountHorse(joey, joey.horse);
  joey.heading = 0;
  doneStop();
  await say('milkBag');
}

// ───────────────────────── the waterfall: three big buttons to pick a jump ─────────────────────────
function pickJump() {
  const ov = $('#jumps'); ov.classList.remove('hide');
  return new Promise(res => {
    let hintT; const hint = () => { say('jumpHint'); hintT = setTimeout(hint, 10000); }; hintT = setTimeout(hint, 10000);
    const btns = [...ov.querySelectorAll('[data-j]')];
    const on = e => { audioOn(); clearTimeout(hintT); btns.forEach(b => b.removeEventListener('click', on)); ov.classList.add('hide'); SFX.pick(); res(e.currentTarget.dataset.j); };
    btns.forEach(b => b.addEventListener('click', on));
  });
}
// something carried in a hand: a holder at the hand, the thing inside it
function holdIn(r, hand, obj, at = V3(0, 0, 0), rot = null) {
  const hp = hand === 0 ? V3(.55, .55, .3) : V3(.55, .55, -.3);
  r.handOverride[hand] = hp;
  const holder = new THREE.Group(); holder.position.copy(hp).add(V3(0, .05, 0)); r.body.add(holder);
  holder.add(obj); obj.position.copy(at); if (rot) obj.rotation.copy(rot);
  return holder;
}
// fly a thing from where it is to (inside) a new parent, at a local position
async function flyTo(obj, parent, at, { dur = .6, arc = .5, scale = null, rot = null } = {}) {
  scene.updateMatrixWorld();
  const a = V3(); obj.getWorldPosition(a); scene.attach(obj);
  const probe = new THREE.Object3D(); probe.position.copy(at); parent.add(probe); scene.updateMatrixWorld();
  const b = V3(); probe.getWorldPosition(b); parent.remove(probe);
  const s0 = obj.scale.x;
  await tween(dur, k => { obj.position.lerpVectors(a, b, k); obj.position.y += Math.sin(k * Math.PI) * arc; if (scale) obj.scale.setScalar(lerp(s0, scale, k)); });
  parent.attach(obj); obj.position.copy(at); if (rot) obj.rotation.copy(rot);
}
// get down from the horse, on the side away from the others
async function getDown(x) { standUp(joey); await hopTo(joey, hip(x + .2, -.7), .6, .55); }
async function getUp(x) {
  await walkTo(joey, [hip(x + .2, -.7)]); await turnBody(joey, -Math.PI / 2);
  await mountHorse(joey, joey.horse); joey.heading = 0;
}

// ───────────────────────── the magical tree: climb to the top, a popsicle for Jazzy ─────────────────────────
async function treeStop() {
  const gy = groundAt(TREE.x, TREE.z + 3), st = park.magic.steps, top = st[st.length - 1].pos;
  frame(V3(TREE.x, gy + 6.5, TREE.z + 1), 19, .08, 15);
  await parkRiders(TREE_X, -2.4);
  // the popsicle waits at the very top, turning and sparkling
  const pop = makePopsicle(); pop.scale.setScalar(1.8); const popAt = top.clone().add(V3(.9, 1.0, .3)); pop.position.copy(popAt); dyn.add(pop);
  const popSpin = onFrame(t => { if (pop.parent === dyn) { pop.rotation.y = t * 1.5; pop.position.y = popAt.y + Math.sin(t * 2.4) * .08; } });
  const sparkle = setInterval(() => { if (pop.parent === dyn) burst(pop.position.clone().add(V3(0, .5, 0)), { n: 3, size: .08, speed: .6, life: .8 }); }, 600);
  SFX.tweet(); const tweets = setInterval(() => SFX.tweet(), 2800);
  say('tree');
  await getDown(TREE_X);
  await walkTo(joey, [hip(st[0].pos.x, TREE.z + 3.3)]);
  await turnBody(joey, -Math.PI / 2);
  let saidMonkeys = false;
  for (let i = 0; i < st.length; i++) {
    const p = st[i].pos;
    shot(V3(TREE.x + 2.6, p.y + 1.0, TREE.z + 9.0), V3(TREE.x + .2, p.y + .3, TREE.z + 1.2), { cut: i === 0, speed: 2.2 });
    const spot = new THREE.Object3D(); spot.position.copy(p); dyn.add(spot);
    const rg = glowRing(spot, .2, .6);
    await waitTap([{ obj: spot, id: 'branch', r: .9 }, { obj: joey.body, id: 'joeyClimb', r: .8 }], 'climbHint');
    rg(); dyn.remove(spot);
    await hopTo(joey, V3(p.x, p.y + .85, p.z), .9, .55);
    turnBody(joey, -Math.PI / 2, .25);
    // a monkey on the next branch says hello
    const m = monkeys.find(m => Math.abs(m.position.y - (p.y - .3)) < .5);
    if (m) { SFX.monkey(); tween(.3, k => m.userData.wave = k); setTimeout(() => tween(.4, k => m.userData.wave = 1 - k), 2600);
      if (!saidMonkeys) { saidMonkeys = true; await say('monkeys'); } }
  }
  // the top: the popsicle
  shot(V3(TREE.x + 2.4, top.y + 1.7, TREE.z + 6.6), V3(TREE.x + .5, top.y + 1.0, TREE.z + 1.4), { push: .01 });
  SFX.chime();
  say('treeTop');
  const pr = glowRing(pop, .3, .45);
  await waitTap([{ obj: pop, id: 'popsicle', r: .7 }], 'popHint');
  pr(); offFrame(popSpin); clearInterval(sparkle); SFX.pick();
  await turnBody(joey, -Math.PI / 2 + .5, .2);
  const h = new THREE.Group(); const holder = holdIn(joey, 0, h);
  await flyTo(pop, holder, V3(0, .05, 0), { scale: 1.0, rot: new THREE.Euler(0, 0, -.3) });
  for (let i = 0; i < 3; i++) { await sleep(350); SFX.lick(); const pp = V3(); pop.getWorldPosition(pp); burst(pp.add(V3(0, .4, 0)), { n: 6, colors: [0xf0506e, 0xffd84a, 0x4aa8f0], size: .06, speed: 1 });
    await tween(.3, k => { pop.children[1].scale.y = .36 * (1 - (i + k) / 3 * .7); joey.bounce = Math.sin(k * Math.PI) * .05; }); }
  await say('popYum');
  joey.body.remove(holder); joey.handOverride[0] = null;
  // and back down, branch by branch
  shot(V3(TREE.x + 3, gy + 5.5, TREE.z + 13), V3(TREE.x, gy + 5, TREE.z + 1), { speed: 2 });
  for (let i = st.length - 2; i >= 0; i--) { const p = st[i].pos; await hopTo(joey, V3(p.x, p.y + .85, p.z), .4, .32); }
  await hopTo(joey, hip(st[0].pos.x, TREE.z + 3.3), .5, .4);
  frame(V3(TREE_X - .5, gy + 1.4, -1), 9, .2, 9);
  await getUp(TREE_X);
  clearInterval(tweets);
  doneStop();
  await say('onward');
}

// ───────────────────────── the magical garden: a bouquet for Mama ─────────────────────────
async function gardenStop() {
  const gx = GARDEN_X + 1, gy = groundAt(gx, -3.6), picks = park.garden.picks;
  frame(V3(GARDEN_X + 1, gy + 1.6, -5), 13, .2, 15);
  await parkRiders(GARDEN_X, -2.4);
  say('garden');
  await getDown(GARDEN_X);
  await walkTo(joey, [hip(gx - 4.4, -4.1)]);
  await turnBody(joey, 0);
  frame(V3(gx - 1.0, gy + 1.0, -4.6), 6.5, .3, 9.8);
  const bunch = new THREE.Group(); const holder = holdIn(joey, 1, bunch);
  const left = picks.slice();
  for (let n = 0; n < picks.length; n++) {
    const rings = left.map(f => glowRing(f.userData.head, 0, .2));
    const id = await waitTap(left.map(f => ({ obj: f.userData.head, id: 'f' + picks.indexOf(f), r: .45 })), 'flowerHint');
    rings.forEach(r => r()); const f = picks[+id.slice(1)]; left.splice(left.indexOf(f), 1);
    SFX.pick(); const fp = V3(); f.userData.head.getWorldPosition(fp); burst(fp, { n: 10, size: .08 });
    const a = (n - 2.5) * .2;
    await flyTo(f, bunch, V3(Math.sin(a) * .03, -.28, Math.cos(n * 2.1) * .03), { scale: .8, arc: .7, dur: .55, rot: new THREE.Euler(Math.cos(n * 2.1) * .18, 0, a) });
    if (n === 0) say('flowerMore');
  }
  // a pink ribbon around the stems
  mesh(new THREE.TorusGeometry(.045, .018, 8, 20), M(0xf08aa8, { roughness: .4 }), 0, -.12, 0, bunch).rotation.x = Math.PI / 2;
  SFX.sparkle(); const bp = V3(); bunch.getWorldPosition(bp); burst(bp.add(V3(0, .3, 0)), { n: 18 });
  await say('bouquet');
  // into the saddlebag, next to the milk, and on we go
  await walkTo(joey, [hip(GARDEN_X + .2, -.7)]); await turnBody(joey, -Math.PI / 2);
  const bag = joey.horse.userData.bag;
  bunch.userData.milk = true; bunch.userData.bouquet = true;
  await flyTo(bunch, bag, V3(-.22, .3, 0), { scale: 1 / joey.horse.userData.s, arc: .4 });
  joey.body.remove(holder); joey.handOverride[1] = null;
  await mountHorse(joey, joey.horse); joey.heading = 0;
  doneStop();
  await say('onward');
}

// ───────────────────────── home: Mama Bear, the milk and the flowers ─────────────────────────
async function homeEnd() {
  const hx = HOME_X + 1, gy = groundAt(hx, -2.2), mu = mama.userData, sx = HOME_X - 3;
  frame(V3(hx - 1.2, gy + 2.2, -6.5), 15, .14, 16);
  await parkRiders(sx, -2.4);
  doneStop();
  tween(.4, k => mu.wave = k);
  say('home');
  const rg = glowRing(mu.body, 1.2, .75);
  await waitTap([{ obj: mu.body, id: 'mama', r: 1.1 }], 'mamaHintHi');
  rg(); SFX.chime();
  const hp = V3(); mu.head.getWorldPosition(hp); burst(hp.add(V3(0, .5, 0)), { n: 10, tex: heartTex, colors: [0xffffff], size: .22, up: 2, speed: .8 });
  await say('mamaHi');
  tween(.4, k => mu.wave = 1 - k);
  // Joey hops down with the milk and the flowers; Mama comes out through the gate
  const bag = joey.horse.userData.bag, carrier = bag.children.find(c => c.userData.carrier), bunch = bag.children.find(c => c.userData.bouquet);
  await getDown(sx);
  const h0 = holdIn(joey, 0, new THREE.Group()), h1 = holdIn(joey, 1, new THREE.Group());
  const carry = [];
  if (carrier) carry.push(flyTo(carrier, h0, V3(.05, -.2, 0), { scale: 1, rot: new THREE.Euler(0, Math.PI / 2, 0), arc: .3 }));
  if (bunch) carry.push(flyTo(bunch, h1, V3(0, 0, 0), { scale: 1, arc: .3 }));
  await Promise.all(carry);
  const meet = V3(hx + .3, 0, -2.2);
  const mamaWalk = (async () => {
    const pts = [V3(hx, groundAt(hx, -3.0), -3.0), V3(meet.x, groundAt(meet.x, meet.z), meet.z)];
    for (const p of pts) { const a = mama.position.clone(), d = a.distanceTo(p), y0 = mama.rotation.y, yaw = Math.atan2(-(p.z - a.z), p.x - a.x);
      await tween(d / 1.4, k => { mama.position.lerpVectors(a, p, k); mu.body.position.y = Math.abs(Math.sin(k * d * 4)) * .04; mu.body.rotation.x = Math.sin(k * d * 4) * .04; mama.rotation.y = lerpAngle(y0, yaw, Math.min(1, k * 3)); }, E.lin); }
    mu.body.position.y = 0; mu.body.rotation.x = 0; const y0 = mama.rotation.y; await tween(.4, k => mama.rotation.y = lerpAngle(y0, Math.PI, k));
  })();
  await walkTo(joey, [hip(hx - 3, -1.6), hip(hx - 1.0, -2.2)]);
  await turnBody(joey, 0); await mamaWalk;
  frame(V3(hx - .35, gy + 1.3, -2.2), 5.5, .2, 5.4);
  // the milk
  say('mamaMilk');
  let g = carrier ? glowRing(carrier, .15, .38) : null;
  await waitTap([{ obj: carrier || joey.body, id: 'giveMilk', r: .55 }, { obj: mu.body, id: 'mamaMilk', r: .9 }], 'milkHint2');
  g && g(); SFX.pick();
  tween(.4, k => mu.arms[0].rotation.z = k * 1.2);
  if (carrier) await flyTo(carrier, mu.body, V3(.62, .95, .22), { arc: .4, rot: new THREE.Euler(0, Math.PI / 2, 0) });
  joey.handOverride[0] = null; joey.body.remove(h0);
  mu.head.getWorldPosition(hp); burst(hp.add(V3(0, .5, 0)), { n: 8, tex: heartTex, colors: [0xffffff], size: .2, up: 2, speed: .8 });
  await say('mamaThanks');
  // the flowers
  say('mamaFlowers');
  g = bunch ? glowRing(bunch, .2, .35) : null;
  await waitTap([{ obj: bunch || joey.body, id: 'giveFlowers', r: .55 }, { obj: mu.body, id: 'mamaFlowers', r: .9 }], 'flowersHint');
  g && g(); SFX.pick();
  tween(.4, k => mu.arms[1].rotation.z = k * 1.3);
  if (bunch) await flyTo(bunch, mu.body, V3(.62, 1.15, -.22), { arc: .4, rot: new THREE.Euler(0, 0, .5) });
  joey.handOverride[1] = null; joey.body.remove(h1);
  // Mama smells the flowers, then a big hug, hearts and confetti
  await tween(.6, k => mu.head.rotation.z = -Math.sin(k * Math.PI) * .25);
  SFX.chime(); SFX.sparkle();
  await walkTo(joey, [hip(hx - .55, -2.2)], 1.2);
  tween(.5, k => { mu.arms[0].rotation.z = 1.2 + k * .4; mu.arms[1].rotation.z = 1.3 + k * .3; });
  for (let i = 0; i < 3; i++) setTimeout(() => { mu.head.getWorldPosition(hp); burst(hp.clone().add(V3(-.3, .3, 0)), { n: 10, tex: heartTex, colors: [0xffffff], size: .24, up: 2.4, speed: 1 }); }, i * 450);
  shot(V3(hx - .2, gy + 2.6, 6.5), V3(hx - 1.6, gy + 1.2, -2.2), { push: .01 });
  confetti(V3(hx - 2, gy + 4, -2)); confetti(V3(hx + 1.5, gy + 4, -3)); SFX.yay();
  const hop = onFrame(t => { uni.bounce = Math.abs(Math.sin(t * 6 + 1)) * .15; if (friend.horse) friend.horseRear = Math.max(0, Math.sin(t * 3 + 1.5)) * .3; });
  SFX.neigh(1); await say('mamaYay');
  await sleep(1500); offFrame(hop); uni.bounce = 0; friend.horseRear = 0;
  showTitle();
}

function showTitle() { mode = 'title'; showDrive(false); $('#title').classList.remove('hide'); ring.visible = arrow.visible = false; }

async function run(c) {
  buildCast(c);
  mode = 'story'; showDrive(false); stopIdx = 0; hill = {};
  STOPS = c === 'ranch'
    ? [{ x: FALLS_X, z: .85, icon: 'falls', fn: fallsStop }, { x: RANCH_X, z: .85, icon: 'ranch', fn: ranchStop }, { x: GROCERY_X, z: .85, icon: 'grocery', fn: groceryStop },
      { x: TREE_X, z: .85, icon: 'tree', fn: treeStop }, { x: GARDEN_X, z: .85, icon: 'garden', fn: gardenStop }, { x: HOME_X - 3, z: .85, icon: 'home', fn: homeEnd }]
    : [{ x: CAT_X, z: .85, icon: 'cat', fn: catStop }, { x: TEACH_X, z: .85, icon: 'teacher', fn: teacherStop }, { x: ICE_X, z: .85, icon: 'ice', fn: iceStop }, { x: FRIEND_X, z: .85, icon: 'friend', fn: friendStop }, { x: SCHOOL_X, z: .85, icon: 'school', fn: schoolEnd }];
  setupTrack(); track.classList.remove('off');
  frame(V3(START_X + (c === 'ranch' ? 0 : .6), 1.6, 0), 9, .16, c === 'ranch' ? 10 : 8); snapCam();
  await say(c === 'ranch' ? 'intro2' : 'intro');
  await sleep(700);
  // helmets first, every ride
  await chooseHelmet(joey, HELMETS.joey, 'helmetJoey', 'helmetOn');
  await chooseHelmet(uni, HELMETS.uni, 'helmetUni', 'uniOn');
  if (c === 'ranch') await giveHelmet(friend, HELMETS.friend, 'wazzyHelmet');
  cam.story = false; showDrive(true);
  mode = 'drive'; setCruise(false); lastInput = clock.t; say('go'); $('#go').classList.add('hint');
}
document.querySelectorAll('.course').forEach(b => b.addEventListener('click', () => { if (mode !== 'title') return; audioOn(); $('#title').classList.add('hide'); run(b.dataset.c); }));

// ───────────────────────── frame loop ─────────────────────────
buildCast('school');
frame(V3(START_X + 1, 1.8, -1), 11, .22, 10); snapCam();
showDrive(false); track.classList.add('off');
let last = performance.now(), lowQ = false, qT = 0, qN = 0;
const sunAt = V3();
function loop(ms) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (ms - last) / 1000); last = ms;
  runFrame(dt);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
  // the sun and its shadow follow the action
  sunAt.set(joey.x, joey.root.position.y, joey.z); sun.target.position.copy(sunAt); sun.position.copy(sunAt).addScaledVector(SUN_DIR, 45);
  rim.target.position.copy(sunAt); rim.position.copy(sunAt).add(V3(8, 16, -30));
  renderFrame();
  if (!TEST && !lowQ) { qT += dt; qN++; if (qN === 120 && qT / qN > 1 / 32) { lowQ = true; lowQuality(); } }
}
requestAnimationFrame(loop);

if (TEST) window.__bike = {
  get mode() { return mode; }, get x() { return joey.x; }, get z() { return joey.z; }, get stop() { return stopIdx; }, get targets() { return targets.map(t => t.id); },
  tap(id) { const j = document.querySelector(`#jumps:not(.hide) [data-j="${id}"]`); if (j) { j.click(); return true; } const t = targets.find(t => t.id === id); if (t) tapTarget(t); return !!t; },
  play(c = 'school') { document.querySelector(`.course[data-c="${c}"]`).click(); },
  key(k, on) { if (k === 'fwd') setCruise(on); else input[k] = on; }, go(on) { setCruise(on); }, cam(m) { camMode = m; $('#cam').innerHTML = CAM_ICONS[m]; },
  near() { const s = STOPS[stopIdx]; joey.x = s.x - 4; joey.z = s.z; joey.heading = 0; uni.x = joey.x - 1; uni.z = -.85; if (friendRiding) { friend.x = joey.x - 3; friend.z = 0; } },
  goto(x, z, h = 0) { joey.x = x; joey.z = z; joey.heading = h; },
  census() { const out = {}; scene.traverseVisible(o => { if (!o.isMesh && !o.isSprite) return; let top = o; while (top.parent && top.parent !== scene) top = top.parent; const k = top === dyn ? 'dyn:' + (o.parent && o.parent.parent ? 'rider' : '') : (top.name || top.type) + (top.children ? top.children.length : ''); out[k] = (out[k] || 0) + 1; }); return out; },
  info() { const r = renderer.info.render; return { calls: r.calls, tris: r.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }; },
  project(id) { const t = targets.find(t => t.id === id); if (!t) return null; const p = V3(); t.owner.getWorldPosition(p); p.project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; },
};
