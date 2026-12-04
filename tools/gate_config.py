"""Write gate-config.js for the copy of the plan on GitHub Pages.

The password comes from the SITE_PASSWORD environment variable (a repository secret in the workflow). The file holds
its PBKDF2-SHA-256 hash, never the password; site/gate.js asks for the password and compares. The salt is fixed per
repository, so the hash, and a device that ticked "Remember", only change when the password does.

This works in the browser only. It hides the page, but the files themselves stay public on GitHub Pages: anyone who
knows an address (data.js, the photos) can still fetch it.

    SITE_PASSWORD=... python3 tools/gate_config.py > _site/gate-config.js
"""
import hashlib
import json
import os
import sys

password = os.environ.get('SITE_PASSWORD', '')
if not password:
    sys.exit('SITE_PASSWORD is empty: set it as a repository secret (Settings, Secrets and variables, Actions).')
repo = os.environ.get('GITHUB_REPOSITORY', 'homelab')
salt = hashlib.sha256(('hl-gate:' + repo).encode()).digest()[:16]
iterations = 310_000
digest = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, iterations)
print('// Written by tools/gate_config.py when the plan is published on GitHub Pages: the password gate in gate.js.')
print('window.HL_GATE = ' + json.dumps({'salt': salt.hex(), 'iter': iterations, 'hash': digest.hex()}) + ';')
