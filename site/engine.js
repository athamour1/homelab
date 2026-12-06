// Shared helpers, the diagram engine and hash routing.
// Diagram lines are routed on a 10-unit grid with A* search. They turn at right angles, keep
// 20 units clear of every box, avoid running on top of each other, and cross another line
// only when there is no cheaper way round. Each line has a halo, so a crossing reads as a bridge.
const COL = {
  wan: '#c2571a', uplink: '#0f7a5c', storage: '#1f62b0', mgmt: '#7b5ea7', tunnel: '#b0306a',
  corosync: '#c23b6e', control: '#7b5ea7', vsw: '#3f7f91', backup: '#1f62b0',
  wifi: '#0e8a8a', cctv: '#5b6678', retro: '#8a5a00', phone: '#a0522d', vdsl: '#1f62b0', siem: '#b3261e',
  ac: '#9a5b0b', dc: '#2f6f4f', pv: '#5f9a1f', gen: '#a32d2d', rack: '#5f6459', signal: '#7b5ea7',
  core: '#1f62b0', compute: '#0f7a5c', edge: '#c2571a', remote: '#b0306a', bat: '#2f6f4f', ink: '#5f6459',
};
const FONT = 'Ubuntu, system-ui, -apple-system, "Segoe UI", sans-serif';

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function eur(n) { return '€ ' + Math.round(n).toLocaleString('en-GB'); }

const _mctx = document.createElement('canvas').getContext('2d');
function textW(s, px, weight) {
  _mctx.font = `${weight || 400} ${px}px ${FONT}`;
  return _mctx.measureText(String(s)).width;
}
function wrapPx(str, maxW, px) {
  const out = []; let cur = '';
  for (const w of String(str || '').split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (cur && textW(t, px) > maxW) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

// ---------- orthogonal router ----------
const GRID = 10, CLEAR = 20;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

function Heap() { this.f = []; this.s = []; this.g = []; }
Heap.prototype.push = function (f, s, g) {
  const F = this.f, S = this.s, Gs = this.g; let i = F.length;
  F.push(f); S.push(s); Gs.push(g);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (F[p] <= f) break;
    F[i] = F[p]; S[i] = S[p]; Gs[i] = Gs[p]; i = p;
  }
  F[i] = f; S[i] = s; Gs[i] = g;
};
Heap.prototype.pop = function () {
  const F = this.f, S = this.s, Gs = this.g;
  const top = [F[0], S[0], Gs[0]];
  const f = F.pop(), s = S.pop(), g = Gs.pop(), n = F.length;
  if (n) {
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && F[c + 1] < F[c]) c++;
      if (F[c] >= f) break;
      F[i] = F[c]; S[i] = S[c]; Gs[i] = Gs[c]; i = c;
    }
    F[i] = f; S[i] = s; Gs[i] = g;
  }
  return top;
};

function routeAll(nodes, edges, W, H, passes, extra) {
  const cols = Math.floor(W / GRID) + 1, rows = Math.floor(H / GRID) + 1, N = cols * rows;
  const blocked = new Uint8Array(N);
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  for (const n of nodes) {
    const i0 = Math.max(0, Math.round((n.x - CLEAR) / GRID) + 1), i1 = Math.min(cols - 1, Math.round((n.x + n.w + CLEAR) / GRID) - 1);
    const j0 = Math.max(0, Math.round((n.y - CLEAR) / GRID) + 1), j1 = Math.min(rows - 1, Math.round((n.y + n.h + CLEAR) / GRID) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) blocked[j * cols + i] = 1;
  }
  for (const r of extra || []) { // zone labels: lines keep off them, with a small margin
    for (let j = Math.max(0, Math.ceil((r.y - 4) / GRID)); j <= Math.min(rows - 1, Math.floor((r.y + r.h + 4) / GRID)); j++)
      for (let i = Math.max(0, Math.ceil((r.x - 4) / GRID)); i <= Math.min(cols - 1, Math.floor((r.x + r.w + 4) / GRID)); i++) blocked[j * cols + i] = 1;
  }
  const B = 6, P = 70, C = 16, JB = 14, PORT = 30, NEAR = 3;
  const useH = new Int16Array(N), useV = new Int16Array(N), portUse = new Int16Array(N);
  const gS = new Float64Array(N * 4), came = new Int32Array(N * 4);

  function portsOf(n) {
    const list = [];
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    const add = (x, y, dir, sx, sy, off) => {
      const i = Math.round(x / GRID), j = Math.round(y / GRID);
      if (i < 0 || j < 0 || i >= cols || j >= rows) return;
      const c = j * cols + i;
      if (blocked[c]) return;
      list.push({ c, i, j, dir, sx, sy, cost: off * 0.12 });
    };
    for (let x = n.x + GRID; x <= n.x + n.w - GRID; x += GRID) {
      add(x, n.y - CLEAR, 3, x, n.y, Math.abs(x - cx) / GRID);
      add(x, n.y + n.h + CLEAR, 1, x, n.y + n.h, Math.abs(x - cx) / GRID);
    }
    for (let y = n.y + GRID; y <= n.y + n.h - GRID; y += GRID) {
      add(n.x - CLEAR, y, 2, n.x, y, Math.abs(y - cy) / GRID);
      add(n.x + n.w + CLEAR, y, 0, n.x + n.w, y, Math.abs(y - cy) / GRID);
    }
    return list;
  }

  function search(a, b) {
    const sp = portsOf(a), tp = portsOf(b);
    if (!sp.length || !tp.length) return null;
    const tmap = new Map(tp.map(p => [p.c, p]));
    const ti0 = (b.x - CLEAR) / GRID, ti1 = (b.x + b.w + CLEAR) / GRID, tj0 = (b.y - CLEAR) / GRID, tj1 = (b.y + b.h + CLEAR) / GRID;
    const hfn = (i, j) => Math.max(ti0 - i, 0, i - ti1) + Math.max(tj0 - j, 0, j - tj1);
    gS.fill(Infinity); came.fill(-1);
    const heap = new Heap(), starts = new Map();
    for (const p of sp) {
      const s = p.c * 4 + p.dir, g = p.cost + (portUse[p.c] ? PORT : 0);
      if (g < gS[s]) { gS[s] = g; heap.push(g + hfn(p.i, p.j), s, g); starts.set(s, p); }
    }
    let best = Infinity, bestS = -1, bestPort = null;
    while (heap.f.length) {
      const [f, s, g] = heap.pop();
      if (f >= best) break;
      if (g > gS[s]) continue;
      const c = s >> 2, d = s & 3, i = c % cols, j = (c / cols) | 0;
      const t = tmap.get(c);
      if (t) {
        const tot = g + (d === ((t.dir + 2) & 3) ? 0 : B) + t.cost + (portUse[c] ? PORT : 0);
        if (tot < best) { best = tot; bestS = s; bestPort = t; }
      }
      const occ = useH[c] > 0 || useV[c] > 0;
      for (let nd = 0; nd < 4; nd++) {
        if (nd === ((d + 2) & 3)) continue;
        const ni = i + DX[nd], nj = j + DY[nd];
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const nc = nj * cols + ni;
        if (blocked[nc]) continue;
        let cost = 1;
        if (nd !== d) { cost += B; if (occ) cost += JB; }
        const horiz = (nd & 1) === 0;
        const same = horiz ? useH[nc] : useV[nc], cross = horiz ? useV[nc] : useH[nc];
        if (same > 0) cost += P * same; else if (cross > 0) cost += C;
        if (horiz) { if ((nj > 0 && useH[nc - cols] > 0) || (nj < rows - 1 && useH[nc + cols] > 0)) cost += NEAR; }
        else if ((ni > 0 && useV[nc - 1] > 0) || (ni < cols - 1 && useV[nc + 1] > 0)) cost += NEAR;
        const ns = nc * 4 + nd, ng = g + cost;
        if (ng < gS[ns]) { gS[ns] = ng; came[ns] = s; heap.push(ng + hfn(ni, nj), ns, ng); }
      }
    }
    if (bestS < 0) return null;
    const states = [];
    for (let s = bestS; s >= 0; s = came[s]) states.push(s);
    states.reverse();
    const sp0 = starts.get(states[0]);
    const cells = states.map(s => s >> 2), dirs = states.map(s => s & 3);
    const pts = [[sp0.sx, sp0.sy]];
    for (const c of cells) pts.push([(c % cols) * GRID, ((c / cols) | 0) * GRID]);
    pts.push([bestPort.sx, bestPort.sy]);
    return { pts: simplify(pts), cells, dirs, sc: sp0.c, tc: bestPort.c };
  }

  function mark(r, k) {
    for (let x = 1; x < r.cells.length; x++) {
      const arr = (r.dirs[x] & 1) ? useV : useH;
      arr[r.cells[x - 1]] += k; arr[r.cells[x]] += k;
    }
    portUse[r.sc] += k; portUse[r.tc] += k;
  }

  const span = e => { const a = byId[e.a], b = byId[e.b]; return Math.abs(a.x + a.w / 2 - b.x - b.w / 2) + Math.abs(a.y + a.h / 2 - b.y - b.h / 2); };
  const order = edges.map((e, k) => k).sort((p, q) => span(edges[p]) - span(edges[q]));
  const routes = new Array(edges.length).fill(null);
  for (let pass = 0; pass < passes; pass++) {
    for (const k of order) {
      if (routes[k]) mark(routes[k], -1);
      const r = search(byId[edges[k].a], byId[edges[k].b]);
      routes[k] = r;
      if (r) mark(r, 1);
    }
  }
  return routes.map((r, k) => r ? r.pts : straight(byId[edges[k].a], byId[edges[k].b]));
}

function simplify(pts) {
  const out = [pts[0]];
  for (let k = 1; k < pts.length - 1; k++) {
    const a = out[out.length - 1], b = pts[k], c = pts[k + 1];
    if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) continue;
    out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function clipPoint(cx, cy, hw, hh, tx, ty) {
  const dx = tx - cx, dy = ty - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const s = Math.min(dx !== 0 ? hw / Math.abs(dx) : Infinity, dy !== 0 ? hh / Math.abs(dy) : Infinity);
  return [cx + dx * s, cy + dy * s];
}
function straight(a, b) { // fallback when boxes overlap and no route exists
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  return [clipPoint(ax, ay, a.w / 2, a.h / 2, bx, by), clipPoint(bx, by, b.w / 2, b.h / 2, ax, ay)];
}

function roundedPath(pts, r) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let k = 1; k < pts.length - 1; k++) {
    const [px, py] = pts[k - 1], [cx, cy] = pts[k], [nx, ny] = pts[k + 1];
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    d += ` L${cx - (cx - px) / l1 * rr},${cy - (cy - py) / l1 * rr} Q${cx},${cy} ${cx + (nx - cx) / l2 * rr},${cy + (ny - cy) / l2 * rr}`;
  }
  const z = pts[pts.length - 1];
  return d + ` L${z[0]},${z[1]}`;
}

function rectsHit(a, b, pad) {
  return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
}
function segHitsRect(p, q, r) {
  const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]);
  return x0 < r.x + r.w && x1 > r.x && y0 < r.y + r.h && y1 > r.y;
}

// Line quality numbers, used by the page's own checks.
function routeStats(paths, nodes, edges) {
  const segs = paths.map(p => p.slice(1).map((q, k) => [p[k], q]));
  let crossings = 0, overlaps = 0, boxHits = 0;
  for (let a = 0; a < segs.length; a++) {
    for (const [p, q] of segs[a]) {
      for (const n of nodes) {
        if (n.id === edges[a].a || n.id === edges[a].b) continue;
        if (segHitsRect(p, q, n)) boxHits++;
      }
    }
    for (let b = a + 1; b < segs.length; b++) {
      for (const [p, q] of segs[a]) for (const [r, s] of segs[b]) {
        const h1 = p[1] === q[1], h2 = r[1] === s[1];
        if (h1 === h2) {
          if (h1 && p[1] === r[1] && Math.min(Math.max(p[0], q[0]), Math.max(r[0], s[0])) - Math.max(Math.min(p[0], q[0]), Math.min(r[0], s[0])) > 0) overlaps++;
          if (!h1 && p[0] === r[0] && Math.min(Math.max(p[1], q[1]), Math.max(r[1], s[1])) - Math.max(Math.min(p[1], q[1]), Math.min(r[1], s[1])) > 0) overlaps++;
        } else {
          const [hp, hq, vp, vq] = h1 ? [p, q, r, s] : [r, s, p, q];
          const y = hp[1], x = vp[0];
          if (x > Math.min(hp[0], hq[0]) && x < Math.max(hp[0], hq[0]) && y > Math.min(vp[1], vq[1]) && y < Math.max(vp[1], vq[1])) crossings++;
        }
      }
    }
  }
  return { crossings, overlaps, boxHits };
}

// cfg: { key, w, h, label, zones:[{x,y,w,h,label}], nodes:[{id,x,y,w,h,title,sub,color}],
//        edges:[{a,b,plane,label,dash,both}] }
// Boxes drag on a 10-unit grid and the lines re-route around them. Positions are remembered in this browser.
// AI setup switch. When off, the GPU servers and everything that exists only for them leave every page:
// BoM lines, rack slots, diagram boxes, power, cooling and text. The choice is kept in this browser.
let AI_ON = true;
try { AI_ON = localStorage.getItem('homelab-ai') !== 'off'; } catch (e) { /* default: on */ }
// Items, devices, nodes and edges may carry ai: 'on' (only with the AI setup) or ai: 'off' (only without it).
const aiFilter = list => list.filter(x => x && (!x.ai || (x.ai === 'on') === AI_ON));
// Text for each state: ai('with the AI setup', 'without it').
const ai = (on, off) => (AI_ON ? on : (off === undefined ? '' : off));
// A diagram config for the current state: drops AI-only boxes and their lines, applies `off` overrides,
// and keeps the two layouts apart in storage.
function aiCfg(cfg) {
  const nodes = aiFilter(cfg.nodes).map(n => Object.assign({}, n, (!AI_ON && n.off) || {}));
  const ids = new Set(nodes.map(n => n.id));
  const edges = aiFilter(cfg.edges).filter(e => ids.has(e.a) && ids.has(e.b)).map(e => Object.assign({}, e, (!AI_ON && e.off) || {}));
  return Object.assign({}, cfg, { nodes, edges, key: AI_ON ? cfg.key : cfg.key + '-noai', label: AI_ON ? cfg.label : (cfg.labelOff || cfg.label) });
}
function applyAI() {
  document.body.classList.toggle('ai-off', !AI_ON);
  const t = document.getElementById('ai-toggle');
  if (t) t.checked = AI_ON;
  const s = document.getElementById('ai-state');
  if (s) s.textContent = AI_ON ? 'on' : 'off';
}
function setAI(on) {
  AI_ON = on;
  try { localStorage.setItem('homelab-ai', on ? 'on' : 'off'); } catch (e) { /* not kept */ }
  applyAI();
  VIEW_INITS.forEach(f => f());
}

function makeDiagram(host, cfg) {
  const storeKey = 'homelab-diag-' + cfg.key;
  const nodes = cfg.nodes.map(n => ({ ...n }));
  nodes.forEach(n => {
    n.lines = wrapPx(n.sub, n.w - 26, 11.5);
    n.h = Math.max(n.h, Math.ceil((n.lines.length ? 54 + (n.lines.length - 1) * 15 : 38) / GRID) * GRID);
  });
  const home = nodes.map(n => [n.x, n.y]);
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (saved) nodes.forEach(n => { if (saved[n.id]) [n.x, n.y] = saved[n.id]; });
  } catch (e) { /* storage unavailable: use the default layout */ }
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));

  host.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'diagram';
  const svg = svgEl('svg', { viewBox: `0 0 ${cfg.w} ${cfg.h}`, role: 'img', 'aria-label': cfg.label || 'Diagram' });
  wrap.appendChild(svg);
  host.appendChild(wrap);

  const defs = svgEl('defs', {}, svg);
  const uid = makeDiagram.count = (makeDiagram.count || 0) + 1;
  const mk = c => `ah-${uid}-${c.slice(1)}`;
  for (const c of new Set(cfg.edges.map(e => COL[e.plane] || COL.ink))) {
    const m = svgEl('marker', { id: mk(c), viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '8', markerHeight: '8',
      orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, defs);
    svgEl('path', { d: 'M0,0.5 L10,5 L0,9.5 z', fill: c }, m);
  }
  const gZ = svgEl('g', {}, svg), gE = svgEl('g', {}, svg), gN = svgEl('g', {}, svg), gL = svgEl('g', {}, svg);

  const zoneLabels = [];
  for (const z of cfg.zones || []) {
    zoneLabels.push({ x: z.x + 8, y: z.y + 6, w: Math.ceil(textW(z.label, 12, 500)) + 12, h: 20 });
    svgEl('rect', { x: z.x, y: z.y, width: z.w, height: z.h, rx: 14, class: 'zone' }, gZ);
    const t = svgEl('text', { x: z.x + 14, y: z.y + 20, class: 'zlabel' }, gZ);
    t.textContent = z.label;
  }

  const edgeEls = cfg.edges.map(e => {
    const color = COL[e.plane] || COL.ink;
    const g = svgEl('g', { class: 'eg' }, gE);
    const halo = svgEl('path', { class: 'dhalo' }, g);
    const p = svgEl('path', { class: 'dedge' + (e.dash ? ' dash' : ''), stroke: color, 'marker-end': `url(#${mk(color)})` }, g);
    if (e.both !== false) p.setAttribute('marker-start', `url(#${mk(color)})`);
    let lab = null;
    if (e.label) {
      lab = svgEl('g', { class: 'eg lab' }, gL);
      lab.rect = svgEl('rect', { rx: 8, height: 17, stroke: color, class: 'lpill' }, lab);
      lab.text = svgEl('text', { class: 'elabel', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, lab);
      lab.text.textContent = e.label;
      lab.w = Math.ceil(textW(e.label, 11, 500)) + 14;
    }
    return { e, g, halo, p, lab };
  });

  const nodeEls = nodes.map(n => {
    const color = COL[n.color] || COL.ink;
    const g = svgEl('g', { class: 'dnode' }, gN);
    g.rect = svgEl('rect', { x: 0, y: 0, width: n.w, rx: 9, stroke: color, class: 'nbox' }, g);
    g.tint = svgEl('rect', { x: 0, y: 0, width: n.w, rx: 9, fill: color, class: 'ntint' }, g);
    const t = svgEl('text', { x: 15, y: 23, class: 't' }, g);
    t.textContent = n.title;
    n.lines.forEach((ln, i) => {
      const s = svgEl('text', { x: 15, y: 41 + i * 15, class: 's' }, g);
      s.textContent = ln;
    });
    return g;
  });

  let stats = null;
  function render(passes) {
    nodes.forEach((n, i) => {
      nodeEls[i].setAttribute('transform', `translate(${n.x},${n.y})`);
      nodeEls[i].rect.setAttribute('height', n.h);
      nodeEls[i].tint.setAttribute('height', n.h);
    });
    const paths = routeAll(nodes, cfg.edges, cfg.w, cfg.h, passes, zoneLabels);
    const placed = zoneLabels.slice();
    edgeEls.forEach(({ halo, p, lab }, k) => {
      const d = roundedPath(paths[k], 9);
      halo.setAttribute('d', d); p.setAttribute('d', d);
      if (!lab) return;
      const pos = placeLabel(paths, k, lab.w, nodes, placed, cfg.w, cfg.h);
      placed.push(pos);
      lab.rect.setAttribute('x', pos.x); lab.rect.setAttribute('y', pos.y); lab.rect.setAttribute('width', pos.w);
      lab.text.setAttribute('x', pos.x + pos.w / 2); lab.text.setAttribute('y', pos.y + pos.h / 2 + 0.5);
    });
    stats = routeStats(paths, nodes, cfg.edges);
    (window.DIAG_STATS = window.DIAG_STATS || {})[cfg.key] = stats;
  }

  // Hover a box to highlight its lines.
  const touching = id => cfg.edges.map((e, k) => (e.a === id || e.b === id) ? k : -1).filter(k => k >= 0);
  function focus(id) {
    svg.classList.toggle('focus', !!id);
    const ks = id ? touching(id) : [];
    edgeEls.forEach(({ g, lab }, k) => { g.classList.toggle('hi', ks.includes(k)); if (lab) lab.classList.toggle('hi', ks.includes(k)); });
    const near = new Set(ks.flatMap(k => [cfg.edges[k].a, cfg.edges[k].b]));
    nodeEls.forEach((g, i) => g.classList.toggle('hi', near.has(nodes[i].id)));
  }

  function toSvg(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  let drag = null, raf = 0;
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(Object.fromEntries(nodes.map(n => [n.id, [n.x, n.y]])))); } catch (e) { /* ignore */ } };
  nodeEls.forEach((g, i) => {
    g.addEventListener('pointerenter', () => { if (!drag) focus(nodes[i].id); });
    g.addEventListener('pointerleave', () => { if (!drag) focus(null); });
    g.addEventListener('pointerdown', ev => {
      const p = toSvg(ev), n = nodes[i];
      drag = { i, dx: p.x - n.x, dy: p.y - n.y, moved: false };
      focus(n.id);
      try { g.setPointerCapture(ev.pointerId); } catch (e) { /* drag still works while over the box */ }
      ev.preventDefault();
    });
    g.addEventListener('pointermove', ev => {
      if (!drag || drag.i !== i) return;
      const p = toSvg(ev), n = nodes[i];
      const nx = Math.max(0, Math.min(cfg.w - n.w, Math.round((p.x - drag.dx) / GRID) * GRID));
      const ny = Math.max(0, Math.min(cfg.h - n.h, Math.round((p.y - drag.dy) / GRID) * GRID));
      if (nx === n.x && ny === n.y) return;
      n.x = nx; n.y = ny; drag.moved = true;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(1); });
    });
    const end = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) { render(3); save(); }
    };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
  });

  render(3);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    edgeEls.forEach(({ e, lab }) => { if (lab) lab.w = Math.ceil(textW(e.label, 11, 500)) + 14; });
    render(3);
  });
  return {
    reset() {
      nodes.forEach((n, i) => { [n.x, n.y] = home[i]; });
      try { localStorage.removeItem(storeKey); } catch (e) { /* ignore */ }
      render(3);
    },
    stats: () => stats,
  };
}

// Put a label on the longest clear stretch of its line, away from boxes and other labels.
function placeLabel(paths, k, w, nodes, placed, W, H) {
  const h = 17, pts = paths[k], cands = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const [a, b] = [pts[s], pts[s + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const horiz = a[1] === b[1];
    if (len < (horiz ? w + 16 : h + 16)) continue;
    for (const t of [0.5, 0.35, 0.65, 0.22, 0.78]) {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      cands.push({ x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h, score: Math.abs(t - 0.5) * 4 - len / 400 });
    }
  }
  if (!cands.length) {
    const a = pts[0], b = pts[pts.length - 1];
    cands.push({ x: Math.round((a[0] + b[0]) / 2 - w / 2), y: Math.round((a[1] + b[1]) / 2 - h / 2), w, h, score: 0 });
  }
  for (const c of cands) {
    c.x = Math.max(2, Math.min(W - c.w - 2, c.x)); c.y = Math.max(2, Math.min(H - c.h - 2, c.y));
    for (const n of nodes) if (rectsHit(c, n, 3)) c.score += 1000;
    for (const p of placed) if (rectsHit(c, p, 3)) c.score += 1000;
    paths.forEach((q, j) => {
      if (j === k) return;
      for (let s = 0; s < q.length - 1; s++) if (segHitsRect(q[s], q[s + 1], c)) c.score += 6;
    });
  }
  cands.sort((p, q) => p.score - q.score);
  return cands[0];
}

function legendHTML(items) {
  return '<div class="legend">' + items.filter(Boolean).map(([label, color, dash]) =>
    `<span class="${dash ? 'dash' : ''}" style="--c:${color}">${esc(label)}</span>`).join('') + '</div>';
}

// Concept checks shown under each diagram. kind: ok | changed | check
function checksHTML(title, items) {
  const tag = { ok: 'Correct', changed: 'Changed', check: 'Check' };
  return `<h2>${esc(title)}</h2><ul class="checks">` + items.filter(Boolean).map(([kind, head, body]) =>
    `<li class="${kind}"><span class="ck">${tag[kind]}</span><div><b>${esc(head)}</b> ${esc(body)}</div></li>`).join('') + '</ul>';
}

// Views register an init function here. All views render at start, so totals are ready for the overview.
const VIEW_INITS = [];
// Seven sections in the top row (the last is the pitch deck); the pages of the open section in the row below. Page links (#rack, #bom, ...) stay as they were.
const NAV_GROUPS = [
  { id: 'start', label: 'Overview', views: [['overview', 'Overview'], ['projects', 'Projects']] },
  { id: 'hw', label: 'Hardware', views: [['rack', 'Racks'], ['bom', 'Datacenter BoM'], ['bldgbom', 'Building BoM']] },
  { id: 'netw', label: 'Network', views: [['net', 'Logical'], ['phys', 'Physical'], ['ipam', 'IPs and ports'], ['sites', 'Remote sites']] },
  { id: 'fac', label: 'Power and room', views: [['power', 'Power'], ['room', 'Room'], ['bldg', 'Building'], ['house', 'House'], ['room3d', '3D view']] },
  { id: 'sw', label: 'Software', views: [['specs', 'Services'], ['k8s', 'Kubernetes'], ['tls', 'Encryption'], ['siem', 'SIEM']] },
  { id: 'labs', label: 'Labs', views: [['retro', 'Retro lab'], ['side', 'Side quests']] },
  { id: 'pitch', label: 'Pitch', views: [['pitch', 'Slides']] },
];
const VIEW_IDS = [].concat(...NAV_GROUPS.map(g => g.views.map(v => v[0])));
const navLast = {}; // the page last opened in each section, so a section tab brings you back to it

function renderNav(id) {
  const main = document.getElementById('nav-main');
  const sub = document.getElementById('nav-sub');
  if (!main || !sub) return;
  const group = NAV_GROUPS.find(g => g.views.some(v => v[0] === id)) || NAV_GROUPS[0];
  navLast[group.id] = id;
  main.innerHTML = NAV_GROUPS.map(g => `<a href="#${navLast[g.id] || g.views[0][0]}" data-group="${g.id}"${g === group ? ' class="on" aria-current="true"' : ''}>${esc(g.label)}</a>`).join('');
  // A section with one page needs no second row of links.
  sub.innerHTML = group.views.length < 2 ? '' : group.views.map(([v, t]) => `<a href="#${v}" data-nav="${v}"${v === id ? ' class="on" aria-current="page"' : ''}>${esc(t)}</a>`).join('');
}

function route() {
  const raw = (location.hash || '#overview').slice(1);
  const id = VIEW_IDS.includes(raw) ? raw : 'overview';
  document.querySelectorAll('section.view').forEach(s => { s.hidden = s.id !== id; });
  renderNav(id);
  try { sessionStorage.setItem('homelab-nav', JSON.stringify(navLast)); } catch (e) { /* not kept */ }
  window.scrollTo(0, 0);
}

// On a phone (720 px wide or less) the AI switch and the section links move into a drawer that opens from the Menu
// button; the row of pages in the open section stays on the page. Wider, they go back where they were.
function initNavDrawer() {
  const btn = document.getElementById('nav-open'), dr = document.getElementById('navdrawer'), body = document.getElementById('navdrawer-body');
  const sw = document.querySelector('header.top .aiswitch'), main = document.getElementById('nav-main');
  if (!btn || !dr || !body || !sw || !main || !window.matchMedia) return;
  const mq = matchMedia('(max-width: 720px)'), homeSw = document.createComment('ai switch'), homeMain = document.createComment('sections');
  sw.before(homeSw); main.before(homeMain);
  const open = on => {
    document.body.classList.toggle('nav-open', on); btn.setAttribute('aria-expanded', on);
    if (on) { const a = main.querySelector('a.on') || main.querySelector('a'); if (a) a.focus({ preventScroll: true }); } else if (dr.contains(document.activeElement)) btn.focus({ preventScroll: true });
  };
  const place = () => { if (mq.matches) body.append(sw, main); else { homeSw.after(sw); homeMain.after(main); open(false); } };
  if (mq.addEventListener) mq.addEventListener('change', place); else mq.addListener(place);
  place();
  btn.addEventListener('click', () => open(!document.body.classList.contains('nav-open')));
  dr.addEventListener('click', ev => { if (ev.target.closest('[data-navclose], a')) open(false); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.body.classList.contains('nav-open')) open(false); });
}

function init() {
  initNavDrawer();
  applyAI();
  const t = document.getElementById('ai-toggle');
  if (t) t.addEventListener('change', () => setAI(t.checked));
  VIEW_INITS.forEach(f => f());
  try { Object.assign(navLast, JSON.parse(sessionStorage.getItem('homelab-nav') || '{}')); } catch (e) { /* start fresh */ }
  window.addEventListener('hashchange', route);
  route();
}
