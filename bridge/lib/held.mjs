// Hàng giữ: bot đang bận thì tin nằm lại ở đây, chưa đưa cho Orca, nên sếp còn gửi luôn, sửa hoặc bỏ được.
// Mỗi chat một hàng. Bot xong lượt thì gửi tin đầu hàng, đợi lượt đó xong mới gửi tin sau.
// Tin ghi xuống du-lieu/hang-giu.json trước khi báo "đã giữ". Mọi lần gửi đều đi qua actions.send với đúng requestId cũ.
import fs from 'node:fs';
import path from 'node:path';

const GRACE = 4000;           // vừa gửi xong: Orca chưa kịp báo "đang làm", coi như vẫn bận
const STUCK = 20000;          // không còn hỏi được lượt cũ mà chat đã rảnh từng này thì thôi đợi
const SHOW_SENT = 2 * 60e3;   // tin vừa rời hàng còn báo cho các máy biết trong chừng này
const KEEP_QUEUED = 24 * 3600e3;
const GONE = 'Tin này không còn trong hàng. Có thể vừa được gửi hoặc bỏ ở máy khác.';

export function createHeld({ actions, chats, collector, media, file, dryRun = false, every = 2000, blind = 10000 }) {
  let list = [];                // { id, botId, chatId, text, item, files, at, state: giu|gui|loi|chua, error, tried }
  let sent = [];                // { id, botId, chatId, text, item, files, at, track, queued, now }
  let rev = Date.now(), closed = false, ticking = false, checked = 0;
  const lanes = new Map();      // chatId -> { n, tail }: một chat một việc gửi tại một lúc
  const turns = new Map();      // chatId -> { track, at, idleAt }: lượt của tin vừa gửi
  const dark = new Map();       // chatId -> từ lúc nào không đọc được trạng thái
  const edited = new Map();     // id -> { by, message }: mất mạng lúc bấm Sửa thì bấm lại vẫn lấy được chữ

  function save() {
    rev = Math.max(rev + 1, Date.now());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.moi', JSON.stringify({ giu: list, gui: sent }));
    fs.renameSync(file + '.moi', file);
  }
  /** Tin đã an toàn ở Orca rồi: ghi đĩa lỗi không được làm hỏng việc trả lời (sổ requestId vẫn chặn gửi đôi). */
  const keep = () => { try { save(); } catch (e) { console.error('Chưa ghi được hàng giữ:', e.code || e.message); } };

  let raw = null;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { /* lần đầu */ }
  if (raw != null) {
    try {
      const old = JSON.parse(raw);
      if (!Array.isArray(old.giu)) throw new Error('hỏng');
      list = old.giu.map(m => (m.state === 'loi' ? m : { ...m, state: 'chua', error: null })); // tắt đột ngột: không tự gửi tin cũ
      sent = (Array.isArray(old.gui) ? old.gui : []).filter(m => Date.now() - m.at < KEEP_QUEUED);
    } catch {
      try { fs.renameSync(file, `${file}.hong-${Date.now()}`); } catch { /* để nguyên */ }
      console.error('Tệp hàng giữ bị hỏng, đã cất riêng bên cạnh tệp cũ.');
    }
  }

  const busyLane = chatId => lanes.has(chatId);
  function lane(chatId, fn) {
    const l = lanes.get(chatId) ?? { n: 0, tail: Promise.resolve() };
    lanes.set(chatId, l); l.n++;
    const p = l.tail.then(fn);
    l.tail = p.catch(() => {}).then(() => { if (!--l.n) lanes.delete(chatId); });
    return p;
  }

  const waiting = chatId => list.filter(m => m.chatId === chatId && ['giu', 'gui'].includes(m.state));
  const view = m => ({ id: m.id, botId: m.botId, chatId: m.chatId, text: m.text, item: m.item, files: media?.info(m.files) ?? [], at: m.at });
  function snapshot() {
    const now = Date.now(), old = sent.length;
    sent = sent.filter(m => now - m.at < (m.queued ? KEEP_QUEUED : SHOW_SENT));
    if (sent.length !== old) keep();
    if (now - checked > 4000 && sent.some(m => m.queued)) { checked = now; followQueued(); }
    return { rev, giu: list.map(m => ({ ...view(m), state: m.state, error: m.error ?? null })), gui: sent.map(m => ({ ...view(m), track: m.track, queued: m.queued, now: m.now })) };
  }
  /** Tin đã lỡ vào hàng của Orca: theo tới khi bot đọc. */
  async function followQueued() {
    for (const m of sent.filter(m => m.queued)) {
      const r = m.track ? await chats.track({ id: m.track }).catch(() => ({})) : { gone: true };
      if (r.gone || (r.ok && r.stage !== 'queued')) { m.queued = false; m.at = Math.max(m.at, Date.now() - SHOW_SENT + 30000); keep(); }
    }
  }

  const body = (m, now) => ({ botId: m.botId, chatId: m.chatId, text: m.text, requestId: m.id, item: m.item, files: m.files, now });
  function record(m, r, now) {
    if (!r.track && !r.queued) return;
    sent = [...sent.filter(x => x.id !== m.id), { id: m.id, botId: m.botId, chatId: m.chatId, text: m.text, item: m.item ?? null, files: m.files ?? [], at: Date.now(), track: r.track ?? null, queued: !!r.queued, now }].slice(-60);
  }

  /** Gửi một tin trong hàng. Chỉ gọi khi đang giữ lane của chat đó. */
  async function push(m, now) {
    if (!list.includes(m)) return { ok: true, duplicate: true };
    const mode = m.tried ?? now;  // đã thử mà chưa rõ kết quả thì phải lặp lại đúng lệnh cũ, sổ requestId mới chặn được
    Object.assign(m, { state: 'gui', error: null, tried: mode });
    try { save(); } catch { Object.assign(m, { state: 'loi', error: 'Máy tính không ghi được đĩa nên chưa gửi', tried: null }); return { ok: false, error: m.error }; }
    let r;
    try { r = await actions.send(body(m, mode), { repeat: true }); } catch (e) { r = { ok: false, error: 'Cầu nối lỗi: ' + e.message }; }
    if (r.ok) {
      list = list.filter(x => x !== m);
      turns.set(m.chatId, { track: r.track ?? null, at: Date.now() });
      record(m, r, mode);
    } else {
      Object.assign(m, { state: 'loi', error: r.error || 'Chưa gửi được', tried: actions.known(m.id) ? mode : null });
      if (m.files.length) media.mark(m.files, true);
    }
    keep();
    return r;
  }

  /** idle | busy | unknown. Tính cả lượt của tin vừa gửi mà Orca chưa kịp báo. */
  async function stateOf(m) {
    const s = await collector.chatState(m.botId, m.chatId);
    const t = turns.get(m.chatId);
    if (!t || s === 'unknown' || s === 'missing') return s;
    if (Date.now() - t.at < GRACE && !t.over) {
      if (s === 'busy') { t.over = true; return s; }
      const r = t.track ? await chats.track({ id: t.track }).catch(() => ({})) : {};
      if (r.ok && ['done', 'refused', 'unknown'].includes(r.stage)) { turns.delete(m.chatId); return s; }
      return 'busy';
    }
    if (s === 'busy') { t.idleAt = null; return s; }
    const r = t.track ? await chats.track({ id: t.track }).catch(() => ({})) : { gone: true };
    if (r.gone || (r.ok && ['done', 'refused', 'unknown'].includes(r.stage)) || Date.now() - (t.idleAt ??= Date.now()) > STUCK) { turns.delete(m.chatId); return 'idle'; }
    return 'busy';
  }

  /** Một cửa cho mọi tin từ trang: giữ lại khi chat đang bận, còn lại gửi như trước. Bấm trùng lúc tin đầu còn đang xử lý thì dùng chung kết quả. */
  const going = new Map();
  async function send(m) {
    if (closed || dryRun || actions.problem(m)) return actions.send(m);
    const key = actions.keyOf(m);
    if (going.has(key)) return { ...await going.get(key), duplicate: true };
    const p = route(m, key);
    going.set(key, p);
    try { return await p; } finally { going.delete(key); }
  }

  async function route(m, key) {
    const { requestId, chatId, botId, now = false, text = '', item = null, files = [] } = m;
    const direct = async () => {
      const r = await actions.send(m);
      if (r.ok && !r.duplicate && r.chatId) {
        turns.set(r.chatId, { track: r.track ?? null, at: Date.now() });
        if (r.queued) { record({ id: requestId, botId, chatId: r.chatId, text, item, files }, r, now); keep(); }
      }
      return r;
    };
    if (chatId === 'new' || actions.twinOf(key)) return direct();
    const twin = list.find(x => x.id === requestId);
    if (twin) return { ok: true, accepted: true, chatId, held: true, duplicate: true, error: null, hang: snapshot() };
    if (now || actions.known(requestId)) return lane(chatId, direct);

    const hold = () => {
      const same = list.find(x => x.state === 'giu' && x.botId === botId && x.chatId === chatId && x.text === text && x.item === item && x.files.join() === files.join() && Date.now() - x.at < 15000);
      if (same) return { ok: true, accepted: true, chatId, held: true, duplicate: true, twin: true, error: null, hang: snapshot() };
      const e = { id: requestId, botId, chatId, text, item, files, at: Date.now(), state: 'giu', error: null, tried: null };
      list.push(e);
      try { save(); } catch { list = list.filter(x => x !== e); return null; } // không ghi được đĩa thì không dám giữ
      if (files.length) media.mark(files, true);
      return { ok: true, accepted: true, chatId, held: true, error: null, hang: snapshot() };
    };
    const ahead = () => busyLane(chatId) || waiting(chatId).length > 0;
    const s = ahead() ? await collector.chatState(botId, chatId) : await stateOf({ botId, chatId });
    if (closed || s === 'missing') return direct();
    if (list.some(x => x.id === requestId)) return { ok: true, accepted: true, chatId, held: true, duplicate: true, error: null, hang: snapshot() };
    if (s === 'busy' || ahead()) { const r = hold(); if (r) return r; }
    return lane(chatId, direct);
  }

  const answer = (r = { ok: true }) => ({ ok: !!r.ok, error: r.ok ? null : r.error, ...(r.duplicate ? { duplicate: true } : {}), hang: snapshot() });

  /** POST /api/hang. do: gui (gửi luôn) | het (gửi hết luôn) | sua | bo. */
  async function act({ do: what, id, botId, chatId, by } = {}) {
    if (closed) return answer({ ok: false, error: 'Game đang đổi bản. Tin đang giữ sẽ được chuyển sang hàng chờ của Orca.' });
    if (what === 'het') {
      if (typeof chatId !== 'string' || !list.some(m => m.chatId === chatId && m.botId === botId)) return answer({ ok: false, error: GONE });
      return lane(chatId, async () => {
        const all = list.filter(m => m.chatId === chatId && m.botId === botId && m.state === 'giu');
        let now = all.length ? await collector.chatState(botId, chatId) !== 'idle' : true, last = { ok: true };
        for (const m of all) { if (!list.includes(m)) continue; last = await push(m, now); now = true; if (!last.ok) break; }
        return answer(last);
      });
    }
    if (typeof id !== 'string') return answer({ ok: false, error: 'Thiếu mã tin' });
    if (what === 'sua' && edited.has(id) && edited.get(id).by === by) return { ...answer(), message: edited.get(id).message };
    const m = list.find(x => x.id === id);
    if (!m) return answer(what === 'gui' && sent.some(x => x.id === id) ? { ok: true, duplicate: true } : { ok: false, error: GONE });
    if (what === 'gui') return lane(m.chatId, async () => {
      if (!list.includes(m)) return answer(sent.some(x => x.id === id) || actions.known(id) ? { ok: true, duplicate: true } : { ok: false, error: GONE });
      return answer(await push(m, await collector.chatState(m.botId, m.chatId) !== 'idle'));
    });
    if (what === 'sua' || what === 'bo') {
      if (m.state === 'gui') return answer({ ok: false, error: 'Tin này đang được gửi đi, không kịp ' + (what === 'sua' ? 'sửa' : 'bỏ') + ' nữa.' });
      const message = view(m), unsure = !!m.tried;
      list = list.filter(x => x !== m);
      try { save(); } catch { list.push(m); list.sort((a, b) => a.at - b.at); return answer({ ok: false, error: 'Máy tính không ghi được đĩa, tin vẫn còn trong hàng.' }); }
      if (what === 'sua') { edited.set(id, { by, message }); if (edited.size > 20) edited.delete(edited.keys().next().value); }
      if (m.files.length && !unsure) { media.mark(m.files, false); if (what === 'bo') for (const f of m.files) media.discard({ id: f }); }
      return { ...answer(), ...(what === 'sua' ? { message } : {}) };
    }
    return answer({ ok: false, error: 'Không có lệnh này' });
  }

  async function tick() {
    if (ticking || closed) return;
    ticking = true;
    try {
      const heads = new Map();
      for (const m of list) if (m.state === 'giu' && !heads.has(m.chatId)) heads.set(m.chatId, m);
      await Promise.all([...heads.values()].filter(m => !busyLane(m.chatId)).map(async m => {
        const s = await stateOf(m), { chatId } = m;
        if (closed) return;
        if (s === 'busy' || s === 'down') { dark.delete(chatId); return; }
        if (s === 'idle') { dark.delete(chatId); if (!busyLane(chatId) && list.includes(m) && m.state === 'giu') await lane(chatId, () => push(m, false)); return; }
        // chat không đọc được trạng thái nữa: thôi giữ, đưa sang Orca như bản cũ
        if (!dark.has(chatId)) { dark.set(chatId, Date.now()); return; }
        if (Date.now() - dark.get(chatId) >= blind) { dark.delete(chatId); await lane(chatId, () => handOver(chatId)); }
      }));
    } catch (e) { console.error('Hàng giữ:', e.message); } finally { ticking = false; }
  }
  const timer = setInterval(() => { if (list.some(m => m.state === 'giu')) tick(); }, every);
  timer.unref();

  /** Đưa cả hàng của một chat sang hàng chờ của Orca, đúng thứ tự. Hỏng một tin thì dừng, tin sau ở lại. */
  async function handOver(chatId, until = Infinity) {
    for (const m of list.filter(m => m.chatId === chatId && m.state === 'giu')) {
      if (Date.now() > until || !(await push(m, false)).ok) return;
    }
  }
  /** Trước khi tắt: thôi giữ thêm, chuyển hết sang Orca. Quá giờ thì phần còn lại nằm trên đĩa. */
  async function close(ms = 25000) {
    closed = true; clearInterval(timer);
    const until = Date.now() + ms;
    await Promise.race([Promise.all([...new Set(list.filter(m => m.state === 'giu').map(m => m.chatId))].map(c => lane(c, () => handOver(c, until)))), new Promise(r => setTimeout(r, ms).unref())]);
    return list.filter(m => m.state !== 'giu' ? m.tried : true).length;
  }

  return { send, act, snapshot, tick, close, stop: () => clearInterval(timer), busy: () => lanes.size > 0 };
}
