#!/usr/bin/env python3
"""Export the interactive plan in site/ to Markdown in docs/plan/ and diagram images in docs/img/.

The site is the source of truth. Run this after changing anything in site/:

    pip install playwright && playwright install chromium
    python3 tools/export_plan.py

Options:
    --site DIR        the interactive page (default: site)
    --out DIR         where the Markdown goes (default: docs/plan)
    --img DIR         where the diagram images go (default: docs/img)
    --ai on|off       export with the AI setup on (default) or off
    --chrome PATH     use this Chrome or Chromium instead of Playwright's own
    --font-dir DIR    serve the Ubuntu font from local @fontsource files (offline machines)
"""
import argparse
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

VIEWS = [
    # id, file name, title
    ('overview', 'overview', 'Overview'),
    ('bom', 'bill-of-materials', 'Datacenter bill of materials'),
    ('bldgbom', 'building-bill-of-materials', 'Building bill of materials'),
    ('rack', 'rack', 'Racks'),
    ('net', 'logical-network', 'Logical network'),
    ('phys', 'physical-network', 'Physical network'),
    ('ipam', 'ips-and-ports', 'IPs, VLANs and ports'),
    ('sites', 'remote-sites', 'Remote sites'),
    ('power', 'power', 'Power and cooling'),
    ('room', 'server-room', 'Server room'),
    ('bldg', 'building', 'The building'),
    ('specs', 'specs', 'Services: software and specs'),
    ('k8s', 'kubernetes', 'Kubernetes'),
    ('tls', 'encryption', 'Encryption'),
    ('siem', 'siem', 'SIEM'),
    ('retro', 'retro-lab', 'Retro lab'),
    ('side', 'side-quests', 'Side quests'),
    ('projects', 'projects', 'Projects'),
]

# Runs inside the page. Turns the visible content of one view into GitHub Markdown.
WALKER = r"""
([view, files, imgPrefix]) => {
  const vis = el => el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null;
  const shots = [];
  const escTxt = s => s.replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/\[/g, '\\[').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/`/g, '\\`');
  const link = href => {
    if (href && href.startsWith('#')) { const f = files[href.slice(1)]; return f ? f + '.md' : href; }
    return href;
  };
  const inl = (node, inTable) => {
    let out = '';
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { out += escTxt(c.textContent.replace(/\s+/g, ' ')); continue; }
      if (c.nodeType !== 1 || !vis(c)) continue;
      const t = c.tagName.toLowerCase();
      const inner = inl(c, inTable);
      if (t === 'br') out += inTable ? '<br>' : ' ';
      else if (t === 'b' || t === 'strong') out += inner.trim() ? `**${inner.trim()}** ` : '';
      else if (t === 'i' || t === 'em') out += inner.trim() ? `*${inner.trim()}* ` : '';
      else if (t === 'code') out += '`' + c.textContent + '`';
      else if (t === 'a') out += `[${inner.trim()}](${link(c.getAttribute('href'))})`;
      else if (t === 'input') out += c.value;
      else if (t === 'ul' || t === 'ol' || t === 'div' && inTable) out += ' ' + inner;
      else out += inner;
    }
    return out;
  };
  const clean = s => s.replace(/[ \t]+/g, ' ').replace(/ ([.,;:)])(?=\s|$|[*)<])/g, '$1').replace(/\*\* \*\*/g, ' ').trim();
  const cell = (c) => clean(inl(c, true)).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const table = tb => {
    const rows = [...tb.rows].filter(vis);
    if (!rows.length) return '';
    const cells = r => { const o = []; for (const c of r.cells) { if (!vis(c)) continue; o.push(cell(c)); for (let k = 1; k < c.colSpan; k++) o.push(''); } return o; };
    let head = tb.tHead && tb.tHead.rows.length ? cells(tb.tHead.rows[0]) : null;
    let body = rows.filter(r => !tb.tHead || r.parentElement !== tb.tHead).map(cells);
    if (!head) { head = body.shift(); }
    const n = Math.max(head.length, ...body.map(r => r.length));
    const pad = r => { while (r.length < n) r.push(''); return r; };
    return ['| ' + pad(head).join(' | ') + ' |', '|' + ' --- |'.repeat(n), ...body.map(r => '| ' + pad(r).join(' | ') + ' |')].join('\n');
  };
  const list = (el, depth) => {
    const ordered = el.tagName === 'OL';
    let i = ordered ? (el.start || 1) - 1 : 0, out = [];
    for (const li of el.children) {
      if (li.tagName !== 'LI' || !vis(li)) continue;
      i++;
      const own = document.createElement('div');
      for (const c of li.childNodes) if (!(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName))) own.appendChild(c.cloneNode(true));
      document.body.appendChild(own);
      const text = clean(inl(own));
      own.remove();
      out.push('  '.repeat(depth) + (ordered ? `${i}. ` : '- ') + text);
      for (const sub of li.children) if (/^(UL|OL)$/.test(sub.tagName)) out.push(list(sub, depth + 1));
    }
    return out.join('\n');
  };
  const checks = el => [...el.children].filter(vis).map(li => {
    const kind = li.querySelector('.ck')?.textContent || '';
    const body = li.querySelector('div');
    return `- *${kind}* · ${clean(inl(body))}`;
  }).join('\n');
  const cards = el => {
    const rows = [...el.querySelectorAll('.card')].filter(vis).map(c => [c.querySelector('.k'), c.querySelector('.v'), c.querySelector('.s')].map(x => x && vis(x) ? cell(x) : ''));
    return ['| Figure | Value | Detail |', '| --- | --- | --- |', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');
  };
  const legend = el => 'Line colours: ' + [...el.querySelectorAll('span')].filter(vis).map(s => s.textContent + (s.classList.contains('dash') ? ' (dashed)' : '')).join(', ') + '.';
  const calc = el => '**Calculator** (defaults; change them in the interactive page):\n\n' + [...el.querySelectorAll('label')].filter(vis).map(l => `- ${clean(escTxt(l.childNodes[0].textContent))}: ${(f => f.tagName === 'SELECT' ? f.selectedOptions[0].textContent : f.value)(l.querySelector('input,select'))}`).join('\n');
  const kcluster = el => {
    let out = [`### ${clean(inl(el.querySelector('h3')))}`];
    const meta = el.querySelector('p.meta'); if (meta) out.push(clean(inl(meta)));
    const rows = [...el.querySelectorAll('.khost')].filter(vis).map(h => {
      const nodes = [...h.querySelectorAll('.knode')].filter(vis).map(n => {
        const name = n.querySelector('b')?.textContent || '';
        const sz = n.querySelector('.sz')?.textContent || '';
        const role = [...n.childNodes].filter(x => x.nodeType === 3).map(x => x.textContent).join(' ').trim();
        return `**${name}** ${role}${sz ? ' (' + sz + ')' : ''}`;
      });
      return `| ${clean(escTxt(h.querySelector('h4')?.textContent || ''))} | ${nodes.join('<br>')} |`;
    });
    out.push(['| Machine | Kubernetes nodes |', '| --- | --- |', ...rows].join('\n'));
    return out.join('\n\n');
  };
  const pcard = el => {
    const kind = el.querySelector('.pkind')?.textContent || '';
    const out = [`### ${clean(inl(el.querySelector('h3')))}`, `*${clean(escTxt(kind))}* · ${clean(inl(el.querySelector('.ptag')))}`];
    const ps = [...el.querySelectorAll(':scope > p:not(.ptag)')].filter(vis); ps.forEach(p => out.push(clean(inl(p))));
    const dl = el.querySelector('dl');
    if (dl) {
      const items = []; let dt = null;
      for (const c of dl.children) {
        if (!vis(c)) continue;
        if (c.tagName === 'DT') dt = c.textContent;
        else { const dots = c.querySelector('.pdots'); items.push(`- **${dt}:** ` + (dots ? dots.getAttribute('aria-label').replace(/^\w+ /, '') + (c.textContent.includes('off the scale') ? ', off the scale' : '') : clean(inl(c)))); }
      }
      out.push(items.join('\n'));
    }
    const a = el.querySelector('a.plink'); if (a && vis(a)) out.push(`More: [${clean(a.textContent.replace('→', ''))}](${link(a.getAttribute('href'))})`);
    return out.join('\n\n');
  };
  const dl = el => { const items = []; let dt = null; for (const c of el.children) { if (!vis(c)) continue; if (c.tagName === 'DT') dt = clean(escTxt(c.textContent)); else items.push(`| ${dt} | ${cell(c)} |`); } return ['| Topic | Detail |', '| --- | --- |', ...items].join('\n'); };

  const blocks = [];
  let lastKind = null;
  const walk = el => {
    for (const c of el.children) {
      if (!vis(c)) continue;
      const t = c.tagName.toLowerCase(), cls = c.classList;
      if (cls.contains('tools') || cls.contains('subtabs') || cls.contains('klegend') || cls.contains('ptools') || cls.contains('hint')) continue;
      if (t === 'h2') blocks.push('## ' + clean(inl(c)));
      else if (t === 'h3' || t === 'h4') blocks.push('### ' + clean(inl(c)));
      else if (t === 'p') { const s = clean(inl(c)); if (s) blocks.push(cls.contains('result') ? '**Result:** ' + s : s); }
      else if (t === 'ul' && cls.contains('checks')) blocks.push(checks(c));
      else if (t === 'ul' || t === 'ol') blocks.push(list(c, 0));
      else if (t === 'table') blocks.push(table(c));
      else if (t === 'pre') blocks.push('```\n' + c.textContent.replace(/\n$/, '') + '\n```');
      else if (t === 'dl') blocks.push(dl(c));
      else if (cls.contains('cards')) blocks.push(cards(c));
      else if (cls.contains('legend')) blocks.push(legend(c));
      else if (cls.contains('calc')) blocks.push(calc(c));
      else if (cls.contains('kcluster')) blocks.push(kcluster(c));
      else if (cls.contains('pcard')) {
        const kind = (c.querySelector('.pkind')?.textContent || '').split(' · ')[0];
        if (kind !== lastKind) { blocks.push('## ' + kind); lastKind = kind; }
        blocks.push(pcard(c));
      }
      else if (cls.contains('diagram') || cls.contains('rackwrap')) {
        const n = shots.length + 1;
        const name = `${imgPrefix}-${n}.png`;
        c.dataset.shot = name;
        shots.push(name);
        const alt = c.querySelector('svg')?.getAttribute('aria-label') || 'Diagram';
        blocks.push(`![${alt.replace(/[\[\]]/g, '')}](../img/${name})`);
      }
      else walk(c);
    }
  };
  walk(document.getElementById(view));
  return { md: blocks.filter(Boolean).join('\n\n'), shots };
}
"""

BOM = r"""
() => {
  const esc = s => String(s).replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/\*/g, '\\*');
  const out = [];
  const where = i => DEVICES.some(d => d.id === i.rack) ? 'Rack 1' : DEVICES2.some(d => d.id === i.rack) ? 'Rack 2' : DEVICES3.some(d => d.id === i.rack) ? 'Rack 3' : DEVICES4.some(d => d.id === i.rack) ? 'Rack 4' : DEVICES5.some(d => d.id === i.rack) ? 'Rack 5' : DEVICES6.some(d => d.id === i.rack) ? 'Rack 6' : i.rack === 'side' ? 'Side quests' : '';
  out.push(`| Total | Amount |\n| --- | --- |\n| One-time | ${eur(BOM_TOTALS.once)} |\n| Recurring | ${eur(BOM_TOTALS.month)} per month |`);
  CAT_ORDER.forEach(ci => {
    const items = bomItems().filter(i => i.cat === ci);
    if (!items.length) return;
    const sum = items.reduce((s, i) => s + i.qty * i.unit, 0);
    out.push(`## ${esc(bomCat(ci))}\n\nSubtotal ${eur(sum)}`);
    out.push(['| Ref | Item | Spec | Qty | Unit € | Line € | Status | Buy | Where |', '| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |',
      ...items.map(i => `| ${i.ref} | **${esc(i.item)}** | ${esc(i.spec)}${i.pnote ? '<br>*Price check: ' + esc(i.pnote) + '*' : ''} | ${i.qty} | ${i.unit.toLocaleString('en-GB')} | ${eur(i.qty * i.unit).replace('€ ', '')}${i.per === 'month' ? ' / mo' : ''} | ${i.status} | ${i.url ? '[' + esc(i.src || 'Link') + '](' + encodeURI(decodeURI(i.url)).replace(/\)/g, '%29') + ')' : ''} | ${where(i)} |`)].join('\n'));
  });
  return out.join('\n\n');
}
"""

BBOM = r"""
() => {
  const esc = s => String(s).replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/\*/g, '\\*');
  const L = bldgDefault(), out = [], items = bldgItems();
  out.push(`| Total | Amount |\n| --- | --- |\n| One-time | ${eur(BLDG_TOTALS.once)} |`);
  BCAT_ORDER.forEach(ci => {
    const inCat = items.filter(i => i.cat === ci);
    if (!inCat.length) return;
    const sum = inCat.reduce((s, i) => s + i.qty * i.unit, 0);
    out.push(`## ${esc(BCATS[ci])}\n\nSubtotal ${eur(sum)}`);
    out.push(['| Ref | Item | Spec | Qty | Unit € | Line € | Status | Buy | Room |', '| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |',
      ...inCat.map(i => `| ${i.ref} | **${esc(i.item)}** | ${esc(i.spec)}${i.pnote ? '<br>*Price check: ' + esc(i.pnote) + '*' : ''} | ${i.qty} | ${i.unit.toLocaleString('en-GB')} | ${eur(i.qty * i.unit).replace('€ ', '')} | ${i.status} | ${i.url ? '[' + esc(i.src || 'Link') + '](' + encodeURI(decodeURI(i.url)).replace(/\)/g, '%29') + ')' : ''} | ${esc((L.room(i.room) || {}).name || BLDG_ROOM_NAMES[i.room] || '')} |`)].join('\n'));
  });
  return out.join('\n\n');
}
"""

RACKDEV = r"""
(r) => {
  const esc = s => String(s).replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/\*/g, '\\*');
  const devs = aiFilter(RACKS[r].devices).filter(d => d.kind !== 'blank');
  const inRack = devs.filter(d => !d.side).sort((a, b) => b.u - a.u);
  const bars = devs.filter(d => d.side);
  const row = d => `| ${d.side ? 'Side' : (d.h > 1 ? `U${d.u}–U${d.u + d.h - 1}` : `U${d.u}`)} | **${esc(d.name)}** | ${(d.specs || []).map(esc).join('<br>')} | ${d.bom ? '[' + d.bom + '](bill-of-materials.md)' : ''} |`;
  return ['| Position | Device | Details | BoM |', '| --- | --- | --- | --- |', ...inRack.map(row), ...bars.map(row)].join('\n');
}
"""


def main():
    ap = argparse.ArgumentParser()
    root = pathlib.Path(__file__).resolve().parent.parent
    ap.add_argument('--site', default=str(root / 'site'))
    ap.add_argument('--out', default=str(root / 'docs' / 'plan'))
    ap.add_argument('--img', default=str(root / 'docs' / 'img'))
    ap.add_argument('--ai', default='on', choices=['on', 'off'])
    ap.add_argument('--chrome')
    ap.add_argument('--font-dir')
    a = ap.parse_args()
    site, out, img = pathlib.Path(a.site), pathlib.Path(a.out), pathlib.Path(a.img)
    out.mkdir(parents=True, exist_ok=True)
    img.mkdir(parents=True, exist_ok=True)
    files = {v: f for v, f, _ in VIEWS}
    errors = []
    with sync_playwright() as p:
        kw = {'args': ['--no-sandbox']}
        if a.chrome:
            kw['executable_path'] = a.chrome
        b = p.chromium.launch(**kw)
        pg = b.new_page(viewport={'width': 1440, 'height': 1000}, device_scale_factor=2, color_scheme='light')
        pg.on('pageerror', lambda e: errors.append(str(e)))
        if a.font_dir:
            fd = pathlib.Path(a.font_dir)
            css = ''.join(f"@font-face{{font-family:'Ubuntu';font-style:{st};font-weight:{w};src:url(https://fonts.gstatic.com/u/ubuntu-latin-{w}-{st}.woff2) format('woff2');}}\n"
                          for w, st in [(400, 'normal'), (500, 'normal'), (700, 'normal'), (400, 'italic')])
            pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=css))
            pg.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=200, content_type='font/woff2', body=(fd / r.request.url.split('/')[-1]).read_bytes()))
        pg.add_init_script("try { localStorage.clear(); } catch (e) {}")
        pg.goto((site / 'index.html').resolve().as_uri() + '#overview')
        pg.wait_for_timeout(800)
        if a.ai == 'off':
            pg.evaluate("setAI(false)")
            pg.wait_for_timeout(400)
        state = 'on' if a.ai == 'on' else 'off'
        for view, fname, title in VIEWS:
            pg.evaluate(f"location.hash = '#{view}'")
            pg.wait_for_timeout(350)
            head = [f'# {title}', '',
                    f'> Exported from the [interactive plan](../../site/index.html#{view}) with the AI setup **{state}**. '
                    'Edit the site, then run `tools/export_plan.py`; do not edit this file by hand.', '']
            if view == 'bom':
                pg.evaluate("bomTotals()")
                body = pg.evaluate(BOM)
                note = pg.evaluate("document.querySelector('#bom p.note').textContent")
                md = '\n'.join(head) + '\n' + body + '\n\n' + note + '\n'
            elif view == 'bldgbom':
                body = pg.evaluate(BBOM)
                note = pg.evaluate("document.querySelector('#bldgbom p.note:last-of-type').textContent")
                md = '\n'.join(head) + '\n' + body + '\n\n' + note + '\n'
            elif view == 'rack':
                parts = []
                for r in ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']:
                    pg.click(f'[data-rack={r}]')
                    pg.wait_for_timeout(250)
                    res = pg.evaluate(WALKER, [view, files, f'rack-{r}'])
                    for s in res['shots']:
                        pg.locator(f'[data-shot="{s}"]').screenshot(path=str(img / s))
                    md_r = res['md'].replace('Click a device for its details.\n\n', '')
                    blocks = md_r.split('\n\n')
                    if blocks and blocks[0].startswith('![') and len(blocks) > 1 and blocks[1].startswith('## '):
                        label = blocks[1][3:]
                        blocks[0], blocks[1] = blocks[1], blocks[0].replace('![Diagram]', f'![{label} elevation]')
                    md_r = '\n\n'.join(blocks)
                    parts.append(md_r + '\n\n### Devices, top to bottom\n\n' + pg.evaluate(RACKDEV, r))
                pg.click('[data-rack=r1]')
                md = '\n'.join(head) + '\n' + '\n\n'.join(parts) + '\n'
            else:
                res = pg.evaluate(WALKER, [view, files, fname])
                for s in res['shots']:
                    loc = pg.locator(f'[data-shot="{s}"]')
                    loc.scroll_into_view_if_needed()
                    pg.wait_for_timeout(150)
                    loc.screenshot(path=str(img / s))
                md = '\n'.join(head) + '\n' + res['md'] + '\n'
            (out / f'{fname}.md').write_text(md, encoding='utf-8')
            print(f'{fname}.md', len(md))
        stats = pg.evaluate('window.DIAG_STATS || {}')
        b.close()
    bad = {k: v for k, v in stats.items() if isinstance(v, dict) and any(v.get(x) for x in ('crossings', 'overlaps', 'boxHits'))}
    print(json.dumps({'errors': errors, 'diagram_problems': bad}))
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
