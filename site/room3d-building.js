// The rest of the building around the office and the server room (building.js has the layout): the hall with the pool
// table, the games table and the corner sofa; a 2 m hallway to the home theater, the music room, the WC and the kitchen;
// the power room; the open courtyard; the outdoor AC units on the north wall; the outside walls, the roof with its solar, and the ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  plane(140, 140, mat(0xffffff, 1, 0, { map: rep(grassT, 40, 40) }), cx, -0.02, cz, -Math.PI / 2);
  const floor = (rm, m) => plane(rm.x1 - rm.x0 + 0.12, rm.z1 - rm.z0 + 0.12, m, (rm.x0 + rm.x1) / 2, 0.003, (rm.z0 + rm.z1) / 2, -Math.PI / 2);
  const ceiling = (rm, m) => keep.slab.push(plane(rm.x1 - rm.x0 + 0.12, rm.z1 - rm.z0 + 0.12, m, (rm.x0 + rm.x1) / 2, CEIL, (rm.z0 + rm.z1) / 2, Math.PI / 2));
  const ceilM = mat(0xf1f1ee, 0.9, 0, { side: THREE.DoubleSide });
  floor(R('hall'), mat(0xffffff, 0.45, 0, { map: rep(concT.clone(), 6, 6) }));
  floor(R('hallway'), oakM([1, 6]));
  floor(R('music'), oakM([2, 1.4]));
  floor(R('av'), mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 6, 2) }));
  floor(R('theater'), mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 8, 8) }));
  floor(R('wc'), mat(0xffffff, 0.35, 0, { map: rep(tileT.clone(), 3, 3) }));
  floor(R('kitchen'), mat(0xffffff, 0.4, 0, { map: rep(tileT.clone(), 3, 3.5) }));
  floor(R('storage'), mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }));
  floor(R('power'), mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }));
  floor(R('yard'), mat(0xffffff, 1, 0, { map: rep(gravelT, 2, 3) }));
  ['hall', 'hallway', 'av', 'music', 'wc', 'kitchen', 'storage', 'power'].forEach(id => ceiling(R(id), ceilM));

  // ---------- walls ----------
  // a wall along z (at x = at, from z = a to b) or along x (at z = at, from x = a to b), with openings [p, q, top]
  function wall(along, at, a, b, t, m, openings = [], h = CEIL, block = true) {
    const piece = (p, q, y0, y1) => { if (q - p < 0.005 || y1 - y0 < 0.005) return; const mid = (p + q) / 2, hy = y1 - y0;
      if (along === 'z') box(t, hy, q - p, m, at, (y0 + y1) / 2, mid); else box(q - p, hy, t, m, mid, (y0 + y1) / 2, at); };
    const blocker = (p, q) => { if (block && q - p > 0.01) { if (along === 'z') seg(at, p, at, q, t / 2); else seg(p, at, q, at, t / 2); } };
    let s = a;
    for (const [p, q, top = 2.1] of openings.slice().sort((u, v) => u[0] - v[0])) { piece(s, p, 0, h); blocker(s, p); piece(p, q, top, h); s = q; }
    piece(s, b, 0, h); blocker(s, b);
  }
  const door = id => { const d = L.doors.find(q => q.id === id); return [d.a, d.b, d.kind === 'open' ? 2.4 : 2.1]; };
  const T = BLDG_WALL, X = BLDG_EXT;
  wall('z', -5.18, BZ, zS, T, paintM, ['theater', 'av', 'music', 'wc', 'kitchen'].map(door));
  [BZ + 10.06, BZ + 14.0].forEach(z => wall('x', z, xW, -5.24, T, paintM));
  { // the theater's back wall, with the projector's glass port from the AV room
    const pt = L.port, piece = (p, q, y0, y1) => box(q - p, y1 - y0, T, paintM, (p + q) / 2, (y0 + y1) / 2, pt.at);
    piece(xW, pt.a, 0, CEIL); piece(pt.b, -5.24, 0, CEIL); piece(pt.a, pt.b, 0, pt.y0); piece(pt.a, pt.b, pt.y1, CEIL);
    seg(xW, pt.at, -5.24, pt.at, T / 2);
    const pane = new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    [-0.03, 0.03].forEach(o => plane(pt.b - pt.a, pt.y1 - pt.y0, pane, (pt.a + pt.b) / 2, (pt.y0 + pt.y1) / 2, pt.at + o));
  }
  wall('x', BZ + 17.0, -8.24, -5.24, T, paintM);                          // between the WC and the kitchen
  wall('z', -8.30, BZ + 14.06, zS, T, paintM, [door('storage')]);         // the storage room behind them
  wall('z', -3.06, BZ, 0, T, extM, [door('yard')]);
  wall('z', -3.06, 5.0, zS, T, paintM, [door('hallopen')]);
  wall('z', -0.07, BZ, 0, T, extM, [], CEIL, false);         // the server room's walls, seen from the courtyard
  wall('z', RW + 0.07, BZ, 0, T, paintM, [], CEIL, false);   // and from the power room
  wall('x', BZ - 0.135, xW - X, -3.0, X, extM, [], TOPX);
  wall('x', BZ - 0.135, -0.13, xE + X, X, extM, [], TOPX);
  wall('z', xW - X / 2, BZ - 0.26, zS + X, X, extM, [], TOPX);
  wall('x', zS + X / 2, xW - X, -3.0, X, extM, [door('exit')], TOPX);
  wall('z', xE + X / 2, BZ - 0.26, 0, X, extM, [door('power')], TOPX);
  wall('z', xE + 0.185, 0, 5.12, 0.13, extM, [], TOPX, false); // the office's outside skin
  wall('z', xE + X / 2, 5.0, zS + X, X, extM, [door('entry')], TOPX);
  box(xE + X + 3.0, TOPX - CEIL, X, extM, (-3.0 + xE + X) / 2, (CEIL + TOPX) / 2, zS + X / 2); // over the hall's glass
  // the hall's south side: glass from the floor to the ceiling, aluminium mullions
  {
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfece8, roughness: 0.05, transparent: true, opacity: 0.1, envMapIntensity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    const w = xE + 3.0, n = Math.round(w / 1.5);
    plane(w, CEIL, glass, (-3.0 + xE) / 2, CEIL / 2, zS + 0.06);
    for (let k = 0; k <= n; k++) box(0.06, CEIL, 0.12, alu, -3.0 + k * w / n, CEIL / 2, zS + 0.06);
    box(w, 0.06, 0.12, alu, (-3.0 + xE) / 2, 0.03, zS + 0.06); box(w, 0.06, 0.12, alu, (-3.0 + xE) / 2, CEIL - 0.03, zS + 0.06);
    seg(-3.0, zS + 0.06, xE, zS + 0.06, 0.06);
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

  // ---------- lights: a few real ones, and the downlights you see ----------
  const downM = mat(0xffffff, 0.4, 0, { emissive: 0xffe2bf, emissiveIntensity: 2 });
  const disc = (x, z) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), downM); d.rotation.x = Math.PI / 2; d.position.set(x, CEIL - 0.004, z); sc.add(d); keep.slab.push(d); };
  const lamp = (x, z, I = 1.3, dist = 9, color = 0xffd2a0, y = CEIL - 0.4) => { const l = new THREE.PointLight(color, I, dist, 1.6); l.position.set(x, y, z); sc.add(l); keep.bldgLights.push(l); return l; };
  const grid = (rm, nx, nz) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) disc(rm.x0 + (i + 0.5) * (rm.x1 - rm.x0) / nx, rm.z0 + (j + 0.5) * (rm.z1 - rm.z0) / nz); };
  grid(R('hall'), 4, 4); grid(R('hallway'), 1, 8); grid(R('wc'), 2, 1); grid(R('kitchen'), 2, 2); grid(R('storage'), 1, 3); grid(R('power'), 1, 2); grid(R('music'), 2, 1); grid(R('av'), 2, 1);
  { const h = R('hall'); lamp(h.x0 + (h.x1 - h.x0) * 0.3, (h.z0 + h.z1) / 2, 1.6, 11); lamp(h.x0 + (h.x1 - h.x0) * 0.75, (h.z0 + h.z1) / 2, 1.6, 11); }
  { const h = R('hallway'); lamp((h.x0 + h.x1) / 2, h.z0 + 5, 0.7, 7); lamp((h.x0 + h.x1) / 2, h.z1 - 5, 0.7, 7); }
  [['music', 1.1], ['av', 0.5], ['wc', 0.7], ['kitchen', 0.8], ['storage', 0.7, 0xeef3ff], ['power', 0.7, 0xeef3ff]].forEach(([id, I, col]) => { const m = R(id); lamp((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2, I, 7, col); });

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
  ['theater', 'av', 'music', 'wc', 'kitchen'].forEach(id => { const d = L.doors.find(q => q.id === id); hinged(id, -5.24, d.a, d.b - d.a, H, 1); });
  { const d = L.doors.find(q => q.id === 'storage'); hinged('storage', -8.36, d.a, d.b - d.a, H, 1); }
  { const d = L.doors.find(q => q.id === 'yard'); hinged('yard', -3.0, d.a, d.b - d.a, H, -1, 'steel'); }
  { const d = L.doors.find(q => q.id === 'exit'); hinged('exit', d.a, zS + X, d.b - d.a, 0, 1, 'glass'); }
  { const d = L.doors.find(q => q.id === 'entry'); hinged('entry', xE, d.a, d.b - d.a, H, 1, 'glass'); }
  { const d = L.doors.find(q => q.id === 'power'); hinged('power', xE + X, d.a, d.b - d.a, H, -1, 'steel'); }

  // ---------- models ----------
  // a copy of a model scaled to w × h × d metres (after turning it by `turn`), on the floor at (x, z), turned by ry
  async function placeSized(name, size, turn, x, z, ry = 0, y0 = 0) {
    let m; try { m = (await loadModel(name)).clone(true); } catch (e) { return null; }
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
  function diningChair(x, z, ry) { const g = grp(x, 0, z, ry);
    gbox(g, 0.44, 0.05, 0.44, seatM, 0, 0.46, 0); gbox(g, 0.44, 0.42, 0.04, chairM, 0, 0.7, -0.2);
    [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([a, b]) => gbox(g, 0.04, 0.44, 0.04, chairM, a, 0.22, b)); return g; }

  // ---------- the hall ----------
  const hall = R('hall');
  {
    // the pool table: an 8 ft table, its long side along the hall. The model's legs were shortened when it was packed
    // (its body and balls kept their shape) and its floating cue left out, so it scales evenly: balls stay round
    const px = hall.x0 + 3.1, pz = hall.z0 + 5.3;
    const pt = await placeSized('pool-table', [2.54, 'x'], 0, px, pz);
    if (pt) info(pt, 'Pool table, 8 ft', 'Slate bed, with 1.4 m of cue space all round');
    else box(2.54, 0.8, 1.42, mat(0x7a1f1f, 0.8), px, 0.4, pz);
    rect(px - 1.27, px + 1.27, pz - 0.71, pz + 0.71, 0.82);
    // a long lamp over it
    const lampM = mat(0x1d1e21, 0.4, 0.6), glowM = mat(0xffffff, 0.4, 0, { emissive: 0xfff0d8, emissiveIntensity: 2.5 });
    box(1.8, 0.08, 0.22, lampM, px, 1.75, pz); box(1.76, 0.01, 0.18, glowM, px, 1.705, pz);
    [-0.7, 0.7].forEach(dx => box(0.01, CEIL - 1.79, 0.01, lampM, px + dx, (CEIL + 1.79) / 2, pz));
    lamp(px, pz, 1.4, 5, 0xfff0d8, 1.55);

    // the games table: the oak table stretched to 2.4 × 1.2 m, eight chairs
    const gx = hall.x1 - 3.2, gz = hall.z0 + 2.9;
    const gt = await placeSized('oak-table', [2.4, 0.76, 1.2], Math.PI / 2, gx, gz);
    if (gt) info(gt, 'Games table', 'D&D and board games, eight seats'); else box(2.4, 0.76, 1.2, oakM([1, 1]), gx, 0.38, gz);
    rect(gx - 1.2, gx + 1.2, gz - 0.6, gz + 0.6, 0.8);
    const chair = diningChair;
    [-0.8, 0, 0.8].forEach(dx => { chair(gx + dx, gz - 0.95, 0); chair(gx + dx, gz + 0.95, Math.PI); });
    chair(gx - 1.55, gz, Math.PI / 2); chair(gx + 1.55, gz, -Math.PI / 2);
    rect(gx - 1.8, gx + 1.8, gz - 1.2, gz + 1.2, 0.6);

    // the corner sofa facing the TV on the east wall; its chaise points at the TV
    const tz = hall.z0 + 7.9, sx = hall.x1 - 3.4;
    const sofa = await placeSized('corner-sofa', [3.34, 'z'], Math.PI, sx, tz);
    if (sofa) info(sofa, 'Corner sofa', 'Faces the TV, with room for eight'); else box(1.0, 0.8, 3.3, mat(0x77736c, 0.9), sx - 0.75, 0.4, tz);
    rect(sx - 1.25, sx - 0.25, tz - 1.67, tz + 1.67, 0.8, ['x0']); rect(sx - 0.25, sx + 1.25, tz + 0.67, tz + 1.67, 0.6, ['x1', 'z0']);
    // the rug and a low coffee table
    plane(3.4, 3.0, mat(0x6b6157, 0.95), sx + 0.6, 0.006, tz - 0.1, -Math.PI / 2);
    box(1.1, 0.35, 0.6, mat(0x4a3424, 0.55), sx + 0.55, 0.175, tz - 0.45); rect(sx, sx + 1.1, tz - 0.75, tz - 0.15, 0.4);
    // the TV: an 85" panel on the east wall, a long low console under it with the PS5 and the Steam Machine
    const tvx = hall.x1 - 0.04, tvW = 1.89, tvH = 1.08;
    const game = cnv(1280, 720, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2b4b7a'); sky.addColorStop(0.55, '#e28b52'); sky.addColorStop(1, '#3a2a2a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d2433'; for (let i = 0; i < 9; i++) { const bx = i * 150 - 20, bh = 140 + (i * 53) % 160; g.fillRect(bx, h * 0.62 - bh, 120, bh + 400); }
      g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(w * 0.72, h * 0.42, 46, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(40, 40, 220, 14); g.fillStyle = '#7ee787'; g.fillRect(40, 40, 160, 14); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText('PRESS ANY BUTTON', w / 2 - 150, h - 60);
    });
    const tv = grp(tvx, 1.35, tz, -Math.PI / 2);
    tv.add(new THREE.Mesh(new THREE.PlaneGeometry(tvW, tvH), new THREE.MeshBasicMaterial({ map: game, toneMapped: false, color: 0xd6dade })));
    gbox(tv, tvW + 0.02, tvH + 0.02, 0.035, mat(0x0c0c0d, 0.4, 0.3), 0, 0, -0.02);
    info(tv, 'TV, 85"', 'PS5 and Steam Machine in the console under it');
    box(0.42, 0.45, 2.2, mat(0x3c2e22, 0.55), hall.x1 - 0.22, 0.225, tz); rect(hall.x1 - 0.45, hall.x1, tz - 1.1, tz + 1.1, 0.5);
    // the consoles on the console: the "Ps5 & Gta VI" model (with its controller and a game) and the Steam Machine
    const ps5 = await placeSized('ps5', [0.39], 0, hall.x1 - 0.24, tz - 0.55, -H, 0.45);
    if (ps5) info(ps5, 'PlayStation 5 Pro', 'With a DualSense and a game');
    else { const g = grp(hall.x1 - 0.25, 0.45, tz - 0.5); gbox(g, 0.26, 0.39, 0.1, mat(0xf2f2f0, 0.35), 0, 0.195, 0); info(g, 'PlayStation 5 Pro', 'Two controllers'); }
    const sm = await placeSized('steam-machine', [0.16], 0, hall.x1 - 0.22, tz + 0.55, -H, 0.45);
    if (sm) info(sm, 'Steam Machine', 'Valve’s living-room PC, with a Steam Controller');
    else { const g = grp(hall.x1 - 0.25, 0.45, tz + 0.5); gbox(g, 0.16, 0.156, 0.16, mat(0x17181b, 0.5, 0.2), 0, 0.078, 0); info(g, 'Steam Machine', 'Valve’s living-room PC, with a Steam Controller'); }
  }

  // ---------- cube bookshelves: an L that closes the lounge off from the pool and games tables, one in the office ----------
  {
    const nsX = hall.x1 - 4.9, ewZ = hall.z0 + 5.0, U = 1.47;
    const units = [];
    for (let k = 0; k < 2; k++) units.push([nsX - 0.2 + U / 2 + k * U, ewZ, 0]);      // east–west, behind the games table
    for (let k = 0; k < 2; k++) units.push([nsX, ewZ + 0.2 + U / 2 + k * U, H]);      // north–south, behind the sofa
    const of = R('office'); units.push([of.x0 + 0.21, (of.z0 + of.z1) / 2, H]);           // the office's west wall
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
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: film, toneMapped: false, color: 0xbfc4cc })); scr.position.set(mx, sy, th.z0 + 0.16); sc.add(scr);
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
    // two black leather three-seaters facing the screen; the back one on a 30 cm riser
    box(th.x1 - th.x0 - 1.0, 0.3, 2.2, mat(0xffffff, 1, 0, { map: rep(carpetT.clone(), 4, 1) }), mx - 0.5, 0.15, th.z0 + 6.6);
    box(th.x1 - th.x0 - 1.0, 0.012, 0.012, mat(0xffffff, 0.4, 0, { emissive: 0xffb36b, emissiveIntensity: 1.5 }), mx - 0.5, 0.05, th.z0 + 5.49);
    for (const [z, y0] of [[th.z0 + 4.7, 0], [th.z0 + 6.6, 0.3]]) {
      const so = await placeSized('leather-sofa', [2.3, 'x'], Math.PI, mx, z, 0, y0);
      if (so) { info(so, 'Black leather sofa', 'Three seats, facing the screen'); const b = sizeOf(so); rect(b.min.x, b.max.x, b.min.z, b.max.z, y0 + 0.9); }
      else { box(2.3, 0.85, 0.95, mat(0x161616, 0.5), mx, y0 + 0.425, z); rect(mx - 1.15, mx + 1.15, z - 0.48, z + 0.48, y0 + 0.9); }
    }
    // the picture's light cone from the port, faint
    { const len = pt.at - th.z0 - 0.2, g = new THREE.ConeGeometry(1, 1, 4, 1, true); g.rotateY(Math.PI / 4); g.rotateX(-H); g.translate(0, 0, 0.5);
      const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide }));
      beam.scale.set(SW / 2 * 1.41, SH / 2 * 1.41, len); beam.position.set(mx, 2.15, pt.at - 0.02); beam.rotation.y = Math.PI; beam.lookAt(mx, sy, th.z0); sc.add(beam); keep.slab.push(beam); }
    lamp(mx, th.z1 - 1.2, 0.35, 8, 0xffc68a);
  }

  // ---------- the AV room: the projector behind its glass port, and the 32U rack ----------
  {
    const av = R('av'), pt = L.port, mx = (pt.a + pt.b) / 2;
    // the projector (drawn at the Epson's size, 52 × 20 × 45 cm) on a wall shelf, its lens at the glass
    const body = mat(0x1d1e21, 0.4, 0.4), dark = mat(0x111214, 0.5, 0.3), y0 = (pt.y0 + pt.y1) / 2 - 0.11;
    const pj = grp(mx, 0, av.z0 + 0.06);
    gbox(pj, 0.64, 0.03, 0.56, dark, 0, y0 - 0.015, 0.3);
    [-0.26, 0.26].forEach(o => { gbox(pj, 0.03, 0.3, 0.03, dark, o, y0 - 0.18, 0.02); const st = gbox(pj, 0.03, 0.03, 0.62, dark, o, y0 - 0.2, 0.26); st.rotation.x = 0.5; });
    gbox(pj, 0.52, 0.2, 0.45, body, 0, y0 + 0.1, 0.27);
    const vent = cnv(256, 64, (g, w, h) => { g.fillStyle = '#1d1e21'; g.fillRect(0, 0, w, h); g.fillStyle = '#0c0d0f'; for (let x = 8; x < w - 8; x += 8) g.fillRect(x, 10, 4, h - 20); });
    [-1, 1].forEach(sd => { const v = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.12), mat(0xffffff, 0.6, 0.3, { map: vent })); v.position.set(sd * 0.261, y0 + 0.1, 0.27); v.rotation.y = sd * H; pj.add(v); });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.06, 32), mat(0x111214, 0.3, 0.6)); lens.rotation.x = H; lens.position.set(0, y0 + 0.11, 0.02); pj.add(lens);
    const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), mat(0x0b0d12, 0.05, 0.4, { emissive: 0x8fb3ff, emissiveIntensity: 0.8 })); glassL.position.set(0, y0 + 0.11, -0.011); glassL.rotation.y = Math.PI; pj.add(glassL);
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
    // the corner desk: its long side on the outside wall, its return along the south wall; you sit facing the wall
    const top = 0.75, wz = mr.z1 - 1.33, ex = mr.x0 + 0.6; // where you sit along the long side, and the desk's front edge
    const dk = await placeSized('corner-desk', [top], 0, mr.x0 + 0.62, mr.z1 - 1.145, H);
    if (dk) info(dk, 'Corner desk', '225 × 120 cm: screens on the long side, the Mac and the headphones on the return');
    else { box(0.6, 0.04, 2.25, oakM([1, 1]), mr.x0 + 0.31, top - 0.02, mr.z1 - 1.145); box(0.6, 0.04, 0.6, oakM([1, 1]), mr.x0 + 0.91, top - 0.02, mr.z1 - 0.31); }
    rect(mr.x0, ex, mr.z1 - 2.27, mr.z1, top + 0.05); rect(ex, mr.x0 + 1.22, mr.z1 - 0.62, mr.z1, top + 0.05);
    const daw = cnv(1280, 720, (g, w, h) => { g.fillStyle = '#1e1f22'; g.fillRect(0, 0, w, h); const cols = ['#e2725b', '#5b9be2', '#7ee787', '#e3b341', '#bb9af7']; for (let t = 0; t < 10; t++) { g.fillStyle = '#2a2c30'; g.fillRect(0, 60 + t * 60, 180, 56); g.fillStyle = cols[t % 5]; for (let k = 0; k < 6; k++) { const x0 = 200 + Math.random() * 900; g.globalAlpha = 0.7; g.fillRect(x0, 64 + t * 60, 60 + Math.random() * 200, 48); } g.globalAlpha = 1; } g.fillStyle = '#e2725b'; g.fillRect(640, 40, 2, h); });
    // two 27" screens: the "Near-future computer monitor" model on its own stand, turned in a little towards the chair
    for (const sd of [-1, 1]) {
      const mo = await placeSized('monitor', [0.615, 'x'], H, mr.x0 + 0.24, wz + sd * 0.325, H + sd * 0.1, top);
      if (mo) { screenOn(mo, daw); info(mo, '27" monitor', 'One of two, 4K, on its own stand'); }
      else { const s = grp(mr.x0 + 0.2, 1.08, wz + sd * 0.31, H); s.add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map: daw, toneMapped: false, color: 0xd6dade }))); gbox(s, 0.62, 0.36, 0.02, mat(0x0c0c0d, 0.4), 0, 0, -0.012); }
    }
    // the Yamaha speakers on the desk either side of the screens, turned in to the chair
    for (const sd of [-1, 1]) { const sp = await placeSized('yamaha-ns6490', [0.42], 0, mr.x0 + 0.24, wz + sd * 0.79, H + sd * 0.25, top); if (sp) info(sp, 'Yamaha NS-6490', 'One of a pair, on the desk, turned in to the chair'); }
    // the office's keyboard and mouse, the Mac Studio and the headphones on the return
    await placeSized('keyboard', [0.44, 'x'], H, ex - 0.2, wz + 0.03, -H, top);
    await placeSized('mouse', [0.129, 'z'], H, ex - 0.18, wz - 0.4, -H - 0.12, top);
    const mac = await placeSized('mac-studio', [0.197, 'x'], H, mr.x0 + 1.0, mr.z1 - 0.3, Math.PI, top);
    if (mac) info(mac, 'Mac Studio', 'Runs Logic Pro; the screens, the speakers and the piano plug into it');
    const hp = await placeSized('headphones', [0.3], 0, mr.x0 + 0.45, mr.z1 - 0.3, H, top);
    if (hp) info(hp, 'Headphones', 'Closed-back, on their stand, for the piano at night');
    // the same chair as at your desk in the office, pulled up to the desk the same way
    const ch = await placeModelUniform('office-chair', 1.2, H, ex + 0.42, wz, -H);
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
    const t = await placeSized('wc', [0.8], 0, w.x0 + 0.45, w.z0 + 1.9, H); if (t) info(t, 'WC', 'Wall-hung, the cistern in the wall');
    const b = await placeSized('washbasin', [1.6], 0, w.x0 + 1.6, w.z0 + 0.25);
    if (b) { info(b, 'Washbasin', 'Vanity unit with a mirror'); const bb = sizeOf(b); rect(bb.min.x, bb.max.x, w.z0, bb.max.z, 1.0); }
    rect(w.x0, w.x0 + 0.7, w.z0 + 1.65, w.z0 + 2.15, 0.45);
  }

  // ---------- the kitchen: units along the south wall, a table for four ----------
  {
    const k = R('kitchen');
    const kit = await placeSized('kitchen', [2.96, 'x'], Math.PI, k.x0 + 1.5, k.z1 - 0.45);
    if (kit) info(kit, 'Kitchen', 'Sink, hob, oven, dishwasher and a tall fridge'); else box(2.96, 0.9, 0.62, mat(0xb03030, 0.5), k.x0 + 1.5, 0.45, k.z1 - 0.32);
    rect(k.x0, k.x1, k.z1 - 0.9, k.z1, 2.3);
    const tx = k.x0 + 1.3, tz = k.z0 + 0.55;
    const tb = await placeSized('oak-table', [1.2, 0.75, 0.8], Math.PI / 2, tx, tz);
    if (tb) info(tb, 'Kitchen table', 'Four seats'); else box(1.2, 0.75, 0.8, oakM([1, 1]), tx, 0.375, tz);
    rect(tx - 0.6, tx + 0.6, tz - 0.4, tz + 0.4, 0.8);
    [[tx - 0.3, tz + 0.65, Math.PI], [tx + 0.3, tz + 0.65, Math.PI], [tx - 0.95, tz, Math.PI / 2], [tx + 0.95, tz, -Math.PI / 2]].forEach(([x, z, ry]) => diningChair(x, z, ry));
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
    const gen = grp(ox, 0.15, BZ + 4.3, -H); gbox(gen, 0.95, 1.2, 1.9, mat(0x2f5f8f, 0.5, 0.3), 0, 0.6, 0); gbox(gen, 0.6, 0.3, 0.02, mat(0x14161a, 0.5), 0, 0.85, 0.96);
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
