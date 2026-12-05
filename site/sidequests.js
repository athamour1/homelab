// Side quests page: weather, earthquakes, ham radio, satellites, mesh radio, GNSS time, the observatory
// and the drone. Everything on the roof reaches the racks by fibre and lands in self-hosted services.
const SIDED = {
  key: 'side-v1', w: 1440, h: 740, label: 'Side quests: what sits on the roof, how it reaches the racks and where the data goes',
  zones: [
    { x: 15, y: 15, w: 1410, h: 310, label: 'Roof' },
    { x: 15, y: 375, w: 1410, h: 190, label: 'House' },
    { x: 700, y: 595, w: 660, h: 130, label: 'Internet' },
  ],
  nodes: [
    { id: 'radio', x: 30, y: 45, w: 230, h: 105, title: 'Radio mast', sub: 'HF beam, satellite Yagis, ADS-B, AIS, Meshtastic, LoRaWAN, GNSS', color: 'phone' },
    { id: 'wx', x: 300, y: 45, w: 230, h: 105, title: 'Weather mast', sub: 'Davis VP2 Plus, CloudWatcher, SQM, lightning, air quality', color: 'pv' },
    { id: 'sky', x: 570, y: 45, w: 230, h: 105, title: 'Sky cameras', sub: 'All-sky, meteor camera, hydrogen-line horn', color: 'core' },
    { id: 'dome', x: 840, y: 45, w: 230, h: 105, title: 'Observatory dome', sub: 'NexDome 2.2 m, GM1000 HPS, refractor, INDI PC', color: 'tunnel' },
    { id: 'drone', x: 1110, y: 45, w: 230, h: 105, title: 'Drone dock', sub: 'ArduPilot drone, RTK landing, automatic charging', color: 'edge' },
    { id: 'cab', x: 300, y: 225, w: 1040, h: 80, title: 'Roof cabinet', sub: 'PoE switch, SDRs and Pi 5 boards, surge arresters, small UPS', color: 'rack' },
    { id: 'shack', x: 30, y: 430, w: 200, h: 110, title: 'Ham shack', sub: 'ANAN-G2, IC-9700, in the radio shack', color: 'phone' },
    { id: 'seis', x: 250, y: 430, w: 200, h: 110, title: 'Seismograph', sub: 'Raspberry Shake RS4D, ground-floor slab', color: 'gen' },
    { id: 'swb', x: 480, y: 430, w: 210, h: 110, title: 'Switch B · VLAN 80', sub: 'OPNsense filters what leaves', color: 'mgmt' },
    { id: 'svc', x: 730, y: 430, w: 370, h: 110, title: 'Kubernetes services', sub: 'Mosquitto, Home Assistant, WeeWX, Ekos and INDI, SatNOGS, ChirpStack, NTRIP, Prometheus', color: 'compute' },
    { id: 'bulk', x: 1130, y: 430, w: 210, h: 110, title: 'Bulk storage', sub: 'Astro images, sky timelapses, recordings', color: 'storage' },
    { id: 'pub', x: 730, y: 625, w: 610, h: 80, title: 'Public science networks', sub: 'SatNOGS, Blitzortung, ShakeNet, Global Meteor Network, APRS-IS, PSK Reporter, ADS-B and AIS feeds', color: 'wan' },
  ],
  edges: [
    { a: 'radio', b: 'cab', plane: 'signal', label: 'receivers' },
    { a: 'wx', b: 'cab', plane: 'signal', label: 'PoE' },
    { a: 'sky', b: 'cab', plane: 'signal', label: 'PoE' },
    { a: 'dome', b: 'cab', plane: 'signal', label: 'Ethernet' },
    { a: 'drone', b: 'cab', plane: 'signal', label: 'Ethernet' },
    { a: 'radio', b: 'shack', plane: 'retro', label: 'coax' },
    { a: 'cab', b: 'swb', plane: 'uplink', label: 'fibre' },
    { a: 'shack', b: 'swb', plane: 'signal', label: 'LAN' },
    { a: 'seis', b: 'swb', plane: 'signal', label: 'LAN' },
    { a: 'swb', b: 'svc', plane: 'vsw', label: 'VLAN 80' },
    { a: 'svc', b: 'bulk', plane: 'storage', label: 'NFS' },
    { a: 'svc', b: 'pub', plane: 'wan', label: 'feeds', dash: true, both: false },
  ],
};

let diagSide = null;

function initSide() {
  const host = document.getElementById('side');
  const sq = ITEMS.filter(i => i.cat === 12);
  const once = sq.reduce((t, i) => t + i.qty * i.unit, 0);
  const elec = ITEMS.find(i => i.ref === 'Z31');
  const tr = list => list.map(([q, hw, sw, share]) =>
    `<tr><td><b>${esc(q)}</b></td><td>${esc(hw)}</td><td>${esc(sw)}</td><td>${esc(share)}</td></tr>`).join('');
  host.innerHTML = `
    <h2>Side quests</h2>
    <p class="note">Eight hobbies on the roof and at the desk. Every one reports into the homelab: data lands in your own MQTT broker, Prometheus and bulk storage first, and only then goes to the public networks you choose to feed. Hardware is in the bill of materials under “Side quests”. ${DRAG_NOTE}</p>
    <div class="cards">
      <div class="card"><div class="k">Side quests</div><div class="v">8</div><div class="s">Weather, earthquakes, ham radio, satellites, mesh radio, GNSS time, observatory, drone</div></div>
      <div class="card"><div class="k">Hardware</div><div class="v">${eur(once)}</div><div class="s">One-time, before the drone dock, which is priced on request</div></div>
      <div class="card"><div class="k">Power</div><div class="v">About 1.5 kW peak</div><div class="s">About 0.4 kW on average, ${eur(elec.qty * elec.unit)} a month. Its own 16 A circuit, outside the rack budget</div></div>
    </div>
    <div id="side-diagram"></div>
    <div class="tools"><button type="button" id="side-reset">Reset layout</button></div>
    ${legendHTML([['PoE and Ethernet', COL.signal], ['Coax', COL.retro], ['Fibre', COL.uplink], ['VLAN 80', COL.vsw], ['NFS', COL.storage], ['Public feeds', COL.wan]])}

    <h2>The quests</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Quest</th><th>Hardware</th><th>Software, all self-hosted and open source</th><th>Shares with</th></tr></thead>
      <tbody>${tr([
        ['Weather station', 'Davis Vantage Pro2 Plus with the 24-hour fan shield, WeatherLink Live, CloudWatcher, sky quality meter, Blitzortung lightning detector, air-quality and radiation sensors', 'WeeWX reads the station locally; Home Assistant, Prometheus and Grafana take it from there', 'Blitzortung, Sensor.Community, CWOP, if you want'],
        ['Earthquake watch', 'Raspberry Shake RS4D on the ground-floor slab', 'An exporter reads its SeedLink stream into Prometheus. Strong shaking sets Ceph noout, pauses scrubs and sends an ntfy alert', 'Raspberry Shake’s ShakeNet'],
        ['Ham shack', 'ANAN-G2 for HF and 6 m, IC-9700 for VHF, UHF and satellites, hexbeam and rotator, satellite Yagis on an az/el rotator', 'Core SDR or deskHPSDR, WSJT-X, Hamlib, Gpredict, Direwolf APRS iGate, OpenWebRX+ for the family, an AllStarLink node on the Asterisk exchange', 'PSK Reporter, WSPRnet, APRS-IS'],
        ['Satellites, planes and ships', 'SDRs and Pi 5 boards in the roof cabinet, the satellite Yagis, receive antennas and the hydrogen-line horn', 'SatNOGS client, SatDump for Meteor-M weather images, readsb and tar1090, AIS-catcher, Virgo for the hydrogen line', 'SatNOGS, ADS-B and AIS feeders'],
        ['Mesh radio', 'Meshtastic exit node on the mast, gateways at the parents’ and the friend’s, handheld nodes, a LoRaWAN gateway', 'Your own Mosquitto broker joins the three meshes over NetBird; mmrelay bridges a mesh channel into a Matrix room; Home Assistant posts alerts to the mesh; ChirpStack for LoRaWAN sensors', 'Your Matrix server; nobody else unless you bridge to the public Meshtastic broker'],
        ['GNSS base and time', 'u-blox ZED-F9P with a survey antenna', 'RTKLIB str2str serves RTK corrections over NTRIP; the PPS signal makes chrony a stratum 1 clock for OPNsense, Proxmox and Talos', 'Optionally an open RTK network'],
        ['Observatory', 'NexDome 2.2 m with rotation and shutter motors, GM1000 HPS EP, 130 mm refractor, ASI2600MM Pro and filters, all-sky and meteor cameras', 'INDI server on the dome PC; KStars and Ekos with the Scheduler and Observatory modules on a VM; indi-allsky; RMS; Siril for processing on the cluster', 'Global Meteor Network'],
        ['Drone', 'ArduPilot drone with RTK, a dock with automatic charging and an open API', 'ArduPilot, QGroundControl, MAVLink Router, MediaMTX for video into Frigate', 'Nobody'],
      ])}</tbody>
    </table></div>

    <h2>A night in the observatory</h2>
    <ol class="flow">
      <li><b>Before dusk.</b> The Ekos Scheduler wakes up and checks the CloudWatcher, rain sensor and wind. If any is unsafe, it waits.</li>
      <li><b>Open.</b> The dome opens, the mount unparks, the dome follows the telescope, and the camera cools.</li>
      <li><b>Image.</b> Each job slews, plate-solves, focuses, guides and captures, with an automatic meridian flip.</li>
      <li><b>Weather turns.</b> The Observatory module parks the mount and closes the shutter. A rain sensor wired straight to the dome closes it even if the PC has crashed.</li>
      <li><b>Dawn.</b> Park, close, take flats with the panel, and copy the night’s files to the bulk pool. A Kubernetes job stacks them with Siril while you sleep.</li>
    </ol>

    <h2>Rules that apply</h2>
    <ul class="flow">
      <li><b>Drone.</b> Megara airfield (LGMG) is a joint civil and military field; if the house is near it, the DAGR map will show a restricted zone. An automated dock flying on its own needs a Specific-category authorisation from the HCAA either way. Until then, the drone flies by hand in a free zone and the dock waits.</li>
      <li><b>Mesh radio.</b> In the EU, 868 MHz Meshtastic is limited to 27 dBm ERP between 869.4 and 869.65 MHz and 10% airtime. Your SV licence lets you run Meshtastic on amateur bands with more power, but only unencrypted.</li>
      <li><b>Masts and the dome.</b> A structural engineer checks the roof for the dome, pier and masts, and the building permit office checks the mast height.</li>
      <li><b>Lightning.</b> Masts bond to the building earth; every coax and PoE line gets a surge arrester; the roof reaches the racks only by fibre.</li>
      <li><b>Quiet radio.</b> Servers and switching supplies make HF noise. Keep the antennas away from the server room and put ferrites on cables in the shack.</li>
    </ul>

    ${checksHTML('Concept check', [
      ['changed', 'Eight side quests are in the plan.', 'Weather, earthquakes, ham radio, satellites, mesh radio, GNSS time, an automated observatory and a drone, all reporting into self-hosted services.'],
      ['check', 'The drone dock depends on the HCAA.', 'It is priced on request and should only be bought once the HCAA approves automated flights from your roof.'],
      ['check', 'Keep the heat pumps away from the dome.', 'Outdoor units shake the roof and blow warm air across the telescope’s view. Put them on the far side of the roof or on the ground.'],
      ['check', 'The seismograph needs quiet.', 'Servers, compressors and footsteps all show up. The ground-floor slab, far from the server room, is the place.'],
      ['ok', 'Everything works without the internet.', 'The station, the observatory, the mesh and the clock all run locally; public feeds are extra.'],
    ])}`;

  diagSide = makeDiagram(document.getElementById('side-diagram'), SIDED);
  document.getElementById('side-reset').addEventListener('click', () => diagSide.reset());
}

VIEW_INITS.push(initSide);
