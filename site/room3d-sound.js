// Sound for the 3D view, made live with the Web Audio API: no recordings. Servers are filtered noise for the airflow
// plus a few fan tones; the mix follows where you stand. Outside the glass you hear almost nothing; on the cold side the
// servers idle and, when the scene says so, spin up to full load; behind the racks, on the hot side, the exhaust is loudest.
// Doors leak: an open glass door lets the room out, an open hot-side door brings the hot side into the cold aisle.

const PREF = 'hl-r3d-sound';
const prefOn = () => { try { return localStorage.getItem(PREF) !== '0'; } catch (e) { return true; } };
const savePref = on => { try { localStorage.setItem(PREF, on ? '1' : '0'); } catch (e) { /* not kept */ } };

function noiseBuffer(ctx, secs, kind) {
  const n = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    // fade the loop seam so it does not click
    const f = Math.min(2048, n >> 3);
    for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[n - 1 - i] *= k; }
  }
  return buf;
}

export function makeRoomSound() {
  let ctx = null, g = null, on = prefOn(), mix = { out: 1, cold: 0, hot: 0, glassOpen: 0, hotOpen: 0, far: 0, ai: false };
  let load = 0, wanted = false;

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const pink = noiseBuffer(ctx, 5, 'pink'), pink2 = noiseBuffer(ctx, 7, 'pink'), brown = noiseBuffer(ctx, 6, 'brown');
    const src = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime + Math.random() * 0.05, Math.random() * buf.duration); return s; };
    const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = v => { const x = ctx.createGain(); x.gain.value = v; return x; };

    g = {};
    g.mute = gain(0); g.zone = gain(0); g.zoneLP = filt('lowpass', 400, 0.5);
    g.analyser = ctx.createAnalyser(); g.analyser.fftSize = 2048;
    g.limit = ctx.createDynamicsCompressor(); // a gentle limiter, so a full-load spike on the hot side never clips
    g.limit.threshold.value = -10; g.limit.knee.value = 6; g.limit.ratio.value = 8; g.limit.attack.value = 0.01; g.limit.release.value = 0.3;
    g.zoneLP.connect(g.zone); g.zone.connect(g.mute); g.mute.connect(g.limit); g.limit.connect(g.analyser); g.analyser.connect(ctx.destination);
    // the fans: a band of air noise that rises with load, and a broad body under it
    g.fanBP = filt('bandpass', 900, 0.45); g.fan = gain(0.9);
    src(pink).connect(g.fanBP); g.fanBP.connect(g.fan); g.fan.connect(g.zoneLP);
    g.bodyLP = filt('lowpass', 2400, 0.5); g.body = gain(0.5);
    src(pink2, 0.97).connect(g.bodyLP); g.bodyLP.connect(g.body); g.body.connect(g.zoneLP);
    // fan tones: pairs a little apart, so they beat like many fans of almost the same speed
    g.tone = gain(0.012); g.tone.connect(g.zoneLP); g.oscs = [];
    [[118, 'sine', 1], [119.3, 'sine', 1], [236, 'sine', 0.6], [354.5, 'sine', 0.35], [1410, 'triangle', 0.08], [1423, 'triangle', 0.08]].forEach(([f, type, a]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const og = gain(a);
      o.connect(og); og.connect(g.tone); o.start(); g.oscs.push([o, f]);
    });
    // the hot side: the exhaust's hiss, louder behind the racks
    g.whooshHP = filt('highpass', 2200, 0.5); g.whoosh = gain(0);
    src(pink, 1.07).connect(g.whooshHP); g.whooshHP.connect(g.whoosh); g.whoosh.connect(g.zoneLP);
    // the ducted units above the false ceilings: a low rumble everywhere in the room
    g.rumbleLP = filt('lowpass', 170, 0.6); g.rumble = gain(0);
    src(brown).connect(g.rumbleLP); g.rumbleLP.connect(g.rumble); g.rumble.connect(g.zone);
    return true;
  }

  const set = (param, v, tc = 0.25) => { if (ctx) param.setTargetAtTime(v, ctx.currentTime, tc); };
  function apply(tc) {
    if (!ctx) return;
    const { out, cold, hot, glassOpen, hotOpen, far, ai } = mix, L = load;
    const lvl = (out * (0.005 + 0.15 * glassOpen) + cold * (0.3 + 0.12 * hotOpen) + hot * 0.55) * (ai ? 1.2 : 1) * (1 - 0.9 * far) * (1 + 0.55 * L);
    const cut = Math.exp(out * Math.log(160 + 2400 * glassOpen) + cold * Math.log(7000) + hot * Math.log(12000));
    set(g.zone.gain, lvl, tc); set(g.zoneLP.frequency, cut, tc);
    set(g.fanBP.frequency, 850 + 1500 * L + (ai ? 150 : 0), 0.9); set(g.fan.gain, 0.8 + 0.7 * L, 0.9);
    set(g.tone.gain, 0.012 * (1 + 1.2 * L) * (ai ? 1.4 : 1), 0.9);
    g.oscs.forEach(([o, f]) => set(o.frequency, f * (1 + 0.5 * L), 1.1));
    set(g.whoosh.gain, (hot * 0.55 + cold * 0.1 * hotOpen) * (1 + 0.6 * L), tc);
    set(g.rumble.gain, ((cold + hot) * 0.5 + out * (0.004 + 0.06 * glassOpen)) * (1 - 0.9 * far), tc);
  }

  // The load (0 idle, 1 full) comes from the scene, which also shows it in the status menu.

  function setOn(v) {
    on = v; savePref(v);
    if (v) start(); else if (ctx) { set(g.mute.gain, 0, 0.08); setTimeout(() => { if (!on && ctx) ctx.suspend(); }, 400); }
  }
  // Browsers start sound only after a click or a key press, so this is called from those.
  function start() {
    if (!on || !wanted) return;
    if (!ctx) { if (!build()) return; apply(0.01); }
    if (ctx.state !== 'running') ctx.resume();
    set(g.mute.gain, 1, 0.3);
  }
  return {
    on: () => on,
    toggle: () => { setOn(!on); return on; },
    gesture: () => { wanted = true; start(); },
    update: m => { Object.assign(mix, m); apply(); },
    pause: () => { if (ctx && ctx.state === 'running') { set(g.mute.gain, 0, 0.05); setTimeout(() => { if (ctx) ctx.suspend(); }, 200); } },
    resume: () => { if (wanted) start(); },
    level: () => { if (!ctx) return null; const a = new Float32Array(g.analyser.fftSize); g.analyser.getFloatTimeDomainData(a); let s = 0; for (const v of a) s += v * v; return 10 * Math.log10(s / a.length + 1e-12); },
    state: () => (ctx ? ctx.state : 'none'),
    spikeNow: on1 => { load = on1 ? 1 : 0; apply(); },
  };
}
