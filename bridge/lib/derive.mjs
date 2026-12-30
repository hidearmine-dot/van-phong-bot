// Suy ra trạng thái bot từ dữ liệu Orca (hàm thuần). Ưu tiên: ask, err, work, wait, rest; thiếu dữ liệu: unknown.
import { mapKids } from './workers.mjs';

const DAY = 24 * 3600e3;
const OLD_ASK = 3 * DAY; // câu chờ lâu hơn thì vào chồng Việc cũ, không giữ bot ở trạng thái ask
const BAD_OUTCOME = /fail|error|crash|refus/i;
const RUNNING = /running|working|active/i;

export function slugify(name) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function mapChats(chats, agents) {
  const live = new Map(agents.map(a => [a.orcaSessionId, a]));
  return chats.map(c => {
    const agent = live.get(c.id);
    return {
      id: c.id,
      title: c.title || 'Chưa đặt tên',
      home: !!c.home,
      lastActivityAt: c.lastActivityAt ?? null,
      running: agent ? agent.state === 'working' : RUNNING.test(c.lastTurn?.state || ''),
      lastOutcome: c.lastTurn?.outcome ?? null,
      repliedAt: c.lastTurn?.state === 'settled' && c.lastTurn.outcome === 'success' && c.lastSaid && c.lastSaid.trim() !== 'NO_REPLY' ? c.lastTurn.at ?? null : null,
      lastSaid: c.lastSaid ?? null,
    };
  });
}

export function mapAsks(items, chats, agents) {
  const asks = [];
  for (const item of items.filter(i => i.status === 'needs_you')) {
    const q = item.question;
    const base = {
      item: item.number, title: item.title, version: item.version,
      chatId: item.chat?.id ?? q?.asked?.actor?.chatId ?? null,
      at: q?.asked?.at ?? item.updatedAt,
    };
    const decisions = q?.decisions || [];
    if (!decisions.length) {
      asks.push({ ...base, comment: '', question: q?.text || item.title, options: [], recommended: null });
    }
    for (const d of decisions) {
      const replies = d.replies || [];
      const best = replies.findIndex(r => r.recommended);
      asks.push({
        ...base, comment: q.gist ?? q.text ?? '', question: d.question,
        options: replies.map(r => r.label), recommended: best < 0 ? null : best,
      });
    }
  }
  // Chat đang đứng chờ người (xin quyền, hỏi trong chat) mà không có item: item = null
  const live = new Map(agents.map(a => [a.orcaSessionId, a]));
  for (const c of chats) {
    const a = live.get(c.id);
    if (!a || !/^(blocked|waiting)$/.test(a.state) || asks.some(x => x.chatId === c.id)) continue;
    asks.push({
      item: null, title: c.title, version: null, chatId: c.id, at: a.updatedAt ?? c.lastActivityAt, comment: '',
      question: 'Chat này đang chờ bạn trong Orca (xin phép hoặc hỏi). Mở chat để trả lời.', options: [], recommended: null,
    });
  }
  return asks.sort((a, b) => a.at - b.at);
}

/** Việc đang làm, để tính trạng thái bot và bảng việc. Chat mẹ lấy từ danh sách việc con. */
export function mapWorks(work, kids) {
  const parent = new Map(kids.map(k => [k.dispatchId, k.parent]));
  return work.filter(w => w.state === 'working').map(w => ({
    title: w.title, agent: w.agent, startedAt: w.startedAt, dispatchId: w.dispatchId, idle: !!w.idle, chatId: parent.get(w.dispatchId) ?? null,
  }));
}

const isOld = (ask, now) => !!ask.at && now - ask.at > OLD_ASK;

export function deriveState({ asks, chats, items, works, rawWork, complete, now }) {
  const pick = (state, since, task = null) => ({ state, since: since ?? null, task });
  if (asks.length) return pick('ask', asks[0].at, asks[0].title);
  if (!complete) return pick('unknown', null);

  const failedWork = rawWork.filter(w => w.state === 'failed' && now - w.startedAt < DAY
    && !rawWork.some(o => o.title === w.title && o.startedAt > w.startedAt));
  const failedChat = chats.filter(c => !c.running && BAD_OUTCOME.test(c.lastOutcome || '') && now - c.lastActivityAt < DAY);
  if (failedWork.length) return pick('err', failedWork[0].startedAt, failedWork[0].title);
  if (failedChat.length) return pick('err', failedChat[0].lastActivityAt, failedChat[0].title);

  const busy = works.filter(w => !w.idle);
  const running = chats.filter(c => c.running);
  const doing = items.filter(i => i.status === 'in_progress');
  if (busy.length || running.length || doing.length) {
    const since = [...busy.map(w => w.startedAt), ...running.map(c => c.lastActivityAt), ...doing.map(i => i.updatedAt)];
    return pick('work', Math.min(...since), busy[0]?.title ?? doing[0]?.title ?? running[0]?.title);
  }
  const waiting = items.filter(i => i.status === 'waiting');
  if (waiting.length || works.length) {
    return pick('wait', waiting[0]?.wait?.at ?? waiting[0]?.updatedAt ?? works[0]?.startedAt, waiting[0]?.title ?? works[0]?.title);
  }
  return pick('rest', Math.max(0, ...chats.map(c => c.lastActivityAt || 0)) || null);
}

/** data: { chats, items, work, done } — phần nào đọc lỗi thì là null. */
export function buildBot(bot, data, agents, slug, now = Date.now(), book = undefined) {
  const chats = mapChats(data.chats || [], agents);
  const openItems = data.items || [];
  const asks = data.items ? mapAsks(openItems, chats, agents) : [];
  const kids = mapKids({ work: data.work || [], items: [...openItems, ...(data.done || [])], chats: data.chats || [], all: data.all || [], agents, book });
  const works = mapWorks(data.work || [], kids);
  const shut = new Set(kids.map(k => k.parent).filter(id => id && !chats.some(c => c.id === id)));
  const recentDone = (data.done || []).filter(i => now - i.updatedAt < 2 * DAY);
  const state = deriveState({
    asks: asks.filter(a => !isOld(a, now)), chats, items: openItems, works, rawWork: data.work || [], now,
    complete: !!(data.chats && data.items && data.work),
  });
  return {
    id: bot.id, name: bot.name, slug, paused: !!bot.paused, ...state,
    asks: asks.map(({ at, ...ask }) => ({ ...ask, since: at, old: isOld({ at }, now) })),
    works,
    items: [...openItems, ...recentDone].map(i => ({
      number: i.number, title: i.title, status: i.status, updatedAt: i.updatedAt,
      chatId: i.chat?.id ?? null, wait: i.wait?.text ?? null,
    })),
    chats, kids,
    closed: (data.all || []).filter(c => shut.has(c.id)).map(c => ({ id: c.id, title: c.title || 'Chưa đặt tên', home: !!c.home, lastActivityAt: c.lastActivityAt ?? null })), // chat mẹ đã đóng
  };
}

export function unknownBot(bot, slug) {
  return { id: bot.id, name: bot.name, slug, paused: !!bot.paused, state: 'unknown', since: null, task: null, asks: [], works: [], items: [], chats: [], kids: [], closed: [] };
}

/** Thư giao việc/hỏi giữa hai bot khác nhau trong 48 giờ. botOfChat: chatId -> botId. */
export function mapHandoffs(messages, botOfChat, now = Date.now()) {
  const id = handle => handle?.replace('orca_session_id:', '');
  return messages
    .filter(m => m.type === 'handoff' || m.type === 'question')
    .map(m => ({ from: botOfChat.get(id(m.from_handle)), to: botOfChat.get(id(m.to_handle)), title: m.subject, at: Date.parse(m.created_at) }))
    .filter(h => h.from && h.to && h.from !== h.to && now - h.at < 2 * DAY)
    .sort((a, b) => b.at - a.at)
    .slice(0, 30);
}
