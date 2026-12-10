// Rack page: a sub-tab per rack, each a 42U elevation with a facts panel.
// Click a device to open its sheet in the panel beside the rack: photo, role, hardware and its BoM parts. Click again or × to close.
const RACKS = {
  r1: {
    label: 'Rack 1 · production', devices: DEVICES,
    facts: used => [
      ['Space', `${used} of ${RACK_U} U used: the rack is full. Patch panels E and F took the last two free U, at U11 and U39.`],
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
      ['Space', ai(`${used} of ${RACK_U} U used. U39 is free.`, `${used} of ${RACK_U} U used. U7 to U22 (room for the GPU servers) and U39 are free.`)],
      ['SIEM', 'The Security Onion heavy node at U35 takes two 40G mirror feeds from switch B and keeps running on battery.'],
      AI_ON && ['GPU servers', 'Two 8U NVIDIA HGX B300 servers, eight B300 GPUs each with 288 GB of HBM3e: 16 GPUs and 4.6 TB of GPU memory. Inside each server NVLink joins all eight GPUs at 1.8 TB/s per GPU, so one big model runs on a single server. Eight 800G links join the two servers rail to rail.'],
      ['Media node', ai('A 2U Talos worker with two RTX PRO 4000 Blackwell SFF cards for Jellyfin, Tdarr and Immich. The B300 has no video encoder.', 'A 2U Talos worker with two RTX PRO 4000 Blackwell SFF cards for Jellyfin, Tdarr, Immich and Home Assistant voice.')],
      ['Depth', ai('The B300 chassis is 950 mm deep, so rack 2 is 1200 mm deep to leave room for the power cords behind it.', 'Without the GPU servers a 1000 mm deep rack is enough, like rack 1.')],
      ['Bulk storage', 'The 2U head and the 60-bay JBOD hold 72× 20 TB in one ZFS pool: about 1.12 PB after parity.'],
      ['Tape', 'U37\u201338: an LTO-9 autoloader with 16 slots, on SAS from the bulk head. PBS writes the backups to tape; a monthly set leaves the house.'],
      ['Test cluster', 'Five R730 nodes with 256 GB of RAM each: the same NICs and the same Talos layout as production, on older Intel CPUs. Proxmox Datacenter Manager on the R330 manages both clusters. To move VMs between them, give the VMs the x86-64-v3 CPU type rather than host, because production runs on AMD EPYC.'],
      ['Storage for tests', 'The test cluster uses its own pools on the production Ceph cluster, with quotas and its own cephx users, so a test can never fill or touch production pools.'],
      ['Network', 'All 10G and 40G links run to switches A and B in rack 1 with 5 m DAC cables through the side of the racks. Management switch 2 carries iDRAC and test corosync, with one link to management switch 1.'],
      ['Power', ai('Test nodes and bulk storage: PDUs C and D on phase L3 from the inverter, no UPS; they shut down on battery. The media node and SIEM share PDUs C and D. GPU servers: PDUs E and F, three-phase 63 A, each on its own grid circuit, up to about 29 kW for the pair. Either PDU can carry both servers. They go off when the grid does.', 'Everything in rack 2 runs from PDUs C and D on phase L3 from the inverter, no UPS. On battery the test nodes, bulk storage and media node shut down; the SIEM heavy node stays on.')],
      ['Heat', ai('About 18 kW on average and 34 kW at peak with both B300 servers flat out. The drywall partition at the rack fronts keeps that hot air behind the racks, where the ducted units take it (Room page).', 'About 3.4 kW on average and 4.9 kW at peak. The room air conditioning handles it.')],
      ['Weight', ai('About 800 kg on less than a square metre: the full JBOD, two 119 kg B300 servers and five R730s. That is far above what a normal home floor is rated for, so ask a structural engineer. Use a server lift to install the B300s.', 'About 560 kg when full, mostly the JBOD and the five R730s. Check the floor before you fill it.')],
    ],
  },
};
RACKS.r3 = {
  label: 'Rack 3 · retro lab, Arm and RISC-V', devices: DEVICES3,
  facts: used => [
    ['Space', `${used} of ${RACK_U} U used: 1U free at U39. The PiDP-11, the PiDP-10, the Courier modems and the BBS Pi sit on the desk next to the VT220, not in the rack.`],
    ['The idea', 'Your own small phone company and ISP: an Asterisk exchange, a PBX with analog lines to every room, a DSLAM putting VDSL on the same pairs, a Cisco 7206 as the ISP\u2019s PPPoE server and a Cisco AS5300 for dial-up. The Retro lab page has the diagram and the dial plan.'],
    ['Telephone pairs', 'The MDF at U40 is where every house pair lands. Jumper wires on the LSA blocks decide which room gets which line.'],
    ['Consoles', 'The Cisco 2511 gives a serial console to every router, the Sun, the DSLAM and the AS5300. The VT220 on the desk is its terminal.'],
    ['Dial-up', 'U27\u201328: a Cisco AS5300 with 60 modems on an E1 from the exchange. Any phone line in the house, the Pentium III or a Courier on the desk can dial the lab ISP at up to 56K. U26 is a cable manager above patch panel D.'],
    ['Arm and RISC-V', 'U30: an Ampere Altra Max server with 128 Arm cores, the Arm worker of the test Kubernetes cluster. U31\u201332: four Milk-V Jupiter 2 RISC-V boards, their own small k0s cluster. U33\u201336: four Minisforum MS-R1s in two dual 2U mounts, the Arm lab k0s cluster with 256 GB. The Kubernetes page draws all three.'],
    ['Lab subscribers', 'U37\u201338: two VDSL modems on two DSLAM ports, each with a NanoPi router behind it that dials PPPoE to the 7206 like a real customer. A third NanoPi is the lab ISP\u2019s speed-test server.'],
    ['Network', 'The Catalyst uplinks to switch B with VLAN 200 (lab) and 201 (lab ISP); VLAN 203 and 204, the subscriber LANs, stay on the Catalyst. The lab 10G switch carries VLAN 202 (lab compute: the MS-R1s and the RISC-V boards) to switch B over two 10GBASE-T links through patch panel D. OPNsense keeps the old gear off the internet and away from production; the lab ISP and the lab clusters get filtered internet. The Arm server also skips the Catalyst: two 10GBASE-T links straight to switch B, VLAN 110.'],
    ['Power', 'UPS C and UPS D (Eaton 9PX 3000, 2U each) on two 16 A circuits feed PDUs G and H; either UPS carries the rack alone. About 1.8 kW with everything on, of which the Arm server, the four MS-R1s and the RISC-V boards are about 0.7 kW. Switch off what you are not playing with; the Arm server and the Arm lab stay on as cluster nodes.'],
    ['Noise', 'The 7206, the 3725s and the Sun are loud. Put rack 3 where noise does not matter, or run them only when you use them.'],
  ],
};

// Photo view: a straight front photo per device, drawn to scale (1U = 44.45 mm on a 482.6 mm wide front).
// lib = NetBox device-type library elevation images (CC0). note = what differs from the planned device.
const LIB = 'NetBox device-type library (CC0)';
const RACK_PHOTO_SET = {
  r730: { img: 'dell-r730', src: 'the photo you supplied', note: 'The photo shows the 8 × 3.5-inch version; the plan uses the 8 × 2.5-inch chassis, which has the same width and height.' },
  r730xd: { img: 'dell-r730xd', src: LIB },
  r7515pve: { img: 'dell-r7515-bezel', src: 'the photo you supplied', note: 'Dell EMC R7515 with its bezel on. The front bays do not matter here: the node only uses two boot SSDs.' },
  r330: { img: 'dell-r630', src: LIB, note: 'Dell R630 shown, the closest photo available. The R330 front has four large drive bays.' },
  s4048: { img: 'dell-s4048-on', src: 'product photo supplied by the owner', note: 'The port side: 48 × 10G SFP+ and 6 × 40G QSFP+. In this plan the ports face the rear of the rack, towards the server NICs.' },
  dec: { img: 'deciso-dec4280', src: 'product photo supplied by the owner', note: 'DEC4200-series front.' },
  crs326: { img: 'mikrotik-crs326', src: LIB },
  patch: { img: 'patch-panel-48', src: 'Lanberg product photo supplied by the owner', note: 'Lanberg Cat6 48-port 1U panel.' },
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
  tape: { img: 'symply-xtl-24-2u', src: 'gosymply.com', note: 'SymplyPRO XTL 24, a 2U LTO tape library, stands in for the autoloader; the plan does not fix the model.' },
  jbod: { img: 'wd-data60', src: 'server-fuel.com', note: 'Western Digital Ultrastar Data60. The drives load from the top, so the front shows only the grille.' },
  mdf: { img: 'phone-patch-panel', src: LIB, note: 'A telephone patch panel stands in; the MDF uses LSA-Plus blocks.' },
  kvm: { img: 'kvm-1u', src: LIB, note: 'A 1U KVM switch stands in; the console drawer adds a fold-out screen and keyboard.' },
  riscv: { img: 'riscv-2u-plates', src: 'drawn for this plan', note: 'A drawn front: a solid 2U face with one plate per board, each with a power button and LED holes. The four boards sit behind it.' },
  retropc: { img: 'retro-pc-shelf', src: 'homecomputermuseum.nl', note: 'An IBM PC 300GL stands in for the Pentium III PC: the same late-1990s beige desktop, on a 4U shelf.' },
  c2500: { img: 'cisco-2500-rear', src: 'retailer photo', note: 'The back of a Cisco 2501. The 2511 uses the same chassis, with two 68-pin connectors for its 16 console lines in place of the serial ports.' },
  c3560: { img: 'cisco-c3560-24ps', src: LIB },
  srx: { img: 'juniper-srx240', src: LIB },
  as5300: { img: 'cisco-as5300', src: 'eBay seller’s photo', note: 'The real front: the four fan grilles and the intake vents. Straightened and stretched to the rack width.' },
  c7206: { img: 'cisco-7206vxr', src: 'photo supplied by the plan’s owner', note: 'The front, with six port adapter slots and the I/O controller; cropped and stretched to fill 3U.' },
  v240: { img: 'sun-fire-v240', src: 'Sun System Handbook', note: 'Cropped to the bezel and stretched to the full rack width.' },
  ma5616: { img: 'huawei-ma5616', src: 'photo supplied by the plan’s owner', note: 'Cropped to the chassis and stretched to fill 2U.' },
  c3725: { img: 'cisco-3725', src: 'photo supplied by the plan’s owner', note: 'The front panel of a Cisco 3725; the rack ears are drawn in.' },
  msr1: { img: 'ms-r1-dual-2u', src: 'servethehome.com', note: 'Two MS-R1 front photos in a drawn dual 2U mount. The MS-R1 uses the MS-01 chassis, so MS-01 dual mounts fit.' },
  crs312: { img: 'mikrotik-crs312', src: 'mediaexpert.pl' },
  subs: { img: 'lab-subscribers-shelf', src: 'admireit.co.uk and eloutput.com', note: 'Two Vigor 160-series modems stacked and three NanoPi R76S routers, put together from two photos.' },
  ncp: { img: 'panasonic-kx-ncp500', src: 'photo supplied by the plan’s owner', note: 'Cropped to the front panel and stretched to fill 2U.' },
  ups2u: { img: 'eaton-9px-2u', src: 'NetBox device-type library (CC0)', note: 'An Eaton 9PX 3000 in 2U.' },
};
const RACK_PHOTO_OF = {
  'patch-a': 'patch', 'patch-b': 'patch', 'patch-c': 'patch', 'patch-d': 'patch', 'patch-e': 'patch', 'patch-f': 'patch', hap1: 'srv1a', hap2: 'srv1a',
  opn1: 'dec', opn2: 'dec', 'mgmt-sw': 'crs326', 'mgmt-sw2': 'crs326', r330: 'r330', l3a: 's4048', l3b: 's4048',
  'wifi-sw': 'poe', 'cctv-sw': 'poe', labsw: 'crs312', msr1a: 'msr1', msr1b: 'msr1', subs: 'subs', nvr: 'nvr', upsa: 'ups', upsb: 'ups',
  blank2: 'cable', blank3: 'cable', siem: 'siem', media: 'media', gpu1: 'b300', gpu2: 'b300', bulk: 'bulk', jbod: 'jbod', tape: 'tape',
  mdf: 'mdf', arm1: 'srv1b', console: 'kvm', as5300: 'as5300', cm3: 'cable', c3560: 'c3560', srx: 'srx', c7206: 'c7206', exch: 'srv1a',
  sun: 'v240', pbx: 'ncp', upsc: 'ups2u', upsd: 'ups2u', dslam: 'ma5616', c3725a: 'c3725', c3725b: 'c3725', riscv: 'riscv', retropc: 'retropc', c2511: 'c2500',
};
['pve1', 'pve2', 'pve3', 'pve4', 'pve5'].forEach(id => { RACK_PHOTO_OF[id] = 'r7515pve'; });
['tpve1', 'tpve2', 'tpve3', 'tpve4', 'tpve5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730'; });
['ceph1', 'ceph2', 'ceph3', 'ceph4', 'ceph5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730xd'; });
const rackPhoto = id => RACK_PHOTO_SET[RACK_PHOTO_OF[id]] || null;
const RACK_PHOTO_UH = 36; // px per U in photo view; the device width follows from the 19-inch aspect
let rackView = 'diagram';
const rackUH = () => (rackView === 'photo' ? RACK_PHOTO_UH : UH);
let rackCur = 'r1';
let rackSel = null;
let rackRow = false; // all three racks side by side
// Left to right as you face the rack fronts from the cold side, the same order as on the Room page.
const RACK_ORDER = ['r1', 'r2', 'r3'];
// Cabinet width × depth in mm, from the BoM lines P3, K1 and Q1.
const RACK_CAB = { r1: () => [600, 1000], r2: () => [800, AI_ON ? 1200 : 1000], r3: () => [800, 1000] };
const rackUsed = r => aiFilter(r.devices).filter(d => !d.side && d.kind !== 'blank').reduce((t, d) => t + d.h, 0);

function initRack() {
  try { const s = localStorage.getItem('homelab-rack-tab'); if (RACKS[s]) rackCur = s; } catch (e) { /* default rack 1 */ }
  try { if (localStorage.getItem('homelab-rack-view') === 'photo') rackView = 'photo'; } catch (e) { /* default diagram */ }
  try { rackRow = localStorage.getItem('homelab-rack-row') === '1'; } catch (e) { /* default one rack */ }
  renderRackPage();
}

function rackFactsHTML(rack, used) {
  return `<h2>${esc(rack.label)}</h2>
    <p class="note">${rackView === 'photo' ? 'Photos drawn to scale. Click a device for its full sheet: hardware, role and parts. Devices without a photo stay as labelled boxes.' : 'Click a device for its full sheet: hardware, role and parts.'}</p>
    <dl>${rack.facts(used).filter(Boolean).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
}

function rowFactsHTML() {
  const wide = RACK_ORDER.reduce((t, id) => t + RACK_CAB[id]()[0], 0);
  return `<h2>All three racks</h2>
    <p class="note">Seen from the cold side, the way they stand in the room: rack 1 on the left. Cabinets and ${rackView === 'photo' ? 'photos' : 'devices'} are drawn to scale. Click a device for its full sheet.</p>
    <dl>${RACK_ORDER.map(id => { const r = RACKS[id]; const [w, dep] = RACK_CAB[id](); return `<dt>${esc(r.label)}</dt><dd>${rackUsed(r)} of ${RACK_U} U used · cabinet ${w} × ${dep} mm</dd>`; }).join('')}
    <dt>The row</dt><dd>${(wide / 1000).toFixed(1).replace('.0', '')} m wide and about 2 m tall, fronts in one line.</dd></dl>`;
}

// The BoM lines that make up one unit of a device: the chassis line's group, shared out over the identical devices.
function rackParts(d) {
  const items = ITEMS.filter(i => !i.ai || (i.ai === 'on') === AI_ON);
  const chassis = items.find(i => i.ref === d.bom);
  if (!chassis) return [];
  const all = [].concat(...Object.values(RACKS).map(r => aiFilter(r.devices)));
  const twins = Math.max(1, all.filter(x => x.bom === d.bom).length);
  const owner = chassis.rack;
  const rows = owner ? items.filter(i => i.rack === owner).map(i => [i, i.qty / twins]) : [[chassis, chassis.qty / twins]];
  if (owner !== d.id) items.filter(i => i.rack === d.id).forEach(i => rows.push([i, i.qty]));
  Object.entries(PART_FIX[d.id] || {}).forEach(([ref, q]) => {
    const row = rows.find(([i]) => i.ref === ref);
    const it = items.find(i => i.ref === ref);
    if (row) row[1] = q; else if (it && q) rows.push([it, q]);
  });
  return rows.filter(([, q]) => q > 0);
}

function rackSheet(d) {
  const rackName = Object.values(RACKS).find(r => r.devices.includes(d))?.label || '';
  const range = d.side ? 'Side mount' : (d.h === 1 ? `U${d.u}` : `U${d.u}–U${d.u + d.h - 1}`);
  const ph = rackPhoto(d.id);
  let hw = HW[d.bom];
  if (typeof hw === 'string') hw = HW[hw];
  const parts = rackParts(d);
  const once = parts.filter(([i]) => i.per === 'once').reduce((t, [i, q]) => t + q * i.unit, 0);
  const qty = q => (Number.isInteger(q) ? q : Math.round(q * 10) / 10);
  return `
    <div class="devsheet" role="region" aria-label="${esc(d.name)}">
      <button type="button" class="x" aria-label="Close and show the rack facts">×</button>
      <h2>${esc(d.name)}</h2>
      <div class="meta">${esc(rackName)} · ${range}${d.h && !d.side ? ' · ' + d.h + ' U' : ''}</div>
      ${ph ? `<figure><img src="img/racks/${ph.img}.jpg" alt="${esc(d.name)}"><figcaption>${ph.note ? esc(ph.note) + ' ' : ''}Photo: ${esc(ph.src)}.</figcaption></figure>` : ''}
      ${d.kind === 'blank' ? '<p>Free space. Fit a blanking panel so hot air cannot loop back to the front.</p>' : ''}
      ${(d.specs || []).length ? `<h3>In this plan</h3><ul>${d.specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${hw ? `<h3>Hardware</h3><dl class="hw">${hw.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
      ${parts.length ? `<h3>Parts for this unit</h3>
        <table class="parts"><tbody>${parts.map(([i, q]) => `<tr title="${esc(i.spec || '')}"><td class="num">${qty(q)} ×</td><td>${esc(i.item)} <span class="ref">${esc(i.ref)}</span>${i.url ? ` <a class="buy" href="${esc(i.url)}" target="_blank" rel="noopener" title="Where to buy: ${esc(i.src || '')}">buy ↗</a>` : ''}</td><td class="num">${i.per === 'once' ? eur(q * i.unit) : eur(q * i.unit) + '/mo'}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td></td><td>This unit, one-time</td><td class="num">${eur(once)}</td></tr></tfoot></table>
        <p class="bomref">Prices from the <a href="#bom">bill of materials</a>, including your edits there. Hover a line for its notes.</p>` : ''}
    </div>`;
}

function renderRackPage() {
  const host = document.getElementById('rack');
  rackSel = null;
  const toolbar = `
    <div class="subtabs" role="tablist" aria-label="Racks">
      ${Object.entries(RACKS).map(([id, r]) => { const on = !rackRow && id === rackCur; return `<button type="button" role="tab" data-rack="${id}" aria-selected="${on}" class="${on ? 'on' : ''}">${esc(r.label)}</button>`; }).join('')}
      <span class="viewswitch" role="group" aria-label="Rack view">${[['diagram', 'Diagram'], ['photo', 'Photos']].map(([v, t]) => `<button type="button" data-view="${v}" aria-pressed="${v === rackView}" class="${v === rackView ? 'on' : ''}">${t}</button>`).join('')}</span>
      <button type="button" class="rowswitch${rackRow ? ' on' : ''}" data-row aria-pressed="${rackRow}" title="Show all three racks next to each other, as they stand in the room">Side by side</button>
    </div>`;
  if (rackRow) {
    host.innerHTML = toolbar + `
      <div class="rackrow row">
        <div class="rowscroll" id="rackrowwrap"></div>
        <aside class="rackfacts" id="rack-side">${rowFactsHTML()}</aside>
      </div>`;
  } else {
    const rack = RACKS[rackCur];
    host.innerHTML = toolbar + `
      <div class="rackrow">
        <div class="rackwrap" id="rackwrap"><div class="ucol" id="rack-ucol"></div><div class="frame" id="rack-frame"></div></div>
        <aside class="rackfacts" id="rack-side">${rackFactsHTML(rack, rackUsed(rack))}</aside>
      </div>`;
  }
  host.querySelectorAll('[data-rack]').forEach(b => b.addEventListener('click', () => {
    rackCur = b.dataset.rack;
    rackRow = false;
    try { localStorage.setItem('homelab-rack-tab', rackCur); localStorage.setItem('homelab-rack-row', '0'); } catch (e) { /* not kept */ }
    renderRackPage();
  }));
  host.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
    rackView = b.dataset.view;
    try { localStorage.setItem('homelab-rack-view', rackView); } catch (e) { /* not kept */ }
    renderRackPage();
  }));
  host.querySelector('[data-row]').addEventListener('click', () => {
    rackRow = !rackRow;
    try { localStorage.setItem('homelab-rack-row', rackRow ? '1' : '0'); } catch (e) { /* not kept */ }
    renderRackPage();
  });
  if (rackRow) drawRackRow(); else drawOneRack(RACKS[rackCur]);
}

// One device block in the 19-inch opening, positioned by its U.
function rackBlock(d, uh, photoView) {
  const block = document.createElement('div');
  block.className = 'dev ' + d.kind;
  block.dataset.id = d.id;
  block.style.top = ((RACK_U - (d.u + d.h - 1)) * uh) + 'px';
  block.style.height = (d.h * uh - (photoView ? 1 : (uh < 20 ? 2 : 3))) + 'px';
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
  return block;
}

function drawOneRack(rack) {
  const devs = aiFilter(rack.devices);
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
    frame.appendChild(rackBlock(d, uh, photoView));
  }
}

// All three cabinets in a row, to scale: the U height is chosen so the row fits the page width.
const ROW_HEAD = 34;
function drawRackRow() {
  const wrap = document.getElementById('rackrowwrap');
  if (!wrap) return;
  const photoView = rackView === 'photo';
  const main = document.querySelector('main');
  const avail = (main ? main.clientWidth - 32 : 0) || wrap.clientWidth || 1100;
  const totalMm = RACK_ORDER.reduce((t, id) => t + RACK_CAB[id]()[0], 0);
  const uh = Math.max(8, Math.min(30, Math.floor((avail - 38) / (totalMm / 44.45))));
  const px = mm => Math.round(mm / 44.45 * uh);
  const fw = px(482.6);
  const row = document.createElement('div');
  row.className = 'cabrow' + (photoView ? ' photos' : '') + (uh < 16 ? ' small' : '');
  const ucol = document.createElement('div');
  ucol.className = 'rowu';
  ucol.style.height = (RACK_U * uh) + 'px';
  ucol.style.marginTop = ROW_HEAD + 'px';
  const every = uh < 12 ? 5 : (uh < 16 ? 2 : 1);
  for (let u = RACK_U; u >= 1; u--) {
    if (u % every && u !== 1) continue;
    const d = document.createElement('div');
    d.className = 'u';
    d.style.top = ((RACK_U - u) * uh) + 'px';
    d.style.height = uh + 'px';
    d.style.lineHeight = uh + 'px';
    d.textContent = 'U' + u;
    ucol.appendChild(d);
  }
  row.appendChild(ucol);
  RACK_ORDER.forEach(id => {
    const rack = RACKS[id];
    const [w, dep] = RACK_CAB[id]();
    const cw = px(w);
    const side = Math.floor((cw - fw) / 2);
    const [name, role] = rack.label.split(' · ');
    const cab = document.createElement('div');
    cab.className = 'cab';
    cab.style.width = cw + 'px';
    cab.innerHTML = `<div class="cabhead" style="height:${ROW_HEAD}px" title="${esc(rack.label)}, ${w} × ${dep} mm"><b>${esc(name)}</b><span>${esc(role || '')}</span></div>`;
    const body = document.createElement('div');
    body.className = 'cabbody';
    body.style.height = (RACK_U * uh) + 'px';
    const frame = document.createElement('div');
    frame.className = 'frame';
    // The opening is 19 inches; the blocks inside are inset 4 px, so the frame is 8 px wider.
    frame.style.left = (side - 4) + 'px';
    frame.style.right = 'auto';
    frame.style.width = (fw + 8) + 'px';
    body.appendChild(frame);
    const devs = aiFilter(rack.devices);
    // Vertical PDUs go in the space beside the 19-inch opening, alternating left and right.
    const bars = devs.filter(d => d.side);
    const perSide = Math.max(1, Math.ceil(bars.length / 2));
    const bw = Math.max(4, Math.min(14, Math.floor((side - 6) / perSide) - 3));
    bars.forEach((d, k) => {
      const bar = document.createElement('div');
      bar.className = 'pdu';
      bar.dataset.id = d.id;
      bar.title = d.name;
      bar.style.width = bw + 'px';
      bar.style.lineHeight = bw + 'px';
      const off = 3 + Math.floor(k / 2) * (bw + 3);
      if (k % 2) bar.style.right = off + 'px'; else bar.style.left = off + 'px';
      bar.textContent = bw >= 10 ? d.name.split(' · ')[0] : '';
      bar.addEventListener('click', () => rackSelect(d.id));
      body.appendChild(bar);
    });
    devs.filter(d => !d.side).forEach(d => frame.appendChild(rackBlock(d, uh, photoView)));
    cab.appendChild(body);
    row.appendChild(cab);
  });
  wrap.replaceChildren(row);
}

let rackRowTimer = null;
window.addEventListener('resize', () => {
  if (!rackRow) return;
  clearTimeout(rackRowTimer);
  rackRowTimer = setTimeout(() => { drawRackRow(); if (rackSel) { const b = document.querySelector(`#rackrowwrap [data-id="${rackSel}"]`); if (b) b.classList.add('sel'); } }, 150);
});

function rackSelect(id) {
  const wrapEl = document.getElementById(rackRow ? 'rackrowwrap' : 'rackwrap');
  const side = document.getElementById('rack-side');
  if (!wrapEl || !side) return;
  wrapEl.querySelectorAll('.sel').forEach(b => b.classList.remove('sel'));
  const rack = RACKS[rackCur];
  const back = () => {
    rackSel = null;
    side.classList.remove('open');
    side.innerHTML = rackRow ? rowFactsHTML() : rackFactsHTML(rack, rackUsed(rack));
  };
  if (rackSel === id) { back(); return; }
  const pool = rackRow ? [].concat(...RACK_ORDER.map(r => RACKS[r].devices)) : rack.devices;
  const d = pool.find(x => x.id === id);
  if (!d) return;
  rackSel = id;
  const block = wrapEl.querySelector(`[data-id="${id}"]`);
  if (block) block.classList.add('sel');
  side.innerHTML = rackSheet(d);
  side.classList.add('open');
  side.querySelector('.x').addEventListener('click', () => { wrapEl.querySelectorAll('.sel').forEach(b => b.classList.remove('sel')); back(); });
  // In the single-rack view the panel can sit below the rack on narrow screens: bring it into view.
  // Side by side, the sheet opens as a panel over the right edge of the page, so the racks stay where they are.
  if (rackRow) return;
  const r = side.getBoundingClientRect();
  if (r.top > window.innerHeight || r.bottom < 0) side.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !rackRow || !rackSel) return;
  const x = document.querySelector('#rack-side .x');
  if (x) x.click();
});

VIEW_INITS.push(initRack);
