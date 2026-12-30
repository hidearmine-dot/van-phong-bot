'use strict';
/* Nền tổng hợp âm: đường trộn, chặn đỉnh, "giọng" tự tháo node khi phát xong.
   Chạy được trên cả AudioContext lẫn OfflineAudioContext. */
(() => {
  const P = window.SoundParts ??= {};
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* Đường cong chặn đỉnh: thẳng tới 0.6, sau đó uốn mềm, không bao giờ quá 0.85 (-1.4 dBFS). */
  function ceiling() {
    const c = new Float32Array(2049);
    for (let i = 0; i < c.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      c[i] = Math.sign(x) * (a < .6 ? a : .6 + .25 * Math.tanh((a - .6) / .25));
    }
    return c;
  }

  function createRig(ctx, rng = Math.random) {
    const stats = { voices: 0, nodes: 0, made: 0 };
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, to, q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };

    const shaper = ctx.createWaveShaper(); shaper.curve = ceiling(); shaper.connect(ctx.destination);
    const master = G(1, shaper);
    const bus = { sfx: G(1, master), ambient: G(1, master), alert: G(1, master), music: null };
    const duck = G(1, master);
    bus.music = G(1, F('lowpass', 5200, duck));
    // Vang nhẹ cho hộp nhạc: một đường trễ hồi tiếp (rẻ hơn convolver).
    const echo = G(1), delay = ctx.createDelay(1), back = G(.28, delay);
    delay.delayTime.value = .33; echo.connect(delay);
    const tone = F('lowpass', 2600, back); delay.connect(tone); delay.connect(G(.35, bus.music));

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    /* Một tiếng = một giọng. end(t) hẹn tắt mọi nguồn; nguồn cuối tắt thì tháo hết node. */
    function voice(to, { pan = 0, gain = 1 } = {}) {
      const nodes = [], sources = [];
      const keep = n => { nodes.push(n); stats.nodes++; stats.made++; return n; };
      const out = keep(ctx.createGain()); out.gain.value = gain;
      if (pan && ctx.createStereoPanner) {
        const p = keep(ctx.createStereoPanner()); p.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(p); p.connect(to);
      } else out.connect(to);
      stats.voices++;
      let left = 0, begun = false;
      const free = () => { if (--left > 0) return; for (const n of nodes) n.disconnect(); stats.nodes -= nodes.length; stats.voices--; };
      const v = {
        out,
        gain(val = 0, dest = out) { const g = keep(ctx.createGain()); g.gain.value = val; g.connect(dest); return g; },
        filter(type, f, dest = out, q = .7) { const n = keep(ctx.createBiquadFilter()); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(dest); return n; },
        osc(type, f, t, dest) { const o = keep(ctx.createOscillator()); o.type = type; o.frequency.value = f; if (dest) o.connect(dest); sources.push([o, t]); return o; },
        noise(t, dest) { const s = keep(ctx.createBufferSource()); s.buffer = noise; s.loop = true; s.connect(dest); sources.push([s, t, rng() * 1.8]); return s; },
        /* Bao âm: lên trong attack, giữ tới hold, tắt dần trong release. Luôn đi từ 0 và về 0 nên không lộp bộp. */
        env(t, peak, attack, release, dest = out, hold = 0) {
          const g = v.gain(0, dest), a = Math.max(.004, attack);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
          if (hold) g.gain.setValueAtTime(peak, t + a + hold);
          g.gain.exponentialRampToValueAtTime(Math.max(peak * .001, 1e-5), t + a + hold + release);
          g.gain.linearRampToValueAtTime(0, t + a + hold + release + .012);
          return g;
        },
        /* start(): giọng chạy liên tục (gió). end(t): hẹn tắt, tự start nếu chưa. */
        start() {
          if (begun) return; begun = true; left = sources.length;
          for (const [s, at, offset] of sources) { s.onended = free; offset === undefined ? s.start(at) : s.start(at, offset); }
        },
        end(t) { v.start(); for (const [s] of sources) s.stop(t + .03); },
      };
      return v;
    }

    function duckAt(t, seconds, to = .28) {
      duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(to, t, .06); duck.gain.setTargetAtTime(1, t + seconds, .5);
    }
    return { ctx, rng, bus, master, echo, voice, duckAt, stats };
  }

  Object.assign(P, { hz, createRig });
})();
