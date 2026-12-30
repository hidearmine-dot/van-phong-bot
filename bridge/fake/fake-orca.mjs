// CLI giả: đọc kịch bản từ BRIDGE_FAKE_FILE, ghi mỗi lệnh vào BRIDGE_FAKE_LOG.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(process.env.BRIDGE_FAKE_FILE, 'utf8'));
const identity = Object.keys(process.env).filter(k => /^(ORCA_|CLAUDE)/i.test(k));
fs.appendFileSync(process.env.BRIDGE_FAKE_LOG, JSON.stringify({ args, identity }) + '\n');

const reply = (result, code = 0) => { process.stdout.write(JSON.stringify(result)); process.exit(code); };
const ok = result => reply({ ok: true, result });
// s.launchMany: mỗi chat mở ra có mã riêng, bot thấy được và đọc được. s.says = { <tên bot>: chữ trả lời | { text, state } | null (còn nghĩ) }
const slugOf = v => String(v).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const openedFile = process.env.BRIDGE_FAKE_FILE + '.mo', opened = s.launchMany && fs.existsSync(openedFile) ? fs.readFileSync(openedFile, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
const says = c => { const n = s.bots.find(b => slugOf(b.name) === c.bot)?.name, v = s.saysOf?.[c.id] ?? s.says?.[n] ?? null; return v == null ? { text: null, state: 'working' } : typeof v === 'string' ? { text: v, state: 'done' } : v; };
const fresh = name => opened.filter(c => c.bot === slugOf(name)).map(c => { const v = says(c); return { id: c.id, title: c.prompt.split('\n')[0].slice(0, 60), home: false, lastActivityAt: c.at, lastTurn: { state: v.state === 'done' ? 'settled' : 'running', at: c.at, outcome: v.state === 'done' ? 'success' : null } }; });
const fail = (code, message, data) => reply({ ok: false, error: { code, message, data } }, 1);
const bot = args.find(a => a.startsWith('--bot='))?.slice(6);
const cmd = args.filter(a => !a.startsWith('--')).join(' ');

if (s.down) fail('runtime_unavailable', 'Orca chưa chạy');
if (cmd.startsWith('bot list')) ok({ bots: s.bots });
if (cmd.startsWith('agent list')) ok({ agents: s.agents || [] });
if (cmd.startsWith('bot chats open')) ok({});
if (cmd.startsWith('bot chats') && s.chatsDelay) await new Promise(r => setTimeout(r, s.chatsDelay)); // s đã đọc trước khi chờ: trả dữ liệu cũ
if (cmd.startsWith('bot chats') && args.includes('--all') && s.allOf?.[bot]) ok({ chats: s.allOf[bot] });
if (cmd.startsWith('bot chats')) ok({ chats: [...s.chatsOf?.[bot] ?? s.chats ?? [], ...fresh(bot)] });
if (cmd.startsWith('bot item list')) ok({ items: args.includes('done') ? s.doneOf?.[bot] ?? [] : s.itemsOf?.[bot] ?? s.items ?? [] });
if (cmd.startsWith('bot work list')) ok({ items: s.workOf ? s.workOf[bot] ?? [] : s.work || [] });
// Worker: s.workers = { <dispatch>: { chat, dir, completedAt, messages, broken } }
if (cmd.startsWith('orchestration worker-')) {
  const id = args[args.indexOf('--dispatch') + 1], w = s.workers?.[id];
  if (!w || w.broken) fail('dispatch_not_found', 'không thấy việc này');
  if (cmd.startsWith('orchestration worker-show')) ok({ dispatch: { id, processIncarnation: w.chat ? 'structured:' + w.chat : null, completedAt: w.completedAt ?? null, lastFailure: w.lastFailure ?? null }, worker: { worktreeId: w.dir ? 'repo::' + w.dir : 'folder:x' } });
  ok({ dispatchId: id, source: 'transcript', transcript: { messages: w.messages ?? [], limited: false } });
}
if (cmd.startsWith('automations list')) { if (s.automations === 'hong') fail('boom', 'không đọc được lịch'); ok({ automations: s.automations ?? [] }); }
if (cmd.startsWith('orchestration inbox')) ok({ messages: [] });
if (cmd.startsWith('agent send') || cmd.startsWith('agent launch')) {
  await new Promise(r => setTimeout(r, s.sendDelay || 0));
  if (s.sendRefused) fail('chat_closed', 'Chat đã đóng. Nothing was sent.');
  if (s.sendError) fail('boom', 'gửi lỗi', s.sendError.data);
  if (cmd.startsWith('agent launch') && s.launchMany && !s.terminal) {
    const v = k => args.find(a => a.startsWith(k))?.slice(k.length), h = crypto.createHash('sha1').update(v('--worktree=') + v('--prompt=')).digest('hex'), id = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-'), who = path.basename(v('--worktree='));
    if (s.launchFail?.includes(s.bots.find(b => slugOf(b.name) === who)?.name)) fail('chat_closed', 'Bot không mở được chat. Nothing was sent.');
    if (!opened.some(c => c.id === id)) fs.appendFileSync(openedFile, JSON.stringify({ id, bot: who, prompt: v('--prompt='), at: Date.now() }) + '\n');
    ok({ outcome: { kind: 'structured', sessionId: id }, receipt: { operationId: 'op-' + h.slice(0, 8) } });
  }
  if (cmd.startsWith('agent launch')) ok({ outcome: s.terminal ? { kind: 'terminal' } : { kind: 'structured', sessionId: '11111111-2222-3333-4444-555555555555' }, receipt: { operationId: 'op-orca-1' } });
  ok({ accepted: true, orcaSessionId: '11111111-2222-3333-4444-555555555555', status: 'accepted', // dạng thật: { status, receipt }
    receipt: { requestId: s.unique ? 'req-' + Buffer.from(args.find(a => a.startsWith('--text='))).toString('hex').slice(14, 74) : 'req-orca-1', orcaSessionId: 'c1', delivery: s.queued ? 'admitted_queued' : 'admitted' } });
}
if (cmd.startsWith('agent read')) {
  if (s.readError) fail('agent_unavailable', 'không đọc được');
  const mine = opened.find(c => 'orca_session_id:' + c.id === args[2]);
  if (mine) { const v = says(mine); ok({ orcaSessionId: args[2], kind: 'chat', entries: [{ kind: 'message', role: 'user', text: mine.prompt }, ...(v.text ? [{ kind: 'message', role: 'assistant', text: v.text }] : [])], limited: false, state: v.state }); }
  const t = s.transcripts?.[args[2].replace('orca_session_id:', '')];
  if (t?.broken) fail('agent_unavailable', 'không đọc được');
  ok({ orcaSessionId: args[2], kind: 'chat', entries: t?.entries ?? s.entries ?? [], limited: false, state: t?.state ?? s.readState ?? 'done', ...(t?.agent ? { agent: t.agent } : {}) });
}
if (cmd.startsWith('agent wait')) {
  const w = s.waitOf?.[args[2]] || s.wait || { status: 'done', outcome: 'success' };
  reply({ ok: true, result: { requestId: args[2], ...w } }, w.status === 'done' ? 0 : w.status === 'timed_out' ? 2 : 1);
}
fail('unknown', 'lệnh lạ ' + cmd);
