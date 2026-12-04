// The 3D "build-a-baby" stage. createStage(canvas) returns { go(stageName), setLow(bool), setDiscuss(bool) }.
// Every stage is a set of target values; the scene eases toward them, so any slide order still looks right.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const ORDER = [
  ['void',    { dot: 1, bg: 0xf6f4f0, cam: 'far' }],
  ['egg',     { dot: 0, egg: 1, cam: 'close' }],
  ['cells',   { egg: 0, cells: 1, cam: 'close' }],
  ['lineup',  { lineup: 1, pick: 1, cam: 'wide' }],
  ['helix',   { lineup: 0, pick: 0, helix: 1, snip: 1, cam: 'helix', bg: 0xf1f5f3 }],
  ['fetus',   { helix: 0, snip: 0, cells: 0, baby: 1, cam: 'baby' }],
  ['healthy', { halo: 1, cam: 'baby2' }],
  ['sex',     { cam: 'baby3' }],
  ['looks',   { eyes: 1, hair: 1, cam: 'face' }],
  ['brain',   { brain: 1, cam: 'face2' }],
  ['edit',    { brain: 0.3, edit: 1, cam: 'baby', bg: 0xf4efe9 }],
  ['ghosts',  { edit: 0, halo: 0, ghosts: 1, dim: 1, cam: 'ring', bg: 0xd9dcdc }],
  ['ghosts2', { ghosts: 1, dim: 0.7, cam: 'ring2', bg: 0xe1e3e1 }],
  ['price',   { ghosts: 0.35, dim: 0.3, cam: 'baby2', bg: 0xeeeae4 }],
  ['craker',  { ghosts: 0, dim: 0, craker: 1, cam: 'face', bg: 0xeef6ef }],
  ['craker2', { cam: 'baby3' }],
  ['tarkan',  { craker: 0.35, cam: 'baby', bg: 0xf3efe8 }],
  ['pod',     { craker: 0.6, pod: 1, halo: 1, cam: 'pod', bg: 0xf2f5f4 }]
];
const KEYS = ['dot','egg','cells','lineup','pick','helix','snip','baby','halo','eyes','hair','brain','edit','ghosts','dim','craker','pod'];
const STAGES = {};
{
  const acc = { cam: 'far', bg: 0xf6f4f0 }; KEYS.forEach(k => acc[k] = 0);
  for (const [name, patch] of ORDER) { Object.assign(acc, patch); STAGES[name] = { ...acc }; }
}
const SPEED = { pick: 0.7, ghosts: 1.4, baby: 1.6, pod: 1.2, dim: 1.5 };
const CAMS = {
  far:   [[0, 1.0, 9.5], [0, 0.4, 0]],
  close: [[0.3, 0.7, 4.1], [0, 0.35, 0]],
  wide:  [[0, 2.3, 9.8], [0, 0.6, 0]],
  helix: [[2.8, 1.5, 6.6], [0, 0.55, 0]],
  baby:  [[0, 0.95, 5.7], [0, 0.3, 0]],
  baby2: [[-3.3, 1.4, 4.9], [0, 0.35, 0]],
  baby3: [[3.5, 0.7, 4.7], [0, 0.4, 0]],
  face:  [[0.6, 1.0, 4.3], [0, 0.55, 0]],
  face2: [[-0.9, 1.25, 4.0], [0, 0.62, 0]],
  ring:  [[0, 3.9, 10.8], [0, 0.3, 0]],
  ring2: [[4.9, 2.0, 8.2], [0, 0.4, 0]],
  pod:   [[0, 1.8, 8.8], [0, 0.85, 0]]
};

export function createStage(canvas) {
  let R;
  try { R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { canvas.style.display = 'none'; return { go() {}, setLow() {}, setDiscuss() {}, ok: false }; }
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(R);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = new THREE.Color(0xf6f4f0);
  scene.fog = new THREE.Fog(0xf6f4f0, 9, 26);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe8da, 0.8); rim.position.set(-4, 2, -3); scene.add(rim);

  // soft contact shadow + floor
  const sh = document.createElement('canvas'); sh.width = sh.height = 128;
  { const g = sh.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(20,40,35,.35)'); gr.addColorStop(1, 'rgba(20,40,35,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.62; scene.add(shadow);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,90,1)'); gr.addColorStop(.25, 'rgba(255,140,60,.55)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();

  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0, ...o });
  const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);

  // ---- the dot (a single starting point on the blank canvas)
  const dot = new THREE.Group(); scene.add(dot); dot.position.y = 0.35;
  const dotCore = new THREE.Mesh(S(0.05), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
  const dotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false })); dotGlow.scale.setScalar(0.9);
  dot.add(dotCore, dotGlow);

  // ---- egg cell
  const egg = new THREE.Group(); egg.position.y = 0.35; scene.add(egg);
  const eggShell = new THREE.Mesh(S(0.58, 48, 32), mat(0xfff4ec, { transparent: true, opacity: 0.5, roughness: 0.15 }));
  const eggBody = new THREE.Mesh(S(0.5, 48, 32), mat(0xffe3cf, { roughness: 0.35 }));
  const nucleus = new THREE.Mesh(S(0.17), mat(0xff9a52, { emissive: 0xff7a1a, emissiveIntensity: 0.35 }));
  nucleus.position.set(0.12, 0.08, 0.38); egg.add(eggBody, eggShell, nucleus);

  // ---- 8-cell embryo, plus four rivals for the line-up
  const cellGeo = S(0.24, 28, 20);
  const makeEmbryo = (tone) => {
    const g = new THREE.Group();
    const zona = new THREE.Mesh(S(0.6, 40, 28), mat(0xffffff, { transparent: true, opacity: 0.28, roughness: 0.1 }));
    g.add(zona);
    const m = mat(tone, { roughness: 0.35, transparent: true });
    const P = [[1,1,1],[-1,1,-1],[1,-1,-1],[-1,-1,1],[1,1,-1],[-1,1,1],[1,-1,1],[-1,-1,-1]];
    P.forEach(([x, y, z], i) => { const c = new THREE.Mesh(cellGeo, m); c.position.set(x * 0.17 + (i % 3) * 0.01, y * 0.17, z * 0.17); g.add(c); });
    g.userData.m = m; g.userData.z = zona;
    return g;
  };
  const embryo = makeEmbryo(0xffd9bf); embryo.position.y = 0.35; scene.add(embryo);
  const rivals = [-3.1, -1.55, 1.55, 3.1].map(x => { const e = makeEmbryo(0xffd9bf); e.position.set(x, 0.35, -0.2); scene.add(e); return e; });
  const barH = [0.55, 0.85, 1.25, 0.7, 0.45];
  const bars = [-3.1, -1.55, 0, 1.55, 3.1].map((x, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.22), mat(i === 2 ? 0x0b8a66 : 0xb9c4c0, { roughness: 0.4 }));
    b.position.set(x, 1.15, i === 2 ? 0 : -0.2); scene.add(b); b.userData.h = barH[i]; return b;
  });

  // ---- DNA helix with an edited (orange) section
  const helix = new THREE.Group(); helix.position.y = -0.55; scene.add(helix);
  const NR = 34, ballG = S(0.06, 12, 10), rungG = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
  const ballM = mat(0xffffff, { roughness: 0.3 }), rungM = mat(0x2fb98a), editM = mat(0xff7a1a, { emissive: 0xff7a1a, emissiveIntensity: 0.6 });
  const snipRungs = [];
  for (let i = 0; i < NR; i++) {
    const a = i * 0.42, y = i * 0.085, r = 1.0;
    const p1 = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), p2 = p1.clone().multiplyScalar(-1); p2.y = y;
    const b1 = new THREE.Mesh(ballG, ballM), b2 = new THREE.Mesh(ballG, ballM); b1.position.copy(p1); b2.position.copy(p2);
    const edited = i >= 15 && i <= 19;
    const rung = new THREE.Mesh(rungG, edited ? editM : (i % 3 ? rungM : mat(0x2f5bd3)));
    rung.position.set(0, y, 0); rung.scale.y = r * 2; rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    helix.add(b1, b2, rung);
    if (edited) snipRungs.push(rung);
  }

  // ---- the baby
  const skin = mat(0xf3e3d6, { roughness: 0.62, transparent: true });
  const baby = new THREE.Group(); baby.position.y = 0.38; scene.add(baby);
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 18);
  const part = (geo, x, y, z, rx = 0, ry = 0, rz = 0, m = skin) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); baby.add(p); return p; };
  part(cap(0.34, 0.36), 0, 0, 0, -0.35);
  const head = part(S(0.4, 48, 36), 0, 0.6, 0.14);
  part(S(0.075), 0.39, 0.58, 0.1); part(S(0.075), -0.39, 0.58, 0.1);
  for (const s of [1, -1]) {
    part(cap(0.095, 0.3), s * 0.29, 0.1, 0.2, -1.05, 0, s * 0.55);
    part(S(0.1), s * 0.14, 0.3, 0.42);
    part(cap(0.13, 0.28), s * 0.18, -0.3, 0.22, -1.35);
    part(cap(0.11, 0.25), s * 0.17, -0.46, 0.44, 0.15);
    part(S(0.11), s * 0.14, -0.6, 0.56, 0, 0, 0);
  }
  const dark = mat(0x3a2a24, { roughness: 0.4 });
  const lids = [1, -1].map(s => part(cap(0.012, 0.085), s * 0.15, 0.64, 0.5, 0, 0, Math.PI / 2, dark));
  const irisM = mat(0x1fae7f, { roughness: 0.2, emissive: 0x2fd39d, emissiveIntensity: 0 });
  const eyes = [1, -1].map(s => {
    const g = new THREE.Group(); g.position.set(s * 0.15, 0.65, 0.46); baby.add(g);
    const w = new THREE.Mesh(S(0.08), mat(0xffffff, { roughness: 0.15 })); const i = new THREE.Mesh(S(0.05), irisM); i.position.z = 0.045;
    const p = new THREE.Mesh(S(0.022), mat(0x111111)); p.position.z = 0.085; g.add(w, i, p); return g;
  });
  const hair = new THREE.Group(); baby.add(hair);
  const hairM = mat(0x6b4630, { roughness: 0.8 });
  [[0, 0.98, 0.1, 0.13], [0.15, 0.95, 0.05, 0.11], [-0.15, 0.95, 0.06, 0.11], [0.05, 0.94, 0.27, 0.1], [-0.08, 0.93, -0.1, 0.12], [0.2, 0.86, 0.22, 0.08]].forEach(([x, y, z, r]) => { const h = new THREE.Mesh(S(r, 16, 12), hairM); h.position.set(x, y, z); hair.add(h); });
  const brain = new THREE.Mesh(S(0.27, 32, 24), new THREE.MeshStandardMaterial({ color: 0xff9ec7, emissive: 0xff5fa8, emissiveIntensity: 0.9, transparent: true, opacity: 0 }));
  brain.position.set(0, 0.66, 0.1); baby.add(brain);

  // halo (health), edit rings, citrus specks
  const halo = new THREE.Group(); halo.position.y = 0.38; scene.add(halo);
  const haloM = new THREE.MeshBasicMaterial({ color: 0x2fd39d, transparent: true, opacity: 0 });
  [1.0, 1.18].forEach((r, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 120), haloM); t.rotation.x = Math.PI / 2 + i * 0.25; halo.add(t); });
  const rings = new THREE.Group(); rings.position.y = 0.4; scene.add(rings);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0 });
  [0.85, 1.0, 1.15].forEach((r, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 8, 120), ringM); t.rotation.set(i * 0.9, i * 0.5, 0); rings.add(t); });
  const PC = 260, pg = new THREE.BufferGeometry(), pp = new Float32Array(PC * 3);
  for (let i = 0; i < PC; i++) { const r = 0.9 + Math.random() * 1.6, a = Math.random() * 6.28; pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = Math.random() * 2.4 - 0.6; pp[i * 3 + 2] = Math.sin(a) * r; }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const specks = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffa040, size: 0.06, map: glowTex, transparent: true, opacity: 0, depthWrite: false })); scene.add(specks);

  // ghosts: the embryos/babies that were not chosen
  const ghostM = new THREE.MeshStandardMaterial({ color: 0x9aa3a1, roughness: 0.7, transparent: true, opacity: 0, depthWrite: false });
  const ghosts = [];
  for (let i = 0; i < 9; i++) {
    const g = baby.clone(true); g.traverse(o => { if (o.isMesh) o.material = ghostM; });
    const a = (i / 9) * Math.PI * 2 + 0.35; g.position.set(Math.sin(a) * 3.3, 0.38, Math.cos(a) * 3.3 - 0.6); g.rotation.y = a + Math.PI; g.scale.setScalar(0.72);
    scene.add(g); ghosts.push(g);
  }

  // incubation pod
  const pod = new THREE.Group(); scene.add(pod);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.7, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xdff1ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 0.75; pod.add(glass);
  const podM = mat(0xe9eeec, { metalness: 0.3, roughness: 0.25 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.22, 64), podM); base.position.y = -0.72; pod.add(base);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.35, 0.16, 64), podM); capTop.position.y = 2.15; pod.add(capTop);
  const podRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.025, 8, 120), new THREE.MeshBasicMaterial({ color: 0x2fd39d })); podRing.rotation.x = Math.PI / 2; podRing.position.y = -0.58; pod.add(podRing);

  // ---- state + loop
  let target = { ...STAGES.void }, cur = { ...STAGES.void }; KEYS.forEach(k => cur[k] = 0); cur.dot = 0;
  const camPos = new THREE.Vector3(...CAMS.far[0]), camLook = new THREE.Vector3(...CAMS.far[1]);
  const bg = new THREE.Color(0xf6f4f0), bgT = new THREE.Color(0xf6f4f0);
  let low = false, discuss = false, W = 0, H = 0, last = performance.now(), skip = 0, fpsN = 0, fpsT = 0, autoLow = null;
  function size() {
    W = innerWidth; H = innerHeight;
    R.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 1.75)); R.setSize(W, H, false);
    cam.aspect = W / H;
    if (W > 900 && !discuss) cam.setViewOffset(W, H, -W * 0.17, 0, W, H);
    else if (W > 900 && discuss) cam.setViewOffset(W, H, -W * 0.3, -H * 0.05, W, H);
    else cam.setViewOffset(W, H, 0, H * 0.16, W, H);
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(document.body); size();
  const vis = (o, v) => { o.visible = v > 0.004; };
  const ease = (k, dt) => 1 - Math.exp(-dt * (SPEED[k] || 3));

  function frame(now) {
    requestAnimationFrame(frame);
    if ((low || document.hidden) && (skip = (skip + 1) % 2)) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; const t = now / 1000;
    fpsN++; fpsT += dt; if (autoLow === null && fpsT > 3) { autoLow = fpsN / fpsT < 26; if (autoLow && !low) api.onSlow && api.onSlow(); }
    for (const k of KEYS) cur[k] += (target[k] - cur[k]) * ease(k, dt);
    bgT.setHex(target.bg); bg.lerp(bgT, ease('bg', dt) * 0.8); scene.background.copy(bg); scene.fog.color.copy(bg);
    const [cp, cl] = CAMS[target.cam] || CAMS.far;
    const far = W < 900 ? 1.8 : 1;
    camPos.lerp(new THREE.Vector3((cp[0] + Math.sin(t * 0.17) * 0.35) * far, cp[1] * (far > 1 ? 1.3 : 1) + Math.sin(t * 0.11) * 0.12, cp[2] * far), ease('cam', dt) * 0.55);
    camLook.lerp(new THREE.Vector3(...cl), ease('cam', dt) * 0.55);
    cam.position.copy(camPos); cam.lookAt(camLook);

    // dot
    vis(dot, cur.dot); dot.scale.setScalar(Math.max(cur.dot, 0.001) * (1 + Math.sin(t * 2.2) * 0.08));
    // egg
    vis(egg, cur.egg); egg.scale.setScalar(Math.max(0.001, cur.egg)); egg.rotation.y = t * 0.2;
    // embryo + rivals
    const e = Math.max(cur.cells * (1 - cur.baby), 0.001);
    vis(embryo, e); embryo.scale.setScalar(e); embryo.rotation.y = t * 0.3; embryo.rotation.x = Math.sin(t * 0.4) * 0.2;
    embryo.children.forEach((c, i) => { if (i) c.scale.setScalar(1 + Math.sin(t * 1.5 + i) * 0.03); });
    const pickFade = 1 - cur.pick * 0.75;
    rivals.forEach((r, i) => { const s = Math.max(cur.lineup * (1 - cur.pick * 0.35), 0.001); vis(r, cur.lineup); r.scale.setScalar(s); r.rotation.y = t * 0.3 + i; r.userData.m.opacity = pickFade; r.userData.m.color.setHex(cur.pick > 0.5 ? 0xd2d6d4 : 0xffd9bf); });
    bars.forEach((b, i) => { const s = cur.lineup * Math.min(1, cur.pick * 1.6 + 0.2); vis(b, s); b.scale.y = Math.max(0.001, b.userData.h * s); b.position.y = 1.05 + b.scale.y / 2; b.material.opacity = 1; });
    // helix
    vis(helix, cur.helix); helix.scale.set(cur.helix || 0.001, Math.max(cur.helix, 0.001), cur.helix || 0.001); helix.rotation.y = t * 0.5;
    snipRungs.forEach((r, i) => { const o = cur.snip * (0.5 + 0.5 * Math.sin(t * 3 + i)); r.position.x = Math.sin(i) * o * 0.15; editM.emissiveIntensity = 0.3 + 0.6 * cur.snip; });
    // baby
    const b = Math.max(cur.baby, 0.001); vis(baby, cur.baby);
    baby.scale.setScalar(0.25 + 0.75 * b); baby.rotation.y = Math.sin(t * 0.25) * 0.5; baby.position.y = 0.38 + Math.sin(t * 0.9) * 0.04;
    skin.opacity = Math.min(1, cur.baby * 1.3) * (1 - cur.brain * 0.5);
    lids.forEach(l => { vis(l, cur.baby * (1 - cur.eyes)); l.scale.setScalar(Math.max(0.001, 1 - cur.eyes)); });
    eyes.forEach(g => { vis(g, cur.eyes); g.scale.setScalar(Math.max(0.001, cur.eyes)); });
    irisM.emissiveIntensity = cur.craker * (0.8 + 0.4 * Math.sin(t * 2));
    vis(hair, cur.hair); hair.scale.setScalar(Math.max(0.001, cur.hair));
    brain.material.opacity = cur.brain * (0.55 + 0.25 * Math.sin(t * 2.4)); vis(brain, cur.brain);
    shadow.material.opacity = Math.max(cur.baby, cur.cells, cur.egg * 0.6, cur.pod) * 0.9;
    // halo / rings / specks
    haloM.opacity = cur.halo * 0.85; vis(halo, cur.halo); halo.rotation.y = t * 0.4; halo.position.y = baby.position.y;
    ringM.opacity = cur.edit; vis(rings, cur.edit); rings.children.forEach((r, i) => { r.rotation.x += dt * (0.4 + i * 0.25); r.rotation.y += dt * 0.3; });
    specks.material.opacity = cur.craker * 0.9; vis(specks, cur.craker); specks.rotation.y = t * 0.25; specks.position.y = Math.sin(t * 0.5) * 0.1;
    // ghosts
    ghostM.opacity = cur.ghosts * 0.42; ghosts.forEach((g, i) => { vis(g, cur.ghosts); g.position.y = 0.38 + Math.sin(t * 0.7 + i) * 0.05; });
    key.intensity = 1.4 - cur.dim * 0.55; rim.intensity = 0.8 - cur.dim * 0.3;
    // pod
    vis(pod, cur.pod); glass.material.opacity = cur.pod * 0.22; pod.scale.set(1, Math.max(0.001, cur.pod), 1); podRing.material.color.setHSL(0.45, 0.6, 0.45 + 0.1 * Math.sin(t * 2));

    R.render(scene, cam);
  }
  requestAnimationFrame(frame);

  const api = {
    ok: true, stages: Object.keys(STAGES),
    go(name) { target = { ...(STAGES[name] || STAGES.void) }; },
    setLow(v) { low = v; size(); },
    setDiscuss(v) { discuss = v; size(); },
    onSlow: null
  };
  return api;
}
