'use strict';
/* Không gian: gõ phím xa theo số bot đang làm, chim + gió ngoài sân, máy cà phê ở khu nghỉ, dế buổi tối. */
(() => {
  const P = window.SoundParts;
  function createAmbience(rig, state) {
    const R = rig.rng, ctx = rig.ctx, next = { keys: 0, bird: 0, coffee: 0, cricket: 0 };
    let wind = null, started = false;
    const soon = (from, a, b) => from + a + R() * (b - a);

    function windOn(t) {
      if (wind) return;
      const v = rig.voice(rig.bus.ambient), level = v.gain(0), lp = v.filter('lowpass', 420, level);
      const lfo = v.osc('sine', .11, t), depth = v.gain(170, lp.frequency); lfo.connect(depth);
      v.noise(t, lp);
      level.gain.setValueAtTime(0, t); level.gain.setTargetAtTime(.11, t, .8);
      v.start();
      wind = { v, level };
    }
    function windOff(t) {
      if (!wind) return;
      wind.level.gain.cancelScheduledValues(t); wind.level.gain.setTargetAtTime(0, t, .35); wind.v.end(t + 2.2); wind = null;
    }
    function keys(t) { // một tràng 3–7 phím, mỗi phím là tiếng lách tách đục vì ở xa
      const pan = R() * 1.4 - .7, v = rig.voice(rig.bus.ambient, { pan }), count = 3 + (R() * 5 | 0);
      let at = t;
      for (let i = 0; i < count; i++) { v.noise(at, v.filter('bandpass', 1500 + R() * 1400, v.env(at, .24 + R() * .16, .004, .025), 2.2)); at += .07 + R() * .11; }
      v.end(at + .1);
    }
    function bird(t) {
      const v = rig.voice(rig.bus.ambient, { pan: R() * 1.6 - .8 }), base = 2600 + R() * 1500, count = 2 + (R() * 3 | 0);
      for (let i = 0; i < count; i++) {
        const at = t + i * .16, o = v.osc('sine', base, at, v.env(at, .07, .012, .09));
        o.frequency.setValueAtTime(base, at); o.frequency.exponentialRampToValueAtTime(base * (i % 2 ? .82 : 1.28), at + .09);
      }
      v.end(t + count * .16 + .15);
    }
    function coffee(t) { // tiếng xì hơi rồi nhỏ giọt ùng ục
      const v = rig.voice(rig.bus.ambient, { pan: .35 });
      v.noise(t, v.filter('highpass', 3800, v.env(t, .07, .5, .8, v.out, .6)));
      for (let i = 0; i < 16; i++) {
        const at = t + 1.8 + i * .16 + R() * .08, o = v.osc('sine', 240, at, v.env(at, .09, .01, .07));
        o.frequency.setValueAtTime(190 + R() * 160, at); o.frequency.exponentialRampToValueAtTime(520, at + .07);
      }
      v.end(t + 5);
    }
    function cricket(t, loud) {
      const v = rig.voice(rig.bus.ambient, { pan: R() * 1.6 - .8, gain: loud });
      for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) { const at = t + c * .42 + i * .038; v.osc('sine', 4300, at, v.env(at, .03, .006, .02)); }
      v.end(t + 1.5);
    }

    return {
      fill(until) {
        const now = ctx.currentTime, { scene, time, working } = state(), out = scene === 'ngoài sân', night = time === 'tối';
        if (!started || next.keys < now - 3) { started = true; Object.assign(next, { keys: now + .5, bird: now + 1, coffee: now + 2, cricket: now + 1.5 }); }
        out ? windOn(now + .05) : windOff(now + .05);
        while (next.keys < until) {
          const n = Math.min(6, working);
          if (n > 0 && !out) keys(next.keys);
          next.keys = soon(next.keys, 2.2 / Math.max(1, n), 7 / Math.max(1, n));
        }
        while (next.bird < until) { if (out && !night) bird(next.bird); next.bird = soon(next.bird, 2.5, 8); }
        while (next.coffee < until) { if (scene === 'khu nghỉ') coffee(next.coffee); next.coffee = soon(next.coffee, 22, 45); }
        while (next.cricket < until) { if (night) cricket(next.cricket, out ? 1 : .35); next.cricket = soon(next.cricket, 1.6, 4.5); }
      },
      stop() { windOff(ctx.currentTime + .02); started = false; },
    };
  }
  P.createAmbience = createAmbience;
})();
