// Rack page: a sub-tab per rack, each a 42U elevation with a facts panel.
// Click a device to open its details as a card over the rack; click again or × to close.
const RACKS = {
  r1: {
    label: 'Rack 1 · production', devices: DEVICES,
    facts: used => [
      ['Space', `${used} of ${RACK_U} U used. U11 and U39 are free; fill them with blanking panels so hot air does not loop to the front.`],
      ['Depth', 'The R730xd needs a 1000 mm deep rack, which the BoM rack is.'],
      ['Width', 'Two vertical PDUs, 40 DAC cables, 23 copper runs and the house cabling are much easier to dress in an 800 mm wide rack than a 600 mm one.'],
      ['Weight', 'Roughly half a tonne fully loaded, mostly the ten 2U servers and the two UPS with their batteries. The UPS units sit at the bottom for that reason. Check your floor.'],
      ['Power', 'PSU 1 of every server on PDU A (UPS A, L1), PSU 2 on PDU B (UPS B, L2). Either feed can carry the whole rack.'],
      ['Heat', 'About 3.2 kW on average and 5.5 kW at peak, including the house gear and UPS losses. The power page sizes the cooling.'],
      ['Airflow', 'Front to back on every device. The switches face their ports to the rear, towards the server NICs, so order them with PSU-to-port airflow: air in at the power supplies, out at the ports.'],
    ],
  },
  r2: {
    get label() { return ai('Rack 2 · GPU, storage, test cluster', 'Rack 2 · storage, test cluster'); },
    devices: DEVICES2,
    facts: used => [
      ['Space', ai(`${used} of ${RACK_U} U used. U37 to U39 are free.`, `${used} of ${RACK_U} U used. U7 to U22 (room for the GPU servers) and U37 to U39 are free.`)],
      ['SIEM', 'The Security Onion heavy node at U35 takes two 40G mirror feeds from switch B and keeps running on battery.'],
      AI_ON && ['GPU servers', 'Two 8U NVIDIA HGX B300 servers, eight B300 GPUs each with 288 GB of HBM3e: 16 GPUs and 4.6 TB of GPU memory. Inside each server NVLink joins all eight GPUs at 1.8 TB/s per GPU, so one big model runs on a single server. Eight 800G links join the two servers rail to rail.'],
      ['Media node', ai('A 2U Talos worker with two RTX PRO 4000 Blackwell SFF cards for Jellyfin, Tdarr and Immich. The B300 has no video encoder.', 'A 2U Talos worker with two RTX PRO 4000 Blackwell SFF cards for Jellyfin, Tdarr, Immich and Home Assistant voice.')],
      ['Depth', ai('The B300 chassis is 950 mm deep, so rack 2 is 1200 mm deep to leave room for the power cords behind it.', 'Without the GPU servers a 1000 mm deep rack is enough, like rack 1.')],
      ['Bulk storage', 'The 2U head and the 60-bay JBOD hold 72× 20 TB in one ZFS pool: about 1.12 PB after parity.'],
      ['Test cluster', 'Five R730 nodes built exactly like production: 1.5 TB of RAM each, the same NICs and the same Talos layout. Proxmox Datacenter Manager on the R330 manages both clusters and can move VMs between them.'],
      ['Storage for tests', 'The test cluster uses its own pools on the production Ceph cluster, with quotas and its own cephx users, so a test can never fill or touch production pools.'],
      ['Network', 'All 10G and 40G links run to switches A and B in rack 1 with 5 m DAC cables through the side of the racks. Management switch 2 carries iDRAC and test corosync, with one link to management switch 1.'],
      ['Power', ai('Test nodes and bulk storage: PDUs C and D on phase L3 from the inverter, no UPS; they shut down on battery. The media node and SIEM share PDUs C and D. GPU servers: PDUs E and F, three-phase 63 A, each on its own grid circuit, up to about 29 kW for the pair. Either PDU can carry both servers. They go off when the grid does.', 'Everything in rack 2 runs from PDUs C and D on phase L3 from the inverter, no UPS. On battery the test nodes, bulk storage and media node shut down; the SIEM heavy node stays on.')],
      ['Heat', ai('About 18 kW on average and 34 kW at peak with both B300 servers flat out. That is too much for room air conditioning, so rack 2 sits in a contained hot aisle between in-row coolers.', 'About 3.4 kW on average and 4.9 kW at peak. The room air conditioning handles it.')],
      ['Weight', ai('About 800 kg on less than a square metre: the full JBOD, two 119 kg B300 servers and five R730s. That is far above what a normal home floor is rated for, so ask a structural engineer. Use a server lift to install the B300s.', 'About 560 kg when full, mostly the JBOD and the five R730s. Check the floor before you fill it.')],
    ],
  },
};
RACKS.r3 = {
  label: 'Rack 3 · retro lab, Arm and RISC-V', devices: DEVICES3,
  facts: used => [
    ['Space', `${used} of ${RACK_U} U used: 1U free at U25 and 1U at U39.`],
    ['The idea', 'Your own small phone company and ISP: an Asterisk exchange, a PBX with analog lines to every room, a DSLAM putting VDSL on the same pairs, and a Cisco 7206 as the ISP\u2019s PPPoE server. The Retro lab page has the diagram and the dial plan.'],
    ['Telephone pairs', 'The MDF at U40 is where every house pair lands. Jumper wires on the LSA blocks decide which room gets which line.'],
    ['Consoles', 'The Cisco 2511 gives a serial console to every router, the Sun and the DSLAM. The VT220 on the desk is its terminal.'],
    ['Arm and RISC-V', 'U30: an Ampere Altra Max server with 128 Arm cores, the Arm worker of the test Kubernetes cluster. U31\u201332: four Milk-V Jupiter 2 RISC-V boards, their own small k0s cluster. U33\u201336: four Minisforum MS-R1s in two dual 2U mounts, the Arm lab k0s cluster with 256 GB. The Kubernetes page draws all three.'],
    ['Lab subscribers', 'U37\u201338: two VDSL modems on two DSLAM ports, each with a NanoPi router behind it that dials PPPoE to the 7206 like a real customer. A third NanoPi is the lab ISP\u2019s speed-test server.'],
    ['Network', 'The Catalyst uplinks to switch B with VLAN 200 (lab) and 201 (lab ISP); VLAN 203 and 204, the subscriber LANs, stay on the Catalyst. The lab 10G switch carries VLAN 202 (lab compute: the MS-R1s and the RISC-V boards) to switch B over two 10GBASE-T links through patch panel D. OPNsense keeps the old gear off the internet and away from production; the lab ISP and the lab clusters get filtered internet. The Arm server also skips the Catalyst: two 10GBASE-T links straight to switch B, VLAN 110.'],
    ['Power', 'PDU G on its own 16 A circuit, no battery: about 1.8 kW with everything on, of which the Arm server, the four MS-R1s and the RISC-V boards are about 0.7 kW. Switch off what you are not playing with; the Arm server and the Arm lab stay on as cluster nodes.'],
    ['Noise', 'The 7206, the 2811s and the Sun are loud. Put rack 3 where noise does not matter, or run them only when you use them.'],
  ],
};

// Photo view: a straight front photo per device, drawn to scale (1U = 44.45 mm on a 482.6 mm wide front).
// lib = NetBox device-type library elevation images (CC0). note = what differs from the planned device.
const LIB = 'NetBox device-type library (CC0)';
const RACK_PHOTO_SET = {
  r730: { img: 'dell-r730', src: 'the photo you supplied', note: 'The photo shows the 8 × 3.5-inch version; the plan uses the 8 × 2.5-inch chassis, which has the same width and height.' },
  r730xd: { img: 'dell-r730xd', src: LIB },
  r330: { img: 'dell-r630', src: LIB, note: 'Dell R630 shown, the closest photo available. The R330 front has four large drive bays.' },
  s4048: { img: 'dell-s4048-on-rear', src: 'retailer photo', note: 'The power-supply and fan side, which faces the front of the rack in this plan.' },
  dec: { img: 'deciso-dec4280', src: 'deciso.com', note: 'DEC4200-series front.' },
  crs326: { img: 'mikrotik-crs326', src: LIB },
  patch: { img: 'patch-panel-24', src: LIB },
  cable: { img: 'cable-manager-1u', src: LIB },
  poe: { img: 'poe-switch-24', src: LIB, note: 'Example PoE+ switch (HPE Aruba 2930F); the plan does not fix the model.' },
  srv1a: { img: 'supermicro-1u-a', src: LIB, note: 'Example 1U server (Supermicro); the plan does not fix the model.' },
  srv1b: { img: 'supermicro-1u-b', src: LIB, note: 'Example 1U server (Supermicro); the photo stands in for this machine.' },
  nvr: { img: 'supermicro-2u-8bay', src: LIB, note: 'Example 2U storage server; the plan does not fix the model.' },
  ups: { img: 'eaton-9px-3u', src: 'bestprice.gr, the photo you linked', note: 'Eaton 9PX 5000i RT3U G2 shown; the 6 kVA unit has the same 3U front.' },
  siem: { img: 'dell-r7615', src: LIB, note: 'Example: Dell R7615, a 2U single-EPYC server of the class the plan asks for.' },
  media: { img: 'dell-r7515', src: LIB, note: 'Example: Dell R7515, a 2U single-EPYC server of the class the plan asks for.' },
  b300: { img: 'supermicro-hgx-b300', src: 'supermicro.com' },
  bulk: { img: 'supermicro-2u-12bay', src: LIB, note: 'Example 2U server with twelve 3.5-inch bays.' },
  jbod: { img: 'wd-data60', src: 'server-fuel.com', note: 'Western Digital Ultrastar Data60. The drives load from the top, so the front shows only the grille.' },
  mdf: { img: 'phone-patch-panel', src: LIB, note: 'A telephone patch panel stands in; the MDF uses LSA-Plus blocks.' },
  kvm: { img: 'kvm-1u', src: LIB, note: 'A 1U KVM switch stands in; the console drawer adds a fold-out screen and keyboard.' },
  pidp: { img: 'pidp-shelf', src: 'instructables.com, obsolescence.dev and usr.com', note: 'PiDP-11, PiDP-10 and the two Courier modems, put together from three photos. The BBS Pi is too small to show.' },
  riscv: { img: 'riscv-shelf', src: 'milkv.io', note: 'The four boards are shown from above so you can see them. The photo is the first-generation Jupiter; the Jupiter 2 has the same mini-ITX size.' },
  retropc: { img: 'retro-pc-shelf', src: 'homecomputermuseum.nl', note: 'An IBM PC 300GL stands in for the Pentium III PC: the same late-1990s beige desktop, on a 4U shelf.' },
  c2500: { img: 'cisco-2500-rear', src: 'retailer photo', note: 'The back of a Cisco 2501. The 2511 uses the same chassis, with two 68-pin connectors for its 16 console lines in place of the serial ports.' },
  c3560: { img: 'cisco-c3560-24ps', src: LIB },
  srx: { img: 'juniper-srx240', src: LIB },
  c7206: { img: 'cisco-7206vxr-rear', src: 'retailer photo', note: 'The back of the router, with the NPE-G2 and both power supplies.' },
  v240: { img: 'sun-fire-v240', src: 'Sun System Handbook' },
  ma5616: { img: 'huawei-ma5616', src: 'isp.it-dialog.com.ua' },
  c2811: { img: 'cisco-2811-2u', src: 'retailer photo', note: 'The 2811 is 1U; a blanking panel fills the second U of its space.' },
  msr1: { img: 'ms-r1-dual-2u', src: 'servethehome.com', note: 'Two MS-R1 front photos in a drawn dual 2U mount. The MS-R1 uses the MS-01 chassis, so MS-01 dual mounts fit.' },
  crs312: { img: 'mikrotik-crs312', src: 'mediaexpert.pl' },
  subs: { img: 'lab-subscribers-shelf', src: 'admireit.co.uk and eloutput.com', note: 'Two Vigor 160-series modems stacked and three NanoPi R76S routers, put together from two photos.' },
  tda: { img: 'pbx-shelf', src: 'proftelecom.by', note: 'The KX-TDA200 is a cabinet; it stands on a 4U shelf.' },
};
const RACK_PHOTO_OF = {
  'patch-a': 'patch', 'patch-b': 'patch', 'patch-c': 'patch', 'patch-d': 'patch', hap1: 'srv1a', hap2: 'srv1a',
  opn1: 'dec', opn2: 'dec', 'mgmt-sw': 'crs326', 'mgmt-sw2': 'crs326', r330: 'r330', l3a: 's4048', l3b: 's4048',
  'wifi-sw': 'poe', 'cctv-sw': 'poe', labsw: 'crs312', msr1a: 'msr1', msr1b: 'msr1', subs: 'subs', nvr: 'nvr', upsa: 'ups', upsb: 'ups',
  blank2: 'cable', blank3: 'cable', siem: 'siem', media: 'media', gpu1: 'b300', gpu2: 'b300', bulk: 'bulk', jbod: 'jbod',
  mdf: 'mdf', arm1: 'srv1b', console: 'kvm', shelf: 'pidp', c3560: 'c3560', srx: 'srx', c7206: 'c7206', exch: 'srv1a',
  sun: 'v240', pbx: 'tda', dslam: 'ma5616', c2811a: 'c2811', c2811b: 'c2811', riscv: 'riscv', retropc: 'retropc', c2511: 'c2500',
};
['pve1', 'pve2', 'pve3', 'pve4', 'pve5', 'tpve1', 'tpve2', 'tpve3', 'tpve4', 'tpve5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730'; });
['ceph1', 'ceph2', 'ceph3', 'ceph4', 'ceph5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730xd'; });
const rackPhoto = id => RACK_PHOTO_SET[RACK_PHOTO_OF[id]] || null;
const RACK_PHOTO_UH = 36; // px per U in photo view; the device width follows from the 19-inch aspect
let rackView = 'diagram';
const rackUH = () => (rackView === 'photo' ? RACK_PHOTO_UH : UH);
let rackCur = 'r1';
let rackSel = null;

function initRack() {
  try { const s = localStorage.getItem('homelab-rack-tab'); if (RACKS[s]) rackCur = s; } catch (e) { /* default rack 1 */ }
  try { if (localStorage.getItem('homelab-rack-view') === 'photo') rackView = 'photo'; } catch (e) { /* default diagram */ }
  renderRackPage();
}

function renderRackPage() {
  const host = document.getElementById('rack');
  const rack = RACKS[rackCur];
  const devs = aiFilter(rack.devices);
  const used = devs.filter(d => !d.side && d.kind !== 'blank').reduce((t, d) => t + d.h, 0);
  rackSel = null;
  host.innerHTML = `
    <div class="subtabs" role="tablist" aria-label="Racks">
      ${Object.entries(RACKS).map(([id, r]) => `<button type="button" role="tab" data-rack="${id}" aria-selected="${id === rackCur}" class="${id === rackCur ? 'on' : ''}">${esc(r.label)}</button>`).join('')}
      <span class="viewswitch" role="group" aria-label="Rack view">${[['diagram', 'Diagram'], ['photo', 'Photos']].map(([v, t]) => `<button type="button" data-view="${v}" aria-pressed="${v === rackView}" class="${v === rackView ? 'on' : ''}">${t}</button>`).join('')}</span>
    </div>
    <div class="rackrow">
      <div class="rackwrap" id="rackwrap"><div class="ucol" id="rack-ucol"></div><div class="frame" id="rack-frame"></div></div>
      <aside class="rackfacts">
        <h2>${esc(rack.label)}</h2>
        <p class="note">${rackView === 'photo' ? 'Photos drawn to scale. Click a device for its details and what the photo shows; devices without a photo stay as labelled boxes.' : 'Click a device for its details.'}</p>
        <dl>${rack.facts(used).filter(Boolean).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
      </aside>
    </div>`;
  host.querySelectorAll('[data-rack]').forEach(b => b.addEventListener('click', () => {
    rackCur = b.dataset.rack;
    try { localStorage.setItem('homelab-rack-tab', rackCur); } catch (e) { /* not kept */ }
    renderRackPage();
  }));
  host.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
    rackView = b.dataset.view;
    try { localStorage.setItem('homelab-rack-view', rackView); } catch (e) { /* not kept */ }
    renderRackPage();
  }));

  const ucol = document.getElementById('rack-ucol');
  const frame = document.getElementById('rack-frame');
  const wrapEl = document.getElementById('rackwrap');
  const uh = rackUH();
  const photoView = rackView === 'photo';
  wrapEl.classList.toggle('photos', photoView);
  wrapEl.style.height = (RACK_U * uh) + 'px';
  // In photo view the frame is exactly as wide as a 19-inch front at this U height, so photos keep their proportions.
  if (photoView) wrapEl.style.width = (42 + 66 + 8 + Math.round(uh * 482.6 / 44.45)) + 'px';
  for (let u = RACK_U; u >= 1; u--) {
    const d = document.createElement('div');
    d.className = 'u';
    d.style.top = ((RACK_U - u) * uh) + 'px';
    if (photoView) { d.style.height = uh + 'px'; d.style.lineHeight = uh + 'px'; }
    d.textContent = 'U' + u;
    ucol.appendChild(d);
  }
  for (const d of devs) {
    if (d.side) {
      const bar = document.createElement('div');
      bar.className = 'pdu ' + d.side;
      const bars = devs.filter(x => x.side);
      if (bars.length > 2) { const k = bars.indexOf(d); bar.style.width = '11px'; bar.style.right = (50 - k * 14) + 'px'; bar.style.lineHeight = '11px'; }
      bar.dataset.id = d.id;
      bar.textContent = d.name.split(' · ')[0];
      bar.addEventListener('click', () => rackSelect(d.id));
      wrapEl.appendChild(bar);
      continue;
    }
    const block = document.createElement('div');
    block.className = 'dev ' + d.kind;
    block.dataset.id = d.id;
    block.style.top = ((RACK_U - (d.u + d.h - 1)) * uh) + 'px';
    block.style.height = (d.h * uh - (photoView ? 1 : 3)) + 'px';
    block.title = d.name;
    const ph = photoView && rackPhoto(d.id);
    if (ph) {
      block.classList.add('photo');
      block.style.backgroundImage = `url("img/racks/${ph.img}.jpg")`;
      block.setAttribute('aria-label', d.name);
    } else {
      if (photoView && d.kind !== 'blank') block.classList.add('nophoto');
      block.innerHTML = `<span class="dn">${esc(d.name)}</span>`;
    }
    block.addEventListener('click', () => rackSelect(d.id));
    frame.appendChild(block);
  }
}

function rackSelect(id) {
  const wrapEl = document.getElementById('rackwrap');
  if (!wrapEl) return;
  wrapEl.querySelectorAll('.rackcard').forEach(c => c.remove());
  wrapEl.querySelectorAll('.sel').forEach(b => b.classList.remove('sel'));
  if (rackSel === id) { rackSel = null; return; }
  const d = RACKS[rackCur].devices.find(x => x.id === id);
  if (!d) return;
  rackSel = id;
  const block = wrapEl.querySelector(`[data-id="${id}"]`);
  if (block) block.classList.add('sel');

  const range = d.side ? 'Side mount' : (d.h === 1 ? `U${d.u}` : `U${d.u}–U${d.u + d.h - 1}`);
  const specs = (d.specs || []).map(s => `<li>${esc(s)}</li>`).join('');
  const bom = d.bom ? `<p class="bomref">BoM item <a href="#bom">${esc(d.bom)}</a></p>` : '';
  const card = document.createElement('div');
  card.className = 'rackcard';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', d.name);
  card.innerHTML = `
    <button type="button" class="x" aria-label="Close">×</button>
    <h3>${esc(d.name)}</h3>
    <div class="meta">${range}${d.h ? ' · ' + d.h + ' U' : ''}</div>
    <ul>${specs}</ul>
    ${bom}${(() => { const ph = rackView === 'photo' && rackPhoto(d.id); return ph ? `<p class="photonote">${ph.note ? esc(ph.note) + ' ' : ''}Photo: ${esc(ph.src)}.</p>` : ''; })()}`;
  const topPx = d.side ? 40 : (RACK_U - (d.u + d.h - 1)) * rackUH();
  card.style.top = Math.max(0, Math.min(topPx, RACK_U * rackUH() - 240)) + 'px';
  card.querySelector('.x').addEventListener('click', () => rackSelect(id));
  wrapEl.appendChild(card);
}

VIEW_INITS.push(initRack);
