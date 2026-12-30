// Việc con (worker) của bot: ai là chat mẹ, phiên nào, đang làm tới đâu. Mẹ được tra MỘT lần cho mỗi việc rồi nhớ
// (sổ viec-con.json chỉ có mã và thư mục, không có chữ của chat). Không chắc mẹ thì để null, không đoán.
import fs from 'node:fs';
import path from 'node:path';
import { orca } from './orca.mjs';
import { align, norm, plainSay } from './session-log.mjs';

const DAY = 24 * 3600e3, KEEP = 1500;
const UUID = '[0-9a-f]{8}-[0-9a-f-]{27}';
const MOM = new RegExp(`^Your coordinator's Orca session ID is: orca_session_id:(${UUID})\\s*$`, 'im');
const BRIEF = /^You are working inside Orca\b/;
const bare = id => (typeof id === 'string' ? id.replace(/^orca_session_id:/i, '').toLowerCase() : null);

/** Lời giao việc gần nhất trong các tin gửi worker -> mã chat mẹ. */
export function parentIn(texts) {
  for (const t of texts.toReversed()) if (BRIEF.test(t.trimStart())) { const m = MOM.exec(t.replace(/\r/g, '')); if (m) return m[1].toLowerCase(); }
  return null;
}
const textOf = m => (m.blocks ?? []).filter(b => b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('\n');

export function createWorkers({ file } = {}) {
  const book = new Map(); // dispatchId -> { chat, parent, dir, ended, tries, again }
  const flights = new Set();
  let saving = null;
  try { for (const [id, e] of JSON.parse(fs.readFileSync(file, 'utf8'))) book.set(id, { ...e, known: true }); } catch { /* lần đầu */ }
  function save() {
    if (!file) return;
    clearTimeout(saving);
    saving = setTimeout(() => {
      const rows = [...book].filter(([, e]) => e.known).slice(-KEEP).map(([id, { chat, parent, dir, ended }]) => [id, { chat, parent, dir, ended }]);
      try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.moi', JSON.stringify(rows)); fs.renameSync(file + '.moi', file); } catch { /* lần sau ghi lại */ }
    }, 500);
    saving.unref();
  }

  const show = id => orca(['orchestration', 'worker-show', '--dispatch', id, '--full', '--json'], { timeout: 15000, lane: 'find' });
  async function ask(w) {
    const e = book.get(w.dispatchId) ?? { tries: 0 };
    book.set(w.dispatchId, e);
    const s = await show(w.dispatchId);
    let read = s.ok;
    if (s.ok) {
      const d = s.result.dispatch ?? {};
      e.chat = new RegExp(`^structured:(${UUID})$`, 'i').exec(d.processIncarnation ?? '')?.[1]?.toLowerCase() ?? null; // worker dạng cửa sổ lệnh thì không có phiên chat
      e.dir = /::((?:[A-Za-z]:[\\/]|\/).*)$/.exec(s.result.worker?.worktreeId ?? '')?.[1] ?? null;
      e.ended = Date.parse(d.completedAt) || null;
    }
    if (e.chat) {
      const r = await orca(['agent', 'read', `orca_session_id:${e.chat}`, '--limit=100', '--json'], { timeout: 15000, lane: 'find' });
      read &&= r.ok;
      if (r.ok) e.parent = parentIn((r.result.entries ?? []).filter(m => m.kind === 'message' && m.role === 'user').map(m => String(m.text ?? '')));
    }
    if (!e.parent) {
      const r = await orca(['orchestration', 'worker-read', '--dispatch', w.dispatchId, '--limit', '50', '--json'], { timeout: 15000, lane: 'find' });
      read &&= r.ok;
      if (r.ok) {
        const users = (r.result.transcript?.messages ?? []).filter(m => m.role === 'user');
        const boss = users.findLast(m => m.from?.orchestration?.dispatchId === w.dispatchId)?.from.senders?.find(x => x.relation === 'coordinator');
        e.parent = bare(boss?.party?.orcaSessionId) ?? parentIn(users.map(textOf));
      }
    }
    // Chưa thấy: tin giao việc có thể chưa kịp ghi, hoặc Orca bận. Thử thêm vài lần rồi thôi.
    e.tries++;
    e.known = !!e.parent || read && (e.tries >= 3 || Date.now() - (w.startedAt ?? 0) > 5 * 60e3);
    e.again = Date.now() + 15000 * e.tries;
    if (e.known) save();
  }

  /** Tra những việc chưa biết mẹ, và giờ xong của việc vừa xong. Chạy nền, không ai phải chờ. */
  function learn(work, done) {
    for (const w of work ?? []) {
      const id = w.dispatchId;
      if (typeof id !== 'string' || !/^[\w-]{4,80}$/.test(id) || flights.has(id)) continue;
      const e = book.get(id), over = w.state !== 'working';
      const job = !e || !e.known && e.tries < 6 && Date.now() > e.again ? () => ask(w)
        : e.known && over && !e.ended && !e.asked ? async () => { e.asked = true; const s = await show(id); if (s.ok) { e.ended = Date.parse(s.result.dispatch?.completedAt) || null; save(); } } : null;
      if (!job) continue;
      flights.add(id);
      job().catch(() => {}).finally(() => { flights.delete(id); done?.(); });
    }
  }
  return { learn, book };
}

const STATE = [[/fail|error|crash|refus/i, 'err'], [/stop|cancel|abandon/i, 'stop'], [/complet|succe|done/i, 'done']];

/** Danh sách việc con của một bot (hàm thuần). Một worker làm nhiều lượt chỉ có một dòng: lượt mới nhất. */
export function mapKids({ work = [], items = [], chats = [], all = [], agents = [], book = new Map() }) {
  const live = new Map(agents.map(a => [a.orcaSessionId?.toLowerCase(), a]));
  const own = new Map([...all, ...chats].map(c => [c.id, c]));
  const linked = new Map();
  for (const item of items) for (const l of item.links || []) if (l.kind === 'dispatch') for (const ref of [l.ref, l.latest]) if (ref) linked.set(ref, item.chat?.id);
  const named = new Map();
  for (const c of own.values()) named.set(c.title, named.has(c.title) ? null : c.id); // trùng tên thì không dùng tên
  const rows = new Map(), momOf = new Map();
  for (const w of [...work].sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))) {
    const e = book.get(w.dispatchId) ?? {}, id = e.chat ?? `viec.${w.dispatchId}`;
    if (rows.has(id)) continue;
    const a = e.chat ? live.get(e.chat) : null, ended = STATE.find(([re]) => re.test(w.state))?.[1];
    const parent = e.parent ?? linked.get(w.dispatchId) ?? named.get(w.source?.title) ?? null;
    momOf.set(id, parent);
    if (a?.title) e.title = a.title;             // tên chat của worker như trong Orca; tên việc của lượt mới nhất nằm ở task
    const task = w.title || 'Việc chưa đặt tên', title = e.title || task;
    rows.set(id, {
      id, dispatchId: w.dispatchId ?? null, parent, title, task: task === title ? null : task, agent: w.agent ?? null,
      state: ended ?? (a && /^(blocked|waiting)$/.test(a.state) || /block|need|human/i.test(w.state) ? 'ask' : w.idle ? 'wait' : 'run'),
      startedAt: w.startedAt ?? null, endedAt: ended ? e.ended ?? null : null, open: !!a && a.kind !== 'terminal', ...(e.known ? {} : { finding: true }), // còn đang tra mẹ
    });
  }
  // Worker do worker khác giao: treo dưới chat gốc. Mẹ không thuộc bot này thì coi như không rõ.
  for (const k of rows.values()) {
    for (let n = 0; n < 5 && k.parent && !own.has(k.parent) && momOf.has(k.parent); n++) k.parent = momOf.get(k.parent);
    if (!own.has(k.parent)) k.parent = null;
  }
  return [...rows.values()];
}
/** Lỗi trong ngày thì còn cần nhìn. */
export const isFreshError = (k, now = Date.now()) => k.state === 'err' && now - (k.endedAt ?? k.startedAt ?? 0) < DAY;

const cut = s => norm(s ?? '').slice(0, 300);

/** worker-read -> sự kiện có giờ. Bỏ suy nghĩ, bỏ lệnh và kết quả: chỉ câu mô tả, tên công cụ, giờ, xong hay lỗi. */
export function eventsOf(messages) {
  const out = [];
  for (const m of messages ?? []) {
    const at = Number.isFinite(m.timestamp) ? m.timestamp : null;
    if (m.role !== 'assistant' && m.role !== 'user') continue;
    const bad = new Set((m.blocks ?? []).filter(b => b.type === 'tool-result' && b.isError).map(b => b.callId));
    for (const b of m.blocks ?? []) {
      if (b.type === 'tool-call') {
        const wrong = b.state === 'failed' || bad.has(b.callId);
        out.push({ k: 'tool', name: String(b.name ?? ''), say: plainSay(b.input?.description), at, end: at && Number.isFinite(b.durationMs) ? at + b.durationMs : null, state: wrong ? 'failed' : b.state === 'running' ? 'running' : 'completed' });
      } else if (b.type === 'text' && b.text?.trim()) {
        if (b.presentation === 'image-operation') out.push({ k: 'tool', name: 'view_image', say: null, at, end: null, state: 'completed' });
        else out.push({ k: m.role === 'user' ? 'me' : 'say', s: cut(b.text), text: b.text, at, shots: [] });
      }
    }
  }
  return out;
}

/** Ghép chữ đầy đủ của `agent read` với giờ và câu mô tả của `worker-read`. Thiếu bên nào thì dùng bên còn lại. */
export function mergeKid(entries, messages) {
  const events = eventsOf(messages);
  if (!entries) return events.map(e => (e.k === 'tool' ? { kind: 'tool', name: e.name, say: e.say, at: e.at, end: e.end, state: e.state } : { kind: 'message', role: e.k === 'me' ? 'user' : 'assistant', text: e.text, at: e.at, shortened: e.text.length > 1199 }));
  const list = entries.map(e => (e.kind === 'message' && e.role === 'assistant' && /^Viewed image\s*\[image\]\s*$/.test(e.text ?? '') ? { kind: 'tool', name: 'view_image', state: 'completed' } : e));
  const spot = align(list.map(e => (e.kind === 'message' ? { ...e, shortened: false, text: cut(e.text) } : e)), events);
  return list.map((e, i) => {
    const v = events[spot[i]];
    if (!v) return e;
    return v.k === 'tool' ? { ...e, say: v.say, at: v.at, end: v.end, state: v.state === 'failed' ? 'failed' : e.state } : { ...e, at: v.at };
  });
}
