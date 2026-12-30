'use strict';
/* Hiệu ứng, ba tiếng báo hiệu và hàng đợi gộp báo hiệu. Mỗi hàm trả về độ dài (giây). */
(() => {
  const P = window.SoundParts, { hz } = P;

  // tiếng gõ gỗ / va chạm: tiếng ồn lọc dải, tắt rất nhanh
  function hit(v, rig, t, f, peak, len, q = 1.2, type = 'bandpass') {
    v.noise(t, v.filter(type, f * (.93 + rig.rng() * .14), v.env(t, peak, .004, len), q));
  }
  // nốt có cao độ: sóng chính + bồi âm, tuỳ chọn trượt cao độ
  function tone(v, t, f, peak, len, { type = 'sine', to, attack = .006, partial = 0, ratio = 3, dest } = {}) {
    const o = v.osc(type, f, t, v.env(t, peak, attack, len, dest));
    if (to) { o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); }
    if (partial) v.osc('sine', f * ratio, t, v.env(t, peak * partial, attack, len * .35, dest));
  }

  const sfx = {
    'buoc-go': (v, rig, t) => { hit(v, rig, t, 420, .9, .07, 2.5); tone(v, t, 150, .22, .06, { to: 90 }); return .12; },
    'buoc-da': (v, rig, t) => { hit(v, rig, t, 1900, .85, .045, 1.5); hit(v, rig, t + .012, 3400, .38, .03); return .1; },
    'buoc-co': (v, rig, t) => { hit(v, rig, t, 2600, .34, .12, .6); hit(v, rig, t + .03, 900, .34, .09, .5); return .18; },
    'mo-cua': (v, rig, t) => {
      tone(v, t, 310, .07, .26, { type: 'triangle', to: 470, attack: .05 });
      hit(v, rig, t + .24, 320, .8, .09, 2); tone(v, t + .34, hz(84), .09, .5, { partial: .25 }); return .9;
    },
    'lat-giay': (v, rig, t) => { [0, .05, .11].forEach((d, i) => hit(v, rig, t + d, 2800 + i * 900, .24 - i * .05, .09, .8)); return .25; },
    'mo-bang': (v, rig, t) => { hit(v, rig, t, 500, .5, .07, 2); tone(v, t + .03, hz(67), .11, .16); tone(v, t + .09, hz(74), .12, .24); return .35; },
    'dong-bang': (v, rig, t) => { tone(v, t, hz(74), .1, .12); tone(v, t + .06, hz(67), .1, .16); hit(v, rig, t + .1, 380, .5, .08, 2); return .3; },
    'chon': (v, rig, t) => { tone(v, t, hz(79), .13, .09, { partial: .2 }); return .12; },
    // giấy bay: tiếng vút quét từ thấp lên cao, kết bằng hai nốt
    'gui-viec': (v, rig, t) => {
      const f = v.filter('bandpass', 500, v.env(t, .5, .12, .3), 1.4); v.noise(t, f);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4200, t + .42);
      tone(v, t + .34, hz(79), .12, .2, { partial: .2 }); tone(v, t + .42, hz(86), .11, .35, { partial: .2 }); return .85;
    },
    'nhan-viec': (v, rig, t) => { tone(v, t, hz(72), .17, .14, { type: 'triangle' }); tone(v, t + .11, hz(79), .17, .28, { type: 'triangle' }); return .45; },
    'loi': (v, rig, t) => { const lp = v.filter('lowpass', 900); tone(v, t, hz(55), .22, .14, { type: 'triangle', dest: lp }); tone(v, t + .13, hz(51), .22, .24, { type: 'triangle', dest: lp }); return .45; },
  };

  /* Ba báo hiệu khác nhau cả âm vực, nhịp lẫn chất tiếng:
     cần sếp  = "cốc cốc" gõ gỗ + chuông đi LÊN (âm vực giữa, như câu hỏi)
     trả lời  = bốn nốt hộp nhạc chạy nhanh, lấp lánh (âm vực cao)
     gặp lỗi  = hai tiếng trầm, chậm, đi XUỐNG nửa cung (âm vực thấp, rè nhẹ) */
  const alerts = {
    'bao-can-sep': (v, rig, t) => {
      for (const d of [0, .15]) { hit(v, rig, t + d, 820, 1.5, .07, 5); tone(v, t + d, 410, .2, .07, { to: 330 }); }
      tone(v, t + .36, hz(74), .3, .3, { type: 'triangle', partial: .3, ratio: 4 });
      tone(v, t + .54, hz(81), .32, .85, { type: 'triangle', partial: .3, ratio: 4 }); return 1.45;
    },
    'bao-tra-loi': (v, rig, t) => { [84, 88, 91, 96].forEach((m, i) => tone(v, t + i * .075, hz(m), .17, .5 + i * .12, { partial: .18 })); return 1.2; },
    'bao-loi': (v, rig, t) => {
      const lp = v.filter('lowpass', 1100);
      for (const [d, m] of [[0, 56], [.46, 55]]) { tone(v, t + d, hz(m), .23, .38, { type: 'sawtooth', attack: .02, dest: lp }); tone(v, t + d, hz(m - 12), .26, .42, { dest: lp }); }
      return 1;
    },
  };

  const ALERT_KIND = { 'bao-can-sep': 'ask', 'bao-tra-loi': 'reply', 'bao-loi': 'error' };

  /* Gộp báo hiệu: gom trong 0.3 s, mỗi loại chỉ kêu một lần, hai lần kêu cách nhau ít nhất gap,
     ưu tiên cần sếp > lỗi > trả lời; để quá 30 s thì bỏ. */
  function createAlertQueue({ fire, now = () => Date.now(), wait = setTimeout, gap = 4000, gather = 300, stale = 30000 }) {
    const order = ['bao-can-sep', 'bao-loi', 'bao-tra-loi'], pending = new Map();
    let last = -Infinity, armed = false;
    function arm(ms) { if (armed) return; armed = true; wait(flush, ms); }
    function flush() {
      armed = false;
      for (const [name, item] of pending) if (now() - item.at > stale) pending.delete(name);
      const name = order.find(n => pending.has(n));
      if (!name) return;
      const left = last + gap - now();
      if (left > 0) return arm(left);
      const item = pending.get(name); pending.delete(name); last = now(); fire(name, item.opt);
      if (pending.size) arm(gap);
    }
    return {
      push(name, opt) { pending.set(name, { at: now(), opt }); arm(Math.max(gather, last + gap - now())); },
      clear() { pending.clear(); },
    };
  }

  Object.assign(P, { sfx, alerts, ALERT_KIND, createAlertQueue });
})();
