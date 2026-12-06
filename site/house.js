// The house, three of them on the plot: a two-storey family house over a basement, with storage in the attic under
// a tiled roof. The plans per floor are drawn on the House page; the 3D view builds the house from the same plans.

// Each room: a name, a kind (its colour), and a rectangle [x0, y0, x1, y1] or a polygon, in metres.
// x runs east, y runs south from the north-west corner. Doors and windows: [x0, y0, x1, y1] along a wall;
// a door is hinged at (x0, y0) and can name its kind ('front', 'open') and the side its leaf opens to.
const HOUSE_W = 20, HOUSE_D = 10;
// three bands east to west: the west wing (x 0–6.6), the core with the stair (6.6–13.4), the east wing (13.4–20).
// The stair runs east–west; the flight to the basement runs under the flight up, the other way.
const HOUSE_STAIR = [7.8, 3.2, 12.4, 4.4];
const HOUSE_HALL = [[6.6, 3.2], [7.8, 3.2], [7.8, 4.4], [12.4, 4.4], [12.4, 3.2], [13.4, 3.2], [13.4, 5.6], [6.6, 5.6]];
const HOUSE_FLOORS = [
  { name: 'Basement', sub: 'Storage, laundry, boiler room, and a spare room', rooms: [
      { name: 'Storage', kind: 'service', rect: [0, 0, 6.6, 10] },
      { name: 'Storage 2', kind: 'service', rect: [6.6, 0, 13.4, 3.2] },
      { name: 'Hall', kind: 'hall', poly: HOUSE_HALL },
      { name: 'Stair', kind: 'stair', rect: HOUSE_STAIR, arrow: 'e', label: 'up' },
      { name: 'Spare room', note: 'gym, cellar…', kind: 'spare', rect: [6.6, 5.6, 13.4, 10] },
      { name: 'Boiler room', greek: 'λεβητοστάσιο', kind: 'service', rect: [13.4, 0, 20, 4.4] },
      { name: 'Laundry', kind: 'wet', rect: [13.4, 4.4, 20, 10] }],
    doors: [[6.6, 4.6, 6.6, 5.4], [12.5, 3.2, 13.3, 3.2], [9.6, 5.6, 10.6, 5.6], [13.4, 3.4, 13.4, 4.2], [13.4, 4.6, 13.4, 5.4]],
    windows: [[0, 2, 0, 4], [0, 6, 0, 8], [8, 0, 12, 0], [8, 10, 12, 10], [20, 1, 20, 3.4], [20, 6, 20, 8.6], [15, 10, 18.6, 10]] },
  { name: 'Ground floor', sub: 'An entry with coats and the guest WC, a hall round the stair, the living room on one side and the kitchen and dining room on the other', rooms: [
      { name: 'Living room', kind: 'living', rect: [0, 0, 6.6, 10] },
      { name: 'Guest room', kind: 'spare', rect: [6.6, 0, 10.6, 3.2] },
      { name: 'Pantry', kind: 'service', rect: [10.6, 0, 13.4, 3.2] },
      { name: 'Hall', kind: 'hall', poly: [[6.6, 3.2], [7.8, 3.2], [7.8, 4.4], [12.4, 4.4], [12.4, 3.2], [13.4, 3.2], [13.4, 7], [6.6, 7]] },
      { name: 'Stair', kind: 'stair', rect: HOUSE_STAIR, arrow: 'e', label: 'up · down below' },
      { name: 'Coats', kind: 'service', rect: [6.6, 7, 8.4, 10] },
      { name: 'Entry', kind: 'hall', rect: [8.4, 7, 11.6, 10] },
      { name: 'WC', kind: 'wet', rect: [11.6, 7, 13.4, 10] },
      { name: 'Kitchen and dining', kind: 'living', rect: [13.4, 0, 20, 10], nolabel: true }],
    // the kitchen and the dining room share one room: the zones are named, with the counters, the island and the table
    zones: [[16.8, 4.3, 'Kitchen'], [16.8, 8.7, 'Dining']],
    furn: [[1, 7, 5.6, 7.9, 'sofa'], [1, 3.4, 1.9, 7, 'sofa'], [14.4, 0, 19.4, 0.65, 'counter'], [19.35, 0, 20, 3, 'counter'], [15.2, 2.1, 18.4, 3, 'counter'], [15.2, 6.2, 18.8, 7.4, 'table']],
    // wide openings without doors from the hall into the living room and the dining room, and from the entry into the hall
    doors: [[9.5, 10, 10.5, 10, 'front'], [6.6, 4.6, 6.6, 7.2, 'open'], [13.4, 4.6, 13.4, 7.2, 'open'], [8.8, 7, 11.2, 7, 'open'],
      [8.4, 9, 8.4, 9.8], [11.6, 9, 11.6, 9.8], [6.8, 3.2, 7.6, 3.2], [13.4, 1, 13.4, 1.8]],
    windows: [[0, 2, 0, 4], [0, 6, 0, 8], [1, 0, 5.6, 0], [1, 10, 5.6, 10], [7.6, 0, 9.6, 0], [14.6, 0, 18.6, 0], [20, 5.4, 20, 9], [14, 10, 19, 10]] },
  { name: 'First floor', sub: '4 bedrooms; the main one with its en-suite and a walk-in closet, both off the bedroom; family bathroom', rooms: [
      { name: 'Bedroom 2', kind: 'bed', rect: [0, 0, 6.6, 4.4] },
      { name: 'Main bedroom', kind: 'bed', poly: [[2.4, 4.4], [6.6, 4.4], [6.6, 10], [0, 10], [0, 7], [2.4, 7]] },
      { name: 'Walk-in', kind: 'service', rect: [0, 4.4, 2.4, 7] },
      { name: 'Bathroom', kind: 'wet', rect: [6.6, 0, 10, 3.2] },
      { name: 'Linen', kind: 'service', rect: [10, 0, 13.4, 3.2] },
      { name: 'Hall', kind: 'hall', poly: [[6.6, 3.2], [7.8, 3.2], [7.8, 4.4], [12.4, 4.4], [12.4, 3.2], [13.4, 3.2], [13.4, 6.4], [12.6, 6.4], [12.6, 5.6], [6.6, 5.6]] },
      { name: 'Stair', kind: 'stair', rect: HOUSE_STAIR, arrow: 'w', label: 'down' },
      { name: 'En-suite', kind: 'wet', rect: [6.6, 5.6, 9, 10] },
      { name: 'Study', kind: 'spare', poly: [[9, 5.6], [12.6, 5.6], [12.6, 6.4], [13.4, 6.4], [13.4, 10], [9, 10]] },
      { name: 'Bedroom 3', kind: 'bed', rect: [13.4, 0, 20, 5] },
      { name: 'Bedroom 4', kind: 'bed', rect: [13.4, 5, 20, 10] }],
    marks: [[11.2, 4.65, 12.4, 5.35, 'attic hatch', 'in']],
    doors: [[6.6, 4.2, 6.6, 3.4, '', 'w'], [6.6, 4.6, 6.6, 5.4, '', 'w'], [6.8, 3.2, 7.6, 3.2], [12.5, 3.2, 13.3, 3.2], [6.6, 8.6, 6.6, 9.4], [2.4, 5.2, 2.4, 6], [10, 5.6, 10.8, 5.6], [13.4, 3.4, 13.4, 4.2], [13.4, 5.6, 13.4, 6.4]],
    windows: [[0, 1, 0, 3.4], [1, 0, 5.6, 0], [0, 7.6, 0, 9.4], [1, 10, 5.6, 10], [7.6, 0, 9, 0], [10.8, 0, 12.6, 0], [7.2, 10, 8.4, 10], [9.8, 10, 12.6, 10], [14.4, 0, 19, 0], [20, 1, 20, 3.4], [20, 6, 20, 8.8], [14.4, 10, 19, 10]] },
  { name: 'Attic', sub: 'Storage under the tiled roof: a 30° pitch, gables east and west, the ridge 2.9 m over the floor', rooms: [
      { name: 'Attic storage', kind: 'service', rect: [0, 0, 20, 10], nolabel: true }],
    zones: [[5, 4.2, 'Attic storage'], [15, 4.2, 'Attic storage']],
    // the headroom: over 1.5 m in the band 2.6 m in from each eave; the ridge along the middle
    marks: [[0.3, 2.6, 19.7, 7.4, 'over 1.5 m high: 93 m²'], [11.2, 4.65, 12.4, 5.35, 'hatch', 'in']],
    ridge: true, doors: [],
    windows: [[0, 4, 0, 6], [20, 4, 20, 6]] },
];

// where a point of the plans is on the plot, for a house of BLDG_SITE.houses ([centre x, centre z, width, depth]):
// 20 × 10 m stands as drawn, facing south; 10 × 20 m is turned a quarter so its front faces west
function houseWorld([hx, hz, w, d], px, py) {
  const lx = px - HOUSE_W / 2, lz = py - HOUSE_D / 2;
  return w >= d ? [hx + lx, hz + lz] : [hx - lz, hz + lx];
}
// a plan rectangle [x0, y0, x1, y1] on the plot, as [x0, z0, x1, z1]
function houseRect(h, [x0, y0, x1, y1]) { const [ax, az] = houseWorld(h, x0, y0), [bx, bz] = houseWorld(h, x1, y1); return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)]; }
const HOUSE_FILL = { living: '#c98a2e', bed: '#2f7fd0', wet: '#1aa39a', service: '#8a8f86', hall: 'var(--panel)', stair: '#8a8f86', spare: '#7a4fb0' };
const housePts = r => r.poly || [[r.rect[0], r.rect[1]], [r.rect[2], r.rect[1]], [r.rect[2], r.rect[3]], [r.rect[0], r.rect[3]]];
const houseArea = r => r.area || Math.abs(housePts(r).reduce((a, [x, y], i, p) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0)) / 2;
// where a room's name goes: the centre of the largest rectangle that fits in it, on the grid of its corners
function houseLabelAt(r) {
  if (r.rect) return [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
  const p = housePts(r), xs = [...new Set(p.map(q => q[0]))].sort((a, b) => a - b), ys = [...new Set(p.map(q => q[1]))].sort((a, b) => a - b);
  const inside = (x, y) => p.reduce((c, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return (ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !c : c; }, false);
  let best = null;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) for (let k = 0; k < ys.length; k++) for (let l = k + 1; l < ys.length; l++) {
    let ok = true;
    for (let x = xs[i] + 0.05; x < xs[j] && ok; x += 0.2) for (let y = ys[k] + 0.05; y < ys[l]; y += 0.2) if (!inside(x, y)) { ok = false; break; }
    const a = (xs[j] - xs[i]) * (ys[l] - ys[k]);
    if (ok && (!best || a > best[2])) best = [(xs[i] + xs[j]) / 2, (ys[k] + ys[l]) / 2, a];
  }
  return best;
}
function houseSVG(f) {
  const W = HOUSE_W, D = HOUSE_D, S = 44, M = 34, X = x => M + x * S, Y = y => M + y * S;
  const ink = 'var(--ink)', mute = 'var(--mute)';
  let s = `<svg viewBox="0 0 ${W * S + 2 * M} ${D * S + 2 * M}" role="img" aria-label="${f.name} plan" style="width:100%;height:auto;display:block;max-width:${W * S + 2 * M}px">`;
  for (const r of f.rooms) s += `<polygon points="${housePts(r).map(([x, y]) => X(x) + ',' + Y(y)).join(' ')}" fill="${HOUSE_FILL[r.kind]}" fill-opacity="${r.kind === 'hall' ? 1 : 0.16}" stroke="${ink}" stroke-width="${r.open ? 1 : 2.5}"/>`;
  for (const r of f.rooms) if (r.arrow) { // treads, and an arrow the way you go from this floor
    const [x0, y0, x1, y1] = r.rect, cy = Y((y0 + y1) / 2), a = r.arrow === 'e' ? [X(x0 + 0.4), X(x1 - 0.4)] : [X(x1 - 0.4), X(x0 + 0.4)];
    for (let x = x0 + 0.27; x < x1; x += 0.27) s += `<line x1="${X(x)}" y1="${Y(y0)}" x2="${X(x)}" y2="${Y(y1)}" stroke="${mute}" stroke-width=".8"/>`;
    s += `<line x1="${a[0]}" y1="${cy}" x2="${a[1]}" y2="${cy}" stroke="${ink}" stroke-width="1.5" marker-end="url(#hp-ar)"/>`;
  }
  for (const [x0, y0, x1, y1] of f.furn || []) s += `<rect x="${X(x0)}" y="${Y(y0)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" rx="3" fill="none" stroke="${mute}" stroke-width="1"/>`;
  for (const [x, y, t] of f.zones || []) s += `<text x="${X(x)}" y="${Y(y)}" text-anchor="middle" font-size="13" font-weight="700" fill="${ink}">${t}</text>`;
  for (const [x0, y0, x1, y1, t, inside] of f.marks || []) s += `<rect x="${X(x0)}" y="${Y(y0)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="5 4"/><text x="${X((x0 + x1) / 2)}" y="${inside ? Y((y0 + y1) / 2) + 3 : Y(y1) + 13}" text-anchor="middle" font-size="${inside ? 8 : 10}" fill="${mute}">${t}</text>`;
  if (f.ridge) s += `<line x1="${X(0)}" y1="${Y(D / 2)}" x2="${X(W)}" y2="${Y(D / 2)}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="12 4 2 4"/><text x="${X(1)}" y="${Y(D / 2) - 6}" font-size="10" fill="${mute}">ridge</text>`;
  s += `<rect x="${X(0)}" y="${Y(0)}" width="${W * S}" height="${D * S}" fill="none" stroke="${ink}" stroke-width="7"/>`;
  for (const [x0, y0, x1, y1] of f.windows) s += `<line x1="${X(x0)}" y1="${Y(y0)}" x2="${X(x1)}" y2="${Y(y1)}" stroke="var(--panel)" stroke-width="5"/><line x1="${X(x0)}" y1="${Y(y0)}" x2="${X(x1)}" y2="${Y(y1)}" stroke="#4aa3c7" stroke-width="2"/>`;
  for (const [x0, y0, x1, y1, kind, side] of f.doors) { // the opening, and the leaf swung open as a quarter circle
    const w = Math.hypot(x1 - x0, y1 - y0) * S, outer = kind === 'front', hx = X(x0), hy = Y(y0);
    s += `<line x1="${X(x0)}" y1="${Y(y0)}" x2="${X(x1)}" y2="${Y(y1)}" stroke="var(--panel)" stroke-width="${outer ? 8 : 4}"/>`;
    if (kind === 'open') continue; // an opening with no door
    // hinged at the first point; the leaf opens to `side` (default: east, south, or north for the front door)
    const [nx, ny] = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[side || (x0 === x1 ? 'e' : outer ? 'n' : 's')];
    const ox = hx + nx * w, oy = hy + ny * w, cx = X(x1), cy = Y(y1), sweep = nx * (cy - hy) - ny * (cx - hx) > 0 ? 1 : 0;
    s += `<path d="M${hx} ${hy} L${ox} ${oy} A${w} ${w} 0 0 ${sweep} ${cx} ${cy}" fill="none" stroke="${mute}" stroke-width="1"/>`;
  }
  for (const r of f.rooms) {
    if (r.nolabel) continue;
    const [cx, cy] = houseLabelAt(r), small = houseArea(r) < 6, sub = r.greek || r.note;
    s += `<text x="${X(cx)}" y="${Y(cy) - (small ? 2 : 4)}" text-anchor="middle" font-size="${small ? 10 : 13}" font-weight="700" fill="${ink}">${r.arrow ? r.label : r.name}</text>`;
    if (sub) s += `<text x="${X(cx)}" y="${Y(cy) + 11}" text-anchor="middle" font-size="11" fill="${mute}">${sub}</text>`;
    if (!r.arrow) s += `<text x="${X(cx)}" y="${Y(cy) + (sub ? 25 : small ? 10 : 12)}" text-anchor="middle" font-size="${small ? 9 : 11}" fill="${mute}">${houseArea(r).toFixed(1)} m²</text>`;
  }
  // north and a 2 m scale bar
  s += `<g transform="translate(${X(W) + 16},${Y(0) + 14})"><path d="M0 -14 L6 4 L0 0 L-6 4 Z" fill="${ink}"/><text y="18" text-anchor="middle" font-size="11" fill="${ink}">N</text></g>`;
  s += `<g transform="translate(${X(0)},${Y(D) + 14})"><rect width="${S}" height="5" fill="${ink}"/><rect x="${S}" width="${S}" height="5" fill="none" stroke="${ink}"/><text x="0" y="17" font-size="10" fill="${mute}">0</text><text x="${2 * S}" y="17" font-size="10" text-anchor="middle" fill="${mute}">2 m</text></g>`;
  s += `<text x="${X(W)}" y="${Y(D) + 26}" font-size="11" text-anchor="end" fill="${mute}">${W} × ${D} m</text>`;
  return s + `<defs><marker id="hp-ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${ink}"/></marker></defs></svg>`;
}

function initHouse() {
  const host = document.getElementById('house');
  if (!host) return;
  const F = HOUSE_FLOORS, rooms = F.flatMap(f => f.rooms), count = re => rooms.filter(r => re.test(r.name)).length;
  host.innerHTML = `
    <h2>The house</h2>
    <p class="note">The family house, three of them on the plot (the <a class="lnk" href="#room3d">3D view</a> shows them). Two storeys over a basement, with storage in the attic under a tiled roof. Every floor is ${HOUSE_W} × ${HOUSE_D} m, and the stair stays in the same place on all three; the attic is reached by a folding ladder. North is up on the plans; the front door is on the south side.</p>
    <div class="cards">
      <div class="card"><div class="k">Living space</div><div class="v">${2 * HOUSE_W * HOUSE_D} m²</div><div class="s">Ground and first floor, ${HOUSE_W * HOUSE_D} m² each, to the wall centre lines. Plus a ${HOUSE_W * HOUSE_D} m² basement and the attic</div></div>
      <div class="card"><div class="k">Bedrooms</div><div class="v">${count(/bedroom/i)}</div><div class="s">All upstairs; the main one with its en-suite and a walk-in closet. A guest room downstairs</div></div>
      <div class="card"><div class="k">WCs</div><div class="v">3</div><div class="s">A guest WC by the front door, the en-suite and the family bathroom</div></div>
    </div>
    ${F.map(f => `
    <h2>${esc(f.name)}</h2>
    <p class="note">${esc(f.sub)}</p>
    <div class="diagram">${houseSVG(f)}</div>
    <div class="scroll"><table class="stack"><thead><tr><th>Room</th><th class="num">Area</th></tr></thead><tbody>
      ${f.rooms.filter(r => !r.arrow).map(r => `<tr><td><b>${esc(r.name)}</b>${r.greek ? ` (${esc(r.greek)})` : ''}</td><td class="num">${houseArea(r).toFixed(1)} m²</td></tr>`).join('')}
    </tbody></table></div>`).join('')}
    <h2>Notes</h2>
    <ul class="note">
      <li>Areas are to the wall centre lines, not net floor areas.</li>
      <li>The ground floor: the front door opens into an entry with a coat cupboard and the guest WC. The entry opens into a hall round the stair, and the hall opens wide, with no doors, into the living room on the west and the kitchen and dining room on the east.</li>
      <li>One stair core in the middle. The flight up runs east; the flight down to the basement starts at its east end and runs under it, west.</li>
      <li>The boiler room has two outside walls for the flue and air. Basement windows are high windows on light wells.</li>
      <li>The roof: tiles on a 30° pitch, gables east and west, the ridge running east–west, 2.9 m over the attic floor. About 93 m² of the attic is over 1.5 m high.</li>
      <li>Not asked for, filling the space: the guest room, the study and the basement’s spare room (a gym or a cellar).</li>
    </ul>`;
}
VIEW_INITS.push(initHouse);
