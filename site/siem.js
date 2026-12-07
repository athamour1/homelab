// SIEM page: Security Onion as SIEM, network sensor and endpoint manager, with every log source in the plan.
const SIEMD = {
  key: 'siem-v1', w: 1200, h: 650, label: 'SIEM: log and traffic sources into Security Onion, alerts and storage out',
  nodes: [
    { id: 'mirror', x: 40, y: 40, w: 300, h: 80, title: 'Mirror ports on switch B', sub: 'OPNsense, HAProxy, house switch uplinks, rack 3', color: 'siem' },
    { id: 'fw', x: 40, y: 170, w: 300, h: 80, title: 'OPNsense', sub: 'Firewall log, Unbound DNS queries, NetFlow', color: 'core' },
    { id: 'net', x: 40, y: 290, w: 300, h: 80, title: 'Network and power gear', sub: 'Switches, Wi-Fi, iDRAC, UPS, PDUs: syslog, sFlow, SNMP traps', color: 'mgmt' },
    { id: 'k8s', x: 40, y: 410, w: 300, h: 90, title: 'Kubernetes and Talos', sub: 'API audit, Talos logs, Hubble flows, Tetragon, NeuVector, Kyverno', color: 'compute' },
    { id: 'hosts', x: 40, y: 540, w: 300, h: 80, title: 'Servers', sub: 'Proxmox, PBS, Ceph, Hetzner, HAProxy, NetBird', color: 'compute' },
    { id: 'sensor', x: 440, y: 40, w: 300, h: 90, title: 'Heavy node · rack 2', sub: 'Suricata, Zeek, packet capture, Strelka, Elasticsearch', color: 'siem' },
    { id: 'mgr', x: 440, y: 300, w: 300, h: 100, title: 'Security Onion manager', sub: 'Proxmox VM: console, Fleet, detections, hunting, cases', color: 'siem' },
    { id: 'endp', x: 440, y: 540, w: 300, h: 80, title: 'Home computers', sub: 'Elastic Agent with Elastic Defend and osquery', color: 'wifi' },
    { id: 'arch', x: 840, y: 40, w: 320, h: 90, title: 'Bulk storage', sub: 'Elasticsearch snapshots and older packet capture', color: 'bat' },
    { id: 'alerts', x: 840, y: 180, w: 320, h: 80, title: 'Alerts', sub: 'ntfy to your phone, email', color: 'mgmt' },
    { id: 'llm', ai: 'on', x: 840, y: 310, w: 320, h: 80, title: 'Local LLM through LiteLLM', sub: 'Alert summaries and triage help', color: 'vsw' },
    { id: 'block', x: 840, y: 440, w: 320, h: 80, title: 'Blocking', sub: 'OPNsense API and CrowdSec blocklists', color: 'core' },
  ],
  edges: [
    { a: 'mirror', b: 'sensor', plane: 'siem', label: '2 × 40G', both: false },
    { a: 'fw', b: 'mgr', plane: 'siem', label: 'syslog, NetFlow', both: false },
    { a: 'net', b: 'mgr', plane: 'siem', label: 'syslog, sFlow', both: false },
    { a: 'k8s', b: 'mgr', plane: 'siem', label: 'Vector', both: false },
    { a: 'hosts', b: 'mgr', plane: 'siem', label: 'Elastic Agent', both: false },
    { a: 'endp', b: 'mgr', plane: 'siem', label: 'Elastic Agent', both: false },
    { a: 'sensor', b: 'mgr', plane: 'siem', label: 'grid' },
    { a: 'sensor', b: 'arch', plane: 'dc', label: 'snapshots', both: false },
    { a: 'mgr', b: 'alerts', plane: 'mgmt', both: false },
    { a: 'mgr', b: 'llm', plane: 'vsw', label: 'OpenAI API' },
    { a: 'mgr', b: 'block', plane: 'core', label: 'later', both: false, dash: true },
  ],
};

let diagSiem = null;

function initSiem() {
  const host = document.getElementById('siem');
  const tr = list => list.filter(Boolean).map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('');
  host.innerHTML = `
    <h2>SIEM and security monitoring</h2>
    <p class="note">Security Onion 3 collects everything: copies of the traffic through OPNsense and HAProxy, logs from every device and service, and endpoint telemetry from the home computers. ${DRAG_NOTE}</p>
    <div id="siem-diagram"></div>
    <div class="tools"><button type="button" id="siem-reset">Reset layout</button></div>
    ${legendHTML([['Into the SIEM', COL.siem], ['Storage', COL.dc], ['Alerts', COL.mgmt], AI_ON && ['Local LLM', COL.vsw], ['Blocking (later)', COL.core, true]])}

    <h2>The stack</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Role</th><th>Pick</th><th>Runs on</th><th>Notes</th></tr></thead>
      <tbody>${tr([
        ['SIEM, network monitoring, cases', 'Security Onion 3', 'Manager as a Proxmox VM, heavy node in rack 2', 'Free. 2.4 reached end of life in October 2026, so start on 3.x'],
        ['Network intrusion detection', 'Suricata', 'Heavy node', 'ET Open rules, updated daily'],
        ['Network metadata', 'Zeek', 'Heavy node', 'Every connection, DNS lookup, TLS handshake and file transfer'],
        ['Full packet capture', 'Suricata packet capture', 'Heavy node NVMe, older days on bulk storage', 'Off for the guest network'],
        ['File analysis', 'Strelka', 'Heavy node', 'YARA scans files Zeek pulls out of the traffic'],
        ['Search and storage', 'Elasticsearch', 'Heavy node NVMe', 'About 90 days searchable; snapshots to bulk storage for a year'],
        ['Endpoints', 'Elastic Agent with Elastic Defend and osquery', 'Home computers and servers', 'Managed from Security Onion’s Fleet: malware, ransomware, process and network events, live queries'],
        ['Kubernetes', 'Vector DaemonSet, Cilium Hubble, Tetragon', 'Production and test clusters', 'API audit log, process launches, network flows, policy events'],
        ['Community blocklists', 'CrowdSec on OPNsense and all four HAProxies', 'Existing hosts', 'Next: nftables bouncer on the Hetzner pair, SPOA bouncer on the home pair'],
        ['Web application firewall', 'CrowdSec AppSec with the OWASP Core Rule Set', 'Home HAProxy pair', 'Next: WAF alerts to Loki and the SIEM; a blocked attacker is banned on all four HAProxies'],
        ['Automatic response', 'Shuffle (open source SOAR) driving the OPNsense API', 'Kubernetes', 'Later: block an address from an alert'],
        ['Alerts', 'ntfy and email', 'Kubernetes', 'High-severity alerts only, so they stay worth reading'],
        ['Alternative', 'Wazuh 4.14', '', 'If you prefer a GPL stack with file integrity and vulnerability scanning. Do not run both endpoint agents'],
      ])}</tbody>
    </table></div>

    <h2>What gets watched</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Source</th><th>How it reaches the SIEM</th><th>What it catches</th></tr></thead>
      <tbody>${tr([
        ['Traffic through OPNsense', 'Mirror on switch B to the heavy node', 'Scans, exploits, malware callbacks, IoT and cameras talking where they should not'],
        ['Traffic to HAProxy and the VMs', 'Mirror on switch B', 'Inbound service traffic after the WireGuard tunnels end on OPNsense, and every VM’s internet traffic'],
        ['DNS', 'OPNsense Unbound query log', 'Lookups of known-bad and newly registered domains, by device'],
        ['Firewall and NetFlow', 'Syslog and NetFlow from OPNsense', 'Blocked attempts, unusual volumes, new destinations'],
        ['Home computers', 'Elastic Agent with Elastic Defend', 'Malware, ransomware behaviour, suspicious scripts, USB devices'],
        ['Phones and smart TVs', 'No agent possible: DNS and network metadata', 'Bad domains and odd traffic, by device'],
        ['Proxmox, PBS, PDM, Ceph hosts', 'Elastic Agent', 'Logins, API tokens, VM and backup changes, Ceph audit events'],
        ['Kubernetes', 'API audit log and Talos logs through Vector', 'New cluster-admin bindings, exec into pods, secrets read'],
        ['Containers', 'Tetragon and NeuVector events', 'Shells in containers, crypto miners, unexpected outbound connections'],
        ['Hetzner servers', 'Elastic Agent over NetBird', 'SSH brute force, HAProxy attacks, nftables drops'],
        ['Logins', 'Authentik, NetBird, Proxmox, OPNsense logs', 'Password spraying, logins from new countries, new admin sessions'],
        ['Switches, Wi-Fi, iDRAC, UPS', 'Syslog, sFlow, SNMP traps', 'Config changes, rogue access points, new devices, power events'],
        ['Retro lab', 'Mirror of the rack 3 uplink', 'Anything on VLAN 200 trying to reach the internet'],
      ])}</tbody>
    </table></div>

    <h2>Traffic mirroring</h2>
    <ul class="flow">
      <li>Mirror session 1 on switch B: all four OPNsense ports (two LACP pairs) to a 40G port, cabled to the heavy node. This sees every routed packet, including the WAN VLANs.</li>
      <li>Mirror session 2: both HAProxy ports, the Wi-Fi and CCTV switch uplinks and the rack 3 uplink to a second 40G port.</li>
      <li>Not mirrored: switch A (Ceph, NFS, migration) and corosync. They carry huge volumes of internal storage traffic with little security value.</li>
      <li>Traffic between two devices on the same Wi-Fi network never leaves the access point and its switch. To see it too, mirror the Wi-Fi PoE switch's access point ports, if that switch supports remote mirroring.</li>
    </ul>

    <h2>Detections to start with</h2>
    <ul class="flow">
      <li>A new device appears on any network.</li>
      <li>An IoT device or camera tries to reach the internet, or anything other than its allowed peers.</li>
      <li>A home computer runs an unsigned binary from a download or temp folder, or a script spawns network tools.</li>
      <li>Someone gets a shell in a container, or a pod reaches an address outside its policy.</li>
      <li>A new cluster-admin binding, Proxmox API token or OPNsense admin login.</li>
      <li>Ten failed logins on Authentik or NetBird from one address.</li>
      <li>Large uploads from a single device to a new destination.</li>
    </ul>

    <h2>Sizing</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Node</th><th>Hardware</th><th>Notes</th></tr></thead>
      <tbody>${tr([
        ['Manager', 'Proxmox VM: 16 vCPU, 64 GB RAM, 1 TB on vm-disks', 'Web console, Fleet server, detections. Proxmox HA restarts it on another node'],
        ['Heavy node', '2U, one AMD EPYC (64 cores), 512 GB RAM, 8 × 7.68 TB NVMe, dual 100G sniffing NIC, dual 25G data', 'Suricata and Zeek need many cores at 10 Gbit/s and more; the NVMe holds Elasticsearch and a few days of packets'],
        ['Network', 'VLAN 33 (security) on switch B', 'Agents may reach only the Fleet and ingest ports'],
        ['Power', 'About 0.7 kW on PDUs C and D', 'Keep it running on battery so the SIEM sees an outage through'],
      ])}</tbody>
    </table></div>

    ${checksHTML('Concept check', [
      ['check', 'Tell the family, and leave the guests alone.', 'Endpoint agents and packet capture record what people do on their computers. Agree with the family what is collected and who can see it. Packet capture is off for the guest network; only alerts and connection metadata are kept there.'],
      ['check', 'Most traffic is encrypted.', 'The network sensor sees names, certificates and TLS fingerprints, not page contents. The endpoint agents fill that gap on the computers you manage.'],
      ['check', 'Time must agree everywhere.', 'Point every device at OPNsense for NTP. Correlation across sources falls apart with clocks minutes apart.'],
      ['check', 'Mirror ports can drop packets.', 'A 40G mirror port drops traffic if what it copies exceeds 40G. The two sessions split the load; watch the drop counters on the heavy node.'],
      ['ok', 'The AI assistant.', ai('Security Onion’s own assistant is a paid Pro feature that can use a local OpenAI-compatible model. Without Pro, LiteLLM and your GPU servers can still summarise alerts through Shuffle.', 'Security Onion’s own assistant is a paid Pro feature that needs an OpenAI-compatible model. With the AI setup off there is no local model, so alert summaries need a cloud API or are left out.')],
      ['changed', 'Rack 2 power.', 'The heavy node adds about 0.7 kW on phase L3, and stays up on battery. That shortens the battery runtime a little; the power page has the numbers.'],
    ])}`;

  diagSiem = makeDiagram(document.getElementById('siem-diagram'), aiCfg(SIEMD));
  document.getElementById('siem-reset').addEventListener('click', () => diagSiem.reset());
}

VIEW_INITS.push(initSiem);
