// Power page: three-phase supply, hybrid inverter with LiFePO4 and solar, generator, two UPS (one per phase), PDUs,
// plus runtime, solar, phase and cooling calculators, and the solar field with its big battery on the main board.
const POWER = {
  key: 'power-v14', w: 1300, h: 840, label: 'Power chain: grid, solar field and big battery, roof solar, generator, hybrid inverter, battery, bypass, two UPS, two PDUs',
  labelOff: 'Power chain without the AI setup: grid, solar field and big battery, roof solar, generator, hybrid inverter, battery, bypass, two UPS, PDUs',
  nodes: [
    { id: 'grid', x: 20, y: 150, w: 200, h: 100, title: 'Utility supply', sub: '3-phase 400 V, main board with surge protection and the zero-export meter', color: 'ac' },
    { id: 'fld', x: 20, y: 20, w: 170, h: 80, title: 'Solar field and battery', sub: '74.4 kWp field, 36 kWp roof array, 215 kWh. Runs the site in a power cut', color: 'pv' },
    { id: 'pv', x: 20, y: 600, w: 200, h: 80, title: 'Solar PV 13.5 kWp', sub: '30× 450 W on the building’s roof, self-consumption only', color: 'pv' },
    { id: 'gen', x: 20, y: 380, w: 200, h: 80, title: 'Diesel generator 15 kVA', sub: 'Last resort. Started by the inverter, about 4 kW per phase', color: 'gen' },
    { id: 'hyb', x: 350, y: 360, w: 220, h: 110, title: 'Hybrid inverter 12 kW', sub: '3-phase, 48 V battery, generator port, 2 MPPT. Up to 6 kW on one phase', color: 'pv' },
    { id: 'bat', x: 350, y: 600, w: 220, h: 80, title: 'LiFePO4 10 kWh, 48 V', sub: 'On the inverter, not the UPS', color: 'bat' },
    { id: 'byp', x: 670, y: 370, w: 170, h: 90, title: 'Bypass switch', sub: 'Manual. Feeds the UPS from the grid while the inverter is serviced', color: 'ac' },
    { id: 'upsa', x: 910, y: 200, w: 170, h: 80, title: 'UPS A · L1', sub: '6 kVA online, internal battery', color: 'ac' },
    { id: 'upsb', x: 910, y: 550, w: 170, h: 80, title: 'UPS B · L2', sub: '6 kVA online, internal battery', color: 'ac' },
    { id: 'pdua', x: 1130, y: 200, w: 160, h: 80, title: 'PDU A', sub: '32 A, metered', color: 'rack' },
    { id: 'load', x: 1130, y: 370, w: 160, h: 90, title: 'Rack load', sub: '2.7 kW average, 4.8 kW peak. Dual PSUs', color: 'rack' },
    { id: 'pdub', x: 1130, y: 550, w: 160, h: 80, title: 'PDU B', sub: '32 A, metered', color: 'rack' },
    { id: 'pduc', x: 910, y: 730, w: 170, h: 80, title: 'PDUs C and D · L3', sub: '32 A, metered, no UPS', color: 'rack' },
    { id: 'rack2', off: { title: 'Rack 2' }, x: 1130, y: 730, w: 160, h: 80, title: 'Rack 2 without GPUs', sub: 'Test cluster, bulk storage, SIEM, media node. 3.4 kW average, 4.9 kW peak', color: 'gen' },
    { id: 'pdue', ai: 'on', x: 560, y: 20, w: 220, h: 80, title: 'PDUs E and F · 3-phase 63 A', sub: 'Two grid circuits, one per PDU, no battery', color: 'rack' },
    { id: 'gpus', ai: 'on', x: 850, y: 20, w: 330, h: 80, title: 'GPU servers ×2 · HGX B300', sub: '16 × 1.1 kW GPUs. Up to 29 kW, about 14.5 kW on average', color: 'gen' },
    { id: 'ac1', x: 600, y: 560, w: 180, h: 90, title: 'Air conditioner 1', sub: 'Main board normally; a changeover moves it here when the main board is dead', color: 'ac' },
    { id: 'r456', x: 330, y: 150, w: 300, h: 80, title: 'Racks 4 to 6 · blades, telecom, legacy', sub: 'UPS E to H, PDUs I to N, about 11 kW average, 19 kW peak with the chassis', color: 'retro' },
    { id: 'r3p', x: 250, y: 20, w: 250, h: 80, title: 'Rack 3 · retro lab', sub: 'UPS C and D, PDUs G and H, about 1.8 kW', color: 'retro' },
  ],
  edges: [
    { a: 'fld', b: 'grid', plane: 'ac', label: '400 V', both: false },
    { a: 'grid', b: 'hyb', plane: 'ac', label: 'grid port', both: false },
    { a: 'grid', b: 'byp', plane: 'ac', label: 'service bypass', both: false, dash: true },
    { a: 'pv', b: 'hyb', plane: 'pv', label: 'DC', both: false },
    { a: 'gen', b: 'hyb', plane: 'gen', label: 'generator port', both: false },
    { a: 'hyb', b: 'gen', plane: 'signal', label: 'start signal', both: false, dash: true },
    { a: 'hyb', b: 'bat', plane: 'dc', label: '48 V DC' },
    { a: 'hyb', b: 'byp', plane: 'ac', label: 'backup out', both: false },
    { a: 'byp', b: 'upsa', plane: 'ac', label: 'L1', both: false },
    { a: 'byp', b: 'upsb', plane: 'ac', label: 'L2', both: false },
    { a: 'upsa', b: 'pdua', plane: 'ac', label: '230 V', both: false },
    { a: 'upsb', b: 'pdub', plane: 'ac', label: '230 V', both: false },
    { a: 'pdua', b: 'load', plane: 'rack', label: 'PSU 1', both: false },
    { a: 'pdub', b: 'load', plane: 'rack', label: 'PSU 2', both: false },
    { a: 'byp', b: 'pduc', plane: 'ac', label: 'L3', both: false },
    { a: 'byp', b: 'ac1', plane: 'ac', label: 'long cut', both: false, dash: true },
    { a: 'pduc', b: 'rack2', plane: 'rack', label: '230 V', both: false },
    { a: 'grid', b: 'pdue', plane: 'ac', label: '2 × 63 A, main board', both: false },
    { a: 'pdue', b: 'gpus', plane: 'ac', label: '400 V', both: false },
    { a: 'grid', b: 'r456', plane: 'ac', label: '32 A 3-phase + 2 × 16 A', both: false },
    { a: 'grid', b: 'r3p', plane: 'ac', label: '2 × 16 A', both: false },
  ],
};

// The datacenter's solar field in the plot's south-west corner (the houses have a second one), and the big battery: both on the main board, zero export
const FIELD = {
  key: 'field-v4', w: 1300, h: 540, label: 'Solar field, roof array and big battery: the field inverters, the roof inverter and the battery on the main board, with zero export at the supply',
  nodes: [
    { id: 'fpv', x: 20, y: 40, w: 240, h: 90, title: 'Solar field 74.4 kWp', sub: '120 × 620 W bifacial, east–west at about 10°, on the 500 m² field', color: 'pv' },
    { id: 'finv', x: 370, y: 40, w: 240, h: 90, title: 'Field inverters 2 × 30 kW', sub: 'Three-phase string inverters on the field, 2 MPPT each', color: 'pv' },
    { id: 'fbrd', x: 720, y: 40, w: 240, h: 90, title: 'Field board', sub: 'Breakers, surge protection and an isolator, by the inverters', color: 'ac' },
    { id: 'ugrid', x: 20, y: 250, w: 240, h: 100, title: 'Utility supply', sub: '3-phase 400 V from HEDNO', color: 'ac' },
    { id: 'zexp', x: 370, y: 250, w: 240, h: 100, title: 'Meter and transfer switch', sub: 'Holds export at zero, and opens the grid side in a power cut', color: 'signal' },
    { id: 'main', x: 720, y: 250, w: 240, h: 100, title: 'Main board', sub: '3-phase 400 V, breakers for the field cable and the battery', color: 'ac' },
    { id: 'site', x: 1070, y: 250, w: 210, h: 100, title: 'Everything on site', sub: 'Hybrid inverter and the UPS chain, rack 3, cooling and the GPU circuits', off: { sub: 'Hybrid inverter and the UPS chain, rack 3, cooling' }, color: 'rack' },
    { id: 'rpv', x: 20, y: 420, w: 240, h: 90, title: 'Roof array 36 kWp', sub: '58 × 620 W on the building’s roof, east–west tents at 10°', color: 'pv' },
    { id: 'rinv', x: 370, y: 420, w: 240, h: 90, title: 'Roof inverter 25 kW', sub: 'Three-phase string inverter in the power room', color: 'pv' },
    { id: 'bess', x: 720, y: 420, w: 240, h: 90, title: 'Battery 215 kWh', sub: 'LFP outdoor cabinet with its own 100–125 kW inverter. Forms the site’s grid in a power cut', color: 'bat' },
  ],
  edges: [
    { a: 'fpv', b: 'finv', plane: 'pv', label: 'DC strings', both: false },
    { a: 'finv', b: 'fbrd', plane: 'ac', label: '400 V', both: false },
    { a: 'fbrd', b: 'main', plane: 'ac', label: 'about 120 m in a trench', both: false },
    { a: 'ugrid', b: 'zexp', plane: 'ac', label: 'import only', both: false },
    { a: 'zexp', b: 'main', plane: 'ac', label: '400 V', both: false },
    { a: 'main', b: 'site', plane: 'ac', label: 'all loads', both: false },
    { a: 'main', b: 'bess', plane: 'ac', label: 'charge and discharge' },
    { a: 'rpv', b: 'rinv', plane: 'pv', label: 'DC strings', both: false },
    { a: 'rinv', b: 'main', plane: 'ac', label: '400 V', both: false },
  ],
};

let diagPower = null, diagField = null;

function initPower() {
  const host = document.getElementById('power');
  host.innerHTML = `
    <h2>Power</h2>
    <p class="note">Rack 1 draws about 2.7 kW on average and 4.8 kW at peak, and the house network gear in it about 0.5 kW more. Rack 2${ai(' without its GPU servers')} draws about 3.4 kW on average and 4.9 kW at peak, including the SIEM heavy node and the media node. ${ai('The two B300 servers add up to 29 kW, rack 3', 'Rack 3 draws')} about 1.8 kW when everything is on, including the Arm server and the RISC-V boards. Racks 4 to 6 add about 11 kW on average and 19 kW at peak: the M1000e chassis (still a quote, so not in the bill of materials totals), the old GPU server (up to 2.8 kW), the gaming server and the dial-up shelf. Each rack 1 server has two power supplies, one on each feed. ${DRAG_NOTE}</p>
    <div id="power-diagram"></div>
    <div class="tools"><button type="button" id="power-reset">Reset layout</button></div>
    ${legendHTML([['AC', COL.ac], ['DC / battery', COL.dc], ['Solar', COL.pv], ['Generator', COL.gen], ['Control signal', COL.signal, true], ['Rack feed', COL.rack]])}

    <h2>How the supply works</h2>
    <ol class="flow">
      <li><b>Normal.</b> The grid feeds the hybrid inverter. The inverter passes power through to its backup output, which feeds UPS A on L1 and UPS B on L2. Solar covers the load first and charges the battery. Nothing is exported.</li>
      <li><b>Grid down.</b> The transfer switch at the supply opens the grid side, and the 215 kWh battery forms the site’s own grid in under 20 ms. Everything on the main board keeps running, cooling included${ai(', except the GPU servers, which shut down cleanly through their BMCs', '')}. With about 9 kW on site, a full battery lasts about 21 hours without sun (see the solar field below).</li>
      <li><b>Big battery empty.</b> If the grid is still down, the main board goes dark. The hybrid inverter switches to its 10 kWh battery within a few milliseconds and the online UPS units bridge the switch, so the servers see nothing. A changeover switch moves air conditioner 1 to the inverter’s output, so the room stays cool. Rack 1, the SIEM node and the air conditioner draw about 5 kW, so the pack lasts about 1½ hours.</li>
      <li><b>Last resort.</b> When the 10 kWh battery reaches its low threshold, the inverter starts the 15 kVA generator through a relay. It carries rack 1, the SIEM node and air conditioner 1 and recharges the battery, with nearly 4 kW per phase.</li>
      <li><b>One feed fails.</b> If a UPS, a PDU or a phase fails, every server keeps running on its other power supply. The surviving feed then carries the whole load.</li>
      <li><b>Inverter service.</b> The manual bypass switch feeds both UPS units and PDU C straight from the grid.</li>
      <li><b>Rack 2.</b> PDUs C and D take phase L3 straight from the inverter, with no UPS. On the 10 kWh battery, the test cluster, bulk storage and media node shut down after a few minutes, so the battery serves rack 1 and the SIEM heavy node. They stay off until the main board is back: the generator’s power goes to rack 1 and the cooling.</li>
      ${ai('<li><b>GPU servers.</b> They run from the main board on their own circuits, outside the inverter. In a power cut they shut down cleanly, so the big battery is kept for the rest of the site. The 10 kWh battery, the inverter and the generator are not sized for them.</li>', '')}
      <li><b>Racks 4 to 6.</b> Rack 4’s chassis takes a three-phase 32 A circuit from the main board on PDUs I and J; racks 5 and 6 each have two UPS (E and F, G and H) on 16 A circuits, with PDUs K to N behind them. None is on the inverter. The big battery carries them in a cut; when it is empty the UPS give the telecom and legacy gear a few minutes to shut down cleanly, and the chassis shuts down at once.</li>
      <li><b>Rack 3.</b> Two 16 A circuits from the main board feed UPS C and UPS D, which feed PDUs G and H. The big battery keeps it running in a power cut; if that runs out, the UPS run the lab for a few minutes and shut it down cleanly. It is not on the inverter.</li>
    </ol>

    ${checksHTML('Concept check', [
      ['changed', 'The roof and the shack get their own circuit.', 'The side quests draw about 1.5 kW at peak and 0.4 kW on average: a 16 A circuit from the house board with its own RCD and surge protection, outside the rack budget. The dome and the roof cabinet carry small UPS units so the dome closes on a power cut.'],
      ['changed', 'The battery moved to the hybrid inverter.', 'Eaton’s battery modules for the 9PX range run at 240 V DC, so a 48 V pack cannot be the UPS battery. Each UPS keeps its own internal battery to bridge the inverter switchover.'],
      ['changed', 'Hybrid inverter 5 kW → 12 kW, three-phase.', '5 kW could not carry the 4.8 kW peak plus UPS losses, and 13.5 kWp of panels needs more PV input. Three-phase hybrids of this class give up to half their rating on a single phase, which is 6 kW here.'],
      ['changed', 'Two UPS, one per phase (option B).', 'This gives the per-phase redundancy you asked for: a phase, a UPS or a PDU can fail without taking the rack down.'],
      ['changed', 'PDUs 16 A → 32 A.', 'When one feed fails, the other carries the whole 4.8 kW peak, which is about 21 A at 230 V. A 16 A PDU would trip.'],
      ['changed', 'The ATS is replaced by the inverter’s generator port.', 'The inverter switches to the generator and starts it. A manual bypass switch is added for inverter maintenance.'],
      ['changed', 'Cooling added.', 'All 2.7 kW ends up as heat in the room. See the cooling calculator below.'],
      ['changed', 'Cooling in a long power cut.', 'The air conditioners run from the main board, so in a cut they stopped while the servers kept running in a closed room. Now the big battery runs them, and when it is empty a changeover switch moves air conditioner 1 to the inverter’s output. At about 4 kW of heat it draws about 1.5 kW.'],
      ['changed', 'Generator 10 → 15 kVA.', 'With air conditioner 1 on the inverter, the last-resort load is about 5 kW. A 10 kVA set gives about 2.7 kW per phase, which leaves almost nothing to recharge the battery; a 15 kVA set gives nearly 4 kW per phase, and costs less than the silent 10 kVA set planned before. Still limit the inverter’s generator charge current so no phase is overloaded.'],
      ['check', 'Fuel.', 'The generator’s 38 L tank lasts most of a day at this load. Keep spare diesel for longer cuts, and run it under load for half an hour a month.'],
      ['check', 'House network load.', 'The Wi-Fi and CCTV switches, the building\u2019s 26 cameras and the NVR add roughly 0.5 kW to rack 1. The cabinets and house switches run from the nearest building\u2019s supply. With the SIEM heavy node kept on, about 3.9 kW, the battery lasts about 2.0 hours; set the calculators to your measured load.'],
      ['changed', 'Rack 2 on phase L3 without a UPS.', 'Each UPS must carry all of rack 1 on its own, and that already uses most of its 5.3 kW. Rack 2 therefore runs from the inverter directly. Server power supplies usually ride through a switchover of a few milliseconds; if one does not, only rack 2 restarts.'],
      AI_ON && ['changed', 'GPU servers on their own grid feeds.', 'Sixteen 1.1 kW B300 GPUs and their servers draw up to about 29 kW, more than twice the whole inverter. They get two three-phase 63 A circuits, one per PDU, and skip the inverter and its battery. With one feed lost, the other carries both servers at about 42 A per phase.'],
      AI_ON && ['check', 'Power supply inlets.', 'Each B300 server has six 6.6 kW power supplies. With one feed lost, three of them carry the server at about 21 A each, more than the 16 A a C19/C20 cord is rated for. Get the inlet type and cord set from the server vendor, and buy PDUs E and F with matching outlets.'],
      !AI_ON && ['changed', 'Ducted cooling.', 'Without the GPU servers the peak heat is about 31 kW. A drywall partition at the rack fronts splits the room into a cold and a hot side, and six 12.5 kW ducted units above the hot side, five plus a spare, cover all six racks. See the Room page.'],
      AI_ON && ['changed', 'Ducted cooling for the whole room.', 'Rack 2 alone makes up to 34 kW of heat. A drywall partition at the rack fronts splits the room into a cold side in front and a hot side behind, so no hot air reaches the fronts. Nine 14 kW ducted units above the hot side, eight plus a spare, take the hot air and blow it back cold into the cold side. See the Room page.'],
      !AI_ON && ['check', 'Your grid connection.', 'At full load the whole site draws about 41 kW: about 31 kW of IT plus 10 kW of cooling. A 25 kVA connection (No 2) is too small; ask for No 4 (55 kVA).'],
      AI_ON && ['check', 'Your grid connection.', 'At full load the whole site draws about 81 kW: about 60 kW of IT, most of it the two B300 servers, plus about 21 kW of cooling. ΔΕΔΔΗΕ’s three-phase No 4 connection is 55 kVA, which is too small, so ask for No 5 (85 kVA) before buying the GPU servers. Above 55 kW the meter needs current transformers.'],
      !AI_ON && ['changed', 'Solar share.', 'The 13.5 kWp roof array alone covers about a seventh of the year’s electricity. With the solar field and its 215 kWh battery (below) it is about nine tenths, and with the building’s roof array 98 %.'],
      AI_ON && ['changed', 'Solar share.', 'The 13.5 kWp roof array alone covers about 5 % of the new load. With the solar field and its 215 kWh battery (below) it is a little over two fifths, and with the building’s roof array 56 %.'],
      ['check', 'Racks 4 to 6 add heat.', 'The chassis alone is 5 to 7 kW; racks 4 to 6 together are about 19 kW at peak. The cooling grew to match: six 12.5 kW units without the B300 servers, nine 14 kW units with them (see the Room page). Skipping the chassis saves about one unit.'],
      ['check', 'Rack 1 is near the UPS limit.', 'At peak with one feed lost, one UPS carries about 5.1 kW against its 5.3 kW rating. If rack 1 grows, move to 8 kVA UPS units.'],
      ['check', 'Inverter datasheet.', 'Confirm the per-phase limit and the switchover time on the model you buy before ordering.'],
    ])}

    <h2>Solar field, roof array and big battery</h2>
    <p class="note">The plot has 1,000 m² of solar in two fenced 500 m² fields side by side in its south-west corner (the <a class="lnk" href="#room3d">3D view</a> shows them). This section is the first field, for the datacenter and the building, about 50 m south of it: 74.4 kWp of panels in east–west rows, two 30 kW inverters on the field, and a 215 kWh battery by the building. The second field is the houses’ (below). The rest of the building’s roof adds 36 kWp of the same panels on a 25 kW inverter in the power room (the <a class="lnk" href="#bldg">Building</a> page). Both connect to the main board, so they serve every load${ai(', the GPU servers included', '')}. Nothing is exported: a meter at the supply holds the flow to the grid at zero. In a power cut the battery runs the whole site.</p>
    <div id="field-diagram"></div>
    <div class="tools"><button type="button" id="field-reset">Reset layout</button></div>
    ${legendHTML([['AC', COL.ac], ['Solar DC', COL.pv]])}
    <ol class="flow">
      <li><b>Day.</b> The field inverters feed the main board through the cable from the field, and the roof inverter from the power room. The site uses that power first.</li>
      <li><b>Surplus.</b> What the site does not use charges the 215 kWh battery, up to its inverter’s power.</li>
      <li><b>Battery full.</b> The zero-export meter throttles the field and roof inverters, so nothing goes out to the grid.</li>
      <li><b>Evening and night.</b> The battery feeds the main board down to 20 %, then the grid takes over. ${ai('With the GPU servers on, the site draws about 29 kW, so a full battery lasts about 6 hours.', 'Without the GPU servers the site draws about 9 kW, so from March to October a full battery carries the whole night.')}</li>
      <li><b>Power cut.</b> The transfer switch opens the grid side and the battery forms the site’s own grid in under 20 ms. The field inverters keep running in it and recharge the battery by day; when it is full, its inverter raises the frequency a little and the field inverters throttle back, as every EU grid inverter must. ${ai('The GPU servers shut down first. ', '')}With about 9 kW on site, a full battery lasts about 21 hours without sun, and even at its 20 % floor it gives over 3 hours. In summer the field refills it every day; in December it covers about half of each day. If it runs out, the hybrid inverter, its 10 kWh battery and the generator keep rack 1 and air conditioner 1 running.</li>
    </ol>
    <h3>A year with the field and the roof</h3>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Setup</th><th>From the grid</th><th>Solar share</th><th>Unused solar</th></tr></thead>
      <tbody>${ai(`
        <tr><td>Roof only (now)</td><td>243,000 kWh</td><td>5 %</td><td>6,000 kWh</td></tr>
        <tr><td>Roof and field</td><td>162,000 kWh</td><td>37 %</td><td>25,000 kWh</td></tr>
        <tr><td>Roof, field and battery</td><td>145,000 kWh</td><td>43 %</td><td>6,000 kWh, all of it the roof’s</td></tr>
        <tr><td>All of it, with the building’s roof array</td><td>112,000 kWh</td><td>56 %</td><td>19,000 kWh</td></tr>`, `
        <tr><td>Roof only (now)</td><td>71,000 kWh</td><td>14 %</td><td>6,000 kWh</td></tr>
        <tr><td>Roof and field</td><td>45,000 kWh</td><td>46 %</td><td>80,000 kWh</td></tr>
        <tr><td>Roof, field and battery</td><td>7,000 kWh, almost all November to February</td><td>91 %</td><td>39,000 kWh</td></tr>
        <tr><td>All of it, with the building’s roof array</td><td>1,300 kWh, in winter</td><td>98 %</td><td>81,000 kWh</td></tr>`)}
      </tbody>
    </table></div>
    <p class="note">${ai('The site uses about 255,000 kWh a year. The field and battery save about €21,700 a year at €0.22 per kWh, so the €74,700 for both pays back in about three and a half years. The battery alone saves about €3,800 a year: with this load, the field’s power is mostly used as it comes.', 'The site uses about 82,000 kWh a year. The field and battery save about €14,000 a year at €0.22 per kWh, so the €74,700 for both pays back in a little over five years. The battery alone saves about €8,200 a year: without it, most of a summer day’s field power would go unused.')} ${ai('The roof array saves about €7,200 a year more, so its €15,900 (on the Building BoM) pays back in a little over two years.', 'The roof array saves only about €1,300 a year more on this load, about twelve years for its €15,900 (on the Building BoM); its real job is the building’s own use, the cooling, kitchen and theater, which this model leaves out.')} The transfer switch (P18) buys backup, not savings, so it is not in these figures. An hour-by-hour model of a year: the field at about 1,350 kWh per kWp, a steady load, the battery kept above 20 %. Check the yield for your field with the EU PVGIS tool.</p>
    ${checksHTML('Field check', [
      ['changed', 'East–west, not south.', 'East–west rows sit back to back with only walkways between them, so 500 m² takes 120 panels, 74.4 kWp. South-facing rows need gaps so they do not shade each other in winter, which leaves room for about 42 kWp. East–west yields less per panel but more from the land, and spreads the output over the day.'],
      ['check', 'Contracted power.', `The 2026 rules size self-consumption inverters against the supply’s contracted power, and cap self-consumption at 100 kW per connection for businesses and farms. ${ai('The 85 kVA supply holds the 60 kW of field inverters. With the roof’s 25 kW and the hybrid’s 12 kW the solar inverters come to 97 kW: under the 100 kW cap, but above 85 kVA. Ask HEDNO whether zero export lets them exceed the contracted power, or cap the roof inverter in its settings; set the battery inverter to the limit HEDNO gives.', 'With the AI setup off the supply is 25 kVA, too small for 60 kW of field inverters, let alone the roof’s 25 kW: ask HEDNO for No 5 (85 kVA) with the application, and whether zero export lets the 97 kW of solar inverters exceed it.')} Check the limits for a home connection with the installer.`],
      ['check', 'Island mode in the application.', 'The transfer switch must open the grid side before the battery forms its own grid, so nothing reaches the grid lines while HEDNO works on them. Name it in the application, use field inverters the battery maker lists for island mode, and test a power cut at commissioning.'],
      ['check', 'Zero export is enforced.', 'HEDNO can disconnect a zero feed-in installation that exports. The meter at the supply must throttle the field and the battery fast enough; ask for it to be tested at commissioning.'],
      ['check', 'The land.', 'If the field is farmland, check the land-use rules for solar on it, and whether the ground mounting needs a small-works permit.'],
      ['check', 'Battery placement.', 'About 2.4 t outdoors on a concrete pad, at the distance from the house the cabinet maker and the fire rules ask for. It has its own air conditioning; shade it from the summer sun.'],
      ['check', 'Cable length.', 'The trench and cable are priced at 120 m. Set the quantity of line F6 to the real distance; the cable stays the same size up to about 150 m.'],
      ['check', 'Let the roof help the main board.', 'The hybrid inverter only feeds its own output, so on sunny days about 6,000 kWh a year of roof power goes unused. Its “zero export to CT” mode would let it feed the cooling and the rest of the main board too, still without exporting.'],
      ['ok', 'Panels are cheap now.', 'A 620 W bifacial panel costs about €0.11–0.14 per watt, so the panels are under a seventh of the field’s cost. The battery is the biggest line.'],
    ])}

    <h3>The second field: 500 m² for the houses</h3>
    <p class="note">The other 500 m² field is for the three houses on the plot. It is the same build as the first: 120 × 620 W panels, 74.4 kWp, in east–west rows on two 30 kW inverters, about 100,000 kWh a year. It is not on the datacenter’s main board and is in none of the numbers above: it feeds the houses’ own board, behind their own supply and zero-export meter.</p>
    ${checksHTML('Houses’ field check', [
      ['check', 'Far more than three houses use.', 'Three houses use perhaps 15,000–25,000 kWh a year between them, with heat pumps and car charging. This field makes about four times that. Without export, most of it is throttled away unless something else uses it.'],
      ['check', 'Where the surplus could go.', 'Wire it to the datacenter’s main board too, where it would cover most of what the first field and battery leave to the grid; or build it smaller; or apply for net billing for the houses’ connection. All three change the HEDNO application, so decide before applying.'],
      ['check', 'Not on the parts list yet.', 'The datacenter list prices one field (F1–F6). The houses’ field would cost about the same again without the battery: panels, mounting, two inverters, the field board and its cable.'],
    ])}

    <h2>UPS layout options</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Option</th><th>How it is built</th><th>What you get</th><th>What you give up</th></tr></thead>
      <tbody>
        <tr><td>A</td><td>One 6 kVA UPS on one phase; PDU A and PDU B both on its output</td><td>Cheapest. One UPS.</td><td>A UPS or phase failure takes all power. The whole load sits on one inverter phase.</td></tr>
        <tr><td>B (BoM now)</td><td>Two 6 kVA UPS, UPS A on L1 for PDU A, UPS B on L2 for PDU B</td><td>Real A/B power and a phase split. Survives a UPS, PDU or phase failure.</td><td>A second UPS.</td></tr>
        <tr><td>C</td><td>Three-phase UPS output with a PDU per phase</td><td>Per-phase power in one unit.</td><td>Larger and more expensive UPS class, and still one UPS.</td></tr>
      </tbody>
    </table></div>

    <h2>Battery runtime</h2>
    <div class="calc">
      <label>Battery capacity (kWh)<input id="bat-kwh" type="number" value="10" min="0" step="0.5"></label>
      <label>Usable depth of discharge (%)<input id="bat-dod" type="number" value="90" min="0" max="100"></label>
      <label>Inverter and UPS efficiency (%)<input id="bat-eff" type="number" value="87" min="0" max="100"></label>
      <label>Load (kW)<input id="bat-load" type="number" value="3.7" min="0" step="0.1"></label>
    </div>
    <p class="result" id="bat-out"></p>

    <h2>Solar coverage (rough)</h2>
    <div class="calc">
      <label>Installed PV (kWp)<input id="pv-kwp" type="number" value="13.5" min="0" step="0.5"></label>
      <label>Yield (kWh per kWp per year)<input id="pv-yield" type="number" value="1500" min="0" step="50"></label>
      <label>Usable share after losses (%)<input id="pv-share" type="number" value="85" min="0" max="100"></label>
      <label>Average load incl. cooling (kW)<input id="pv-load" type="number" value="${ai('29.1', '9.4')}" min="0" step="0.1"></label>
    </div>
    <p class="result" id="pv-out"></p>
    <p class="note">The yield figure is a placeholder. Check it for your roof with the EU PVGIS tool before buying. Winter months produce much less than the annual figure, so the grid or the generator covers those weeks.</p>

    <h2>Heat and cooling</h2>
    <div class="calc">
      <label>IT load, all racks and house gear (kW)<input id="cool-it" type="number" value="${ai('33', '18.5')}" min="0" step="0.1"></label>
      <label>Peak IT load (kW)<input id="cool-peak" type="number" value="${ai('60', '31')}" min="0" step="0.1"></label>
      <label>Air conditioner efficiency (COP)<input id="cool-cop" type="number" value="3" min="1" step="0.1"></label>
    </div>
    <p class="result" id="cool-out"></p>
    <p class="note">UPS and inverter losses add heat on top of the IT load; the figures include about 8%. ${ai('Nine 14 kW ducted units cover it: eight carry the peak on a 40 °C day and the ninth is the spare for summer failures.', 'Six 12.5 kW ducted units cover it: five carry the peak and the sixth is the spare for summer failures.')} The Room page places them.</p>

    <h2>Phase and feed load</h2>
    <p id="phase-out" class="result"></p>`;

  diagPower = makeDiagram(document.getElementById('power-diagram'), aiCfg(POWER));
  document.getElementById('power-reset').addEventListener('click', () => diagPower.reset());
  diagField = makeDiagram(document.getElementById('field-diagram'), aiCfg(FIELD));
  document.getElementById('field-reset').addEventListener('click', () => diagField.reset());
  ['bat-kwh', 'bat-dod', 'bat-eff', 'bat-load'].forEach(id => document.getElementById(id).addEventListener('input', batteryCalc));
  ['pv-kwp', 'pv-yield', 'pv-share', 'pv-load'].forEach(id => document.getElementById(id).addEventListener('input', solarCalc));
  ['cool-it', 'cool-peak', 'cool-cop'].forEach(id => document.getElementById(id).addEventListener('input', coolCalc));
  batteryCalc();
  solarCalc();
  coolCalc();
  phaseCalc();
}

const num = id => parseFloat(document.getElementById(id).value) || 0;

function batteryCalc() {
  const usable = num('bat-kwh') * num('bat-dod') / 100 * num('bat-eff') / 100;
  const load = num('bat-load');
  const avg = load > 0 ? usable / load : 0;
  document.getElementById('bat-out').textContent =
    `Usable energy ${usable.toFixed(1)} kWh. Runtime at ${load} kW: ${avg.toFixed(1)} h. At the 4.8 kW peak: ${(usable / 4.8).toFixed(1)} h.`;
}

function solarCalc() {
  const prod = num('pv-kwp') * num('pv-yield') * num('pv-share') / 100;
  const need = num('pv-load') * 8760;
  const cover = need > 0 ? Math.min(100, prod / need * 100) : 0;
  document.getElementById('pv-out').textContent =
    `Usable yield ${(prod / 1000).toFixed(1)} MWh per year against ${(need / 1000).toFixed(1)} MWh of load: about ${cover.toFixed(0)}% over a year, before winter shortfalls.`;
}

function coolCalc() {
  const heat = num('cool-it') * 1.08, peak = num('cool-peak') * 1.08, cop = Math.max(1, num('cool-cop'));
  const btu = kw => Math.round(kw * 3412 / 100) * 100;
  const elec = heat / cop, kwhMonth = elec * 730;
  document.getElementById('cool-out').textContent =
    `Heat to remove: ${heat.toFixed(1)} kW on average (${btu(heat).toLocaleString('en-GB')} BTU/h), ${peak.toFixed(1)} kW at peak (${btu(peak).toLocaleString('en-GB')} BTU/h). ` +
    `Size cooling for at least ${Math.ceil(peak * 1.2)} kW. The air conditioner draws about ${elec.toFixed(1)} kW, which is ${Math.round(kwhMonth)} kWh per month.`;
}

function phaseCalc() {
  const a = kw => (kw * 1000 / 230).toFixed(1);
  document.getElementById('phase-out').textContent =
    `Both feeds working: about ${a(1.5)} A per PDU on average and ${a(2.55)} A at peak. One feed lost: the other carries ${a(5.1)} A at peak, so the PDUs are 32 A. ` +
    `On the inverter, that phase then supplies about 5.6 kW including UPS losses, close to its 6 kW single-phase limit. Phase L3 carries rack 2${AI_ON ? ' without its GPU servers' : ''}, about ${a(4.9)} A at peak, under the 32 A PDUs and the 6 kW phase limit.` + (AI_ON ? ` At full load the GPU servers draw about ${a(29 / 3)} A per phase in total: about ${a(29 / 6)} A on each of PDUs E and F, or all ${a(29 / 3)} A on one of them if the other feed fails, under their 63 A rating.` : '');
}

VIEW_INITS.push(initPower);
