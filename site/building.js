// The work-and-play building in the field. The office and the datacenter are the Room page's, unchanged; around them:
// a 2 m hallway down the west side to the home theater, music room, WC and kitchen, the hall south of the office,
// a power room east of the server room; the old courtyard west of it is now the server room's rack bay.
// Everything is in metres, in the 3D view's frame: x runs along the glass wall (0 at its left end, as you face the
// racks from the office), z runs towards the office (0 at the glass, negative into the server room).
const BLDG_WALL = 0.12, BLDG_EXT = 0.25;
const COMFORT_X = -1.45; // the comfort splits' outdoor units, on the north wall over the rack bay: the middle of their three columns

// The plot: about 10,000 m², traced from the aerial photo (north up), in the building's frame: metres, x east, z south.
// The building stands where the marked-up photo has it, in the meadow west of the middle. Its west, north and east sides
// are roads; the notch in the north side is the neighbour's house. No coordinates of the real place are kept here.
const BLDG_PLOT = [[34.3, 19.6], [75.9, 12.7], [80.7, 29.4], [95.4, 25.7], [91.8, 9.8], [105.2, 5.4], [115.0, 29.4], [122.3, 56.3], [129.7, 83.2], [134.1, 105.2], [41.6, 140.0], [33.0, 117.5], [28.9, 73.4], [30.6, 41.6]]
  .map(([x, z]) => [+(x - 65.2).toFixed(1), +(z - 60.8).toFixed(1)]);
// What else stands on the plot, from the marked-up photo, in the same frame. Two 500 m² solar fields in the south-west
// corner, [x0, z0, x1, z1]: one for the datacenter and the building, one for the houses. Three houses, the family house
// of house.js, [centre x, centre z, width, depth]: 20 × 10 m facing south, or 10 × 20 m turned to face west.
const BLDG_SITE = {
  fields: [[-26.2, 33.2, 2.8, 50.5, 'Datacenter and building'], [-26.2, 51.5, 2.8, 68.8, 'Houses']],
  houses: [[-3.2, -26.5, 20, 10, 'North house'], [39.8, -13.8, 10, 20, 'East house'], [40.6, 38.0, 10, 20, 'South-east house']],
  // the way in for cars: a sliding gate, 6 m, across the mouth of the notch in the north side (plot corners 1 to 4), at
  // t along it, off the road; the notch inside it is the plot's, the drive in
  gate: { from: 1, to: 4, t: 0.5, w: 6 },
  // parking, [x0, z0, x1, z1, bays, name, nose]: by the gate on the left as you drive in, beside the east house, and a
  // pad beside each of the other two. nose: the side the bays' cars face (n, s, e, w), away from where the drive comes in
  parking: [[27, -33.6, 42, -25.6, 5, 'Parking by the gate, beside the east house', 'n'], [7.8, -23, 14.5, -16.8, 2, 'North house parking', 'w'], [33.5, 20.5, 40.6, 26.5, 2, 'South-east house parking', 'e']],
};
const BLDG_ROADS = [[10, 11, 12, 13, 0, 1], [4, 5, 6, 7, 8, 9]]; // runs of plot corners with a road outside them

// Gravel paths, 1.6 m wide, curving between the building's doors, the three houses and the solar fields' gates. Each is
// a smooth curve through a few points, returned as closely spaced [x, z] samples.
function bldgPaths(L) {
  const E = L.xE + BLDG_EXT, S = L.zS + BLDG_EXT, [fa, fb] = L.site.fields, [hn, he, hs] = L.site.houses, hub = [E + 11, 8];
  const routes = [
    [[E + 0.2, 6.1], [E + 5, 6.6], hub],                                                              // the front door to where the paths meet
    [hub, [E + 17, -1], [he[0] - he[2] / 2 - 4, he[1] + 3], [he[0] - he[2] / 2 - 0.2, he[1]]],          // to the east house
    [hub, [E + 15, 20], [hs[0] - hs[2] / 2 - 5, hs[1] - 6], [hs[0] - hs[2] / 2 - 0.2, hs[1]]],         // to the south-east house
    [hub, [E + 9, -3], [E + 3, L.BZ - 6], [hn[0] + 6, hn[1] + hn[3] / 2 + 5], [hn[0], hn[1] + hn[3] / 2 + 0.2]], // round the tower to the north house
    [[-4.1, S + 0.2], [-5.5, S + 5], [-14, S + 10], [fa[0] - 0.5, fa[1] - 2.5], [fa[0] - 1.6, fa[1] + 0.7], [fb[0] - 1.9, (fa[3] + fb[1]) / 2], [fb[0] - 1.6, fb[1] + 0.7]], // the garden door to both fields' gates
  ];
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  return routes.map(pts => { const out = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.8));
      for (let k = i ? 1 : 0; k <= n; k++) out.push([+cr(a[0], b[0], c[0], d[0], k / n).toFixed(2), +cr(a[1], b[1], c[1], d[1], k / n).toFixed(2)]); }
    return out; });
}

// The land inside the boundary: the plot, with the notch between the gate's corners taken in (the drive comes in there)
function bldgLand(L) { const g = L.site.gate; return L.plot.filter((_, i) => !(i > g.from && i < g.to)); }
// The gate on the plot's boundary: its middle, the boundary's direction there, and the way in (into the plot)
function bldgGate(L) {
  const g = L.site.gate, a = L.plot[g.from], b = L.plot[g.to], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  const x = a[0] + (b[0] - a[0]) * g.t, z = a[1] + (b[1] - a[1]) * g.t, c = L.plot.reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]).map(v => v / L.plot.length);
  let nx = -uz, nz = ux; if (nx * (c[0] - x) + nz * (c[1] - z) < 0) { nx = -nx; nz = -nz; }
  return { x, z, ux, uz, nx, nz, w: g.w };
}
// The drives, 3.5 m of asphalt for cars: from the gate past the parking by it, down in front of the east and the
// south-east houses to the pad beside the south-east one, and across to the pad beside the north house. Curves through
// a few points, as the paths
function bldgDrives(L) {
  const G = bldgGate(L);
  const routes = [
    [[G.x, G.z], [G.x + G.nx * 3, G.z + G.nz * 3], [20.4, -43.5], [22.4, -37], [24.4, -29.6], [26.6, -27.2], [29.6, -22], [29.6, -5], [29.6, 15], [31.2, 21.8], [34.8, 23.5]],
    [[27.9, -18], [26, -15], [17, -15], [14.6, -17.2], [13.6, -19.9]],
  ];
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  return routes.map(pts => { const out = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.8));
      for (let k = i ? 1 : 0; k <= n; k++) out.push([+cr(a[0], b[0], c[0], d[0], k / n).toFixed(2), +cr(a[1], b[1], c[1], d[1], k / n).toFixed(2)]); }
    return out; });
}

// The olive trees, as in the aerial photo: a grove in rows about 6 m apart across the south and east of the plot, and a
// few loose trees in the meadow. [x, z, size]; none where something is built, nor within 3 m of the boundary.
function bldgTrees(L) {
  const P = L.plot, O = [65.2, 60.8], out = [];
  const inside = (x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const clear = (x, z) => [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => inside(x + a, z + b));
  const built = [[L.xW - 4, L.BZ - 5, L.xE + 12, L.zS + 5], ...L.site.fields.map(f => [f[0] - 3, f[1] - 3, f[2] + 3, f[3] + 3]), ...L.site.houses.map(([x, z, w, d]) => [x - w / 2 - 4, z - d / 2 - 4, x + w / 2 + 4, z + d / 2 + 4])];
  const onPath = (x, z) => L.paths.some(p => p.some(([a, b]) => Math.abs(a - x) < 2.2 && Math.abs(b - z) < 2.2)) || L.drives.some(p => p.some(([a, b]) => Math.hypot(a - x, b - z) < 3.6));
  L.site.parking.forEach(([x0, z0, x1, z1]) => built.push([x0 - 2.5, z0 - 2.5, x1 + 2.5, z1 + 2.5]));
  const way = [L.ramp[0] - 8, L.ramp[1] - 2.5, L.ramp[2], L.ramp[3] + 2.5]; built.push(way); // nothing planted on the ramp or the way to it
  { const G = bldgGate(L); built.push([G.x - 5, G.z - 5, G.x + 5, G.z + 5]); }
  const free = (x, z) => clear(x, z) && !onPath(x, z) && !built.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }; // the same grove every time
  // the grove's edge in the photo runs from the west road up to the north-east: rows lie along it
  const a = Math.atan2(-25, 58), ux = Math.cos(a), uz = Math.sin(a), ax = 32 - O[0], az = 81 - O[1]; let n = 0;
  for (let i = -8; i < 28; i++) for (let j = -5; j < 24; j++) { n++;
    const x = ax + i * 6 * ux - j * 6 * uz + (rnd(n) - 0.5) * 1.4, z = az + i * 6 * uz + j * 6 * ux + (rnd(n + 999) - 0.5) * 1.4;
    const south = (x - ax) * -uz + (z - az) * ux > 2, east = x + O[0] > 92;
    if ((south || east) && free(x, z) && rnd(n + 77) > 0.08) out.push([+x.toFixed(1), +z.toFixed(1), +(0.8 + rnd(n + 5) * 0.5).toFixed(2)]); }
  [[70, 25], [62, 47], [78, 45], [84, 62], [43, 74], [58, 85], [44, 50], [86, 48], [40, 30]].forEach(([x, z], i) => { if (free(x - O[0], z - O[1])) out.push([x - O[0], z - O[1], 0.9 + rnd(i + 3000) * 0.5]); });
  // a row of cypresses inside the west and north roads, one every 7 m, 3.5 m in from the boundary: [x, z, height]
  const cyp = [], c0 = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  for (const [i0, i1] of [[10, 11], [11, 12], [12, 13], [13, 0], [0, 1]]) { const p = P[i0], q = P[i1], len = Math.hypot(q[0] - p[0], q[1] - p[1]); let nx = q[1] - p[1], nz = -(q[0] - p[0]); nx /= len; nz /= len;
    if (nx * (c0[0] - p[0]) + nz * (c0[1] - p[1]) < 0) { nx = -nx; nz = -nz; }
    for (let d = 3.5; d < len - 2; d += 7) { const x = p[0] + (q[0] - p[0]) * d / len + nx * 3.5, z = p[1] + (q[1] - p[1]) * d / len + nz * 3.5; if (free(x, z)) cyp.push([+x.toFixed(1), +z.toFixed(1), +(7 + rnd(cyp.length + 500) * 2.5).toFixed(1)]); } }
  out.cypresses = cyp;
  // the garden planting, [x, z, height] by kind: lemon and fig trees by the houses, fan palms at the doors and where the
  // paths meet, flowering shrubs along the paths, prickly pears in clumps by the west boundary and the solar fields
  const g = { lemon: [], fig: [], palm: [], shrub: [], cactus: [] }, taken = [];
  const hard = [way, [L.xW - 1.5, L.BZ - 1.5, L.xE + 7, L.zS + 1.5], ...L.site.fields.map(f => [f[0] - 1.5, f[1] - 1.5, f[2] + 1.5, f[3] + 1.5]), ...L.site.houses.map(([x, z, w, d]) => [x - w / 2 - 1.5, z - d / 2 - 1.5, x + w / 2 + 1.5, z + d / 2 + 1.5]),
    ...L.site.parking.map(([x0, z0, x1, z1]) => [x0 - 1.2, z0 - 1.2, x1 + 1.2, z1 + 1.2])];
  const near = (x, z, r, list) => list.some(([a, b]) => Math.hypot(a - x, b - z) < r);
  const put = (kind, x, z, h, r) => { if (!clear(x, z) || hard.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return;
    if (L.paths.some(p => near(x, z, 1.3, p)) || L.drives.some(p => near(x, z, 2.6, p)) || near(x, z, r, out) || near(x, z, r, cyp) || near(x, z, r, taken)) return;
    g[kind].push([+x.toFixed(1), +z.toFixed(1), +h.toFixed(2)]); taken.push([x, z]); };
  L.site.houses.forEach(([x, z, w, d], i) => { const a = w / 2 + 3.2, b = d / 2 + 3.2;
    put('lemon', x - a, z + b, 2.6 + rnd(i + 40) * 0.6, 3); put('lemon', x + a, z + b, 2.4 + rnd(i + 41) * 0.6, 3);
    put('fig', x + a, z - b, 3.4 + rnd(i + 42), 3.5); put('fig', x - a, z - b, 3.0 + rnd(i + 43), 3.5);
    // a palm each side of the front door, clear of the way in: the door is mid-south, or mid-west on a house turned to face west
    const [nx, nz, fx, fz] = w >= d ? [0, 1, x, z + d / 2] : [-1, 0, x - w / 2, z];
    put('palm', fx + nx * 2.2 - nz * 2.6, fz + nz * 2.2 + nx * 2.6, 1.6 + rnd(i + 44) * 0.5, 2); put('palm', fx + nx * 2.2 + nz * 2.6, fz + nz * 2.2 - nx * 2.6, 1.5 + rnd(i + 45) * 0.5, 2); });
  const E = L.xE + BLDG_EXT; [[E + 2.4, 3.9], [E + 2.4, 8.3], [E + 9.5, 10.6], [E + 12.6, 6.0], [-6.4, L.zS + 3], [-1.8, L.zS + 3]].forEach(([x, z], i) => put('palm', x, z, 1.5 + rnd(i + 60) * 0.6, 2));
  L.paths.forEach((p, pi) => { for (let i = 6; i < p.length - 4; i += 7) { const a = p[i - 1], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sd = (i / 7 + pi) % 2 ? 1 : -1;
    put('shrub', p[i][0] + sd * 1.9 * (b[1] - a[1]) / l, p[i][1] - sd * 1.9 * (b[0] - a[0]) / l, 0.7 + rnd(i * 7 + pi) * 0.4, 1.6); } });
  [[-29, 26], [-30, 8], [-31, -8], [-22, 30], [6, 44], [8, 62], [-12, 72]].forEach(([cx, cz], ci) => { for (let k = 0; k < 4; k++) put('cactus', cx + (rnd(ci * 9 + k) - 0.5) * 3.4, cz + (rnd(ci * 9 + k + 50) - 0.5) * 3.4, 0.9 + rnd(ci * 9 + k + 90) * 0.7, 1.0); });
  out.garden = g;
  return out;
}

function bldgLayout(Wcm, Dcm) {
  // a deeper server room makes the west rooms longer, never the hall shorter than the 11.4 m its furniture is laid out for
  const RW = Wcm / 100, BZ = -Dcm / 100, zS = Math.max(BZ + 20.5, 16.5), xW = -12.24, xE = RW + 3.0;
  const r = (id, name, x0, x1, z0, z1, kind) => ({ id, name, x0, x1, z0, z1, kind });
  const rooms = [
    r('theater', 'Home theater', xW, -5.24, BZ, BZ + 7.94, 'play'),
    r('av', 'Projection and AV rack', xW, -5.24, BZ + 8.06, BZ + 10.0, 'service'),
    r('music', 'Music room', xW, -5.24, BZ + 10.12, BZ + 13.94, 'play'),
    r('wc', 'WC', -7.74, -5.24, BZ + 14.06, BZ + 16.1, 'service'),
    r('pass', 'Passage to the storage', -7.74, -5.24, BZ + 16.22, BZ + 17.22, 'service'),
    r('kitchen', 'Kitchen', -7.74, -5.24, BZ + 17.34, zS, 'service'),
    r('storage', 'Storage', xW, -7.86, BZ + 14.06, zS, 'service'),
    r('hallway', 'Hallway', -5.12, -3.12, BZ, zS, 'service'),
    r('dc', 'Datacenter', -3.0, RW, BZ, 0, 'work'),
    r('power', 'Power room', RW + 0.12, xE, BZ, 0, 'work'),
    r('office', 'Office', -3.0, RW, 0.12, 5.0, 'work'),
    r('radio', 'Radio shack', RW + 0.12, xE, 0.12, 5.0, 'work'),
    r('hall', 'Hall', -3.0, xE, 5.12, zS, 'play'),
  ];
  // doors: on a wall along z (at x) or along x (at z), from a to b. 'open' is a doorway with no leaf. hb: hinged at b, not a.
  const d = (id, name, along, at, a, b, kind = 'door', hb = false) => ({ id, name, along, at, a, b, kind, hb });
  const doors = [
    d('theater', 'Theater door', 'z', -5.18, BZ + 6.4, BZ + 7.3, 'door', true),
    d('av', 'AV room door', 'z', -5.18, BZ + 8.6, BZ + 9.5, 'door', true),
    d('music', 'Music room door', 'z', -5.18, BZ + 12.6, BZ + 13.5, 'door', true),
    d('wc', 'WC door', 'z', -5.18, BZ + 15.0, BZ + 15.9, 'door', true),
    d('kitchen', 'Kitchen door', 'z', -5.18, BZ + 18.2, BZ + 19.1, 'door', true),
    d('pass', 'Passage door', 'z', -5.18, BZ + 16.27, BZ + 17.17),
    d('storage', 'Into the storage', 'z', -7.80, BZ + 16.22, BZ + 17.22, 'open'),
    d('radio', 'Radio shack door', 'z', RW + 0.06, 0.3, 1.2),
    d('radiopower', 'Power room door, from the radio shack', 'x', 0.06, RW + 1.0, RW + 1.9),
    d('exit', 'Garden door', 'x', zS + BLDG_EXT / 2, -4.55, -3.65),
    d('entry', 'Front door', 'z', xE + BLDG_EXT / 2, 5.6, 6.6),
    d('power', 'Power room door', 'z', xE + BLDG_EXT / 2, BZ + 0.4, BZ + 1.3),
    d('office', 'Office door', 'x', 5.06, -1.55, -0.65),
  ];
  // the projector's window from the AV room into the theater: x from a to b, 1.85–2.45 m up
  const port = { at: BZ + 8.0, a: (xW + -5.24) / 2 - 0.45, b: (xW + -5.24) / 2 + 0.45, y0: 1.85, y1: 2.45 };
  // the lounge faces the TV on the hall's south wall: P(a, d) is the point a metres along the wall from the TV's middle
  // (+ is west) and d out from the wall. Two corner sofas, one the mirror of the other, in a pit sunk 40 cm into the
  // floor from the TV wall to the east wall, two 20 cm steps down at its south-west corner
  const tvX = xE - 3.45, lounge = { tvX, P: (a, d) => [tvX - a, zS - d] };
  const pit = { x0: tvX - 3.65, x1: xE, z0: zS - 4.85, z1: zS, y: -0.4 };
  pit.step = { x0: pit.x0, x1: pit.x0 + 0.3, z0: zS - 1.9, z1: zS - 0.05, y: -0.2 };
  // walkable floors that are not at 0: the pit, its step, and the theater's riser (later ones win where they overlap)
  const floors = [pit, pit.step, { x0: xW, x1: -6.24, z0: BZ + 5.5, z1: BZ + 7.7, y: 0.3 }];
  // cube bookshelves, 147 cm square, 40 cm deep, [x, z, turned]: behind the sofas' backs and down the pit's west side,
  // and three on the office's west wall
  const U = 1.47, shelves = [];
  for (let k = 0; k < 5; k++) shelves.push([xE - 5 * U + U / 2 + k * U, pit.z0 - 0.2, false]);
  for (let k = 0; k < 2; k++) shelves.push([pit.x0 - 0.2, pit.z0 + U / 2 + k * U, true]);
  for (const o of [-U, 0, U]) shelves.push([-3.0 + 0.21, 2.56 + o, true]);
  // the pool table nearer the office; the home bar on the east wall between the front door and the lounge, its back
  // bar against the wall; west of the pit, the games table south of the pool table's cue space, then the sim racing rig
  // facing north, its PC behind the seat, and two arcade cabinets behind that against the south wall, facing north
  // shortcut: the west group hangs off the hall's west edge and the lounge off its east wall, so they meet below a
  // 4.5 m server room (the slider allows 3 m); lay the hall out differently if narrow rooms ever matter
  // the pool table runs north–south in the middle of the hall, 1.4 m of cue space all round; the games table, also
  // north–south, near the office where the pool table was
  const hx0 = -3.0, pool = { x: hx0 + 6.75, z: 5.12 + 3.08 };
  const fit = { pool,
    bar: { x: xE - 1.37, z: pit.z0 - 0.4 - 1.5, len: 2.6, u: [0, 1], n: [-1, 0] }, // along u; the stools on the n side
    games: { x: hx0 + 2.5, z: 5.12 + 3.8 },                                      // the table's middle; chairs 1.2 and 1.8 out
    rig: { x: hx0 + 1.4, z: zS - 3.25 }, pc: { x: hx0 + 1.4, z: zS - 2.05 },
    arcades: [[hx0 + 0.95, zS - 0.45], [hx0 + 1.85, zS - 0.45]],
    sofa: { x: RW - 0.5, z: 2.6 } };                                            // the office sofa, on its east wall
  // that wall's windows, from a to b along x, sill 0.9 m, head 2.3 m; none behind the arcade cabinets at its west end, nor behind the TV and its console in a narrow room
  const win = { sill: 0.9, head: 2.3, at: [0.5, 2.7, xE - 0.85].map(c => [c - 0.7, c + 0.7]).filter(([a, b]) => b < tvX - 1.15 || a > tvX + 1.15) };
  // oak slat screens between the hallway and the hall, floor to ceiling, [z0, z1] along x = -3.06, with walk-through gaps
  const screens = [[6.3, 8.7], [10.1, 12.5], [13.9, zS - 0.1]];
  // potted plants: [x, z, height, y]. The model is 1.3 times as wide as it is tall, so each stands at least 0.65 × its
  // height clear of walls, doors' swings and furniture
  const plants = [
    [xE - 0.65, 7.5, 0.8, 0],            // hall: by the front door, between its swing and the bar
    [1.0, 5.12 + 0.65, 0.8, 0],          // hall: on the office wall, east of the office door
    [-2.35, 11.4, 0.75, 0],              // hall: beside the middle slat screen, north of the sim rig
    [xE - 3.675, pit.z0 - 0.2, 0.3, 1.47], // on top of the middle bookcase behind the sofas
    [-4.12, BZ + 0.5, 0.6, 0],           // hallway: its north end
    [0.0, 4.5, 0.7, 0],                  // office: on the far wall between the door and the desk
    [-5.24 - 0.6, BZ + 10.12 + 0.6, 0.7, 0], // music room: the corner by the AV room's wall
  ];
  // the stair down to the basement: in the storage room, along its west wall between the racks, top at the north end
  const cellar = { x0: xW + 0.6, x1: xW + 1.8, z0: BZ + 14.7, z1: BZ + 19.3 };
  const ramp = [xW - BLDG_EXT - 18, 4.2, xW - BLDG_EXT, 8.2]; // the vehicle ramp down to the basement: [x0, z0, x1, z1]
  const L = { ramp, RW, BZ, zS, xW, xE, rooms, doors, port, win, lounge, pit, floors, shelves, U, fit, screens, plants, cellar, plot: BLDG_PLOT, roads: BLDG_ROADS, site: BLDG_SITE };
  L.room = id => rooms.find(q => q.id === id);
  L.roof = bldgRoof(L);
  L.paths = bldgPaths(L);
  L.drives = bldgDrives(L);
  L.trees = bldgTrees(L);
  // floor area inside the outer walls
  L.area = (xE + BLDG_EXT - (xW - BLDG_EXT)) * (zS + BLDG_EXT - (BZ - BLDG_EXT));
  return L;
}

// Solar across the flat roof: 620 W panels (2.38 × 1.13 m) in east–west tents at 10°, 30 cm walkways between the
// tents, a 1 m margin all round and the whole roof is covered. The 30 panels of the hybrid
// inverter's 13.5 kWp take the 30 places nearest the power room; the rest are 620 W panels on their own inverter.
function bldgRoof(L) {
  const PW = 1.134, PL = 2.382, tilt = 10 * Math.PI / 180, tentW = 2 * PW * Math.cos(tilt), gap = 0.3, px = tentW + gap, pz = PL + 0.02, edge = 1.0;
  const x0 = L.xW - BLDG_EXT + edge, x1 = L.xE + BLDG_EXT - edge, z0 = L.BZ - BLDG_EXT + edge, z1 = L.zS + BLDG_EXT - edge;
  const nT = Math.floor((x1 - x0 + gap) / px), nR = Math.floor((z1 - z0 + 0.02) / pz);
  const ox = x0 + ((x1 - x0) - (nT * px - gap)) / 2, oz = z0 + ((z1 - z0) - (nR * pz - 0.02)) / 2;
  const slots = [];
  for (let k = 0; k < nT; k++) for (const side of [0, 1]) for (let j = 0; j < nR; j++) {
    const a = ox + k * px + side * tentW / 2, b = a + tentW / 2, c = oz + j * pz, e = c + PL;
    slots.push({ x: (a + b) / 2, z: (c + e) / 2, face: side ? 'east' : 'west' });
  }
  // the hybrid's panels: the 30 places nearest the power room's corner
  const px0 = L.xE, pz0 = L.BZ;
  const byNear = slots.map((s, i) => [Math.hypot(s.x - px0, s.z - pz0), i]).sort((u, v) => u[0] - v[0]).slice(0, 30).map(v => v[1]);
  byNear.forEach(i => { slots[i].hybrid = true; });
  const extra = slots.length - 30;
  return { slots, PW, PL, tilt, tentW, extra, kwp: +(extra * 0.62).toFixed(1), total: +(extra * 0.62 + 13.5).toFixed(1) };
}

// how many outdoor AC units hang on the server room's north wall: one per ducted unit, from the Room page's defaults
function bldgUnits() { return roomDefaults().p.n; }

// the layout at the Room page's default sizes, for the parts list and the text
function bldgDefault() { const d = roomDefaults(); return bldgLayout(d.p.W, roomD(d.p)); }

// The building's own parts list (Hardware › Building BoM). Nothing here is on the datacenter's list: the racks, the
// server room's cooling, the power room's boards and batteries, the field and the office desk stay there.
const BCATS = [
  'Shell, permits and site',
  'Fit-out: comfort cooling, sound isolation, glass, lighting',
  'Hall: pool, games table, sofa and consoles',
  'Home theater and AV room: projector, rack and 7.2.4 Atmos',
  'Music room: piano and DAW desk',
  'WC, kitchen and storage',
  'Roof solar',
];
const BCAT_ORDER = [0, 1, 2, 3, 4, 5, 6];
const SKR = q => 'https://www.skroutz.gr/search?keyphrase=' + encodeURIComponent(q);

function bldgItemsFor(L) {
  const area = Math.round(L.area);
  const roomArea = id => { const r = L.room(id); return Math.round((r.x1 - r.x0) * (r.z1 - r.z0)); };
  const n = L.roof.extra, kwp = L.roof.kwp;
  const I = (ref, cat, room, item, spec, qty, unit, status, url, src, pnote) => ({ ref, cat, room, item, spec, qty, unit, per: 'once', status, url, src, pnote });
  return [
    I('BS1', 0, 'all', 'Construction: one storey, flat roof, services', `${area} m² inside the outer walls. Concrete frame and roof slab, insulated walls and roof, screed and floors, windows and doors, plumbing, wiring and lighting. 3 m ceilings. Built to carry the roof solar and the racks: ask the engineer about the server room’s floor`, area, 1150, 'checked', 'https://www.spitogatos.gr/blog/poso-kostizei-xtisimo-spitiou', 'Spitogatos guide', 'New builds in Greece from about €1,150 per m² before VAT; finishes and the plot move it a lot'),
    I('BS2', 0, 'all', 'Building permit, engineer’s studies and supervision', 'Architectural, structural, electrical and mechanical studies, the permit fees and supervision during the build', area, 125, 'estimate', 'https://www.spitogatos.gr/blog/poso-kostizei-xtisimo-spitiou', 'Spitogatos guide', 'About €100–150 per m² with the engineer’s fees'),
    I('BS3', 0, 'outside', 'Site works: foundations prep, water, drainage, path to the house', 'Clearing and levelling, water and sewer (or a septic tank), rainwater from the roof, a paved path from the house. The power comes from the main board on the datacenter’s list', 1, 9000, 'estimate', SKR('σηπτική δεξαμενή'), 'Skroutz search'),
    I('BF9', 1, 'dc', 'Rack 4: 42U cabinet, 800 × 1200 mm, for the Dell M1000e blade chassis', 'In the rack bay, side by side with rack 1. The chassis and its 16 blades are the quote, not bought: lines X1 and X2 on the datacenter BoM, at quantity 0 until you include them. Racks 5 and 6 stand beside it. Their power and cooling are not on the Power or Room pages yet', 1, 1100, 'estimate', SKR('rack 42U 800x1200'), 'Skroutz search'),
    I('BF1', 1, 'hall', 'Windows on the hall’s south side, 140 × 140 cm', `${L.win.at.length} windows, sill at 90 cm: aluminium frames and low-e double glazing. Face south: blinds or an awning for summer`, L.win.at.length, 850, 'estimate', SKR('παράθυρο αλουμινίου 140x140'), 'Skroutz search'),
    I('BF2', 1, 'all', 'Comfort air conditioning: wall splits for the people, 12,000 BTU', `Separate from the server room’s units. Office, radio shack, music room and AV room, about ${roomArea('office') + roomArea('radio') + roomArea('music') + roomArea('av')} m². Inverter heat pumps, high on the wall; the outdoor units on the server room’s north wall, next to its own. Installed`, 4, 1100, 'estimate', SKR('κλιματιστικό inverter 12000 btu'), 'Skroutz search'),
    I('BF7', 1, 'all', 'Comfort air conditioning: large wall splits, 24,000 BTU, black', `The hall (open to the hallway) and the home theater, about ${roomArea('hall') + roomArea('hallway') + roomArea('theater')} m². Installed`, 2, 2000, 'estimate', SKR('κλιματιστικό inverter 24000 btu'), 'Skroutz search'),
    I('BF3', 1, 'theater', 'Theater sound isolation: room within a room', 'Double drywall on resilient channels, an isolated ceiling, a solid-core acoustic door and quiet ducts. Keeps the film out of the hall and the hall out of the film', 1, 18000, 'get quotes', SKR('ηχομόνωση γυψοσανίδα'), 'Skroutz search'),
    I('BF4', 1, 'theater', 'Theater finish: fabric walls, bass traps, star ceiling, carpet, riser', 'Dark fabric over absorbers, corner bass traps, a fibre-optic star ceiling, dark carpet and the 30 cm riser for the back row', 1, 9000, 'estimate', SKR('fiber optic star ceiling kit'), 'Skroutz search'),
    I('BF5', 1, 'music', 'Music room sound isolation', 'Same build as the theater, lighter: double drywall, an acoustic door, an isolated ceiling. Lets the piano play at night', 1, 12000, 'get quotes', SKR('ηχομόνωση γυψοσανίδα'), 'Skroutz search'),
    I('BF6', 1, 'all', 'Hidden LED lighting in every room: RGB strips in aluminium coves, drivers, a light panel by each door', 'Ten rooms. The theater adds columns up the side walls, a halo round the screen, the step light and a glow under each sofa; its panel starts the projector when the lights go off', 1, 4800, 'estimate', SKR('RGBW LED strip προφίλ αλουμινίου'), 'Skroutz search'),
    I('BH1', 2, 'hall', 'Pool table, 8 ft, slate bed (Buffalo Outrage IV class)', '8-ball. About 254 × 142 cm; leave 1.5 m round it for the cues', 1, 3099, 'checked', 'https://www.buffalo.nl/', 'Buffalo', 'Buffalo Outrage IV 8 ft €3,099; Eliminator III 8 ft €2,199'),
    I('BH2', 2, 'hall', 'Cues, balls, rack, cue stand, cover', 'Four cues and a wall stand', 1, 350, 'estimate', SKR('στέκα μπιλιάρδου'), 'Skroutz search'),
    I('BH3', 2, 'hall', 'Pool table lamp, three shades', 'Hung 80 cm above the cloth', 1, 300, 'estimate', SKR('φωτιστικό μπιλιάρδου'), 'Skroutz search'),
    I('BH4', 2, 'hall', 'Solid oak table, 240 × 120 cm, for D&D and board games', 'Eight seats round it', 1, 1800, 'estimate', SKR('τραπέζι δρυς μασίφ 240'), 'Skroutz search'),
    I('BH5', 2, 'hall', 'Dining chairs for the games table', '', 8, 150, 'estimate', SKR('καρέκλα τραπεζαρίας ξύλινη'), 'Skroutz search'),
    I('BH6', 2, 'hall', 'Corner sofa, about 334 × 250 cm, one left- and one right-handed', 'Two, mirror images, in the sunken lounge facing the TV', 2, 2500, 'estimate', SKR('γωνιακός καναπές'), 'Skroutz search'),
    I('BH12', 2, 'hall', 'Cube bookshelf, 4 × 4, 147 × 147 cm (IKEA KALLAX), black-brown', `${L.shelves.length} in all: seven round the sunken lounge, behind the sofas and down its west side, three on the office’s west wall. Open both sides, so they work as room dividers; fix them to the floor`, L.shelves.length, 129, 'checked', 'https://www.ikea.com/de/en/p/kallax-shelving-unit-white-30275861/', 'IKEA', '€129 at IKEA Germany, €149 in Spain'),
    I('BH7', 2, 'hall', 'Coffee table and rug', '', 1, 700, 'estimate', SKR('τραπεζάκι σαλονιού'), 'Skroutz search'),
    I('BH13', 2, 'hall', 'Home bar: counter, back bar and three stools', 'On the hall’s east wall between the front door and the lounge, 2.6 m long. A placeholder in the 3D view until its model is chosen', 1, 3000, 'estimate', SKR('μπάρα σαλονιού'), 'Skroutz search'),
    I('BH18', 2, 'hall', 'Oak slat screens, floor to ceiling, about 2.4 m wide', 'Three between the hallway and the hall, with walk-through gaps', 3, 900, 'estimate', SKR('διαχωριστικό ξύλινο περσίδες'), 'Skroutz search'),
    I('BH19', 2, 'all', 'Indoor plants in pots', `${L.plants.length} round the hall, hallway, office and music room, 0.3–0.8 m tall`, L.plants.length, 80, 'estimate', SKR('φυτό εσωτερικού χώρου'), 'Skroutz search'),
    I('BH14', 2, 'hall', 'Arcade cabinet, upright (Defender-style)', 'Two, side by side against the south wall behind the sim rig', 2, 1200, 'estimate', SKR('arcade cabinet'), 'Skroutz search'),
    I('BH15', 2, 'hall', 'Sim racing rig: cockpit, direct-drive wheel, pedals, seat, triple screens', 'West of the lounge, facing north; its PC behind the seat', 1, 3500, 'estimate', SKR('sim racing cockpit'), 'Skroutz search'),
    I('BH16', 2, 'hall', 'Gaming PC for the sim rig', 'Beside the rig', 1, 2200, 'estimate', SKR('gaming PC RTX'), 'Skroutz search'),
    I('BH17', 2, 'office', 'Sofa, three seats, for the office', 'On the office’s east wall, by the radio shack’s door', 1, 1200, 'estimate', SKR('καναπές τριθέσιος'), 'Skroutz search'),
    I('BF8', 1, 'hall', 'Sunken lounge: slab lowered 40 cm, two steps, finished edge', `About ${Math.round((L.pit.x1 - L.pit.x0) * (L.pit.z1 - L.pit.z0))} m² from the TV wall to the east wall; oak floor in the pit`, 1, 4000, 'estimate', SKR('σκαλοπάτια δρυς'), 'Skroutz search'),
    I('BH8', 2, 'hall', '85" TV, 4K Mini LED (Samsung QN80F class)', 'On the south wall between the windows, about 189 × 108 cm. With a wall mount', 1, 1750, 'checked', 'https://www.alza.hu/85-samsung-qe85qn80f-d12899160.htm', 'Alza.hu', 'Samsung QE85QN80F 636,490 Ft new at Alza (about €1,650); mount about €100'),
    I('BH9', 2, 'hall', 'Steam Machine, 512 GB, with controller', 'Valve’s living-room PC', 1, 1108, 'checked', SKR('Steam Machine'), 'Skroutz search', 'Valve: €1,108 with the Steam Controller, €1,039 without'),
    I('BH10', 2, 'hall', 'PlayStation 5 Pro, 2 TB', '', 1, 899, 'checked', SKR('PS5 Pro'), 'Skroutz search', 'PS5 Pro 2 TB €899'),
    I('BH11', 2, 'hall', 'Extra controllers, so four can play', 'Two DualSense and a second Steam Controller', 1, 250, 'estimate', SKR('DualSense'), 'Skroutz search'),
    I('BT1', 3, 'av', 'Laser projector, 4K: Epson EH-LS12000B', 'In the AV room, through the glass port: about 8.6 m of throw to the 5.4 m screen, within its zoom. About 2,700 lumens, enough for a dark room', 1, 4490, 'checked', SKR('Epson EH-LS12000B'), 'Skroutz search', '€4,490 at French and German home-cinema shops'),
    I('BT2', 3, 'theater', 'Scope screen, 5.4 m wide, 2.39:1, fixed frame', 'About 232" diagonal, as big as the 3 m ceiling allows: 2.26 m tall from 60 cm up. 16:9 shows 4.0 m wide in the middle', 1, 4500, 'estimate', SKR('οθόνη προβολής 2.35:1'), 'Skroutz search'),
    I('BT3', 3, 'av', 'AV receiver, 11 channels: Denon AVC-X6800H', 'In the AV rack: the processor for 7.2.4, its pre-outs to the power amplifiers', 1, 2790, 'checked', SKR('Denon AVC-X6800H'), 'Skroutz search', '€2,790 at a German shop (list €3,500–3,700). The 3D view shows an older Denon’s model'),
    I('BT4', 3, 'theater', 'Front speakers: two towers and a centre', 'Towers either side of the screen, the centre under it', 3, 1000, 'estimate', SKR('ηχείο δαπέδου'), 'Skroutz search'),
    I('BT5', 3, 'theater', 'Surround speakers, side and rear', 'Four on wall brackets: two beside the front sofa, two on the back wall', 4, 400, 'estimate', SKR('ηχείο surround'), 'Skroutz search'),
    I('BT6', 3, 'theater', 'Overhead speakers for Atmos', 'Four on the ceiling: two ahead of the front sofa, two behind the back one', 4, 300, 'estimate', SKR('ηχείο οροφής Atmos'), 'Skroutz search'),
    I('BT7', 3, 'theater', 'Subwoofers, 12" ported', 'Two under the screen, either side of the centre', 2, 1200, 'estimate', SKR('subwoofer 12'), 'Skroutz search'),
    I('BT8', 3, 'theater', 'Black leather sofa, three seats, about 230 cm', 'Four, two by two: two in front, two on the riser behind', 4, 1699, 'checked', 'https://www.boconcept.com/el-gr/', 'BoConcept', 'BoConcept Carmo three-seater in leather from €1,699 (232 cm wide)'),
    I('BT9', 3, 'theater', 'Cables, power conditioning, calibration', 'HDMI fibre to the AV room, speaker cable in the walls, a calibration visit', 1, 1500, 'estimate', SKR('HDMI fiber 15m'), 'Skroutz search'),
    I('BT10', 3, 'av', 'AV rack, 32U, 600 × 800 mm, with fans and a PDU', 'At the far end of the AV room, its front to the door', 1, 700, 'estimate', SKR('rack 32U 600x800'), 'Skroutz search'),
    I('BT11', 3, 'av', 'Power amplifiers, 5 channels each', 'Two: the seven bed channels and the four overhead, so the receiver only processes', 2, 1400, 'estimate', SKR('τελικός ενισχυτής 5 καναλιών'), 'Skroutz search'),
    I('BT12', 3, 'av', 'Rack PC, 4U: media server and player', 'Films and music for the theater; quiet fans, a 4U case on rails', 1, 1800, 'estimate', SKR('rackmount case 4U'), 'Skroutz search'),
    I('BT13', 3, 'av', 'Projection port: laminated acoustic glass, 90 × 60 cm', 'Seals the projector’s noise out of the theater', 1, 450, 'estimate', SKR('ηχομονωτικό τζάμι'), 'Skroutz search'),
    I('BM1', 4, 'music', 'Upright piano with silent system: Yamaha b1 SC3', 'Plays as an acoustic piano, or silent on headphones and into the Mac', 1, 5999, 'checked', SKR('Yamaha b1 SC3'), 'Skroutz search', 'b1 SC3 PE €5,999 in Greece (RRP €7,058); €6,490 in Germany'),
    I('BM2', 4, 'music', 'Mac Studio, M4 Max, 16-core CPU, 64 GB, 2 TB', 'For Logic Pro, large sample libraries and many tracks', 1, 4292, 'checked', 'https://www.bestprice.gr/search?q=Mac+Studio+M4+Max', 'BestPrice search', 'About €4,292 in Greek shops for this build'),
    I('BM3', 4, 'music', 'Screens for the studio desk', 'Three on its arms, one turned upright, and a small touch screen', 3, 450, 'estimate', SKR('οθόνη 27 4K'), 'Skroutz search'),
    I('BM4', 4, 'music', 'Audio interface, 8 inputs', 'Microphones, the piano’s line out, guitar', 1, 600, 'estimate', SKR('Focusrite Scarlett 18i20'), 'Skroutz search'),
    I('BM5', 4, 'music', 'Studio monitors, pair (KRK Rokit 7 class)', 'On the studio desk either side of the screens', 1, 500, 'estimate', SKR('KRK Rokit 7'), 'Skroutz search'),
    I('BM6', 4, 'music', 'Logic Pro', 'One-time licence from the Mac App Store', 1, 230, 'list price', 'https://www.apple.com/logic-pro/', 'Apple'),
    I('BM7', 4, 'music', 'Studio desk with rack bays and monitor arms, headphones, microphone', 'On the outside wall, facing into the room', 1, 1500, 'estimate', SKR('studio desk rack'), 'Skroutz search'),
    I('BM10', 4, 'music', 'MIDI controller keyboard, 88 keys (Arturia KeyLab 88 class), and a MIDI mixer (Akai MIDImix class)', 'On the studio desk', 1, 1100, 'estimate', SKR('Arturia KeyLab 88'), 'Skroutz search'),
    I('BM9', 4, 'music', 'Office chair, the same as at your desk', 'Pulled up to the studio desk', 1, 900, 'estimate', SKR('καρέκλα γραφείου εργονομική'), 'Skroutz search'),
    I('BM8', 4, 'music', 'Acoustic panels, 60 × 60 cm (Vicoustic class)', 'On the walls at the first reflections and behind the desk', 32, 35, 'estimate', SKR('Vicoustic'), 'Skroutz search'),
    I('BK1', 5, 'wc', 'Wall-hung WC with concealed cistern', 'One', 1, 450, 'estimate', SKR('κρεμαστή λεκάνη εντοιχισμένο καζανάκι'), 'Skroutz search'),
    I('BK2', 5, 'wc', 'Vanity with washbasin, tap and mirror', '', 1, 500, 'estimate', SKR('έπιπλο μπάνιου νιπτήρας'), 'Skroutz search'),
    I('BK3', 5, 'storage', 'Steel shelving racks, 50 cm deep, 2 m tall', 'Five on three walls of the storage room', 5, 150, 'estimate', SKR('ραφιέρα μεταλλική 200'), 'Skroutz search'),
    I('BK4', 5, 'kitchen', 'Kitchen, 3 m, with appliances', 'Along the west wall: units and worktop, sink, fridge, oven, hob, dishwasher, extractor', 1, 9000, 'estimate', SKR('κουζίνα έπιπλα 3 μέτρα'), 'Skroutz search'),
    I('BK6', 5, 'kitchen', 'Hot water: heat pump water heater, 200 L', 'For the kitchen and the basins', 1, 1800, 'estimate', SKR('αντλία θερμότητας νερού 200'), 'Skroutz search'),
    I('BR1', 6, 'roof', 'Roof PV panels 620 W, bifacial N-type', `${n} panels = ${kwp} kWp on the rest of the roof, beside the hybrid inverter’s 30 (P9 on the datacenter’s list). East–west tents at 10°, 2382 × 1134 mm each, same as the field`, n, 87, 'checked', 'https://panpower.eu/el/paneia-soleia/8153-astronergy-astro-n7-chsm66rndgf-bh-620w.html', 'PanPower', 'Same panel as the field (F1)'),
    I('BR2', 6, 'roof', 'East–west flat-roof mounting, ballasted (K2 D-Dome class)', 'No holes in the roof: aluminium rails held by concrete ballast. The engineer checks the wind load and the slab', n, 80, 'checked', 'https://www.enfsolar.com/pv/mounting-system-datasheet/8242', 'ENF Solar', 'K2 Dome 6 from €0.128 per Wp, about €79 a panel; budget east–west kits from €0.037 per Wp'),
    I('BR3', 6, 'roof', 'String inverter 25 kW, three-phase, 2 MPPT (Deye SUN-25K-G04)', `East and west strings on separate inputs. Up to about ${Math.round(kwp * 0.7)} kW on a summer day; zero export through F5. In the power room`, 1, 900, 'checked', 'https://panpower.eu/en/inverters/5270-deye-sun-25k-g04-25-kw.html', 'PanPower', '€734 before VAT at PanPower’s Warsaw store, from about €633 on merXu; an older listing asks €2,350'),
    I('BR4', 6, 'roof', 'Roof DC cabling, fuses, surge protection, AC breaker at the main board', '', 1, 1800, 'estimate', SKR('DC καλώδιο φωτοβολταϊκών 6mm'), 'Skroutz search'),
    I('BR5', 6, 'roof', 'Roof solar installation and the change to the HEDNO application', 'Lifting and placing the panels and ballast, wiring, commissioning; adding the roof to the zero-export application with the field', 1, 3500, 'estimate', 'https://www.deddie.gr/en/', 'HEDNO'),
  ];
}

// the lines as last shown on the Building BoM page, with your edits; the defaults until that page has been built
let BLDG_ITEMS = null;
function bldgItems() { return BLDG_ITEMS || bldgItemsFor(bldgDefault()); }

// ---------- Power and room › Building: the floor plan and the roof, drawn from bldgLayout ----------
// Doors swing to this side of their wall: -1 towards smaller x or z, +1 towards larger. The doorway into the hall has no leaf.
const BLDG_SWING = { theater: -1, av: -1, music: -1, wc: -1, kitchen: -1, pass: -1, exit: 1, entry: -1, power: 1, office: 1, radio: 1, radiopower: -1 };

function bldgPlanSVG(L, roof) {
  const S = 34, M = 46, E = BLDG_EXT, X0 = L.xW - E, X1 = L.xE + E, Z0 = L.BZ - E, Z1 = L.zS + E;
  const W = (X1 - X0) * S + 2 * M, H = (Z1 - Z0) * S + 2 * M + 10;
  const x = v => +(M + (v - X0) * S).toFixed(1), z = v => +(M + (v - Z0) * S).toFixed(1), d = v => +(v * S).toFixed(1);
  const rect = (x0, x1, z0, z1, cls, extra = '') => `<rect x="${x(Math.min(x0, x1))}" y="${z(Math.min(z0, z1))}" width="${d(Math.abs(x1 - x0))}" height="${d(Math.abs(z1 - z0))}" class="${cls}"${extra}/>`;
  const R = id => L.room(id), hall = R('hall'), th = R('theater'), mr = R('music'), wc = R('wc'), k = R('kitchen');
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bldgsvg" role="img" aria-label="${roof ? 'Roof plan: the solar panels in east–west rows over the whole roof' : 'Floor plan of the work-and-play building: theater, music room, WC and kitchen along the west, a 2 m hallway, the datacenter, office and hall'}">`;
  // the footprint in wall colour, the rooms cut out of it: what is left between them are the walls
  s += rect(X0, X1, Z0, Z1, roof ? 'bp-roof' : 'bp-wall');
  if (roof) {
    roof.slots.forEach(q => { s += rect(q.x - roof.tentW / 4, q.x + roof.tentW / 4, q.z - roof.PL / 2, q.z + roof.PL / 2, q.hybrid ? 'bp-pvh' : 'bp-pv'); });
    // the ridge of each tent: east and west halves meet there
    const ridges = {};
    roof.slots.forEach(q => { const v = (q.x + (q.face === 'west' ? 1 : -1) * roof.tentW / 4).toFixed(3), e = ridges[v] || (ridges[v] = [Infinity, -Infinity]); e[0] = Math.min(e[0], q.z - roof.PL / 2); e[1] = Math.max(e[1], q.z + roof.PL / 2); });
    Object.entries(ridges).forEach(([v, [a, b]]) => { s += `<line x1="${x(+v)}" y1="${z(a - 0.3)}" x2="${x(+v)}" y2="${z(b + 0.3)}" class="bp-ridge"/>`; });
  } else {
    L.rooms.forEach(r => {
      s += rect(r.x0, r.x1, r.z0, r.z1, 'bp-room') + rect(r.x0, r.x1, r.z0, r.z1, 'bp-' + r.kind);
    });
    // no wall between the hallway and the hall
    s += rect(R('hallway').x1 - 0.03, hall.x0 + 0.03, hall.z0, hall.z1, 'bp-room') + rect(R('hallway').x1, hall.x0, hall.z0, hall.z1, 'bp-service');
    L.screens.forEach(([a, b]) => { s += `<line x1="${x(-3.06)}" y1="${z(a)}" x2="${x(-3.06)}" y2="${z(b)}" class="bp-part"/>`; });
    L.plants.forEach(([px, pz, ph, py]) => { if (!py) s += `<circle cx="${x(px)}" cy="${z(pz)}" r="${d(ph * 0.65)}" class="bp-furn"/>`; });
    // glass: the server room's wall to the office and the hall's south windows
    s += rect(0, L.RW, 0, 0.12, 'bp-glass') + L.win.at.map(([a, b]) => rect(a, b, L.zS, L.zS + E, 'bp-glass')).join('');
    // doors: the opening, then the leaf and its swing
    L.doors.forEach(dr => {
      const t = ['exit', 'entry', 'power'].includes(dr.id) ? E / 2 + 0.02 : 0.08; // half the wall, a little over
      const len = dr.b - dr.a, sg = BLDG_SWING[dr.id];
      if (dr.along === 'z') {
        s += rect(dr.at - t, dr.at + t, dr.a, dr.b, 'bp-room');
        if (sg) { const hx = dr.at, hz = dr.hb ? dr.b : dr.a, ex = hx + sg * len; s += `<line x1="${x(hx)}" y1="${z(hz)}" x2="${x(ex)}" y2="${z(hz)}" class="bp-leaf"/><path d="M${x(hx)} ${z(dr.hb ? dr.a : dr.b)} A${d(len)} ${d(len)} 0 0 ${(sg > 0) !== dr.hb ? 0 : 1} ${x(ex)} ${z(hz)}" class="bp-swing"/>`; }
      } else {
        s += rect(dr.a, dr.b, dr.at - t, dr.at + t, 'bp-room');
        if (sg) { const hx = dr.hb ? dr.b : dr.a, hz = dr.at, ez = hz + sg * len; s += `<line x1="${x(hx)}" y1="${z(hz)}" x2="${x(hx)}" y2="${z(ez)}" class="bp-leaf"/><path d="M${x(dr.hb ? dr.a : dr.b)} ${z(hz)} A${d(len)} ${d(len)} 0 0 ${(sg > 0) !== dr.hb ? 1 : 0} ${x(hx)} ${z(ez)}" class="bp-swing"/>`; }
      }
    });
    // furniture, where the 3D view puts it
    const f = (x0, x1, z0, z1) => rect(x0, x1, z0, z1, 'bp-furn');
    const { x: px, z: pz } = L.fit.pool; s += f(px - 0.71, px + 0.71, pz - 1.27, pz + 1.27) + f(px - 0.55, px + 0.55, pz - 1.1, pz + 1.1);
    const { x: gx, z: gz } = L.fit.games; s += f(gx - 0.6, gx + 0.6, gz - 1.2, gz + 1.2);
    [-0.8, 0, 0.8].forEach(o => { s += f(gx - 1.17, gx - 0.73, gz + o - 0.22, gz + o + 0.22) + f(gx + 0.73, gx + 1.17, gz + o - 0.22, gz + o + 0.22); });
    [-1.55, 1.55].forEach(o => { s += f(gx - 0.22, gx + 0.22, gz + o - 0.22, gz + o + 0.22); });
    // the sunken lounge (dashed: its edge and the step) facing the TV on the south wall: two mirrored corner sofas, the
    // coffee table, the TV console
    const lf = (a0, a1, d0, d1, cls = 'bp-furn') => { const [xa, za] = L.lounge.P(a1, d1), [xb, zb] = L.lounge.P(a0, d0); return rect(xa, xb, za, zb, cls); };
    const pit = L.pit, line = (x0, z0, x1, z1, cls) => `<line x1="${x(x0)}" y1="${z(z0)}" x2="${x(x1)}" y2="${z(z1)}" class="${cls}"/>`;
    s += line(pit.x0, pit.z0, pit.x1, pit.z0, 'bp-swing') + line(pit.x0, pit.z0, pit.x0, pit.z1, 'bp-swing') + line(pit.step.x1, pit.step.z0, pit.step.x1, pit.step.z1, 'bp-swing') + line(pit.x0, pit.step.z0, pit.step.x1, pit.step.z0, 'bp-swing');
    [1, -1].forEach(sd => { s += lf(Math.min(0, sd * 3.34), Math.max(0, sd * 3.34), 3.65, 4.65) + lf(Math.min(sd * 2.34, sd * 3.34), Math.max(sd * 2.34, sd * 3.34), 2.15, 3.65); });
    s += lf(-0.7, 0.7, 2.3, 3.1) + lf(-1.0, 1.0, 0.04, 0.56) + lf(-1.58, -1.32, 0.3, 0.6) + lf(1.32, 1.58, 0.3, 0.6) + lf(-0.95, 0.95, 0.02, 0.1, 'bp-screen');
    // the bar on the east wall and its back bar, three stools; west of the lounge the sim rig, its PC, two arcade cabinets
    { const b = L.fit.bar, at = (u, n) => `${x(b.x + u * b.u[0] + n * b.n[0])},${z(b.z + u * b.u[1] + n * b.n[1])}`, h = b.len / 2;
      const poly = (n0, n1) => `<polygon points="${at(-h, n0)} ${at(h, n0)} ${at(h, n1)} ${at(-h, n1)}" class="bp-furn"/>`;
      s += poly(-0.28, 0.28) + poly(-1.33, -0.87) + poly(-1.37, -1.33);
      [-0.8, 0, 0.8].forEach(u => { const cx = b.x + u * b.u[0] + 0.6 * b.n[0], cz = b.z + u * b.u[1] + 0.6 * b.n[1]; s += f(cx - 0.18, cx + 0.18, cz - 0.18, cz + 0.18); }); }
    L.fit.arcades.forEach(([ax, az]) => { s += f(ax - 0.36, ax + 0.36, az - 0.43, az + 0.43); });
    { const { rig, pc } = L.fit; s += f(rig.x - 0.83, rig.x + 0.83, rig.z - 0.95, rig.z + 0.95) + f(pc.x - 0.33, pc.x + 0.33, pc.z - 0.1, pc.z + 0.1); }
    // the office sofa on its east wall
    { const so = L.fit.sofa; s += f(so.x - 0.48, so.x + 0.48, so.z - 1.15, so.z + 1.15); }
    const mx = (th.x0 + th.x1) / 2; s += rect(mx - 2.7, mx + 2.7, th.z0 + 0.1, th.z0 + 0.2, 'bp-screen') + f(th.x0 + 0.05, th.x1 - 1.0, th.z0 + 5.5, th.z0 + 7.7);
    [th.z0 + 4.7, th.z0 + 6.6].forEach(rz => [-1.3, 1.3].forEach(dx => { s += f(mx + dx - 1.15, mx + dx + 1.15, rz - 0.48, rz + 0.48) + f(mx + dx - 0.95, mx + dx + 0.95, rz - 0.4, rz + 0.1); }));
    // 7.2.4: left, centre, right, two subs, four surrounds on the walls (the four overhead are on the ceiling)
    const spk = (cx, cz, w, dd) => rect(cx - w / 2, cx + w / 2, cz - dd / 2, cz + dd / 2, 'bp-screen');
    s += spk(mx - 3.08, th.z0 + 0.5, 0.34, 0.45) + spk(mx + 3.08, th.z0 + 0.5, 0.34, 0.45) + spk(mx, th.z0 + 0.35, 0.55, 0.22) + spk(mx - 1.7, th.z0 + 0.4, 0.4, 0.5) + spk(mx + 1.7, th.z0 + 0.4, 0.4, 0.5);
    s += spk(th.x0 + 0.17, th.z0 + 4.7, 0.3, 0.3) + spk(th.x1 - 0.17, th.z0 + 4.7, 0.3, 0.3) + spk(mx - 1.6, th.z1 - 0.17, 0.3, 0.3) + spk(mx + 1.6, th.z1 - 0.17, 0.3, 0.3);
    // the AV room: the projector behind its glass port, the 32U rack at the far end
    const av = R('av'), pt = L.port;
    s += rect(pt.a, pt.b, pt.at - 0.06, pt.at + 0.06, 'bp-glass') + f(mx - 0.3, mx + 0.3, av.z0 + 0.06, av.z0 + 1.0) + f(av.x0 + 0.02, av.x0 + 0.82, (av.z0 + av.z1) / 2 - 0.3, (av.z0 + av.z1) / 2 + 0.3);
    // the cube bookshelves round the lounge and on the office's west wall
    L.shelves.forEach(([sx, sz, turned]) => { const wx = turned ? 0.2 : L.U / 2, wz = turned ? L.U / 2 : 0.2; s += f(sx - wx, sx + wx, sz - wz, sz + wz); });
    s += f(mr.x1 - 2.75, mr.x1 - 1.25, mr.z0 + 0.1, mr.z0 + 0.75);
    // the studio desk on the outside wall, the chair in front of it
    { const wz = (mr.z0 + mr.z1) / 2; s += f(mr.x0 + 0.02, mr.x0 + 1.02, wz - 1.23, wz + 1.23) + f(mr.x0 + 1.19, mr.x0 + 1.69, wz - 0.25, wz + 0.25); }
    s += f(wc.x0 + 0.1, wc.x0 + 0.65, wc.z0 + 0.83, wc.z0 + 1.21) + f(wc.x0 + 0.9, wc.x0 + 1.7, wc.z0 + 0.05, wc.z0 + 0.5);
    s += f(k.x0 + 0.02, k.x0 + 0.66, (k.z0 + k.z1) / 2 - 1.48, (k.z0 + k.z1) / 2 + 1.48);
    // the radio shack's two workbenches in an L: the radio bench along the east wall, the electronics bench on the south
    const rd = R('radio'); s += f(rd.x1 - 0.7, rd.x1, rd.z0, rd.z1) + f(rd.x0, rd.x1 - 0.7, rd.z1 - 0.7, rd.z1);
    const st = R('storage'); s += f(st.x0 + 0.02, st.x0 + 0.52, st.z0 + 0.3, st.z1 - 0.3) + f(st.x0 + 0.6, st.x1 - 0.2, st.z0 + 0.02, st.z0 + 0.52) + f(st.x0 + 0.6, st.x1 - 0.2, st.z1 - 0.52, st.z1 - 0.02);
    // labels
    const label = (r, name, sub) => {
      const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, tall = (r.z1 - r.z0) > 3 * (r.x1 - r.x0);
      const tr = tall ? ` transform="rotate(-90 ${x(cx)} ${z(cz)})"` : '';
      return `<g${tr}><text x="${x(cx)}" y="${z(cz) - 3}" class="bp-t bp-tb" text-anchor="middle">${esc(name)}</text><text x="${x(cx)}" y="${z(cz) + 12}" class="bp-t bp-ts" text-anchor="middle">${esc(sub)}</text></g>`;
    };
    const dim = r => `${(r.x1 - r.x0).toFixed(1)} × ${(r.z1 - r.z0).toFixed(1)} m`;
    const at = (r, dz) => ({ x0: r.x0, x1: r.x1, z0: r.z0 + dz, z1: r.z0 + dz });
    s += label(at(th, 2.6), 'Home theater', dim(th)) + label(at(mr, 2.2), 'Music room', dim(mr)) + label({ x0: av.x0 + 1.2, x1: mx - 0.4, z0: av.z0 + 0.95, z1: av.z0 + 0.95 }, 'AV room', 'rack, projector') + label({ x0: wc.x0 + 0.5, x1: wc.x1, z0: wc.z0 + 1.45, z1: wc.z0 + 1.45 }, 'WC', dim(wc)) + label({ x0: k.x0 + 0.6, x1: k.x1, z0: k.z0 + 2.3, z1: k.z0 + 2.3 }, 'Kitchen', dim(k)) + label(R('pass'), 'Passage', '1 m wide') + label(R('storage'), 'Storage', dim(R('storage')));
    s += label(R('hallway'), 'Hallway, 2 m', `${(R('hallway').z1 - R('hallway').z0).toFixed(1)} m long`);
    // the outdoor AC units, outside the server room's north wall behind the hot side: its own, three to a row, and the comfort splits' six beside them
    const nu = bldgUnits(), cols = Math.min(3, nu), cx = L.RW / 2;
    for (let c = 0; c < cols; c++) { const ux = cx + (c - (cols - 1) / 2) * 1.1; s += f(ux - 0.5, ux + 0.5, Z0 - 0.42, Z0 - 0.06); }
    for (let c = 0; c < 3; c++) { const ux = COMFORT_X + (c - 1) * 1.0; s += f(ux - 0.45, ux + 0.45, Z0 - 0.42, Z0 - 0.06); }
    s += `<text x="${x(cx)}" y="${z(Z0 - 0.42) - 6}" class="bp-t bp-ts" text-anchor="middle">${nu} server room units, ${Math.ceil(nu / 3)} high</text>`;
    s += `<text x="${x(COMFORT_X)}" y="${z(Z0 - 0.42) - 6}" class="bp-t bp-ts" text-anchor="middle">6 comfort units, 2 high</text>`;
    s += label({ ...R('dc'), x0: 0 }, 'Datacenter', 'Room page') + label({ ...R('dc'), x1: 0 }, 'Rack bay', 'for more racks') + label(R('power'), 'Power', 'room') + label(R('office'), 'Office', dim(R('office'))) + label({ ...R('radio'), z1: R('radio').z0 + 1.6 }, 'Radio shack', dim(R('radio')));
    s += label(at(hall, 9.6), 'Hall', dim(hall));
  }
  // overall sizes and north
  const dy = z(Z1) + 22, dx = x(X0) - 22;
  s += `<line x1="${x(X0)}" y1="${dy}" x2="${x(X1)}" y2="${dy}" class="bp-dim"/><line x1="${x(X0)}" y1="${dy - 5}" x2="${x(X0)}" y2="${dy + 5}" class="bp-dim"/><line x1="${x(X1)}" y1="${dy - 5}" x2="${x(X1)}" y2="${dy + 5}" class="bp-dim"/>`;
  s += `<text x="${(x(X0) + x(X1)) / 2}" y="${dy + 16}" class="bp-t bp-ts" text-anchor="middle">${(X1 - X0).toFixed(2)} m</text>`;
  s += `<line x1="${dx}" y1="${z(Z0)}" x2="${dx}" y2="${z(Z1)}" class="bp-dim"/><line x1="${dx - 5}" y1="${z(Z0)}" x2="${dx + 5}" y2="${z(Z0)}" class="bp-dim"/><line x1="${dx - 5}" y1="${z(Z1)}" x2="${dx + 5}" y2="${z(Z1)}" class="bp-dim"/>`;
  s += `<text x="${dx - 8}" y="${(z(Z0) + z(Z1)) / 2}" class="bp-t bp-ts" text-anchor="middle" transform="rotate(-90 ${dx - 8} ${(z(Z0) + z(Z1)) / 2})">${(Z1 - Z0).toFixed(2)} m</text>`;
  s += `<g transform="translate(${W - 26} 22)"><path d="M0 -12 L6 6 L0 2 L-6 6 Z" class="bp-north"/><text x="0" y="20" class="bp-t bp-tb" text-anchor="middle">N</text></g>`;
  return s + '</svg>';
}

function initBldg() {
  const host = document.getElementById('bldg');
  if (!host) return;
  const L = bldgDefault(), rf = L.roof, R = id => L.room(id);
  const area = r => (r.x1 - r.x0) * (r.z1 - r.z0);
  const yearRoof = Math.round(rf.kwp * 1350);
  const what = {
    theater: 'A 5.4 m scope screen, 7.2.4 Atmos speakers and two subs, four black leather three-seaters two by two, the back two on a riser; layered LED lighting, and a light panel whose lights-off starts the projector. Room within a room',
    av: 'The projector behind a glass port into the theater, so its fans stay out of the room; the 32U AV rack with the receiver, amplifiers and a media PC',
    music: 'Silent upright piano; a studio desk on the outside wall with its screens, KRK monitors, an 88-key controller and rack bays, the office’s chair; acoustic panels. Isolated like the theater',
    wc: 'One wall-hung WC and a basin',
    pass: 'A 1 m passage behind a door from the hallway, between the WC and the kitchen, open to the storage room',
    kitchen: '3 m of units along the west wall with the appliances',
    storage: 'Steel shelving on three walls, and the stair down to the makerspace and on to the bunker; reached by its own passage, with a door at the hallway',
    hallway: 'Joins the theater, AV room, music room, WC, kitchen and the storage passage; three oak slat screens with gaps between them divide it from the hall south of the office',
    dc: 'The glass server room: the Room page’s room, widened 3 m to the west over the old courtyard into a rack bay for more racks. The first rack there holds a Dell M1000e blade chassis (the quote, not yet bought)',
    power: 'Main board, battery transfer switch, hybrid inverter and its battery, the roof inverter, the bypass. Its own door outside',
    office: 'The desk facing the far wall, as on the Room page; three cube bookshelves on the west wall, a sofa on the east wall by the door to the radio shack',
    radio: 'Two workbenches in an L in the south-east corner: the radios along the east wall, a small electronics bench on the south. A door to the power room',
    hall: '8 ft pool table near the office, the oak games table for D&D and board games by the hallway; a lounge sunk 40 cm, two steps down, with two mirrored corner sofas facing the 85" TV (Steam Machine, PS5), closed in by cube bookshelves; a home bar on the east wall; west of the lounge a sim racing rig with its PC and two arcade cabinets behind it. Windows to the south, the front door on the east',
  };
  host.innerHTML = `
    <h2>The building</h2>
    <p class="note">The work-and-play building in the field, separate from the house. The office and the datacenter are exactly as on the Room page; round them a 2 m hallway down the west side to the home theater, its AV room, the music room, the WC and the kitchen (with a storage room behind them), the hall to the south, a radio shack and a power room to the east. The glass server room reaches 3 m further west, over what was the courtyard, to take more racks. All the outdoor AC units, the server room’s and the comfort splits’, hang on the outside of its north wall, behind the hot side. One storey, 3 m ceilings, a flat roof covered in solar. To scale, north up; walk through it on the <a class="lnk" href="#room3d">3D view</a>.</p>
    <div class="cards">
      <div class="card"><div class="k">Floor area</div><div class="v">${Math.round(L.area)} m²</div><div class="s">Inside the outer walls. ${(L.xE - L.xW + 2 * BLDG_EXT).toFixed(1)} × ${(L.zS - L.BZ + 2 * BLDG_EXT).toFixed(1)} m outside</div></div>
      <div class="card"><div class="k">Roof solar</div><div class="v">${rf.total} kWp</div><div class="s">${rf.slots.length} panels: 30 × 450 W for the hybrid inverter (13.5 kWp) and ${rf.extra} × 620 W on their own 25 kW inverter (${rf.kwp} kWp, about ${yearRoof.toLocaleString('en-GB')} kWh a year)</div></div>
      <div class="card"><div class="k">Building, one-time</div><div class="v" id="bldg-total">${eur(BLDG_TOTALS.once)}</div><div class="s">Shell, fit-out, rooms and roof solar, from the <a class="lnk" href="#bldgbom">Building BoM</a>. The datacenter is on its own list</div></div>
    </div>
    <div class="diagram">${bldgPlanSVG(L)}</div>
    ${legendHTML([['Work: datacenter, power room, office, radio shack', '#0f6e56'], ['Play: hall, theater, music room', '#7a4fb0'], ['Service: hallway, AV room, WC, kitchen, storage', '#8a8f86'], ['Glass', '#4aa3c7'], ['Furniture, as in the 3D view', '#5f6459', true]])}
    <h2>Rooms</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Room</th><th class="num">Size</th><th class="num">Area</th><th>What is in it</th></tr></thead><tbody>
      ${L.rooms.map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="num">${(r.x1 - r.x0).toFixed(2)} × ${(r.z1 - r.z0).toFixed(2)} m</td><td class="num">${area(r).toFixed(1)} m²</td><td>${esc(what[r.id] || '')}</td></tr>`).join('')}
    </tbody></table></div>
    <h2>Below ground</h2>
    <ul class="note">
      <li><b>The makerspace</b>, the basement under the whole building, ${Math.round((L.xE - L.xW + 2 * BLDG_EXT) * (L.zS - L.BZ + 2 * BLDG_EXT))} m², 3 m high, down the stair in the storage room; the tunnels from the houses come in three steps above its floor, each with a door at both ends. They and the stair meet in a walled lobby, with two doors into the workshops. A ramp on the west side runs down to a 3.6 m roll-up hangar door, with a sliding gate at the top. A wood shop on the west: table saw, bandsaw, drill press, metal lathe, dust extraction, a timber rack and a workbench. Digital fabrication in the middle: a 3 × 2 m CNC router, a 100 W laser cutter, a print farm of 24 FDM printers and two resin printers. On the east: an electronics bench, a welding bay and the compressor. Tool walls, rolling tool chests, a sewing and vinyl table and material shelves.</li>
      <li>The tunnels from the three houses come in on its north and south sides; the way between them is kept clear.</li>
      <li><b>The bunker</b>, a floor further down under the west half, reached by a second flight under the first, going the same way: 40 cm of reinforced concrete, 2.6 m high. An airlock at the foot of the stair with the NBC air filtration, two 1,000 L water tanks and a 15 kWh battery; then a steel blast door into the room, with six bunks, a table for six, a kitchenette, three months of supplies and a radio desk.</li>
    </ul>
    <h2>Roof</h2>
    <p class="note">Every panel on the roof: east–west tents at 10°, 30 cm walkways between them, 1 m clear of the edge. Low tents keep the wind load down and need no holes in the roof; the panels sit on ballast. The 30 next to the power room are the hybrid inverter’s (P9 on the datacenter’s list); the rest are 620 W panels, the same as the field, on a 25 kW inverter in the power room (BR1–BR3 on the Building BoM). The Power page counts them with the field.</p>
    <div class="diagram">${bldgPlanSVG(L, rf)}</div>
    ${legendHTML([['Hybrid inverter, 30 × 450 W', '#0f6e56'], [`Roof array, ${rf.extra} × 620 W`, '#2f7fd0'], ['Ridge of each tent', '#5f6459', true]])}`;
}
VIEW_INITS.push(initBldg);
