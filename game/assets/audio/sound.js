'use strict';
/* Cổng chung của âm thanh. Nạp sau sound-kit, sound-effects, sound-music, sound-ambience, sound-settings.
   Sound.init / unlock / play / setScene / setTime / setWorking / settings.get|set / toggleMute / preview / on('change'). */
window.Sound = (() => {
  const P = window.SoundParts, listeners = new Set();
  const world = { scene: 'trong nhà', time: 'chiều', working: 0 };
  let cfg = null, rig = null, composer = null, ambience = null, timer = 0, unlocked = false, busyUntil = 0, previewStop = 0, quiet = false;
  const lastPlayed = new Map();
  const iOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  const allowed = () => !!cfg && !cfg.muted && cfg.mode !== 'silent' && !P.quietNow(cfg.quiet);
  const continuous = () => allowed() && cfg.mode === 'full' && !(document.hidden && cfg.hiddenMusicOff);
  const state = () => ({
    unlocked, muted: cfg.muted, quiet, mode: cfg.mode, audible: allowed() && unlocked,
    context: rig?.ctx.state ?? 'closed', scene: world.scene, time: world.time, working: world.working,
  });
  function emit() {
    const detail = { settings: get(), state: state() };
    for (const f of listeners) f(detail);
    window.dispatchEvent(new CustomEvent('sound:change', { detail }));
  }

  function open() {
    if (rig) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    rig = P.createRig(new Ctx({ latencyHint: 'playback' }));
    composer = P.createComposer(rig, () => world.time);
    ambience = P.createAmbience(rig, () => world);
    levels(true);
    timer = setInterval(pump, 100);
    return true;
  }
  function close() {
    if (!rig) return;
    const old = rig; rig = composer = ambience = null;
    clearInterval(timer); clearTimeout(previewStop);
    const t = old.ctx.currentTime;
    old.master.gain.setTargetAtTime(0, t, .012);
    setTimeout(() => old.ctx.close().catch(() => {}), 80);
  }
  function levels(now) {
    if (!rig) return;
    const t = rig.ctx.currentTime;
    for (const [name, curve] of Object.entries(P.GAIN)) {
      const g = rig.bus[name].gain, v = curve(cfg[name]);
      now ? g.setValueAtTime(v, t) : g.setTargetAtTime(v, t, .08);
    }
  }
  function wake() { if (rig.ctx.state !== 'running') rig.ctx.resume().catch(() => {}); }

  function pump() {
    if (!rig) return;
    const t = rig.ctx.currentTime;
    if (continuous()) {
      wake();
      if (rig.ctx.state !== 'running') return;
      busyUntil = Math.max(busyUntil, t); // nốt đã hẹn phải ngân xong rồi mới cho card nghỉ
      const ahead = document.hidden ? 2.5 : .35; // tab ẩn: trình duyệt bóp timer còn ~1 lần/giây
      composer.fill(t + ahead); ambience.fill(t + ahead);
    } else {
      ambience.stop(); composer.reset();
      // không còn gì để phát thì cho card âm thanh nghỉ (iOS khó đánh thức lại nên giữ chạy)
      if (!iOS && rig.ctx.state === 'running' && t > busyUntil + 6) rig.ctx.suspend().catch(() => {});
    }
  }
  function apply() {
    quiet = P.quietNow(cfg.quiet);
    if (!allowed()) { queue.clear(); close(); }
    else if (unlocked && open()) { levels(); wake(); pump(); }
  }

  function emitSound(table, name, opt, bus) {
    wake();
    const t = rig.ctx.currentTime + .02, v = rig.voice(bus, opt), len = table[name](v, rig, t);
    v.end(t + len);
    busyUntil = Math.max(busyUntil, t + len);
    return len;
  }
  const queue = P.createAlertQueue({
    fire(name, opt) {
      if (!allowed() || !rig || !cfg.alerts[P.ALERT_KIND[name]]) return;
      rig.duckAt(rig.ctx.currentTime, 2);
      emitSound(P.alerts, name, opt, rig.bus.alert);
    },
  });

  function play(name, opt = {}) {
    if (!allowed() || !rig) return false;
    if (P.alerts[name]) {
      if (!cfg.alerts[P.ALERT_KIND[name]]) return false;
      queue.push(name, opt); return true;
    }
    if (!P.sfx[name] || cfg.mode !== 'full' || document.hidden) return false;
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -1e9) < 70) return false; // không chồng cùng một tiếng
    lastPlayed.set(name, now);
    emitSound(P.sfx, name, opt, rig.bus.sfx);
    return true;
  }
  /* Nghe thử trong bảng cài đặt: phát cả khi mức hiện tại đang không dùng loại đó; tắt tiếng thì không phát. */
  function preview(what) {
    if (cfg.muted) return false;
    unlocked = true;
    const temporary = !rig;
    if (!open()) return false;
    wake(); levels();
    const t = rig.ctx.currentTime;
    if (P.alerts[what]) { rig.duckAt(t, 2); emitSound(P.alerts, what, {}, rig.bus.alert); }
    else if (P.sfx[what]) emitSound(P.sfx, what, {}, rig.bus.sfx);
    else if (what === 'sfx') ['buoc-go', 'chon', 'gui-viec'].forEach((n, i) => setTimeout(() => rig && emitSound(P.sfx, n, {}, rig.bus.sfx), i * 320));
    else if (what === 'music' || what === 'ambient') {
      const one = what === 'music' ? P.createComposer(rig, () => world.time)
        : P.createAmbience(rig, () => ({ ...world, scene: 'ngoài sân', working: 4 }));
      one.fill(t + 7); busyUntil = t + 9;
      if (what === 'ambient') previewStop = setTimeout(() => one.stop(), 7000);
    } else return false;
    if (temporary && !allowed()) setTimeout(() => { if (!allowed()) close(); }, 10000);
    return true;
  }

  function get() { return cfg ? P.merge(cfg, {}) : P.load(); }
  function set(patch) {
    init();
    cfg = P.merge(cfg, patch); P.save(cfg); apply(); emit();
    return get();
  }
  // một chạm: tắt hẳn / mở lại đúng mức cũ (đang "Im lặng" thì mở ra "Đầy đủ")
  function toggleMute() {
    init();
    const silent = cfg.muted || cfg.mode === 'silent';
    return set(silent ? { muted: false, mode: cfg.mode === 'silent' ? 'full' : cfg.mode } : { muted: true });
  }
  function unlock() {
    init();
    const first = !unlocked; unlocked = true;
    if (allowed() && open()) { wake(); pump(); }
    if (first) emit();
    return Promise.resolve(rig?.ctx.state ?? 'closed');
  }
  function init() {
    if (cfg) return api;
    cfg = P.load(); quiet = P.quietNow(cfg.quiet);
    const gesture = () => { unlock(); if (rig && rig.ctx.state !== 'running' && continuous()) wake(); };
    // cảm ứng: trình duyệt chỉ tính pointerup/touchend/click là thao tác của người dùng
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(type, gesture, true);
    addEventListener('keydown', e => {
      const typing = e.target?.isContentEditable || e.target?.tagName === 'TEXTAREA' || (e.target?.tagName === 'INPUT' && !/range|checkbox|radio|button/.test(e.target.type));
      if (e.code === 'KeyN' && !typing && (api.hotkeyGuard?.(e) ?? true) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleMute();
      unlock();
    }, true);
    document.addEventListener('visibilitychange', () => { if (rig) pump(); });
    addEventListener('storage', e => { if (e.key === P.KEY) { cfg = P.load(); apply(); emit(); } }); // hai tab cùng theo một cài đặt
    setInterval(() => { const q = P.quietNow(cfg.quiet); if (q !== quiet) { apply(); emit(); } }, 15000);
    return api;
  }

  const pickFrom = (list, v, d) => list.includes(v) ? v : d;
  const api = {
    init, unlock, play, preview, toggleMute,
    setScene(s) { const n = pickFrom(['trong nhà', 'ngoài sân', 'khu nghỉ'], s, world.scene); if (n !== world.scene) { world.scene = n; emit(); } },
    setTime(v) { const n = pickFrom(['sáng', 'chiều', 'tối'], v, world.time); if (n !== world.time) { world.time = n; emit(); } },
    setWorking(n) { world.working = Math.max(0, n | 0); },
    settings: { get, set },
    on(type, f) { if (type !== 'change') return () => {}; listeners.add(f); return () => listeners.delete(f); },
    get state() { init(); return state(); },
    stats: () => ({ ...(rig?.stats ?? { voices: 0, nodes: 0, made: 0 }), context: rig?.ctx.state ?? 'closed', music: composer?.info ?? null }),
  };
  return api;
})();
