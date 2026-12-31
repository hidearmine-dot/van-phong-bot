// Đệm dữ liệu Orca và làm mới theo nhịp. Không ai xem trang thì không gọi gì.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { orca } from './orca.mjs';
import { buildBot, unknownBot, mapHandoffs, slugify } from './derive.mjs';
import { createWorkers } from './workers.mjs';

const EVERY = {
  agents: 4000,     // một lệnh cho cả máy: vừa kiểm kết nối vừa phát hiện bot có động tĩnh
  work: 10000,      // bot đang làm
  attention: 30000, // bot chờ sếp / lỗi / đang đợi
  rest: 60000,      // bot nghỉ
  inbox: 15000, botList: 60000, done: 60000, allChats: 300000,
  viewer: 30000,    // hết người xem sau chừng này
  tooOld: 90000,    // cũ hơn thì phải đọc lại trước khi trả lời
};

export function createCollector({ botsDir = path.join(os.homedir(), '.orca', 'bots'), kidsFile } = {}) {
  const workers = createWorkers({ file: kidsFile });
  const data = new Map();      // botId -> { chats, items, work, done, at, doneAt, allAt, state, mark, busy }
  const botOfChat = new Map(); // chatId -> botId (giữ cả chat đã đóng)
  let bots = [], botsAt = 0, agents = [], agentsAt = 0, messages = [], inboxAt = 0;
  let down = null, lastSeen = 0;
  const flights = new Map();
  let rooms = null;            // chat của dự án (project-chats.mjs), mã `du-an.<dự án>`

  const once = (key, fn) => {
    if (!flights.has(key)) flights.set(key, fn().finally(() => flights.delete(key)));
    return flights.get(key);
  };

  function folders() {
    const map = new Map();
    try {
      for (const dir of fs.readdirSync(botsDir)) {
        try { map.set(JSON.parse(fs.readFileSync(path.join(botsDir, dir, 'bot.json'), 'utf8')).id, dir); } catch { /* không phải bot */ }
      }
    } catch { /* không có thư mục */ }
    return map;
  }
  let folderOf = folders();
  const slugOf = bot => folderOf.get(bot.id) ?? slugify(bot.name);

  const refreshBotList = () => once('bots', async () => {
    const r = await orca(['bot', 'list', '--json']);
    if (!r.ok) { down ??= { since: Date.now(), message: r.error.message }; return; }
    bots = r.result.bots; botsAt = Date.now(); folderOf = folders();
  });

  // Dấu động tĩnh của bot. Dữ liệu bot nhớ dấu lúc BẮT ĐẦU đọc, nên động tĩnh xảy ra giữa chừng không bị bỏ sót
  // Worker nằm ở chỗ làm khác: chỉ xem đổi trạng thái, không xem giờ (đang chạy thì giờ đổi liên tục)
  const kidIds = bot => new Set((data.get(bot.id)?.work ?? []).map(w => workers.book.get(w.dispatchId)?.chat).filter(Boolean));
  const markOf = bot => {
    const mine = kidIds(bot);
    return agents.filter(a => a.workspace === bot.name || mine.has(a.orcaSessionId)).map(a => `${a.orcaSessionId}:${a.state}:${mine.has(a.orcaSessionId) ? '' : a.updatedAt}`).sort().join('|');
  };

  const refreshAgents = () => once('agents', async () => {
    const r = await orca(['agent', 'list', '--json']);
    agentsAt = Date.now();
    if (!r.ok) { down ??= { since: agentsAt, message: r.error.message }; return; }
    if (down) { down = null; data.clear(); botsAt = 0; } // nối lại: bỏ hết dữ liệu cũ
    agents = r.result.agents;
    for (const bot of bots) {
      const d = data.get(bot.id);
      if (d && d.mark !== markOf(bot)) d.at = 0;
    }
  });

  const build = (bot, d) => buildBot(bot, d, agents, slugOf(bot), Date.now(), workers.book);

  const refreshBot = bot => once(`bot:${bot.id}`, async () => {
    const d = data.get(bot.id) || {};
    const mark = markOf(bot);
    const touched = d.touched;
    const flag = `--bot=${bot.name}`;
    const now = Date.now();
    const wantDone = !d.done || now - d.doneAt > EVERY.done;
    const wantAll = !d.allAt || now - d.allAt > EVERY.allChats;
    const [chats, items, work, done, all] = await Promise.all([
      orca(['bot', 'chats', flag, '--json']),
      orca(['bot', 'item', 'list', flag, '--limit', '100', '--json']),
      orca(['bot', 'work', 'list', flag, '--json']),
      wantDone ? orca(['bot', 'item', 'list', flag, '--status', 'done', '--limit', '20', '--json']) : null,
      wantAll ? orca(['bot', 'chats', flag, '--all', '--json']) : null,
    ]);
    d.chats = chats.ok ? chats.result.chats : null;
    d.items = items.ok ? items.result.items : null;
    d.work = work.ok ? work.result.items : null;
    workers.learn(d.work);
    if (done?.ok) { d.done = done.result.items; d.doneAt = now; }
    if (all?.ok) { d.allAt = now; d.all = all.result.chats; }
    for (const c of [...(all?.ok ? all.result.chats : []), ...(d.chats || [])]) botOfChat.set(c.id, bot.id);
    d.mark = mark;
    d.at = mark === markOf(bot) && touched === d.touched ? Date.now() : 0;
    d.state = build(bot, d).state;
    data.set(bot.id, d);
  });

  const refreshInbox = () => once('inbox', async () => {
    const r = await orca(['orchestration', 'inbox', '--limit', '200', '--full', '--json']);
    inboxAt = Date.now();
    messages = r.ok ? r.result.messages : [];
  });

  const interval = d => d.state === 'work' ? EVERY.work : d.state === 'rest' ? EVERY.rest : EVERY.attention;

  function tick() {
    const now = Date.now();
    if (now - lastSeen > EVERY.viewer) return;
    if (now - agentsAt >= EVERY.agents) refreshAgents();
    if (down) return;
    if (now - botsAt >= EVERY.botList) refreshBotList();
    if (now - inboxAt >= EVERY.inbox) refreshInbox();
    for (const bot of bots) {
      const d = data.get(bot.id);
      if (!d || now - d.at >= interval(d)) refreshBot(bot);
    }
  }
  const timer = setInterval(tick, 1000);
  timer.unref();

  async function ensureFresh() {
    if (Date.now() - agentsAt >= EVERY.agents) await refreshAgents();
    if (!bots.length || Date.now() - botsAt >= EVERY.tooOld) await refreshBotList();
    if (down) return;
    const stale = bots.filter(b => !data.get(b.id) || Date.now() - data.get(b.id).at > EVERY.tooOld);
    await Promise.all([...stale.map(refreshBot), Date.now() - inboxAt > EVERY.tooOld ? refreshInbox() : null]);
  }

  async function getState() {
    lastSeen = Date.now();
    await ensureFresh();
    if (down) {
      return {
        at: Date.now(), ok: false, error: `Mất kết nối với Orca: ${down.message}`, downSince: down.since,
        bots: bots.map(b => unknownBot(b, slugOf(b))), handoffs: [],
      };
    }
    return {
      at: Date.now(), ok: true, error: null,
      bots: bots.map(b => data.has(b.id) ? build(b, data.get(b.id)) : unknownBot(b, slugOf(b))),
      handoffs: mapHandoffs(messages, botOfChat),
    };
  }

  /** Dùng cho send/open: kiểm bot, chat, item có thật. */
  async function lookup(botId) {
    await ensureFresh();
    if (down) return { error: `Mất kết nối với Orca: ${down.message}` };
    if (rooms && String(botId).startsWith('du-an.')) return rooms.lookup(botId);
    const bot = bots.find(b => b.id === botId);
    if (!bot) return { error: 'Không có bot này' };
    const known = () => {
      const d = data.get(botId) || {};
      const items = [...(d.items || []), ...(d.done || [])];
      const chatIds = new Set([...(d.chats || []).map(c => c.id), ...items.map(i => i.chat?.id).filter(Boolean)]);
      const kidOf = id => { // việc con của đúng bot này, theo mã phiên hoặc mã việc
        const k = build(bot, d).kids.find(k => k.id === id || `viec.${k.dispatchId}` === id);
        return k ? { ...k, ...(({ chat, dir }) => ({ chat, dir }))(workers.book.get(k.dispatchId) ?? {}) } : null;
      };
      return { bot, items, chatIds, kidOf, chats: d.chats || [], all: d.all || [], home: path.join(botsDir, slugOf(bot)) };
    };
    return { ...known(), reload: async () => { await refreshBot(bot); return known(); } };
  }

  /** Một chat đang làm hay rảnh: busy | idle | unknown (không đọc được) | missing (không phải chat của bot) | down (mất Orca). */
  async function chatState(botId, chatId) {
    if (Date.now() - agentsAt > 900) await refreshAgents();
    const found = await lookup(botId);
    if (found.error) return down ? 'down' : 'missing';
    let { chatIds } = found, kid = null;
    if (!chatIds.has(chatId)) { kid = found.kidOf(chatId); if (!kid) { const again = await found.reload(); ({ chatIds } = again); kid = chatIds.has(chatId) ? null : again.kidOf(chatId); } }
    if (!kid && !chatIds.has(chatId)) return 'missing';
    if (kid && (!kid.open || !kid.chat)) return 'missing';
    const id = (kid?.chat ?? chatId).toLowerCase(), a = agents.find(a => a.orcaSessionId?.toLowerCase() === id);
    if (a) { // lượt chính đã xong mà còn việc nền thì chat vẫn nhận tin ngay
      const s = a.mainAgentState ?? a.state;
      return s === 'done' ? 'idle' : ['working', 'blocked', 'waiting'].includes(s) ? 'busy' : 'unknown';
    }
    if (data.get(botId)?.at && Date.now() - data.get(botId).at < 5000) { /* vừa đọc */ } else await found.reload();
    const c = data.get(botId)?.chats?.find(c => c.id === chatId);
    return !c?.lastTurn ? 'unknown' : /running|working|active/i.test(c.lastTurn.state || '') ? 'busy' : 'idle';
  }

  const touch = botId => { if (rooms && String(botId).startsWith('du-an.')) return rooms.touch(); const d = data.get(botId); if (d) { d.at = 0; d.touched = (d.touched ?? 0) + 1; } };

  /** Đọc lại cả bot ngay, kể cả danh sách chat đã đóng. Lần đọc đang dở có thể là dữ liệu cũ nên đợi nó xong đã. */
  async function recheck(botId) {
    const bot = bots.find(b => b.id === botId);
    if (!bot) return;
    await flights.get(`bot:${botId}`);
    const d = data.get(botId);
    if (d) d.allAt = 0;
    await refreshBot(bot);
  }

  const nameOfChat = id => { const b = botOfChat.get(id?.toLowerCase()); return b ? bots.find(x => x.id === b)?.name ?? null : null; };

  /** Dữ liệu gốc cho lớp dự án (chỉ dùng trong cầu nối, không gửi ra trang). */
  const facts = () => ({ book: workers.book, bots: bots.map(b => { const d = data.get(b.id) ?? {}; return { id: b.id, name: b.name, slug: slugOf(b), paused: !!b.paused, home: path.join(botsDir, slugOf(b)), items: d.items, done: d.done, work: d.work, chats: d.chats, all: d.all, read: !!d.at || !!d.items }; }), agents });

  return { getState, facts, lookup, chatState, touch, recheck, nameOfChat, attach(r) { rooms = r; }, stop: () => clearInterval(timer) };
}
