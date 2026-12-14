// IPs and ports page: the VLAN list, every machine's ports with the switch port, VLAN and IP address at the other end,
// the same cables seen from each switch, and the shared addresses (gateways, VIPs, VMs, tunnels).
// Host numbers repeat across VLANs, so one number names one machine everywhere:
// .1 the OPNsense CARP gateway, .2 and .3 the two OPNsense nodes, .5 the R330, .11–.15 Proxmox nodes, .21–.25 Ceph hosts,
// .31–.33 the domain controllers, .40–.44 HAProxy, .50–.85 Talos, .90–.95 other servers, .111–.115 test nodes,
// .221–.237 UPS cards and PDUs, .241–.246 switches. The build guide (docs/guide/00) uses the same numbers.

const IP_SW = {
  swb: { name: 'Switch B · uplink', model: 'Dell S4048-ON', where: 'Rack 1 U33', kinds: [[/^1\/1\/([1-9]|[1-3]\d|4[0-8])$/, 'SFP+', 48], [/^1\/1\/(49|5[0-4])$/, 'QSFP+', 6]] },
  swa: { name: 'Switch A · storage', model: 'Dell S4048-ON', where: 'Rack 1 U32', kinds: [[/^1\/1\/([1-9]|[1-3]\d|4[0-8])$/, 'SFP+', 48], [/^1\/1\/(49|5[0-4])$/, 'QSFP+', 6]] },
  mgmt: { name: '1GbE management switch', model: 'MikroTik CRS326-24G-2S+', where: 'Rack 1 U36', kinds: [[/^ether/, '1GbE', 24], [/^sfp/, 'SFP+', 2]] },
  mgmt2: { name: '1GbE management switch 2', model: 'MikroTik CRS326-24G-2S+', where: 'Rack 2 U40', kinds: [[/^ether/, '1GbE', 24], [/^sfp/, 'SFP+', 2]] },
  wifi: { name: 'Wi-Fi PoE switch', model: 'PoE+, 16 ports', where: 'Rack 1 U10', kinds: [[/^port/, 'PoE+', 16], [/^SFP/, 'SFP+', 2]] },
  cctv: { name: 'CCTV PoE switch', model: 'PoE+, 48 ports', where: 'Rack 1 U9', kinds: [[/^port/, 'PoE+', 48], [/^SFP/, 'SFP+', 2]] },
  c1: { name: 'Cabinet N · by the gate', model: 'Industrial PoE+, 8 ports', where: 'North, by the gate', kinds: [[/^port/, 'PoE+', 8], [/^SFP/, 'SFP+', 2]] },
  c2: { name: 'Cabinet E', model: 'Industrial PoE+, 8 ports', where: 'East, by the east house', kinds: [[/^port/, 'PoE+', 8], [/^SFP/, 'SFP+', 2]] },
  c3: { name: 'Cabinet SE', model: 'Industrial PoE+, 8 ports', where: 'South-east, by the south-east house', kinds: [[/^port/, 'PoE+', 8], [/^SFP/, 'SFP+', 2]] },
  c4: { name: 'Cabinet SW · solar fields', model: 'Industrial PoE+, 8 ports', where: 'South-west, by the solar fields', kinds: [[/^port/, 'PoE+', 8], [/^SFP/, 'SFP+', 2]] },
  h1: { name: 'North house switch', model: 'PoE+, 16 ports', where: 'North house basement', kinds: [[/^port/, 'PoE+', 16], [/^SFP/, 'SFP+', 2]] },
  h2: { name: 'East house switch', model: 'PoE+, 16 ports', where: 'East house basement', kinds: [[/^port/, 'PoE+', 16], [/^SFP/, 'SFP+', 2]] },
  h3: { name: 'South-east house switch', model: 'PoE+, 16 ports', where: 'South-east house basement', kinds: [[/^port/, 'PoE+', 16], [/^SFP/, 'SFP+', 2]] },
  cat: { name: 'Catalyst 3560-24PS', model: 'Cisco, lab switch', where: 'Rack 3 U23', kinds: [[/^Fa/, 'Fast Ethernet', 24], [/^Gi/, 'SFP', 2]] },
  lab: { name: 'Lab 10G switch', model: 'MikroTik CRS312-4C+8XG', where: 'Rack 3 U24', kinds: [[/^ether/, '10GBASE-T', 8], [/^combo/, 'SFP+ combo', 4]] },
  s5720: { name: 'Huawei S5720-52X', model: 'Rack 5 aggregation switch', where: 'Rack 5 U11', kinds: [[/^GE/, '1GbE', 48], [/^XGE/, 'SFP+', 4]] },
  c6509: { name: 'Catalyst 6509 · 48-port card', model: '10/100/1000 line card', where: 'Rack 6 U5–18', kinds: [[/^Gi/, 'GbE', 48]] },
  roof: { name: 'Roof cabinet switch', model: 'Outdoor cabinet', where: 'Roof', kinds: [[/^port/, 'copper', 16], [/^SFP/, 'SFP+ (LR fibre)', 2]] },
  shack: { name: 'Shack switch', model: 'Small switch', where: 'Ham shack', kinds: [[/^port/, 'copper', 8], [/^SFP/, 'SFP+', 2]] },
};

// A cable to a switch port, a cable straight to another device, an address with no cable of its own, or a spare port.
const ipP = (p, sw, at, vlan, ip, use, via) => ({ p, sw, at, vlan, ip: [].concat(ip || []), use, via });
const ipD = (p, to, vlan, ip, use, via) => ({ p, to, vlan, ip: [].concat(ip || []), use, via });
const ipX = p => ({ p, spare: true });
// A switch's own uplink: shown on the far switch from the cable, and on this switch from `own`.
const ipU = (own, p, sw, at, vlan, use, via) => Object.assign(ipP(p, sw, at, vlan, '', use, via), { own });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);

function ipamMachines() {
  const M = [];
  const add = (where, id, name, ports, extra) => M.push(Object.assign({ where, id, name, ports }, extra || {}));
  const R1 = 'Rack 1', R2 = 'Rack 2', R3 = 'Rack 3', R4 = 'Rack 4', R5 = 'Rack 5', R6 = 'Rack 6', OUT = 'Outside the racks';

  // ---------- Rack 1, top to bottom ----------
  [2, 1].forEach(n => add(R1, `hap${n}`, `HAProxy ${n} · bare metal`, [
    ipP('SFP+ 1', 'swb', `1/1/${6 + n}`, 'access 10', `10.10.10.4${n}`, 'Services LAN. The shared addresses 10.10.10.40 (tunnel 1) and .44 (tunnel 2) move between the two with keepalived'),
  ], { u: `U${39 + n}`, host: `hap${n}` }));
  [2, 1].forEach(n => add(R1, `opn${n}`, `OPNsense HA node ${n} · DEC4280`, [
    ipP('SFP+ 1', 'swb', `1/1/${2 * n - 1}`, 'LACP with SFP+ 2: trunk of every routed VLAN, plus 901 and 902', [`10.<VLAN>.0.${n + 1} on every routed VLAN`, 'WAN 1 and 2 from the OTE boxes'], 'Gateway for all VLANs; .1 on each is the CARP address the two share'),
    ipP('SFP+ 2', 'swb', `1/1/${2 * n}`, 'LACP member', '', 'Second link of the bond'),
    ipD('SFP+ 3', `OPNsense HA node ${3 - n} · SFP+ 3`, 'direct cable', `10.255.0.${n}/30`, 'pfsync: state sync for failover'),
    ipP('1GbE admin', 'mgmt', `ether${16 + n}`, 'access 30', `10.30.0.${n + 1}`, 'Out-of-band admin. 10.30.0.1 is the CARP address'),
  ], { u: `U${36 + n}`, host: `opn${n}` }));
  add(R1, 'mgmt-sw', '1GbE management switch', [
    ipU('sfp-sfpplus1', 'SFP+ 1', 'swb', '1/1/19', 'trunk 31, 131', 'Proxmox management VLANs to OPNsense and the clusters'),
    ipP('SFP+ 2', 'mgmt2', 'sfp-sfpplus1', 'access 30', '', 'Out-of-band to rack 2'),
    ipD('Switch admin', 'in-band', 'VLAN 30', '10.30.0.243', 'Switch web and SSH'),
  ], { u: 'U36' });
  add(R1, 'r330', 'Dell R330 · PDM', [
    ipP('1GbE port 1', 'mgmt', 'ether19', 'trunk 31, 131', ['10.31.0.5', '10.131.0.5'], 'Proxmox Datacenter Manager: reaches both clusters’ APIs'),
    ipX('1GbE port 2'),
    ipP('iDRAC', 'mgmt', 'ether11', 'access 30', '10.30.0.5', 'Out-of-band'),
  ], { u: 'U35', host: 'bench (PDM)' });
  add(R1, 'l3b', 'Switch B · uplink', [
    ipP('Management port', 'mgmt2', 'ether16', 'access 30', '10.30.0.242', 'Out-of-band switch admin', 'patch panels A and C'),
    ipD('Data ports', 'See Switch B in the switch tables below', '', '', 'Every uplink, VM and house VLAN'),
  ], { u: 'U33' });
  add(R1, 'l3a', 'Switch A · storage', [
    ipP('Management port', 'mgmt2', 'ether15', 'access 30', '10.30.0.241', 'Out-of-band switch admin', 'patch panels A and C'),
    ipD('Data ports', 'See Switch A in the switch tables below', '', '', 'Ceph, NFS and migration only; never routed'),
  ], { u: 'U32' });
  range(1, 5).reverse().forEach(n => add(R1, `pve${n}`, `Proxmox node ${n} · R7515`, [
    ipP('X710 #1 port 1', 'swa', `1/1/${n}`, 'trunk 20, 22', [`10.20.0.1${n} (Ceph public)`, `10.22.0.1${n} (PBS backups)`], 'VM disks over RBD and backups; the Talos worker VMs bridge onto both VLANs'),
    ipP('X710 #1 port 2', 'swa', `1/1/${5 + n}`, 'access 50', `10.50.0.1${n}`, 'Live migration'),
    ipP('X710 #2 port 1', 'swb', `1/1/${8 + n}`, 'trunk 10–19, 31, 33, 41, 79', [`10.31.0.1${n} (management, web on :8006)`, `10.41.0.1${n} (corosync link 1)`], 'VM networks, the Proxmox API and corosync link 1'),
    ipX('X710 #2 port 2'),
    ipP('Onboard 1GbE 1', 'mgmt', `ether${11 + n}`, 'access 40', `10.40.0.1${n}`, 'Corosync link 0', 'patch panel A'),
    ipP('iDRAC', 'mgmt', `ether${n}`, 'access 30', `10.30.0.1${n}`, 'Out-of-band', 'patch panel A'),
  ], { u: `U${20 + 2 * n}–${21 + 2 * n}`, host: `pve${n}` }));
  range(1, 5).reverse().forEach(n => add(R1, `ceph${n}`, `Ceph host ${n} · R730xd`, [
    ipP('X710 #1 port 1', 'swa', `1/1/${10 + n}`, 'access 20', `10.20.0.2${n}`, 'Ceph public: clients, monitors and OSDs'),
    ipP('X710 #1 port 2', 'swa', `1/1/${15 + n}`, 'access 21', `10.21.0.2${n}`, 'Ceph cluster: replication between OSDs'),
    ipP('X710 #2 port 1', 'swb', `1/1/${13 + n}`, 'access 10', `10.10.10.2${n}`, 'Updates and SSH'),
    ipX('X710 #2 port 2'),
    ipP('iDRAC', 'mgmt', `ether${5 + n}`, 'access 30', `10.30.0.2${n}`, 'Out-of-band', 'patch panel A'),
  ], { u: `U${10 + 2 * n}–${11 + 2 * n}`, host: `ceph${n}` }));
  add(R1, 'wifi-sw', 'Wi-Fi PoE switch', [
    ipU('SFP+ 1', 'SFP+ 1', 'swb', '1/1/20', 'trunk 70, 71, 72, 79', 'Uplink'),
    ipD('Switch admin', 'in-band', 'VLAN 79', '10.79.0.2', 'Switch web'),
  ], { u: 'U10' });
  add(R1, 'cctv-sw', 'CCTV PoE switch', [
    ipU('SFP+ 1', 'SFP+ 1', 'swb', '1/1/21', 'access 60', 'Uplink'),
    ipD('Switch admin', 'in-band', 'VLAN 60', '10.60.0.2', 'Switch web'),
  ], { u: 'U9' });
  add(R1, 'nvr', 'NVR · CCTV recording', [
    ipP('1GbE port 1', 'cctv', 'port 48', 'access 60', '10.60.0.94', 'Recording and Frigate'),
  ], { u: 'U7–8', host: 'nvr' });
  [['upsb', 'UPS B · L2', 'ether21', 222, 'U4–6'], ['upsa', 'UPS A · L1', 'ether20', 221, 'U1–3']].forEach(([id, name, port, ip, u]) => add(R1, id, name, [
    ipP('Network card', 'mgmt', port, 'access 30', `10.30.0.${ip}`, 'SNMP and NUT: the servers shut down on low battery'),
  ], { u }));
  [['pdu-a', 'PDU A · UPS A · L1', 'ether22', 231], ['pdu-b', 'PDU B · UPS B · L2', 'ether23', 232]].forEach(([id, name, port, ip]) => add(R1, id, name, [
    ipP('Network', 'mgmt', port, 'access 30', `10.30.0.${ip}`, 'Metering'),
  ], { u: 'Side' }));

  // ---------- Rack 2, top to bottom ----------
  add(R2, 'mgmt-sw2', '1GbE management switch 2', [
    ipP('SFP+ 1', 'mgmt', 'sfp-sfpplus2', 'access 30', '', 'To management switch 1'),
    ipD('Switch admin', 'in-band', 'VLAN 30', '10.30.0.244', 'Switch web and SSH'),
  ], { u: 'U40' });
  add(R2, 'siem', 'SIEM heavy node · Security Onion', [
    ipP('25GbE data 1', 'swb', '1/1/30', 'LACP with data 2, access 33', '10.33.0.91 (bond0)', 'Logs and alerts to the manager'),
    ipP('25GbE data 2', 'swb', '1/1/31', 'LACP member', '', 'Second link of the bond'),
    ipP('100GbE sniff 1', 'swb', '1/1/53', 'mirror destination, no VLAN', 'no address', 'Copy of the uplink traffic (mirror session 1)'),
    ipP('100GbE sniff 2', 'swb', '1/1/54', 'mirror destination, no VLAN', 'no address', 'Copy of the uplink traffic (mirror session 2)'),
    ipP('BMC', 'mgmt2', 'ether13', 'access 30', '10.30.0.91', 'Out-of-band'),
  ], { u: 'U35–36', host: 'so-heavy' });
  range(1, 5).reverse().forEach(n => add(R2, `tpve${n}`, `Test node ${n} · R730`, [
    ipP('X710 #1 port 1', 'swa', `1/1/${23 + n}`, 'trunk 20, 22', [`10.20.0.11${n} (Ceph public, own pools)`, `10.22.0.11${n} (PBS backups)`], 'VM disks and backups'),
    ipP('X710 #1 port 2', 'swa', `1/1/${28 + n}`, 'access 150', `10.150.0.11${n}`, 'Live migration'),
    ipP('X710 #2 port 1', 'swb', `1/1/${31 + n}`, 'trunk 110, 131, 141', [`10.131.0.11${n} (management)`, `10.141.0.11${n} (corosync link 1)`], 'Test VMs, the Proxmox API and corosync link 1'),
    ipX('X710 #2 port 2'),
    ipP('Onboard 1GbE 1', 'mgmt2', `ether${5 + n}`, 'access 140', `10.140.0.11${n}`, 'Corosync link 0'),
    ipP('iDRAC', 'mgmt2', `ether${n}`, 'access 30', `10.30.0.11${n}`, 'Out-of-band'),
  ], { u: `U${23 + 2 * n}–${24 + 2 * n}`, host: `tpve${n}` }));
  add(R2, 'media', 'Media node · 2× RTX PRO 4000', [
    ipP('10GbE port 1', 'swa', '1/1/23', 'access 22', '10.22.0.85', 'NFS media from the bulk storage'),
    ipP('10GbE port 2', 'swb', '1/1/22', 'access 10', '10.10.10.85', 'Talos media worker media-1'),
    ipP('BMC', 'mgmt2', 'ether12', 'access 30', '10.30.0.85', 'Out-of-band'),
  ], { u: 'U23–24', host: 'media-1' });
  [2, 1].forEach(n => add(R2, `gpu${n}`, `GPU server ${n} · HGX B300`, [
    ipP('40GbE port 1', 'swa', `1/1/${48 + n}`, 'trunk 20, 22', [`10.20.0.8${n} (Ceph)`, `10.22.0.8${n} (NFS)`], 'Storage for the Talos GPU worker'),
    ipP('40GbE port 2', 'swb', `1/1/${48 + n}`, 'access 10', `10.10.10.8${n}`, `Talos GPU worker gpu-${n}`),
    ipD('800G ConnectX-8 1–8', `GPU server ${3 - n} · ConnectX-8 1–8`, '8 direct cables, one per GPU rail', `10.98.1–8.${n}/30`, 'GPU-to-GPU RDMA between the two servers'),
    ipP('BMC', 'mgmt2', `ether${18 + n}`, 'access 30', `10.30.0.8${n}`, 'Out-of-band'),
  ], { u: `U${n === 1 ? '7–14' : '15–22'}`, host: `gpu-${n}`, ai: 'on' }));
  add(R2, 'bulk', 'Bulk storage head · PBS and NFS', [
    ipP('10GbE port 1', 'swa', '1/1/21', 'LACP with port 2, access 22', '10.22.0.90 (bond0)', 'NFS media and the PBS datastore'),
    ipP('10GbE port 2', 'swa', '1/1/22', 'LACP member', '', 'Second link of the bond'),
    ipD('HBA 9300-8e port 1', 'JBOD · SAS module A', 'SAS, no network', '', 'The 60 drives'),
    ipD('HBA 9300-8e port 2', 'JBOD · SAS module B', 'SAS, no network', '', 'Second path to the same drives'),
    ipD('HBA 2 port 1', 'Tape autoloader · SAS', 'SAS, no network', '', 'LTO-9 drive and changer for PBS tape backups'),
    ipP('iDRAC', 'mgmt2', 'ether11', 'access 30', '10.30.0.90', 'Out-of-band'),
  ], { u: 'U5–6', host: 'bulk' });
  add(R2, 'tape', 'Tape autoloader · LTO-9', [
    ipD('SAS', 'Bulk storage head · HBA 2 port 1', 'SAS, no network', '', 'Drive and changer on one SAS link'),
    ipP('Management', 'mgmt2', 'ether23', 'access 30', '10.30.0.92', 'Web admin and SNMP for the loader'),
  ], { u: 'U37–38' });
  add(R2, 'jbod', 'JBOD · 60× 20 TB', [
    ipD('SAS module A and B', 'Bulk storage head · HBA ports 1 and 2', 'SAS, no network', '', 'Drives only; no address'),
  ], { u: 'U1–4' });
  [['pdu-c', 'PDU C · L3', 17, 233], ['pdu-d', 'PDU D · L3', 18, 234], ['pdu-e', 'PDU E · 3-phase 63 A', 21, 235, 'on'], ['pdu-f', 'PDU F · 3-phase 63 A', 22, 236, 'on']].forEach(([id, name, port, ip, ai]) => add(R2, id, name, [
    ipP('Network', 'mgmt2', `ether${port}`, 'access 30', `10.30.0.${ip}`, 'Metering'),
  ], { u: 'Side', ai }));

  // ---------- Rack 3, top to bottom ----------
  add(R3, 'pbx', 'PBX · Panasonic KX-NCP500', [
    ipP('LAN (programming)', 'cat', 'Fa0/10', 'access 200', '10.200.0.11', 'Web programming'),
    ipD('PRI30', 'Asterisk exchange · E1 span 1', 'direct cable', '', 'E1 trunk to the exchange'),
    ipD('SLC16 and LCOT4', 'House phones and the lab modems', 'through the MDF', '', 'Analog lines'),
  ], { u: 'U41–42' });
  add(R3, 'subs', 'Lab subscribers · 2 VDSL modems, 3 NanoPi', [
    ipD('Modem 1 · DSL', 'DSLAM · VDSL port 1', 'through the MDF', '', 'Subscriber line 1'),
    ipD('Modem 2 · DSL', 'DSLAM · VDSL port 2', 'through the MDF', '', 'Subscriber line 2'),
    ipD('NanoPi 1 · WAN', 'Modem 1 · LAN', 'PPPoE over VDSL', 'from the lab ISP pool 100.64.0.0/24', 'Dials the Cisco 7206 like a real customer'),
    ipP('NanoPi 1 · LAN', 'cat', 'Fa0/18', 'access 203', '192.168.1.1', 'Subscriber 1 home network'),
    ipD('NanoPi 2 · WAN', 'Modem 2 · LAN', 'PPPoE over VDSL', 'from the lab ISP pool 100.64.0.0/24', 'Dials the Cisco 7206'),
    ipP('NanoPi 2 · LAN', 'cat', 'Fa0/19', 'access 204', '192.168.2.1', 'Subscriber 2 home network'),
    ipP('NanoPi 3 · LAN', 'cat', 'Fa0/20', 'access 201', '10.201.0.3', 'The lab ISP’s speed-test server'),
  ], { u: 'U37–38' });
  [2, 1].forEach(k => add(R3, `msr1${k === 1 ? 'a' : 'b'}`, `Arm lab · MS-R1 nodes ${2 * k - 1} and ${2 * k}`, [0, 1].map(j => {
    const n = 2 * k - 1 + j;
    return ipP(`Node ${n} · 10GbE 1`, 'lab', `ether${n}`, 'access 202', `10.202.0.2${n}`, `k0s Arm lab node ${n}`);
  }).concat([ipX(`Nodes ${2 * k - 1} and ${2 * k} · 10GbE 2`)]), { u: `U${31 + 2 * k}–${32 + 2 * k}` }));
  add(R3, 'riscv', 'RISC-V shelf · 4× Milk-V Jupiter 2', range(1, 4).map(n => ipP(`Board ${n} · SFP+`, 'lab', `combo${n}`, 'access 202', `10.202.0.1${n}`, `k0s RISC-V node ${n}`)), { u: 'U31–32' });
  add(R3, 'arm1', 'Arm server · Ampere Altra Max', [
    ipP('10GBASE-T 1', 'swb', '1/1/24', 'LACP with port 2, trunk 110', '10.110.0.93 (bond0)', 'Arm worker of the test Talos cluster', 'patch panels D and F'),
    ipP('10GBASE-T 2', 'swb', '1/1/25', 'LACP member', '', 'Second link of the bond', 'patch panels D and F'),
    ipX('1GbE'),
    ipP('BMC', 'mgmt2', 'ether14', 'access 30', '10.30.0.93', 'Out-of-band, on a Cat6 run to rack 2'),
  ], { u: 'U30', host: 'arm1' });
  add(R3, 'as5300', 'Cisco AS5300 · dial-up', [
    ipP('FastEthernet0', 'cat', 'Fa0/13', 'access 201', '10.201.0.4', 'Lab ISP uplink; OPNsense routes the dial-up pool 100.64.1.0/24 here'),
    ipX('Ethernet0 (10BT)'),
    ipD('E1 0', 'Asterisk exchange · E1 span 2', 'crossover E1 cable', 'PPP pool 100.64.1.0/24', 'The ISP’s dial-up number, 30 calls'),
    ipD('Console', 'Cisco 2511 · async line', 'octal cable', '', 'Console'),
  ], { u: 'U27–28' });
  add(R3, 'labsw', 'Lab 10G switch · CRS312', [
    ipU('ether7', 'ether7', 'swb', '1/1/26', 'LACP with ether8, trunk 202', 'Uplink', 'patch panels D and F'),
    ipU('ether8', 'ether8', 'swb', '1/1/27', 'LACP member', 'Uplink', 'patch panels D and F'),
    ipD('Switch admin', 'in-band', 'VLAN 202', '10.202.0.2', 'Switch web'),
  ], { u: 'U24' });
  add(R3, 'c3560', 'Catalyst 3560-24PS · lab switch', [
    ipU('Gi0/1', 'Gi0/1 (1G SFP)', 'swb', '1/1/23', 'trunk 200, 201', 'Uplink'),
    ipD('Switch admin', 'in-band', 'VLAN 200', '10.200.0.2', 'SSH and the console port'),
  ], { u: 'U23' });
  add(R3, 'c2511', 'Cisco 2511 access server', [
    ipP('Ethernet0', 'cat', 'Fa0/6', 'access 200', '10.200.0.24', 'Reverse telnet to the consoles'),
    ipD('Async 1–8', 'Console ports of the 7206, both 3725s, the SRX, the Catalyst, the Sun and the AS5300', 'octal cable', '', 'Serial consoles'),
  ], { u: 'U22' });
  add(R3, 'srx', 'Juniper SRX240', [ipP('ge-0/0/0', 'cat', 'Fa0/5', 'access 200', '10.200.0.23', 'Lab firewall')], { u: 'U21' });
  [2, 1].forEach(n => add(R3, `c3725${n === 1 ? 'a' : 'b'}`, `Cisco 3725 #${n}`, [
    ipP('Fa0/0', 'cat', `Fa0/${2 + n}`, 'access 200', `10.200.0.2${n}`, 'Lab router'),
    ipX('Fa0/1'),
  ], { u: n === 1 ? 'U17–18' : 'U19–20' }));
  add(R3, 'dslam', 'DSLAM · Huawei MA5616', [
    ipD('GE uplink', 'Cisco 7206VXR · Gi0/2', 'direct cable', '', 'Subscriber traffic to the BRAS'),
    ipP('Management', 'cat', 'Fa0/17', 'access 200', '10.200.0.26', 'DSLAM admin'),
    ipD('VDSL ports 1–2', 'Lab modems 1 and 2', 'through the MDF', '', 'The two subscriber lines'),
  ], { u: 'U15–16' });
  add(R3, 'c7206', 'Cisco 7206VXR · BRAS', [
    ipP('Gi0/1', 'cat', 'Fa0/1', 'access 201', '10.201.0.2', 'Lab ISP uplink; OPNsense at 10.201.0.1 lets it out, filtered'),
    ipD('Gi0/2', 'DSLAM · GE uplink', 'direct cable', 'PPPoE pool 100.64.0.0/24', 'Ends the subscribers’ PPPoE sessions'),
    ipP('Gi0/3', 'cat', 'Fa0/2', 'access 200', '10.200.0.25', 'Management'),
  ], { u: 'U12–14' });
  add(R3, 'exch', 'Asterisk exchange · the phone company', [
    ipP('eth0', 'cat', 'Fa0/9', 'access 200', '10.200.0.10', 'SIP for the HT813s and lab phones'),
    ipD('E1 span 1', 'PBX · PRI30', 'direct cable', '', 'Trunk between the exchange and the PBX'),
    ipD('E1 span 2', 'AS5300 · E1 0', 'crossover E1 cable', '', 'The lab ISP’s dial-up number'),
  ], { u: 'U11', host: 'exch' });
  add(R3, 'sun', 'Sun Fire V240 · SPARC', [
    ipP('net0', 'cat', 'Fa0/7', 'access 200', '10.200.0.30', 'Solaris'),
    ipP('NET MGT', 'cat', 'Fa0/8', 'access 200', '10.200.0.31', 'ALOM out-of-band'),
    ipD('Serial console', 'Cisco 2511 · async line', 'octal cable', '', 'Console'),
  ], { u: 'U9–10' });
  add(R3, 'retropc', 'Retro PC · Pentium III', [
    ipP('NIC', 'cat', 'Fa0/11', 'access 200', '10.200.0.32', 'DOS and Windows 98, LAN games'),
    ipD('Internal 56K modem', 'PBX extension', 'analog', '', 'Dials the BBS or the lab ISP'),
  ], { u: 'U5–8' });
  add(R3, 'upsd', 'UPS D · 3 kVA', [ipP('Network card', 'cat', 'Fa0/23', 'access 200', '10.200.0.8', 'Status and clean shutdown')], { u: 'U3–4' });
  add(R3, 'upsc', 'UPS C · 3 kVA', [ipP('Network card', 'cat', 'Fa0/22', 'access 200', '10.200.0.7', 'Status and clean shutdown')], { u: 'U1–2' });
  add(R3, 'pdu-g', 'PDU G · from UPS C', [ipP('Network', 'cat', 'Fa0/21', 'access 200', '10.200.0.9', 'Metering')], { u: 'Side' });
  add(R3, 'pdu-h', 'PDU H · from UPS D', [ipP('Network', 'cat', 'Fa0/24', 'access 200', '10.200.0.6', 'Metering')], { u: 'Side' });

  // ---------- Racks 4 to 6: one Huawei switch in rack 5 on VLAN 200, each device's management port on a 1GbE port ----------
  add(R5, 's5720', 'Huawei S5720-52X · rack 4 to 6 switch', [
    ipU('XGE0/0/1', 'XGE0/0/1', 'swb', '1/1/42', 'trunk 200', 'Uplink', 'patch panels G and H'),
    ipD('Switch admin', 'in-band', 'VLAN 200', '10.200.0.246', 'SSH and the console port'),
  ], { u: 'U11' });
  let gp = 0;
  const lab = (where, id, name, u, ip, use, more) => add(where, id, name, [ipP('Management', 's5720', `GE0/0/${++gp}`, 'access 200', `10.200.0.${ip}`, use)].concat(more || []), { u });
  lab(R4, 'm1000e', 'Dell M1000e · CMC', 'U20–29', 60, 'Chassis controller; the blades’ iDRACs sit behind it', [ipD('Fabric A', 'Passthrough, blades’ LOM', 'VLAN 200', '', 'The 16 M640 NICs, once the chassis is bought')]);
  lab(R4, 'brocade', 'Brocade 6505 · Fibre Channel', 'U39', 61, 'Switch admin', [ipD('FC ports', 'NetApp FAS2750, R7615', 'fibre', '', 'SAN fabric')]);
  lab(R4, 'fas', 'NetApp FAS2750', 'U37–38', 62, 'ONTAP management', [ipD('FC ports', 'Brocade 6505', 'fibre', '', 'LUNs for the blades')]);
  lab(R4, 'dpu', 'Dell R7615 · DPU and FPGA lab', 'U35–36', 63, 'iDRAC');
  lab(R4, 'pdu-i', 'PDU I · 3-phase', 'Side', 64, 'Metering');
  lab(R4, 'pdu-j', 'PDU J · 3-phase', 'Side', 65, 'Metering');
  lab(R5, 'cons2', 'Opengear CM8116 · console server', 'U15', 66, 'Serial consoles of racks 4 to 6');
  lab(R5, 'ntp', 'Meinberg LANTIME M1000 · GPS time', 'U14', 67, 'NTP and PTP for the lab');
  lab(R5, 'olt', 'Datacom DM4612 · GPON OLT', 'U12', 68, 'OLT management', [ipD('PON ports', 'Splitters, ONTs', 'fibre', '', 'Customer-side GPON')]);
  lab(R5, 'adtran-b', 'ADTRAN NetVanta 4660 · B', 'U10', 69, 'Router management', [ipD('E1', 'ADTRAN NetVanta 4660 · A', 'crossover E1 cable', '', 'Leased-line pair')]);
  lab(R5, 'adtran-a', 'ADTRAN NetVanta 4660 · A', 'U9', 70, 'Router management');
  lab(R5, 'ipo', 'Avaya IP Office 500 V2 · ISDN exchange', 'U7–8', 71, 'Admin and SIP trunk to the Asterisk exchange', [ipD('BRI ports', 'ISDN phones, fax', 'ISDN', '', 'Old-school phones')]);
  lab(R5, 'upsf', 'UPS F', 'U3–4', 72, 'Status and clean shutdown');
  lab(R5, 'upse', 'UPS E', 'U1–2', 73, 'Status and clean shutdown');
  lab(R5, 'pdu-k', 'PDU K', 'Side', 74, 'Metering');
  lab(R5, 'pdu-l', 'PDU L', 'Side', 75, 'Metering');
  lab(R6, 'fg100e', 'FortiGate 100E', 'U26', 76, 'Firewall admin');
  lab(R6, 'as7326', 'Edgecore AS7326-56X · SONiC leaf', 'U25', 77, 'SONiC management');
  lab(R6, 'mx80', 'Juniper MX80', 'U23–24', 78, 'Junos management');
  lab(R6, 'i5', 'IBM Power S1014', 'U19–22', 79, 'IBM i, HMC console and the service processor');
  lab(R6, 'c6509', 'Cisco Catalyst 6509', 'U5–18', 80, 'Supervisor management', [ipU('Gi1/1', 'Gi1/1', 'swb', '1/1/43', 'trunk 200', 'Uplink for the old switches of rack 6', 'patch panel I')]);
  lab(R6, 'upsh', 'UPS H', 'U3–4', 81, 'Status and clean shutdown');
  lab(R6, 'upsg', 'UPS G', 'U1–2', 82, 'Status and clean shutdown');
  // more gear: the older machines and the dial-up shelf on the Huawei, the old switches on a 6509 line card
  lab(R4, 'ds10l', 'DEC AlphaServer DS10L', 'U1', 85, 'OpenVMS and Tru64');
  lab(R4, 'p650', 'IBM pSeries 650', 'U2–9', 86, 'AIX and the service processor');
  lab(R4, 'rp3440', 'HP 9000 rp3440', 'U10–13', 87, 'HP-UX and the MP console');
  lab(R4, 'gaming', 'Gaming server', 'U14–17', 88, 'Sunshine streams to the houses', [ipP('Family VLAN link', 'swb', '1/1/44', 'access 70', '10.70.0.20', 'Moonlight clients on the family LAN')]);
  lab(R4, 'dl380', 'HP ProLiant DL380p Gen8', 'U30–31', 89, 'iLO');
  lab(R4, 'g292', 'Gigabyte G292-Z46 · older GPU server', 'U32–33', 90, 'BMC', [ipP('10GbE', 'swb', '1/1/45', 'access 33', '10.33.0.92', 'Model serving and training on the old GPUs')]);
  lab(R5, 'pm3', 'Livingston PortMaster 3', 'U16–17', 91, 'Admin', [ipD('E1', 'USR Total Control · PRI', 'crossover E1 cable', '', 'Spare PRI')]);
  lab(R5, 'tc1', 'USR Total Control · x2 era', 'U20–24', 92, 'Management card (NMC)', [ipD('PRI', 'Asterisk exchange · E1', 'E1 cable', '', 'Dial-in numbers 1 to 4'), ipD('Ethernet', 'Cisco 3640', 'direct cable', '', 'Calls to the lab ISP')]);
  lab(R5, 'tc2', 'USR Total Control · V.90 era', 'U25–29', 93, 'Management card (NMC)', [ipD('PRI', 'Asterisk exchange · E1', 'E1 cable', '', 'Dial-in numbers 5 to 8'), ipD('Ethernet', 'Cisco 3640', 'direct cable', '', 'Calls to the lab ISP')]);
  lab(R5, 'c3640', 'Cisco 3640', 'U30–31', 94, 'Modem-pool router', [ipD('Fa0/1', 'PIX 525 inside', 'direct cable', '', 'The lab ISP’s core')]);
  lab(R5, 'pix525', 'Cisco PIX 525', 'U32–33', 95, 'Firewall admin');
  lab(R5, 'pix515a', 'Cisco PIX 515E · primary', 'U34', 96, 'Failover primary', [ipD('Failover cable', 'PIX 515E · failover', 'serial', '', 'Stateful failover')]);
  lab(R5, 'pix515b', 'Cisco PIX 515E · failover', 'U35', 97, 'Failover standby');
  lab(R5, 'raq', 'Cobalt RaQ', 'U36', 98, 'The lab ISP’s home pages');
  lab(R5, 'raq4', 'Cobalt RaQ 4', 'U37', 99, 'Lab ISP mail and web');
  lab(R5, 'vg224', 'Cisco VG224', 'U38', 100, 'SIP gateway for the modems’ lines', [ipD('FXS 1 to 24', 'The telephone panel', 'RJ21', '', 'Analog lines to the modems')]);
  lab(R5, 'bbspc', 'BBS box · Pentium II', 'U40–41', 101, 'Synchronet or Mystic');
  let g6 = 1;
  const old6 = (id, name, u, ip, use) => add(R6, id, name, [ipP('Management', 'c6509', `Gi1/${++g6}`, 'access 200', `10.200.0.${ip}`, use)], { u });
  old6('cat1900', 'Cisco Catalyst 1900', 'U30', 102, 'Switch admin');
  old6('cat2900xl', 'Cisco Catalyst 2900XL', 'U31', 103, 'Switch admin');
  old6('baystack450', 'Nortel BayStack 450', 'U32', 104, 'Switch admin');
  old6('cat3550', 'Cisco Catalyst 3550-48', 'U33', 105, 'Switch admin');
  old6('cat3750', 'Cisco Catalyst 3750G-24', 'U34', 106, 'Switch admin');
  old6('isr2811', 'Cisco 2811', 'U35', 107, 'Router admin');
  old6('nexus5010', 'Cisco Nexus 5010', 'U36', 108, 'NX-OS admin');
  old6('arista', 'Arista 7050QX-32S', 'U37', 109, 'EOS admin');
  old6('procurve', 'HP ProCurve 2524', 'U38', 110, 'Switch admin');
  old6('extreme', 'Extreme Summit48', 'U39', 111, 'Switch admin');
  lab(R6, 'pdu-m', 'PDU M', 'Side', 83, 'Metering');
  lab(R6, 'pdu-n', 'PDU N', 'Side', 84, 'Metering');

  // ---------- Outside the racks ----------
  [1, 2].forEach(n => add(OUT, `ote${n}`, `OTE box ${n}`, [
    ipP('LAN', 'swb', `1/1/${4 + n}`, `access ${900 + n}`, 'OTE side; OPNsense takes the WAN address', `Internet line ${n}`, `patch panel B, port ${n}`),
    ipD('Phone port', `HT813 gateway ${n} · FXO`, 'RJ11', '', 'The real phone line into the lab exchange'),
  ], { u: 'Next to rack 1' }));
  [1, 2].forEach(n => add(OUT, `ht813-${n}`, `HT813 gateway ${n}`, [
    ipP('LAN', 'cat', `Fa0/${14 + n}`, 'access 200', `10.200.0.4${n}`, 'SIP to the Asterisk exchange', `patch panels F and D, port ${4 + n}`),
    ipD('FXO', `OTE box ${n} · phone port`, 'RJ11', '', 'Outside line'),
  ], { u: 'Next to the OTE boxes' }));
  add(OUT, 'thelio', 'Your desk · Thelio Major workstation', [
    ipP('10GbE (AQC113C)', 'swb', '1/1/37', 'access 70', '10.70.0.10', 'Your workstation on the family LAN, at 10 Gbit/s', 'Cat6A run to the desk, 10GBASE-T SFP+ module'),
    ipX('2.5GbE'),
  ], { u: 'Outside the glass' });
  add(OUT, 'desk', 'Desk · PiDPs, BBS and modems', [
    ipP('Desk switch', 'cat', 'Fa0/12', 'access 200', '', 'A 5-port switch on the desk', 'Cat6 run to the desk'),
    ipD('PiDP-11 Pi', 'Desk switch', 'VLAN 200', '10.200.0.33', 'PDP-11 front panel'),
    ipD('PiDP-10 Pi', 'Desk switch', 'VLAN 200', '10.200.0.34', 'PDP-10 front panel'),
    ipD('BBS Pi', 'Desk switch', 'VLAN 200', '10.200.0.35', 'The BBS'),
    ipD('Courier modems ×2', 'PBX extensions', 'house pairs through the MDF', '', 'One answers the BBS on 300, one dials out'),
  ], { u: 'Desk, next to the VT220' });
  add(OUT, 'aps', 'Access points ×4', range(1, 4).map(n => ipP(`Access point ${n}`, 'wifi', `port ${n}`, 'trunk 70, 71, 72; untagged 79', `10.79.0.1${n}`, 'All three SSIDs; managed on VLAN 79', `patch panel E, port ${26 + n}`)), { u: 'House' });
  // the outdoor distribution cabinets: fibre from switch B, phone pairs from the MDF, and a PoE switch for the cameras
  // near each. Each feeds the nearest house, whose switch trunks its own family VLAN with the shared ones
  const CAB = [['c1', 'Cabinet N · by the gate', 38, 73], ['c2', 'Cabinet E', 39, 74], ['c3', 'Cabinet SE', 40, 75], ['c4', 'Cabinet SW · solar fields', 41, 0]];
  CAB.forEach(([sw, name, port, fam], i) => add(OUT, `cab-${sw}`, name, [
    ipU('SFP+ 1', 'SFP+ 1', 'swb', `1/1/${port}`, `trunk 60, 71, 72, 79${fam ? ', ' + fam : ''}`, 'Uplink', 'single-mode fibre, 10G LR, through the tunnels and ducts'),
    ipD('Switch admin', 'in-band', 'VLAN 79', `10.79.0.${247 + i}`, 'Switch web'),
    ipD('Phone pairs', 'the MDF', '', '', 'LSA blocks: the pairs to the nearest house', 'the 20-pair outdoor cable'),
  ], { u: 'On the plot' }));
  [['h1', 'North house', 'c1', 73], ['h2', 'East house', 'c2', 74], ['h3', 'South-east house', 'c3', 75]].forEach(([sw, name, cab, fam], i) => add(OUT, `house-${sw}`, `${name} switch`, [
    ipU('SFP+ 1', 'SFP+ 1', cab, 'SFP+ 2', `trunk ${fam}, 60, 71, 72, 79`, 'Uplink', 'single-mode fibre from the cabinet'),
    ipD('Switch admin', 'in-band', 'VLAN 79', `10.79.0.${251 + i}`, 'Switch web'),
  ], { u: `${name}, basement` }));
  // numbered as on the 3D view's CCTV monitor: 1–26 the server room and the building, 27–50 the houses (8 each), 51 the
  // gate, 52–54 the parking, 55–56 the solar fields, 57–64 the plot's edge, each on the nearest cabinet
  const CAB_CAMS = { c1: [51, 52, 53, 57, 58], c2: [59, 60], c3: [54, 61, 62], c4: [55, 56, 63, 64] };
  const camAt = n => {
    if (n <= 26) return ['cctv', `port ${n}`, `patch panel E, port ${n}`];
    if (n <= 50) return [`h${Math.ceil((n - 26) / 8)}`, `port ${(n - 27) % 8 + 1}`];
    const sw = Object.keys(CAB_CAMS).find(k => CAB_CAMS[k].includes(n));
    return [sw, `port ${CAB_CAMS[sw].indexOf(n) + 1}`];
  };
  add(OUT, 'cams', 'Cameras ×64', range(1, 64).map(n => { const [sw, at, via] = camAt(n); return ipP(`Camera ${n}`, sw, at, 'access 60', `10.60.0.${100 + n}`, 'No internet', via); }), { u: 'The building, the houses and the plot' });
  add(OUT, 'roof', 'Roof cabinet', [
    ipU('SFP+ 1', 'Switch uplink', 'swb', '1/1/28', 'access 80', 'Single-mode fibre, 10G LR'),
    ipD('Switch admin', 'in-band', 'VLAN 80', '10.80.0.2', 'Switch web'),
    ...[['Cloud sensor (CloudWatcher)', 21], ['Sky quality meter (SQM-LE)', 22], ['All-sky and meteor cameras', 23], ['SDR receivers Pi', 24], ['Satellite station Pi and rotator', 25], ['LoRaWAN gateway', 26], ['Meshtastic gateway', 27], ['GNSS time server', 28], ['Dome controller', 29], ['Telescope mount', 30], ['Observatory imaging PC', 31], ['Drone dock', 32]]
      .map(([name, h], k) => ipP(name, 'roof', `port ${k + 1}`, 'access 80', `10.80.0.${h}`, 'Roof and sky')),
  ], { u: 'Roof' });
  add(OUT, 'shack', 'Ham shack', [
    ipU('SFP+ 1', 'Switch uplink', 'swb', '1/1/29', 'access 80', 'Cat6 and a 10GBASE-T SFP+ module'),
    ipD('Switch admin', 'in-band', 'VLAN 80', '10.80.0.3', 'Switch web'),
    ...[['Weather station (WeatherLink Live)', 41], ['Seismograph (Raspberry Shake RS4D)', 42], ['HF SDR (ANAN-G2)', 43], ['VHF/UHF radio (IC-9700)', 44], ['Shack PC', 45]]
      .map(([name, h], k) => ipP(name, 'shack', `port ${k + 1}`, 'access 80', `10.80.0.${h}`, 'Shack')),
  ], { u: 'House' });

  return aiFilter(M).map(m => Object.assign({}, m, { ports: aiFilter(m.ports) }));
}

const IPAM_VLANS = () => [
  ['10', 'Services LAN', '10.10.10.0/24', 'OPNsense', 'B', 'HAProxy, the Talos nodes and their LoadBalancer addresses, Ceph host updates'],
  ['11–19', 'VM networks', '10.11.0.0/24 to 10.19.0.0/24', 'OPNsense', 'B', 'Proxmox guests'],
  ['20', 'Ceph public', '10.20.0.0/24', 'none', 'A', 'Proxmox and test nodes (RBD), Ceph monitors and OSDs, Talos workers'],
  ['21', 'Ceph cluster', '10.21.0.0/24', 'none', 'A', 'Ceph OSD replication only'],
  ['22', 'Bulk storage', '10.22.0.0/24', 'none', 'A', `Bulk storage head, Proxmox and test nodes (PBS), Talos workers, ${ai('GPU servers and media node', 'media node')} (NFS)`],
  ['30', 'Out-of-band', '10.30.0.0/24', 'OPNsense, admin only', 'Mgmt 1 and 2', 'iDRAC and BMCs, switch admin, PDUs, UPS cards, OPNsense admin'],
  ['31', 'Proxmox management', '10.31.0.0/24', 'OPNsense, admin only', 'B, Mgmt 1', 'Proxmox API and web, PDM'],
  ['33', 'Security', '10.33.0.0/24', 'OPNsense', 'B', 'Security Onion manager and heavy node; agents reach only Fleet and ingest'],
  ['40', 'Corosync link 0', '10.40.0.0/24', 'none', 'Mgmt 1', 'Proxmox nodes'],
  ['41', 'Corosync link 1', '10.41.0.0/24', 'none', 'B', 'Proxmox nodes'],
  ['50', 'Migration', '10.50.0.0/24', 'none', 'A', 'Proxmox nodes'],
  ['60', 'CCTV', '10.60.0.0/24', 'OPNsense, no internet', 'CCTV PoE, B', 'Cameras, NVR'],
  ['70', 'Family (SSID Home), the building', '10.70.0.0/23', 'OPNsense', 'Wi-Fi PoE, B', 'Phones, laptops, TVs'],
  ['73', 'Family (SSID Home), north house', '10.73.0.0/24', 'OPNsense, same rules as 70', 'Cabinet N, north house switch', 'That house’s phones, laptops, TVs'],
  ['74', 'Family (SSID Home), east house', '10.74.0.0/24', 'OPNsense, same rules as 70', 'Cabinet E, east house switch', 'That house’s phones, laptops, TVs'],
  ['75', 'Family (SSID Home), south-east house', '10.75.0.0/24', 'OPNsense, same rules as 70', 'Cabinet SE, south-east house switch', 'That house’s phones, laptops, TVs'],
  ['71', 'Guest (SSID Home-Guest)', '10.71.0.0/24', 'OPNsense, internet only', 'Wi-Fi PoE, B', 'Visitors'],
  ['72', 'IoT (SSID Home-IoT)', '10.72.0.0/24', 'OPNsense, no internet', 'Wi-Fi PoE, B', 'Plugs, sensors, appliances'],
  ['79', 'AP management', '10.79.0.0/24', 'OPNsense, admin only', 'Wi-Fi PoE, B', 'Access points, Wi-Fi switch, controller VM'],
  ['80', 'Roof and sky', '10.80.0.0/24', 'OPNsense, chosen flows', 'B, roof, shack', 'Weather, seismograph, radios, observatory, drone dock, mesh and LoRaWAN gateways'],
  ['110', 'Test services', '10.110.0.0/24', 'OPNsense, no route to 10–19', 'B', 'Test Talos nodes, the Arm worker, their LoadBalancer addresses'],
  ['131', 'Test Proxmox management', '10.131.0.0/24', 'OPNsense, admin only', 'B, Mgmt 1', 'Test Proxmox API and web, PDM'],
  ['140', 'Test corosync link 0', '10.140.0.0/24', 'none', 'Mgmt 2', 'Test nodes'],
  ['141', 'Test corosync link 1', '10.141.0.0/24', 'none', 'B', 'Test nodes'],
  ['150', 'Test migration', '10.150.0.0/24', 'none', 'A', 'Test nodes'],
  ['200', 'Retro lab', '10.200.0.0/24', 'OPNsense, no internet', 'B, Catalyst, Huawei', 'Rack 3 gear: routers, Sun, PBX, exchange, consoles. Racks 4 to 6 management'],
  ['201', 'Lab ISP', '10.201.0.0/29', 'OPNsense, filtered internet', 'B, Catalyst', 'Cisco 7206 and AS5300 uplinks, speed-test server'],
  ['202', 'Lab compute', '10.202.0.0/24', 'OPNsense, mirrors and CI only', 'B, lab 10G', 'RISC-V and Arm lab clusters (k0s)'],
  ['203, 204', 'Subscriber LANs', '192.168.1.0/24, 192.168.2.0/24', 'the subscriber’s NanoPi', 'Catalyst only', 'Behind the two lab subscriber routers'],
  ['901, 902', 'WAN line 1, line 2', 'from OTE', 'OTE', 'B', 'OTE boxes and both OPNsense nodes'],
  ['4000', 'Hetzner vSwitch', '10.250.0.0/24', 'none', 'Hetzner', 'The three Hetzner servers; MTU 1400'],
];

const IPAM_SHARED = () => [
  ['Every routed VLAN', '10.<VLAN>.0.1', 'OPNsense CARP gateway; .2 and .3 are node 1 and node 2'],
  ['VLAN 10', '10.10.10.31–33', 'Domain controllers dc1, dc2 (VMs) and dc3 (on the R330)'],
  ['VLAN 10', '10.10.10.40 · 10.10.10.44', 'HAProxy shared addresses, reached through WireGuard tunnel 1 · tunnel 2 (keepalived)'],
  ['VLAN 10', '10.10.10.50', 'Talos API, the control planes\u2019 shared address'],
  ['VLAN 10', '10.10.10.51–53', 'Talos control-plane VMs cp-1 to cp-3'],
  ['VLAN 10, 20, 22', '.61–.70', 'Talos worker VMs w-01 to w-10, the same number on all three VLANs'],
  ['VLAN 10', '10.10.10.200–249', 'Kubernetes LoadBalancer and Gateway addresses (Cilium)'],
  ['VLAN 11–19', '.10–.99 static, .100–.250 DHCP', 'VM networks'],
  ['VLAN 33', '10.33.0.92', 'Security Onion manager VM'],
  ['VLAN 79', '10.79.0.95', 'Wi-Fi controller VM'],
  ['VLAN 70–75', '.100–.250 by DHCP (VLAN 70 up to 10.70.1.250)', 'Phones, laptops, guests and IoT; fixed leases for TVs and printers'],
  ['VLAN 110', '10.110.0.50 · .51–.69 · .200–.249', 'Test Talos API · test Talos nodes · test LoadBalancer addresses'],
  ['VLAN 202', '10.202.0.10 · 10.202.0.20', 'k0s API of the RISC-V cluster · of the Arm lab cluster'],
  ['Point to point', '10.255.0.0/30', 'pfsync between the OPNsense nodes'],
  ['Tunnels', '10.254.1.0/30 · 10.254.2.0/30', 'WireGuard wg1 over OTE line 1 · wg2 over line 2: .1 is OPNsense, .2 the Hetzner end'],
  ['Hetzner vSwitch', '10.250.0.1 · .2 · .3', 'Hetzner HAProxy 1 · HAProxy 2 · NetBird'],
  ['Hetzner', 'public /29', 'The HAProxy shared public address'],
  ['Lab ISP', '100.64.0.0/24', 'PPPoE pool on the Cisco 7206 for the lab subscribers'],
  ['Lab ISP dial-up', '100.64.1.0/24', 'PPP pool on the Cisco AS5300 for dial-up callers'],
  AI_ON && ['GPU rails', '10.98.1.0/30 to 10.98.8.0/30', 'One per 800G rail between the two GPU servers'],
].filter(Boolean);

let ipamQuery = '';

function initIpam() {
  const host = document.getElementById('ipam');
  if (!host) return;
  const machines = ipamMachines();
  // Switch side: every cable that ends on a switch port, plus the switch's own uplinks.
  const bySw = {};
  machines.forEach(m => m.ports.forEach(p => {
    if (p.sw) (bySw[p.sw] = bySw[p.sw] || []).push({ m, p });
    const own = p.own && { roof: 'roof', shack: 'shack', 'mgmt-sw': 'mgmt', 'wifi-sw': 'wifi', 'cctv-sw': 'cctv', 'cab-c1': 'c1', 'cab-c2': 'c2', 'cab-c3': 'c3', 'cab-c4': 'c4', 'house-h1': 'h1', 'house-h2': 'h2', 'house-h3': 'h3', labsw: 'lab', c3560: 'cat' }[m.id];
    if (own) (bySw[own] = bySw[own] || []).push({ m: { name: IP_SW[p.sw].name, host: '' }, p: { p: p.at, at: p.own, vlan: p.vlan, via: p.via } });
  }));
  const portKey = at => at.replace(/\d+/g, d => d.padStart(3, '0'));
  const used = sw => IP_SW[sw].kinds.map(([re, label, total]) => {
    const n = (bySw[sw] || []).filter(({ p }) => re.test(p.at)).length;
    return n ? `${n} of ${total} ${label}` : null;
  }).filter(Boolean).join(', ');
  const ipCell = ip => ip.map(esc).join('<br>');
  const to = p => p.spare ? '<span class="mute">spare</span>' : (p.sw ? `<b>${esc(IP_SW[p.sw].name.split(' · ')[0])}</b> · ${esc(p.at)}` : esc(p.to || '')) + (p.via ? `<div class="mute">through ${esc(p.via)}</div>` : '');
  const groups = ['Rack 1', 'Rack 2', 'Rack 3', 'Rack 4', 'Rack 5', 'Rack 6', 'Outside the racks'];
  const vlans = IPAM_VLANS();

  host.innerHTML = `
    <p class="note">Every VLAN, the IP address of every machine and which switch port each cable lands on. The subnets and numbers are a suggested plan, consistent across the site: one host number names one machine on every VLAN (Proxmox node 3 is .13 everywhere, Ceph host 2 is .22, test node 5 is .115). The numbers match the build guide.</p>
    <div class="ipamtools">
      <input type="search" id="ipam-q" placeholder="Find a machine, IP, VLAN or port" aria-label="Find a machine, IP address, VLAN or port" value="${esc(ipamQuery)}">
      <span class="ipamjump" role="group" aria-label="Jump to">${[['ipam-vlans', 'VLANs'], ['ipam-machines', 'Machines'], ['ipam-switches', 'Switch ports'], ['ipam-shared', 'Shared addresses']].map(([id, t]) => `<button type="button" data-jump="${id}">${t}</button>`).join('')}</span>
      <span class="mute" id="ipam-count"></span>
    </div>

    <h2 id="ipam-vlans">VLANs</h2>
    <div class="scroll"><table class="stack ipam-f">
      <thead><tr><th>VLAN</th><th>Name</th><th>Subnet</th><th>Gateway</th><th>Switches</th><th>What is on it</th></tr></thead>
      <tbody>${vlans.map(r => `<tr>${r.map((c, k) => `<td data-l="${['VLAN', 'Name', 'Subnet', 'Gateway', 'Switches', 'On it'][k]}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>

    <h2 id="ipam-machines">Machines</h2>
    <p class="note">Each machine’s ports, top of the rack first. Trunks carry several VLANs; the addresses listed are the machine’s own on that port.</p>
    ${groups.map(g => `<h3 class="sub">${esc(g)}</h3>` + machines.filter(m => m.where === g).map(m => `
      <div class="ipcard ipam-f" data-text="${esc([m.name, m.host, m.id].join(' '))}">
        <div class="iphead"><b>${esc(m.name)}</b><span class="mute">${esc([g === 'Outside the racks' ? m.u : `${g} ${m.u}`, m.host ? 'host ' + m.host : ''].filter(Boolean).join(' · '))}</span></div>
        <div class="scroll"><table class="stack iptable">
          <thead><tr><th>Port</th><th>Goes to</th><th>VLAN</th><th>IP address</th><th>Use</th></tr></thead>
          <tbody>${m.ports.map(p => `<tr${p.spare ? ' class="spare"' : ''}><td data-l="Port">${esc(p.p)}</td><td data-l="Goes to">${to(p)}</td><td data-l="VLAN">${esc(p.vlan || '')}</td><td data-l="IP">${ipCell(p.ip || [])}</td><td data-l="Use">${esc(p.use || '')}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('')).join('')}

    <h2 id="ipam-switches">Switch ports</h2>
    <p class="note">The same cables seen from each switch, port by port. Use it to label the switch end of every cable.</p>
    ${Object.keys(IP_SW).filter(sw => bySw[sw]).map(sw => `
      <div class="ipcard">
        <div class="iphead"><b>${esc(IP_SW[sw].name)}</b><span class="mute">${esc(IP_SW[sw].model)} · ${esc(IP_SW[sw].where)} · ${esc(used(sw))} used</span></div>
        <div class="scroll"><table class="stack iptable">
          <thead><tr><th>Port</th><th>Machine and port</th><th>VLAN</th><th>Through</th></tr></thead>
          <tbody>${bySw[sw].slice().sort((x, y) => portKey(x.p.at).localeCompare(portKey(y.p.at))).map(({ m, p }) => `<tr class="ipam-f" data-text="${esc(m.name + ' ' + (m.host || ''))}"><td data-l="Port">${esc(p.at)}</td><td data-l="Machine">${esc(m.name)} · ${esc(p.p)}</td><td data-l="VLAN">${esc(p.vlan || '')}</td><td data-l="Through">${esc(p.via || '')}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('')}

    <h2 id="ipam-shared">Shared and virtual addresses</h2>
    <div class="scroll"><table class="stack ipam-f">
      <thead><tr><th>Where</th><th>Address</th><th>What</th></tr></thead>
      <tbody>${IPAM_SHARED().map(r => `<tr>${r.map((c, k) => `<td data-l="${['Where', 'Address', 'What'][k]}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;

  host.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => {
    const el = document.getElementById(b.dataset.jump);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const q = document.getElementById('ipam-q');
  const filter = () => {
    ipamQuery = q.value;
    const s = q.value.trim().toLowerCase();
    let hits = 0;
    host.querySelectorAll('.ipcard.ipam-f, tr.ipam-f, table.ipam-f tbody tr').forEach(el => {
      const ok = !s || (el.textContent + ' ' + (el.dataset.text || '')).toLowerCase().includes(s);
      el.hidden = !ok;
      if (ok && s && el.matches('.ipcard')) hits++;
    });
    // Hide switch cards whose rows are all filtered out.
    host.querySelectorAll('#ipam-switches ~ .ipcard').forEach(c => { if (!c.classList.contains('ipam-f')) c.hidden = !!s && !c.querySelector('tbody tr:not([hidden])'); });
    // Hide a location heading when none of its machines match.
    host.querySelectorAll('#ipam-machines ~ h3.sub').forEach(h => {
      let n = h.nextElementSibling, any = false;
      while (n && !n.matches('h2, h3')) { if (n.matches('.ipcard') && !n.hidden) any = true; n = n.nextElementSibling; }
      h.hidden = !!s && !any;
    });
    document.getElementById('ipam-count').textContent = s ? `${hits} machine${hits === 1 ? '' : 's'} match` : '';
  };
  q.addEventListener('input', filter);
  if (ipamQuery) filter();
}

VIEW_INITS.push(initIpam);
