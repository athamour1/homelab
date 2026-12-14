// The rest of the building around the office and the server room (building.js has the layout): the hall with the pool
// table, the games table and the corner sofa; a 2 m hallway to the home theater, the music room, the WC and the kitchen;
// the power room; the server room's rack bay over the old courtyard; the outdoor AC units on the north wall; the outside walls, the roof with its solar, and the ground.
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
  const { sc, keep, mat, box, plane, tex, noise, loadModel, plan, CEIL, doorNames, rackFront } = ctx;
  const L = bldgLayout(plan.p.W, plan.D), { RW, BZ, zS, xW, xE } = L, R = id => L.room(id);
  keep.bldg = L; keep.roof = []; keep.bldgLights = [];
  const before = new Set(sc.children);
  const solids = keep.extraSolids;
  const seg = (ax, az, bx, bz, t = 0.06, y1 = 3) => solids.push({ ax, az, bx, bz, t, y0: 0, y1, walkOnly: true });
  const rect = (x0, x1, z0, z1, y1, exits) => solids.push({ box: true, x0, x1, z0, z1, y0: 0, y1, exits });
  const info = (obj, text, sub) => { if (!obj) return; const list = []; obj.traverse(o => { if (o.isMesh || o.isInstancedMesh) list.push(o); }); keep.info.push({ list, text, sub }); };
  const cnv_ = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const cnv = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return tex(c, srgb); };
  const rep = (t, rx, ry) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  // the flight from the makerspace down to the bunker: under the first flight down, the same way, [x0, z0, x1, z1]
  const BUNKER_STAIR = c => [c.x0, c.z0, c.x1, c.z1];
  const RAMP = L.ramp; // the vehicle ramp down into the basement, from the west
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
  // holes in the ground: where the hall's lounge is sunk below it, the stair down to the building's basement, and under
  // each house, over its basement
  const holes = [[L.pit.x0, L.pit.z0, L.pit.x1, L.pit.z1], [L.cellar.x0, L.cellar.z0, L.cellar.x1, L.cellar.z1], RAMP, ...L.site.houses.map(h => houseRect(h, [0, 0, HOUSE_W, HOUSE_D]))];
  const holed = sh => { holes.forEach(([x0, z0, x1, z1]) => sh.holes.push(new THREE.Path([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, z))))); return sh; };
  // the land round the plot: dry ground, well below the plot's own, so the two never flicker from far above
  { const X0 = cx - 600, X1 = cx + 600, Z0 = cz - 600, Z1 = cz + 600; // out to where the view ends, so it meets the sky
    const geo = new THREE.ShapeGeometry(holed(new THREE.Shape([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]].map(([x, z]) => new THREE.Vector2(x, z))))); geo.rotateX(Math.PI / 2);
    const dry = new THREE.Mesh(geo, mat(0x8d8262, 1, 0, { side: THREE.DoubleSide })); dry.position.y = -0.45; sc.add(dry); }
  // the plot itself, traced from the aerial photo (building.js: BLDG_PLOT): dry meadow, with the roads outside it
  { const P = L.plot, sh = holed(new THREE.Shape(bldgLand(L).map(([x, z]) => new THREE.Vector2(x, z)))); // the notch in, as the drive's
    const meadowT = cnv(512, 512, (g, w, hh) => { g.fillStyle = '#a8996b'; g.fillRect(0, 0, w, hh); for (let i = 0; i < 26000; i++) { const l = Math.random(); g.fillStyle = `rgba(${90 + l * 90 | 0},${95 + l * 70 | 0},${50 + l * 40 | 0},.45)`; g.fillRect(Math.random() * w, Math.random() * hh, 2, 3); } });
    const geo = new THREE.ShapeGeometry(sh); geo.rotateX(Math.PI / 2);
    const land = new THREE.Mesh(geo, mat(0xffffff, 1, 0, { map: rep(meadowT, 0.2, 0.2), side: THREE.DoubleSide })); land.position.y = -0.018; sc.add(land);
    info({ traverse: f => f(land) }, 'The plot', 'About 10,000 m², traced from the aerial photo');
    const c0 = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]), roadM = mat(0x6f6f6c, 0.95, 0, { side: THREE.DoubleSide });
    for (const run of L.roads) { const pos = [], idx = []; // a 6 m ribbon, 1 m outside the boundary
      run.forEach((pi, i) => { const p = P[pi], a = P[run[Math.max(0, i - 1)]], b = P[run[Math.min(run.length - 1, i + 1)]]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        if (nx * (p[0] - c0[0]) + nz * (p[1] - c0[1]) < 0) { nx = -nx; nz = -nz; }
        pos.push(p[0] + nx, -0.2, p[1] + nz, p[0] + nx * 7, -0.2, p[1] + nz * 7); if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); sc.add(new THREE.Mesh(g, roadM)); }
    // and the road across the notch's mouth, outside the gate, joining the two runs
    { const G = bldgGate(L), a = P[L.site.gate.from], b = P[L.site.gate.to], q = (p, k) => [p[0] - G.nx * k, -0.2, p[1] - G.nz * k];
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...q(a, 0), ...q(a, 7), ...q(b, 7), ...q(b, 0)], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); sc.add(new THREE.Mesh(g, roadM)); } }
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
  { const st = R('storage'), c = L.cellar, m = mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }); // round the stair down
    [[st.x0, st.x1, st.z0, c.z0], [st.x0, st.x1, c.z1, st.z1], [st.x0, c.x0, c.z0, c.z1], [c.x1, st.x1, c.z0, c.z1]].forEach(([x0, x1, z0, z1]) => floor({ x0, x1, z0, z1 }, m)); }
  floor(R('power'), mat(0xffffff, 0.7, 0, { map: rep(concT.clone(), 2, 3) }));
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
    if (id === 'out') return extM; if (!id || !(id in PAINT)) return paintM;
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
  wall('z', -3.06, BZ, 0, T, 'paint');                                    // the server room's west wall: no door, the way in is the office's glass door
  wall('z', RW + 0.06, 0.12, 5.0, T, 'paint', [door('radio')]);           // the office and the radio shack
  wall('x', 0.06, RW, xE, T, 'paint', [door('radiopower')]);               // the radio shack and the power room
  wall('z', RW + 0.07, BZ, 0, T, 'paint', [], CEIL, false); // and from the power room
  wall('x', BZ - 0.135, xW - X, -3.0, X, 'paint', [], TOPX);
  wall('x', BZ - 0.135, -3.0, xE + X, X, 'paint', [], TOPX);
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
  // the rack bay: the old courtyard, now the server room's west end (x -3 to 0). Floor, ceilings, partition and the glass front
  // continue the room's; its west wall is the hallway's, its north wall is drawn above. The first rack in it holds the M1000e
  {
    const { FC, PZ } = keep, COLD = -PZ, D = -BZ, bw = 3.0, bx = -bw / 2, RHb = 0.08 + 42 * 0.04445 + 0.053, pT = 0.1, pz = PZ - pT / 2;
    plane(bw, COLD, mat(0x7d7e7a, 0.6), bx, 0.002, PZ / 2, -Math.PI / 2);                  // the cold side's floor
    plane(bw, D - COLD, mat(0x6d6e6a, 0.85), bx, 0.001, (PZ + BZ) / 2, -Math.PI / 2);       // the hot side's
    keep.slab.push(plane(bw, D, mat(0xd8d8d4, 0.95, 0, { side: THREE.DoubleSide }), bx, CEIL, BZ / 2, Math.PI / 2));
    keep.ceilings.push(plane(bw, COLD, mat(0x7c8087, 0.9, 0, { side: THREE.DoubleSide }), bx, FC, PZ / 2, Math.PI / 2));
    const hotFC = D - COLD - 1.2;
    keep.ceilings.push(plane(bw, hotFC, mat(0xf1f1ee, 0.9, 0, { side: THREE.DoubleSide }), bx, FC, BZ + hotFC / 2, Math.PI / 2));
    // rack 4 stands side by side with the three, just west of rack 1 (rx = where its left edge is). The partition is solid
    // from the west wall to it, then open to the slab's underside over it; the scene's own partition stops where it begins
    const rw = 0.8, rx0 = plan.rackX / 100 - rw, part = mat(0x4a4f57, 0.88, 0.02), solidTo = Math.min(rx0 - 2 * rw, 0); // racks 4, 5 and 6, from rack 1 westward
    box(solidTo + 3.0, CEIL, pT, part, (solidTo - 3.0) / 2, CEIL / 2, pz); box(3 * rw, CEIL - RHb, pT, part, rx0 - rw / 2, (CEIL + RHb) / 2, pz);
    // the front toward the office stays the solid sage wall with the TVs (room3d-scene.js draws it)
    // lights: a panel over the cold aisle and one over the hot side, on with the room's
    [[bx, FC - 0.01, PZ / 2, 14], [bx, FC - 0.01, BZ + 0.6, 10]].forEach(([x, y, z, I]) => { const l = new THREE.RectAreaLight(0xf2f5ff, I, 1.2, 0.3); l.position.set(x, y, z); l.lookAt(x, 0, z); l.userData.on = I; sc.add(l); keep.room.push(l);
      keep.ceilings.push(plane(1.2, 0.3, mat(0xffffff, 0.3, 0, { emissive: 0xf2f5ff, emissiveIntensity: 1.2 }), x, FC - 0.004, z, Math.PI / 2)); });
    for (let k = 0; k < 3; k++) { const rx = rx0 - k * rw; // rack 4 + k: 42U 800 × 1200 mm cabinets, the front drawn, the back a perforated door
      const rd = plan.bay[k].d / 1000, cx = rx + rw / 2, PX = 360, W = Math.round(rw * PX), Hh = Math.round(RHb * PX), px = v => Math.round(v * PX), mount = 0.4826, x0 = (rw - mount) / 2, topY = 0.08;
      const front = tex(await rackFront(plan.bay[k])); // the same front the main racks get: each device's photo
      const fm = new THREE.MeshStandardMaterial({ map: front, roughness: 0.5, metalness: 0.25, emissive: 0xffffff, emissiveMap: front, emissiveIntensity: 0.05 }); keep.frontMats.push(fm);
      const back = tex(cnv_(Math.round(rw * 400), Math.round(RHb * 400), (g, w, h) => { g.fillStyle = '#2b2e33'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1d21'; g.fillRect(0, 0, w, 30); g.fillRect(0, h - 24, w, 24); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
        g.fillStyle = '#0d0e10'; for (let y = 44; y < h - 36; y += 8) for (let x = 26 + ((y / 8) % 2) * 4; x < w - 26; x += 8) g.fillRect(x, y, 4, 4); }));
      const powder = mat(0x141518, 0.62, 0.35), satin = mat(0x1b1d21, 0.5, 0.45);
      const body = box(rw, RHb, rd, [powder, powder, powder, powder, fm, mat(0xffffff, 0.6, 0.3, { map: back })], cx, RHb / 2, PZ - 0.012 - rd / 2);
      box(0.018, RHb, 0.03, satin, rx + 0.009, RHb / 2, PZ - 0.005); box(0.018, RHb, 0.03, satin, rx + rw - 0.009, RHb / 2, PZ - 0.005);
      box(rw, 0.08, 0.03, satin, cx, RHb - 0.04, PZ - 0.005); box(rw, 0.053, 0.03, satin, cx, 0.0265, PZ - 0.005);
      { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#111'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(`RACK ${4 + k}`, 128, 47);
        plane(0.16, 0.04, mat(0xffffff, 0.6, 0, { map: tex(c) }), cx, RHb - 0.04, PZ + 0.0105); }
      info(body, plan.bay[k].label, 'Each device\u2019s front from the Racks page. The LED strip down its left rail shows each device\u2019s status, like racks 1 to 3');
      rect(rx, rx + rw, PZ - 0.012 - rd, PZ, RHb);
    }
  }

  // ---------- the roof: a flat slab, a parapet, and the solar ----------
  {
    const slabM = mat(0x5a5d61, 0.9), y0 = CEIL + 0.02, th = 0.28;
    const slab = (x0, x1, z0, z1) => keep.roof.push(box(x1 - x0, th, z1 - z0, slabM, (x0 + x1) / 2, y0 + th / 2, (z0 + z1) / 2));
    slab(xW - X, -3.0, BZ - 0.26, zS + X); slab(-3.0, xE + X, BZ - 0.26, zS + X);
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
  // the indoor doors: the "Wooden Indoor Door" model's leaf (1.0 × 1.9 m as modelled) and its frame (an opening of about
  // 1.06 × 2.02 m), each stretched to its doorway. The frame's casing covers the joint between the leaf and the wall.
  // The model is rigged; its meshes are used unrigged, the leaf turning on the scene's own hinge
  let doorLeaf = null, doorFrame = null;
  try { const src = await loadModel('door'); src.traverse(o => { if (o.isSkinnedMesh) doorLeaf = o; else if (o.isMesh) doorFrame = o; }); } catch (e) { /* drawn doors instead */ }
  let xDoor = null; const XPARTS = ['door_frame_0', 'Cube001_2', 'in_door_3', 'lock_4', 'handle_5'];
  try { xDoor = await loadModel('door-ext'); } catch (e) { /* drawn doors instead */ }
  // a piece of the outside door model: the leaf and its hardware (keepFrame false) or the frame alone (true), scaled
  const xPiece = (parent, keepFrame, sx, sy, sz, px) => { const m3 = cloneModel(xDoor); m3.traverse(o => { if (o.isMesh) o.userData.shared = true; });
    const drop = []; m3.traverse(o => { if (XPARTS.includes(o.name) && (o.name === 'door_frame_0') !== keepFrame) drop.push(o); }); drop.forEach(o => o.removeFromParent());
    m3.rotation.y = Math.PI / 2; const h = new THREE.Group(); h.add(m3); h.scale.set(sx, sy, sz); h.position.set(px, 2.007 * sy + 0.004, 0); parent.add(h); };
  const part = (src, parent) => { const o = new THREE.Mesh(src.geometry, src.material); o.userData.shared = true; parent.add(o); return o; };
  const stopM = mat(0x1c0d07, 0.6);
  function frame(id, face) { // the frame in the wall round a doorway; face: where the leaf's plane is across the wall
    if (!doorFrame) return; const d = L.doors.find(q => q.id === id), len = d.b - d.a, mid = (d.a + d.b) / 2;
    const g = d.along === 'z' ? grp(d.at, 0, mid, H) : grp(mid, 0, d.at, 0), f = part(doorFrame, g), sz = 0.17 / 0.308;
    f.scale.set((len - 0.012) / 1.064, 2.094 / 2.021, sz); // its jambs and head just inside the wall's opening, so no wall shows
    f.position.z = -0.081 * sz;
    // the stop the leaf closes against, on the side it does not swing to: no light through the joint
    const zc = face + Math.sign(d.at - face) * 0.033 - d.at;
    [-1, 1].forEach(sd => gbox(g, 0.022, 2.09, 0.02, stopM, sd * (len / 2 - 0.015), 1.045, zc)); gbox(g, len - 0.012, 0.022, 0.02, stopM, 0, 2.083, zc);
  }
  function hinged(id, hx, hz, len, a0, s, kind = 'wood') {
    const g = grp(hx, 0, hz), m = leafM[kind];
    if (kind === 'wood' && doorLeaf) {
      const leaf = part(doorLeaf, g); leaf.scale.set((len - 0.02) / 1.0, 2.086 / 1.9, 0.045 / 0.05); leaf.position.set(len / 2, 0.004, 0); // the slab is 5 cm of the model's 13 with handles
      frame(id, L.doors.find(d => d.id === id).along === 'z' ? hx : hz);
      keep.doors[id] = { obj: g, apply: o => { g.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: [hx, hz], len, top: 2.1, a0, s };
      doorNames[id] = L.doors.find(d => d.id === id).name; return;
    }
    if (xDoor) { // the outside and plant-room doors: the "door" model, its frame in the wall and the rest on the hinge
      const d = L.doors.find(q => q.id === id), face = d.along === 'z' ? hx : hz, wallT = 2 * Math.abs(face - d.at);
      const piece = xPiece;
      const sx = (len - 0.02) / 2.157; piece(g, false, sx, 2.086 / 4.312, 0.05 / 0.114, 0.01 + 1.079 * sx);
      const fg = d.along === 'z' ? grp(d.at, 0, (d.a + d.b) / 2, H) : grp((d.a + d.b) / 2, 0, d.at, 0);
      piece(fg, true, (len - 0.012) / 2.157, 2.094 / 4.312, (wallT + 0.04) / 0.2, 0);
      // the model's frame is a casing on the wall's faces: line the reveal and lay a threshold, so no wall or grass shows
      const lin = mat(0x0b0b0c, 0.5, 0.3), dz = wallT + 0.03;
      [-1, 1].forEach(sd => gbox(fg, 0.07, 2.16, dz, lin, sd * (len / 2 + 0.025), 1.08, 0)); gbox(fg, len + 0.12, 0.07, dz, lin, 0, 2.125, 0); // 1 cm into the opening, 6 cm over the wall's edge gbox(fg, len, 0.02, dz, mat(0x55585d, 0.5, 0.5), 0, 0.006, 0);
      keep.doors[id] = { obj: g, apply: o => { g.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: [hx, hz], len, top: 2.1, a0, s };
      doorNames[id] = d.name; return;
    }
    const leaf = gbox(g, len - 0.02, 2.06, 0.045, m, len / 2, 1.03, 0);
    if (kind === 'glass') { leaf.userData.pane = true; [0.03, len - 0.05].forEach(x => gbox(g, 0.05, 2.06, 0.05, alu, x, 1.03, 0)); gbox(g, len - 0.04, 0.08, 0.05, alu, len / 2, 0.04, 0); gbox(g, len - 0.04, 0.05, 0.05, alu, len / 2, 2.04, 0); }
    [-1, 1].forEach(sd => gbox(g, 0.12, 0.02, 0.02, handleM, len - 0.12, 1.02, sd * 0.04));
    keep.doors[id] = { obj: g, apply: o => { g.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: [hx, hz], len, top: 2.1, a0, s };
    doorNames[id] = L.doors.find(d => d.id === id).name;
  }
  const H = Math.PI / 2;
  // the office door (room3d-scene.js draws it and its white casing): the same wooden leaf on its hinge
  if (doorLeaf && keep.doors.office) { const od = keep.doors.office.obj; od.clear(); const leaf = part(doorLeaf, od); leaf.scale.set(0.876, 2.086 / 1.9, 0.04 / 0.05); leaf.position.set(0.43, 0.004, 0); frame('office', 4.985); } // the frame covers the scene's white casing
  // into the rooms off the hallway; hb: hinged at the south jamb instead of the north
  ['theater', 'av', 'music', 'wc', 'kitchen', 'pass'].forEach(id => { const d = L.doors.find(q => q.id === id); if (d.hb) hinged(id, -5.24, d.b, d.b - d.a, -H, -1); else hinged(id, -5.24, d.a, d.b - d.a, H, 1); });
  // the radio shack's doors, hinged on the left as you go through: in from the office, on into the power room
  { const d = L.doors.find(q => q.id === 'radio'); hinged('radio', RW + 0.12, d.a, d.b - d.a, H, -1); }
  { const d = L.doors.find(q => q.id === 'radiopower'); hinged('radiopower', d.a, 0, d.b - d.a, 0, -1, 'steel'); }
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
    const tv = grp(tvx, Y + 1.35, tvz, Math.PI); // its bottom edge clear of the PS5 on the stand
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

  // ---------- oak slat screens between the hallway and the hall; potted plants ----------
  { const slatM = mat(0xc9a06a, 0.55), X0 = -3.06;
    for (const [a, b] of L.screens) {
      box(0.1, 0.05, b - a, slatM, X0, 0.025, (a + b) / 2); box(0.1, 0.05, b - a, slatM, X0, CEIL - 0.025, (a + b) / 2);
      const n = Math.round((b - a - 0.05) / 0.12);
      for (let k = 0; k <= n; k++) box(0.09, CEIL - 0.1, 0.045, slatM, X0, CEIL / 2, a + 0.025 + k * (b - a - 0.05) / n);
      seg(X0, a, X0, b, 0.05);
    }
    for (const [x, z, h, y] of L.plants) {
      const pl = await placeSized('plant', [h], 0, x, z, x * 7 + z * 3, y);
      if (pl) info(pl, 'House plant', 'In a pot'); else { box(h * 0.3, h * 0.3, h * 0.3, mat(0xb9b1a3, 0.8), x, y + h * 0.15, z); box(h * 0.5, h * 0.7, h * 0.5, mat(0x3d6b3d, 0.9), x, y + h * 0.65, z); }
      if (!y) rect(x - h * 0.2, x + h * 0.2, z - h * 0.2, z + h * 0.2, h);
    } }

  // ---------- cube bookshelves round the lounge, three on the office's west wall (building.js: L.shelves) ----------
  {
    const blackOf = new Map(), shelfBlack = m => blackOf.get(m) || blackOf.set(m, Object.assign(m.clone(), { map: null, metalnessMap: null, roughnessMap: null, normalMap: null, color: new THREE.Color(0x141416), roughness: 0.85, metalness: 0, envMapIntensity: 0.3 })).get(m);
    const U = L.U, units = L.shelves.map(([x, z, turned]) => [x, z, turned ? H : 0]);
    for (const [x, z, ry] of units) {
      const sh = await placeSized('shelves', [U], 0, x, z, ry);
      if (sh) sh.traverse(o => { if (o.isMesh) o.material = shelfBlack(o.material); }); // black, not the model's white
      const wx = ry ? 0.4 : U, wz = ry ? U : 0.4;
      if (sh) info(sh, 'Cube bookshelf', '4 × 4 cubes, 147 cm: books, games and boxes'); else box(wx, U, wz, mat(0x141416, 0.6), x, U / 2, z);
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
    // the projector: the "Digital Cinema Projector" model, 0.9 m long, on a pedestal with its lens at the glass port
    const dark = mat(0x111214, 0.5, 0.3), yc = (pt.y0 + pt.y1) / 2, PL = 0.9, py = yc - 0.25, pz = av.z0 + 0.1 + PL / 2;
    const pj = grp(0, 0, 0);
    gbox(pj, 0.46, py, 0.7, dark, mx, py / 2, pz); gbox(pj, 0.6, 0.03, 0.95, dark, mx, py - 0.015, pz);
    const pm = await placeSized('projector', [PL, 'z'], 0, mx, pz, Math.PI, py); // the model's lens is at its +z end: turned to the port
    if (pm) pj.add(pm); else gbox(pj, 0.5, 0.46, PL, mat(0x1d1e21, 0.4, 0.4), mx, py + 0.23, pz);
    keep.projLensM = mat(0x0b0d12, 0.05, 0.4, { emissive: 0x8fb3ff, emissiveIntensity: 0.8 });
    const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), keep.projLensM); glassL.position.set(mx, yc, av.z0 + 0.075); glassL.rotation.y = Math.PI; pj.add(glassL);
    rect(mx - 0.3, mx + 0.3, av.z0, pz + PL / 2, 2.4);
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

  // a drawn 27" screen (61 × 36 cm) at (x, y, z): its face turned to `ry0 + yaw` and tipped forward by `tilt`; on a stand
  // or on the wall; `tall` hangs it in portrait
  const bezM = mat(0x0c0c0d, 0.4, 0.3), SWm = 0.61, SHm = 0.36;
  const screen27 = (z, y, x, yaw, tilt, map, text, sub, stand, ry0 = -Math.PI / 2, tall = false) => { const g = grp(x, y, z), w = tall ? SHm : SWm, h = tall ? SWm : SHm; g.rotation.order = 'YXZ'; g.rotation.set(tilt, ry0 + yaw, 0);
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.016, h - 0.016), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xd6dade }))); gbox(g, w, h, 0.03, bezM, 0, 0, -0.016);
    if (stand) { gbox(g, 0.05, 0.2, 0.03, bezM, 0, -h / 2 - 0.02, -0.05); gbox(g, 0.24, 0.012, 0.18, bezM, 0, -h / 2 - 0.114, -0.04); } else gbox(g, 0.1, 0.1, 0.06, bezM, 0, 0, -0.05);
    info(g, tall ? 'Screen' : '27" monitor', text); return g; };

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
    gbox(kit, 0.34, 0.02, 0.9, topM, rd.x1 - 0.17, top + 0.28, cz0 - 1.12); // a short shelf over the HF rig, clear of the screens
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
    rig(cz0 - 1.33, top + 0.29, 0.3, 0.14, 0.26, tuner, 'Antenna tuner', 'Matches the HF antennas to the rig');
    rig(cz0 - 0.93, top + 0.29, 0.26, 0.12, 0.2, face((g, w, h) => { [140, 370].forEach(x => { g.fillStyle = '#e9e2c8'; g.fillRect(x - 100, 25, 200, 110); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 130); g.lineTo(x - 50 + Math.random() * 40, 50); g.stroke(); }); }), 'SWR and power meter', 'Forward and reflected power, cross-needle');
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
    // four more for the station's feeds: the weather station, aircraft (ADS-B), ships (AIS) and the links
    const dash = (title, col, draw) => cnv(1280, 720, (g, w, h) => { g.fillStyle = '#0b0f16'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.font = 'bold 34px sans-serif'; g.fillText(title, 28, 50); g.fillStyle = '#243042'; g.fillRect(28, 66, w - 56, 3); draw(g, w, h); });
    const coast = (g, w, h) => { g.fillStyle = '#10202e'; g.fillRect(28, 84, w - 56, h - 112); g.fillStyle = '#1c3324'; g.beginPath(); g.moveTo(28, 300); g.bezierCurveTo(300, 240, 420, 420, 700, 360); g.bezierCurveTo(900, 320, 1000, 180, w - 28, 220); g.lineTo(w - 28, 84); g.lineTo(28, 84); g.fill();
      g.strokeStyle = 'rgba(120,160,200,.25)'; g.lineWidth = 1; [120, 240, 360].forEach(r => { g.beginPath(); g.arc(640, 400, r, 0, 7); g.stroke(); }); };
    const wx = dash('WEATHER STATION', '#7ee787', (g, w, h) => { [['TEMP', '18.4 °C'], ['HUMIDITY', '62 %'], ['WIND', '14 km/h NW'], ['PRESSURE', '1016 hPa'], ['RAIN 24 h', '0.0 mm'], ['SOLAR', '412 W/m²']].forEach(([k, v], i) => { const x = 40 + (i % 3) * 410, y = 110 + (i / 3 | 0) * 170; g.fillStyle = '#131b27'; g.fillRect(x, y, 380, 150); g.fillStyle = '#8b98a8'; g.font = '24px sans-serif'; g.fillText(k, x + 20, y + 40); g.fillStyle = '#e6edf3'; g.font = 'bold 54px sans-serif'; g.fillText(v, x + 20, y + 112); });
      g.strokeStyle = '#58a6ff'; g.lineWidth = 4; g.beginPath(); for (let x = 40; x < w - 40; x += 12) g.lineTo(x, 600 - 60 * Math.sin(x / 190) - Math.random() * 14); g.stroke(); g.fillStyle = '#8b98a8'; g.font = '22px sans-serif'; g.fillText('Temperature, last 24 h', 40, 690); });
    const craft = (g, n, col, glyph) => { for (let i = 0; i < n; i++) { const x = 80 + (i * 197) % 1100, y = 130 + (i * 131) % 500; g.fillStyle = col; g.font = '30px sans-serif'; g.fillText(glyph, x, y); g.fillStyle = '#c9d1d9'; g.font = '18px monospace'; g.fillText(glyph === '✈' ? ['AEE61' + i, 'RYR7' + i + 'K', 'OAL2' + i, 'DLH1' + i + 'C'][i % 4] + '  FL' + (180 + i * 17) : ['BLUE STAR', 'NISSOS', 'SV-KT' + i, 'HELLENIC'][i % 4] + '  ' + (6 + i % 9) + ' kn', x + 34, y - 4); } };
    const adsb = dash('ADS-B · AIRCRAFT  ' + 23, '#ffd86b', (g, w, h) => { coast(g, w, h); craft(g, 11, '#ffd86b', '✈'); });
    const ais = dash('AIS · SHIPS  ' + 14, '#7ee7ff', (g, w, h) => { coast(g, w, h); craft(g, 8, '#7ee7ff', '▲'); });
    const links = dash('CONNECTIONS', '#bb9af7', (g, w, h) => { [['HF rig CAT', 'up', '14.074 USB-D'], ['VHF/UHF rig CAT', 'up', '145.500 FM'], ['Rotator az/el', 'up', '212° / 34°'], ['SDR server', 'up', '2 clients'], ['APRS iGate', 'up', '38 pkts/h'], ['ADS-B feeder', 'up', '1,240 msg/s'], ['AIS receiver', 'up', '14 vessels'], ['Weather station', 'up', '10 s ago'], ['NetBird remote', 'up', '3 peers'], ['DX cluster', 'down', 'retrying']].forEach(([n, st, v], i) => { const y = 112 + i * 58; g.fillStyle = i % 2 ? '#0f1520' : '#131b27'; g.fillRect(28, y - 34, w - 56, 54); g.fillStyle = st === 'up' ? '#7ee787' : '#ff6b6b'; g.beginPath(); g.arc(60, y - 8, 11, 0, 7); g.fill(); g.fillStyle = '#e6edf3'; g.font = '28px sans-serif'; g.fillText(n, 96, y); g.fillStyle = '#8b98a8'; g.font = '26px monospace'; g.fillText(v, 760, y); }); });
    [[-1, sdr, 'The SDR’s waterfall'], [1, log, 'The log and a map of the contacts']].forEach(([sd, map, text]) => screen27(cz0 + sd * 0.315, top + 0.12 + SHm / 2, rd.x1 - 0.24, -sd * 0.14, 0, map, text, '', true));
    [[-1.5, wx, 'Weather station'], [-0.5, adsb, 'Aircraft round the station, from ADS-B'], [0.5, ais, 'Ships, from AIS'], [1.5, links, 'The station’s connections']].forEach(([k, map, text]) =>
      screen27(cz0 + k * 0.625 - Math.sign(k) * (Math.abs(k) > 1 ? 0.03 : 0), top + 0.12 + SHm + 0.06 + SHm / 2, rd.x1 - 0.1 - (Math.abs(k) > 1 ? 0.1 : 0), -k * 0.2, 0.2, map, text));
    // the same feeds over your desk in the office: four 27" screens above the three big ones, tipped down to the chair
    const world = (g, w, h) => { g.fillStyle = '#0f1c2a'; g.fillRect(28, 84, w - 56, h - 112); g.fillStyle = '#1d3327'; [[120, 170, 330, 240], [330, 400, 150, 230], [560, 150, 240, 200], [600, 340, 190, 260], [800, 140, 380, 260], [1000, 470, 150, 110]].forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x + a / 2, y + b / 2, a / 2, b / 2, 0, 0, 7); g.fill(); }); };
    const traffic = dash('SHIPS (AIS) · AIRCRAFT (ADS-B)', '#7ee7ff', (g, w, h) => { coast(g, w, h); craft(g, 7, '#ffd86b', '✈'); g.save(); g.translate(60, 40); craft(g, 6, '#7ee7ff', '▲'); g.restore(); });
    const fires = dash('NASA FIRMS · ACTIVE FIRES, 24 h', '#ff8a3c', (g, w, h) => { world(g, w, h); for (let i = 0; i < 160; i++) { const c = [[260, 330], [420, 520], [690, 420], [960, 300], [1060, 520], [640, 230]][i % 6], x = c[0] + (Math.random() - 0.5) * 170, y = c[1] + (Math.random() - 0.5) * 120; g.fillStyle = `rgba(255,${60 + Math.random() * 120 | 0},30,.85)`; g.fillRect(x, y, 5, 5); } g.fillStyle = '#c9d1d9'; g.font = '24px monospace'; g.fillText('VIIRS 375 m · 4,812 detections · Greece: 3', 40, 690); });
    const quakes = dash('EARTHQUAKES · USGS / NOA, 7 days', '#ff6b6b', (g, w, h) => { world(g, w, h); [[300, 300, 4.6], [700, 250, 5.8], [735, 300, 3.9], [745, 270, 4.2], [1040, 330, 6.3], [1100, 420, 5.1], [420, 480, 4.9], [900, 240, 4.4]].forEach(([x, y, m]) => { g.strokeStyle = m >= 5.5 ? '#ff6b6b' : '#ffd86b'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, (m - 3) * 11, 0, 7); g.stroke(); g.fillStyle = '#e6edf3'; g.font = '20px monospace'; g.fillText('M' + m.toFixed(1), x + (m - 3) * 11 + 6, y + 6); }); g.fillStyle = '#c9d1d9'; g.font = '24px monospace'; g.fillText('Latest near you: M3.9, 42 km SW, depth 11 km', 40, 690); });
    { const dx = keep.deskX === undefined ? RW / 2 : keep.deskX;
      [[-1.5, wx, 'Weather station'], [-0.5, traffic, 'Ships and aircraft round the station'], [0.5, fires, 'Active fires, from NASA FIRMS'], [1.5, quakes, 'Recent earthquakes']].forEach(([k, map, text]) =>
        screen27(5.0 - 0.1 - (Math.abs(k) > 1 ? 0.1 : 0), 1.47 + 0.08 + SHm / 2, dx - k * 0.625 + Math.sign(k) * (Math.abs(k) > 1 ? 0.03 : 0), -k * 0.2, 0.22, map, text, '', false, Math.PI)); } // left to right as you sit facing them
    // by the theater door, in the hallway: a popcorn machine to its right as you face it, the film now showing to its left
    { const d = L.doors.find(q => q.id === 'theater'), pz = d.a - 0.3 - 0.72;
      const pop = await placeSized('popcorn', [1.6], 0, -5.12 + 0.4, pz, H);
      if (pop) { pop.traverse(o => { if (o.isMesh && o.material.transparent && o.material.map) { o.material = o.material.clone(); o.material.map = null; o.material.color.set(0xdfece8); o.material.opacity = 0.18; o.material.depthWrite = false; } }); info(pop, 'Popcorn machine', 'By the theater door'); }
      else box(0.7, 1.6, 1.4, mat(0xb3181c, 0.5), -5.12 + 0.4, 0.8, pz);
      rect(-5.12, -5.12 + 0.78, pz - 0.72, pz + 0.72, 1.6);
      const bill = cnv(720, 1280, (g, w, h) => { const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#050a1c'); sky.addColorStop(0.6, '#1a2d5a'); sky.addColorStop(1, '#0a0d14'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h * 0.55, 2, 2); }
        const pl = g.createRadialGradient(w * 0.6, h * 0.86, 20, w * 0.6, h * 0.86, h * 0.42); pl.addColorStop(0, '#c26a3b'); pl.addColorStop(0.7, '#5a2c1a'); pl.addColorStop(1, 'rgba(20,10,8,0)'); g.fillStyle = pl; g.beginPath(); g.arc(w * 0.6, h * 1.0, h * 0.42, 0, 7); g.fill();
        g.fillStyle = '#ffd86b'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('NOW PLAYING', w / 2, 110); g.fillStyle = '#fff'; g.font = 'bold 92px sans-serif'; g.fillText('RED', w / 2, 520); g.fillText('HORIZON', w / 2, 620);
        g.font = '34px sans-serif'; g.fillStyle = '#c9d1d9'; g.fillText('2 h 18 min · 4K · Dolby Atmos', w / 2, 700); g.fillStyle = '#7ee787'; g.font = 'bold 40px sans-serif'; g.fillText('Next showing 21:00', w / 2, 1190); });
      screen27(d.b + 0.3 + SHm / 2, 1.55, -5.12 + 0.025, 0, 0, bill, 'Now playing in the theater', '', false, H, true); }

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
      info(g, big ? 'Air conditioner, large' : 'Air conditioner', `Wall split in ${where}; its outdoor unit is on the server room’s north wall`);
    }
    const th = R('theater'), av = R('av'), mr = R('music'), of = R('office'), rd = R('radio'), hl = R('hall');
    await split(th.x0, th.z0 + 6.75, '+x', true, 'the home theater');
    await split(hl.x0 + 5.2, hl.z0, '+z', true, 'the hall');
    await split(av.x1 - 1.3, av.z1, '-z', false, 'the AV room');
    await split(mr.x0 + 1.6, mr.z0, '+z', false, 'the music room');
    await split(of.x0, 2.5, '+x', false, 'the office');
    await split(rd.x1 - 0.65, rd.z0, '+z', false, 'the radio shack');
  }

  // the hall's face of the office wall (the scene draws that wall in the office's sage): the hall's sand, round the office door
  { const m = paintM2('hall'), z = 5.1225, sk = (x0, x1, y0, y1) => box(x1 - x0, y1 - y0, 0.005, m, (x0 + x1) / 2, (y0 + y1) / 2, z);
    sk(-3.0, -1.55, 0, CEIL); sk(-0.65, xE, 0, CEIL); sk(-1.55, -0.65, 2.1, CEIL); }

  // ---------- the outdoor AC units, all on the north wall of the server room, behind the hot side ----------
  // the server room's own, three to a row over the room's middle, and the comfort splits' six, in the rack bay's part of the wall
  {
    const wz = BZ - 0.26, uz = wz - 0.23, pad = mat(0x8a8780, 0.85), steel = mat(0x6d7279, 0.45, 0.6);
    async function group(cx, n, step, name, sub) {
      const cols = Math.min(3, n), rows = Math.ceil(n / 3), all = new THREE.Group(); sc.add(all);
      box(cols * step + 0.3, 0.15, 0.6, pad, cx, 0.075, wz - 0.3);
      for (let i = 0; i < n; i++) {
        const c = i % 3, r = Math.floor(i / 3), ux = cx + (c - (cols - 1) / 2) * step, y0 = r ? 0.15 + r * 1.0 : 0.15;
        const u = await placeSized('ac-outdoor', [step - 0.1, 'x'], 0, ux, uz, Math.PI, y0);
        if (u) all.add(u); else { const g = grp(ux, y0, uz, Math.PI); gbox(g, 0.94, 0.8, 0.32, mat(0xe8e9e6, 0.5, 0.15), 0, 0.4, 0); all.add(g); }
        if (r) [-0.38, 0.38].forEach(o => { box(0.05, 0.05, 0.45, steel, ux + o, y0 - 0.025, wz - 0.225); box(0.04, 0.5, 0.04, steel, ux + o, y0 - 0.27, wz - 0.03); });
      }
      info(all, name, sub);
      rect(cx - cols * step / 2 - 0.1, cx + cols * step / 2 + 0.1, wz - 0.62, wz, rows * 1.0 + 0.2);
    }
    const n = plan.units.length;
    await group(RW / 2, n, 1.1, `Outdoor AC units (${n})`, `One for each ducted unit over the hot side; on the north wall out of the sun, ${Math.ceil(n / 3) > 1 ? 'the top row on wall brackets' : 'on a pad'}`);
    await group(COMFORT_X, 6, 1.0, 'Outdoor AC units, comfort (6)', 'One for each comfort wall split; beside the server room’s, the top row on wall brackets');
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

  // ---------- the two solar fields in the plot's south-west corner, 500 m² each: 120 × 620 W in east–west tents, fenced ----------
  for (const [FX0, FZ0, FX1, FZ1, whose] of L.site.fields) {
    const r = L.roof;
    plane(FX1 - FX0, FZ1 - FZ0, mat(0xffffff, 1, 0, { map: rep(gravelT.clone(), 13, 10) }), (FX0 + FX1) / 2, -0.012, (FZ0 + FZ1) / 2, -Math.PI / 2);
    const cellT = cnv(256, 512, (g, w, h) => { g.fillStyle = '#0d1626'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a3b58'; g.lineWidth = 2; for (let x = 0; x <= w; x += w / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#b8bcc2'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
    const nT = 10, nR = 6, px = r.tentW + 0.3, pz = r.PL + 0.02, ox = (FX0 + FX1) / 2 - (nT * px - 0.3) / 2, oz = (FZ0 + FZ1) / 2 - (nR * pz) / 2;
    const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(r.PW, 0.035, r.PL), mat(0xffffff, 0.25, 0.4, { map: cellT }), nT * 2 * nR);
    const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.75, r.PL), alu, nT * nR);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); let i = 0, k = 0;
    for (let t = 0; t < nT; t++) for (let j = 0; j < nR; j++) { const z = oz + j * pz + r.PL / 2, xm = ox + t * px + r.tentW / 2;
      for (const sd of [-1, 1]) { e.set(0, 0, sd < 0 ? r.tilt : -r.tilt); q.setFromEuler(e); p.set(xm + sd * r.tentW / 4, 0.62 + r.PW / 2 * Math.sin(r.tilt) / 2, z); m4.compose(p, q, s1); panels.setMatrixAt(i++, m4); }
      p.set(xm, 0.375, z); m4.compose(p, new THREE.Quaternion(), s1); legs.setMatrixAt(k++, m4); }
    sc.add(panels); sc.add(legs);
    info({ traverse: f => f(panels) }, `Solar field: ${whose.toLowerCase()}`, '120 × 620 W = 74.4 kWp in east–west tents at 10°, on 500 m²; two 30 kW inverters');
    rect(ox, ox + nT * px - 0.3, oz, oz + nR * pz, 1.0);
    // its two inverters on a frame by the gate, and a chain-link fence: posts and three wires
    [0, 0.8].forEach(o => { const g = grp(FX0 + 1.0, 0, FZ0 + 1.2 + o); gbox(g, 0.3, 0.7, 0.6, mat(0xe9ebec, 0.5, 0.2), 0, 1.1, 0); gbox(g, 0.05, 1.5, 0.05, alu, 0, 0.75, 0); info(g, 'Field inverter, 30 kW', 'One of two, three-phase, feeding the main board through the field cable'); });
    const post = (x, z) => box(0.05, 1.8, 0.05, alu, x, 0.9, z);
    for (let x = FX0; x <= FX1 + 0.01; x += 2.6) { post(x, FZ0); post(x, FZ1); } for (let z = FZ0 + 2.4; z < FZ1 - 0.01; z += 2.4) { post(FX0, z); post(FX1, z); }
    [0.5, 1.1, 1.75].forEach(y => { [FZ0, FZ1].forEach(z => box(FX1 - FX0, 0.015, 0.015, alu, (FX0 + FX1) / 2, y, z)); box(0.015, 0.015, FZ1 - FZ0, alu, FX1, y, (FZ0 + FZ1) / 2); box(0.015, 0.015, FZ1 - FZ0 - 1.4, alu, FX0, y, (FZ0 + 1.4 + FZ1) / 2); });
    seg(FX0, FZ0, FX1, FZ0, 0.05); seg(FX1, FZ0, FX1, FZ1, 0.05); seg(FX1, FZ1, FX0, FZ1, 0.05); seg(FX0, FZ1, FX0, FZ0 + 1.4, 0.05); // the gate is the gap at its north-west corner
  }
  // ---------- the trees (building.js: bldgTrees): the "Olive tree" and "Cypress Tree" models; drawn olives if they will not load ----------
  // ---------- the gravel paths (building.js: bldgPaths): a ribbon along each curve, just above the meadow ----------
  { const pathM = mat(0xffffff, 1, 0, { map: rep(gravelT.clone(), 1, 1), side: THREE.DoubleSide }), all = [];
    for (const pts of L.paths) { const pos = [], uv = [], idx = []; let run = 0;
      pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx *= 0.8 / l; nz *= 0.8 / l;
        if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        pos.push(p[0] + nx, -0.008, p[1] + nz, p[0] - nx, -0.008, p[1] - nz); uv.push(0, run / 1.6, 1, run / 1.6);
        if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, pathM); m.userData.shared = true; sc.add(m); all.push(m); }
    info({ traverse: f => all.forEach(f) }, 'Gravel path', 'Between the building, the houses and the solar fields'); }
  // ---------- the way in for cars (building.js: bldgGate, bldgDrives, site.parking): the gate, asphalt drives, parking ----------
  { const asphT = cnv(256, 256, (g, w, h) => { g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const l = 40 + Math.random() * 50 | 0; g.fillStyle = `rgba(${l},${l},${l + 3},.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
    // a little clear of the meadow and the gravel, and drawn over each other in order (drive, the branch, parking,
    // lines) by a depth offset rather than height, so nothing flickers from far off
    const am = k => mat(0xffffff, 0.92, 0, { map: rep(asphT, 1, 1), side: THREE.DoubleSide, polygonOffset: !!k, polygonOffsetFactor: -k, polygonOffsetUnits: -k });
    const asphM = am(0), asph2 = am(1), asphP = am(2), lineM = mat(0xf2f0e8, 0.6, 0, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), all = [];
    const ribbon = (pts, half, y, m) => { const pos = [], uv = [], idx = []; let run = 0;
      pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx *= half / l; nz *= half / l;
        if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        pos.push(p[0] + nx, y, p[1] + nz, p[0] - nx, y, p[1] - nz); uv.push(0, run / 3, half / 1.5, run / 3);
        if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m2 = new THREE.Mesh(g, m); sc.add(m2); all.push(m2); };
    L.drives.forEach((p, i) => ribbon(p, 1.75, 0.006, i ? asph2 : asphM));
    // parking: asphalt, the bays marked in white with their noses to one side, and a timber pergola over the bays with
    // bougainvillea and jasmine growing over it: shade, and green from above
    const woodM = mat(0x7a5634, 0.85), leafMs = [mat(0x3f6b2a, 0.9), mat(0x557d33, 0.9), mat(0x2f5a2a, 0.9)], bloomM = mat(0xc2307a, 0.8), jasM = mat(0xf4f1e6, 0.8);
    const rnd = i => { const v = Math.sin(i * 91.7 + 17.3) * 43758.5453; return v - Math.floor(v); };
    let seed = 0;
    for (const [x0, z0, x1, z1, bays, name, nose] of L.site.parking) {
      const a = plane(x1 - x0, z1 - z0, asphP, (x0 + x1) / 2, 0.008, (z0 + z1) / 2, -Math.PI / 2); all.push(a);
      // along: the axis the bays sit side by side on; across: from the nose end (c0) to the open end
      const ns = nose === 'n' || nose === 's', A0 = ns ? x0 : z0, A1 = ns ? x1 : z1, bw = 2.7, depth = 5, sgn = nose === 'n' || nose === 'w' ? 1 : -1, c0 = (nose === 'n' ? z0 : nose === 's' ? z1 : nose === 'w' ? x0 : x1) + sgn * 0.1;
      const W = (a2, c) => ns ? [a2, c] : [c, a2], lines = [];
      for (let i = 0; i <= bays; i++) lines.push((A0 + A1) / 2 - bays * bw / 2 + i * bw);
      lines.forEach(t => { const [x, z] = W(t, c0 + sgn * depth / 2); plane(ns ? 0.12 : depth, ns ? depth : 0.12, lineM, x, 0.012, z, -Math.PI / 2); });
      if (name) info({ traverse: f => f(a) }, name, `${bays} cars, ${(x1 - x0).toFixed(0)} × ${(z1 - z0).toFixed(0)} m of asphalt, under a pergola`);
      if (!bays) continue;
      const P = new Map(), put = (m, geo) => { if (!P.has(m)) P.set(m, []); P.get(m).push(geo); };
      const bx = (m, a2, c, w, h, d, y) => { const [x, z] = W(a2, c); put(m, new THREE.BoxGeometry(ns ? w : d, h, ns ? d : w).translate(x, y, z)); };
      const cn = c0 + sgn * 0.15, co = c0 + sgn * (depth - 0.15), la = lines[0] - 0.3, lb = lines[bays] + 0.3, cm = (cn + co) / 2;
      // posts at every bay line, front and back; beams along both rows; rafters across, 45 cm apart
      lines.forEach(t => [cn, co].forEach(c => { bx(woodM, t, c, 0.15, 2.5, 0.15, 1.25); const [x, z] = W(t, c); rect(x - 0.1, x + 0.1, z - 0.1, z + 0.1, 2.5); }));
      [cn, co].forEach(c => bx(woodM, (la + lb) / 2, c, lb - la, 0.25, 0.12, 2.58));
      for (let t = la + 0.1; t < lb; t += 0.45) bx(woodM, t, cm, 0.06, 0.16, Math.abs(co - cn) + 0.8, 2.78);
      // the climbers: leafy clumps over the top (some in flower), up every other post, and a few hanging under the beams
      const leaf = (x, y, z, r, k) => put(k, new THREE.IcosahedronGeometry(r, 0).scale(1, 0.5, 1).translate(x, y, z));
      const area = (lb - la) * Math.abs(co - cn);
      for (let i = 0; i < area * 1.1; i++) { seed++; const t = la + rnd(seed) * (lb - la), c = cn + (co - cn) * rnd(seed + 500), [x, z] = W(t, c), r = 0.35 + rnd(seed + 900) * 0.3, f = rnd(seed + 1300);
        leaf(x, 2.9 + rnd(seed + 1700) * 0.1, z, r, f < 0.14 ? bloomM : f < 0.2 ? jasM : leafMs[seed % 3]); }
      lines.forEach((t, i) => { if (i % 2) return; [cn, co].forEach((c, j) => { const [x, z] = W(t, c); for (let y = 0.4; y < 2.5; y += 0.45) { seed++; leaf(x + (rnd(seed) - 0.5) * 0.15, y, z + (rnd(seed + 50) - 0.5) * 0.15, 0.18 + rnd(seed + 99) * 0.1, (y > 1.8 && j) ? bloomM : leafMs[seed % 3]); } }); });
      for (let t = la + 0.6; t < lb; t += 1.1) [cn, co].forEach(c => { seed++; const [x, z] = W(t, c); leaf(x, 2.3, z, 0.22 + rnd(seed) * 0.12, leafMs[seed % 3]); });
      const g = new THREE.Group(); for (const [m, list] of P) { g.add(new THREE.Mesh(mergeGeometries(list), m)); list.forEach(q => q.dispose()); } sc.add(g);
      info(g, 'Pergola', 'Timber over the bays, with bougainvillea and jasmine growing over it: shade for the cars, and green from above'); }
    info({ traverse: f => all.forEach(f) }, 'Drive', 'Asphalt, 3.5 m: from the gate past the parking to the houses, for cars');
    // the gate: two stone pillars and a black steel sliding gate between them, closed; the notch outside paved as a
    // forecourt off the road
    { const G = bldgGate(L), ry = -Math.atan2(G.uz, G.ux), g = grp(G.x, 0, G.z, ry), stoneM = mat(0x8c8378, 0.9), barM = mat(0x1d1e20, 0.45, 0.6), hw = G.w / 2;
      [-1, 1].forEach(sd => { gbox(g, 0.6, 2.4, 0.6, stoneM, sd * (hw + 0.3), 1.0, 0); gbox(g, 0.7, 0.08, 0.7, mat(0x6f675d, 0.8), sd * (hw + 0.3), 2.24, 0); });
      gbox(g, G.w, 0.06, 0.06, barM, 0, 0.12, 0); gbox(g, G.w, 0.06, 0.06, barM, 0, 1.75, 0); gbox(g, G.w, 0.04, 0.04, barM, 0, 0.95, 0);
      for (let x = -hw + 0.06; x < hw; x += 0.14) gbox(g, 0.025, 1.65, 0.025, barM, x, 0.95, 0);
      info(g, 'Gate', `A ${G.w} m sliding gate between stone pillars across the mouth of the notch: the way in for cars, off the road`); }
  }
  // a model repeated as instances: [x, z, height] each, turned a different way; false if the model will not load
  async function forest(name, list, text, sub) {
    let src; try { src = await loadModel(name); } catch (e) { return false; }
    src.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const base = new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sv = new THREE.Vector3(), all = [];
    src.traverse(o => { if (!o.isMesh) return; const inst = new THREE.InstancedMesh(o.geometry, o.material, list.length), local = new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld);
      list.forEach(([x, z, h], i) => { const k = h / sz.y; e.set(0, i * 2.4, 0); q.setFromEuler(e); p.set(x, 0, z); sv.set(k, k, k); m4.compose(p, q, sv).multiply(local); inst.setMatrixAt(i, m4); });
      sc.add(inst); all.push(inst); });
    info({ traverse: f => all.forEach(f) }, text, sub); return true;
  }
  { const T = L.trees, C = T.cypresses;
    T.forEach(([x, z]) => rect(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 1.6)); C.forEach(([x, z]) => rect(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 3));
    { const G = T.garden, kinds = [['lemon', 'tree-lemon', 'Lemon trees', 0.3], ['fig', 'tree-fig', 'Fig trees', 0.3], ['palm', 'plant-palm', 'Mediterranean fan palms', 0.25], ['shrub', 'plant-shrub', 'Flowering shrubs', 0], ['cactus', 'plant-cactus', 'Prickly pears', 0.3]];
      for (const [k, model, text, r] of kinds) { if (r) G[k].forEach(([x, z, h]) => rect(x - r, x + r, z - r, z + r, Math.min(h, 1.6)));
        await forest(model, G[k], text, `${G[k].length} round the houses, the paths and the building`); } }
    await forest('tree-cypress', C, 'Cypresses', `${C.length} in a row inside the west and north roads`);
    if (!(await forest('tree-olive', T.map(([x, z, s]) => [x, z, 4.4 * s]), 'Olive trees', `${T.length} on the plot: the grove across the south and east, a few in the meadow`)))
    { const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1.5, 7), mat(0x5a4a3a, 0.95), T.length);
    const leafT = cnv(128, 128, (g, w, h) => { g.fillStyle = '#6f7d58'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const l = Math.random(); g.fillStyle = `rgba(${70 + l * 90 | 0},${90 + l * 80 | 0},${60 + l * 50 | 0},.7)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); } });
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat(0xffffff, 1, 0, { map: rep(leafT, 2, 2), flatShading: true }), T.length * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sv = new THREE.Vector3();
    T.forEach(([x, z, s], i) => {
      e.set(0.12 * Math.sin(i * 3.1), i * 1.7, 0.12 * Math.cos(i * 2.3)); q.setFromEuler(e); p.set(x, 0.75 * s, z); sv.set(s, s, s); m4.compose(p, q, sv); trunk.setMatrixAt(i, m4);
      e.set(0, i * 2.1, 0); q.setFromEuler(e);
      p.set(x + 0.3 * Math.sin(i), 2.5 * s, z + 0.3 * Math.cos(i)); sv.set(2.0 * s, 1.35 * s, 1.9 * s); m4.compose(p, q, sv); crown.setMatrixAt(i * 2, m4);
      p.set(x - 0.7 * Math.sin(i * 1.3), 2.1 * s, z - 0.6 * Math.cos(i * 1.3)); sv.set(1.3 * s, 1.0 * s, 1.4 * s); m4.compose(p, q, sv); crown.setMatrixAt(i * 2 + 1, m4);
    });
    sc.add(trunk); sc.add(crown);
    info({ traverse: f => { f(trunk); f(crown); } }, 'Olive trees', `${T.length} on the plot: the grove across the south and east, a few in the meadow`); } }
  // ---------- the houses: the family house from the plans in house.js, three times ----------
  // Built once, in metres from its middle, x east and z south as on the plans, then copied to each place. Its walls
  // run along the rooms' edges, less the doors; windows are glass between a sill and a head. Ground and first floor,
  // a room set back on the flat roof, and the roofs with their solar; the basement is underground and not drawn. Furniture only on the ground floor
  const houseKit = (() => {
    const W = HOUSE_W, D = HOUSE_D, FH = 3.1, SL = 0.2, OVER = 1.5, BAL = 1.8; // floor to floor, slab, the roof's overhang, the balcony
    // two layers: 0 the ground floor and the stairs, 1 everything over it (the first floor, the top floor, the roofs), which
    // Lift the ceiling takes away, so the ground floor shows from above
    let up = 0; const bins = [new Map(), new Map()], put = (m, geo) => { const b = bins[up]; if (!b.has(m)) b.set(m, []); b.get(m).push(geo);
      // floors: textures laid by position from above (a tile every s metres), so they run on across a floor's pieces
      const s = m.userData.planar; if (s) { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s); }
      // walls: laid by position on each face (a tile s metres square), so boards and stones keep their size on any wall
      const w = m.userData.box; if (w) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
          uv.setXY(i, (ny > nx && ny > nz ? p.getX(i) : nx > nz ? p.getZ(i) : p.getX(i)) / w, (ny > nx && ny > nz ? p.getZ(i) : p.getY(i)) / w); } } };
    const blk = (m, x0, x1, y0, y1, z0, z1) => put(m, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2 - W / 2, (y0 + y1) / 2, (z0 + z1) / 2 - D / 2));
    // stacked stone for the columns: long flat stones in courses, in greys and warm browns
    const stoneCT = cnv(256, 512, (g, w, h) => { g.fillStyle = '#3d3a36'; g.fillRect(0, 0, w, h); for (let y = 0; y < h;) { const ch = 10 + Math.random() * 16; for (let x = -Math.random() * 40; x < w;) { const cw = 30 + Math.random() * 70, l = 70 + Math.random() * 60, t = Math.random() * 14; g.fillStyle = `rgb(${l + t},${l + t * 0.6},${l - 4})`; g.fillRect(x + 1, y + 1, cw - 2, ch - 2); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 1, y + 1, cw - 2, 2); x += cw; } y += ch; } });
    // fair-faced concrete for the first floor, and vertical oak boards for the top floor
    const concT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#8e8a83'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.05, 16000); g.fillStyle = 'rgba(40,36,30,.18)'; g.fillRect(0, 0, w, 2); g.fillRect(0, h / 2, w, 2); g.fillRect(0, 0, 2, h); for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) { g.beginPath(); g.arc(x * 2, y * 2, 4, 0, 7); g.fill(); } });
    const boardT = cnv(256, 256, (g, w, h) => { for (let x = 0; x < w; x += 32) { const l = Math.random() * 24 - 12; g.fillStyle = `rgb(${150 + l},${104 + l},${66 + l / 2})`; g.fillRect(x, 0, 32, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 30, 0, 2, h); } noise(g, w, h, 0.04, 4000); });
    // pale stone tiles upstairs, 60 cm with thin joints
    const stoneT = cnv(512, 512, (g, w, h) => { g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.035, 14000); g.fillStyle = 'rgba(120,110,95,.45)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
    const M = { ext: mat(0xeee9df, 0.92), ext1: mat(0xffffff, 0.85, 0, { map: rep(concT, 1, 1) }), int: mat(0xf4f2ec, 0.9), slab: mat(0xdedad2, 0.9), floor: oakM([1, 1]),
      clad: mat(0xffffff, 0.7, 0, { map: rep(boardT, 1, 1) }), col: mat(0xffffff, 0.9, 0, { map: rep(stoneCT, 1, 1) }), fascia: mat(0x26272a, 0.5, 0.3), frame: mat(0x1e1f22, 0.4, 0.5),
      // the oak under the overhangs, lit a little by the hidden LEDs, and the LEDs themselves
      soffit: mat(0xffffff, 0.6, 0, { map: rep(oakT.clone(), 1, 1), emissive: 0x5a3418, emissiveIntensity: 0.55 }), led: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.05, 0.6), toneMapped: false }),
      deck: mat(0xffffff, 0.7, 0, { map: rep(boardT.clone(), 1, 1) }), pv: mat(0xffffff, 0.25, 0.4, { map: cnv(256, 160, (g, w, h) => { g.fillStyle = '#0d1626'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a3b58'; g.lineWidth = 2; for (let x = 0; x <= w; x += w / 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#b8bcc2'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }) }),
      stone: mat(0xffffff, 0.35, 0, { map: rep(stoneT, 1, 1) }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe3ea, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }),
      door: oakM([1, 1]),
      sofa: mat(0x6e6a63, 0.95), counter: mat(0xf3f1ec, 0.5), table: mat(0x8a6a48, 0.6),
      tread: mat(0x9a6b3f, 0.55), steel: mat(0x2a2c30, 0.4, 0.7) };
    M.floor.userData.planar = 2.4; M.stone.userData.planar = 0.6; M.soffit.userData.planar = 2.4; M.deck.userData.planar = 2; M.ext1.userData.box = 2.4; M.clad.userData.box = 2; M.col.userData.box = 1.2;
    const walls = [], furn = [], lit = []; // lit: each room's lamps and the runs of its LED strip, for its lights per house
    // the rooms' paint, a little lighter than the palette, as walls read darker indoors
    const paintM = {}; for (const [k, c] of Object.entries(HOUSE_PALETTE)) paintM[k] = mat(new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.15), 0.9);
    const inside = (p, x, y) => p.reduce((c, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return (ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !c : c; }, false);
    // a floor or slab over the whole house less a hole [x0, y0, x1, y1], reaching e past the walls
    const ring = (m, h0, h1, [x0, y0, x1, y1], e) => { blk(m, -e, W + e, h0, h1, -e, y0); blk(m, -e, W + e, h0, h1, y1, D + e); blk(m, -e, x0, h0, h1, y0, y1); blk(m, x1, W + e, h0, h1, y0, y1); };
    // a beam from (ax, height ay) to (bx, height by) along x, across y0–y1: stringers, rails and ladders
    const beam = (m, ax, ay, bx, by, y0, y1, t) => put(m, new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay), t, y1 - y0).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2 - W / 2, (ay + by) / 2, (y0 + y1) / 2 - D / 2));
    HOUSE_FLOORS.slice(0, 3).forEach((f, i) => { // the basement, the ground floor and the first floor: k -1, 0, 1
      const k = i - 1; up = k === 1 ? 1 : 0;
      const y0 = k < 0 ? -FH : k * FH + (k ? SL / 2 : 0), y1 = k < 0 ? 0 : (k + 1) * FH - SL / 2, R = v => Math.round(v * 10);
      // the walls as 10 cm pieces along lines: h:x,y runs east from (x, y), v:x,y runs south; then the doors cut out
      const units = (ax, ay, bx, by) => { const out = []; ax = R(ax); ay = R(ay); bx = R(bx); by = R(by);
        if (ay === by) for (let x = Math.min(ax, bx); x < Math.max(ax, bx); x++) out.push(`h:${x}:${ay}`);
        else for (let y = Math.min(ay, by); y < Math.max(ay, by); y++) out.push(`v:${ax}:${y}`); return out; };
      const piece = new Map(), mark = (ax, ay, bx, by, t) => units(ax, ay, bx, by).forEach(q => piece.set(q, t));
      for (const r of f.rooms) if (!r.arrow) { const p = housePts(r); p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; mark(x, y, u, v, 'int'); }); }
      [[0, 0, W, 0], [W, 0, W, D], [0, D, W, D], [0, 0, 0, D]].forEach(e => mark(...e, 'ext'));
      if (k >= 0) for (const [ax, ay, bx, by] of f.windows) mark(ax, ay, bx, by, R(Math.hypot(bx - ax, by - ay)) >= 28 ? 'tall' : 'win'); // the long ones floor to ceiling // the basement's are on light wells: not drawn
      for (const [ax, ay, bx, by, kind] of f.doors) units(ax, ay, bx, by).forEach(q => { const t = piece.get(q); if (kind === 'none') piece.delete(q); else if (t) piece.set(q, t === 'int' ? 'gap' : 'gapx'); }); // 'none': no wall, no header
      // the stair is open to the hall on its south, west and east sides: the hall's outline runs round it, but no wall
      { const [x0, y0, x1, y1] = HOUSE_STAIR; [[x0, y1, x1, y1], [x0, y0, x0, y1], [x1, y0, x1, y1]].forEach(e => units(...e).forEach(q => piece.delete(q))); }
      // runs of one kind along each line become boxes
      const lines = new Map(); for (const [q, t] of piece) { const [o, a, b] = q.split(':'), key = o === 'h' ? `h:${b}` : `v:${a}`, i = +(o === 'h' ? a : b); if (!lines.has(key)) lines.set(key, []); lines.get(key).push([i, t]); }
      for (const [key, list] of lines) {
        list.sort((p, q) => p[0] - q[0]); const [o, c] = key.split(':'), at = +c / 10;
        for (let i = 0; i < list.length;) { let j = i; while (j + 1 < list.length && list[j + 1][0] === list[j][0] + 1 && list[j + 1][1] === list[i][1]) j++;
          const t = list[i][1], outer = !(t === 'int' || t === 'gap'), th = outer ? 0.3 : 0.12;
          // a wall that ends here, not against more of its line, goes on by half its thickness: corners close
          const a0 = list[i][0] / 10 - (i > 0 && list[i - 1][0] === list[i][0] - 1 ? 0 : th / 2), a1 = (list[j][0] + 1) / 10 + (j + 1 < list.length && list[j + 1][0] === list[j][0] + 1 ? 0 : th / 2);
          const box = (m, h0, h1) => o === 'h' ? blk(m, a0, a1, h0, h1, at - th / 2, at + th / 2) : blk(m, at - th / 2, at + th / 2, h0, h1, a0, a1), E = k === 1 ? M.ext1 : M.ext;
          if (t === 'int' || t === 'ext') { box(t === 'ext' ? E : M.int, y0, y1); walls.push([...(o === 'h' ? [a0, a1, at - th / 2, at + th / 2] : [at - th / 2, at + th / 2, a0, a1]), y0, y1 - 0.05]); }
          else if (t === 'win' || t === 'tall') { const s = t === 'tall' ? y0 : y0 + 0.9, hd = t === 'tall' ? y1 : y0 + 2.2; if (s > y0) box(E, y0, s); if (hd < y1) box(E, hd, y1); box(M.glass, s, hd);
            // dark frames: the sill and the head, and a mullion at least every 1.6 m
            const bar = (p0, p1, h0, h1) => o === 'h' ? blk(M.frame, p0, p1, h0, h1, at - 0.07, at + 0.07) : blk(M.frame, at - 0.07, at + 0.07, h0, h1, p0, p1), n = Math.ceil((a1 - a0) / 1.6);
            bar(a0, a1, s, s + 0.06); bar(a0, a1, hd - 0.06, hd); for (let q = 0; q <= n; q++) { const pq = a0 + q * (a1 - a0) / n; bar(pq - 0.03, pq + 0.03, s, hd); }
            walls.push([...(o === 'h' ? [a0, a1, at - 0.15, at + 0.15] : [at - 0.15, at + 0.15, a0, a1]), y0, y1 - 0.05]); }
          else box(outer ? E : M.int, y0 + 2.15, y1); // over a door or an opening
          i = j + 1; }
      }
      // each room's walls painted on its side: along every edge of the room, over the wall's pieces there (full height
      // on a wall, under a window's sill and over its head, over a door), 5 mm proud of the wall's face. And its lamp:
      // one in the middle of the ceiling, two in a long room
      up = k === 1 ? 1 : 0;
      for (const r of f.rooms) {
        if (r.arrow || !r.paint) continue;
        const p = housePts(r), m = paintM[r.paint], strips = [];
        p.forEach(([ax, ay], e) => { const [bx, by] = p[(e + 1) % p.length], L2 = Math.hypot(bx - ax, by - ay);
          let nx = (by - ay) / L2, ny = -(bx - ax) / L2; if (!inside(p, (ax + bx) / 2 + nx * 0.2, (ay + by) / 2 + ny * 0.2)) { nx = -nx; ny = -ny; }
          const us = units(ax, ay, bx, by).map(q => piece.get(q)), lo = [Math.min(ax, bx), Math.min(ay, by)];
          // the LED strip: along every stretch of this edge where there is wall (a door's head counts), at the ceiling
          for (let i = 0; i < us.length;) { if (!us[i]) { i++; continue; } let j = i, outer = false; while (j < us.length && us[j]) { if (!(us[j] === 'int' || us[j] === 'gap')) outer = true; j++; }
            strips.push({ a: ay === by ? [lo[0] + i / 10, ay] : [ax, lo[1] + i / 10], b: ay === by ? [lo[0] + j / 10, ay] : [ax, lo[1] + j / 10], n: [nx, ny], off: outer ? 0.15 : 0.06 }); i = j; }
          for (let i = 0; i < us.length;) { let j = i; while (j + 1 < us.length && us[j + 1] === us[i]) j++;
            const t = us[i]; if (t) { const thin = t === 'int' || t === 'gap', off = (thin ? 0.06 : 0.15) + 0.005, a0 = i / 10, a1 = (j + 1) / 10; // units run up from the edge's low end
              const panel = (h0, h1) => (ay === by ? blk(m, Math.min(ax, bx) + a0, Math.min(ax, bx) + a1, h0, h1, ay + ny * off - 0.005, ay + ny * off + 0.005)
                : blk(m, ax + nx * off - 0.005, ax + nx * off + 0.005, h0, h1, Math.min(ay, by) + a0, Math.min(ay, by) + a1));
              if (t === 'int' || t === 'ext') panel(y0, y1); else if (t === 'win') { panel(y0, y0 + 0.9); panel(y0 + 2.2, y1); } else if (t !== 'tall') panel(y0 + 2.15, y1); }
            i = j + 1; } });
        const [cx, cy] = houseLabelAt(r), long = r.rect && houseArea(r) > 30, horiz = long && r.rect[2] - r.rect[0] > r.rect[3] - r.rect[1];
        const pts = long ? (horiz ? [[(3 * r.rect[0] + r.rect[2]) / 4, cy], [(r.rect[0] + 3 * r.rect[2]) / 4, cy]] : [[cx, (3 * r.rect[1] + r.rect[3]) / 4], [cx, (r.rect[1] + 3 * r.rect[3]) / 4]]) : [[cx, cy]];
        lit.push({ k, i: f.rooms.indexOf(r), name: r.name, poly: p, ceil: y1, spots: pts, strips });
      }
      // the floors and slabs: the basement's on the ground; the ground floor's and the slab over it with the stair's hole,
      // the main roof's (the top floor's floor)
      const top = (k + 1) * FH - SL / 2;
      if (k < 0) { blk(M.slab, 0, W, -FH - 0.1, -FH, 0, D); ring(M.int, -0.15, 0, HOUSE_STAIR, 0); } // the basement's floor and its ceiling
      if (k === 0) { ring(M.floor, 0, 0.06, HOUSE_STAIR, 0); up = 1; ring(M.slab, top, top + SL, HOUSE_STAIR, 0.15); up = 0; }
      if (k === 1) { ring(M.slab, top, top + SL, HOUSE_STAIR, OVER); ring(M.stone, y0, y0 + 0.02, HOUSE_STAIR, 0); }
      for (const [x0, y0f, x1, y1f, kind] of f.furn || []) if (kind === 'counter') { blk(M.counter, x0, x1, 0.06, 0.96, y0f, y1f); furn.push([x0, x1, y0f, y1f, 0.9]); } // the rest: models, placed per house
    });
    up = 0;
    // the stairs, three flights of 17 oak treads in one well, each on steel stringers with a glass rail on its open south
    // side. Ground to first floor and first floor to the top floor both start at the well's west end and rise east, one over
    // the other; the flight to the basement starts at the east end and runs west under them
    { const [x0, y0, x1, y1] = HOUSE_STAIR, n = 17, run = (x1 - x0) / n, F1 = FH + SL / 2;
      const flight = (base, h, east) => { const rise = h / n;
        for (let i = 0; i < n; i++) { const a = east ? x0 + i * run : x1 - (i + 1) * run; blk(M.tread, a, a + run + 0.03, base + (east ? 1 : -1) * (i + 1) * rise - 0.05, base + (east ? 1 : -1) * (i + 1) * rise, y0 + 0.02, y1 - 0.02); }
        const ya = east ? base : base - h, yb = east ? base + h : base;
        beam(M.steel, x0, ya - 0.1, x1, yb - 0.1, y1 - 0.06, y1, 0.3); beam(M.steel, x0, ya - 0.1, x1, yb - 0.1, y0, y0 + 0.06, 0.3);
        beam(M.glass, x0, ya + 0.55, x1, yb + 0.55, y1 - 0.03, y1 - 0.01, 0.9); beam(M.steel, x0, ya + 1.0, x1, yb + 1.0, y1 - 0.05, y1 + 0.01, 0.05); };
      flight(0, F1, true); flight(0, FH, false);
      up = 1; flight(F1, FH, true);
      // round the well upstairs: a glass rail on its south side, and on the top floor round all but the top step's east end
      for (const fl of [F1, 2 * FH + SL / 2]) { blk(M.glass, x0, x1, fl, fl + 1.0, y1 - 0.02, y1); blk(M.steel, x0, x1, fl + 1.0, fl + 1.05, y1 - 0.04, y1 + 0.02); }
      { const fl = 2 * FH + SL / 2; blk(M.glass, x0 - 0.02, x0, fl, fl + 1.0, y0, y1); blk(M.glass, x0, x1, fl, fl + 1.0, y0, y0 + 0.02); }
      up = 0; }
    up = 0;
    const AT = 2 * FH + SL / 2, B1 = FH - SL / 2; // the main roof's top (the top floor's floor), the balcony slab's underside
    // a flat roof's edge [x0, y0, x1, y1] (its outline, in plan metres) at slab top y: a dark fascia band from under the
    // slab up past it as a parapet, the oak soffit under the overhang outside the walls [wx0, wy0, wx1, wy1], and a
    // line of warm LED along the wall's top
    const edge = ([x0, y0, x1, y1], y, th, par, [wx0, wy0, wx1, wy1], open = true) => { // open: false, no band on the north side (against a wall)
      const f = 0.08, lo = y - th - 0.12, hi = y + par, e = 0.01; // a centimetre proud of the slab's edge: no faces in one plane
      const n0 = open ? y0 + f : y0 + 0.15; // the side bands stop in the wall
      if (open) blk(M.fascia, x0 - e, x1 + e, lo, hi, y0 - e, y0 + f); blk(M.fascia, x0 - e, x1 + e, lo, hi, y1 - f, y1 + e); blk(M.fascia, x0 - e, x0 + f, lo, hi, n0, y1 - f); blk(M.fascia, x1 - f, x1 + e, lo, hi, n0, y1 - f);
      const u = y - th - 0.02, ins = [x0 + f, y0 + f, x1 - f, y1 - f];
      // the soffit: the band round the walls, out to the fascia
      if (wy0 > ins[1]) blk(M.soffit, ins[0], ins[2], u, u + 0.02, ins[1], wy0); if (wy1 < ins[3]) blk(M.soffit, ins[0], ins[2], u, u + 0.02, wy1, ins[3]);
      if (wx0 > ins[0]) blk(M.soffit, ins[0], wx0, u, u + 0.02, wy0, wy1); if (wx1 < ins[2]) blk(M.soffit, wx1, ins[2], u, u + 0.02, wy0, wy1);
      const l = 0.025; // the LED line where the wall meets the soffit, on the sides that overhang
      if (wy0 > ins[1]) blk(M.led, wx0, wx1, u - l, u, wy0 - l, wy0); if (wy1 < ins[3]) blk(M.led, wx0, wx1, u - l, u, wy1, wy1 + l);
      if (wx0 > ins[0]) blk(M.led, wx0 - l, wx0, u - l, u, wy0, wy1); if (wx1 < ins[2]) blk(M.led, wx1, wx1 + l, u - l, u, wy0, wy1); };
    up = 1;
    // the main roof over the first floor, out 1.5 m all round (its slab is the first floor's ceiling, made above)
    edge([-OVER, -OVER, W + OVER, D + OVER], AT, SL, 0.4, [-0.15, -0.15, W + 0.15, D + 0.15]);
    // the balcony: the first floor reaches out 1.8 m over the front, on the ground floor's ceiling, with a glass rail
    blk(M.slab, -0.15, W + 0.15, B1, B1 + SL, D + 0.15, D + BAL);
    blk(M.stone, 0.15, W - 0.15, B1 + SL, B1 + SL + 0.02, D + 0.15, D + BAL - 0.08);
    edge([-0.15, D - 0.15, W + 0.15, D + BAL], B1 + SL, SL, 0.05, [-0.15, D - 0.15, W + 0.15, D + 0.15], false);
    blk(M.glass, 0, W, B1 + SL + 0.05, B1 + SL + 1.05, D + BAL - 0.14, D + BAL - 0.12); blk(M.frame, 0, W, B1 + SL + 1.05, B1 + SL + 1.1, D + BAL - 0.16, D + BAL - 0.1);
    for (const x of [0.02, W - 0.02]) blk(M.glass, x - 0.01, x + 0.01, B1 + SL + 0.05, B1 + SL + 1.05, D + 0.15, D + BAL - 0.12);
    // the top floor: a room set back round the stair, clad in oak boards, glass to the terrace in front and a window
    // each side; its own flat roof out 0.8 m, the same edge; the terrace decked, a glass rail round it
    const [tx0, ty0, tx1, ty1] = HOUSE_TOP, TH = 2.9, t2 = 0.125, TOPY = AT + TH + 0.25, cut = [9.4, 10.6]; // the opening to the terrace
    blk(M.clad, tx0 - t2, tx1 + t2, AT, AT + TH, ty0 - t2, ty0 + t2);
    for (const x of [tx0, tx1]) { blk(M.clad, x - t2, x + t2, AT, AT + TH, ty0 + t2, 3); blk(M.clad, x - t2, x + t2, AT, AT + TH, 5.5, ty1 + t2); blk(M.clad, x - t2, x + t2, AT + 2.3, AT + TH, 3, 5.5); blk(M.glass, x - 0.02, x + 0.02, AT, AT + 2.3, 3, 5.5); blk(M.frame, x - 0.06, x + 0.06, AT, AT + 2.3, 4.22, 4.28); }
    for (const [a, b] of [[tx0 + t2, cut[0]], [cut[1], tx1 - t2]]) { blk(M.glass, a, b, AT, AT + 2.5, ty1 - 0.02, ty1 + 0.02); blk(M.frame, a, b, AT + 2.44, AT + 2.5, ty1 - 0.06, ty1 + 0.06); const n = Math.ceil((b - a) / 1.6); for (let q = 0; q <= n; q++) { const pq = a + q * (b - a) / n; blk(M.frame, pq - 0.03, pq + 0.03, AT, AT + 2.5, ty1 - 0.06, ty1 + 0.06); } }
    blk(M.clad, tx0 - t2, tx1 + t2, AT + 2.5, AT + TH, ty1 - t2, ty1 + t2);
    blk(M.slab, tx0 - 0.8, tx1 + 0.8, AT + TH, TOPY, ty0 - 0.8, ty1 + 0.8); blk(M.int, tx0, tx1, AT + TH - 0.01, AT + TH, ty0, ty1);
    edge([tx0 - 0.8, ty0 - 0.8, tx1 + 0.8, ty1 + 0.8], TOPY, 0.25, 0.45, [tx0 - t2, ty0 - t2, tx1 + t2, ty1 + t2]);
    { const [x0, y0, x1, y1] = HOUSE_STAIR; for (const [a, b, c, d] of [[tx0, ty0, tx1, y0], [tx0, y1, tx1, ty1], [tx0, y0, x0, y1], [x1, y0, tx1, y1]]) blk(M.floor, a, c, AT, AT + 0.02, b, d); }
    const [ex0, , ex1, ey1] = HOUSE_TERRACE;
    blk(M.deck, ex0, ex1, AT, AT + 0.04, ty1 + t2, ey1);
    blk(M.glass, ex0, ex1, AT + 0.04, AT + 1.1, ey1 - 0.02, ey1); for (const x of [ex0, ex1]) blk(M.glass, x - 0.01, x + 0.01, AT + 0.04, AT + 1.1, ty1 + t2, ey1);
    blk(M.frame, ex0, ex1, AT + 1.1, AT + 1.14, ey1 - 0.05, ey1 + 0.01);
    // the solar (house.js): tilted 10° to the front on low frames, behind the parapets
    { const tilt = Math.PI / 18;
      for (const [px, py, roof] of HOUSE_PV) { const y = roof ? TOPY : AT; put(M.pv, new THREE.BoxGeometry(1.76, 0.04, 1.13).rotateX(tilt).translate(px - W / 2, y + 0.12 + 0.565 * Math.sin(tilt), py - D / 2));
        blk(M.frame, px - 0.8, px + 0.8, y, y + 0.17, py - 0.15, py + 0.15); } } // a frame under the middle, up to the panel
    // stone columns from the ground up to the roof, along the balcony's edge, each lit from below
    up = 0;
    const COLS = [0.35, 6, 14, 19.65], cy = D + OVER - 0.4; // under both the balcony and the roof's edge
    { const glow = glowMat(); glow.color.setRGB(1, 0.62, 0.32);
      for (const x of COLS) { blk(M.col, x - 0.3, x + 0.3, 0, B1, cy - 0.3, cy + 0.3); up = 1; blk(M.col, x - 0.3, x + 0.3, B1, AT - SL, cy - 0.3, cy + 0.3); up = 0; // the upper part goes with Lift the ceiling
        blk(M.led, x - 0.12, x + 0.12, 0.06, 0.075, cy + 0.32, cy + 0.42);
        const q = new THREE.PlaneGeometry(0.6, 2.6), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // bright at the foot
        put(glow, q.translate(x - W / 2, 1.33, cy + 0.305 - D / 2)); } }
    // a stone terrace in front, the house's width and 3.2 m deep, a step up from the garden
    blk(M.stone, -0.5, W + 0.5, 0, 0.06, D + 0.15, D + 3.2);
    const g = new THREE.Group(); // the gables are not indexed and the boxes are: merge a mix without indices
    bins.forEach((b, layer) => { for (const [m, list] of b) { const o = new THREE.Mesh(mergeGeometries(list.some(q => !q.index) ? list.map(q => q.index ? q.toNonIndexed() : q) : list), m); o.userData.upper = layer === 1; g.add(o); list.forEach(q => q.dispose()); } });
    // what you walk on, in plan metres: the floors over each other, the stairs as slopes rising along x
    // ([rect, height at x = ox, rise per metre, ox]), and the stairwell, where the ground floor is not
    const [x0, y0, x1, y1] = HOUSE_STAIR, F1 = FH + SL / 2, sx = x1 - x0;
    const less = ([a, b, c, d], [e, f, g2, h]) => [[a, b, c, f], [a, h, c, d], [a, f, e, h], [g2, f, c, h]]; // a rectangle less a hole in it
    const floors = [{ r: HOUSE_STAIR, void: true }, { r: [0, 0, W, D], y: -FH },
      ...less([0, 0, W, D], HOUSE_STAIR).map(r => ({ r, y: F1 })), ...less([0, 0, W, D], HOUSE_STAIR).map(r => ({ r, y: AT })),
      { r: HOUSE_STAIR, y: 0, k: F1 / sx, ox: x0 }, { r: HOUSE_STAIR, y: -FH, k: FH / sx, ox: x0 }, { r: HOUSE_STAIR, y: F1, k: (AT - F1) / sx, ox: x0 },
      { r: [ex0, ty1 + t2, ex1, ey1], y: AT + 0.04 }, { r: [-0.5, D, W + 0.5, D + 3.2], y: 0.06 }];
    // and into, [rect, from, to]: the walls of every floor, the furniture, the well's open sides (its south rail on every
    // floor, its west and north sides on the top floor, the basement under its top), the top floor's walls and glass (but
    // its opening to the terrace), the terrace's rail, and the columns
    const stops = [...walls.map(w => [w.slice(0, 4), w[4], w[5]]), ...furn.map(([a, b, c, d, h]) => [[a, b, c, d], 0, h + 0.1]),
      [[x0, x1, y1 - 0.03, y1 + 0.03], -FH, AT + 1.1], [[x0 - 0.03, x0 + 0.03, y0, y1], AT + 0.05, AT + 1.1], [[x0, x1, y0 - 0.03, y0 + 0.03], AT + 0.05, AT + 1.1], [[x1 - 0.03, x1 + 0.03, y0, y1], -FH, -0.15],
      ...[[tx0 - t2, tx1 + t2, ty0 - t2, ty0 + t2], [tx0 - t2, tx0 + t2, ty0, ty1], [tx1 - t2, tx1 + t2, ty0, ty1], [tx0, cut[0], ty1 - 0.06, ty1 + 0.06], [cut[1], tx1, ty1 - 0.06, ty1 + 0.06],
        [ex0, ex1, ey1 - 0.06, ey1 + 0.06], [ex0 - 0.06, ex0 + 0.06, ty1, ey1], [ex1 - 0.06, ex1 + 0.06, ty1, ey1]].map(r => [r, AT + 0.05, AT + 2.8]),
      ...COLS.map(x => [[x - 0.32, x + 0.32, cy - 0.32, cy + 0.32], 0, 3])];
    // the top floor's room: two lamps either side of the stair, and an LED strip round its walls
    { const n = (a, b, nx, ny, off) => ({ a, b, n: [nx, ny], off });
      lit.push({ k: 2, i: 0, name: HOUSE_FLOORS[3].rooms[0].name, poly: housePts({ rect: HOUSE_TOP }), ceil: AT + TH - 0.01, spots: [[6, 4.25], [14, 4.25]],
        strips: [n([tx0, ty0], [tx1, ty0], 0, 1, t2), { ...n([tx0, ty1], [tx1, ty1], 0, -1, t2), wash: false }, n([tx0, ty0], [tx0, ty1], 1, 0, t2), n([tx1, ty0], [tx1, ty1], -1, 0, t2)] }); }
    // the doors (hung per house, as they open and close): each on its hinge at (x0, y0), its leaf in the wall's face on
    // the side it opens to, named for the room it opens into. Openings without doors have none
    const doors = [];
    HOUSE_FLOORS.slice(0, 3).forEach((f, i) => { const k = i - 1, y = k < 0 ? -FH : k ? F1 + 0.02 : 0.06; // the floor's top
      for (const [ax, ay, bx, by, kind, side] of f.doors) { if (kind === 'open' || kind === 'none') continue;
        const vert = ax === bx, ext = vert ? ax === 0 || ax === W : ay === 0 || ay === D;
        const [nx, ny] = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[side || (vert ? 'e' : kind === 'front' ? 'n' : 's')];
        const room = f.rooms.find(r => !r.arrow && inside(housePts(r), (ax + bx) / 2 + nx * 0.4, (ay + by) / 2 + ny * 0.4));
        doors.push({ k, y, a: [ax, ay], b: [bx, by], n: [nx, ny], th: ext ? 0.3 : 0.12, front: kind === 'front', name: room ? room.name : 'room' }); } });
    return { g, floors, stops, lit, doors };
  })();
  const houseSpots = [], houseRooms = []; let lightsDirty = true;
  // a house room's lights, as the building's rooms have (lightRoom): ceiling lamps and a hidden LED strip in a cove,
  // set from the 3D view's room lights and by L in the room. Its geometry in the house's own frame, x east and z south
  // of its middle as on the plans
  const tvT = cnv(1280, 720, (g, w, h) => { const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5f9fc4'); sky.addColorStop(0.5, '#f2d6a6'); sky.addColorStop(0.52, '#2f6f86'); sky.addColorStop(1, '#173d4c'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8dcc4'; g.fillRect(0, h * 0.42, w * 0.38, h * 0.1); g.fillStyle = '#6f7a4a'; g.fillRect(0, h * 0.4, w * 0.3, h * 0.04); g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(w * 0.74, h * 0.3, 40, 0, 7); g.fill(); });
  function houseLights(g, h, hi, hname, lr) {
    const W2 = HOUSE_W / 2, D2 = HOUSE_D / 2, id = `house${hi}:${lr.k}:${lr.i}`, upper = lr.k >= 1;
    const discM = mat(0xffffff, 0.4, 0, { emissive: 0xffcf96, emissiveIntensity: 2.2 }), stripM = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), glowM = glowMat(), col = new THREE.Color();
    const boxes = { strip: [], lip: [], disc: [] }, quads = [], bx = (list, w, hgt, d, x, y, z) => list.push(new THREE.BoxGeometry(w, hgt, d).translate(x, y, z));
    // a quad from a to b (each [x, y, z]) and on to c, d: its bright edge (v = 1) along a–b
    const quad = (a, b, c, d) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); quads.push(q); };
    const Y = lr.ceil;
    for (const { a, b, n, off, wash } of lr.strips) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.1; if (len < 0.3) continue;
      const mx = (a[0] + b[0]) / 2 - W2, mz = (a[1] + b[1]) / 2 - D2, horiz = a[1] === b[1], at = k => [mx + n[0] * (off + k), mz + n[1] * (off + k)];
      const [sx, sz] = at(0.035), [lx, lz] = at(0.1);
      bx(boxes.strip, horiz ? len : 0.012, 0.012, horiz ? 0.012 : len, sx, Y - 0.05, sz);
      bx(boxes.lip, horiz ? len : 0.02, 0.08, horiz ? 0.02 : len, lx, Y - 0.07, lz);
      const e = horiz ? [len / 2, 0] : [0, len / 2], p = k => at(k);
      const [w0x, w0z] = p(0.005), [c1x, c1z] = p(0.5);
      quad([w0x - e[0], Y - 0.004, w0z - e[1]], [w0x + e[0], Y - 0.004, w0z + e[1]], [c1x + e[0], Y - 0.004, c1z + e[1]], [c1x - e[0], Y - 0.004, c1z - e[1]]); // on the ceiling
      if (wash !== false) quad([w0x - e[0], Y - 0.12, w0z - e[1]], [w0x + e[0], Y - 0.12, w0z + e[1]], [w0x + e[0], Y - 0.57, w0z + e[1]], [w0x - e[0], Y - 0.57, w0z - e[1]]); // down the wall, where there is one
    }
    const spots = lr.spots.map(([px, py]) => { bx(boxes.disc, 0.4, 0.04, 0.4, px - W2, Y - 0.02, py - D2); const [x, z] = houseWorld(h, px, py); return [x, Y - 0.4, z]; });
    const add = (list, m) => { if (!list.length) return; const o = new THREE.Mesh(mergeGeometries(list), m); list.forEach(q => q.dispose()); g.add(o); if (upper) keep.roof.push(o); return o; };
    add(boxes.strip, stripM); add(boxes.lip, lipM); add(boxes.disc, discM); add(quads, glowM);
    const r = keep.rooms[id] = { name: `${hname} · ${lr.name}`, def: { lights: true, strip: lr.strips.length > 0, rgb: [255, 190, 130] }, lamps: [], base: [], wash: [], extra: null, on: true, discM, stripM, glowM };
    r.apply = st => { r.on = st.lights; discM.emissiveIntensity = st.lights ? 2.2 : 0.03; col.setRGB(st.rgb[0] / 255, st.rgb[1] / 255, st.rgb[2] / 255, THREE.SRGBColorSpace);
      if (st.strip) stripM.color.copy(col).multiplyScalar(1.6); else stripM.color.setRGB(0.03, 0.03, 0.035); glowM.color.copy(col).multiplyScalar(st.strip ? 0.85 : 0); lightsDirty = true; };
    spots.forEach(([x, y, z]) => houseSpots.push([x, y, z, r]));
    houseRooms.push({ h, k: lr.k, poly: lr.poly, id });
  }
  for (const [hi, [hx, hz, w, d, name]] of L.site.houses.entries()) {
    // the long side east–west faces south; a house standing north–south is turned so its front faces west
    const ry = w >= d ? 0 : -Math.PI / 2;
    const g = houseKit.g.clone(); g.position.set(hx, 0, hz); g.rotation.y = ry; sc.add(g); g.traverse(o => { if (o.userData.upper) keep.roof.push(o); });
    info(g, name, `The family house: two storeys over a basement, 4 bedrooms, ${2 * HOUSE_W * HOUSE_D} m². The plans are on Power and room › House. Walk in by the front door: the stair goes up to the bedrooms and on to the top floor and its roof terrace, and down to the basement. Lift the ceiling takes off its roof and first floor`);
    // its floors, stairs and walls in the world: every floor of it is walkable, the walking finds the one you are on
    const h = [hx, hz, w, d], box = r => { const [x0, z0, x1, z1] = houseRect(h, r); return { x0, x1, z0, z1 }; };
    // its doors, as the building's: E or a click opens and closes one, and a closed one is in the way
    { const frontM = oakM([1, 1]);
      houseKit.doors.forEach((d, j) => {
        const off = d.th / 2 - 0.03, at = (p, k) => houseWorld(h, p[0] + d.n[0] * k, p[1] + d.n[1] * k);
        const A = at(d.a, off), B = at(d.b, off), N = at(d.a, off + 1), a0 = Math.atan2(B[1] - A[1], B[0] - A[0]), s = Math.sin(Math.atan2(N[1] - A[1], N[0] - A[0]) - a0) > 0 ? 1 : -1, len = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const id = `house${hi}d${j}`, g2 = grp(A[0], d.y, A[1]), up2 = o => { if (d.k >= 1) keep.roof.push(o); };
        if (d.front && xDoor) { // the outside door of the building, black: its leaf on the hinge, its frame in the wall
          const sx = (len - 0.02) / 2.157; xPiece(g2, false, sx, 2.086 / 4.312, 0.05 / 0.114, 0.01 + 1.079 * sx);
          const C = houseWorld(h, (d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2), fg = grp(C[0], d.y, C[1], -a0);
          xPiece(fg, true, (len - 0.012) / 2.157, 2.094 / 4.312, (d.th + 0.04) / 0.2, 0);
          const lin = mat(0x0b0b0c, 0.5, 0.3), dz = d.th + 0.03; // the reveal lined, as the building's, so no pale wall shows
          [-1, 1].forEach(sd => gbox(fg, 0.07, 2.16, dz, lin, sd * (len / 2 + 0.025), 1.08, 0)); gbox(fg, len + 0.12, 0.07, dz, lin, 0, 2.125, 0); }
        else if (d.front || !doorLeaf) gbox(g2, len - 0.02, 2.08, d.front ? 0.06 : 0.045, d.front ? frontM : leafM.wood, len / 2, 1.045, 0);
        else { const leaf = part(doorLeaf, g2); leaf.scale.set((len - 0.02) / 1.0, 2.086 / 1.9, 0.045 / 0.05); leaf.position.set(len / 2, 0.004, 0);
          if (doorFrame) { const C = houseWorld(h, (d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2), fg = grp(C[0], d.y, C[1], -a0), f = part(doorFrame, fg), sz = (d.th + 0.05) / 0.308;
            f.scale.set((len - 0.012) / 1.064, 2.094 / 2.021, sz); f.position.z = -0.081 * sz; up2(fg); } }
        up2(g2);
        keep.doors[id] = { obj: g2, apply: o => { g2.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: A, len, top: 2.1, a0, s, y0: d.y };
        doorNames[id] = d.front ? `${name} · front door` : `${name} · ${d.name} door`; }); }
    for (const f of houseKit.floors) {
      if (f.void) { L.floors.push({ ...box(f.r), void: true }); continue; }
      const b = box(f.r), q = { x0: b.x0 - 0.002, x1: b.x1 + 0.002, z0: b.z0 - 0.002, z1: b.z1 + 0.002, y: f.y, stack: true }; // pieces overlap a little: no seam to fall through
      if (f.k) { const [ax, az] = houseWorld(h, f.ox, 0), [bx, bz] = houseWorld(h, f.ox + 1, 0); Object.assign(q, { gx: f.k * (bx - ax), gz: f.k * (bz - az), ox: ax, oz: az }); }
      L.floors.push(q);
    }
    for (const [[x0, x1, y0, y1], from, to] of houseKit.stops) solids.push({ box: true, ...box([x0, y0, x1, y1]), y0: from, y1: to, walkOnly: true });
    for (const lr of houseKit.lit) houseLights(g, h, hi, name, lr);
    // the furniture: the building's models. A point of the plans to the world, and a turn on the plans to one in it
    const P = (px, py) => houseWorld(h, px, py), put = (n, size, turn, px, py, face, y0 = 0.06) => placeSized(n, size, turn, ...P(px, py), ry + face, y0);
    const stop = (r, y0, y1) => solids.push({ box: true, ...box(r), y0, y1, walkOnly: true }), F1 = 3.22;
    // the living room: the corner sofa, its back to the west wall, facing an 85" TV on the guest room's wall; a coffee table
    const sofa = await put('corner-sofa', [3.34, 'z'], 0, 1.65, 1.89, Math.PI); if (sofa) info(sofa, 'Corner sofa', 'Facing the TV');
    stop([0.4, 0.22, 1.4, 3.56], 0, 0.8); stop([1.4, 2.6, 2.9, 3.56], 0, 0.6);
    { const [ex, ez] = P(1, 0), [ox, oz] = P(0, 0); // facing east on the plans
      [[1.0, 0.9], [1.0, 1.9], [2.2, 3.1]].forEach(([px, py], i) => seat(...P(px, py), 0.06, ex - ox, ez - oz, i < 2 ? 'Corner sofa' : 'Chaise')); }
    const ct = await put('coffee-table', [0.83, 0.4, 1.31], Math.PI / 2, 3.5, 1.9, 0); if (ct) info(ct, 'Coffee table', 'Between the sofa and the TV'); stop([3.1, 1.25, 3.9, 2.55], 0, 0.45);
    const st = await put('tv-stand', [2.0, 'x'], 0, 6.33, 1.89, -Math.PI / 2); if (st) info(st, 'TV stand', 'Under the TV'); stop([6.1, 0.89, 6.6, 2.89], 0, 0.45);
    { const tv = grp(...((q => [q[0], 1.35, q[1]])(P(6.5, 1.89))), ry - Math.PI / 2); tv.add(new THREE.Mesh(new THREE.PlaneGeometry(1.89, 1.08), new THREE.MeshBasicMaterial({ map: tvT, toneMapped: false, color: 0xd6dade })));
      gbox(tv, 1.91, 1.1, 0.035, mat(0x0c0c0d, 0.4, 0.3), 0, 0, -0.02); info(tv, 'TV, 85"', 'On the living room’s east wall'); }
    // the dining table: the games table's oak table, 2.4 × 1.2 m, and eight chairs
    const dt = await put('oak-table', [2.4, 0.76, 1.2], Math.PI / 2, 17, 6.8, 0); if (dt) info(dt, 'Dining table', 'Oak, eight seats');
    stop([15.8, 6.2, 18.2, 7.4], 0, 0.8);
    [[16.2, 5.85, 0], [17, 5.85, 0], [17.8, 5.85, 0], [16.2, 7.75, Math.PI], [17, 7.75, Math.PI], [17.8, 7.75, Math.PI], [15.4, 6.8, Math.PI / 2], [18.6, 6.8, -Math.PI / 2]].forEach(([px, py, f]) => diningChair(...P(px, py), ry + f));
    // the WCs as the building's: a wall-hung WC and a basin. The guest WC; the family bathroom with a bath; the en-suite with
    // a walk-in shower
    const up1 = (o, y0) => { if (o && y0 > 1) keep.roof.push(o); return o; }; // upstairs: it hides with the first floor under Lift the ceiling
    const wc = async (px, py, face, y0, room) => { const t = up1(await put('wc', [0.8], 0, px, py, face, y0), y0); if (t) info(t, 'WC', `${room}: wall-hung, the cistern in the wall`); };
    const basin = async (px, py, face, y0, room, w = 1.6) => { const b = up1(await put('washbasin', [w], 0, px, py, face, y0), y0); if (b) info(b, 'Washbasin', `${room}: vanity unit with a mirror`); };
    await wc(12.5, 7.42, 0, 0.06, 'Guest WC'); stop([12.15, 7.06, 12.85, 7.8], 0, 0.45); await basin(13.09, 8.6, -Math.PI / 2, 0.06, 'Guest WC'); stop([12.84, 8.0, 13.34, 9.2], 0, 1.0);
    await wc(7.02, 2.2, Math.PI / 2, F1, 'Bathroom'); stop([6.66, 1.85, 7.4, 2.55], F1, F1 + 0.45); await basin(9.69, 1.6, -Math.PI / 2, F1, 'Bathroom'); stop([9.44, 1.0, 9.94, 2.2], F1, F1 + 1.0);
    await wc(7.98, 9.05, -Math.PI / 2, F1, 'En-suite'); stop([7.6, 8.7, 8.34, 9.4], F1, F1 + 0.45); await basin(7.16, 9.6, Math.PI, F1, 'En-suite', 1.0); stop([6.66, 9.35, 7.66, 9.85], F1, F1 + 1.0);
    { const whiteM = mat(0xf7f6f2, 0.15, 0.05), waterM = mat(0xcfe6ea, 0.05, 0, { transparent: true, opacity: 0.7 }), chrome = mat(0xd8dadc, 0.15, 0.9);
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfecef, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
      const at = (px, py, y) => { const g2 = grp(...((q => [q[0], y, q[1]])(P(px, py))), ry); return g2; };
      // the bath along the bathroom's north wall, under its window: 1.7 × 0.75 m
      const bath = at(7.6, 0.53, F1); gbox(bath, 1.7, 0.55, 0.75, whiteM, 0, 0.275, 0); gbox(bath, 1.5, 0.02, 0.55, waterM, 0, 0.47, 0); gbox(bath, 0.04, 0.25, 0.04, chrome, 0.75, 0.68, -0.3);
      info(bath, 'Bath', 'Bathroom: 1.7 m, under the window'); stop([6.75, 0.15, 8.45, 0.9], F1, F1 + 0.6);
      // the walk-in shower in the en-suite's north-east corner: a tray, glass along its south side and part of its west
      // side, the way in at its south-west corner; a rain head
      const sh = at(7.86, 8.14, F1); gbox(sh, 1.04, 0.05, 1.04, whiteM, 0, 0.025, 0); gbox(sh, 0.01, 2.0, 0.6, glass, -0.52, 1.05, -0.22); gbox(sh, 1.04, 2.0, 0.01, glass, 0, 1.05, 0.52);
      gbox(sh, 0.25, 0.02, 0.25, chrome, 0.1, 2.15, -0.1); gbox(sh, 0.02, 0.3, 0.02, chrome, 0.1, 2.3, -0.1);
      info(sh, 'Walk-in shower', 'En-suite: a glass corner with a rain head'); stop([7.32, 7.62, 7.36, 8.22], F1, F1 + 2.0); stop([7.34, 8.64, 8.38, 8.68], F1, F1 + 2.0);
      keep.roof.push(bath, sh); }
  }

  // the houses' warm lights: every room's lamp glows, but lighting all of them would mean some ninety lights, each one
  // a cost for everything drawn. So eight warm lights move to the lamps nearest you (the floor you are on counts most)
  // as you go, and go out with the lights (L)
  { const pool = Array.from({ length: 8 }, () => { const l = new THREE.PointLight(0xffc98a, 0, 7.5, 1.6); sc.add(l); return l; });
    let last = null, wasOn = null;
    keep.follow = (cam, on) => {
      if (!lightsDirty && last && wasOn === on && Math.abs(cam.x - last.x) + Math.abs(cam.y - last.y) + Math.abs(cam.z - last.z) < 0.4) return;
      last = cam.clone(); wasOn = on; lightsDirty = false;
      const near = houseSpots.filter(q => q[3].on).map(([x, y, z]) => [Math.hypot(x - cam.x, (y - cam.y) * 3, z - cam.z), x, y, z]).sort((a, b) => a[0] - b[0]);
      pool.forEach((l, i) => { const n = near[i]; if (n && n[0] < 40) { l.position.set(n[1], n[2], n[3]); l.intensity = on ? 2.4 : 0; } else l.intensity = 0; });
    };
    // the room you stand in, for L: a building room (its light group), or a house room on the floor you are on
    keep.roomHere = p => {
      if (p.y < 4 && p.y > 0.5) { const id = roomAt(p.x, p.z); if (id && id !== 'out') return LGROUP(id); }
      const lv = p.y - 1.65, k = lv < -1.5 ? -1 : lv < 1.6 ? 0 : lv < 4.7 ? 1 : 2;
      for (const q of houseRooms) { if (q.k !== k) continue; const [x, y] = houseLocal(q.h, p.x, p.z);
        if (q.poly.reduce((c, [ax, ay], i) => { const [bx, by] = q.poly[(i + 1) % q.poly.length]; return (ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !c : c; }, false)) return q.id; }
      return null;
    }; }
  // ---------- under the field: the building's basement, empty, and a tunnel from it to each house's basement ----------
  // Its floor at -3.6 m, 3 m clear under a ceiling below the lounge pit. The stair goes down from the storage room. Each
  // tunnel, 2.4 m wide, leaves a house's basement through the middle of its front wall and runs to the nearest side of
  // the building's: straight, or west and then along the building's east side. The tunnels stay at the houses' -3.1 m,
  // with three steps down into the building's basement
  {
    const BF = -3.6, TF = -3.1, BC = -0.6, TW = 2.4, c = L.cellar, E = BLDG_EXT;
    const base = [xW - E, BZ - E, xE + E, zS + E], legs = [], ends = []; // ends: [the end's point, the next point in, house, which end]
    for (const h of L.site.houses) {
      const [px, pz] = houseWorld(h, HOUSE_W / 2, HOUSE_D), west = h[2] < h[3];
      // shortcut: assumes a south-facing house is north of the building, within its width; a west-facing one east of it
      const edge = pz < base[1] ? base[1] : base[3], pts = west ? [[px, pz], [base[2] - 3.5, pz], [base[2] - 3.5, edge]] : [[px, pz], [px, base[1]]];
      ends.push([pts[0], pts[1], h[4], 'house end'], [pts[pts.length - 1], pts[pts.length - 2], h[4], 'building end']);
      for (let i = 0; i + 1 < pts.length; i++) { // each run TW wide, reaching on by half that past a corner
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ea = i ? TW / 2 : 0, eb = i + 2 < pts.length ? TW / 2 : 0;
        if (az === bz) legs.push([Math.min(ax, bx) - (ax < bx ? ea : eb), az - TW / 2, Math.max(ax, bx) + (ax < bx ? eb : ea), az + TW / 2]);
        else legs.push([ax - TW / 2, Math.min(az, bz) - (az < bz ? ea : eb), ax + TW / 2, Math.max(az, bz) + (az < bz ? eb : ea)]);
      }
    }
    // the spaces on a 10 cm grid: 1 the basement, 5 the tunnels, 2 a house (its own walls), 3 the stair's opening above
    const G = 0.1, all = [base, ...legs], X0 = Math.min(...all.map(r => r[0])) - 1, Z0 = Math.min(...all.map(r => r[1])) - 1;
    const NX = Math.ceil((Math.max(...all.map(r => r[2])) + 1 - X0) / G), NZ = Math.ceil((Math.max(...all.map(r => r[3])) + 1 - Z0) / G), cell = new Uint8Array(NX * NZ);
    const fill = ([x0, z0, x1, z1], v) => { for (let j = Math.round((z0 - Z0) / G); j < Math.round((z1 - Z0) / G); j++) for (let i = Math.round((x0 - X0) / G); i < Math.round((x1 - X0) / G); i++) if (i >= 0 && i < NX && j >= 0 && j < NZ) cell[j * NX + i] = v; };
    // and 4 the opening in its floor for the flight down to the bunker (BUNKER_STAIR, under the first flight: no ceiling)
    legs.forEach(r => fill(r, 5)); fill(base, 1); L.site.houses.forEach(h => fill(houseRect(h, [0, 0, HOUSE_W, HOUSE_D]), 2)); fill([c.x0, c.z0, c.x1, c.z1], 3); fill(BUNKER_STAIR(c), 4);
    fill([base[0] - 0.6, RAMP[1], base[0], RAMP[3]], 6); // no wall where the ramp comes in
    const at = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : cell[j * NX + i]), open = v => v === 1 || v === 3 || v === 4 || v === 5;
    // rectangles of cells: runs along each row, grown down while the next row has the same run
    const rects = keepIt => { const out = [], run = new Map();
      for (let j = 0; j <= NZ; j++) { const now = new Set();
        for (let i = 0; j < NZ && i < NX; i++) if (keepIt(at(i, j))) { let e = i; while (e + 1 < NX && keepIt(at(e + 1, j))) e++; now.add(i + ',' + e); i = e; }
        for (const [k, r] of run) if (!now.has(k)) { out.push(r); run.delete(k); }
        for (const k of now) { const [a, e] = k.split(',').map(Number); if (!run.has(k)) run.set(k, [X0 + a * G, Z0 + j * G, X0 + (e + 1) * G, 0]); run.get(k)[3] = Z0 + (j + 1) * G; } }
      return out; };
    const bins = new Map(), put = (m, x0, x1, y0, y1, z0, z1) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
    const wallM = mat(0xc9c4b8, 0.95), floorM = mat(0xffffff, 0.8, 0, { map: rep(concT.clone(), 1, 1) }), ceilM2 = mat(0xeeece6, 0.9), ledM = mat(0xffffff, 0.4, 0, { emissive: 0xfff1d6, emissiveIntensity: 1.2 });
    for (const [x0, z0, x1, z1] of rects(v => v === 1 || v === 3)) { put(floorM, x0, x1, BF - 0.15, BF, z0, z1); L.floors.push({ x0, x1, z0, z1, y: BF, stack: true }); }
    for (const [x0, z0, x1, z1] of rects(v => v === 5)) { put(floorM, x0, x1, BF - 0.15, TF, z0, z1); L.floors.push({ x0, x1, z0, z1, y: TF, stack: true }); }
    for (const [x0, z0, x1, z1] of rects(v => v === 1 || v === 5)) put(ceilM2, x0, x1, BC, BC + 0.15, z0, z1);
    // where a tunnel meets the basement, two treads inside it step down the last 0.5 m
    for (const [x0, z0, x1, z1] of legs) { const d = Math.abs(z1 - base[1]) < 1e-6 ? 1 : Math.abs(z0 - base[3]) < 1e-6 ? -1 : 0, e = d > 0 ? base[1] : base[3];
      for (let k = 1; d && k < 3; k++) { const y = TF - k * (TF - BF) / 3, za = e + d * (k - 1) * 0.3, zb = e + d * k * 0.3;
        put(floorM, x0, x1, BF, y, Math.min(za, zb), Math.max(za, zb)); L.floors.push({ x0, x1, z0: Math.min(za, zb), z1: Math.max(za, zb), y, stack: true }); } }
    // the walls: wherever the space ends against the ground, 20 cm of concrete outside it, merged into runs
    const W2 = 0.2, runs = new Map(), unit = (key, k, data) => { if (!runs.has(key)) runs.set(key, []); runs.get(key).push([k, data]); };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { if (!open(at(i, j))) continue;
      const lv = at(i, j) === 5 ? 1 : 0; // a tunnel's walls stand on its own, higher floor
      if (!at(i, j - 1)) unit(`n:${j}:${lv}`, i, j); if (!at(i, j + 1)) unit(`s:${j + 1}:${lv}`, i, j); if (!at(i - 1, j)) unit(`w:${i}:${lv}`, j, i); if (!at(i + 1, j)) unit(`e:${i + 1}:${lv}`, j, i); }
    for (const [key, list] of runs) { list.sort((a, b) => a[0] - b[0]); const [o, n, lv] = key.split(':'), line = (o === 'n' || o === 's' ? Z0 : X0) + +n * G, F = +lv ? TF : BF;
      for (let a = 0; a < list.length;) { let b = a; while (b + 1 < list.length && list[b + 1][0] === list[b][0] + 1) b++;
        // past an outside corner (no space beyond the run's end) the wall goes on round it; at an inside one it stops
        const ns = o === 'n' || o === 's', rc = list[a][1], beyond = k => open(ns ? at(k, rc) : at(rc, k));
        const lo = (ns ? X0 : Z0) + list[a][0] * G - (beyond(list[a][0] - 1) ? 0 : W2), hi = (ns ? X0 : Z0) + (list[b][0] + 1) * G + (beyond(list[b][0] + 1) ? 0 : W2);
        const t0 = o === 'n' || o === 'w' ? line - W2 : line, t1 = t0 + W2;
        if (o === 'n' || o === 's') { put(wallM, lo, hi, F, BC + 0.15, t0, t1); solids.push({ box: true, x0: lo, x1: hi, z0: t0, z1: t1, y0: F, y1: BC - 0.05, walkOnly: true }); }
        else { put(wallM, t0, t1, F, BC + 0.15, lo, hi); solids.push({ box: true, x0: t0, x1: t1, z0: lo, z1: hi, y0: F, y1: BC - 0.05, walkOnly: true }); }
        a = b + 1; } }
    // a light strip down the middle of each tunnel's ceiling
    for (const [x0, z0, x1, z1] of legs) { const along = x1 - x0 > z1 - z0, cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2; if (along) put(ledM, x0 + 0.3, x1 - 0.3, BC - 0.03, BC, czm - 0.06, czm + 0.06); else put(ledM, cxm - 0.06, cxm + 0.06, BC - 0.03, BC, z0 + 0.3, z1 - 0.3); }
    // the stair: 17 treads descending south from the storage floor, a glass rail on its open east side, and the shaft
    // round its opening between the floor and the basement's ceiling
    { const n = 17, run = (c.z1 - c.z0) / n, rise = -BF / n, treadM = mat(0x9a6b3f, 0.55), glassM = new THREE.MeshPhysicalMaterial({ color: 0xcfe3ea, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
      for (let i = 0; i < n; i++) put(treadM, c.x0 + 0.02, c.x1 - 0.02, -(i + 1) * rise - 0.05, -(i + 1) * rise, c.z0 + i * run, c.z0 + (i + 1) * run + 0.03);
      const len = Math.hypot(c.z1 - c.z0, BF), ang = Math.atan2(-BF, c.z1 - c.z0);
      const slope = (m, y, t, x0, x1) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(new THREE.BoxGeometry(x1 - x0, t, len).rotateX(ang).translate((x0 + x1) / 2, BF / 2 + y, (c.z0 + c.z1) / 2)); };
      slope(glassM, 0.55, 0.9, c.x1 - 0.03, c.x1 - 0.01); slope(alu, 1.0, 0.05, c.x1 - 0.05, c.x1 + 0.01);
      put(glassM, c.x0, c.x1, 0, 1.0, c.z1 - 0.02, c.z1); put(glassM, c.x1 - 0.02, c.x1, 0, 1.0, c.z0 + 1.0, c.z1); // round the opening upstairs
      put(wallM, c.x0 - 0.1, c.x1 + 0.1, BC, 0, c.z0 - 0.1, c.z0); put(wallM, c.x0 - 0.1, c.x1 + 0.1, BC, 0, c.z1, c.z1 + 0.1);
      put(wallM, c.x0 - 0.1, c.x0, BC, 0, c.z0, c.z1); put(wallM, c.x1, c.x1 + 0.1, BC, 0, c.z0, c.z1);
      // walking: no ground floor over it, the stair as a slope; its rail and the opening's south end stop you
      L.floors.push({ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, void: true }, { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, y: 0, stack: true, gx: 0, gz: BF / (c.z1 - c.z0), ox: 0, oz: c.z0 });
      solids.push({ box: true, x0: c.x1 - 0.03, x1: c.x1 + 0.03, z0: c.z0 + 1.0, z1: c.z1, y0: BF, y1: 1.1, walkOnly: true }, { box: true, x0: c.x0, x1: c.x1, z0: c.z1 - 0.03, z1: c.z1 + 0.03, y0: 0.05, y1: 1.1, walkOnly: true }); }
    // ----- the lobby: where the three tunnels and the stair arrive, walled off from the makerspace. A gallery along the
    // north wall, a spine down the east tunnels' line, a gallery along the south wall to the foot of the stair -----
    const partM = mat(0xe4e0d6, 0.9), leafM = mat(0x8a5a35, 0.6), knobM = mat(0xd8d8d8, 0.3, 0.8);
    const block = (x0, x1, y0, y1, z0, z1) => { put(partM, x0, x1, y0, y1, z0, z1); if (y0 < BC - 1) solids.push({ box: true, x0, x1, z0, z1, y0, y1, walkOnly: true }); };
    // a door leaf hinged at (x, z), reaching along angle a0 when shut
    const leaf = (id, name, x, z, y, a0, len, s) => { const g = grp(x, y, z);
      gbox(g, len - 0.02, 2.08, 0.06, leafM, len / 2, 1.04, 0); [-1, 1].forEach(f => gbox(g, 0.12, 0.03, 0.04, knobM, len - 0.14, 1.02, f * 0.05));
      keep.doors[id] = { obj: g, apply: o => { g.rotation.y = -(a0 + s * o * Math.PI / 2); }, hinge: [x, z], len, top: 2.1, a0, s, y0: y };
      doorNames[id] = name; };
    // a 12 cm wall along x (axis 'x', at z = line) or along z, from a to b, with a 1.2 m door at `at`
    const wall = (axis, line, a, b, y, at, id, name, s = 1) => {
      const bx = (u, v, y0, y1) => (axis === 'x' ? block(u, v, y0, y1, line - 0.06, line + 0.06) : block(line - 0.06, line + 0.06, y0, y1, u, v));
      if (at === undefined) return bx(a, b, y, BC);
      bx(a, at - 0.6, y, BC); bx(at + 0.6, b, y, BC); bx(at - 0.6, at + 0.6, y + 2.1, BC);
      leaf(id, name, axis === 'x' ? at - 0.6 : line, axis === 'x' ? line : at - 0.6, y, axis === 'x' ? 0 : Math.PI / 2, 1.2, s); };
    const LW = 3.2, LE = 6.55, LN = -1.3, LS = 14.2, WX = base[0]; // the spine's sides, the north and south galleries' inner walls
    wall('z', -4.4, base[1], LN, BF);
    wall('x', LN, -4.4, LW, BF);
    wall('z', LW, LN, LS, BF);
    wall('x', LS, c.x1, LW, BF, c.x1 + 1.05, 'shopWest', 'Workshop door', -1); // just past the foot of the stair
    // the stair walled in on both sides, and the lobby carried round its west side to the way down to the bunker
    wall('z', c.x0 - 0.06, c.z0, c.z1, BF); wall('z', c.x1 + 0.06, c.z0 - 1.3, LS, BF); wall('x', c.z0 - 1.3, WX, c.x1 + 0.12, BF);
    [[c.x0 - 0.12, c.x0], [c.x1, c.x1 + 0.12]].forEach(([x0, x1]) => solids.push({ box: true, x0, x1, z0: c.z0 + 0.5, z1: c.z1, y0: BF, y1: 0, walkOnly: true })); // up to the storage floor, so no stepping off the flight
    wall('z', LE, base[1], base[3], BF, 7.6, 'shopEast', 'Electronics and welding door', -1);
    // a door at each end of each tunnel: at the house's basement wall, and where it reaches the building's
    ends.forEach(([[px, pz], [qx, qz], name, where], i) => { const alongX = pz === qz, d = Math.sign(alongX ? qx - px : qz - pz), u = alongX ? pz : px, line = (alongX ? px : pz) + d * 0.25;
      wall(alongX ? 'z' : 'x', line, u - TW / 2, u + TW / 2, TF, u, 'tunnel' + i, `Tunnel door, ${name}, ${where}`); });
    // ----- the way in for big things: a ramp from the west down to a roll-up door in the basement's west wall -----
    { const RX0 = RAMP[0], RX1 = WX - 0.2, za = RAMP[1] + 0.2, zb = RAMP[3] - 0.2, len = Math.hypot(RX1 - RX0, BF), ang = Math.atan2(-BF, RX1 - RX0), roadM = mat(0x5d5d5a, 0.95), ribM = mat(0xd9b21f, 0.7);
      const tilt = (m, w, h, d, x, y, z) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(new THREE.BoxGeometry(w, h, d).rotateZ(-ang).translate(x, y, z)); };
      tilt(roadM, len, 0.15, zb - za, (RX0 + RX1) / 2, BF / 2 - 0.08, (za + zb) / 2);
      for (let x = RX0 + 1; x < RX1; x += 1.2) tilt(ribM, 0.06, 0.02, zb - za - 0.3, x, BF * (x - RX0) / (RX1 - RX0) + 0.005, (za + zb) / 2); // grip ribs
      put(roadM, RX1, WX, BF - 0.15, BF, za, zb);
      [[RAMP[1], za], [zb, RAMP[3]]].forEach(([z0, z1]) => { put(wallM, RX0, WX, BF - 0.15, 0.15, z0, z1); solids.push({ box: true, x0: RX0, x1: WX, z0, z1, y0: BF, y1: 1.1, walkOnly: true }); });
      put(wallM, RX1, WX, BC, 0.15, za, zb); solids.push({ box: true, x0: RX1, x1: WX, z0: za, z1: zb, y0: -0.3, y1: 1.1, walkOnly: true }); // the lintel, and no stepping off the top
      L.floors.push({ x0: RX0, x1: RX1, z0: za, z1: zb, void: true }, { x0: RX0, x1: RX1, z0: za, z1: zb, y: 0, stack: true, gx: BF / (RX1 - RX0), gz: 0, ox: RX0, oz: 0 }, { x0: RX1, x1: WX, z0: za, z1: zb, y: BF, stack: true });
      // the roll-up door: slats that wind up under the lintel
      const H = BC - BF, hx = WX - 0.1, door = grp(hx, BC, (za + zb) / 2), slatM = mat(0xaeb4ba, 0.4, 0.7), dark = mat(0x33363b, 0.5, 0.5);
      for (let k = 0; k < 12; k++) gbox(door, 0.08, H / 12 - 0.015, zb - za, k % 4 === 3 ? dark : slatM, 0, -(k + 0.5) * H / 12, 0);
      keep.doors.hangar = { obj: door, apply: o => { door.scale.y = 1 - 0.93 * o; }, block: o => (o < 0.8 ? [{ ax: hx, az: za, bx: hx, bz: zb, t: 0.06, y0: BF, y1: BC }] : []) };
      doorNames.hangar = 'Hangar door';
      // the gate at the top of the ramp, sliding aside along its track
      const gx = RX0 - 0.05, w = zb - za, gate = grp(gx, 0, (za + zb) / 2);
      [0.1, 1.15].forEach(y => gbox(gate, 0.06, 0.08, w, dark, 0, y, 0));
      for (let z = -w / 2 + 0.05; z < w / 2; z += 0.18) gbox(gate, 0.04, 1.1, 0.04, dark, 0, 0.62, z);
      keep.doors.rampGate = { obj: gate, apply: o => { gate.position.z = (za + zb) / 2 + o * w; }, block: o => (o < 0.8 ? [{ ax: gx, az: za, bx: gx, bz: zb, t: 0.04, y0: 0, y1: 1.2 }] : []) };
      doorNames.rampGate = 'Ramp gate'; }
    const g = new THREE.Group();
    for (const [m, list] of bins) { g.add(new THREE.Mesh(mergeGeometries(list), m)); list.forEach(q => q.dispose()); }
    sc.add(g); info(g, 'Basement and tunnels', `Under the building, the makerspace, ${Math.round((base[2] - base[0]) * (base[3] - base[1]))} m²; down the stair in the storage room into the lobby, where three tunnels, 2.4 m wide, come in from the houses’ basements. A ramp on the west side leads down to the hangar door`);
  }
  // ---------- the building's basements: the makerspace at -3.6 m, and under it the bunker ----------
  // The makerspace fills the basement round the way through from the tunnels (the north one at x ≈ -3, the east two
  // along x ≈ 5.4): a wood shop on the west, digital fabrication in the middle, electronics and welding on the east.
  // The bunker is a floor further down, under the west half: an airlock with the stair, then a blast door
  {
    const BF = -3.6, BC = -0.6, c = L.cellar, S2 = BUNKER_STAIR(c), BF2 = BF - 3.25, BT = BF - 0.65; // the bunker's floor and ceiling
    const stop = (x0, x1, z0, z1, y0, y1) => solids.push({ box: true, x0, x1, z0, z1, y0, y1, walkOnly: true });
    const M = { steel: mat(0x3a3d42, 0.45, 0.6), alu: mat(0xb9bdc2, 0.35, 0.8), mdf: mat(0xa88a63, 0.8), ply: mat(0xd2b48a, 0.75), beech: mat(0xc99a62, 0.6),
      black: mat(0x1b1c1f, 0.5, 0.2), white: mat(0xe9e9e4, 0.5), grey: mat(0x7c8087, 0.6, 0.2), red: mat(0xb3261e, 0.45, 0.2), blue: mat(0x2c5d9c, 0.5, 0.2), green: mat(0x3d6b3a, 0.6),
      olive: mat(0x5d6040, 0.7), navy: mat(0x2b3550, 0.9), orange: new THREE.MeshPhysicalMaterial({ color: 0xff7a1a, roughness: 0.1, transparent: true, opacity: 0.55 }),
      curtain: new THREE.MeshPhysicalMaterial({ color: 0xc0281e, roughness: 0.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
      peg: mat(0xc2a27a, 0.85), conc: mat(0xb7b3aa, 0.95), epoxy: mat(0x7d8a80, 0.4), led: mat(0xffffff, 0.4, 0, { emissive: 0xfff3dc, emissiveIntensity: 1.3 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe3ea, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }) };
    const SPOOLS = [M.red, M.blue, M.green, M.white, M.orange, M.black];
    // a thing of boxes and cylinders, merged per material in its own group, with a name
    const thing = (x, z, y0 = BF) => { const g = grp(x, y0, z), bins = new Map(), add = (m, q) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(q); };
      return { b: (w, h, d, m, px, py, pz) => add(m, new THREE.BoxGeometry(w, h, d).translate(px, py, pz)), q: add,
        c: (r, h, m, px, py, pz, axis) => { const q = new THREE.CylinderGeometry(r, r, h, 18); if (axis === 'x') q.rotateZ(Math.PI / 2); if (axis === 'z') q.rotateX(Math.PI / 2); add(m, q.translate(px, py, pz)); },
        legs: (w, d, h, m, px = 0, pz = 0) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(m, new THREE.BoxGeometry(0.05, h, 0.05).translate(px + sx * (w / 2 - 0.04), h / 2, pz + sz * (d / 2 - 0.04))); },
        done: (name, text) => { for (const [m, list] of bins) { g.add(new THREE.Mesh(mergeGeometries(list), m)); list.forEach(q => q.dispose()); } if (name) info(g, name, text); return g; } }; };
    // ----- the makerspace -----
    { const t = thing(1.0, 0.6); // the CNC router: a 3 × 2 m table, a gantry across it
      t.legs(3.0, 2.0, 0.85, M.steel); t.b(3.1, 0.08, 2.1, M.mdf, 0, 0.85, 0); t.b(2.9, 0.03, 1.9, M.ply, 0, 0.905, 0);
      [-1, 1].forEach(sd => { t.b(3.1, 0.08, 0.08, M.alu, 0, 0.95, sd * 1.0); t.b(0.12, 0.55, 0.08, M.alu, 0.3, 1.2, sd * 1.0); });
      t.b(0.12, 0.16, 2.1, M.alu, 0.3, 1.45, 0); t.b(0.2, 0.26, 0.16, M.black, 0.42, 1.35, 0.2); t.c(0.05, 0.3, M.white, 0.42, 1.1, 0.2);
      t.b(0.4, 0.5, 0.25, M.black, -1.75, 1.15, -0.85); t.legs(0.4, 0.25, 0.9, M.steel, -1.75, -0.85);
      t.done('CNC router', 'A 3 × 2 m gantry router for wood, plastics and aluminium sheet: a spindle on three axes over a vacuum table'); stop(-0.95, 2.6, -0.45, 1.65, BF, BF + 1.1); }
    { const t = thing(1.0, 4.6); // the laser cutter
      t.b(1.6, 0.95, 1.0, M.white, 0, 0.475, 0); t.b(1.5, 0.08, 0.9, M.black, 0, 0.99, 0); t.b(1.0, 0.012, 0.6, M.orange, 0, 1.035, 0.05); t.c(0.03, 0.03, M.red, 0.65, 0.97, 0.42);
      t.c(0.07, 1.6, M.alu, 0.65, 1.8, -0.4); // the fume duct, clear of the light panels
      t.done('Laser cutter', '100 W CO₂ over a 1.3 × 0.9 m bed: cuts and engraves wood, acrylic and leather; its fumes ducted outside'); stop(0.15, 1.85, 4.05, 5.15, BF, BF + 1.1); }
    [-2.0, 0.6].forEach((x, ri) => { const t = thing(x, 13.55); // the 3D print farm: two racks of twelve
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => t.b(0.04, 1.85, 0.04, M.steel, sx * 1.18, 0.925, sz * 0.28)));
      [0.05, 0.7, 1.35].forEach((y, li) => { t.b(2.4, 0.03, 0.6, M.steel, 0, y, 0);
        for (let i = 0; i < 4; i++) { const px = -0.87 + i * 0.58; t.b(0.44, 0.46, 0.44, M.black, px, y + 0.25, 0); t.b(0.38, 0.38, 0.01, M.orange, px, y + 0.26, -0.225);
          t.c(0.07, 0.07, SPOOLS[(ri * 12 + li * 4 + i) % SPOOLS.length], px, y + 0.555, 0.08, 'x'); } });
      t.done(ri ? '' : '3D print farm', '24 FDM printers on two racks, 25 cm beds, networked: send a job from anywhere on the site'); });
    stop(-3.25, 1.85, 13.2, 13.95, BF, BF + 1.9);
    { const t = thing(-2.2, 12.4); // the resin corner
      t.legs(2.0, 0.8, 0.9, M.steel); t.b(2.0, 0.05, 0.8, M.beech, 0, 0.9, 0);
      [-0.75, -0.3].forEach(x => { t.b(0.28, 0.2, 0.28, M.black, x, 1.03, 0); t.b(0.26, 0.3, 0.26, M.orange, x, 1.28, 0); }); t.c(0.15, 0.35, M.grey, 0.4, 1.1, 0); t.c(0.15, 0.2, M.black, 0.75, 1.02, 0);
      t.done('Resin printers', 'Two MSLA printers for fine parts and a wash-and-cure station; gloves and IPA in the cupboard'); stop(-3.25, -1.15, 11.95, 12.85, BF, BF + 1.1); }
    { const t = thing(-8.6, 1.2); // the table saw and its outfeed table
      t.b(0.6, 0.85, 0.6, M.grey, 0, 0.425, 0); t.b(1.6, 0.05, 1.0, M.alu, 0, 0.875, 0); t.b(0.06, 0.08, 1.0, M.black, 0.35, 0.94, 0);
      t.c(0.13, 0.004, M.alu, 0, 0.93, 0.05, 'x'); t.b(0.1, 0.12, 0.35, M.red, 0, 1.05, 0.05); t.legs(1.6, 0.9, 0.85, M.steel, 0, -0.95); t.b(1.6, 0.05, 0.9, M.ply, 0, 0.875, -0.95);
      t.done('Table saw', 'A cabinet saw with a riving knife and a dust port, its outfeed table behind'); stop(-9.45, -7.75, -0.25, 1.75, BF, BF + 1.0); }
    { const t = thing(-11.6, 9.0); t.b(0.45, 0.9, 0.5, M.grey, 0, 0.45, 0); t.b(0.35, 1.0, 0.3, M.white, 0, 1.4, 0); t.b(0.45, 0.03, 0.45, M.alu, 0, 0.95, 0.05);
      t.done('Bandsaw', 'For curves and for resawing boards'); stop(-11.9, -11.3, 8.7, 9.3, BF, BF + 1.9); }
    { const t = thing(-9.6, 9.0); t.b(0.4, 0.05, 0.5, M.grey, 0, 0.025, 0); t.c(0.04, 1.6, M.alu, 0, 0.85, -0.15); t.b(0.28, 0.35, 0.5, M.green, 0, 1.55, 0); t.b(0.3, 0.03, 0.3, M.grey, 0, 0.8, 0.05);
      t.done('Drill press', 'Floor standing, sixteen speeds'); stop(-9.85, -9.35, 8.7, 9.3, BF, BF + 1.8); }
    { const t = thing(-8.6, 2.9); t.b(1.6, 0.85, 0.5, M.grey, 0, 0.425, 0); t.b(1.5, 0.08, 0.2, M.steel, 0, 0.9, 0); t.b(0.35, 0.3, 0.3, M.blue, -0.6, 1.08, 0); t.b(0.15, 0.2, 0.2, M.blue, 0.6, 1.03, 0); t.c(0.09, 0.1, M.alu, -0.38, 1.08, 0, 'x');
      t.done('Metal lathe', 'A bench lathe on its stand, 1 m between centres'); stop(-9.45, -7.75, 2.6, 3.2, BF, BF + 1.2); }
    { const t = thing(-6.0, -3.6); t.c(0.35, 1.0, M.grey, 0, 0.5, 0); t.c(0.33, 0.8, M.white, 0, 1.4, 0); t.c(0.08, 0.7, M.alu, 0, 2.15, 0);
      t.done('Dust extractor', 'Ducted to the saws, the lathe and the CNC router'); stop(-6.4, -5.6, -4.0, -3.2, BF, BF + 2.0); }
    { const t = thing(-12.2, 0.5); // the timber rack on the west wall
      [-3, -1, 1, 3].forEach(z => { t.b(0.08, 2.2, 0.08, M.steel, 0, 1.1, z); [0.3, 0.8, 1.3, 1.8].forEach(y => t.b(0.5, 0.04, 0.04, M.steel, 0.25, y, z)); });
      [0.34, 0.84, 1.34].forEach((y, i) => t.b(0.42, 0.12 + i * 0.03, 6.8, i === 1 ? M.ply : M.beech, 0.25, y + 0.06, 0));
      t.done('Timber rack', 'Boards and sheet stock by length'); stop(-12.3, -11.65, -2.7, 3.7, BF, BF + 2.2); }
    { const t = thing(-6.4, 8.8); t.legs(2.4, 0.9, 0.9, M.steel); t.b(2.4, 0.07, 0.9, M.beech, 0, 0.9, 0); t.b(2.3, 0.03, 0.8, M.ply, 0, 0.2, 0); [-1, 1].forEach(sd => t.b(0.2, 0.12, 0.25, M.steel, sd * 1.0, 0.98, 0.5));
      t.done('Workbench', 'A beech top with a vise at each end'); stop(-7.65, -5.15, 8.3, 9.3, BF, BF + 1.0); }
    [[-8.5, 6, -4.2], [0.6, 4.6, -1.21]].forEach(([x, w, z], i) => { const t = thing(x, z); t.b(w, 1.2, 0.02, M.peg, 0, 1.6, 0); // the tool walls on the north wall, hand tools hung on them
      for (let k = 0; k < w * 4; k++) { const px = -w / 2 + 0.15 + (k % (w * 2)) * 0.5 + (k >= w * 2 ? 0.25 : 0), py = k >= w * 2 ? 1.25 : 1.85; t.b(0.05 + (k % 3) * 0.05, 0.25 + (k % 4) * 0.06, 0.03, [M.red, M.black, M.blue, M.alu][k % 4], px, py, 0.03); }
      t.done(i ? '' : 'Tool walls', 'Hand tools on pegboard: saws, chisels, clamps, drivers, pliers, spanners and measuring tools'); });
    [[-4.6, 6.4], [2.3, 9.4]].forEach(([x, z], i) => { const t = thing(x, z); t.b(0.7, 1.0, 0.45, M.red, 0, 0.55, 0); for (let k = 1; k < 8; k++) t.b(0.66, 0.012, 0.01, M.black, 0, 0.1 + k * 0.12, 0.23); [-1, 1].forEach(a => [-1, 1].forEach(b => t.c(0.04, 0.03, M.black, a * 0.3, 0.04, b * 0.18, 'x')));
      t.done(i ? '' : 'Tool chests', 'Rolling, eight drawers each: sockets, spanners, pliers, bits and power tools'); stop(x - 0.4, x + 0.4, z - 0.28, z + 0.28, BF, BF + 1.1); });
    { const t = thing(8.4, 2.5); // the electronics bench along the east wall
      t.b(0.75, 0.04, 5.0, M.white, 0, 0.9, 0); [-2.4, 0, 2.4].forEach(z => t.legs(0.75, 0.1, 0.9, M.steel, 0, z)); t.b(0.28, 0.03, 5.0, M.white, 0.22, 1.55, 0); t.b(0.02, 1.0, 5.0, M.peg, 0.37, 1.65, 0);
      t.b(0.25, 0.18, 0.35, M.grey, 0.1, 1.01, -1.7); t.b(0.2, 0.14, 0.28, M.black, 0.15, 0.99, -1.2); t.b(0.2, 0.1, 0.18, M.blue, 0.05, 0.97, -0.5); t.c(0.05, 0.4, M.white, 0.05, 1.12, 0.3);
      t.b(0.04, 0.34, 0.6, M.black, 0.2, 1.09, 1.1); t.b(0.1, 0.02, 0.2, M.black, 0.2, 0.93, 1.1); t.b(0.3, 0.02, 0.4, M.green, -0.05, 0.93, 1.9); for (let k = 0; k < 10; k++) t.b(0.22, 0.12, 0.2, [M.red, M.blue, M.white][k % 3], 0.22, 1.63, -2.2 + k * 0.45);
      t.done('Electronics bench', 'Oscilloscope, bench supply, soldering and hot air, a stereo microscope; parts drawers on the shelf'); stop(7.95, 8.85, 0, 5.0, BF, BF + 1.0); }
    { const t = thing(8.0, 10.6); t.legs(1.2, 0.8, 0.9, M.steel); t.b(1.2, 0.05, 0.8, M.steel, 0, 0.9, 0); t.b(0.35, 0.5, 0.6, M.blue, 0.2, 0.25, 0.75); t.b(0.02, 1.8, 1.8, M.curtain, -0.75, 0.95, 0); t.c(0.05, 1.2, M.alu, 0.5, 1.525, -0.35);
      t.done('Welding bay', 'MIG and TIG on a steel table, a red screen round it and an extractor arm over it'); stop(7.15, 8.85, 9.7, 11.7, BF, BF + 1.9); }
    { const t = thing(8.3, 14.9); t.c(0.25, 0.9, M.red, 0, 0.25, 0, 'z'); t.b(0.3, 0.25, 0.35, M.black, 0, 0.67, 0); t.c(0.05, 2.0, M.alu, 0.3, 1.5, 0);
      t.done('Compressor', '100 L, piped to quick couplers round the room'); stop(7.95, 8.65, 14.4, 15.4, BF, BF + 1.0); }
    { const t = thing(-6.4, 11.6); t.legs(1.6, 0.8, 0.75, M.steel); t.b(1.6, 0.05, 0.8, M.white, 0, 0.75, 0); t.b(0.4, 0.3, 0.18, M.white, -0.4, 0.92, 0); t.b(0.7, 0.15, 0.25, M.grey, 0.4, 0.85, 0);
      t.done('Sewing and vinyl', 'A sewing machine and a vinyl cutter: covers, bags, stickers and stencils'); stop(-7.25, -5.55, 11.15, 12.05, BF, BF + 1.0); }
    { const t = thing(-6.0, 13.9); // material shelves on the lobby wall
      [-1.6, 0, 1.6].forEach(x => t.b(0.04, 2.0, 0.45, M.steel, x, 1.0, 0)); [0.1, 0.6, 1.1, 1.6].forEach((y, j) => { t.b(3.24, 0.03, 0.45, M.steel, 0, y, 0); for (let k = 0; k < 6; k++) t.b(0.45, 0.3, 0.38, [M.blue, M.red, M.green, M.white][(k + j) % 4], -1.35 + k * 0.54, y + 0.17, 0); });
      t.done('Material shelves', 'Filament, resin, fasteners and sheet stock in labelled bins'); stop(-7.65, -4.35, 13.65, 14.15, BF, BF + 2.0); }
    { const t = thing(0, 0, BC - 0.03); // the light panels on the ceiling, clear of the stairs
      for (let x = -10.5; x < 8.5; x += 3.6) for (let z = -2.5; z < 16; z += 3.4) if (!(x < -8 && z > 9.5) && Math.abs(x - 3.9) > 0.6) t.b(1.2, 0.03, 0.6, M.led, x, 0, z);
      for (let z = -0.8; z < 16; z += 3.4) t.b(0.6, 0.03, 1.2, M.led, 4.9, 0, z); // the lobby: down the spine, along the south gallery, behind the stair
      for (let x = -9; x < 3; x += 3.6) t.b(1.2, 0.03, 0.6, M.led, x, 0, 16.05);
      t.b(0.5, 0.03, 1.2, M.led, -12.1, 0, 12.6);
      t.done('', ''); }
    // round the opening down to the bunker, under the first flight: glass on its west and east sides; the way in is at
    // its north end, under the top of the flight down from the storage room; that flight itself closes its south end
    { const [x0, z0, x1, z1] = S2, t = thing(0, 0);
      t.b(0.02, 1.0, z1 - z0, M.glass, x0 + 0.01, 0.5, (z0 + z1) / 2); t.b(0.02, 1.0, z1 - z0, M.glass, x1 - 0.01, 0.5, (z0 + z1) / 2);
      t.b(0.05, 0.05, z1 - z0, M.steel, x0 + 0.01, 1.02, (z0 + z1) / 2); t.b(0.05, 0.05, z1 - z0, M.steel, x1 - 0.01, 1.02, (z0 + z1) / 2);
      t.done('', ''); stop(x0 - 0.03, x0 + 0.05, z0, z1, BF + 0.05, BF + 1.1); stop(x1 - 0.05, x1 + 0.03, z0, z1, BF + 0.05, BF + 1.1); }
    // ----- the bunker: concrete all round, an airlock with the stair at its south end, the blast door into the room -----
    const KB = [-11.9, 3.0, -1.0, 16.2], WZ = 10.2, DOOR = [-9.95, -8.85]; // its inside; the blast wall's north face; the door
    { const t = thing(0, 0, 0), [kx0, kz0, kx1, kz1] = KB, [x0, z0, x1, z1] = S2, w = 0.4, H2 = BT - BF2;
      t.b(kx1 - kx0 + 2 * w, 0.2, kz1 - kz0 + 2 * w, M.conc, (kx0 + kx1) / 2, BF2 - 0.1, (kz0 + kz1) / 2); t.b(kx1 - kx0, 0.01, kz1 - kz0, M.epoxy, (kx0 + kx1) / 2, BF2 + 0.005, (kz0 + kz1) / 2);
      // its roof slab, less the stair's opening
      const sl = (a, b, cc, d) => t.b(b - a, BF - 0.15 - BT, d - cc, M.conc, (a + b) / 2, (BT + BF - 0.15) / 2, (cc + d) / 2);
      sl(kx0 - w, kx1 + w, kz0 - w, z0); sl(kx0 - w, kx1 + w, z1, kz1 + w); sl(kx0 - w, x0, z0, z1); sl(x1, kx1 + w, z0, z1);
      t.b(w, H2, kz1 - kz0 + 2 * w, M.conc, kx0 - w / 2, BF2 + H2 / 2, (kz0 + kz1) / 2); t.b(w, H2, kz1 - kz0 + 2 * w, M.conc, kx1 + w / 2, BF2 + H2 / 2, (kz0 + kz1) / 2);
      t.b(kx1 - kx0, H2, w, M.conc, (kx0 + kx1) / 2, BF2 + H2 / 2, kz0 - w / 2); t.b(kx1 - kx0, H2, w, M.conc, (kx0 + kx1) / 2, BF2 + H2 / 2, kz1 + w / 2);
      // the blast wall, 40 cm, with the door's opening
      t.b(DOOR[0] - kx0, H2, w, M.conc, (kx0 + DOOR[0]) / 2, BF2 + H2 / 2, WZ + w / 2); t.b(kx1 - DOOR[1], H2, w, M.conc, (DOOR[1] + kx1) / 2, BF2 + H2 / 2, WZ + w / 2); t.b(DOOR[1] - DOOR[0], H2 - 2.1, w, M.conc, (DOOR[0] + DOOR[1]) / 2, BF2 + 2.1 + (H2 - 2.1) / 2, WZ + w / 2);
      // the flight down: 19 treads descending south, under the first flight, steel stringers, a glass rail on each side
      const n = 19, run = (z1 - z0) / n, rise = (BF - BF2) / n;
      for (let i = 0; i < n; i++) t.b(x1 - x0 - 0.04, 0.05, run + 0.03, M.beech, (x0 + x1) / 2, BF - (i + 1) * rise - 0.025, z0 + (i + 0.5) * run);
      const len = Math.hypot(z1 - z0, BF - BF2), ang = Math.atan2(BF - BF2, z1 - z0);
      // its stringers, and a glass rail with a handrail on each side, along the slope (the low end south)
      const slope = (m, w, hh, x, y) => t.q(m, new THREE.BoxGeometry(w, hh, len).rotateX(ang).translate(x, (BF + BF2) / 2 + y, (z0 + z1) / 2));
      [x0 + 0.03, x1 - 0.03].forEach(x => slope(M.steel, 0.06, 0.3, x, -0.2)); [x0 + 0.02, x1 - 0.02].forEach(x => { slope(M.glass, 0.02, 0.9, x, 0.55); slope(M.steel, 0.05, 0.05, x, 1.02); });
      for (let x = -10.5; x < -1.5; x += 3.0) for (let z = 4.5; z < 16; z += 3.2) if (!(x > x0 - 0.8 && x < x1 + 0.8 && z > z0)) t.b(1.2, 0.03, 0.6, M.led, x, BT - 0.02, z);
      t.done('Bunker', `Under the makerspace, ${Math.round((kx1 - kx0) * (kz1 - kz0))} m² inside 40 cm of reinforced concrete, 2.6 m high: an airlock at the foot of the stair, then the blast door`);
      // walking: the floor, the stair, the walls and the rail
      L.floors.push({ x0: kx0, x1: kx1, z0: kz0, z1: kz1, y: BF2, stack: true }, { x0, x1, z0, z1, y: BF, stack: true, gx: 0, gz: (BF2 - BF) / (z1 - z0), ox: 0, oz: z0 });
      stop(kx0 - 0.1, kx0, kz0, kz1, BF2, BT); stop(kx1, kx1 + 0.1, kz0, kz1, BF2, BT); stop(kx0, kx1, kz0 - 0.1, kz0, BF2, BT); stop(kx0, kx1, kz1, kz1 + 0.1, BF2, BT);
      stop(kx0, DOOR[0], WZ, WZ + w, BF2, BT); stop(DOOR[1], kx1, WZ, WZ + w, BF2, BT);
      stop(x0 - 0.03, x0 + 0.03, z0, z1 - 0.6, BF2, BF - 0.1); stop(x1 - 0.03, x1 + 0.03, z0, z1 - 0.6, BF2, BF - 0.1); stop(x0, x1, z0 - 0.03, z0 + 0.03, BF2, BF - 0.4); }
    // the blast door: 15 cm of steel on heavy hinges, a wheel to dog it shut; opens into the room
    { const len = DOOR[1] - DOOR[0], hz = WZ + 0.08, g = grp(DOOR[0], BF2, hz);
      gbox(g, len - 0.02, 2.08, 0.15, M.grey, len / 2, 1.04, 0); gbox(g, len - 0.2, 1.8, 0.02, M.steel, len / 2, 1.04, -0.085);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), M.red); wheel.position.set(len / 2, 1.1, -0.11); g.add(wheel);
      [0.3, 1.8].forEach(y => gbox(g, 0.1, 0.25, 0.2, M.black, 0.02, y, 0));
      keep.doors.bunker = { obj: g, apply: o => { g.rotation.y = -(0 - o * Math.PI / 2); }, hinge: [DOOR[0], hz], len, top: 2.1, a0: 0, s: -1, y0: BF2 };
      doorNames.bunker = 'Blast door'; }
    // ----- in the bunker -----
    [-10.8, -8.6, -6.4].forEach((x, i) => { const t = thing(x, 3.5, BF2); // three bunk beds on the north wall
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => t.b(0.05, 1.9, 0.05, M.steel, sx * 0.97, 0.95, sz * 0.42)));
      [0.35, 1.35].forEach(y => { t.b(2.0, 0.05, 0.9, M.steel, 0, y, 0); t.b(1.92, 0.14, 0.82, M.navy, 0, y + 0.1, 0); t.b(0.5, 0.1, 0.35, M.white, -0.7, y + 0.22, 0); });
      t.done(i ? '' : 'Bunk beds', 'Six berths, blankets and a reading light each'); stop(x - 1.0, x + 1.0, 3.0, 3.98, BF2, BF2 + 1.9); });
    { const t = thing(-5.2, 7.0, BF2); t.legs(2.0, 0.9, 0.75, M.steel); t.b(2.0, 0.04, 0.9, M.white, 0, 0.75, 0);
      [-0.6, 0, 0.6].forEach(x => [-1, 1].forEach(sd => { t.b(0.42, 0.04, 0.42, M.blue, x, 0.45, sd * 0.7); t.b(0.42, 0.45, 0.04, M.blue, x, 0.68, sd * 0.9); t.legs(0.4, 0.4, 0.45, M.steel, x, sd * 0.7); }));
      t.done('Table', 'A folding table and six chairs: meals, cards and planning'); stop(-6.2, -4.2, 6.55, 7.45, BF2, BF2 + 0.8); }
    { const t = thing(-1.33, 5.5, BF2); t.b(0.65, 0.88, 3.0, M.white, 0, 0.44, 0); t.b(0.65, 0.04, 3.0, M.grey, 0, 0.9, 0); t.b(0.4, 0.05, 0.5, M.alu, 0, 0.93, -0.6); t.b(0.45, 0.01, 0.6, M.black, 0, 0.925, 0.6);
      t.b(0.65, 1.8, 0.65, M.white, 0, 0.9, 1.9);
      t.done('Kitchenette', 'A sink, a two-ring induction hob and a fridge; drinking water from the tanks'); stop(-1.68, -1.0, 4.0, 7.75, BF2, BF2 + 1.8); }
    { const t = thing(-11.65, 6.4, BF2); // supplies on the west wall
      [-1.5, -0.5, 0.5, 1.5].forEach(z => t.b(0.45, 2.0, 0.04, M.steel, 0, 1.0, z)); [0.1, 0.55, 1.0, 1.45, 1.9].forEach((y, j) => { t.b(0.45, 0.03, 3.0, M.steel, 0, y, 0); if (j < 4) for (let k = 0; k < 7; k++) t.b(0.36, 0.3, 0.36, [M.olive, M.white, M.navy, M.red][(k + j) % 4], 0, y + 0.17, -1.3 + k * 0.43); });
      t.done('Supplies', 'Three months of food, water purification, a medical kit, batteries, tools and spares'); stop(-11.9, -11.4, 4.9, 7.9, BF2, BF2 + 2.0); }
    { const t = thing(-2.6, 9.5, BF2); t.legs(1.4, 0.65, 0.75, M.steel); t.b(1.4, 0.04, 0.65, M.beech, 0, 0.75, 0); t.b(0.32, 0.12, 0.26, M.black, -0.35, 0.83, 0.05); t.b(0.3, 0.1, 0.24, M.grey, 0.05, 0.82, 0.05); t.b(0.35, 0.02, 0.25, M.black, 0.45, 0.78, 0); t.b(0.35, 0.22, 0.02, M.black, 0.45, 0.9, -0.12);
      t.done('Comms desk', 'HF and VHF radios on a buried antenna feed, and the site network over the tunnels'); stop(-3.35, -1.85, 9.15, 9.85, BF2, BF2 + 0.8); }
    { const t = thing(-3.0, 15.85, BF2); t.b(0.9, 1.6, 0.5, M.olive, 0, 0.8, 0); t.c(0.1, BT - BF2 - 1.6, M.alu, 0.25, 1.6 + (BT - BF2 - 1.6) / 2, 0);
      t.done('Air filtration', 'An NBC filter unit: blast valves, a pre-filter and a gas filter, overpressure for the whole bunker'); stop(-3.5, -2.5, 15.55, 16.2, BF2, BF2 + 1.7); }
    [-6.3, -5.0].forEach((x, i) => { const t = thing(x, 14.8, BF2); t.c(0.55, 1.6, M.blue, 0, 0.8, 0); t.c(0.08, 0.15, M.white, 0, 1.67, 0);
      t.done(i ? '' : 'Water tanks', 'Two 1,000 L tanks, filled from the house supply and turned over every few months'); stop(x - 0.58, x + 0.58, 14.22, 15.38, BF2, BF2 + 1.7); });
    { const t = thing(-1.35, 12.8, BF2); t.b(0.6, 1.8, 1.4, M.white, 0, 0.9, 0); t.b(0.02, 0.3, 0.4, M.black, -0.31, 1.3, 0.2); t.b(0.02, 0.06, 0.06, M.green, -0.31, 1.55, -0.4);
      t.done('Battery and inverter', 'A 15 kWh LiFePO₄ bank and its inverter, charged from the site’s power: days of light, air and radio'); stop(-1.68, -1.0, 12.05, 13.55, BF2, BF2 + 1.8); }
  }
  {
    // the radio tower east of the building: the "Radio tower Antenna." model, 15 m
    const tx = xE + 8.5, tz = 2.5, tw = await placeSized('radio-tower', [15], 0, tx, tz);
    if (tw) info(tw, 'Radio tower, 15 m', 'The HF beam and the satellite Yagis on rotators; coax to the radio shack'); else box(0.25, 15, 0.25, alu, tx, 7.5, tz);
    box(1.2, 0.2, 1.2, mat(0x8a8780, 0.85), tx, 0.1, tz); rect(tx - 0.6, tx + 0.6, tz - 0.6, tz + 0.6, 3);
  }

  // the edge of what you can walk on outside
  // the edge of what you can walk on outside: the plot's boundary
  { const B = bldgLand(L); B.forEach((p, i) => { const q = B[(i + 1) % B.length]; seg(p[0], p[1], q[0], q[1], 0.1); }); } // the gate's line closes it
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
