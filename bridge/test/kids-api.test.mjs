// Giao việc con, dòng tạm, cất và mở lại, Orca từ chối, nhớ qua lần tắt mở. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { ASK, inWords } from '../lib/kids-api.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-con-')), FAKE = fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url));
const id = n => `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`;
const sleep = ms => new Promise(r => setTimeout(r, ms)), till = async (f, ms = 12000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await sleep(60); } return false; };
const chat = (n, title, more) => ({ id: id(n), title, home: false, lastActivityAt: Date.now() - n * 1000, lastTurn: { state: 'settled', outcome: 'success' }, ...more });
const agent = (n, state) => ({ orcaSessionId: id(n), kind: 'chat', state, mainAgentState: state, workspace: 'B', updatedAt: Date.now() });
let turn = 0;

async function boot(extra = {}, opts = {}) {
  const file = opts.file ?? path.join(root, `s${++turn}.json`), log = file + '.log';
  Object.assign(process.env, { BRIDGE_ORCA_BIN: FAKE, BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
  const s = opts.s ?? { bots: [{ id: 'b1', name: 'B', agent: 'claude' }, { id: 'b2', name: 'C', agent: 'claude' }], agents: [agent(1, 'done'), agent(2, 'done'), agent(3, 'done')], unique: true, wait: { status: 'timed_out', stage: 'running' }, waitOf: {}, workers: {},
    chatsOf: { B: [chat(1, 'Home', { home: true }), chat(2, 'Trang bánh'), chat(3, 'Ghi đơn')], C: [chat(9, 'Khác')] }, itemsOf: {}, workOf: { B: [] }, ...extra };
  const save = () => { fs.writeFileSync(file + '.t', JSON.stringify(s)); for (let i = 0; ; i++) try { fs.renameSync(file + '.t', file); return; } catch (e) { if (i > 200) throw e; } };
  let n = 100;
  /** Việc con đã biết mẹ. */
  const kid = (mom, title, state, more = {}) => { const me = id(++n), d = 'ctx_' + n; s.workOf.B.push({ dispatchId: d, title, agent: 'claude', state, startedAt: Date.now() - 3600e3, source: { title: '?' }, ...more }); s.workers[d] = { chat: me, completedAt: state === 'working' ? null : new Date().toISOString(), messages: [{ role: 'user', from: { orchestration: { dispatchId: d }, senders: [{ relation: 'coordinator', party: { orcaSessionId: 'orca_session_id:' + id(mom) } }] }, blocks: [] }] }; return { id: me, d }; };
  opts.setup?.(s, kid); save();
  const box = opts.box ?? fs.mkdtempSync(path.join(root, 'kho-'));
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, heldEvery: 150, heldBlind: 600, ...opts });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token };
  const post = async (body, h = { origin: u }) => (await fetch(u + '/api/viec-con', { method: 'POST', headers: { ...headers, ...h, 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  const act = async body => (await post({ botId: 'b1', ...body })).json(), state = async () => (await (await fetch(u + '/api/state', { headers })).json()), bot = async () => (await state()).bots[0];
  const calls = () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).args), cmd = w => calls().filter(a => a.join(' ').startsWith(w));
  const known = () => till(async () => { const { kids } = await bot(); return kids.length === (s.workOf.B?.length ?? 0) && kids.every(k => !k.finding); });
  return { s, save, box, file, srv, act, post, state, bot, kid, calls, cmd, known, sends: () => cmd('agent send').map(a => ({ to: a[2].slice(16), text: a[3].slice(7) })), hang: async body => (await fetch(u + '/api/hang', { method: 'POST', headers: { ...headers, origin: u, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json(),
    close: () => srv.server.listening && new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }) };
}
const reqOf = text => 'req-' + Buffer.from('--text=' + text + '\n\n' + ASK).toString('hex').slice(14, 74);
const nho = async b => ((await b.bot()).nho ?? []).map(p => p.state);
const fast = async b => { await sleep(4100); return b.bot(); };       // `agent list` được đệm 4 giây

test('giao việc con: một tin vào đúng chat mẹ, kèm câu nhờ; dòng tạm hiện ngay; việc mới của đúng chat thì thay dòng tạm', async t => {
  const b = await boot({}, { setup: (s, kid) => kid(2, 'Việc cũ', 'working') }); t.after(b.close); await b.known();
  const r = await b.act({ do: 'giao', chatId: id(2), viec: ' So 3 đối thủ ', requestId: 'giao-1' }); assert.deepEqual([r.ok, r.held], [true, false]);
  assert.deepEqual(b.sends(), [{ to: id(2), text: 'So 3 đối thủ\n\n' + ASK }]); assert.equal(b.calls().some(a => /worker-start|launch/.test(a.join(' '))), false);
  const p = (await b.bot()).nho; assert.deepEqual(p.map(x => [x.chatId, x.state, x.viec]), [[id(2), 'dang', 'So 3 đối thủ']]);
  assert.ok(!fs.readFileSync(path.join(b.box, 'viec-con-cat.json'), 'utf8').includes('đối thủ'), 'sổ không có chữ của việc');
  b.kid(3, 'Việc của chat khác', 'working', { startedAt: Date.now() }); b.save(); await fast(b); assert.ok(await till(async () => (await b.bot()).kids.length === 2, 15000)); await b.known(); assert.deepEqual(await nho(b), ['dang'], 'việc của chat khác không được nhận nhầm');
  const k = b.kid(2, 'So đối thủ', 'working', { startedAt: Date.now() }); b.save(); assert.ok(await till(async () => (await nho(b)).length === 0, 15000)); const now = await b.bot(); assert.equal(now.kids.find(x => x.dispatchId === k.d).parent, id(2)); assert.equal(now.nho, undefined);
});
test('bấm hai lần, hai máy cùng bấm, gửi lại cùng mã: một tin, một dòng', async t => {
  const b = await boot({ sendDelay: 250 }); t.after(b.close); const m = { do: 'giao', chatId: id(2), viec: 'Vẽ bìa', requestId: 'giao-2' };
  const rs = await Promise.all([b.act(m), b.act(m), b.act({ ...m, requestId: 'may-khac' })]); assert.ok(rs.every(r => r.ok)); assert.ok((await b.act(m)).ok); assert.ok((await b.act({ ...m, requestId: 'may-ba-1' })).ok);
  assert.equal(b.sends().length, 1); assert.deepEqual(await nho(b), ['dang']);
});
test('chat đang bận: tin xếp hàng, dòng tạm nói đang đợi; rảnh thì gửi; bỏ tin thì dòng tạm mất', async t => {
  const b = await boot({ agents: [agent(1, 'done'), agent(2, 'working'), agent(3, 'working')] }); t.after(b.close);
  assert.equal((await b.act({ do: 'giao', chatId: id(2), viec: 'một', requestId: 'giao-3' })).held, true); assert.equal((await b.act({ do: 'giao', chatId: id(3), viec: 'hai', requestId: 'giao-4' })).held, true);
  assert.deepEqual(await nho(b), ['doi', 'doi']); assert.equal(b.sends().length, 0);
  b.kid(2, 'Bot tự giao từ trước', 'working', { startedAt: Date.now() }); b.save(); await till(async () => (await b.bot()).kids.length === 1, 15000); await b.known(); assert.deepEqual(await nho(b), ['doi', 'doi'], 'tin chưa đi thì việc mới không phải của nó');
  await b.hang({ do: 'bo', id: 'giao-4' }); assert.deepEqual(await nho(b), ['doi']);
  b.s.agents = [agent(2, 'done')]; b.save(); assert.ok(await till(() => b.sends().length === 1)); assert.ok(await till(async () => (await nho(b))[0] === 'dang')); await sleep(300); assert.deepEqual(await nho(b), ['dang']);
});
test('bot trả lời xong mà không cử ai: "làm luôn", xem rồi thì hết; lượt hỏng thì không nói là làm luôn', async t => {
  const b = await boot(); t.after(b.close); await b.act({ do: 'giao', chatId: id(2), viec: 'dễ', requestId: 'giao-5' }); await b.act({ do: 'giao', chatId: id(3), viec: 'hỏng', requestId: 'giao-6' });
  b.s.waitOf = { [reqOf('dễ')]: { status: 'done', outcome: 'success' }, [reqOf('hỏng')]: { status: 'done', outcome: 'error' } }; b.save();
  assert.ok(await till(async () => (await nho(b)).join() === 'luon,khong')); await b.act({ do: 'xong', id: 'giao-5' }); assert.deepEqual(await nho(b), ['khong']);
});
test('gửi không được thì báo lỗi, không có dòng tạm; không rõ đã tới chưa thì gửi lại cùng mã cũng không ra tin thứ hai', async t => {
  const b = await boot({ sendRefused: true }); t.after(b.close); const m = { do: 'giao', chatId: id(2), viec: 'thử', requestId: 'giao-7' };
  assert.equal((await b.act(m)).ok, false); assert.equal((await b.bot()).nho, undefined); b.s.sendRefused = false; b.s.sendError = { data: {} }; b.save();
  assert.match((await b.act(m)).error, /Không rõ tin đã tới chưa/); b.s.sendError = null; b.save(); const n = b.sends().length; assert.equal((await b.act(m)).ok, false); assert.equal(b.sends().length, n);
  for (const x of [{ viec: ' ' }, { viec: 'a'.repeat(7001) }, { chatId: id(9) }, { chatId: 5 }]) assert.equal((await b.act({ ...m, requestId: 'giao-8', ...x })).ok, false); assert.equal(b.sends().length, n);
});
test('cất việc con: chỉ ẩn, không gọi Orca; đang chạy thì không cho; chạy lại thì tự hiện; tắt mở vẫn nhớ', async t => {
  let k; const b = await boot({}, { setup: (s, kid) => { k = [kid(2, 'xong', 'completed'), kid(2, 'lỗi', 'failed'), kid(2, 'dừng', 'cancelled'), kid(2, 'chạy', 'working'), kid(3, 'đứng', 'working', { idle: true })]; } }); t.after(b.close); await b.known();
  const n = b.calls().length; for (const x of k.slice(0, 3)) assert.equal((await b.act({ do: 'cat', ids: [x.id] })).ok, true); for (const x of k.slice(3)) assert.match((await b.act({ do: 'cat', ids: [x.id] })).error, /đang chạy/);
  assert.equal(b.calls().slice(n).some(a => /close|open|stop|send/.test(a.join(' '))), false);
  const hid = async x => (await x.bot()).kids.filter(k => k.cat).map(k => k.title).sort().join(); assert.equal(await hid(b), 'dừng,lỗi,xong'); await b.act({ do: 'mo', ids: [k[1].id] }); assert.equal(await hid(b), 'dừng,xong');
  await b.close(); const c = await boot({}, { s: b.s, box: b.box, file: b.file }); t.after(c.close); await c.known(); assert.equal(await hid(c), 'dừng,xong');
  c.s.workOf.B[0].state = 'working'; c.s.agents.push({ ...agent(101, 'working'), workspace: 'x' }); c.save(); assert.ok(await till(async () => await hid(c) === 'dừng', 15000)); c.s.workOf.B[0].state = 'completed'; c.s.agents.pop(); c.save(); assert.ok(await till(async () => (await c.bot()).kids.find(x => x.title === 'xong').state === 'done', 15000)); assert.equal(await hid(c), 'dừng', 'đã hiện lại thì không tự cất nữa');
});
test('cất hết: chỉ việc đã xong, đúng bot, không đụng lỗi và chat mẹ; hoàn tác trả lại đủ', async t => {
  let k; const b = await boot({}, { setup: (s, kid) => { k = [...Array(22)].map((_, i) => kid(2, 'xong ' + i, 'completed')).concat(kid(2, 'lỗi', 'failed'), kid(2, 'chạy', 'working')); } }); t.after(b.close); await b.known();
  const r = await b.act({ do: 'cat', het: true, ids: [...k.map(x => x.id), id(3)] }); assert.equal(r.ids.length, 22); assert.ok((await b.bot()).kids.every(x => !!x.cat === x.title.startsWith('xong'))); assert.equal(b.cmd('bot chats close').length, 0);
  assert.equal((await b.act({ do: 'cat', het: true, botId: 'b2', ids: k.map(x => x.id) })).ok, false); await b.act({ do: 'mo', ids: r.ids }); assert.ok((await b.bot()).kids.every(x => !x.cat));
});
test('cất chat: đúng lệnh, hiện trong nhóm đã cất, mở lại đúng lệnh không giành màn hình; hai máy bấm một lệnh', async t => {
  const b = await boot({ closeDelay: 200 }); t.after(b.close); assert.deepEqual((await b.bot()).chats.map(c => !!c.cat), [false, true, true]);
  const rs = await Promise.all([b.act({ do: 'cat', ids: [id(3)] }), b.act({ do: 'cat', ids: [id(3)] })]); assert.ok(rs.every(r => r.ok), JSON.stringify(rs)); assert.deepEqual(b.cmd('bot chats close'), [['bot', 'chats', 'close', id(3), '--bot=B', '--json']]);
  let s = await b.bot(); assert.deepEqual([s.chats.map(c => c.title), s.closed.map(c => c.title)], [['Home', 'Trang bánh'], ['Ghi đơn']]); assert.ok((await b.act({ do: 'cat', ids: [id(3)] })).ok); assert.equal(b.cmd('bot chats close').length, 1);
  await b.close(); const c = await boot({}, { s: b.s, box: b.box, file: b.file }); t.after(c.close); assert.deepEqual((await c.bot()).closed.map(x => x.title), ['Ghi đơn'], 'tắt mở vẫn nhớ');
  assert.ok((await c.act({ do: 'mo', ids: [id(3)] })).ok); assert.deepEqual(c.cmd('bot chats open'), [['bot', 'chats', 'open', id(3), '--bot=B', '--json']]); s = await c.bot(); assert.deepEqual([s.chats.length, s.closed.length], [3, 0]); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(c.box, 'viec-con-cat.json'), 'utf8')).dong, {});
});
test('biết trước là không cất được: không cho nút, không gọi lệnh; Orca từ chối: câu tiếng Việt, danh sách giữ nguyên', async t => {
  const item = { number: 1, title: 'x', status: 'in_progress', updatedAt: Date.now(), version: 1, chat: { id: id(3) }, links: [] };
  const b = await boot({ itemsOf: { B: [item] }, agents: [agent(4, 'working')], closeRefuse: { [id(5)]: 'Someone is looking at it.' } }, { setup: (s, kid) => { s.chatsOf.B.push(chat(4, 'đang làm'), chat(5, 'cất được')); kid(2, 'chạy', 'working'); } }); t.after(b.close); await b.known();
  assert.deepEqual((await b.bot()).chats.filter(c => c.cat).map(c => c.title), ['cất được']); for (const n of [1, 2, 3, 4]) assert.equal((await b.act({ do: 'cat', ids: [id(n)] })).ok, false); assert.equal(b.cmd('bot chats close').length, 0);
  const r = await b.act({ do: 'cat', ids: [id(5)] }); assert.deepEqual([r.ok, r.error], [false, 'Chat này đang mở trên màn hình Orca. Chuyển Orca sang chat khác rồi cất lại.']); assert.equal((await b.bot()).chats.length, 5); assert.equal((await b.bot()).closed.length, 0);
  b.s.closeRefuse = {}; b.s.closeStatus = { [id(5)]: 'tab-closed' }; b.save(); assert.match((await b.act({ do: 'cat', ids: [id(5)] })).error, /vẫn nằm trong danh sách/); b.s.closeError = { code: 'boom', message: 'hỏng' }; b.save(); assert.match((await b.act({ do: 'cat', ids: [id(5)] })).error, /Chưa rõ Orca đã cất chưa/);
});
test('mọi lý do của Orca đều có câu riêng, không lọt tiếng Anh', () => {
  const all = ['It is working, has a message waiting, or waits for an answer.', 'Orca cannot tell yet whether it is working. Try again.', 'It changed while it was being closed. Try again.', 'It is a Home Chat.', 'It is a worker.', 'It belongs to a group chat.', "It is a teammate's chat.", 'A teammate has it open.', 'An automation runs in it.', 'It has running workers, unread mail or an unanswered request.', 'Someone is looking at it.', 'It has open items.', 'Orca could not read its items. Try again.', 'It has work to continue after a restart.', 'Its tab is pinned. Unpin it in Orca first.', 'It is the chat you are asking from.', 'B has no such chat here.'];
  const other = inWords('something new'); for (const x of all) { assert.notEqual(inWords(x), other, x); assert.doesNotMatch(inWords(x), /\b(It|the|is|has)\b/); }
});
test('DRY_RUN không cất, không mở, không gửi; thiếu Origin bị chặn; sổ hỏng thì báo, không ghi đè', async t => {
  const b = await boot({}, { dryRun: true }); t.after(b.close); await b.bot(); for (const m of [{ do: 'giao', chatId: id(2), viec: 'x', requestId: 'giao-9' }, { do: 'cat', ids: [id(3)] }]) assert.equal((await b.act(m)).ok, false);
  assert.equal(b.calls().some(a => /close|open|send/.test(a.join(' '))), false); assert.equal((await b.post({ do: 'cat', botId: 'b1', ids: [id(3)] }, {})).status, 403); assert.equal((await b.act({ do: 'la' })).ok, false); assert.equal((await b.act({ do: 'cat', ids: 'x' })).ok, false);
  const box = fs.mkdtempSync(path.join(root, 'hong-')), f = path.join(box, 'viec-con-cat.json'); fs.writeFileSync(f, '{hỏng'); let k; const c = await boot({}, { box, setup: (s, kid) => { k = kid(2, 'xong', 'completed'); } }); t.after(c.close); await c.known(); assert.match((await c.act({ do: 'cat', ids: [k.id] })).error, /bị hỏng/); assert.equal(fs.readFileSync(f, 'utf8'), '{hỏng');
});
