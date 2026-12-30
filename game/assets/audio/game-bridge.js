'use strict';
/* Ghép âm thanh vào game mà không sửa mã game: chỉ đọc Boss/Lighting/Hud/Dialogue/Coordination.
   Nạp SAU assets/game.js. */
(() => {
  const S = window.Sound, T = window.Coordination, B = window.Boss, M = window.OfficeLayout, L = window.Lighting, H = window.Hud, D = window.Dialogue;
  if (!S || !T || !B || !H) return;
  S.init();
  // sổ chat đang mở thì chữ gõ rơi vào ô viết, phím N không được giành
  S.hotkeyGuard = () => !D.slug;

  /* ---- bước chân, cửa, cảnh, giờ, bảng ---- */
  let x = B.x, y = B.y, stride = 0, area = null, sheet = null, talking = null;
  const areaNow = () => B.inside() ? (M.areaAt(B.x, B.y)?.id ?? area ?? 'hall') : 'out';
  const surface = () => B.inside() ? 'buoc-go' : (B.y > 1206 || Math.abs(B.x - 852) < 64 ? 'buoc-da' : 'buoc-co');
  function watch() {
    const moved = Math.hypot(B.x - x, B.y - y); x = B.x; y = B.y;
    if (moved > 120) stride = 0; // nhảy cóc (đổi cảnh), không phải đi
    else if ((stride += moved) > 30) { stride = 0; S.play(surface(), { gain: .85 + Math.random() * .3 }); }
    const now = areaNow();
    if (now !== area) {
      const door = id => id !== 'out' && id !== 'hall' && id !== 'lobby';
      if (area !== null && (door(now) || door(area) || now === 'out' || area === 'out')) S.play('mo-cua');
      area = now;
    }
    S.setScene(now === 'out' ? 'ngoài sân' : now === 'lounge' ? 'khu nghỉ' : 'trong nhà');
    const h = L.phase().h; S.setTime(h >= 5 && h < 12 ? 'sáng' : h >= 12 && h < 18 ? 'chiều' : 'tối');
    if (H.sheetName !== sheet) { S.play(H.sheetName ? (H.sheetName === 'paper' ? 'lat-giay' : 'mo-bang') : 'dong-bang'); sheet = H.sheetName; }
    if (D.slug !== talking) { if (D.slug) S.play('chon'); talking = D.slug; }
  }
  setInterval(() => { if (!document.hidden) watch(); }, 80);

  /* ---- gửi việc: bọc deliver để nghe kết quả ---- */
  const deliver = T.deliver;
  T.deliver = async message => {
    const r = await deliver(message);
    if (r.ok) S.play('gui-viec'); else if (!r.duplicate && !r.dryRun) S.play('loi');
    return r;
  };

  /* ---- báo hiệu: so ảnh chụp trạng thái mới với ảnh trước ---- */
  let before = null, base = 0;
  const rang = new Map(); // chat vừa báo "trả lời" lúc nào, để việc xong không reo lần hai
  const failed = v => /fail|error|crash|lỗi/i.test(v ?? '');
  function snapshot() {
    const asks = new Set(), errors = new Set(), running = new Set(), outcome = new Map(), jobs = new Map(), replied = new Map(), asking = new Set();
    for (const b of T.bots) {
      for (const a of b.asks) asking.add(b.id + '|' + a.chatId);
      for (const a of b.asks) asks.add(b.id + '|' + a.item + '|' + a.version + '|' + (a.question || a.title));
      if (b.state === 'ask' && !b.asks.length) asks.add(b.id + '|cho');
      if (b.state === 'err') errors.add(b.id);
      for (const c of b.chats) { const k = b.id + '|' + c.id; if (c.running) running.add(k); outcome.set(k, c.lastOutcome); if (c.repliedAt) replied.set(k, c.repliedAt); }
    }
    for (const j of T.sent) jobs.set(j.botId + '|' + j.chatId + '|' + j.at, j.stage);
    return { asks, errors, running, outcome, jobs, replied, asking };
  }
  function listen() {
    S.setWorking(T.bots.reduce((n, b) => n + T.running(b), 0));
    if (!T.link.connected || !T.bots.length) return;
    const now = snapshot();
    base ||= window.OrcaLink.latest?.at ?? Date.now();
    if (before) {
      const fresh = (a, b) => [...a].some(k => !b.has(k));
      if (fresh(now.asks, before.asks)) S.play('bao-can-sep');
      if (fresh(now.errors, before.errors)) S.play('bao-loi');
      // có repliedAt thì tin vào nó (chat mới thấy lần đầu: so với giờ mở trang); không có thì suy từ việc chat ngừng chạy
      const reply = k => { rang.set(k, Date.now()); S.play('bao-tra-loi'); };
      for (const [k, at] of now.replied) if (at > (before.replied.get(k) ?? base)) reply(k);
      for (const k of before.running) if (!now.running.has(k)) {
        if (failed(now.outcome.get(k))) S.play('bao-loi'); else if (!now.replied.has(k) && !now.asking.has(k)) reply(k); // dừng để hỏi thì chỉ reo "cần sếp"
      }
      for (const [k, stage] of now.jobs) {
        const old = before.jobs.get(k);
        if (old === stage) continue;
        if (stage === 'work' && old === 'sent') S.play('nhan-viec');
        const chat = k.slice(0, k.lastIndexOf('|'));
        if (stage === 'done' && !(Date.now() - rang.get(chat) < 60000)) S.play('bao-tra-loi');
        if (stage === 'err') S.play('bao-loi');
      }
    }
    before = now;
  }
  T.onChange(listen);

  /* ---- nút loa + nút cài đặt ở góc phải ---- */
  const corner = document.getElementById('corner');
  if (corner && window.SoundPanel) {
    const row = document.createElement('div'); row.id = 'sound-tokens';
    const speaker = window.SoundPanel.speaker(), gear = document.createElement('button');
    gear.type = 'button'; gear.title = 'Cài đặt âm thanh'; gear.setAttribute('aria-label', gear.title);
    const knob = (cx, cy) => ['circle', { cx, cy, r: 3.5, fill: '#f9c100' }];
    gear.append(window.SoundPanel.icon([['path', { d: 'M5 9h22M5 16h22M5 23h22' }], knob(11, 9), knob(21, 16), knob(13, 23)]));
    let panel = null;
    gear.onclick = () => {
      if (H.sheetName === 'sound') { H.closeSheet(); return; }
      panel = window.SoundPanel.create();
      H.sheet('sound', panel.node, () => panel.destroy());
    };

    row.append(speaker, gear); corner.append(row);
  }
})();
