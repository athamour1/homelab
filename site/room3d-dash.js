// Grafana-style dashboards for the TV wall outside the glass, drawn on canvases: the SIEM with a globe of the
// connections coming in from outside, the production Kubernetes cluster, and the board round the CCTV feeds.
// The numbers are a simulation that follows the scene's load and status; nothing here reads a real system.

// Land on a 2° grid, 180 × 90 cells, row 0 at 89°N and column 0 at 179°W, one bit per cell: rasterised from Natural
// Earth's 1:110m land, which is in the public domain.
const LAND_B64 = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAfAP8HAAAAAAAAAAAAAAAAAAAAAAD4//z//wcAAAAAAAACAAAAAAAAAAAAxvvx//8PAPgHAAAA8AMAAAAAAAAAwALkx////wEAFgAAAABgAAAAAAAAAAD43T8A//8PAAAAADwA/n8AvAEAAAAA8JHtD8D/fwAAAAAwAPz//wMBABCAAYD90/4D/P8HAAAcgIP///9//xOAAP/f/3+/+cD/PwAA+A8Av///////v3/4/////58++B8AAOD/1//7////////z/////+/+IM/wAcA39f//////////w/x/////wk88AEQAPz+////////////gP////8HeAAeAADw9///////////9wDgBf//f4AnAAAAAH/8/////////0cAACiA//8f+AcAAIBB4/////////8ADwAQAPD//5//AQAAHBz/////////A3gAAACA/v///T8AAGDz//////////8DAwAAAMD/////AwAAuP//////////LxAAAAAA/P///2IAAAD+//////////8CAAAAAAD///8/CQAA8P//////////JwAAAAAA8P///wcAAAD+/v3z/////z8AAAAAAAD///8HAAAA/tkPvP//////MQAAAAAA8P//fwAAAOBH//7n/////wcBAAAAAAD///8BAAAAPkT7f/////81EAAAAAAA8P//DwAAAODhk//n////f8YAAAAAAAD+//8AAAAA+AdE//////8jDwAAAAAAgP//AwAAAMD/APj/////PzgAAAAAAAD4/x8AAAAA/n/v//////8HAAAAAAAAAP8fAwAAAOD////7////fwAAAAAAAADwHzAAAACA////f/////8DAAAAAAAAAPwBAgAAAPz///ev////PwAAAAAAAABAHzAAAADA/////g////8EAAAAAAAAAOBhDAAAAP7///9/4D//AwAAAAAAAAAAPgMGAADA/////Qf84BcAAAAAAAAAAIA/AAAAAPz//58fwAf+QAAAAAAAAAAAgA8AAADg////+wA4gA8EAAAAAAAAAADgAAAAAP7///8BgAP4wQAAAAAAAAAAAAgPAADA////zwA4gA4QAAAAAAAAAACA9Q8AAPj///8HAAVIAAEAAAAAAAAAAKD/AQCA////fwBAgAAQAAAAAAAAAAAA+P8AAODz//8DAAA0GAAAAAAAAAAAAID/HwAAAPz/HwAAwMMBAAAAAAAAAAAA/P8BAADA//8AAAA4XwIAAAAAAAAAAOD/fwAAAPz/BwAAAPOBAQAAAAAAAAAA/v8/AACA/z8AAABwbtQBAAAAAAAAAOD//w8AAPj/AwAAAAYMfgIAAAAAAAAA/v//AQAA/z8AAACAA4CPAQAAAAAAAMD//w8AAPD/AwAAAIARsEAAAAAAAAAA+P//AAAA/z8AAAAAAAAABAAAAAAAAID//wcAAPD/QwAAAACAIwAAAAAAAAAA8P9/AAAA/z8EAAAAAD8GIAAAAAAAAAD+/wMAAPD/cwAAAAD4dwCCAAAAAAAAgP8/AAAA/w8HAAAAgP8HAAAAAAAAAAD4/wMAAPD/MAAAAAD//wEBAAAAAAAAgP8fAAAA/o8DAAAA+P8fAAAAAAAAAAD8PwAAAOB/EAAAAMD//wMAAAAAAAAAwP8DAAAA/gMAAAAA/P9/AAAAAAAAAAD8HwAAAMA/AAAAAID//wcAAAAAAAAAwP8BAAAA/AEAAAAA+P9/AAAAAAAAAAD8DwAAAIAPAAAAAAAf/gMAAAAAAAAAwH8AAAAACAAAAAAAGOAfAAEAAAAAAAD+AwAAAAAAAAAAAAAA8AEgAAAAAAAA4B8AAAAAAAAAAAAAAAAGAAYAAAAAAAB+AAAAAAAAAAAAAAAAwAAwAAAAAAAA4AMAAAAAAAAAAAAAAAAMgAEAAAAAAAAfAAAAAAAAAAAAAAAAAAAMAAAAAAAA8AEAAAAAAAAAAAAAAAAAQAAAAAAAAAAPAAAAAAAAAAABAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAB4AEDwn/8HAAAAAAAAAAAwAAAAAACA/P/h/////w8AAAAAAAAAwAcAAAD4////z///////PwAAAAAAPALwAACA//////////////8HAADw/6///wcAAP7/////////////HwAA+P////8HAID///////////////8AAPv/////BwAO////////////////HwAA8P/////nePD//////////////z8AAOD/////////////////////////H/Af+P//////////////////////////////////////////////////////////////////////////////////////';
const D2R = Math.PI / 180;
// the land as unit vectors, thinned towards the poles so the dots sit about evenly
const LAND = (() => {
  const s = atob(LAND_B64), out = [];
  for (let i = 0; i < 180 * 90; i++) {
    if (!(s.charCodeAt(i >> 3) >> (i & 7) & 1)) continue;
    const r = Math.floor(i / 180), c = i % 180, lat = (89 - r * 2) * D2R, lon = (-179 + c * 2) * D2R;
    const step = Math.max(1, Math.round(1 / Math.max(0.15, Math.cos(lat))));
    if (c % step) continue;
    out.push(vec(lat, lon));
  }
  return out;
})();
function vec(lat, lon) { return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; }

const F = (px, w = 400) => `${w} ${px}px Ubuntu, "Helvetica Neue", Arial, sans-serif`;
const K = { bg: '#111217', panel: '#181b1f', edge: '#2a2d32', grid: '#25282d', txt: '#d8d9da', mute: '#8e8e8e', blue: '#5794f2', green: '#73bf69', orange: '#ff9830', red: '#f2495c', purple: '#b877d9', yellow: '#fade2a' };
const clock = () => new Date().toLocaleTimeString('en-GB');
const rnd = (a, b) => a + Math.random() * (b - a);
function head(g, W, H, title, right) {
  g.fillStyle = K.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = K.txt; g.font = F(22, 500); g.textAlign = 'left'; g.fillText(title, 24, 34);
  g.font = F(15); g.fillStyle = K.mute; g.textAlign = 'right'; g.fillText(right, W - 24, 32); g.textAlign = 'left';
}
function panel(g, x, y, w, h, title) {
  g.fillStyle = K.panel; g.fillRect(x, y, w, h); g.strokeStyle = K.edge; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (title) { g.fillStyle = K.txt; g.font = F(15, 500); g.textAlign = 'left'; g.fillText(title, x + 12, y + 24); }
}
function stat(g, x, y, w, h, title, value, col, fill) {
  panel(g, x, y, w, h, title);
  if (fill) { g.fillStyle = col; g.fillRect(x + 1, y + 34, w - 2, h - 35); g.fillStyle = '#fff'; } else g.fillStyle = col;
  g.font = F(value.length > 9 ? 26 : 34, 500); g.textAlign = 'center'; g.fillText(value, x + w / 2, y + h - 20); g.textAlign = 'left';
}
// a time series panel: lines with a soft fill, a grid and a legend
function chart(g, x, y, w, h, title, list, unit, fixed) {
  panel(g, x, y, w, h, title);
  const px0 = x + 50, px1 = x + w - 14, py0 = y + 42, py1 = y + h - 30, all = list.flatMap(s => s.v);
  let lo = fixed ? fixed[0] : Math.min(...all), hi = fixed ? fixed[1] : Math.max(...all);
  if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
  if (!fixed) { const pad = Math.max(0.5, (hi - lo) * 0.2); lo = Math.max(0, Math.floor(lo - pad)); hi = Math.ceil(hi + pad); }
  g.font = F(12); g.strokeStyle = K.grid; g.fillStyle = K.mute; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const yy = py1 - (py1 - py0) * k / 4, v = lo + (hi - lo) * k / 4;
    g.beginPath(); g.moveTo(px0, yy); g.lineTo(px1, yy); g.stroke();
    g.textAlign = 'right'; g.fillText((Math.abs(v) < 10 && hi - lo < 10 ? v.toFixed(1) : Math.round(v)) + unit, px0 - 6, yy + 4);
  }
  g.textAlign = 'left'; ['-3m', '-2m', '-1m', 'now'].forEach((l, k) => g.fillText(l, px0 + (px1 - px0) * k / 3 - (k === 3 ? 22 : 8), py1 + 18));
  list.forEach(s => {
    if (s.v.length < 2) return;
    const pts = s.v.map((v, k) => [px1 - (px1 - px0) * (s.v.length - 1 - k) / 89, py1 - (py1 - py0) * Math.max(0, Math.min(1, (v - lo) / (hi - lo)))]);
    const grd = g.createLinearGradient(0, py0, 0, py1); grd.addColorStop(0, s.c + '50'); grd.addColorStop(1, s.c + '00');
    g.beginPath(); g.moveTo(pts[0][0], py1); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(pts[pts.length - 1][0], py1); g.closePath(); g.fillStyle = grd; g.fill();
    g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = s.c; g.lineWidth = 2.2; g.stroke();
  });
  let lx = x + w - 14; g.font = F(13); g.textAlign = 'right';
  list.slice().reverse().forEach(s => { g.fillStyle = K.txt; g.fillText(s.name, lx, y + 24); lx -= g.measureText(s.name).width + 8; g.fillStyle = s.c; g.fillRect(lx - 14, y + 16, 14, 4); lx -= 26; });
  g.textAlign = 'left';
}
const push = (a, v, n = 90) => { a.push(v); if (a.length > n) a.shift(); };

// ---------- the SIEM: connections from the internet to the Hetzner ingress, and the alerts they raise ----------
const CITIES = [ // name, country, latitude, longitude, how often
  ['Frankfurt', 'Germany', 50.1, 8.7, 6], ['Amsterdam', 'Netherlands', 52.4, 4.9, 6], ['London', 'United Kingdom', 51.5, -0.1, 4],
  ['Paris', 'France', 48.9, 2.4, 3], ['Ashburn', 'United States', 39.0, -77.5, 8], ['Dallas', 'United States', 32.8, -96.8, 3],
  ['San Jose', 'United States', 37.3, -121.9, 4], ['São Paulo', 'Brazil', -23.5, -46.6, 3], ['Moscow', 'Russia', 55.8, 37.6, 4],
  ['Beijing', 'China', 39.9, 116.4, 5], ['Shanghai', 'China', 31.2, 121.5, 4], ['Singapore', 'Singapore', 1.35, 103.8, 4],
  ['Mumbai', 'India', 19.1, 72.9, 3], ['Seoul', 'South Korea', 37.6, 127.0, 3], ['Tokyo', 'Japan', 35.7, 139.7, 2],
  ['Hanoi', 'Vietnam', 21.0, 105.8, 3], ['Tehran', 'Iran', 35.7, 51.4, 2], ['Lagos', 'Nigeria', 6.5, 3.4, 2],
  ['Johannesburg', 'South Africa', -26.2, 28.0, 1], ['Sydney', 'Australia', -33.9, 151.2, 1], ['Bucharest', 'Romania', 44.4, 26.1, 3],
  ['Istanbul', 'Türkiye', 41.0, 29.0, 3], ['Athens', 'Greece', 38.0, 23.7, 4], ['Warsaw', 'Poland', 52.2, 21.0, 2], ['Toronto', 'Canada', 43.7, -79.4, 2],
].map(([name, country, lat, lon, w]) => ({ name, country, v: vec(lat * D2R, lon * D2R), w }));
const HZ = { name: 'Hetzner ingress', v: vec(50.48 * D2R, 12.37 * D2R) }, HOME = { name: 'Home', v: vec(38.0 * D2R, 23.4 * D2R) };
const SIGS = [
  ['high', 'ET SCAN Inbound SSH brute force'], ['medium', 'ET SCAN Nmap SYN scan'], ['high', 'CrowdSec: HTTP brute force on sign-in'],
  ['medium', 'ET WEB_SERVER WordPress login probe'], ['low', 'SURICATA TLS invalid SNI'], ['high', 'ET EXPLOIT Path traversal in URI'],
  ['medium', 'CrowdSec: bad user agent'], ['low', 'ET INFO Internet scanner'], ['high', 'Wazuh: many failed logins on mail'],
  ['medium', 'ET SCAN Mass scan from a known scanner'],
];
const siem = { arcs: [], alerts: [], perMin: [], blocked: 1840, allowed: 9620, high: 3, last: 0 };
const pickCity = () => { let r = Math.random() * CITIES.reduce((a, c) => a + c.w, 0); for (const c of CITIES) { r -= c.w; if (r <= 0) return c; } return CITIES[0]; };
function siemTick(now, load) {
  if (!siem.last) for (let k = 0; k < 6; k++) { // a few alerts from the last ten minutes, so the list is not empty at first
    const [sev, sig] = SIGS[Math.floor(Math.random() * SIGS.length)];
    siem.alerts.push({ t: new Date(now - (k + 1) * rnd(40, 110) * 1000), sev, sig, from: pickCity() });
  }
  const n = Math.round(rnd(3, 7) + load * 3);
  for (let k = 0; k < n; k++) {
    const from = pickCity(), blocked = Math.random() < 0.38;
    siem.arcs.push({ from, blocked, born: now - rnd(0, 1800), life: rnd(4500, 8000) });
    if (blocked) siem.blocked++; else siem.allowed++;
    if (blocked && Math.random() < 0.18) {
      const [sev, sig] = SIGS[Math.floor(Math.random() * SIGS.length)];
      siem.alerts.unshift({ t: new Date(), sev, sig, from }); if (sev === 'high') siem.high++;
      if (siem.alerts.length > 12) siem.alerts.pop();
    }
  }
  siem.arcs = siem.arcs.filter(a => now - a.born < a.life).slice(-160);
  push(siem.perMin, Math.round(rnd(180, 260) + load * 140 + Math.sin(now / 50000) * 30));
}
export function drawSiem(c, s, now = Date.now()) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  if (now - siem.last > 1500) { siemTick(now, s.load); siem.last = now; }
  head(g, W, H, 'Security Onion  /  Connections from outside', `Last 1 hour   ·   refresh 2s   ·   ${clock()}`);
  const sw = (W - 32 - 4 * 12) / 5, per = siem.perMin[siem.perMin.length - 1] || 0;
  [['Connections / min', String(per), K.blue], ['Blocked (1h)', siem.blocked.toLocaleString('en-GB'), K.red], ['Allowed (1h)', siem.allowed.toLocaleString('en-GB'), K.green],
   ['High alerts (24h)', String(siem.high), siem.high > 6 ? K.red : K.orange], ['WireGuard tunnels', '2 / 2 up', K.green, true]]
    .forEach(([t, v, col, fill], i) => stat(g, 16 + i * (sw + 12), 56, sw, 94, t, v, col, fill));
  // the globe: an orthographic view that drifts slowly, land as dots, each connection an arc to the ingress
  const gx = 16, gy = 162, gw = 640, gh = H - gy - 16; panel(g, gx, gy, gw, gh, 'Connections by source (live)');
  const cx = gx + gw / 2, cy = gy + 24 + (gh - 24) / 2, R = Math.min(gw, gh - 24) / 2 - 22;
  const lon0 = (18 + 22 * Math.sin(now / 45000)) * D2R, lat0 = 30 * D2R, sl = Math.sin(lat0), cl = Math.cos(lat0), so = Math.sin(lon0), co = Math.cos(lon0);
  const rot = v => { const x = v[0] * co + v[1] * so, y = -v[0] * so + v[1] * co, z = v[2]; return [y, cl * z - sl * x, sl * z + cl * x]; }; // [east, north, towards you]
  const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.12); glow.addColorStop(0, 'rgba(87,148,242,.25)'); glow.addColorStop(1, 'rgba(87,148,242,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, 7); g.fill();
  const sea = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R); sea.addColorStop(0, '#1d2c44'); sea.addColorStop(1, '#0d1420');
  g.fillStyle = sea; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(120,150,200,.12)'; g.lineWidth = 1; // the graticule: every 30°
  for (let la = -60; la <= 60; la += 30) { g.beginPath(); let on = false; for (let lo = -180; lo <= 180; lo += 4) { const p = rot(vec(la * D2R, lo * D2R)); if (p[2] > 0) { const X = cx + p[0] * R, Y = cy - p[1] * R; on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; } else on = false; } g.stroke(); }
  for (let lo = -180; lo < 180; lo += 30) { g.beginPath(); let on = false; for (let la = -88; la <= 88; la += 4) { const p = rot(vec(la * D2R, lo * D2R)); if (p[2] > 0) { const X = cx + p[0] * R, Y = cy - p[1] * R; on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; } else on = false; } g.stroke(); }
  for (const v of LAND) { const p = rot(v); if (p[2] <= 0.02) continue; g.fillStyle = `rgba(150,185,235,${(0.25 + 0.6 * p[2]).toFixed(2)})`; g.fillRect(cx + p[0] * R - 1.3, cy - p[1] * R - 1.3, 2.6, 2.6); }
  // a great-circle arc from a to b, lifted off the surface in the middle; drawn where it faces you
  const arc = (a, b, col, width, head, frac = 1) => {
    const ra = rot(a), rb = rot(b), dot = Math.max(-1, Math.min(1, ra[0] * rb[0] + ra[1] * rb[1] + ra[2] * rb[2])), ang = Math.acos(dot), sn = Math.sin(ang) || 1, lift = 0.08 + 0.22 * Math.min(1, ang / 1.4);
    const at = t => { const k0 = Math.sin((1 - t) * ang) / sn, k1 = Math.sin(t * ang) / sn, h = 1 + lift * Math.sin(Math.PI * t); return [(ra[0] * k0 + rb[0] * k1) * h, (ra[1] * k0 + rb[1] * k1) * h, (ra[2] * k0 + rb[2] * k1) * h]; };
    const seen = p => p[2] > 0 || p[0] * p[0] + p[1] * p[1] > 1;
    g.strokeStyle = col; g.lineWidth = width; g.beginPath(); let on = false;
    for (let k = 0; k <= 28; k++) { const t = k / 28 * frac, p = at(t); if (seen(p)) { const X = cx + p[0] * R, Y = cy - p[1] * R; on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; } else on = false; }
    g.stroke();
    if (head) { const p = at(frac); if (seen(p)) { g.fillStyle = col; g.beginPath(); g.arc(cx + p[0] * R, cy - p[1] * R, 3.2, 0, 7); g.fill(); } }
  };
  for (const a of siem.arcs) {
    const age = (now - a.born) / a.life, frac = Math.min(1, age * 1.8), fade = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
    arc(a.from.v, HZ.v, a.blocked ? `rgba(242,73,92,${(0.75 * fade).toFixed(2)})` : `rgba(115,191,105,${(0.7 * fade).toFixed(2)})`, 1.6, frac < 1, frac);
  }
  arc(HZ.v, HOME.v, 'rgba(87,148,242,.95)', 3, false);
  [[HZ, K.yellow], [HOME, K.blue]].forEach(([m, col]) => { const p = rot(m.v); if (p[2] <= 0) return; const X = cx + p[0] * R, Y = cy - p[1] * R; g.fillStyle = col; g.beginPath(); g.arc(X, Y, 5, 0, 7); g.fill(); g.strokeStyle = '#0d1420'; g.lineWidth = 2; g.stroke(); g.font = F(13, 500); g.fillStyle = '#eef0f2'; g.fillText(m.name, X + 9, Y + 4); });
  g.font = F(12); [[K.red, 'Blocked'], [K.green, 'Allowed to HAProxy'], [K.blue, 'WireGuard to home']].forEach(([col, l], k) => { const x = gx + 14 + k * 160, y = gy + gh - 16; g.fillStyle = col; g.fillRect(x, y - 8, 14, 4); g.fillStyle = K.txt; g.fillText(l, x + 20, y - 3); });
  // top sources over the arcs on screen, and the latest alerts
  const rx = gx + gw + 12, rw = W - rx - 16;
  panel(g, rx, gy, rw, 236, 'Top sources (live)');
  const byC = {}; siem.arcs.forEach(a => { byC[a.from.country] = (byC[a.from.country] || 0) + 1; });
  const top = Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = top.length ? top[0][1] : 1;
  top.forEach(([cn, n], k) => { const y = gy + 44 + k * 31; g.fillStyle = K.txt; g.font = F(14); g.fillText(cn, rx + 14, y + 13); g.fillStyle = K.grid; g.fillRect(rx + 160, y, rw - 230, 18); g.fillStyle = K.blue; g.fillRect(rx + 160, y, (rw - 230) * n / mx, 18); g.textAlign = 'right'; g.fillStyle = K.txt; g.fillText(String(n), rx + rw - 14, y + 14); g.textAlign = 'left'; });
  const ay = gy + 248, ah = H - ay - 16; panel(g, rx, ay, rw, ah, 'Latest alerts');
  g.font = F(12); g.fillStyle = K.mute; ['Time', 'Severity', 'Signature', 'Source'].forEach((h, k) => g.fillText(h, rx + [14, 86, 170, rw - 110][k], ay + 48));
  const SC = { high: K.red, medium: K.orange, low: K.blue };
  siem.alerts.slice(0, 8).forEach((a, k) => {
    const y = ay + 72 + k * 29; g.fillStyle = k % 2 ? '#1c1f24' : '#20242a'; g.fillRect(rx + 6, y - 17, rw - 12, 26);
    g.fillStyle = K.mute; g.font = F(12); g.fillText(a.t.toLocaleTimeString('en-GB'), rx + 14, y);
    g.fillStyle = SC[a.sev]; g.fillRect(rx + 86, y - 12, 64, 17); g.fillStyle = '#fff'; g.font = F(11, 500); g.fillText(a.sev.toUpperCase(), rx + 91, y + 1);
    g.fillStyle = K.txt; g.font = F(13); const sig = a.sig.length > 40 ? a.sig.slice(0, 39) + '…' : a.sig; g.fillText(sig, rx + 170, y);
    g.fillStyle = K.mute; g.fillText(a.from.name, rx + rw - 110, y);
  });
  if (!siem.alerts.length) { g.fillStyle = K.green; g.font = F(15); g.fillText('No alerts yet.', rx + 14, ay + 80); }
}

// ---------- the production Kubernetes cluster ----------
const CORES = { cp: 4, w: 16, media: 32, gpu: 224 };
const k8s = { cpu: {}, cpuH: [], reqH: [], inH: [], outH: [], last: 0, pods: 0 };
function k8sNodes(ai) {
  const C = typeof K8S_CLUSTERS !== 'undefined' ? K8S_CLUSTERS[0] : null;
  const list = C ? C.hosts.flatMap(h => h.nodes) : [['cp-1', 'cp'], ['cp-2', 'cp'], ['cp-3', 'cp'], ...Array.from({ length: 10 }, (_, i) => [`w-${String(i + 1).padStart(2, '0')}`, 'w']), ['gpu-1', 'gpu', 'on'], ['gpu-2', 'gpu', 'on'], ['media-1', 'media']];
  return list.filter(n => n[2] !== 'on' || ai).map(n => ({ name: n[0], role: n[1] }));
}
export function drawK8s(c, s, ai, now = Date.now()) {
  const g = c.getContext('2d'), W = c.width, H = c.height, nodes = k8sNodes(ai);
  if (now - k8s.last > 1500) {
    k8s.last = now;
    nodes.forEach(n => { const base = n.role === 'cp' ? 0.22 : n.role === 'gpu' ? 0.35 + 0.4 * s.load : n.role === 'media' ? 0.3 : 0.38 + 0.3 * s.load, v = k8s.cpu[n.name] ?? base; k8s.cpu[n.name] = Math.max(0.03, Math.min(0.98, v + (base - v) * 0.3 + rnd(-0.05, 0.05))); });
    const total = nodes.reduce((a, n) => a + CORES[n.role], 0), used = nodes.reduce((a, n) => a + CORES[n.role] * k8s.cpu[n.name], 0);
    push(k8s.cpuH, used); push(k8s.reqH, total * (0.55 + 0.05 * s.load)); push(k8s.inH, rnd(1.2, 2.2) + 3 * s.load); push(k8s.outH, rnd(0.6, 1.4) + 1.6 * s.load);
    k8s.pods = 412 + (ai ? 26 : 0) + Math.round(rnd(-3, 3));
  }
  const total = nodes.reduce((a, n) => a + CORES[n.role], 0), used = k8s.cpuH[k8s.cpuH.length - 1] || 0, cpuPct = Math.round(100 * used / total);
  const memPct = Math.round(52 + 14 * s.load + rnd(-1, 1)), pending = s.load && Math.random() < 0.5 ? 2 : 0, faults = s.issues.filter(i => i.level === 'fault').length;
  head(g, W, H, 'Kubernetes  /  prod  ·  Talos 1.14', `Last 3 minutes   ·   refresh 2s   ·   ${clock()}`);
  const sw = (W - 32 - 5 * 12) / 6;
  [['Nodes ready', `${nodes.length} / ${nodes.length}`, K.green, true], ['Pods running', String(k8s.pods), K.blue], ['Pending', String(pending), pending ? K.orange : K.green],
   ['CPU used', cpuPct + ' %', cpuPct > 80 ? K.red : cpuPct > 60 ? K.orange : K.blue], ['Memory used', memPct + ' %', memPct > 80 ? K.red : memPct > 65 ? K.orange : K.blue],
   ['Argo CD', faults ? `${61 - faults} / 61 synced` : '61 synced', faults ? K.orange : K.green]]
    .forEach(([t, v, col, fill], i) => stat(g, 16 + i * (sw + 12), 56, sw, 94, t, v, col, fill));
  // CPU by node, as bar gauges
  const bx = 16, by = 162, bw = 430, bh = H - by - 16; panel(g, bx, by, bw, bh, 'CPU by node');
  const rh = Math.min(30, (bh - 44) / nodes.length);
  nodes.forEach((n, k) => {
    const y = by + 40 + k * rh, v = k8s.cpu[n.name] || 0, col = v > 0.85 ? K.red : v > 0.7 ? K.orange : n.role === 'gpu' ? K.purple : K.green;
    g.fillStyle = K.txt; g.font = F(13); g.fillText(n.name, bx + 14, y + rh * 0.62);
    g.fillStyle = K.grid; g.fillRect(bx + 90, y + rh * 0.2, bw - 160, rh * 0.6); g.fillStyle = col; g.fillRect(bx + 90, y + rh * 0.2, (bw - 160) * v, rh * 0.6);
    g.textAlign = 'right'; g.fillStyle = col; g.fillText(Math.round(v * 100) + ' %', bx + bw - 14, y + rh * 0.62); g.textAlign = 'left';
  });
  const rx = bx + bw + 12, rw = W - rx - 16;
  chart(g, rx, by, rw, 262, 'Cluster CPU (cores)', [{ name: 'Used', c: K.green, v: k8s.cpuH }, { name: 'Requested', c: K.yellow, v: k8s.reqH }], '', [0, Math.ceil(total / 50) * 50]);
  const ny = by + 274, nh = H - ny - 16, nw = rw - 12 - 300;
  chart(g, rx, ny, nw, nh, 'Network (Gb/s)', [{ name: 'In', c: K.blue, v: k8s.inH }, { name: 'Out', c: K.purple, v: k8s.outH }], '');
  // Ceph RBD usage as a gauge, and a few counts
  const cx0 = rx + nw + 12; panel(g, cx0, ny, 300, nh, 'Ceph RBD (51 TB usable)');
  const pct = 0.36 + 0.02 * Math.sin(now / 90000), gx = cx0 + 150, gy = ny + 128, gr = 70;
  g.lineWidth = 16; g.strokeStyle = K.grid; g.beginPath(); g.arc(gx, gy, gr, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
  g.strokeStyle = pct > 0.7 ? K.red : pct > 0.6 ? K.orange : K.green; g.beginPath(); g.arc(gx, gy, gr, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * pct)); g.stroke();
  g.fillStyle = K.txt; g.font = F(28, 500); g.textAlign = 'center'; g.fillText(Math.round(pct * 100) + ' %', gx, gy + 10);
  g.font = F(13); g.fillStyle = K.mute; g.fillText(`${(51 * pct).toFixed(1)} TB used`, gx, gy + 34);
  g.fillText(`PVCs bound 148   ·   restarts (1h) ${faults + (s.load ? 1 : 0)}`, gx, ny + nh - 16); g.textAlign = 'left';
}

// ---------- the CCTV board: a header and four panels; the scene lays the camera feeds over the panels ----------
// where each feed goes on the 1280 × 720 board, in pixels
export const CCTV_FEEDS = [0, 1, 2, 3].map(i => {
  const pw = (1280 - 32 - 12) / 2, ph = (720 - 56 - 16 - 12) / 2, x = 16 + (i % 2) * (pw + 12), y = 56 + Math.floor(i / 2) * (ph + 12);
  return { x: x + 6, y: y + 34, w: pw - 12, h: ph - 40, panel: [x, y, pw, ph] };
});
// four feeds at a time: names, the four cameras' names; first, the first one's number (from 1); total, how many there are
export function drawCctv(c, names, first, total, now = Date.now()) {
  const g = c.getContext('2d'), W = c.width, H = c.height, t = clock(), rec = Math.floor(now / 1000) % 2 === 0;
  head(g, W, H, `CCTV  /  ${total} cameras  /  ${first}–${first + names.length - 1}`, `next four every minute or on click   ·   ${t}`);
  CCTV_FEEDS.forEach((f, i) => {
    const [x, y, w, h] = f.panel; panel(g, x, y, w, h, names[i] ? `CAM ${String(first + i).padStart(2, '0')} · ${names[i]}` : '');
    g.fillStyle = '#05060a'; g.fillRect(f.x, f.y, f.w, f.h);
    g.font = F(13, 500); g.textAlign = 'right'; g.fillStyle = K.mute; g.fillText(t, x + w - 12, y + 24);
    const tw = g.measureText(t).width; g.fillStyle = rec ? K.red : '#5a1d24'; g.beginPath(); g.arc(x + w - 12 - tw - 50, y + 19, 5, 0, 7); g.fill();
    g.fillStyle = rec ? K.red : K.mute; g.fillText('REC', x + w - 12 - tw - 12, y + 24); g.textAlign = 'left';
  });
}

// ---------- the aisle monitors: one on the cold aisle's side wall, one on the hot side's back wall ----------
const RK = { ok: '#3d8eff', warn: '#ff8833', fault: '#f2495c' };
const aisle = { hot: [], kw: [], last: 0 };
// a rough share of the room's power for each device: GPU servers far above the rest, then servers, then the network
const weight = d => (d.kind === 'patch' ? 0 : /HGX|B300|B200|H200|H100|GPU/i.test(d.name) ? 12 * d.h : d.kind === 'server' ? 1.2 * d.h : /switch|router|firewall|net/i.test(d.kind) ? 0.35 * d.h : 0.5 * d.h);
const rackState = (r, s) => { const is = s.issues.filter(i => i.rack === r.id); return { is, worst: is.some(i => i.level === 'fault') ? 'fault' : is.length ? 'warn' : 'ok' }; };
// cold aisle: inlet temperatures, cooling, and every rack's units in their LED colours
export function drawColdAisle(c, s, racks, doorOpen) {
  const g = c.getContext('2d'), W = c.width, H = c.height, t = Date.now() / 1000;
  head(g, W, H, 'Cold aisle  /  inlet and racks', `refresh 2s   ·   ${clock()}`);
  const sw = (W - 32 - 4 * 12) / 5, rh = 45 + 2 * Math.sin(t / 53);
  [['Inlet (average)', s.cold.toFixed(1) + ' °C', s.cold > 27 ? K.red : s.cold > 25 ? K.orange : K.blue],
   ['Humidity', Math.round(rh) + ' % RH', K.blue], ['Cooling', '2 / 2 running', K.green, true],
   ['Containment', doorOpen ? 'Door open' : 'Closed', doorOpen ? K.orange : K.green, true],
   ['Racks', s.worst === 'ok' ? 'All OK' : s.worst === 'warn' ? 'Warning' : 'Fault', RK[s.worst], true]]
    .forEach(([ti, v, col, fill], i) => stat(g, 16 + i * (sw + 12), 56, sw, 94, ti, v, col, fill));
  const n = Math.max(1, racks.length), pw = (W - 32 - (n - 1) * 12) / n, py = 162, ph = H - py - 16;
  racks.forEach((r, k) => {
    const x = 16 + k * (pw + 12), { is, worst } = rackState(r, s);
    panel(g, x, py, pw, ph, r.name);
    g.fillStyle = RK[worst]; g.beginPath(); g.arc(x + pw - 20, py + 19, 7, 0, 7); g.fill();
    // the units, bottom to top, coloured like the LED strip on the rack's left rail
    const sx = x + 16, sy0 = py + 40, sh = ph - 56, cell = sh / r.units, lv = new Map(is.map(i => [i.id, i.level]));
    g.fillStyle = '#0d0f12'; g.fillRect(sx - 3, sy0 - 3, 30, sh + 6);
    r.devices.forEach(d => { const col = d.kind === 'patch' ? '#3a3f47' : RK[lv.get(d.id) || 'ok']; g.fillStyle = col; g.fillRect(sx, sy0 + sh - (d.u - 1 + d.h) * cell + 1, 24, d.h * cell - 2); });
    g.fillStyle = K.mute; g.font = F(11); g.fillText(`U${r.units}`, sx + 32, sy0 + 8); g.fillText('U1', sx + 32, sy0 + sh);
    // inlet sensors: top, middle and bottom of the door
    const tx = sx + 76; g.font = F(13); g.fillStyle = K.mute; g.fillText('Inlet', tx, py + 52);
    [['Top', 0.7], ['Middle', 0.3], ['Bottom', -0.2]].forEach(([l, off], j) => {
      const v = s.cold + off + 0.15 * Math.sin(t / 17 + k + j), y = py + 80 + j * 32, col = v > 27 ? K.red : v > 25 ? K.orange : K.green;
      g.fillStyle = K.txt; g.font = F(15); g.fillText(l, tx, y); g.fillStyle = col; g.font = F(17, 500); g.textAlign = 'right'; g.fillText(v.toFixed(1) + ' °C', x + pw - 14, y); g.textAlign = 'left';
    });
    const used = r.devices.filter(d => d.kind !== 'patch').length; g.fillStyle = K.mute; g.font = F(13); g.fillText(`${used} devices · ${is.length ? is.length + ' need a look' : 'all OK'}`, tx, py + 196);
    is.slice(0, 7).forEach((i, j) => {
      const y = py + 228 + j * 40; g.fillStyle = '#20242a'; g.fillRect(tx - 6, y - 18, x + pw - tx - 8, 34);
      g.fillStyle = RK[i.level]; g.fillRect(tx - 6, y - 18, 4, 34);
      g.fillStyle = K.txt; g.font = F(13, 500); const nm = `U${i.u} ${i.name}`; g.fillText(nm.length > 30 ? nm.slice(0, 29) + '…' : nm, tx + 4, y - 3);
      g.fillStyle = K.mute; g.font = F(12); g.fillText(i.issue.length > 34 ? i.issue.slice(0, 33) + '…' : i.issue, tx + 4, y + 12);
    });
  });
}
// hot aisle: exhaust temperatures, power by rack and by phase, and the last few minutes
export function drawHotAisle(c, s, racks, ai) {
  const g = c.getContext('2d'), W = c.width, H = c.height, now = Date.now(), t = now / 1000;
  if (now - aisle.last > 1500) { aisle.last = now; push(aisle.hot, s.hot); push(aisle.kw, s.kw); }
  head(g, W, H, 'Hot aisle  /  exhaust and power', `refresh 2s   ·   ${clock()}`);
  const sw = (W - 32 - 4 * 12) / 5, dT = s.hot - s.cold;
  [['Exhaust (average)', s.hot.toFixed(1) + ' °C', s.hot > 45 ? K.red : s.hot > 40 ? K.orange : K.orange],
   ['IT power', s.kw.toFixed(1) + ' kW', K.blue], ['ΔT across racks', dT.toFixed(1) + ' K', K.blue],
   ['UPS A + B', 'Online', K.green, true], ['Heat to remove', (s.kw * 1.04).toFixed(1) + ' kW', K.purple]]
    .forEach(([ti, v, col, fill], i) => stat(g, 16 + i * (sw + 12), 56, sw, 94, ti, v, col, fill));
  // power by rack, split over the two feeds, from each rack's share of the load
  const ws = racks.map(r => r.devices.reduce((a, d) => a + weight(d), 0)), wt = ws.reduce((a, b) => a + b, 0) || 1;
  const kws = ws.map(w => s.kw * w / wt), py = 162, bw = 420, bh = 300; panel(g, 16, py, bw, bh, 'Power by rack (kW)');
  const mx = Math.max(1, ...kws) * 1.15;
  racks.forEach((r, k) => {
    const y = py + 52 + k * Math.min(80, (bh - 70) / Math.max(1, racks.length)), v = kws[k], { worst } = rackState(r, s), len = (bw - 150) * v / mx;
    g.fillStyle = K.txt; g.font = F(14); g.fillText(r.name, 30, y + 15);
    g.fillStyle = K.grid; g.fillRect(110, y, bw - 150, 22); g.fillStyle = K.blue; g.fillRect(110, y, len * 0.52, 22); g.fillStyle = K.purple; g.fillRect(110 + len * 0.52, y, len * 0.48, 22);
    g.fillStyle = RK[worst]; g.fillRect(110 + len + 2, y, 3, 22);
    g.textAlign = 'right'; g.fillStyle = K.txt; g.fillText(v.toFixed(1), bw + 2, y + 16); g.textAlign = 'left';
  });
  g.font = F(12); [[K.blue, 'Feed A (UPS A)'], [K.purple, 'Feed B (UPS B)']].forEach(([col, l], k) => { const x = 30 + k * 160; g.fillStyle = col; g.fillRect(x, py + bh - 22, 14, 4); g.fillStyle = K.txt; g.fillText(l, x + 20, py + bh - 17); });
  // the three phases, in amps at 230 V; the GPU servers sit on L3
  const share = ai ? [0.27, 0.27, 0.46] : [0.4, 0.4, 0.2], amps = share.map(p => s.kw * 1000 * p / 230 + 2 * Math.sin(t / 7));
  const ph0 = py + bh + 12, phH = H - ph0 - 16; panel(g, 16, ph0, bw, phH, 'Phases (A, of 63 A)');
  amps.forEach((a, k) => {
    const y = ph0 + 48 + k * 50, f = Math.max(0, Math.min(1, a / 63)), col = f > 0.85 ? K.red : f > 0.7 ? K.orange : K.green;
    g.fillStyle = K.txt; g.font = F(14); g.fillText('L' + (k + 1), 30, y + 15); g.fillStyle = K.grid; g.fillRect(70, y, bw - 150, 22); g.fillStyle = col; g.fillRect(70, y, (bw - 150) * f, 22);
    g.textAlign = 'right'; g.fillStyle = col; g.fillText(a.toFixed(0) + ' A', bw + 2, y + 16); g.textAlign = 'left';
  });
  // exhaust by rack, and the last minutes of exhaust and power
  const rx = 16 + bw + 12, rw = W - rx - 16; panel(g, rx, py, rw, 150, 'Exhaust by rack');
  const cw = (rw - 24) / Math.max(1, racks.length);
  racks.forEach((r, k) => {
    const v = s.hot + (kws[k] / Math.max(0.1, s.kw / Math.max(1, racks.length)) - 1) * 2.5 + 0.2 * Math.sin(t / 11 + k), x = rx + 12 + k * cw, col = v > 45 ? K.red : v > 40 ? K.orange : K.yellow;
    g.fillStyle = K.mute; g.font = F(14); g.textAlign = 'center'; g.fillText(r.name, x + cw / 2, py + 62);
    g.fillStyle = col; g.font = F(34, 500); g.fillText(v.toFixed(1) + ' °C', x + cw / 2, py + 112); g.textAlign = 'left';
  });
  const cy = py + 162, chH = H - cy - 16, hw = (rw - 12) / 2;
  chart(g, rx, cy, hw, chH, 'Exhaust (°C)', [{ name: 'Hot aisle', c: K.orange, v: aisle.hot }], '');
  chart(g, rx + hw + 12, cy, hw, chH, 'IT power (kW)', [{ name: 'kW', c: K.blue, v: aisle.kw }], '');
}

// ---------- the energy monitor beside the distribution board: what the electricity costs, the solar and the batteries ----------
// A simple model of the plan's system. On the roof, 13.5 kWp feeds the 12 kW hybrid inverter, which carries the UPS-backed
// racks and the house; its 10 kWh battery keeps half its charge for power cuts. On the field, 74.4 kWp in east–west rows and
// the 215 kWh battery sit on the main board and serve every load; the big battery stops at 20 %. The rest of the building's
// roof, about 36 kWp east–west, feeds the main board through its own 25 kW inverter. Nothing is exported.
// Today adds the model up from midnight; the month and the year use the plan's average load and a day for each month.
const doyOf = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const EW = [60, 75, 110, 135, 165, 180, 185, 165, 125, 90, 62, 52].map(v => v * 1350 / 1404); // kWh per kWp per month, east–west at 10°
const FIELD_KWP = 74.4, BIG = 215, BIG_PCS = 125, BIG_FLOOR = 0.2, SMALL = 10, ROOF2_AC = 25;
const roof2Kwp = () => (typeof bldgDefault === 'function' ? bldgDefault().roof.kwp : 36);
function dayShape(h, doy) { // where the sun is in the day: 0 at night, 1 at noon, and the day's length
  const season = Math.cos(2 * Math.PI * (doy - 172) / 365), len = 12 + 2.3 * season, noon = 12.6 + (doy > 88 && doy < 300 ? 1 : 0), rise = noon - len / 2;
  return { x: h <= rise || h >= rise + len ? 0 : Math.sin(Math.PI * (h - rise) / len), len, season };
}
const monthOf = doy => { let m = 0, d = doy; while (m < 11 && d > DAYS[m]) { d -= DAYS[m]; m++; } return m; };
function roofSun(h, doy) { const { x, season } = dayShape(h, doy); return x ? 13.5 * (0.62 + 0.2 * season) * Math.pow(x, 1.3) * (0.86 + 0.1 * Math.sin(h * 1.7 + doy)) : 0; }
function fieldSun(h, doy, kwp = FIELD_KWP) { // the month's energy spread over the day like sin(), which is how east–west rows produce
  const { x, len } = dayShape(h, doy), m = monthOf(doy); if (!x) return 0;
  return kwp * EW[m] / DAYS[m] * x * Math.PI / (2 * len) * (0.9 + 0.1 * Math.sin(h * 1.3 + doy));
}
// one step: the roof feeds the inverter's loads, its small battery bridges them; the field feeds everything, the big
// battery takes the field's surplus and covers the rest of the night; whatever is left comes from the grid
function flows(h, doy, site, st, dtH) {
  const roof = roofSun(h, doy), roof2 = Math.min(ROOF2_AC, fieldSun(h, doy, site.roof2 || 0)), field = fieldSun(h, doy) + roof2, inv = site.inverter;
  let roofUsed = Math.min(roof, inv), small = 0;
  if (roof > inv && st.small < 1) small = Math.min(roof - inv, 5, (1 - st.small) * SMALL / dtH);
  else if (roof < inv && st.small > 0.5) small = -Math.min(inv - roof, 5, (st.small - 0.5) * SMALL / dtH);
  const need = site.grid + Math.max(0, inv - roofUsed + Math.min(0, small)), fieldUsed = Math.min(field, need);
  let big = 0;
  if (field > need && st.big < 1) big = Math.min(field - need, BIG_PCS, (1 - st.big) * BIG / dtH / 0.95);
  else if (field < need && st.big > BIG_FLOOR) big = -Math.min(need - field, BIG_PCS, (st.big - BIG_FLOOR) * BIG * 0.95 / dtH);
  const grid = Math.max(0, need - fieldUsed + Math.min(0, big)), curtailed = Math.max(0, field - fieldUsed - Math.max(0, big));
  return { roof: roof + roof2, field: field - roof2, pv: roof + field, small, big, grid, curtailed, next: { small: Math.max(0, Math.min(1, st.small + small * dtH / SMALL)), big: Math.max(0, Math.min(1, st.big + (big > 0 ? big * 0.95 : big / 0.95) * dtH / BIG)) } };
}
// a whole day in 15-minute steps; run twice so the batteries start the day where the night before left them
function day(doy, site) {
  let st = { small: 0.5, big: 0.5 }, out;
  for (let pass = 0; pass < 2; pass++) {
    out = { grid: 0, solar: 0, load: 0 };
    for (let m = 0; m < 1440; m += 15) { const f = flows(m / 60, doy, site, st, 0.25); st = f.next; out.grid += f.grid * 0.25; out.load += (site.inverter + site.grid) * 0.25; }
  }
  out.solar = out.load - out.grid; out.start = st; return out;
}
const sitesFor = (kw, ai) => { const gpu = ai ? Math.max(0, kw - 3.6) : 0; return { inverter: Math.min(12, kw - gpu + 0.3), grid: kw * 1.04 / 3 + gpu, roof2: roof2Kwp() }; };
const energyCache = {};
export function drawEnergy(c, s, ai, econ, now = new Date()) {
  const g = c.getContext('2d'), W = c.width, H = c.height, doy = doyOf(now), hNow = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const site = sitesFor(s.kw, ai), cooling = s.kw * 1.04 / 3, load = site.inverter + site.grid, T = econ.tariff;
  // today, from midnight in five-minute steps, starting where the night before left the batteries
  let st = day(doy - 1 || 365, site).start, eGrid = 0, eSolar = 0, curve = [], nowF = null;
  for (let m = 0; m <= 1440; m += 5) {
    const h = m / 60, f = flows(h, doy, site, st, 5 / 60);
    curve.push({ h, pv: f.pv, load, grid: f.grid });
    if (h <= hNow) { eGrid += f.grid * 5 / 60; eSolar += (load - f.grid) * 5 / 60; st = f.next; nowF = f; }
  }
  nowF = flows(hNow, doy, site, st, 1 / 60);
  // the month and the year, at the plan's average load: a day for each month
  const key = `${ai}|${doy}`;
  if (!energyCache[key]) {
    const avg = sitesFor(ai ? 21.4 : 6.9, ai); let yearGrid = 0, yearLoad = 0, month = null; let d0 = 0;
    DAYS.forEach((n, m) => { const r = day(d0 + 15, avg); yearGrid += r.grid * n; yearLoad += r.load * n; if (m === monthOf(doy)) month = { grid: r.grid * n, load: r.load * n }; d0 += n; });
    energyCache[key] = { yearGrid, yearLoad, month };
  }
  const yr = energyCache[key];
  head(g, W, H, 'Energy  /  costs, solar and batteries', clock());
  const cw = (W - 32 - 12) / 2, ch = 110, bigPct = Math.round(nowF.next.big * 100), cards = [
    ['From the grid now', nowF.grid.toFixed(1) + ' kW', K.orange, `€ ${(nowF.grid * T).toFixed(2)} an hour`],
    ['Solar now', nowF.pv.toFixed(1) + ' kW', K.yellow, nowF.pv > 0.05 ? `field ${nowF.field.toFixed(1)} · roof ${nowF.roof.toFixed(1)}${nowF.curtailed > 0.5 ? ' · some unused' : ''}` : 'after dark'],
    ['Big battery 215 kWh', bigPct + ' %', nowF.big > 0.05 ? K.green : nowF.big < -0.05 ? K.orange : K.blue, nowF.big > 0.05 ? `charging ${nowF.big.toFixed(0)} kW` : nowF.big < -0.05 ? `giving ${(-nowF.big).toFixed(1)} kW` : bigPct <= 21 ? 'at its 20 % floor' : 'full, waiting'],
    ['Site load now', load.toFixed(1) + ' kW', K.blue, `racks ${s.kw.toFixed(1)} · cooling ${cooling.toFixed(1)}`],
    ['Cost today', '€ ' + (eGrid * T).toFixed(2), K.txt, `${Math.round(eGrid)} kWh from the grid`],
    ['Saved by solar today', '€ ' + (eSolar * T).toFixed(2), K.green, `${Math.round(eSolar)} kWh from the sun`],
  ];
  cards.forEach(([ti, v, col, sub], i) => {
    const x = 16 + (i % 2) * (cw + 12), y = 64 + Math.floor(i / 2) * (ch + 12);
    panel(g, x, y, cw, ch, ti); g.fillStyle = col; g.font = F(34, 500); g.textAlign = 'center'; g.fillText(v, x + cw / 2, y + 74);
    g.fillStyle = K.mute; g.font = F(13); g.fillText(sub, x + cw / 2, y + 98); g.textAlign = 'left';
  });
  // the flows through the main board, with dots that move faster the more power runs
  const fy = 64 + 3 * (ch + 12), fh = 270; panel(g, 16, fy, W - 32, fh, 'Power flow');
  const node = (x, y, label, val, col) => { g.fillStyle = '#20242a'; g.fillRect(x - 74, y - 28, 148, 56); g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x - 74, y - 28, 148, 56); g.fillStyle = K.txt; g.font = F(14, 500); g.textAlign = 'center'; g.fillText(label, x, y - 6); g.fillStyle = col; g.font = F(14); g.fillText(val, x, y + 15); g.textAlign = 'left'; };
  const P = { pv: [130, fy + 80], grid: [W - 130, fy + 80], main: [W / 2, fy + 150], bat: [130, fy + 222], load: [W - 130, fy + 222] };
  const link = (a, b, kw, col) => {
    const [x0, y0] = P[a], [x1, y1] = P[b], on = Math.abs(kw) > 0.05;
    g.strokeStyle = on ? col : '#2f333a'; g.lineWidth = on ? 3 : 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    if (!on) return;
    const tt = (Date.now() / 1000) * (0.15 + Math.min(1, Math.abs(kw) / 30) * 0.6);
    for (let k = 0; k < 3; k++) { let f = (tt + k / 3) % 1; if (kw < 0) f = 1 - f; g.fillStyle = col; g.beginPath(); g.arc(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 4.5, 0, 7); g.fill(); }
  };
  link('pv', 'main', nowF.pv - nowF.curtailed, K.yellow); link('main', 'bat', nowF.big + nowF.small, K.green); link('main', 'load', load, K.blue); link('grid', 'main', nowF.grid, K.orange);
  node(...P.pv, `Solar ${Math.round(FIELD_KWP + 13.5 + site.roof2)} kWp`, nowF.pv.toFixed(1) + ' kW', K.yellow); node(...P.grid, 'Grid', nowF.grid.toFixed(1) + ' kW', K.orange);
  node(...P.main, 'Main board', 'no export', K.blue); node(...P.bat, 'Batteries 225 kWh', `${bigPct} % · ${Math.round(nowF.next.small * 100)} %`, K.green);
  node(...P.load, ai ? 'Racks, GPUs, cooling' : 'Racks and cooling', load.toFixed(1) + ' kW', K.blue);
  // today's curves
  const cy = fy + fh + 12, chh = 262; panel(g, 16, cy, W - 32, chh, 'Today (kW)');
  const x0 = 62, x1 = W - 30, y0 = cy + 44, y1 = cy + chh - 30, top = Math.max(15, Math.ceil(Math.max(...curve.map(p => Math.max(p.load, p.pv))) / 10) * 10 + 5);
  const X = h => x0 + (x1 - x0) * h / 24, Y = v => y1 - (y1 - y0) * v / top;
  g.font = F(12); g.fillStyle = K.mute; g.strokeStyle = K.grid; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = top * k / 4; g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(String(Math.round(v)), x0 - 6, Y(v) + 4); }
  g.textAlign = 'center'; [0, 6, 12, 18, 24].forEach(h => g.fillText(String(h).padStart(2, '0') + ':00', X(h), y1 + 18)); g.textAlign = 'left';
  const line = (key2, col, fill, upto = 24) => {
    const pts = curve.filter(p => p.h <= upto); if (pts.length < 2) return;
    if (fill) { g.beginPath(); g.moveTo(X(pts[0].h), y1); pts.forEach(p => g.lineTo(X(p.h), Y(p[key2]))); g.lineTo(X(pts[pts.length - 1].h), y1); g.closePath(); g.fillStyle = col + '40'; g.fill(); }
    g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(X(p.h), Y(p[key2])) : g.moveTo(X(p.h), Y(p[key2])))); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke();
  };
  line('pv', K.yellow, true); line('load', K.blue, false); line('grid', K.orange, true, hNow);
  g.strokeStyle = '#eef0f2'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(hNow), y0); g.lineTo(X(hNow), y1); g.stroke(); g.setLineDash([]);
  let lx = W - 30; g.font = F(13); g.textAlign = 'right';
  [['Grid', K.orange], ['Load', K.blue], ['Solar', K.yellow]].forEach(([n, col]) => { g.fillStyle = K.txt; g.fillText(n, lx, cy + 24); lx -= g.measureText(n).width + 8; g.fillStyle = col; g.fillRect(lx - 14, cy + 16, 14, 4); lx -= 26; });
  g.textAlign = 'left';
  // the month and the payback, at the plan's average load
  const my = cy + chh + 12, mh = H - my - 16; panel(g, 16, my, W - 32, mh, 'This month (estimate)');
  const mo = yr.month, saveYear = (yr.yearLoad - yr.yearGrid) * T, payback = econ.kit / Math.max(1, saveYear);
  [['Electricity before solar', `${Math.round(mo.load).toLocaleString('en-GB')} kWh`, `€ ${Math.round(mo.load * T).toLocaleString('en-GB')}`, K.txt],
   ['Solar used on site', `${Math.round(mo.load - mo.grid).toLocaleString('en-GB')} kWh`, `− € ${Math.round((mo.load - mo.grid) * T).toLocaleString('en-GB')}`, K.green],
   ['Grid bill', `${Math.round(mo.grid).toLocaleString('en-GB')} kWh`, `€ ${Math.round(mo.grid * T).toLocaleString('en-GB')}`, K.orange],
   ['Solar and batteries', `€ ${Math.round(econ.kit).toLocaleString('en-GB')}`, `pay back in about ${payback.toFixed(1)} years`, K.mute]]
    .forEach(([l, a, b, col], k) => {
      const y = my + 62 + k * 46; g.fillStyle = k % 2 ? '#1c1f24' : '#20242a'; g.fillRect(24, y - 24, W - 48, 38);
      g.fillStyle = K.txt; g.font = F(15); g.fillText(l, 34, y); g.fillStyle = K.mute; g.font = F(14); g.textAlign = 'right'; g.fillText(a, W - 240, y);
      g.fillStyle = col; g.font = F(15, 500); g.fillText(b, W - 34, y); g.textAlign = 'left';
    });
  g.fillStyle = K.mute; g.font = F(12); g.fillText(`Tariff € ${T.toFixed(2)} per kWh, from the parts list. Zero export. Year: ${Math.round((1 - yr.yearGrid / yr.yearLoad) * 100)} % solar.`, 24, my + mh - 14);
}
