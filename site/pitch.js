// Pitch: the plan as slides, for presenting it. The numbers come from the other pages (BoM, racks,
// IPs, projects), so the deck follows the AI switch and any BoM edits.
// Arrow keys, space or a swipe move between slides; F presents full screen; G shows all slides; N the notes.
const PK_W = 1280, PK_H = 720;
let pkCur = 0, pkNotes = false, pkGrid = false, pkPresent = false, pkTotal = 0, pkData = [];
try { pkCur = Number(sessionStorage.getItem('homelab-pitch')) || 0; } catch (e) { /* start at slide 1 */ }
try { pkNotes = localStorage.getItem('homelab-pitch-notes') === 'on'; } catch (e) { /* notes start hidden */ }

const PK_CAT = {
  0: 'Proxmox nodes', 1: 'Ceph storage', 2: 'Management', 3: 'Network core', 4: 'Edge and ingress',
  5: 'Wi-Fi and CCTV', 7: 'Rack 3: retro lab', 8: 'Power, cooling, racks', 9: 'Remote sites', 11: 'Optional', 12: 'Side quests', 13: 'Your desk',
};
const pkCat = c => (c === 6 ? ai('Rack 2: GPUs, disks, test', 'Rack 2: disks, test cluster') : PK_CAT[c] || bomCat(c));

// One-time and monthly totals at the BoM's own prices, with or without the AI setup.
function pkDefaultTotals(on) {
  const t = { once: 0, month: 0 };
  ITEMS.filter(i => !i.ai || (i.ai === 'on') === on).forEach(i => {
    const v = Object.assign({ qty: i.qty0, unit: i.unit0 }, (!on && i.off) || {});
    t[i.per === 'month' ? 'month' : 'once'] += v.qty * v.unit;
  });
  return t;
}
const pkK = n => '€\u00a0' + (n >= 1e6 ? (n / 1e6).toFixed(2).replace(/0$/, '') + ' M' : Math.round(n / 1000).toLocaleString('en-GB') + 'k');

function pkServers() {
  return RACK_MAIN.reduce((t, id) => t + aiFilter(RACKS[id].devices).filter(d => ['server', 'test', 'gpu'].includes(d.kind)).length, 0); // racks 4 to 6 are the hardware playground and not counted
}

// The six racks with front photos, to scale, as on the Racks page.
function pkRackRow(uh) {
  const px = mm => Math.round(mm / 44.45 * uh), fw = px(482.6);
  return '<div class="cabrow photos small pk-racks">' + RACK_ORDER.map(id => {
    const rack = RACKS[id];
    const [w, dep] = RACK_CAB[id]();
    const cw = px(w), side = Math.floor((cw - fw) / 2);
    const [name, role] = rack.label.split(' · ');
    const devs = aiFilter(rack.devices);
    const bars = devs.filter(d => d.side);
    const perSide = Math.max(1, Math.ceil(bars.length / 2));
    const bw = Math.max(4, Math.min(10, Math.floor((side - 6) / perSide) - 3));
    const pdus = bars.map((d, k) => `<div class="pdu" title="${esc(d.name)}" style="width:${bw}px;${k % 2 ? 'right' : 'left'}:${3 + Math.floor(k / 2) * (bw + 3)}px"></div>`).join('');
    const blocks = devs.filter(d => !d.side).map(d => {
      const ph = rackPhoto(d.id);
      const pos = `top:${(RACK_U - (d.u + d.h - 1)) * uh}px;height:${d.h * uh - 1}px;`;
      if (ph) return `<div class="dev ${d.kind} photo" title="${esc(d.name)}" style="${pos}background-image:url('img/racks/${ph.img}.jpg')"></div>`;
      return `<div class="dev ${d.kind}${d.kind === 'blank' ? '' : ' nophoto'}" title="${esc(d.name)}" style="${pos}">${d.kind === 'blank' ? '' : `<span class="dn">${esc(d.name)}</span>`}</div>`;
    }).join('');
    return `<div class="cab" style="width:${cw}px"><div class="cabhead" style="height:30px" title="${w} × ${dep} mm"><b>${esc(name)}</b><span>${esc(role || '')}</span></div>`
      + `<div class="cabbody" style="height:${RACK_U * uh}px">${pdus}<div class="frame" style="left:${side - 4}px;right:auto;width:${fw + 8}px">${blocks}</div></div></div>`;
  }).join('') + '</div>';
}

// Small SVG pieces for the slide diagrams. Every line is straight and horizontal or vertical, so none cross.
function pkBox(x, y, w, h, c, title, sub) {
  return `<g class="pk-box"><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="9" style="stroke:${c};fill:color-mix(in srgb, ${c} 9%, var(--panel))"/>`
    + `<text x="${x + 14}" y="${y + (sub ? h / 2 - 3 : h / 2 + 5)}" class="t">${esc(title)}</text>`
    + (sub ? `<text x="${x + 14}" y="${y + h / 2 + 16}" class="s">${esc(sub)}</text>` : '') + '</g>';
}
function pkLine(pts, c, head) {
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  let tip = '';
  if (head) {
    const [x2, y2] = pts[pts.length - 1], [x1, y1] = pts[pts.length - 2];
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    const bx = x2 - dx * 9, by = y2 - dy * 9;
    tip = `<polygon points="${x2},${y2} ${bx - dy * 5},${by + dx * 5} ${bx + dy * 5},${by - dx * 5}" style="fill:${c}"/>`;
    pts = pts.slice(); pts[pts.length - 1] = [bx, by];
  }
  const d2 = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  return `<path d="${head ? d2 : d}" class="pk-ln" style="stroke:${c}"/>${tip}`;
}

function pkChain(label, color, nodes) {
  return `<div class="pk-chain pk-in" style="--c:${color}"><div class="pk-chlab">${esc(label)}</div><div class="pk-chrow">`
    + nodes.map(([t, s], k) => (k ? '<span class="pk-arr" aria-hidden="true"></span>' : '') + `<div class="pk-node"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`).join('')
    + '</div></div>';
}
const pkTile = (c, head, body, extra) => `<div class="pk-tile pk-in" style="--c:${c}"><b>${head}</b><p>${body}</p>${extra || ''}</div>`;

function pitchSlides() {
  const total = BOM_TOTALS.once, month = BOM_TOTALS.month;
  const on = pkDefaultTotals(true), off = pkDefaultTotals(false);
  const aiShare = Math.round((on.once - off.once) / on.once * 100);
  const vlans = IPAM_VLANS().length;
  const used = id => rackUsed(RACKS[id]);
  const core = aiFilter(projectsData()).filter(p => p.kind === 'core');

  const main = aiFilter([
    {
      id: 'cover', cls: 'pk-cover pk-front', kick: 'Homelab datacenter · the pitch',
      title: 'Our own cloud, in one room',
      body: `<figure class="pk-hero pk-in"><img src="${ai('img/render/server-room.jpg', 'img/render/server-room-noai.jpg')}" alt="The server room rendered from this plan: three racks in a wall behind the glass"><figcaption>Rendered from this plan, not a photo</figcaption></figure>
        <p class="pk-lede pk-in">Photos, files, mail, chat, the smart home${ai(', local AI')} and the backups of three houses, on hardware we own and run ourselves.</p>
        <div class="pk-stats">
          <div class="pk-in"><b>6</b><span>racks</span></div>
          <div class="pk-in"><b>${pkServers()}</b><span>servers</span></div>
          <div class="pk-in"><b>${ai('11.2', '5.2')}<small> TB</small></b><span>of RAM</span></div>
          <div class="pk-in"><b>1.6<small> PB</small></b><span>of raw storage</span></div>
          ${ai('<div class="pk-in"><b>16</b><span>B300 GPUs</span></div>')}
        </div>`,
      notes: 'Open with the one-line idea: everything we use online, running at home on hardware we own. The numbers on this slide are the whole plan; the next slides explain why and how.',
    },
    {
      id: 'problem', kick: 'The problem', title: 'Our digital life is rented',
      body: `<p class="pk-lede pk-in">Every month we pay someone else to keep our photos, files, messages and cameras, and they decide what happens to them.</p>
        <div class="pk-swaps pk-c">${[
          ['Google Photos, iCloud', 'Immich', 'photos and videos, face and place search'],
          ['Google Drive, Dropbox', 'OpenCloud', 'files, with Collabora for documents'],
          ['Gmail', 'Stalwart', 'mail, calendars and contacts'],
          ['WhatsApp, Messenger', 'Matrix', 'chat and calls, with bridges so nobody has to switch'],
          ['Password manager', 'Vaultwarden', 'the whole family, shared vaults'],
          ['Cloud cameras', 'Frigate', 'recording and detection that never leave the house'],
          ['GitHub', 'Gitea', 'code, Actions runners and packages'],
          AI_ON ? ['AI subscriptions', 'Local AI', 'chat, coding agents and images on our own GPUs'] : ['Steam re-downloads', 'LANCache', 'download a game once, install it everywhere'],
        ].map(([a, b, c]) => `<div class="pk-swap pk-in"><s>${esc(a)}</s><span class="pk-to" aria-label="becomes">→</span><div><b>${esc(b)}</b><span>${esc(c)}</span></div></div>`).join('')}</div>`,
      notes: 'Ask the room which of these they pay for. The point is control more than money: the cost slide shows this is not the cheap option.',
    },
    {
      id: 'rules', kick: 'The idea', title: 'Four rules the whole design follows',
      body: `<div class="pk-tiles4 num pk-c">
        ${pkTile(COL.core, 'Data never leaves the building', 'All five Ceph hosts sit in rack 1, and Ceph never spans sites. Only encrypted backups go to the parents’ and the friend’s houses.')}
        ${pkTile(COL.compute, 'Every change is tested first', 'Rack 2 holds a test cluster with the same shape as production. Kubernetes changes land there before they reach the family.')}
        ${pkTile(COL.edge, 'The house exposes nothing', 'Published services come in through two Hetzner servers and WireGuard. No port is open at home.')}
        ${pkTile(COL.dc, 'It keeps running', 'Every server has two power supplies on two feeds, two UPS and two phases, with solar, a battery and a generator behind them.')}
      </div>`,
      notes: 'These four rules explain most of the later choices. If someone asks “why not just one big server”, the answer is in rules two and four.',
    },
    {
      id: 'racks', cls: 'pk-split', kick: 'The hardware', title: 'Six racks, side by side',
      body: `<div class="pk-rackgrid"><div class="pk-in pk-rackpic">${pkRackRow(11)}</div><div class="pk-rackfacts">
        <div class="pk-in"><b>Rack 1 · production</b><p>OPNsense pair, both core switches, five Proxmox nodes, five Ceph hosts, the R330 control bench and two UPS. ${used('r1')} of 42 U.</p></div>
        <div class="pk-in"><b>${esc(RACKS.r2.label)}</b><p>${ai('Two HGX B300 servers, the', 'The')} media node, a petabyte of disks with a tape autoloader, the SIEM and the five-node test cluster. ${used('r2')} of 42 U.</p></div>
        <div class="pk-in"><b>Rack 3 · retro lab</b><p>A phone exchange, a DSLAM, a Cisco 7206 and Sun servers, plus the Arm and RISC-V corner. ${used('r3')} of 42 U.</p></div>
        <div class="pk-in"><b>Rack 4 · blade chassis</b><p>A Dell M1000e with 16 blades, a Fibre Channel SAN and a DPU and FPGA lab, in the rack bay. ${used('r4')} of 42 U.</p></div>
        <div class="pk-in"><b>Rack 5 · telecom 2</b><p>A GPON OLT with fibre to the rooms, an ISDN exchange, an E1 leased line and a GPS time server. ${used('r5')} of 42 U.</p></div>
        <div class="pk-in"><b>Rack 6 · legacy and SDN</b><p>A Catalyst 6509, an IBM i server and a Token Ring shelf beside a Juniper MX80 and a SONiC leaf. ${used('r6')} of 42 U.</p></div>
      </div></div>`,
      notes: 'Real front photos, to scale. Rack 1 is what the family depends on; rack 2 is where things are tried first; rack 3 is for fun; racks 4 to 6 are the hardware playground.',
    },
    {
      id: 'core', kick: 'Production', title: 'A small cloud provider’s core',
      body: `<div class="pk-big3 pk-c">
        <div class="pk-tile pk-in" style="--c:${COL.compute}"><div class="pk-num">320 <small>cores</small></div><div class="pk-num2">2.5 TB RAM</div><p><b>Proxmox:</b> five Dell R7515, one 64-core EPYC 7713 and 512 GB each. Any node can fail and the rest carry on.</p></div>
        <div class="pk-tile pk-in" style="--c:${COL.core}"><div class="pk-num">~51 <small>TB</small></div><div class="pk-num2">usable, all SSD</div><p><b>Ceph:</b> five R730xd hosts with 80 SAS SSDs. Three copies of everything, on three different hosts.</p></div>
        <div class="pk-tile pk-in" style="--c:${COL.mgmt}"><div class="pk-num">${ai('16', '14')} <small>nodes</small></div><div class="pk-num2">Talos Kubernetes</div><p><b>Every app runs here,</b> with Cilium, Argo CD, Harbor and Authentik. Git is the only way in.</p></div>
      </div>
      <p class="pk-strip pk-in"><b>Test cluster:</b> five R730 with 256 GB each, the same shape as production. <b>One control point:</b> Proxmox Datacenter Manager on the R330 manages both.</p>`,
      notes: 'This is the part that has to be boring and reliable. Three-way replication on Ceph means a whole host can die without losing data or stopping a VM.',
    },
    {
      id: 'net', kick: 'The network', title: 'Out through Greece, in through Hetzner',
      body: `<p class="pk-lede pk-in">Everyday traffic leaves straight through the two OTE lines. Published services arrive from Hetzner through two WireGuard tunnels, so the house never opens a port.</p>
        <div class="pk-chains pk-c">${pkChain('Everyday traffic', COL.uplink, [['Phones, PCs, TVs', 'family, guest, IoT'], [`${vlans} VLANs`, 'one per purpose'], ['OPNsense', 'HA pair, DEC4280'], ['OTE lines 1 and 2', 'both active'], ['Internet', 'stays in Greece']])}
        ${pkChain('Published services', COL.tunnel, [['Visitors', 'family and friends'], ['Hetzner', '2 × HAProxy'], ['WireGuard ×2', 'one per OTE line'], ['OPNsense', 'filters every packet'], ['HAProxy + WAF', 'at home'], ['Kubernetes', 'the apps']])}</div>
        <div class="pk-chips pk-in"><span>10 and 40 GbE: two Dell S4048-ON</span><span>Wi-Fi 7 mesh</span><span>64 wired cameras on their own VLAN</span><span>Every IP and port written down</span></div>`,
      notes: 'Two paths, never mixed. If Hetzner disappears, the house still works; if one OTE line drops, the other tunnel carries the published services.',
    },
    {
      id: 'house', kick: 'At home', title: 'Four networks in the house',
      body: `<p class="pk-lede pk-in">Every access point broadcasts three Wi-Fi networks, and the cameras are wired on a fourth. OPNsense decides who can reach what.</p>
        <div class="pk-c pk-gwrap">${pkHouseHTML()}</div>`,
      notes: 'This is the part everyone at home touches. Guests never see our devices, the smart home never talks to the internet, and the cameras never leave the house.',
    },
    {
      id: 'apps', kick: 'What it runs', title: 'Everything the family uses, at home',
      body: `<div class="pk-apps pk-c">${[
        [COL.core, 'Cloud', ['OpenCloud', 'Immich', 'Paperless-ngx', 'Vaultwarden', 'Collabora']],
        [COL.remote, 'Talk', ['Matrix', 'Element', 'WhatsApp bridge', 'Stalwart mail', 'Calendars']],
        [COL.compute, 'Home', ['Home Assistant', 'Zigbee2MQTT', 'ESPHome', 'Frigate']],
        [COL.edge, 'Media', ['Jellyfin', 'Tdarr', 'LANCache', '1 PB library']],
        [COL.mgmt, 'Build', ['Gitea', 'Harbor', 'Renovate', 'Coder', 'vcluster']],
        AI_ON && [COL.gen, 'AI', ['vLLM', 'Open WebUI', 'LiteLLM', 'ComfyUI', 'Langfuse']],
      ].filter(Boolean).map(([c, h, list]) => `<div class="pk-app pk-in" style="--c:${c}"><b>${h}</b>${list.map(x => `<span>${esc(x)}</span>`).join('')}</div>`).join('')}</div>
      <p class="pk-strip pk-in"><b>One account for everything:</b> Samba AD with three domain controllers and Authentik single sign-on, from the photo app to the iDRACs.</p>`,
      notes: 'Each column replaces a paid service from the problem slide. One password per person, and leaving the family plan is just disabling one account.',
    },
    {
      id: 'ai', ai: 'on', cls: 'pk-split', kick: 'Local AI', title: 'Our own models, no subscriptions',
      body: `<div class="pk-aigrid pk-c">
        <div class="pk-big1 pk-in"><div class="pk-num">16 <small>× B300</small></div><div class="pk-num2">4.6 TB of GPU memory in two HGX servers</div>
          <p>Large open models at full precision, many users at once, and room for image and video generation next to them.</p></div>
        <ul class="pk-list">
          <li class="pk-in"><b>Chat</b> for the family and friends in Open WebUI, with their own accounts.</li>
          <li class="pk-in"><b>Coding agents</b> through one LiteLLM endpoint that speaks the OpenAI API.</li>
          <li class="pk-in"><b>Images</b> in ComfyUI, on the same GPUs.</li>
          <li class="pk-in"><b>Search</b> over our own documents with local embeddings.</li>
          <li class="pk-in"><b>Safe by default:</b> guardrails on every answer, only approved skills and MCP servers, every call traced.</li>
        </ul>
      </div>
      <p class="pk-strip pk-in warn"><b>The honest part:</b> the AI setup adds about ${pkK(on.once - off.once)} one-time and ${pkK(on.month - off.month)} a month, ${aiShare}% of the whole plan. The BoM lets you start with one server, or none.</p>`,
      notes: 'This is the expensive dream. Everything else in the plan works without it; switch the AI toggle off and every page, total and diagram drops it.',
    },
    {
      id: 'sites', cls: 'pk-split', kick: 'Three houses', title: 'Family and friends on one private network',
      body: `<div class="pk-sitegrid pk-c"><svg class="pk-svg pk-in" viewBox="0 0 620 330" role="img" aria-label="NetBird connects the three houses; backups go from home to the parents and on to the friend">
        ${pkLine([[310, 70], [310, 112]], COL.remote)}
        ${pkLine([[90, 112], [530, 112]], COL.remote)}
        ${pkLine([[90, 112], [90, 160]], COL.remote, true)}${pkLine([[310, 112], [310, 160]], COL.remote, true)}${pkLine([[530, 112], [530, 160]], COL.remote, true)}
        ${pkBox(205, 10, 210, 60, COL.remote, 'NetBird', 'on a third Hetzner server')}
        ${pkBox(10, 160, 160, 70, COL.core, 'Home', 'the six racks')}
        ${pkBox(230, 160, 160, 70, COL.compute, 'Parents', 'PBS and a mesh node')}
        ${pkBox(450, 160, 160, 70, COL.edge, 'Friend', 'PBS and a mesh node')}
        ${pkLine([[170, 195], [230, 195]], COL.backup, true)}${pkLine([[390, 195], [450, 195]], COL.backup, true)}
        <text x="310" y="275" class="c">Backups: home → parents → friend</text>
        <text x="310" y="300" class="c m">encrypted before they leave, so each house holds only ciphertext</text>
      </svg>
      <ul class="pk-list">
        <li class="pk-in"><b>One network</b> for three houses through NetBird, with rules for what each person can reach.</li>
        <li class="pk-in"><b>Off-site backups</b> in a chain, so a fire or a theft costs nothing but hardware.</li>
        <li class="pk-in"><b>A Meshtastic mesh</b> across all three houses, bridged into Matrix.</li>
        <li class="pk-in"><b>The ham shack</b> works from any of them.</li>
      </ul></div>`,
      notes: 'This is what we offer the parents and the friend: they get the services and a backup role, and each house protects the others.',
    },
    {
      id: 'ha', kick: 'Resilience', title: 'Built to fail over',
      body: `<p class="pk-lede pk-in">Every step between a visitor and an app comes in pairs. When one half fails, the other carries on.</p>${pkPairsHTML()}
        <p class="pk-strip pk-in"><b>Still single:</b> switch A (storage) and switch B (uplink). Pairing them with VLT, one bond leg on each, is the open decision that fixes both.</p>`,
      notes: 'Walk the path from left to right: a visitor never depends on one box. Then be honest about the two switches; it is the one open decision on the network.',
    },
    {
      id: 'sec', kick: 'Security', title: 'Locked, encrypted and watched',
      body: `<div class="pk-tiles4 pk-c">
        ${pkTile(COL.edge, 'Nothing exposed', 'Visitors reach Hetzner, never the house. Two WireGuard tunnels carry only the published services.')}
        ${pkTile(COL.mgmt, 'One sign-in', 'Samba AD and Authentik for every app, Proxmox, OPNsense, the iDRACs and the switches. Disable one account and access is gone everywhere.')}
        ${pkTile(COL.core, 'Encrypted everywhere', 'Let’s Encrypt on every web UI, WireGuard between Kubernetes nodes, Ceph secure mode and encrypted backups. Not yet: NFS media and the retro lab.')}
        ${pkTile(COL.siem, 'Watched', 'Security Onion sees every packet through mirror ports on both switches, plus the logs of every device and container.')}
      </div>`,
      notes: 'The usual home-lab weak spots are open ports, shared passwords and self-signed certificates. The plan removes all three.',
    },
    {
      id: 'ops', kick: 'Operations', title: 'Who runs it, and how',
      body: `${pkOpsHTML()}
        <p class="pk-strip pk-in"><b>Kubernetes only changes through Git.</b> Every upgrade takes the same road: test cluster first, then production.</p>`,
      notes: 'Answer the 2 a.m. question: alerts come to the phone, most failures fix themselves (previous slides), and nothing changes in production that did not run on test first.',
    },
    {
      id: 'power', kick: 'Power', title: 'Grid, sun, battery, diesel',
      body: `<svg class="pk-svg pk-in pk-c" viewBox="0 0 1136 290" role="img" aria-label="Grid, solar, generator and battery feed a hybrid inverter, then two UPS, two PDUs and the servers' two power supplies">
        ${[['Grid', ai('three-phase, 85 kVA', 'three-phase, 55 kVA'), COL.ac], ['Solar', '13.5 kWp, 30 panels', COL.pv], ['Battery', '10 kWh LiFePO4', COL.bat], ['Generator', '15 kVA diesel, last resort', COL.gen]]
          .map(([t, s, c], k) => pkLine([[210, 34 + k * 74], [270, 34 + k * 74]], c, true) + pkBox(0, 4 + k * 74, 210, 60, c, t, s)).join('')}
        ${pkBox(270, 4, 200, 282, COL.pv, 'Hybrid inverter', '12 kW, three-phase')}
        ${pkLine([[470, 75], [540, 75]], COL.ac, true)}${pkLine([[470, 215], [540, 215]], COL.ac, true)}
        ${pkBox(540, 40, 170, 70, COL.ac, 'UPS A · L1', '6 kVA online')}${pkBox(540, 180, 170, 70, COL.ac, 'UPS B · L2', '6 kVA online')}
        ${pkLine([[710, 75], [770, 75]], COL.ac, true)}${pkLine([[710, 215], [770, 215]], COL.ac, true)}
        ${pkBox(770, 40, 140, 70, COL.rack, 'PDU A', 'metered')}${pkBox(770, 180, 140, 70, COL.rack, 'PDU B', 'metered')}
        ${pkLine([[910, 75], [970, 75]], COL.rack, true)}${pkLine([[910, 215], [970, 215]], COL.rack, true)}
        ${pkBox(970, 40, 166, 210, COL.rack, 'Rack 1', 'PSU 1 and PSU 2')}
      </svg>
      <p class="pk-strip pk-in">Rack 2 runs on the inverter through its own PDUs; rack 3 has two UPS of its own on two 16 A circuits. ${ai('The GPU servers run on two 63 A circuits outside the inverter. Peak site draw is about 81 kW, so ask ΔΕΔΔΗΕ for an 85 kVA connection first.', 'Peak site draw is about 41 kW, so ask ΔΕΔΔΗΕ for a 55 kVA three-phase connection.')}</p>`,
      notes: 'A power cut is a non-event: the 215 kWh battery takes over the whole site in under 20 ms and the field refills it by day. If it ever runs out, the inverter, its battery and the generator keep rack 1 running and cooled.',
    },
    {
      id: 'fun', kick: 'The fun part', title: 'A phone company, an ISP and an observatory',
      body: `<div class="pk-fungrid pk-c">
        <div class="pk-tile pk-in pk-retro" style="--c:${COL.retro}"><b>Retro telco lab</b><p>An Asterisk exchange, a real PBX, an MDF, a DSLAM and a Cisco 7206: analog phones and VDSL in every room, and real outside calls through the OTE lines.</p><p class="m">Plus the Arm and RISC-V corner: three CPU architectures in one house.</p></div>
        ${[
          [COL.pv, 'Weather station', 'Research grade, on the roof'],
          [COL.gen, 'Earthquake watch', 'Ceph pauses when the ground shakes'],
          [COL.tunnel, 'Ham shack', 'The SV licence, used from anywhere'],
          [COL.wifi, 'Satellites, planes, ships', 'SatNOGS, ADS-B and AIS'],
          [COL.mgmt, 'Observatory', 'A dome that opens, images and closes itself'],
          [COL.edge, 'Drone with a roof dock', 'Waiting on the HCAA'],
        ].map(([c, h, s]) => `<div class="pk-tile pk-in pk-small" style="--c:${c}"><b>${h}</b><p>${s}</p></div>`).join('')}
      </div>`,
      notes: 'None of this is needed, all of it is why it is fun. It reuses the same network, storage and backups as the serious part.',
    },
    {
      id: 'order', kick: 'The plan', title: 'Built in order, one project at a time',
      body: `<ol class="pk-steps pk-c">${core.map((p, k) => `<li class="pk-in"><i>${String(k + 1).padStart(2, '0')}</i><div><b>${esc(p.title)}</b><span>${esc(p.tag)}</span></div></li>`).join('')}</ol>`,
      notes: 'Each step works on its own before the next starts. The first two steps already give a better home network; nothing waits for the expensive parts.',
    },
    {
      id: 'cost', cls: 'pk-split', kick: 'The cost', title: 'What it costs',
      body: (() => {
        const by = {};
        bomItems().forEach(i => { if (i.per !== 'month') by[i.cat] = (by[i.cat] || 0) + i.qty * i.unit; });
        const rows = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
        const max = rows.length ? rows[0][1] : 1;
        return `<div class="pk-costgrid pk-c"><div class="pk-totals">
            <div class="pk-in"><span>One-time</span><b>${eur(total)}</b></div>
            <div class="pk-in"><span>Every month</span><b>${eur(month)}</b></div>
            <p class="pk-in">${ai(`The AI setup is ${aiShare}% of it. Without it the plan is about ${pkK(off.once)} and ${pkK(off.month)} a month.`, 'Electricity and the two Hetzner servers are most of the monthly cost.')}</p>
          </div>
          <div class="pk-bars pk-in" role="img" aria-label="One-time cost by category">${rows.map(([c, v], k) => `<div class="pk-bar${k ? '' : ' top'}"><span>${esc(pkCat(Number(c)))}</span><div class="pk-track"><i style="width:${Math.max(0.6, v / max * 100).toFixed(1)}%"></i></div><b>${pkK(v)}</b></div>`).join('')}</div></div>
          <p class="pk-strip pk-in">Prices were checked in December 2026 where the BoM says so; the rest are estimates. Change a quantity on the BoM page and this slide follows.</p>`;
      })(),
      notes: 'Be upfront: this is not cheaper than subscriptions. It buys control, privacy and a lab. Most of the hardware is refurbished enterprise gear.',
    },
    {
      id: 'phases', kick: 'The cost, step by step', title: 'Pay as you build',
      body: (() => {
        const { ph } = pkPhases();
        const run2 = ph[1] ? ph[1].run : 0;
        const aiPh = ph.find(p => p.ai);
        return `${pkPhasesHTML()}
          <p class="pk-strip pk-in"><b>A working family cloud after phase 2 for ${pkK(run2)}.</b> ${aiPh ? `Without the AI setup, with smaller cooling, the plan is about ${pkK(pkDefaultTotals(false).once)}. ` : ''}One-time costs from the BoM; the monthly bill comes on top.</p>`;
      })(),
      notes: 'Each phase is useful on its own and none forces the next. The bars show where the money goes; the running total shows how far each step takes us.',
    },
    {
      id: 'risks', kick: 'Before we buy', title: 'Open decisions and risks',
      body: `${pkRisksHTML()}`,
      notes: 'Say these out loud before anyone else does. None of them blocks the first two phases.',
    },
    {
      id: 'next', kick: 'Next steps', title: 'Where we start',
      body: `<ol class="pk-next pk-c">
        <li class="pk-in"><b>Power on the R330 bench</b> and build the network: OPNsense, both switches, every VLAN.</li>
        <li class="pk-in"><b>Fill rack 1:</b> Ceph and Proxmox, then Kubernetes and the family cloud.</li>
        <li class="pk-in">${ai('<b>Get quotes for the GPU servers</b>, and ask ΔΕΔΔΗΕ for the 85 kVA connection before buying them.', '<b>Fill rack 2:</b> the test cluster, the bulk storage and the SIEM.')}</li>
        <li class="pk-in"><b>Check the floor</b> for rack 2 and get installer quotes for the ducted cooling.</li>
        <li class="pk-in"><b>Invite family and friends:</b> NetBird, their accounts and their backups.</li>
      </ol>
      <p class="pk-close pk-in">Own the data. Rent only the front door.</p>`,
      notes: 'End on the first concrete step, not the big number. The R330 and the network are cheap and useful on day one.',
    },
  ]);
  main.push({
    id: 'qa', cls: 'pk-cover pk-qa', kick: 'Thank you', title: 'Questions?',
    body: `<p class="pk-lede pk-in">Everything behind these slides is on this page: every rack, cable, address and price. ${ai('Switch the AI setup off to see the plan without the GPUs.', 'Switch the AI setup on to see it with local AI.')}</p>
      <div class="pk-stats">
        <div class="pk-in"><b>${pkK(BOM_TOTALS.once)}</b><span>one-time</span></div>
        <div class="pk-in"><b>${eur(BOM_TOTALS.month)}</b><span>a month</span></div>
        <div class="pk-in"><b>${pkK((pkPhases().ph[1] || { run: 0 }).run)}</b><span>for a working family cloud</span></div>
      </div>
      <div class="pk-qbtns pk-in"><button type="button" data-goto="${main.length + 1}">Appendix: the clusters, one by one →</button><button type="button" data-goto="0">Back to the start</button></div>`,
    notes: 'Leave this up during questions. The appendix has a slide for every cluster if someone asks how a part works.',
  });
  const app = pkAppendix();
  const first = main.length + 2; // slide number of the first appendix slide
  const divider = {
    id: 'appendix', cls: 'pk-divider', kick: 'Appendix', title: 'The clusters, one by one',
    body: `<p class="pk-lede pk-in">One slide per cluster or group of machines: what it is made of, its addresses, what runs on it and what happens when part of it fails.</p>
      <div class="pk-index pk-c">${app.map((g, k) => `<button type="button" class="pk-in" data-goto="${first + k - 1}" style="--c:${g.c}"><i>${first + k}</i><b>${esc(g.short)}</b><span>${esc(g.sub)}</span></button>`).join('')}<button type="button" class="pk-in" data-goto="${first + app.length - 1}" style="--c:${COL.siem}"><i>${first + app.length}</i><b>Easy to unhinged</b><span>Each quest, then crazy ideas</span></button></div>`,
    notes: 'For questions after the pitch. Click an entry to jump to its slide; Home goes back to the start.',
  };
  return main.concat([divider], app.map(pkGroup), pkQuests(first + app.length));
}

// ---------- Appendix: one slide per cluster or machine group ----------
// Addresses, rack units and node lists come from the IPs, Racks and Kubernetes pages.
let PK_MM = [];
const pkMach = id => PK_MM.find(m => m.id === id) || { ports: [] };
const pkIps = (id, re) => [].concat(...pkMach(id).ports.map(p => p.ip || [])).filter(ip => re.test(ip)).map(ip => ip.replace(/ \(.*\)$/, ''));
const pkIp = (id, re) => pkIps(id, re)[0] || '';
const pkUnit = id => pkMach(id).u || '';
const pkCode = (label, ip) => (ip ? `${label ? label + ' ' : ''}<code>${esc(ip)}</code>` : '');
const pkDev = id => RACK_ORDER.map(r => RACKS[r].devices.find(d => d.id === id)).find(Boolean) || { specs: [] };
const pkOn = ([, , a]) => !a || (a === 'on') === AI_ON;
// The Kubernetes nodes on one host of a cluster, as coloured chips.
const pkK8sChips = (ci, hi) => (K8S_CLUSTERS[ci].hosts[hi] || { nodes: [] }).nodes.filter(pkOn).map(([n, r]) => [n, K8S_ROLES[r].color]);
const pkK8sCount = ci => K8S_CLUSTERS[ci].hosts.reduce((t, h) => t + h.nodes.filter(pkOn).length, 0);
const pkLegend = roles => `<div class="pk-legend pk-in">${roles.filter(r => r !== 'gpu' || AI_ON).map(r => `<span style="--c:${K8S_ROLES[r].color}"><b>${esc(K8S_ROLES[r].label)}</b> ${esc(K8S_ROLES[r].size)}</span>`).join('')}</div>`;

function pkGroup(g) {
  if (g.body) return { id: g.id, cls: 'pk-grp', kick: 'Appendix · ' + g.short, title: g.title, notes: g.notes, body: g.body };
  const boxes = `<div class="pk-mrow pk-in n${g.boxes.length}" style="grid-template-columns:repeat(${g.boxes.length},minmax(0,1fr))">${g.boxes.map(b => `<div class="pk-m" style="--c:${b.c || g.c}">`
    + `<div class="pk-mh"><b>${esc(b.name)}</b>${b.tag ? `<span>${esc(b.tag)}</span>` : ''}</div>`
    + (b.lines || []).filter(Boolean).map(l => `<div class="pk-ml">${l}</div>`).join('')
    + (b.chips && b.chips.length ? `<div class="pk-mc">${b.chips.map(([t, c]) => `<i style="--c:${c || b.c || g.c}">${esc(t)}</i>`).join('')}</div>` : '')
    + '</div>').join('')}</div>`;
  const facts = `<dl class="pk-facts pk-in">${g.facts.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  return {
    id: g.id, cls: 'pk-grp', kick: 'Appendix · ' + g.short, title: g.title, notes: g.notes,
    body: `${g.lede ? `<p class="pk-lede pk-in">${g.lede}</p>` : ''}<div class="pk-c pk-gwrap">${boxes}${g.legend || ''}${facts}</div>${g.strip ? `<p class="pk-strip pk-in">${g.strip}</p>` : ''}`,
  };
}

function pkAppendix() {
  PK_MM = ipamMachines();
  const n5 = [1, 2, 3, 4, 5];
  const used48 = id => `${(pkDev(id).specs.join(' ').match(/(\d+) of 48/) || [])[1] || '?'} of 48 ports used`;
  const hz = ((IPAM_SHARED().find(r => r && r[0] === 'Hetzner vSwitch') || [])[1] || '10.250.0.1').split(' · ')[0];
  const hzN = k => hz.replace(/\d+$/, String(k));
  const ax = ITEMS.find(i => i.ref === 'H2'), up = ITEMS.find(i => i.ref === 'H3');
  const eur2 = n => '€\u00a0' + Number(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const last = ip => ip.split('.').pop();

  return aiFilter([
    {
      id: 'g-pve', short: 'Proxmox production', sub: '5 × R7515, every VM', c: COL.compute,
      title: 'Proxmox: the production cluster',
      lede: 'Five identical nodes run every VM. The VM disks live on Ceph, so any VM can run on any node.',
      boxes: n5.map(n => ({ name: `pve${n}`, tag: `Rack 1 ${pkUnit('pve' + n)}`, lines: [pkCode('mgmt', pkIp('pve' + n, /^10\.31\./)), pkCode('Ceph', pkIp('pve' + n, /^10\.20\./))], chips: pkK8sChips(0, n - 1) })),
      legend: pkLegend(['cp', 'w']),
      facts: [
        ['Each node', 'Dell R7515, one AMD EPYC 7713 with 64 cores, 512 GB RAM'],
        ['Together', '320 cores and 2.5 TB RAM; 2 TB with one node down'],
        ['Network', '4 × 10 GbE: Ceph and backups, migration, VM trunk, a spare. 1 GbE for corosync link 0'],
        ['Disks', 'Only two boot SSDs. VM disks are on the Ceph pool vm-disks over RBD'],
        ['Software', 'Proxmox VE 9.2, two corosync links on VLANs 40 and 41'],
        ['Managed by', 'Proxmox Datacenter Manager on the R330, next to the test cluster'],
      ],
      strip: '<b>One node can fail.</b> The control-plane VMs restart elsewhere, worker pods move after five minutes, and the other four keep about 20% spare for them.',
      notes: 'The chips show which Kubernetes VMs live on each node: control planes on nodes 1 to 3, two workers on every node.',
    },
    {
      id: 'g-ceph', short: 'Ceph', sub: '5 × R730xd, 80 SSDs', c: COL.core,
      title: 'Ceph: storage that never leaves the building',
      lede: 'Five storage hosts with SSDs only. Every block is written three times, on three different hosts.',
      boxes: n5.map(n => ({ name: `ceph${n}`, tag: `Rack 1 ${pkUnit('ceph' + n)}`, lines: [pkCode('public', pkIp('ceph' + n, /^10\.20\./)), pkCode('cluster', pkIp('ceph' + n, /^10\.21\./))], chips: [['16 OSDs'], ['mon']] })),
      facts: [
        ['Each host', 'Dell R730xd, 16 × 1.92 TB SAS SSD on an HBA330, 64 GB RAM'],
        ['Capacity', '153.6 TB raw, about 51 TB usable. Fill to about 35 TB so it can heal after losing a host'],
        ['Software', 'Ceph Tentacle (20.2) with cephadm on Rocky Linux 10. Five monitors, three managers'],
        ['Networks', 'Clients on VLAN 20, replication on VLAN 21, both only on switch A'],
        ['Pools', 'vm-disks and k8s-rbd (RBD), CephFS, RGW buckets for S3; test pools with quotas'],
        ['Rules', 'Failure domain: host. Ceph never spans sites; only encrypted backups leave'],
      ],
      strip: '<b>A host can fail and nothing is lost:</b> Ceph re-copies its 16 OSDs onto the other four. Strong shaking from the seismograph sets noout and pauses scrubs.',
      notes: 'Ceph is deliberately its own hardware, not hyperconverged on the Proxmox nodes, so a busy VM never starves storage.',
    },
    {
      id: 'g-k8s', short: 'Production Kubernetes', sub: `Talos, ${pkK8sCount(0)} nodes`, c: COL.mgmt,
      title: 'Talos: the production Kubernetes cluster',
      lede: `${pkK8sCount(0)} nodes: control planes and workers as VMs on the five Proxmox nodes, ${ai('the GPU servers and the media node', 'the media node')} on bare metal.`,
      boxes: K8S_CLUSTERS[0].hosts.map((h, i) => ({ name: h.metal ? 'Bare metal' : h.label.replace('Proxmox node ', 'pve'), tag: h.metal ? 'rack 2' : 'VMs', chips: pkK8sChips(0, i), c: h.metal ? COL.gen : COL.mgmt })).filter(b => b.chips.length),
      legend: pkLegend(['cp', 'w', 'gpu', 'media']),
      facts: [
        ['API', 'Shared address <code>10.10.10.50</code>; the nodes have .51 to .70 on VLAN 10'],
        ['Platform', 'Cilium with Gateway API, cert-manager, Argo CD, Harbor, Kyverno, NeuVector, Tetragon, Authentik; gVisor for untrusted code'],
        ['Storage', 'Rook in external mode: RBD, CephFS and S3 buckets from the Ceph cluster'],
        ['Load balancers', 'Cilium hands out <code>10.10.10.200</code> to .249'],
        ['Deploys', 'Argo CD from Git. Every change lands on the test cluster first'],
        ['Special nodes', `${ai('GPU and media nodes are tainted', 'The media node is tainted')}, so only apps that ask for a GPU land there`],
      ],
      strip: '<b>Replicas spread by Proxmox node,</b> not just by VM, so one host failing never takes every copy of an app.',
      notes: 'Talos has no shell and no SSH: the whole node is configured from Git through its API, so rebuilding a node is quick.',
    },
    {
      id: 'g-test', short: 'Test cluster', sub: '5 × R730 and an Arm worker', c: COL.storage,
      title: 'The test cluster: production, one size smaller',
      lede: 'Five R730s with their own Proxmox and Talos clusters, the same shape as production. Every change lands here first.',
      boxes: n5.map(n => ({ name: `tpve${n}`, tag: `Rack 2 ${pkUnit('tpve' + n)}`, lines: [pkCode('mgmt', pkIp('tpve' + n, /^10\.131\./))], chips: pkK8sChips(1, n - 1) }))
        .concat([{ name: 'Ampere', tag: `Rack 3 ${pkUnit('arm1')}`, lines: ['128 Arm cores, 256 GB', pkCode('', pkIp('arm1', /^10\.110\./))], chips: pkK8sChips(1, 5), c: COL.retro }]),
      facts: [
        ['Each node', 'Dell R730, 2 × Xeon E5-2680 v4, 256 GB RAM, the same NICs as production'],
        ['Proxmox', 'Its own cluster and corosync on VLANs 140 and 141: never touches production quorum'],
        ['Storage', 'Pools test-vm-disks and test-k8s-rbd on the production Ceph, 4 TB quota each'],
        ['Kubernetes', `Talos, ${pkK8sCount(1)} nodes, API on <code>10.110.0.50</code>`],
        ['Network', 'VLAN 110 services, 131 management, 150 migration. No route to production'],
        ['Deploys', 'Its own Argo CD set, pointed at the test overlay'],
      ],
      strip: '<b>VMs can move between the clusters</b> through PDM if they use the x86-64-v3 CPU type: test is Intel, production is AMD.',
      notes: 'Older, cheaper hardware with the same layout. Performance is measured on production, behaviour on test.',
    },
    {
      id: 'g-bench', short: 'Control bench', sub: 'R330 and management', c: COL.ink,
      title: 'The control bench: where everything is run from',
      lede: 'A small R330 is the first box powered on. It installs, watches and manages everything else.',
      boxes: [
        { name: 'R330', tag: `Rack 1 ${pkUnit('r330')}`, lines: [pkCode('mgmt', pkIp('r330', /^10\.31\./)), pkCode('test', pkIp('r330', /^10\.131\./)), pkCode('iDRAC', pkIp('r330', /^10\.30\./))], chips: [['PDM'], ['Docker VM'], ['dc3']] },
        { name: 'Management switch 1', tag: `Rack 1 ${pkUnit('mgmt-sw')}`, lines: ['Out-of-band VLAN 30', 'Corosync VLAN 40', pkCode('admin', pkIp('mgmt-sw', /^10\.30\./))], chips: [['CRS326']] },
        { name: 'Management switch 2', tag: `Rack 2 ${pkUnit('mgmt-sw2')}`, lines: ['Rack 2 iDRACs and BMCs', 'Test corosync VLAN 140', pkCode('admin', pkIp('mgmt-sw2', /^10\.30\./))], chips: [['CRS326']] },
      ],
      facts: [
        ['R330', 'Proxmox with a PDM VM and a Docker VM; 2 × 480 GB SSD mirror, 32 GB RAM'],
        ['Automation', 'Semaphore runs Terraform and Ansible for every machine'],
        ['Hardware watch', 'OpenManage Enterprise watches every iDRAC'],
        ['Directory', 'dc3, the third domain controller, so you can still log in when the clusters are down'],
        ['Out-of-band', 'Every iDRAC, BMC, PDU and UPS card on VLAN 30, admin only'],
        ['Lab clusters', 'The k0sctl configs for the Arm and RISC-V clusters run from here'],
      ],
      strip: '<b>Installed first, from a laptop.</b> Every other server is then installed from here through its iDRAC.',
      notes: 'If everything else is broken, this box and the management switches are how you get back in.',
    },
    {
      id: 'g-gpu', ai: 'on', short: 'GPU servers', sub: '2 × HGX B300', c: COL.gen,
      title: 'The GPU servers',
      lede: 'Two HGX B300 servers on bare metal, joined to the production cluster as GPU workers.',
      boxes: [1, 2].map(n => ({ name: `gpu-${n}`, tag: `Rack 2 ${pkUnit('gpu' + n)}`, lines: [pkCode('Talos', pkIp('gpu' + n, /^10\.10\.10\./)), pkCode('Ceph', pkIp('gpu' + n, /^10\.20\./)), '8 × B300 with 2.3 TB HBM3e', '3 TB DDR5, 8 × 7.68 TB NVMe'], chips: [['gpu=b300'], ['taint nvidia.com/gpu']] })),
      facts: [
        ['GPUs', '16 × B300 SXM with 288 GB HBM3e each, NVLink 5 through NVSwitch inside each server'],
        ['Between them', '8 × ConnectX-8 800G, rail to rail, on <code>10.98.1.0/30</code> to <code>10.98.8.0/30</code>'],
        ['To the cluster', '40G to switches A and B: services, Ceph and NFS'],
        ['Power', '6 × 6.6 kW power supplies each, up to about 14.5 kW, on two 63 A grid circuits'],
        ['Runs', 'vLLM through KServe and llm-d, Ollama, ComfyUI, embeddings and Whisper, behind LiteLLM; Kueue shares the GPUs'],
        ['Weight', '119 kg each; rack 2 reaches about 800 kg, so check the floor first'],
      ],
      strip: '<b>GPU nodes exist only in production.</b> Test GPU changes in their own namespace, limited to one GPU, before rolling them out.',
      notes: 'This is most of the cost of the whole plan. The BoM lets you plan with one server.',
    },
    {
      id: 'g-bulk', short: 'Bulk storage and media', sub: '1 PB of disks, the media node', c: COL.backup,
      title: 'Bulk storage and the media node',
      lede: 'A petabyte of disks for media and backups, and a small GPU node that transcodes and recognises faces.',
      boxes: [
        { name: 'Bulk head', tag: `Rack 2 ${pkUnit('bulk')}`, lines: [pkCode('NFS and PBS', pkIp('bulk', /^10\.22\./)), '12 × 20 TB in the front'], chips: [['PBS'], ['NFS']] },
        { name: 'JBOD', tag: `Rack 2 ${pkUnit('jbod')}`, lines: ['60 × 20 TB, 4U', 'SAS to the head'], chips: [['the heaviest box']] },
        { name: 'Tape', tag: `Rack 2 ${pkUnit('tape')}`, lines: ['LTO-9, 16 slots, 2U', '288 TB native'], chips: [['offline copy']] },
        { name: 'media-1', tag: `Rack 2 ${pkUnit('media')}`, lines: [pkCode('Talos', pkIp('media', /^10\.10\.10\./)), '2 × RTX PRO 4000 SFF'], chips: [['gpu=media']], c: COL.wifi },
      ],
      facts: [
        ['Disks', '72 × 20 TB in seven RAIDZ2 groups of ten, plus two spares'],
        ['Capacity', '1.44 PB raw, about 1.12 PB after parity'],
        ['Serves', 'The PBS datastore for VM backups and the NFS media share, on VLAN 22'],
        ['Off-site', 'The parents’ PBS pulls a copy; the friend’s pulls from the parents’. A monthly tape set goes to the parents’ safe'],
        ['Media node', 'Bare-metal Talos worker: Jellyfin, Tdarr and Immich machine learning'],
        ['Encoders', 'Four NVENC engines for AV1 and HEVC'],
      ],
      strip: '<b>Not yet encrypted:</b> NFS media is the one data link that still travels in the clear.',
      notes: 'The bulk pool also holds the game cache and the etcd backups.',
    },
    {
      id: 'g-net', short: 'Network map', sub: 'Every switch and what hangs on it', c: COL.uplink,
      title: 'The network, end to end',
      body: `<p class="pk-lede pk-in">Switch B carries the traffic, switch A the storage. Each line shows which switch a group uses.</p>${pkNetMapHTML()}
        <p class="pk-strip pk-in"><b>Not drawn:</b> every iDRAC, BMC, PDU and UPS card, and corosync link 0, on the 1 GbE management switches. Every port is on the IPs and ports page.</p>`,
      notes: 'Above switch B is everything that talks to the outside or to people; between the switches the servers; switch A only ever carries storage.',
    },
    {
      id: 'g-ha', short: 'Network failover', sub: 'What breaks and what takes over', c: COL.core,
      title: 'When something breaks',
      body: pkFailHTML(),
      notes: 'Most failures cost seconds or nothing. The two switches are the honest exception, and the reason VLT is on the open decisions list. Test every failover once before trusting it: pull a line, power off a firewall, stop a node.',
    },
    {
      id: 'g-edge', short: 'Network edge', sub: 'OPNsense, switches, HAProxy', c: COL.uplink,
      title: 'The edge: firewalls, switches and HAProxy',
      lede: 'Two firewalls, two core switches and two load balancers, each pair covering for the other.',
      boxes: [
        ...[1, 2].map(n => ({ name: `OPNsense ${n}`, tag: pkUnit('opn' + n), lines: ['DEC4280, 16 cores', pkCode('admin', pkIp('opn' + n, /^10\.30\./))], c: COL.wan })),
        { name: 'Switch B', tag: pkUnit('l3b'), lines: ['Uplinks, VMs, house', used48('l3b')], c: COL.uplink },
        { name: 'Switch A', tag: pkUnit('l3a'), lines: ['Storage only', used48('l3a')], c: COL.storage },
        ...[1, 2].map(n => ({ name: `HAProxy ${n}`, tag: pkUnit('hap' + n), lines: ['Bare metal', pkCode('', pkIp('hap' + n, /^10\.10\.10\./))], c: COL.edge })),
      ],
      facts: [
        ['Firewall', 'OPNsense HA: the CARP address .1 on every VLAN, pfsync over a direct cable'],
        ['Internet', 'OTE lines 1 and 2 on VLANs 901 and 902, both active'],
        ['Tunnels', 'WireGuard wg1 and wg2 to Hetzner, one per OTE line'],
        ['Switch A', 'Dell S4048-ON: Ceph, NFS and migration. Never routed'],
        ['Switch B', 'Dell S4048-ON: services, VM networks, house, lab and the uplinks'],
        ['HAProxy', 'Listens on <code>10.10.10.40</code> and <code>.44</code>, one per tunnel. Ends TLS for published sites, runs the CrowdSec WAF, then re-encrypts to Kubernetes'],
      ],
      strip: '<b>Open decision:</b> pairing the two switches with VLT would remove switch A as a single point of failure.',
      notes: 'Every port of these switches, and which cable lands where, is on the IPs and ports page.',
    },
    {
      id: 'g-siem', short: 'SIEM', sub: 'Security Onion', c: COL.siem,
      title: 'Security Onion: the SIEM',
      lede: 'One heavy node sees every packet that crosses the core switch, plus the logs of every device.',
      boxes: [
        { name: 'Heavy node', tag: `Rack 2 ${pkUnit('siem')}`, lines: [pkCode('data', pkIp('siem', /^10\.33\./)), pkCode('BMC', pkIp('siem', /^10\.30\./))], chips: [['Suricata'], ['Zeek'], ['packet capture']] },
        { name: 'Manager', tag: 'VM on Proxmox', lines: ['<code>10.33.0.92</code>', 'Console and rules'], chips: [['Security Onion manager']] },
        { name: 'Mirror feeds', tag: 'Switch B', lines: ['2 × 40G mirror ports', 'Copies of the switch traffic'], chips: [['SPAN']], c: COL.uplink },
      ],
      facts: [
        ['Heavy node', 'Suricata, Zeek, packet capture, Strelka and Elasticsearch on one box'],
        ['Disks', '8 × 7.68 TB NVMe, about 30 TB usable for packets and logs'],
        ['Feeds', 'Two 40G mirror feeds from switch B'],
        ['Logs', 'Every device, Kubernetes and the home computers'],
        ['Network', 'VLAN 33, its own'],
        ['Power', 'Stays up on battery, so an outage is still recorded'],
      ],
      strip: 'Detections, log sources and sizing are on the SIEM page.',
      notes: 'The point is to notice: a camera calling home, a new device on the IoT VLAN, a login at three in the morning.',
    },
    {
      id: 'g-auth', short: 'Sign-in and certificates', sub: 'Samba AD, Authentik, acme-dns', c: COL.mgmt,
      title: 'One account, real certificates',
      lede: 'One directory for every login, and a real certificate on every web page in the house.',
      boxes: [
        { name: 'Samba AD', tag: 'three DCs', lines: ['dc1, dc2: VMs on Proxmox', 'dc3: on the R330'], chips: [['Kerberos'], ['LDAP']] },
        { name: 'Authentik', tag: 'K8s', lines: ['Single sign-on, OIDC', 'AD is its source'], chips: [['one password']] },
        { name: 'FreeRADIUS', tag: 'K8s', lines: ['Switch and router logins', 'checked against AD'], chips: [['RADIUS']] },
        { name: 'acme-dns', tag: 'Hetzner', lines: ['DNS-01 checks for', esc('int.<domain>')], chips: [['Let’s Encrypt']], c: COL.remote },
        { name: 'OpenBao', tag: 'K8s', lines: ['Secrets, and the CA', 'for client certificates'], chips: [['internal CA']], c: COL.siem },
      ],
      facts: [
        ['Who signs in', 'Windows joins the domain, Linux uses SSSD, the Mac XCreds; Proxmox, OPNsense, the iDRACs and the switches use AD too'],
        ['Admins', 'AD groups map to Proxmox roles, with TOTP on top'],
        ['Certificates', 'cert-manager in both clusters and the ACME clients of Proxmox, PBS, PDM and OPNsense, all through acme-dns'],
        ['In transit', 'WireGuard between Kubernetes nodes and to Hetzner, Ceph secure mode, encrypted off-site backups'],
        ['Not yet', 'NFS media and the retro lab still travel in the clear'],
        ['Time', 'Kerberos needs clocks within five minutes, so the DCs take time from the GNSS stratum 1 clock'],
      ],
      strip: '<b>The directory stays out of Kubernetes:</b> if the cluster is down, you still need to log in to fix it.',
      notes: 'One account per person, removed in one place when someone leaves. No browser warnings anywhere, because every certificate is a real one.',
    },
    {
      id: 'g-arm', short: 'Arm lab', sub: 'k0s on 4 × MS-R1', c: COL.retro,
      title: 'The Arm lab cluster',
      lede: 'Four Minisforum MS-R1s as a k0s cluster: 48 Arm cores and 256 GB of ECC memory in 4U.',
      boxes: [1, 2, 3, 4].map(n => ({ name: `al-${n}`, tag: `Rack 3 ${pkUnit(n < 3 ? 'msr1a' : 'msr1b')}`, lines: [pkCode('', pkIps(n < 3 ? 'msr1a' : 'msr1b', /^10\.202\./)[(n - 1) % 2]), '12 cores, 64 GB ECC'], chips: [[n === 4 ? 'worker' : 'controller + worker', K8S_ROLES[n === 4 ? 'alw' : 'alc'].color]] })),
      facts: [
        ['Shape', 'Three controllers that also run pods and one worker: etcd survives one node failing'],
        ['API', 'A k0s virtual address, <code>10.202.0.20</code>, on VLAN 202'],
        ['Disks', '2 TB NVMe each for local volumes and the image cache. No Ceph'],
        ['Network', '10 GbE to the lab switch. OPNsense lets it reach only mirrors, Gitea and Harbor'],
        ['Why k0s', 'Support for the CIX P1 chip is still arriving in the mainline kernel; try Talos on node 4 later'],
        ['Runs', 'Gitea Actions runners, Hercules, emulators and BGP labs'],
      ],
      strip: '<b>Managed from the R330</b> with its own k0sctl config in Git, outside the production Argo CD.',
      notes: 'These replaced twenty Raspberry Pis: more memory, ECC and 10 GbE in less space.',
    },
    {
      id: 'g-rv', short: 'RISC-V lab', sub: 'k0s on 4 × Jupiter 2', c: COL.remote,
      title: 'The RISC-V lab cluster',
      lede: 'Four Milk-V Jupiter 2 boards as their own k0s cluster, because Talos does not build for RISC-V.',
      boxes: [1, 2, 3, 4].map(n => ({ name: `rv-${n}`, tag: `Rack 3 ${pkUnit('riscv')}`, lines: [pkCode('', pkIps('riscv', /^10\.202\./)[n - 1]), '8 RVA23 cores, 32 GB'], chips: [['controller + worker']] })),
      facts: [
        ['Shape', 'All four are controllers that run pods. Quorum is 3 of 4, so one board can fail'],
        ['API', 'A k0s virtual address, <code>10.202.0.10</code>, on VLAN 202'],
        ['k0s', 'Built from source for riscv64, with ETCD_UNSUPPORTED_ARCH=riscv64 on every board'],
        ['Disks', '1 TB NVMe each for local volumes. No Ceph'],
        ['Images', 'Built for amd64, arm64 and riscv64 and pushed to Harbor under one tag'],
        ['Runs', 'riscv64 builds, ports of our own apps, benchmarks against Arm and x86'],
      ],
      strip: '<b>Expect missing images:</b> many charts have no riscv64 build yet. Start with small apps of our own.',
      notes: 'A cluster that is allowed to break. It shares nothing with the others but the network.',
    },
    {
      id: 'g-off', short: 'Off-site', sub: 'Hetzner and the other houses', c: COL.tunnel,
      title: 'Off-site: Hetzner and the two other houses',
      lede: 'Three rented Hetzner servers are the front door; the parents’ and the friend’s houses keep the backups.',
      boxes: [
        { name: 'HAProxy 1', tag: 'AX42', lines: [pkCode('vSwitch', hzN(1)), 'wg1 to OPNsense'], chips: [['public /29'], ['CrowdSec']] },
        { name: 'HAProxy 2', tag: 'AX42', lines: [pkCode('vSwitch', hzN(2)), 'wg2 to OPNsense'], chips: [['keepalived'], ['CrowdSec']] },
        { name: 'NetBird', tag: 'AX42', lines: [pkCode('vSwitch', hzN(3)), 'Also runs acme-dns'], chips: [['self-hosted']] },
        { name: 'Parents', tag: 'Remote site', lines: ['PBS and a NetBird router', 'Pulls from home'], chips: [['second copy']], c: COL.compute },
        { name: 'Friend', tag: 'Remote site', lines: ['PBS and a NetBird router', 'Pulls from the parents'], chips: [['third copy']], c: COL.edge },
      ],
      facts: [
        ['Servers', `Three AX42s at ${ax ? eur2(ax.unit) : '€ 97.30'} a month each, plus ${up ? eur2(up.unit) : '€ 43.00'} each for the 10G uplink`],
        ['vSwitch', 'VLAN 4000 between them, <code>10.250.0.0/24</code>, MTU 1400'],
        ['Tunnels', 'wg1 and wg2 on <code>10.254.1.0/30</code> and <code>10.254.2.0/30</code>: .1 home, .2 Hetzner'],
        ['Public', 'A /29, with the HAProxy shared address moving between the two'],
        ['NetBird', 'Family and friends join the private network; backups go peer to peer, not through Hetzner'],
        ['Backups', 'Encrypted before they leave: home → parents → friend'],
      ],
      strip: '<b>Open decision:</b> which HAProxy frontends family and friends can reach through NetBird.',
      notes: 'If Hetzner disappears, only the published services stop. The house, its apps and its backups keep working.',
    },
    {
      id: 'g-backup', short: 'Backups and recovery', sub: 'Three houses, two tools', c: COL.backup,
      title: 'Backups: three copies in three houses',
      body: `<div class="pk-c pk-gwrap"><div class="pk-chains">
          ${pkChain('Virtual machines', COL.backup, [['Proxmox VMs', 'scheduled backups'], ['PBS at home', 'on the bulk storage'], ['Parents’ PBS', 'pulls a copy'], ['Friend’s PBS', 'pulls from the parents']])}
          ${pkChain('Kubernetes', COL.mgmt, [['Apps and volumes', 'namespaces and PVCs'], ['Velero with Kopia', 'from both clusters'], ['RGW bucket', 'on Ceph'], ['Parents’ NAS', 'nightly copy']])}
        </div>
        <dl class="pk-facts pk-in">
          <div><dt>Databases</dt><dd>CloudNativePG writes PostgreSQL backups to RGW buckets</dd></div>
          <div><dt>Directory</dt><dd>samba-tool domain backup runs every night to PBS</dd></div>
          <div><dt>Lab clusters</dt><dd>etcd backups kept on the bulk storage</dd></div>
          <div><dt>Tape and M-DISC</dt><dd>LTO-9 weekly, a monthly set in the parents’ safe; photos and documents on write-once discs yearly</dd></div>
          <div><dt>Encrypted</dt><dd>Before they leave the house; the other houses hold only ciphertext</dd></div>
          <div><dt>Not off-site</dt><dd>The 1 PB media library: the parents’ NAS cannot hold it, so only the PBS dataset is copied</dd></div>
          <div><dt>Tested</dt><dd>Every change on the test cluster runs a Velero restore test</dd></div>
        </dl></div>
        <p class="pk-strip pk-in"><b>Ceph is not a backup:</b> it can only replicate to another Ceph cluster, so every copy goes through PBS or Velero.</p>`,
      notes: 'If the house burns down, we lose hardware and the media library, not the photos, documents, mail or the cluster configuration.',
    },
    {
      id: 'g-power', short: 'Power and cooling', sub: 'Rack by rack, and the room', c: COL.ac,
      title: 'Power and cooling, rack by rack',
      lede: `Rack 1 rides through anything; the rest is fed by what it needs. ${roomS ? `${roomS.p.n} ducted units cool the glass room.` : ''}`,
      boxes: aiFilter([
        { name: 'Rack 1', tag: 'UPS A and B', lines: ['PDU A on L1, PDU B on L2', '2.7 kW avg, 4.8 kW peak'], chips: [['2 × 6 kVA online'], ['inverter']], c: COL.ac },
        { name: 'Rack 2', tag: 'PDUs C, D', lines: ['L3 through the inverter', '3.4 kW avg, 4.9 kW peak'], chips: [['no UPS']], c: COL.gen },
        { ai: 'on', name: 'GPU servers', tag: 'PDUs E, F', lines: ['Two 63 A circuits', 'Up to 29 kW together'], chips: [['grid only']], c: COL.gen },
        { name: 'Rack 3', tag: 'UPS C, D', lines: ['Two 16 A circuits', 'PDUs G, H · 1.8 kW'], chips: [['2 × 3 kVA online']], c: COL.retro },
        roomS && { name: 'Cooling', tag: `${roomS.p.n} units`, lines: [`${roomS.p.n} × ${roomS.p.kw} kW ducted`, `Peak heat ${roomNumbers(roomS).peak.toFixed(1)} kW`], chips: [[`one off: ${roomNumbers(roomS).usable.toFixed(0)} kW left`]], c: COL.wifi },
      ].filter(Boolean)),
      facts: [
        ['Grid', ai('Three-phase; about 81 kW at full load, so an 85 kVA connection', 'Three-phase; about 41 kW at full load, so 55 kVA, and 85 kVA for the solar field')],
        ['Behind the grid', 'A 12 kW hybrid inverter with a 10 kWh LiFePO4 battery and 13.5 kWp on the roof; it starts the 15 kVA generator itself'],
        ['Every server', 'Two power supplies on two PDUs; in rack 1 also two UPS and two phases'],
        ['The room', roomS ? `${(roomS.p.W / 100 + 3).toFixed(1)} × ${(roomD(roomS.p) / 100).toFixed(1)} m behind glass, with a rack bay for more racks: the cold side in front of the racks, the hot side behind them` : 'A glass room with a cold side in front of the racks and a hot side behind them'],
        ['Airflow', 'The units hang above the hot side and blow cold air through the partition to the rack fronts'],
        ['Electricity', `About ${eur(bomItems().filter(i => i.per === 'month' && /electricity/i.test(i.item)).reduce((t, i) => t + i.qty * i.unit, 0))} a month before solar; the 74 kWp field, the 36 kWp roof array and the 215 kWh battery cover ${ai('about 56 %', 'about 98 %')} of it`],
      ],
      strip: ai('<b>Rack 2 is the hard part:</b> about 800 kg and up to 34 kW of heat in one rack.', '<b>Rack 2 weighs about 560 kg</b> when full: check the floor before filling it.'),
      notes: 'The Power and Room pages have the calculators: battery runtime, solar, cooling and the load per phase.',
    },
    {
      id: 'g-retro', short: 'Retro telco lab', sub: 'Rack 3: phones and an ISP', c: COL.retro,
      title: 'Rack 3: the retro telco lab',
      lede: 'Telco and enterprise gear from the 2000s, wired as a phone company and an ISP for the house.',
      boxes: [
        { name: 'Exchange', tag: pkUnit('exch'), lines: ['Asterisk', pkCode('', pkIp('exch', /^10\.200\./))] },
        { name: 'PBX', tag: pkUnit('pbx'), lines: ['Panasonic KX-NCP500', pkCode('', pkIp('pbx', /^10\.200\./))] },
        { name: 'Cisco 7206', tag: pkUnit('c7206'), lines: ['The BRAS', pkCode('', pkIp('c7206', /^10\.200\./))] },
        { name: 'DSLAM', tag: pkUnit('dslam'), lines: ['Huawei MA5616', pkCode('', pkIp('dslam', /^10\.200\./))] },
        { name: 'Routers', tag: pkUnit('srx'), lines: ['Cisco 3725 ×2, SRX', pkCode('', `${pkIp('c3725a', /^10\.200\./)}–.${last(pkIp('srx', /^10\.200\./))}`)] },
        { name: 'Sun V240', tag: pkUnit('sun'), lines: ['SPARC, Solaris', pkCode('', pkIp('sun', /^10\.200\./))] },
      ],
      facts: [
        ['Phones', 'Analog phones and VDSL in every room, through the MDF'],
        ['Outside calls', 'Real calls in and out through the OTE lines'],
        ['ISP', 'The 7206 ends PPPoE on <code>100.64.0.0/24</code>; an AS5300 answers 56K dial-up'],
        ['Switching', 'A Catalyst 3560 on lab VLANs 200 and 201'],
        ['Power', 'UPS C and D on two 16 A circuits, PDUs G and H: about 1.8 kW, on a few hours a day'],
        ['Also here', 'The Arm and RISC-V corner; a PiDP-11, a PiDP-10 and a BBS on the desk'],
      ],
      strip: '<b>The one part allowed to be insecure:</b> it stays on its own VLANs, away from the family networks.',
      notes: 'The most fun per euro in the plan: a whole phone company for the price of a few servers.',
    },
    {
      id: 'g-side', short: 'Side quests', sub: 'Roof, radio and sky', c: COL.pv,
      title: 'Side quests: the roof, the radio and the sky',
      body: (() => {
        const side = projectsData().filter(p => p.kind === 'side');
        const cost = bomItems().filter(i => i.cat === 12 && i.per !== 'month').reduce((t, i) => t + i.qty * i.unit, 0);
        const cols = [COL.pv, COL.gen, COL.tunnel, COL.wifi, COL.remote, COL.mgmt, COL.core, COL.edge];
        return `<p class="pk-lede pk-in">Eight projects that use the same network, storage and backups as the serious part. All of them together: ${pkK(cost)} in the BoM.</p>
          <div class="pk-sides pk-c">${side.map((p, k) => `<div class="pk-tile pk-in pk-small" style="--c:${cols[k % cols.length]}"><b>${esc(p.title)}</b><p class="pk-tag">${esc(p.tag)}</p><p>${esc(p.what.split('. ')[0].replace(/\.$/, ''))}.</p></div>`).join('')}</div>`;
      })(),
      notes: 'Each one has its own section on the Side quests page, with the parts and how it connects.',
    },
  ]);
}

// ---------- Network slides: the pairs in the main pitch, the map and the failure table in the appendix ----------
function pkPairsHTML() {
  const cols = [
    ['Hetzner', COL.tunnel, ['HAProxy 1', 'public /29'], ['HAProxy 2', 'public /29'], 'keepalived', 'The public address moves to the other server by VRRP in seconds.'],
    ['Tunnels', COL.wan, ['wg1', 'over OTE line 1'], ['wg2', 'over OTE line 2'], 'health checks', 'A dead line or server is dropped; the other path carries everything.'],
    ['Firewalls', COL.core, ['OPNsense 1', 'DEC4280'], ['OPNsense 2', 'DEC4280'], 'CARP + pfsync', 'The backup takes over the gateway with every open connection.'],
    ['Home ingress', COL.edge, ['HAProxy 1', 'bare metal'], ['HAProxy 2', 'bare metal'], 'keepalived', '10.10.10.40 and .44 move to whichever one is alive.'],
    ['Kubernetes', COL.mgmt, ['3 control planes', 'on 3 nodes'], ['10 workers', 'on 5 nodes'], 'etcd quorum', 'Two of three keep the API up; replicas sit on different nodes.'],
  ];
  return `<div class="pk-pairs pk-c">${cols.map(([h, c, a, b, how, cap]) => `<div class="pk-pair pk-in" style="--c:${c}">
      <div class="pk-ph">${esc(h)}</div>
      <div class="pk-pcard"><div><b>${esc(a[0])}</b><span>${esc(a[1])}</span></div><em>${esc(how)}</em><div><b>${esc(b[0])}</b><span>${esc(b[1])}</span></div></div>
      <p>${esc(cap)}</p></div>`).join('')}</div>
    <div class="pk-chips pk-in"><span>Everyday traffic: a gateway group over both OTE lines</span><span>Corosync on two separate links</span><span>Ceph: three copies on three hosts</span><span>Every server: two power supplies on two feeds</span></div>`;
}

// The physical network as two buses: switch B above the servers, switch A below. Every line is vertical, so none cross.
function pkNetMapHTML() {
  const W = 1136;
  const top = [
    { t: 'OTE lines', s: 'VLANs 901 and 902', c: COL.wan, d: [-24, 24] },
    { t: 'OPNsense 1', s: 'CARP master', c: COL.core, d: [-4, 4] },
    { t: 'OPNsense 2', s: 'CARP backup', c: COL.core, d: [-4, 4] },
    { t: 'HAProxy ×2', s: 'keepalived', c: COL.edge, d: [-24, 24] },
    { t: 'Management', s: '1 GbE, out-of-band', c: COL.mgmt, d: [0] },
    { t: 'Wi-Fi and CCTV', s: 'two PoE switches', c: COL.wifi, d: [-24, 24] },
    { t: 'Rack 3 lab', s: 'Catalyst, 10G, Arm', c: COL.retro, d: [-24, 20, 28] },
  ];
  const mid = aiFilter([
    { t: 'Proxmox ×5', s: 'A: Ceph, backups, migration · B: VMs', c: COL.compute, b: [0], a: [-4, 4] },
    { t: 'Ceph ×5', s: 'A: public, cluster · B: updates', c: COL.core, b: [0], a: [-4, 4] },
    { t: 'Test ×5', s: 'A: Ceph, backups · B: test VLANs', c: COL.storage, b: [0], a: [-4, 4] },
    { ai: 'on', t: 'GPU ×2', s: '40G to A and B', c: COL.gen, b: [0], a: [0] },
    { t: 'Media node', s: 'A: NFS · B: services', c: COL.wifi, b: [0], a: [0] },
    { t: 'Bulk storage', s: 'A only: NFS and PBS', c: COL.backup, b: [], a: [-4, 4] },
    { t: 'SIEM', s: 'B: data and mirror', c: COL.siem, b: [-24, -16], m: [20, 28], a: [] },
  ]);
  const Y = { t0: 0, t1: 70, b0: 106, b1: 138, m0: 174, m1: 262, a0: 298, a1: 330 };
  const place = (n, w) => { const gap = (W - n * w) / (n - 1); return k => Math.round(k * (w + gap)); };
  const v = (x, y0, y1, c, dash) => `<i class="pk-v${dash ? ' dash' : ''}" style="left:${x - 1}px;top:${y0}px;height:${y1 - y0}px;--c:${c}"></i>`;
  let h = '';
  const tw = 148, tx = place(top.length, tw);
  top.forEach((b, k) => {
    const x = tx(k), cx = x + tw / 2;
    b.d.forEach(dx => { h += v(cx + dx, Y.t1, Y.b0, COL.uplink); });
    h += `<div class="pk-nb" style="left:${x}px;top:${Y.t0}px;width:${tw}px;height:${Y.t1 - Y.t0}px;--c:${b.c}"><b>${esc(b.t)}</b><span>${esc(b.s)}</span></div>`;
  });
  // pfsync: the direct cable between the two firewalls
  const p1 = tx(1) + tw, p2 = tx(2);
  h += `<i class="pk-hz" style="left:${p1}px;top:${(Y.t0 + Y.t1) / 2}px;width:${p2 - p1}px;--c:${COL.core}"></i>`;
  const mw = mid.length > 6 ? 150 : 172, mx = place(mid.length, mw);
  mid.forEach((b, k) => {
    const x = mx(k), cx = x + mw / 2;
    b.b.forEach(dx => { h += v(cx + dx, Y.b1, Y.m0, COL.uplink); });
    (b.m || []).forEach(dx => { h += v(cx + dx, Y.b1, Y.m0, COL.siem, true); });
    b.a.forEach(dx => { h += v(cx + dx, Y.m1, Y.a0, COL.storage); });
    h += `<div class="pk-nb" style="left:${x}px;top:${Y.m0}px;width:${mw}px;height:${Y.m1 - Y.m0}px;--c:${b.c}"><b>${esc(b.t)}</b><span>${esc(b.s)}</span></div>`;
  });
  h += `<div class="pk-bus" style="top:${Y.b0}px;height:${Y.b1 - Y.b0}px;--c:${COL.uplink}"><b>Switch B · uplink</b> services, VM networks, WAN, house and lab VLANs</div>`;
  h += `<div class="pk-bus" style="top:${Y.a0}px;height:${Y.a1 - Y.a0}px;--c:${COL.storage}"><b>Switch A · storage</b> Ceph, NFS and migration only, never routed</div>`;
  return `<div class="pk-netmap pk-in pk-c" style="height:${Y.a1}px" role="img" aria-label="Network map: firewalls, ingress, management, house and lab on switch B; servers between switch B and switch A">${h}</div>
    ${legendHTML([['Link', COL.uplink], ['Storage link', COL.storage], ['Mirror to the SIEM', COL.siem, true]]).replace('class="legend"', 'class="legend pk-in pk-nlegend"')}`;
}

function pkFailHTML() {
  const T = { none: COL.compute, seconds: COL.core, minutes: COL.retro, partial: COL.edge, 'until fixed': COL.siem };
  const rows = [
    ['An OTE line', 'Everyday traffic moves to the other line through the OPNsense gateway group. Health checks send published services through the other tunnel.', 'seconds'],
    ['An OPNsense node', 'CARP makes the other node master. pfsync has already copied every open connection, and the WireGuard tunnels follow the master.', 'seconds'],
    ['A Hetzner server', 'keepalived moves the public address to the other HAProxy, which reaches home through either tunnel over the vSwitch.', 'seconds'],
    ['A home HAProxy', 'keepalived moves 10.10.10.40 and .44 to the other one.', 'seconds'],
    ['A corosync link', 'The cluster keeps talking on the other link: VLAN 40 on the management switch, VLAN 41 on switch B.', 'none'],
    ['A Ceph host', 'Every block still has two copies. Ceph re-copies the lost disks onto the other four hosts.', 'none'],
    ['A Proxmox node', 'Control-plane VMs restart on another node; worker pods move after five minutes. The other four keep about 20% spare.', 'minutes'],
    ['All of Hetzner', 'Published services and NetBird stop. The house, its internet and every app inside keep working.', 'partial'],
    ['Switch A or switch B', 'Still single. Switch A takes every VM’s disks with it; switch B the internet and the VM networks. Pairing them with VLT is the open decision.', 'until fixed'],
  ];
  return `<div class="pk-fail pk-c" role="table">
    <div class="pk-frow pk-fhead pk-in" role="row"><span role="columnheader">What fails</span><span role="columnheader">What takes over</span><span role="columnheader">Outage</span></div>
    ${rows.map(([a, b, t]) => `<div class="pk-frow pk-in" role="row"><b role="cell">${esc(a)}</b><span role="cell">${esc(b)}</span><i role="cell" style="--c:${T[t]}">${esc(t)}</i></div>`).join('')}
  </div>`;
}

// ---------- More main-pitch slides: house networks, operations, phases, open decisions ----------
function pkHouseHTML() {
  const nets = [
    [COL.compute, 'Family', 'Home', '70, 73–75', 'WPA3 on 2.4, 5 and 6 GHz, fast roaming; one VLAN per house'],
    [COL.edge, 'Guests', 'Home-Guest', '71', 'Client isolation and a bandwidth limit'],
    [COL.pv, 'Smart home', 'Home-IoT', '72', '2.4 GHz only, for devices that cannot do better'],
    [COL.cctv, 'Cameras', 'wired only', '60', 'Their own PoE switch; recordings stay on the NVR'],
  ];
  // y = allowed, p = partly, n = blocked
  const cols = ['Internet', 'Home services', 'Smart home', 'Cameras', 'Lab and admin'];
  const rows = [
    ['Family', [['y', 'yes'], ['y', 'yes'], ['y', 'control, casting'], ['p', 'NVR view only'], ['n', 'VPN for admins']]],
    ['Guests', [['p', 'rate-limited'], ['p', 'public ones only'], ['n'], ['n'], ['n']]],
    ['Smart home', [['n', 'DNS and time only'], ['p', 'automation only'], ['p', 'among themselves'], ['n'], ['n']]],
    ['Cameras', [['n'], ['n'], ['n'], ['p', 'to the NVR only'], ['n']]],
  ];
  const mark = { y: '✓', p: '◐', n: '✕' };
  return `<div class="pk-nets pk-in">${nets.map(([c, h, ssid, vlan, s]) => `<div class="pk-net" style="--c:${c}"><b>${h}</b><span class="pk-ssid">${esc(ssid)} · VLAN ${vlan}</span><p>${esc(s)}</p></div>`).join('')}</div>
    <div class="pk-reach pk-in" role="table" aria-label="What each network may reach">
      <div class="pk-rrow pk-rhead" role="row"><span role="columnheader">From ↓ may reach →</span>${cols.map(c => `<span role="columnheader">${c}</span>`).join('')}</div>
      ${rows.map(([h, cells]) => `<div class="pk-rrow" role="row"><b role="rowheader">${h}</b>${cells.map(([k, t]) => `<span role="cell" class="pk-r${k}"><i aria-hidden="true">${mark[k]}</i>${esc(t || (k === 'n' ? 'no' : ''))}</span>`).join('')}</div>`).join('')}
    </div>`;
}

function pkOpsHTML() {
  const flow = [
    ['A pull request', 'Renovate or we open one in Gitea: a new chart, an upgrade, a new app.'],
    ['Test first', 'It merges to the test overlay and Argo CD syncs the test cluster.'],
    ['Checks run', 'Argo CD health, Gatus probes, NeuVector, Kyverno and Trivy reports, a Velero restore test.'],
    ['Production', 'The same commit is promoted. Talos and Kubernetes upgrades reach production a few days later.'],
  ];
  const watch = [
    ['Metrics and alerts', 'Prometheus with exporters for Ceph, Proxmox, OPNsense, the switches, the UPS and the PDUs'],
    ['On the phone', 'ntfy pushes every alert; nothing goes through Google'],
    ['Status page', 'Gatus probes every service from outside and inside'],
    ['Hardware', 'OpenManage Enterprise watches every iDRAC for disks, fans and power supplies'],
    ['Security', 'Security Onion on the wire, a CrowdSec WAF at the front door, NeuVector and Tetragon inside the cluster'],
  ];
  return `<div class="pk-ops pk-c">
      <div class="pk-in"><div class="pk-sub">How a change reaches the family</div><ol class="pk-flow">${flow.map(([h, t]) => `<li><b>${esc(h)}</b><span>${esc(t)}</span></li>`).join('')}</ol></div>
      <div class="pk-in"><div class="pk-sub">How we find out something is wrong</div><dl class="pk-watch">${watch.map(([h, t]) => `<div><dt>${esc(h)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl></div>
    </div>`;
}

// One-time cost in build order, from the BoM lines, with a running total.
function pkPhases() {
  const ph = aiFilter([
    { t: 'Bench, network, rack 1 power', s: 'R330, switches, OPNsense, HAProxy, the rack and both UPS', f: i => ['M1', 'M2', 'E1', 'E3', 'P1', 'P2', 'P3', 'P4', 'P5', 'P11'].includes(i.ref) || /^N\d/.test(i.ref) },
    { t: 'Proxmox and Ceph', s: 'Five Proxmox nodes and five Ceph hosts with their SSDs', f: i => i.cat === 0 || i.cat === 1 },
    { t: 'Wi-Fi and cameras', s: 'Wi-Fi mesh, cameras and the NVR', f: i => i.cat === 5 },
    { t: 'Rack 2: test, storage, SIEM', s: 'Test cluster, bulk storage, media node, SIEM', f: i => i.cat === 6 && i.ai !== 'on' },
    { t: 'Server room and power island', s: ai('Cooling for the GPUs, solar roof and field, batteries, generator', 'Cooling, solar roof and field, batteries, generator'), f: i => ['P6', 'P7', 'P8', 'P9', 'P10', 'P15', 'P16', 'P17', 'P18', 'P19'].includes(i.ref) || /^F\d+$/.test(i.ref) },
    { t: 'Family and friends sites', s: 'NetBird routers and backup NAS', f: i => i.cat === 9 },
    { ai: 'on', t: 'Local AI: two B300 servers', s: 'Two HGX B300 servers, their cables and circuits', f: i => i.ai === 'on' },
    { t: 'Retro lab, Arm and RISC-V', s: 'Rack 3', f: i => i.cat === 7 },
    { t: 'Side quests and your desk', s: 'Roof, radio and sky; the workstation and its screens', f: i => i.cat === 12 || i.cat === 13 },
  ]);
  const once = bomItems().filter(i => i.per !== 'month' && i.qty * i.unit > 0);
  const used = new Set();
  ph.forEach(p => { p.v = 0; once.forEach(i => { if (!used.has(i) && p.f(i)) { used.add(i); p.v += i.qty * i.unit; } }); });
  const rest = once.filter(i => !used.has(i)).reduce((t, i) => t + i.qty * i.unit, 0);
  if (rest > 0) ph.push({ t: 'Optional extras', s: 'Lines you added on the BoM page', v: rest });
  let run = 0;
  ph.forEach(p => { p.from = run; run += p.v; p.run = run; });
  return { ph, total: run };
}

function pkPhasesHTML() {
  const { ph, total } = pkPhases();
  const pc = x => (x / (total || 1) * 100).toFixed(2) + '%';
  return `<div class="pk-phases pk-c" role="table">
      <div class="pk-prow pk-phead pk-in" role="row"><span></span><span role="columnheader">Phase</span><span role="columnheader">Share of the whole plan</span><span role="columnheader">Phase</span><span role="columnheader">Running total</span></div>
      ${ph.map((p, k) => `<div class="pk-prow pk-in${p.ai ? ' ai' : ''}" role="row"><i>${k + 1}</i><div role="cell" title="${esc(p.s)}"><b>${esc(p.t)}</b></div>`
        + `<div class="pk-wf" role="cell"><em style="left:${pc(p.from)};width:max(3px, ${pc(p.v)})"></em></div><b role="cell" class="num">${pkK(p.v)}</b><b role="cell" class="num run">${pkK(p.run)}</b></div>`).join('')}
    </div>`;
}

function pkRisksHTML() {
  const cam = ITEMS.find(i => i.ref === 'V2'), ap = ITEMS.find(i => i.ref === 'W2'), up = ITEMS.find(i => i.ref === 'H3');
  const units = (typeof roomS !== 'undefined' && roomS) ? roomS.p.n : (AI_ON ? 6 : 3);
  const rows = aiFilter([
    ['Grid connection', ai('About 81 kW at full load', 'About 41 kW at full load'), ai('Ask ΔΕΔΔΗΕ for an 85 kVA (No 5) connection before buying the GPU servers', 'Ask for a 55 kVA (No 4) three-phase connection; the 25 kVA one is too small')],
    AI_ON && ['GPU servers', 'About three quarters of the whole cost', 'Get quotes. The BoM lets you plan with one server, or none'],
    ['Rack 2 floor and cooling', ai('About 800 kg and up to 34 kW of heat in one rack', 'About 560 kg in one rack'), `A structural engineer for the floor, installer quotes for the ${units} ducted units`],
    ['Core switches', 'Switch A carries all storage, switch B all traffic', 'Pair them with VLT, one bond leg on each'],
    ['Hetzner 10G uplink', `${up ? '€ ' + up.unit : '€ 43'} per server per month`, 'Confirm in Robot that the AX42 can take it before ordering'],
    ['NetBird access', 'Family and friends reach home through Hetzner HAProxy', 'Decide which services each person can reach'],
    ['Cameras and access points', `The BoM assumes ${cam ? cam.qty : 8} cameras and ${ap ? ap.qty : 4} access points`, 'Count the house and set the numbers on the BoM page'],
    ['Solar sizing', '49.5 kWp on the building’s roof and 74.4 kWp on the field; the yields are estimates', 'Check both with PVGIS, and the contracted power with HEDNO, before buying'],
  ]);
  return `<div class="pk-risk pk-c" role="table">
      <div class="pk-krow pk-khead pk-in" role="row"><span role="columnheader">Decision</span><span role="columnheader">Why it matters</span><span role="columnheader">Next step</span></div>
      ${rows.map(([a, b, c]) => `<div class="pk-krow pk-in" role="row"><b role="cell">${esc(a)}</b><span role="cell">${esc(b)}</span><span role="cell">${esc(c)}</span></div>`).join('')}
    </div>`;
}

// ---------- Side quests, from easy to unhinged: one slide per side quest, then the Projects page's crazier ideas ----------
const PK_QUEST = {
  'Weather station': { refs: ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6'], shared: ['Z7', 'Z8'], sw: 'WeeWX reads the station locally; Home Assistant, Prometheus and Grafana take it from there', share: 'Blitzortung, Sensor.Community, CWOP, if you want', note: 'The masts and the roof cabinet serve every roof quest. They reach the racks by fibre only, so lightning on a mast has no copper path to the servers.' },
  'Earthquake watch': { refs: ['Z9'], sw: 'An exporter reads its SeedLink stream into Prometheus. Strong shaking sets Ceph noout, pauses scrubs and sends an ntfy alert', share: 'Raspberry Shake’s ShakeNet', note: 'The seismograph needs quiet: the ground-floor slab, far from the servers, the compressors and the footsteps.' },
  'Meshtastic exit node': { refs: ['Z17', 'Z18', 'Z19'], sw: 'Our own Mosquitto broker joins the three meshes over NetBird; mmrelay bridges a channel into Matrix; ChirpStack for LoRaWAN sensors', share: 'Our Matrix server; nobody else unless we bridge to the public broker', note: 'In the EU, 868 MHz is limited to 27 dBm ERP between 869.4 and 869.65 MHz and 10% airtime. The SV licence allows more power on amateur bands, but only unencrypted.' },
  'GNSS base and stratum 1 time': { refs: ['Z20'], sw: 'RTKLIB str2str serves RTK corrections over NTRIP; the PPS signal makes chrony a stratum 1 clock for OPNsense, Proxmox and Talos', share: 'Optionally an open RTK network', note: 'One antenna, two jobs: centimetre positions for the drone and microsecond time for every server, which Kerberos and Ceph both care about.' },
  'Satellites, planes and ships': { refs: ['Z13', 'Z14', 'Z15'], sw: 'SatNOGS client, SatDump for Meteor-M weather images, readsb and tar1090, AIS-catcher, Virgo for the hydrogen line', share: 'SatNOGS, ADS-B and AIS feeders', note: 'Everything is received and kept at home first; the public feeds are extra and can be switched off.' },
  'Ham shack': { refs: ['Z10', 'Z11', 'Z12', 'Z16'], sw: 'deskHPSDR, WSJT-X, Hamlib, Gpredict, a Direwolf APRS iGate, OpenWebRX+ for the family, an AllStarLink node on the Asterisk exchange', share: 'PSK Reporter, WSPRnet, APRS-IS', note: 'Servers and switching supplies make HF noise: keep the antennas away from the server room and put ferrites on the cables in the shack.' },
  'Drone with a roof dock': { refs: ['Z29', 'Z30'], sw: 'ArduPilot, QGroundControl, MAVLink Router, MediaMTX for video into Frigate', share: 'Nobody', note: 'A dock that flies on its own needs a Specific-category authorisation from the HCAA, and Megara airfield (LGMG) may put the house in a restricted zone. Until then the drone flies by hand and the dock waits.' },
  'Automated observatory': { refs: ['Z21', 'Z22', 'Z23', 'Z24', 'Z25', 'Z26', 'Z27', 'Z28'], sw: 'INDI on the dome PC; KStars and Ekos with the Scheduler and Observatory modules on a VM; indi-allsky; RMS; Siril on the cluster', share: 'Global Meteor Network', note: 'A structural engineer checks the roof for the dome and pier first, and the heat pumps stay far from the dome so they do not shake it or blur the view.' },
};
const PK_LEVELS = [
  { kind: 'side', name: 'Side quests', sub: 'Hobbies that use the homelab', c: COL.pv },
  { kind: 'extreme', name: 'Extreme', sub: 'Serious, just far too much', c: COL.wan },
  { kind: 'stupid', name: 'Stupid', sub: 'No good reason at all', c: COL.remote },
  { kind: 'malakes', name: 'Για μαλάκες', sub: 'Stupidity off the scale', c: COL.siem, el: true },
];
const pkEffortWord = e => ['', 'trivial', 'easy', 'medium', 'hard', 'hardest'][Math.min(5, e)] || '';
function pkMeter(label, n) {
  const off = n > 5;
  return `<span class="pk-meter${off ? ' over' : ''}"${off ? ` title="${esc(label)} off the scale"` : ''}><em>${esc(label)}</em>${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}${off ? '<b>off the scale</b>' : ''}</span>`;
}
const pkFirst = t => t.split(/(?<=\.)\s/)[0].replace(/\.$/, '') + '.';
const pkProjCost = p => (typeof projCost === 'function' ? projCost(p) : '');

function pkQuests(startNo) {
  const all = aiFilter(projectsData());
  const order = (a, b) => a.effort - b.effort || a.stupid - b.stupid || a.i - b.i;
  const by = kind => all.map((p, i) => Object.assign({ i }, p)).filter(p => p.kind === kind).sort(order);
  const side = by('side');
  const pages = [];
  // the ladder: where each level starts
  const chunks = {};
  PK_LEVELS.slice(1).forEach(l => {
    // at most six per slide, spread evenly: 21 ideas become 6, 5, 5, 5
    const list = by(l.kind), n = Math.ceil(list.length / 6), base = Math.floor(list.length / n), extra = list.length % n;
    let from = 0;
    chunks[l.kind] = Array.from({ length: n }, (_, k) => { const size = base + (k < extra ? 1 : 0); const c = list.slice(from, from + size); from += size; return c; });
  });
  const starts = {}; let at = startNo + 1;
  starts.side = at; at += side.length;
  PK_LEVELS.slice(1).forEach(l => { starts[l.kind] = at; at += chunks[l.kind].length; });
  const count = { side: side.length };
  PK_LEVELS.slice(1).forEach(l => { count[l.kind] = chunks[l.kind].reduce((t, c) => t + c.length, 0); });

  pages.push({
    id: 'q-ladder', cls: 'pk-ladderslide', kick: 'Appendix · Side quests', title: 'From easy to unhinged',
    body: `<p class="pk-lede pk-in">The side quests first, easiest to hardest. Then the ideas from the Projects page, one level crazier each time.</p>
      <div class="pk-ladder pk-c">${PK_LEVELS.map((l, k) => `<button type="button" class="pk-step pk-in" data-goto="${starts[l.kind] - 1}" style="--c:${l.c};--h:${34 + k * 22}%">
        <span class="pk-stepno">Level ${k + 1}</span><b${l.el ? ' lang="el"' : ''}>${esc(l.name)}</b><span>${esc(l.sub)}</span><em>${count[l.kind]} ${l.kind === 'side' ? 'quests' : 'ideas'} · from slide ${starts[l.kind]}</em></button>`).join('')}</div>`,
    notes: 'Each level is a step up in stupidity. Click a step to jump there. Effort and stupidity scores come from the Projects page.',
  });

  side.forEach((p, k) => {
    const q = PK_QUEST[p.title] || { refs: [] };
    const items = q.refs.map(r => ITEMS.find(i => i.ref === r)).filter(Boolean);
    const shared = (q.shared || []).map(r => ITEMS.find(i => i.ref === r)).filter(Boolean);
    const sum = items.reduce((t, i) => t + i.qty * i.unit, 0);
    const price = i => (i.unit > 0 ? eur(i.qty * i.unit) : 'on request');
    const name = i => i.item.split(/[:(,]/)[0].replace(/\s+$/, '');
    pages.push({
      id: 'q-' + k, cls: 'pk-quest', kick: `Side quest ${k + 1} of ${side.length} · ${pkEffortWord(p.effort)}`, title: p.title,
      body: `<p class="pk-lede pk-in"><b class="pk-qtag">${esc(p.tag)}.</b> ${esc(p.what)}</p>
        <div class="pk-qgrid pk-c">
          <div class="pk-in"><dl class="pk-qdl">
            <div><dt>Software, all self-hosted</dt><dd>${esc(q.sw || '')}</dd></div>
            <div><dt>Shares with</dt><dd>${esc(q.share || '')}</dd></div>
            <div><dt>Uses</dt><dd>${esc(p.uses || '')}</dd></div>
          </dl><div class="pk-meters">${pkMeter('Effort', p.effort)}${pkMeter('Stupidity', p.stupid)}</div></div>
          <div class="pk-in pk-parts"><div class="pk-sub">From the bill of materials</div>
            <ul>${items.map(i => `<li><span>${esc(name(i))}</span><b>${price(i)}</b></li>`).join('')}
              ${shared.length ? `<li class="sh"><span>Shared with the radio quests: ${esc(shared.map(name).join(', ').toLowerCase())}</span><b>${eur(shared.reduce((t, i) => t + i.qty * i.unit, 0))}</b></li>` : ''}</ul>
            <div class="pk-ptotal"><span>This quest</span><b>${eur(sum)}${items.some(i => !i.unit) ? ' + quote' : ''}</b></div></div>
        </div>
        <p class="pk-strip pk-in">${esc(q.note || '')}</p>`,
      notes: `Effort ${p.effort} of 5, stupidity ${p.stupid} of 5. ${p.needs ? 'Needs: ' + p.needs + '.' : ''}`,
    });
  });

  PK_LEVELS.slice(1).forEach((l, li) => {
    chunks[l.kind].forEach((list, ci) => {
      const n = chunks[l.kind].length;
      pages.push({
        id: `q-${l.kind}-${ci}`, cls: 'pk-ideas', kick: `Level ${li + 2} · ${l.name}${n > 1 ? ` · ${ci + 1} of ${n}` : ''}`,
        title: ({ extreme: ['Extreme: serious, just far too much', 'More extreme'], stupid: ['Stupid: no good reason at all', 'Even more stupid', 'Stupider still'], malakes: ['Για μαλάκες: off the scale', 'Still going', 'Nobody stopped us', 'The bottom of the barrel'] })[l.kind][ci] || l.name,
        body: `<div class="pk-idgrid pk-c" style="--cols:3">${list.map(p => `<div class="pk-idea pk-in" style="--c:${l.c}">
            <b>${esc(p.title)}</b><span class="pk-itag">${esc(p.tag)}</span><p>${esc(pkFirst(p.what))}</p>
            <div class="pk-ifoot">${pkMeter('Effort', p.effort)}${pkMeter('Stupidity', p.stupid)}<span class="pk-icost">${esc(pkProjCost(p))}</span></div></div>`).join('')}</div>`,
        notes: `Sorted from the least to the most effort. Every idea reuses hardware that is already in the plan; the extra cost is what it adds on top.`,
      });
    });
  });
  return pages;
}

function pkSlideHTML(s, k, n) {
  return `<article class="pk-slide ${s.cls || ''}" data-k="${k}" aria-roledescription="slide" aria-label="${k + 1} of ${n}: ${esc(s.title)}">`
    + (s.id === 'cover' ? `<div class="pk-band" aria-hidden="true">${[COL.core, COL.compute, COL.mgmt, COL.edge, COL.remote, COL.retro, COL.pv].map(c => `<i style="background:${c}"></i>`).join('')}</div>` : '')
    + `<div class="pk-kick pk-in">${s.id === 'cover' ? '' : `<i>${String(k + 1).padStart(2, '0')}</i>`}${esc(s.kick)}</div>`
    + `<h2 class="pk-title pk-in">${esc(s.title)}</h2><div class="pk-body">${s.body}</div>`
    + `<div class="pk-foot"><span>Homelab datacenter plan</span><span>${k + 1} / ${n}</span></div></article>`;
}

function initPitch() {
  const host = document.getElementById('pitch');
  if (!host) return;
  const slides = pkData = pitchSlides();
  pkTotal = slides.length;
  pkCur = Math.max(0, Math.min(pkTotal - 1, pkCur));
  const html = slides.map((s, k) => pkSlideHTML(s, k, pkTotal)).join('');
  host.innerHTML = `
    <div class="tools pk-tools">
      <button type="button" id="pk-prev" aria-label="Previous slide">←</button>
      <span id="pk-count" class="pk-count" aria-live="polite"></span>
      <button type="button" id="pk-next" aria-label="Next slide">→</button>
      <button type="button" id="pk-present" class="pk-go">Present</button>
      <button type="button" id="pk-gridbtn" aria-pressed="false">All slides</button>
      <button type="button" id="pk-notesbtn" aria-pressed="false">Speaker notes</button>
      <span class="hint">Arrow keys, space or a swipe move. F presents, G shows all slides, N the notes, Esc leaves.</span>
    </div>
    <div class="pk-deck" id="pk-deck">
      <div class="pk-view" id="pk-view" tabindex="0" aria-roledescription="slide deck" aria-label="Pitch slides">
        <div class="pk-stage" id="pk-stage">${html}</div>
        <div class="pk-prog" aria-hidden="true"><i id="pk-progbar"></i></div>
      </div>
      <div class="pk-hud" aria-hidden="true"><button type="button" data-pk="prev">←</button><button type="button" data-pk="next">→</button><button type="button" data-pk="exit">Exit</button></div>
    </div>
    <p class="note pk-small-hint">On a phone, turn it sideways and press Present.</p>
    <div class="pk-notes" id="pk-notes" hidden></div>
    <div class="pk-thumbs" id="pk-thumbs" hidden>${slides.map((s, k) => `<div class="pk-thumb" role="button" tabindex="0" data-go="${k}" aria-label="Slide ${k + 1}: ${esc(s.title)}"><div class="pk-stage" inert>${pkSlideHTML(s, k, pkTotal).replace('class="pk-slide', 'class="pk-slide on')}</div><span>${k + 1}</span></div>`).join('')}</div>`;

  host.querySelectorAll('.pk-stage .pk-slide').forEach(sl => sl.querySelectorAll('.pk-in').forEach((el, i) => el.style.setProperty('--i', i)));
  document.getElementById('pk-prev').addEventListener('click', () => pkGo(pkCur - 1));
  document.getElementById('pk-next').addEventListener('click', () => pkGo(pkCur + 1));
  document.getElementById('pk-present').addEventListener('click', () => pkSetPresent(true));
  document.getElementById('pk-gridbtn').addEventListener('click', () => pkSetGrid(!pkGrid));
  document.getElementById('pk-notesbtn').addEventListener('click', () => pkSetNotes(!pkNotes));
  host.querySelectorAll('.pk-hud button').forEach(b => b.addEventListener('click', ev => {
    ev.stopPropagation();
    const a = b.dataset.pk;
    if (a === 'prev') pkGo(pkCur - 1); else if (a === 'next') pkGo(pkCur + 1); else pkSetPresent(false);
  }));
  host.querySelectorAll('.pk-thumb').forEach(b => {
    const open = () => { pkSetGrid(false); pkGo(Number(b.dataset.go)); document.getElementById('pk-view').focus({ preventScroll: true }); };
    b.addEventListener('click', open);
    b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); open(); } });
  });

  const view = document.getElementById('pk-view');
  // In present mode a click moves on; the left third goes back.
  view.addEventListener('click', ev => {
    const jump = ev.target.closest && ev.target.closest('[data-goto]');
    if (jump) { ev.stopPropagation(); pkGo(Number(jump.dataset.goto)); return; }
    if (!pkPresent) return;
    const r = view.getBoundingClientRect();
    pkGo(ev.clientX - r.left < r.width / 3 ? pkCur - 1 : pkCur + 1);
  });
  let tx = null, ty = null;
  view.addEventListener('touchstart', ev => { const t = ev.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
  view.addEventListener('touchend', ev => {
    if (tx === null) return;
    const t = ev.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
    tx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) pkGo(pkCur + (dx < 0 ? 1 : -1));
  });
  const deck = document.getElementById('pk-deck');
  let hudT = 0;
  deck.addEventListener('mousemove', () => {
    if (!pkPresent) return;
    deck.classList.add('hud');
    clearTimeout(hudT);
    hudT = setTimeout(() => deck.classList.remove('hud'), 1800);
  });
  if (window.ResizeObserver) new ResizeObserver(pkFit).observe(view);
  pkSetNotes(pkNotes, true);
  pkSetGrid(pkGrid);
  pkShow();
  pkFit();
}

function pkShow() {
  document.querySelectorAll('#pk-stage > .pk-slide').forEach(sl => {
    const k = Number(sl.dataset.k);
    sl.classList.toggle('on', k === pkCur);
    sl.classList.toggle('past', k < pkCur);
    sl.setAttribute('aria-hidden', k === pkCur ? 'false' : 'true');
  });
  const label = `${pkCur + 1} / ${pkTotal}`;
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set('pk-count', label);
  const bar = document.getElementById('pk-progbar');
  if (bar) bar.style.width = ((pkCur + 1) / pkTotal * 100) + '%';
  const prev = document.getElementById('pk-prev'), next = document.getElementById('pk-next');
  if (prev) prev.disabled = pkCur === 0;
  if (next) next.disabled = pkCur === pkTotal - 1;
  const s = pkData[pkCur];
  const notes = document.getElementById('pk-notes');
  if (notes && s) notes.innerHTML = `<b>Slide ${pkCur + 1}, ${esc(s.title)}.</b> ${esc(s.notes || '')}`;
  document.querySelectorAll('.pk-thumb').forEach(b => b.classList.toggle('on', Number(b.dataset.go) === pkCur));
  try { sessionStorage.setItem('homelab-pitch', String(pkCur)); } catch (e) { /* not kept */ }
}

function pkGo(k) {
  const n = Math.max(0, Math.min(pkTotal - 1, k));
  if (n === pkCur) return;
  pkCur = n;
  pkShow();
}

// Scale the 1280 × 720 stage to the space it has: the page width normally, the whole screen when presenting.
function pkFit() {
  const view = document.getElementById('pk-view'), stage = document.getElementById('pk-stage');
  if (!view || !stage) return;
  let s;
  if (pkPresent) {
    s = Math.min(window.innerWidth / PK_W, window.innerHeight / PK_H);
    view.style.width = Math.floor(PK_W * s) + 'px';
    view.style.height = Math.floor(PK_H * s) + 'px';
  } else {
    view.style.width = '';
    view.style.height = '';
    s = view.clientWidth / PK_W;
  }
  if (s > 0) stage.style.transform = `scale(${s})`;
  const thumbs = document.querySelectorAll('.pk-thumb');
  thumbs.forEach(b => { const st = b.querySelector('.pk-stage'); if (st && b.clientWidth) st.style.transform = `scale(${b.clientWidth / PK_W})`; });
}

function pkSetPresent(on) {
  const deck = document.getElementById('pk-deck');
  if (!deck) return;
  pkPresent = on;
  deck.classList.toggle('presenting', on);
  document.body.classList.toggle('pk-lock', on);
  if (on) {
    pkSetGrid(false);
    try {
      const req = deck.requestFullscreen || deck.webkitRequestFullscreen;
      const p = req && req.call(deck);
      if (p && p.catch) p.catch(() => { /* the overlay fills the window instead */ });
    } catch (e) { /* the overlay fills the window instead */ }
    document.getElementById('pk-view').focus({ preventScroll: true });
  } else if (document.fullscreenElement) {
    try { document.exitFullscreen(); } catch (e) { /* already out */ }
  }
  pkFit();
}

function pkSetGrid(on) {
  pkGrid = on;
  const t = document.getElementById('pk-thumbs'), b = document.getElementById('pk-gridbtn');
  if (t) t.hidden = !on;
  if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (on) { pkFit(); const cur = document.querySelector(`.pk-thumb[data-go="${pkCur}"]`); if (cur) cur.scrollIntoView({ block: 'nearest' }); }
}

function pkSetNotes(on, quiet) {
  pkNotes = on;
  const n = document.getElementById('pk-notes'), b = document.getElementById('pk-notesbtn');
  if (n) n.hidden = !on;
  if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (!quiet) try { localStorage.setItem('homelab-pitch-notes', on ? 'on' : 'off'); } catch (e) { /* not kept */ }
}

document.addEventListener('keydown', ev => {
  const host = document.getElementById('pitch');
  if (!host || host.hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]')) return;
  const k = ev.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) { if (k === ' ' && ev.target.tagName === 'BUTTON') return; pkGo(pkCur + 1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) pkGo(pkCur - 1);
  else if (k === 'Home') pkGo(0);
  else if (k === 'End') pkGo(pkTotal - 1);
  else if (k === 'f' || k === 'F') pkSetPresent(!pkPresent);
  else if (k === 'g' || k === 'G') pkSetGrid(!pkGrid);
  else if (k === 'n' || k === 'N') pkSetNotes(!pkNotes);
  else if (k === 'Escape') { if (pkPresent) pkSetPresent(false); else if (pkGrid) pkSetGrid(false); else return; }
  else return;
  ev.preventDefault();
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && pkPresent) pkSetPresent(false); else pkFit(); });
window.addEventListener('resize', () => { if (pkPresent) pkFit(); });
// Opening the tab rebuilds the deck, so BoM edits made on another page show up.
window.addEventListener('hashchange', () => { if (location.hash === '#pitch') initPitch(); });

VIEW_INITS.push(initPitch);
