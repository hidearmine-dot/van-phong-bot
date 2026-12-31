// API "việc con": nhờ bot cử người làm riêng, cất và mở lại việc con hoặc chat cho danh sách gọn.
// Việc con: cất chỉ là ẩn trong game. Chat: cất bằng `orca bot chats close`, mở lại bằng `orca bot chats open`.
// Sổ viec-con-cat.json chỉ có mã và giờ, không có chữ của chat. Dòng "đang nhờ" nằm ở đây nên mọi máy thấy như nhau.
import crypto from 'node:crypto';
import path from 'node:path';
import { orca } from './orca.mjs';
import { createSafeBook } from './safe-book.mjs';

/** Câu cố định nối sau việc sếp gõ. */
export const ASK = 'Nhờ bạn cử một worker làm riêng việc này, gắn với chat này. Xong thì báo kết quả ngay ở đây.';
const SHOW = 10 * 60e3;       // dòng "Bot làm luôn" tự hết sau chừng này
const KEEP = 24 * 3600e3, CAP = 3000, MAX = 7000, EARLY = 3000, FINDING = 60e3;
const OVER = ['done', 'stop', 'err'], LIVE = ['run', 'ask', 'wait'];

// Lý do Orca đưa ra (nguyên văn của `bot chats close`) -> câu dễ hiểu
const WHY = [
  [/is working, has a message waiting|waits for an answer/i, 'Chat này đang làm dở, còn tin chờ, hoặc đang đợi trả lời.'],
  [/cannot tell yet/i, 'Orca chưa rõ chat này còn làm không. Đợi một lát rồi cất lại.'],
  [/changed while it was being closed/i, 'Chat vừa có thay đổi đúng lúc cất. Thử lại lần nữa.'],
  [/Home Chat/i, 'Chat chính luôn mở, không cất được.'],
  [/is a worker/i, 'Đây là chat của người làm việc con, không phải chat mẹ.'],
  [/group chat/i, 'Chat này thuộc một nhóm chat nên phải để mở.'],
  [/teammate/i, 'Chat này của đồng nghiệp hoặc họ đang mở nên phải để đó.'],
  [/automation/i, 'Chat này có lịch tự chạy nên phải để mở.'],
  [/running workers, unread mail/i, 'Chat này còn việc con đang chạy, thư chưa đọc hoặc câu hỏi chưa ai trả lời.'],
  [/looking at it/i, 'Chat này đang mở trên màn hình Orca. Chuyển Orca sang chat khác rồi cất lại.'],
  [/open items/i, 'Chat này còn việc chưa xong trên bảng việc.'],
  [/read its items/i, 'Orca chưa đọc được bảng việc của chat này. Thử lại sau.'],
  [/after a restart/i, 'Chat này còn việc phải làm tiếp sau khi Orca mở lại.'],
  [/pinned/i, 'Chat này đang được ghim trong Orca. Bỏ ghim rồi cất lại.'],
  [/asking from/i, 'Đây là chat đang gọi lệnh nên không tự cất được.'],
  [/no such chat/i, 'Orca không thấy chat này nữa.'],
];
export const inWords = reason => WHY.find(([re]) => re.test(reason ?? ''))?.[1] ?? 'Orca chưa cho cất chat này. Mở chat trong Orca để xem vì sao.';

export function createKidsApi({ collector, held, actions, chats, dir, dryRun = false }) {
  const book = createSafeBook({ file: path.join(dir, 'viec-con-cat.json'), name: 'Sổ cất việc con', blank: () => ({ cat: {}, dong: {}, nho: [] }), good: r => [r.cat, r.dong].every(o => o && typeof o === 'object' && !Array.isArray(o)) && Array.isArray(r.nho) });
  let raw = book.read().raw;
  const change = fn => { const r = book.change(fn); if (r.ok) raw = r.raw; return r; };
  // nho: { id, botId, chatId, at, h, known: [mã việc đã có lúc gửi], state: doi|dang|loi|luon|khong, until? }
  let asks = raw.nho.filter(p => p?.id && Date.now() - p.at < KEEP).map(p => ({ ...p, known: new Set(p.known) }));
  const words = new Map();      // id -> việc sếp gõ, chỉ trong bộ nhớ
  const keep = () => { const r = change(b => { b.nho = asks.map(p => ({ id: p.id, botId: p.botId, chatId: p.chatId, at: p.at, h: p.h, known: [...p.known], state: p.state, ...(p.held ? { held: true } : {}), ...(p.until ? { until: p.until } : {}) })); }); if (!r.ok) console.error('Chưa ghi được dòng đang nhờ:', r.error); };
  const drop = p => { asks = asks.filter(x => x !== p); words.delete(p.id); };
  const flights = new Map();
  const once = (key, fn) => { if (!flights.has(key)) flights.set(key, fn().finally(() => flights.delete(key))); return flights.get(key); };
  const no = error => ({ ok: false, error });
  const works = botId => (collector.facts().bots.find(b => b.id === botId)?.work ?? []).map(w => w.dispatchId);

  /** Biết trước là không cất được thì trả lý do. */
  function mustStay(b, c, items, giu) {
    if (c.home) return 'Chat chính luôn mở, không cất được.';
    if (c.running || b.asks.some(a => a.chatId === c.id)) return 'Chat này đang làm hoặc đang chờ trả lời.';
    if (items.some(i => i.chat?.id === c.id)) return 'Chat này còn việc chưa xong trên bảng việc.';
    if (b.kids.some(k => k.parent === c.id && LIVE.includes(k.state))) return 'Chat này còn việc con chưa xong.';
    if (giu.some(m => m.chatId === c.id)) return 'Chat này còn tin chưa gửi.';
    if (asks.some(p => p.chatId === c.id && ['doi', 'dang', 'loi'].includes(p.state))) return 'Đang nhờ bot cử người trong chat này.';
    return null;
  }

  /** Dòng "đang nhờ" đổi theo hàng giữ và việc con mới. Chạy cùng lúc dựng trạng thái nên không có lúc thiếu cả hai dòng. */
  function settle(b, giu) {
    let news = false;
    for (const p of asks.filter(p => p.botId === b.id).sort((x, y) => x.at - y.at)) {
      const now = Date.now(), old = p.state, m = giu.find(m => m.id === p.id);
      if (m) {
        p.held = true; p.known = new Set([...p.known, ...works(b.id)]);
        p.state = ['giu', 'gui'].includes(m.state) ? 'doi' : 'loi';
        news ||= p.state !== old; continue;
      }
      if (p.held) { // vừa rời hàng: đã gửi, hoặc sếp bỏ hay sửa
        const e = actions.entry(p.id);
        news = true;
        if (!e?.result?.ok) { drop(p); continue; }
        Object.assign(p, { held: false, at: e.at, state: 'dang' });
      }
      const kid = p.queued ? null : b.kids.filter(k => k.parent === p.chatId && k.dispatchId && !p.known.has(k.dispatchId) && (k.startedAt ?? 0) >= p.at - EARLY).sort((x, y) => x.startedAt - y.startedAt)[0];
      if (kid) { drop(p); for (const x of asks) if (x.chatId === p.chatId) x.known.add(kid.dispatchId); news = true; continue; }
      const looking = b.kids.some(k => k.finding && !p.known.has(k.dispatchId));   // việc mới chưa rõ chat mẹ: khoan nói là không cử ai
      if (p.state === 'dang' && p.over && (!looking || now - p.over.at > FINDING)) Object.assign(p, { state: p.over.good ? 'luon' : 'khong', until: now + SHOW });
      if (p.until && now > p.until || now - p.at > KEEP) { drop(p); news = true; }
      news ||= p.state !== old;
    }
    if (news) keep();
  }

  /** Hỏi Orca lượt của tin nhờ đã xong chưa. Chạy nền, chỉ khi có người xem. */
  let asked = 0;
  async function follow() {
    if (Date.now() - asked < 2500 || flights.has('theo')) return;
    asked = Date.now();
    await once('theo', async () => {
      for (const p of asks.filter(p => p.state === 'dang' && !p.over && !p.held)) {
        const e = actions.entry(p.id), id = e?.result?.track, now = Date.now();
        const r = id ? await chats.track({ id }) : { gone: true };
        p.queued = r.stage === 'queued';
        if (p.queued) { for (const d of works(p.botId)) p.known.add(d); continue; }
        let good = r.stage === 'done' ? r.good : ['refused', 'unknown'].includes(r.stage) ? false : null;
        if (r.gone) good = now - p.at > 20000 && await collector.chatState(p.botId, p.chatId) === 'idle' ? true : null;
        if (good === null) continue;
        await collector.recheck(p.botId);       // đọc lại việc con rồi mới kết luận
        p.over = { good, at: Date.now() };
      }
    }).catch(e => console.error('Theo việc nhờ:', e.message));
  }

  /** Gắn vào trạng thái: kids[].cat (giờ cất), chats[].cat (cất được), closed[] có cả chat cất từ game, nho[] dòng tạm. */
  function dress(s) {
    const giu = s.hang?.giu ?? [], { bots } = collector.facts(), back = [], open = [];
    for (const b of s.bots) {
      const f = bots.find(x => x.id === b.id) ?? {};
      for (const k of b.kids) if (raw.cat[k.dispatchId]) { if (OVER.includes(k.state)) k.cat = raw.cat[k.dispatchId]; else back.push(k.dispatchId); } // chạy lại thì tự hiện
      if (asks.length) settle(b, giu);
      const here = new Set(b.chats.map(c => c.id));
      for (const c of b.chats) { if (raw.dong[c.id] && !flights.has('cat:' + c.id)) open.push(c.id); if (!mustStay(b, c, f.items ?? [], giu)) c.cat = true; }
      for (const c of f.all ?? []) if (raw.dong[c.id] && !here.has(c.id) && !b.closed.some(x => x.id === c.id)) b.closed.push({ id: c.id, title: c.title || 'Chưa đặt tên', home: !!c.home, lastActivityAt: c.lastActivityAt ?? null });
      const nho = asks.filter(p => p.botId === b.id).map(p => ({ id: p.id, chatId: p.chatId, at: p.at, state: p.state, viec: words.get(p.id) ?? null }));
      if (nho.length) b.nho = nho;
    }
    if (back.length || open.length) change(r => { for (const d of back) delete r.cat[d]; for (const c of open) delete r.dong[c]; });
    if (asks.length) follow();
    return s;
  }

  async function give({ botId, chatId, viec, requestId }) {
    if (typeof viec !== 'string' || !viec.trim()) return no('Chưa ghi việc');
    if (viec.length > MAX) return no(`Việc dài quá ${MAX} ký tự`);
    if (typeof botId !== 'string' || typeof chatId !== 'string') return no('Thiếu bot hoặc chat');
    let found = await collector.lookup(botId);
    if (found.error) return no(found.error);
    if (!found.chats.some(c => c.id === chatId)) found = await found.reload();
    if (!found.chats.some(c => c.id === chatId)) return no('Chat này đã cất hoặc không thuộc bot. Mở lại chat rồi giao.');
    const known = works(botId), at = Date.now(), text = viec.trim();
    const r = await held.send({ botId, chatId, text: `${text}\n\n${ASK}`, requestId });
    if (!r.ok) return { ...no(r.error || 'Chưa giao được'), ...(r.dryRun ? { dryRun: true } : {}) };
    const h = crypto.createHash('sha256').update(chatId + '|' + text).digest('base64url').slice(0, 16);
    // bấm trùng ở máy này hay máy kia thì chỉ một dòng
    if (!r.twin && !asks.some(p => p.id === requestId || p.h === h && at - p.at < 15000)) {
      asks.push({ id: requestId, botId, chatId, at, h, known: new Set(known), state: r.held ? 'doi' : 'dang', held: !!r.held, queued: !!r.queued });
      words.set(requestId, text.split('\n')[0].slice(0, 120)); keep();
    }
    return { ok: true, held: !!r.held };
  }

  const botNow = async botId => { const s = await collector.getState(); return s.ok ? { b: s.bots.find(b => b.id === botId) } : { error: s.error }; };
  const idsOf = v => (Array.isArray(v) && v.length && v.length <= 1000 && v.every(x => typeof x === 'string' && x.length < 120) ? [...new Set(v)] : null);

  function closeChat(b, c) {
    return once('cat:' + c.id, async () => {
      const wait = mustStay(b, c, collector.facts().bots.find(x => x.id === b.id)?.items ?? [], held.snapshot().giu);
      if (wait) return no(wait);
      if (dryRun) return { ...no('DRY_RUN: chưa cất thật'), dryRun: true };
      const r = await orca(['bot', 'chats', 'close', c.id, `--bot=${b.name}`, '--json'], { timeout: 25000 });
      const row = r.json?.result?.chats?.find(x => x.chatId === c.id);    // bị từ chối thì thoát mã 1 nhưng vẫn có JSON
      if (row?.status === 'refused') return no(inWords(row.reason));
      if (row?.status === 'tab-closed') return no('Chat này còn trả lời ở ứng dụng khác nên Orca chỉ đóng thẻ, chat vẫn nằm trong danh sách.');
      if (!row && r.error?.code === 'incompatible_runtime') return no('Orca trên máy này chưa biết cất chat. Cập nhật Orca rồi thử lại.');
      const note = () => change(k => { k.dong[c.id] = Date.now(); });     // ghi trước khi đọc lại, để không có lúc chat vắng ở cả hai chỗ
      let w = row ? note() : null;
      await collector.recheck(b.id);
      const gone = !(await collector.lookup(b.id)).chats?.some(x => x.id === c.id);
      if (!row && !gone) return no('Chưa rõ Orca đã cất chưa. Xem lại danh sách rồi thử lại.');
      w ??= note();
      return w.ok ? { ok: true, ids: [c.id] } : { ok: true, ids: [c.id], error: w.error };
    });
  }

  async function putAway({ botId, ids, het }) {
    const list = idsOf(ids);
    if (!list) return no('Không rõ cất gì');
    if (!het && flights.has('cat:' + list[0])) return flights.get('cat:' + list[0]);                       // máy kia đang cất
    const { b, error } = await botNow(botId);
    if (!b) return no(error ?? 'Không có bot này');
    const c = !het && list.length === 1 && b.chats.find(c => c.id === list[0]);
    if (c) return closeChat(b, c);
    if (!het && (raw.dong[list[0]] || b.closed.some(c => c.id === list[0]))) return { ok: true, ids: list };   // máy kia vừa cất
    const mine = b.kids.filter(k => k.dispatchId && list.includes(k.id) && (het ? k.state === 'done' : OVER.includes(k.state)));
    if (!mine.length) return no(het ? 'Không còn việc con nào đã xong để cất' : 'Việc này đang chạy hoặc không còn trong danh sách');
    const now = Date.now(), r = change(k => { for (const x of mine) k.cat[x.dispatchId] = now; const all = Object.entries(k.cat); if (all.length > CAP) k.cat = Object.fromEntries(all.sort((x, y) => y[1] - x[1]).slice(0, CAP)); });
    return r.ok ? { ok: true, ids: mine.map(k => k.id) } : no(r.error);
  }

  async function bringBack({ botId, ids }) {
    const list = idsOf(ids);
    if (!list) return no('Không rõ mở gì');
    const { b, error } = await botNow(botId);
    if (!b) return no(error ?? 'Không có bot này');
    const mine = b.kids.filter(k => list.includes(k.id) && k.dispatchId);
    if (mine.length) { const r = change(k => { for (const x of mine) delete k.cat[x.dispatchId]; }); return r.ok ? { ok: true, ids: mine.map(k => k.id) } : no(r.error); }
    const id = list[0], f = collector.facts().bots.find(x => x.id === botId);
    if (b.chats.some(c => c.id === id)) return { ok: true, ids: [id] };
    if (!f?.all?.some(c => c.id === id)) return no('Không thấy chat này của bot');
    return once('mo:' + id, async () => {
      if (dryRun) return { ...no('DRY_RUN: chưa mở thật'), dryRun: true };
      const r = await orca(['bot', 'chats', 'open', id, `--bot=${b.name}`, '--json'], { timeout: 25000 });
      await collector.recheck(botId);
      const there = (await collector.lookup(botId)).chats?.some(c => c.id === id);
      if (!r.ok && !there) return no('Orca chưa mở lại được chat này. Thử lại, hoặc mở trong Orca.');
      return { ok: true, ids: [id] };
    });
  }

  /** giao: nhờ bot cử người. cat: cất một việc hay một chat; het: mọi việc đã xong trong ids. mo: mở lại. xong: sếp đã xem dòng tạm. */
  async function write(body = {}) {
    if (body.do === 'giao') return give(body);
    if (body.do === 'cat') return putAway(body);
    if (body.do === 'mo') return bringBack(body);
    if (body.do === 'xong') { const p = asks.find(p => p.id === body.id && p.botId === body.botId); if (p && ['luon', 'khong'].includes(p.state)) { drop(p); keep(); } return { ok: true }; }
    return no('Không có lệnh này');
  }
  return { dress, write };
}
