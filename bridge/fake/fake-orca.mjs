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
// Kho mã và bản làm việc, đúng khuôn `repo list` và `worktree ps`. s.repos = [{ id, path, name, remote? }], s.trees = [{ repo, path, main?, bot?, home?, archived?, agents: [{ id, title, state, ago, parent?, prompt? }] }]
// Chat mới mở nhớ trong <kịch bản>.du-an. s.newDelay; s.newError = { code, message?, data?, made: đã tạo rồi mới mất câu trả lời, times: chỉ mấy lần đầu }; s.newKind: 'terminal'; s.newSlowList: chưa hiện trong danh sách
const madeFile = process.env.BRIDGE_FAKE_FILE + '.du-an', made = fs.existsSync(madeFile) ? fs.readFileSync(madeFile, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const flag = k => args.find(a => a.startsWith(k))?.slice(k.length), pathKey = p => String(p).replaceAll('\\', '/').toLowerCase(), uuid = t => { const h = crypto.createHash('sha1').update(t).digest('hex'); return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), 'a' + h.slice(17, 20), h.slice(20, 32)].join('-'); };
const pane = id => 'structured-agent-session' + id + ':' + id.replace(/^.{8}/, '0a0a0a0a');
const madeNow = s.newSlowList ? [] : made, stateOf = (id, d) => s.stateOf?.[id] ?? d;
if (cmd.startsWith('repo list')) ok({ repos: (s.repos ?? []).map(r => ({ id: r.id, path: r.path, displayName: r.name, badgeColor: '#fff', addedAt: 1, kind: 'git', ...(r.remote ? { gitRemoteIdentity: { canonicalKey: 'github.com/' + r.remote.toLowerCase(), remoteName: 'origin', remoteUrl: 'https://github.com/' + r.remote + '.git' } } : {}), projectHostSetupMethod: 'legacy-repo', hookSettings: { setupRunPolicy: 'run-by-default' } })), repoIconIds: {} });
if (cmd.startsWith('worktree ps')) {
  const trees = [...(s.trees ?? []), ...madeNow.filter(m => m.tree).map(m => ({ repo: m.repo, path: m.tree, agents: [] }))];
  const rows = trees.map(t => ({ workspaceKind: t.home ? 'folder-workspace' : 'git', worktreeId: (t.repo ?? 'folder') + '::' + t.path, repoId: t.repo ?? 'folder', hostId: 'local', repo: s.repos?.find(r => r.id === t.repo)?.name ?? t.bot, path: t.path, branch: 'refs/heads/nhanh-' + path.basename(t.path), isArchived: !!t.archived, isMainWorktree: !!t.main, displayName: t.home ? t.bot : path.basename(t.path), ...(t.bot ? { bot: t.bot } : {}), ...(t.home ? { botHome: true } : {}), parentWorktreeId: null, comment: '', status: 'idle',
    agents: [...(t.agents ?? []), ...madeNow.filter(m => pathKey(m.path) === pathKey(t.path)).map(m => ({ id: m.id, title: m.prompt.split('\n')[0].slice(0, 60), state: 'working', at: m.at, prompt: m.prompt }))].map(a => { const at = a.at ?? Date.now() - (a.ago ?? 60000), state = stateOf(a.id, a.state ?? 'done'), done = state === 'done'; return { paneKey: pane(a.id), address: 'orca_session_id:' + a.id, orcaSessionId: a.id, parentPaneKey: a.parent ? pane(a.parent) : null, state, agentType: a.agent ?? 'claude', prompt: (a.prompt ?? a.title).replace(/\s+/g, ' ').slice(0, 200), taskTitle: a.title, displayName: a.title, conversationName: a.title, lastAssistantMessage: 'xong', toolName: null, toolInput: null, interrupted: false, mainAgent: { state, outcome: done ? a.outcome ?? 'success' : null, stateStartedAt: a.repliedAt ?? at }, stateStartedAt: a.repliedAt ?? at, updatedAt: a.repliedAt ?? at, children: [], activity: { listed: true, status: done ? 'done' : 'working', unread: false, clearable: done, sortAt: at, title: a.title } }; }) }));
  if (s.psFail) fail('boom', 'không đọc được'); ok({ worktrees: rows, totalCount: rows.length, truncated: false, hostScope: { covered: ['local'] }, installationId: 'may' });
}
if (cmd.startsWith('agent installed')) ok({ agents: s.installed ?? [{ id: 'codex', name: 'Codex', default: false }, { id: 'claude', name: 'Claude', default: true }] });
if (cmd.startsWith('agent list')) {
  const inTrees = (s.trees ?? []).flatMap(t => (t.agents ?? []).map(a => ({ ...a, w: path.basename(t.path) })));
  const extra = [...inTrees, ...madeNow.map(m => ({ id: m.id, title: m.prompt.split('\n')[0].slice(0, 60), state: 'working', at: m.at, w: path.basename(m.path) }))].filter(a => !(s.agents ?? []).some(x => x.orcaSessionId === a.id)).map(a => { const state = stateOf(a.id, a.state ?? 'done'); return { orcaSessionId: a.id, kind: 'chat', agent: a.agent ?? 'claude', state, mainAgentState: state, workspace: a.w, hostId: 'local', paneKey: pane(a.id), title: a.title, updatedAt: a.repliedAt ?? a.at ?? 1 }; });
  ok({ agents: [...(s.agents || []), ...extra] });
}
const intoRepo = cmd.startsWith('agent launch') && s.repos?.find(r => pathKey('path:' + r.path) === pathKey(flag('--worktree=')));
if (intoRepo || cmd.startsWith('worktree create')) {
  await new Promise(r => setTimeout(r, s.newDelay || 0));
  const again = flag('--retry-launch='), key = args.filter(a => !a.startsWith('--retry-launch')).join('\0'), op = 'op-' + uuid(key + (again ? '' : made.length)), repo = intoRepo || s.repos.find(r => 'id:' + r.id === flag('--repo='));
  const E = s.newError, tries = fs.readFileSync(process.env.BRIDGE_FAKE_LOG, 'utf8').split('\n').filter(l => /"(launch|create)"/.test(l) && !/"--bot=/.test(l)).length, bad = E && tries <= (E.times ?? 1e9);
  const lost = () => fail(E.code, E.message ?? 'Orca could not confirm the launch outcome', { ...(E.noOp ? {} : { launchOutcome: 'unknown', retrySafe: true, operationId: again ?? op }), ...E.data });
  let m = again && made.find(m => m.op === again);
  if (!m && !(bad && !E.made)) { m = { id: uuid(op + args.length), op, repo: repo.id, path: intoRepo ? repo.path : path.join(path.dirname(repo.path), 'nhap', flag('--name=')).replaceAll('\\', '/'), prompt: flag('--prompt='), at: Date.now() }; if (!intoRepo) m.tree = m.path; fs.appendFileSync(madeFile, JSON.stringify(m) + '\n'); }
  if (bad) lost();
  const outcome = s.newKind === 'terminal' ? { kind: 'terminal', handle: 'term_1' } : { kind: 'structured', handle: 'orca_session_id:' + m.id, sessionId: m.id }, launch = { outcome, receipt: { detail: 'chat theo cài đặt' }, worktreeId: m.repo + '::' + m.path, operationId: m.op };
  ok(intoRepo ? launch : { worktree: { id: m.repo + '::' + m.path, path: m.path }, lineage: null, launch });
}
// Cất và mở chat: nhớ trong <kịch bản>.dong. s.closeRefuse = { <chatId>: lý do }, s.closeStatus = { <chatId>: 'tab-closed' }, s.closeHang: lệnh treo
const shutFile = process.env.BRIDGE_FAKE_FILE + '.dong', shut = fs.existsSync(shutFile) ? JSON.parse(fs.readFileSync(shutFile, 'utf8')) : {};
if (cmd.startsWith('bot chats open')) {
  if (s.openFail) fail('boom', 'could not open');
  shut[args[3]] = false; fs.writeFileSync(shutFile, JSON.stringify(shut)); ok({ chatId: args[3], bot, title: null, focused: args.includes('--focus') });
}
if (cmd.startsWith('bot chats close')) {
  await new Promise(r => setTimeout(r, s.closeDelay || 0));
  if (s.closeError) fail(s.closeError.code, s.closeError.message);
  const chats = args.slice(3).filter(a => !a.startsWith('--')).map(chatId => { const reason = s.closeRefuse?.[chatId]; if (reason) return { chatId, title: null, status: 'refused', reason }; const status = s.closeStatus?.[chatId] ?? (shut[chatId] ? 'already-closed' : 'closed'); if (status !== 'tab-closed') shut[chatId] = true; return { chatId, title: null, status }; });
  fs.writeFileSync(shutFile, JSON.stringify(shut)); reply({ ok: true, result: { bot, chats } }, chats.some(c => c.status === 'refused') ? 1 : 0);
}
if (cmd.startsWith('bot chats') && s.chatsDelay) await new Promise(r => setTimeout(r, s.chatsDelay)); // s đã đọc trước khi chờ: trả dữ liệu cũ
if (cmd.startsWith('bot chats')) {
  const now = s.chatsOf?.[bot] ?? s.chats ?? [], every = s.allOf?.[bot] ?? now, closed = c => shut[c.id] ?? (c.closed || !now.some(x => x.id === c.id));
  if (args.includes('--all')) ok({ chats: [...every.map(c => ({ ...c, ...(closed(c) ? { closed: true } : { closed: undefined }) })), ...(s.allOf?.[bot] ? [] : fresh(bot))] });
  ok({ chats: [...new Map([...now, ...every].map(c => [c.id, c])).values()].filter(c => !closed(c)).concat(fresh(bot)) });
}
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
  const born = made.find(m => 'orca_session_id:' + m.id === args[2]);
  if (born && !s.transcripts?.[born.id]) ok({ orcaSessionId: args[2], kind: 'chat', entries: [{ kind: 'message', role: 'user', text: born.prompt }], limited: false, state: stateOf(born.id, 'working') });
  const t = s.transcripts?.[args[2].replace('orca_session_id:', '')];
  if (t?.broken) fail('agent_unavailable', 'không đọc được');
  ok({ orcaSessionId: args[2], kind: 'chat', entries: t?.entries ?? s.entries ?? [], limited: false, state: t?.state ?? s.readState ?? 'done', ...(t?.agent ? { agent: t.agent } : {}) });
}
if (cmd.startsWith('agent wait')) {
  const w = s.waitOf?.[args[2]] || s.wait || { status: 'done', outcome: 'success' };
  reply({ ok: true, result: { requestId: args[2], ...w } }, w.status === 'done' ? 0 : w.status === 'timed_out' ? 2 : 1);
}
fail('unknown', 'lệnh lạ ' + cmd);
