// A password gate for the copy of the plan on GitHub Pages. It works in the browser only: it hides the page until the
// password is typed, but every file (data.js, the photos, the models) can still be fetched by anyone who knows its
// address. gate-config.js sets window.HL_GATE to { salt, iter, hash }, the PBKDF2-SHA-256 hash of the password, or to
// null for no gate.
(function () {
  const G = window.HL_GATE;
  if (!G || !G.hash) return;
  const KEY = 'hl-gate';
  try { if (localStorage.getItem(KEY) === G.hash || sessionStorage.getItem(KEY) === G.hash) return; } catch (e) { /* no storage: ask every time */ }
  const root = document.documentElement;
  root.classList.add('hl-gated');
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const bytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
  async function check(pw) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(G.salt), iterations: G.iter }, k, 256);
    return hex(bits) === G.hash;
  }
  function show() {
    const el = document.createElement('div');
    el.className = 'hl-gate';
    el.innerHTML = `<form class="hl-gate-box">
      <h1>Homelab datacenter plan</h1>
      <p>This copy of the plan needs a password.</p>
      <label for="hl-gate-pw">Password</label>
      <input id="hl-gate-pw" name="password" type="password" autocomplete="current-password" required>
      <label class="hl-gate-keep"><input type="checkbox" id="hl-gate-keep" checked> Remember on this device</label>
      <p class="hl-gate-err" id="hl-gate-err" role="alert" hidden></p>
      <button type="submit">Open the plan</button>
    </form>`;
    document.body.appendChild(el);
    const form = el.querySelector('form'), pw = el.querySelector('#hl-gate-pw'), err = el.querySelector('#hl-gate-err'), btn = el.querySelector('button');
    pw.focus();
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); err.hidden = true;
      if (!(window.crypto && crypto.subtle)) { err.textContent = 'This browser cannot check the password here: open the page over https.'; err.hidden = false; return; }
      btn.disabled = true;
      const good = await check(pw.value).catch(() => false);
      btn.disabled = false;
      if (!good) { err.textContent = 'That is not the password.'; err.hidden = false; pw.select(); return; }
      try { (el.querySelector('#hl-gate-keep').checked ? localStorage : sessionStorage).setItem(KEY, G.hash); } catch (e) { /* not kept */ }
      el.remove(); root.classList.remove('hl-gated');
    });
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
