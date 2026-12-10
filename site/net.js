// Network pages: logical flows, physical planes with a VLAN plan and cable schedule, and remote sites.
const LOGICAL = {
  key: 'logical-v7', w: 1000, h: 720, label: 'Logical network: ISP, OPNsense, the Hetzner tunnels, HAProxy, Proxmox, Ceph and PDM',
  nodes: [
    { id: 'isp', x: 20, y: 40, w: 150, h: 70, title: 'Internet (ISP)', sub: '2× OTE business lines, 3/1.5 Gbps each', color: 'edge' },
    { id: 'opn', x: 250, y: 40, w: 170, h: 70, title: 'OPNsense HA pair', sub: 'DEC4280 ×2. Gateway for every VLAN, both OTE lines', color: 'core' },
    { id: 'hz', x: 550, y: 40, w: 170, h: 70, title: 'Hetzner HAProxy ×2', sub: 'Public ingress. One WireGuard tunnel per OTE line', color: 'remote' },
    { id: 'hap', x: 800, y: 40, w: 180, h: 70, title: 'HAProxy ×2', sub: 'Bare metal, keepalived VIP', color: 'compute' },
    { id: 'pve', x: 430, y: 260, w: 330, h: 90, title: 'Proxmox VE cluster', sub: '5 × R7515, 512 GB RAM each. Corosync on its own two links', color: 'compute' },
    { id: 'pdm', x: 850, y: 260, w: 130, h: 90, title: 'PDM', sub: 'Proxmox Datacenter Manager on the R330', color: 'mgmt' },
    { id: 'fam', x: 20, y: 170, w: 200, h: 70, title: 'Family · VLAN 70, 73–75', sub: 'SSID Home: the building, then one VLAN per house. Internet, home services, IoT control, camera viewing', color: 'wifi' },
    { id: 'gst', x: 20, y: 280, w: 200, h: 70, title: 'Guest · VLAN 71', sub: 'SSID Home-Guest. Internet only, clients isolated', color: 'wifi' },
    { id: 'iot', x: 20, y: 390, w: 200, h: 70, title: 'IoT · VLAN 72', sub: 'SSID Home-IoT. No internet; local DNS and time only', color: 'wifi' },
    { id: 'cam', x: 20, y: 500, w: 200, h: 70, title: 'CCTV · VLAN 60', sub: 'Wired cameras and NVR. No internet', color: 'cctv' },
    { id: 'lab', x: 20, y: 610, w: 200, h: 80, title: 'Rack 3 lab · VLAN 200–202', sub: 'Old gear offline; the lab ISP and RISC-V boards get filtered internet', color: 'retro' },
    { id: 'tst', x: 820, y: 470, w: 160, h: 110, title: 'Test cluster', sub: '5 × R730 in rack 2 and the Arm server in rack 3. VLAN 110', color: 'compute' },
    { id: 'ceph', x: 380, y: 480, w: 380, h: 80, title: 'Ceph cluster', sub: '5 hosts, 80 SAS SSD, 3× replica, failure domain host', color: 'storage' },
  ],
  edges: [
    { a: 'isp', b: 'opn', plane: 'wan', label: 'WAN ×2' },
    { a: 'opn', b: 'hz', plane: 'tunnel', label: 'WireGuard ×2' },
    { a: 'opn', b: 'hap', plane: 'uplink', label: 'inbound' },
    { a: 'opn', b: 'pve', plane: 'uplink', label: 'VM internet' },
    { a: 'opn', b: 'ceph', plane: 'uplink', label: 'updates only' },
    { a: 'hap', b: 'pve', plane: 'uplink', label: 'to VMs' },
    { a: 'pve', b: 'ceph', plane: 'storage', label: 'RBD, Ceph public' },
    { a: 'pve', b: 'pdm', plane: 'mgmt', label: 'API 8006' },
    { a: 'tst', b: 'pdm', plane: 'mgmt', label: 'API' },
    { a: 'tst', b: 'ceph', plane: 'storage', label: 'test pools' },
    { a: 'opn', b: 'fam', plane: 'wifi' },
    { a: 'opn', b: 'gst', plane: 'wifi' },
    { a: 'opn', b: 'iot', plane: 'wifi' },
    { a: 'opn', b: 'cam', plane: 'cctv' },
    { a: 'opn', b: 'lab', plane: 'retro' },
  ],
};

const PHYSICAL = {
  key: 'physical-v14', w: 1340, h: 820, label: 'Physical planes: WAN, uplink, storage, management, corosync, Wi-Fi and CCTV',
  zones: [{ x: 1005, y: 10, w: 325, h: 790, label: 'House' }],
  nodes: [
    { id: 'wan', x: 230, y: 30, w: 170, h: 70, title: 'OTE boxes ×2', sub: 'Via patch panel B, one port each into switch B', color: 'edge' },
    { id: 'opn', x: 20, y: 30, w: 170, h: 70, title: 'OPNsense ×2', sub: 'DEC4280. 2 × 10G LACP each: WAN and every VLAN', color: 'core' },
    { id: 'hap', x: 470, y: 30, w: 160, h: 70, title: 'HAProxy ×2', sub: '10G each, VLAN 10', color: 'compute' },
    { id: 'swb', x: 140, y: 200, w: 720, h: 60, title: 'Switch B · uplink plane', sub: 'S4048-ON · VLAN 10, 11 and up, 31, 33, 41, 60, 70–75, 79, 110, 131, 141, 200–202, 901, 902', color: 'uplink' },
    { id: 'pve', x: 40, y: 360, w: 340, h: 80, title: 'Proxmox ×5', sub: 'Port 1 Ceph public · port 2 migration · port 3 trunk to B · onboard 1G to management', color: 'compute' },
    { id: 'ceph', x: 620, y: 360, w: 340, h: 80, title: 'Ceph ×5', sub: 'Port 1 Ceph public · port 2 Ceph cluster · port 3 to B for updates', color: 'storage' },
    { id: 'swa', x: 140, y: 540, w: 720, h: 60, title: 'Switch A · storage plane', sub: 'S4048-ON · VLAN 20 Ceph public, 21 Ceph cluster, 22 bulk storage, 50 migration', color: 'storage' },
    { id: 'mgmt', x: 40, y: 700, w: 380, h: 70, title: '1 GbE management switch', sub: 'VLAN 30 iDRAC, PDU, UPS · VLAN 40 corosync link 0', color: 'mgmt' },
    { id: 'pdm', x: 580, y: 700, w: 380, h: 70, title: 'R330 · PDM', sub: 'VLAN 31 to reach the Proxmox API, iDRAC on VLAN 30', color: 'mgmt' },
    { id: 'aps', x: 1030, y: 50, w: 280, h: 70, title: 'Mesh access points ×4', sub: 'Wi-Fi 7, PoE. SSIDs Home, Home-Guest, Home-IoT', color: 'wifi' },
    { id: 'wsw', x: 1030, y: 200, w: 280, h: 60, title: 'Wi-Fi PoE switch', sub: 'VLAN 70, 71, 72, 79 (AP management)', color: 'wifi' },
    { id: 'csw', x: 1030, y: 380, w: 280, h: 60, title: 'CCTV PoE switch', sub: 'VLAN 60 only', color: 'cctv' },
    { id: 'cams', x: 1030, y: 560, w: 130, h: 80, title: 'Cameras ×64', sub: 'PoE, no internet', color: 'cctv' },
    { id: 'nvr', x: 1180, y: 560, w: 130, h: 80, title: 'NVR', sub: '8× 20 TB, about 5 weeks', color: 'cctv' },
    { id: 'r2', off: { sub: 'Test cluster ×5, media node, 1 PB storage, SIEM' }, x: 410, y: 350, w: 180, h: 100, title: 'Rack 2', sub: 'Test cluster ×5, 2 × HGX B300, media node, 1 PB storage, SIEM', color: 'gen' },
    { id: 'r3', x: 720, y: 30, w: 140, h: 70, title: 'Rack 3 · lab', sub: 'Catalyst, Arm server', color: 'retro' },
  ],
  edges: [
    { a: 'wan', b: 'swb', plane: 'wan', label: 'VLAN 901, 902' },
    { a: 'opn', b: 'swb', plane: 'uplink', label: 'WAN, all VLANs' },
    { a: 'hap', b: 'swb', plane: 'uplink', label: 'VLAN 10' },
    { a: 'pve', b: 'swb', plane: 'uplink', label: 'VM, API, corosync 1' },
    { a: 'ceph', b: 'swb', plane: 'uplink', label: 'updates' },
    { a: 'pve', b: 'swa', plane: 'storage', label: 'Ceph public, migration' },
    { a: 'ceph', b: 'swa', plane: 'storage', label: 'public + cluster' },
    { a: 'mgmt', b: 'pve', plane: 'corosync', label: 'corosync link 0' },
    { a: 'mgmt', b: 'pve', plane: 'mgmt', label: 'iDRAC' },
    { a: 'mgmt', b: 'ceph', plane: 'mgmt', label: 'iDRAC' },
    { a: 'mgmt', b: 'opn', plane: 'mgmt', label: 'admin' },
    { a: 'mgmt', b: 'swb', plane: 'mgmt', label: 'VLAN 31 trunk' },
    { a: 'mgmt', b: 'pdm', plane: 'mgmt', label: 'VLAN 30, 31' },
    { a: 'wsw', b: 'swb', plane: 'wifi', label: 'VLAN 70–72, 79' },
    { a: 'aps', b: 'wsw', plane: 'wifi', label: 'PoE, tagged' },
    { a: 'csw', b: 'swb', plane: 'cctv', label: 'VLAN 60' },
    { a: 'cams', b: 'csw', plane: 'cctv', label: 'PoE' },
    { a: 'nvr', b: 'csw', plane: 'cctv' },
    { a: 'r2', b: 'swa', plane: 'storage', label: 'VLAN 20, 22, 150' },
    { a: 'r2', b: 'swb', plane: 'uplink', label: 'VLAN 10, 33, 110, 131, 141' },
    { a: 'swb', b: 'r2', plane: 'siem', label: 'mirror 2 × 40G', both: false, dash: true },
    { a: 'r3', b: 'swb', plane: 'retro', label: 'VLAN 110, 200–202' },
  ],
};

const SITES = {
  key: 'sites-v4', w: 1020, h: 670, label: 'Remote sites: Hetzner ingress with WireGuard to home, NetBird, parents and friend',
  zones: [
    { x: 350, y: 130, w: 600, h: 250, label: 'Hetzner' },
    { x: 20, y: 330, w: 290, h: 310, label: 'Home' },
    { x: 400, y: 470, w: 240, h: 170, label: "Parents' site" },
    { x: 700, y: 470, w: 240, h: 170, label: "Friend's site" },
  ],
  nodes: [
    { id: 'inet', x: 380, y: 30, w: 220, h: 60, title: 'Public internet', sub: 'Visitors to your services', color: 'edge' },
    { id: 'fam', x: 690, y: 30, w: 240, h: 60, title: 'Family and friends', sub: 'Phones and laptops with the NetBird client', color: 'mgmt' },
    { id: 'hzh', x: 380, y: 170, w: 240, h: 80, title: 'Hetzner HAProxy ×2', sub: 'Public VIP by keepalived. TCP mode, SNI, PROXY protocol. Each ends one tunnel', color: 'compute' },
    { id: 'nb', x: 700, y: 170, w: 220, h: 80, title: 'NetBird server', sub: 'Box 3: management, signal and relay', color: 'mgmt' },
    { id: 'vsw', x: 380, y: 290, w: 540, h: 60, title: 'Hetzner vSwitch', sub: 'VLAN 4000, MTU 1400, public /29. The active HAProxy reaches both tunnels', color: 'vsw' },
    { id: 'home', x: 50, y: 370, w: 230, h: 80, title: 'Home OPNsense ×2', sub: 'Two WireGuard tunnels, one per OTE line', color: 'core' },
    { id: 'homeha', x: 50, y: 530, w: 230, h: 80, title: 'Home HAProxy ×2', sub: 'WAF for published sites, routes to VMs', color: 'compute' },
    { id: 'par', x: 430, y: 520, w: 180, h: 80, title: 'NetBird router + NAS', sub: 'NAS runs Proxmox Backup Server', color: 'remote' },
    { id: 'fri', x: 730, y: 520, w: 180, h: 80, title: 'NetBird router + NAS', sub: 'NAS runs Proxmox Backup Server', color: 'remote' },
  ],
  edges: [
    { a: 'inet', b: 'hzh', plane: 'wan', label: 'HTTPS 443', both: false },
    { a: 'fam', b: 'hzh', plane: 'control', label: 'WireGuard' },
    { a: 'fam', b: 'nb', plane: 'control', label: 'keys, peers', dash: true },
    { a: 'hzh', b: 'vsw', plane: 'vsw' },
    { a: 'nb', b: 'vsw', plane: 'vsw' },
    { a: 'hzh', b: 'home', plane: 'tunnel', label: 'WireGuard ×2' },
    { a: 'home', b: 'homeha', plane: 'uplink', label: 'VLAN 10' },
    { a: 'par', b: 'home', plane: 'control', label: 'NetBird, direct' },
    { a: 'par', b: 'fri', plane: 'backup', label: 'PBS sync', dash: true },
  ],
};

let diagLogical, diagPhysical, diagSites;
const DRAG_NOTE = 'Drag a box and its lines re-route around the others. Hover a box to highlight its lines. Your layout is kept in this browser.';

function initNet() {
  const host = document.getElementById('net');
  host.innerHTML = `
    <h2>Logical network</h2>
    <p class="note">Your chain: ISP ↔ OPNsense ↔ HAProxy. Everyday traffic leaves straight through the OTE lines and stays in Greece. Only published services come in from Hetzner, through two WireGuard tunnels that end on OPNsense, one per OTE line; the tunnels ride the OTE lines, so their route is not drawn separately. OPNsense is the gateway and firewall for every network. ${DRAG_NOTE}</p>
    <div id="net-diagram"></div>
    <div class="tools"><button type="button" id="net-reset">Reset layout</button></div>
    ${legendHTML([['WAN', COL.wan], ['Uplink', COL.uplink], ['Storage', COL.storage], ['Management', COL.mgmt], ['Wi-Fi', COL.wifi], ['CCTV', COL.cctv], ['Retro lab', COL.retro]])}
    ${checksHTML('Concept check', [
      ['changed', 'Everything goes straight out through the OTE lines.', 'Every network uses an OPNsense gateway group over both lines: one main line with the other as failover, or both balanced with sticky connections. Home internet keeps working if Hetzner is down, and everyday traffic never leaves Greece.'],
      ['check', 'IoT without internet breaks cloud-only devices.', 'Smart speakers, many plugs and casting sticks stop working without their cloud. Choose local-control devices (Zigbee, Matter, ESPHome) for the IoT network, and put cloud devices on family.'],
      ['check', 'Casting and discovery across VLANs.', 'Phones on family find TVs and speakers by mDNS, which does not cross VLANs. Run the OPNsense mDNS repeater between family and IoT, and allow only the ports those devices need.'],
      ['changed', 'OMR removed.', 'Published services come in from Hetzner through two WireGuard tunnels on OPNsense, one per OTE line. A static route to each Hetzner server pins its tunnel to one line. Hetzner HAProxy proxies every connection, so replies always return through the tunnel they came in on, and the PROXY protocol keeps the visitor’s address.'],
      ['ok', 'OPNsense filters inbound traffic.', 'The tunnels end on OPNsense, so it sees the decrypted service traffic. Allow only HAProxy’s ports from the tunnel networks.'],
      ['check', 'WireGuard on the HA pair.', 'Set Depend on (CARP) on both tunnels so only the master runs them, as the OPNsense manual says for HA. Test a failover: forum reports show some versions starting tunnels on the backup node after a config sync.'],
      ['check', 'CARP on the WAN needs three addresses per line.', 'Two for the firewalls and one shared. If OTE gives one address per line, put the OTE box in router mode with a small transit subnet, and run CARP on that.'],
      ['ok', 'PDM manages Proxmox over the API on port 8006.', 'It does not manage a separate Ceph cluster. Use the Ceph dashboard for that.'],
      ['ok', 'Proxmox uses Ceph as external RBD storage over the Ceph public network.', 'Replication between Ceph hosts runs on its own cluster network, shown on the physical page.'],
      ['check', 'Ceph needs the uplink only for updates and time sync.', 'On OPNsense, block everything else towards the Ceph hosts.'],
    ])}
    <h2>Home networks: SSIDs</h2>
    <p class="note">Names are examples. Every access point broadcasts all three Wi-Fi networks and tags each with its VLAN. Cameras are wired only.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Network</th><th>SSID</th><th>VLAN</th><th>Security</th><th>Bands</th><th>Notes</th></tr></thead>
      <tbody>
        <tr><td>Family</td><td>Home</td><td>70</td><td>WPA3, with WPA2 transition for older devices</td><td>2.4, 5 and 6 GHz</td><td>Fast roaming (802.11r) between the mesh points</td></tr>
        <tr><td>Guest</td><td>Home-Guest</td><td>71</td><td>WPA2/WPA3 password, or a captive portal on OPNsense</td><td>2.4 and 5 GHz</td><td>Client isolation and a bandwidth limit</td></tr>
        <tr><td>IoT</td><td>Home-IoT</td><td>72</td><td>WPA2 password</td><td>2.4 GHz only</td><td>Many IoT devices cannot use WPA3 or 5 GHz</td></tr>
        <tr><td>CCTV</td><td>None, wired</td><td>60</td><td>Separate PoE switch</td><td>Not applicable</td><td>Cameras talk only to the NVR</td></tr>
        <tr><td>AP management</td><td>None</td><td>79</td><td>Untagged on the AP ports</td><td>Not applicable</td><td>Access points and their controller VM</td></tr>
      </tbody>
    </table></div>
    <h2>Home networks: firewall rules on OPNsense</h2>
    <p class="note">Read across: what each network may reach. Everything not listed is blocked.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>From</th><th>Internet</th><th>Home services (HAProxy)</th><th>IoT</th><th>CCTV</th><th>Lab and management</th></tr></thead>
      <tbody>
        <tr><td>Family</td><td>Yes</td><td>Yes</td><td>Yes, control and casting</td><td>NVR web view only</td><td>No; admins use the VPN</td></tr>
        <tr><td>Guest</td><td>Yes, rate-limited</td><td>Public addresses only</td><td>No</td><td>No</td><td>No</td></tr>
        <tr><td>IoT</td><td>No. DNS and time from OPNsense only</td><td>Only a home automation VM, if you run one</td><td>Within IoT</td><td>No</td><td>No</td></tr>
        <tr><td>CCTV</td><td>No</td><td>No</td><td>No</td><td>Cameras to NVR only</td><td>No</td></tr>
      </tbody>
    </table></div>`;
  diagLogical = makeDiagram(document.getElementById('net-diagram'), aiCfg(LOGICAL));
  document.getElementById('net-reset').addEventListener('click', () => diagLogical.reset());
}

function initPhys() {
  const host = document.getElementById('phys');
  host.innerHTML = `
    <h2>Physical network</h2>
    <p class="note">Eight planes. Storage and migration run on switch A, everything else on switch B, and out-of-band management plus corosync link 0 on the 1 GbE switch. The house has two of its own: the Wi-Fi mesh and CCTV, each on its own PoE switch with one uplink to switch B. Rack 3, the lab, has its own uplink with VLAN 200 to 202, and the Arm server there has two 10G links of its own on VLAN 110. The roof cabinet (fibre) and the ham shack reach switch B on VLAN 80, as the Side quests page shows. ${DRAG_NOTE}</p>
    <div id="phys-diagram"></div>
    <div class="tools"><button type="button" id="phys-reset">Reset layout</button></div>
    ${legendHTML([['WAN', COL.wan], ['Uplink', COL.uplink], ['Storage', COL.storage], ['Management', COL.mgmt], ['Corosync', COL.corosync], ['Wi-Fi', COL.wifi], ['CCTV', COL.cctv], ['Retro lab', COL.retro], ['Mirror to SIEM', COL.siem, true]])}
    ${checksHTML('Concept check', [
      ['changed', 'Corosync added.', 'Link 0 on its own VLAN on the 1 GbE switch, link 1 on switch B. Corosync needs low, steady latency, and a busy storage or VM link can drop the cluster out of quorum.'],
      ['changed', 'Ceph cluster network added.', 'VLAN 21 on its own port on switch A. With 3× replication every write crosses the cluster network twice more after arriving on the public network.'],
      ['changed', 'WAN VLANs on switch B.', 'Both OPNsense nodes must see both OTE lines for CARP failover. One cable per line would reach only one firewall.'],
      ['changed', 'Migration VLAN 50 on switch A.', 'Emptying a node with 512 GB of RAM takes about 7 minutes at 10 Gbit/s line rate, and longer in practice.'],
      ['check', 'Switch A is a single point of failure for storage.', 'If it dies, every VM loses its disks. Pairing both S4048-ON switches with VLT (Dell’s multi-chassis link aggregation) and running every plane as VLANs across both removes this, with one bond leg on each switch.'],
      ['check', 'OTE box port speed.', 'A 1 GbE port caps a 3 Gbps line at 1 Gbps. Use a 10GBASE-T module that supports the box’s port speed.'],
      ['changed', 'OPNsense upgraded to Deciso DEC4280.', 'Without OMR, OPNsense routes every VLAN, NATs both 3 Gbps lines and encrypts the tunnels. The DEC4280 has 16 cores, dual power supplies and is rated for 60 Gbps of firewall throughput. Intrusion detection stays on the SIEM sensor, so OPNsense does not run inline Suricata.'],
      ['changed', 'Wi-Fi and CCTV added as their own physical planes.', 'Each has its own PoE switch, so a camera or access point problem never touches the server switches. Each switch has one uplink to switch B carrying only its own VLANs, and OPNsense routes and filters them.'],
      ['check', 'Mesh backhaul.', 'Run cable to every access point you can. Each wireless mesh hop roughly halves the speed for the devices behind it.'],
      ['check', 'PoE budget.', 'Wi-Fi 7 access points can need 25 to 30 W each and cameras 5 to 12 W. Check the total against each switch\u2019s PoE budget.'],
      ['changed', 'Outdoor distribution cabinets.', 'Four cabinets round the property carry the fibre from switch B, the phone pairs from the MDF and a PoE switch for the cameras near them. Each feeds the nearest house, whose switch trunks its own family VLAN (73, 74 or 75) with the shared guest, IoT, CCTV and AP management VLANs.'],
      ['check', 'CCTV storage stays off Ceph.', '64 cameras at about 4 Mbit/s write about 83 TB in 30 days. The NVR keeps about five weeks on its own disks, so Ceph\u2019s flash is not spent on recordings.'],
      ['ok', 'Cameras have no internet.', 'That stops vendor clouds and remote access through the camera maker. Update camera firmware by hand from the family network.'],
    ])}
    <h2>VLANs and addresses</h2>
    <p class="note">The VLAN list, every machine’s IP addresses and the switch port at the end of each cable are on the <a href="#ipam">IPs and ports</a> page.</p>
    <h2>Cable schedule</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Plane</th><th>From</th><th>To</th><th>Cable</th><th class="num">Count</th></tr></thead>
      <tbody>
        <tr><td>Storage</td><td>Proxmox port 1 (Ceph public)</td><td>Switch A</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Storage</td><td>Proxmox port 2 (migration)</td><td>Switch A</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Storage</td><td>Ceph port 1 (public)</td><td>Switch A</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Storage</td><td>Ceph port 2 (cluster)</td><td>Switch A</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Uplink</td><td>Proxmox port 3 (trunk)</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Uplink</td><td>Ceph port 3 (updates)</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">5</td></tr>
        <tr><td>Uplink</td><td>OPNsense 10G, two each in LACP</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">4</td></tr>
        <tr><td>Uplink</td><td>OPNsense pfsync</td><td>The other OPNsense node</td><td>SFP+ DAC</td><td class="num">1</td></tr>
        <tr><td>Uplink</td><td>HAProxy ×2</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">2</td></tr>
        <tr><td>Management</td><td>Management switch SFP+ uplink</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">1</td></tr>
        <tr><td>WAN</td><td>OTE boxes</td><td>Patch panel B, then switch B</td><td>Cat6 and a 10GBASE-T SFP+ module</td><td class="num">2</td></tr>
        <tr><td>Management</td><td>iDRAC on 10 hosts and the R330</td><td>Management switch</td><td>Cat6</td><td class="num">11</td></tr>
        <tr><td>Corosync</td><td>Proxmox onboard 1G (link 0)</td><td>Management switch</td><td>Cat6</td><td class="num">5</td></tr>
        <tr><td>Management</td><td>OPNsense admin ×2, PDM, UPS cards ×2, PDU ×2</td><td>Management switch</td><td>Cat6</td><td class="num">7</td></tr>
        <tr><td>Wi-Fi</td><td>Wi-Fi PoE switch SFP+ uplink</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">1</td></tr>
        <tr><td>Wi-Fi</td><td>Mesh access points</td><td>Patch panel E, then the Wi-Fi PoE switch</td><td>Cat6 house runs</td><td class="num">4</td></tr>
        <tr><td>CCTV</td><td>CCTV PoE switch SFP+ uplink</td><td>Switch B</td><td>SFP+ DAC</td><td class="num">1</td></tr>
        <tr><td>CCTV</td><td>The building\u2019s cameras</td><td>Patch panel E, then the CCTV PoE switch</td><td>Cat6</td><td class="num">26</td></tr>
        <tr><td>CCTV</td><td>House and outdoor cameras</td><td>Their house switch or the nearest cabinet</td><td>Cat6, outdoor-rated</td><td class="num">38</td></tr>
        <tr><td>Property</td><td>Distribution cabinets</td><td>Switch B 1/1/38\u201341</td><td>Single-mode fibre through the tunnels and ducts</td><td class="num">4</td></tr>
        <tr><td>Property</td><td>House switches</td><td>The nearest cabinet</td><td>Single-mode fibre</td><td class="num">3</td></tr>
        <tr><td>Property</td><td>Phone pairs to the cabinets and houses</td><td>The MDF</td><td>20-pair outdoor telephone cable</td><td class="num">4</td></tr>
        <tr><td>CCTV</td><td>NVR</td><td>CCTV PoE switch</td><td>Cat6</td><td class="num">1</td></tr>
        ${ai('<tr><td>Rack 2</td><td>GPU servers 40 GbE, two each</td><td>Switch A and switch B</td><td>QSFP+ DAC</td><td class="num">4</td></tr><tr><td>Rack 2</td><td>GPU server 1 to GPU server 2, 800G, one per GPU rail</td><td>Each other, no switch</td><td>800G OSFP DAC</td><td class="num">8</td></tr>')}
        <tr><td>Rack 2</td><td>Media node 10 GbE ×2</td><td>Switch A and switch B</td><td>SFP+ DAC, 5 m</td><td class="num">2</td></tr>
        <tr><td>Rack 3</td><td>Catalyst 3560 uplink</td><td>Switch B</td><td>1G SFP, Cat6</td><td class="num">1</td></tr>
        <tr><td>Rack 3</td><td>Arm server 10 GbE ×2, LACP</td><td>Patch panels D and F, then switch B</td><td>Cat6 and 10GBASE-T SFP+ modules</td><td class="num">2</td></tr>
        <tr><td>Rack 3</td><td>Arm server BMC</td><td>Management switch 2</td><td>Cat6 run to rack 2</td><td class="num">1</td></tr>
        <tr><td>Rack 3</td><td>RISC-V boards ×4, VLAN 202</td><td>Lab 10G switch</td><td>SFP+ DAC, 1 m</td><td class="num">4</td></tr>
        <tr><td>Rack 3</td><td>MS-R1 ×4, one 10GbE each, VLAN 202</td><td>Lab 10G switch</td><td>Cat6a</td><td class="num">4</td></tr>
        <tr><td>Rack 3</td><td>Lab 10G switch uplink ×2, LACP</td><td>Patch panels D and F, then switch B</td><td>Cat6 and 10GBASE-T SFP+ modules</td><td class="num">2</td></tr>
        <tr><td>Rack 3</td><td>Two DSLAM ports to the two lab modems</td><td>MDF, then the modems</td><td>Jumper wire, RJ11 cord</td><td class="num">2</td></tr>
        <tr><td>Rack 3</td><td>Modems to the subscriber routers (WAN)</td><td>NanoPi WAN port</td><td>Cat6</td><td class="num">2</td></tr>
        <tr><td>Rack 3</td><td>Subscriber routers LAN, VLAN 203 and 204; speed-test server, VLAN 201</td><td>Catalyst 3560</td><td>Cat6</td><td class="num">3</td></tr>
        <tr><td>Rack 1</td><td>HT813 gateways ×2, VLAN 200 (next to the OTE routers)</td><td>Patch panels F and D, then the Catalyst 3560</td><td>Cat6; the HT813 is 100 Mbit, so it goes to the Catalyst, not to an SFP+ port</td><td class="num">2</td></tr>
        <tr><td>Roof</td><td>Roof cabinet uplink, VLAN 80</td><td>Switch B</td><td>Single-mode fibre, 10G LR optics</td><td class="num">1</td></tr>
        <tr><td>House</td><td>Shack switch uplink, VLAN 80 (shack and seismograph)</td><td>Switch B</td><td>Cat6, 10GBASE-T SFP+ module</td><td class="num">1</td></tr>
        <tr><td>SIEM</td><td>Mirror sessions 1 and 2</td><td>Heavy node sniffing ports</td><td>QSFP+ DAC, 5 m</td><td class="num">2</td></tr>
        <tr><td>SIEM</td><td>Heavy node data</td><td>Switch B, VLAN 33</td><td>SFP+ DAC, 5 m</td><td class="num">2</td></tr>
        <tr><td>Rack 2</td><td>Bulk storage 10 GbE ×2</td><td>Switch A</td><td>SFP+ DAC</td><td class="num">2</td></tr>
        <tr><td>Rack 2</td><td>Test nodes: Ceph public and migration</td><td>Switch A</td><td>SFP+ DAC, 5 m</td><td class="num">10</td></tr>
        <tr><td>Rack 2</td><td>Test nodes: trunk</td><td>Switch B</td><td>SFP+ DAC, 5 m</td><td class="num">5</td></tr>
        <tr><td>Rack 2</td><td>Management switch 2 uplink</td><td>Management switch 1</td><td>SFP+ DAC, 5 m</td><td class="num">1</td></tr>
        <tr><td>Rack 2</td><td>iDRAC ×5, test corosync ×5, bulk, media and SIEM BMCs${ai(', GPU BMCs ×2', '')}</td><td>Management switch 2</td><td>Cat6</td><td class="num">${ai('15', '13')}</td></tr>
        <tr><td>Rack 2</td><td>${ai('PDU C to F', 'PDU C and D')} network</td><td>Management switch 2</td><td>Cat6</td><td class="num">${ai('4', '2')}</td></tr>
        <tr><td>Rack 1</td><td>Switch A and B management ports</td><td>Patch panels A and C, then management switch 2</td><td>Cat6</td><td class="num">2</td></tr>
      </tbody>
    </table></div>
    <p class="note">40 SFP+ DAC cables; the BoM buys 44. ${ai('Rack 2 adds four QSFP+, four SFP+ and sixteen 5 m SFP+ cables, plus eight 800G cables between the GPU servers. Switch A uses 33 of 48 SFP+ ports and two 40 GbE ports, switch B 36 of 48 and four of its six 40 GbE ports (two for the GPU servers, two as mirror outputs to the SIEM). Management switch 2 uses 22 of 24 ports.', 'Rack 2 adds four SFP+ and sixteen 5 m SFP+ cables. Switch A uses 33 of 48 SFP+ ports, switch B 36 of 48 and two of its six 40 GbE ports, as mirror outputs to the SIEM. Management switch 2 uses 18 of 24 ports.')} The 24-port management switch uses 23 ports, so pick the 48-port model if you expect to add anything.</p>`;
  diagPhysical = makeDiagram(document.getElementById('phys-diagram'), aiCfg(PHYSICAL));
  document.getElementById('phys-reset').addEventListener('click', () => diagPhysical.reset());
}

function initSites() {
  const host = document.getElementById('sites');
  host.innerHTML = `
    <h2>Remote sites</h2>
    <p class="note">Ceph stays at home. The remote NAS boxes hold backups and are not Ceph members. The Hetzner boxes share one vSwitch VLAN. ${DRAG_NOTE}</p>
    <div id="sites-diagram"></div>
    <div class="tools"><button type="button" id="sites-reset">Reset layout</button></div>
    ${legendHTML([['Public', COL.wan], ['WireGuard tunnel', COL.tunnel], ['NetBird data', COL.control], ['NetBird control', COL.control, true], ['vSwitch', COL.vsw], ['Backup sync', COL.backup, true]])}
    <h2>How traffic flows</h2>
    <ol class="flow">
      <li><b>Public visitor.</b> Hetzner VIP, then HAProxy in TCP mode reading the SNI name, then one of the two WireGuard tunnels (its own, or the other server’s over the vSwitch), OPNsense at home, home HAProxy and the VM. CrowdSec drops known-bad addresses on the Hetzner boxes before HAProxy sees them; for published web names, home HAProxy ends TLS and runs the WAF before passing the request on. HAProxy spreads visitors over both tunnels, so they share both lines’ upload; one connection uses one line.</li>
      <li><b>Family and friends.</b> The NetBird client gets keys and the peer list from the NetBird server, then connects by WireGuard straight to the routing peer on Hetzner HAProxy. From there it follows the same path home. The NetBird server carries traffic only when a direct connection fails.</li>
      <li><b>Backups.</b> Proxmox backs up to the PBS datastore on the bulk storage server at home. The parents' PBS pulls a copy over NetBird, peer to peer between the two houses, and the friend's PBS pulls from the parents'. Backups never pass through Hetzner.</li>
    </ol>
    ${checksHTML('Concept check', [
      ['changed', 'OMR replaced by two WireGuard tunnels.', 'Each Hetzner HAProxy ends one tunnel from home, one per OTE line, and the two servers route to each other’s tunnel over the vSwitch. If a line or a Hetzner server fails, HAProxy health checks drop that path and the other carries everything. Two Hetzner servers fewer to run and pay for.'],
      ['changed', 'Public address on the vSwitch.', 'A /29 public subnet on the vSwitch lets keepalived move the VIP between the two HAProxy boxes by VRRP in seconds. A failover IP is cheaper but is moved by a Robot API call and can take up to about a minute.'],
      ['changed', 'NetBird drawn as a control plane.', 'The server hands out keys and peers. Data runs peer to peer by WireGuard to the routing peer.'],
      ['changed', 'Backups through Proxmox Backup Server.', 'Ceph can only replicate to another Ceph cluster, so backups go to PBS: first on the bulk storage server at home, then off-site to the parents\u2019 and friend\u2019s NAS.'],
      ['changed', 'Remote sites on NetBird.', 'Parents and friend run a NetBird routing peer instead of an OMR router. Backups go directly between the houses inside Greece, and use the Hetzner relay only if a direct connection fails.'],
      ['check', 'Traffic on 10G servers is metered.', 'The unlimited traffic policy does not cover servers with the 10G uplink. Hetzner includes 20 TB of outgoing traffic per month on them, then charges about €1 per TB. Only published services and NetBird relaying count now; house traffic and backups no longer pass through Hetzner.'],
      ['check', 'No Robot firewall with 10G.', 'Filter on each Hetzner server with nftables, starting with the two public HAProxy boxes.'],
      ['ok', 'TLS stays at home.', 'Hetzner HAProxy passes TLS through by SNI and adds the PROXY protocol header, so certificates and keys never leave home and home HAProxy sees real client addresses.'],
      ['changed', 'Edge protection on the Hetzner pair.', 'They only see encrypted bytes, so no WAF there. Instead: the CrowdSec firewall bouncer in nftables drops addresses from the community blocklist and from your own WAF and SIEM decisions; stick tables limit connections and connection rate per address; short client and request timeouts stop slowloris.'],
      ['changed', 'WAF on the home pair.', 'Home HAProxy ends TLS for published web names, so the keys stay at home, and checks each request with CrowdSec AppSec: the OWASP Core Rule Set plus virtual patches for new CVEs. A blocked attacker lands on the blocklist all four boxes share. Mail ports and Element Call’s UDP bypass it.'],
      ['check', 'Detection mode first.', 'The Core Rule Set flags normal Matrix, Immich uploads, OpenCloud WebDAV and Collabora traffic. Log only for a few weeks, add per-app exclusions, then block.'],
      ['check', 'Certificates on the home HAProxies.', 'cert-manager keeps issuing the public names; a small job pushes them to both hosts through the HAProxy Data Plane API, or HAProxy fetches them itself with its built-in ACME client in 3.2 and later.'],
    ])}
    <h2>Sites</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Site</th><th>Hardware</th><th>Connects through</th></tr></thead>
      <tbody>
        <tr><td>Home</td><td>OPNsense HA pair (DEC4280), two OTE lines (3 / 1.5 Gbps each)</td><td>OTE lines directly; published services through two WireGuard tunnels from Hetzner</td></tr>
        <tr><td>Hetzner</td><td>Two HAProxy servers for public ingress and the WireGuard tunnels, one NetBird server. All AX42 with the 10G uplink</td><td>Public internet in, WireGuard to home</td></tr>
        <tr><td>Hetzner vSwitch</td><td>Private VLAN joining the three boxes, plus a public /29 for the HAProxy VIP. No extra NIC. MTU 1400</td><td>Traffic between the Hetzner boxes</td></tr>
        <tr><td>NetBird</td><td>Client on family and friends' devices. Server self-hosted on Hetzner box 3</td><td>Routing peer on Hetzner HAProxy, private frontend only, through ACL groups</td></tr>
        <tr><td>Parents</td><td>NetBird router (x86 mini, 2 NICs), NAS (4 bays, 4× 8 TB) running PBS</td><td>NetBird, direct to home</td></tr>
        <tr><td>Friend</td><td>NetBird router (x86 mini, 2 NICs), NAS (4 bays, 4× 8 TB) running PBS</td><td>NetBird, direct to the parents</td></tr>
      </tbody>
    </table></div>`;
  diagSites = makeDiagram(document.getElementById('sites-diagram'), aiCfg(SITES));
  document.getElementById('sites-reset').addEventListener('click', () => diagSites.reset());
}

VIEW_INITS.push(initNet, initPhys, initSites);
