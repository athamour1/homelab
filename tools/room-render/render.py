# Serve /home/claude over http (so the canvas textures are same-origin) and screenshot the WebGL render.
import sys, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
import os
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = 8766
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', PORT), Q)
threading.Thread(target=srv.serve_forever, daemon=True).start()
q = sys.argv[1] if len(sys.argv) > 1 else ''
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/hltest/render.png'
w, h = 1920, 1080
for kv in q.split('&'):
    if kv.startswith('w='): w = int(kv[2:])
    if kv.startswith('h='): h = int(kv[2:])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': w, 'height': h}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('response', lambda r: errs.append('404 ' + r.url) if r.status == 404 else None); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'http://127.0.0.1:{PORT}/tools/room-render/scene.html?{q}')
    pg.wait_for_function('window.__done === true', timeout=240000)
    pg.screenshot(path=out)
    print('ok', out, [e for e in errs if 'favicon' not in e][:6])
    b.close()
srv.shutdown()
