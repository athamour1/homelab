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

RACKS.r4 = {
  label: 'Rack 4 · compute and storage: old iron, GPUs, blades', devices: DEVICES4,
  facts: used => [
    ['Space', `${used} of ${RACK_U} U used. U19, U34 and U40 to U41 are free.`],
    ['The chassis', 'A Dell PowerEdge M1000e with 16 M640 blades: 32 Xeon Gold 6244 sockets and 32 TB of RAM. The quote, not bought. It sits at U20 to U29, 10U, at the height the Room page draws it.'],
    ['Network', 'Fabric A: two 1GbE switch modules with 10G uplinks to switch A in rack 1. Fabrics B and C: four 16G Fibre Channel modules to the Brocade 6505 and on to the NetApp. The quote also lists InfiniBand mezzanine cards with no InfiniBand module to talk to: ask the seller.'],
    ['Depth', 'The chassis is 750 mm deep and the cabinet 1200 mm, so the power cords and the Fibre Channel cables fit behind it.'],
    ['Power', 'Six 2.7 kW supplies on PDUs I and J, three-phase 32 A from the main board on their own circuit. About 5 to 7 kW with the blades busy, up to 16 kW if everything runs flat out. No UPS: it shuts down on battery.'],
    ['Heat', 'The chassis blows front to back like the servers in racks 1 to 3. Fully loaded it is the biggest single heat source in the building: the Room page does not include it yet.'],
    ['Timeline', 'Rack 4 is compute and storage, oldest at the bottom: an AlphaServer (1999), a pSeries 650 (2002), an rp3440 (2004), then the gaming server and a DL380p Gen8 (2012), the M1000e (2008) above them, the older GPU server (2019) and the R7615 DPU lab (2023). The Brocade and the filer sit above the chassis.'],
    ['Gaming and old GPUs', 'The gaming server (RTX 4090) and the older GPU server (eight Tesla V100) join a Kubernetes cluster as bare-metal workers, tainted so only their own pods land on them. Games run as containers (Sunshine and Moonlight, GPU time-sliced) or as a Windows VM on VFIO through KubeVirt: one GPU does one mode at a time. The V100s go to pods as whole GPUs.'],
    ['Weight', 'About 200 kg with 16 blades and six supplies. Use a lift and the 1200 mm cabinet\u2019s casters, and check the floor.'],
  ],
};
RACKS.r5 = {
  label: 'Rack 5 · telecom 2: dial-up, ISDN, fibre', devices: DEVICES5,
  facts: used => [
    ['Space', `${used} of ${RACK_U} U used. U16 to U41 hold the dial-up shelf; the rack is full.`],
    ['The idea', 'The access networks that rack 3 does not have: a GPON OLT with passive splitters and ONTs, an ISDN exchange with real handsets, an E1 leased line between two routers, and a GPS time server. Next to rack 3\u2019s MDF in spirit: the house runs fibre alongside the telephone pairs.'],
    ['Fibre', 'The OLT\u2019s PON ports land on the fibre panel, then a passive 1:8 splitter, then the fibre to a room\u2019s ONT. Buy the PON optics with the OLT; they are matched to it. A power meter and a cleaning kit are part of the job.'],
    ['ISDN', 'The Avaya IP Office has BRI cards for the S0 buses of the ISDN phones and terminal adapters, and a PRI to the Asterisk exchange in rack 3. Nobody sells ISDN any more, so you are the network.'],
    ['Leased line', 'Two ADTRAN routers back to back on an E1, like a carrier circuit: serial, Frame Relay and X.25 labs, with the Cisco 3725s in rack 3.'],
    ['Dial-up', 'From the bottom: a Livingston PortMaster 3 and a MultiTech modem bank (1993 to 1996), then two US Robotics Total Control chassis, one with x2 cards and one with V.90 (the 56k war, 1997 and 1998), a Cisco 3640 that ends the calls, a PIX 525 and a PIX 515E failover pair, two Cobalt RaQ web servers, a Cisco VG224 with 24 analog lines from the Asterisk exchange, and a BBS PC. The modems dial in over the exchange\u2019s PRI lines, so the lab is an ISP of 1998, end to end.'],
    ['Time', 'The Meinberg LANTIME takes GPS from the roof and serves NTP and PTP to every rack. Every other box in racks 4 to 6 reads its clock from it.'],
    ['Power', 'UPS E and F (Eaton 9PX 3000, 2U each) on two 16 A circuits feed PDUs K and L; either carries the rack alone. About 2.5 kW with everything on, most of it the two Total Control chassis; power the shelf only when you play.'],
    ['Noise', 'Quiet: there are no fans louder than a switch in this rack.'],
  ],
};
RACKS.r6 = {
  label: 'Rack 6 · network timeline and SDN core', devices: DEVICES6,
  facts: used => [
    ['Space', `${used} of ${RACK_U} U used. U40 and U41 are free.`],
    ['The idea', 'The old enterprise world and the modern carrier core side by side: a Catalyst 6509 and an IBM Power S1014 (the AS/400 line today) with a Token Ring shelf, and next to them a Juniper MX80 and an Edgecore SONiC leaf.'],
    ['Timeline', 'Above the Token Ring shelf the switches run in order of age: a 3Com hub (1995), Catalyst 1900 (1996), BayStack 450 (1997), Catalyst 2900XL and ProCurve 2524 and Summit48 (1999), Catalyst 3550 (2001), 3750G (2003), a 2811 router (2006), a Nexus 5010 (2008) and an Arista 7050QX (2013). The 6509 line card manages them.'],
    ['IBM i', 'The Power S1014 runs IBM i; 5250 sessions come over Ethernet from an emulator. The licence does not come with the box.'],
    ['Old protocols', 'SNA and DLSw, IPX, AppleTalk and DECnet over IOS on the 6509 and the Cisco routers of rack 3, plus Token Ring on the shelf. The rare parts are the adapters and the MAU.'],
    ['SDN', 'The Edgecore runs SONiC and is controlled from ONOS or OpenDaylight on the M1000e blades in rack 4. The MX80 does BGP and MPLS toward the lab ISP.'],
    ['Weight', 'The 6509 is about 100 kg loaded: it goes at the bottom, above the UPS.'],
    ['Power', 'UPS G and H (Eaton 9PX 3000, 2U each) on two 16 A circuits feed PDUs M and N. About 1.5 kW with everything on, 3 kW with the 6509 fully loaded; the UPS units may not carry that: power the 6509 only when you play.'],
    ['Noise', 'The 6509, the i5 and the MX80 are loud. Put the rack where noise does not matter.'],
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
  m1000e: { img: 'm1000e', src: 'Wikimedia Commons, Tonkie (CC BY-SA 3.0)', note: 'A small photo of the M1000e front with eight blade bays shown full and the rest as drawn in the picture. It stands in for the 16-blade quote.' },
  i5: { img: 'ibm-power-s1014', src: 'The owner’s photo (from the dealer’s page)', note: 'An IBM Power S1014, 4U.' },
  fas: { img: 'netapp-fas2750', src: LIB }, brocade: { img: 'brocade-6505', src: LIB },
  olt: { img: 'datacom-dm4612-olt', src: LIB, note: 'The DM4612 8-port GPON OLT.' }, ipo: { img: 'avaya-ip-office-500-v2', src: LIB, note: 'An IP Office 500 V2 control unit with two cards.' },
  adtran: { img: 'adtran-netvanta-4660', src: LIB }, ntp: { img: 'meinberg-lantime-m1000', src: LIB }, cons2: { img: 'opengear-cm8116', src: LIB },
  s5720: { img: 'huawei-s5720-52x', src: LIB }, odf: { img: 'fibre-panel-lc-24', src: LIB, note: 'A generic 24-port LC fibre panel.' },
  c6509: { img: 'cisco-c6509', src: LIB, note: 'A Catalyst 6509, 14U: the front of the chassis with its slots and fan tray.' }, mx80: { img: 'juniper-mx80', src: LIB },
  as7326: { img: 'edgecore-as7326-56x', src: LIB }, fg100e: { img: 'fortinet-fg-100e', src: LIB },
  ontshelf: { img: 'ont-shelf-2u', src: 'drawn for this plan', note: 'A drawn front: a vented 2U shelf holding the ONTs, a terminal adapter and a fax machine.' },
  trshelf: { img: 'token-ring-shelf-2u', src: 'drawn for this plan', note: 'A drawn front: a vented 2U shelf holding the MAU, the Cisco 2504 and the adapters.' },
  ncp: { img: 'panasonic-kx-ncp500', src: 'photo supplied by the plan’s owner', note: 'Cropped to the front panel and stretched to fill 2U.' },
  ds10l: { img: 'ds10l', src: 'drawn for this plan', note: 'A drawn front: the DS10L is a 1U Alpha.' },
  p650: { img: 'p650', src: 'drawn for this plan', note: 'A drawn front.' },
  rp3440: { img: 'rp3440', src: 'drawn for this plan', note: 'A drawn front.' },
  gaming: { img: 'gaming', src: 'drawn for this plan', note: 'A drawn front: the chassis is not fixed; any 4U case with a 4090 will do.' },
  kvm4: { img: 'kvm4', src: 'drawn for this plan', note: 'A drawn front.' },
  dl380: { img: 'hpe-proliant-dl380p-gen8', src: 'NetBox device-type library (CC0)' },
  g292: { img: 'gigabyte-g292-z46', src: 'NetBox device-type library (CC0)', note: 'The G292-Z46: eight GPU slots in 2U.' },
  pm3: { img: 'pm3', src: 'drawn for this plan', note: 'A drawn front.' },
  mmodem: { img: 'mmodem', src: 'drawn for this plan', note: 'A drawn front.' },
  tc1: { img: 'usr-total-control-x2', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real chassis with its quad-modem cards, straightened with a perspective transform.' },
  tc2: { img: 'usr-total-control-v90', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real chassis, a second one.' },
  c3640: { img: 'cisco-3640', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real front.' },
  pix525: { img: 'cisco-pix-525', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real front.' },
  pix515a: { img: 'cisco-pix-515', src: 'Wikimedia Commons, "Cisco pix515e front.jpeg" (CC BY-SA 4.0)', note: 'A real PIX 515E front, straightened with a perspective transform.' },
  pix515b: { img: 'cisco-pix-515b', src: 'Wikimedia Commons, "Cisco pix515e front.jpeg" (CC BY-SA 4.0)', note: 'A real PIX 515E front, straightened with a perspective transform.' },
  raq: { img: 'cobalt-raq', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real front.' },
  raq4: { img: 'cobalt-raq4', src: 'photo supplied by the owner, cropped (from the Internet Old Farts group; the photographer is not known)', note: 'The real front.' },
  vg224: { img: 'vg224', src: 'drawn for this plan', note: 'A drawn front.' },
  lsa: { img: 'lsa', src: 'drawn for this plan', note: 'A drawn front.' },
  bbspc: { img: 'bbspc', src: 'drawn for this plan', note: 'A drawn front.' },
  hub3com: { img: 'hub3com', src: 'drawn for this plan', note: 'A drawn front.' },
  cat1900: { img: 'cat1900', src: 'drawn for this plan', note: 'A drawn front.' },
  cat2900xl: { img: 'cat2900xl', src: 'drawn for this plan', note: 'A drawn front.' },
  baystack450: { img: 'baystack450', src: 'drawn for this plan', note: 'A drawn front.' },
  cat3550: { img: 'cat3550', src: 'drawn for this plan', note: 'A drawn front.' },
  cat3750: { img: 'cat3750', src: 'drawn for this plan', note: 'A drawn front.' },
  isr2811: { img: 'isr2811', src: 'drawn for this plan', note: 'A drawn front.' },
  nexus5010: { img: 'nexus5010', src: 'drawn for this plan', note: 'A drawn front.' },
  arista: { img: 'arista-7050qx', src: 'NetBox device-type library (CC0)', note: 'The 7050QX-32S.' },
  procurve: { img: 'procurve', src: 'drawn for this plan', note: 'A drawn front.' },
  extreme: { img: 'extreme', src: 'drawn for this plan', note: 'A drawn front.' },
  ups2u: { img: 'eaton-9px-2u', src: 'NetBox device-type library (CC0)', note: 'An Eaton 9PX 3000 in 2U.' },
};
const RACK_PHOTO_OF = {
  'patch-a': 'patch', 'patch-b': 'patch', 'patch-c': 'patch', 'patch-d': 'patch', 'patch-e': 'patch', 'patch-f': 'patch', hap1: 'srv1a', hap2: 'srv1a',
  opn1: 'dec', opn2: 'dec', 'mgmt-sw': 'crs326', 'mgmt-sw2': 'crs326', r330: 'r330', l3a: 's4048', l3b: 's4048',
  'wifi-sw': 'poe', 'cctv-sw': 'poe', labsw: 'crs312', msr1a: 'msr1', msr1b: 'msr1', subs: 'subs', nvr: 'nvr', upsa: 'ups', upsb: 'ups',
  blank2: 'cable', blank3: 'cable', siem: 'siem', media: 'media', gpu1: 'b300', gpu2: 'b300', bulk: 'bulk', jbod: 'jbod', tape: 'tape',
  mdf: 'mdf', arm1: 'srv1b', console: 'kvm', as5300: 'as5300', cm3: 'cable', c3560: 'c3560', srx: 'srx', c7206: 'c7206', exch: 'srv1a',
  'patch-g': 'patch', 'patch-h': 'patch', 'patch-i': 'patch', brocade: 'brocade', fas: 'fas', dpu: 'siem', m1000e: 'm1000e', cons2: 'cons2', ntp: 'ntp', odf: 'odf', olt: 'olt',
  s5720: 's5720', 'adtran-a': 'adtran', 'adtran-b': 'adtran', ipo: 'ipo', ontshelf: 'ontshelf', upse: 'ups2u', upsf: 'ups2u', upsg: 'ups2u', upsh: 'ups2u',
  trshelf: 'trshelf', fg100e: 'fg100e', as7326: 'as7326', mx80: 'mx80', i5: 'i5', c6509: 'c6509',
  sun: 'v240', pbx: 'ncp', upsc: 'ups2u', upsd: 'ups2u', dslam: 'ma5616', c3725a: 'c3725', c3725b: 'c3725', riscv: 'riscv', retropc: 'retropc', c2511: 'c2500',
};
  RACK_PHOTO_OF['ds10l'] = 'ds10l';
  RACK_PHOTO_OF['p650'] = 'p650';
  RACK_PHOTO_OF['rp3440'] = 'rp3440';
  RACK_PHOTO_OF['gaming'] = 'gaming';
  RACK_PHOTO_OF['kvm4'] = 'kvm4';
  RACK_PHOTO_OF['dl380'] = 'dl380';
  RACK_PHOTO_OF['g292'] = 'g292';
  RACK_PHOTO_OF['pm3'] = 'pm3';
  RACK_PHOTO_OF['mmodem'] = 'mmodem';
  RACK_PHOTO_OF['tc1'] = 'tc1';
  RACK_PHOTO_OF['tc2'] = 'tc2';
  RACK_PHOTO_OF['c3640'] = 'c3640';
  RACK_PHOTO_OF['pix525'] = 'pix525';
  RACK_PHOTO_OF['pix515a'] = 'pix515a';
  RACK_PHOTO_OF['pix515b'] = 'pix515b';
  RACK_PHOTO_OF['raq'] = 'raq';
  RACK_PHOTO_OF['raq4'] = 'raq4';
  RACK_PHOTO_OF['vg224'] = 'vg224';
  RACK_PHOTO_OF['lsa'] = 'lsa';
  RACK_PHOTO_OF['bbspc'] = 'bbspc';
  RACK_PHOTO_OF['hub3com'] = 'hub3com';
  RACK_PHOTO_OF['cat1900'] = 'cat1900';
  RACK_PHOTO_OF['cat2900xl'] = 'cat2900xl';
  RACK_PHOTO_OF['baystack450'] = 'baystack450';
  RACK_PHOTO_OF['cat3550'] = 'cat3550';
  RACK_PHOTO_OF['cat3750'] = 'cat3750';
  RACK_PHOTO_OF['isr2811'] = 'isr2811';
  RACK_PHOTO_OF['nexus5010'] = 'nexus5010';
  RACK_PHOTO_OF['arista'] = 'arista';
  RACK_PHOTO_OF['procurve'] = 'procurve';
  RACK_PHOTO_OF['extreme'] = 'extreme';
['pve1', 'pve2', 'pve3', 'pve4', 'pve5'].forEach(id => { RACK_PHOTO_OF[id] = 'r7515pve'; });
['tpve1', 'tpve2', 'tpve3', 'tpve4', 'tpve5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730'; });
['ceph1', 'ceph2', 'ceph3', 'ceph4', 'ceph5'].forEach(id => { RACK_PHOTO_OF[id] = 'r730xd'; });
const rackPhoto = id => RACK_PHOTO_SET[RACK_PHOTO_OF[id]] || null;
const RACK_PHOTO_UH = 36; // px per U in photo view; the device width follows from the 19-inch aspect
let rackView = 'diagram';
const rackUH = () => (rackView === 'photo' ? RACK_PHOTO_UH : UH);
let rackCur = 'r1';
let rackSel = null;
let rackRow = false; // all six racks side by side
// Left to right as you face the rack fronts from the cold side, the same order as on the Room page.
const RACK_ORDER = ['r6', 'r5', 'r4', 'r1', 'r2', 'r3']; // the rack bay's three, then the main room's, as on the Room page
const RACK_MAIN = ['r1', 'r2', 'r3']; // the racks in the main room
// Cabinet width × depth in mm, from the BoM lines P3, K1 and Q1.
const RACK_CAB = { r1: () => [600, 1000], r2: () => [800, AI_ON ? 1200 : 1000], r3: () => [800, 1000], r4: () => [800, 1200], r5: () => [800, 1000], r6: () => [800, 1000] };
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
  return `<h2>All six racks</h2>
    <p class="note">Seen from the cold side, the way they stand in the room: the rack bay’s racks 6, 5 and 4 on the left, then racks 1, 2 and 3. Cabinets and ${rackView === 'photo' ? 'photos' : 'devices'} are drawn to scale. Click a device for its full sheet.</p>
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
      <button type="button" class="rowswitch${rackRow ? ' on' : ''}" data-row aria-pressed="${rackRow}" title="Show all six racks next to each other, as they stand in the room">Side by side</button>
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
