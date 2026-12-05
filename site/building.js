// The work-and-play building in the field. The office and the datacenter are the Room page's, unchanged; around them:
// a 2 m hallway down the west side to the home theater, music room, WC and kitchen, the hall south of the office,
// a power room east of the server room and a yard for the outdoor AC units west of it.
// Everything is in metres, in the 3D view's frame: x runs along the glass wall (0 at its left end, as you face the
// racks from the office), z runs towards the office (0 at the glass, negative into the server room).
const BLDG_WALL = 0.12, BLDG_EXT = 0.25;

function bldgLayout(Wcm, Dcm) {
  const RW = Wcm / 100, BZ = -Dcm / 100, zS = BZ + 20.5, xW = -12.24, xE = RW + 3.0;
  const r = (id, name, x0, x1, z0, z1, kind) => ({ id, name, x0, x1, z0, z1, kind });
  const rooms = [
    r('theater', 'Home theater', xW, -5.24, BZ, BZ + 7.94, 'play'),
    r('av', 'Projection and AV rack', xW, -5.24, BZ + 8.06, BZ + 10.0, 'service'),
    r('music', 'Music room', xW, -5.24, BZ + 10.12, BZ + 13.94, 'play'),
    r('wc', 'WC', -7.74, -5.24, BZ + 14.06, BZ + 16.1, 'service'),
    r('pass', 'Passage to the storage', -7.74, -5.24, BZ + 16.22, BZ + 17.22, 'service'),
    r('kitchen', 'Kitchen', -7.74, -5.24, BZ + 17.34, zS, 'service'),
    r('storage', 'Storage', xW, -7.86, BZ + 14.06, zS, 'service'),
    r('hallway', 'Hallway', -5.12, -3.12, BZ, zS, 'service'),
    r('yard', 'Courtyard', -3.0, -0.12, BZ, 0, 'outside'),
    r('dc', 'Datacenter', 0, RW, BZ, 0, 'work'),
    r('power', 'Power room', RW + 0.12, xE, BZ, 0, 'work'),
    r('office', 'Office', -3.0, xE, 0.12, 5.0, 'work'),
    r('hall', 'Hall', -3.0, xE, 5.12, zS, 'play'),
  ];
  // doors: on a wall along z (at x) or along x (at z), from a to b. 'open' is a doorway with no leaf.
  const d = (id, name, along, at, a, b, kind = 'door') => ({ id, name, along, at, a, b, kind });
  const doors = [
    d('theater', 'Theater door', 'z', -5.18, BZ + 6.4, BZ + 7.3),
    d('av', 'AV room door', 'z', -5.18, BZ + 8.6, BZ + 9.5),
    d('music', 'Music room door', 'z', -5.18, BZ + 12.6, BZ + 13.5),
    d('wc', 'WC door', 'z', -5.18, BZ + 15.0, BZ + 15.9),
    d('kitchen', 'Kitchen door', 'z', -5.18, BZ + 18.2, BZ + 19.1),
    d('pass', 'Into the passage', 'z', -5.18, BZ + 16.22, BZ + 17.22, 'open'),
    d('storage', 'Storage door', 'z', -7.80, BZ + 16.27, BZ + 17.17),
    d('hallopen', 'Into the hall', 'z', -3.06, BZ + 15.4, BZ + 17.0, 'open'),
    d('yard', 'Door to the courtyard', 'z', -3.06, BZ + 1.0, BZ + 1.9),
    d('exit', 'Garden door', 'x', zS + BLDG_EXT / 2, -4.55, -3.65),
    d('entry', 'Front door', 'z', xE + BLDG_EXT / 2, 5.6, 6.6),
    d('power', 'Power room door', 'z', xE + BLDG_EXT / 2, BZ + 0.4, BZ + 1.3),
    d('office', 'Office door', 'x', 5.06, -1.55, -0.65),
  ];
  // the projector's window from the AV room into the theater: x from a to b, 1.85–2.45 m up
  const port = { at: BZ + 8.0, a: (xW + -5.24) / 2 - 0.45, b: (xW + -5.24) / 2 + 0.45, y0: 1.85, y1: 2.45 };
  const L = { RW, BZ, zS, xW, xE, rooms, doors, port };
  L.room = id => rooms.find(q => q.id === id);
  L.roof = bldgRoof(L);
  // floor area inside the outer walls, less the open-air yard
  L.area = (xE + BLDG_EXT - (xW - BLDG_EXT)) * (zS + BLDG_EXT - (BZ - BLDG_EXT)) - (-0.12 - -3.0) * (0 - (BZ - BLDG_EXT));
  return L;
}

// Solar across the flat roof: 620 W panels (2.38 × 1.13 m) in east–west tents at 10°, 30 cm walkways between the
// tents, a 1 m margin all round and 1 m clear of the AC yard, which is open to the sky. The 30 panels of the hybrid
// inverter's 13.5 kWp take the 30 places nearest the power room; the rest are 620 W panels on their own inverter.
function bldgRoof(L) {
  const PW = 1.134, PL = 2.382, tilt = 10 * Math.PI / 180, tentW = 2 * PW * Math.cos(tilt), gap = 0.3, px = tentW + gap, pz = PL + 0.02, edge = 1.0;
  const x0 = L.xW - BLDG_EXT + edge, x1 = L.xE + BLDG_EXT - edge, z0 = L.BZ - BLDG_EXT + edge, z1 = L.zS + BLDG_EXT - edge;
  const nT = Math.floor((x1 - x0 + gap) / px), nR = Math.floor((z1 - z0 + 0.02) / pz);
  const ox = x0 + ((x1 - x0) - (nT * px - gap)) / 2, oz = z0 + ((z1 - z0) - (nR * pz - 0.02)) / 2;
  const slots = [];
  for (let k = 0; k < nT; k++) for (const side of [0, 1]) for (let j = 0; j < nR; j++) {
    const a = ox + k * px + side * tentW / 2, b = a + tentW / 2, c = oz + j * pz, e = c + PL;
    if (b > -4.0 && a < 0.88 && c < 1.0) continue; // the yard
    slots.push({ x: (a + b) / 2, z: (c + e) / 2, face: side ? 'east' : 'west' });
  }
  // the hybrid's panels: the 30 places nearest the power room's corner
  const px0 = L.xE, pz0 = L.BZ;
  const byNear = slots.map((s, i) => [Math.hypot(s.x - px0, s.z - pz0), i]).sort((u, v) => u[0] - v[0]).slice(0, 30).map(v => v[1]);
  byNear.forEach(i => { slots[i].hybrid = true; });
  const extra = slots.length - 30;
  return { slots, PW, PL, tilt, tentW, extra, kwp: +(extra * 0.62).toFixed(1), total: +(extra * 0.62 + 13.5).toFixed(1) };
}

// how many outdoor AC units hang on the server room's north wall: one per ducted unit, from the Room page's defaults
function bldgUnits() { return roomDefaults().p.n; }

// the layout at the Room page's default sizes, for the parts list and the text
function bldgDefault() { const d = roomDefaults(); return bldgLayout(d.p.W, roomD(d.p)); }

// The building's own parts list (Hardware › Building BoM). Nothing here is on the datacenter's list: the racks, the
// server room's cooling, the power room's boards and batteries, the field and the office desk stay there.
const BCATS = [
  'Shell, permits and site',
  'Fit-out: comfort cooling, sound isolation, glass, lighting',
  'Hall: pool, games table, sofa and consoles',
  'Home theater and AV room: projector, rack and 7.2.4 Atmos',
  'Music room: piano and DAW desk',
  'WC, kitchen and storage',
  'Roof solar',
];
const BCAT_ORDER = [0, 1, 2, 3, 4, 5, 6];
const SKR = q => 'https://www.skroutz.gr/search?keyphrase=' + encodeURIComponent(q);

function bldgItemsFor(L) {
  const area = Math.round(L.area), hall = L.room('hall'), glass = Math.round((hall.x1 - hall.x0) * 3.0);
  const roomArea = id => { const r = L.room(id); return Math.round((r.x1 - r.x0) * (r.z1 - r.z0)); };
  const n = L.roof.extra, kwp = L.roof.kwp;
  const I = (ref, cat, room, item, spec, qty, unit, status, url, src, pnote) => ({ ref, cat, room, item, spec, qty, unit, per: 'once', status, url, src, pnote });
  return [
    I('BS1', 0, 'all', 'Construction: one storey, flat roof, services', `${area} m² inside the outer walls, less the open-air courtyard. Concrete frame and roof slab, insulated walls and roof, screed and floors, windows and doors, plumbing, wiring and lighting. 3 m ceilings. Built to carry the roof solar and the racks: ask the engineer about the server room’s floor`, area, 1150, 'checked', 'https://www.spitogatos.gr/blog/poso-kostizei-xtisimo-spitiou', 'Spitogatos guide', 'New builds in Greece from about €1,150 per m² before VAT; finishes and the plot move it a lot'),
    I('BS2', 0, 'all', 'Building permit, engineer’s studies and supervision', 'Architectural, structural, electrical and mechanical studies, the permit fees and supervision during the build', area, 125, 'estimate', 'https://www.spitogatos.gr/blog/poso-kostizei-xtisimo-spitiou', 'Spitogatos guide', 'About €100–150 per m² with the engineer’s fees'),
    I('BS3', 0, 'outside', 'Site works: foundations prep, water, drainage, path to the house', 'Clearing and levelling, water and sewer (or a septic tank), rainwater from the roof, a paved path from the house. The power comes from the main board on the datacenter’s list', 1, 9000, 'estimate', SKR('σηπτική δεξαμενή'), 'Skroutz search'),
    I('BS4', 0, 'yard', 'Timber louvre screen on the courtyard', 'Closes the open courtyard to the north and lets the air through', 1, 2500, 'estimate', SKR('περσίδες ξύλινες'), 'Skroutz search'),
    I('BF1', 1, 'hall', 'Glass wall on the hall’s south side', `${glass} m², floor to ceiling: aluminium frames and low-e double glazing. Faces south: blinds or an awning for summer`, glass, 600, 'estimate', SKR('αλουμίνια συρόμενα'), 'Skroutz search'),
    I('BF2', 1, 'all', 'Comfort air conditioning: ducted heat pumps for the people', `Separate from the server room’s units. Six quiet ducted sets: hall 2, office, theater, music room, hallway with WC and kitchen. About ${roomArea('hall') + roomArea('office') + roomArea('theater') + roomArea('music') + roomArea('hallway') + roomArea('wc') + roomArea('kitchen')} m² to heat and cool. Outdoor units in the AC yard. Installed`, 6, 4500, 'get quotes', SKR('Daikin FBA ducted'), 'Skroutz search'),
    I('BF3', 1, 'theater', 'Theater sound isolation: room within a room', 'Double drywall on resilient channels, an isolated ceiling, a solid-core acoustic door and quiet ducts. Keeps the film out of the hall and the hall out of the film', 1, 18000, 'get quotes', SKR('ηχομόνωση γυψοσανίδα'), 'Skroutz search'),
    I('BF4', 1, 'theater', 'Theater finish: fabric walls, bass traps, star ceiling, carpet, riser', 'Dark fabric over absorbers, corner bass traps, a fibre-optic star ceiling, dark carpet and the 30 cm riser for the back row', 1, 9000, 'estimate', SKR('fiber optic star ceiling kit'), 'Skroutz search'),
    I('BF5', 1, 'music', 'Music room sound isolation', 'Same build as the theater, lighter: double drywall, an acoustic door, an isolated ceiling. Lets the piano play at night', 1, 12000, 'get quotes', SKR('ηχομόνωση γυψοσανίδα'), 'Skroutz search'),
    I('BF6', 1, 'all', 'Hidden LED lighting in every room: RGB strips in aluminium coves, drivers, a light panel by each door', 'Nine rooms. The theater adds columns up the side walls, a halo round the screen, the step light and a glow under each sofa; its panel starts the projector when the lights go off', 1, 4800, 'estimate', SKR('RGBW LED strip προφίλ αλουμινίου'), 'Skroutz search'),
    I('BH1', 2, 'hall', 'Pool table, 8 ft, slate bed (Buffalo Outrage IV class)', '8-ball. About 254 × 142 cm; leave 1.5 m round it for the cues', 1, 3099, 'checked', 'https://www.buffalo.nl/', 'Buffalo', 'Buffalo Outrage IV 8 ft €3,099; Eliminator III 8 ft €2,199'),
    I('BH2', 2, 'hall', 'Cues, balls, rack, cue stand, cover', 'Four cues and a wall stand', 1, 350, 'estimate', SKR('στέκα μπιλιάρδου'), 'Skroutz search'),
    I('BH3', 2, 'hall', 'Pool table lamp, three shades', 'Hung 80 cm above the cloth', 1, 300, 'estimate', SKR('φωτιστικό μπιλιάρδου'), 'Skroutz search'),
    I('BH4', 2, 'hall', 'Solid oak table, 240 × 120 cm, for D&D and board games', 'Eight seats round it', 1, 1800, 'estimate', SKR('τραπέζι δρυς μασίφ 240'), 'Skroutz search'),
    I('BH5', 2, 'hall', 'Dining chairs for the games table', '', 8, 150, 'estimate', SKR('καρέκλα τραπεζαρίας ξύλινη'), 'Skroutz search'),
    I('BH6', 2, 'hall', 'Corner sofa, about 334 × 250 cm', 'The model in the 3D view', 1, 2500, 'estimate', SKR('γωνιακός καναπές'), 'Skroutz search'),
    I('BH12', 2, 'hall', 'Cube bookshelf, 4 × 4, 147 × 147 cm (IKEA KALLAX)', 'Four in the hall as an L round the lounge, one on the office’s west wall. Open both sides, so they work as room dividers; fix them to the floor', 5, 129, 'checked', 'https://www.ikea.com/de/en/p/kallax-shelving-unit-white-30275861/', 'IKEA', '€129 at IKEA Germany, €149 in Spain'),
    I('BH7', 2, 'hall', 'Coffee table and rug', '', 1, 700, 'estimate', SKR('τραπεζάκι σαλονιού'), 'Skroutz search'),
    I('BH8', 2, 'hall', '85" TV, 4K Mini LED (Samsung QN80F class)', 'On the east wall, about 189 × 108 cm. With a wall mount', 1, 1750, 'checked', 'https://www.alza.hu/85-samsung-qe85qn80f-d12899160.htm', 'Alza.hu', 'Samsung QE85QN80F 636,490 Ft new at Alza (about €1,650); mount about €100'),
    I('BH9', 2, 'hall', 'Steam Machine, 512 GB, with controller', 'Valve’s living-room PC', 1, 1108, 'checked', SKR('Steam Machine'), 'Skroutz search', 'Valve: €1,108 with the Steam Controller, €1,039 without'),
    I('BH10', 2, 'hall', 'PlayStation 5 Pro, 2 TB', '', 1, 899, 'checked', SKR('PS5 Pro'), 'Skroutz search', 'PS5 Pro 2 TB €899'),
    I('BH11', 2, 'hall', 'Extra controllers, so four can play', 'Two DualSense and a second Steam Controller', 1, 250, 'estimate', SKR('DualSense'), 'Skroutz search'),
    I('BT1', 3, 'av', 'Laser projector, 4K: Epson EH-LS12000B', 'In the AV room, through the glass port: about 8.6 m of throw to the 5.4 m screen, within its zoom. About 2,700 lumens, enough for a dark room', 1, 4490, 'checked', SKR('Epson EH-LS12000B'), 'Skroutz search', '€4,490 at French and German home-cinema shops'),
    I('BT2', 3, 'theater', 'Scope screen, 5.4 m wide, 2.39:1, fixed frame', 'About 232" diagonal, as big as the 3 m ceiling allows: 2.26 m tall from 60 cm up. 16:9 shows 4.0 m wide in the middle', 1, 4500, 'estimate', SKR('οθόνη προβολής 2.35:1'), 'Skroutz search'),
    I('BT3', 3, 'av', 'AV receiver, 11 channels: Denon AVC-X6800H', 'In the AV rack: the processor for 7.2.4, its pre-outs to the power amplifiers', 1, 2790, 'checked', SKR('Denon AVC-X6800H'), 'Skroutz search', '€2,790 at a German shop (list €3,500–3,700). The 3D view shows an older Denon’s model'),
    I('BT4', 3, 'theater', 'Front speakers: two towers and a centre', 'Towers either side of the screen, the centre under it', 3, 1000, 'estimate', SKR('ηχείο δαπέδου'), 'Skroutz search'),
    I('BT5', 3, 'theater', 'Surround speakers, side and rear', 'Four on wall brackets: two beside the front sofa, two on the back wall', 4, 400, 'estimate', SKR('ηχείο surround'), 'Skroutz search'),
    I('BT6', 3, 'theater', 'Overhead speakers for Atmos', 'Four on the ceiling: two ahead of the front sofa, two behind the back one', 4, 300, 'estimate', SKR('ηχείο οροφής Atmos'), 'Skroutz search'),
    I('BT7', 3, 'theater', 'Subwoofers, 12" ported', 'Two under the screen, either side of the centre', 2, 1200, 'estimate', SKR('subwoofer 12'), 'Skroutz search'),
    I('BT8', 3, 'theater', 'Black leather sofa, three seats, about 230 cm', 'Four, two by two: two in front, two on the riser behind', 4, 1699, 'checked', 'https://www.boconcept.com/el-gr/', 'BoConcept', 'BoConcept Carmo three-seater in leather from €1,699 (232 cm wide)'),
    I('BT9', 3, 'theater', 'Cables, power conditioning, calibration', 'HDMI fibre to the AV room, speaker cable in the walls, a calibration visit', 1, 1500, 'estimate', SKR('HDMI fiber 15m'), 'Skroutz search'),
    I('BT10', 3, 'av', 'AV rack, 32U, 600 × 800 mm, with fans and a PDU', 'At the far end of the AV room, its front to the door', 1, 700, 'estimate', SKR('rack 32U 600x800'), 'Skroutz search'),
    I('BT11', 3, 'av', 'Power amplifiers, 5 channels each', 'Two: the seven bed channels and the four overhead, so the receiver only processes', 2, 1400, 'estimate', SKR('τελικός ενισχυτής 5 καναλιών'), 'Skroutz search'),
    I('BT12', 3, 'av', 'Rack PC, 4U: media server and player', 'Films and music for the theater; quiet fans, a 4U case on rails', 1, 1800, 'estimate', SKR('rackmount case 4U'), 'Skroutz search'),
    I('BT13', 3, 'av', 'Projection port: laminated acoustic glass, 90 × 60 cm', 'Seals the projector’s noise out of the theater', 1, 450, 'estimate', SKR('ηχομονωτικό τζάμι'), 'Skroutz search'),
    I('BM1', 4, 'music', 'Upright piano with silent system: Yamaha b1 SC3', 'Plays as an acoustic piano, or silent on headphones and into the Mac', 1, 5999, 'checked', SKR('Yamaha b1 SC3'), 'Skroutz search', 'b1 SC3 PE €5,999 in Greece (RRP €7,058); €6,490 in Germany'),
    I('BM2', 4, 'music', 'Mac Studio, M4 Max, 16-core CPU, 64 GB, 2 TB', 'For Logic Pro, large sample libraries and many tracks', 1, 4292, 'checked', 'https://www.bestprice.gr/search?q=Mac+Studio+M4+Max', 'BestPrice search', 'About €4,292 in Greek shops for this build'),
    I('BM3', 4, 'music', '27" 4K monitors', 'Two, on their own stands', 2, 450, 'estimate', SKR('οθόνη 27 4K'), 'Skroutz search'),
    I('BM4', 4, 'music', 'Audio interface, 8 inputs', 'Microphones, the piano’s line out, guitar', 1, 600, 'estimate', SKR('Focusrite Scarlett 18i20'), 'Skroutz search'),
    I('BM5', 4, 'music', 'Bookshelf speakers, pair (Yamaha NS-6490 class), and a small stereo amplifier', 'On the desk either side of the screens', 1, 650, 'estimate', SKR('Yamaha NS-6490'), 'Skroutz search'),
    I('BM6', 4, 'music', 'Logic Pro', 'One-time licence from the Mac App Store', 1, 230, 'list price', 'https://www.apple.com/logic-pro/', 'Apple'),
    I('BM7', 4, 'music', 'Corner desk 225 × 120 cm, headphones with a stand, microphone', 'The L in the south-west corner: its long side on the outside wall', 1, 1300, 'estimate', SKR('γωνιακό γραφείο'), 'Skroutz search'),
    I('BM9', 4, 'music', 'Office chair, keyboard and mouse, the same as at your desk', 'The chair model and the keyboard and mouse from the office', 1, 900, 'estimate', SKR('καρέκλα γραφείου εργονομική'), 'Skroutz search'),
    I('BM8', 4, 'music', 'Acoustic panels, 60 × 60 cm (Vicoustic class)', 'On the walls at the first reflections and behind the desk', 32, 35, 'estimate', SKR('Vicoustic'), 'Skroutz search'),
    I('BK1', 5, 'wc', 'Wall-hung WC with concealed cistern', 'One', 1, 450, 'estimate', SKR('κρεμαστή λεκάνη εντοιχισμένο καζανάκι'), 'Skroutz search'),
    I('BK2', 5, 'wc', 'Vanity with washbasin, tap and mirror', '', 1, 500, 'estimate', SKR('έπιπλο μπάνιου νιπτήρας'), 'Skroutz search'),
    I('BK3', 5, 'storage', 'Steel shelving racks, 50 cm deep, 2 m tall', 'Five on three walls of the storage room', 5, 150, 'estimate', SKR('ραφιέρα μεταλλική 200'), 'Skroutz search'),
    I('BK4', 5, 'kitchen', 'Kitchen, 3 m, with appliances', 'Along the west wall: units and worktop, sink, fridge, oven, hob, dishwasher, extractor', 1, 9000, 'estimate', SKR('κουζίνα έπιπλα 3 μέτρα'), 'Skroutz search'),
    I('BK6', 5, 'kitchen', 'Hot water: heat pump water heater, 200 L', 'For the kitchen and the basins', 1, 1800, 'estimate', SKR('αντλία θερμότητας νερού 200'), 'Skroutz search'),
    I('BR1', 6, 'roof', 'Roof PV panels 620 W, bifacial N-type', `${n} panels = ${kwp} kWp on the rest of the roof, beside the hybrid inverter’s 30 (P9 on the datacenter’s list). East–west tents at 10°, 2382 × 1134 mm each, same as the field`, n, 87, 'checked', 'https://panpower.eu/el/paneia-soleia/8153-astronergy-astro-n7-chsm66rndgf-bh-620w.html', 'PanPower', 'Same panel as the field (F1)'),
    I('BR2', 6, 'roof', 'East–west flat-roof mounting, ballasted (K2 D-Dome class)', 'No holes in the roof: aluminium rails held by concrete ballast. The engineer checks the wind load and the slab', n, 80, 'checked', 'https://www.enfsolar.com/pv/mounting-system-datasheet/8242', 'ENF Solar', 'K2 Dome 6 from €0.128 per Wp, about €79 a panel; budget east–west kits from €0.037 per Wp'),
    I('BR3', 6, 'roof', 'String inverter 25 kW, three-phase, 2 MPPT (Deye SUN-25K-G04)', `East and west strings on separate inputs. Up to about ${Math.round(kwp * 0.7)} kW on a summer day; zero export through F5. In the power room`, 1, 900, 'checked', 'https://panpower.eu/en/inverters/5270-deye-sun-25k-g04-25-kw.html', 'PanPower', '€734 before VAT at PanPower’s Warsaw store, from about €633 on merXu; an older listing asks €2,350'),
    I('BR4', 6, 'roof', 'Roof DC cabling, fuses, surge protection, AC breaker at the main board', '', 1, 1800, 'estimate', SKR('DC καλώδιο φωτοβολταϊκών 6mm'), 'Skroutz search'),
    I('BR5', 6, 'roof', 'Roof solar installation and the change to the HEDNO application', 'Lifting and placing the panels and ballast, wiring, commissioning; adding the roof to the zero-export application with the field', 1, 3500, 'estimate', 'https://www.deddie.gr/en/', 'HEDNO'),
  ];
}

// the lines as last shown on the Building BoM page, with your edits; the defaults until that page has been built
let BLDG_ITEMS = null;
function bldgItems() { return BLDG_ITEMS || bldgItemsFor(bldgDefault()); }

// ---------- Power and room › Building: the floor plan and the roof, drawn from bldgLayout ----------
// Doors swing to this side of their wall: -1 towards smaller x or z, +1 towards larger. The doorway into the hall has no leaf.
const BLDG_SWING = { theater: -1, av: -1, music: -1, wc: -1, kitchen: -1, storage: -1, yard: 1, exit: 1, entry: -1, power: 1, office: 1 };

function bldgPlanSVG(L, roof) {
  const S = 34, M = 46, E = BLDG_EXT, X0 = L.xW - E, X1 = L.xE + E, Z0 = L.BZ - E, Z1 = L.zS + E;
  const W = (X1 - X0) * S + 2 * M, H = (Z1 - Z0) * S + 2 * M + 10;
  const x = v => +(M + (v - X0) * S).toFixed(1), z = v => +(M + (v - Z0) * S).toFixed(1), d = v => +(v * S).toFixed(1);
  const rect = (x0, x1, z0, z1, cls, extra = '') => `<rect x="${x(Math.min(x0, x1))}" y="${z(Math.min(z0, z1))}" width="${d(Math.abs(x1 - x0))}" height="${d(Math.abs(z1 - z0))}" class="${cls}"${extra}/>`;
  const R = id => L.room(id), hall = R('hall'), th = R('theater'), mr = R('music'), wc = R('wc'), k = R('kitchen');
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bldgsvg" role="img" aria-label="${roof ? 'Roof plan: the solar panels in east–west rows over the whole roof' : 'Floor plan of the work-and-play building: theater, music room, WC and kitchen along the west, a 2 m hallway, the datacenter, office and hall'}">`;
  // the footprint in wall colour, the rooms cut out of it: what is left between them are the walls
  s += rect(X0, X1, Z0, Z1, roof ? 'bp-roof' : 'bp-wall');
  if (roof) {
    const yd = R('yard');
    s += rect(yd.x0, yd.x1, Z0, yd.z1, 'bp-room') + rect(yd.x0, yd.x1, Z0, yd.z1, 'bp-outside');
    roof.slots.forEach(q => { s += rect(q.x - roof.tentW / 4, q.x + roof.tentW / 4, q.z - roof.PL / 2, q.z + roof.PL / 2, q.hybrid ? 'bp-pvh' : 'bp-pv'); });
    // the ridge of each tent: east and west halves meet there
    const ridges = {};
    roof.slots.forEach(q => { const v = (q.x + (q.face === 'west' ? 1 : -1) * roof.tentW / 4).toFixed(3), e = ridges[v] || (ridges[v] = [Infinity, -Infinity]); e[0] = Math.min(e[0], q.z - roof.PL / 2); e[1] = Math.max(e[1], q.z + roof.PL / 2); });
    Object.entries(ridges).forEach(([v, [a, b]]) => { s += `<line x1="${x(+v)}" y1="${z(a - 0.3)}" x2="${x(+v)}" y2="${z(b + 0.3)}" class="bp-ridge"/>`; });
    s += `<text x="${x((yd.x0 + yd.x1) / 2)}" y="${z((Z0 + yd.z1) / 2) + 4}" class="bp-t bp-ts" text-anchor="middle">Courtyard</text>`;
  } else {
    L.rooms.forEach(r => {
      const z0 = r.id === 'yard' ? Z0 : r.z0;
      s += rect(r.x0, r.x1, z0, r.z1, 'bp-room') + rect(r.x0, r.x1, z0, r.z1, 'bp-' + r.kind);
    });
    // glass: the server room's wall to the office and the hall's south side
    s += rect(0, L.RW, 0, 0.12, 'bp-glass') + rect(hall.x0, hall.x1, L.zS, L.zS + E, 'bp-glass');
    s += `<line x1="${x(R('yard').x0)}" y1="${z(Z0 + E / 2)}" x2="${x(R('yard').x1)}" y2="${z(Z0 + E / 2)}" class="bp-louvre"/>`;
    // doors: the opening, then the leaf and its swing
    L.doors.forEach(dr => {
      const t = ['exit', 'entry', 'power'].includes(dr.id) ? E / 2 + 0.02 : 0.08; // half the wall, a little over
      const len = dr.b - dr.a, sg = BLDG_SWING[dr.id];
      if (dr.along === 'z') {
        s += rect(dr.at - t, dr.at + t, dr.a, dr.b, 'bp-room');
        if (sg) { const hx = dr.at, hz = dr.a, ex = hx + sg * len; s += `<line x1="${x(hx)}" y1="${z(hz)}" x2="${x(ex)}" y2="${z(hz)}" class="bp-leaf"/><path d="M${x(hx)} ${z(dr.b)} A${d(len)} ${d(len)} 0 0 ${sg > 0 ? 0 : 1} ${x(ex)} ${z(hz)}" class="bp-swing"/>`; }
      } else {
        s += rect(dr.a, dr.b, dr.at - t, dr.at + t, 'bp-room');
        if (sg) { const hx = dr.a, hz = dr.at, ez = hz + sg * len; s += `<line x1="${x(hx)}" y1="${z(hz)}" x2="${x(hx)}" y2="${z(ez)}" class="bp-leaf"/><path d="M${x(dr.b)} ${z(hz)} A${d(len)} ${d(len)} 0 0 ${sg > 0 ? 1 : 0} ${x(hx)} ${z(ez)}" class="bp-swing"/>`; }
      }
    });
    // furniture, where the 3D view puts it
    const f = (x0, x1, z0, z1) => rect(x0, x1, z0, z1, 'bp-furn');
    const px = hall.x0 + 3.1, pz = hall.z0 + 5.3; s += f(px - 1.27, px + 1.27, pz - 0.71, pz + 0.71) + f(px - 1.1, px + 1.1, pz - 0.55, pz + 0.55);
    const gx = hall.x1 - 3.2, gz = hall.z0 + 2.9; s += f(gx - 1.2, gx + 1.2, gz - 0.6, gz + 0.6);
    [-0.8, 0, 0.8].forEach(o => { s += f(gx + o - 0.22, gx + o + 0.22, gz - 1.17, gz - 0.73) + f(gx + o - 0.22, gx + o + 0.22, gz + 0.73, gz + 1.17); });
    [-1.55, 1.55].forEach(o => { s += f(gx + o - 0.22, gx + o + 0.22, gz - 0.22, gz + 0.22); });
    const tz = hall.z0 + 7.9, sx = hall.x1 - 3.4; s += f(sx - 1.25, sx - 0.25, tz - 1.67, tz + 1.67) + f(sx - 0.25, sx + 1.25, tz + 0.67, tz + 1.67) + f(sx, sx + 1.1, tz - 0.75, tz - 0.15);
    s += rect(hall.x1 - 0.1, hall.x1 - 0.02, tz - 0.95, tz + 0.95, 'bp-screen');
    const mx = (th.x0 + th.x1) / 2; s += rect(mx - 2.7, mx + 2.7, th.z0 + 0.1, th.z0 + 0.2, 'bp-screen') + f(th.x0 + 0.05, th.x1 - 1.0, th.z0 + 5.5, th.z0 + 7.7);
    [th.z0 + 4.7, th.z0 + 6.6].forEach(rz => [-1.3, 1.3].forEach(dx => { s += f(mx + dx - 1.15, mx + dx + 1.15, rz - 0.48, rz + 0.48) + f(mx + dx - 0.95, mx + dx + 0.95, rz - 0.4, rz + 0.1); }));
    // 7.2.4: left, centre, right, two subs, four surrounds on the walls (the four overhead are on the ceiling)
    const spk = (cx, cz, w, dd) => rect(cx - w / 2, cx + w / 2, cz - dd / 2, cz + dd / 2, 'bp-screen');
    s += spk(mx - 3.08, th.z0 + 0.5, 0.34, 0.45) + spk(mx + 3.08, th.z0 + 0.5, 0.34, 0.45) + spk(mx, th.z0 + 0.35, 0.55, 0.22) + spk(mx - 1.7, th.z0 + 0.4, 0.4, 0.5) + spk(mx + 1.7, th.z0 + 0.4, 0.4, 0.5);
    s += spk(th.x0 + 0.17, th.z0 + 4.7, 0.3, 0.3) + spk(th.x1 - 0.17, th.z0 + 4.7, 0.3, 0.3) + spk(mx - 1.6, th.z1 - 0.17, 0.3, 0.3) + spk(mx + 1.6, th.z1 - 0.17, 0.3, 0.3);
    // the AV room: the projector behind its glass port, the 32U rack at the far end
    const av = R('av'), pt = L.port;
    s += rect(pt.a, pt.b, pt.at - 0.06, pt.at + 0.06, 'bp-glass') + f(mx - 0.32, mx + 0.32, av.z0 + 0.06, av.z0 + 0.62) + f(av.x0 + 0.02, av.x0 + 0.82, (av.z0 + av.z1) / 2 - 0.3, (av.z0 + av.z1) / 2 + 0.3);
    // the cube bookshelves: an L round the lounge, and one on the office's west wall
    const nsX = hall.x1 - 4.9, ewZ = hall.z0 + 5.0, of = R('office');
    s += f(nsX - 0.2, nsX - 0.2 + 2.94, ewZ - 0.2, ewZ + 0.2) + f(nsX - 0.2, nsX + 0.2, ewZ + 0.2, ewZ + 3.14) + f(of.x0 + 0.01, of.x0 + 0.41, (of.z0 + of.z1) / 2 - 0.735, (of.z0 + of.z1) / 2 + 0.735);
    s += f(mr.x1 - 2.75, mr.x1 - 1.25, mr.z0 + 0.1, mr.z0 + 0.75);
    // the corner desk: its long side on the outside wall, its return along the south wall; the chair at the long side
    s += f(mr.x0 + 0.02, mr.x0 + 0.62, mr.z1 - 2.27, mr.z1 - 0.02) + f(mr.x0 + 0.62, mr.x0 + 1.22, mr.z1 - 0.62, mr.z1 - 0.02) + f(mr.x0 + 0.77, mr.x0 + 1.27, mr.z1 - 1.58, mr.z1 - 1.08);
    s += f(wc.x0 + 0.1, wc.x0 + 0.65, wc.z0 + 0.83, wc.z0 + 1.21) + f(wc.x0 + 0.9, wc.x0 + 1.7, wc.z0 + 0.05, wc.z0 + 0.5);
    s += f(k.x0 + 0.02, k.x0 + 0.66, (k.z0 + k.z1) / 2 - 1.48, (k.z0 + k.z1) / 2 + 1.48);
    const st = R('storage'); s += f(st.x0 + 0.02, st.x0 + 0.52, st.z0 + 0.3, st.z1 - 0.3) + f(st.x0 + 0.6, st.x1 - 0.2, st.z0 + 0.02, st.z0 + 0.52) + f(st.x0 + 0.6, st.x1 - 0.2, st.z1 - 0.52, st.z1 - 0.02);
    // labels
    const label = (r, name, sub) => {
      const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, tall = (r.z1 - r.z0) > 3 * (r.x1 - r.x0);
      const tr = tall ? ` transform="rotate(-90 ${x(cx)} ${z(cz)})"` : '';
      return `<g${tr}><text x="${x(cx)}" y="${z(cz) - 3}" class="bp-t bp-tb" text-anchor="middle">${esc(name)}</text><text x="${x(cx)}" y="${z(cz) + 12}" class="bp-t bp-ts" text-anchor="middle">${esc(sub)}</text></g>`;
    };
    const dim = r => `${(r.x1 - r.x0).toFixed(1)} × ${(r.z1 - r.z0).toFixed(1)} m`;
    const at = (r, dz) => ({ x0: r.x0, x1: r.x1, z0: r.z0 + dz, z1: r.z0 + dz });
    s += label(at(th, 2.6), 'Home theater', dim(th)) + label(at(mr, 2.2), 'Music room', dim(mr)) + label({ x0: av.x0 + 1.2, x1: mx - 0.4, z0: av.z0 + 0.95, z1: av.z0 + 0.95 }, 'AV room', 'rack, projector') + label({ x0: wc.x0 + 0.5, x1: wc.x1, z0: wc.z0 + 1.45, z1: wc.z0 + 1.45 }, 'WC', dim(wc)) + label({ x0: k.x0 + 0.6, x1: k.x1, z0: k.z0 + 2.3, z1: k.z0 + 2.3 }, 'Kitchen', dim(k)) + label(R('pass'), 'Passage', '1 m wide') + label(R('storage'), 'Storage', dim(R('storage')));
    s += label(R('hallway'), 'Hallway, 2 m', `${(R('hallway').z1 - R('hallway').z0).toFixed(1)} m long`);
    s += label({ x0: R('yard').x0, x1: R('yard').x1, z0: Z0, z1: 0 }, 'Courtyard', 'open air');
    // the server room's outdoor AC units, outside its north wall behind the hot side, three to a row
    const nu = bldgUnits(), cols = Math.min(3, nu);
    for (let c = 0; c < cols; c++) { const ux = L.RW / 2 + (c - (cols - 1) / 2) * 1.1; s += f(ux - 0.5, ux + 0.5, Z0 - 0.42, Z0 - 0.06); }
    s += `<text x="${x(L.RW / 2)}" y="${z(Z0 - 0.42) - 6}" class="bp-t bp-ts" text-anchor="middle">${nu} outdoor AC units, ${Math.ceil(nu / 3)} high</text>`;
    s += label(R('dc'), 'Datacenter', 'Room page') + label(R('power'), 'Power', 'room') + label(R('office'), 'Office', dim(R('office')));
    s += label(at(hall, 9.6), 'Hall', dim(hall));
  }
  // overall sizes and north
  const dy = z(Z1) + 22, dx = x(X0) - 22;
  s += `<line x1="${x(X0)}" y1="${dy}" x2="${x(X1)}" y2="${dy}" class="bp-dim"/><line x1="${x(X0)}" y1="${dy - 5}" x2="${x(X0)}" y2="${dy + 5}" class="bp-dim"/><line x1="${x(X1)}" y1="${dy - 5}" x2="${x(X1)}" y2="${dy + 5}" class="bp-dim"/>`;
  s += `<text x="${(x(X0) + x(X1)) / 2}" y="${dy + 16}" class="bp-t bp-ts" text-anchor="middle">${(X1 - X0).toFixed(2)} m</text>`;
  s += `<line x1="${dx}" y1="${z(Z0)}" x2="${dx}" y2="${z(Z1)}" class="bp-dim"/><line x1="${dx - 5}" y1="${z(Z0)}" x2="${dx + 5}" y2="${z(Z0)}" class="bp-dim"/><line x1="${dx - 5}" y1="${z(Z1)}" x2="${dx + 5}" y2="${z(Z1)}" class="bp-dim"/>`;
  s += `<text x="${dx - 8}" y="${(z(Z0) + z(Z1)) / 2}" class="bp-t bp-ts" text-anchor="middle" transform="rotate(-90 ${dx - 8} ${(z(Z0) + z(Z1)) / 2})">${(Z1 - Z0).toFixed(2)} m</text>`;
  s += `<g transform="translate(${W - 26} 22)"><path d="M0 -12 L6 6 L0 2 L-6 6 Z" class="bp-north"/><text x="0" y="20" class="bp-t bp-tb" text-anchor="middle">N</text></g>`;
  return s + '</svg>';
}

function initBldg() {
  const host = document.getElementById('bldg');
  if (!host) return;
  const L = bldgDefault(), rf = L.roof, R = id => L.room(id);
  const area = r => (r.x1 - r.x0) * (r.z1 - r.z0);
  const yearRoof = Math.round(rf.kwp * 1350);
  const what = {
    theater: 'A 5.4 m scope screen, 7.2.4 Atmos speakers and two subs, four black leather three-seaters two by two, the back two on a riser; layered LED lighting, and a light panel whose lights-off starts the projector. Room within a room',
    av: 'The projector behind a glass port into the theater, so its fans stay out of the room; the 32U AV rack with the receiver, amplifiers and a media PC',
    music: 'Silent upright piano; a corner desk with the Mac Studio, two 27" screens, Yamaha speakers, headphones, the office’s keyboard, mouse and chair; acoustic panels. Isolated like the theater',
    wc: 'One wall-hung WC and a basin',
    pass: 'A 1 m passage from the hallway, between the WC and the kitchen, to the storage room',
    kitchen: '3 m of units along the west wall with the appliances',
    storage: 'Steel shelving on three walls; reached by its own passage from the hallway',
    hallway: 'Joins the theater, AV room, music room, WC, kitchen and the storage passage to the hall through a 1.6 m opening; a door to the courtyard',
    yard: 'Open to the sky behind a timber screen. Free now that the outdoor units are on the north wall',
    dc: 'The glass server room, unchanged: see the Room page',
    power: 'Main board, battery transfer switch, hybrid inverter and its battery, the roof inverter, the bypass. Its own door outside',
    office: 'The desk facing the far wall, as on the Room page; a cube bookshelf on the west wall',
    hall: '8 ft pool table, the oak games table for D&D and board games, the corner sofa facing the 85" TV with the Steam Machine and the PS5, cube bookshelves round the lounge. Glass to the south, the front door on the east',
  };
  host.innerHTML = `
    <h2>The building</h2>
    <p class="note">The work-and-play building in the field, separate from the house. The office and the datacenter are exactly as on the Room page; round them a 2 m hallway down the west side to the home theater, its AV room, the music room, the WC and the kitchen (with a storage room behind them), the hall to the south, a power room to the east and an open courtyard to the west. The server room’s outdoor AC units hang on the outside of its north wall, behind the hot side. One storey, 3 m ceilings, a flat roof covered in solar. To scale, north up; walk through it on the <a class="lnk" href="#room3d">3D view</a>.</p>
    <div class="cards">
      <div class="card"><div class="k">Floor area</div><div class="v">${Math.round(L.area)} m²</div><div class="s">Inside the outer walls, less the open-air courtyard. ${(L.xE - L.xW + 2 * BLDG_EXT).toFixed(1)} × ${(L.zS - L.BZ + 2 * BLDG_EXT).toFixed(1)} m outside</div></div>
      <div class="card"><div class="k">Roof solar</div><div class="v">${rf.total} kWp</div><div class="s">${rf.slots.length} panels: 30 × 450 W for the hybrid inverter (13.5 kWp) and ${rf.extra} × 620 W on their own 25 kW inverter (${rf.kwp} kWp, about ${yearRoof.toLocaleString('en-GB')} kWh a year)</div></div>
      <div class="card"><div class="k">Building, one-time</div><div class="v" id="bldg-total">${eur(BLDG_TOTALS.once)}</div><div class="s">Shell, fit-out, rooms and roof solar, from the <a class="lnk" href="#bldgbom">Building BoM</a>. The datacenter is on its own list</div></div>
    </div>
    <div class="diagram">${bldgPlanSVG(L)}</div>
    ${legendHTML([['Work: datacenter, power room, office', '#0f6e56'], ['Play: hall, theater, music room', '#7a4fb0'], ['Service: hallway, AV room, WC, kitchen, storage', '#8a8f86'], ['Glass', '#4aa3c7'], ['Furniture, as in the 3D view', '#5f6459', true]])}
    <h2>Rooms</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Room</th><th class="num">Size</th><th class="num">Area</th><th>What is in it</th></tr></thead><tbody>
      ${L.rooms.map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="num">${(r.x1 - r.x0).toFixed(2)} × ${(r.z1 - r.z0).toFixed(2)} m</td><td class="num">${area(r).toFixed(1)} m²</td><td>${esc(what[r.id] || '')}</td></tr>`).join('')}
    </tbody></table></div>
    <h2>Roof</h2>
    <p class="note">Every panel on the roof: east–west tents at 10°, 30 cm walkways between them, 1 m clear of the edge and of the open courtyard. Low tents keep the wind load down and need no holes in the roof; the panels sit on ballast. The 30 next to the power room are the hybrid inverter’s (P9 on the datacenter’s list); the rest are 620 W panels, the same as the field, on a 25 kW inverter in the power room (BR1–BR3 on the Building BoM). The Power page counts them with the field.</p>
    <div class="diagram">${bldgPlanSVG(L, rf)}</div>
    ${legendHTML([['Hybrid inverter, 30 × 450 W', '#0f6e56'], [`Roof array, ${rf.extra} × 620 W`, '#2f7fd0'], ['Ridge of each tent', '#5f6459', true]])}`;
}
VIEW_INITS.push(initBldg);
