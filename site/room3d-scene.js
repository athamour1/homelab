// 3D view of the server room, built from the plan each time it opens: the room's sizes from the Room page,
// the racks, their devices and every front photo from the Racks page. Loaded only when the 3D tab is opened.
// Units are metres. The glass wall is at z = 0 and the room runs to -z; x runs across the room from the left wall.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { drawSiem, drawK8s, drawCctv, drawColdAisle, drawHotAisle, drawEnergy, CCTV_FEEDS } from './room3d-dash.js';
import { buildBuilding, cloneModel } from './room3d-building.js';
import { makeRoomSound } from './room3d-sound.js';

const U = 0.04445, MOUNT = 0.4826, TOP = 0.08, BASE = 0.053, RH = TOP + 42 * U + BASE; // a 42U cabinet, 2.0 m tall
const PXM = 1600; // texture pixels per metre on the rack fronts
const imgCache = {};
// real 3D models (glTF in models/, credited in models/CREDITS.txt), loaded once and shared between rebuilds
const modelP = {};
// Each model is a glTF JSON file with its geometry inside, as a base64 data: address. The artifact viewer's security
// policy refuses to fetch data: addresses (blob: ones are allowed), so the buffers are decoded here and handed to the
// loader as blob: addresses; the textures beside the file load as usual.
// Loading progress for the bar over the 3D view: the model files are most of the bytes, their textures come next.
// The sizes are those of models/*.json, so the bar is right before the server says how big each one is.
const MODEL_BYTES = { 'tree-lemon': 732919, 'tree-fig': 298409, 'plant-palm': 158768, 'plant-shrub': 188670, 'plant-cactus': 152049, 'tree-olive': 111787, 'tree-cypress': 34250, 'projector': 28849, 'popcorn': 185462, 'plant': 500023, 'door-ext': 297533, 'radio-tower': 70624, 'door': 55864, 'generator': 81707, 'coffee-table': 6505, 'tv-stand': 134572, 'boardgame': 107378, 'morse-key': 331869, 'radio-mic': 38527, 'radio-handheld': 71612, 'studio-desk': 365630, 'workbench': 75197, 'ac-indoor': 301358, 'arcade': 111346, 'sim-rig': 1660174, 'ac-outdoor': 245160, 'acoustic-foam': 22455, 'corner-sofa': 1604005, 'denon': 406881, 'floor-speaker': 386080, 'keyboard': 394769, 'kitchen': 359175, 'leather-sofa': 113724, 'mouse': 459172, 'oak-table': 57750, 'office-chair': 1558435, 'pc-case': 1326868, 'piano': 574110, 'pool-table': 233802, 'ps5': 403532, 'shelves': 23105, 'spk-center': 140410, 'spk-shelf': 98009, 'spk-small': 117439, 'spk-tower': 107601, 'steam-machine': 233655, 'subwoofer': 270998, 'washbasin': 138426, 'wc': 47135 };
const loadState = { want: { ...MODEL_BYTES }, got: {}, tex: [0, 0], cb: null, shown: 0 };
function loadReport() {
  if (!loadState.cb) return;
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), f = Math.min(1, sum(loadState.got) / sum(loadState.want)), t = loadState.tex[1] ? loadState.tex[0] / loadState.tex[1] : 0;
  const p = Math.min(0.97, 0.08 + 0.72 * f + 0.15 * t);
  if (p > loadState.shown + 0.004) { loadState.shown = p; loadState.cb(p); }
}
THREE.DefaultLoadingManager.onProgress = (url, n, total) => { loadState.tex = [n, total]; loadReport(); };
async function fetchModel(name) {
  const r = await fetch(`models/${name}.json`);
  if (!r.ok) throw new Error(`models/${name}.json: HTTP ${r.status}`);
  const len = +r.headers.get('content-length'); if (len) loadState.want[name] = len;
  let text;
  if (r.body && r.body.getReader && typeof TextDecoder !== 'undefined') {
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; loadState.got[name] = Math.min(n, loadState.want[name] || n); loadReport(); }
    const all = new Uint8Array(n); let o = 0; parts.forEach(q => { all.set(q, o); o += q.length; }); text = new TextDecoder().decode(all);
  } else text = await r.text();
  loadState.got[name] = loadState.want[name] = loadState.want[name] || 1; loadReport();
  const json = JSON.parse(text), urls = [];
  for (const b of json.buffers || []) {
    const m = typeof b.uri === 'string' && /^data:[^,]*;base64,/.exec(b.uri);
    if (!m) continue;
    const bin = atob(b.uri.slice(m[0].length)), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    b.uri = URL.createObjectURL(new Blob([bytes])); urls.push(b.uri);
  }
  try { return (await new GLTFLoader().parseAsync(JSON.stringify(json), 'models/')).scene; }
  finally { urls.forEach(u => URL.revokeObjectURL(u)); }
}
export const loadModel = name => modelP[name] || (modelP[name] = fetchModel(name));
// a copy of a model in `sc`, first turned by `turn` so its front faces +z, scaled so it is `h` metres tall (or, with
// fit 'x' or 'z', that long along that axis), then standing at height y0 (the floor, or a desk) with its footprint
// centred on (x, z) and turned by `ry`. Null if the model will not load.
async function placeModel(sc, name, h, turn, x, z, ry, fitAxis = 'y', y0 = 0) {
  let m; try { m = cloneModel(await loadModel(name)); } catch (e) { return null; }
  m.traverse(o => { if (o.isMesh) o.userData.shared = true; }); // geometry and materials are shared: never disposed
  m.rotation.y = turn;
  const fit = new THREE.Group(); fit.add(m); fit.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(fit); fit.scale.setScalar(h / bb.getSize(new THREE.Vector3())[fitAxis]); fit.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(fit); const c = bb.getCenter(new THREE.Vector3()); fit.position.set(-c.x, -bb.min.y, -c.z);
  const holder = new THREE.Group(); holder.add(fit); holder.position.set(x, y0, z); holder.rotation.y = ry || 0; sc.add(holder);
  return holder;
}
const SPEAKER = 'KEF LS60 Wireless';
// the property's other cameras, [name, position, what it looks at], after the server room's four: one in each of the
// building's rooms, two on each of its corners and one in its basement, eight to each house (four outside, the basement,
// two on the ground floor, one upstairs), the gate, the parking, the solar fields, and eight round the plot's edge
function propertyCams(plan) {
  const L = bldgLayout(plan.p.W, plan.D), { xW, xE, BZ, zS } = L, S = L.site, mx = (xW + xE) / 2, mz = (BZ + zS) / 2, out = [];
  const add = (name, pos, look) => out.push([name, pos, look]);
  L.rooms.filter(r => r.id !== 'dc' && r.id !== 'office').forEach(r => add(r.name, [r.x0 + 0.25, 2.6, r.z0 + 0.25], [r.x1, 0.8, r.z1]));
  { const h = L.room('hall'); add('Hall, from the far corner', [h.x1 - 0.25, 2.6, h.z1 - 0.25], [h.x0, 0.8, h.z0]); }
  const cs = [[xW, BZ, 'north-west'], [xE, BZ, 'north-east'], [xE, zS, 'south-east'], [xW, zS, 'south-west']];
  cs.forEach(([x, z, n], i) => {
    const ox = x === xW ? -0.4 : 0.4, oz = z === BZ ? -0.4 : 0.4;
    [cs[(i + 1) % 4], cs[(i + 3) % 4]].forEach(([tx, tz]) => add(`Building, ${n} corner`, [x + ox, 3.5, z + oz], [tx + ox * 10, 0.3, tz + oz * 10]));
  });
  add('Building basement', [xW + 0.5, -0.9, BZ + 0.5], [xE, -3.5, zS]);
  S.houses.forEach(h => {
    const P = (px, py, y) => { const [x, z] = houseWorld(h, px, py); return [x, y, z]; };
    [[0, 0], [HOUSE_W, 0], [HOUSE_W, HOUSE_D], [0, HOUSE_D]].forEach(([px, py], i) => {
      const sx = px ? 1 : -1, sy = py ? 1 : -1;
      add(`${h[4]}, outside ${i + 1}`, P(px + sx * 0.3, py + sy * 0.3, 3), P(px + sx * 8, py + sy * 8, 0.3));
    });
    add(`${h[4]}, basement`, P(0.5, 0.5, -0.8), P(HOUSE_W - 0.5, HOUSE_D - 0.5, -2.6));
    add(`${h[4]}, ground floor`, P(0.5, 0.5, 2.7), P(HOUSE_W - 0.5, HOUSE_D - 0.5, 0.8));
    add(`${h[4]}, ground floor, far end`, P(HOUSE_W - 0.5, HOUSE_D - 0.5, 2.7), P(0.5, 0.5, 0.8));
    add(`${h[4]}, upstairs`, P(0.5, 0.5, 5.7), P(HOUSE_W - 0.5, HOUSE_D - 0.5, 4));
  });
  { const g = S.gate, a = L.plot[g.from], b = L.plot[g.to], x = a[0] + (b[0] - a[0]) * g.t, z = a[1] + (b[1] - a[1]) * g.t; add('Gate', [x, 4, z], [mx, 0, mz]); }
  S.parking.forEach(([x0, z0, x1, z1, , name]) => add(name, [x0, 4, z0], [(x0 + x1) / 2, 0, (z0 + z1) / 2]));
  S.fields.forEach(([x0, z0, x1, z1, name]) => add(`Solar field, ${name.toLowerCase()}`, [x0, 4, z0], [(x0 + x1) / 2, 0, (z0 + z1) / 2]));
  for (let i = 0; i < 8; i++) { const [x, z] = L.plot[Math.floor(i * L.plot.length / 8)]; add(`Plot edge ${i + 1}`, [x, 5, z], [mx, 0, mz]); }
  return out;
}
const doorState = { glass: { o: 0, want: 0 }, hot: { o: 0, want: 0 }, office: { o: 0, want: 0 } };
const doorEase = o => (o < 0.5 ? 2 * o * o : 1 - Math.pow(-2 * o + 2, 2) / 2);
const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));

function noise(g, w, h, a, n = 9000) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}
function blank(g, x, y, w, h) {
  const grd = g.createLinearGradient(0, y, 0, y + h); grd.addColorStop(0, '#26282c'); grd.addColorStop(.12, '#1a1b1e'); grd.addColorStop(1, '#141517');
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, y, w, 2);
  g.fillStyle = '#0b0b0c'; g.fillRect(x, y + h - 2, w, 2);
  g.fillStyle = '#3a3c40'; [x + 11, x + w - 11].forEach(sx => { g.beginPath(); g.arc(sx, y + h / 2, 4, 0, 7); g.fill(); });
}

const planRack = id => {
  const r = RACKS[id], [w, d] = RACK_CAB[id]();
  return { id, label: r.label, w, d, devices: aiFilter(r.devices).filter(x => !x.side).map(x => ({ id: x.id, u: x.u, h: x.h, kind: x.kind, name: x.name, img: (rackPhoto(x.id) || {}).img || null })) };
};
// The plan, read from the other pages' data at the moment the view is built.
function readPlan() {
  const s = (typeof roomS !== 'undefined' && roomS) ? roomS : roomLoad();
  const p = s.p, [uw, ud] = roomUnit(p);
  return {
    p, rackX: s.rackX, hotDoorX: s.hotDoorX, glassDoorX: s.glassDoorX, P: roomP(p), D: roomD(p),
    units: s.units.map(u => ({ x: u.x, y: u.y, uw, ud, grille: roomGrille(s, u) })),
    racks: RACK_MAIN.map(planRack),
    bay: ['r4', 'r5', 'r6'].map(planRack), // the rack bay's racks, drawn by room3d-building.js
  };
}

async function rackFront(r) {
  const w = r.w / 1000, c = document.createElement('canvas');
  c.width = Math.round(w * PXM); c.height = Math.round(RH * PXM);
  const g = c.getContext('2d'), px = v => Math.round(v * PXM), x0 = (w - MOUNT) / 2;
  g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, c.width, c.height);
  if (w > 0.7) { // the wide racks' side channels: vertical cable managers with fingers
    const cw = x0 - 0.035;
    [0.02, w - 0.02 - cw].forEach(sx => {
      g.fillStyle = '#141518'; g.fillRect(px(sx), px(TOP), px(cw), px(42 * U));
      for (let k = 0; k < 42; k++) { g.fillStyle = '#1e2024'; g.fillRect(px(sx + 0.01), px(TOP + k * U + 0.006), px(cw - 0.02), px(U - 0.012)); }
    });
  }
  [x0 - 0.016, x0 + MOUNT - 0.004].forEach(rx => {
    g.fillStyle = '#34363b'; g.fillRect(px(rx), px(TOP), px(0.02), px(42 * U));
    g.fillStyle = '#0a0a0b'; for (let k = 0; k < 42 * 3; k++) g.fillRect(px(rx + 0.006), px(TOP + k * U / 3 + 0.004), px(0.0095), px(0.0095));
  });
  const used = new Set();
  r.devices.forEach(d => { for (let k = 0; k < d.h; k++) used.add(d.u + k); });
  for (let u = 1; u <= 42; u++) if (!used.has(u)) blank(g, px(x0), px(TOP + (42 - u) * U), px(MOUNT), px(U));
  const imgs = await Promise.all(r.devices.map(d => (d.img ? loadImg(`img/racks/${d.img}.jpg`) : null)));
  r.devices.forEach((d, i) => {
    const y = TOP + (42 - (d.u + d.h - 1)) * U, hh = d.h * U, im = imgs[i];
    if (im) g.drawImage(im, px(x0), px(y), px(MOUNT), px(hh));
    else for (let k = 0; k < d.h; k++) blank(g, px(x0), px(y + k * U), px(MOUNT), px(U));
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(px(x0), px(y + hh) - 2, px(MOUNT), 2);
  });
  return c;
}
function rackBack(r) {
  const w = r.w / 1000, c = document.createElement('canvas');
  c.width = Math.round(w * 400); c.height = Math.round(RH * 400);
  const g = c.getContext('2d');
  g.fillStyle = '#2b2e33'; g.fillRect(0, 0, c.width, c.height);
  // a perforated rear door in a frame
  g.fillStyle = '#1b1d21'; g.fillRect(0, 0, c.width, 30); g.fillRect(0, c.height - 24, c.width, 24); g.fillRect(0, 0, 14, c.height); g.fillRect(c.width - 14, 0, 14, c.height);
  g.fillStyle = '#0d0e10';
  for (let y = 44; y < c.height - 36; y += 8) for (let x = 26 + ((y / 8) % 2) * 4; x < c.width - 26; x += 8) g.fillRect(x, y, 4, 4);
  g.fillStyle = '#9aa0a8'; g.fillRect(c.width - 34, c.height / 2 - 60, 8, 120); // handle
  return c;
}

// Every light in the scene costs every pixel drawn, lit by it or not, and the site has over thirty point lights (rooms,
// houses, LED washes). So those stay in the scene only as settings, hidden, and a few real lights take the place of the
// nearest lit ones before each frame. Their number never changes, so the shaders are compiled once and nothing stalls
// as you walk; a light near the edge of the few fades in and out instead of popping.
const LIGHT_POOL = 8, LIGHT_FADE = 2;
function poolLights(sc, n) {
  const src = []; sc.traverse(o => { if (o.isPointLight) src.push(o); });
  src.forEach(l => { l.visible = false; });
  const pool = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 1, 2); sc.add(l); return l; });
  const cand = src.map(l => ({ l, p: new THREE.Vector3(), d: 0 }));
  return cam => {
    const lit = [];
    for (const c of cand) { if (!(c.l.intensity > 0)) continue; c.l.getWorldPosition(c.p); c.d = c.p.distanceTo(cam) - (c.l.distance || 50); lit.push(c); }
    lit.sort((a, b) => a.d - b.d);
    const edge = lit.length > n ? lit[n].d : Infinity;
    pool.forEach((l, i) => {
      const c = lit[i]; if (!c) { l.intensity = 0; return; }
      l.position.copy(c.p); l.color.copy(c.l.color); l.distance = c.l.distance; l.decay = c.l.decay;
      l.intensity = c.l.intensity * Math.min(1, (edge - c.d) / LIGHT_FADE);
    });
  };
}

export async function mount(host, ui) {
  const W0 = () => host.clientWidth, H0 = () => host.clientHeight;
  // fetch every model at once, so the bar moves from the start and the build finds them ready
  loadState.cb = p => { if (ui.onProgress) ui.onProgress(p); }; loadState.cb(0.08);
  Object.keys(MODEL_BYTES).forEach(n => loadModel(n).catch(() => {}));
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  // sharpness: up to 1.5 device pixels per CSS pixel (a 2x screen with antialiasing barely looks different, and draws
  // 44 % fewer pixels); if frames still come slower than about 30 a second while you move, it steps down further
  let prK = 1;
  const pixelRatio = () => Math.max(0.75, Math.min(window.devicePixelRatio || 1, 1.5) * prK);
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(W0(), H0());
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  RectAreaLightUniformsLib.init();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(50, W0() / H0(), 0.05, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 0.4; controls.maxDistance = 220;

  let scene = null, plan = null, cut = false, air = false, built = null, frame = 0;
  const sound = makeRoomSound();
  // frame pacing, while frames come back to back (moving, walking): a slow average lowers the resolution a step
  let lastF = 0, avgF = 0, nF = 0;
  const pace = now => {
    const dt = now - lastF; lastF = now;
    if (dt > 150) { nF = 0; avgF = 0; return; } // a pause, a first frame or a one-off stall: start again
    avgF = nF ? avgF * 0.92 + dt * 0.08 : dt; nF++;
    if (nF > 45 && avgF > 34 && pixelRatio() > 0.75) { prK *= 0.8; renderer.setPixelRatio(pixelRatio()); renderer.setSize(W0(), H0()); nF = 0; avgF = 0; }
  };
  const render = () => { if (frame) return; frame = requestAnimationFrame(now => { frame = 0; pace(now); if (scene) { applyCut(); if (built && built.follow) built.follow(camera.position, built.lightsOn !== false); if (built && built.lightPool) built.lightPool(camera.position); renderer.render(scene, camera); soundMix(); } }); };
  controls.addEventListener('change', render);


  // What the camera presets look at, in metres; built from the room's size.
  const views = () => {
    const RW = plan.p.W / 100, PZ = -plan.p.cold / 100, BZ = -plan.D / 100, L = bldgLayout(plan.p.W, plan.D), r = id => L.room(id);
    const hall = r('hall'), th = r('theater'), mu = r('music'), mx = (L.xW + L.xE) / 2, mz = (L.BZ + L.zS) / 2;
    const S = L.site, H0 = S.houses[0], hp = (h, px, py, y) => { const [x, z] = houseWorld(h, px, py); return [x, y, z]; }, nh = houseWorld(H0, HOUSE_W / 2, HOUSE_D);
    return {
      hall: [[hall.x0 + 0.6, 2.1, hall.z0 + 0.6], [L.lounge.tvX, 0.2, hall.z1 - 2.0]],
      theater: [[(th.x0 + th.x1) / 2 + 1.6, 1.85, th.z1 - 0.6], [(th.x0 + th.x1) / 2, 1.2, th.z0]],
      music: [[mu.x1 - 0.5, 1.75, mu.z0 + 0.45], [mu.x0 + 1.0, 0.9, mu.z1 - 1.3]],
      av: [[r('av').x1 - 0.3, 2.2, r('av').z1 - 0.2], [r('av').x0 + 0.4, 0.9, r('av').z0 + 1.1]],
      building: [[mx, 30, mz + 9], [mx, 0, mz + 0.5]],
      outside: [[L.xE + 13, 8.5, L.zS + 13], [mx + 1, 1.5, mz + 1]],
      plot: [[15, 165, 100], [15, 0, 14]],
      glass: [[-1.0, 1.65, 3.0], [RW * 0.42, 1.1, PZ]],
      desk: [[RW / 2, 1.8, 1.9], [RW / 2, 1.0, 4.6]],
      cold: [[RW - 0.95, 1.55, -0.12], [plan.rackX / 100 + 0.8, 1.0, PZ]],
      hot: [[RW - 0.55, 1.6, BZ + 0.2], [plan.rackX / 100 + 1.0, 1.1, PZ - 1.0]],
      above: [[RW / 2, 9.5, BZ / 2 + 1.6], [RW / 2, 0, BZ / 2 - 0.2]],
      // under the field: the building's basement (floor at -3.6), the tunnel north to the north house, the bunker below
      basement: [[2.7, -1.5, -0.6], [L.xW + 2, -3.2, 9]],
      tunnel: [[nh[0], -1.4, L.BZ - BLDG_EXT - 0.6], [nh[0], -1.7, nh[1] + 2]],
      bunker: [[-1.4, -5.1, 3.4], [-10, -6.3, 9.8]],
      // the north house: from the front, then its rooms (floors at -3.1, 0 and 3.22; plans in house.js)
      nhOut: [hp(H0, 2, 21, 3.2), hp(H0, 12, 6, 2)],
      nhLiving: [hp(H0, 0.4, 9.6, 1.7), hp(H0, 6, 0.6, 0.9)],
      nhKitchen: [hp(H0, 19.6, 9.6, 1.7), hp(H0, 13.8, 0.6, 0.9)],
      nhBedroom: [hp(H0, 6.3, 4.7, 4.9), hp(H0, 0.6, 9.6, 3.9)],
      nhBasement: [hp(H0, 13, 9.6, -1.4), hp(H0, 7, 5.9, -2.3)],
      ehOut: [hp(S.houses[1], 10, 24, 4.5), hp(S.houses[1], 10, 5, 2)],
      sehOut: [hp(S.houses[2], 10, 24, 4.5), hp(S.houses[2], 10, 5, 2)],
      // the two solar fields side by side, and the generator and the 215 kWh battery on their pad east of the power room
      solar: [[16, 16, (S.fields[0][1] + S.fields[1][3]) / 2], [-12, 0, (S.fields[0][1] + S.fields[1][3]) / 2]],
      generator: [[L.xE + 9.4, 2.6, L.BZ + 8], [L.xE + 3.4, 1, L.BZ + 2.6]],
    };
  };
  let anim = 0;
  function setView(name, instant) {
    const v = Array.isArray(name) ? name : views()[name]; if (!v) return; // a name, or [[camera], [target]] (tests)
    if (mode === 'walk') walkMode(false);
    if ((name === 'above' || name === 'building') && !cut) { cut = true; ui.onCut(true); }
    if (name === 'outside' && cut) { cut = false; ui.onCut(false); }
    const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new THREE.Vector3(...v[0]), t1 = new THREE.Vector3(...v[1]);
    cancelAnimationFrame(anim);
    if (instant) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); render(); return; }
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start) / 650), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); controls.update(); render();
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  // The ceilings hide the ducts and units; they lift away on request, or when you look from above the false ceiling.
  function applyCut() {
    if (!built) return;
    const show = !cut && camera.position.y < built.FC + 0.05;
    built.ceilings.forEach(m => { m.visible = show; });
    built.slab.forEach(m => { m.visible = !cut && camera.position.y < built.CEIL; });
    built.air.forEach(m => { m.visible = air; });
    (built.roof || []).forEach(m => { m.visible = !cut; });
    const c = camera.position;
    if (built.refl) built.refl.live = c.x > -3.5 && c.x < plan.p.W / 100 + 0.5 && c.z < 0.5 && c.z > -plan.D / 100 - 0.5 && c.y < built.CEIL;
  }

  async function build() {
    plan = readPlan();
    const p = plan.p, cm = v => v / 100;
    const RW = cm(p.W), COLD = cm(p.cold), FC = cm(p.fc), CEIL = cm(p.ceil), D = cm(plan.D), PZ = -COLD, BZ = -D;
    const RX0 = cm(plan.rackX), EXX = RX0 - 2.4 - 0.6, CUT = 2.4, HD = cm(plan.hotDoorX), GD = cm(plan.glassDoorX);
    const zOf = y => (y - plan.D) / 100; // plan depth (cm from the back wall) to z
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(0x15130f);
    // the sky all round: a 360° panorama of sky alone (Poly Haven, CC0); the dark colour until it has loaded
    new THREE.TextureLoader().load('models/sky.jpg', t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; sc.background = t; sc.backgroundIntensity = 0.85; }, undefined, () => {});
    sc.environment = envTex; sc.environmentIntensity = 0.32;
    const keep = { ceilings: [], slab: [], air: [], fronts: [], FC, CEIL, doors: {}, solids: [], RW, BZ, PZ, room: [], frontMats: [], extraSolids: [], info: [] };
    const tex = (canvas, srgb = true) => { const t = new THREE.CanvasTexture(canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
    const mat = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra));
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); sc.add(o); return o; };
    const plane = (w, h, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); sc.add(o); return o; };
    const canvasMat = (w, h, fill, a, n, extra = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, w, h); noise(g, w, h, a, n); const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return [t, g, c]; };

    const powder = mat(0x141518, 0.62, 0.35), satin = mat(0x1b1d21, 0.5, 0.45), alu = mat(0x1d1f22, 0.35, 0.8), galv = mat(0xa9adb2, 0.45, 0.85);
    const [dwT] = canvasMat(512, 512, '#d9d8d3', .025, 20000); dwT.repeat.set(4, 3);
    const drywall = mat(0xffffff, 0.92, 0, { map: dwT, side: THREE.DoubleSide });
    const [ptT] = canvasMat(512, 512, '#4a4f57', .03, 25000); ptT.repeat.set(3, 3);
    const partition = mat(0xffffff, 0.88, 0.02, { map: ptT });
    const ceilingM = mat(0xf1f1ee, 0.9, 0, { side: THREE.DoubleSide });

    // floors: the cold side with a soft reflection, the hot side plain, the house outside in oak
    const refl = new Reflector(new THREE.PlaneGeometry(RW, COLD), { textureWidth: 512, textureHeight: 512, color: 0x5d5e5b });
    refl.rotation.x = -Math.PI / 2; refl.position.set(RW / 2, 0, PZ / 2); sc.add(refl); keep.refl = refl;
    // the reflection redraws the whole site, doubling a frame's cost; outside the server room the floor keeps its last one
    { const draw = refl.onBeforeRender; refl.onBeforeRender = (...a) => { if (refl.live || !refl.seen) { refl.seen = true; draw.apply(refl, a); } }; }
    {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 600; const g = c.getContext('2d');
      g.fillStyle = '#7d7e7a'; g.fillRect(0, 0, 2048, 600); noise(g, 2048, 600, .06, 50000);
      g.fillStyle = 'rgba(30,30,30,.5)'; for (let x = 1.2; x < RW; x += 1.2) g.fillRect(x / RW * 2048, 0, 3, 600);
      const sh = g.createLinearGradient(0, 0, 0, 120); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(0, 0, 2048, 120);
      plane(RW, COLD, mat(0xffffff, 0.6, 0, { map: tex(c), transparent: true, opacity: 0.93 }), RW / 2, 0.002, PZ / 2, -Math.PI / 2);
    }
    plane(RW, D - COLD, mat(0x6d6e6a, 0.85), RW / 2, 0.001, (PZ + BZ) / 2, -Math.PI / 2);
    {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
      for (let y = 0; y < 1024; y += 64) for (let x = -Math.random() * 300; x < 1024; x += 350 + Math.random() * 150) { const l = 120 + Math.random() * 40; g.fillStyle = `rgb(${l + 40},${l + 8},${l - 40})`; g.fillRect(x, y, 500, 63); }
      const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
      plane(RW + 6, 5, mat(0xffffff, 0.5, 0, { map: t }), RW / 2, 0, 2.5, -Math.PI / 2);
      const wallOut = mat(0x8e9c88, 0.95); // the office: muted sage walls
      box(3, CEIL, 0.12, wallOut, -1.5, CEIL / 2, 0.06); // the TV wall, in front of the server room's rack bay; east of the server room, the radio shack's wall comes from room3d-building.js
      // the rest of the room outside: side walls and the far wall, with a skirting board
      // the far wall has a door to the rest of the house, at dL to dR
      const dL = -1.55, dR = -0.65, DH = 2.1, x0w = -3.12, x1w = RW + 3.12;
      box(dL - x0w, CEIL, 0.12, wallOut, (x0w + dL) / 2, CEIL / 2, 5.06); box(x1w - dR, CEIL, 0.12, wallOut, (dR + x1w) / 2, CEIL / 2, 5.06); box(dR - dL, CEIL - DH, 0.12, wallOut, (dL + dR) / 2, (CEIL + DH) / 2, 5.06);
      box(0.12, CEIL, 5, wallOut, -3.06, CEIL / 2, 2.5); box(0.12, CEIL, 5, wallOut, RW + 3.06, CEIL / 2, 2.5);
      const skirt = mat(0xf3f1ec, 0.6);
      box(dL - 0.07 + 3, 0.08, 0.02, skirt, (-3 + dL - 0.07) / 2, 0.04, 4.99); box(RW + 3 - dR - 0.07, 0.08, 0.02, skirt, (dR + 0.07 + RW + 3) / 2, 0.04, 4.99);
      box(0.02, 0.08, 5, skirt, -2.99, 0.04, 2.5); box(0.02, 0.08, 5, skirt, RW + 2.99, 0.04, 2.5);
      // the door: white casing, a white panelled leaf hinged on the left that swings into the office
      [[dL - 0.035, DH / 2 + 0.035, 0.07, DH + 0.07], [dR + 0.035, DH / 2 + 0.035, 0.07, DH + 0.07], [(dL + dR) / 2, DH + 0.035, dR - dL + 0.14, 0.07]].forEach(([x, y, w, h]) => box(w, h, 0.02, skirt, x, y, 4.99));
      { const c = document.createElement('canvas'); c.width = 256; c.height = 600; const g = c.getContext('2d');
        g.fillStyle = '#f1efe9'; g.fillRect(0, 0, 256, 600);
        [[34, 40, 188, 240], [34, 320, 188, 240]].forEach(([x, y, w, h]) => { g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 6; g.strokeRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, w - 10, h - 10); });
        const leafM = mat(0xffffff, 0.55, 0, { map: tex(c) }), edgeM = mat(0xe9e6df, 0.6);
        const od = new THREE.Group(); od.position.set(dL + 0.02, 0, 4.985); sc.add(od);
        od.add(box(0.86, 2.06, 0.04, [edgeM, edgeM, edgeM, edgeM, leafM, leafM], 0.43, 1.03, 0));
        const lever = mat(0xb8bcc2, 0.25, 1);
        [-1, 1].forEach(sd => { od.add(box(0.03, 0.07, 0.012, lever, 0.78, 1.0, sd * 0.026)); od.add(box(0.12, 0.018, 0.018, lever, 0.73, 1.03, sd * 0.042)); });
        keep.doors.office = { obj: od, apply: o => { od.rotation.y = o * Math.PI / 2; }, hinge: [dL + 0.02, 4.985], len: 0.86, top: DH }; }
      // a light panel on the wall left of the door, by its handle (as you face it from the office): it opens the office lights menu
      { const c = document.createElement('canvas'); c.width = 180; c.height = 252; const g = c.getContext('2d');
        g.fillStyle = '#121418'; g.fillRect(0, 0, 180, 252);
        g.fillStyle = '#8d939a'; g.font = '500 17px Ubuntu, sans-serif'; g.textAlign = 'center'; g.fillText('OFFICE', 90, 34);
        const glow = g.createRadialGradient(90, 98, 4, 90, 98, 46); glow.addColorStop(0, 'rgba(255,210,150,.95)'); glow.addColorStop(1, 'rgba(255,190,120,0)');
        g.fillStyle = glow; g.fillRect(30, 40, 120, 120); g.fillStyle = '#ffd9a8'; g.beginPath(); g.arc(90, 96, 19, 0, 7); g.fill();
        g.fillStyle = '#c9ccd1'; g.fillRect(82, 118, 16, 10);
        const rb = g.createLinearGradient(26, 0, 154, 0); ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7ff', '#5856d6', '#ff2d92'].forEach((col, i) => rb.addColorStop(i / 6, col));
        g.fillStyle = rb; g.fillRect(26, 172, 128, 12);
        g.fillStyle = '#c9ccd1'; g.font = '15px Ubuntu, sans-serif'; g.fillText('Lights · LED', 90, 222);
        const scrT = tex(c), scrM = mat(0xffffff, 0.25, 0.05, { map: scrT, emissive: 0xffffff, emissiveMap: scrT, emissiveIntensity: 0.6 });
        const px = dR + 0.33, py = 1.25;
        const frame = box(0.112, 0.152, 0.012, mat(0xf3f1ec, 0.5), px, py, 4.994);
        const scr = plane(0.09, 0.126, scrM, px, py, 4.9875, 0, Math.PI);
        frame.userData.lightPanel = scr.userData.lightPanel = true; keep.lightPanel = [scr, frame]; }
      keep.slab.push(box(RW, CEIL - FC, 0.12, wallOut, RW / 2, (CEIL + FC) / 2, 0.06)); // above the glass
      keep.slab.push(plane(RW + 6, 5, mat(0x7c8087, 0.9, 0, { side: THREE.DoubleSide }), RW / 2, CEIL, 2.5, Math.PI / 2)); // grey, like the ceiling over the cold aisle
    }

    // walls of the room, both sides of the partition
    // side walls: grey like the partition in the cold aisle, plain drywall on the hot side
    const greyM = mat(0xffffff, 0.88, 0.02, { map: ptT.clone() }); greyM.map.repeat.set(2, 3); greyM.map.needsUpdate = true;
    // no wall at x = 0: the room goes on west into the rack bay
    plane(COLD, CEIL, greyM, RW, CEIL / 2, PZ / 2, 0, -Math.PI / 2); plane(D - COLD, CEIL, drywall, RW, CEIL / 2, (PZ + BZ) / 2, 0, -Math.PI / 2);
    plane(RW, CEIL, drywall, RW / 2, CEIL / 2, BZ, 0, 0);
    keep.slab.push(plane(RW, D, mat(0xd8d8d4, 0.95, 0, { side: THREE.DoubleSide }), RW / 2, CEIL, BZ / 2, Math.PI / 2));
    // false ceilings: over the cold side, and over the hot side behind the racks; the rack zone is open to the slab
    const rackZone = 1.2;
    keep.ceilings.push(plane(RW, COLD, mat(0x7c8087, 0.9, 0, { side: THREE.DoubleSide }), RW / 2, FC, PZ / 2, Math.PI / 2)); // grey over the cold aisle, like its walls
    const hotFC = D - COLD - rackZone;
    keep.ceilings.push(plane(RW, hotFC, ceilingM, RW / 2, FC, BZ + hotFC / 2, Math.PI / 2));
    // partition: up to the slab, with the rack opening and the hot-side door
    const pT = 0.1, pz = PZ - pT / 2;
    { const b = Math.max(0, RX0 - 0.8); if (b > 0.005) box(b, CEIL, pT, partition, b / 2, CEIL / 2, pz); } // rack 4 (room3d-building.js) stands in the 80 cm west of rack 1
    box(CUT, CEIL - RH, pT, partition, RX0 + CUT / 2, (CEIL + RH) / 2, pz);
    box(HD - RX0 - CUT, CEIL, pT, partition, (RX0 + CUT + HD) / 2, CEIL / 2, pz);
    box(0.9, CEIL - 2.1, pT, partition, HD + 0.45, (CEIL + 2.1) / 2, pz);
    box(RW - HD - 0.9, CEIL, pT, partition, (HD + 0.9 + RW) / 2, CEIL / 2, pz);
    [[HD + 0.02, 1.05, 0.04, 2.1], [HD + 0.88, 1.05, 0.04, 2.1], [HD + 0.45, 2.08, 0.9, 0.04]].forEach(([x, y, w, h]) => box(w, h, 0.14, alu, x, y, PZ - 0.05));
    // the hot-side door: hinged on the left, it swings into the hot side
    const hdoor = new THREE.Group(); hdoor.position.set(HD + 0.04, 0, PZ - 0.06); sc.add(hdoor);
    hdoor.add(box(0.82, 2.06, 0.04, mat(0x4a4f56, 0.5, 0.4), 0.41, 1.03, 0));
    hdoor.add(box(0.2, 0.5, 0.05, mat(0x05070a, 0.05, 0.6), 0.41, 1.55, 0));
    hdoor.add(box(0.14, 0.025, 0.12, mat(0xb8bcc2, 0.25, 1), 0.7, 1.02, 0));
    keep.doors.hot = { obj: hdoor, apply: o => { hdoor.rotation.y = o * Math.PI / 2; }, hinge: [HD + 0.04, PZ - 0.06], len: 0.82, top: 2.1 };
    {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
      g.fillStyle = '#f2f2ef'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c0392b'; g.fillRect(0, 0, 512, 56); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.fillText('HOT SIDE', 22, 40);
      g.fillStyle = '#222'; g.font = '28px sans-serif'; g.fillText('Close the door behind you', 22, 120); g.fillText('Up to 45 °C', 22, 170);
      hdoor.add(plane(0.3, 0.15, mat(0xffffff, 0.6, 0, { map: tex(c) }), 0.41, 1.9, 0.025));
    }

    // racks: real fronts, perforated backs, a cable tray above them
    let x = RX0;
    for (const [i, r] of plan.racks.entries()) {
      const w = r.w / 1000, d = r.d / 1000, cx = x + w / 2;
      const front = tex(await rackFront(r)), back = tex(rackBack(r));
      const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.5, metalness: 0.25, emissive: 0xffffff, emissiveMap: front, emissiveIntensity: 0.05 });
      keep.frontMats.push(fm);
      const bm = mat(0xffffff, 0.6, 0.3, { map: back });
      const body = box(w, RH, d, [powder, powder, powder, powder, fm, bm], cx, RH / 2, PZ - 0.012 - d / 2);
      body.userData = { rack: r, x0: x, w };
      keep.fronts.push(body);
      const post = w > 0.7 ? 0.018 : 0.03;
      box(post, RH, 0.03, satin, x + post / 2, RH / 2, PZ - 0.005); box(post, RH, 0.03, satin, x + w - post / 2, RH / 2, PZ - 0.005);
      box(w, TOP, 0.03, satin, cx, RH - TOP / 2, PZ - 0.005); box(w, BASE, 0.03, satin, cx, BASE / 2, PZ - 0.005);
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#111'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(`RACK ${i + 1}`, 128, 47);
      plane(0.16, 0.04, mat(0xffffff, 0.6, 0, { map: tex(c) }), cx, RH - TOP / 2, PZ + 0.0105);
      x += w;
    }
    if (RX0 + CUT - x > 0.01) box(RX0 + CUT - x, RH, 0.04, powder, (x + RX0 + CUT) / 2, RH / 2, PZ - 0.02);
    // an addressable LED strip down the left rail of every rack, one LED per U: blue when the device there is fine,
    // orange with a warning, blinking red with a fault, dark where nothing is mounted
    {
      const list = []; let rx = RX0;
      plan.racks.forEach(r => {
        const w = r.w / 1000, lx = rx + (w - MOUNT) / 2 - 0.0085;
        for (let u = 1; u <= 42; u++) list.push({ x: lx, y: RH - (TOP + (42 - u) * U + U / 2), d: r.devices.find(d => u >= d.u && u < d.u + d.h) || null });
        rx += w;
      });
      plan.bay.forEach((r, k) => { // racks 4 to 6 in the bay, west of rack 1: the same strip, one LED per U
        const w = r.w / 1000, lx = RX0 - (k + 1) * w + (w - MOUNT) / 2 - 0.0085;
        for (let u = 1; u <= 42; u++) list.push({ x: lx, y: RH - (TOP + (42 - u) * U + U / 2), d: r.devices.find(d => u >= d.u && u < d.u + d.h) || null });
      });
      const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
      const core = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.006, U * 0.62), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), list.length);
      const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.034, U * 1.05), new THREE.MeshBasicMaterial({ color: 0xffffff, map: glowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), list.length);
      const m4 = new THREE.Matrix4(), black = new THREE.Color(0);
      list.forEach((l, i) => { m4.makeTranslation(l.x, l.y, PZ - 0.0105); core.setMatrixAt(i, m4); m4.makeTranslation(l.x, l.y, PZ - 0.0095); glow.setMatrixAt(i, m4); core.setColorAt(i, black); glow.setColorAt(i, black); });
      sc.add(core, glow);
      keep.leds = { list, core, glow };
    }
    // cable tray at 2.22 m along the rack tops, with a few bundles
    box(CUT, 0.02, 0.3, galv, RX0 + CUT / 2, 2.22, PZ - 0.55);
    [-1, 1].forEach(s => box(CUT, 0.06, 0.008, galv, RX0 + CUT / 2, 2.25, PZ - 0.55 + s * 0.15));
    [[0x2f6fb3, -0.06], [0xe3b21b, 0.02], [0x2e9e57, 0.08]].forEach(([c, dz]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, CUT - 0.1, 12), mat(c, 0.6)); m.rotation.z = Math.PI / 2; m.position.set(RX0 + CUT / 2, 2.26, PZ - 0.55 + dz); sc.add(m);
    });

    // ducted units above the hot false ceiling, supply ducts over the partition to the cold-side diffusers, return grilles
    const unitM = mat(0xeef0f1, 0.5, 0.1), grilleM = mat(0xd0d2d2, 0.6, 0.2);
    const diff = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 4; k++) { const m = 22 + k * 26; g.strokeStyle = '#a9aaa6'; g.lineWidth = 6; g.strokeRect(m, m, 256 - 2 * m, 256 - 2 * m); } g.fillStyle = '#2b2c2e'; g.fillRect(118, 118, 20, 20); return mat(0xffffff, 0.7, 0, { map: tex(c) }); })();
    const gr = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cfd1d1'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#5c5f62'; for (let y = 10; y < 120; y += 12) g.fillRect(10, y, 236, 6); return mat(0xffffff, 0.7, 0, { map: tex(c), side: THREE.DoubleSide }); })();
    const uz0 = FC + 0.05, uh = cm(p.uh), zc = uz0 + uh / 2;
    plan.units.forEach(u => {
      const cx = cm(u.x + u.uw / 2), z0 = zOf(u.y), z1 = zOf(u.y + u.ud), dzS = zOf(plan.P + 55);
      box(cm(u.uw), uh, z1 - z0, unitM, cx, uz0 + uh / 2, (z0 + z1) / 2);
      // supply duct from the unit's front end, over the partition, down to the diffuser
      box(0.3, 0.2, Math.abs(dzS - z1), galv, cx, zc + 0.02, (z1 + dzS) / 2);
      box(0.3, zc - FC, 0.3, galv, cx, (zc + FC) / 2, dzS);
      plane(0.6, 0.6, diff, cx, FC - 0.003, dzS, Math.PI / 2);
      // refrigerant lines out through the back wall
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, Math.abs(z0 - BZ), 8), mat(0xb87333, 0.35, 0.9)); pipe.rotation.x = Math.PI / 2; pipe.position.set(cx + 0.1, zc, (z0 + BZ) / 2); sc.add(pipe);
      // return grille in the hot false ceiling, under the unit's back end
      const gz = zOf(u.grille + 15);
      plane(0.5, 0.3, gr, cx, FC - 0.004, gz, Math.PI / 2);
      // airflow: cold from the diffuser into the rack fronts, hot from the backs up to the grille
      const rx = Math.min(RX0 + CUT - 0.25, Math.max(RX0 + 0.25, cx));
      const coldC = new THREE.CatmullRomCurve3([new THREE.Vector3(cx, FC - 0.05, dzS), new THREE.Vector3((cx * 2 + rx) / 3, 1.7, dzS + 0.05), new THREE.Vector3(rx, 1.15, PZ + 0.35), new THREE.Vector3(rx, 1.05, PZ + 0.05)]);
      const hotC = new THREE.CatmullRomCurve3([new THREE.Vector3(rx, 1.0, PZ - 1.25), new THREE.Vector3(rx, 1.2, PZ - 1.45), new THREE.Vector3((rx + cx * 2) / 3, 1.9, gz + 0.1), new THREE.Vector3(cx, FC - 0.05, gz)]);
      [[coldC, 0x3d8fe0], [hotC, 0xe0553d]].forEach(([curve, col]) => {
        const m = mat(col, 0.4, 0, { emissive: col, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 8), m); sc.add(tube); keep.air.push(tube);
        const end = curve.getPoint(1), dir = curve.getTangent(1);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 16), m); cone.position.copy(end); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); sc.add(cone); keep.air.push(cone);
      });
    });

    // lights: LED panels in the cold ceiling, one in the hot side, a soft fill, warm light in the house
    const lanes = plan.units.map(u => cm(u.x + u.uw / 2));
    const panelM = mat(0xffffff, 0.4, 0, { emissive: 0xf4f7ff, emissiveIntensity: 2.2 });
    // an area light is the dearest kind to draw, so the row of panels shares one, as long as the row and as bright in all
    { const lz = PZ + 0.55, xs = [];
      for (let k = 0; k < lanes.length - 1; k++) {
        const lx = (lanes[k] + lanes[k + 1]) / 2; xs.push(lx);
        keep.ceilings.push(plane(0.6, 0.6, panelM, lx, FC - 0.004, lz, Math.PI / 2));
      }
      if (xs.length) {
        const x0 = Math.min(...xs) - 0.3, x1 = Math.max(...xs) + 0.3, w = x1 - x0;
        const l = new THREE.RectAreaLight(0xf2f5ff, 9 * xs.length * 0.6 / w, w, 0.6); l.position.set((x0 + x1) / 2, FC - 0.01, lz); l.lookAt((x0 + x1) / 2, 0, lz); sc.add(l); keep.room.push(l);
      } }
    const hl = new THREE.RectAreaLight(0xf2f5ff, 14, 1.2, 0.3); hl.position.set(RW / 2, FC - 0.01, BZ + 0.6); hl.lookAt(RW / 2, 0, BZ + 0.6); sc.add(hl); keep.room.push(hl);
    keep.ceilings.push(plane(1.2, 0.3, panelM, RW / 2, FC - 0.004, BZ + 0.6, Math.PI / 2));
    keep.hemi = new THREE.HemisphereLight(0xdfe7ff, 0x3a3530, 0.3); sc.add(keep.hemi);
    const spot = new THREE.SpotLight(0xf4f6ff, 4, 6, 0.9, 0.8); spot.position.set(RX0 + 1.1, FC - 0.05, -0.2); spot.target.position.set(RX0 + 1.1, 1.0, PZ); sc.add(spot, spot.target); keep.room.push(spot);
    keep.room.forEach(l => { l.userData.on = l.intensity; });
    keep.panelM = panelM;
    // hidden status lights: LED coves under the false ceilings and along the floor, plus a soft wash in each zone,
    // coloured by the worst status in the room
    {
      const stripM = new THREE.MeshBasicMaterial({ color: 0x2a8cff, toneMapped: false });
      const strip = (w, d, x, y, z) => box(w, 0.012, d, stripM, x, y, z);
      // the room runs from the bay's west wall (x -3) to RW: the coves, the floor strips and the washes cover all of it
      const XW = -3 + 0.02, LW = RW + 3 - 0.04, XC = (RW - 3) / 2;
      strip(0.012, -PZ - 0.1, XW, FC - 0.035, PZ / 2); strip(0.012, -PZ - 0.1, RW - 0.02, FC - 0.035, PZ / 2);
      strip(LW, 0.012, XC, 0.012, PZ + 0.02);
      strip(LW, 0.012, XC, FC - 0.035, BZ + 0.02); strip(LW, 0.012, XC, 0.012, BZ + 0.02);
      strip(0.012, D - COLD - 0.2, XW, FC - 0.035, (PZ - 0.1 + BZ) / 2); strip(0.012, D - COLD - 0.2, RW - 0.02, FC - 0.035, (PZ - 0.1 + BZ) / 2);
      const wash = [0, 1, 2, 3].map(() => new THREE.PointLight(0x2a8cff, 0, 5, 1.6));
      wash[0].position.set(RW / 2, FC - 0.25, PZ / 2); wash[1].position.set(RW / 2, FC - 0.25, (PZ + BZ) / 2);
      wash[2].position.set(-1.5, FC - 0.25, PZ / 2); wash[3].position.set(-1.5, FC - 0.25, (PZ + BZ) / 2); sc.add(...wash);
      keep.statusLight = { stripM, wash };
    }
    // the office: three warm LED ceiling lights down the middle, and hidden RGB LED strips in a cove round the top of
    // the walls and behind the screens. The light panel by the office door switches them and sets the strips' colour.
    {
      const oz = 2.5, lightM = mat(0xffffff, 0.4, 0, { emissive: 0xffd2a0, emissiveIntensity: 2 }), rimM = mat(0xdcdcd8, 0.45, 0.4);
      // the glow the hidden strips throw: a soft band, added on top of whatever it falls on
      const band = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); return tex(c, false); })();
      const glowM = new THREE.MeshBasicMaterial({ map: band, color: 0x7850ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      keep.office = { lights: [], lightM, stripM: new THREE.MeshBasicMaterial({ color: 0x7850ff, toneMapped: false }), glowM, wash: [] };
      [-2.4, 0, 2.4].forEach(dx => {
        const x = Math.min(RW / 2 + dx, RW - 0.35); // clear of the radio shack's wall in a narrow room
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 40), rimM); rim.position.set(x, CEIL - 0.01, oz); sc.add(rim); keep.slab.push(rim);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), lightM); disc.rotation.x = Math.PI / 2; disc.position.set(x, CEIL - 0.0215, oz); sc.add(disc); keep.slab.push(disc);
        const l = new THREE.PointLight(0xffc68a, 1.4, 9, 1.6); l.position.set(x, CEIL - 0.3, oz); sc.add(l); keep.office.lights.push(l);
      });
      // the cove: the strip sits behind a lip 9 cm off the wall, so you see its glow on the ceiling, not the strip
      const st = keep.office.stripM, sy = CEIL - 0.05, x0 = -3.0, x1 = RW, zf = 5.0, zg = 0.12, lipM = mat(0xf3f1ec, 0.6);
      const cove = (len, horiz, cx, cz, inward) => { // horiz: along x; inward: +1 or -1 towards the room
        const ox = horiz ? 0 : inward, oz = horiz ? inward : 0;
        box(horiz ? len : 0.012, 0.012, horiz ? 0.012 : len, st, cx + ox * 0.035, sy, cz + oz * 0.035);
        box(horiz ? len : 0.02, 0.08, horiz ? 0.02 : len, lipM, cx + ox * 0.1, CEIL - 0.07, cz + oz * 0.1);
        // a band on the ceiling, brightest at the wall: the plane lies face down, its texture's bright edge turned to the wall
        const g = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), keep.office.glowM);
        g.rotation.x = Math.PI / 2; g.rotation.z = horiz ? (inward > 0 ? Math.PI : 0) : (inward > 0 ? Math.PI / 2 : -Math.PI / 2);
        g.position.set(cx + ox * 0.25, CEIL - 0.003, cz + oz * 0.25); sc.add(g); keep.slab.push(g);
      };
      cove(x1 - x0 - 0.2, true, (x0 + x1) / 2, zf, -1); cove(x1 - x0 - 0.2, true, (x0 + x1) / 2, zg, 1);
      cove(zf - zg - 0.2, false, x0, (zf + zg) / 2, 1); cove(zf - zg - 0.2, false, x1, (zf + zg) / 2, -1);
      // and their light on the walls: one wash by each side wall, away from the ceiling lights
      [x0 + 0.5, x1 - 0.5].forEach(x => { const l = new THREE.PointLight(0x7850ff, 0, 6, 1.4); l.position.set(x, CEIL - 0.25, 2.5); sc.add(l); keep.office.wash.push(l); });
    }
    // small things: extinguisher, dome camera, sensor panel
    { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.62, 24), mat(0xb3181c, 0.35, 0.2)); ex.position.set(EXX, 0.33, PZ + 0.25); sc.add(ex); }
    { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x0a0a0a, 0.1, 0.3)); d.rotation.x = Math.PI; d.position.set(RW - 0.25, FC - 0.002, PZ + 0.25); sc.add(d); keep.ceilings.push(d); }
    // a fault panel on the partition left of the racks (as you face them from the cold aisle): it clears every warning
    // and fault, like Clear all in the status menu; its screen shows the room's state
    { const c = document.createElement('canvas'); c.width = 180; c.height = 252;
      const t = tex(c), scrM = mat(0xffffff, 0.25, 0.05, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.75 });
      const fx = RX0 >= 0.45 ? RX0 - 2.4 - 0.3 : Math.min(HD - 0.3, RX0 + CUT + 0.3), fy = 1.35;
      const frame = box(0.112, 0.152, 0.012, mat(0x2a2d32, 0.5, 0.3), fx, fy, PZ + 0.006);
      const scr = plane(0.09, 0.126, scrM, fx, fy, PZ + 0.0125);
      keep.faultPanel = { list: [scr, frame], c, t }; }
    box(0.12, 0.12, 0.02, mat(0xf5f5f2, 0.5), HD + 1.15, 1.45, PZ + 0.01);

    // ---------- the repair desk on the right of the cold aisle, wall to wall: from the partition to the glass ----------
    {
      const dx0 = RW - 0.7, z0 = PZ + 0.002, z1 = -0.035, cx = RW - 0.35, cz = (z0 + z1) / 2, steel = mat(0x2b2e33, 0.45, 0.6);
      box(0.7, 0.035, z1 - z0, mat(0x3a3d42, 0.7, 0.1), cx, 0.9, cz);                                        // top
      box(0.6, 0.004, z1 - z0 - 0.1, mat(0x35617f, 0.85, 0), cx - 0.02, 0.919, cz);                         // ESD mat
      [[dx0 + 0.03, z0 + 0.03], [dx0 + 0.03, z1 - 0.03], [RW - 0.03, z0 + 0.03], [RW - 0.03, z1 - 0.03], [dx0 + 0.03, cz], [RW - 0.03, cz]].forEach(([x, z]) => box(0.035, 0.88, 0.035, steel, x, 0.44, z));
      box(0.66, 0.02, z1 - z0 - 0.06, steel, cx, 0.22, cz);                                                  // shelf
      [[0xd0412c, -0.18], [0x2f6fb3, 0.0], [0xe3b21b, 0.18]].forEach(([c, dz]) => box(0.22, 0.11, 0.15, mat(c, 0.6), cx - 0.12, 0.29, cz + dz)); // parts bins
      // pegboard with tools on the wall above
      { const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d');
        g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, 512, 384); g.fillStyle = '#6b6457'; for (let y = 12; y < 384; y += 24) for (let x = 12; x < 512; x += 24) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
        g.lineCap = 'round';
        [['#c0392b', 60, 70, 60, 250, 12], ['#2c3e50', 120, 60, 120, 230, 8], ['#e67e22', 180, 60, 180, 200, 10], ['#7f8c8d', 250, 80, 330, 200, 9], ['#2980b9', 380, 70, 380, 240, 14], ['#34495e', 440, 60, 440, 260, 6]].forEach(([col, x0, y0, x1, y1, w]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); });
        g.strokeStyle = '#1d1d1d'; g.lineWidth = 7; g.beginPath(); g.arc(260, 300, 40, 0, Math.PI * 2); g.stroke();
        const pt = tex(c); pt.wrapS = THREE.RepeatWrapping; pt.repeat.set(Math.max(1, Math.round((z1 - z0) / 0.7)), 1);
        box(0.015, 0.55, z1 - z0, [mat(0xb9b2a2), mat(0xffffff, 0.8, 0, { map: pt }), mat(0xb9b2a2), mat(0xb9b2a2), mat(0xb9b2a2), mat(0xb9b2a2)], RW - 0.008, 1.35, cz); }
      // a monitor on a wall arm, showing a terminal
      { const c = document.createElement('canvas'); c.width = 512; c.height = 300; const g = c.getContext('2d');
        g.fillStyle = '#0c0f12'; g.fillRect(0, 0, 512, 300); g.font = '15px monospace';
        ['root@bench:~# ipmitool -I lanplus -H 10.30.0.21 sel list', '   1 | Fan 3 | Lower Critical going low', '   2 | PS2 Status | Power Supply AC lost', 'root@bench:~# smartctl -H /dev/sdb', 'SMART overall-health self-assessment: PASSED', 'root@bench:~# memtester 2G 1', '  Stuck Address       : ok', '  Random Value        : ok', 'root@bench:~# _'].forEach((t, i) => { g.fillStyle = /root@/.test(t) ? '#7fd1ff' : (/critical|lost/i.test(t) ? '#ff8f6b' : '#d6dde3'); g.fillText(t, 14, 30 + i * 29); });
        const mz = z1 - 0.5; box(0.04, 0.3, 0.48, mat(0x111214, 0.4, 0.3), RW - 0.22, 1.25, mz); box(0.19, 0.04, 0.04, steel, RW - 0.105, 1.25, mz); box(0.012, 0.12, 0.1, steel, RW - 0.016, 1.25, mz);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.27), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false, color: 0xcfd6dc })); scr.position.set(RW - 0.241, 1.25, mz); scr.rotation.y = -Math.PI / 2; sc.add(scr);
      }
      // a 1U server opened up on the mat, its lid beside it
      box(0.42, 0.044, 0.3, mat(0x24272c, 0.5, 0.5), RW - 0.4, 0.944, z0 + 0.2);
      [0, 1, 2, 3].forEach(k => box(0.008, 0.03, 0.12, mat(0x1e7a3a, 0.5), RW - 0.52 + k * 0.02, 0.975, z0 + 0.22));
      [0, 1, 2].forEach(k => box(0.035, 0.035, 0.035, mat(0x0d0d0e, 0.6), RW - 0.55 + k * 0.05, 0.98, z0 + 0.09));
      box(0.42, 0.006, 0.28, mat(0x2b2e33, 0.4, 0.6), RW - 0.4, 0.926, z1 - 0.12);
      // a lamp and a stool
      { const lamp = mat(0x1b1c1f, 0.4, 0.5); box(0.1, 0.015, 0.1, lamp, RW - 0.1, 0.925, z1 - 0.06); box(0.015, 0.4, 0.015, lamp, RW - 0.1, 1.12, z1 - 0.06); box(0.2, 0.015, 0.015, lamp, RW - 0.19, 1.32, z1 - 0.06);
        box(0.08, 0.04, 0.08, mat(0xfff4d6, 0.3, 0, { emissive: 0xfff1c9, emissiveIntensity: 1.4 }), RW - 0.29, 1.3, z1 - 0.06); }
      { const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), mat(0x222428, 0.7)); seat.position.set(RW - 0.95, 0.62, cz); sc.add(seat);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 12), steel); pole.position.set(RW - 0.95, 0.31, cz); sc.add(pole);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), steel); base.position.set(RW - 0.95, 0.02, cz); sc.add(base); }
      keep.extraSolids = [{ box: true, x0: dx0, x1: RW, z0, z1, y0: 0, y1: 1.0, exits: ['x0'] }, { box: true, x0: RW - 1.15, x1: RW - 0.75, z0: cz - 0.2, z1: cz + 0.2, y0: 0, y1: 0.65 }];
    }

    // ---------- the datacenter's distribution board, on the right wall of the hot side ----------
    {
      const zc = (PZ - 0.1 + BZ) / 2, ai = typeof AI_ON !== 'undefined' && !!AI_ON, nAC = plan.units.length;
      const c = document.createElement('canvas'); c.width = 600; c.height = 1000; const g = c.getContext('2d');
      g.fillStyle = '#d9dad6'; g.fillRect(0, 0, 600, 1000);                       // RAL 7035 enclosure
      g.fillStyle = '#c7c8c4'; g.fillRect(14, 14, 572, 972);
      g.fillStyle = '#9ea3a6'; g.fillRect(40, 70, 520, 800);                       // the window in the door
      g.fillStyle = '#2b2e31'; g.fillRect(48, 78, 504, 784);
      const rows = [
        [['MAIN', 4, '#c0392b', 'Main switch 4P 100 A'], ['SPD', 4, '#2e8b57', 'Surge T1+T2'], ['kWh', 4, '#1b1d20', 'Energy meter']],
        [['RCD', 4, '#ecebe7', 'RCD 4P 63 A 300 mA'], ...(['R1 PDU A', 'R1 PDU B', 'R2 PDU C', 'R2 PDU D'].map(l => [l, 1, '#ecebe7', l + ' 32 A']))],
        ai ? [['PDU E', 3, '#ecebe7', 'PDU E 3P 63 A'], ['PDU F', 3, '#ecebe7', 'PDU F 3P 63 A'], ['UPS C', 1, '#ecebe7', 'R3 UPS C 16 A'], ['UPS D', 1, '#ecebe7', 'R3 UPS D 16 A'], ['RCD', 2, '#ecebe7', 'RCD 30 mA']]
           : [['UPS A', 1, '#ecebe7', 'UPS A in'], ['UPS B', 1, '#ecebe7', 'UPS B in'], ['UPS C', 1, '#ecebe7', 'R3 UPS C 16 A'], ['UPS D', 1, '#ecebe7', 'R3 UPS D 16 A'], ['RCD', 2, '#ecebe7', 'RCD 30 mA'], ['', 4, '#3a3d41', 'spare']],
        [...Array.from({ length: Math.min(nAC, 6) }, (_, k) => ['AC ' + (k + 1), 1, '#ecebe7', 'Ducted unit ' + (k + 1)]), ['Lights', 1, '#ecebe7', 'Lights'], ['Sockets', 1, '#ecebe7', 'Sockets'], ['Fire', 1, '#ecebe7', 'Fire panel'], ['', Math.max(1, 9 - Math.min(nAC, 6)), '#3a3d41', 'spare']],
      ];
      const MOD = 36;
      rows.forEach((row, ri) => {
        const y = 110 + ri * 190;
        g.fillStyle = '#8a8f93'; g.fillRect(56, y + 30, 488, 26);                  // DIN rail
        let x = 62;
        row.forEach(([lab, w, col]) => {
          const ww = w * MOD - 2;
          g.fillStyle = col; g.fillRect(x, y, ww, 120);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + ww - 2, y, 2, 120);
          if (lab === 'MAIN') { g.fillStyle = '#f1c40f'; g.fillRect(x + 6, y + 6, ww - 12, 108); g.fillStyle = '#c0392b'; g.fillRect(x + ww / 2 - 16, y + 30, 32, 60); }
          else if (lab === 'SPD') { for (let k = 0; k < w; k++) { g.fillStyle = '#7bd389'; g.fillRect(x + k * MOD + 8, y + 18, 18, 14); } }
          else if (lab === 'kWh') { g.fillStyle = '#9fd3a4'; g.fillRect(x + 12, y + 20, ww - 24, 34); g.fillStyle = '#1c2b1f'; g.font = 'bold 20px monospace'; g.fillText(ai ? '048213.6' : '011874.2', x + 16, y + 44); g.fillStyle = '#e74c3c'; g.beginPath(); g.arc(x + 20, y + 80, 4, 0, 7); g.fill(); }
          else if (col !== '#3a3d41') {
            for (let k = 0; k < w; k++) { g.fillStyle = '#1c1d1f'; g.fillRect(x + k * MOD + 9, y + 42, 16, 34); g.fillStyle = '#3b3e42'; g.fillRect(x + k * MOD + 9, y + 42, 16, 14); }
            if (lab === 'RCD') { g.fillStyle = '#f39c12'; g.fillRect(x + ww - 20, y + 86, 12, 12); g.fillStyle = '#333'; g.font = 'bold 10px sans-serif'; g.fillText('T', x + ww - 17, y + 96); }
          }
          if (lab) { g.fillStyle = '#f5f5ef'; g.fillRect(x, y + 126, ww, 20); g.fillStyle = '#111'; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText(lab, x + ww / 2, y + 140, ww - 2); g.textAlign = 'left'; }
          x += w * MOD;
        });
      });
      g.fillStyle = '#5f6468'; g.fillRect(548, 420, 14, 120);                      // door handle and lock
      g.fillStyle = '#1b1c1e'; g.font = 'bold 26px sans-serif'; g.fillText('DB-DC', 40, 52); g.font = '17px sans-serif'; g.fillText('Datacenter distribution board · 400/230 V TN-S', 140, 50);
      g.fillStyle = '#f1c40f'; g.beginPath(); g.moveTo(300, 885); g.lineTo(345, 960); g.lineTo(255, 960); g.closePath(); g.fill();
      g.strokeStyle = '#111'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(305, 900); g.lineTo(290, 932); g.lineTo(304, 932); g.lineTo(294, 952); g.lineTo(316, 922); g.lineTo(302, 922); g.lineTo(312, 900); g.closePath(); g.fill();
      const encl = mat(0xd9dad6, 0.6, 0.15), face = mat(0xffffff, 0.55, 0.05, { map: tex(c) });
      box(0.16, 1.0, 0.6, [encl, face, encl, encl, encl, encl], RW - 0.08, 1.35, zc);
      // the cable trunking down to the floor
      box(0.08, 0.85, 0.12, encl, RW - 0.04, 0.425, zc);
      keep.extraSolids.push({ box: true, x0: RW - 0.17, x1: RW, z0: zc - 0.3, z1: zc + 0.3, y0: 0, y1: 1.85, exits: ['x0'] });
      // a portrait 27" monitor right of the board (as you face it): what the electricity costs, the solar and the battery
      { const MW = 0.336, MH = 0.597, mz = zc + 0.3 + 0.12 + MW / 2, my = 1.5;
        const c = document.createElement('canvas'); c.width = 720; c.height = 1280; keep.energyMon = { c, t: tex(c) };
        box(0.03, MH + 0.018, MW + 0.018, mat(0x0b0b0c, 0.3, 0.4), RW - 0.035, my, mz);
        box(0.02, 0.1, 0.1, mat(0x2a2b2e, 0.5, 0.5), RW - 0.01, my, mz);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({ map: keep.energyMon.t, toneMapped: false, color: 0xe2e6ea }));
        m.position.set(RW - 0.0515, my, mz); m.rotation.y = -Math.PI / 2; sc.add(m);
        keep.info.push({ list: [m], text: 'Energy monitor', sub: 'Electricity costs, solar and battery' }); }
      // the two OTE fibre lines left of the board: the fibre outlet where the line comes in from the street, the OTE box
      // under it and the HT813 phone gateway under that. The fibre comes down from the ceiling in a conduit; the network
      // cable goes up to the tray and on to switch B
      { const white = mat(0xf1f1ee, 0.5), grey = mat(0x9a9d9f, 0.6), yellow = mat(0xf2c200, 0.5), blueC = mat(0x2a6fdb, 0.5), black = mat(0x1d1f22, 0.4);
        const led = col => new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
        const rod = (r, y0, y1, m, x, z) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 10), m); k.position.set(x, (y0 + y1) / 2, z); sc.add(k); return k; };
        [1, 2].forEach(n => {
          const z = zc - 0.3 - 0.1 - 0.13 - (n - 1) * 0.33;
          const fc = document.createElement('canvas'); fc.width = 256; fc.height = 200; const g = fc.getContext('2d');
          g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, 256, 200); g.fillStyle = '#e4e4e0'; g.fillRect(0, 150, 256, 50);
          g.fillStyle = '#2d3a4a'; g.font = '500 30px Ubuntu, sans-serif'; g.fillText('OTE', 20, 48); g.fillStyle = '#6b7178'; g.font = '20px Ubuntu, sans-serif'; g.fillText(`Fibre line ${n}`, 20, 80);
          ['PWR', 'PON', 'LOS', 'WAN', 'LAN'].forEach((l, k) => { g.fillStyle = '#6b7178'; g.font = '13px Ubuntu, sans-serif'; g.fillText(l, 20 + k * 46, 186); });
          const faceM = mat(0xffffff, 0.5, 0, { map: tex(fc) });
          const ote = box(0.045, 0.17, 0.22, [white, faceM, white, white, white, white], RW - 0.0275, 1.33, z);
          [0x37d67a, 0x37d67a, 0x222222, 0x37d67a, 0x37d67a].forEach((col, k) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.006, 0.01), led(col)); l.position.set(RW - 0.0505, 1.33 - 0.085 + 0.04, z - 0.11 + 0.03 + k * 0.0395); sc.add(l); });
          const outlet = box(0.035, 0.12, 0.09, white, RW - 0.0175, 1.66, z);
          box(0.012, 0.014, 0.012, mat(0x1aa34a, 0.4), RW - 0.04, 1.62, z);                       // the green SC/APC connector
          rod(0.004, 1.42, 1.615, yellow, RW - 0.04, z);                                           // the yellow patch fibre
          rod(0.012, 1.72, FC, grey, RW - 0.02, z);                                                // the conduit down from the ceiling
          const ht = box(0.035, 0.03, 0.13, black, RW - 0.0175, 1.15, z);
          { const l = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.005, 0.008), led(0x37d67a)); l.position.set(RW - 0.0355, 1.15, z - 0.04); sc.add(l); }
          rod(0.0035, 1.415, FC, blueC, RW - 0.03, z + 0.08);                                      // network cable up to the tray
          keep.info.push({ list: [ote], text: `OTE box ${n} · fibre line ${n}`, sub: `3 Gbps down, 1.5 Gbps up · WAN ${n} to switch B, VLAN 90${n}` });
          keep.info.push({ list: [outlet], text: `OTE fibre outlet ${n}`, sub: 'Single-mode fibre in from the street' });
          keep.info.push({ list: [ht], text: `Grandstream HT813 · line ${n}`, sub: 'FXO port on the OTE box’s phone line, a SIP trunk; 112 still rings on a power cut' });
        });
      }
    }

    // ---------- a 32" monitor in each aisle: on the cold aisle's left wall, and on the hot side's back wall ----------
    // the cold one shows the inlet temperatures and every rack's units in their LED colours; the hot one the exhaust and the power
    {
      const bez = mat(0x0b0b0c, 0.3, 0.4), arm = mat(0x2a2b2e, 0.5, 0.5), SWm = 0.708, SHm = 0.398;
      const screenOf = () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; return { c, t: tex(c) }; };
      const face = (b, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(SWm, SHm), new THREE.MeshBasicMaterial({ map: b.t, toneMapped: false, color: 0xe2e6ea })); m.position.set(x, y, z); m.rotation.y = ry; sc.add(m); };
      // both on the sage wall's inside face by the glass door, the first for racks 1 to 3, the second for racks 4 to 6
      const wallMon = (b, x) => { const y = 1.72; box(SWm + 0.018, SHm + 0.018, 0.03, bez, x, y, -0.05); box(0.12, 0.12, 0.035, arm, x, y, -0.018); face(b, x, y, -0.0655, Math.PI); };
      keep.coldMon = screenOf(); wallMon(keep.coldMon, -0.5);
      keep.bayMon = screenOf(); wallMon(keep.bayMon, -1.5);
      keep.hotMon = screenOf(); { const x = RX0 + 1.2, y = 1.7; box(SWm + 0.018, SHm + 0.018, 0.03, bez, x, y, BZ + 0.05); box(0.12, 0.12, 0.035, arm, x, y, BZ + 0.018); face(keep.hotMon, x, y, BZ + 0.0655, 0); }
    }

    // ---------- the TV wall outside the glass, left of the glass door: four 55" TVs in a 2 × 2 grid ----------
    // as you face it: the datacenter overview top left, the SIEM top right, the production cluster bottom left and the
    // CCTV bottom right, its four camera feeds rendered from the scene once a second
    {
      const cx = -1.45, cy = 1.55, dx = 0.625, dy = 0.3625, bezel = mat(0x0b0b0c, 0.3, 0.4), mount = mat(0x2a2b2e, 0.5, 0.5);
      const board = () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; return { c, t: tex(c) }; };
      const tv = (x, y, b) => {
        box(1.232, 0.705, 0.035, bezel, x, y, 0.165); box(0.3, 0.2, 0.03, mount, x, y, 0.135);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.675), new THREE.MeshBasicMaterial({ map: b.t, toneMapped: false, color: 0xe2e6ea }));
        m.position.set(x, y, 0.185); sc.add(m); return { x, y };
      };
      keep.dash = board(); tv(cx - dx, cy + dy, keep.dash);
      keep.siem = board(); tv(cx + dx, cy + dy, keep.siem);
      keep.k8s = board(); tv(cx - dx, cy - dy, keep.k8s);
      keep.cctv = board(); const at = tv(cx + dx, cy - dy, keep.cctv);
      // the cameras: domes in the ceilings, a bullet camera on the hot side's back wall
      const domeM = mat(0x0a0a0a, 0.1, 0.3);
      const dome = (x, y, z) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM); d.rotation.x = Math.PI; d.position.set(x, y, z); sc.add(d); return d; };
      const cams = [
        [[0.3, FC - 0.075, -0.15], [RX0 + 1.1, 0.85, PZ - 0.1]],                   // the cold aisle, from the corner by the glass door
        [[RW - 0.25, 2.4, BZ + 0.14], [RX0 + 1.0, 0.85, PZ - 0.35]],               // the hot side, from its back wall
        [[RW - 0.25, CEIL - 0.075, 0.32], [RW / 2, 0.7, 4.3]],                      // the office and your desk
        [[-2.8, CEIL - 0.075, 4.72], [GD + 0.45, 1.0, 0]],                         // the glass door, from the far corner
      ];
      keep.ceilings.push(dome(0.3, FC - 0.002, -0.15)); keep.slab.push(dome(RW - 0.25, CEIL - 0.002, 0.32), dome(-2.8, CEIL - 0.002, 4.72));
      { const bc = box(0.07, 0.07, 0.16, domeM, RW - 0.25, 2.42, BZ + 0.1); bc.lookAt(RX0 + 1.0, 0.85, PZ - 0.35); }
      const FW = 512, FH = Math.round(512 * CCTV_FEEDS[0].h / CCTV_FEEDS[0].w);
      const names = ['Cold aisle', 'Hot aisle', 'Office', 'Glass door'];
      keep.cctvCams = cams.map(([pos, look], i) => [names[i], pos, look]).concat(propertyCams(plan)).map(([name, pos, look]) => {
        const cam = new THREE.PerspectiveCamera(74, FW / FH, 0.05, 120); cam.position.set(...pos); cam.lookAt(...look); cam.updateMatrixWorld(); cam.name = name; return cam;
      });
      keep.cctvFeeds = cams.map((_, i) => {
        const f = CCTV_FEEDS[i], rt = new THREE.WebGLRenderTarget(FW, FH, { type: THREE.HalfFloatType });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(f.w / 1280 * 1.2, f.h / 720 * 0.675), new THREE.MeshBasicMaterial({ map: rt.texture, color: 0xd4dad6 }));
        m.position.set(at.x + ((f.x + f.w / 2) / 1280 - 0.5) * 1.2, at.y + (0.5 - (f.y + f.h / 2) / 720) * 0.675, 0.1858); sc.add(m);
        return { rt, mesh: m };
      });
      keep.extraSolids.push({ box: true, x0: -2.72, x1: -0.18, z0: 0.12, z1: 0.2, y0: 0.82, y1: 2.28, exits: ['z1'] });
    }

    // ---------- your desk against the far wall outside the glass: the server room at your back ----------
    {
      const xc = Math.min(RW / 2, RW - 2.75), z1 = 5.0, z0 = z1 - 0.8, top = 0.75, steel = mat(0x1d1e21, 0.4, 0.7), soft = mat(0x161719, 0.8, 0.1);
      // the top: 200 × 80 cm solid oak, 5 cm thick, on a sit-stand frame
      { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
        g.fillStyle = '#b4874f'; g.fillRect(0, 0, 1024, 512);
        for (let y = 0; y < 512; y += 2) { g.fillStyle = `rgba(${90 + Math.random() * 40},${55 + Math.random() * 25},${25 + Math.random() * 15},${0.08 + Math.random() * 0.12})`; g.fillRect(0, y + Math.sin(y / 9) * 2, 1024, 1 + Math.random() * 2); }
        for (let k = 0; k < 7; k++) { const cx0 = Math.random() * 1024, cy0 = Math.random() * 512; g.strokeStyle = 'rgba(80,48,20,.18)'; for (let r = 6; r < 60; r += 6) { g.beginPath(); g.ellipse(cx0, cy0, r * 4, r, 0, 0, 7); g.stroke(); } }
        const oak = mat(0xffffff, 0.55, 0, { map: tex(c) }), edge = mat(0xa87a45, 0.6);
        box(2.0, 0.05, 0.8, [edge, edge, oak, edge, edge, edge], xc, top - 0.025, (z0 + z1) / 2); }
      [-0.85, 0.85].forEach(dx => { box(0.07, top - 0.05, 0.07, steel, xc + dx, (top - 0.05) / 2, (z0 + z1) / 2); box(0.08, 0.035, 0.7, steel, xc + dx, 0.0175, (z0 + z1) / 2); box(0.06, 0.03, 0.62, steel, xc + dx, top - 0.065, (z0 + z1) / 2); });
      box(1.62, 0.05, 0.05, steel, xc, top - 0.08, (z0 + z1) / 2);
      box(0.06, 0.035, 0.035, mat(0x2a2b2e, 0.5), xc + 0.78, top - 0.07, z0 + 0.03);                  // the height switch

      // three flat 55-inch 4K screens on the wall: the middle one flat on the wall, the outer two on arms, angled in
      const SW = 1.21, SH = 0.69, ang = 30 * Math.PI / 180, scrY = top + 0.03 + SH / 2; // their bottom edges just clear the desk
      const screenCanvas = draw => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; draw(c.getContext('2d'), 1280, 720); return tex(c); };
      const code = screenCanvas((g, W, H) => {
        g.fillStyle = '#1a1b26'; g.fillRect(0, 0, W, H); g.fillStyle = '#16161e'; g.fillRect(0, 0, 230, H); g.fillStyle = '#24283b'; g.fillRect(0, 0, W, 30);
        g.font = '15px monospace'; g.fillStyle = '#a9b1d6'; ['homelab/', '  ansible/', '  clusters/', '    prod/', '    test/', '  docs/', '  site/', '    pitch.js', '    room3d.js', '  tools/'].forEach((t, i) => g.fillText(t, 14, 58 + i * 24));
        g.fillStyle = '#7aa2f7'; g.fillText('room3d-scene.js', 250, 20);
        const L = [['#565f89', '// Walk with W, A, S, D; walls, racks and closed doors stop you.'], ['#bb9af7', 'function resolve(p, r, y0, y1, walking) {'], ['#c0caf5', '  const list = built.solids.concat(doorSolids());'], ['#bb9af7', '  for (let it = 0; it < 4; it++) {'], ['#c0caf5', '    for (const s of list) {'], ['#e0af68', '      if (y1 < s.y0 || y0 > s.y1) continue;'], ['#c0caf5', '      const d = Math.hypot(ex, ez), need = r + t;'], ['#9ece6a', "      // push the walker out along the wall's normal"], ['#c0caf5', '      if (d < need) { p.x = cx + ex / d * need; }'], ['#c0caf5', '    }'], ['#c0caf5', '  }'], ['#c0caf5', '}'], ['#565f89', ''], ['#bb9af7', 'export async function mount(host, ui) {'], ['#c0caf5', '  const renderer = new THREE.WebGLRenderer({ antialias: true });']];
        L.forEach(([c, t], i) => { g.fillStyle = '#3b4261'; g.fillText(String(i + 1).padStart(3), 250, 64 + i * 26); g.fillStyle = c; g.fillText(t, 300, 64 + i * 26); });
        g.fillStyle = '#7aa2f7'; g.fillRect(0, H - 26, W, 26); g.fillStyle = '#1a1b26'; g.fillText(' NORMAL  main  room3d-scene.js                                  utf-8  js  12:42', 6, H - 8);
      });
      const pods = screenCanvas((g, W, H) => {
        g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H); g.font = '15px monospace';
        g.fillStyle = '#e3b341'; g.fillText('Context: prod-talos   Cluster: prod   K8s Rev: v1.35          <0> all  <1> default  <2> kube-system', 14, 24);
        g.fillStyle = '#58a6ff'; g.fillText('┌──────────────────────────────── Pods(all)[48] ────────────────────────────────┐', 14, 60);
        g.fillStyle = '#e6edf3'; g.fillText(' NAMESPACE        NAME                                  READY  STATUS    NODE', 14, 88);
        [['authentik', 'authentik-server-7c9f5d', 'Running'], ['monitoring', 'grafana-6d4b8c7f9-x2kq', 'Running'], ['monitoring', 'prometheus-k8s-0', 'Running'], ['matrix', 'synapse-0', 'Running'], ['media', 'jellyfin-5f6b9d-p8z', 'Running'], ['ceph-csi', 'csi-rbdplugin-4hk2m', 'Running'], ['argocd', 'argocd-repo-server-0', 'Running'], ['home', 'home-assistant-0', 'Running'], ['gitea', 'gitea-0', 'Running'], ['wazuh', 'wazuh-manager-0', 'Running'], ['nextcloud', 'opencloud-7d8f9-2kz', 'Running'], ['ai', 'vllm-qwen-0', 'Pending'], ['dns', 'coredns-5d78c9869d-l9', 'Running'], ['backup', 'velero-6f7c8b-q1', 'Running']]
          .forEach(([ns, n, st], i) => { g.fillStyle = st === 'Running' ? '#7ee787' : '#e3b341'; g.fillText(` ${ns.padEnd(16)} ${n.padEnd(37)} 1/1    ${st.padEnd(9)} talos-w${(i % 5) + 1}`, 14, 116 + i * 26); });
        g.fillStyle = '#58a6ff'; g.fillText('└────────────────────────────────────────────────────────────────────────────────┘', 14, 116 + 14 * 26);
      });
      const shell = mat(0x1b1c1f, 0.5, 0.3), bezel = mat(0x0c0c0d, 0.4, 0.2);
      const screen = (x, z, ry, map) => {
        const grp = new THREE.Group(); grp.position.set(x, scrY, z); grp.rotation.y = ry; sc.add(grp);
        grp.add(new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xd6dade })));
        const body = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.024, SH + 0.034, 0.045), [shell, shell, shell, shell, bezel, shell]); body.position.set(0, -0.005, -0.0235); grp.add(body);
        return grp;
      };
      // the user faces +z; the middle screen faces back towards the chair
      const zc = z1 - 0.07, half = SW / 2 + 0.02, dirx = Math.cos(ang), dirz = Math.sin(ang);
      screen(xc, zc, Math.PI, keep.dash.t);
      screen(xc + half + dirx * SW / 2, zc - dirz * SW / 2, Math.PI + ang, code);
      screen(xc - half - dirx * SW / 2, zc - dirz * SW / 2, Math.PI - ang, pods);
      // a hidden LED strip on the wall behind the screens, lighting the wall round them (an office strip)
      box(2.9, 0.012, 0.012, keep.office.stripM, xc, scrY + 0.12, z1 - 0.03);
      { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
        g.translate(128, 64); g.scale(1, 0.5); // an ellipse that fades out before every edge
        const gr = g.createRadialGradient(0, 0, 4, 0, 0, 126); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(-128, -128, 256, 256);
        const wm = keep.office.glowM.clone(); wm.map = tex(c, false); keep.office.wallGlowM = wm;
        plane(3.6, 1.6, wm, xc, scrY + 0.05, z1 - 0.004, 0, Math.PI); }
      { const l = new THREE.PointLight(0x7850ff, 0, 2.6, 1.6); l.position.set(xc, scrY + 0.1, z1 - 0.12); sc.add(l); keep.office.wash.push(l); }
      // mounts: a flat plate for the middle one, articulating arms for the outer two
      box(0.42, 0.3, 0.02, steel, xc, scrY, z1 - 0.01);
      const rod = (ax, az, bx, bz, y) => { const L = Math.hypot(bx - ax, bz - az), r = box(0.045, 0.045, L, steel, (ax + bx) / 2, y, (az + bz) / 2); r.rotation.y = Math.atan2(bx - ax, bz - az); };
      [1, -1].forEach(sgn => {
        const mx = xc + sgn * (half + dirx * SW / 2) + sgn * dirz * 0.06, mzz = zc - dirz * SW / 2 + dirx * 0.06, wx = xc + sgn * (half + 0.35);
        box(0.1, 0.22, 0.02, steel, wx, scrY, z1 - 0.01);
        const ex = (wx + mx) / 2 + sgn * 0.08, ez = z1 - 0.2;
        rod(wx, z1 - 0.02, ex, ez, scrY + 0.05); rod(ex, ez, mx, mzz, scrY + 0.05);
        keep.extraSolids.push({ ax: xc + sgn * half, az: zc, bx: xc + sgn * (half + dirx * SW), bz: zc - dirz * SW, t: 0.05, y0: scrY - SH / 2 - 0.02, y1: scrY + SH / 2 });
      });

      // the tower under the right of the desk: the "Computer Case" model (Astrien, CC BY-NC 4.0), 47 cm tall, its front
      // towards the chair; a drawn Thelio Major (44 × 25 × 38 cm, red wooden strip) if the model will not load
      if (!(await placeModel(sc, 'pc-case', 0.47, Math.PI, xc - 0.55, (z0 + z1) / 2))) {
          const c = document.createElement('canvas'); c.width = 254; c.height = 440; const g = c.getContext('2d');
          g.fillStyle = '#2a2c30'; g.fillRect(0, 0, 254, 440); g.fillStyle = '#232528'; for (let y = 8; y < 440; y += 10) g.fillRect(0, y, 254, 3);
          const w = g.createLinearGradient(0, 0, 60, 0); w.addColorStop(0, '#7a2318'); w.addColorStop(0.5, '#a3392a'); w.addColorStop(1, '#6e1d14');
          g.fillStyle = w; g.fillRect(176, 0, 58, 440);
          for (let y = 0; y < 440; y += 3) { g.fillStyle = `rgba(40,8,4,${0.08 + Math.random() * 0.14})`; g.fillRect(176 + Math.sin(y / 17) * 3, y, 58, 1 + Math.random() * 1.5); }
          g.fillStyle = '#111214'; g.fillRect(24, 22, 40, 12); g.fillRect(24, 40, 14, 10); g.fillRect(44, 40, 20, 10);
          g.fillStyle = '#c8ccd2'; g.beginPath(); g.arc(120, 28, 9, 0, 7); g.fill(); g.fillStyle = '#5fb3ff'; g.beginPath(); g.arc(120, 28, 4, 0, 7); g.fill();
          const tw = 0.254, th = 0.44, td = 0.384, tx = xc - 0.55, tz = z0 + 0.42;
          const caseM = mat(0x2a2c30, 0.4, 0.75), front = mat(0xffffff, 0.45, 0.4, { map: tex(c) });
          box(tw, th, td, [caseM, caseM, caseM, caseM, caseM, front], tx, th / 2 + 0.01, tz);
          [-1, 1].forEach(s => box(0.03, 0.01, td - 0.04, soft, tx + s * (tw / 2 - 0.03), 0.005, tz));
      }

      // keyboard and mouse: the "Keyboard" model (Maxime66410, CC BY 4.0), 44 cm long, and the "Logitech MX Master 2S"
      // model (danish_blends, CC BY-NC 4.0) standing in for an MX Master 4, 12.9 cm long; drawn ones if they will not load
      if (!(await placeModel(sc, 'keyboard', 0.44, Math.PI / 2, xc + 0.05, z0 + 0.18, 0, 'x', top))) {
        { const c = document.createElement('canvas'); c.width = 892; c.height = 274; const g = c.getContext('2d');
          g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 892, 274);
          const key = (x, y, w, col) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 2, y + 3, w, 32); g.fillStyle = col || '#e9e6df'; g.fillRect(x, y, w, 32); };
          for (let k = 0; k < 13; k++) key(14 + k * 40 + (k > 0 ? 16 : 0) + Math.floor((k - 1) / 4) * 8, 14, 34, k === 0 ? '#d6542c' : '#9a9da3');
          [[0, 14, 40], [1, 20, 40], [2, 26, 40], [3, 34, 40]].forEach(([r, off]) => { for (let k = 0; k < 12; k++) key(off + k * 40, 66 + r * 40, 34); });
          key(14, 66, 54, '#9a9da3'); key(14, 106, 64, '#9a9da3'); key(14, 146, 72, '#9a9da3'); key(14, 186, 92, '#9a9da3'); key(14, 226, 52, '#9a9da3'); key(150, 226, 250);
          key(500, 186, 70, '#d6542c'); for (let k = 0; k < 3; k++) for (let r = 0; r < 2; r++) key(620 + k * 40, 66 + r * 40, 34, '#9a9da3');
          key(660, 186, 34, '#9a9da3'); for (let k = 0; k < 3; k++) key(620 + k * 40, 226, 34, '#9a9da3');
          for (let k = 0; k < 4; k++) for (let r = 0; r < 5; r++) key(760 + k * 30, 66 + r * 40, 26, '#9a9da3');
          g.fillStyle = '#16171a'; g.beginPath(); g.arc(850, 30, 15, 0, 7); g.fill();
          box(0.446, 0.03, 0.137, [mat(0x2b2d31, 0.5, 0.6), mat(0x2b2d31, 0.5, 0.6), mat(0xffffff, 0.6, 0.1, { map: tex(c) }), mat(0x2b2d31), mat(0x2b2d31, 0.5, 0.6), mat(0x2b2d31, 0.5, 0.6)], xc + 0.05, top + 0.015, z0 + 0.18).rotation.y = Math.PI; }
      }
      if (!(await placeModel(sc, 'mouse', 0.129, Math.PI / 2, xc - 0.36, z0 + 0.2, -0.12, 'z', top))) {
        box(0.13, 0.035, 0.11, mat(0x2c2e33, 0.4, 0.5), xc - 0.36, top + 0.0175, z0 + 0.18);
        { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0275, 32, 16), mat(0xb3121b, 0.18, 0.1)); ball.position.set(xc - 0.36, top + 0.045, z0 + 0.18); sc.add(ball); }
      }
      // speakers
      { const c = document.createElement('canvas'); c.width = 200; c.height = 305; const g = c.getContext('2d');
        g.fillStyle = '#202124'; g.fillRect(0, 0, 200, 305);
        const cx0 = 100, cy0 = 150; [[86, '#2f3034'], [80, '#3b3d42'], [62, '#55575d'], [44, '#2a2b2e'], [20, '#9fa3aa'], [10, '#d9dce0']].forEach(([r, col]) => { g.fillStyle = col; g.beginPath(); g.arc(cx0, cy0, r, 0, 7); g.fill(); });
        for (let a = 0; a < 18; a++) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0 + Math.cos(a / 18 * 6.283) * 44, cy0 + Math.sin(a / 18 * 6.283) * 44); g.stroke(); }
        const spk = mat(0xffffff, 0.35, 0.2, { map: tex(c) }), cab = mat(0x202124, 0.35, 0.3);
        // a pair of floor-standing speakers (109 cm tall) either side of the desk, just beyond the outer screens, toed in
        // towards your ears in the chair. The model is "Floor Speaker" by SaySaen (CC BY 4.0); a drawn cabinet if it will not load.
        const ear = [xc, 1.18, z0 - 0.34], SPH = 1.09, SPW = 0.262, SPD = 0.414;
        keep.speakers = []; keep.speakerPos = [];
        for (const sgn of [1, -1]) { // +x first: on your left as you face the screens
          const sx = xc + sgn * 1.95, sz = z1 - 0.4, ry = Math.atan2(ear[0] - sx, ear[2] - sz);
          const m = await placeModel(sc, 'floor-speaker', SPH, 0, sx, sz, ry);
          if (m) m.traverse(o => { if (o.isMesh) { o.userData.speaker = true; keep.speakers.push(o); } });
          else { const s = box(SPW, SPH, SPD, [cab, cab, cab, cab, spk, cab], sx, SPH / 2, sz); s.rotation.y = ry; s.userData.speaker = true; keep.speakers.push(s); }
          keep.speakerPos.push([sx + Math.sin(ry) * 0.15, 0.97, sz + Math.cos(ry) * 0.15]); // the tweeter
          const hx = SPW / 2 * Math.abs(Math.cos(ry)) + SPD / 2 * Math.abs(Math.sin(ry)), hz = SPW / 2 * Math.abs(Math.sin(ry)) + SPD / 2 * Math.abs(Math.cos(ry));
          keep.extraSolids.push({ box: true, x0: sx - hx, x1: sx + hx, z0: sz - hz, z1: sz + hz, y0: 0, y1: SPH });
        }
        // a subwoofer on the floor to the left of the left speaker, its driver towards the room
        const bx = Math.min(xc + 2.45, RW - 0.23), bz = z1 - 0.3;
        if (await placeModel(sc, 'subwoofer', 0.5, 0, bx, bz, Math.PI)) keep.extraSolids.push({ box: true, x0: bx - 0.22, x1: bx + 0.22, z0: bz - 0.26, z1: bz + 0.26, y0: 0, y1: 0.5 }); }

      // the chair: the real model ("Office Chair" by crow, CC BY 4.0) when it loads, a drawn one if it does not
      { const cz = z0 - 0.34;
        if (!(await placeModel(sc, 'office-chair', 1.2, Math.PI / 2, xc, cz))) { // 1.2 m tall, seat at about 46 cm; its seat faced -x
          const base = mat(0x2d2f33, 0.35, 0.7), mesh = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1c1d20'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(120,124,130,.35)'; for (let k = 0; k < 128; k += 4) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 128); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(128, k); g.stroke(); } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return mat(0xffffff, 0.8, 0.1, { map: t }); })();
            for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, leg = box(0.32, 0.03, 0.05, base, xc + Math.cos(a) * 0.16, 0.06, cz + Math.sin(a) * 0.16); leg.rotation.y = -a;
              const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), soft); wh.rotation.z = Math.PI / 2; wh.position.set(xc + Math.cos(a) * 0.32, 0.03, cz + Math.sin(a) * 0.32); sc.add(wh); }
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.36, 16), base); cyl.position.set(xc, 0.25, cz); sc.add(cyl);
            box(0.5, 0.06, 0.47, mesh, xc, 0.47, cz + 0.02); box(0.52, 0.03, 0.5, base, xc, 0.43, cz + 0.02);
            const back = box(0.47, 0.6, 0.03, mesh, xc, 0.85, cz - 0.24); back.rotation.x = -0.12;
            const frame = box(0.5, 0.63, 0.02, base, xc, 0.85, cz - 0.255); frame.rotation.x = -0.12;
            [-1, 1].forEach(s => { box(0.03, 0.2, 0.04, base, xc + s * 0.27, 0.56, cz - 0.05); box(0.07, 0.025, 0.24, soft, xc + s * 0.27, 0.665, cz + 0.02); });
        }
        keep.extraSolids.push({ box: true, x0: xc - 0.27, x1: xc + 0.27, z0: cz - 0.26, z1: cz + 0.22, y0: 0, y1: 1.15 });
        (keep.seats = keep.seats || []).push({ x: xc, z: cz, y: 0, yaw: Math.PI, name: 'Your chair', out: -1 }); }
      keep.extraSolids.push({ box: true, x0: xc - 1.0, x1: xc + 1.0, z0, z1, y0: 0, y1: top + 0.35, exits: ['z0'] });
      // a rug under the desk and chair, terracotta to go with the sage walls
      { const c = document.createElement('canvas'); c.width = 1040; c.height = 720; const g = c.getContext('2d');
        g.fillStyle = '#b1532f'; g.fillRect(0, 0, 1040, 720);
        for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,18,8' : '235,170,130'},${Math.random() * 0.08})`; g.fillRect(Math.random() * 1040, Math.random() * 720, 3, 2); }
        g.strokeStyle = '#7d3219'; g.lineWidth = 34; g.strokeRect(40, 40, 960, 640); g.strokeStyle = '#e8dcc4'; g.lineWidth = 6; g.strokeRect(70, 70, 900, 580); g.strokeRect(22, 22, 996, 676);
        g.fillStyle = 'rgba(232,220,196,.55)';
        for (let k = 0; k < 7; k++) { const cx0 = 180 + k * 113, cy0 = 360; g.beginPath(); g.moveTo(cx0, cy0 - 70); g.lineTo(cx0 + 40, cy0); g.lineTo(cx0, cy0 + 70); g.lineTo(cx0 - 40, cy0); g.closePath(); g.fill(); g.fillStyle = 'rgba(125,50,25,.8)'; g.beginPath(); g.moveTo(cx0, cy0 - 30); g.lineTo(cx0 + 17, cy0); g.lineTo(cx0, cy0 + 30); g.lineTo(cx0 - 17, cy0); g.closePath(); g.fill(); g.fillStyle = 'rgba(232,220,196,.55)'; }
        plane(2.6, 1.8, mat(0xffffff, 0.95, 0, { map: tex(c) }), xc, 0.004, z1 - 0.95, -Math.PI / 2); }
      keep.deskX = xc;
    }

    // the glass wall and the sliding door
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.04, transparent: true, opacity: 0.07, envMapIntensity: 0.7, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide });
    if (GD > 0.02) plane(GD, FC, glass, GD / 2, FC / 2, 0);
    plane(RW - GD - 0.9, FC, glass, (GD + 0.9 + RW) / 2, FC / 2, 0);
    plane(0.9, FC - 2.16, glass, GD + 0.45, (FC + 2.16) / 2, 0); // above the door
    [0, GD, GD + 0.9, (GD + 0.9 + RW) / 2, RW].forEach(mx => box(0.05, FC, 0.07, alu, mx, FC / 2, 0));
    box(RW, 0.05, 0.07, alu, RW / 2, FC - 0.025, 0); box(RW, 0.04, 0.07, alu, RW / 2, 0.02, 0);
    box(1.84, 0.04, 0.05, alu, GD + 0.9, 2.14, 0.045); // the track: the door slides to the right, in front of the next pane
    const gdoor = new THREE.Group(); gdoor.position.set(GD, 0, 0.045); sc.add(gdoor);
    gdoor.add(plane(0.92, 2.12, glass, 0.45, 1.06, 0)).children.slice(-1)[0].userData.pane = true;
    [0, 0.9].forEach(mx => gdoor.add(box(0.035, 2.12, 0.05, alu, mx, 1.06, 0)));
    gdoor.add(box(0.9, 0.05, 0.05, alu, 0.45, 0.045, 0));
    gdoor.add(box(0.025, 0.6, 0.025, mat(0xc9cdd2, 0.2, 1), 0.82, 1.05, 0.035));
    gdoor.add(box(0.025, 0.6, 0.025, mat(0xc9cdd2, 0.2, 1), 0.82, 1.05, -0.035));
    keep.doors.glass = { obj: gdoor, apply: o => { gdoor.position.x = GD + 0.9 * o; }, x0: GD, top: 2.14 };
    // the rest of the building round the office and the server room: hall, hallway, theater, music room, WC, kitchen,
    // power room, AC yard, outside walls, roof and solar (room3d-building.js)
    await buildBuilding({ sc, keep, mat, box, plane, tex, noise, loadModel, plan, CEIL, doorNames: DOOR_NAME, rackFront });
    for (const [id, dd] of Object.entries(keep.doors)) { if (!doorState[id]) doorState[id] = { o: 0, want: 0 }; dd.obj.traverse(o => { if (o.isMesh) o.userData.door = id; }); dd.apply(doorEase(doorState[id].o)); }

    // what you cannot walk through: segments (a to b, half thickness t) and boxes, each over a height range
    const seg = (ax, az, bx, bz, t, y0, y1, walkOnly) => keep.solids.push({ ax, az, bx, bz, t, y0, y1, walkOnly });
    const rect = (x0, x1, z0, z1, y0, y1, zOnly) => keep.solids.push({ box: true, x0, x1, z0, z1, y0, y1, zOnly });
    seg(RW, BZ, RW, 0, 0.03, 0, CEIL); seg(0, BZ, RW, BZ, 0.03, 0, CEIL);
    seg(-3, 0.03, GD, 0.03, 0.06, 0, CEIL); seg(GD + 0.9, 0.03, RW, 0.03, 0.06, 0, CEIL); seg(GD, 0.03, GD + 0.9, 0.03, 0.06, 2.14, CEIL);
    seg(0, PZ - 0.05, HD, PZ - 0.05, 0.05, 0, CEIL); seg(HD + 0.9, PZ - 0.05, RW, PZ - 0.05, 0.05, 0, CEIL); seg(HD, PZ - 0.05, HD + 0.9, PZ - 0.05, 0.05, 2.1, CEIL);
    { let rx = RX0; for (const r of plan.racks) { rect(rx, rx + r.w / 1000, PZ - 0.012 - r.d / 1000, PZ, 0, RH, true); rx += r.w / 1000; } }
    rect(EXX - 0.075, EXX + 0.075, PZ + 0.175, PZ + 0.325, 0, 0.65); // the extinguisher
    keep.extraSolids.forEach(s => keep.solids.push(s));
    seg(-2.9, 0, -2.9, 4.9, 0.05, 0, 3, true); seg(RW + 2.9, 4.9, RW + 2.9, 0, 0.05, 0, 3, true);
    // the far wall, open only at the office door into the hall
    seg(-2.9, 4.95, -1.55, 4.95, 0.05, 0, 3, true); seg(-0.65, 4.95, RW + 2.9, 4.95, 0.05, 0, 3, true);

    // swap the scene in, freeing the old one
    const old = scene, oldBuilt = built;
    scene = sc; built = keep;
    keep.lightPool = poolLights(sc, LIGHT_POOL);
    if (oldBuilt && oldBuilt.cctvFeeds) oldBuilt.cctvFeeds.forEach(f => f.rt.dispose());
    paintLights(); paintOffice(); paintRooms(); paintStatus(); drawDash(); drawBoards(); cctvTick();
    if (keep.speakerPos) sound.speakers(keep.speakerPos);
    if (old) old.traverse(o => { if (o.userData && o.userData.shared) return; if (o.geometry) o.geometry.dispose(); const ms = [].concat(o.material || []); ms.forEach(m => { Object.values(m).forEach(v => { if (v && v.isTexture) v.dispose(); }); m.dispose(); }); if (o.dispose && o !== old) try { o.dispose(); } catch (e) { /* not disposable */ } });
    render();
  }

  // hover a device for its name; click to open it on the Racks page
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function pick(ev) {
    if (!built) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(built.fronts, false)[0];
    if (!hit || !hit.face || hit.face.materialIndex !== 4) return null;
    const { rack, w } = hit.object.userData;
    const fromTop = (1 - hit.uv.y) * RH, across = hit.uv.x * w, x0 = (w - MOUNT) / 2;
    if (fromTop < TOP || fromTop > TOP + 42 * U || across < x0 || across > x0 + MOUNT) return null;
    const u = 42 - Math.floor((fromTop - TOP) / U);
    const d = rack.devices.find(x => u >= x.u && u < x.u + x.h);
    return d ? { rack, d } : { rack, d: null, u };
  }
  function pickDoor(ndcX, ndcY, maxDist) {
    if (!built) return null;
    camera.updateMatrixWorld(); ptr.set(ndcX, ndcY); ray.setFromCamera(ptr, camera);
    const meshes = []; Object.values(built.doors).forEach(dd => dd.obj.traverse(o => { if (o.isMesh && (maxDist || !o.userData.pane)) meshes.push(o); })); // looking around: the glass pane does not hide what is behind it
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || (maxDist && hit.distance > maxDist)) return null;
    // not through a wall: the first solid thing on the ray must be this door (glass and the open sky do not count)
    const first = ray.intersectObjects(scene.children, true).find(h => h.object.visible && !(h.object.material && h.object.material.transparent));
    if (first && first.distance < hit.distance - 0.02 && first.object.userData.door !== hit.object.userData.door) return null;
    return hit.object.userData.door;
  }
  const ndc = ev => { const r = renderer.domElement.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1]; };
  const DOOR_NAME = { glass: 'Glass door', hot: 'Hot-side door', office: 'Office door' };
  function pickSpeaker(ndcX, ndcY, maxDist) {
    if (!built || !built.speakers) return false;
    camera.updateMatrixWorld(); ptr.set(ndcX, ndcY); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(built.speakers, false)[0];
    return !!hit && (!maxDist || hit.distance <= maxDist);
  }
  function pickIn(list, ndcX, ndcY, maxDist) {
    if (!list) return false;
    camera.updateMatrixWorld(); ptr.set(ndcX, ndcY); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(list, false)[0];
    return !!hit && (!maxDist || hit.distance <= maxDist);
  }
  // a light panel under the pointer: the office's or a building room's; its room id, or null. Walls in front hide it.
  function pickPanel(ndcX, ndcY, maxDist) {
    if (!built || !built.lightPanel) return null;
    camera.updateMatrixWorld(); ptr.set(ndcX, ndcY); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(built.lightPanel, false)[0];
    if (!hit || (maxDist && hit.distance > maxDist)) return null;
    const first = ray.intersectObjects(scene.children, true).find(h => h.object.visible && !(h.object.material && h.object.material.transparent));
    return first && first.object === hit.object ? (hit.object.userData.room || 'office') : null;
  }
  const panelName = id => (id === 'office' ? 'office' : built.rooms[id].name.replace(/^(?!AV|WC)./, c => c.toLowerCase()));
  const panelTip = id => (id === 'theater' ? 'theater lights; off starts the projector' : `${panelName(id)} lights and LED strips`);
  // things with a name and a line about them (the energy monitor, the OTE boxes): only when nothing solid is in front
  function pickInfo(ndcX, ndcY, maxDist) {
    if (!built || !built.info || !built.info.length) return null;
    camera.updateMatrixWorld(); ptr.set(ndcX, ndcY); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(built.info.flatMap(i => i.list), false)[0];
    if (!hit || (maxDist && hit.distance > maxDist)) return null;
    const first = ray.intersectObjects(scene.children, true).find(h => h.object.visible && !(h.object.material && h.object.material.transparent));
    return first && first.object === hit.object ? built.info.find(i => i.list.includes(hit.object)) : null;
  }
  const pickFault = (x, y, d) => !!built && !!built.faultPanel && pickIn(built.faultPanel.list, x, y, d);
  const faultTip = () => (worst() === 'ok' ? 'All OK · click to clear anyway' : 'Click to clear every warning and fault');
  function clearFaults() { clearStatus(); centreTipSoon(); }
  function openOffice(id = 'office') { if (document.pointerLockElement === cv) document.exitPointerLock(); if (ui.officeMenu) ui.officeMenu(id); }
  const jazzTip = () => (sound.jazzOn() ? 'Playing “Jazz Upbeat” · click to stop' : 'Click to play some jazz');
  function toggleJazz() { sound.gesture(); const on = sound.jazz(!sound.jazzOn()); if (ui.onSound) ui.onSound(sound.on()); return on; }
  let hoverT = 0;
  renderer.domElement.addEventListener('pointermove', ev => {
    if (mode === 'walk') { if (!locked && ev.buttons && noLock && ev.pointerType !== 'touch') look(ev.movementX * 0.004, ev.movementY * 0.004); return; }
    if (ev.buttons) { ui.tip(null); return; }
    clearTimeout(hoverT);
    hoverT = setTimeout(() => {
      if (pickSpeaker(...ndc(ev))) { renderer.domElement.style.cursor = 'pointer'; ui.tip({ x: ev.clientX, y: ev.clientY, text: SPEAKER, sub: jazzTip() }); return; }
      { const pid = pickPanel(...ndc(ev)); if (pid) { renderer.domElement.style.cursor = 'pointer'; ui.tip({ x: ev.clientX, y: ev.clientY, text: 'Light panel', sub: `Click for the ${panelTip(pid)}` }); return; } }
      if (pickFault(...ndc(ev))) { renderer.domElement.style.cursor = 'pointer'; ui.tip({ x: ev.clientX, y: ev.clientY, text: 'Fault panel', sub: faultTip() }); return; }
      if (pickCctv(...ndc(ev))) { renderer.domElement.style.cursor = 'pointer'; ui.tip({ x: ev.clientX, y: ev.clientY, text: 'CCTV', sub: cctvTip() }); return; }
      { const inf = pickInfo(...ndc(ev)); if (inf) { renderer.domElement.style.cursor = ''; ui.tip({ x: ev.clientX, y: ev.clientY, text: inf.text, sub: inf.sub }); return; } }
      const dr = pickDoor(...ndc(ev));
      if (dr) { renderer.domElement.style.cursor = 'pointer'; ui.tip({ x: ev.clientX, y: ev.clientY, text: DOOR_NAME[dr], sub: doorState[dr].want ? 'Click to close it' : 'Click to open it' }); return; }
      const h = pick(ev);
      renderer.domElement.style.cursor = h && h.d ? 'pointer' : '';
      ui.tip(h ? { x: ev.clientX, y: ev.clientY, text: h.d ? `${h.d.name}` : `Blanking panel, U${h.u}`, sub: h.d ? `${h.rack.label.split(' · ')[0]} · U${h.d.u}${h.d.h > 1 ? '–' + (h.d.u + h.d.h - 1) : ''}` : h.rack.label.split(' · ')[0] } : null);
    }, 30);
  });
  renderer.domElement.addEventListener('pointerleave', () => ui.tip(null));
  let down = null, downType = 'mouse';
  renderer.domElement.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; downType = ev.pointerType; });
  renderer.domElement.addEventListener('click', ev => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 4) return;
    if (mode === 'walk') { if (downType === 'touch') return; if (locked) use(); else if (noLock) { if (sitting) standUp(); else { const dr = pickDoor(...ndc(ev), 3); if (dr) toggleDoor(dr); } } else lock(); return; }
    if (pickSpeaker(...ndc(ev))) { toggleJazz(); ui.tip({ x: ev.clientX, y: ev.clientY, text: SPEAKER, sub: jazzTip() }); return; }
    { const pid = pickPanel(...ndc(ev)); if (pid) { ui.tip(null); openOffice(pid); return; } }
    if (pickFault(...ndc(ev))) { clearFaults(); ui.tip({ x: ev.clientX, y: ev.clientY, text: 'Fault panel', sub: 'Cleared: every LED is blue' }); return; }
    if (pickCctv(...ndc(ev))) { cctvNext(); ui.tip({ x: ev.clientX, y: ev.clientY, text: 'CCTV', sub: cctvTip() }); return; }
    const dr = pickDoor(...ndc(ev)); if (dr) { toggleDoor(dr); return; }
    const h = pick(ev); if (h && h.d) showCard(h.rack.id, h.d.id);
  });
  function showCard(rackId, devId) { if (ui.card) ui.card(rackId, devId); }

  // ---------- sound: which zone the camera is in, blended over a few centimetres at each wall ----------
  const lookF = new THREE.Vector3();
  function soundMix() {
    if (!plan) return;
    const c = camera.position, RW = plan.p.W / 100, BZ = -plan.D / 100, PZ = -plan.p.cold / 100, CEIL = plan.p.ceil / 100;
    const cl = v => Math.max(0, Math.min(1, v));
    const inX = cl(Math.min(c.x + 3.15, RW + 0.15 - c.x) / 0.3), inZ = cl((0.15 - c.z) / 0.3) * cl((c.z - BZ + 0.15) / 0.3);
    const inside = inX * inZ * (c.y < CEIL && c.y > 0 ? 1 : 0), hot = inside * cl((PZ - 0.05 - c.z) / 0.35);
    const far = Math.min(1, cl((c.y - CEIL) / 4) + cl(-c.y / 1.5) + (c.z > 0 ? cl((c.z - 1) / 8) : 0) + cl((-3 - c.x) / 4) + cl((c.x - RW - 3) / 4));
    camera.getWorldDirection(lookF); sound.listen(c, lookF, camera.up);
    sound.update({ out: 1 - inside, cold: inside - hot, hot, glassOpen: doorEase(doorState.glass.o), hotOpen: doorEase(doorState.hot.o), far, ai: typeof AI_ON !== 'undefined' && !!AI_ON });
  }

  // ---------- doors ----------
  function toggleDoor(id) {
    const d = doorState[id]; d.want = d.want ? 0 : 1;
    if (!doorF) { doorLast = performance.now(); doorF = requestAnimationFrame(doorStep); }
    centreTip();
  }
  let doorF = 0, doorLast = 0;
  function doorStep(now) {
    const dt = Math.min(0.1, (now - doorLast) / 1000); doorLast = now;
    let busy = false;
    for (const [id, d] of Object.entries(doorState)) {
      if (d.o === d.want) continue;
      d.o = d.want > d.o ? Math.min(d.want, d.o + dt * 1.6) : Math.max(d.want, d.o - dt * 1.6);
      if (built && built.doors[id]) built.doors[id].apply(doorEase(d.o));
      busy = busy || d.o !== d.want;
    }
    if (mode === 'walk') { const p = { x: camera.position.x, z: camera.position.z }; resolve(p, BODY, 0.1, 1.8, true); camera.position.x = p.x; camera.position.z = p.z; }
    render();
    doorF = busy ? requestAnimationFrame(doorStep) : 0;
  }
  // the door pieces you bump into, where they are right now
  function doorSolids() {
    const out = [];
    if (!built) return out;
    const g = built.doors.glass, h = built.doors.hot, od = built.doors.office;
    if (g) { const x = g.x0 + 0.9 * doorEase(doorState.glass.o); out.push({ ax: x, az: 0.045, bx: x + 0.9, bz: 0.045, t: 0.03, y0: 0, y1: g.top }); }
    [[h, 'hot'], [od, 'office']].forEach(([d, id]) => { if (!d) return; const a = doorEase(doorState[id].o) * Math.PI / 2, [hx, hz] = d.hinge; out.push({ ax: hx, az: hz, bx: hx + d.len * Math.cos(a), bz: hz - d.len * Math.sin(a), t: 0.03, y0: 0, y1: d.top }); });
    // the building's doors: closed along a0, they swing by s × 90°
    Object.entries(built.doors).forEach(([id, d]) => { if (d.block && doorState[id]) out.push(...d.block(doorEase(doorState[id].o))); if (d.a0 === undefined || !doorState[id]) return; const th = d.a0 + d.s * doorEase(doorState[id].o) * Math.PI / 2, [hx, hz] = d.hinge; out.push({ ax: hx, az: hz, bx: hx + d.len * Math.cos(th), bz: hz + d.len * Math.sin(th), t: 0.03, y0: d.y0 || 0, y1: (d.y0 || 0) + d.top }); }); // a house's doors upstairs and down start at their floor
    return out;
  }

  // ---------- collisions: push a circle out of every wall, door and rack it overlaps ----------
  const BODY = 0.25, EYE = 1.65, SIT = 1.15;
  // the floor under (x, z) for feet at cur: the highest floor there no more than a step above them. The ground is at 0,
  // or a sunken or raised floor from the building (the lounge pit and its step, the theater riser: later ones win), but
  // not in a void (a house's stairwell). Stacked floors are there as well: a house's storeys, its stairs as slopes.
  // With nothing in reach, you stay where you are
  const STEP = 0.5;
  const groundAt = (x, z, cur = level) => {
    if (!built || !built.floors) return 0;
    let base = 0, open = true, best = -Infinity;
    const take = y => { if (y <= cur + STEP && y > best) best = y; };
    for (const f of built.floors) {
      if (!(x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1)) continue;
      if (f.void) open = false; else if (f.stack) take(f.y + (f.gx || 0) * (x - (f.ox || 0)) + (f.gz || 0) * (z - (f.oz || 0))); else base = f.y;
    }
    if (open) take(base);
    return best > -Infinity ? best : cur;
  };
  let ground = 0, level = 0, sitting = null; // level: the floor you stand on; the eye follows it smoothly; sitting: the seat you are on
  function resolve(p, r, y0, y1, walking) {
    if (!built) return;
    const list = built.solids.concat(doorSolids());
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of list) {
        if (y1 < s.y0 || y0 > s.y1 || (s.walkOnly && !walking)) continue;
        let cx, cz, t = s.t || 0;
        if (s.box) {
          cx = Math.max(s.x0, Math.min(s.x1, p.x)); cz = Math.max(s.z0, Math.min(s.z1, p.z));
          if (cx === p.x && cz === p.z) { // inside the box: leave by the nearest side
            const sides = { x0: [p.x - s.x0, -1, 0], x1: [s.x1 - p.x, 1, 0], z0: [p.z - s.z0, 0, -1], z1: [s.z1 - p.z, 0, 1] };
            const e = (s.exits || (s.zOnly ? ['z0', 'z1'] : ['x0', 'x1', 'z0', 'z1'])).map(k => sides[k]).sort((u, v) => u[0] - v[0])[0]; // only towards open floor: racks stand side by side, furniture against walls
            p.x += e[1] * (e[0] + r); p.z += e[2] * (e[0] + r); moved = true; continue;
          }
        } else {
          const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz;
          const k = L ? Math.max(0, Math.min(1, ((p.x - s.ax) * dx + (p.z - s.az) * dz) / L)) : 0;
          cx = s.ax + k * dx; cz = s.az + k * dz;
        }
        const ex = p.x - cx, ez = p.z - cz, d = Math.hypot(ex, ez), need = r + t;
        if (d < need - 1e-4) {
          if (d > 1e-6) { p.x = cx + ex / d * need; p.z = cz + ez / d * need; }
          else if (!s.box) { const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1; p.x = cx - (s.bz - s.az) / L * need; p.z = cz + (s.bx - s.ax) / L * need; }
          moved = true;
        }
      }
      if (!moved) break;
    }
  }
  // move by (dx, dz) in small steps so nothing thin can be skipped
  function moveBy(p, dx, dz, r, y0, y1, walking) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
    for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; const g = walking ? (level = groundAt(p.x, p.z, level)) : 0; resolve(p, r, y0 + g, y1 + g, walking); }
  }
  // sit on the seat the crosshair is on: the nearest within 2.6 m and about 25° of where you look, aiming at its back
  function pickSeat() {
    if (!built || !built.seats || sitting) return null;
    const c = camera.position; camera.getWorldDirection(off);
    let best = null, bd = 2.6;
    const side = (px, pz, qx, qz, rx, rz) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px));
    const crosses = (bx, bz, w) => side(c.x, c.z, bx, bz, w.ax, w.az) !== side(c.x, c.z, bx, bz, w.bx, w.bz) && side(w.ax, w.az, w.bx, w.bz, c.x, c.z) !== side(w.ax, w.az, w.bx, w.bz, bx, bz);
    const walls = built.solids.concat(doorSolids()).filter(w => !w.box && w.y1 > 1);
    for (const s of built.seats) {
      if (walls.some(w => crosses(s.x, s.z, w))) continue; // not through a wall or a closed door
      axis.set(s.x - c.x, s.y + 0.7 - c.y, s.z - c.z); const d = axis.length();
      if (d < bd && axis.normalize().dot(off) > 0.9) { best = s; bd = d; }
    }
    return best;
  }
  function sit(s) { sitting = s; camera.position.set(s.x, s.y + SIT, s.z); ground = level = s.y; yaw = s.yaw; pitch = -0.08; applyLook(); render(); centreTip(); }
  function standUp() { // a step forward off the seat, onto the floor
    const s = sitting; sitting = null;
    const k = 0.6 * (typeof s.out === 'number' ? s.out : 1), p = Array.isArray(s.out) ? { x: s.x + s.out[0], z: s.z + s.out[1] } : { x: s.x - Math.sin(s.yaw) * k, z: s.z - Math.cos(s.yaw) * k }; ground = level = groundAt(p.x, p.z, s.y); resolve(p, BODY, ground + 0.1, ground + 1.8, true);
    camera.position.set(p.x, ground + EYE, p.z); render(); centreTip();
  }

  // ---------- walking ----------
  // Two ways to move. Look around (the default): the mouse orbits; W, A, S, D fly, Q and E go down and up.
  // Walk: first person at eye height. Click the view to hold the mouse like a game; Esc lets it go. W, A, S, D walk,
  // Shift runs, E or a click opens the door in front of you. Walls, racks, the glass and closed doors stop you.
  const cv = renderer.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', '3D view of the building: the server room, the office, the hall and the rooms round it');
  const area = () => (ui.walkArea && ui.walkArea()) || host;
  const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const keys = new Set(); let walkF = 0, last = 0, over = false, fast = false, bob = 0;
  let mode = 'orbit', locked = false, noLock = false, yaw = 0, pitch = 0;
  const UP = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), side = new THREE.Vector3(), mv = new THREE.Vector3(), off = new THREE.Vector3(), axis = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  // a phone or tablet: no pointer lock, and walking is done with the thumbs (see the touch controls below)
  const touchFirst = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const tell = () => ui.onMode && ui.onMode({ mode, locked, noLock, touch: touchFirst() });
  const applyLook = () => { eul.set(pitch, yaw, 0); camera.quaternion.setFromEuler(eul); };
  function look(dyaw, dpitch) { yaw -= dyaw; pitch = Math.max(-1.45, Math.min(1.45, pitch - dpitch)); applyLook(); render(); centreTipSoon(); }
  function lock() {
    if (noLock || !cv.requestPointerLock || touchFirst()) { noLock = true; tell(); return; }
    try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { noLock = true; tell(); }); } catch (e) { noLock = true; tell(); }
  }
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; if (!locked) keys.clear(); tell(); centreTip(); });
  document.addEventListener('pointerlockerror', () => { noLock = true; tell(); });
  document.addEventListener('mousemove', ev => { if (mode === 'walk' && locked) look(ev.movementX * 0.0022, ev.movementY * 0.0022); });
  function walkMode(on) {
    if (on && mode !== 'walk') {
      cancelAnimationFrame(anim); controls.enabled = false; mode = 'walk';
      const c = camera.position, Lb = bldgLayout(plan.p.W, plan.D), inRoom = c.x > Lb.xW - 10 && c.x < Lb.xE + 10 && c.z > Lb.BZ - 10 && c.z < Lb.zS + 10, outside = false;
      camera.getWorldDirection(fwd);
      if (c.y < 3 && (inRoom || outside)) { yaw = Math.atan2(-fwd.x, -fwd.z); pitch = 0; }
      else { c.set(cm(plan.glassDoorX) + 0.45, EYE, 2.2); yaw = 0; pitch = 0; }
      sitting = null; ground = level = groundAt(c.x, c.z, 0); c.y = ground + EYE;
      const p = { x: c.x, z: c.z }; resolve(p, BODY, ground + 0.1, ground + 1.8, true); c.x = p.x; c.z = p.z;
      applyLook(); render(); tell(); centreTip();
    } else if (!on && mode === 'walk') {
      mode = 'orbit'; sitting = null; stickReset(); looks.clear();
      if (document.pointerLockElement === cv) document.exitPointerLock();
      camera.getWorldDirection(fwd); fwd.y = Math.min(fwd.y, -0.06); fwd.normalize();
      controls.target.copy(camera.position).addScaledVector(fwd, 2.2); controls.enabled = true; controls.update();
      ui.tip(null); render(); tell();
    }
    if (on) lock();
  }
  const cm = v => v / 100;
  // what the crosshair is on, shown next to it
  let ctT = 0;
  const centreTipSoon = () => { clearTimeout(ctT); ctT = setTimeout(centreTip, 60); };
  function centreTip() {
    if (mode !== 'walk' || !(locked || noLock)) { if (mode === 'walk') ui.tip(null); return; }
    const r = renderer.domElement.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const how = touchFirst() ? 'Tap' : 'E or click';
    if (sitting) { ui.tip({ x, y, text: sitting.name, sub: `${touchFirst() ? 'Tap' : 'E, click or move'}: stand up` }); return; }
    if (pickSpeaker(0, 0, 4)) { ui.tip({ x, y, text: SPEAKER, sub: touchFirst() ? jazzTip().replace('click', 'tap').replace('Click', 'Tap') : jazzTip().replace('click', 'E or click') }); return; }
    { const pid = pickPanel(0, 0, 3); if (pid) { ui.tip({ x, y, text: 'Light panel', sub: `${how}: ${panelTip(pid)}` }); return; } }
    if (pickFault(0, 0, 3)) { ui.tip({ x, y, text: 'Fault panel', sub: worst() === 'ok' ? 'All OK' : `${how}: clear every warning and fault` }); return; }
    if (pickCctv(0, 0, 4)) { ui.tip({ x, y, text: 'CCTV', sub: cctvTip().replace('click', how.toLowerCase().replace('e or', 'E or')) }); return; }
    { const inf = pickInfo(0, 0, 3); if (inf) { ui.tip({ x, y, text: inf.text, sub: inf.sub }); return; } }
    const dr = pickDoor(0, 0, 3);
    if (dr) { ui.tip({ x, y, text: DOOR_NAME[dr], sub: `${how}: ${doorState[dr].want ? 'close' : 'open'}` }); return; }
    { const st = pickSeat(); if (st) { ui.tip({ x, y, text: st.name, sub: `${how}: sit down` }); return; } }
    const h = pick({ clientX: x, clientY: y });
    ui.tip(h && h.d ? { x, y, text: h.d.name, sub: `${h.rack.label.split(' · ')[0]} · U${h.d.u}${h.d.h > 1 ? '–' + (h.d.u + h.d.h - 1) : ''} · ${touchFirst() ? 'tap' : 'E or click'} for details` } : null);
  }
  function use() {
    if (sitting) { standUp(); return; }
    if (pickSpeaker(0, 0, 4)) { toggleJazz(); centreTip(); return; }
    { const pid = pickPanel(0, 0, 3); if (pid) { openOffice(pid); return; } }
    if (pickFault(0, 0, 3)) { clearFaults(); return; }
    if (pickCctv(0, 0, 4)) { cctvNext(); centreTip(); return; }
    const dr = pickDoor(0, 0, 3); if (dr) { toggleDoor(dr); return; }
    { const st = pickSeat(); if (st) { sit(st); return; } }
    const r = renderer.domElement.getBoundingClientRect(), h = pick({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    if (h && h.d) { if (document.pointerLockElement === cv) document.exitPointerLock(); showCard(h.rack.id, h.d.id); }
  }

  function step(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if ((!keys.size && !stick.on) || !plan) { walkF = 0; if (mode === 'walk') { if (!sitting) ground = level = groundAt(camera.position.x, camera.position.z, level); camera.position.y = sitting ? sitting.y + SIT : ground + EYE; render(); } return; }
    const RW = plan.p.W / 100, BZ = -plan.D / 100, c = camera.position;
    const tl = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0), tu = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    if (mode === 'walk') {
      if (tl || tu) { yaw += tl * 1.8 * dt; pitch = Math.max(-1.45, Math.min(1.45, pitch + tu * 1.2 * dt)); applyLook(); }
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      mv.set(0, 0, 0);
      if (keys.has('KeyW')) mv.add(fwd);
      if (keys.has('KeyS')) mv.sub(fwd);
      if (keys.has('KeyD')) mv.add(side);
      if (keys.has('KeyA')) mv.sub(side);
      let pace = 1, run = fast;
      if (stick.on && !keys.size) { mv.addScaledVector(fwd, -stick.y).addScaledVector(side, stick.x); pace = Math.min(1, Math.hypot(stick.x, stick.y)); run = stick.run; }
      const walking = mv.lengthSq() > 0.01;
      if (walking && sitting) standUp();
      if (sitting) { c.y = sitting.y + SIT; centreTipSoon(); }
      else {
        if (walking) {
          mv.normalize().multiplyScalar((run ? 3.2 : 1.4) * pace * dt);
          const p = { x: c.x, z: c.z }; moveBy(p, mv.x, mv.z, BODY, 0.1, 1.8, true); c.x = p.x; c.z = p.z;
          bob += dt * (fast ? 13 : 9);
        }
        ground += ((level = groundAt(c.x, c.z, level)) - ground) * Math.min(1, dt * 12); // down a step or up the riser over a moment
        c.y = ground + EYE + (walking ? Math.sin(bob) * 0.022 : 0);
      }
      centreTipSoon();
    } else {
      const sp = (fast ? 4.5 : 1.6) * dt;
      camera.getWorldDirection(fwd); fwd.y = 0;
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
      fwd.normalize(); side.crossVectors(fwd, UP).normalize();
      mv.set(0, 0, 0);
      if (keys.has('KeyW')) mv.add(fwd);
      if (keys.has('KeyS')) mv.sub(fwd);
      if (keys.has('KeyD')) mv.add(side);
      if (keys.has('KeyA')) mv.sub(side);
      if (mv.lengthSq()) mv.normalize().multiplyScalar(sp);
      if (keys.has('KeyE')) mv.y += sp;
      if (keys.has('KeyQ')) mv.y -= sp;
      const ny = Math.max(0.25, Math.min(34, c.y + mv.y));
      const p = { x: c.x, z: c.z }; moveBy(p, mv.x, mv.z, 0.2, ny - 0.1, ny + 0.1, false);
      p.x = Math.max(-60, Math.min(120, p.x)); p.z = Math.max(-70, Math.min(140, p.z)); // the plot and a little round it
      mv.set(p.x - c.x, ny - c.y, p.z - c.z);
      camera.position.add(mv); controls.target.add(mv);
      if (tl || tu) {
        off.copy(controls.target).sub(camera.position);
        if (tl) off.applyAxisAngle(UP, tl * 1.5 * dt);
        if (tu) {
          axis.crossVectors(off, UP).normalize();
          const tilted = off.clone().applyAxisAngle(axis, tu * 1.0 * dt), el = Math.asin(tilted.y / tilted.length());
          if (el < -0.03 && el > -1.45) off.copy(tilted); // the orbit keeps the eye at or above what it looks at
        }
        controls.target.copy(camera.position).add(off);
      }
      controls.update();
    }
    render();
    walkF = requestAnimationFrame(step);
  }
  const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  const active = () => {
    const a = area(), fs = document.fullscreenElement || document.webkitFullscreenElement;
    return locked || over || (a && a.contains(document.activeElement)) || (fs && fs.contains(host)) || (a && a.classList.contains('max'));
  };
  window.addEventListener('keydown', ev => {
    fast = ev.shiftKey;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev.target) || !active() || !host.isConnected || !host.offsetParent) return;
    sound.gesture();
    if (ev.code === 'KeyL' && !ev.repeat) { ev.preventDefault(); lightsHere(); return; }
    if (ev.code === 'KeyM' && !ev.repeat) { ev.preventDefault(); sound.toggle(); if (ui.onSound) ui.onSound(sound.on()); return; }
    if (mode === 'walk' && (ev.code === 'KeyE' || ev.code === 'KeyF')) { ev.preventDefault(); if (!ev.repeat) use(); return; }
    if (!MOVE.has(ev.code)) return;
    ev.preventDefault();
    cancelAnimationFrame(anim);
    keys.add(ev.code);
    if (!walkF) { last = performance.now(); walkF = requestAnimationFrame(step); }
  });
  window.addEventListener('keyup', ev => { fast = ev.shiftKey; keys.delete(ev.code); });
  window.addEventListener('blur', () => keys.clear());
  host.addEventListener('pointerenter', () => { over = true; });
  host.addEventListener('pointerleave', () => { over = false; });
  cv.addEventListener('pointerdown', () => { cv.focus({ preventScroll: true }); sound.gesture(); });

  // ---------- touch: walking with two thumbs ----------
  // In walk mode a finger on the left half of the view is a stick that appears where it lands: push to walk, push far to
  // run. A finger on the right half drags the view around. A quick tap acts on what it touches: a door opens, a device
  // shows its card, the speakers play; a tap on nothing acts on what the crosshair is on.
  const JR = 52, stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, run: false, on: false, moved: false, t0: 0 }, looks = new Map();
  const joy = document.createElement('div'); joy.className = 'r3d-joy'; joy.hidden = true; joy.innerHTML = '<i></i>'; host.appendChild(joy);
  const knob = joy.firstChild;
  function stickReset() { Object.assign(stick, { id: null, x: 0, y: 0, run: false, on: false }); joy.hidden = true; knob.style.transform = ''; }
  function tapAt(ev) {
    const n = ndc(ev);
    if (sitting) { standUp(); return; }
    if (pickSpeaker(...n, 4)) { toggleJazz(); centreTip(); return; }
    { const pid = pickPanel(...n, 3); if (pid) { openOffice(pid); return; } }
    if (pickFault(...n, 3)) { clearFaults(); return; }
    const dr = pickDoor(...n, 3); if (dr) { toggleDoor(dr); return; }
    const h = pick(ev); if (h && h.d) { showCard(h.rack.id, h.d.id); return; }
    use();
  }
  cv.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch' || mode !== 'walk') return;
    ev.preventDefault();
    try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* the finger is still tracked on the canvas */ }
    const r = cv.getBoundingClientRect();
    if (ev.clientX < r.left + r.width / 2 && stick.id === null) {
      Object.assign(stick, { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: 0, y: 0, run: false, on: true, moved: false, t0: performance.now() });
      joy.style.left = (ev.clientX - r.left) + 'px'; joy.style.top = (ev.clientY - r.top) + 'px'; joy.hidden = false; knob.style.transform = '';
      if (ui.onTouch) ui.onTouch();
      cancelAnimationFrame(anim);
      if (!walkF) { last = performance.now(); walkF = requestAnimationFrame(step); }
    } else looks.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now() });
  });
  cv.addEventListener('pointermove', ev => {
    if (ev.pointerType !== 'touch' || mode !== 'walk') return;
    if (ev.pointerId === stick.id) {
      let dx = ev.clientX - stick.x0, dy = ev.clientY - stick.y0; const d = Math.hypot(dx, dy);
      if (d > 8) stick.moved = true;
      stick.run = d > JR * 1.6;
      if (d > JR) { dx *= JR / d; dy *= JR / d; }
      stick.x = dx / JR; stick.y = dy / JR; knob.style.transform = `translate(${dx}px, ${dy}px)`;
      return;
    }
    const l = looks.get(ev.pointerId); if (!l) return;
    look((ev.clientX - l.x) * 0.006, (ev.clientY - l.y) * 0.006); l.x = ev.clientX; l.y = ev.clientY;
    if (ui.onTouch) ui.onTouch();
  });
  const touchEnd = ev => {
    if (ev.pointerType !== 'touch') return;
    const up = ev.type === 'pointerup' && mode === 'walk';
    if (ev.pointerId === stick.id) { const tap = !stick.moved && performance.now() - stick.t0 < 300; stickReset(); if (up && tap) tapAt(ev); return; }
    const l = looks.get(ev.pointerId); if (!l) return; looks.delete(ev.pointerId);
    if (up && Math.hypot(ev.clientX - l.x0, ev.clientY - l.y0) < 10 && performance.now() - l.t0 < 350) tapAt(ev);
  };
  cv.addEventListener('pointerup', touchEnd); cv.addEventListener('pointercancel', touchEnd);

  // ---------- datacenter status: random warnings and faults, the load, the lights ----------
  const SCOL = { ok: new THREE.Color(0x2a8cff), warn: new THREE.Color(0xff7a1a), fault: new THREE.Color(0xff2020), none: new THREE.Color(0x15171a) };
  const ISSUE = {
    warn: ['Fan running at high speed', 'PSU redundancy lost', 'Disk predicted to fail', 'Inlet temperature high', 'Corrected memory errors', 'Link flapping'],
    fault: ['Fan failed', 'Power supply failed', 'Disk failed', 'Link down', 'Not responding to ping', 'Memory error, DIMM disabled'],
  };
  const pickIssue = lvl => ISSUE[lvl][Math.floor(Math.random() * ISSUE[lvl].length)];
  const statusMap = new Map();
  let lightsOn = true, quietUntil = 0, simT = 0, loadT = 0, load = 0, blink = false;
  const simDevices = () => (plan ? [...plan.racks, ...plan.bay].flatMap(r => r.devices.filter(d => d.kind !== 'blank' && d.kind !== 'patch').map(d => ({ r, d }))) : []);
  function simTick() {
    clearTimeout(simT); simT = setTimeout(simTick, 5000 + Math.random() * 7000);
    if (!plan || Date.now() < quietUntil) return;
    const devs = simDevices(); if (!devs.length) return;
    if (statusMap.size < 4 && (!statusMap.size || Math.random() < 0.55)) {
      const free = devs.filter(x => !statusMap.has(x.d.id)), x = free[Math.floor(Math.random() * free.length)];
      if (x) { const level = Math.random() < 0.35 ? 'fault' : 'warn'; statusMap.set(x.d.id, { level, issue: pickIssue(level), since: Date.now() }); }
    } else if (statusMap.size) {
      const ids = [...statusMap.keys()], id = ids[Math.floor(Math.random() * ids.length)], s = statusMap.get(id), r = Math.random();
      if (s.level === 'warn' && r < 0.3) Object.assign(s, { level: 'fault', issue: pickIssue('fault'), since: Date.now() });
      else if (r < 0.75) statusMap.delete(id);
    }
    paintStatus();
  }
  // now and then the servers go to full load for a while: the fans spin up, the hot side warms, the power draw rises
  function loadTick() {
    clearTimeout(loadT);
    loadT = setTimeout(() => {
      load = 1; sound.spikeNow(true); tellStatus();
      loadT = setTimeout(() => { load = 0; sound.spikeNow(false); tellStatus(); loadTick(); }, 6000 + Math.random() * 16000);
    }, 12000 + Math.random() * 30000);
  }
  function clearStatus() { statusMap.clear(); quietUntil = Date.now() + 15000; paintStatus(); }
  function snapshot() {
    const devs = new Map(simDevices().map(x => [x.d.id, x]));
    const issues = [...statusMap.entries()].filter(([id]) => devs.has(id)).map(([id, s]) => {
      const { r, d } = devs.get(id);
      return { id, rack: r.id, rackName: r.label.split(' · ')[0], name: d.name, u: d.u, h: d.h, level: s.level, issue: s.issue, since: s.since };
    }).sort((a, b) => (a.level === b.level ? b.since - a.since : a.level === 'fault' ? -1 : 1));
    const ai = typeof AI_ON !== 'undefined' && !!AI_ON, t = Date.now() / 1000;
    const cold = 22.6 + 0.4 * Math.sin(t / 37) + 0.8 * load, fans = issues.filter(i => /Fan/.test(i.issue)).length;
    return {
      worst: issues.some(i => i.level === 'fault') ? 'fault' : issues.length ? 'warn' : 'ok', issues, load, devices: devs.size, lights: lightsOn,
      cold, hot: cold + (ai ? 15 : 11) + 5 * load + 0.7 * fans, kw: (ai ? 18 + 16 * load : 3.4 + 1.5 * load) * (1 + 0.012 * Math.sin(t / 5)),
    };
  }
  const tellStatus = () => { if (ui.onStatus) ui.onStatus(snapshot()); };
  const worst = () => { const lv = [...statusMap.values()].map(s => s.level); return lv.includes('fault') ? 'fault' : lv.length ? 'warn' : 'ok'; };
  function paintLeds() {
    if (!built || !built.leds) return;
    const { list, core, glow } = built.leds, c = new THREE.Color();
    list.forEach((l, i) => {
      const lv = l.d ? (statusMap.get(l.d.id) || { level: l.d.kind === 'blank' || l.d.kind === 'patch' ? 'none' : 'ok' }).level : 'none';
      c.copy(SCOL[lv]); if (lv === 'fault' && blink) c.multiplyScalar(0.15);
      core.setColorAt(i, c); glow.setColorAt(i, lv === 'none' ? c.setRGB(0, 0, 0) : c.multiplyScalar(lightsOn ? 0.45 : 0.8));
    });
    core.instanceColor.needsUpdate = true; glow.instanceColor.needsUpdate = true;
  }
  function paintRoomStatus() {
    if (!built || !built.statusLight) return;
    const w = worst(), pulse = w === 'fault' ? (blink ? 0.35 : 1) : 1;
    built.statusLight.stripM.color.copy(SCOL[w]).multiplyScalar((lightsOn ? 0.75 : 1) * pulse);
    built.statusLight.wash.forEach(l => { l.color.copy(SCOL[w]); l.intensity = (lightsOn ? 0.5 : 2.4) * pulse; });
  }
  function paintStatus() { paintLeds(); paintRoomStatus(); paintFaultPanel(); drawDash(); render(); tellStatus(); }
  // the fault panel's screen: the room's state in its colour, the counts, and the button
  function paintFaultPanel() {
    if (!built || !built.faultPanel) return;
    const { c, t } = built.faultPanel, g = c.getContext('2d'), s = snapshot(), w = s.worst;
    const col = { ok: '#2a8cff', warn: '#ff7a1a', fault: '#ff2a2a' }[w], nF = s.issues.filter(i => i.level === 'fault').length, nW = s.issues.length - nF;
    g.fillStyle = '#121418'; g.fillRect(0, 0, 180, 252); g.textAlign = 'center';
    g.fillStyle = '#8d939a'; g.font = '500 16px Ubuntu, sans-serif'; g.fillText('RACKS', 90, 30);
    g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.arc(90, 92, 40, 0, 7); g.stroke();
    g.fillStyle = '#eef0f2'; g.font = '500 30px Ubuntu, sans-serif'; g.fillText(w === 'ok' ? 'OK' : String(s.issues.length), 90, 103);
    g.fillStyle = '#c9ccd1'; g.font = '14px Ubuntu, sans-serif';
    g.fillText(w === 'ok' ? 'All devices OK' : [nF && `${nF} fault${nF > 1 ? 's' : ''}`, nW && `${nW} warning${nW > 1 ? 's' : ''}`].filter(Boolean).join(' · '), 90, 160);
    g.fillStyle = w === 'ok' ? '#23262c' : col; g.fillRect(22, 186, 136, 40);
    g.fillStyle = w === 'ok' ? '#8d939a' : '#fff'; g.font = '500 16px Ubuntu, sans-serif'; g.fillText('CLEAR ALL', 90, 212); g.textAlign = 'left';
    t.needsUpdate = true;
  }

  function paintLights() {
    if (!built) return;
    built.lightsOn = lightsOn; // the houses' lamps follow it (room3d-building.js: keep.follow)
    built.room.forEach(l => { l.intensity = lightsOn ? l.userData.on : 0; });
    built.panelM.emissiveIntensity = lightsOn ? 2.2 : 0.015;
    ambient();
    built.frontMats.forEach(m => { m.emissiveIntensity = lightsOn ? 0.05 : 0.11; });
    paintRoomStatus(); paintLeds();
  }
  // L: walking in a room, that room's lights and LED strip, on or off together (the office's, a building room's or a
  // house room's); anywhere else, every light
  function lightsHere() {
    const id = mode === 'walk' && built && built.roomHere ? built.roomHere(camera.position) : null;
    if (id === 'office') { const on = !office.lights; setOffice({ lights: on, strip: on }); return; }
    if (id && built.rooms && built.rooms[id]) { const on = !roomState(id).lights; setRoom(id, { lights: on, strip: on }); return; }
    setLights(!lightsOn);
  }
  function setLights(on) { lightsOn = on; paintLights(); render(); if (ui.onLights) ui.onLights(on); tellStatus(); }
  // the soft fill and reflections come from both rooms: the server room's lights and the office's ceiling lights
  function ambient() {
    if (!built) return;
    built.hemi.intensity = 0.035 + (lightsOn ? 0.165 : 0) + (office.lights ? 0.1 : 0);
    scene.environmentIntensity = 0.05 + (lightsOn ? 0.15 : 0) + (office.lights ? 0.12 : 0);
  }
  // the office lights, set from the light panel by the office door and kept in this browser
  const OFFICE_PREF = 'hl-r3d-office', OFFICE_DEF = { lights: true, strip: true, rgb: [120, 80, 255] };
  const office = (() => { try { const v = JSON.parse(localStorage.getItem(OFFICE_PREF) || '{}'); return Object.assign({}, OFFICE_DEF, v, { rgb: Array.isArray(v.rgb) && v.rgb.length === 3 ? v.rgb.map(n => Math.max(0, Math.min(255, n | 0))) : OFFICE_DEF.rgb.slice() }); } catch (e) { return Object.assign({}, OFFICE_DEF, { rgb: OFFICE_DEF.rgb.slice() }); } })();
  const stripCol = new THREE.Color();
  function paintOffice() {
    if (!built || !built.office) return;
    const o = built.office;
    o.lights.forEach(l => { l.intensity = office.lights ? 1.4 : 0; });
    o.lightM.emissiveIntensity = office.lights ? 2 : 0.02;
    stripCol.setRGB(office.rgb[0] / 255, office.rgb[1] / 255, office.rgb[2] / 255, THREE.SRGBColorSpace);
    if (office.strip) o.stripM.color.copy(stripCol).multiplyScalar(1.6); else o.stripM.color.setRGB(0.03, 0.03, 0.035);
    o.glowM.color.copy(stripCol).multiplyScalar(office.strip ? 0.9 : 0);
    if (o.wallGlowM) o.wallGlowM.color.copy(stripCol).multiplyScalar(office.strip ? 0.7 : 0);
    o.wash.forEach((l, i) => { l.color.copy(stripCol); l.intensity = office.strip ? (i < 2 ? 1.6 : 0.8) : 0; });
    ambient();
  }
  // the building's rooms: ceiling lights, LED strips and their colour, each set from the panel by the room's door and
  // kept in this browser. In the theater, the lights off start the projector.
  const ROOMS_PREF = 'hl-r3d-rooms';
  const roomPref = (() => { try { const v = JSON.parse(localStorage.getItem(ROOMS_PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } })();
  function roomState(id) {
    const r = built && built.rooms && built.rooms[id]; if (!r) return null;
    const v = roomPref[id] || {};
    return { lights: 'lights' in v ? !!v.lights : r.def.lights, strip: 'strip' in v ? !!v.strip : r.def.strip,
      rgb: Array.isArray(v.rgb) && v.rgb.length === 3 ? v.rgb.map(n => Math.max(0, Math.min(255, n | 0))) : r.def.rgb.slice() };
  }
  function paintRooms() { if (!built || !built.rooms) return; Object.keys(built.rooms).forEach(id => built.rooms[id].apply(roomState(id))); }
  function setRoom(id, patch) {
    const st = roomState(id); if (!st) return null;
    if (patch) {
      if ('lights' in patch) st.lights = !!patch.lights;
      if ('strip' in patch) st.strip = !!patch.strip;
      if (Array.isArray(patch.rgb) && patch.rgb.length === 3) st.rgb = patch.rgb.map(n => Math.max(0, Math.min(255, Math.round(+n) || 0)));
      roomPref[id] = st; try { localStorage.setItem(ROOMS_PREF, JSON.stringify(roomPref)); } catch (e) { /* not kept */ }
      built.rooms[id].apply(st); render();
    }
    return { name: built.rooms[id].name, lights: st.lights, strip: st.strip, rgb: st.rgb.slice(), projector: id === 'theater' ? !st.lights : undefined };
  }
  function setOffice(patch) {
    if (patch) {
      if ('lights' in patch) office.lights = !!patch.lights;
      if ('strip' in patch) office.strip = !!patch.strip;
      if (Array.isArray(patch.rgb) && patch.rgb.length === 3) office.rgb = patch.rgb.map(n => Math.max(0, Math.min(255, Math.round(+n) || 0)));
      try { localStorage.setItem(OFFICE_PREF, JSON.stringify(office)); } catch (e) { /* not kept */ }
      paintOffice(); render();
    }
    return { lights: office.lights, strip: office.strip, rgb: office.rgb.slice() };
  }
  // faults blink; the panel's numbers move a little
  setInterval(() => {
    if (!built || !host.offsetParent) return;
    if (worst() === 'fault') { blink = !blink; paintLeds(); paintRoomStatus(); render(); } else if (blink) { blink = false; paintLeds(); paintRoomStatus(); render(); }
  }, 450);
  // the TV outside: a dark dashboard with the same numbers, redrawn every 2 seconds
  const hist = { kw: [], cold: [], hot: [] };
  function drawDash() {
    if (!built || !built.dash) return;
    const s = snapshot(), { c, t } = built.dash, g = c.getContext('2d'), W = c.width, H = c.height;
    const F = (px, w = 400) => `${w} ${px}px Ubuntu, "Helvetica Neue", Arial, sans-serif`;
    const COL = { ok: '#3d8eff', warn: '#ff8833', fault: '#f2495c' }, txt = '#d8d9da', mute = '#8e8e8e';
    g.fillStyle = '#111217'; g.fillRect(0, 0, W, H);
    g.fillStyle = txt; g.font = F(22, 500); g.fillText('Homelab  /  Datacenter overview', 24, 34);
    g.font = F(15); g.fillStyle = mute; const now = new Date().toLocaleTimeString('en-GB');
    g.textAlign = 'right'; g.fillText(`Last 3 minutes   ·   refresh 2s   ·   ${now}`, W - 24, 32); g.textAlign = 'left';
    const panel = (x, y, w, h, title) => { g.fillStyle = '#181b1f'; g.fillRect(x, y, w, h); g.strokeStyle = '#2a2d32'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); g.fillStyle = txt; g.font = F(15, 500); g.fillText(title, x + 12, y + 24); };
    const gap = 14, pw = (W - 24 * 2 - gap * 5) / 6;
    const pue = 1 + 1 / 3.4 + 0.02 + 0.03 * s.load;
    const stats = [
      ['Status', s.worst === 'ok' ? 'OK' : s.worst === 'warn' ? 'WARNING' : 'FAULT', COL[s.worst], true],
      ['IT power', s.kw.toFixed(1) + ' kW', COL.ok], ['PUE', pue.toFixed(2), COL.ok],
      ['Cold aisle', s.cold.toFixed(1) + ' °C', s.cold > 27 ? COL.fault : s.cold > 25 ? COL.warn : COL.ok],
      ['Hot aisle', s.hot.toFixed(1) + ' °C', s.hot > 45 ? COL.fault : s.hot > 40 ? COL.warn : COL.ok],
      ['Load', s.load ? 'Full' : 'Idle', s.load ? COL.warn : COL.ok],
    ];
    stats.forEach(([title, val, col, fill], i) => {
      const x = 24 + i * (pw + gap), y = 56, h = 120;
      panel(x, y, pw, h, title);
      if (fill) { g.fillStyle = col; g.fillRect(x + 1, y + 34, pw - 2, h - 35); g.fillStyle = '#fff'; } else g.fillStyle = col;
      g.font = F(val.length > 8 ? 30 : 40, 500); g.textAlign = 'center'; g.fillText(val, x + pw / 2, y + 92); g.textAlign = 'left';
    });
    const chart = (x, y, w, h, title, series, unit) => {
      panel(x, y, w, h, title);
      const px0 = x + 52, px1 = x + w - 14, py0 = y + 40, py1 = y + h - 34, all = series.flatMap(se => se.v);
      let lo = Math.min(...all), hi = Math.max(...all); if (!isFinite(lo)) { lo = 0; hi = 1; }
      const pad = Math.max(1, (hi - lo) * 0.2); lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
      g.font = F(12); g.fillStyle = mute; g.strokeStyle = '#25282d';
      for (let k = 0; k <= 4; k++) { const yy = py1 - (py1 - py0) * k / 4, v = lo + (hi - lo) * k / 4; g.beginPath(); g.moveTo(px0, yy); g.lineTo(px1, yy); g.stroke(); g.textAlign = 'right'; g.fillText(v.toFixed(0) + unit, px0 - 6, yy + 4); g.textAlign = 'left'; }
      ['-3m', '-2m', '-1m', 'now'].forEach((l, k) => { g.fillText(l, px0 + (px1 - px0) * k / 3 - (k === 3 ? 22 : 8), py1 + 18); });
      series.forEach(se => {
        if (se.v.length < 2) return;
        const pts = se.v.map((v, k) => [px1 - (px1 - px0) * (se.v.length - 1 - k) / 89, py1 - (py1 - py0) * (v - lo) / (hi - lo)]);
        const grd = g.createLinearGradient(0, py0, 0, py1); grd.addColorStop(0, se.c + '55'); grd.addColorStop(1, se.c + '00');
        g.beginPath(); g.moveTo(pts[0][0], py1); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(pts[pts.length - 1][0], py1); g.closePath(); g.fillStyle = grd; g.fill();
        g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = se.c; g.lineWidth = 2.5; g.stroke();
      });
      let lx = x + w - 14; g.font = F(13); g.textAlign = 'right';
      series.slice().reverse().forEach(se => { g.fillStyle = txt; g.fillText(se.name, lx, y + 24); lx -= g.measureText(se.name).width + 8; g.fillStyle = se.c; g.fillRect(lx - 14, y + 16, 14, 4); lx -= 26; });
      g.textAlign = 'left';
    };
    const cw = (W - 48 - gap) / 2;
    chart(24, 190, cw, 250, 'IT power', [{ name: 'kW', c: '#3d8eff', v: hist.kw.length ? hist.kw : [s.kw] }], '');
    chart(24 + cw + gap, 190, cw, 250, 'Aisle temperatures', [{ name: 'Cold', c: '#5794f2', v: hist.cold.length ? hist.cold : [s.cold] }, { name: 'Hot', c: '#ff8833', v: hist.hot.length ? hist.hot : [s.hot] }], '°');
    // alerts table and devices by state
    const ax = 24, ay = 454, aw = W - 48 - gap - 330, ah = H - ay - 20;
    panel(ax, ay, aw, ah, `Alerts (${s.issues.length})`);
    g.font = F(13); g.fillStyle = mute; ['Severity', 'Device', 'Problem', 'Where'].forEach((h, k) => g.fillText(h, ax + [14, 110, 520, aw - 140][k], ay + 52));
    if (!s.issues.length) { g.fillStyle = COL.ok; g.font = F(18); g.fillText('No alerts. Everything is fine.', ax + 14, ay + 92); }
    s.issues.slice(0, 5).forEach((i, k) => {
      const y = ay + 80 + k * 30; g.fillStyle = k % 2 ? '#1c1f24' : '#20242a'; g.fillRect(ax + 6, y - 18, aw - 12, 28);
      g.fillStyle = COL[i.level]; g.fillRect(ax + 14, y - 12, 72, 18); g.fillStyle = '#fff'; g.font = F(12, 500); g.fillText(i.level === 'fault' ? 'CRITICAL' : 'WARNING', ax + 19, y + 1);
      g.fillStyle = txt; g.font = F(14); g.fillText(i.name.length > 46 ? i.name.slice(0, 45) + '…' : i.name, ax + 110, y + 1); g.fillText(i.issue, ax + 520, y + 1);
      g.fillStyle = mute; g.fillText(`${i.rackName}, U${i.u}`, ax + aw - 140, y + 1);
    });
    const bx = ax + aw + gap, bw = 330;
    panel(bx, ay, bw, ah, 'Devices by state');
    const nW = s.issues.filter(i => i.level === 'warn').length, nF = s.issues.filter(i => i.level === 'fault').length, nO = s.devices - nW - nF;
    [['OK', nO, COL.ok], ['Warning', nW, COL.warn], ['Fault', nF, COL.fault]].forEach(([l, n, col], k) => {
      const y = ay + 60 + k * 50; g.fillStyle = txt; g.font = F(14); g.fillText(l, bx + 14, y + 14);
      g.fillStyle = '#25282d'; g.fillRect(bx + 100, y, bw - 170, 20); g.fillStyle = col; g.fillRect(bx + 100, y, (bw - 170) * (s.devices ? n / s.devices : 0), 20);
      g.fillStyle = col; g.font = F(20, 500); g.textAlign = 'right'; g.fillText(String(n), bx + bw - 14, y + 17); g.textAlign = 'left';
    });
    t.needsUpdate = true;
  }
  setInterval(() => {
    if (!host.offsetParent) return;
    const s = snapshot(); ['kw', 'cold', 'hot'].forEach(k => { hist[k].push(s[k]); if (hist[k].length > 90) hist[k].shift(); });
    drawDash(); drawBoards(); render(); tellStatus();
  }, 2000);
  // the SIEM and the production cluster boards on the TV wall
  function drawBoards() {
    if (!built || !built.siem) return;
    const s = snapshot();
    drawSiem(built.siem.c, s); built.siem.t.needsUpdate = true;
    drawK8s(built.k8s.c, s, typeof AI_ON !== 'undefined' && !!AI_ON); built.k8s.t.needsUpdate = true;
    const racks = plan ? plan.racks.map(r => ({ id: r.id, name: r.label.split(' · ')[0], units: typeof RACK_U !== 'undefined' ? RACK_U : 42,
      devices: r.devices.filter(d => d.kind !== 'blank').map(d => ({ id: d.id, u: d.u, h: d.h || 1, kind: d.kind, name: d.name || '' })) })) : [];
    if (built.coldMon) { drawColdAisle(built.coldMon.c, s, racks, doorState.glass.o > 0.05 || doorState.hot.o > 0.05); built.coldMon.t.needsUpdate = true; }
    if (built.bayMon) { // racks 4 to 6, in the rack bay, with their real devices
      const bay = plan.bay.map(r => ({ id: r.id, name: r.label.split(' · ')[0], units: typeof RACK_U !== 'undefined' ? RACK_U : 42, devices: r.devices.filter(d => d.kind !== 'blank').map(d => ({ id: d.id, u: d.u, h: d.h || 1, kind: d.kind, name: d.name || '' })) }));
      drawColdAisle(built.bayMon.c, s, bay, doorState.glass.o > 0.05 || doorState.hot.o > 0.05); built.bayMon.t.needsUpdate = true; }
    if (built.hotMon) { drawHotAisle(built.hotMon.c, s, racks, typeof AI_ON !== 'undefined' && !!AI_ON); built.hotMon.t.needsUpdate = true; }
    if (built.energyMon) { drawEnergy(built.energyMon.c, s, typeof AI_ON !== 'undefined' && !!AI_ON, econ()); built.energyMon.t.needsUpdate = true; }
  }
  // the electricity figures from the parts list, with the AI switch applied: the tariff, the kWh a month before solar,
  // and what the solar costs: the roof kit (battery, inverter, panels, mounting), the field with its battery (F lines) and
  // the rest of the building's roof (BR lines on the building's list)
  function econ() {
    const items = typeof bomItems === 'function' ? bomItems() : [], elec = items.filter(i => i.per === 'month' && /electricity/i.test(i.item || ''));
    const tariff = +((elec.find(i => i.ref === 'X1') || elec[0] || {}).unit) || 0.22;
    const kit = items.filter(i => ['P7', 'P8', 'P9', 'P10'].includes(i.ref) || /^F\d+$/.test(i.ref)).reduce((a, i) => a + (+i.qty || 0) * (+i.unit || 0), 0);
    const roof = typeof bldgItems === 'function' ? bldgItems().filter(i => /^BR\d+$/.test(i.ref)).reduce((a, i) => a + (+i.qty || 0) * (+i.unit || 0), 0) : 0; // the rest of the roof, on the building's list
    return { tariff, monthKwh: elec.reduce((a, i) => a + (+i.qty || 0), 0) || 6850, kit: (kit || 82940) + roof };
  }
  // the CCTV: each camera renders the scene into its feed, leaving out the feeds themselves and the floor's reflection
  // the monitor shows four of the cameras at a time, the next four every minute or on a click. Each feed is a scene pass,
  // so one feed is redrawn every quarter second (each still once a second), and only when you are near enough to read it
  let cctvPage = 0, cctvTurn = Date.now() + 60000, cctvN = 0;
  const cctvPageCams = () => built.cctvCams.slice(cctvPage * 4, cctvPage * 4 + 4);
  function cctvNext() { cctvPage = (cctvPage + 1) % Math.ceil(built.cctvCams.length / 4); cctvTurn = Date.now() + 60000; cctvTick(true); }
  function cctvTick(all) {
    if (!built || !built.cctvFeeds || !host.offsetParent || document.hidden) return;
    if (Date.now() >= cctvTurn) { cctvNext(); return; }
    if (all !== true && built.cctvFeeds[0].mesh.getWorldPosition(new THREE.Vector3()).distanceTo(camera.position) > 8) return;
    const feeds = built.cctvFeeds, cams = cctvPageCams(), rv = built.refl ? built.refl.visible : false, prev = renderer.getRenderTarget();
    feeds.forEach(f => { f.mesh.visible = false; }); if (built.refl) built.refl.visible = false;
    (all === true ? [0, 1, 2, 3] : [cctvN++ % 4]).forEach(i => { if (cams[i]) { renderer.setRenderTarget(feeds[i].rt); renderer.render(scene, cams[i]); } });
    renderer.setRenderTarget(prev); feeds.forEach((f, i) => { f.mesh.visible = !!cams[i]; }); if (built.refl) built.refl.visible = rv;
    if (all === true || cctvN % 4 === 0) { drawCctv(built.cctv.c, cams.map(c => c.name), cctvPage * 4 + 1, built.cctvCams.length); built.cctv.t.needsUpdate = true; }
    render();
  }
  setInterval(cctvTick, 250);
  const pickCctv = (x, y, d) => !!built && !!built.cctvFeeds && pickIn(built.cctvFeeds.map(f => f.mesh), x, y, d);
  const cctvTip = () => `Cameras ${cctvPage * 4 + 1}–${Math.min(built.cctvCams.length, cctvPage * 4 + 4)} of ${built.cctvCams.length} · click for the next four`;


  const ro = new ResizeObserver(() => { const w = W0(), h = H0(); if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); });
  ro.observe(host);

  await build();
  loadState.cb = null; if (ui.onProgress) ui.onProgress(1);
  setView('glass', true);
  simTick(); loadTick();
  return {
    office: setOffice, // the office lights: office() reads them, office({ lights, strip, rgb: [r, g, b] }) changes them
    room: setRoom,     // a building room's lights the same way: room(id), room(id, { lights, strip, rgb })
    rooms: () => (built && built.rooms ? Object.keys(built.rooms) : []),
    rebuild: async () => { const pos = camera.position.clone(), tgt = controls.target.clone(); await build(); camera.position.copy(pos); controls.target.copy(tgt); controls.update(); render(); },
    setView,
    sound,
    setLights, lights: () => lightsOn,
    clearStatus, status: snapshot,
    fix: id => { statusMap.delete(id); paintStatus(); },
    fault: (id, level) => { statusMap.set(id, { level, issue: pickIssue(level), since: Date.now() }); paintStatus(); }, // for tests
    walk: on => walkMode(on),
    place: (x, z, y, tilt, at = 0) => { if (mode !== 'walk') return; sitting = null; ground = level = groundAt(x, z, at); camera.position.set(x, ground + EYE, z); yaw = y || 0; pitch = tilt || 0; const p = { x, z }; resolve(p, BODY, ground + 0.1, ground + 1.8, true); camera.position.x = p.x; camera.position.z = p.z; applyLook(); render(); centreTip(); }, // for tests
    sit: () => { const s = pickSeat(); if (s) sit(s); return s && s.name; }, // for tests: sit on the seat in view
    seated: () => sitting && sitting.name,
    stand: () => { if (sitting) standUp(); }, // for tests
    walking: () => mode === 'walk',
    move: (dx, dz) => { const c = camera.position, p = { x: c.x, z: c.z }; moveBy(p, dx, dz, BODY, 0.1, 1.8, true); c.x = p.x; c.z = p.z; ground = level; c.y = level + EYE; render(); return [p.x, p.z, level]; }, // for tests: walk by (dx, dz) as W would, and the floor you end on
    door: (id, open) => { if (doorState[id] && !!doorState[id].want !== !!open) toggleDoor(id); },
    doorOpen: id => doorState[id] && doorState[id].o,
    setCut: on => { cut = on; render(); },
    setAir: on => { air = on; render(); },
    camera: () => ({ pos: camera.position.toArray(), target: controls.target.toArray(), mode }),
    snapshot: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    stats: () => { const t0 = performance.now(); renderer.render(scene, camera); const ms = performance.now() - t0, i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, ms: Math.round(ms) }; }, // for tests
    render,
  };
}
