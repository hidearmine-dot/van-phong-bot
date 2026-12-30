// CLI giả: đọc kịch bản từ BRIDGE_FAKE_FILE, ghi mỗi lệnh vào BRIDGE_FAKE_LOG.
import fs from 'node:fs';

const args = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(process.env.BRIDGE_FAKE_FILE, 'utf8'));
const identity = Object.keys(process.env).filter(k => /^(ORCA_|CLAUDE)/i.test(k));
fs.appendFileSync(process.env.BRIDGE_FAKE_LOG, JSON.stringify({ args, identity }) + '\n');

const reply = (result, code = 0) => { process.stdout.write(JSON.stringify(result)); process.exit(code); };
const ok = result => reply({ ok: true, result });
const fail = (code, message, data) => reply({ ok: false, error: { code, message, data } }, 1);
const bot = args.find(a => a.startsWith('--bot='))?.slice(6);
const cmd = args.filter(a => !a.startsWith('--')).join(' ');

if (s.down) fail('runtime_unavailable', 'Orca chưa chạy');
if (cmd.startsWith('bot list')) ok({ bots: s.bots });
if (cmd.startsWith('agent list')) ok({ agents: s.agents || [] });
if (cmd.startsWith('bot chats open')) ok({});
if (cmd.startsWith('bot chats') && s.chatsDelay) await new Promise(r => setTimeout(r, s.chatsDelay)); // s đã đọc trước khi chờ: trả dữ liệu cũ
if (cmd.startsWith('bot chats') && args.includes('--all') && s.allOf?.[bot]) ok({ chats: s.allOf[bot] });
if (cmd.startsWith('bot chats')) ok({ chats: s.chatsOf?.[bot] ?? s.chats ?? [] });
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
  if (cmd.startsWith('agent launch')) ok({ outcome: s.terminal ? { kind: 'terminal' } : { kind: 'structured', sessionId: '11111111-2222-3333-4444-555555555555' }, receipt: { operationId: 'op-orca-1' } });
  ok({ accepted: true, orcaSessionId: '11111111-2222-3333-4444-555555555555', status: 'accepted', // dạng thật: { status, receipt }
    receipt: { requestId: s.unique ? 'req-' + Buffer.from(args.find(a => a.startsWith('--text='))).toString('hex').slice(14, 74) : 'req-orca-1', orcaSessionId: 'c1', delivery: s.queued ? 'admitted_queued' : 'admitted' } });
}
if (cmd.startsWith('agent read')) {
  if (s.readError) fail('agent_unavailable', 'không đọc được');
  const t = s.transcripts?.[args[2].replace('orca_session_id:', '')];
  if (t?.broken) fail('agent_unavailable', 'không đọc được');
  ok({ orcaSessionId: args[2], kind: 'chat', entries: t?.entries ?? s.entries ?? [], limited: false, state: t?.state ?? s.readState ?? 'done', ...(t?.agent ? { agent: t.agent } : {}) });
}
if (cmd.startsWith('agent wait')) {
  const w = s.waitOf?.[args[2]] || s.wait || { status: 'done', outcome: 'success' };
  reply({ ok: true, result: { requestId: args[2], ...w } }, w.status === 'done' ? 0 : w.status === 'timed_out' ? 2 : 1);
}
fail('unknown', 'lệnh lạ ' + cmd);
