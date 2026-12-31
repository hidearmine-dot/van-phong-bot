// Hai lệnh có tác dụng: mở chat và gửi tin. Chống gửi hai lần, DRY_RUN chỉ in lệnh.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { orca } from './orca.mjs';

const SAME_TEXT_WINDOW = 15000;
const KEEP = 24 * 3600e3;
const MAX_TEXT = 8000;
const UNSURE = 'Không rõ tin đã tới chưa. Mở chat kiểm tra trước khi gửi lại.';

export function createActions({ collector, ledgerFile, media, dryRun = !!process.env.DRY_RUN }) {
  const ledger = new Map(); // requestId -> { key, at, result?, retry? }
  const flights = new Map();
  let stopped = false;
  try {
    for (const [id, e] of JSON.parse(fs.readFileSync(ledgerFile, 'utf8'))) if (Date.now() - e.at < KEEP) ledger.set(id, e);
  } catch { /* lần đầu */ }

  function save() {
    fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
    fs.writeFileSync(ledgerFile, JSON.stringify([...ledger]));
  }

  async function run(args) {
    if (dryRun) {
      console.log('DRY_RUN orca ' + JSON.stringify(args.map(a => a.replace(/^(--(?:text|prompt)=)([\s\S]*)$/, (_, k, t) => `${k}<${t.length} ký tự>`))));
      return { dryRun: true, command: ['orca', ...args] };
    }
    return orca(args, { timeout: 25000 }); // trang chờ tối đa 30 giây
  }

  const fail = (error, chatId = null) => ({ ok: false, accepted: false, chatId, error });

  async function open({ botId, chatId }) {
    const found = await collector.lookup(botId);
    if (found.error) return { ok: false, error: found.error };
    if (found.room) return { ok: false, error: 'Chat dự án phải mở trong mục Workspaces của Orca' };
    let { bot, chatIds, reload } = found;
    if (!chatIds.has(chatId)) ({ chatIds } = await reload());
    if (!chatIds.has(chatId) && !found.all.some(c => c.id === chatId)) return { ok: false, error: 'Chat này không thuộc bot' };
    const r = await run(['bot', 'chats', 'open', chatId, `--bot=${bot.name}`, '--focus', '--json']);
    if (r.dryRun) return { ok: false, dryRun: true, command: r.command, error: 'DRY_RUN: chưa mở' };
    return r.ok ? { ok: true, error: null } : { ok: false, error: r.error.message };
  }

  // Giao diện không gửi item: chữ trùng đúng một lựa chọn của đúng một việc Needs you trong chat đó thì là câu trả lời
  function answeredItem(items, chatId, text) {
    const hits = items.filter(i => i.status === 'needs_you' && i.chat?.id === chatId
      && i.question?.decisions?.some(d => d.replies?.some(r => r.label === text.trim())));
    return hits.length === 1 ? hits[0].number : null;
  }

  async function deliver({ botId, chatId, text, item, files, now }, entry) {
    let found = await collector.lookup(botId);
    if (found.error) return { response: fail(found.error, chatId), sent: false };
    const { bot, reload, home } = found;
    if (found.room && chatId === 'new') return { response: fail('Chat mới với dự án phải mở từ ô Chat mới', chatId), sent: false };
    const needsReload = (chatId !== 'new' && !found.chatIds.has(chatId)) || (item != null && !found.items.some(i => i.number === item));
    if (needsReload) found = await reload();

    let message = text.trim() || !files.length ? text : '';
    const number = item ?? answeredItem(found.items, chatId, text);
    if (number != null) {
      const it = found.items.find(i => i.number === number);
      if (!it) return { response: fail(`Không thấy việc #${number} của bot này`, chatId), sent: false };
      message = `Trả lời việc #${it.number} "${it.title}": ${text.trim() ? text : 'xem tệp gửi kèm'}`;
    }
    if (files.length) message = [message, media.describe(files)].filter(Boolean).join('\n\n');

    let args;
    if (chatId === 'new') {
      // Giống người dùng mở tab chat mới trong nhà của bot rồi gõ
      args = ['agent', 'launch', `--agent=${bot.agent}`, `--worktree=path:${home.replaceAll('\\', '/')}`,
        '--surface=chat', `--prompt=${message}`, '--json'];
      if (entry.retry) args.push(`--retry-launch=${entry.retry}`);
    } else {
      let to = chatId;
      if (!found.chatIds.has(chatId)) {        // không phải chat của bot: chỉ nhận worker do đúng bot này giao, và còn mở
        const kid = found.kidOf(chatId);
        if (!kid) return { response: fail(found.room ? 'Chat này đã đóng hoặc không thuộc dự án' : 'Chat này không thuộc bot', chatId), sent: false };
        if (!kid.open || !kid.chat) return { response: fail('Việc con này đã đóng nên không nhận tin. Nhắn chat mẹ.', chatId), sent: false };
        to = kid.chat;
      }
      args = ['agent', 'send', `orca_session_id:${to}`, `--text=${message}`, ...(now ? ['--now'] : []), '--json'];
      if (entry.retry) args.push(`--retry-request=${entry.retry}`);
    }

    const r = await run(args);
    if (r.dryRun) return { response: { ...fail('DRY_RUN: chưa gửi thật', chatId), dryRun: true, command: r.command }, sent: false };

    if (r.ok && r.result?.accepted !== false) {
      collector.touch(botId);
      const session = r.raw.match(/(?:"orcaSessionId"|"sessionId")\s*:\s*"(?:orca_session_id:)?([0-9a-f-]{36})"|orca_session_id:([0-9a-f-]{36})/i);
      const target = chatId === 'new' ? (session?.[1] || session?.[2] || null) : chatId;
      const receipt = r.result?.receipt, kind = r.result?.outcome?.kind;
      // Orca có thể tự lùi về cửa sổ lệnh khi không mở được dạng chat: nói thật, đừng tìm chat không có
      if (chatId === 'new' && (!target || (kind && kind !== 'structured'))) return { response: { ok: true, accepted: true, chatId: null, error: null, hidden: true }, sent: true };
      return { response: { ok: true, accepted: true, chatId: target, error: null, queued: receipt?.delivery === 'admitted_queued', track: receipt?.requestId ?? null }, sent: true };
    }

    const error = r.ok ? 'Chat không nhận tin' : r.error.message.replace(/ ?Nothing was sent\.$/, ' Chưa gửi gì.').trim();
    if (r.ok || r.error.effectsApplied === false || /Nothing was sent\.$/.test(r.error.message)) return { response: fail(error, chatId), sent: false };
    // Không rõ kết quả: giữ lại mã; nếu CLI đưa mã gửi lại thì lần bấm sau dùng đúng mã đó (không gửi đôi)
    const retry = r.raw.match(/--retry-(?:request|launch)[ =]([\w-]{8,})/)?.[1] ?? r.json?.error?.data?.operationId ?? r.json?.error?.data?.requestId ?? null;
    return { response: fail(`${UNSURE} (${error})`, chatId), sent: null, retry };
  }

  /** Tin viết sai khuôn thì trả câu báo lỗi, đúng thì trả null. */
  function problem(body) {
    const { botId, chatId, text = '', requestId, item = null, files = [], now = false } = body || {};
    if (typeof requestId !== 'string' || !/^[\w.:-]{6,100}$/.test(requestId)) return fail('Thiếu requestId');
    if (typeof botId !== 'string' || typeof chatId !== 'string') return fail('Thiếu botId hoặc chatId');
    const bad = Array.isArray(files) && !files.length ? null : media ? media.problem(files, chatId === 'new' ? `new.${botId}` : chatId) : 'Không gửi tệp được';
    if (bad) return fail(bad, chatId);
    if (typeof now !== 'boolean') return fail('now phải là đúng hoặc sai', chatId);
    if (typeof text !== 'string' || (!text.trim() && !files.length)) return fail('Chưa có chữ', chatId);
    if (text.length > MAX_TEXT || text.includes('\0')) return fail(`Tin dài quá ${MAX_TEXT} ký tự hoặc có ký tự lạ`, chatId);
    if (item != null && !Number.isInteger(item)) return fail('item phải là số', chatId);
    return null;
  }

  const keyOf = ({ botId, chatId, item = null, text = '', files = [], now = false }) => crypto.createHash('sha256').update(JSON.stringify([botId, chatId, item, text, ...(files.length || now ? [files, now] : [])])).digest('hex');
  const twinOf = key => [...ledger.values()].find(e => e.key === key && e.result?.ok && Date.now() - e.at < SAME_TEXT_WINDOW);

  /** repeat: hàng giữ gửi nhiều tin liền nhau, hai tin cùng chữ là hai tin thật chứ không phải bấm trùng. */
  async function send(body, { repeat = false } = {}) {
    const { botId, chatId, text = '', requestId, item = null, files = [], now = false } = body || {};
    if (stopped) return fail('Game đang đổi bản nên tin này chưa gửi. Mở lại game rồi gửi lại.', typeof chatId === 'string' ? chatId : null);
    const wrong = problem(body);
    if (wrong) return wrong;

    const key = keyOf(body);
    const old = ledger.get(requestId);
    if (old && old.key !== key) return fail('requestId đã dùng cho tin khác', chatId);
    if (flights.has(key)) return { ...await flights.get(key), duplicate: true };
    if (old?.result?.ok) return { ...old.result, duplicate: true };
    // Đã bắt đầu gửi mà không biết kết cục, và không có mã gửi lại: không tự gửi nữa
    if (old && !old.retry) return fail(old.result?.error || UNSURE, chatId);
    const twin = !repeat && twinOf(key);
    if (twin) return { ...twin.result, duplicate: true, twin: true };

    const entry = { key, at: Date.now(), retry: old?.retry ?? null };
    const flight = (async () => {
      if (!dryRun) { ledger.set(requestId, entry); save(); media?.mark(files, true); } // đã thử gửi thì coi như bot có thể đang giữ đường dẫn
      const { response, sent, retry } = await deliver({ botId, chatId, text, item, files, now }, entry);
      if (!dryRun) {
        if (sent === false) { ledger.delete(requestId); media?.mark(files, false); }
        else ledger.set(requestId, { ...entry, result: response, retry: retry ?? null });
        save();
      }
      return response;
    })();
    flights.set(key, flight);
    try { return await flight; } finally { flights.delete(key); }
  }

  // Chỉ hỏi được tình trạng của tin do chính cầu nối này gửi
  const isTracked = id => [...ledger.values()].some(e => e.result?.track === id);

  return { stop() { stopped = true; }, busy: () => flights.size > 0, known: id => ledger.has(id), entry: id => ledger.get(id) ?? null, keyOf, twinOf, problem, open, send, unattach: body => media.discard(body), isTracked };
}
