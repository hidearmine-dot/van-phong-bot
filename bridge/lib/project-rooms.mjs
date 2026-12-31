// Chat của dự án: ghép dự án trong sổ với kho mã trong Orca, gom mọi chat ở mọi bản làm việc của kho đó.
// Hàm thuần, không gọi Orca. Kết quả còn đường dẫn máy; project-chats.mjs lọc lại trước khi đưa ra trang.
export const ROOM = 'du-an.';
const DAY = 24 * 3600e3;

const flat = p => String(p ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
const inside = (dir, root) => !!root && (flat(dir) === flat(root) || flat(dir).startsWith(flat(root) + '/'));
/** Tên chat đôi khi chứa đường dẫn trên máy: chỉ giữ tên cuối. */
export const noPath = s => String(s ?? '').replace(/(?:[A-Za-z]:|\\)[\\/](?:[^\\/:*?"<>|\r\n]+[\\/])*/g, '').replace(/\s+/g, ' ').trim();
const bare = id => (typeof id === 'string' ? id.replace(/^orca_session_id:/i, '').toLowerCase() : null);

/** Kho -> dự án. Trùng tên kho GitHub là chắc nhất, rồi mới tới thư mục (thư mục sâu hơn thắng). */
export function matchRepos(repos, projects) {
  const out = new Map(); // repoId -> projectId
  for (const r of repos) {
    if (r.kind && r.kind !== 'git') continue;
    const name = String(r.gitRemoteIdentity?.canonicalKey ?? '').toLowerCase().split('/').slice(1).join('/');
    let hit = name && projects.find(p => (p.kho ?? []).some(k => k.toLowerCase() === name));
    if (!hit) {
      const roots = projects.flatMap(p => [...(p.thuMuc ?? []), p.git].filter(Boolean).map(d => ({ p, d }))).filter(x => inside(r.path, x.d));
      hit = roots.sort((a, b) => flat(b.d).length - flat(a.d).length)[0]?.p;
    }
    if (hit) out.set(r.id, hit.id);
  }
  return out;
}

/**
 * repos: `repo list`, rows: `worktree ps`, live: `agent list` (mới hơn rows), bots: [{ id, name, slug, kids, rieng }] (rieng: chat và việc của bot không bao giờ hiện ở đây), book: mã việc -> { chat, dir }.
 * Trả Map projectId -> { id, name, main, repoId, chats, works }.
 */
export function buildRooms({ projects, repos, rows, live = [], bots = [], book = new Map(), shown = new Set(), now = Date.now() }) {
  const owner = matchRepos(repos, projects), rooms = new Map();
  for (const p of projects) {
    const mine = repos.filter(r => owner.get(r.id) === p.id);
    if (!mine.length) continue;
    const r = mine.find(r => (p.kho ?? []).some(k => String(r.gitRemoteIdentity?.canonicalKey ?? '').toLowerCase().endsWith('/' + k.toLowerCase()))) ?? mine[0];
    const main = rows.find(w => w.repoId === r.id && w.isMainWorktree)?.path ?? r.path;
    rooms.set(p.id, { id: p.id, name: p.ten, repoId: r.id, main, chats: [], works: [], lost: 0 });
  }
  const now2 = new Map(live.map(a => [a.orcaSessionId?.toLowerCase(), a]));
  const spot = new Map(), panes = new Map(); // phiên -> bản làm việc; ô -> bản làm việc và phiên
  for (const w of rows) for (const a of w.agents ?? []) { spot.set(bare(a.orcaSessionId), w); panes.set(a.paneKey, { w, a, id: bare(a.orcaSessionId) }); }
  const kidOf = new Map(); // phiên của worker -> bot giao
  for (const b of bots) for (const k of b.kids ?? []) { const c = book.get(k.dispatchId)?.chat; if (c) kidOf.set(c, b); }
  const hiddenBots = new Set(bots.filter(b => b.rieng).map(b => b.name));
  const botAt = w => (w?.workspaceKind !== 'git' || w.botHome ? bots.find(b => b.name === w?.bot || b.name === w?.displayName) : undefined);

  /** Bot đứng gốc của một chat: null = sếp tự mở, undefined = không lần ra. */
  const rootOf = (a, n = 0) => {
    if (!a.parentPaneKey) return null;
    const mom = panes.get(a.parentPaneKey);
    if (!mom || n > 5) return undefined;
    return kidOf.get(mom.id) ?? (mom.w.workspaceKind === 'git' && !mom.w.botHome ? rootOf(mom.a, n + 1) : botAt(mom.w));
  };
  // Bot kín vừa cử ai mà chưa rõ là phiên nào: khoan đưa chat ra, chờ vài giây cho chắc (chat đã hiện thì giữ nguyên)
  const guess = bots.some(b => b.rieng && (b.kids ?? []).some(k => k.finding && !book.get(k.dispatchId)?.chat));

  for (const w of rows) {
    const room = rooms.get(owner.get(w.repoId));
    if (!room || w.workspaceKind !== 'git' || w.botHome || w.isArchived || hiddenBots.has(w.bot)) continue;
    for (const a of w.agents ?? []) {
      const id = bare(a.orcaSessionId);
      if (!id || kidOf.has(id)) continue;                    // worker của bot: nhóm thứ hai lo
      const fresh = now2.get(id);
      if (live.length && !fresh && now - (a.updatedAt ?? 0) > 60e3) continue;                     // vừa đóng
      if (fresh && fresh.kind && fresh.kind !== 'chat' || !fresh && a.structuredHostOwned === false) continue; // cửa sổ lệnh thì không đọc được như chat
      // Có người mở hộ: gốc là chat của sếp thì vẫn là của sếp, gốc là bot thì ghi tên bot, không rõ gốc thì không đưa ra
      const from = rootOf(a), known = from === undefined ? bots.find(b => b.name === w.bot) : from;
      if (known === undefined || known?.rieng || guess && !a.parentPaneKey && !shown.has(id)) { room.lost++; continue; }
      const by = known ? { id: known.id, name: known.name } : null;
      const main = fresh?.mainAgentState ?? a.mainAgent?.state ?? a.state, state = fresh?.state ?? a.state;
      const done = a.mainAgent?.state === 'done' && a.mainAgent.outcome !== 'cancellation' ? a.mainAgent.stateStartedAt ?? a.stateStartedAt : null;
      room.chats.push({ id, title: noPath(fresh?.title || a.conversationName || a.taskTitle) || 'Chưa đặt tên', agent: a.agentType ?? fresh?.agent ?? null, home: false, dir: w.path, prompt: a.prompt ?? '',
        lastActivityAt: Math.max(a.updatedAt ?? 0, fresh?.updatedAt ?? 0) || null, running: state === 'working', waiting: /^(blocked|waiting)$/.test(state) || /^(blocked|waiting)$/.test(main), repliedAt: main === 'done' ? done ?? null : null, by });
    }
  }
  const dirs = rows.filter(w => w.workspaceKind === 'git' && !w.botHome).map(w => ({ w, d: w.path }));
  const homeOf = dir => {
    const w = dirs.filter(x => inside(dir, x.d)).sort((a, b) => b.d.length - a.d.length)[0]?.w;
    if (w) return owner.get(w.repoId) ?? null;               // bản làm việc đã xoá thì tra theo sổ dự án
    return projects.flatMap(p => (p.thuMuc ?? []).map(d => ({ p, d }))).filter(x => inside(dir, x.d)).sort((a, b) => b.d.length - a.d.length)[0]?.p.id ?? null;
  };
  for (const b of bots) {
    if (b.rieng) continue;
    for (const k of b.kids ?? []) {
      const e = book.get(k.dispatchId) ?? {}, w = spot.get(e.chat), room = rooms.get(w ? owner.get(w.repoId) : e.dir ? homeOf(e.dir) : null);
      if (!room) continue;
      const over = ['done', 'stop', 'err'].includes(k.state);
      room.works.push({ ...k, title: noPath(k.title) || 'Việc chưa đặt tên', task: k.task ? noPath(k.task) : null, bot: b.name, botId: b.id, recent: !over || now - (k.endedAt ?? k.startedAt ?? 0) < DAY });
    }
  }
  for (const r of rooms.values()) r.chats.sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0));
  return rooms;
}

/** Tên bản nháp từ câu của sếp: bỏ dấu, tối đa 5 chữ, kèm đuôi riêng để không trùng. */
export function draftName(text, tail) {
  const words = String(text).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  let name = '';
  for (const w of words.slice(0, 5)) { if ((name + '-' + w).length > 36) break; name += (name ? '-' : '') + w; }
  return `${name || words[0]?.slice(0, 30) || 'viec-moi'}-${tail}`;
}
