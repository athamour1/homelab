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
    ['Space', `${used} of ${RACK_U} U used, with 7U kept free for finds.`],
    ['The idea', 'Your own small phone company and ISP: an Asterisk exchange, a PBX with analog lines to every room, a DSLAM putting VDSL on the same pairs, and a Cisco 7206 as the ISP\u2019s PPPoE server. The Retro lab page has the diagram and the dial plan.'],
    ['Telephone pairs', 'The MDF at U40 is where every house pair lands. Jumper wires on the LSA blocks decide which room gets which line.'],
    ['Consoles', 'The Cisco 2511 gives a serial console to every router, the Sun and the DSLAM. The VT220 on the desk is its terminal.'],
    ['Arm and RISC-V', 'U30: an Ampere Altra Max server with 128 Arm cores, the Arm worker of the test Kubernetes cluster. U31\u201332: four Milk-V Jupiter 2 RISC-V boards forming their own small k0s cluster. The Kubernetes page draws both.'],
    ['Network', 'The Catalyst uplinks to switch B with VLAN 200 (lab), 201 (lab ISP) and 202 (lab compute, the RISC-V boards). OPNsense keeps the old gear off the internet and away from production; the lab ISP and the RISC-V boards get filtered internet. The Arm server skips the Catalyst: two 10GBASE-T links through patch panel D straight to switch B, VLAN 110.'],
    ['Power', 'PDU G on its own 16 A circuit, no battery: about 1.8 kW with everything on, of which the Arm server and the RISC-V boards are about 0.5 kW. Switch off what you are not playing with; the Arm server stays on as a cluster node.'],
    ['Noise', 'The 7206, the 2811s and the Sun are loud. Put rack 3 where noise does not matter, or run them only when you use them.'],
  ],
};
let rackCur = 'r1';
let rackSel = null;

function initRack() {
  try { const s = localStorage.getItem('homelab-rack-tab'); if (RACKS[s]) rackCur = s; } catch (e) { /* default rack 1 */ }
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
    </div>
    <div class="rackrow">
      <div class="rackwrap" id="rackwrap"><div class="ucol" id="rack-ucol"></div><div class="frame" id="rack-frame"></div></div>
      <aside class="rackfacts">
        <h2>${esc(rack.label)}</h2>
        <p class="note">Click a device for its details.</p>
        <dl>${rack.facts(used).filter(Boolean).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
      </aside>
    </div>`;
  host.querySelectorAll('[data-rack]').forEach(b => b.addEventListener('click', () => {
    rackCur = b.dataset.rack;
    try { localStorage.setItem('homelab-rack-tab', rackCur); } catch (e) { /* not kept */ }
    renderRackPage();
  }));

  const ucol = document.getElementById('rack-ucol');
  const frame = document.getElementById('rack-frame');
  const wrapEl = document.getElementById('rackwrap');
  for (let u = RACK_U; u >= 1; u--) {
    const d = document.createElement('div');
    d.className = 'u';
    d.style.top = ((RACK_U - u) * UH) + 'px';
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
    block.style.top = ((RACK_U - (d.u + d.h - 1)) * UH) + 'px';
    block.style.height = (d.h * UH - 3) + 'px';
    block.innerHTML = `<span class="dn">${esc(d.name)}</span>`;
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
    ${bom}`;
  const topPx = d.side ? 40 : (RACK_U - (d.u + d.h - 1)) * UH;
  card.style.top = Math.max(0, Math.min(topPx, 1092 - 240)) + 'px';
  card.querySelector('.x').addEventListener('click', () => rackSelect(id));
  wrapEl.appendChild(card);
}

VIEW_INITS.push(initRack);
