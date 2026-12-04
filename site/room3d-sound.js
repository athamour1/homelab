// Sound for the 3D view, made live with the Web Audio API: no recordings. Servers are filtered noise for the airflow
// plus a few fan tones; the mix follows where you stand. Outside the glass you hear almost nothing; on the cold side the
// servers idle and, when the scene says so, spin up to full load; behind the racks, on the hot side, the exhaust is loudest.
// Doors leak: an open glass door lets the room out, an open hot-side door brings the hot side into the cold aisle.
// The desk speakers play a jazz track ("Jazz Upbeat" by StudioKolomna, audio/jazz-upbeat.mp3), placed where the speakers
// are; if the track will not load they play free jazz, improvised and synthesised live, instead.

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
    if (jz) { // the speakers are in the house: behind the glass you hear them muffled
      const inside = 1 - out;
      set(jz.lp.frequency, Math.exp(out * Math.log(18000) + inside * Math.log(350 + 2500 * glassOpen)), tc);
      set(jz.room.gain, out + inside * (0.1 + 0.5 * glassOpen), tc);
    }
  }

  // ---------- free jazz from the desk speakers, played live: drums, upright bass, tenor sax and piano ----------
  // Nothing is recorded: every note is synthesised and the tune is improvised as it goes, so it never repeats.
  let jz = null, spk = [[0, 1.8, 4.5], [1, 1.8, 4.5]];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], chance = p => Math.random() < p;
  function jazzBuild() {
    const gain = v => { const x = ctx.createGain(); x.gain.value = v; return x; };
    const room = gain(1), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.5;
    const out = gain(0); out.connect(lp); lp.connect(room); room.connect(g.mute);
    const pan = p => { const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1.2; n.rolloffFactor = 1.0; n.maxDistance = 40; place(n, p); n.connect(out); return n; };
    const L = pan(spk[0]), R = pan(spk[1]);
    const bus = (p, v) => { const b = gain(v), a = (p + 1) * Math.PI / 4, l = gain(Math.cos(a)), r = gain(Math.sin(a)); b.connect(l); b.connect(r); l.connect(L); r.connect(R); return b; };
    const white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const shaper = ctx.createWaveShaper(); { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(2.2 * x); } shaper.curve = c; }
    jz = { out, lp, room, L, R, white, shaper, drums: bus(0.25, 0.9), bass: bus(0, 1), sax: bus(-0.45, 0.8), piano: bus(0.5, 0.7), next: 0, beat: 0, mode: 'swing', bpm: 176, last: 50, phrase: null, rest: 2, timer: 0 };
    const sx = jz.sax; jz.saxF = ctx.createBiquadFilter(); jz.saxF.type = 'lowpass'; jz.saxF.frequency.value = 3200; jz.saxF.connect(sx);
  }
  function place(n, p) { if (n.positionX) { n.positionX.value = p[0]; n.positionY.value = p[1]; n.positionZ.value = p[2]; } else n.setPosition(p[0], p[1], p[2]); }
  const env = (gn, t, a, peak, d, end) => { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d); if (end) end.stop(t + a + d + 0.05); };
  function noiseHit(t, dest, type, f, q, a, peak, d) {
    const s = ctx.createBufferSource(); s.buffer = jz.white; s.playbackRate.value = rnd(0.9, 1.1);
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = ctx.createGain();
    s.connect(b); b.connect(v); v.connect(dest); s.start(t, Math.random() * 0.5); env(v, t, a, peak, d, s);
  }
  const ride = (t, acc) => { noiseHit(t, jz.drums, 'highpass', 6500, 0.7, 0.002, 0.10 * acc, rnd(0.35, 0.6)); noiseHit(t, jz.drums, 'bandpass', 3900, 6, 0.002, 0.035 * acc, 0.5); };
  const brush = (t, len) => noiseHit(t, jz.drums, 'bandpass', 2600, 0.6, rnd(0.03, 0.08), 0.045, len);
  function kick(t) { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25); o.connect(v); v.connect(jz.drums); o.start(t); env(v, t, 0.004, 0.22, 0.3, o); }
  function bass(t, m, dur, glide) {
    const f = mtof(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), v = ctx.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.setValueAtTime(f * 1.01, t); o.frequency.exponentialRampToValueAtTime(glide ? mtof(glide) : f, t + (glide ? dur : 0.06)); o2.frequency.setValueAtTime(f, t);
    if (glide) o2.frequency.exponentialRampToValueAtTime(mtof(glide), t + dur);
    lp.type = 'lowpass'; lp.frequency.value = 700; o.connect(lp); o2.connect(lp); lp.connect(v); v.connect(jz.bass);
    o.start(t); o2.start(t); env(v, t, 0.006, 0.42, Math.max(0.35, dur * 1.2), o); o2.stop(t + dur * 1.2 + 0.1);
    noiseHit(t, jz.bass, 'bandpass', 900, 2, 0.002, 0.05, 0.03);
  }
  function sax(t, m, dur, gliss, squeal) {
    const f = mtof(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), drive = ctx.createGain(), v = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), mix = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = rnd(4, 9);
    [o, o2].forEach(x => { x.frequency.setValueAtTime(gliss ? mtof(m - 2) : f, t); x.frequency.exponentialRampToValueAtTime(gliss ? mtof(gliss) : f, t + (gliss ? dur * 0.8 : 0.04)); });
    const lfo = ctx.createOscillator(), dep = ctx.createGain(); lfo.frequency.value = rnd(4.8, 6.2); dep.gain.setValueAtTime(0, t); dep.gain.linearRampToValueAtTime(squeal ? 30 : 12, t + Math.min(dur, 0.5)); lfo.connect(dep); dep.connect(o.detune); dep.connect(o2.detune);
    drive.gain.value = squeal ? 3.2 : 1.4; o.connect(drive); o2.connect(drive);
    const sh = ctx.createWaveShaper(); sh.curve = jz.shaper.curve; drive.connect(sh); // a little growl
    f1.type = 'bandpass'; f1.frequency.value = squeal ? 2400 : rnd(700, 950); f1.Q.value = 3; f2.type = 'bandpass'; f2.frequency.value = squeal ? 4200 : rnd(1500, 1900); f2.Q.value = 4;
    sh.connect(f1); sh.connect(f2); f1.connect(mix); f2.connect(mix); mix.gain.value = 0.9; mix.connect(v); v.connect(jz.saxF);
    const end = t + dur;
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(squeal ? 0.16 : 0.12, t + 0.04); v.gain.setValueAtTime(squeal ? 0.14 : 0.1, Math.max(t + 0.05, end - 0.06)); v.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(end + 0.12); });
    noiseHit(t, jz.saxF, 'bandpass', 2200, 1.2, 0.03, 0.02, dur);
  }
  function piano(t, notes) {
    notes.forEach(m => { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), v = ctx.createGain(), v2 = ctx.createGain(); o.type = 'triangle'; o.frequency.value = mtof(m); o2.frequency.value = mtof(m) * 2; v2.gain.value = 0.25; o.connect(v); o2.connect(v2); v2.connect(v); v.connect(jz.piano); o.start(t); o2.start(t); env(v, t, 0.003, 0.05, rnd(0.6, 1.4), o); o2.stop(t + 1.5); });
  }
  // one beat at a time, a little ahead of the clock
  function jazzBeat(t) {
    const b = jz.beat++, B = 60 / jz.bpm, sw = 0.66, swing = jz.mode === 'swing';
    if (b % 32 === 0 && b) { jz.mode = chance(0.35) ? 'free' : 'swing'; jz.bpm = rnd(150, 205); }
    const in4 = b % 4;
    if (swing) {
      if (!chance(0.06)) ride(t, in4 % 2 ? 1 : 0.75);
      if (in4 % 2 && chance(0.85)) ride(t + B * sw, 0.6);
      if (in4 % 2 && chance(0.8)) brush(t, B * 0.9);
      if (chance(0.07)) kick(t + (chance(0.5) ? B * sw : 0));
      if (chance(0.9)) { jz.last = Math.max(28, Math.min(50, jz.last + pick([-5, -3, -2, -1, 1, 2, 3, 4, 7]))); bass(t, jz.last, B * 0.95); if (chance(0.12)) bass(t + B * sw, jz.last + pick([-1, 1]), B * 0.3); }
    } else {
      for (let k = 0; k < 3; k++) if (chance(0.5)) ride(t + rnd(0, B), rnd(0.3, 1));
      if (chance(0.35)) brush(t + rnd(0, B), rnd(0.4, 1.2));
      if (chance(0.12)) kick(t + rnd(0, B));
      if (chance(0.4)) { const to = Math.max(28, Math.min(52, jz.last + pick([-7, -5, 5, 6, 7, 11]))); bass(t, jz.last, B * rnd(1.5, 2.5), chance(0.5) ? to : 0); jz.last = to; }
    }
    if (chance(swing ? 0.14 : 0.22)) { const root = Math.floor(rnd(50, 70)); piano(t + (swing && chance(0.5) ? B * sw : rnd(0, B * 0.5)), [0, ...Array.from({ length: Math.floor(rnd(2, 5)) }, () => pick([1, 2, 5, 6, 7, 10, 11, 13, 14]))].map(x => root + x)); }
    // the sax plays phrases with rests between them
    if (!jz.phrase && jz.rest-- <= 0) jz.phrase = { n: Math.floor(rnd(4, 14)), m: jz.saxM || Math.floor(rnd(55, 70)), at: 0 };
    if (jz.phrase) {
      let at = t;
      while (jz.phrase && at < t + B) {
        const d = B * pick(swing ? [1 / 3, 0.5, 0.66, 1, 1, 1.5] : [0.25, 1 / 3, 0.5, 1, 2, 3]), p = jz.phrase;
        p.m = Math.max(46, Math.min(80, p.m + pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 12, -12])));
        const sq = chance(swing ? 0.04 : 0.14);
        sax(at, sq ? p.m + pick([12, 17, 19]) : p.m, d * 0.95, chance(0.15) ? p.m + pick([-3, 2, 5]) : 0, sq);
        at += d; jz.saxM = p.m;
        if (--p.n <= 0) { jz.phrase = null; jz.rest = Math.floor(rnd(2, 7)); }
      }
    }
    return B * (swing ? 1 : rnd(0.7, 1.4));
  }
  // the track: fetched and decoded the first time the speakers are switched on, then looped from memory
  const TRACK = 'audio/jazz-upbeat.mp3', TRACK_GAIN = 0.13;
  let trackP = null;
  const loadTrack = () => trackP || (trackP = fetch(TRACK).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(b => new Promise((ok, bad) => ctx.decodeAudioData(b, ok, bad))).catch(() => null));
  function playTrack(buf) {
    const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = buf; s.loop = true; v.gain.value = TRACK_GAIN; s.connect(v);
    if (buf.numberOfChannels > 1) { const sp = ctx.createChannelSplitter(2); v.connect(sp); sp.connect(jz.L, 0); sp.connect(jz.R, 1); } // left channel from the left speaker
    else { v.connect(jz.L); v.connect(jz.R); }
    s.start(); jz.src = s;
  }
  function playFree() {
    jz.next = ctx.currentTime + 0.1; jz.beat = 0; jz.phrase = null; jz.rest = 1;
    jz.timer = setInterval(() => { while (jz.next < ctx.currentTime + 0.3) jz.next += jazzBeat(jz.next); }, 60);
  }
  function jazz(onNow) {
    if (!ctx) return false;
    if (onNow) {
      if (!jz) jazzBuild();
      if (jz.want) return true;
      jz.want = true; set(jz.out.gain, 1, 0.3); apply();
      loadTrack().then(buf => { if (!jz.want || jz.src || jz.timer) return; if (buf) playTrack(buf); else playFree(); });
      return true;
    }
    if (jz && jz.want) {
      jz.want = false; set(jz.out.gain, 0, 0.25);
      if (jz.timer) { clearInterval(jz.timer); jz.timer = 0; }
      if (jz.src) { const s = jz.src; jz.src = null; setTimeout(() => { try { s.stop(); } catch (e) { /* already stopped */ } s.disconnect(); }, 600); }
    }
    return false;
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
    jazz: v => { if (v && !on) setOn(true); return jazz(v); },
    jazzOn: () => !!(jz && jz.want),
    speakers: pts => { spk = pts; if (jz) { place(jz.L, pts[0]); place(jz.R, pts[1]); } },
    listen: (p, f, u) => {
      if (!ctx) return; const l = ctx.listener;
      if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
      else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    },
  };
}
