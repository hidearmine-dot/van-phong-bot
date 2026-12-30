// Hàng giữ: giữ khi bot bận, gửi luôn, gửi hết, sửa, bỏ, tự gửi lần lượt, tắt êm, tắt đột ngột, bấm trùng. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-hang-')), file = path.join(root, 's.json'), log = path.join(root, 'log');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
const now = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
const agent = (id, state, main = state) => ({ orcaSessionId: id, kind: 'chat', state, mainAgentState: main, workspace: 'B', updatedAt: now });
const reqOf = text => 'req-' + Buffer.from('--text=' + text).toString('hex').slice(14, 74);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function boot(extra = {}, opts = {}) {
  const s = { bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [{ id: 'c1', title: 'Home', home: true, lastActivityAt: now, lastTurn: { state: 'settled', outcome: 'success' } }, { id: 'c2', title: 'Hai', lastActivityAt: now, lastTurn: { state: 'settled', outcome: 'success' } }],
    items: [], work: [], agents: [agent('c1', 'working')], transcripts: {}, unique: true, wait: { status: 'timed_out', stage: 'running' }, waitOf: {}, ...extra };
  const save = () => { fs.writeFileSync(file + '.t', JSON.stringify(s)); for (let i = 0; ; i++) try { fs.renameSync(file + '.t', file); return; } catch (e) { if (i > 200) throw e; } };
  save(); if (!opts.keepLog) fs.writeFileSync(log, '');
  const box = opts.box ?? fs.mkdtempSync(path.join(root, 'kho-'));
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, heldEvery: 150, heldBlind: 600, ...opts });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token };
  const post = async (p, body) => (await fetch(u + p, { method: 'POST', headers: { ...headers, origin: u, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const hang = async () => (await (await fetch(u + '/api/state', { headers })).json()).hang;
  const send = (text, more = {}) => post('/api/send', { botId: 'b1', chatId: 'c1', text, requestId: 'ma-' + Buffer.from(text).toString('hex').slice(0, 60), ...more });
  const upload = async () => (await (await fetch(`${u}/api/upload?chatId=c1&name=a.png`, { method: 'POST', headers: { ...headers, origin: u, 'content-type': 'application/octet-stream' }, body: PNG })).json()).id;
  return { s, save, box, srv, send, hang, upload, act: b => post('/api/hang', b), disk: () => JSON.parse(fs.readFileSync(path.join(box, 'hang-giu.json'), 'utf8')), close: () => srv.server.listening && new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }) };
}
const sends = () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).args).filter(a => a[0] === 'agent' && a[1] === 'send').map(a => ({ to: a[2].slice(16), text: a[3].slice(7), now: a.includes('--now') }));
const texts = () => sends().map(x => x.text);
const till = async f => { for (let i = 0; i < 120; i++) { if (await f()) return true; await sleep(50); } return false; };

test('bot bận thì giữ, ghi đĩa trước khi báo, máy nào cũng thấy; chat rảnh thì gửi ngay', async t => {
  const b = await boot(); t.after(b.close);
  const r = await b.send('một'); assert.deepEqual([r.ok, r.held, r.hang.giu.length], [true, true, 1]); assert.equal(b.disk().giu[0].text, 'một');
  await Promise.all([b.send('một'), b.send('một')]); assert.equal((await b.hang()).giu.length, 1, 'gửi lại cùng mã không thành hai tin');
  assert.equal((await b.send('chat kia', { chatId: 'c2' })).held, undefined); await sleep(500); assert.deepEqual(sends(), [{ to: 'c2', text: 'chat kia', now: false }]);
  b.s.agents = [agent('c1', 'working', 'done')]; b.save(); assert.ok(await till(() => sends().length === 2), 'chỉ còn việc nền thì chat nhận tin được');
});
test('gửi luôn: đúng một tin có --now dù bấm hai lần từ hai máy; nói ngay không đi qua hàng', async t => {
  const b = await boot({ sendDelay: 300 }); t.after(b.close); await b.send('một'); await b.send('hai'); const [m] = (await b.hang()).giu;
  const rs = await Promise.all([b.act({ do: 'gui', id: m.id }), b.act({ do: 'gui', id: m.id })]); assert.ok(rs.every(r => r.ok)); assert.ok((await b.act({ do: 'gui', id: m.id })).ok);
  assert.deepEqual(sends(), [{ to: 'c1', text: 'một', now: true }]); const h = await b.hang(); assert.deepEqual([h.giu.map(x => x.text), h.gui.map(x => [x.text, x.now])], [['hai'], [['một', true]]]);
  assert.equal((await b.send('chen', { now: true })).held, undefined); assert.deepEqual(sends().at(-1), { to: 'c1', text: 'chen', now: true }); assert.equal((await b.hang()).giu.length, 1);
});
test('bấm gửi luôn đúng lúc cầu nối đang tự gửi: vẫn một tin', async t => {
  const b = await boot({ sendDelay: 600 }); t.after(b.close); await b.send('một'); const [m] = (await b.hang()).giu; b.s.agents = [agent('c1', 'done')]; b.save();
  assert.ok(await till(() => sends().length === 1)); const r = await b.act({ do: 'gui', id: m.id }); assert.ok(r.ok); await sleep(500); assert.equal(sends().length, 1); assert.equal((await b.act({ do: 'bo', id: m.id })).ok, false);
});
test('gửi hết luôn: đúng thứ tự, hai tin cùng chữ vẫn là hai tin, bấm hai lần không gửi đôi', async t => {
  const b = await boot(); t.after(b.close); for (const [i, x] of ['một', 'hai', 'tiếp', 'ba'].entries()) await b.send(x, { requestId: 'req-het-' + i });
  await sleep(20); const old = b.srv.held; void old;
  await Promise.all([b.act({ do: 'het', botId: 'b1', chatId: 'c1' }), b.act({ do: 'het', botId: 'b1', chatId: 'c1' })]);
  assert.deepEqual(sends().map(x => [x.text, x.now]), [['một', true], ['hai', true], ['tiếp', true], ['ba', true]]); assert.equal((await b.hang()).giu.length, 0);
});
test('tự gửi lần lượt: xong lượt của tin trước mới gửi tin sau; tin mới đứng cuối hàng', async t => {
  const b = await boot(); t.after(b.close); await b.send('một'); await b.send('hai'); await sleep(500); assert.equal(sends().length, 0);
  b.s.agents = [agent('c1', 'done')]; b.save(); assert.ok(await till(() => sends().length === 1)); assert.equal((await b.send('ba')).held, true, 'giữa hai lượt cũng không chen ngang'); await sleep(1200); assert.deepEqual(texts(), ['một'], 'Orca chưa kịp báo đang làm thì vẫn đợi');
  b.s.agents = [agent('c1', 'working')]; b.save(); await sleep(1500); assert.equal(sends().length, 1); b.s.waitOf[reqOf('một')] = { status: 'done', outcome: 'success' }; b.s.agents = [agent('c1', 'done')]; b.save();
  assert.ok(await till(() => sends().length === 2)); b.s.waitOf[reqOf('hai')] = { status: 'done', outcome: 'success' }; b.save(); assert.ok(await till(() => sends().length === 3)); assert.deepEqual(sends().map(x => [x.text, x.now]), [['một', false], ['hai', false], ['ba', false]]);
});
test('sửa trả đủ chữ và tệp, bấm lại vì rớt mạng vẫn lấy được; bỏ thì xoá tệp; không gì được gửi', async t => {
  const b = await boot(); t.after(b.close); const [x, y] = [await b.upload(), await b.upload()]; await b.send('xem ảnh', { files: [x] }); await b.send('ảnh hai', { files: [y] }); const [m, n] = (await b.hang()).giu; assert.equal(m.files[0].id, x);
  for (let i = 0; i < 2; i++) { const r = await b.act({ do: 'sua', id: m.id, by: 'may-a' }); assert.deepEqual([r.ok, r.message.text, r.message.files[0].id], [true, 'xem ảnh', x]); } assert.equal((await b.act({ do: 'sua', id: m.id, by: 'may-b' })).ok, false);
  assert.ok((await b.act({ do: 'bo', id: n.id })).ok); const book = JSON.parse(fs.readFileSync(path.join(b.box, 'media.json'), 'utf8')); assert.deepEqual(book.map(f => [f.id, f.sent]), [[x, false]]); assert.equal(b.disk().giu.length, 0); assert.equal(sends().length, 0);
  assert.ok((await b.send('xem ảnh kỹ', { files: [x] })).held); await b.act({ do: 'het', botId: 'b1', chatId: 'c1' }); assert.match(texts()[0], new RegExp(x + '\\.png'));
});
test('trả lời câu hỏi và tin cho worker cũng được giữ rồi gửi đúng chỗ', async t => {
  const W = '00000011-1111-4111-8111-111111111111', items = [{ number: 9, title: 'Màu', status: 'needs_you', updatedAt: now, version: 1, chat: { id: 'c1' }, links: [], question: { asked: { at: now }, decisions: [{ question: 'Chọn?', replies: [{ label: 'Đỏ' }] }] } }];
  const b = await boot({ items, agents: [agent('c1', 'working'), agent(W, 'working')], work: [{ dispatchId: 'ctx_1', title: 'Vẽ', agent: 'claude', state: 'working', startedAt: now, source: { title: 'Home' } }], workers: { ctx_1: { chat: W } } }); t.after(b.close);
  await till(async () => (await b.hang()) && fs.readFileSync(log, 'utf8').includes('worker-show')); await sleep(300);
  const a = await b.send('Đỏ', { item: 9 }), k = await b.send('nhớ kiểm lại', { chatId: W }); assert.deepEqual([a.held, k.held, k.hang.giu[0].item], [true, true, 9]); assert.equal(sends().length, 0);
  b.s.agents = [agent('c1', 'done'), agent(W, 'done')]; b.save(); assert.ok(await till(() => sends().length === 2)); assert.deepEqual(sends().map(x => [x.to, x.text]).sort(), [[W, 'nhớ kiểm lại'], ['c1', 'Trả lời việc #9 "Màu": Đỏ']].sort());
});
test('tắt êm: chuyển hết sang hàng của Orca đúng thứ tự, mở lại không gửi thêm và nói rõ đang nằm ở Orca', async t => {
  const b = await boot({ queued: true, sendDelay: 150, wait: { status: 'timed_out', stage: 'queued' } }); for (const x of ['một', 'hai', 'ba']) await b.send(x); assert.equal(await b.srv.drain(), true);
  assert.deepEqual(sends().map(x => [x.text, x.now]), [['một', false], ['hai', false], ['ba', false]]); assert.equal(b.disk().giu.length, 0);
  const c = await boot({ queued: true, wait: { status: 'timed_out', stage: 'queued' } }, { box: b.box, keepLog: true }); t.after(c.close); await sleep(500); const h = await c.hang(); assert.deepEqual([h.giu.length, h.gui.map(x => [x.text, x.queued])], [0, [['một', true], ['hai', true], ['ba', true]]]); assert.equal(sends().length, 3);
});
test('tắt đột ngột: mở lại hiện "chưa gửi", bot rảnh cũng không tự gửi, sếp bấm thì gửi một lần', async t => {
  const b = await boot(); await b.send('một'); await b.send('hai'); await b.close(); assert.equal(b.disk().giu.length, 2);
  const c = await boot({ agents: [agent('c1', 'done')] }, { box: b.box }); t.after(c.close); await sleep(900); const h = await c.hang(); assert.deepEqual(h.giu.map(x => x.state), ['chua', 'chua']); assert.equal(sends().length, 0);
  await c.act({ do: 'gui', id: h.giu[1].id }); assert.deepEqual(sends(), [{ to: 'c1', text: 'hai', now: false }]); assert.equal((await c.hang()).giu.length, 1);
});
test('tắt đột ngột giữa lúc đang gửi: không rõ đã tới chưa thì bấm lại cũng không ra tin thứ hai', async t => {
  const b = await boot(); await b.send('một'); const [m] = b.disk().giu; await b.close();
  fs.writeFileSync(path.join(b.box, 'hang-giu.json'), JSON.stringify({ giu: [{ ...m, state: 'gui', tried: true }], gui: [] })); fs.writeFileSync(path.join(b.box, 'requests.json'), JSON.stringify([[m.id, { key: 'x', at: Date.now(), retry: null }]]));
  const c = await boot({}, { box: b.box }); t.after(c.close); const r = await c.act({ do: 'gui', id: m.id }); assert.equal(r.ok, false); assert.equal(sends().length, 0); assert.equal((await c.hang()).giu[0].state, 'loi', 'chữ vẫn còn');
});
test('Orca báo lỗi: chữ còn nguyên; lỗi mơ hồ thì gửi lại không gửi đôi, từ chối rõ ràng thì gửi lại được', async t => {
  const b = await boot({ sendError: {} }); t.after(b.close); await b.send('một'); const [m] = (await b.hang()).giu; assert.equal((await b.act({ do: 'gui', id: m.id })).ok, false); b.s.sendError = null; b.save(); const r = await b.act({ do: 'gui', id: m.id }); assert.match(r.error, /Không rõ tin đã tới chưa/); assert.equal(sends().length, 1); assert.equal(r.hang.giu[0].text, 'một');
  b.s.sendRefused = true; b.save(); await b.send('hai'); const n = (await b.hang()).giu[1]; assert.match((await b.act({ do: 'gui', id: n.id })).error, /Chưa gửi gì/); b.s.sendRefused = false; b.save(); assert.ok((await b.act({ do: 'gui', id: n.id })).ok); assert.equal(sends().filter(x => x.text === 'hai').length, 2);
});
test('không đọc được trạng thái: gửi như cũ; đang giữ mà mất trạng thái thì chuyển sang Orca', async t => {
  const b = await boot({ agents: [agent('c1', 'la-lam')] }); t.after(b.close); assert.equal((await b.send('một')).held, undefined); assert.equal(sends().length, 1);
  b.s.agents = [agent('c2', 'working')]; b.save(); await sleep(1000); assert.ok((await b.send('hai', { chatId: 'c2' })).held); assert.ok((await b.send('ba', { chatId: 'c2' })).held); b.s.agents = [agent('c2', '?')]; b.save(); assert.ok(await till(() => sends().length === 3)); assert.deepEqual(texts().slice(1), ['hai', 'ba']);
});
test('mất Orca thì hàng nằm yên; tệp hàng hỏng được cất riêng; DRY_RUN không giữ, không ghi', async t => {
  const b = await boot(); t.after(b.close); await b.send('một'); b.s.down = true; b.save(); await sleep(1800); assert.deepEqual([sends().length, b.disk().giu[0].state], [0, 'giu']); b.s.down = false; b.s.agents = [agent('c1', 'done')]; b.save(); assert.ok(await till(() => sends().length === 1));
  const box = fs.mkdtempSync(path.join(root, 'hong-')); fs.writeFileSync(path.join(box, 'hang-giu.json'), '{hỏng'); const c = await boot({}, { box, dryRun: true }); t.after(c.close); assert.ok(fs.readdirSync(box).some(n => /hong-\d+$/.test(n)));
  const r = await c.send('thử'); assert.deepEqual([r.dryRun, r.held], [true, undefined]); assert.equal(fs.existsSync(path.join(box, 'hang-giu.json')), false); assert.equal((await c.act({ do: 'gui', id: 'la' })).ok, false);
});
