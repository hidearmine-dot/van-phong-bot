// Sổ chat của dự án: mỗi dự án có kho trong Orca được coi như một "phòng" có mã `du-an.<dự án>`, đi chung đường đọc,
// nhắn, hàng giữ, tệp và chống gửi trùng của chat với bot. Chỉ đọc danh sách của Orca khi có người xem trang.
import { orca } from './orca.mjs';
import { createProjectBook } from './project-book.mjs';
import { ROOM, buildRooms, noPath } from './project-rooms.mjs';

const EVERY = 10000, REPOS = 60000, OLD = 45000, GONE = 40;
export const isRoom = id => typeof id === 'string' && id.startsWith(ROOM);

export function createProjectChats({ collector, dir, listed, isPrivate = () => false }) {
  const book = createProjectBook({ dir, listed });
  let kin = '';                // danh sách bot riêng lần trước
  let repos = [], reposAt = 0, rows = [], rowsAt = 0, ready = false, mark = '', flight = null, built = null;
  const gone = new Map();      // phòng -> Map(mã chat -> chat): từng thấy trong lần chạy này, nay đã đóng; chỉ để đọc nốt
  const seen = new Map();      // phòng -> Map(mã chat -> chat)
  const after = new Set();     // ai cần biết danh sách vừa đọc lại

  const agentsMark = agents => agents.map(a => `${a.orcaSessionId}:${a.state}:${a.mainAgentState}`).sort().join('|');
  const load = () => flight ??= (async () => {
    const { agents } = collector.facts();
    const [r, w] = await Promise.all([
      Date.now() - reposAt > REPOS ? orca(['repo', 'list', '--json']) : null,
      orca(['worktree', 'ps', '--limit=500', '--json']),
    ]);
    if (r) { reposAt = Date.now() - (r.ok ? 0 : REPOS - 15000); if (r.ok) repos = r.result.repos ?? []; }
    rowsAt = Date.now();
    if (w.ok) { rows = w.result.worktrees ?? []; ready = true; mark = agentsMark(agents); built = null; for (const f of after) await f(); }
  })().catch(e => console.error('Chat dự án:', e.message)).finally(() => { flight = null; });

  /** bots: danh sách bot đã dựng (có kids). Không đưa thì dùng lần dựng gần nhất. */
  let bots = [];
  function rooms(now = Date.now()) {
    if (built && now - built.at < 1000) return built.map;
    const { agents, book: kids, bots: all } = collector.facts();
    // bot chưa có trong lần dựng gần nhất (vừa mở cầu nối) vẫn phải được coi là riêng
    const team = [...bots, ...all.filter(a => !bots.some(b => b.id === a.id))].map(b => ({ ...b, rieng: isPrivate(b) }));
    const hidden = team.filter(b => b.rieng).map(b => b.id).sort().join();
    if (hidden !== kin) { kin = hidden; seen.clear(); gone.clear(); } // vừa đổi cờ "rieng": không giữ lại chat đã từng hiện
    const map = ready ? buildRooms({ projects: book.read().projects, repos, rows, live: agents, bots: team, book: kids, shown: new Set([...seen.values()].flatMap(m => [...m.keys()])), now }) : new Map();
    for (const [id, r] of map) {
      const was = seen.get(id) ?? new Map(), here = new Map(r.chats.map(c => [c.id, c])), shut = gone.get(id) ?? new Map();
      for (const [k, c] of was) if (!here.has(k) && !r.works.some(w => w.id === k)) shut.set(k, c);
      for (const k of here.keys()) shut.delete(k);
      while (shut.size > GONE) shut.delete(shut.keys().next().value);
      seen.set(id, here); gone.set(id, shut);
    }
    built = { at: now, map };
    return map;
  }
  const roomOf = id => rooms().get(String(id).slice(ROOM.length)) ?? null;
  async function fresh(ms) { if (Date.now() - rowsAt > ms) await load(); else if (flight) await flight; }

  /** Cùng khuôn với collector.lookup của một bot. */
  async function lookup(id) {
    await fresh(OLD);
    const make = () => {
      const r = roomOf(id);
      if (!r) return { error: 'Dự án này không có thư mục trong Orca' };
      const shut = [...(gone.get(r.id)?.values() ?? [])];
      return { room: r, bot: { id, name: r.name }, items: [], chats: r.chats, all: [...r.chats, ...shut], chatIds: new Set(r.chats.map(c => c.id)), kidOf: () => null, home: r.main,
        homeOf: chat => [...r.chats, ...shut].find(c => c.id === chat)?.dir ?? r.main };
    };
    const found = make();
    return found.error ? found : { ...found, reload: async () => { rowsAt = 0; await load(); const again = make(); return again.error ? { ...found, chats: [], chatIds: new Set() } : again; } };
  }

  /** Worker của bot mở từ sổ dự án: đi tiếp bằng đúng bot đã giao, để hai nơi dùng chung một hàng chờ và một sổ chống trùng. */
  function route(body) {
    if (!isRoom(body?.botId)) return body;
    const k = roomOf(body.botId)?.works.find(k => k.id === body.chatId || `viec.${k.dispatchId}` === body.chatId);
    return k ? { ...body, botId: k.botId } : body;
  }

  /** Gắn s.duAnChat. Không có đường dẫn, mã kho hay tên nhánh. moi: việc mở chat mới (project-new.mjs). */
  async function dress(s, moi = () => []) {
    bots = s.bots; built = null;
    const now = Date.now(), first = !rowsAt, shown = (id, name) => s.bots.find(b => b.id === id)?.ten || name; // tên hiện trong van-phong.json
    if (now - rowsAt > EVERY || ready && mark !== agentsMark(collector.facts().agents) && now - rowsAt > 2500) { const p = load(); if (first) await Promise.race([p, new Promise(r => setTimeout(r, 2500).unref?.())]); }
    s.duAnChat = [...rooms().values()].map(r => ({
      id: ROOM + r.id, duAn: r.id, name: r.name,
      chats: r.chats.map(c => ({ id: c.id, title: c.title, agent: c.agent, home: false, lastActivityAt: c.lastActivityAt, running: c.running, waiting: c.waiting, repliedAt: c.repliedAt, by: c.by ? shown(c.by.id, c.by.name) : null })),
      works: r.works.filter(k => k.recent && !k.cat).map(({ id, dispatchId, title, task, agent, state, startedAt, endedAt, open, bot, botId }) => ({ id, dispatchId, title, task, agent, state, startedAt, endedAt, open, bot: shown(botId, bot) })),
      closed: [...(gone.get(r.id)?.values() ?? [])].map(c => ({ id: c.id, title: c.title, home: false, lastActivityAt: c.lastActivityAt })),
      moi: moi(r.id),
    }));
    return s;
  }

  return { lookup, route, dress, load, rooms, roomOf, touch: () => { rowsAt = Math.min(rowsAt, Date.now() - EVERY); }, onLoad: f => after.add(f), rows: () => rows, scrub: noPath, ready: () => ready };
}
