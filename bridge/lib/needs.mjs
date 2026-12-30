// Nhân viên đang cần gì: chỉ báo khi có dấu hiệu đo được. Hàm thuần, không gọi AI. Mỗi bot một nhu cầu, cả văn phòng tối đa ba.
const DAY = 24 * 3600e3;
export const KINDS = ['doi', 'gai', 'met', 'ranh'], MOST = 3, HUSH = 7 * DAY, IDLE = 7 * DAY, TIRED = 6, REDO = 2, FRESH = 3 * DAY;
/** Lỗi vì thiếu quyền hay đăng nhập. Chỉ xét lý do hỏng của Orca và câu cuối của worker. */
export const LOCKED = /permission denied|access denied|not logged in|log ?in required|please (?:log|sign) in|unauthori[sz]ed|authentication (?:failed|required|error)|invalid api key|(?:token|session) (?:has )?expired|\b40[13]\b|chưa đăng nhập|cần đăng nhập|hết (?:hạn|phiên) đăng nhập|(?:thiếu|không có|chưa có|chưa được cấp) quyền/iu;

/** Các lần chê của một việc, tính từ lần được khen hoặc lần sếp đã nói rõ gần nhất. */
export function redosOf(gu, goc, since = 0) {
  const mine = gu.filter(g => g.goc === goc).sort((a, b) => a.luc - b.luc), ok = mine.findLast(g => g.duoc)?.luc ?? 0;
  return mine.filter(g => !g.duoc && g.luc > Math.max(ok, since));
}

/** bots: [{ id, paused, items, done, work, chats, all }]; stuck: [{ botId, chatId, vi, at }]; tired: [{ botId, chatId, title, n, at }];
 *  planned: Set botId chạy theo lịch (null = chưa hỏi được); gu, hush, eased, off: từ sổ. */
export function needsOf({ bots, stuck = [], tired = [], planned = null, gu = [], hush = {}, eased = {}, off = [], now = Date.now() }) {
  const out = [];
  for (const b of bots) {
    const free = k => !off.includes(k) && !((hush[`${b.id}|${k}`] ?? 0) > now), mine = [];
    if (free('doi')) for (const s of stuck.filter(s => s.botId === b.id)) mine.push({ loai: 'doi', chatId: s.chatId, vi: s.vi, at: s.at });
    if (free('gai')) for (const goc of new Set(gu.filter(g => g.botId === b.id && !g.duoc).map(g => g.goc))) {
      const list = redosOf(gu, goc, eased[`gai|${goc}`]), last = list.at(-1);
      if (list.length >= REDO && now - last.luc < 7 * DAY) mine.push({ loai: 'gai', goc, chatId: last.chatId ?? null, mon: last.mon, n: list.length, at: last.luc });
    }
    if (free('met')) for (const t of tired.filter(t => t.botId === b.id && t.n >= TIRED && now - (t.at ?? 0) < FRESH && !((eased[`met|${t.chatId}`] ?? 0) > now - FRESH))) mine.push({ loai: 'met', chatId: t.chatId, title: t.title, n: t.n, at: t.at });
    // rảnh: phải đọc được đủ việc, chat và lịch của bot mới dám nói
    if (free('ranh') && !b.paused && planned && !planned.has(b.id) && b.items && b.done && b.work && b.chats && b.all) {
      const last = Math.max(0, ...b.done.map(i => i.updatedAt ?? 0), ...b.work.map(w => w.startedAt ?? 0), ...[...b.chats, ...b.all].map(c => c.lastActivityAt ?? 0));
      if (!b.items.length && !b.work.some(w => w.state === 'working') && last && now - last >= IDLE) mine.push({ loai: 'ranh', at: last, ngay: Math.floor((now - last) / DAY) });
    }
    mine.sort((x, y) => KINDS.indexOf(x.loai) - KINDS.indexOf(y.loai) || (y.n ?? 0) - (x.n ?? 0) || (y.at ?? 0) - (x.at ?? 0));
    if (mine.length) out.push({ botId: b.id, ...mine[0] });
  }
  return out.sort((x, y) => KINDS.indexOf(x.loai) - KINDS.indexOf(y.loai) || (y.n ?? 0) - (x.n ?? 0) || (y.at ?? 0) - (x.at ?? 0)).slice(0, MOST);
}
