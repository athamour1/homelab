// Hardware sheets for the rack page: what each box is, keyed by its BoM chassis line (device.bom).
// Model facts plus this plan's configuration. The parts list and prices come from the BoM itself (rack.js).

const HW = {
  C1: [
    ['Model', 'Dell EMC PowerEdge R7515, 2U, one socket (AMD EPYC 7002 or 7003)'],
    ['Processor', 'AMD EPYC 7713: 64 cores and 128 threads, 2.0 GHz, up to 3.675 GHz, 256 MB L3 cache, 225 W'],
    ['Memory', '16 DDR4-3200 slots on 8 channels. 8 × 64 GB RDIMM = 512 GB, one per channel, so it runs at the full 3200 MT/s. 8 slots free to double it later'],
    ['Storage', '2 × 480 GB SATA SSD, mirrored, boot only. VM disks live on Ceph'],
    ['Network', '4 × 10GbE SFP+ on two Intel X710-DA2 cards in PCIe 4.0 slots, plus onboard 1GbE for corosync link 0'],
    ['Management', 'iDRAC9 Enterprise: HTML5 console, virtual media, Redfish'],
    ['Power', 'Two hot-plug power supplies, one on each PDU'],
    ['Against the R730', 'One 64-core CPU instead of two 14-core Xeons: more cores, 8 memory channels instead of 4 per CPU, PCIe 4.0'],
  ],
  T1: [
    ['Model', 'Dell PowerEdge R730, 13th generation, 2U, 8 × 2.5" bays'],
    ['Processors', '2 × Intel Xeon E5-2680 v4 (assumed when buying): 14 cores and 28 threads each, 2.4 GHz, 3.3 GHz turbo, 120 W. 28 cores and 56 threads per node'],
    ['Memory', '24 DDR4 slots on 8 channels. 8 × 32 GB LRDIMM = 256 GB, one per channel; 16 slots free'],
    ['Storage', '2 × 480 GB SATA SSD, mirrored, boot only. Test VM disks live in their own Ceph pools'],
    ['Network', '4 × 10GbE SFP+ on two Intel X710-DA2 cards, plus the onboard network daughter card for corosync'],
    ['Management', 'iDRAC8 Enterprise'],
    ['Power', 'Two hot-plug power supplies'],
    ['CPU type for VMs', 'A VM that should move between this Intel cluster and the AMD production cluster needs the x86-64-v3 CPU type instead of host'],
  ],
  S1: [
    ['Model', 'Dell PowerEdge R730xd, 2U, 24 × 2.5" front bays'],
    ['Processors', '2 × Intel Xeon E5-2620 v4 (assumed when buying): 8 cores and 16 threads each, 2.1 GHz, 3.0 GHz turbo, 85 W'],
    ['Memory', '64 GB: 8 × 8 GB RDIMM, 16 of 24 slots free. Ceph’s default memory target is 4 GiB per OSD, so 16 OSDs use about 64 GiB on their own; 128 GB leaves room for the mon and mgr'],
    ['Storage', '16 × 1.92 TB enterprise SAS SSD, 30.7 TB raw per host, through an HBA330 Mini in IT mode (no RAID). 8 bays free'],
    ['Network', '4 × 10GbE SFP+ on two Intel X710-DA2 cards: Ceph public, Ceph cluster, updates, one spare'],
    ['Management', 'iDRAC8'],
    ['Power', 'Two hot-plug power supplies, one on each PDU'],
  ],
  M1: [
    ['Model', 'Dell PowerEdge R330, 1U, one socket'],
    ['Processor', 'Intel Xeon E3-1200 v5 or v6 class, 4 cores'],
    ['Memory', '32 GB DDR4 ECC UDIMM (4 slots, up to 64 GB)'],
    ['Storage', '2 × 480 GB SSD, mirrored'],
    ['Network', '2 × 1GbE onboard, to the management switch'],
    ['Management', 'iDRAC8'],
    ['Runs', 'Proxmox Datacenter Manager and the management tasks'],
  ],
  M2: [
    ['Model', 'MikroTik CRS326-24G-2S+RM, 1U'],
    ['Ports', '24 × 1GbE RJ45, 2 × 10G SFP+'],
    ['Software', 'RouterOS or SwOS, chosen at boot'],
    ['Carries', 'iDRAC, PDU and UPS network cards, OPNsense admin, corosync link 0'],
  ],
  N1: [
    ['Model', 'Dell Networking S4048-ON, 1U, open networking switch (ONIE)'],
    ['Ports', '48 × 10GbE SFP+ and 6 × 40GbE QSFP+; each QSFP+ can split into 4 × 10GbE'],
    ['Capacity', '1.44 Tbps switching, non-blocking'],
    ['Software', 'Dell OS9 or OS10, or another ONIE system such as SONiC. Check which licence comes with a used unit'],
    ['Pairing', 'VLT with the other S4048, so servers can bond across both switches'],
    ['Power', 'Two hot-swap power supplies and hot-swap fans; order the airflow direction that matches the mounting'],
  ],
  E1: [
    ['Model', 'Deciso DEC4280 (DEC4200 series), 1U, made by the company behind OPNsense'],
    ['Processor and memory', '16 cores, 64 GB'],
    ['Front ports', '4 × SFP28 (25G), 4 × SFP+ (10G), 4 × RJ45, USB and console'],
    ['Throughput', 'Rated 60 Gbps firewall throughput'],
    ['Power', 'Two power supplies'],
    ['Role', 'HA pair with CARP and pfsync. Routes every VLAN, NATs both OTE lines, ends the WireGuard tunnels to Hetzner'],
  ],
  E3: [
    ['Hardware', 'Any 1U server with 16 GB RAM and 2 × 10GbE; the photo shows a Supermicro 1U'],
    ['Software', 'HAProxy and keepalived on bare metal, no VMs'],
    ['WAF', 'Ends TLS for published web names and checks each request with CrowdSec AppSec (OWASP Core Rule Set and virtual patches) through the CrowdSec SPOA bouncer, then re-encrypts to the Gateway. Detection only at first'],
    ['Pair', 'Shares a virtual IP with the other HAProxy host'],
  ],
  W1: [
    ['Type', 'PoE+ switch (802.3at, up to 30 W a port), 8–16 ports, SFP+ uplink to switch B'],
    ['PoE budget', 'Wi-Fi 7 access points can draw 25–30 W each: about 120 W for four'],
    ['VLANs', '70 family, 71 guest, 72 IoT, 79 AP management'],
  ],
  V1: [
    ['Type', 'PoE+ switch, 16 ports, SFP+ uplink to switch B'],
    ['VLANs', '60 only: the cameras and the NVR, no internet'],
  ],
  V3: [
    ['Hardware', '2U server with 4 × 8 TB HDD: 32 TB raw, about 24 TB usable'],
    ['Software', 'Frigate or similar'],
    ['Retention', '8 cameras at about 4 Mbit/s fill about 10 TB in 30 days, so roughly 70 days'],
    ['Storage', 'Kept off Ceph on purpose'],
  ],
  G1: [
    ['Model', 'NVIDIA HGX B300 8-GPU server, 8U, air-cooled (Supermicro AS-8126GS-NB3RT class)'],
    ['GPUs', '8 × B300 SXM with 288 GB HBM3e each: 2.3 TB of GPU memory, NVLink 5 through NVSwitch'],
    ['Processors and memory', '2 × AMD EPYC 9005, 3 TB DDR5'],
    ['Storage', '8 × 7.68 TB E1.S NVMe, about 61 TB for the model cache'],
    ['Network', '8 × ConnectX-8 SuperNIC with 800G OSFP ports'],
    ['Power', '6 × 6.6 kW power supplies (3+3), on the three-phase PDUs E and F. Up to about 14.5 kW per server'],
    ['Size and weight', '950 mm deep, 119 kg: rack it with a server lift'],
  ],
  G2: [
    ['Hardware', '2U, AMD EPYC 4005 class, 128 GB DDR5, 2 × NVMe, 2 × 10GbE'],
    ['GPUs', '2 × NVIDIA RTX PRO 4000 Blackwell SFF: 24 GB each, 70 W, powered by the slot, NVENC with AV1 and HEVC'],
    ['Role', 'Bare-metal Talos worker for Jellyfin, Tdarr and Immich machine learning'],
  ],
  B1: [
    ['Model', 'R730xd LFF class, 2U, 12 × 3.5" front bays'],
    ['Memory', '256 GB, mostly for the ZFS cache'],
    ['Storage', '12 × 20 TB here plus 60 in the JBOD: 72 drives, seven RAIDZ2 groups of ten and two spares, about 1.12 PB after parity'],
    ['Connections', 'External SAS HBA to the JBOD, 2 × 10GbE'],
    ['Software', 'Proxmox Backup Server on ZFS, plus the NFS media share'],
  ],
  B3: [
    ['Model', '60-bay 4U SAS JBOD, WD Data60 or Supermicro class'],
    ['Drives', '60 × 20 TB here: 1.2 PB raw in this box alone'],
    ['Features', 'Dual SAS expanders, staggered spin-up'],
    ['Connection', 'SAS to the bulk storage head; it has no computer of its own'],
  ],
  Y1: [
    ['Hardware', '2U, one AMD EPYC with 64 cores, 512 GB DDR5'],
    ['Storage', '2 × boot SSD, 8 × 7.68 TB NVMe: about 30 TB usable in RAID 10'],
    ['Network', '2 × 100G ConnectX-6 Dx for the two 40G mirror feeds, 2 × 25G for data'],
    ['Software', 'Security Onion: Suricata, Zeek, Strelka, packet capture, Elasticsearch'],
  ],
  T5: 'M2',
  P1: [
    ['Model', 'Eaton 9PX, 6 kVA class, 3U rack or tower'],
    ['Type', 'Online double conversion: the load always runs from the inverter'],
    ['Battery', 'Internal; it bridges the hybrid inverter’s switchover, not long outages'],
    ['Management', 'Network card on the management switch, for NUT shutdowns'],
    ['Feeds', 'UPS A on L1, UPS B on L2. Each carries the 4.8 kW peak alone'],
  ],
  P2: [
    ['Type', 'Metered rack PDU, 32 A single phase, about 7.4 kW at 230 V'],
    ['Outlets', 'C13 and C19'],
    ['Feed', 'PDU A on UPS A, PDU B on UPS B; one carries the whole rack if the other fails'],
  ],
  K2: [
    ['Type', 'Metered rack PDU, 32 A single phase'],
    ['Feed', 'Phase L3, no UPS'],
  ],
  K4: [
    ['Type', 'Metered rack PDU, three-phase 63 A 400 V'],
    ['Feed', 'Straight from the grid, one circuit each. Either one can carry both GPU servers, about 42 A per phase'],
    ['Outlets', 'Must match the 6.6 kW power supply inlets: ask the server vendor'],
  ],
  Q2: [
    ['Type', 'Metered rack PDU, 16 A, two of them'],
    ['Feed', 'PDU G behind UPS C, PDU H behind UPS D'],
  ],
  N3: [
    ['Type', 'Cat6 patch panel, 48 × RJ45, 1U'],
    ['Back', 'Punch-down terminals for the solid-core runs'],
    ['Tip', 'Label both ends of every run with the same number'],
  ],
  Q3: [
    ['Model', 'Panasonic KX-NCP500 IP-PBX, 2U, used'],
    ['Lines', 'SLC16: 16 analog extensions to the house; check pulse dialling for rotary phones'],
    ['Trunk', 'PRI30: E1/PRI to the Asterisk exchange; LCOT4: four analog lines'],
    ['Extras', 'DHLC4 for digital or analog sets, door phone through the OPB3 slot, web programming on the LAN port'],
  ],
  Q38: [
    ['Model', 'Eaton 9PX 3000, online double conversion, 3 kVA / 3 kW, 2U'],
    ['Feed', 'Each on its own 16 A circuit from the house board; UPS C feeds PDU G, UPS D feeds PDU H'],
    ['Load', 'Rack 3 draws about 1.8 kW with everything on: either UPS carries it alone'],
    ['Runtime', 'Minutes on the internal batteries: long enough for short cuts and a clean shutdown'],
  ],
  Q4: [
    ['Model', 'Huawei SmartAX MA5616, 2U'],
    ['Board', '32-port VDSL2 with built-in splitters: phone and VDSL2 on one pair'],
    ['Uplink', 'Gigabit Ethernet to the 7206 BRAS'],
  ],
  Q7: [
    ['Model', 'Cisco 7206VXR with NPE-G2'],
    ['Ports', 'Three Gigabit Ethernet ports on the NPE-G2, six port adapter slots'],
    ['Role', 'The lab ISP’s BRAS: PPPoE server for the VDSL modems'],
    ['Note', 'Loud'],
  ],
  Q8: [
    ['Model', 'Cisco 3725 multiservice access router, 2U'],
    ['Ports', '2 × Fast Ethernet, 3 WIC/HWIC slots, 2 network module slots'],
    ['Cards', 'FXS/FXO voice cards and serial WICs'],
    ['Role', 'Routing and WAN labs, analog voice gateway experiments'],
  ],
  Q9: [
    ['Model', 'Cisco 2511 access server'],
    ['Ports', '16 asynchronous lines on two octal cables, 2 synchronous serial, 1 Ethernet'],
    ['Role', 'Serial consoles for every router, the Sun, the DSLAM and the AS5300'],
  ],
  Q10: [
    ['Model', 'Cisco Catalyst 3560-24PS'],
    ['Ports', '24 × 10/100 PoE, 2 × SFP Gigabit uplinks'],
    ['Features', 'Layer 3 switching, 370 W PoE budget'],
    ['Uplink', 'To switch B with VLAN 200, 201 and 202'],
  ],
  Q11: [
    ['Model', 'Juniper SRX240 services gateway'],
    ['Ports', '16 × Gigabit Ethernet, 4 mini-PIM slots'],
    ['Role', 'Junos next to IOS for the routing labs'],
  ],
  Q12: [
    ['Hardware', '1U server with a dual E1 card and an analog card'],
    ['Trunks', 'E1 span 1: PRI to the PBX. E1 span 2: PRI to the AS5300, the lab ISP\u2019s dial-up number'],
    ['Software', 'Asterisk'],
    ['Role', 'Plays the phone company: numbers, dial tone towards the PBX, speaking clock, echo test'],
  ],
  Q16: [
    ['Model', 'MikroTik CRS312-4C+8XG-RM, 1U'],
    ['Ports', '8 × 10GBASE-T and 4 combo ports (SFP+ or 10GBASE-T)'],
    ['Software', 'RouterOS'],
    ['Carries', 'VLAN 202: the four MS-R1s on 10GBASE-T, the four RISC-V boards on SFP+ DAC'],
  ],
  Q17: [
    ['Model', 'Sun Fire V240, 2U'],
    ['Processors', 'Up to 2 × UltraSPARC IIIi'],
    ['Ports', '4 × Gigabit Ethernet, 4 SCSI disk bays'],
    ['Management', 'ALOM console on the Cisco 2511'],
    ['Software', 'Solaris 10 or OpenBSD. Loud: power it on when you play'],
  ],
  Q18: [
    ['Hardware', 'Pentium III in a 4U rack case, ISA slots, Sound Blaster, internal 56K ISA modem'],
    ['Software', 'DOS and Windows 98'],
    ['Role', 'Dials the BBS or the lab ISP with its internal modem, from a PBX extension'],
  ],
  Q19: [
    ['Kits', 'PiDP-11 and PiDP-10 replica front panels, each driven by a Raspberry Pi'],
    ['Software', 'SIMH emulating the PDP-11 and PDP-10'],
    ['Where', 'On the desk next to the VT220, out of the rack'],
  ],
  Q25: [
    ['Model', 'Cisco AS5300 universal access server, 2U'],
    ['Cards', 'Quad E1/PRI card; a MICA carrier card with 60 modems'],
    ['Line', 'One E1 PRI from the Asterisk exchange: 30 calls at once'],
    ['Network', '10/100 Ethernet to the Catalyst on VLAN 201; console on the Cisco 2511'],
    ['Why the E1', '56K (V.90) needs a digital line at the ISP end. Two analog modems back to back stop at 33.6K'],
  ],
  Q20: [
    ['Type', '1U rack console: LCD, keyboard and an 8-port KVM'],
    ['Connected', 'The Sun, the retro PC and the exchange'],
  ],
  Q23: [
    ['Type', '19" LSA-Plus main distribution frame panel'],
    ['Role', 'Every house phone pair lands here and gets cross-connected with jumper wire'],
  ],
  Q26: [
    ['Model', 'ASRock Rack 1U10E-ALTRA/1L2T, 1U'],
    ['Processor', 'Ampere Altra Max M128-30: 128 Arm Neoverse N1 cores at 3.0 GHz'],
    ['Memory', '8 × 32 GB DDR4-3200 ECC RDIMM, one per channel: 256 GB'],
    ['Storage', '10 NVMe bays; 2 × 1.92 TB U.2 used: Talos system disk and build scratch'],
    ['Network', '2 × 10GBASE-T to switch B through patch panels D and F'],
    ['Management', 'BMC'],
  ],
  Q29: [
    ['Board', '4 × Milk-V Jupiter 2 on a vented 2U shelf'],
    ['Processor', 'SpacemiT K3: 8 RVA23 RISC-V cores per board'],
    ['Memory and storage', '32 GB each, 1 TB NVMe each'],
    ['Network', '10G SFP+ (DAC to the lab switch) and 1 GbE per board'],
    ['Software', 'Ubuntu 26.04 and k0s: the RISC-V lab cluster'],
  ],
  Q14: [
    ['Units', '2 × Minisforum MS-R1 side by side in a dual 2U mount'],
    ['Processor', 'CIX P1: 12 Arm cores (8 × Cortex-A720, 4 × Cortex-A520)'],
    ['Memory', '64 GB LPDDR5 with ECC each'],
    ['Storage', '2 TB M.2 NVMe each'],
    ['Network', '2 × 10GbE each'],
    ['Size', '196 × 189 × 48 mm each; the power bricks sit on the mount’s rear bracket'],
  ],
  Q36: [
    ['Modems', '2 × DrayTek Vigor 167 VDSL2 in bridge mode'],
    ['Routers', '3 × NanoPi R76S: RK3576, 4 GB, 2 × 2.5GbE, OpenWrt'],
    ['Roles', 'Two routers dial PPPoE through the modems to the 7206; the third is the lab ISP’s speed-test server'],
  ],
};

// Where the BoM's per-unit split is wrong, the real count per device.
const PART_FIX = {
  jbod: { B2: 60 }, bulk: { B2: 12 },             // 72 drives: 60 in the JBOD, 12 in the head
  l3b: { Q30: 4 }, arm1: { Q30: 0 },               // the 10GBASE-T modules sit in switch B
  riscv: { Q31: 1 }, subs: { Q31: 1 },             // one vented shelf each
};
