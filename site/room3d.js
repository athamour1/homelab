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
      <div class="r3d-wrap" id="r3d-wrap">
      <div class="r3d-scrim" id="r3d-scrim"></div>
      <div class="tools r3d-tools" id="r3d-tools">
        <div class="r3d-dhead"><b>3D view</b><button type="button" class="r3d-x" id="r3d-menux" aria-label="Close the menu">×</button></div>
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
      <div class="r3d-stage" id="r3d-stage"><button type="button" class="r3d-menu" id="r3d-menu" aria-expanded="false" aria-controls="r3d-tools"><span class="r3d-burger" aria-hidden="true"></span>Menu<span class="r3d-dot ok" id="r3d-menudot"></span></button><div class="r3d-thint" id="r3d-thint" hidden><span>Left thumb: walk</span><span>Right thumb: look · tap to open</span></div><div class="r3d-msg" id="r3d-msg">Loading the 3D view…</div><button type="button" class="r3d-credb" id="r3d-credb" aria-expanded="false" aria-controls="r3d-cred">Credits</button><div class="r3d-cred" id="r3d-cred" hidden><div class="r3d-sh"><b>Credits</b><button type="button" class="r3d-x" id="r3d-credx" aria-label="Close the credits">×</button></div><p>Rendered live in your browser with <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a>.</p><p>Office chair: <a href="https://sketchfab.com/3d-models/office-chair-5cd859cd7b9a430db0195af2ba89949b" target="_blank" rel="noopener">“Office Chair”</a> by <a href="https://sketchfab.com/crow.bite" target="_blank" rel="noopener">crow</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, turned, textures made smaller.</p><p>Floor speakers: <a href="https://sketchfab.com/3d-models/floor-speaker-ea609e92874543cabc18a998f8f82b9a" target="_blank" rel="noopener">“Floor Speaker”</a> by <a href="https://sketchfab.com/SaySaen" target="_blank" rel="noopener">SaySaen</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, plain colours.</p><p>PC case: <a href="https://sketchfab.com/3d-models/computer-case-8045cef3e518423da39cf07aed6ceab5" target="_blank" rel="noopener">“Computer Case”</a> by <a href="https://sketchfab.com/Astrien" target="_blank" rel="noopener">Astrien</a>, <a href="http://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, non-commercial use only; resized, plain front.</p><p>Keyboard: <a href="https://sketchfab.com/3d-models/keyboard-d9b44b0f7de74c0491320487c9bbc762" target="_blank" rel="noopener">“Keyboard”</a> by <a href="https://sketchfab.com/Maxime66410" target="_blank" rel="noopener">Maxime66410</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, textures made smaller.</p><p>Mouse: <a href="https://sketchfab.com/3d-models/logitech-mx-master-2s-danish-blends-e8f3235951934a01aba4e0ee3de72e71" target="_blank" rel="noopener">“Logitech MX master 2S (@danish_blends)”</a> by <a href="https://sketchfab.com/danish_blends" target="_blank" rel="noopener">danish_blends</a>, <a href="http://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, non-commercial use only; resized and simplified.</p><p>Music from the speakers: “Jazz Upbeat” by StudioKolomna.</p></div><div class="r3d-tip" id="r3d-tip" hidden></div><div class="r3d-cross" id="r3d-cross" hidden></div><div class="r3d-status" id="r3d-status" hidden></div><div class="r3d-card" id="r3d-card" hidden></div><div class="r3d-office" id="r3d-office" hidden role="dialog" aria-label="Office lights"></div><div class="r3d-pause" id="r3d-pause" hidden><b>Click to keep walking</b><span>Or pick a view above to stop</span></div></div>
      </div>`;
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
    const offM = document.getElementById('r3d-office');
    offM.addEventListener('click', ev => {
      const b = ev.target.closest('[data-r3o], [data-r3p]'); if (!b || !r3d) return;
      if (b.dataset.r3o === 'close') { offM.hidden = true; return; }
      if (b.dataset.r3o === 'lights') r3d.office({ lights: !r3d.office().lights });
      if (b.dataset.r3o === 'strip') r3d.office({ strip: !r3d.office().strip });
      if (b.dataset.r3p) r3d.office({ strip: true, rgb: b.dataset.r3p.split(',').map(Number) });
      r3dOfficeSync();
    });
    offM.addEventListener('input', ev => {
      if (!r3d || !ev.target.matches('input[data-r3k]')) return;
      r3d.office({ strip: true, rgb: [...offM.querySelectorAll('input[data-r3k]')].map(x => +x.value) }); r3dOfficeSync();
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !offM.hidden) offM.hidden = true; });
    const credB = document.getElementById('r3d-credb'), cred = document.getElementById('r3d-cred');
    const credits = on => { cred.hidden = !on; credB.setAttribute('aria-expanded', on); };
    credB.addEventListener('click', () => credits(cred.hidden));
    document.getElementById('r3d-credx').addEventListener('click', () => credits(false));
    // On a phone the toolbar is a drawer behind the Menu button over the view; any button in it closes it again.
    const menuB = document.getElementById('r3d-menu'), tools = document.getElementById('r3d-tools');
    const drawer = on => { wrap.classList.toggle('menu', on); menuB.setAttribute('aria-expanded', on); if (on) { const f = tools.querySelector('button.on, button'); if (f) f.focus({ preventScroll: true }); } };
    menuB.addEventListener('click', () => drawer(!wrap.classList.contains('menu')));
    document.getElementById('r3d-scrim').addEventListener('click', () => drawer(false));
    tools.addEventListener('click', ev => { if (ev.target.closest('button')) drawer(false); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && wrap.classList.contains('menu')) drawer(false); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && wrap.classList.contains('max')) { wrap.classList.remove('max'); fullLabel(); } });
  }
  if (location.hash === '#room3d') r3dStart();
}

// The toolbar, crosshair and key hints follow the mode: looking around, or walking with the mouse held.
const R3D_KEYS = {
  orbit: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Q</kbd><kbd>E</kbd> down, up · <kbd>←</kbd><kbd>→</kbd> turn · <kbd>Shift</kbd> faster · <kbd>L</kbd> lights · <kbd>M</kbd> mute',
  walk: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · mouse looks · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> lights · <kbd>M</kbd> mute · <kbd>Esc</kbd> frees the mouse',
  drag: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · drag to look · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> lights · <kbd>M</kbd> mute',
  touch: 'Left thumb walks, push far to run · right thumb looks · tap a door, device or speaker',
};
// the two-thumb hint shows when walking starts on a touch screen, until the thumbs have been used for a moment
let r3dHintT = 0;
function r3dTouched() { clearTimeout(r3dHintT); r3dHintT = setTimeout(() => { const h = document.getElementById('r3d-thint'); if (h) h.hidden = true; }, 2500); }
const r3dSoundPref = () => { try { return localStorage.getItem('hl-r3d-sound') !== '0'; } catch (e) { return true; } };
function r3dSoundLabel(on) {
  const b = document.getElementById('r3d-sound'); if (!b) return;
  b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on);
}
// The status menu: the room's overall state, the load, temperatures and power, and every device with a warning or a fault.
const R3D_LEVEL = { ok: 'All OK', warn: 'Warning', fault: 'Fault' };
function r3dStatus(s) {
  const dot = document.getElementById('r3d-statdot'); if (dot) dot.className = 'r3d-dot ' + s.worst;
  const md = document.getElementById('r3d-menudot'); if (md) md.className = 'r3d-dot ' + s.worst;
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

// The office lights menu, opened from the light panel by the office door: the ceiling lights on or off, and the hidden
// LED strips on or off with their colour on three sliders (red, green, blue) or a preset.
const R3D_PRESETS = [['Violet', [120, 80, 255]], ['Blue', [0, 120, 255]], ['Teal', [0, 200, 160]], ['Amber', [255, 140, 30]], ['Red', [255, 30, 40]], ['Pink', [255, 60, 170]], ['Warm white', [255, 196, 140]]];
const R3D_SLIDERS = [['Red', '#ff3b30'], ['Green', '#30d158'], ['Blue', '#0a84ff']];
const r3dHex = rgb => '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
function r3dOfficeOpen() {
  const el = document.getElementById('r3d-office'); if (!el || !r3d) return;
  const card = document.getElementById('r3d-card'); if (card) card.hidden = true;
  const o = r3d.office();
  el.innerHTML = `
    <div class="r3d-sh"><b>Office lights</b><button type="button" class="r3d-x" data-r3o="close" aria-label="Close the lights menu">×</button></div>
    <div class="r3d-orow"><span>Ceiling lights</span><button type="button" data-r3o="lights"></button></div>
    <div class="r3d-orow"><span>LED strips</span><button type="button" data-r3o="strip"></button></div>
    <div class="r3d-ocol"><span class="r3d-sw"></span><span class="r3d-hex"></span></div>
    ${R3D_SLIDERS.map(([n, c], i) => `<label class="r3d-sl"><span>${n[0]}</span><input type="range" min="0" max="255" step="1" value="${o.rgb[i]}" data-r3k="${i}" aria-label="${n}" style="--c:${c}"><output></output></label>`).join('')}
    <div class="r3d-pre">${R3D_PRESETS.map(([n, c]) => `<button type="button" data-r3p="${c.join(',')}" title="${n}" aria-label="${n}" style="background:rgb(${c.join(',')})"></button>`).join('')}</div>
    <p class="r3d-snote">The strips run in a cove round the top of the office walls and behind the screens. This browser keeps the setting.</p>`;
  r3dOfficeSync(); el.hidden = false;
  const f = el.querySelector('[data-r3o="lights"]'); if (f) f.focus({ preventScroll: true });
}
function r3dOfficeSync() {
  const el = document.getElementById('r3d-office'); if (!el || !r3d) return;
  const o = r3d.office(), hex = r3dHex(o.rgb);
  [['lights', o.lights], ['strip', o.strip]].forEach(([k, on]) => { const b = el.querySelector(`[data-r3o="${k}"]`); if (b) { b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', on); } });
  const sw = el.querySelector('.r3d-sw'); if (sw) { sw.style.background = hex; sw.classList.toggle('off', !o.strip); }
  const hx = el.querySelector('.r3d-hex'); if (hx) hx.textContent = o.strip ? hex : hex + ' · off';
  el.querySelectorAll('input[data-r3k]').forEach(x => { const v = o.rgb[+x.dataset.r3k]; if (+x.value !== v) x.value = v; x.nextElementSibling.textContent = v; x.style.setProperty('--v', (v / 255 * 100) + '%'); });
}

// A card for a device clicked in the 3D view: what it is, what it does, its hardware and its addresses.
let r3dCardDev = null;
function r3dCard(rackId, devId) {
  const el = document.getElementById('r3d-card'); if (!el) return;
  const r = RACKS[rackId], d = r && r.devices.find(x => x.id === devId); if (!d) return;
  r3dCardDev = { rackId, devId };
  const om = document.getElementById('r3d-office'); if (om) om.hidden = true;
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
  const k = document.getElementById('r3d-keys'); if (k) k.innerHTML = R3D_KEYS[walk ? (m.touch ? 'touch' : m.noLock ? 'drag' : 'walk') : 'orbit'];
  const th = document.getElementById('r3d-thint'); if (th) { const show = walk && !!m.touch; if (show && th.hidden) clearTimeout(r3dHintT); th.hidden = !show; }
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
    onTouch: r3dTouched,
    officeMenu: r3dOfficeOpen,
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
