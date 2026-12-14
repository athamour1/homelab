// Bills of materials: editable qty and unit price, totals, CSV copy, saved in this browser. Two lists share one table:
// the datacenter's (Hardware › Datacenter BoM) and the building's (Hardware › Building BoM).
// Only the cells you edit are saved, each with the default it replaced. When the plan later changes that default,
// the old edit no longer applies and the plan's new number shows. v2 saved a snapshot of every line, which froze
// later plan changes, so it is dropped once.
const BOM_KEY = 'homelab-bom-v3', BBOM_KEY = 'homelab-bldgbom-v1';
try { ['homelab-bom-v2', 'homelab-bom-v2-noai'].forEach(k => localStorage.removeItem(k)); } catch (e) { /* nothing kept */ }

// Lines shown for the current AI setup state, each state with its own saved edits.
function bomItems() { return aiFilter(ITEMS); }
function bomKey() { return AI_ON ? BOM_KEY : BOM_KEY + '-noai'; }
function bomCat(ci) { return (!AI_ON && CATS_OFF[ci]) || CATS[ci]; }
function bomDefaults() {
  ITEMS.forEach(i => {
    if (!i.base) i.base = { item: i.item, spec: i.spec, qty: i.qty0, unit: i.unit0 };
    Object.assign(i, i.base, (!AI_ON && i.off) || {});
  });
}

// One editable list. cfg: host (section id), id (prefix of its element ids), title, hint, note, items (the lines, at
// their defaults), cat(ci), order (category order), key (storage key), lastHead and last(i) for the last column,
// totals(once, month) after every change.
function bomTable(cfg) {
  const host = document.getElementById(cfg.host);
  if (!host) return;
  const items = cfg.items, P = cfg.id;
  items.forEach(i => { i.dq = i.qty; i.du = i.unit; });
  try {
    const saved = JSON.parse(localStorage.getItem(cfg.key) || '{}');
    items.forEach(i => {
      const s = saved[i.ref];
      if (!s) return;
      if (typeof s.qty === 'number' && s.dq === i.dq) i.qty = s.qty;
      if (typeof s.unit === 'number' && s.du === i.du) i.unit = s.unit;
    });
  } catch (e) { /* storage unavailable: use defaults */ }

  host.innerHTML = `
    <h2>${esc(cfg.title)}</h2>
    ${cfg.intro || ''}
    <div class="tools">
      <button type="button" id="${P}-csv">Copy as CSV</button>
      <button type="button" id="${P}-reset">Reset to defaults</button>
      <span class="hint" id="${P}-hint">${esc(cfg.hint)}</span>
    </div>
    <div class="scroll">
    <table>
      <thead><tr><th>Ref</th><th>Item</th><th>Where to buy</th><th class="num">Qty</th><th class="num">Unit €</th><th class="num">Line €</th><th>Status</th><th>${esc(cfg.lastHead)}</th></tr></thead>
      <tbody id="${P}-rows"></tbody>
      <tfoot>
        <tr><td colspan="5">One-time total</td><td class="num" id="${P}-foot-once"></td><td colspan="2"></td></tr>
        ${cfg.monthly === false ? '' : `<tr><td colspan="5">Recurring total per month</td><td class="num" id="${P}-foot-month"></td><td colspan="2"></td></tr>`}
      </tfoot>
    </table>
    </div>
    <p class="note">${esc(cfg.note)}</p>`;

  const rows = document.getElementById(`${P}-rows`);
  let html = '';
  cfg.order.forEach(ci => {
    const inCat = items.filter(i => i.cat === ci);
    if (!inCat.length) return;
    html += `<tr class="cat"><td colspan="5">${esc(cfg.cat(ci))}</td><td class="num sub" colspan="3" data-sub="${ci}"></td></tr>`;
    inCat.forEach(i => {
      const pill = i.status === 'optional' ? 'opt' : (i.status === 'estimate' ? '' : 'ok');
      const buy = i.url ? `<a class="buy" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.src || 'Link')} ↗</a>` : '<span class="spec">No single product</span>';
      html += `<tr id="${esc(i.ref)}">
        <td>${esc(i.ref)}</td>
        <td><b>${esc(i.item)}</b>${i.spec ? `<div class="spec">${esc(i.spec)}</div>` : ''}${i.pnote ? `<div class="spec pnote">Price check: ${esc(i.pnote)}</div>` : ''}</td>
        <td>${buy}</td>
        <td class="num"><input type="number" min="0" step="1" value="${i.qty}" data-ref="${esc(i.ref)}" data-field="qty" aria-label="Quantity ${esc(i.ref)}"></td>
        <td class="num"><input type="number" min="0" step="0.01" value="${i.unit}" data-ref="${esc(i.ref)}" data-field="unit" aria-label="Unit price ${esc(i.ref)}"></td>
        <td class="num" data-line="${esc(i.ref)}"></td>
        <td><span class="pill ${pill}">${esc(i.status)}</span>${i.per === 'month' ? ' <span class="spec">per month</span>' : ''}</td>
        <td>${cfg.last(i)}</td></tr>`;
    });
  });
  rows.innerHTML = html;

  const totals = () => {
    let once = 0, month = 0;
    items.forEach(i => {
      const line = i.qty * i.unit;
      if (i.per === 'month') month += line; else once += line;
      const cell = host.querySelector(`td[data-line="${i.ref}"]`);
      if (cell) cell.textContent = eur(line);
    });
    host.querySelectorAll('td[data-sub]').forEach(cell => {
      const ci = Number(cell.dataset.sub);
      cell.textContent = 'Subtotal ' + eur(items.filter(i => i.cat === ci).reduce((s, i) => s + i.qty * i.unit, 0));
    });
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set(`${P}-foot-once`, eur(once));
    set(`${P}-foot-month`, eur(month) + ' / mo');
    cfg.totals(once, month);
  };

  rows.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.ref) return;
    const item = items.find(i => i.ref === t.dataset.ref);
    const v = parseFloat(t.value);
    item[t.dataset.field] = isNaN(v) ? 0 : Math.max(0, v);
    totals();
    try {
      const edits = {};
      items.forEach(i => {
        const e = {};
        if (i.qty !== i.dq) { e.qty = i.qty; e.dq = i.dq; }
        if (i.unit !== i.du) { e.unit = i.unit; e.du = i.du; }
        if (Object.keys(e).length) edits[i.ref] = e;
      });
      localStorage.setItem(cfg.key, JSON.stringify(edits));
    } catch (err) { /* not saved */ }
  });

  document.getElementById(`${P}-reset`).addEventListener('click', () => {
    try { localStorage.removeItem(cfg.key); } catch (e) {}
    cfg.again();
  });

  document.getElementById(`${P}-csv`).addEventListener('click', () => {
    const head = ['Ref', 'Category', 'Item', 'Spec', 'Qty', 'Unit EUR', 'Line EUR', 'Period', 'Status', 'Price check', 'Link'];
    const body = items.map(i => [i.ref, cfg.cat(i.cat), i.item, i.spec, i.qty, i.unit, (i.qty * i.unit).toFixed(2), i.per, i.status, i.pnote || '', i.url || '']);
    const csv = [head, ...body].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const hint = document.getElementById(`${P}-hint`);
    const say = t => { hint.textContent = t; };
    try {
      navigator.clipboard.writeText(csv).then(() => say('Copied. Paste it into a spreadsheet.'), () => say('Copy was blocked here. Select the table and copy it instead.'));
    } catch (e) { say('Copy was blocked here. Select the table and copy it instead.'); }
  });

  totals();
}

function initBom() {
  bomDefaults();
  bomTable({
    host: 'bom', id: 'bom', title: 'Datacenter bill of materials', items: bomItems(), cat: bomCat, order: CAT_ORDER, key: bomKey(), again: initBom,
    hint: 'Edit qty or €. Totals update and save in this browser. Lines marked checked were compared with shops in December 2026; the rest are estimates. Links open a shop page or a search.',
    note: 'Electricity is priced before solar. Enter your tariff in the unit cell. Hetzner and OTE lines are estimates or your contract price. The LiFePO4 pack (P7) is the inverter battery; each UPS keeps its own internal battery. Copy as CSV puts the table on your clipboard for a spreadsheet. The building itself, its rooms and the roof solar are on the Building BoM.',
    lastHead: 'Rack',
    last: i => DEVICES.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 1</a>` : (DEVICES2.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 2</a>` : (DEVICES3.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 3</a>` : (DEVICES4.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 4</a>` : DEVICES5.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 5</a>` : DEVICES6.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 6</a>` : i.rack === 'side' ? `<a class="lnk" href="#side">Side quests</a>` : ''))),
    totals: (once, month) => {
      const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
      set('ov-once', eur(once));
      set('ov-month', eur(month) + ' / mo');
      BOM_TOTALS.once = once;
      BOM_TOTALS.month = month;
    },
  });
}
const BOM_TOTALS = { once: 0, month: 0 };
// tools/export_plan.py calls this before reading BOM_TOTALS; the table keeps them current, so it only rebuilds it
function bomTotals() { initBom(); }

// The building in the field and everything in it but the datacenter: lines and sizes from building.js.
const BLDG_ROOM_NAMES = { all: 'Whole building', outside: 'Outside', roof: 'Roof' };
function initBldgBom() {
  const L = bldgDefault(), items = bldgItemsFor(L);
  BLDG_ITEMS = items;
  bomTable({
    host: 'bldgbom', id: 'bbom', title: 'Building bill of materials', items, cat: ci => BCATS[ci], order: BCAT_ORDER, key: AI_ON ? BBOM_KEY : BBOM_KEY + '-noai', again: initBldgBom, monthly: false,
    intro: `<p class="note">The work-and-play building in the field: ${Math.round(L.area)} m² on one floor, the roof covered in solar (${L.roof.total} kWp in all). Nothing here is on the datacenter’s list, and nothing on that list is repeated here. The floor plan is on <a class="lnk" href="#bldg">Power and room › Building</a>.</p>`,
    hint: 'Edit qty or €. Totals update and save in this browser. Lines marked checked were compared with shops in December 2026; get quotes means the price depends on the site and the installer.',
    note: 'Construction prices are before VAT and vary a lot with the plot, the finishes and the contractor; get the engineer’s budget before anything else. The hybrid inverter’s 30 roof panels, the power room’s boards, the batteries, the generator and the server room’s cooling are on the datacenter’s list. Copy as CSV puts the table on your clipboard for a spreadsheet.',
    lastHead: 'Room',
    last: i => { const r = L.room(i.room); return `<a class="lnk" href="#bldg">${esc(r ? r.name : BLDG_ROOM_NAMES[i.room] || '')}</a>`; },
    totals: once => {
      ['ov-bldg', 'bldg-total'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = eur(once); });
      BLDG_TOTALS.once = once;
    },
  });
}
const BLDG_TOTALS = { once: 0 };

VIEW_INITS.push(initBom, initBldgBom);
