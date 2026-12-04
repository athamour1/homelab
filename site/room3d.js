// 3D view tab: the server room in three.js, built from the Room and Racks pages. three.js (vendor/three) and the scene
// (room3d-scene.js) load only when this tab is opened, so the rest of the page stays light.
let r3d = null, r3dLoading = null, r3dCut = false, r3dAir = false, r3dKey = '';
// what the scene depends on: the room's sizes and positions, and the AI switch
const r3dKeyNow = () => JSON.stringify([AI_ON, typeof roomS !== 'undefined' && roomS ? roomS : null]);

function initRoom3d() {
  const host = document.getElementById('room3d');
  if (!host) return;
  if (!host.dataset.built) {
    host.dataset.built = '1';
    host.innerHTML = `
      <h2>3D view</h2>
      <p class="note">The server room from this plan in 3D: the size, the units and the ducts from the Room page, the racks and every device from the Racks page, each front from its product photo. Drag to look around, right-drag or two fingers to move, scroll to zoom; W, A, S and D fly, Q and E go down and up. Hover a device for its name; click it for a card with what it is and what it does, or click a door to open it. <b>Walk in</b> puts you on your feet like a game: the mouse looks around, W, A, S and D walk, Shift runs, E opens the door in front of you, and walls, racks and closed doors stop you. Esc lets the mouse go. With sound on you hear the room: almost nothing outside the glass, the servers idling on the cold side and now and then spinning up to full load, and the loud exhaust on the hot side; M or the Sound button mutes it. L or the Lights button switches the room lights off; hidden LED coves then show the room’s status in blue, orange or red, and a LED strip down each rack’s left rail shows every U: blue, orange for a warning, blinking red for a fault. A repair desk stands on the right of the cold aisle, the distribution board hangs in the hot side, and a TV outside the glass shows a dashboard. The Status button opens the list, with Clear all.</p>
      <div class="r3d-wrap" id="r3d-wrap">
      <div class="tools r3d-tools">
        <span class="lbl">View</span>
        <button type="button" data-r3v="glass" class="on">Through the glass</button>
        <button type="button" data-r3v="cold">Cold side</button>
        <button type="button" data-r3v="hot">Hot side</button>
        <button type="button" data-r3v="above">From above</button>
        <button type="button" data-r3v="desk">Your desk</button>
        <button type="button" id="r3d-walk" aria-pressed="false">Walk in</button>
        <span class="lbl">Show</span>
        <button type="button" id="r3d-cut" aria-pressed="false">Lift the ceiling</button>
        <button type="button" id="r3d-air" aria-pressed="false">Airflow</button>
        <button type="button" id="r3d-sound" aria-pressed="true">Sound on</button>
        <button type="button" id="r3d-lights" aria-pressed="true">Lights on</button>
        <button type="button" id="r3d-statb" aria-pressed="false"><span class="r3d-dot ok" id="r3d-statdot"></span>Status</button>
        <button type="button" id="r3d-full">Full screen</button>
        <span class="r3d-keys" id="r3d-keys"></span>
      </div>
      <div class="r3d-stage" id="r3d-stage"><div class="r3d-msg" id="r3d-msg">Loading the 3D view…</div><div class="r3d-tip" id="r3d-tip" hidden></div><div class="r3d-cross" id="r3d-cross" hidden></div><div class="r3d-status" id="r3d-status" hidden></div><div class="r3d-card" id="r3d-card" hidden></div><div class="r3d-pause" id="r3d-pause" hidden><b>Click to keep walking</b><span>Or pick a view above to stop</span></div></div>
      </div>
      <p class="note">Rendered live in your browser with three.js; not a photograph. Change the room on the Room page or switch the AI setup and the view follows.</p>`;
    host.querySelectorAll('[data-r3v]').forEach(b => b.addEventListener('click', () => {
      host.querySelectorAll('[data-r3v]').forEach(x => x.classList.toggle('on', x === b));
      if (r3d) r3d.setView(b.dataset.r3v);
    }));
    document.getElementById('r3d-walk').addEventListener('click', () => { if (r3d) { r3d.sound.gesture(); r3d.walk(!r3d.walking()); } });
    document.getElementById('r3d-lights').addEventListener('click', () => { if (r3d) r3d.setLights(!r3d.lights()); });
    const statB = document.getElementById('r3d-statb');
    statB.addEventListener('click', () => {
      const p = document.getElementById('r3d-status'); p.hidden = !p.hidden; statB.setAttribute('aria-pressed', !p.hidden);
      if (r3d) r3dStatus(r3d.status());
    });
    document.getElementById('r3d-status').addEventListener('click', ev => {
      const b = ev.target.closest('[data-r3s]'); if (!b || !r3d) return;
      if (b.dataset.r3s === 'clear') r3d.clearStatus();
      if (b.dataset.r3s === 'lights') r3d.setLights(!r3d.lights());
      if (b.dataset.r3s === 'close') { document.getElementById('r3d-status').hidden = true; statB.setAttribute('aria-pressed', false); }
    });
    const sndB = document.getElementById('r3d-sound');
    r3dSoundLabel(r3dSoundPref());
    sndB.addEventListener('click', () => { if (!r3d) return; r3d.sound.gesture(); r3dSoundLabel(r3d.sound.toggle()); });
    document.addEventListener('visibilitychange', () => { if (!r3d) return; if (document.hidden) r3d.sound.pause(); else if (location.hash === '#room3d') r3d.sound.resume(); });
    r3dMode({ mode: 'orbit' });
    const cutB = document.getElementById('r3d-cut'), airB = document.getElementById('r3d-air');
    cutB.addEventListener('click', () => { r3dCut = !r3dCut; cutB.setAttribute('aria-pressed', r3dCut); if (r3d) r3d.setCut(r3dCut); });
    airB.addEventListener('click', () => { r3dAir = !r3dAir; airB.setAttribute('aria-pressed', r3dAir); if (r3d) r3d.setAir(r3dAir); });
    // Full screen takes the buttons along: the wrapper around the toolbar and the view goes full screen, not the view alone.
    const wrap = document.getElementById('r3d-wrap'), fullB = document.getElementById('r3d-full');
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const isFull = () => fsEl() === wrap || wrap.classList.contains('max');
    const fullLabel = () => { fullB.textContent = isFull() ? 'Exit full screen' : 'Full screen'; fullB.setAttribute('aria-pressed', isFull()); };
    const focusView = () => { const c = wrap.querySelector('canvas'); if (c) c.focus({ preventScroll: true }); };
    fullB.addEventListener('click', () => {
      if (wrap.classList.contains('max')) { wrap.classList.remove('max'); fullLabel(); return; }
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const go = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      const fallback = () => { wrap.classList.add('max'); fullLabel(); focusView(); };
      try { const p = go ? go.call(wrap) : null; if (!go) fallback(); else if (p && p.then) p.then(focusView, fallback); else focusView(); } catch (e) { fallback(); }
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, fullLabel));
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && wrap.classList.contains('max')) { wrap.classList.remove('max'); fullLabel(); } });
  }
  if (location.hash === '#room3d') r3dStart();
}

// The toolbar, crosshair and key hints follow the mode: looking around, or walking with the mouse held.
const R3D_KEYS = {
  orbit: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Q</kbd><kbd>E</kbd> down, up · <kbd>←</kbd><kbd>→</kbd> turn · <kbd>Shift</kbd> faster · <kbd>L</kbd> lights · <kbd>M</kbd> mute',
  walk: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · mouse looks · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> lights · <kbd>M</kbd> mute · <kbd>Esc</kbd> frees the mouse',
  drag: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · drag to look · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> lights · <kbd>M</kbd> mute',
};
const r3dSoundPref = () => { try { return localStorage.getItem('hl-r3d-sound') !== '0'; } catch (e) { return true; } };
function r3dSoundLabel(on) {
  const b = document.getElementById('r3d-sound'); if (!b) return;
  b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on);
}
// The status menu: the room's overall state, the load, temperatures and power, and every device with a warning or a fault.
const R3D_LEVEL = { ok: 'All OK', warn: 'Warning', fault: 'Fault' };
function r3dStatus(s) {
  const dot = document.getElementById('r3d-statdot'); if (dot) dot.className = 'r3d-dot ' + s.worst;
  const lb = document.getElementById('r3d-lights'); if (lb) { lb.textContent = s.lights ? 'Lights on' : 'Lights off'; lb.setAttribute('aria-pressed', s.lights); }
  const p = document.getElementById('r3d-status'); if (!p || p.hidden) return;
  const n = lv => s.issues.filter(i => i.level === lv).length, nf = n('fault'), nw = n('warn');
  const head = s.worst === 'ok' ? `All ${s.devices} devices OK` : [nf && `${nf} fault${nf > 1 ? 's' : ''}`, nw && `${nw} warning${nw > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : `${m} min ago`; };
  p.innerHTML = `
    <div class="r3d-sh"><b>Datacenter status</b><button type="button" class="r3d-x" data-r3s="close" aria-label="Close the status menu">×</button></div>
    <div class="r3d-sum ${s.worst}"><span class="r3d-dot ${s.worst}"></span>${esc(head)}</div>
    <dl class="r3d-kv">
      <dt>Load</dt><dd>${s.load ? 'Full load' : 'Idle'}</dd>
      <dt>Cold aisle</dt><dd>${s.cold.toFixed(1)} °C</dd>
      <dt>Hot aisle</dt><dd>${s.hot.toFixed(1)} °C</dd>
      <dt>IT power</dt><dd>${s.kw.toFixed(1)} kW</dd>
    </dl>
    ${s.issues.length ? `<ul class="r3d-iss">${s.issues.map(i => `<li class="${i.level}"><span class="r3d-dot ${i.level}"></span><div><b>${esc(i.name)}</b><span>${esc(i.issue)} · ${esc(i.rackName)}, U${i.u}${i.h > 1 ? '–' + (i.u + i.h - 1) : ''} · ${ago(i.since)}</span></div></li>`).join('')}</ul>` : '<p class="r3d-allok">Every LED is blue.</p>'}
    <div class="r3d-sbtn"><button type="button" data-r3s="clear">Clear all</button><button type="button" data-r3s="lights">${s.lights ? 'Lights off' : 'Lights on'}</button></div>
    <p class="r3d-snote">A simulation: warnings and faults come and go at random. Clear all turns every LED blue; new ones start again after a short while.</p>`;
}

// A card for a device clicked in the 3D view: what it is, what it does, its hardware and its addresses.
let r3dCardDev = null;
function r3dCard(rackId, devId) {
  const el = document.getElementById('r3d-card'); if (!el) return;
  const r = RACKS[rackId], d = r && r.devices.find(x => x.id === devId); if (!d) return;
  r3dCardDev = { rackId, devId };
  const st = r3d ? r3d.status().issues.find(i => i.id === devId) : null;
  let hw = HW[d.bom]; if (typeof hw === 'string') hw = HW[hw];
  const item = d.bom ? bomItems().find(i => i.ref === d.bom) : null;
  const m = (typeof ipamMachines === 'function' ? ipamMachines() : []).find(x => x.id === devId);
  const ips = m ? m.ports.filter(p => !p.spare && p.ip && p.ip.length && p.ip[0]).slice(0, 5) : [];
  const units = d.h > 1 ? `U${d.u}–${d.u + d.h - 1}` : `U${d.u}`;
  const state = st ? `<div class="r3d-cstate ${st.level}"><span class="r3d-dot ${st.level}"></span>${st.level === 'fault' ? 'Fault' : 'Warning'}: ${esc(st.issue)}<button type="button" data-r3c="fix">Mark fixed</button></div>`
    : '<div class="r3d-cstate ok"><span class="r3d-dot ok"></span>Running normally</div>';
  el.innerHTML = `
    <div class="r3d-sh"><b>${esc(d.name)}</b><button type="button" class="r3d-x" data-r3c="close" aria-label="Close the card">×</button></div>
    <div class="r3d-cwhere">${esc(r.label.split(' · ')[0])} · ${units}${item ? ' · ' + esc(item.ref) : ''}</div>
    ${state}
    ${d.specs && d.specs.length ? `<h4>What it does</h4><ul>${d.specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${hw ? `<h4>Hardware</h4><dl class="r3d-kv">${hw.slice(0, 5).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : item ? `<h4>Hardware</h4><p>${esc(item.item)}${item.spec ? '. ' + esc(item.spec) : ''}</p>` : ''}
    ${ips.length ? `<h4>Network</h4><dl class="r3d-kv">${ips.map(p => `<dt>${esc(p.p)}</dt><dd>${esc(p.ip.join(', '))}${p.vlan ? ' <span>· ' + esc(p.vlan) + '</span>' : ''}</dd>`).join('')}</dl>` : ''}
    <div class="r3d-sbtn"><button type="button" data-r3c="open">Open on the Racks page</button></div>`;
  el.hidden = false;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-r3c]'); if (!b) return;
  const el = document.getElementById('r3d-card');
  if (b.dataset.r3c === 'close') { el.hidden = true; r3dCardDev = null; }
  if (b.dataset.r3c === 'open' && r3dCardDev) { const c = r3dCardDev; el.hidden = true; if (document.fullscreenElement) document.exitFullscreen(); r3dOpen(c.rackId, c.devId); }
  if (b.dataset.r3c === 'fix' && r3dCardDev && r3d) { r3d.fix(r3dCardDev.devId); r3dCard(r3dCardDev.rackId, r3dCardDev.devId); }
});

function r3dMode(m) {
  const walk = m.mode === 'walk';
  const k = document.getElementById('r3d-keys'); if (k) k.innerHTML = R3D_KEYS[walk ? (m.noLock ? 'drag' : 'walk') : 'orbit'];
  const wb = document.getElementById('r3d-walk'); if (wb) { wb.setAttribute('aria-pressed', walk); wb.textContent = walk ? 'Stop walking' : 'Walk in'; }
  if (walk) document.querySelectorAll('#room3d [data-r3v]').forEach(x => x.classList.remove('on'));
  const c = document.getElementById('r3d-cross'); if (c) c.hidden = !walk || !(m.locked || m.noLock);
  const p = document.getElementById('r3d-pause'); if (p) p.hidden = !walk || m.locked || m.noLock;
  const st = document.getElementById('r3d-stage'); if (st) st.classList.toggle('walking', walk);
}

function r3dTip(t) {
  const el = document.getElementById('r3d-tip'), st = document.getElementById('r3d-stage');
  if (!el || !st) return;
  if (!t) { el.hidden = true; return; }
  const r = st.getBoundingClientRect();
  el.innerHTML = `<b>${esc(t.text)}</b><span>${esc(t.sub)}</span>`;
  el.hidden = false;
  el.style.left = Math.min(t.x - r.left + 14, r.width - el.offsetWidth - 8) + 'px';
  el.style.top = Math.max(8, t.y - r.top - el.offsetHeight - 10) + 'px';
}

function r3dOpen(rackId, devId) {
  location.hash = '#rack';
  setTimeout(() => {
    const tab = document.querySelector(`#rack [data-rack="${rackId}"]`);
    if (tab && !rackRow && rackCur !== rackId) tab.click();
    if (typeof rackSelect === 'function' && rackSel !== devId) rackSelect(devId);
    const el = document.querySelector(`#rack [data-id="${devId}"]`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 60);
}

function r3dStart() {
  const st = document.getElementById('r3d-stage');
  if (!st) return;
  if (r3d) { const k = r3dKeyNow(); if (k !== r3dKey) { r3dKey = k; r3d.rebuild(); } else r3d.render(); return; }
  if (r3dLoading) return;
  r3dLoading = import('./room3d-scene.js').then(m => m.mount(st, {
    tip: r3dTip,
    open: r3dOpen,
    walkArea: () => document.getElementById('r3d-wrap'),
    onMode: r3dMode,
    onSound: r3dSoundLabel,
    onStatus: r3dStatus,
    card: r3dCard,
    onLights: on => { const lb = document.getElementById('r3d-lights'); if (lb) { lb.textContent = on ? 'Lights on' : 'Lights off'; lb.setAttribute('aria-pressed', on); } },
    onCut: on => { r3dCut = on; const b = document.getElementById('r3d-cut'); if (b) b.setAttribute('aria-pressed', on); },
  })).then(api => {
    r3d = api; r3dKey = r3dKeyNow();
    const msg = document.getElementById('r3d-msg'); if (msg) msg.remove();
    r3d.setCut(r3dCut); r3d.setAir(r3dAir);
  }).catch(e => {
    const msg = document.getElementById('r3d-msg');
    if (msg) msg.textContent = 'The 3D view needs WebGL, which this browser or device does not offer. ' + (e && e.message ? '(' + e.message + ')' : '');
    r3dLoading = null;
  });
}

window.addEventListener('hashchange', () => { if (location.hash === '#room3d') { r3dStart(); if (r3d) r3d.sound.resume(); } else if (r3d) r3d.sound.pause(); });
VIEW_INITS.push(initRoom3d);
