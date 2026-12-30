'use strict';
/* Người soạn nhạc: mỗi bản gồm dạo đầu, A, A', B, A'', kết, rồi nghỉ. Hoà âm chọn theo giờ,
   giai điệu dựng từ một động cơ 2 ô nhịp rồi lặp, chuyển theo hợp âm, biến tấu. */
(() => {
  const P = window.SoundParts, { hz } = P;
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
  // progs: bậc hợp âm (0 = chủ âm). Mỗi vòng 4 ô nhịp.
  const MOODS = {
    'sáng': { key: 65, scale: MAJOR, bpm: 86, swing: .08, lead: 'box', comp: 'pluck', drums: 'shaker',
      progs: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 2, 5], [0, 3, 1, 4]] },
    'chiều': { key: 60, scale: MAJOR, bpm: 74, swing: .16, lead: 'box', comp: 'ep', drums: 'lofi',
      progs: [[3, 2, 1, 0], [1, 4, 0, 5], [3, 4, 2, 5], [0, 5, 1, 4]] },
    'tối': { key: 57, scale: MINOR, bpm: 62, swing: .1, lead: 'box', comp: 'pad', drums: 'brush',
      progs: [[0, 5, 2, 6], [3, 6, 2, 5], [0, 3, 5, 4], [5, 6, 0, 0]] },
  };
  // ô nhịp = 8 móc đơn; mỗi động cơ là [vị trí, độ dài]
  const CELLS = [[[0, 2], [2, 2], [4, 4]], [[0, 3], [3, 1], [4, 2], [6, 2]], [[0, 4], [4, 1], [5, 1], [6, 2]],
    [[1, 1], [2, 2], [4, 4]], [[0, 6], [6, 2]], [[0, 2], [3, 1], [4, 4]]];

  const inst = {
    box(rig, t, m, len, g) {
      const v = rig.voice(rig.bus.music, { gain: g }), send = v.gain(.45, rig.echo); v.out.connect(send);
      const d = Math.min(2.2, .7 + len);
      v.osc('sine', hz(m), t, v.env(t, .2, .006, d));
      v.osc('sine', hz(m) * 2, t, v.env(t, .045, .006, d * .5));
      v.osc('sine', hz(m) * 5.4, t, v.env(t, .018, .004, .09));
      v.end(t + d + .1);
    },
    ep(rig, t, m, len, g) {
      const v = rig.voice(rig.bus.music, { gain: g }), env = v.env(t, .09, .018, len);
      const car = v.osc('sine', hz(m), t, env), depth = v.gain(0, car.frequency);
      depth.gain.setValueAtTime(hz(m) * .8, t); depth.gain.exponentialRampToValueAtTime(hz(m) * .05, t + Math.min(len, .7));
      v.osc('sine', hz(m), t, depth);
      v.end(t + len + .06);
    },
    pluck(rig, t, m, len, g) {
      const v = rig.voice(rig.bus.music, { gain: g });
      v.osc('triangle', hz(m), t, v.filter('lowpass', 2400, v.env(t, .1, .008, Math.min(len, .9))));
      v.end(t + Math.min(len, .9) + .06);
    },
    pad(rig, t, m, len, g) {
      const v = rig.voice(rig.bus.music, { gain: g }), lp = v.filter('lowpass', 1100, v.env(t, .033, .35, .9, v.out, Math.max(.1, len - .5)));
      for (const cents of [-6, 6]) v.osc('triangle', hz(m), t, lp).detune.value = cents;
      v.end(t + len + .8);
    },
    bass(rig, t, m, len, g) {
      const v = rig.voice(rig.bus.music, { gain: g }), env = v.env(t, .2, .015, len);
      v.osc('sine', hz(m), t, env); v.osc('triangle', hz(m), t, v.filter('lowpass', 420, v.gain(.45, env)));
      v.end(t + len + .08);
    },
    kick(rig, t, g) {
      const v = rig.voice(rig.bus.music, { gain: g }), o = v.osc('sine', 105, t, v.env(t, .28, .005, .16));
      o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(48, t + .12); v.end(t + .2);
    },
    tick(rig, t, g, f, len, q) {
      const v = rig.voice(rig.bus.music, { gain: g }); v.noise(t, v.filter('bandpass', f, v.env(t, .1, .005, len), q)); v.end(t + len + .04);
    },
  };

  function createComposer(rig, getTime) {
    const R = rig.rng, pick = a => a[R() * a.length | 0];
    let piece = null, bar = 0, cursor = null, count = 0;

    // bậc âm giai -> nốt MIDI
    let out = null;
    const session = () => {
      const dry = rig.ctx.createGain(), wet = rig.ctx.createGain();
      dry.connect(rig.bus.music); wet.connect(rig.echo); return { dry, wet };
    };
    // "bàn trộn" đưa cho nhạc cụ: cùng mặt với rig nhưng đi qua phiên hiện tại
    const desk = { voice: (_, opt) => rig.voice(out.dry, opt), bus: rig.bus, get echo() { return out.wet; } };
    const note = (mood, step, base) => base + 12 * Math.floor(step / 7) + mood.scale[((step % 7) + 7) % 7];
    const chord = deg => [deg, deg + 2, deg + 4, deg + 6];
    // nốt hợp âm gần nhất với bậc đang đứng
    const snap = (step, deg) => {
      for (let d = 0; d < 7; d++) for (const s of [step + d, step - d]) if ([0, 2, 4].includes((((s - deg) % 7) + 7) % 7)) return s;
      return step;
    };
    const motif = () => {
      const cells = [pick(CELLS), pick(CELLS)];
      return cells.map(c => c.map(([at, len]) => ({ at, len, move: pick([-2, -1, -1, 0, 1, 1, 2, 3]) })));
    };

    function compose(time) {
      const mood = MOODS[time] ?? MOODS['chiều'];
      const a = pick(mood.progs), b = pick(mood.progs.filter(p => p !== a));
      const A = motif(), B = motif(), bars = [];
      const section = (name, prog, m, count) => {
        for (let i = 0; i < count; i++) bars.push({ name, i, deg: prog[i % 4], next: prog[(i + 1) % 4], cell: m && m[i % 2], last: i === count - 1 });
      };
      section('intro', a, null, 4); section('A', a, A, 8); section('A2', a, A, 8);
      section('B', b, B, 8); section('A3', a, A, 8); section('outro', [0, 0, 0, 0], null, 2);
      return { time, mood, bars, step: 7 + pick([0, 2, 4]), voicing: null, drumsOn: R() < .8, restAfter: 14 + R() * 18, number: ++count };
    }

    function playBar(t, info) {
      const { mood } = piece, beat = 60 / mood.bpm, eighth = beat / 2, length = beat * 4;
      const at = e => t + e * eighth + (e % 2 ? eighth * mood.swing : 0);
      const human = () => .9 + R() * .2;
      // hoà âm: đảo hợp âm sao cho các bè đi quãng ngắn nhất so với hợp âm trước
      const prev = piece.voicing ?? [60, 64, 67, 71];
      const voicing = chord(info.deg).map((s, i) => {
        let m = note(mood, s, mood.key - 12);
        while (m < prev[i] - 6) m += 12; while (m > prev[i] + 6) m -= 12;
        while (m < 52) m += 12; while (m > 74) m -= 12;
        return m;
      }).sort((x, y) => x - y);
      piece.voicing = voicing;
      const ending = info.name === 'outro' && info.last;

      if (mood.comp === 'ep') { voicing.forEach((m, i) => { inst.ep(desk, at(0) + i * .012, m, beat * 1.6, human()); inst.ep(desk, at(3) + i * .008, m, beat * 1.8, .65 * human()); }); }
      else if (mood.comp === 'pad') voicing.forEach(m => inst.pad(desk, t, m, length, 1));
      else [0, 2, 4, 6].forEach((e, i) => inst.pluck(desk, at(e), voicing[[0, 2, 1, 3][i]], beat * 1.2, human()));

      const root = note(mood, info.deg, mood.key - 24);
      const low = root < 38 ? root + 12 : root > 50 ? root - 12 : root;
      if (ending || mood.comp === 'pad') inst.bass(desk, t, low, length * .9, 1);
      else if (!(info.name === 'intro' && info.i < 2)) {
        inst.bass(desk, at(0), low, beat * 1.7, 1); inst.bass(desk, at(4), low + 7, beat * 1.2, .8);
        if (info.deg !== info.next && R() < .5) inst.bass(desk, at(7), low + (R() < .5 ? 2 : -1), eighth * .8, .6);
      }

      if (info.cell) {
        const answer = info.i % 8 === 7, notes = answer ? [{ at: 0, len: 6, move: 0 }] : info.cell;
        for (const n of notes) {
          let step = piece.step + n.move;
          if (n.at % 4 === 0) step = snap(step, info.deg);
          if (answer) step = snap(step, info.last ? 0 : info.deg);
          if (step > 13) step -= 3; if (step < 4) step += 3;
          piece.step = step;
          const m = note(mood, step, mood.key + (info.name === 'B' ? 12 : 0));
          inst[mood.lead](desk, at(n.at), m, n.len * eighth, (n.at % 4 ? .75 : 1) * human());
          // biến tấu ở đoạn lặp: nốt láy lên đầu phách
          if (info.name !== 'A' && n.len >= 4 && R() < .35) inst.box(desk, at(n.at + 2), note(mood, snap(step + 2, info.deg), mood.key), eighth, .45);
        }
      } else if (info.name === 'intro' || ending) {
        voicing.forEach((m, i) => inst.box(desk, at(ending ? 0 : i * 2) + i * .09, m + 12, beat, .55));
      }

      if (piece.drumsOn && info.name !== 'intro' && info.name !== 'outro') {
        if (mood.drums === 'lofi') { inst.kick(desk, at(0), 1); inst.kick(desk, at(5), .6); for (const e of [2, 6]) inst.tick(desk, at(e), 1.1, 1700, .08, 1.2); for (let e = 0; e < 8; e++) inst.tick(desk, at(e), e % 2 ? .3 : .45, 7500, .035, 1); }
        else if (mood.drums === 'shaker') { inst.kick(desk, at(0), .6); for (let e = 0; e < 8; e++) inst.tick(desk, at(e), e % 2 ? .55 : .3, 6000, .06, 1.4); inst.tick(desk, at(4), .7, 1500, .06, 2); }
        else for (const e of [2, 6]) inst.tick(desk, at(e), .5, 3200, .22, .6);
      }
      return length;
    }

    return {
      /* Hẹn nốt cho tới thời điểm until (giây của context). */
      fill(until) {
        const now = rig.ctx.currentTime;
        out ??= session();
        if (cursor === null || cursor < now - .2) cursor = now + .1;
        while (cursor < until) {
          const time = getTime();
          if (!piece || bar >= piece.bars.length || (piece.time !== time && bar % 4 === 0)) {
            if (piece && bar >= piece.bars.length) { cursor += piece.restAfter; piece = null; continue; } // quãng nghỉ
            piece = compose(time); bar = 0;
          }
          cursor += playBar(cursor, piece.bars[bar++]);
        }
      },
      reset() {
        cursor = null; piece = null; bar = 0;
        if (!out) return;
        const old = out; out = null;
        for (const g of [old.dry, old.wet]) g.gain.setTargetAtTime(0, rig.ctx.currentTime, .12);
        setTimeout(() => { old.dry.disconnect(); old.wet.disconnect(); }, 900);
      },
      get info() { return piece && { time: piece.time, number: piece.number, bar, bars: piece.bars.length, section: piece.bars[bar - 1]?.name }; },
    };
  }
  Object.assign(P, { MOODS, createComposer });
})();
