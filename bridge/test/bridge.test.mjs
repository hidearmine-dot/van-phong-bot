// node --test   (chỉ dùng CLI giả; không gửi tin, không mở tab)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { buildBot } from '../lib/derive.mjs';
import { mapTranscript, splitUser } from '../lib/transcript.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-bridge-'));
const file = path.join(dir, 'scenario.json');
const log = path.join(dir, 'calls.log');
process.env.BRIDGE_ORCA_BIN = fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url));
process.env.BRIDGE_FAKE_FILE = file;
process.env.BRIDGE_FAKE_LOG = log;
process.env.ORCA_BOT_TOOLS_TOKEN = 'danh-tính-phải-bị-bỏ';

const BOT = { id: 'b1', name: 'BOT DỌN KHO', agent: 'claude', paused: false };
const CHAT = { id: 'c1', title: 'Chat chính', home: true, lastActivityAt: Date.now(), lastTurn: { state: 'settled', outcome: 'success' } };
const ITEM = { number: 7, title: 'Dọn "ổ C"', status: 'needs_you', updatedAt: 1, version: 2, chat: { id: 'c1' }, links: [],
  question: { asked: { at: Date.now() - 60e3 }, gist: 'bối cảnh', decisions: [{ question: 'Xoá?', replies: [{ label: 'Không' }, { label: 'Có', recommended: true }] }] } };
const base = { bots: [BOT], chats: [CHAT], items: [], work: [], agents: [] };
const scenario = extra => fs.writeFileSync(file, JSON.stringify({ ...base, ...extra }));
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : []);
const sends = () => calls().filter(c => c.args[0] === 'agent' && /send|launch/.test(c.args[1]));

async function boot(extra = {}, opts = {}) {
  scenario(extra);
  fs.rmSync(log, { force: true });
  const s = await startServer({ port: 0, gameDir: dir, botsDir: dir, ledgerFile: path.join(dir, `${Math.random()}.json`), phoneFile: path.join(dir, `${Math.random()}-phone.json`), dryRun: false, ...opts });
  const request = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: s.port, path: url, method, headers: { 'x-bridge-token': s.token, ...headers } }, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', c => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, json: (() => { try { return JSON.parse(data); } catch { return null; } })() }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const post = (url, body, headers = {}) => request(url, { method: 'POST', body: JSON.stringify(body),
    headers: { origin: `http://127.0.0.1:${s.port}`, 'content-type': 'application/json', ...headers } });
  return { ...s, request, post, close: () => s.server.close() };
}

test('suy ra trạng thái theo đúng ưu tiên', () => {
  const now = Date.now();
  const failed = { title: 'x', state: 'failed', startedAt: now - 1000 };
  const busy = { title: 'y', state: 'working', startedAt: now - 500, dispatchId: 'd' };
  const at = (data, agents = []) => buildBot(BOT, { chats: [CHAT], items: [], work: [], ...data }, agents, 's', now).state;
  assert.equal(at({ items: [ITEM], work: [failed, busy] }), 'ask');
  assert.equal(at({ work: [failed, busy] }), 'err');
  assert.equal(at({ work: [busy] }), 'work');
  assert.equal(at({}, [{ orcaSessionId: 'c1', state: 'working' }]), 'work');
  assert.equal(at({}, [{ orcaSessionId: 'c1', state: 'blocked' }]), 'ask');
  assert.equal(at({ work: [{ ...busy, idle: true }] }), 'wait');
  assert.equal(at({ items: [{ ...ITEM, status: 'waiting', wait: { text: 'đợi', at: 3 } }] }), 'wait');
  assert.equal(at({}), 'rest');
  assert.equal(at({ work: null }), 'unknown');
  assert.equal(at({ items: null }), 'unknown');
  assert.equal(buildBot(BOT, { chats: [], items: [ITEM], work: [] }, [], 's', now).asks[0].comment, 'bối cảnh');
  const ask = buildBot(BOT, { chats: [CHAT], items: [ITEM], work: [] }, [], 's', now).asks[0];
  assert.deepEqual([ask.item, ask.question, ask.options, ask.recommended, ask.chatId, ask.version], [7, 'Xoá?', ['Không', 'Có'], 1, 'c1', 2]);
});

test('chặn Host, Origin, mã lạ; không lộ file ngoài thư mục game', async t => {
  fs.writeFileSync(path.join(dir, 'index.html'), 'xin chào');
  const s = await boot();
  t.after(s.close);
  const send = { botId: 'b1', chatId: 'c1', text: 'hi', requestId: 'req-000001' };
  assert.equal((await s.request('/api/state', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await s.post('/api/send', send, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await s.post('/api/send', send, { origin: 'null' })).status, 403);
  assert.equal((await s.request('/api/send', { method: 'POST', body: '{}' })).status, 403);
  assert.equal((await s.post('/api/send', send, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await s.post('/api/send', send, { 'x-bridge-token': 'sai' })).status, 401);
  assert.equal((await s.request('/api/delete')).status, 404);
  assert.equal((await s.request('/..%2f..%2fserver.mjs')).status, 404);
  assert.equal(sends().length, 0);
  const page = await s.request(`/?k=${s.token}`, { headers: { 'x-bridge-token': '' } });
  const cookie = page.headers['set-cookie'][0].split(';')[0];
  assert.equal((await s.request('/api/state', { headers: { 'x-bridge-token': '', cookie } })).status, 401);
});

test('cookie chỉ mở được tệp xem, không gọi được API', async t => {
  fs.writeFileSync(path.join(dir, 'index.html'), 'xin chào');
  const own = fs.mkdtempSync(path.join(dir, '../cty-cookie-')); // có tải ảnh lên: đừng để lại thư mục trong kho chung của các bài khác
  const s = await boot({}, { ledgerFile: path.join(own, 'requests.json') });
  t.after(s.close);
  const page = await s.request(`/?k=${s.token}`, { headers: { 'x-bridge-token': '' } });
  const cookie = page.headers['set-cookie'][0].split(';')[0], only = { 'x-bridge-token': '', cookie };
  assert.ok(!page.headers['set-cookie'].join().includes(s.token));
  for (const u of ['state', 'chat?chatId=c1', 'du-an', 'find?q=a', 'track', 'text?id=a', 'phone', 'hang', 'nhan-hang', 'nhan-hang?gu=1'])
    assert.equal((await s.request('/api/' + u, { headers: only })).status, 401, u);
  for (const u of ['send', 'hang', 'open', 'upload', 'unattach', 'du-an', 'nhan-hang', 'phone', 'media', 'shot', 'file', 'page'])
    assert.equal((await s.post('/api/' + u, {}, only)).status, 401, u);
  assert.equal(sends().length, 0);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const up = await s.request('/api/upload?name=a.png&botId=b1&chatId=c1', { method: 'POST', body: png, headers: { origin: `http://127.0.0.1:${s.port}`, 'content-type': 'application/octet-stream' } });
  const id = up.json?.id ?? up.json?.file?.id;
  assert.ok(id, JSON.stringify(up.json));
  const see = headers => s.request('/api/media?id=' + id, { headers: { 'x-bridge-token': '', ...headers } }).then(r => r.status);
  assert.equal(await see({ cookie }), 200);
  assert.equal(await see({}), 401);
  const name = cookie.split('=')[0];
  assert.equal(await see({ cookie: `${name}=sai` }), 401);
  assert.equal((await s.request('/api/state', { headers: { 'x-bridge-token': '', cookie: `${name}=${s.token}` } })).status, 401);
  assert.equal((await s.request(`/api/state?k=${cookie.split('=')[1]}`, { headers: { 'x-bridge-token': '' } })).status, 401);
});

test('bấm hai lần chỉ gửi một tin', async t => {
  const s = await boot({ sendDelay: 300 });
  t.after(s.close);
  const body = { botId: 'b1', chatId: 'c1', text: 'làm đi', requestId: 'req-000002' };
  const both = await Promise.all([s.post('/api/send', body), s.post('/api/send', body)]);
  const again = await s.post('/api/send', body);
  const newId = await s.post('/api/send', { ...body, requestId: 'req-000003' });
  assert.ok([...both, again, newId].every(r => r.json.accepted));
  assert.equal(sends().length, 1);
  assert.match((await s.post('/api/send', { ...body, text: 'khác' })).json.error, /requestId/);
});

test('gửi lỗi: chắc chưa gửi thì cho gửi lại, không rõ thì không tự gửi lại', async t => {
  const s = await boot({ sendError: { data: { effectsApplied: false } } });
  t.after(s.close);
  const body = { botId: 'b1', chatId: 'c1', text: 'a', requestId: 'req-000004' };
  assert.equal((await s.post('/api/send', body)).json.accepted, false);
  scenario({});
  assert.equal((await s.post('/api/send', body)).json.accepted, true);
  scenario({ sendError: {} });
  const unsure = { ...body, text: 'b', requestId: 'req-000005' };
  assert.match((await s.post('/api/send', unsure)).json.error, /Không rõ/);
  const n = sends().length;
  assert.equal((await s.post('/api/send', unsure)).json.accepted, false);
  assert.equal(sends().length, n);
});

test('chữ đặc biệt tới CLI nguyên vẹn; kèm tên việc; chat mới; bỏ danh tính bot', async t => {
  const s = await boot({ items: [ITEM] });
  t.after(s.close);
  const text = '--help "nháy" \'đơn\'\nxuống dòng & | %PATH% $(x) `y` \\ 🦁';
  await s.post('/api/send', { botId: 'b1', chatId: 'c1', text, requestId: 'req-000006' });
  await s.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'Có', item: 7, requestId: 'req-000007' });
  const fresh = await s.post('/api/send', { botId: 'b1', chatId: 'new', text, requestId: 'req-000008' });
  await s.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'Không', requestId: 'req-000012' });
  assert.equal(sends().at(-1).args[3], '--text=Trả lời việc #7 "Dọn "ổ C"": Không');
  const [a, b, c] = sends();
  assert.deepEqual(a.args, ['agent', 'send', 'orca_session_id:c1', `--text=${text}`, '--json']);
  assert.equal(b.args[3], '--text=Trả lời việc #7 "Dọn "ổ C"": Có');
  assert.ok(c.args.includes(`--prompt=${text}`) && c.args[1] === 'launch');
  assert.equal(fresh.json.chatId, '11111111-2222-3333-4444-555555555555');
  assert.ok(calls().every(x => x.identity.length === 0));
  assert.equal((await s.post('/api/send', { botId: 'b1', chatId: 'chat-của-bot-khác', text: 'x', requestId: 'req-000009' })).json.accepted, false);
});

test('DRY_RUN không chạy lệnh gửi/mở', async t => {
  const s = await boot({}, { dryRun: true });
  t.after(s.close);
  const sent = (await s.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'x', requestId: 'req-000010' })).json;
  const opened = (await s.post('/api/open', { botId: 'b1', chatId: 'c1' })).json;
  assert.ok(sent.dryRun && !sent.accepted && sent.command.includes('send'));
  assert.ok(opened.dryRun && opened.command.includes('--focus'));
  assert.equal(calls().filter(c => c.args.includes('open') || c.args[1] === 'send').length, 0);
});

test('mở chat gọi đúng lệnh', async t => {
  const s = await boot();
  t.after(s.close);
  assert.equal((await s.post('/api/open', { botId: 'b1', chatId: 'c1' })).json.ok, true);
  assert.deepEqual(calls().at(-1).args, ['bot', 'chats', 'open', 'c1', '--bot=BOT DỌN KHO', '--focus', '--json']);
});

test('Orca tắt: ok=false, bot thành unknown, không giữ cảnh cũ, không gửi', async t => {
  const s = await boot({ items: [ITEM] });
  t.after(s.close);
  assert.equal((await s.request('/api/state')).json.bots[0].state, 'ask');
  scenario({ down: true });
  await new Promise(r => setTimeout(r, 4200));
  const state = (await s.request('/api/state')).json;
  assert.equal(state.ok, false);
  assert.match(state.error, /Mất kết nối/);
  assert.deepEqual([state.bots[0].state, state.bots[0].asks.length, state.bots[0].chats.length], ['unknown', 0, 0]);
  assert.equal((await s.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'x', requestId: 'req-000011' })).json.accepted, false);
  assert.equal(sends().length, 0);
});

test('câu chờ quá 3 ngày: vẫn có trong asks nhưng không giữ bot ở trạng thái chờ', () => {
  const now = Date.now();
  const stale = { ...ITEM, number: 8, question: { ...ITEM.question, asked: { at: now - 4 * 864e5 } } };
  const only = buildBot(BOT, { chats: [CHAT], items: [stale], work: [] }, [], 's', now);
  assert.deepEqual([only.state, only.asks.length, only.asks[0].old], ['rest', 1, true]);
  const both = buildBot(BOT, { chats: [CHAT], items: [stale, ITEM], work: [] }, [], 's', now);
  assert.deepEqual([both.state, both.asks.map(a => a.old)], ['ask', [true, false]]);
});

const LINE = '────────────────────────────────────────────────────────────';
const MAIL = `──── From: ORCA_SESSION_ID:C9 (orca_session_id:c9) (handoff) ────\nSubject: Sửa nút\nNội dung thư\n<script>alert(1)</script>\n[Reply: orca orchestration reply --id msg_1 --from orca_session_id:c1 --body '<x>']\n[Payload: {"botRequest":{"from":"SOI LOI"}}]\n${LINE}\n\n[Agent mail. Status never wakes: abc.]`;
const OWNER = `──── From: ORCA:ITEMS (orca:items) (status) ────\nSubject: Your owner updated\n- item 7: answered your question e1:\nThe question:\n<<<\nXoá?\n>>>\nThe answer:\n<<<\nCó, xoá đi\n>>>\n[Payload: {"botItems":[],"ownerSourced":true}]\n${LINE}\n\n[Orca: if this needs an answer, give it.]`;

test('làm sạch tin: thư, câu trả lời trên bảng việc, khối tự chèn, ảnh, bước công cụ', () => {
  assert.deepEqual(splitUser(MAIL), [{ k: 'mail', from: 'SOI LOI', subject: 'Sửa nút', text: 'Nội dung thư\n<script>alert(1)</script>' }]);
  assert.deepEqual(splitUser(OWNER), [{ k: 'me', text: 'Có, xoá đi', q: 'Xoá?' }]);
  assert.deepEqual(splitUser(`${MAIL}\n\n${OWNER}\n\nlời của sếp`).map(e => e.k), ['mail', 'me', 'me']);
  assert.deepEqual(splitUser('[Image #1] cái này\n[image]'), [{ k: 'me', text: 'cái này', files: 1 }]);
  assert.equal(splitUser('xem @"C:\\a b\\c.txt" nhé')[0].files, 1);
  assert.deepEqual(splitUser('Trả lời việc #7 "Dọn "ổ C"": Có'), [{ k: 'me', text: 'Có', q: 'Việc #7: Dọn "ổ C"', item: 7 }]);
  assert.equal(splitUser('quét đi\n\n[Orca: it is 2026-12-24T02:05:00.000Z, the time you were asked to act at. This is the only run.]')[0].k, 'mail');
  assert.equal(splitUser(MAIL.replace(' (orca_session_id:c9) (handoff)', ' [HIGH] (escalation)')).length, 1);
  // không chắc là khối tự chèn thì giữ nguyên
  for (const s of ['làm đi\n\n[ghi chú của tôi]', '──── From: ai đó', '[Orca: chỉ một dòng]', 'dùng [Payload: {}] nhé']) assert.deepEqual(splitUser(s), [{ k: 'me', text: s }]);
  const t = mapTranscript({ state: 'working', entries: [{ kind: 'tool', name: 'A', state: 'completed' }, { kind: 'message', role: 'system', text: 'Ran subagent' },
    { kind: 'tool', name: 'B', state: 'failed' }, { kind: 'message', role: 'assistant', text: 'xong' }, { kind: 'message', role: 'assistant', text: 'NO_REPLY' },
    { kind: 'permission', text: 'chạy rm?', pending: true }, { kind: 'tool', name: 'C', state: 'running' }] });
  assert.deepEqual(t.entries, [{ k: 'steps', n: 3, bad: 1, list: [{ t: 'Dùng công cụ A' }, { t: 'Việc nền' }, { t: 'Dùng công cụ B', bad: true }] }, { k: 'bot', text: 'xong' }, { k: 'event', kind: 'permission', pending: true, text: 'chạy rm?' }, { k: 'steps', n: 1, bad: 0, list: [{ t: 'Dùng công cụ C', run: true }] }]);
});

test('đọc chat: đúng bot, cần mã, giới hạn 100, rev trùng thì trả gọn, không ghi đĩa', async t => {
  const secret = 'bí-mật-trong-chat';
  const s = await boot({ entries: [{ kind: 'message', role: 'assistant', text: secret }] });
  t.after(s.close);
  assert.equal((await s.request('/api/chat?botId=b1&chatId=c1', { headers: { 'x-bridge-token': 'sai' } })).status, 401);
  assert.equal((await s.request('/api/chat?botId=b1&chatId=c1', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  for (const q of ['botId=b1&chatId=cua-bot-khac', 'botId=b9&chatId=c1', 'botId=b1&chatId=--help', 'botId=b1']) assert.equal((await s.request(`/api/chat?${q}`)).json.ok, false);
  assert.equal(calls().filter(c => c.args[1] === 'read').length, 0);
  const [one, two] = await Promise.all([s.request('/api/chat?botId=b1&chatId=c1&limit=9999'), s.request('/api/chat?botId=b1&chatId=c1&limit=9999')]);
  assert.deepEqual([one.json.ok, one.json.entries, two.json.rev], [true, [{ k: 'bot', text: secret }], one.json.rev]);
  const reads = calls().filter(c => c.args[1] === 'read');
  assert.deepEqual(reads.map(c => c.args), [['agent', 'read', 'orca_session_id:c1', '--limit=100', '--json']]);
  const same = (await s.request(`/api/chat?botId=b1&chatId=c1&rev=${one.json.rev}`)).json;
  assert.ok(same.same && !same.entries);
  for (const f of fs.readdirSync(dir)) if (f !== 'scenario.json') assert.ok(!fs.readFileSync(path.join(dir, f), 'utf8').includes(secret), f);
  scenario({ readError: true });
  await new Promise(r => setTimeout(r, 1600));
  assert.match((await s.request('/api/chat?botId=b1&chatId=c1')).json.error, /chưa đọc được/);
});

test('theo dõi tin đã gửi: chỉ tin của cầu nối; xếp hàng, đang làm, xong, từ chối; sổ không chứa chữ của tin', async t => {
  const ledgerFile = path.join(dir, 'so-theo-doi.json');
  const s = await boot({ queued: true, wait: { status: 'timed_out', stage: 'queued' } }, { ledgerFile });
  t.after(s.close);
  const track = async () => (await s.request('/api/track?id=req-orca-1')).json;
  assert.equal((await track()).ok, false);
  const sent = (await s.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'chữ riêng tư', requestId: 'req-000020' })).json;
  assert.deepEqual([sent.accepted, sent.queued, sent.track], [true, true, 'req-orca-1']);
  assert.equal((await track()).stage, 'queued');
  scenario({ wait: { status: 'timed_out', stage: 'running', blockedOn: 'permission' } });
  assert.deepEqual(await track(), { ok: true, stage: 'running', blocked: true });
  scenario({ wait: { status: 'done', outcome: 'success' } });
  assert.deepEqual(await track(), { ok: true, stage: 'done', good: true });
  const n = calls().filter(c => c.args[1] === 'wait').length;
  await track();
  assert.equal(calls().filter(c => c.args[1] === 'wait').length, n);
  assert.ok(!fs.readFileSync(ledgerFile, 'utf8').includes('riêng tư'));
  scenario({ sendRefused: true });
  const refused = { botId: 'b1', chatId: 'c1', text: 'lần nữa', requestId: 'req-000021' };
  assert.doesNotMatch((await s.post('/api/send', refused)).json.error, /Không rõ/);
  scenario({});
  assert.equal((await s.post('/api/send', refused)).json.accepted, true);
});

test('CSP có trên trang và API, chặn mã chèn và nối ra ngoài', async t => {
  const s = await boot();
  t.after(s.close);
  for (const url of ['/', '/api/state']) {
    const csp = (await s.request(url)).headers['content-security-policy'];
    for (const part of ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "form-action 'none'", "base-uri 'none'", "require-trusted-types-for 'script'"]) assert.ok(csp.includes(part), part);
    assert.ok(!/unsafe|https?:|\*/.test(csp));
  }
});

test('bot trả lời đúng lúc cầu nối đang đọc dở: vẫn thấy ngay, không đợi hết nhịp 60 giây', async t => {
  const agent = at => [{ orcaSessionId: 'c1', workspace: BOT.name, state: 'done', updatedAt: at }];
  const replied = at => ({ chats: [{ ...CHAT, lastSaid: 'xong', lastTurn: { state: 'settled', at, outcome: 'success' } }] });
  const s = await boot({ ...replied(100), agents: agent(1), chatsDelay: 700 });
  t.after(s.close);
  const first = s.request('/api/state');
  await new Promise(r => setTimeout(r, 600)); // lệnh đọc đang treo với dữ liệu cũ
  scenario({ ...replied(200), agents: agent(2) });
  await first;
  const until = Date.now() + 7000;
  let at;
  while (at !== 200 && Date.now() < until) { at = (await s.request('/api/state')).json.bots[0].chats[0].repliedAt; await new Promise(r => setTimeout(r, 200)); }
  assert.equal(at, 200);
});
