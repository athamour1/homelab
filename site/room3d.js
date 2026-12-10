// 3D view tab: the server room in three.js, built from the Room and Racks pages. three.js (vendor/three) and the scene
// (room3d-scene.js) load only when this tab is opened, so the rest of the page stays light.
let r3d = null, r3dLoading = null, r3dCut = false, r3dAir = false, r3dKey = '';
// what the scene depends on: the room's sizes and positions, and the AI switch
const r3dKeyNow = () => JSON.stringify([AI_ON, typeof roomS !== 'undefined' && roomS ? roomS : null]);

function initRoom3d() {
  const host = document.getElementById('room3d');
  if (!host) return;
  if (!host.dataset.built) {
    host.dataset.built = '1';
    host.innerHTML = `
      <h2>3D view</h2>
      <div class="r3d-wrap" id="r3d-wrap">
      <div class="r3d-scrim" id="r3d-scrim"></div>
      <div class="tools r3d-tools" id="r3d-tools">
        <div class="r3d-dhead"><b>3D view</b><button type="button" class="r3d-x" id="r3d-menux" aria-label="Close the menu">×</button></div>
        <span class="lbl">View</span>
        ${[['Server room', [['glass', 'Through the glass'], ['cold', 'Cold side'], ['hot', 'Hot side'], ['above', 'From above'], ['desk', 'Your desk']]],
          ['Building', [['hall', 'Hall'], ['theater', 'Theater'], ['av', 'AV room'], ['music', 'Music room'], ['building', 'Whole building']]],
          ['Underground', [['basement', 'Basement'], ['tunnel', 'Tunnel to the north house'], ['bunker', 'Bunker']]],
          ['Houses', [['nhOut', 'North house'], ['nhLiving', 'North house: living room'], ['nhKitchen', 'North house: kitchen and dining'], ['nhBedroom', 'North house: main bedroom'], ['nhBasement', 'North house: basement'], ['ehOut', 'East house'], ['sehOut', 'South-east house']]],
          ['Outside', [['outside', 'Outside'], ['plot', 'The plot'], ['solar', 'Solar fields'], ['generator', 'Generator and battery']]]]
          .map(([cat, vs]) => `<details class="r3d-cat"><summary>${cat}</summary><div class="r3d-pop">${vs.map(([v, t]) => `<button type="button" data-r3v="${v}"${v === 'glass' ? ' class="on"' : ''}>${t}</button>`).join('')}</div></details>`).join('')}
        <button type="button" id="r3d-walk" aria-pressed="false">Walk in</button>
        <span class="lbl">Show</span>
        <button type="button" id="r3d-cut" aria-pressed="false">Lift the ceiling</button>
        <button type="button" id="r3d-air" aria-pressed="false">Airflow</button>
        <button type="button" id="r3d-sound" aria-pressed="true">Sound on</button>
        <button type="button" id="r3d-lights" aria-pressed="true">Lights on</button>
        <button type="button" id="r3d-statb" aria-pressed="false"><span class="r3d-dot ok" id="r3d-statdot"></span>Status</button>
        <button type="button" id="r3d-full">Full screen</button>
        <span class="r3d-keys" id="r3d-keys"></span>
      </div>
      <div class="r3d-stage" id="r3d-stage"><button type="button" class="r3d-menu" id="r3d-menu" aria-expanded="false" aria-controls="r3d-tools"><span class="r3d-burger" aria-hidden="true"></span>Menu<span class="r3d-dot ok" id="r3d-menudot"></span></button><div class="r3d-thint" id="r3d-thint" hidden><span>Left thumb: walk</span><span>Right thumb: look · tap to open</span></div><div class="r3d-msg" id="r3d-msg"><div class="r3d-load" role="progressbar" aria-label="Loading the 3D view" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="r3d-loadbar"><span>Loading the 3D view…</span><b id="r3d-pct">0 %</b><div class="r3d-bar"><i id="r3d-barf"></i></div></div></div><button type="button" class="r3d-credb" id="r3d-credb" aria-expanded="false" aria-controls="r3d-cred">Credits</button><div class="r3d-cred" id="r3d-cred" hidden><div class="r3d-sh"><b>Credits</b><button type="button" class="r3d-x" id="r3d-credx" aria-label="Close the credits">×</button></div><p>Rendered live in your browser with <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a>.</p><p>Office chair: <a href="https://sketchfab.com/3d-models/office-chair-5cd859cd7b9a430db0195af2ba89949b" target="_blank" rel="noopener">“Office Chair”</a> by <a href="https://sketchfab.com/crow.bite" target="_blank" rel="noopener">crow</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, turned, textures made smaller.</p><p>Floor speakers: <a href="https://sketchfab.com/3d-models/floor-speaker-ea609e92874543cabc18a998f8f82b9a" target="_blank" rel="noopener">“Floor Speaker”</a> by <a href="https://sketchfab.com/SaySaen" target="_blank" rel="noopener">SaySaen</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, plain colours.</p><p>PC case: <a href="https://sketchfab.com/3d-models/computer-case-8045cef3e518423da39cf07aed6ceab5" target="_blank" rel="noopener">“Computer Case”</a> by <a href="https://sketchfab.com/Astrien" target="_blank" rel="noopener">Astrien</a>, <a href="http://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, non-commercial use only; resized, plain front.</p><p>Keyboard: <a href="https://sketchfab.com/3d-models/keyboard-d9b44b0f7de74c0491320487c9bbc762" target="_blank" rel="noopener">“Keyboard”</a> by <a href="https://sketchfab.com/Maxime66410" target="_blank" rel="noopener">Maxime66410</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, textures made smaller.</p><p>Mouse: <a href="https://sketchfab.com/3d-models/logitech-mx-master-2s-danish-blends-e8f3235951934a01aba4e0ee3de72e71" target="_blank" rel="noopener">“Logitech MX master 2S (@danish_blends)”</a> by <a href="https://sketchfab.com/danish_blends" target="_blank" rel="noopener">danish_blends</a>, <a href="http://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>, non-commercial use only; resized and simplified.</p><p>Pool table: <a href="https://sketchfab.com/3d-models/pool-table-4dcb0e9d6802443fb4f8ea8ff79c2dc4" target="_blank" rel="noopener">“Pool Table”</a> by <a href="https://sketchfab.com/Badboy17Aiden" target="_blank" rel="noopener">Pieter Ferreira</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; legs shortened to a real table’s height, cue left out, resized.</p><p>Corner sofa: <a href="https://sketchfab.com/3d-models/sofa-48-fcf3d141539245969e78026f2d70d6f3" target="_blank" rel="noopener">“Sofa 48”</a> by <a href="https://sketchfab.com/Augusto.Angulo" target="_blank" rel="noopener">Augusto.Angulo</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>Theater sofas: <a href="https://sketchfab.com/3d-models/leather-black-sofa-312d1d36a2624d0594d282828f562d9e" target="_blank" rel="noopener">“Leather Black Sofa”</a> by <a href="https://sketchfab.com/dimipe" target="_blank" rel="noopener">DimitraPe</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; cushions left out, resized.</p><p>Bookshelves: <a href="https://sketchfab.com/3d-models/square-shelves-single-650d03e7e33c4de09c577f573c8cca86" target="_blank" rel="noopener">“Square shelves single”</a> by <a href="https://sketchfab.com/sousinho" target="_blank" rel="noopener">Sousinho</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, drawn books added.</p><p>Piano: <a href="https://sketchfab.com/3d-models/dusty-old-piano-abdb095ac525489a92236227f72631c4" target="_blank" rel="noopener">“Dusty old piano”</a> by <a href="https://sketchfab.com/kird3rf" target="_blank" rel="noopener">Fredrik</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, textures made smaller.</p><p>Acoustic foam: <a href="https://sketchfab.com/3d-models/vicoustic-acoustic-foam-af13c72f66514d9aaa07a0c0974d63b3" target="_blank" rel="noopener">“Vicoustic acoustic Foam”</a> by <a href="https://sketchfab.com/Surub" target="_blank" rel="noopener">Surub</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, repeated across the walls.</p><p>Games table: <a href="https://sketchfab.com/3d-models/oak-dinner-table-5b8c378e63f04df7b344298e638562f5" target="_blank" rel="noopener">“Oak dinner table”</a> by <a href="https://sketchfab.com/kursive" target="_blank" rel="noopener">kursive</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, textures made smaller.</p><p>WC: <a href="https://sketchfab.com/3d-models/wc-lowpoly-5e87752d56cd45bebaeac48ba934aaa4" target="_blank" rel="noopener">“WC Lowpoly”</a> by <a href="https://sketchfab.com/sskjellestad" target="_blank" rel="noopener">sskjellestad</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, textures made smaller.</p><p>Washbasin: <a href="https://sketchfab.com/3d-models/lavabo-wc-04-fe86f71fab284dceb778d8a85268a461" target="_blank" rel="noopener">“LAVABO WC 04”</a> by <a href="https://sketchfab.com/kimlong070809" target="_blank" rel="noopener">kimlong070809</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>Kitchen: <a href="https://sketchfab.com/3d-models/kitchen-cb9adc6839ba42b09cbc34aa89410e43" target="_blank" rel="noopener">“Kitchen”</a> by <a href="https://sketchfab.com/3DDomino" target="_blank" rel="noopener">3DDomino</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>PS5: <a href="https://sketchfab.com/3d-models/ps5-gta-vi-67f69f32bfeb4c45935683bf09bd12a9" target="_blank" rel="noopener">“Ps5 & Gta VI -”</a> by <a href="https://sketchfab.com/vmmaniac" target="_blank" rel="noopener">Roberto Domínguez</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>Steam Machine: <a href="https://sketchfab.com/3d-models/steam-machine-controller-c1fcf77d71984c11818a5e2412816705" target="_blank" rel="noopener">“Steam Machine + Controller”</a> by <a href="https://sketchfab.com/dark_igorek" target="_blank" rel="noopener">dark_igorek</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>AV receiver: <a href="https://sketchfab.com/3d-models/denon-avr-x3400h-93c8fd6ec4794bc39dff457cd2a4268b" target="_blank" rel="noopener">“Denon AVR-X3400H”</a> by <a href="https://sketchfab.com/polysprite" target="_blank" rel="noopener">Polysprite</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>Outdoor AC units: <a href="https://sketchfab.com/3d-models/a14-air-conditioners-4195a384e97447519d2af48dc116a8b1" target="_blank" rel="noopener">“A14_air_conditioners”</a> by <a href="https://sketchfab.com/PVE-visp" target="_blank" rel="noopener">PVE-visp</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized, repeated.</p><p>Theater speakers: <a href="https://sketchfab.com/3d-models/part-1-optimized-speakers-pack-1e0403a0e5044a0395e4b4fa9325a872" target="_blank" rel="noopener">“Part 1 - Optimized Speakers Pack”</a> by <a href="https://sketchfab.com/DaneiixSkibidi" target="_blank" rel="noopener">Daneiix</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; split into its four speakers, resized.</p><p>Theater subwoofers: <a href="https://sketchfab.com/3d-models/sub-ported-speaker-896e1cb66ca042a8b3504792c9008a29" target="_blank" rel="noopener">“Sub Ported Speaker”</a> by <a href="https://sketchfab.com/whutdaheckisgoingononyouon" target="_blank" rel="noopener">Skibidi maker</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, resized.</p><p>Wall air conditioners: <a href="https://sketchfab.com/3d-models/conditioner-slide-dc-09ac70d323694899b9ac9133f2e1e64d" target="_blank" rel="noopener">“conditioner Slide DC”</a> by <a href="https://sketchfab.com/rk_m" target="_blank" rel="noopener">rk_m</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, the two big ones scaled up and tinted black.</p><p>Arcade cabinets: <a href="https://sketchfab.com/3d-models/defender-arcade-9e656531a0ea4b6595d2337a4006a552" target="_blank" rel="noopener">“Defender Arcade”</a> by <a href="https://sketchfab.com/delinx" target="_blank" rel="noopener">Delinx</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; textures made smaller, repeated.</p><p>Sim racing rig: <a href="https://sketchfab.com/3d-models/racing-simulator-4-f240273fec7745dda163a96728667fdb" target="_blank" rel="noopener">“racing simulator 4”</a> by <a href="https://sketchfab.com/daffa.padrih" target="_blank" rel="noopener">daffa.padrih</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, textures made smaller.</p><p>Indoor doors: <a href="https://sketchfab.com/3d-models/wooden-indoor-door-02091f6a9adc477995bc3a872cb9b398" target="_blank" rel="noopener">“Wooden Indoor Door”</a> by <a href="https://sketchfab.com/som4body" target="_blank" rel="noopener">som4body</a>, <a href="http://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>, non-commercial use only; leaf and frame stretched to each doorway, textures made smaller.</p><p>Outside doors: <a href="https://sketchfab.com/3d-models/door-9b330194983d4393b76b0f28e07b6ec4" target="_blank" rel="noopener">“door”</a> by <a href="https://sketchfab.com/hari.om.god" target="_blank" rel="noopener">Arun Tiwari</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, stretched to each doorway.</p><p>Radio tower: <a href="https://sketchfab.com/3d-models/radio-tower-antenna-f49da5481d914ab485459b9d7c5dde93" target="_blank" rel="noopener">“Radio tower Antenna.”</a> by <a href="https://sketchfab.com/ocelotlmx" target="_blank" rel="noopener">ocelotlmx</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, texture made smaller.</p><p>House plants: <a href="https://www.blenderkit.com/asset-gallery-detail/669423c5-21b7-420f-93cc-a7c8767df302/" target="_blank" rel="noopener">“Home plant”</a> by Georgy Uvarov, from BlenderKit (Royalty Free licence); simplified, texture made smaller.</p><p>Popcorn machine: <a href="https://sketchfab.com/3d-models/popcorn-machine-c1990ffd11fe407ebd7da837272deb4f" target="_blank" rel="noopener">“Popcorn Machine”</a> by <a href="https://sketchfab.com/Jared64" target="_blank" rel="noopener">Jared64</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, textures made smaller, plain glass.</p><p>Projector: <a href="https://sketchfab.com/3d-models/digital-cinema-projector-10161309bfd548d8be044c57d7975e2c" target="_blank" rel="noopener">“Digital Cinema Projector”</a> by <a href="https://sketchfab.com/connorwassall" target="_blank" rel="noopener">Connor Wassall</a>, Sketchfab Standard licence; simplified, texture made smaller.</p><p>Olive trees and cypresses: <a href="https://poly.pizza/m/cKHksYy9jPk" target="_blank" rel="noopener">“Olive tree”</a> and <a href="https://poly.pizza/m/eUQDPAFMQfv" target="_blank" rel="noopener">“Cypress Tree”</a> by Poly by Google, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>; resized, repeated.</p><p>Garden plants: <a href="https://sketchfab.com/3d-models/6b83a641afee45a0940031b43f47ac24" target="_blank" rel="noopener">“Realistic HD Lemon tree (26/30)”</a>, <a href="https://sketchfab.com/3d-models/06e6138cbbf145479399c100f448890f" target="_blank" rel="noopener">“Realistic HD Common fig tree (21/30)”</a>, <a href="https://sketchfab.com/3d-models/e38e97f7b3db4f76ac7b42970d51837e" target="_blank" rel="noopener">“Realistic HD Mediterranean fan palm (16/30)”</a>, <a href="https://sketchfab.com/3d-models/bb40726ab80a4d529aa283fcc9ef255e" target="_blank" rel="noopener">“Realistic HD Mexican orange blossom (6/10)”</a>, <a href="https://sketchfab.com/3d-models/d672d67572e9419ebc2317a3016e8612" target="_blank" rel="noopener">“Realistic HD Barbary fig (13/54)”</a> by <a href="https://sketchfab.com/PlantCatalog" target="_blank" rel="noopener">PlantCatalog</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; simplified, textures made smaller, resized and repeated.</p><p>Generator: <a href="https://sketchfab.com/3d-models/power-generator-thing-0fd0fdbd068d45ff9fd076ba5bf36a9f" target="_blank" rel="noopener">“Power Generator thing”</a> by <a href="https://sketchfab.com/tboiston" target="_blank" rel="noopener">tboiston</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized, texture made smaller.</p><p>Coffee table: <a href="https://sketchfab.com/3d-models/coffee-table-664a3190da6b4ee08c4f1d5d79e2a20e" target="_blank" rel="noopener">“Coffee Table”</a> by <a href="https://sketchfab.com/JrMadMan" target="_blank" rel="noopener">JrMadMan</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; made lower, texture made smaller.</p><p>TV stand: <a href="https://sketchfab.com/3d-models/tv-stand-f6b71d3807d74be69b46cb7b2f2743ad" target="_blank" rel="noopener">“TV Stand”</a> by <a href="https://sketchfab.com/Mraz3D" target="_blank" rel="noopener">Blaž Mraz</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; resized.</p><p>Board game: <a href="https://sketchfab.com/3d-models/ventis-mare-boardgame-22162e99dc814a14a084c61898053395" target="_blank" rel="noopener">“Ventis Mare Boardgame”</a> by <a href="https://sketchfab.com/distudios_" target="_blank" rel="noopener">DIStudios</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; textures made smaller.</p><p>Morse key: “Morse-Vail Telegraph Key”, a 3D scan by the Smithsonian Institution, National Museum of American History (<a href="https://archive.org/details/morse-telegraph-key-150k-4096-obj" target="_blank" rel="noopener">archive.org copy</a>), CC0; simplified, texture made smaller.</p><p>Handheld radio: <a href="https://poly.pizza/m/3ti6jnq4VAJ" target="_blank" rel="noopener">“Walkie talkie”</a> by Poly by Google, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>; resized.</p><p>Desk microphone: <a href="https://poly.pizza/m/yqbacXdPsg" target="_blank" rel="noopener">“Mic”</a> by iPoly3D, CC0; resized.</p><p>Radio shack workbenches: <a href="https://sketchfab.com/3d-models/workbench-low-poly-01c0b5991ad448ed917845df202867c2" target="_blank" rel="noopener">“Workbench Low-poly”</a> by <a href="https://sketchfab.com/MaX3Dd" target="_blank" rel="noopener">MaX3Dd</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; stretched to bench height, repeated.</p><p>Studio desk: “La Jarre à Son – Home Studio Desk 2023”, from Sketchfab; textures made smaller, lights left out.</p><p>Sky: <a href="https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky" target="_blank" rel="noopener">“Kloofendal 48d Partly Cloudy (Pure Sky)”</a> by Greg Zaal and Jarod Guest, Poly Haven, CC0; made smaller.</p><p>Music from the speakers: “Jazz Upbeat” by StudioKolomna.</p></div><div class="r3d-tip" id="r3d-tip" hidden></div><div class="r3d-cross" id="r3d-cross" hidden></div><div class="r3d-status" id="r3d-status" hidden></div><div class="r3d-card" id="r3d-card" hidden></div><div class="r3d-office" id="r3d-office" hidden role="dialog" aria-label="Office lights"></div><div class="r3d-pause" id="r3d-pause" hidden><b>Click to keep walking</b><span>Or pick a view above to stop</span></div></div>
      </div>`;
    host.querySelectorAll('[data-r3v]').forEach(b => b.addEventListener('click', () => {
      host.querySelectorAll('[data-r3v]').forEach(x => x.classList.toggle('on', x === b));
      b.closest('details').open = false;
      if (r3d) r3d.setView(b.dataset.r3v);
    }));
    // one category menu open at a time; a click anywhere else closes it
    const cats = [...host.querySelectorAll('.r3d-cat')];
    cats.forEach(d => d.addEventListener('toggle', () => { if (d.open) cats.forEach(o => { if (o !== d) o.open = false; }); }));
    document.addEventListener('click', ev => { if (!ev.target.closest('.r3d-cat')) cats.forEach(d => { d.open = false; }); });
    document.getElementById('r3d-walk').addEventListener('click', () => { if (r3d) { r3d.sound.gesture(); r3d.walk(!r3d.walking()); } });
    document.getElementById('r3d-lights').addEventListener('click', () => { if (r3d) r3d.setLights(!r3d.lights()); });
    const statB = document.getElementById('r3d-statb');
    statB.addEventListener('click', () => {
      const p = document.getElementById('r3d-status'); p.hidden = !p.hidden; statB.setAttribute('aria-pressed', !p.hidden);
      if (r3d) r3dStatus(r3d.status());
    });
    document.getElementById('r3d-status').addEventListener('click', ev => {
      const b = ev.target.closest('[data-r3s]'); if (!b || !r3d) return;
      if (b.dataset.r3s === 'clear') r3d.clearStatus();
      if (b.dataset.r3s === 'lights') r3d.setLights(!r3d.lights());
      if (b.dataset.r3s === 'close') { document.getElementById('r3d-status').hidden = true; statB.setAttribute('aria-pressed', false); }
    });
    const sndB = document.getElementById('r3d-sound');
    r3dSoundLabel(r3dSoundPref());
    sndB.addEventListener('click', () => { if (!r3d) return; r3d.sound.gesture(); r3dSoundLabel(r3d.sound.toggle()); });
    document.addEventListener('visibilitychange', () => { if (!r3d) return; if (document.hidden) r3d.sound.pause(); else if (location.hash === '#room3d') r3d.sound.resume(); });
    r3dMode({ mode: 'orbit' });
    const cutB = document.getElementById('r3d-cut'), airB = document.getElementById('r3d-air');
    cutB.addEventListener('click', () => { r3dCut = !r3dCut; cutB.setAttribute('aria-pressed', r3dCut); if (r3d) r3d.setCut(r3dCut); });
    airB.addEventListener('click', () => { r3dAir = !r3dAir; airB.setAttribute('aria-pressed', r3dAir); if (r3d) r3d.setAir(r3dAir); });
    // Full screen takes the buttons along: the wrapper around the toolbar and the view goes full screen, not the view alone.
    const wrap = document.getElementById('r3d-wrap'), fullB = document.getElementById('r3d-full');
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const isFull = () => fsEl() === wrap || wrap.classList.contains('max');
    const fullLabel = () => { fullB.textContent = isFull() ? 'Exit full screen' : 'Full screen'; fullB.setAttribute('aria-pressed', isFull()); };
    const focusView = () => { const c = wrap.querySelector('canvas'); if (c) c.focus({ preventScroll: true }); };
    fullB.addEventListener('click', () => {
      if (wrap.classList.contains('max')) { wrap.classList.remove('max'); fullLabel(); return; }
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const go = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      const fallback = () => { wrap.classList.add('max'); fullLabel(); focusView(); };
      try { const p = go ? go.call(wrap) : null; if (!go) fallback(); else if (p && p.then) p.then(focusView, fallback); else focusView(); } catch (e) { fallback(); }
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, fullLabel));
    const offM = document.getElementById('r3d-office');
    offM.addEventListener('click', ev => {
      const b = ev.target.closest('[data-r3o], [data-r3p]'); if (!b || !r3d) return;
      if (b.dataset.r3o === 'close') { offM.hidden = true; return; }
      if (b.dataset.r3o === 'lights') r3dLights({ lights: !r3dLights().lights });
      if (b.dataset.r3o === 'strip') r3dLights({ strip: !r3dLights().strip });
      if (b.dataset.r3p) r3dLights({ strip: true, rgb: b.dataset.r3p.split(',').map(Number) });
      r3dOfficeSync();
    });
    offM.addEventListener('input', ev => {
      if (!r3d || !ev.target.matches('input[data-r3k]')) return;
      r3dLights({ strip: true, rgb: [...offM.querySelectorAll('input[data-r3k]')].map(x => +x.value) }); r3dOfficeSync();
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !offM.hidden) offM.hidden = true; });
    const credB = document.getElementById('r3d-credb'), cred = document.getElementById('r3d-cred');
    const credits = on => { cred.hidden = !on; credB.setAttribute('aria-expanded', on); };
    credB.addEventListener('click', () => credits(cred.hidden));
    document.getElementById('r3d-credx').addEventListener('click', () => credits(false));
    // On a phone the toolbar is a drawer behind the Menu button over the view; any button in it closes it again.
    const menuB = document.getElementById('r3d-menu'), tools = document.getElementById('r3d-tools');
    const drawer = on => { wrap.classList.toggle('menu', on); menuB.setAttribute('aria-expanded', on); if (on) { const f = tools.querySelector('button.on, button'); if (f) f.focus({ preventScroll: true }); } };
    menuB.addEventListener('click', () => drawer(!wrap.classList.contains('menu')));
    document.getElementById('r3d-scrim').addEventListener('click', () => drawer(false));
    tools.addEventListener('click', ev => { if (ev.target.closest('button')) drawer(false); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && wrap.classList.contains('menu')) drawer(false); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && wrap.classList.contains('max')) { wrap.classList.remove('max'); fullLabel(); } });
  }
  if (location.hash === '#room3d') r3dStart();
}

// The toolbar, crosshair and key hints follow the mode: looking around, or walking with the mouse held.
const R3D_KEYS = {
  orbit: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Q</kbd><kbd>E</kbd> down, up · <kbd>←</kbd><kbd>→</kbd> turn · <kbd>Shift</kbd> faster · <kbd>L</kbd> lights · <kbd>M</kbd> mute',
  walk: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · mouse looks · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> this room’s lights · <kbd>M</kbd> mute · <kbd>Esc</kbd> frees the mouse',
  drag: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · drag to look · <kbd>E</kbd> door · <kbd>Shift</kbd> run · <kbd>L</kbd> this room’s lights · <kbd>M</kbd> mute',
  touch: 'Left thumb walks, push far to run · right thumb looks · tap a door, device or speaker',
};
// the two-thumb hint shows when walking starts on a touch screen, until the thumbs have been used for a moment
let r3dHintT = 0;
function r3dTouched() { clearTimeout(r3dHintT); r3dHintT = setTimeout(() => { const h = document.getElementById('r3d-thint'); if (h) h.hidden = true; }, 2500); }
const r3dSoundPref = () => { try { return localStorage.getItem('hl-r3d-sound') !== '0'; } catch (e) { return true; } };
function r3dSoundLabel(on) {
  const b = document.getElementById('r3d-sound'); if (!b) return;
  b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on);
}
// The status menu: the room's overall state, the load, temperatures and power, and every device with a warning or a fault.
const R3D_LEVEL = { ok: 'All OK', warn: 'Warning', fault: 'Fault' };
function r3dStatus(s) {
  const dot = document.getElementById('r3d-statdot'); if (dot) dot.className = 'r3d-dot ' + s.worst;
  const md = document.getElementById('r3d-menudot'); if (md) md.className = 'r3d-dot ' + s.worst;
  const lb = document.getElementById('r3d-lights'); if (lb) { lb.textContent = s.lights ? 'Lights on' : 'Lights off'; lb.setAttribute('aria-pressed', s.lights); }
  const p = document.getElementById('r3d-status'); if (!p || p.hidden) return;
  const n = lv => s.issues.filter(i => i.level === lv).length, nf = n('fault'), nw = n('warn');
  const head = s.worst === 'ok' ? `All ${s.devices} devices OK` : [nf && `${nf} fault${nf > 1 ? 's' : ''}`, nw && `${nw} warning${nw > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : `${m} min ago`; };
  p.innerHTML = `
    <div class="r3d-sh"><b>Datacenter status</b><button type="button" class="r3d-x" data-r3s="close" aria-label="Close the status menu">×</button></div>
    <div class="r3d-sum ${s.worst}"><span class="r3d-dot ${s.worst}"></span>${esc(head)}</div>
    <dl class="r3d-kv">
      <dt>Load</dt><dd>${s.load ? 'Full load' : 'Idle'}</dd>
      <dt>Cold aisle</dt><dd>${s.cold.toFixed(1)} °C</dd>
      <dt>Hot aisle</dt><dd>${s.hot.toFixed(1)} °C</dd>
      <dt>IT power</dt><dd>${s.kw.toFixed(1)} kW</dd>
    </dl>
    ${s.issues.length ? `<ul class="r3d-iss">${s.issues.map(i => `<li class="${i.level}"><span class="r3d-dot ${i.level}"></span><div><b>${esc(i.name)}</b><span>${esc(i.issue)} · ${esc(i.rackName)}, U${i.u}${i.h > 1 ? '–' + (i.u + i.h - 1) : ''} · ${ago(i.since)}</span></div></li>`).join('')}</ul>` : '<p class="r3d-allok">Every LED is blue.</p>'}
    <div class="r3d-sbtn"><button type="button" data-r3s="clear">Clear all</button><button type="button" data-r3s="lights">${s.lights ? 'Lights off' : 'Lights on'}</button></div>
    <p class="r3d-snote">A simulation: warnings and faults come and go at random. Clear all turns every LED blue; new ones start again after a short while.</p>`;
}

// The office lights menu, opened from the light panel by the office door: the ceiling lights on or off, and the hidden
// LED strips on or off with their colour on three sliders (red, green, blue) or a preset.
const R3D_PRESETS = [['Violet', [120, 80, 255]], ['Blue', [0, 120, 255]], ['Teal', [0, 200, 160]], ['Amber', [255, 140, 30]], ['Red', [255, 30, 40]], ['Pink', [255, 60, 170]], ['Warm white', [255, 196, 140]]];
const R3D_SLIDERS = [['Red', '#ff3b30'], ['Green', '#30d158'], ['Blue', '#0a84ff']];
const r3dHex = rgb => '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
// The same menu serves every light panel: the office's, and one by the door of each room of the building.
let r3dLightRoom = 'office';
const r3dLights = patch => (r3dLightRoom === 'office' ? r3d.office(patch) : r3d.room(r3dLightRoom, patch));
const R3D_LNOTE = { office: 'The strips run in a cove round the top of the office walls and behind the screens.', theater: 'Lights off start the projector and the film; lights on stop it. The strips run round the star ceiling, up the side walls, round the screen, along the step and under the sofas.' };
function r3dOfficeOpen(id = 'office') {
  const el = document.getElementById('r3d-office'); if (!el || !r3d) return;
  const card = document.getElementById('r3d-card'); if (card) card.hidden = true;
  r3dLightRoom = id === 'office' || (r3d.rooms && r3d.rooms().includes(id)) ? id : 'office';
  const o = r3dLights(), name = r3dLightRoom === 'office' ? 'Office' : o.name;
  el.innerHTML = `
    <div class="r3d-sh"><b>${esc(name)} lights</b><button type="button" class="r3d-x" data-r3o="close" aria-label="Close the lights menu">×</button></div>
    <div class="r3d-orow"><span>Ceiling lights</span><button type="button" data-r3o="lights"></button></div>
    ${o.projector !== undefined ? '<div class="r3d-orow"><span>Projector</span><span class="r3d-pj" aria-live="polite"></span></div>' : ''}
    <div class="r3d-orow"><span>LED strips</span><button type="button" data-r3o="strip"></button></div>
    <div class="r3d-ocol"><span class="r3d-sw"></span><span class="r3d-hex"></span></div>
    ${R3D_SLIDERS.map(([n, c], i) => `<label class="r3d-sl"><span>${n[0]}</span><input type="range" min="0" max="255" step="1" value="${o.rgb[i]}" data-r3k="${i}" aria-label="${n}" style="--c:${c}"><output></output></label>`).join('')}
    <div class="r3d-pre">${R3D_PRESETS.map(([n, c]) => `<button type="button" data-r3p="${c.join(',')}" title="${n}" aria-label="${n}" style="background:rgb(${c.join(',')})"></button>`).join('')}</div>
    <p class="r3d-snote">${R3D_LNOTE[r3dLightRoom] || 'The strips run in a cove round the top of the walls.'} This browser keeps the setting.</p>`;
  r3dOfficeSync(); el.hidden = false;
  const f = el.querySelector('[data-r3o="lights"]'); if (f) f.focus({ preventScroll: true });
}
function r3dOfficeSync() {
  const el = document.getElementById('r3d-office'); if (!el || !r3d) return;
  const o = r3dLights(), hex = r3dHex(o.rgb);
  const pj = el.querySelector('.r3d-pj'); if (pj) pj.textContent = o.projector ? 'Showing the film' : 'Off while the lights are on';
  [['lights', o.lights], ['strip', o.strip]].forEach(([k, on]) => { const b = el.querySelector(`[data-r3o="${k}"]`); if (b) { b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', on); } });
  const sw = el.querySelector('.r3d-sw'); if (sw) { sw.style.background = hex; sw.classList.toggle('off', !o.strip); }
  const hx = el.querySelector('.r3d-hex'); if (hx) hx.textContent = o.strip ? hex : hex + ' · off';
  el.querySelectorAll('input[data-r3k]').forEach(x => { const v = o.rgb[+x.dataset.r3k]; if (+x.value !== v) x.value = v; x.nextElementSibling.textContent = v; x.style.setProperty('--v', (v / 255 * 100) + '%'); });
}

// A card for a device clicked in the 3D view: what it is, what it does, its hardware and its addresses.
let r3dCardDev = null;
function r3dCard(rackId, devId) {
  const el = document.getElementById('r3d-card'); if (!el) return;
  const r = RACKS[rackId], d = r && r.devices.find(x => x.id === devId); if (!d) return;
  r3dCardDev = { rackId, devId };
  const om = document.getElementById('r3d-office'); if (om) om.hidden = true;
  const st = r3d ? r3d.status().issues.find(i => i.id === devId) : null;
  let hw = HW[d.bom]; if (typeof hw === 'string') hw = HW[hw];
  const item = d.bom ? bomItems().find(i => i.ref === d.bom) : null;
  const m = (typeof ipamMachines === 'function' ? ipamMachines() : []).find(x => x.id === devId);
  const ips = m ? m.ports.filter(p => !p.spare && p.ip && p.ip.length && p.ip[0]).slice(0, 5) : [];
  const units = d.h > 1 ? `U${d.u}–${d.u + d.h - 1}` : `U${d.u}`;
  const state = st ? `<div class="r3d-cstate ${st.level}"><span class="r3d-dot ${st.level}"></span>${st.level === 'fault' ? 'Fault' : 'Warning'}: ${esc(st.issue)}<button type="button" data-r3c="fix">Mark fixed</button></div>`
    : '<div class="r3d-cstate ok"><span class="r3d-dot ok"></span>Running normally</div>';
  el.innerHTML = `
    <div class="r3d-sh"><b>${esc(d.name)}</b><button type="button" class="r3d-x" data-r3c="close" aria-label="Close the card">×</button></div>
    <div class="r3d-cwhere">${esc(r.label.split(' · ')[0])} · ${units}${item ? ' · ' + esc(item.ref) : ''}</div>
    ${state}
    ${d.specs && d.specs.length ? `<h4>What it does</h4><ul>${d.specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${hw ? `<h4>Hardware</h4><dl class="r3d-kv">${hw.slice(0, 5).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : item ? `<h4>Hardware</h4><p>${esc(item.item)}${item.spec ? '. ' + esc(item.spec) : ''}</p>` : ''}
    ${ips.length ? `<h4>Network</h4><dl class="r3d-kv">${ips.map(p => `<dt>${esc(p.p)}</dt><dd>${esc(p.ip.join(', '))}${p.vlan ? ' <span>· ' + esc(p.vlan) + '</span>' : ''}</dd>`).join('')}</dl>` : ''}
    <div class="r3d-sbtn"><button type="button" data-r3c="open">Open on the Racks page</button></div>`;
  el.hidden = false;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-r3c]'); if (!b) return;
  const el = document.getElementById('r3d-card');
  if (b.dataset.r3c === 'close') { el.hidden = true; r3dCardDev = null; }
  if (b.dataset.r3c === 'open' && r3dCardDev) { const c = r3dCardDev; el.hidden = true; if (document.fullscreenElement) document.exitFullscreen(); r3dOpen(c.rackId, c.devId); }
  if (b.dataset.r3c === 'fix' && r3dCardDev && r3d) { r3d.fix(r3dCardDev.devId); r3dCard(r3dCardDev.rackId, r3dCardDev.devId); }
});

function r3dMode(m) {
  const walk = m.mode === 'walk';
  const k = document.getElementById('r3d-keys'); if (k) k.innerHTML = R3D_KEYS[walk ? (m.touch ? 'touch' : m.noLock ? 'drag' : 'walk') : 'orbit'];
  const th = document.getElementById('r3d-thint'); if (th) { const show = walk && !!m.touch; if (show && th.hidden) clearTimeout(r3dHintT); th.hidden = !show; }
  const wb = document.getElementById('r3d-walk'); if (wb) { wb.setAttribute('aria-pressed', walk); wb.textContent = walk ? 'Stop walking' : 'Walk in'; }
  if (walk) document.querySelectorAll('#room3d [data-r3v]').forEach(x => x.classList.remove('on'));
  const c = document.getElementById('r3d-cross'); if (c) c.hidden = !walk || !(m.locked || m.noLock);
  const p = document.getElementById('r3d-pause'); if (p) p.hidden = !walk || m.locked || m.noLock;
  const st = document.getElementById('r3d-stage'); if (st) st.classList.toggle('walking', walk);
}

function r3dTip(t) {
  const el = document.getElementById('r3d-tip'), st = document.getElementById('r3d-stage');
  if (!el || !st) return;
  if (!t) { el.hidden = true; return; }
  const r = st.getBoundingClientRect();
  el.innerHTML = `<b>${esc(t.text)}</b><span>${esc(t.sub)}</span>`;
  el.hidden = false;
  el.style.left = Math.min(t.x - r.left + 14, r.width - el.offsetWidth - 8) + 'px';
  el.style.top = Math.max(8, t.y - r.top - el.offsetHeight - 10) + 'px';
}

function r3dOpen(rackId, devId) {
  location.hash = '#rack';
  setTimeout(() => {
    const tab = document.querySelector(`#rack [data-rack="${rackId}"]`);
    if (tab && !rackRow && rackCur !== rackId) tab.click();
    if (typeof rackSelect === 'function' && rackSel !== devId) rackSelect(devId);
    const el = document.querySelector(`#rack [data-id="${devId}"]`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 60);
}

// the loading bar over the 3D view: models and textures, then building the scene
function r3dProgress(p) {
  const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
  const t = document.getElementById('r3d-pct'), f = document.getElementById('r3d-barf'), bar = document.getElementById('r3d-loadbar');
  if (t) t.textContent = pct + ' %';
  if (f) f.style.width = pct + '%';
  if (bar) bar.setAttribute('aria-valuenow', pct);
}

function r3dStart() {
  const st = document.getElementById('r3d-stage');
  if (!st) return;
  if (r3d) { const k = r3dKeyNow(); if (k !== r3dKey) { r3dKey = k; r3d.rebuild(); } else r3d.render(); return; }
  if (r3dLoading) return;
  r3dProgress(0.02);
  r3dLoading = import('./room3d-scene.js').then(m => m.mount(st, {
    onProgress: r3dProgress,
    tip: r3dTip,
    open: r3dOpen,
    walkArea: () => document.getElementById('r3d-wrap'),
    onMode: r3dMode,
    onTouch: r3dTouched,
    officeMenu: r3dOfficeOpen,
    onSound: r3dSoundLabel,
    onStatus: r3dStatus,
    card: r3dCard,
    onLights: on => { const lb = document.getElementById('r3d-lights'); if (lb) { lb.textContent = on ? 'Lights on' : 'Lights off'; lb.setAttribute('aria-pressed', on); } },
    onCut: on => { r3dCut = on; const b = document.getElementById('r3d-cut'); if (b) b.setAttribute('aria-pressed', on); },
  })).then(api => {
    r3d = api; r3dKey = r3dKeyNow();
    const msg = document.getElementById('r3d-msg'); if (msg) msg.remove();
    r3d.setCut(r3dCut); r3d.setAir(r3dAir);
  }).catch(e => {
    const msg = document.getElementById('r3d-msg');
    if (msg) msg.textContent = 'The 3D view needs WebGL, which this browser or device does not offer. ' + (e && e.message ? '(' + e.message + ')' : '');
    r3dLoading = null;
  });
}

window.addEventListener('hashchange', () => { if (location.hash === '#room3d') { r3dStart(); if (r3d) r3d.sound.resume(); } else if (r3d) r3d.sound.pause(); });
VIEW_INITS.push(initRoom3d);
