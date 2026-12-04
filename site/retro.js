// Retro lab page: rack 3 as a small phone company and ISP, the house phone and VDSL pairs, dial plan, toys.
const RETRO = {
  key: 'retro-v4', w: 1240, h: 720, label: 'Retro telco lab: exchange, PBX, MDF, DSLAM, BRAS, the OTE outside lines and the house phone and VDSL lines',
  zones: [{ x: 910, y: 20, w: 310, h: 680, label: 'House' }],
  nodes: [
    { id: 'exch', x: 40, y: 50, w: 260, h: 80, title: 'Asterisk exchange', sub: 'Plays the phone company: numbers, dial tone, speaking clock, echo test', color: 'retro' },
    { id: 'ote', x: 380, y: 50, w: 230, h: 80, title: 'OTE outside lines', sub: 'HT813 ×2 on the OTE routers’ phone ports', color: 'wan' },
    { id: 'bbs', x: 650, y: 50, w: 230, h: 80, title: 'BBS · on the desk', sub: 'Courier 56K on extension 300, Synchronet on a Pi', color: 'retro' },
    { id: 'as5300', x: 380, y: 170, w: 230, h: 80, title: 'Dial-up · Cisco AS5300', sub: 'The lab ISP’s modem pool: 60 modems on an E1', color: 'storage' },
    { id: 'pbx', x: 40, y: 220, w: 260, h: 90, title: 'PBX · Panasonic KX-NCP500', sub: '16 analog extensions, pulse and tone, door phone, E1 to the exchange', color: 'retro' },
    { id: 'mdf', x: 620, y: 310, w: 230, h: 90, title: 'MDF · LSA blocks', sub: 'Every house pair lands here; jumpers by hand', color: 'retro' },
    { id: 'dslam', x: 40, y: 410, w: 260, h: 90, title: 'DSLAM · Huawei MA5616', sub: '32 VDSL2 ports with built-in splitters', color: 'storage' },
    { id: 'bras', x: 40, y: 590, w: 260, h: 80, title: 'BRAS · Cisco 7206VXR', sub: 'PPPoE server: the lab ISP', color: 'storage' },
    { id: 'opn', x: 380, y: 590, w: 240, h: 80, title: 'OPNsense · rack 1', sub: 'VLAN 201: lab ISP to the internet, filtered', color: 'core' },
    { id: 'phones', x: 940, y: 70, w: 260, h: 90, title: 'Phones', sub: 'Rotary, touch-tone, fax, door phone, payphone', color: 'retro' },
    { id: 'rooms', x: 940, y: 310, w: 260, h: 90, title: 'Room jacks ×8', sub: 'Pair 1: analog line. Pair 2: phone and VDSL through a splitter', color: 'retro' },
    { id: 'modems', x: 940, y: 560, w: 260, h: 90, title: 'VDSL modems ×8', sub: 'PPPoE to the lab ISP, like a real subscriber', color: 'storage' },
    { id: 'subs', x: 620, y: 470, w: 250, h: 90, title: 'Lab subscribers ×2 · rack 3', sub: 'Two VDSL modems, a NanoPi router behind each', color: 'storage' },
  ],
  edges: [
    { a: 'exch', b: 'ote', plane: 'uplink', label: 'SIP trunk' },
    { a: 'exch', b: 'pbx', plane: 'phone', label: 'E1 / PRI' },
    { a: 'exch', b: 'as5300', plane: 'phone', label: 'E1, dial-up' },
    { a: 'mdf', b: 'bbs', plane: 'phone', label: 'extension 300' },
    { a: 'pbx', b: 'mdf', plane: 'phone', label: '16 analog lines' },
    { a: 'mdf', b: 'dslam', plane: 'vdsl', label: 'PSTN in, LINE out' },
    { a: 'dslam', b: 'bras', plane: 'uplink', label: 'GE uplink' },
    { a: 'bras', b: 'opn', plane: 'retro', label: 'VLAN 201' },
    { a: 'mdf', b: 'rooms', plane: 'phone', label: '2 pairs per room' },
    { a: 'rooms', b: 'phones', plane: 'phone', label: 'phone' },
    { a: 'rooms', b: 'modems', plane: 'vdsl', label: 'VDSL' },
    { a: 'mdf', b: 'subs', plane: 'vdsl', label: '2 lab pairs' },
  ],
};

let diagRetro = null;

function initRetro() {
  const host = document.getElementById('retro');
  const tr = list => list.map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('');
  const rooms = ['Living room', 'Kitchen', 'Office', 'Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Workshop', 'Rack room'];
  host.innerHTML = `
    <h2>Retro lab: your own phone company and ISP</h2>
    <p class="note">Rack 3 runs a small telco for the house: real analog phone lines and VDSL on copper pairs, with no VoIP between the PBX and the phones, and real outside lines through OTE. ${DRAG_NOTE}</p>
    <div id="retro-diagram"></div>
    <div class="tools"><button type="button" id="retro-reset">Reset layout</button></div>
    ${legendHTML([['Analog phone', COL.phone], ['VDSL', COL.vdsl], ['Ethernet uplink', COL.uplink], ['Lab ISP VLAN', COL.retro]])}

    <h2>How it works</h2>
    <ol class="flow">
      <li><b>The exchange.</b> Asterisk with a dual E1 card plays the public network. It gives the PBX an E1 trunk with its own made-up numbers, a speaking clock and an echo test.</li>
      <li><b>The PBX.</b> Every room gets an analog extension on pair 1 of its cable. Rotary and touch-tone phones, a fax and a door phone all work as they did in the 1990s.</li>
      <li><b>The local loop.</b> A second PBX line per room goes into the DSLAM's PSTN side. The DSLAM's built-in splitter adds VDSL2 and sends both out on pair 2, like a street cabinet does.</li>
      <li><b>In the room.</b> A splitter on the wall jack separates them: the phone on one side, a VDSL modem on the other.</li>
      <li><b>The ISP.</b> Each modem logs in over PPPoE to the Cisco 7206, the lab ISP. OPNsense gives the lab ISP filtered internet on VLAN 201.</li>
      <li><b>Dial-up.</b> The exchange sends the lab ISP’s number over its second E1 to a Cisco AS5300, so the Pentium III in the rack, a Courier on the desk or a laptop on any room line gets online at up to 56K, with the handshake. A Courier on extension 300, on the desk, answers calls into a BBS.</li>
      <li><b>The real world.</b> Each OTE router has a phone port for the line’s own number. A Grandstream HT813 plugs its FXO port into it and registers to the exchange as a SIP trunk, so every house phone gets a real outside line on 9. Two routers, two lines, two calls at once.</li>
      <li><b>When things fail.</b> If an HT813 loses power or loses the exchange, its lifeline relay connects the phone on its own FXS port straight to the OTE line, so that phone can still call 112.</li>
      <li><b>Matrix.</b> Missed calls, voicemail and door-phone rings post to a Phone room in Matrix through Hookshot, and voicemail also arrives by mail. Answering calls in Element is experimental, with matrix-sip-bridge.</li>
    </ol>

    <h2>House lines</h2>
    <p class="note">Example rooms; one Cat6 cable per room is enough, using two of its four pairs.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Room</th><th>Pair 1: analog line</th><th>Pair 2: phone + VDSL</th><th>DSLAM port</th></tr></thead>
      <tbody>${tr(rooms.map((r, i) => [r, 'Extension ' + (201 + i), 'Extension ' + (211 + i) + ' + VDSL2', 'VDSL ' + (i + 1)]))}</tbody>
    </table></div>

    <h2>Dial plan</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Dial</th><th>What answers</th></tr></thead>
      <tbody>${tr([
        ['0', 'Operator: rings the living room and the office'],
        ['101', 'Speaking clock, from the exchange'],
        ['102', 'Echo test'],
        ['103', 'Music on hold'],
        ['201–208', 'Room phones on pair 1'],
        ['211–218', 'Room phones on pair 2'],
        ['300', 'BBS modem'],
        ['301', 'Fax machine'],
        ['500', 'Door phone'],
        ['9 then a number', 'A real outside call on an OTE line, through the exchange and an HT813'],
        ['8 then a number', 'The exchange’s own made-up city numbers and voicemail'],
        ['8 4000', 'The lab ISP’s dial-up number: the AS5300 answers'],
        ['112, 100, 166, 199, 108', 'Emergency numbers go straight to an OTE line from any phone, with no 9 needed'],
        ['Incoming OTE calls', 'Ring the operator group; caller ID passes through. Voicemail goes to Matrix and mail'],
      ])}</tbody>
    </table></div>

    <h2>Rack 3 hardware</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Item</th><th>What it does here</th><th>Era</th><th>Why it is fun</th></tr></thead>
      <tbody>${tr([
        ['Panasonic KX-NCP500 PBX', 'Analog extensions, door phone, E1 trunk', '2000s', 'Programming a real PBX: hunt groups, night mode, pickup'],
        ['Huawei SmartAX MA5616', 'VDSL2 DSLAM with built-in splitters', '2010s', 'The same box that sat in street cabinets'],
        ['Cisco 7206VXR', 'PPPoE BRAS for the lab ISP', 'Early 2000s', 'A classic ISP edge router, with all the noise'],
        ['Cisco 3725 ×2', 'Serial WAN, voice ports, routing labs', '2002', 'Frame Relay, HDLC and PPP back to back, CCNA style'],
        ['Juniper SRX240', 'Junos next to IOS', '2009', 'Mixed-vendor BGP and OSPF'],
        ['Cisco 2511 access server', 'Every serial console in one place', 'Mid-1990s', 'Reverse telnet into everything'],
        ['Cisco AS5300', 'The lab ISP’s dial-up pool: 60 modems on an E1', 'Late 1990s', 'Real 56K dial-up into your own ISP, PPP and all'],
        ['Asterisk exchange', 'The public network for the PBX', 'Today, with old cards', 'You decide the numbers and the tones'],
        ['U.S. Robotics Courier 56K ×2', 'On the desk: the BBS line and a dial-out modem', 'Late 1990s', 'The handshake sound, on your own line'],
        ['Sun Fire V240', 'SPARC, Solaris 10 or OpenBSD', '2003', 'OpenBoot, LOM and real Unix iron'],
        ['Pentium III PC in a 4U case', 'DOS and Windows 98 client', '1999', 'Dial-up, IPX LAN games, ISA sound'],
        ['Minisforum MS-R1 ×4', 'The Arm lab k0s cluster, two per 2U mount', '2025', '48 Arm cores and 256 GB for Hercules, emulators and labs'],
        ['DrayTek Vigor 167 ×2 and NanoPi R76S ×3', 'Two lab subscriber lines off the DSLAM, and the ISP\u2019s speed-test server', '2020s', 'Watch a PPPoE session come up end to end'],
        ['Ampere Altra Max M128-30, 1U', 'Arm worker in the test Kubernetes cluster', '2021 chip, still sold', '128 server-class Arm cores: native arm64 builds and tests'],
        ['Milk-V Jupiter 2 ×4', 'A four-node k0s cluster on Ubuntu 26.04', '2026', 'RVA23, the baseline the big distributions now target'],
        ['PiDP-11 and PiDP-10', 'Front-panel replicas on Raspberry Pis, on the desk', '1970s design', 'Blinkenlights, toggle switches, RSX-11 and ITS'],
        ['DEC VT220', 'Terminal for the 2511', '1983', 'Green-on-black consoles'],
        ['Rack console with KVM', 'Screen for the Sun, the PC and the exchange', '2000s', 'Proper datacentre feel'],
      ])}</tbody>
    </table></div>

    <h2>Arm and RISC-V</h2>
    <ul class="flow">
      <li><b>Arm: worth it.</b> The Ampere server joins the test cluster as a real worker. Talos runs on it with its standard arm64 image, so the first job is simple: build and test every image for both arm64 and amd64, and see what breaks. The four MS-R1s above it are a separate Arm lab cluster with 256 GB; this is the server-class worker.</li>
      <li><b>RISC-V: worth it as a toy cluster.</b> Talos does not build for RISC-V, so the four boards run Ubuntu 26.04 and k0s as a third, separate Kubernetes cluster. Port your own apps, build riscv64 images, and benchmark against the Arm server and the MS-R1s. The Kubernetes page has the details.</li>
      <li><b>When to go bigger on RISC-V.</b> Server-class RISC-V (more cores, server memory and management) is only starting to ship. Rack 3 has only 1U left, so a server-class board would take the RISC-V shelf’s place.</li>
    </ul>

    <h2>More to play with</h2>
    <ul class="flow">
      <li>ISDN BRI phones on the PBX, and an ISDN line from the DSLAM's ISDN board.</li>
      <li>Fax to email through the exchange.</li>
      <li>An IBM mainframe (MVS 3.8j on Hercules) running on the Arm lab cluster, reached from the VT220.</li>
      <li>BGP between the 7206, the SRX and the Arm lab cluster, with the lab ISP as a transit provider.</li>
      <li>Speed tests from the two lab subscribers against the ISP’s own server, then turn on vectoring and line profiles on the DSLAM and watch the sync rates change.</li>
      <li>A LAN party on the Pentium III with IPX games.</li>
    </ul>

    ${checksHTML('Concept check', [
      ['changed', 'Two lab subscriber lines.', 'Two DSLAM ports go through the MDF to two VDSL modems in rack 3. A NanoPi router behind each dials PPPoE to the 7206 and NATs its own LAN, exactly like a customer at home.'],
      ['changed', 'Real outside lines through OTE.', 'Two HT813 gateways on the OTE routers’ phone ports give the exchange a way out: 9 for a call, emergency numbers direct, and incoming calls ring the house.'],
      ['changed', 'The toys moved to the desk.', 'The PiDP-11, the PiDP-10, the Courier modems and the BBS Pi sit on the desk next to the VT220, on a small switch and two house pairs. Their 3U in rack 3 went to a Cisco AS5300 and a cable manager.'],
      ['check', '56K needs a clean digital path.', 'V.90 only reaches 56K when the ISP end is digital and the call crosses just one analog line. Keep the call on E1 from the PBX through the exchange to the AS5300, with no codec change and the echo canceller off on that span. Otherwise expect 33.6K.'],
      ['check', 'Only the HT813s touch OTE.', 'The DSLAM, the MDF and the house pairs never connect to OTE wiring. The one link is each HT813’s FXO port on its router’s phone port, a line the router makes itself, not the copper from the street. Label every lab jack.'],
      ['check', 'Lock down the way out.', 'Only house extensions may dial 9. The BBS, the payphone, Matrix and any SIP account reachable from outside cannot, and international calls need a PIN. Toll fraud through a hacked phone system is expensive.'],
      ['check', 'Your OTE plan needs a phone number.', 'The router’s phone port only works if the line includes telephony. Check both lines; with one, you get one outside line.'],
      ['check', 'Line voltage.', 'Analog lines carry about 48 V DC, and the ringing signal is higher. Work on the MDF with the line unplugged at the PBX.'],
      ['check', 'Rotary phones.', 'They pulse-dial. Check that the PBX extension card accepts pulse dialling, or add a pulse-to-tone converter.'],
      ['check', 'Old gear stays offline.', 'Old IOS, Solaris 10 and DSLAM firmware get no security fixes. VLAN 200 has no internet; only the lab ISP on VLAN 201 is let out, through OPNsense.'],
      ['check', 'Firmware and passwords.', 'Huawei and Panasonic firmware is hard to get without a partner account. Buy units that boot, and look up the console password-recovery steps before you wipe them.'],
      ['check', 'Arm server noise and power.', 'A 1U server with small fans is loud under load and draws up to about 0.4 kW. It stays on as a cluster node, so check the room can take it.'],
      ['check', 'RISC-V boards sell out.', 'The Jupiter 2 has been out of stock often. Banana Pi and Sipeed sell boards with the same K3 chip if you cannot get one.'],
      ['ok', 'Short loops.', 'House pairs are tens of metres, so VDSL2 runs at close to its best profile speeds.'],
    ])}`;

  diagRetro = makeDiagram(document.getElementById('retro-diagram'), RETRO);
  document.getElementById('retro-reset').addEventListener('click', () => diagRetro.reset());
}

VIEW_INITS.push(initRetro);
