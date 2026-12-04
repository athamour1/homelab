import json, os, pathlib
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = pathlib.Path(HERE, '..', '..', 'site', 'index.html').resolve().as_uri()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page()
    pg.route('https://fonts.**', lambda r: r.abort())
    import sys
    off = len(sys.argv) > 1 and sys.argv[1] == 'off'
    pg.goto(SITE + '#rack'); pg.wait_for_timeout(800)
    if off: pg.evaluate("document.querySelector('.aiswitch input').click()"); pg.wait_for_timeout(500)
    data = pg.evaluate("""(() => RACK_ORDER.map(id => { const r = RACKS[id]; const [w, d] = RACK_CAB[id]();
      return { id, label: r.label, w, d, devices: aiFilter(r.devices).filter(x => !x.side).map(x => ({ id: x.id, u: x.u, h: x.h, kind: x.kind, name: x.name, img: (rackPhoto(x.id) || {}).img || null })) }; }))()""")
    room = pg.evaluate("(() => { const s = roomS || roomDefaults(); return { p: s.p, rackX: s.rackX, hotDoorX: s.hotDoorX, glassDoorX: s.glassDoorX, units: s.units, D: roomD(s.p), P: roomP(s.p) }; })()")
    json.dump({ 'racks': data, 'room': room, 'U': pg.evaluate('RACK_U') }, open(os.path.join(HERE, 'plan-noai.json' if off else 'plan.json'), 'w'), indent=1)
    for r in data: print(r['id'], r['w'], r['d'], len(r['devices']), sum(1 for x in r['devices'] if not x['img'] and x['kind'] != 'blank'), [x['name'] for x in r['devices'] if not x['img'] and x['kind'] != 'blank'])
    print(room)
    if off: pg.evaluate("document.querySelector('.aiswitch input').click()")
    b.close()
