// Đọc lượt cuối của từng chat để biết: sếp nhắn lúc nào, bot vừa đưa hình gì, chat đã bị tóm tắt lại mấy lần, worker hỏng vì sao.
// Chỉ đọc, chỉ giữ trong bộ nhớ. Mỗi chat chỉ đọc lại khi có động tĩnh; chỉ chạy khi có người đang xem game.
import { orca } from './orca.mjs';
import { LIFE, readTurns } from './goods.mjs';
import { LOCKED } from './needs.mjs';
import { mapEntries } from './transcript.mjs';

const PLAN_EVERY = 10 * 60e3, AGAIN = 60e3, WIDE = 2;

export function createChatFacts({ collector, seen, logs, media }) {
  const chats = new Map();  // chatId -> { mark, at, ...readTurns, n }
  const fails = new Map();  // dispatchId -> null | { vi, at }
  let planned = null, planAt = 0, running = null, first = true;

  async function readChat({ id, home, info }) {
    const mark = info.mark, old = chats.get(id);
    const r = await orca(['agent', 'read', `orca_session_id:${id}`, '--limit=100', '--json'], { timeout: 15000, lane: 'find' });
    if (!r.ok) { chats.set(id, { ...(old ?? { meAt: null, says: [], pending: null, n: null }), mark, bad: Date.now() }); return; }
    const rich = await logs.enrich({ chatId: id, home, entries: r.result.entries ?? [], agent: r.result.agent, activeAt: info.lastActivityAt });
    const turns = readTurns(mapEntries(rich.entries, collector.nameOfChat, media?.pull, text => seen.refs(text, { chatId: id, home })));
    const miss = rich.log === 'none' ? (old?.miss ?? 0) + 1 : 0; // chưa nối được tệp phiên thì chưa có giờ: thử lại hai lần rồi thôi
    chats.set(id, { mark, ...turns, n: await logs.compacts(id), miss, ...(miss && miss < 3 ? { bad: Date.now() } : {}) });
  }
  async function readFail(w) {
    const at = w.startedAt ?? Date.now(), [show, read] = await Promise.all([
      orca(['orchestration', 'worker-show', '--dispatch', w.dispatchId, '--full', '--json'], { timeout: 15000, lane: 'find' }),
      orca(['orchestration', 'worker-read', '--dispatch', w.dispatchId, '--limit', '10', '--json'], { timeout: 15000, lane: 'find' })]);
    if (!show.ok && !read.ok) return;
    const last = (read.result?.transcript?.messages ?? []).findLast(m => m.role === 'assistant'), said = (last?.blocks ?? []).filter(b => b.type === 'text').map(b => b.text).join('\n').slice(-600);
    fails.set(w.dispatchId, LOCKED.test(show.result?.dispatch?.lastFailure ?? '') || LOCKED.test(said) ? { at } : null);
  }

  async function sweep() {
    const { bots, agents } = collector.facts(), now = Date.now(), jobs = [], live = new Set();
    if (now - planAt > PLAN_EVERY) {
      planAt = now;
      const r = await orca(['automations', 'list', '--json'], { timeout: 15000, lane: 'find' });
      if (r.ok && Array.isArray(r.result?.automations)) planned = new Set(r.result.automations.filter(a => a.enabled).map(a => a.bot?.botId).filter(Boolean)); else planAt = now - PLAN_EVERY + AGAIN;
    }
    for (const b of bots) {
      const want = new Map();
      for (const c of b.chats ?? []) if (now - (c.lastActivityAt ?? 0) < LIFE) want.set(c.id, c);
      for (const i of b.done ?? []) if (i.chat?.id && !want.has(i.chat.id) && now - (i.closedAt ?? i.updatedAt) < LIFE) want.set(i.chat.id, b.all?.find(c => c.id === i.chat.id) ?? { id: i.chat.id });
      for (const [id, c] of want) {
        live.add(id);
        const a = agents.find(a => a.orcaSessionId === id), busy = a?.state === 'working', stuck = /^(blocked|waiting)$/.test(a?.state ?? ''), old = chats.get(id);
        const mark = [busy, stuck, busy ? '' : c.lastActivityAt, c.lastAsked ?? ''].join('|'); // đang chạy thì chỉ đọc lại khi có tin mới gửi vào
        if (old?.mark !== mark || old.bad && now - old.bad > AGAIN) jobs.push({ at: c.lastActivityAt ?? 0, run: () => readChat({ id, home: b.home, info: { mark, lastActivityAt: c.lastActivityAt } }) });
      }
      for (const w of b.work ?? []) if (w.state === 'failed' && now - w.startedAt < LIFE && !fails.has(w.dispatchId)) jobs.push({ at: w.startedAt, run: () => readFail(w) });
    }
    for (const id of chats.keys()) if (!live.has(id)) chats.delete(id);
    jobs.sort((x, y) => y.at - x.at);
    await Promise.all(Array.from({ length: WIDE }, async () => { while (jobs.length) await jobs.shift().run().catch(() => {}); }));
    first = false;
  }
  /** Chạy nền, không ai phải chờ. */
  const run = () => running ??= sweep().catch(() => {}).finally(() => { running = null; });

  /** Dấu hiệu Đói: chat đứng chờ cho phép, hoặc việc con hỏng vì thiếu quyền hay đăng nhập và chưa ai làm lại. */
  function stuck() {
    const { bots, agents, book } = collector.facts(), out = [];
    for (const b of bots) {
      for (const c of b.chats ?? []) {
        const a = agents.find(a => a.orcaSessionId === c.id), f = chats.get(c.id);
        if (a && /^(blocked|waiting)$/.test(a.state) && f?.pending && !/question|ask|elicit/i.test(f.pending)) out.push({ botId: b.id, chatId: c.id, vi: 'cho', at: a.updatedAt ?? c.lastActivityAt });
      }
      for (const w of b.work ?? []) { const f = fails.get(w.dispatchId); if (f && w.state === 'failed' && Date.now() - w.startedAt < LIFE && !b.work.some(o => o.title === w.title && o.startedAt > w.startedAt)) out.push({ botId: b.id, chatId: book.get(w.dispatchId)?.parent ?? null, vi: 'quyen', at: f.at }); }
    }
    return out;
  }
  const tired = () => collector.facts().bots.flatMap(b => (b.chats ?? []).filter(c => chats.get(c.id)?.n != null).map(c => ({ botId: b.id, chatId: c.id, title: c.title ?? '', home: !!c.home, n: chats.get(c.id).n, at: c.lastActivityAt })));
  return { run, chats, stuck, tired, get planned() { return planned; }, get busy() { return first; } };
}
