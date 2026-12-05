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
  ['edit',    { brain: 0, edit: 1, cam: 'baby', bg: 0xf4efe9 }],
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
  wide:  [[0, 2.9, 12.8], [0, 0.6, 0]],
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0xeadfd4, 0.55));
  const fill = new THREE.DirectionalLight(0xfff3ea, 0.6); fill.position.set(0.5, -0.3, 5); scene.add(fill);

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

  // ---- the baby: a Craker child. Smooth, graceful, "perfect", every skin colour, glowing green eyes
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xefe6df, roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color(0xffe2c8), sheenRoughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.6, transparent: true });
  const baby = new THREE.Group(); baby.position.y = 0.38; scene.add(baby);
  const UP = new THREE.Vector3(0, 1, 0);
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); baby.add(mesh); return mesh; };
  const limb = (a, b, r, m = skin) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - r), 8, 20), m);
    mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(UP, d.normalize()); baby.add(mesh); return mesh;
  };
  // torso + neck
  limb([0, -0.36, 0.02], [0, 0.3, -0.02], 0.25);
  limb([0, 0.3, -0.02], [0, 0.52, 0.02], 0.085);
  // head: slightly long, a soft jaw, small nose, gentle smile, little ears
  const head = add(new THREE.Mesh(S(0.31, 56, 40), skin), 0, 0.8, 0.04); head.scale.set(0.95, 1.1, 1);
  add(new THREE.Mesh(S(0.032, 16, 12), skin), 0, 0.74, 0.335).scale.set(0.9, 1, 1.5);
  const lipM = mat(0xb5716a, { roughness: 0.5 });
  const smile = add(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 8, 24, Math.PI * 0.75), lipM), 0, 0.665, 0.29);
  smile.rotation.set(-0.25, 0, Math.PI + Math.PI * 0.125);
  for (const sx of [1, -1]) add(new THREE.Mesh(S(0.055, 16, 12), skin), sx * 0.29, 0.78, 0.0).scale.set(0.5, 1, 0.8);
  // arms hug the knees; legs drawn up: a calm, floating, almost seated pose
  for (const sx of [1, -1]) {
    limb([sx * 0.27, 0.22, 0], [sx * 0.31, -0.06, 0.26], 0.068);
    limb([sx * 0.31, -0.06, 0.26], [sx * 0.12, 0.02, 0.5], 0.058);
    add(new THREE.Mesh(S(0.062, 20, 16), skin), sx * 0.1, 0.03, 0.54).scale.set(1, 0.8, 1.15);
    limb([sx * 0.13, -0.36, 0.04], [sx * 0.15, -0.16, 0.5], 0.1);
    limb([sx * 0.15, -0.16, 0.5], [sx * 0.12, -0.58, 0.56], 0.08);
    add(new THREE.Mesh(S(0.075, 20, 16), skin), sx * 0.12, -0.64, 0.64).scale.set(0.85, 0.6, 1.5);
  }
  // closed eyes (lids), then almond eyes with luminous green irises
  const dark = mat(0x3a2a24, { roughness: 0.4 });
  const lids = [1, -1].map(sx => { const l = add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 20, Math.PI * 0.8), dark), sx * 0.115, 0.82, 0.3); l.rotation.set(-0.2, sx * 0.25, Math.PI + Math.PI * 0.1); return l; });
  const irisM = mat(0x1fbf86, { roughness: 0.15, emissive: 0x2fd39d, emissiveIntensity: 0.15 });
  const eyes = [1, -1].map(sx => {
    const g = new THREE.Group(); g.position.set(sx * 0.115, 0.825, 0.27); g.rotation.y = sx * 0.28; baby.add(g);
    const w = new THREE.Mesh(S(0.07, 24, 18), mat(0xfbfbf8, { roughness: 0.1 })); w.scale.set(1.35, 0.78, 0.7);
    const i = new THREE.Mesh(S(0.044, 24, 18), irisM); i.position.z = 0.032;
    const p = new THREE.Mesh(S(0.016, 12, 10), mat(0x0b1210, { roughness: 0.05 })); p.position.z = 0.07;
    const hl = new THREE.Mesh(S(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(0.016, 0.016, 0.078);
    g.add(w, i, p, hl); return g;
  });
  // hair: one smooth, glossy cap
  const hair = new THREE.Group(); baby.add(hair);
  const hairM = mat(0x2b1d16, { roughness: 0.35, metalness: 0.05 });
  const capM = new THREE.Mesh(new THREE.SphereGeometry(0.325, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM);
  capM.position.set(0, 0.82, 0.0); capM.scale.set(0.97, 1.12, 1.04); capM.rotation.x = -0.32; hair.add(capM);
  const brain = new THREE.Mesh(S(0.23, 32, 24), new THREE.MeshStandardMaterial({ color: 0xff9ec7, emissive: 0xff5fa8, emissiveIntensity: 0.9, transparent: true, opacity: 0 }));
  brain.position.set(0, 0.84, 0.03); baby.add(brain);
  // purring: soft rings that ripple outward
  const purr = new THREE.Group(); purr.position.y = 0.45; scene.add(purr);
  const purrM = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0x9fe8c8, transparent: true, opacity: 0, depthWrite: false }));
  purrM.forEach(m => { const t = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 6, 120), m); t.rotation.x = Math.PI / 2; purr.add(t); });
  const SKIN0 = new THREE.Color(0xefe6df), SKIN1 = new THREE.Color(0xc9906a), skinTmp = new THREE.Color(), palTmp = new THREE.Color();
  const PALETTE = [0xf3d6be, 0xdca27c, 0xb3744c, 0x83502f, 0x5e3720].map(h => new THREE.Color(h));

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
  // Auto-framing: keep the subject of each stage centred in the free space next to the text.
  const SUBJ = { far: [dot], close: [egg, embryo], wide: [embryo, ...rivals, ...bars], helix: [helix], baby: [baby], baby2: [baby], baby3: [baby],
    face: [baby], face2: [baby], ring: [baby, ...ghosts], ring2: [baby, ...ghosts], pod: [pod] };
  let frameRect = null, framed = false;
  const off = { x: 0, y: 0, f: 1 }, box = new THREE.Box3(), tmpBox = new THREE.Box3(), corner = new THREE.Vector3(), dir = new THREE.Vector3();
  function subjectBox() {
    box.makeEmpty();
    for (const o of SUBJ[target.cam] || [baby]) { if (!o.visible) continue; tmpBox.setFromObject(o); if (!tmpBox.isEmpty()) box.union(tmpBox); }
    return !box.isEmpty();
  }
  function frameSubject(dt) {
    const { left: L, right: Rt, top: T, bottom: B } = frameRect;
    dir.copy(cam.position).sub(camLook); cam.position.copy(camLook).addScaledVector(dir, off.f);
    cam.clearViewOffset(); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    if (!subjectBox()) { cam.setViewOffset(W, H, off.x, off.y, W, H); cam.updateProjectionMatrix(); return; }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
      const px = (corner.x + 1) / 2 * W, py = (1 - corner.y) / 2 * H;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const tx = (x0 + x1) / 2 - (L + Rt) / 2, ty = (y0 + y1) / 2 - (T + B) / 2;
    const ratio = Math.max((x1 - x0) / (0.9 * (Rt - L)), (y1 - y0) / (0.88 * (B - T)));
    const tf = Math.max(1, Math.min(2.6, off.f * ratio));
    const k = framed ? 1 - Math.exp(-dt * 3.2) : 1; framed = true;
    off.x += (tx - off.x) * k; off.y += (ty - off.y) * k; off.f += (tf - off.f) * (framed ? 1 - Math.exp(-dt * 2) : 1);
    cam.setViewOffset(W, H, off.x, off.y, W, H); cam.updateProjectionMatrix();
    scene.fog.near = 9 * off.f; scene.fog.far = 26 * off.f;   // pulling the camera back shouldn't fade the scene into the fog
  }
  function size() {
    W = innerWidth; H = innerHeight;
    R.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 1.75)); R.setSize(W, H, false);
    cam.aspect = W / H;
    if (W > 900 && !discuss) cam.setViewOffset(W, H, -W * 0.14, 0, W, H);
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
    const autoFrame = frameRect && W > 900 && !discuss;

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
    irisM.emissiveIntensity = 0.15 + cur.craker * (0.9 + 0.4 * Math.sin(t * 2));
    // skin: unfinished clay, then a chosen tone, then (Crakers) every skin colour, slowly shifting
    skinTmp.copy(SKIN0).lerp(SKIN1, Math.min(1, cur.eyes));
    if (cur.craker > 0.01) { const f = (t * 0.12) % PALETTE.length, k = Math.floor(f); palTmp.copy(PALETTE[k]).lerp(PALETTE[(k + 1) % PALETTE.length], f - k); skinTmp.lerp(palTmp, Math.min(1, cur.craker) * 0.9); }
    skin.color.copy(skinTmp);
    purr.visible = cur.craker > 0.02; purr.position.y = baby.position.y + 0.1;
    purr.children.forEach((r, i) => { const ph = ((t * 0.45) + i / 3) % 1; r.scale.setScalar(0.6 + ph * 1.6); r.material.opacity = cur.craker * 0.55 * (1 - ph); });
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

    if (autoFrame) frameSubject(dt);
    R.render(scene, cam);
  }
  requestAnimationFrame(frame);

  const api = {
    ok: true, stages: Object.keys(STAGES),
    go(name) { target = { ...(STAGES[name] || STAGES.void) }; },
    setLow(v) { low = v; size(); },
    setDiscuss(v) { discuss = v; size(); },
    setFrame(r) { const was = !!frameRect; frameRect = r && r.right - r.left > 120 && r.bottom - r.top > 120 ? r : null; if (was && !frameRect) { framed = false; off.f = 1; scene.fog.near = 9; scene.fog.far = 26; size(); } },
    onSlow: null
  };
  return api;
}
