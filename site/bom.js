// Bill of materials: editable qty and unit price, totals, CSV copy, saved in this browser.
// Only the cells you edit are saved, each with the default it replaced. When the plan later changes that default,
// the old edit no longer applies and the plan's new number shows. v2 saved a snapshot of every line, which froze
// later plan changes, so it is dropped once.
const BOM_KEY = 'homelab-bom-v3';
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

function initBom() {
  const host = document.getElementById('bom');
  bomDefaults();
  bomItems().forEach(i => { i.dq = i.qty; i.du = i.unit; });
  try {
    const saved = JSON.parse(localStorage.getItem(bomKey()) || '{}');
    bomItems().forEach(i => {
      const s = saved[i.ref];
      if (!s) return;
      if (typeof s.qty === 'number' && s.dq === i.dq) i.qty = s.qty;
      if (typeof s.unit === 'number' && s.du === i.du) i.unit = s.unit;
    });
  } catch (e) { /* storage unavailable: use defaults */ }

  host.innerHTML = `
    <h2>Bill of materials</h2>
    <div class="tools">
      <button type="button" id="bom-csv">Copy as CSV</button>
      <button type="button" id="bom-reset">Reset to defaults</button>
      <span class="hint" id="bom-hint">Edit qty or €. Totals update and save in this browser. Lines marked checked were compared with shops in December 2026; the rest are estimates. Links open a shop page or a search.</span>
    </div>
    <div class="scroll">
    <table>
      <thead><tr><th>Ref</th><th>Item</th><th>Where to buy</th><th class="num">Qty</th><th class="num">Unit €</th><th class="num">Line €</th><th>Status</th><th>Rack</th></tr></thead>
      <tbody id="bom-rows"></tbody>
      <tfoot>
        <tr><td colspan="5">One-time total</td><td class="num" id="bom-foot-once"></td><td colspan="2"></td></tr>
        <tr><td colspan="5">Recurring total per month</td><td class="num" id="bom-foot-month"></td><td colspan="2"></td></tr>
      </tfoot>
    </table>
    </div>
    <p class="note">Electricity is priced before solar. Enter your tariff in the unit cell. Hetzner and OTE lines are estimates or your contract price. The LiFePO4 pack (P7) is the inverter battery; each UPS keeps its own internal battery. Copy as CSV puts the table on your clipboard for a spreadsheet.</p>`;

  const rows = document.getElementById('bom-rows');
  let html = '';
  CAT_ORDER.forEach(ci => {
    const items = bomItems().filter(i => i.cat === ci);
    if (!items.length) return;
    html += `<tr class="cat"><td colspan="5">${esc(bomCat(ci))}</td><td class="num sub" colspan="3" data-sub="${ci}"></td></tr>`;
    items.forEach(i => {
      const pill = i.status === 'optional' ? 'opt' : (i.status === 'estimate' ? '' : 'ok');
      const buy = i.url ? `<a class="buy" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.src || 'Link')} ↗</a>` : '<span class="spec">No single product</span>';
      const rackLink = DEVICES.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 1</a>` : (DEVICES2.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 2</a>` : (DEVICES3.some(d => d.id === i.rack) ? `<a class="lnk" href="#rack">Rack 3</a>` : (i.rack === 'side' ? `<a class="lnk" href="#side">Side quests</a>` : '')));
      html += `<tr id="${esc(i.ref)}">
        <td>${esc(i.ref)}</td>
        <td><b>${esc(i.item)}</b><div class="spec">${esc(i.spec)}</div>${i.pnote ? `<div class="spec pnote">Price check: ${esc(i.pnote)}</div>` : ''}</td>
        <td>${buy}</td>
        <td class="num"><input type="number" min="0" step="1" value="${i.qty}" data-ref="${esc(i.ref)}" data-field="qty" aria-label="Quantity ${esc(i.ref)}"></td>
        <td class="num"><input type="number" min="0" step="0.01" value="${i.unit}" data-ref="${esc(i.ref)}" data-field="unit" aria-label="Unit price ${esc(i.ref)}"></td>
        <td class="num" data-line="${esc(i.ref)}"></td>
        <td><span class="pill ${pill}">${esc(i.status)}</span>${i.per === 'month' ? ' <span class="spec">per month</span>' : ''}</td>
        <td>${rackLink}</td></tr>`;
    });
  });
  rows.innerHTML = html;

  rows.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.ref) return;
    const item = ITEMS.find(i => i.ref === t.dataset.ref);
    const v = parseFloat(t.value);
    item[t.dataset.field] = isNaN(v) ? 0 : Math.max(0, v);
    bomTotals();
    try {
      const edits = {};
      bomItems().forEach(i => {
        const e = {};
        if (i.qty !== i.dq) { e.qty = i.qty; e.dq = i.dq; }
        if (i.unit !== i.du) { e.unit = i.unit; e.du = i.du; }
        if (Object.keys(e).length) edits[i.ref] = e;
      });
      localStorage.setItem(bomKey(), JSON.stringify(edits));
    } catch (err) { /* not saved */ }
  });

  document.getElementById('bom-reset').addEventListener('click', () => {
    try { localStorage.removeItem(bomKey()); } catch (e) {}
    initBom();
  });

  document.getElementById('bom-csv').addEventListener('click', () => {
    const head = ['Ref', 'Category', 'Item', 'Spec', 'Qty', 'Unit EUR', 'Line EUR', 'Period', 'Status', 'Price check', 'Link'];
    const body = bomItems().map(i => [i.ref, bomCat(i.cat), i.item, i.spec, i.qty, i.unit, (i.qty * i.unit).toFixed(2), i.per, i.status, i.pnote || '', i.url || '']);
    const csv = [head, ...body].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const hint = document.getElementById('bom-hint');
    const say = t => { hint.textContent = t; };
    try {
      navigator.clipboard.writeText(csv).then(() => say('Copied. Paste it into a spreadsheet.'), () => say('Copy was blocked here. Select the table and copy it instead.'));
    } catch (e) { say('Copy was blocked here. Select the table and copy it instead.'); }
  });

  bomTotals();
}

function bomTotals() {
  let once = 0, month = 0;
  bomItems().forEach(i => {
    const line = i.qty * i.unit;
    if (i.per === 'month') month += line; else once += line;
    const cell = document.querySelector(`td[data-line="${i.ref}"]`);
    if (cell) cell.textContent = eur(line);
  });
  document.querySelectorAll('td[data-sub]').forEach(cell => {
    const ci = Number(cell.dataset.sub);
    const sum = bomItems().filter(i => i.cat === ci).reduce((s, i) => s + i.qty * i.unit, 0);
    cell.textContent = 'Subtotal ' + eur(sum);
  });
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('bom-foot-once', eur(once));
  set('bom-foot-month', eur(month) + ' / mo');
  set('ov-once', eur(once));
  set('ov-month', eur(month) + ' / mo');
  BOM_TOTALS.once = once;
  BOM_TOTALS.month = month;
}
const BOM_TOTALS = { once: 0, month: 0 };

VIEW_INITS.push(initBom);
