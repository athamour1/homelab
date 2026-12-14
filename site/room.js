// Room page: the glass-walled server room to scale. A top view with draggable racks, doors and ducted units,
// a side section of the air loop, and checks that follow every change. All sizes are in centimetres.
// The units hang above the hot side: they take air from it and blow cold air through the partition into the
// cold side. A ducted unit blows through its short side: return at the back, supply at the front.
// Each unit owns one lane across the room, so its supply duct, return grille and refrigerant line never cross another.

const ROOM_RACKS = [[120, 'Rack 6'], [120, 'Rack 5'], [120, 'Rack 4'], [100, 'Rack 1'], [120, 'Rack 2'], [100, 'Rack 3']]; // depth, label; 80 cm wide, fronts flush; rack 4 (the blade chassis) stands in the rack bay, left of rack 1
const ROOM_FIELDS = [
  ['W', 'Room width (m)', 0.01, 3, 12, 0.1],
  ['hot', 'Hot side depth (m)', 0.01, 0.6, 3, 0.1],
  ['cold', 'Cold side depth (m)', 0.01, 0.9, 4, 0.1],
  ['ceil', 'Ceiling height (m)', 0.01, 2.4, 5, 0.05],
  ['fc', 'False ceiling height (m)', 0.01, 2.1, 4, 0.05],
  ['n', 'Ducted units', 1, 1, 10, 1],
  ['kw', 'Cooling per unit (kW)', 1, 3, 30, 0.1],
  ['flow', 'Airflow per unit (m³/h)', 1, 300, 6000, 50],
  ['uw', 'Unit width (cm)', 1, 60, 250, 5],
  ['ud', 'Unit depth, the way the air goes (cm)', 1, 40, 200, 5],
  ['uh', 'Unit height (cm)', 1, 15, 60, 1],
  ['dT', 'Server air warms by (K)', 1, 6, 25, 1],
];
let roomS = null;
let roomDrag = null;

const roomKey = () => 'homelab-room-v4' + (AI_ON ? '' : '-noai');
const roomPeak = () => ai(60, 31) * 1.08; // peak IT load from the Power page, racks 4 to 6 included (about 19 kW), plus UPS and inverter losses
const roomUnit = p => (p.rot === 'turned' ? [p.ud, p.uw] : [p.uw, p.ud]); // footprint in plan: [x, y]
const roomP = p => p.hot + 120; // the partition: rack fronts and the drywall
const roomD = p => roomP(p) + p.cold; // the glass wall

function roomDefaults() {
  const p = {
    W: ai(560, 500), hot: 120, cold: 160, ceil: 300, fc: 255,
    n: ai(9, 6), kw: ai(13.4, 12.1), flow: ai(2040, 2040),
    uw: 140, ud: 80, uh: 25, dT: 14, rot: ai('turned', 'across'), outdoor: 'each',
  };
  return { p, rackX: 80, hotDoorX: 360, glassDoorX: 40, units: roomLanes(p) };
}

function roomLanes(p) {
  const [w] = roomUnit(p);
  return Array.from({ length: p.n }, (_, i) => ({ x: Math.round(-300 + (p.W + 300) * (i + 0.5) / p.n - w / 2), y: 10 }));
}

function roomLoad() {
  const d = roomDefaults();
  try {
    const s = JSON.parse(localStorage.getItem(roomKey()) || 'null');
    if (s && s.p && Array.isArray(s.units)) {
      const p = Object.assign({}, d.p, s.p);
      return roomFix({ p, rackX: s.rackX ?? d.rackX, hotDoorX: s.hotDoorX ?? d.hotDoorX, glassDoorX: s.glassDoorX ?? d.glassDoorX, units: s.units });
    }
  } catch (e) { /* defaults */ }
  return roomFix(d);
}

function roomSave() {
  try { localStorage.setItem(roomKey(), JSON.stringify(roomS)); } catch (e) { /* not kept */ }
}

const rmClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rmOver = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

// Keep everything inside the room after a change: racks, doors clear of the racks, units in the hot void, no unit overlaps.
function roomFix(s) {
  const p = s.p, P = roomP(p), [w, d] = roomUnit(p);
  s.rackX = rmClamp(Math.round(s.rackX), 0, Math.max(0, p.W - 240));
  s.glassDoorX = rmClamp(Math.round(s.glassDoorX), 0, Math.max(0, p.W - 90));
  s.hotDoorX = roomDoorSpot(s, s.hotDoorX);
  if (s.units.length !== p.n) s.units = roomLanes(p);
  s.units.forEach(u => {
    u.x = rmClamp(Math.round(u.x), -300, Math.max(-300, p.W - w));
    u.y = rmClamp(Math.round(u.y), 0, Math.max(0, P - d));
  });
  if (s.units.some((u, k) => roomUnitHits(s, k, u.x))) s.units = roomLanes(p).map(u => ({ x: rmClamp(u.x, -300, Math.max(-300, p.W - w)), y: Math.min(10, Math.max(0, P - d)) }));
  return s;
}

function roomDoorSpot(s, want) {
  const W = s.p.W, r0 = s.rackX - 250, r1 = s.rackX + 250;
  let x = rmClamp(Math.round(want), 0, Math.max(0, W - 90));
  if (rmOver(x, x + 90, r0, r1)) {
    const right = r1 <= W - 90 ? r1 : null, left = r0 - 90 >= 0 ? r0 - 90 : null;
    const cands = [right, left].filter(v => v !== null);
    if (cands.length) x = cands.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
  }
  return x;
}

function roomUnitHits(s, k, x) { // one lane per unit: no two units share any part of the width
  const [w] = roomUnit(s.p);
  return s.units.some((b, j) => j !== k && x < b.x + w + 10 && b.x < x + w + 10);
}

// ---------- figures ----------
function roomNumbers(s) {
  const p = s.p, peak = roomPeak(), sens = 0.75 * 0.88; // sensible share of a comfort unit, then a 40 °C day
  const need = peak * 1000 / (1.2 * 1005 * p.dT) * 3600;
  const spare = Math.max(0, p.n - 1);
  return {
    peak, need, sens,
    nameplate: p.n * p.kw, usable: spare * p.kw * sens, usableAll: p.n * p.kw * sens,
    air: spare * p.flow, airAll: p.n * p.flow,
    btu: kw => Math.round(kw * 3412 / 1000) * 1000,
  };
}

function roomGrille(s, u) { // top edge of the 30 cm return grille under the unit's back end
  return u.y + 8;
}

function roomHatch(s, u) { // share of the unit's length over the hot side, where a ceiling hatch can reach it
  const [, d] = roomUnit(s.p);
  return rmClamp((Math.min(u.y + d, s.p.hot) - u.y) / d, 0, 1);
}

// ---------- top view ----------
function roomPlan(s) {
  const p = s.p, P = roomP(p), D = roomD(p), [uw, ud] = roomUnit(p);
  const M = { l: 405, r: 75, t: 150, b: 560 };
  const vb = [-M.l, -M.t, p.W + M.l + M.r, D + M.t + M.b];
  const lanes = s.units.map(u => u.x + uw / 2);
  let o = `<svg viewBox="${vb.join(' ')}" class="roomsvg" role="img" aria-label="Server room seen from above, to scale: hot side, racks and cold side, the ducted units over the hot side, their supply ducts into the cold side, the return grilles and the outdoor units">`;
  o += `<defs><pattern id="rm-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" class="rm-gridline"/></pattern></defs>`;
  // outside and floor zones
  o += `<rect x="${-M.l}" y="${-M.t}" width="${vb[2]}" height="${M.t}" class="rm-outside"/>`;
  o += `<rect x="-300" y="0" width="${p.W + 300}" height="${p.hot}" class="rm-hot"/>`;
  o += `<rect x="-300" y="${p.hot}" width="${p.W + 300}" height="120" class="rm-hot2"/>`;
  o += `<rect x="-300" y="${P}" width="${p.W + 300}" height="${p.cold}" class="rm-cold"/>`;
  o += `<rect x="-300" y="0" width="${p.W + 300}" height="${D}" fill="url(#rm-grid)"/>`;
  // walls
  o += `<path d="M-300 ${D}V0H${p.W}V${D}" class="rm-wall"/><line x1="-300" y1="${D}" x2="0" y2="${D}" class="rm-dry"/>`;
  const gd = s.glassDoorX;
  o += `<line x1="0" y1="${D}" x2="${gd}" y2="${D}" class="rm-glass"/><line x1="${gd + 90}" y1="${D}" x2="${p.W}" y2="${D}" class="rm-glass"/>`;
  o += `<g class="rm-drag" data-drag="glass"><title>Sliding glass door. Drag it along the glass wall</title><rect x="${gd}" y="${D - 6}" width="90" height="12" class="rm-hit"/>` +
       `<line x1="${gd}" y1="${D + 3}" x2="${gd + 90}" y2="${D + 3}" class="rm-slide"/><line x1="${gd + 45}" y1="${D - 3}" x2="${gd + 90}" y2="${D - 3}" class="rm-glass"/></g>`;
  // partition with the hot-side door
  const cuts = [[s.rackX - 240, s.rackX + 240], [s.hotDoorX, s.hotDoorX + 90]].sort((a, b) => a[0] - b[0]);
  let x0 = -300;
  cuts.forEach(([a, b]) => { if (a > x0) o += `<line x1="${x0}" y1="${P}" x2="${a}" y2="${P}" class="rm-dry"/>`; x0 = Math.max(x0, b); });
  if (x0 < p.W) o += `<line x1="${x0}" y1="${P}" x2="${p.W}" y2="${P}" class="rm-dry"/>`;
  const hx = s.hotDoorX;
  o += `<g class="rm-drag" data-drag="door"><title>Door to the hot side. Drag it along the partition</title><path d="M${hx} ${P}V${P - 90}M${hx + 90} ${P}A90 90 0 0 0 ${hx} ${P - 90}" class="rm-door"/>` +
       `<rect x="${hx}" y="${P - 90}" width="90" height="90" class="rm-hit"/></g>`;
  // racks
  o += `<g class="rm-drag" data-drag="racks"><title>The six racks, racks 5 and 6 in the rack bay. Drag the row left or right</title>`;
  ROOM_RACKS.forEach(([dep, label], i) => {
    const x = s.rackX - 240 + i * 80;
    o += `<rect x="${x}" y="${P - dep}" width="80" height="${dep}" class="rm-rack"/>` +
         `<line x1="${x + 4}" y1="${P - 4}" x2="${x + 76}" y2="${P - 4}" class="rm-rackfront"/>` +
         `<text x="${x + 40}" y="${P - dep / 2 + 3}" class="rm-t rm-tw" text-anchor="middle">${label}</text>`;
  });
  o += `</g>`;
  // return grilles, supply ducts, diffusers
  s.units.forEach((u, i) => {
    const cx = lanes[i];
    o += `<line x1="${cx}" y1="${u.y + ud}" x2="${cx}" y2="${P + 55}" class="rm-sup"/>`;
    o += `<rect x="${cx - 25}" y="${P + 30}" width="50" height="50" class="rm-diff"/><path d="M${cx - 25} ${P + 30}l50 50M${cx + 25} ${P + 30}l-50 50" class="rm-diffx"/>`;
  });
  // refrigerant and drain lines, outdoor units
  if (p.outdoor === 'vrf') {
    const ox = [p.W / 3, 2 * p.W / 3];
    const all = lanes.concat(ox), hx0 = Math.min(...all), hx1 = Math.max(...all);
    s.units.forEach((u, i) => { o += `<line x1="${lanes[i]}" y1="${u.y}" x2="${lanes[i]}" y2="-40" class="rm-ref"/>`; });
    o += `<line x1="${hx0}" y1="-40" x2="${hx1}" y2="-40" class="rm-ref"/>`;
    ox.forEach((x, i) => {
      o += `<line x1="${x}" y1="-40" x2="${x}" y2="-75" class="rm-ref"/><rect x="${x - 50}" y="-125" width="100" height="50" class="rm-ou"/>` +
           `<text x="${x}" y="-96" class="rm-t" text-anchor="middle">VRF outdoor ${i + 1}</text>`;
    });
  } else {
    s.units.forEach((u, i) => {
      o += `<line x1="${lanes[i]}" y1="${u.y}" x2="${lanes[i]}" y2="-75" class="rm-ref"/><rect x="${lanes[i] - 30}" y="-120" width="60" height="45" class="rm-ou"/>` +
           `<text x="${lanes[i]}" y="-94" class="rm-t" text-anchor="middle">Out ${i + 1}</text>`;
    });
  }
  // units, above everything on the floor
  s.units.forEach((u, i) => {
    const bad = roomHatch(s, u) < 0.6;
    o += `<g class="rm-drag" data-drag="u${i}"><title>Unit ${i + 1}: ${p.kw} kW, ${p.flow} m³/h. ${Math.round(roomHatch(s, u) * 100)}% of it over the hot side</title>` +
         `<rect x="${u.x}" y="${u.y}" width="${uw}" height="${ud}" class="rm-unit${bad ? ' bad' : ''}"/>` +
         `<text x="${u.x + uw / 2}" y="${u.y + 50}" class="rm-t rm-tb" text-anchor="middle">Unit ${i + 1}</text>` +
         `<text x="${u.x + uw / 2}" y="${u.y + 62}" class="rm-t" text-anchor="middle">${p.kw} kW</text>`;
    const cx = lanes[i], gy = roomGrille(s, u);
    o += `<rect x="${cx - 25}" y="${gy}" width="50" height="30" class="rm-ret"/>` +
         [8, 15, 22].map(dy => `<line x1="${cx - 21}" y1="${gy + dy}" x2="${cx + 21}" y2="${gy + dy}" class="rm-retx"/>`).join('') + '</g>';
  });
  o += `<text x="-230" y="${p.hot + 63}" class="rm-t rm-tb" text-anchor="middle">Rack bay</text><text x="-230" y="${p.hot + 76}" class="rm-t" text-anchor="middle">3 m, racks 5 and 6 stand here</text>`;
  // zone names in the left margin, sizes in the right margin
  const zl = (y, t, t2) => `<text x="-310" y="${y - 3}" class="rm-t rm-tb" text-anchor="end">${t}</text><text x="-310" y="${y + 9}" class="rm-t" text-anchor="end">${t2}</text>`;
  o += zl(p.hot / 2, 'Hot side', `${22 + p.dT}–${25 + p.dT} °C`) + zl(p.hot + 60, 'Racks 6, 5, 4, 1–3', 'fronts flush') + zl(P + p.cold / 2, 'Cold side', '22–25 °C');
  o += zl(-95, 'Outside', p.outdoor === 'vrf' ? 'roof or balcony' : `${p.n} outdoor units`);
  const dim = (y0, y1) => `<line x1="${p.W + 20}" y1="${y0}" x2="${p.W + 20}" y2="${y1}" class="rm-dim"/><line x1="${p.W + 14}" y1="${y0}" x2="${p.W + 26}" y2="${y0}" class="rm-dim"/><line x1="${p.W + 14}" y1="${y1}" x2="${p.W + 26}" y2="${y1}" class="rm-dim"/>` +
    `<text x="${p.W + 30}" y="${(y0 + y1) / 2 + 3}" class="rm-t">${((y1 - y0) / 100).toFixed(2)} m</text>`;
  o += dim(0, p.hot) + dim(p.hot, P) + dim(P, D);
  o += `<line x1="0" y1="-140" x2="${p.W}" y2="-140" class="rm-dim"/><line x1="0" y1="-146" x2="0" y2="-134" class="rm-dim"/><line x1="${p.W}" y1="-146" x2="${p.W}" y2="-134" class="rm-dim"/>` +
       `<rect x="${p.W / 2 - 40}" y="-148" width="80" height="14" class="rm-bg"/><text x="${p.W / 2}" y="-137" class="rm-t" text-anchor="middle">${(p.W / 100).toFixed(2)} m</text>`;
  // below the glass: door, desk, scale
  o += `<text x="${gd + 45}" y="${D + 20}" class="rm-t" text-anchor="middle">Sliding glass door</text>`;
  o += `<text x="${Math.min(p.W - 5, Math.max(gd + 175, p.W - 5))}" y="${D + 20}" class="rm-t" text-anchor="end">Glass wall, aluminium frames</text>`;
  o += `<line x1="-300" y1="${D + 500}" x2="${p.W + 300}" y2="${D + 500}" class="rm-dim"/><text x="${p.W / 2}" y="${D + 516}" class="rm-t" text-anchor="middle">Far wall, 5 m from the glass</text>`;
  o += `<circle cx="${p.W / 2}" cy="${D + 386}" r="28" class="rm-desk"/><text x="${p.W / 2}" y="${D + 390}" class="rm-t" text-anchor="middle">Chair</text>`;
  o += `<rect x="${p.W / 2 - 100}" y="${D + 420}" width="200" height="80" rx="4" class="rm-desk"/><text x="${p.W / 2}" y="${D + 456}" class="rm-t" text-anchor="middle">Your desk, 2 × 0.8 m, against the wall</text><text x="${p.W / 2}" y="${D + 470}" class="rm-t" text-anchor="middle">the server room at your back</text>`;
  o += `<line x1="0" y1="${D + 548}" x2="100" y2="${D + 548}" class="rm-scale"/><text x="50" y="${D + 541}" class="rm-t" text-anchor="middle">1 m</text>`;
  return o + '</svg>';
}

// ---------- side section through rack 2 ----------
function roomSection(s) {
  const p = s.p, P = roomP(p), D = roomD(p), [uw, ud] = roomUnit(p);
  const r2 = s.rackX + 120;
  const lanes = s.units.map(u => u.x + uw / 2);
  const k = lanes.reduce((b, x, i) => (Math.abs(x - r2) < Math.abs(lanes[b] - r2) ? i : b), 0);
  const u = s.units[k];
  const top = p.ceil + 40, Z = z => top - z;
  const S = y => D - y; // distance from the glass
  const vb = [-110, 0, D + 220, p.ceil + 70];
  const fc = p.fc, uz0 = fc + 5, uz1 = fc + 5 + p.uh, zc = (uz0 + uz1) / 2;
  const sf = S(u.y + ud), sb = S(u.y), sd = S(P + 55), sr = S(roomGrille(s, u) + 15);
  const cold = p.cold;
  let o = `<svg viewBox="${vb.join(' ')}" class="roomsvg" role="img" aria-label="Side section through rack 2: cold air from the ceiling diffuser into the rack fronts, hot air from the rack backs up into the return grille and the ducted unit, refrigerant lines to the outdoor unit">`;
  o += `<defs><marker id="rm-ah-c" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="rm-ahc"/></marker>` +
       `<marker id="rm-ah-h" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="rm-ahh"/></marker></defs>`;
  // zones
  o += `<rect x="0" y="${Z(fc)}" width="${cold}" height="${fc}" class="rm-cold"/>`;
  o += `<rect x="${cold}" y="${Z(p.ceil)}" width="${D - cold}" height="${p.ceil}" class="rm-hot2"/>`;
  o += `<rect x="${cold + 120}" y="${Z(fc)}" width="${D - cold - 120}" height="${fc}" class="rm-hot"/>`;
  // slab, floor, walls
  o += `<rect x="-20" y="${Z(p.ceil + 20)}" width="${D + 130}" height="20" class="rm-slab"/>`;
  o += `<line x1="-20" y1="${Z(0)}" x2="${D + 110}" y2="${Z(0)}" class="rm-wall"/>`;
  o += `<line x1="0" y1="${Z(0)}" x2="0" y2="${Z(fc)}" class="rm-glass"/><line x1="0" y1="${Z(fc)}" x2="0" y2="${Z(p.ceil)}" class="rm-dry"/>`;
  o += `<rect x="${D}" y="${Z(p.ceil)}" width="10" height="${p.ceil}" class="rm-solid"/>`;
  // false ceilings, partition, rack, tray
  o += `<line x1="0" y1="${Z(fc)}" x2="${cold}" y2="${Z(fc)}" class="rm-fc"/><line x1="${cold + 120}" y1="${Z(fc)}" x2="${D}" y2="${Z(fc)}" class="rm-fc"/>`;
  o += `<rect x="${cold - 3}" y="${Z(p.ceil)}" width="6" height="${p.ceil - 200}" class="rm-drybox"/>`;
  o += `<rect x="${cold}" y="${Z(200)}" width="120" height="200" class="rm-rack"/>`;
  for (let z = 20; z < 200; z += 20) o += `<line x1="${cold + 4}" y1="${Z(z)}" x2="${cold + 116}" y2="${Z(z)}" class="rm-srv"/>`;
  o += `<rect x="${cold + 20}" y="${Z(222)}" width="80" height="8" class="rm-tray"/>`;
  // unit, supply duct, diffuser, return grille
  o += `<rect x="${sd - 10}" y="${Z(zc + 10)}" width="${Math.max(0, sf - sd + 10)}" height="20" class="rm-supduct"/>`;
  o += `<rect x="${sd - 10}" y="${Z(zc - 10)}" width="20" height="${zc - 10 - fc}" class="rm-supduct"/>`;
  o += `<rect x="${sd - 30}" y="${Z(fc) - 2}" width="60" height="5" class="rm-diff"/>`;
  o += `<rect x="${sf}" y="${Z(uz1)}" width="${sb - sf}" height="${p.uh}" class="rm-unit"/>`;
  o += `<text x="${(sf + sb) / 2}" y="${Z(zc) + 3}" class="rm-t rm-tb" text-anchor="middle">Unit ${k + 1}</text>`;
  o += `<rect x="${sr - 25}" y="${Z(fc) - 2}" width="50" height="5" class="rm-ret"/>`;
  // refrigerant to the outdoor unit
  o += `<path d="M${sb} ${Z(zc)}H${D + 60}V${Z(55)}" class="rm-ref" fill="none"/>`;
  o += `<rect x="${D + 25}" y="${Z(55)}" width="70" height="55" class="rm-ou"/><text x="${D + 60}" y="${Z(25)}" class="rm-t" text-anchor="middle">Outdoor</text>`;
  // air
  o += `<path d="M${sd} ${Z(fc) + 6}C${sd} ${Z(150)} ${cold - 30} ${Z(120)} ${cold - 4} ${Z(110)}" class="rm-airc" marker-end="url(#rm-ah-c)"/>`;
  o += `<path d="M${cold + 10} ${Z(100)}H${cold + 112}" class="rm-airh" marker-end="url(#rm-ah-h)"/>`;
  o += `<path d="M${cold + 126} ${Z(100)}C${cold + 150} ${Z(110)} ${sr} ${Z(150)} ${sr} ${Z(fc) + 8}" class="rm-airh" marker-end="url(#rm-ah-h)"/>`;
  // labels
  o += `<text x="${cold / 2}" y="${Z(40)}" class="rm-t rm-tb" text-anchor="middle">Cold side</text>`;
  o += `<text x="${(cold + 120 + D) / 2}" y="${Z(40)}" class="rm-t rm-tb" text-anchor="middle">Hot side</text>`;
  o += `<text x="${cold + 60}" y="${Z(100) - 8}" class="rm-t rm-tw" text-anchor="middle">through the servers</text>`;
  o += `<text x="${cold + 60}" y="${Z(222) - 4}" class="rm-t" text-anchor="middle">cable tray</text>`;
  o += `<text x="6" y="${Z(14)}" class="rm-t">glass</text>`;
  const hd = (z, t) => `<line x1="-46" y1="${Z(z)}" x2="-34" y2="${Z(z)}" class="rm-dim"/><text x="-50" y="${Z(z) + 3}" class="rm-t" text-anchor="end">${t}</text>`;
  o += `<line x1="-40" y1="${Z(0)}" x2="-40" y2="${Z(p.ceil)}" class="rm-dim"/>` + hd(0, '0 m') + hd(200, '2.00 rack') + hd(fc, `${(fc / 100).toFixed(2)} ceiling`) + hd(p.ceil, `${(p.ceil / 100).toFixed(2)} slab`);
  return o + '</svg>';
}

// ---------- checks ----------
function roomChecks(s) {
  const p = s.p, n = roomNumbers(s), [uw, ud] = roomUnit(p);
  const out = [];
  const kw = v => v.toFixed(1);
  out.push(n.usable >= n.peak
    ? ['ok', 'Enough cooling with a unit off.', `${p.n - 1} of ${p.n} units give about ${kw(n.usable)} kW of server cooling on a 40 °C day, against a ${kw(n.peak)} kW peak.`]
    : ['check', 'Not enough cooling with a unit off.', `${p.n - 1} of ${p.n} units give about ${kw(n.usable)} kW of server cooling on a 40 °C day, short of the ${kw(n.peak)} kW peak. Add a unit or use bigger ones.`]);
  const m3 = v => Math.round(v).toLocaleString('en-GB');
  out.push(n.air >= n.need * 1.1
    ? ['ok', 'Enough air.', `The servers move about ${m3(n.need)} m³/h; ${p.n - 1} units supply ${m3(n.air)} m³/h, so the cold side stays slightly over-pressured and leaks blow cold air into the hot side, not back.`]
    : n.air >= n.need
      ? ['check', 'Air is tight with a unit off.', `The servers move about ${m3(n.need)} m³/h; ${p.n - 1} units supply ${m3(n.air)} m³/h, ${Math.round((n.air / n.need - 1) * 100)}% more. Aim for 10% more so leaks push cold air into the hot side, not back. With all ${p.n} running there is ${m3(n.airAll)} m³/h.`]
      : ['check', 'Too little air.', `The servers move about ${m3(n.need)} m³/h; ${p.n - 1} units supply only ${m3(n.air)} m³/h. Hot air will be pulled back over and around the racks. Aim for 10% more than the servers.`]);
  const room = p.n * (uw + 10) + 10;
  out.push(room <= p.W + 300
    ? ['ok', 'The units fit across the room.', `${p.n} units side by side need ${(room / 100).toFixed(2)} m of the ${((p.W + 300) / 100).toFixed(2)} m width, the rack bay included.`]
    : ['check', 'The units do not fit across the room.', `${p.n} units side by side need ${(room / 100).toFixed(2)} m, more than the ${((p.W + 300) / 100).toFixed(2)} m width, the rack bay included. Turn them, use fewer bigger units, or put some above the next room with a ducted return.`]);
  const voidH = p.ceil - p.fc;
  out.push(voidH >= p.uh + 20
    ? ['ok', 'The ceiling void is deep enough.', `${voidH} cm between the false ceiling and the slab holds a ${p.uh} cm unit with room for hangers and the supply duct.`]
    : ['check', 'The ceiling void is too shallow.', `${voidH} cm between the false ceiling and the slab, but a ${p.uh} cm unit with its duct and hangers needs about ${p.uh + 20} cm. Lower the false ceiling or pick slimmer units.`]);
  out.push(p.fc >= 230
    ? ['ok', 'Room above the racks.', `The false ceiling at ${(p.fc / 100).toFixed(2)} m leaves ${p.fc - 200} cm above the 2 m racks for the cable tray.`]
    : ['check', 'Tight above the racks.', `The false ceiling at ${(p.fc / 100).toFixed(2)} m leaves only ${p.fc - 200} cm above the racks for the cable tray and its cables.`]);
  const coldMin = ai(150, 120);
  out.push(p.cold >= coldMin
    ? ['ok', 'Cold side wide enough.', `${(p.cold / 100).toFixed(2)} m in front of the racks is enough to slide ${ai('the 8U GPU servers', 'the servers')} out on their rails and stand in front of them.`]
    : ['check', 'Cold side too narrow.', `${(p.cold / 100).toFixed(2)} m in front of the racks; ${ai('the 8U GPU servers are about 1 m long, so', 'to slide servers out on their rails')} keep at least ${(coldMin / 100).toFixed(2)} m.`]);
  out.push(p.hot >= 90
    ? ['ok', 'Hot side wide enough.', `${(p.hot / 100).toFixed(2)} m behind the racks to work on cables and power.`]
    : ['check', 'Hot side too narrow.', `${(p.hot / 100).toFixed(2)} m behind the racks is tight for working on cables; keep about 0.9 m.`]);
  const blind = s.units.map((u, i) => [i + 1, roomHatch(s, u)]).filter(([, h]) => h < 0.6);
  out.push(blind.length
    ? ['check', 'Some units sit over the racks.', `Unit ${blind.map(b => b[0]).join(', ')} ${blind.length > 1 ? 'are' : 'is'} mostly above the racks, where no ceiling hatch can reach ${blind.length > 1 ? 'them' : 'it'}. Drag ${blind.length > 1 ? 'them' : 'it'} back over the hot side so the filters and the fan can be serviced.`]
    : ['ok', 'Every unit can be serviced.', 'Each unit is mostly over the hot side, so a hatch in the hot-side ceiling reaches its filter and fan.']);
  const over = s.hotDoorX < s.rackX + 250 && s.hotDoorX + 90 > s.rackX - 250;
  if (over) out.push(['check', 'No room for the hot-side door.', 'The racks leave no 90 cm gap in the partition. Make the room wider or move the racks.']);
  if (AI_ON) {
    const r2 = 34 * 1000 / (1.2 * 1005 * p.dT) * 3600;
    out.push(['check', 'Rack 2 pulls most of the cold air.', `With both GPU servers flat out, rack 2 alone moves about ${(Math.round(r2 / 100) * 100).toLocaleString('en-GB')} m³/h, ${Math.round(r2 / n.need * 100)}% of the total. It draws from the whole cold side, so that side must stay closed. Put the diffusers nearest rack 2 closest to it.`]);
  }
  out.push(['changed', 'Seal the partition.', 'Drywall from the floor and the rack tops up to the slab, foam or brush strips around the racks, and blanking panels in every empty U. Rack 3 needs its gaps closed too.']);
  out.push(['changed', 'Drains and leaks.', 'Every unit needs a condensate drain with a fall or a small pump. Put a leak sensor under each unit and above the racks, wired to shut the unit off.']);
  out.push(p.outdoor === 'vrf'
    ? ['changed', 'One VRF system.', 'Two outdoor units feed every indoor unit through one pair of refrigerant pipes. Fewer boxes outside, and an installer sizes it as one system.']
    : ['changed', `${p.n} outdoor units.`, `One per indoor unit, about 1 m of wall or balcony each. Simple and independent, but ${p.n} boxes outside.`]);
  return out;
}

// ---------- page ----------
function initRoom() {
  const host = document.getElementById('room');
  if (!host) return;
  roomS = roomLoad();
  const p = roomS.p, n = roomNumbers(roomS);
  const field = ([k, label, scale, min, max, step]) => {
    const v = scale === 0.01 ? (p[k] / 100) : p[k];
    return `<label>${label}<input data-room="${k}" type="number" value="${v}" min="${min}" max="${max}" step="${step}"></label>`;
  };
  const drywall = (p.W * p.ceil - 240 * 200 - 90 * 210) / 10000;
  host.innerHTML = `
    <h2>Server room</h2>
    <p class="note">The glass-walled room behind the desk, to scale and seen from above. The racks form a wall between the cold side, where you stand and look in through the glass, and the hot side behind them. ${p.n} ducted units hang above the false ceiling on the hot side: each takes hot air straight from that side and blows cold air through the partition into the cold side, in front of the racks. Drag the units, the racks and both doors, and change the room below. Your layout is kept in this browser. The units are the Daikin sets in the bill of materials (P15 to P17).</p>
    <figure class="roomrender"><img src="${ai('img/render/server-room.jpg', 'img/render/server-room-noai.jpg')}" alt="The server room rendered from this plan, seen through the glass wall: the racks set into the partition, the door to the hot side, ceiling diffusers" loading="lazy">
      <figcaption>Rendered from this plan, not a photograph: the room at this page’s default sizes, the racks and every device from the Racks page, each front from its product photo.${ai('', ' Without the AI setup the room is 5 m wide, and rack 2 has blanking panels where the GPU servers would go.')}</figcaption></figure>
    <div class="cards">
      <div class="card"><div class="k">Heat at peak</div><div class="v">${n.peak.toFixed(1)} kW</div><div class="s">About ${n.btu(n.peak).toLocaleString('en-GB')} BTU/h, from the Power page${ai(', with the GPU servers', '')}</div></div>
      <div class="card"><div class="k">Cooling installed</div><div class="v">${p.n} × ${p.kw} kW</div><div class="s">${n.nameplate} kW on the labels (${n.btu(n.nameplate).toLocaleString('en-GB')} BTU/h). With one unit off on a 40 °C day: about ${n.usable.toFixed(1)} kW for the servers</div></div>
      <div class="card"><div class="k">Air through the servers</div><div class="v">${Math.round(n.need).toLocaleString('en-GB')} m³/h</div><div class="s">At a ${p.dT} K rise. The units supply ${n.airAll.toLocaleString('en-GB')} m³/h, ${n.air.toLocaleString('en-GB')} with one off</div></div>
      <div class="card"><div class="k">Room</div><div class="v">${(p.W / 100).toFixed(1)} × ${(roomD(p) / 100).toFixed(1)} m</div><div class="s">Cold side ${(p.cold / 100).toFixed(2)} m, racks 1.20 m, hot side ${(p.hot / 100).toFixed(2)} m. About ${drywall.toFixed(1)} m² of drywall in the partition</div></div>
    </div>
    <div class="calc">${ROOM_FIELDS.map(field).join('')}
      <label>Unit orientation<select data-room="rot"><option value="across"${p.rot === 'across' ? ' selected' : ''}>Facing the racks</option><option value="turned"${p.rot === 'turned' ? ' selected' : ''}>Turned 90°</option></select></label>
      <label>Outdoor units<select data-room="outdoor"><option value="each"${p.outdoor === 'each' ? ' selected' : ''}>One per indoor unit</option><option value="vrf"${p.outdoor === 'vrf' ? ' selected' : ''}>VRF, two outdoor</option></select></label>
    </div>
    <div class="tools"><button type="button" id="room-reset">Reset room and layout</button><span class="hint">Dashed boxes are above the false ceiling. Each unit keeps its own lane, so ducts and pipes never cross. The arc in the partition is the door to the hot side.</span></div>
    <div class="diagram" id="room-plan"></div>
    ${legendHTML([['Supply duct, cold air', '#2f7fd0'], ['Return grille, hot air', '#c8452c'], ['Refrigerant and drain lines', '#a0522d'], ['Drywall partition', '#5f6459'], ['Glass wall', '#4aa3c7'], ['Ducted unit, above the false ceiling', '#0f6e56', true]])}
    <h2>Side section through rack 2</h2>
    <p class="note">The same air goes round and round: down from the ceiling diffuser into the rack fronts, through the servers, up from the rack backs into the return grille and the unit, and back out cooled. The heat leaves only through the refrigerant pipes to the outdoor unit; no air goes outside.</p>
    <div class="diagram" id="room-section"></div>
    <h2>What this layout needs</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Part</th><th>How many</th><th>Notes</th></tr></thead><tbody>${rows([
      ['Ducted indoor units', `${p.n} × ${p.kw} kW`, `${ai('Daikin FBA140A', 'Daikin FBA125A')} in the bill of materials (P15): medium static pressure, about ${p.uw} × ${p.ud} × ${p.uh} cm each. Every big brand makes them (καναλάτα)${p.rot === 'turned' ? '. Turned, each needs a bottom return and a 90° elbow on the outlet' : ''}`],
      ['Outdoor units', p.outdoor === 'vrf' ? '2 (VRF)' : String(p.n), p.outdoor === 'vrf' ? 'One VRF system for all the indoor units' : `${ai('Daikin RZASG140MY1', 'Daikin RZASG125MY1')}, one per indoor unit, 99 × 94 × 32 cm`],
      ['Supply diffusers in the cold-side ceiling', String(p.n), 'One per unit in front of the racks, each fed by about four 200 mm flexible ducts or one 600 × 200 mm duct through the partition'],
      ['Return grilles in the hot-side ceiling', String(p.n), 'Under each unit’s return end, with a filter'],
      ['Drywall partition', `about ${drywall.toFixed(1)} m²`, 'Fire-rated board from the floor and the rack tops up to the slab, with a 90 cm door to the hot side'],
      ['False ceiling', `about ${((p.W * (p.cold + p.hot)) / 10000).toFixed(1)} m²`, `At ${(p.fc / 100).toFixed(2)} m over both sides, with a service hatch under each unit`],
      ['Sensors', `${p.n + 4}`, 'A leak sensor under each unit and above the racks; temperature at the rack fronts and in the hot side'],
    ])}</tbody></table></div>
    <div id="room-checks"></div>`;
  roomRender();
  host.querySelectorAll('[data-room]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.room, f = ROOM_FIELDS.find(x => x[0] === k);
    if (f) {
      const v = parseFloat(el.value);
      if (!isFinite(v)) return;
      roomS.p[k] = f[2] === 0.01 ? Math.round(rmClamp(v, f[3], f[4]) * 100) : Math.round(rmClamp(v, f[3], f[4]) * 10) / 10;
      if (k === 'n') roomS.p.n = Math.round(roomS.p.n);
    } else roomS.p[k] = el.value;
    if (['n', 'rot', 'uw', 'ud', 'W'].includes(k)) roomS.units = roomLanes(roomS.p);
    roomFix(roomS);
    roomSave();
    initRoom();
  }));
  document.getElementById('room-reset').addEventListener('click', () => {
    try { localStorage.removeItem(roomKey()); } catch (e) { /* nothing kept */ }
    initRoom();
  });
  const plan = document.getElementById('room-plan');
  plan.addEventListener('pointerdown', roomDown);
}

function roomRender() {
  document.getElementById('room-plan').innerHTML = roomPlan(roomS);
  document.getElementById('room-section').innerHTML = roomSection(roomS);
  document.getElementById('room-checks').innerHTML = checksHTML('Concept check', roomChecks(roomS));
}

function roomPoint(svg, ev) {
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
  return { x: pt.x, y: pt.y };
}

function roomDown(ev) {
  const g = ev.target.closest('[data-drag]');
  const svg = ev.currentTarget.querySelector('svg');
  if (!g || !svg) return;
  ev.preventDefault();
  const what = g.dataset.drag, at = roomPoint(svg, ev);
  const start = JSON.parse(JSON.stringify(roomS));
  roomDrag = { what, at, start };
  const move = e => {
    const svgNow = document.querySelector('#room-plan svg');
    const pt = roomPoint(svgNow, e);
    const dx = Math.round((pt.x - at.x) / 5) * 5, dy = Math.round((pt.y - at.y) / 5) * 5;
    const s = roomS, st = roomDrag.start, p = s.p;
    if (what === 'racks') {
      s.rackX = rmClamp(st.rackX + dx, 0, p.W - 240);
      s.hotDoorX = roomDoorSpot(s, st.hotDoorX);
    } else if (what === 'door') {
      s.hotDoorX = roomDoorSpot(s, st.hotDoorX + dx);
    } else if (what === 'glass') {
      s.glassDoorX = rmClamp(st.glassDoorX + dx, 0, p.W - 90);
    } else if (what[0] === 'u') {
      const k = +what.slice(1), [w, d] = roomUnit(p), u = s.units[k], u0 = st.units[k];
      const nx = rmClamp(u0.x + dx, -300, Math.max(-300, p.W - w));
      u.y = rmClamp(u0.y + dy, 0, Math.max(0, roomP(p) - d));
      if (!roomUnitHits(s, k, nx)) u.x = nx;
    }
    roomRender();
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    roomDrag = null;
    roomSave();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

VIEW_INITS.push(initRoom);
