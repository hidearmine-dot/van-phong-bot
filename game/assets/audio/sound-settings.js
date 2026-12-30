'use strict';
/* Cài đặt nhớ trên từng máy (localStorage), mức chọn nhanh và giờ yên lặng. */
(() => {
  const P = window.SoundParts, KEY = 'van-phong-am-thanh';
  const phone = () => !!window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const defaults = () => ({
    mode: phone() ? 'alerts' : 'full', muted: false, music: .25, sfx: .6, ambient: .4,
    alerts: { ask: true, reply: true, error: true }, hiddenMusicOff: true,
    quiet: { on: false, from: '22:00', to: '07:00' },
  });
  const unit = (v, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(0, Math.min(1, +v)) : d;
  const clock = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d;

  // trộn phần mới vào cài đặt cũ, bỏ giá trị sai kiểu (dữ liệu lưu có thể đã hỏng)
  function merge(base, patch) {
    const p = patch && typeof patch === 'object' ? patch : {};
    const bool = (v, d) => typeof v === 'boolean' ? v : d;
    return {
      mode: ['full', 'alerts', 'silent'].includes(p.mode) ? p.mode : base.mode,
      muted: bool(p.muted, base.muted),
      music: unit(p.music, base.music), sfx: unit(p.sfx, base.sfx), ambient: unit(p.ambient, base.ambient),
      alerts: { ask: bool(p.alerts?.ask, base.alerts.ask), reply: bool(p.alerts?.reply, base.alerts.reply), error: bool(p.alerts?.error, base.alerts.error) },
      hiddenMusicOff: bool(p.hiddenMusicOff, base.hiddenMusicOff),
      quiet: { on: bool(p.quiet?.on, base.quiet.on), from: clock(p.quiet?.from, base.quiet.from), to: clock(p.quiet?.to, base.quiet.to) },
    };
  }
  const load = () => { try { return merge(defaults(), JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* chế độ riêng tư: chỉ nhớ trong phiên */ } };

  function quietNow(q, date = new Date()) {
    if (!q.on || q.from === q.to) return false;
    const now = date.getHours() * 60 + date.getMinutes(), min = v => +v.slice(0, 2) * 60 + +v.slice(3);
    const a = min(q.from), b = min(q.to);
    return a < b ? now >= a && now < b : now >= a || now < b;
  }
  // thanh trượt 0..1 -> hệ số khuếch đại (cong để nấc thấp chỉnh được mịn)
  const GAIN = { music: v => .8 * Math.pow(v, .66), sfx: v => 2.6 * Math.pow(v, 1.3), ambient: v => 2 * Math.pow(v, 1.3), alert: () => .95 };

  Object.assign(P, { KEY, defaults, merge, load, save, quietNow, GAIN });
})();
