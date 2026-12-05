// The rest of the building around the office and the server room (building.js has the layout): the hall with the pool
// table, the games table and the corner sofa; a 2 m hallway to the home theater, the music room, the WC and the kitchen;
// the power room; the open courtyard; the outdoor AC units on the north wall; the outside walls, the roof with its solar, and the ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// a copy of a loaded model. A skinned mesh's plain clone still follows the original's bones, which are not in the
// scene, so it draws at the origin whatever its position: bind each copy to its own copied bones
export function cloneModel(src) {
  const m = src.clone(true), byName = {};
  m.traverse(o => { if (o.isBone) byName[o.name] = o; });
  m.traverse(o => { if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map(b => byName[b.name] || b), o.skeleton.boneInverses), o.bindMatrix); });
  return m;
}

export async function buildBuilding(ctx) {
  const { sc, keep, mat, box, plane, tex, noise, loadModel, plan, CEIL, doorNames } = ctx;
  const L = bldgLayout(plan.p.W, plan.D), { RW, BZ, zS, xW, xE } = L, R = id => L.room(id);
  keep.bldg = L; keep.roof = []; keep.bldgLights = [];
  const before = new Set(sc.children);
  const solids = keep.extraSolids;
  const seg = (ax, az, bx, bz, t = 0.06, y1 = 3) => solids.push({ ax, az, bx, bz, t, y0: 0, y1, walkOnly: true });
  const rect = (x0, x1, z0, z1, y1, exits) => solids.push({ box: true, x0, x1, z0, z1, y0: 0, y1, exits });
  const info = (obj, text, sub) => { if (!obj) return; const list = []; obj.traverse(o => { if (o.isMesh || o.isInstancedMesh) list.push(o); }); keep.info.push({ list, text, sub }); };
  const cnv = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return tex(c, srgb); };
  const rep = (t, rx, ry) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const grp = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; sc.add(g); return g; };
  const gbox = (g, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const TOPX = CEIL + 0.6; // outside walls: up past the roof slab to the top of the parapet

  // ---------- materials ----------
  const paintM = mat(0xeeebe4, 0.92), extM = mat(0xe2ddd1, 0.95), alu = mat(0x2a2c30, 0.35, 0.8), wood = mat(0xf2efe8, 0.6);
  const oakT = cnv(1024, 1024, g => { for (let y = 0; y < 1024; y += 64) for (let x = -Math.random() * 300; x < 1024; x += 350 + Math.random() * 150) { const l = 120 + Math.random() * 40; g.fillStyle = `rgb(${l + 40},${l + 8},${l - 40})`; g.fillRect(x, y, 500, 63); } });
  const oakM = r => mat(0xffffff, 0.5, 0, { map: rep(oakT.clone(), r[0], r[1]) });
  const concT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#8f8c86'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.05, 30000); });
  const tileT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#cfccc6'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.03, 8000); g.fillStyle = '#9d9a94'; for (let k = 0; k <= 512; k += 128) { g.fillRect(k - 2, 0, 4, h); g.fillRect(0, k - 2, w, 4); } });
  const carpetT = cnv(256, 256, (g, w, h) => { g.fillStyle = '#2b2326'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08, 9000); });
  const fabricT = cnv(256, 256, (g, w, h) => { g.fillStyle = '#26272c'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.06, 6000); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 3, h); });
  const gravelT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#9b958a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const l = 110 + Math.random() * 110; g.fillStyle = `rgb(${l},${l - 4},${l - 12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 0, 7); g.fill(); } });
  const grassT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#3b4a2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(${40 + Math.random() * 60},${60 + Math.random() * 60},${20 + Math.random() * 30},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); } });

  // ---------- the ground and the floors ----------
  const cx = (xW + xE) / 2, cz = (BZ + zS) / 2;
  // the grass in four pieces round a hole where the hall's lounge is sunk below it, its texture lined up across them
  { const k = 40 / 140, X0 = cx - 70, X1 = cx + 70, Z0 = cz - 70, Z1 = cz + 70, h = L.pit;
    const piece = (x0, x1, z0, z1) => { const t = rep(grassT.clone(), (x1 - x0) * k, (z1 - z0) * k); t.offset.set((x0 - X0) * k, (Z1 - z1) * k);
      plane(x1 - x0, z1 - z0, mat(0xffffff, 1, 0, { map: t }), (x0 + x1) / 2, -0.02, (z0 + z1) / 2, -Math.PI / 2); };
    piece(X0, X1, Z0, h.z0); piece(X0, X1, h.z1, Z1); piece(X0, h.x0, h.z0, h.z1); piece(h.x1, X1, h.z0, h.z1); }
  const floor = (rm, m) => plane(rm.x1 - rm.x0 + 0.12, rm.z1 - rm.z0 + 0.12, m, (rm.x0 + rm.x1) / 2, 0.003, (rm.z0 + rm.z1) / 2, -Math.PI / 2);
  const ceiling = (rm, m) => keep.slab.push(plane(rm.x1 - rm.x0 + 0.12, rm.z1 - rm.z0 + 0.12, m, (rm.x0 + rm.x1) / 2, CEIL, (rm.z0 + rm.z1) / 2, Math.PI / 2));
  const ceilM = mat(0xf1f1ee, 0.9, 0, { side: THREE.DoubleSide });
  { const h = R('hall'), p = L.pit, conc = (x0, x1, z0, z1) => plane(x1 - x0, z1 - z0, mat(0xffffff, 0.45, 0, { map: rep(concT.clone(), (x1 - x0) / 2, (z1 - z0) / 2) }), (x0 + x1) / 2, 0.003, (z0 + z1) / 2, -Math.PI / 2);
    conc(h.x0 - 0.06, h.x1 + 0.06, h.z0 - 0.06, p.z0); conc(h.x0 - 0.06, p.x0, p.z0, h.z1 + 0.06); } // the hall's floor, round the sunken lounge
  floor(R('hallway'), oakM([1, 6]));
  floor(R('music'), oakM([2, 1.4]));
  floor(R('av'), mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 6, 2) }));
  floor(R('theater'), mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 8, 8) }));
  floor(R('wc'), mat(0xffffff, 0.35, 0, { map: rep(tileT.clone(), 2.5, 2) }));
  floor(R('kitchen'), mat(0xffffff, 0.4, 0, { map: rep(tileT.clone(), 2.5, 3) }));
  floor(R('pass'), oakM([1, 1]));
  floor(R('storage'), mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }));
  floor(R('power'), mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }));
  floor(R('yard'), mat(0xffffff, 1, 0, { map: rep(gravelT, 2, 3) }));
  ['hall', 'hallway', 'av', 'music', 'wc', 'pass', 'kitchen', 'storage', 'power'].forEach(id => ceiling(R(id), ceilM));

  // ---------- walls, painted room by room ----------
  // A palette from the office's sage: sand and a terracotta TV wall in the hall, sage in the hallway, teal in the music
  // room, cream in the kitchen (its units are red), olive in the WC, charcoal in the theater and the AV room, warm greys for storage and power
  const PAINT = { hall: 0xd8ccb5, 'hall:S': 0xc27e5c, hallway: 0xa9b59b, pass: 0xa9b59b, music: 0x6f8f8a, theater: 0x23262c, av: 0x454b54,
    wc: 0x97a184, kitchen: 0xe4d7c0, storage: 0xb9b1a3, power: 0xc3c9bd, office: 0x8e9c88, radio: 0x8e9c88 };
  const paintMs = {}, paintM2 = key => paintMs[key] || (paintMs[key] = mat(PAINT[key], 0.9));
  const roomAt = (x, z) => { const r = L.rooms.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); if (r) return r.id;
    return x < xW - 0.02 || x > xE + 0.02 || z < BZ - 0.02 || z > zS + 0.02 ? 'out' : null; };
  // the paint of the room at a point, `side` naming which of that room's walls this is (N, S, E or W)
  const paintAt = (x, z, side, along) => { let id = roomAt(x, z);
    // inside a crossing wall (a jamb's last few centimetres): take the room just past it along this wall
    for (const o of [0.2, -0.2]) if (!id) id = along === 'z' ? roomAt(x, z + o) : roomAt(x + o, z);
    if (id === 'out' || id === 'yard') return extM; if (!id || !(id in PAINT)) return paintM;
    return PAINT[id + ':' + side] !== undefined ? paintM2(id + ':' + side) : paintM2(id); };
  // one piece of wall as two half-thickness skins, each painted for the room on its side; above the ceiling, render
  function paintPiece(along, at, t, p, q, y0, y1) {
    if (q - p < 0.005 || y1 - y0 < 0.005) return;
    if (y0 < CEIL && y1 > CEIL + 0.005) { paintPiece(along, at, t, p, q, y0, CEIL); paintPiece(along, at, t, p, q, CEIL, y1); return; }
    const mid = (p + q) / 2, hy = y1 - y0, yc = (y0 + y1) / 2, o = t / 2 + 0.04;
    for (const sd of [-1, 1]) {
      const m = y0 >= CEIL ? extM : along === 'z' ? paintAt(at + sd * o, mid, sd < 0 ? 'E' : 'W', 'z') : paintAt(mid, at + sd * o, sd < 0 ? 'S' : 'N', 'x');
      if (along === 'z') box(t / 2, hy, q - p, m, at + sd * t / 4, yc, mid); else box(q - p, hy, t / 2, m, mid, yc, at + sd * t / 4);
    }
  }
  const edges = along => [...new Set(L.rooms.flatMap(r => along === 'z' ? [r.z0, r.z1] : [r.x0, r.x1]))].sort((u, v) => u - v);
  // a wall along z (at x = at, from z = a to b) or along x (at z = at, from x = a to b), with openings [p, q, top, sill];
  // m is a material for both faces, or 'paint' for each face in its room's colour
  function wall(along, at, a, b, t, m, openings = [], h = CEIL, block = true) {
    const cuts = m === 'paint' ? edges(along) : [];
    const piece = (p, q, y0, y1) => { if (q - p < 0.005 || y1 - y0 < 0.005) return;
      if (m === 'paint') { let s0 = p; for (const c of cuts.filter(c => c > p + 0.005 && c < q - 0.005).concat([q])) { paintPiece(along, at, t, s0, c, y0, y1); s0 = c; } return; }
      const mid = (p + q) / 2, hy = y1 - y0;
      if (along === 'z') box(t, hy, q - p, m, at, (y0 + y1) / 2, mid); else box(q - p, hy, t, m, mid, (y0 + y1) / 2, at); };
    const blocker = (p, q) => { if (block && q - p > 0.01) { if (along === 'z') seg(at, p, at, q, t / 2); else seg(p, at, q, at, t / 2); } };
    let s = a;
    for (const [p, q, top = 2.1, sill = 0] of openings.slice().sort((u, v) => u[0] - v[0])) { piece(s, p, 0, h); blocker(s, p); piece(p, q, top, h); if (sill) { piece(p, q, 0, sill); blocker(p, q); } s = q; }
    piece(s, b, 0, h); blocker(s, b);
  }
  const door = id => { const d = L.doors.find(q => q.id === id); return [d.a, d.b, d.kind === 'open' ? 2.4 : 2.1]; };
  const T = BLDG_WALL, X = BLDG_EXT;
  wall('z', -5.18, BZ, zS, T, 'paint', ['theater', 'av', 'music', 'wc', 'pass', 'kitchen'].map(door));
  [BZ + 10.06, BZ + 14.0].forEach(z => wall('x', z, xW, -5.24, T, 'paint'));
  wall('x', BZ + 16.16, -7.74, -5.24, T, 'paint'); wall('x', BZ + 17.28, -7.74, -5.24, T, 'paint');   // the passage between the WC and the kitchen
  wall('z', -7.80, BZ + 14.06, zS, T, 'paint', [door('storage')]);                                    // the storage room behind them
  { // the theater's back wall, with the projector's glass port from the AV room
    const pt = L.port, piece = (p, q, y0, y1) => paintPiece('x', pt.at, T, p, q, y0, y1);
    piece(xW, pt.a, 0, CEIL); piece(pt.b, -5.24, 0, CEIL); piece(pt.a, pt.b, 0, pt.y0); piece(pt.a, pt.b, pt.y1, CEIL);
    seg(xW, pt.at, -5.24, pt.at, T / 2);
    const pane = new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    [-0.03, 0.03].forEach(o => plane(pt.b - pt.a, pt.y1 - pt.y0, pane, (pt.a + pt.b) / 2, (pt.y0 + pt.y1) / 2, pt.at + o));
  }
  wall('z', -3.06, BZ, 0, T, 'paint', [door('yard')]);
  wall('z', RW + 0.06, 0.12, 5.0, T, 'paint', [door('radio')]);           // the office and the radio shack
  wall('x', 0.06, RW, xE, T, 'paint', [door('radiopower')]);               // the radio shack and the power room
  wall('z', -0.07, BZ, 0, T, extM, [], CEIL, false);         // the server room's walls, seen from the courtyard
  wall('z', RW + 0.07, BZ, 0, T, 'paint', [], CEIL, false); // and from the power room
  wall('x', BZ - 0.135, xW - X, -3.0, X, 'paint', [], TOPX);
  wall('x', BZ - 0.135, -0.13, xE + X, X, 'paint', [], TOPX);
  wall('z', xW - X / 2, BZ - 0.26, zS + X, X, 'paint', [], TOPX);
  wall('x', zS + X / 2, xW - X, -3.0, X, 'paint', [door('exit')], TOPX);
  wall('z', xE + X / 2, BZ - 0.26, 0, X, 'paint', [door('power')], TOPX);
  wall('z', xE + 0.185, 0, 5.12, 0.13, extM, [], TOPX, false); // the office's outside skin
  wall('z', xE + X / 2, 5.0, zS + X, X, 'paint', [door('entry')], TOPX);
  // the hall's south wall, with its windows: a pane in an aluminium frame and a sill board inside
  { const { sill, head, at } = L.win;
    wall('x', zS + X / 2, -3.0, xE + X, X, 'paint', at.map(([a, b]) => [a, b, head, sill]), TOPX);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.05, transparent: true, opacity: 0.12, envMapIntensity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    const sillM = mat(0xf3f1ec, 0.6), zc = zS + X / 2;
    at.forEach(([a, b]) => { const w = b - a, h = head - sill, mx = (a + b) / 2, my = (sill + head) / 2;
      plane(w, h, glass, mx, my, zc);
      box(w, 0.06, 0.08, alu, mx, sill + 0.03, zc); box(w, 0.06, 0.08, alu, mx, head - 0.03, zc);
      [a + 0.03, mx, b - 0.03].forEach(x => box(0.06, h, 0.08, alu, x, my, zc));
      box(w + 0.1, 0.03, 0.16, sillM, mx, sill - 0.01, zS + 0.05); });
  }
  // the courtyard: open to the sky, screened to the north by timber louvres
  {
    const lou = cnv(512, 256, (g, w, h) => { g.fillStyle = '#3a2c20'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#8a6a48'; g.fillRect(0, y, w, 11); } });
    box(2.88, 1.9, 0.06, mat(0xffffff, 0.8, 0, { map: lou }), -1.56, 0.95, BZ - 0.12);
    seg(-3.0, BZ - 0.12, -0.12, BZ - 0.12, 0.05);
  }

  // ---------- the roof: a flat slab, a parapet, and the solar ----------
  {
    const slabM = mat(0x5a5d61, 0.9), y0 = CEIL + 0.02, th = 0.28;
    const slab = (x0, x1, z0, z1) => keep.roof.push(box(x1 - x0, th, z1 - z0, slabM, (x0 + x1) / 2, y0 + th / 2, (z0 + z1) / 2));
    slab(xW - X, -3.0, BZ - 0.26, zS + X); slab(-3.0, -0.13, 0, zS + X); slab(-0.13, xE + X, BZ - 0.26, zS + X);
    const roofTop = y0 + th, r = L.roof;
    const cellT = cnv(256, 512, (g, w, h) => { g.fillStyle = '#0d1626'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a3b58'; g.lineWidth = 2; for (let x = 0; x <= w; x += w / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#b8bcc2'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
    const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(r.PW, 0.035, r.PL), mat(0xffffff, 0.25, 0.4, { map: cellT }), r.slots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    r.slots.forEach((s, i) => { e.set(0, 0, s.face === 'west' ? r.tilt : -r.tilt); q.setFromEuler(e); p.set(s.x, roofTop + 0.14 + r.PW / 2 * Math.sin(r.tilt), s.z); m4.compose(p, q, s1); panels.setMatrixAt(i, m4); });
    sc.add(panels); keep.roof.push(panels);
    // the frames under each tent's ridge
    const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.2, r.PL), alu, r.slots.length / 2 | 0);
    let k = 0; r.slots.forEach(s => { if (s.face === 'west' && k < rails.count) { p.set(s.x + r.tentW / 4, roofTop + 0.1, s.z); m4.compose(p, new THREE.Quaternion(), s1); rails.setMatrixAt(k++, m4); } });
    rails.count = k; sc.add(rails); keep.roof.push(rails);
    info({ traverse: f => f(panels) }, 'Roof solar', `${r.slots.length} panels, ${r.total} kWp: 30 × 450 W on the hybrid inverter, ${r.extra} × 620 W on their own inverter`);
    keep.roofTop = roofTop;
  }

  // ---------- lights: a few real ones, the downlights you see, and hidden LED coves, switched room by room ----------
  // Each room's lights belong to a group with its own light panel by the door (the scene keeps the switches): the
  // ceiling lights and downlights, and the LED strips in a cove round the top of the walls with their colour.
  const LNAME = { radio: 'Radio shack', hall: 'Hall', hallway: 'Hallway', theater: 'Theater', av: 'AV room', music: 'Music room', wc: 'WC', kitchen: 'Kitchen', storage: 'Storage', power: 'Power room' };
  const LDEF = { hall: [true, true, [255, 150, 60]], hallway: [true, true, [255, 196, 140]], theater: [false, true, [120, 80, 255]], av: [true, true, [0, 120, 255]],
    radio: [true, true, [255, 120, 40]], music: [true, true, [0, 200, 160]], wc: [true, true, [255, 196, 140]], kitchen: [true, true, [255, 170, 90]], storage: [true, false, [220, 230, 255]], power: [true, false, [200, 220, 255]] };
  const LGROUP = id => (id === 'pass' ? 'hallway' : id);
  // the glow a hidden strip throws: a soft band, brightest at its edge, added on top of whatever it falls on
  const bandT = cnv(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const glowMat = () => new THREE.MeshBasicMaterial({ map: bandT, color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  keep.rooms = {}; keep.lightPanel = keep.lightPanel || [];
  function lightRoom(id) {
    id = LGROUP(id); if (!LDEF[id]) return null;
    if (keep.rooms[id]) return keep.rooms[id];
    const [lights, strip, rgb] = LDEF[id], col = new THREE.Color();
    const r = keep.rooms[id] = { name: LNAME[id], def: { lights, strip, rgb }, lamps: [], base: [], discM: mat(0xffffff, 0.4, 0, { emissive: 0xffe2bf, emissiveIntensity: 2 }),
      stripM: new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), glowM: glowMat(), wash: [], extra: null };
    r.apply = st => {
      r.lamps.forEach((l, i) => { l.intensity = st.lights ? r.base[i] : 0; });
      r.discM.emissiveIntensity = st.lights ? 2 : 0.03;
      col.setRGB(st.rgb[0] / 255, st.rgb[1] / 255, st.rgb[2] / 255, THREE.SRGBColorSpace);
      if (st.strip) r.stripM.color.copy(col).multiplyScalar(1.6); else r.stripM.color.setRGB(0.03, 0.03, 0.035);
      r.glowM.color.copy(col).multiplyScalar(st.strip ? 0.85 : 0);
      r.wash.forEach(l => { l.color.copy(col); l.intensity = st.strip ? l.userData.base : 0; });
      if (r.extra) r.extra(st, col);
    };
    return r;
  }
  const downM = mat(0xffffff, 0.4, 0, { emissive: 0xffe2bf, emissiveIntensity: 2 });
  const disc = (x, z) => { const r = lightRoom(roomAt(x, z) || ''), d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), r ? r.discM : downM); d.rotation.x = Math.PI / 2; d.position.set(x, CEIL - 0.004, z); sc.add(d); keep.slab.push(d); };
  const lamp = (x, z, I = 1.3, dist = 9, color = 0xffd2a0, y = CEIL - 0.4) => { const l = new THREE.PointLight(color, I, dist, 1.6); l.position.set(x, y, z); sc.add(l); keep.bldgLights.push(l);
    const r = lightRoom(roomAt(x, z) || ''); if (r) { r.lamps.push(l); r.base.push(I); } return l; };
  const grid = (rm, nx, nz) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) disc(rm.x0 + (i + 0.5) * (rm.x1 - rm.x0) / nx, rm.z0 + (j + 0.5) * (rm.z1 - rm.z0) / nz); };
  grid(R('hall'), 4, 4); grid(R('hallway'), 1, 8); grid(R('wc'), 1, 1); grid(R('pass'), 2, 1); grid(R('kitchen'), 1, 2); grid(R('storage'), 1, 3); grid(R('power'), 1, 2); grid(R('music'), 2, 1); grid(R('av'), 2, 1); grid(R('radio'), 1, 2);
  { const h = R('hall'); lamp(h.x0 + (h.x1 - h.x0) * 0.3, (h.z0 + h.z1) / 2, 1.6, 11); lamp(h.x0 + (h.x1 - h.x0) * 0.75, (h.z0 + h.z1) / 2, 1.6, 11); }
  { const h = R('hallway'); lamp((h.x0 + h.x1) / 2, h.z0 + 5, 0.7, 7); lamp((h.x0 + h.x1) / 2, h.z1 - 5, 0.7, 7); }
  [['radio', 0.9], ['music', 1.1], ['av', 0.5], ['wc', 0.6], ['kitchen', 0.7], ['storage', 0.7, 0xeef3ff], ['power', 0.7, 0xeef3ff]].forEach(([id, I, col]) => { const m = R(id); lamp((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2, I, 7, col); });
  // the cove: a strip behind a lip 10 cm off the wall, so you see its glow on the ceiling and down the wall, not the strip
  const lipM = mat(0xf3f1ec, 0.6);
  function cove(id, rm, sides = 'NSEW', y = CEIL, lip = lipM) {
    const r = lightRoom(id); if (!r) return;
    const run = (len, horiz, cx, cz, inward) => {
      const ox = horiz ? 0 : inward, oz = horiz ? inward : 0;
      box(horiz ? len : 0.012, 0.012, horiz ? 0.012 : len, r.stripM, cx + ox * 0.035, y - 0.05, cz + oz * 0.035);
      box(horiz ? len : 0.02, 0.08, horiz ? 0.02 : len, lip, cx + ox * 0.1, y - 0.07, cz + oz * 0.1);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), r.glowM); // on the ceiling, its bright edge at the wall
      g.rotation.x = Math.PI / 2; g.rotation.z = horiz ? (inward > 0 ? Math.PI : 0) : (inward > 0 ? Math.PI / 2 : -Math.PI / 2);
      g.position.set(cx + ox * 0.25, y - 0.003, cz + oz * 0.25); sc.add(g); keep.slab.push(g);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.45), r.glowM); // and down the wall below it
      w.position.set(cx + ox * 0.006, y - 0.12 - 0.225, cz + oz * 0.006); w.rotation.y = horiz ? (inward > 0 ? 0 : Math.PI) : (inward > 0 ? Math.PI / 2 : -Math.PI / 2); sc.add(w);
    };
    const lx = rm.x1 - rm.x0 - 0.1, lz = rm.z1 - rm.z0 - 0.1, mx = (rm.x0 + rm.x1) / 2, mz = (rm.z0 + rm.z1) / 2;
    if (sides.includes('N')) run(lx, true, mx, rm.z0, 1); if (sides.includes('S')) run(lx, true, mx, rm.z1, -1);
    if (sides.includes('W')) run(lz, false, rm.x0, mz, 1); if (sides.includes('E')) run(lz, false, rm.x1, mz, -1);
  }
  ['pass', 'av', 'music', 'wc', 'kitchen', 'storage', 'power', 'radio'].forEach(id => cove(id, R(id)));
  // the hallway is open to the hall south of the office: no cove on that side, nor on the hall's west
  cove('hallway', R('hallway'), 'NSW'); cove('hallway', { ...R('hallway'), z1: 5.06 }, 'E');
  cove('hall', R('hall'), 'NES');
  // a light panel on the wall by each door, like the office's: it opens that room's lights and LED strips
  function panel(id, x, z, face) { // face: the direction the panel looks, '+x' or '-x'
    const c = document.createElement('canvas'); c.width = 180; c.height = 252; const g = c.getContext('2d');
    g.fillStyle = '#121418'; g.fillRect(0, 0, 180, 252);
    g.fillStyle = '#8d939a'; g.font = '500 17px Ubuntu, sans-serif'; g.textAlign = 'center'; g.fillText(LNAME[id].toUpperCase(), 90, 34);
    const glow = g.createRadialGradient(90, 98, 4, 90, 98, 46); glow.addColorStop(0, 'rgba(255,210,150,.95)'); glow.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = glow; g.fillRect(30, 40, 120, 120); g.fillStyle = '#ffd9a8'; g.beginPath(); g.arc(90, 96, 19, 0, 7); g.fill(); g.fillStyle = '#c9ccd1'; g.fillRect(82, 118, 16, 10);
    const rb = g.createLinearGradient(26, 0, 154, 0); ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7ff', '#5856d6', '#ff2d92'].forEach((col, i) => rb.addColorStop(i / 6, col));
    g.fillStyle = rb; g.fillRect(26, 172, 128, 12);
    g.fillStyle = '#c9ccd1'; g.font = '15px Ubuntu, sans-serif'; g.fillText(id === 'theater' ? 'Lights · projector' : 'Lights · LED', 90, 222);
    const scrT = tex(c), scrM = mat(0xffffff, 0.25, 0.05, { map: scrT, emissive: 0xffffff, emissiveMap: scrT, emissiveIntensity: 0.6 }), sg = face === '+x' ? 1 : -1;
    const frame = box(0.012, 0.152, 0.112, mat(0xf3f1ec, 0.5), x, 1.25, z);
    const scr = plane(0.09, 0.126, scrM, x + sg * 0.0065, 1.25, z, 0, sg * Math.PI / 2);
    frame.userData.room = scr.userData.room = id; keep.lightPanel.push(scr, frame);
  }
  { const dr = id => L.doors.find(q => q.id === id);
    [['theater', -5.256], ['av', -5.246], ['music', -5.246], ['wc', -5.246], ['kitchen', -5.246]].forEach(([id, x]) => panel(id, x, dr(id).a - 0.28, '-x'));
    panel('storage', -7.866, dr('storage').b + 0.28, '-x');
    panel('hallway', -5.114, dr('kitchen').b + 0.3, '+x');
    panel('radio', RW + 0.126, dr('radio').b + 0.28, '+x');
    panel('hall', xE - 0.006, dr('entry').b + 0.3, '-x');
    panel('power', xE - 0.006, dr('power').b + 0.3, '-x'); }

  // ---------- doors ----------
  // hinged doors: closed along the direction a0 (radians in the x–z plane), they swing by s × 90°
  const leafM = { wood: mat(0xf4f2ec, 0.55), steel: mat(0x6d7279, 0.45, 0.6), glass: new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }) };
  const handleM = mat(0xb8bcc2, 0.25, 1);
  function hinged(id, hx, hz, len, a0, s, kind = 'wood') {
    const g = grp(hx, 0, hz), m = leafM[kind];
    const leaf = gbox(g, len - 0.02, 2.06, 0.045, m, len / 2, 1.03, 0);
    if (kind === 'glass') { leaf.userData.pane = true; [0.03, len - 0.05].forEach(x => gbox(g, 0.05, 2.06, 0.05, alu, x, 1.03, 0)); gbox(g, len - 0.04, 0.08, 0.05, alu, len / 2, 0.04, 0); gbox(g, len - 0.04, 0.05, 0.05, alu, len / 2, 2.04, 0); }
    [-1, 1].forEach(sd => gbox(g, 0.12, 0.02, 0.02, handleM, len - 0.12, 1.02, sd * 0.04));
    keep.doors[id] = { obj: g, apply: o => { g.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: [hx, hz], len, top: 2.1, a0, s };
    doorNames[id] = L.doors.find(d => d.id === id).name;
  }
  const H = Math.PI / 2;
  // into the rooms off the hallway; hb: hinged at the south jamb instead of the north
  ['theater', 'av', 'music', 'wc', 'kitchen', 'pass'].forEach(id => { const d = L.doors.find(q => q.id === id); if (d.hb) hinged(id, -5.24, d.b, d.b - d.a, -H, -1); else hinged(id, -5.24, d.a, d.b - d.a, H, 1); });
  // the radio shack's doors, hinged on the left as you go through: in from the office, on into the power room
  { const d = L.doors.find(q => q.id === 'radio'); hinged('radio', RW + 0.12, d.a, d.b - d.a, H, -1); }
  { const d = L.doors.find(q => q.id === 'radiopower'); hinged('radiopower', d.a, 0, d.b - d.a, 0, -1, 'steel'); }
  { const d = L.doors.find(q => q.id === 'yard'); hinged('yard', -3.0, d.a, d.b - d.a, H, -1, 'steel'); }
  { const d = L.doors.find(q => q.id === 'exit'); hinged('exit', d.a, zS + X, d.b - d.a, 0, 1, 'glass'); }
  { const d = L.doors.find(q => q.id === 'entry'); hinged('entry', xE, d.a, d.b - d.a, H, 1, 'glass'); }
  { const d = L.doors.find(q => q.id === 'power'); hinged('power', xE + X, d.a, d.b - d.a, H, -1, 'steel'); }

  // ---------- models ----------
  // a copy of a model scaled to w × h × d metres (after turning it by `turn`), on the floor at (x, z), turned by ry
  async function placeSized(name, size, turn, x, z, ry = 0, y0 = 0) {
    let m; try { m = cloneModel(await loadModel(name)); } catch (e) { return null; }
    m.traverse(o => { if (o.isMesh) o.userData.shared = true; });
    m.rotation.y = turn;
    const fit = new THREE.Group(); fit.add(m); fit.updateMatrixWorld(true);
    let bb = new THREE.Box3().setFromObject(fit); const s = bb.getSize(new THREE.Vector3());
    if (size.length === 1) fit.scale.setScalar(size[0] / s.y); else if (typeof size[1] === 'string') fit.scale.setScalar(size[0] / s[size[1]]); else fit.scale.set(size[0] / s.x, size[1] / s.y, size[2] / s.z);
    fit.updateMatrixWorld(true);
    bb = new THREE.Box3().setFromObject(fit); const c = bb.getCenter(new THREE.Vector3()); fit.position.set(-c.x, -bb.min.y, -c.z);
    const holder = grp(x, y0, z, ry); holder.add(fit); return holder;
  }
  const sizeOf = o => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };
  // a wooden dining chair, its seat facing +z before turning by ry
  const chairM = mat(0x5b3d22, 0.6), seatM = mat(0x2d2a27, 0.85);
  // somewhere to sit: the point over the seat at floor height y, facing (dx, dz); the 3D view's E sits you there
  keep.seats = keep.seats || []; keep.floors = L.floors;
  // out: -1 for a chair pulled up to a desk, which you get up from backwards; or [dx, dz], where you stand up
  const seat = (x, z, y, dx, dz, name, out) => keep.seats.push({ x, z, y, yaw: Math.atan2(-dx, -dz), name, out });
  function diningChair(x, z, ry) { const g = grp(x, 0, z, ry); seat(x, z, 0, Math.sin(ry), Math.cos(ry), 'Chair');
    gbox(g, 0.44, 0.05, 0.44, seatM, 0, 0.46, 0); gbox(g, 0.44, 0.42, 0.04, chairM, 0, 0.7, -0.2);
    [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([a, b]) => gbox(g, 0.04, 0.44, 0.04, chairM, a, 0.22, b)); return g; }

  // ---------- the hall ----------
  const hall = R('hall');
  {
    // the pool table: an 8 ft table, its long side along the hall. The model's legs were shortened when it was packed
    // (its body and balls kept their shape) and its floating cue left out, so it scales evenly: balls stay round
    const { x: px, z: pz } = L.fit.pool;
    const pt = await placeSized('pool-table', [2.54, 'x'], 0, px, pz, H); // turned: its long side north–south
    if (pt) info(pt, 'Pool table, 8 ft', 'Slate bed, with 1.4 m of cue space all round');
    else box(1.42, 0.8, 2.54, mat(0x7a1f1f, 0.8), px, 0.4, pz);
    rect(px - 0.71, px + 0.71, pz - 1.27, pz + 1.27, 0.82);
    // a long lamp over it
    const lampM = mat(0x1d1e21, 0.4, 0.6), glowM = mat(0xffffff, 0.4, 0, { emissive: 0xfff0d8, emissiveIntensity: 2.5 });
    box(0.22, 0.08, 1.8, lampM, px, 1.75, pz); box(0.18, 0.01, 1.76, glowM, px, 1.705, pz);
    [-0.7, 0.7].forEach(dz => box(0.01, CEIL - 1.79, 0.01, lampM, px, (CEIL + 1.79) / 2, pz + dz));
    lamp(px, pz, 1.4, 5, 0xfff0d8, 1.55);

    // the games table: the oak table stretched to 2.4 × 1.2 m, its long side north–south, eight chairs
    const { x: gx, z: gz } = L.fit.games;
    const gt = await placeSized('oak-table', [2.4, 0.76, 1.2], Math.PI / 2, gx, gz, H);
    if (gt) info(gt, 'Games table', 'D&D and board games, eight seats'); else box(1.2, 0.76, 2.4, oakM([1, 1]), gx, 0.38, gz);
    rect(gx - 0.6, gx + 0.6, gz - 1.2, gz + 1.2, 0.8);
    // a board game set out in the middle of it: the "Ventis Mare Boardgame" model, 43 × 60 cm as modelled
    const bg = await placeSized('boardgame', [0.6, 'z'], 0, gx, gz, 0, 0.76);
    if (bg) info(bg, 'Board game', 'Ventis Mare, set out for the next session');
    const chair = diningChair;
    [-0.8, 0, 0.8].forEach(dz => { chair(gx - 0.95, gz + dz, H); chair(gx + 0.95, gz + dz, -H); });
    chair(gx, gz - 1.55, 0); chair(gx, gz + 1.55, Math.PI);
    rect(gx - 1.2, gx + 1.2, gz - 1.8, gz + 1.8, 0.6);

    // the lounge, sunk 40 cm (building.js: L.pit): two corner sofas, the second the mirror of the first, their chaises
    // pointing at the TV on the south wall; cube bookshelves behind the backs and down the west side
    const { P } = L.lounge, pit = L.pit, Y = pit.y;
    const lrect = (a0, a1, d0, d1, y1, exits) => { const [xa, za] = P(a1, d1), [xb, zb] = P(a0, d0); rect(xa, xb, za, zb, y1, exits); };
    for (const sd of [1, -1]) { // +1: the west sofa; -1: its mirror image to the east
      const [sx, sz] = P(sd * 1.67, 3.4);
      const sofa = await placeSized('corner-sofa', [3.34, 'z'], Math.PI, sx, sz, -H, Y);
      if (sofa) { if (sd < 0) { sofa.rotation.y = H; sofa.scale.x = -1; } info(sofa, 'Corner sofa', sd > 0 ? 'One of two, mirrored; facing the TV' : 'The mirror of the west one; facing the TV'); }
      else { const [fx, fz] = P(sd * 1.67, 4.15); box(3.3, 0.8, 1.0, mat(0x77736c, 0.9), fx, Y + 0.4, fz); }
      lrect(Math.min(0, sd * 3.34), Math.max(0, sd * 3.34), 3.65, 4.65, 0.8, ['z1']);
      lrect(Math.min(sd * 2.34, sd * 3.34), Math.max(sd * 2.34, sd * 3.34), 2.15, 3.65, 0.6, ['z1', sd > 0 ? 'x1' : 'x0']);
      [0.6, 1.6].forEach(a => seat(...P(sd * a, 4.15), Y, 0, 1, 'Corner sofa'));
      seat(...P(sd * 2.84, 3.4), Y, 0, 1, 'Chaise');
    }
    // the pit: its floor, its sides below the hall floor, and the two steps down at its south-west corner
    { const pm = paintM2('hall'), st = pit.step;
      plane(pit.x1 - pit.x0, pit.z1 - pit.z0, oakM([3, 3]), (pit.x0 + pit.x1) / 2, Y + 0.003, (pit.z0 + pit.z1) / 2, -Math.PI / 2);
      box(pit.x1 - pit.x0 + 0.12, -Y, 0.12, pm, (pit.x0 + pit.x1) / 2 - 0.06, Y / 2, pit.z0 - 0.06);
      box(0.12, -Y, pit.z1 - pit.z0, pm, pit.x0 - 0.06, Y / 2, (pit.z0 + pit.z1) / 2);
      box(0.06, -Y, pit.z1 - pit.z0, pm, pit.x1 + 0.03, Y / 2, (pit.z0 + pit.z1) / 2);
      box(pit.x1 - pit.x0, -Y, 0.06, paintM2('hall:S'), (pit.x0 + pit.x1) / 2, Y / 2, pit.z1 + 0.03);
      box(st.x1 - st.x0, st.y - Y, st.z1 - st.z0, oakM([0.3, 2]), (st.x0 + st.x1) / 2, (Y + st.y) / 2, (st.z0 + st.z1) / 2); }
    // the rug and a low coffee table between the chaises
    { const [rx, rz] = P(0, 3.0); plane(4.4, 3.2, mat(0x6b6157, 0.95), rx, Y + 0.006, rz, -Math.PI / 2); }
    { const [cx, cz] = P(0, 2.7), ct = await placeSized('coffee-table', [1.4, 0.4, 0.8], 0, cx, cz, 0, Y); // the model, made low: 1.4 × 0.8 m, 40 cm
      if (ct) info(ct, 'Coffee table', 'Between the two chaises'); else box(1.4, 0.35, 0.8, mat(0x4a3424, 0.55), cx, Y + 0.175, cz);
      lrect(-0.7, 0.7, 2.3, 3.1, 0.45); }
    // the TV: an 85" panel on the south wall at the pit's eye height, a long low console under it with the PS5 and the Steam Machine
    const [tvx, tvz] = P(0, 0.04), tvW = 1.89, tvH = 1.08;
    const game = cnv(1280, 720, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2b4b7a'); sky.addColorStop(0.55, '#e28b52'); sky.addColorStop(1, '#3a2a2a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d2433'; for (let i = 0; i < 9; i++) { const bx = i * 150 - 20, bh = 140 + (i * 53) % 160; g.fillRect(bx, h * 0.62 - bh, 120, bh + 400); }
      g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(w * 0.72, h * 0.42, 46, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(40, 40, 220, 14); g.fillStyle = '#7ee787'; g.fillRect(40, 40, 160, 14); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText('PRESS ANY BUTTON', w / 2 - 150, h - 60);
    });
    const tv = grp(tvx, Y + 1.15, tvz, Math.PI);
    tv.add(new THREE.Mesh(new THREE.PlaneGeometry(tvW, tvH), new THREE.MeshBasicMaterial({ map: game, toneMapped: false, color: 0xd6dade })));
    gbox(tv, tvW + 0.02, tvH + 0.02, 0.035, mat(0x0c0c0d, 0.4, 0.3), 0, 0, -0.02);
    info(tv, 'TV, 85"', 'PS5 and Steam Machine in the console under it');
    // the TV stand (the "TV Stand" model, 2 m wide) under it, and a floor-standing speaker either side, as in the
    // office, turned in towards the middle of the sofas
    const SH = 0.41; // the stand's height
    { const [kx, kz] = P(0, 0.3), st = await placeSized('tv-stand', [2.0, 'x'], 0, kx, kz, Math.PI, Y);
      if (st) info(st, 'TV stand', 'The PS5 and the Steam Machine on it'); else box(2.0, SH, 0.5, mat(0x3c2e22, 0.55), kx, Y + SH / 2, kz);
      lrect(-1.0, 1.0, 0.04, 0.56, SH + 0.05); }
    { const [ex, ez] = P(0, 4.0);
      for (const sd of [-1, 1]) { const [sx, sz] = P(sd * 1.45, 0.45), ry = Math.atan2(ex - sx, ez - sz);
        const sp = await placeSized('floor-speaker', [1.09], 0, sx, sz, ry, Y);
        if (sp) info(sp, 'Floor-standing speaker', 'One of a pair either side of the TV, the same as in the office');
        lrect(sd * 1.45 - 0.2, sd * 1.45 + 0.2, 0.25, 0.65, 1.09); } }
    // the consoles on the console: the "Ps5 & Gta VI" model (with its controller and a game) and the Steam Machine
    const ps5 = await placeSized('ps5', [0.39], 0, ...P(-0.55, 0.3), Math.PI, Y + SH);
    if (ps5) info(ps5, 'PlayStation 5 Pro', 'With a DualSense and a game');
    else { const g = grp(P(-0.5, 0.3)[0], Y + SH, P(-0.5, 0.3)[1]); gbox(g, 0.26, 0.39, 0.1, mat(0xf2f2f0, 0.35), 0, 0.195, 0); info(g, 'PlayStation 5 Pro', 'Two controllers'); }
    const sm = await placeSized('steam-machine', [0.16], 0, ...P(0.55, 0.3), Math.PI, Y + SH);
    if (sm) info(sm, 'Steam Machine', 'Valve’s living-room PC, with a Steam Controller');
    else { const g = grp(P(0.5, 0.3)[0], Y + SH, P(0.5, 0.3)[1]); gbox(g, 0.16, 0.156, 0.16, mat(0x17181b, 0.5, 0.2), 0, 0.078, 0); info(g, 'Steam Machine', 'Valve’s living-room PC, with a Steam Controller'); }
  }

  // ---------- the home bar, on the hall's east wall between the front door and the lounge ----------
  // shortcut: drawn counter, back bar, bottles and stools until its model arrives
  {
    const b = L.fit.bar, len = b.len;
    const wood = mat(0x3b2a1e, 0.5), topM = mat(0x1d1e21, 0.3, 0.2), steel = mat(0x8c9196, 0.3, 0.8), seatTop = mat(0x2d2a27, 0.7);
    const bottleM = [0x3e6b2e, 0x7a3a12, 0xd9d2c0, 0x2a4a7a, 0x6b1f2a].map(c => mat(c, 0.15, 0.1));
    const at = (u, n) => [b.x + u * b.u[0] + n * b.n[0], b.z + u * b.u[1] + n * b.n[1]]; // u along the counter, n towards the stools
    const bar = grp(b.x, 0, b.z, Math.atan2(-b.u[1], b.u[0])); // its local x runs along u, local z along n
    gbox(bar, len, 1.0, 0.55, wood, 0, 0.5, 0); gbox(bar, len + 0.06, 0.04, 0.64, topM, 0, 1.02, 0.03);
    gbox(bar, len, 0.9, 0.45, wood, 0, 0.45, -1.1); gbox(bar, len, 2.1, 0.04, wood, 0, 1.05, -1.35); // the back bar and its panel
    [1.5, 1.9].forEach((y, r) => { gbox(bar, len, 0.03, 0.24, wood, 0, y, -1.2);
      for (let k = 0; k < 14; k++) gbox(bar, 0.07, 0.26 + (k % 3) * 0.03, 0.07, bottleM[(k + r * 2) % bottleM.length], -len / 2 + 0.15 + k * (len - 0.3) / 13, y + 0.15 + (k % 3) * 0.015, -1.2); });
    info(bar, 'Home bar', 'Counter and back bar, three stools; a placeholder until its model');
    for (const n of [0, -1.1, -1.35]) { const [ax, az] = at(-len / 2, n), [bx, bz] = at(len / 2, n); seg(ax, az, bx, bz, n === 0 ? 0.3 : 0.24); }
    [-0.8, 0, 0.8].forEach(u => { const [x, z] = at(u, 0.6), st = grp(x, 0, z);
      gbox(st, 0.36, 0.06, 0.36, seatTop, 0, 0.75, 0); gbox(st, 0.05, 0.72, 0.05, steel, 0, 0.36, 0); gbox(st, 0.4, 0.02, 0.4, steel, 0, 0.01, 0); gbox(st, 0.3, 0.02, 0.3, steel, 0, 0.3, 0);
      rect(x - 0.18, x + 0.18, z - 0.18, z + 0.18, 0.8); seat(x, z, 0.3, -b.n[0], -b.n[1], 'Bar stool'); });
  }

  // ---------- a sim racing rig with its PC, two arcade cabinets behind it, west of the lounge ----------
  {
    for (const [x, z] of L.fit.arcades) {
      const a = await placeSized('arcade', [1.8], 0, x, z, H); // the model's front is its +x side: turned to face north
      if (a) info(a, 'Arcade cabinet', 'Defender-style upright, one of two'); else box(0.72, 1.8, 0.86, mat(0x202124, 0.5), x, 0.9, z);
      rect(x - 0.36, x + 0.36, z - 0.43, z + 0.43, 1.8);
    }
    const { rig, pc } = L.fit;
    const r = await placeSized('sim-rig', [1.65, 'x'], 0, rig.x, rig.z, Math.PI); // the model's seat is at its -z end
    if (r) info(r, 'Sim racing rig', 'Cockpit, wheel, pedals and screens; its PC beside it'); else box(1.65, 1.2, 1.9, mat(0x202124, 0.5), rig.x, 0.6, rig.z);
    rect(rig.x - 0.83, rig.x + 0.83, rig.z - 0.95, rig.z + 0.95, 1.4);
    seat(rig.x, rig.z + 0.35, 0, 0, -1, 'Sim racing seat', [1.1, 0]); // out to its east side
    const t = await placeSized('pc-case', [0.47], Math.PI, pc.x, pc.z, -H);
    if (t) info(t, 'Gaming PC', 'Runs the sim rig'); else box(0.66, 0.47, 0.2, mat(0x2a2c30, 0.4, 0.7), pc.x, 0.235, pc.z);
    rect(pc.x - 0.33, pc.x + 0.33, pc.z - 0.1, pc.z + 0.1, 0.5);
  }

  // ---------- the office sofa, on its east wall facing the room ----------
  {
    const { x, z } = L.fit.sofa;
    const so = await placeSized('leather-sofa', [2.3, 'x'], Math.PI, x, z, H);
    if (so) info(so, 'Sofa', 'Three seats, for a break from the desk'); else box(0.95, 0.85, 2.3, mat(0x161616, 0.5), x, 0.425, z);
    rect(x - 0.48, x + 0.48, z - 1.15, z + 1.15, 0.9, ['x0']);
    [-0.7, 0, 0.7].forEach(o => seat(x - 0.05, z + o, 0, -1, 0, 'Sofa'));
  }

  // ---------- cube bookshelves round the lounge, three on the office's west wall (building.js: L.shelves) ----------
  {
    const U = L.U, units = L.shelves.map(([x, z, turned]) => [x, z, turned ? H : 0]);
    for (const [x, z, ry] of units) {
      const sh = await placeSized('shelves', [U], 0, x, z, ry);
      const wx = ry ? 0.4 : U, wz = ry ? U : 0.4;
      if (sh) info(sh, 'Cube bookshelf', '4 × 4 cubes, 147 cm: books, games and boxes'); else box(wx, U, wz, mat(0xeeeeea, 0.7), x, U / 2, z);
      rect(x - wx / 2, x + wx / 2, z - wz / 2, z + wz / 2, U);
    }
    // a few books in some of the cubes, so the shelves read as shelves
    const bookM = [0x7a2e2e, 0x2e4a7a, 0x3d6b3d, 0xc9a227, 0x5a3d6b, 0x2b2b2b, 0xb35a2e].map(c => mat(c, 0.7));
    const cube = 0.335, pitch = U / 4;
    units.forEach(([x, z, ry], ui) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { if ((r * 4 + c + ui) % 3 === 2) continue;
      const along = -U / 2 + pitch * (c + 0.5), y = 0.03 + r * pitch + 0.02; let n = 0; const fill = 0.2 + ((r + c + ui) % 3) * 0.06;
      for (let o = -cube / 2 + 0.02; o < -cube / 2 + 0.02 + fill; o += 0.028) { const hgt = 0.2 + ((r * 7 + c * 3 + n++) % 4) * 0.02;
        const bx = ry ? x : x + along + o, bz = ry ? z + along + o : z;
        box(ry ? 0.24 : 0.024, hgt, ry ? 0.024 : 0.24, bookM[(n + r + c + ui) % bookM.length], bx, y + hgt / 2, bz); } } });
  }

  // ---------- the home theater: a 5.4 m scope screen, 7.2.4 Atmos, two sofas; the projector looks in from the AV room ----------
  {
    const th = R('theater'), mx = (th.x0 + th.x1) / 2, pt = L.port;
    const black = mat(0x0b0b0c, 0.98);
    const fabW = (w, h) => mat(0xffffff, 0.95, 0, { map: rep(fabricT.clone(), Math.max(1, w / 1.3), Math.max(0.2, h / 1.5)) });
    // dark fabric on the walls, black round the screen; cut round the door and the projection port
    plane(th.x1 - th.x0, CEIL, black, mx, CEIL / 2, th.z0 + 0.01);
    plane(th.z1 - th.z0, CEIL, fabW(th.z1 - th.z0, CEIL), th.x0 + 0.005, CEIL / 2, (th.z0 + th.z1) / 2, 0, Math.PI / 2);
    { const d = L.doors.find(q => q.id === 'theater'), xf = th.x1 - 0.005;
      plane(d.a - th.z0, CEIL, fabW(d.a - th.z0, CEIL), xf, CEIL / 2, (th.z0 + d.a) / 2, 0, -Math.PI / 2);
      plane(th.z1 - d.b, CEIL, fabW(th.z1 - d.b, CEIL), xf, CEIL / 2, (d.b + th.z1) / 2, 0, -Math.PI / 2);
      plane(d.b - d.a, CEIL - 2.1, fabW(d.b - d.a, CEIL - 2.1), xf, (CEIL + 2.1) / 2, (d.a + d.b) / 2, 0, -Math.PI / 2); }
    { const zf = th.z1 - 0.005, back = (p, q, y0, y1) => plane(q - p, y1 - y0, fabW(q - p, y1 - y0), (p + q) / 2, (y0 + y1) / 2, zf, 0, Math.PI);
      back(th.x0, pt.a, 0, CEIL); back(pt.b, th.x1, 0, CEIL); back(pt.a, pt.b, 0, pt.y0); back(pt.a, pt.b, pt.y1, CEIL); }
    // a star ceiling: fibre-optic points in dark blue
    const stars = cnv(1024, 1024, (g, w, h) => { g.fillStyle = '#07091a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const r = Math.random() < 0.1 ? 2.2 : 1.1; g.fillStyle = `rgba(255,${235 + Math.random() * 20},${200 + Math.random() * 55},${0.5 + Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); } });
    keep.slab.push(plane(th.x1 - th.x0 + 0.12, th.z1 - th.z0 + 0.12, mat(0xffffff, 0.9, 0, { map: stars, emissive: 0xffffff, emissiveMap: stars, emissiveIntensity: 0.9, side: THREE.DoubleSide }), mx, CEIL, (th.z0 + th.z1) / 2, Math.PI / 2));
    // the screen: 2.39:1 scope, 5.4 × 2.26 m, from 60 cm up to just under the ceiling
    const SW = 5.4, SH = SW / 2.39, sy = 0.6 + SH / 2;
    const film = cnv(2048, 857, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#050a1c'); sky.addColorStop(0.6, '#1a2d5a'); sky.addColorStop(1, '#0a0d14'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h * 0.6, 2, 2); }
      const pl = g.createRadialGradient(w * 0.68, h * 0.95, 20, w * 0.68, h * 0.95, h * 0.75); pl.addColorStop(0, '#c26a3b'); pl.addColorStop(0.7, '#5a2c1a'); pl.addColorStop(1, 'rgba(20,10,8,0)'); g.fillStyle = pl; g.beginPath(); g.arc(w * 0.68, h * 1.25, h * 0.75, 0, 7); g.fill();
    });
    // the screen shows the film while the projector runs (lights off), and is a plain matt white when the lights are on
    const filmM = new THREE.MeshBasicMaterial({ map: film, toneMapped: false, color: 0xbfc4cc }), blankM = mat(0xd8dadc, 0.95);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), filmM); scr.position.set(mx, sy, th.z0 + 0.16); sc.add(scr);
    box(SW + 0.14, SH + 0.14, 0.08, black, mx, sy, th.z0 + 0.11);
    info({ traverse: f => f(scr) }, 'Scope screen, 5.4 m', '2.39:1, about 232" across: as tall as the 3 m ceiling allows');
    // 7.2.4 from the speaker set: towers left and right, the centre and two subs under the screen, four surrounds on
    // wall brackets, four overhead hanging from the ceiling and pointing down
    const spk = async (name, size, x, z, ry, y0, label, sub) => { const o = await placeSized(name, size, 0, x, z, ry, y0); if (o) info(o, label, sub); return o; };
    for (const sd of [-1, 1]) { const o = await spk('spk-tower', [1.05], mx + sd * 3.08, th.z0 + 0.5, -sd * 0.15, 0, sd < 0 ? 'Front left' : 'Front right', 'Floor-standing, either side of the screen'); if (o) rect(mx + sd * 3.08 - 0.18, mx + sd * 3.08 + 0.18, th.z0 + 0.25, th.z0 + 0.75, 1.05); }
    box(0.6, 0.32, 0.26, black, mx, 0.16, th.z0 + 0.35);
    await spk('spk-center', [0.55, 'x'], mx, th.z0 + 0.35, 0, 0.32, 'Centre', 'Under the screen, for the voices');
    for (const sd of [-1, 1]) await spk('subwoofer', [0.5], mx + sd * 1.7, th.z0 + 0.42, 0, 0, 'Subwoofer', 'One of two, 12" ported, under the screen');
    rect(mx - 2.0, mx + 2.0, th.z0, th.z0 + 0.7, 0.55);
    const bracket = (x, z, ry) => { const g = grp(x, 1.2, z, ry); gbox(g, 0.06, 0.06, 0.2, alu, 0, 0, -0.1); };
    for (const [x, z, ry, lab] of [[th.x0 + 0.2, th.z0 + 4.7, H, 'Side surround, left'], [th.x1 - 0.2, th.z0 + 4.7, -H, 'Side surround, right'], [mx - 1.6, th.z1 - 0.2, Math.PI, 'Rear surround, left'], [mx + 1.6, th.z1 - 0.2, Math.PI, 'Rear surround, right']]) {
      bracket(x, z, ry); await spk('spk-shelf', [0.36], x, z, ry, 1.23, lab, 'On a wall bracket, a little above ear height'); }
    for (const [dx, dz, lab] of [[-1.3, 3.4, 'Top front left'], [1.3, 3.4, 'Top front right'], [-1.3, 7.3, 'Top rear left'], [1.3, 7.3, 'Top rear right']]) {
      const o = await placeSized('spk-small', [0.3], 0, 0, 0, 0, 0);
      if (o) { const b = sizeOf(o), d = b.max.z - b.min.z; o.rotation.set(H, 0, 0); o.position.set(mx + dx, CEIL - d / 2 - 0.02, th.z0 + dz - 0.15); info(o, lab, 'Atmos overhead, pointing down at the seats'); }
    }
    // four black leather three-seaters, two by two; the back two on a 30 cm riser
    box(th.x1 - th.x0 - 1.0, 0.3, 2.2, mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 4, 1) }), mx - 0.5, 0.15, th.z0 + 6.6);
    const tr = lightRoom('theater');
    box(th.x1 - th.x0 - 1.0, 0.012, 0.012, tr.stripM, mx - 0.5, 0.05, th.z0 + 5.49); // the riser's step light
    const soft = cnv(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const addM = map => new THREE.MeshBasicMaterial({ map, color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const floorM = addM(soft), rimM = addM(soft);
    for (const [z, y0] of [[th.z0 + 4.7, 0], [th.z0 + 6.6, 0.3]]) for (const dx of [-1.3, 1.3]) {
      const so = await placeSized('leather-sofa', [2.3, 'x'], Math.PI, mx + dx, z, 0, y0);
      [-0.7, 0, 0.7].forEach(o => seat(mx + dx + o, z, y0, 0, -1, 'Theater seat'));
      if (so) { info(so, 'Black leather sofa', 'Three seats, facing the screen'); const b = sizeOf(so); rect(b.min.x, b.max.x, b.min.z, b.max.z, y0 + 0.9); }
      else { box(2.3, 0.85, 0.95, mat(0x161616, 0.5), mx + dx, y0 + 0.425, z); rect(mx + dx - 1.15, mx + dx + 1.15, z - 0.48, z + 0.48, y0 + 0.9); }
      plane(2.9, 1.6, floorM, mx + dx, y0 + 0.012, z, -H); // a glow on the floor from under it
    }
    // the picture's light cone from the port, faint, only while the projector runs
    const beamM = new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide });
    { const len = pt.at - th.z0 - 0.2, g = new THREE.ConeGeometry(1, 1, 4, 1, true); g.rotateY(Math.PI / 4); g.rotateX(-H); g.translate(0, 0, 0.5);
      const beam = new THREE.Mesh(g, beamM);
      beam.scale.set(SW / 2 * 1.41, SH / 2 * 1.41, len); beam.position.set(mx, 2.15, pt.at - 0.02); beam.rotation.y = Math.PI; beam.lookAt(mx, sy, th.z0); sc.add(beam); keep.slab.push(beam); }
    // the lights: four downlights among the stars and two lamps, off while the film runs
    [[-2.2, 2.4], [2.2, 2.4], [-2.2, 5.8], [2.2, 5.8]].forEach(([dx, dz]) => disc(mx + dx, th.z0 + dz));
    lamp(mx, th.z0 + 2.6, 0.9, 8); lamp(mx, th.z0 + 6.2, 0.8, 8);
    // the hidden LEDs: the cove round the star ceiling, columns of light up the side walls between the speakers, a halo
    // round the screen, the step light, and a glow under each sofa; two soft washes give the room their colour
    cove('theater', th, 'SEW', CEIL, mat(0x0b0b0c, 0.9));
    const colT = cnv(128, 8, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const colM = addM(colT), slotM = mat(0x0b0b0c, 0.9);
    for (const [xw, sd] of [[th.x0 + 0.008, 1], [th.x1 - 0.008, -1]]) for (const dz of [1.3, 2.7, 3.9, 5.7]) {
      const z = th.z0 + dz; if (sd < 0 && dz > 5) continue; // not by the door
      box(0.03, 2.3, 0.05, slotM, xw + sd * 0.012, 1.45, z); box(0.012, 2.26, 0.014, tr.stripM, xw + sd * 0.03, 1.45, z);
      const c = plane(0.7, 2.6, colM, xw + sd * 0.004, 1.45, z, 0, sd * H); c.renderOrder = 2;
    }
    plane(SW + 1.4, SH + 1.0, rimM, mx, sy, th.z0 + 0.04);
    [[th.x0 + 0.6, th.z0 + 3.6], [th.x1 - 0.6, th.z0 + 3.6]].forEach(([x, z]) => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.6); l.position.set(x, 1.6, z); l.userData.base = 0.7; sc.add(l); tr.wash.push(l); });
    tr.extra = (st, col) => {
      const film = !st.lights;                       // lights off: the projector starts and the screen shows
      scr.material = film ? filmM : blankM;
      beamM.opacity = film ? 0.035 : 0;
      if (keep.projLensM) keep.projLensM.emissiveIntensity = film ? 0.9 : 0;
      const k = st.strip ? 1 : 0;
      tr.glowM.color.multiplyScalar(film ? 0.5 : 1);
      colM.color.copy(col).multiplyScalar(k * (film ? 0.45 : 0.9));
      rimM.color.copy(col).multiplyScalar(k * (film ? 0.22 : 0.55));
      floorM.color.copy(col).multiplyScalar(k * 0.6);
      tr.wash.forEach(l => { l.intensity = k * (film ? 0.35 : 0.7); });
    };
  }

  // ---------- the AV room: the projector behind its glass port, and the 32U rack ----------
  {
    const av = R('av'), pt = L.port, mx = (pt.a + pt.b) / 2;
    // the projector (drawn at the Epson's size, 52 × 20 × 45 cm) on a wall shelf, its lens at the glass
    const body = mat(0x1d1e21, 0.4, 0.4), dark = mat(0x111214, 0.5, 0.3), y0 = (pt.y0 + pt.y1) / 2 - 0.11;
    const pj = grp(mx, 0, av.z0 + 0.06);
    gbox(pj, 0.64, 0.03, 0.56, dark, 0, y0 - 0.015, 0.3);
    [-0.26, 0.26].forEach(o => { gbox(pj, 0.03, 0.3, 0.03, dark, o, y0 - 0.18, 0.02); const st = gbox(pj, 0.03, 0.03, 0.58, dark, o, y0 - 0.17, 0.26); st.rotation.x = -0.5; }); // wall plates and braces
    gbox(pj, 0.52, 0.2, 0.45, body, 0, y0 + 0.1, 0.27);
    const vent = cnv(256, 64, (g, w, h) => { g.fillStyle = '#1d1e21'; g.fillRect(0, 0, w, h); g.fillStyle = '#0c0d0f'; for (let x = 8; x < w - 8; x += 8) g.fillRect(x, 10, 4, h - 20); });
    [-1, 1].forEach(sd => { const v = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.12), mat(0xffffff, 0.6, 0.3, { map: vent })); v.position.set(sd * 0.261, y0 + 0.1, 0.27); v.rotation.y = sd * H; pj.add(v); });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.06, 32), mat(0x111214, 0.3, 0.6)); lens.rotation.x = H; lens.position.set(0, y0 + 0.11, 0.02); pj.add(lens);
    keep.projLensM = mat(0x0b0d12, 0.05, 0.4, { emissive: 0x8fb3ff, emissiveIntensity: 0.8 });
    const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), keep.projLensM); glassL.position.set(0, y0 + 0.11, -0.011); glassL.rotation.y = Math.PI; pj.add(glassL);
    info(pj, '4K laser projector', 'On a shelf behind the glass port, so its fan stays out of the theater; about 8.6 m from the screen');

    // the 32U rack at the far end, its front to the room
    const U = 0.04445, rx = av.x0 + 0.42, rz = (av.z0 + av.z1) / 2, rk = grp(rx, 0, rz, H), frameM = mat(0x16171a, 0.5, 0.4);
    const RH = 32 * U + 0.16;
    [-1, 1].forEach(sd => gbox(rk, 0.02, RH, 0.8, frameM, sd * 0.29, RH / 2, 0));
    gbox(rk, 0.6, 0.06, 0.8, frameM, 0, RH - 0.03, 0); gbox(rk, 0.6, 0.08, 0.8, frameM, 0, 0.04, 0); gbox(rk, 0.6, RH, 0.02, frameM, 0, RH / 2, -0.39);
    [-1, 1].forEach(sd => gbox(rk, 0.02, 32 * U, 0.02, alu, sd * 0.235, 0.08 + 16 * U, 0.37));
    const face = (label, sub, col, led) => cnv(512, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, w, 6);
      g.fillStyle = '#c9ccd1'; g.font = 'bold 22px sans-serif'; g.fillText(label, 28, 46); g.font = '16px sans-serif'; g.fillStyle = '#8b9097'; g.fillText(sub, 28, 74);
      if (led) { g.fillStyle = led; g.beginPath(); g.arc(w - 40, 40, 6, 0, 7); g.fill(); } [w - 120, w - 90].forEach(x => { g.fillStyle = '#2b2d31'; g.beginPath(); g.arc(x, 80, 14, 0, 7); g.fill(); }); });
    // from the bottom: a UPS, the PC, two amplifiers, the receiver's shelf, a power conditioner; blanks between
    const units = [[2, 'UPS 1500 VA', 'Line-interactive, rack', '#17181b', '#7ee787'], [4, 'MEDIA PC', 'Films, music, the player', '#1c1d21', '#5aa0ff'], [1, null], [3, 'POWER AMP · 5 CH', 'Front, centre, surrounds', '#121315', '#5aa0ff'], [3, 'POWER AMP · 5 CH', 'Overhead, rear', '#121315', '#5aa0ff'], [1, null], [6, 'shelf'], [1, null], [1, 'POWER CONDITIONER', '8 outlets, filtered', '#17181b', '#e3b341']];
    let u0 = 2;
    for (const [n, lab, sub, col, led] of units) {
      const y = 0.08 + u0 * U, hgt = n * U - 0.002;
      if (lab === 'shelf') { gbox(rk, 0.45, 0.01, 0.6, alu, 0, y + 0.005, 0.05);
        const dn = await placeSized('denon', [0.434, 'x'], 0, rx + 0.12, rz, H, y + 0.012); if (dn) info(dn, 'Denon AV receiver', 'Processes 7.2.4 and sends it to the amplifiers'); }
      else if (!lab) gbox(rk, 0.45, hgt, 0.02, frameM, 0, y + hgt / 2, 0.38);
      else { const m = mat(0xffffff, 0.5, 0.3, { map: face(lab, sub, col, led) }); gbox(rk, 0.45, hgt, 0.5, [frameM, frameM, frameM, frameM, m, frameM], 0, y + hgt / 2, 0.13); }
      u0 += n;
    }
    for (; u0 < 32; u0++) gbox(rk, 0.45, U - 0.002, 0.02, frameM, 0, 0.08 + u0 * U + U / 2, 0.38);
    info(rk, 'AV rack, 32U', 'The receiver, two power amplifiers, the media PC, a UPS and a power conditioner');
    rect(av.x0, av.x0 + 0.82, rz - 0.31, rz + 0.31, RH);
  }

  // ---------- the music room: the piano on the north wall, a corner desk in the south-west corner ----------
  {
    const mr = R('music');
    // the piano against the wall to the AV room, its keys towards the room
    const pn = await placeSized('piano', [1.3], -H, mr.x1 - 2.2, mr.z0 + 0.6);
    if (pn) { info(pn, 'Upright piano', 'Acoustic, with a silent mode into headphones or the Mac'); const b = sizeOf(pn); rect(b.min.x, b.max.x, b.min.z, b.max.z, 1.3); }
    // the studio desk (the "Home Studio Desk 2023" model) against the outside wall, facing into the room: its screens,
    // KRK monitors, 88-key controller, MIDI mixer and rack bays come with it; the office's chair pulled up to it
    const wz = (mr.z0 + mr.z1) / 2, ex = mr.x0 + 1.02; // the desk's middle along the wall, and its front edge
    const dk = await placeSized('studio-desk', [2.46, 'x'], 0, mr.x0 + 0.52, wz, H);
    if (dk) info(dk, 'Studio desk', 'Screens, KRK monitors, an 88-key controller, a MIDI mixer and rack bays');
    else box(1.0, 0.75, 2.46, oakM([1, 1]), mr.x0 + 0.52, 0.375, wz);
    rect(mr.x0, ex, wz - 1.23, wz + 1.23, 1.0);
    const ch = await placeModelUniform('office-chair', 1.2, H, ex + 0.42, wz, -H); seat(ex + 0.42, wz, 0, -1, 0, 'Office chair', -1);
    if (ch) { info(ch, 'Office chair', 'The same chair as at your desk'); rect(ex + 0.16, ex + 0.68, wz - 0.27, wz + 0.27, 1.1); }
    // acoustic foam: behind the screens, above the piano, on the south wall's free part and on the east wall
    const tiles = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) tiles.push([mr.x0 + 0.01, 1.4 + i * 0.62, wz - 0.93 + j * 0.62, 'x+']);
    for (let j = 0; j < 3; j++) tiles.push([mr.x1 - 3.1 + j * 0.62, 2.0, mr.z0 + 0.01, 'z+']);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) tiles.push([mr.x0 + 1.8 + j * 0.62, 1.3 + i * 0.62, mr.z1 - 0.01, 'z-']);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) tiles.push([mr.x1 - 0.01, 0.9 + i * 0.62, mr.z0 + 0.45 + j * 0.62, 'x-']);
    await foam(tiles);
  }
  // the foam tiles: the "Vicoustic acoustic Foam" model, 60 cm square, facing into the room
  async function foam(list) {
    let src; try { src = await loadModel('acoustic-foam'); } catch (e) { return; }
    const nrm = { 'x+': [1, 0, 0], 'x-': [-1, 0, 0], 'z+': [0, 0, 1], 'z-': [0, 0, -1] };
    const tpl = src.clone(true); tpl.traverse(o => { if (o.isMesh) o.userData.shared = true; });
    const fit = new THREE.Group(); fit.add(tpl); fit.updateMatrixWorld(true);
    let bb = new THREE.Box3().setFromObject(fit); const s = bb.getSize(new THREE.Vector3()); fit.scale.setScalar(0.6 / Math.max(s.x, s.z)); fit.updateMatrixWorld(true);
    bb = new THREE.Box3().setFromObject(fit); const c = bb.getCenter(new THREE.Vector3()); fit.position.set(-c.x, -bb.min.y, -c.z);
    const all = new THREE.Group(); sc.add(all);
    list.forEach(([x, y, z, f]) => { const h = new THREE.Group(); h.add(fit.clone(true)); h.position.set(x, y, z); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...nrm[f])); all.add(h); });
    info(all, 'Acoustic foam', 'Vicoustic-style 60 cm tiles: behind the desk, at the first reflections and on the back wall');
  }
  async function placeModelUniform(name, h, turn, x, z, ry) { return placeSized(name, [h], turn, x, z, ry); }
  // a lit picture on a monitor model's panel: the panel is the top 36 cm of the model, its face the front (+z) of that part
  function screenOn(h, map) {
    h.updateMatrixWorld(true); const inv = h.matrixWorld.clone().invert(), v = new THREE.Vector3(), pts = [];
    h.traverse(o => { if (!o.isMesh) return; const pos = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < pos.count; i++) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone()); });
    const top = Math.max(...pts.map(p => p.y)), pan = pts.filter(p => p.y > top - 0.36);
    const x0 = Math.min(...pan.map(p => p.x)), x1 = Math.max(...pan.map(p => p.x)), y0 = Math.min(...pan.map(p => p.y)), zf = Math.max(...pan.map(p => p.z));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.024, top - y0 - 0.03), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xd6dade }));
    scr.position.set((x0 + x1) / 2, (top + y0) / 2 + 0.004, zf + 0.002); h.add(scr);
  }

  // ---------- the WC: one wall-hung WC and a basin ----------
  {
    const w = R('wc');
    const t = await placeSized('wc', [0.8], 0, w.x0 + 0.45, w.z0 + 1.02, H); if (t) info(t, 'WC', 'Wall-hung, the cistern in the wall');
    const b = await placeSized('washbasin', [1.6], 0, w.x0 + 1.3, w.z0 + 0.25);
    if (b) { info(b, 'Washbasin', 'Vanity unit with a mirror'); const bb = sizeOf(b); rect(bb.min.x, bb.max.x, w.z0, bb.max.z, 1.0); }
    rect(w.x0, w.x0 + 0.7, w.z0 + 0.77, w.z0 + 1.27, 0.45);
  }

  // ---------- the kitchen: 3 m of units along the west wall ----------
  {
    const k = R('kitchen'), kz = (k.z0 + k.z1) / 2;
    const kit = await placeSized('kitchen', [2.96, 'x'], Math.PI, k.x0 + 0.45, kz, -H);
    if (kit) info(kit, 'Kitchen', 'Sink, hob, oven, dishwasher and a tall fridge'); else box(0.62, 0.9, 2.96, mat(0xb03030, 0.5), k.x0 + 0.32, 0.45, kz);
    rect(k.x0, k.x0 + 0.9, kz - 1.48, kz + 1.48, 2.3);
  }

  // ---------- the storage room: steel shelving on two walls, boxes on the shelves ----------
  {
    const st = R('storage'), steel = mat(0x8c9196, 0.45, 0.6), card = [mat(0xb08a5a, 0.85), mat(0xa07c50, 0.85), mat(0x6f7378, 0.6), mat(0x2f4a6b, 0.6)];
    const rack = (x, z, len, along) => { // a 2 m steel rack, 50 cm deep, four shelves
      const g = grp(x, 0, z, along === 'z' ? H : 0);
      [-len / 2 + 0.02, len / 2 - 0.02].forEach(a => [-0.23, 0.23].forEach(b => gbox(g, 0.035, 2.0, 0.035, steel, a, 1.0, b)));
      [0.12, 0.62, 1.12, 1.62, 1.98].forEach((y, i) => { gbox(g, len, 0.025, 0.5, steel, 0, y, 0);
        if (i < 4) for (let a = -len / 2 + 0.25; a < len / 2 - 0.2; a += 0.45) if ((a * 7 + i + x) % 1.3 > 0.35) { const bh = 0.22 + ((i + a * 3) % 0.2); gbox(g, 0.38, bh, 0.4, card[Math.abs(Math.round(a * 5 + i)) % card.length], a, y + 0.0125 + bh / 2, 0); } });
      info(g, 'Storage rack', 'Steel, four shelves, 50 cm deep'); return g; };
    const n = 3, len = (st.z1 - st.z0 - 0.6) / n;
    for (let i = 0; i < n; i++) rack(st.x0 + 0.27, st.z0 + 0.3 + len * (i + 0.5), len - 0.04, 'z');
    rect(st.x0, st.x0 + 0.54, st.z0 + 0.3, st.z1 - 0.3, 2.0);
    rack((st.x0 + 0.6 + st.x1 - 0.2) / 2, st.z0 + 0.27, st.x1 - st.x0 - 0.8, 'x'); rect(st.x0 + 0.6, st.x1 - 0.2, st.z0, st.z0 + 0.54, 2.0);
    rack((st.x0 + 0.6 + st.x1 - 0.2) / 2, st.z1 - 0.27, st.x1 - st.x0 - 0.8, 'x'); rect(st.x0 + 0.6, st.x1 - 0.2, st.z1 - 0.54, st.z1, 2.0);
  }

  // ---------- the power room ----------
  {
    const p = R('power');
    const face = (lines, col = '#cfd2d4') => cnv(256, 512, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2e33'; g.font = 'bold 26px sans-serif'; lines.forEach((t, i) => g.fillText(t, 18, 48 + i * 34)); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#888'; g.fillRect(w - 40, h / 2 - 40, 10, 80); });
    const cab = (w, h, d, x, z, ry, lines, text, sub, col) => { const g = grp(x, 0, z, ry); const m = mat(0xcfd2d4, 0.5, 0.3), f = mat(0xffffff, 0.55, 0.2, { map: face(lines, col) });
      gbox(g, w, h, d, [m, m, m, m, f, m], 0, h / 2, 0); info(g, text, sub); return g; };
    cab(0.9, 1.8, 0.25, p.x1 - 0.13, p.z0 + 3.05, -H, ['MAIN BOARD', '400 V · 3-phase', 'Zero-export meter'], 'Main board', 'The supply, the zero-export meter, the circuits for the whole building');
    rect(p.x1 - 0.26, p.x1, p.z0 + 2.6, p.z0 + 3.5, 1.9);
    cab(0.8, 2.0, 0.6, p.x1 - 0.7, p.z0 + 0.32, 0, ['TRANSFER', 'SWITCH (STS)', 'Battery island'], 'Transfer switch (STS)', 'In a power cut it opens the grid side and the 215 kWh battery runs the building', '#e6e8ea');
    rect(p.x1 - 1.1, p.x1 - 0.3, p.z0, p.z0 + 0.62, 2.0);
    cab(0.42, 0.7, 0.24, p.x0 + 0.13, p.z0 + 1.9, H, ['HYBRID', 'INVERTER', '12 kW'], 'Hybrid inverter, 12 kW', 'The roof’s 13.5 kWp, the 10 kWh battery and the generator feed it; it feeds the UPS chain').position.y = 1.1;
    const bt = grp(p.x0 + 0.35, 0, p.z0 + 1.9); [0.13, 0.4].forEach(y => gbox(bt, 0.44, 0.24, 0.44, mat(0x2e3135, 0.5, 0.3), 0, y, 0)); info(bt, 'LiFePO4 battery, 10 kWh', 'Two 5 kWh modules on the hybrid inverter');
    rect(p.x0, p.x0 + 0.6, p.z0 + 1.65, p.z0 + 2.15, 0.6);
    cab(0.5, 0.65, 0.22, p.x0 + 0.12, p.z0 + 0.75, H, ['ROOF', 'INVERTER', '25 kW'], 'Roof inverter, 25 kW', `The rest of the roof, ${L.roof.extra} × 620 W in east and west strings; it feeds the main board`).position.y = 1.15;
    cab(0.3, 0.42, 0.15, p.x0 + 0.08, p.z0 + 2.8, H, ['BYPASS'], 'Bypass switch', 'Feeds the UPS chain straight from the grid while the inverter is serviced').position.y = 1.25;
  }

  // ---------- the radio shack: two workbenches in an L in the south-east corner, the radios on the one along the east
  // wall, the electronics bench along the south wall ----------
  // shortcut: plain boxes for the radios and the bench's tools until their models arrive
  {
    const rd = R('radio'), BD = 0.7, BLS = rd.x1 - BD - rd.x0, BL = rd.z1 - rd.z0, BH = 0.92, top = BH, kitM = mat(0x1b1c1f, 0.45, 0.3), topM = oakM([1, 1]);
    // the "Workbench Low-poly" model, stretched to len × BD, BH tall; both wall to wall: the radio bench the whole east
    // wall (BL), the electronics bench from the west wall to it (BLS)
    const bench = async (x, z, along, len, label, sub) => {
      const w = await placeSized('workbench', along === 'z' ? [BD, BH, len] : [len, BH, BD], along === 'z' ? 0 : H, x, z);
      if (w) info(w, label, sub); else box(along === 'z' ? BD : len, BH, along === 'z' ? len : BD, topM, x, BH / 2, z);
      if (along === 'z') rect(x - BD / 2, x + BD / 2, z - len / 2, z + len / 2, BH + 0.4); else rect(x - len / 2, x + len / 2, z - BD / 2, z + BD / 2, BH + 0.3);
    };
    const ex = rd.x1 - BD, ez = rd.z1 - BL / 2;          // the radio bench along the east wall
    await bench(rd.x1 - BD / 2, ez, 'z', BL, 'Radio bench', 'The transceivers and their supply, a shelf of them over it');
    await bench(ex - BLS / 2, rd.z1 - BD / 2, 'x', BLS, 'Electronics bench', 'Building and repairing: scope, soldering station, power supply');
    // the transceivers and their power supply, a shelf of them on the wall; a scope and a soldering station on the other bench
    const kit = grp(0, 0, 0);
    const cz0 = ez - 0.2; // the chair's place along the bench: the two screens in front of it, the radios either side
    gbox(kit, 0.6, 0.02, 2.4, topM, rd.x1 - 0.3, top + 0.78, cz0);
    // the radios, drawn: a box with a lit front panel facing the chair and a real VFO knob. No brand: an HF rig, a
    // VHF/UHF rig, the 13.8 V supply on the bench; an antenna tuner and an SWR meter on the shelf
    const bodyM = mat(0x24262a, 0.45, 0.35), knobM = mat(0x111214, 0.35, 0.5);
    const face = draw => { const t = cnv(512, 200, (g, w, h) => { g.fillStyle = '#1d1f23'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3d42'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); draw(g, w, h); }); return mat(0xffffff, 0.4, 0.2, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }); };
    const knob = (g, x, y, r) => { const gr = g.createRadialGradient(x - r / 3, y - r / 3, 2, x, y, r); gr.addColorStop(0, '#5a5d63'); gr.addColorStop(1, '#0d0e10'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const buttons = (g, x0, y0, n, m) => { g.fillStyle = '#3b3e44'; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.fillRect(x0 + i * 30, y0 + j * 22, 24, 14); };
    const spectrum = (g, x, y, w, h, col) => { g.fillStyle = '#020409'; g.fillRect(x, y, w, h); g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= w; i += 3) { const pk = [0.25, 0.45, 0.7].reduce((a, c) => a + Math.exp(-(((i / w) - c) ** 2) / 0.0008), 0); g.lineTo(x + i, y + h * 0.55 - pk * h * 0.4 - Math.random() * 4); } g.stroke();
      for (let r = y + h * 0.6; r < y + h; r += 2) for (let i = 0; i < w; i += 3) { const pk = [0.25, 0.45, 0.7].reduce((a, c) => a + Math.exp(-(((i / w) - c) ** 2) / 0.0005), 0), v = Math.min(1, pk + Math.random() * 0.3); g.fillStyle = `rgb(${v * 220 | 0},${v * 170 | 0},${40 + v * 160 | 0})`; g.fillRect(x + i, r, 3, 2); } };
    const hf = face((g, w, h) => { spectrum(g, 150, 22, 210, 120, '#ffd86b'); g.fillStyle = '#9fe0ff'; g.font = 'bold 22px monospace'; g.fillText('14.074.00', 160, 46); buttons(g, 20, 30, 4, 5); knob(g, 430, 100, 62); knob(g, 60, 165, 16); knob(g, 110, 165, 16); g.fillStyle = '#c9ccd1'; g.font = '14px sans-serif'; g.fillText('HF / 50 MHz  100 W', 160, 172); });
    const vu = face((g, w, h) => { spectrum(g, 140, 22, 230, 120, '#7ee7ff'); g.fillStyle = '#ffd86b'; g.font = 'bold 20px monospace'; g.fillText('145.500  433.500', 148, 46); buttons(g, 20, 30, 4, 5); knob(g, 440, 100, 58); g.fillStyle = '#c9ccd1'; g.font = '14px sans-serif'; g.fillText('VHF / UHF / 1.2 GHz  satellite', 150, 172); });
    const psu = face((g, w, h) => { [[60, 'V', '13.8'], [260, 'A', ' 6.2']].forEach(([x, u, v]) => { g.fillStyle = '#0b0c0e'; g.fillRect(x, 30, 180, 90); g.fillStyle = '#ff5a3c'; g.font = 'bold 54px monospace'; g.fillText(v, x + 10, 96); g.fillStyle = '#c9ccd1'; g.font = '18px sans-serif'; g.fillText(u, x + 150, 112); }); knob(g, 470, 80, 22); g.fillStyle = '#7ee787'; g.beginPath(); g.arc(470, 160, 8, 0, 7); g.fill(); });
    const tuner = face((g, w, h) => { g.fillStyle = '#e9e2c8'; g.fillRect(150, 25, 210, 120); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.arc(255, 150, 95, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.beginPath(); g.moveTo(255, 150); g.lineTo(220, 62); g.stroke(); knob(g, 70, 95, 45); knob(g, 440, 95, 45); });
    const rig = (z, y, w, h, d, m, label, sub, vfo) => { const g = grp(rd.x1 - 0.06 - d / 2, y, z, -H); // its front, local +z, faces the chair
      gbox(g, w, h, d, [bodyM, bodyM, bodyM, bodyM, m, bodyM], 0, h / 2, 0);
      if (vfo) { const k = new THREE.Mesh(new THREE.CylinderGeometry(vfo, vfo, 0.025, 32), knobM); k.rotation.x = H; k.position.set(w * (430 / 512 - 0.5), h * (0.5 - 100 / 200) + h / 2, d / 2 + 0.012); g.add(k); }
      [-1, 1].forEach(sd => gbox(g, 0.02, 0.012, 0.02, knobM, sd * (w / 2 - 0.03), -0.006, d / 2 - 0.04)); // feet
      info(g, label, sub); return g; };
    rig(cz0 - 1.0, top + 0.012, 0.36, 0.13, 0.3, hf, 'HF transceiver', 'HF and 6 m, 100 W, a spectrum scope; the CW key in front of it');
    rig(cz0 + 0.95, top + 0.012, 0.36, 0.13, 0.3, vu, 'VHF/UHF transceiver', '2 m, 70 cm and 23 cm, for satellites; the microphone in front of it');
    rig(cz0 + 1.45, top, 0.3, 0.13, 0.32, psu, 'Power supply, 13.8 V', '50 A, switching, for the radios');
    rig(cz0 - 0.6, top + 0.8, 0.3, 0.14, 0.26, tuner, 'Antenna tuner', 'Matches the HF antennas to the rig');
    rig(cz0 + 0.6, top + 0.8, 0.26, 0.12, 0.2, face((g, w, h) => { [140, 370].forEach(x => { g.fillStyle = '#e9e2c8'; g.fillRect(x - 100, 25, 200, 110); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 130); g.lineTo(x - 50 + Math.random() * 40, 50); g.stroke(); }); }), 'SWR and power meter', 'Forward and reflected power, cross-needle');
    // the free models: a Morse key (Smithsonian scan), a desk microphone and a handheld
    const key = await placeSized('morse-key', [0.075], H, rd.x1 - 0.5, cz0 - 0.95, -H, top); // the scan's height: its base is about 25 cm long
    if (key) info(key, 'Morse key', 'A straight key for CW, in front of the HF rig');
    const mic = await placeSized('radio-mic', [0.28], 0, rd.x1 - 0.55, cz0 + 0.95, -H, top);
    if (mic) info(mic, 'Desk microphone', 'For the VHF/UHF rig');
    const ht = await placeSized('radio-handheld', [0.22, 'z'], 0, rd.x1 - 0.3, cz0 + 1.85, -H, top); // the model lies on its back: 22 cm long
    if (ht) info(ht, 'Handheld', 'Dual-band, for the local repeaters and walking about');
    gbox(kit, 0.4, 0.2, 0.15, kitM, rd.x0 + 0.45, top + 0.1, rd.z1 - 0.2);
    gbox(kit, 0.2, 0.1, 0.15, mat(0x2f5f8f, 0.5, 0.3), rd.x0 + 0.95, top + 0.05, rd.z1 - 0.2);
    info(kit, 'Bench tools', 'Placeholders: a scope and a soldering station');
    // two screens for the radios: an SDR waterfall and the log with a map, turned in a little towards the chair
    const sdr = cnv(1280, 720, (g, w, h) => { g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3fd0ff'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < w; x += 4) { const pk = [300, 520, 860, 1010].reduce((a, c) => a + 90 * Math.exp(-((x - c) ** 2) / 300), 0); g.lineTo(x, 250 - pk - Math.random() * 18); } g.stroke();
      for (let y = 270; y < h; y += 3) for (let x = 0; x < w; x += 4) { const pk = [300, 520, 860, 1010].reduce((a, c) => a + Math.exp(-((x - c) ** 2) / 200), 0), r = Math.min(1, pk + Math.random() * 0.25); g.fillStyle = `rgb(${r * 255 | 0},${r * 200 | 0},${60 + r * 120 | 0})`; g.fillRect(x, y, 4, 3); }
      g.fillStyle = '#e3b341'; g.font = 'bold 26px monospace'; g.fillText('14.074.000  USB-D   FT8', 20, 36); });
    const log = cnv(1280, 720, (g, w, h) => { g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h); g.fillStyle = '#163a2a'; g.fillRect(640, 0, 640, h);
      g.fillStyle = '#2e6b4a'; [[700, 120, 220, 140], [960, 180, 200, 160], [820, 380, 160, 220], [1080, 420, 140, 120]].forEach(([x, y, a, b]) => g.fillRect(x, y, a, b));
      g.font = '20px monospace'; g.fillStyle = '#58a6ff'; g.fillText('UTC    CALL     BAND  MODE  RST', 20, 40);
      ['0912  JA1XYZ   20m   FT8   -08', '0915  VK2ABC   20m   FT8   -12', '0921  K1TTT    17m   SSB   59', '0933  ZL3QQ    15m   FT8   -15', '0940  PY2AA    10m   CW    599', '0952  OH2BH    40m   SSB   57'].forEach((t, i) => { g.fillStyle = '#e6edf3'; g.fillText(t, 20, 80 + i * 34); });
      g.fillStyle = '#ffcc00'; [[760, 200], [1010, 250], [890, 470], [1130, 470], [700, 300]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }); });
    // the same keyboard and mouse as at your desk, at the bench's front edge in front of the screens
    await placeSized('keyboard', [0.44, 'x'], H, rd.x1 - BD + 0.2, cz0 + 0.03, H, top);
    await placeSized('mouse', [0.129, 'z'], H, rd.x1 - BD + 0.22, cz0 + 0.4, H + 0.12, top);
    for (const [sd, map] of [[-1, sdr], [1, log]]) {
      const mo = await placeSized('monitor', [0.615, 'x'], H, rd.x1 - 0.22, cz0 + sd * 0.33, -H - sd * 0.1, top);
      if (mo) { screenOn(mo, map); info(mo, '27" monitor', sd < 0 ? 'The SDR’s waterfall' : 'The log and a map of the contacts'); }
      else { const s = grp(rd.x1 - 0.22, top + 0.33, cz0 + sd * 0.33, -H); s.add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xd6dade }))); }
    }
    // a tall chair at the radio bench, facing the wall
    const cx = ex - 0.45, cz = ez - 0.2;
    const ch = await placeModelUniform('office-chair', 1.2, H, cx, cz, H); seat(cx, cz, 0, 1, 0, 'Office chair', -1);
    if (ch) { info(ch, 'Office chair', 'At the radio bench'); rect(cx - 0.26, cx + 0.26, cz - 0.27, cz + 0.27, 1.1, ['x0', 'z0', 'z1']); }
  }

  // ---------- comfort AC: a wall split high in each room; the big black ones in the hall and the theater ----------
  {
    const blackM = new Map(), blk = m => blackM.get(m) || blackM.set(m, Object.assign(m.clone(), { color: new THREE.Color(0x1c1d20) })).get(m);
    // the unit blows towards `face` ('+x', '-x', '+z' or '-z'); its back is on the wall at (x, z)
    async function split(x, z, face, big, where) {
      const ry = { '+z': 0, '-z': Math.PI, '+x': H, '-x': -H }[face], w = big ? 1.1 : 0.8;
      const g = await placeSized('ac-indoor', [w, 'x'], 0, x, z, ry, CEIL - (big ? 0.64 : 0.55));
      if (!g) return;
      const b = sizeOf(g), ax = face[1], sg = face[0] === '+' ? 1 : -1;
      g.position[ax] += sg * ((b.max[ax] - b.min[ax]) / 2 + 0.01);
      if (big) g.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(blk) : blk(o.material); });
      info(g, big ? 'Air conditioner, large' : 'Air conditioner', `Wall split in ${where}; its outdoor unit in the courtyard`);
    }
    const th = R('theater'), av = R('av'), mr = R('music'), of = R('office'), rd = R('radio'), hl = R('hall');
    await split(th.x0, th.z0 + 6.75, '+x', true, 'the home theater');
    await split(hl.x0 + 5.2, hl.z0, '+z', true, 'the hall');
    await split(av.x1 - 1.3, av.z1, '-z', false, 'the AV room');
    await split(mr.x0 + 1.6, mr.z0, '+z', false, 'the music room');
    await split(of.x0, 2.5, '+x', false, 'the office');
    await split(rd.x1 - 0.65, rd.z0, '+z', false, 'the radio shack');
  }

  // ---------- the server room's outdoor AC units: outside its north wall, behind the hot side, three to a row ----------
  {
    const n = plan.units.length, cols = Math.min(3, n), rows = Math.ceil(n / 3), wz = BZ - 0.26, uz = wz - 0.23;
    const pad = mat(0x8a8780, 0.85), steel = mat(0x6d7279, 0.45, 0.6), all = new THREE.Group(); sc.add(all);
    box(cols * 1.1 + 0.3, 0.15, 0.6, pad, RW / 2, 0.075, wz - 0.3);
    for (let i = 0; i < n; i++) {
      const c = i % 3, r = Math.floor(i / 3), ux = RW / 2 + (c - (cols - 1) / 2) * 1.1, y0 = r ? 0.15 + r * 1.0 : 0.15;
      const u = await placeSized('ac-outdoor', [1.0, 'x'], 0, ux, uz, Math.PI, y0);
      if (u) all.add(u); else { const g = grp(ux, y0, uz, Math.PI); gbox(g, 0.94, 0.8, 0.32, mat(0xe8e9e6, 0.5, 0.15), 0, 0.4, 0); all.add(g); }
      if (r) [-0.38, 0.38].forEach(o => { box(0.05, 0.05, 0.45, steel, ux + o, y0 - 0.025, wz - 0.225); const s2 = box(0.04, 0.5, 0.04, steel, ux + o, y0 - 0.27, wz - 0.03); s2.rotation.x = 0; });
    }
    info(all, `Outdoor AC units (${n})`, `One for each ducted unit over the hot side; on the north wall out of the sun, ${rows > 1 ? 'the top row on wall brackets' : 'on a pad'}`);
    rect(RW / 2 - cols * 0.55 - 0.1, RW / 2 + cols * 0.55 + 0.1, wz - 0.62, wz, rows * 1.0 + 0.2);
  }

  // ---------- outside: the 215 kWh battery and the generator on a pad east of the power room ----------
  {
    const ox = xE + 3.4, pad = mat(0x8a8780, 0.85);
    box(2.4, 0.15, 6.4, pad, ox, 0.075, BZ + 2.6);
    const vent = cnv(256, 512, (g, w, h) => { g.fillStyle = '#e9ebec'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5b9bc'; for (let y = 60; y < 200; y += 12) g.fillRect(30, y, w - 60, 6); g.fillStyle = '#2b2e33'; g.font = 'bold 24px sans-serif'; g.fillText('215 kWh · LFP', 30, 40); g.fillStyle = '#7ee787'; g.fillRect(30, 230, 18, 18); });
    const bm = mat(0xe9ebec, 0.5, 0.2), bf = mat(0xffffff, 0.5, 0.2, { map: vent });
    const bess = grp(ox, 0.15, BZ + 1.2, -H); gbox(bess, 1.1, 2.35, 1.4, [bm, bm, bm, bm, bf, bm], 0, 1.175, 0);
    info(bess, 'Battery, 215 kWh', 'Outdoor LFP cabinet with its own 125 kW inverter; runs the building in a power cut');
    // the generator: the "Power Generator thing" model, 1.9 m long; a drawn box if it will not load
    let gen = await placeSized('generator', [1.9, 'x'], 0, ox, BZ + 4.3, 0, 0.15);
    if (!gen) { gen = grp(ox, 0.15, BZ + 4.3, -H); gbox(gen, 0.95, 1.2, 1.9, mat(0x2f5f8f, 0.5, 0.3), 0, 0.6, 0); gbox(gen, 0.6, 0.3, 0.02, mat(0x14161a, 0.5), 0, 0.85, 0.96); }
    info(gen, 'Diesel generator, 15 kVA', 'Last resort, started by the hybrid inverter');
    rect(ox - 0.75, ox + 0.75, BZ + 0.6, BZ + 1.8, 2.5); rect(ox - 1.0, ox + 1.0, BZ + 3.8, BZ + 4.8, 1.4);
  }

  // the edge of what you can walk on outside
  const fx0 = xW - 12, fx1 = xE + 12, fz0 = BZ - 12, fz1 = zS + 12;
  seg(fx0, fz0, fx1, fz0, 0.1); seg(fx1, fz0, fx1, fz1, 0.1); seg(fx1, fz1, fx0, fz1, 0.1); seg(fx0, fz1, fx0, fz0, 0.1);
  keep.info = keep.info.filter(i => i.list.length);
  mergeStatic(sc, keep, before);
  return L;
}

// One draw call per material for everything above that never moves and is never picked: walls, chairs, seats, panels.
// Doors, things with a name, the ceilings and the roof (they hide and show), glass and the loaded models stay apart.
function mergeStatic(sc, keep, before) {
  const skip = new Set();
  keep.info.forEach(i => i.list.forEach(m => skip.add(m)));
  [...keep.slab, ...(keep.roof || []), ...keep.ceilings].forEach(m => skip.add(m));
  Object.values(keep.doors).forEach(d => d.obj.traverse(o => skip.add(o)));
  sc.updateMatrixWorld(true);
  const byMat = new Map();
  sc.children.filter(c => !before.has(c)).forEach(top => top.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || skip.has(o) || o.userData.shared || Array.isArray(o.material) || o.material.transparent || !o.geometry.index) return;
    (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(o);
  }));
  for (const [m, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map(o => { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); ['position', 'normal', 'uv'].forEach(k => { if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array((k === 'uv' ? 2 : 3) * g.attributes.position.count), k === 'uv' ? 2 : 3)); }); Object.keys(g.attributes).forEach(k => { if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); }); return g; });
    const merged = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!merged) continue;
    list.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
    sc.add(new THREE.Mesh(merged, m));
  }
}
