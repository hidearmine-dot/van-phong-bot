// Đọc đoạn chat và theo dõi tin đã gửi. Chỉ giữ trong bộ nhớ vài giây, không ghi đĩa, không in ra.
import { orca } from './orca.mjs';
import { mapTranscript } from './transcript.mjs';
import { mergeKid } from './workers.mjs';

const FRESH = 1500; // hai tab cùng xem một chat thì dùng chung một lần đọc
const KEEP_DONE = 10 * 60e3;

export function createChats({ collector, actions, media, seen, logs }) {
  const reads = new Map();  // chatId|limit -> { at, value }
  const flights = new Map();
  const tracks = new Map(); // mã gửi -> { at, value } khi đã có kết cục

  const once = (key, fn) => {
    if (!flights.has(key)) flights.set(key, fn().finally(() => flights.delete(key)));
    return flights.get(key);
  };

  async function cached(key, get) {
    let hit = reads.get(key);
    if (!hit || Date.now() - hit.at > FRESH) {
      hit = await once(key, async () => {
        const value = await get(Date.now()); // lấy giờ trước khi đọc: tin tới trong lúc đọc vẫn tính là mới
        const made = { at: Date.now(), value };
        if (value.ok) reads.set(key, made); else reads.delete(key);
        for (const [k, v] of reads) if (Date.now() - v.at > 20000) reads.delete(k);
        return made;
      });
    }
    return hit.value;
  }
  const same = (value, chatId, rev) => (value.ok && rev && rev === value.rev ? { ok: true, chatId, at: value.at, rev, state: value.state, same: true } : value);

  /** Đoạn chat của một worker: chữ đủ từ `agent read`, giờ và câu mô tả từ `worker-read`. Đọc được cả khi worker đã đóng. */
  async function readKid(kid, chatId, n, found) {
    const at = Date.now();
    const [a, w] = await Promise.all([
      kid.chat ? orca(['agent', 'read', `orca_session_id:${kid.chat}`, `--limit=${n}`, '--json'], { timeout: 15000 }) : null,
      orca(['orchestration', 'worker-read', '--dispatch', kid.dispatchId, '--limit', '50', '--json'], { timeout: 15000 }),
    ]);
    const messages = w.ok ? w.result.transcript?.messages : null;
    if (!a?.ok && !messages) {
      const bad = a?.error ?? w.error;
      return { ok: false, chatId, error: bad?.code === 'timeout' ? 'Orca đọc chat quá lâu' : 'Orca không còn giữ đoạn chat của việc này' };
    }
    const entries = mergeKid(a?.ok ? a.result.entries ?? [] : null, messages ?? []);
    const running = ['run', 'ask'].includes(kid.state), state = a?.ok ? a.result.state : running ? 'working' : 'done';
    const result = { entries, state, limited: a?.ok ? a.result.limited : w.result.transcript?.limited, agent: a?.result?.agent ?? kid.agent, log: messages ? 'ok' : 'none', turn: running && kid.startedAt ? { at: kid.startedAt } : null };
    const nameOf = id => (id?.toLowerCase() === kid.parent ? 'Chat mẹ' : collector.nameOfChat(id));
    return { ok: true, chatId, at, ...mapTranscript(result, nameOf, media?.pull, seen && (text => seen.refs(text, { chatId: kid.chat ?? chatId, home: found.home, base: kid.dir }))) };
  }

  async function read({ botId, chatId, limit, rev }) {
    const n = Math.min(100, Math.max(1, Math.trunc(Number(limit)) || 100));
    if (typeof chatId !== 'string' || !/^[\w:.-]{1,120}$/.test(chatId)) return { ok: false, error: 'Mã chat hỏng' };
    const found = await collector.lookup(botId);
    if (found.error) return { ok: false, error: found.error };
    let { chatIds } = found;
    const kid = !chatIds.has(chatId) && !found.all.some(c => c.id === chatId) ? found.kidOf(chatId) ?? (await found.reload()).kidOf(chatId) : null;
    if (kid) return same(await cached(`${chatId}|${n}`, () => readKid(kid, chatId, n, found)), chatId, rev);
    const closed = !chatIds.has(chatId) && found.all.some(c => c.id === chatId); // chat đã đóng của chính bot này: chỉ đọc
    if (!closed && !chatIds.has(chatId)) ({ chatIds } = await found.reload());
    if (!closed && !chatIds.has(chatId)) return { ok: false, error: found.room ? 'Chat này đã đóng hoặc không thuộc dự án' : 'Chat này không thuộc bot' };

    return same(await cached(`${chatId}|${n}`, async at => {
        const r = await orca(['agent', 'read', `orca_session_id:${chatId}`, `--limit=${n}`, '--json'], { timeout: 15000 });
        const home = found.homeOf?.(chatId) ?? found.home, info = [...found.chats, ...found.all].find(c => c.id === chatId);
        const rich = r.ok && logs ? await logs.enrich({ chatId, home, entries: r.result.entries ?? [], agent: r.result.agent, activeAt: info?.lastActivityAt }) : null;
        return r.ok ? { ok: true, chatId, at, ...mapTranscript(rich ? { ...r.result, ...rich } : r.result, collector.nameOfChat, media?.pull, seen && (text => seen.refs(text, { chatId, home }))) }
          : { ok: false, chatId, error: r.error.code === 'timeout' ? 'Orca đọc chat quá lâu' : `Orca chưa đọc được chat này: ${r.error.message}` };
    }), chatId, rev);
  }

  /** stage: queued | submitted | running | done | refused | unknown */
  async function track({ id }) {
    if (typeof id !== 'string' || !/^[\w.:-]{6,120}$/.test(id) || !actions.isTracked(id)) return { ok: false, gone: true, error: 'Không theo dõi tin này' };
    const old = tracks.get(id);
    if (old) return old.value;
    return once(`track:${id}`, async () => {
      const r = await orca(['agent', 'wait', id, '--timeout=1', '--json'], { timeout: 15000, lane: 'wait' });
      const w = r.json?.result; // timed_out thoát mã 2 nhưng vẫn có JSON
      if (!w?.status) return { ok: false, error: 'Chưa hỏi được tình trạng tin' };
      if (w.status === 'timed_out') return { ok: true, stage: ['queued', 'submitted'].includes(w.stage) ? w.stage : 'running', blocked: !!w.blockedOn };
      const value = w.status === 'done' ? { ok: true, stage: 'done', good: w.outcome === 'success' }
        : { ok: true, stage: w.status === 'refused' ? 'refused' : 'unknown' };
      const now = Date.now();
      tracks.set(id, { at: now, value });
      for (const [k, v] of tracks) if (now - v.at > KEEP_DONE) tracks.delete(k);
      return value;
    });
  }

  return { read, track };
}
