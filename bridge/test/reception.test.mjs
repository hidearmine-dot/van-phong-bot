// Nhận hàng, sổ gu, nhu cầu nhân viên: luật thuần và API. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIFE, boxOf, goodsOf, kindOf, linesOf, readTurns } from '../lib/goods.mjs';
import { LOCKED, needsOf, redosOf } from '../lib/needs.mjs';
import { createTasteBook, hideMoney } from '../lib/taste-book.mjs';
import { createSessionLogs } from '../lib/session-log.mjs';
import { PROJECTS } from '../fake/tiem-mau.mjs';
import { startServer } from '../server.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-hang-hoa-')), H = 3600e3, D = 24 * H, now = Date.now();
const page = (name = 'Màu mới') => ({ id: 'p1', kind: 'page', name }), image = { id: 'i1', kind: 'image', name: 'a.png' };
const bot = (text, at, refs = []) => ({ k: 'bot', text, at, refs }), me = (text, at) => ({ k: 'me', text, at });
const chat = (id, o = {}) => ({ id, title: 'Chat ' + id, lastActivityAt: now - H, ...o }), done = (number, title, ago, o = {}) => ({ number, title, status: 'done', updatedAt: now - ago, closedAt: now - ago, chat: { id: 'c1' }, links: [], closeNote: 'Xong rồi', ...o });
const goods = (o = {}, more = {}) => goodsOf({ bots: [{ id: 'b1', name: 'B', items: [], done: [], chats: [chat('c1'), chat('c2')], ...o }], facts: new Map(Object.entries(more.says ?? {}).map(([k, v]) => [k, readTurns(v)])), projects: PROJECTS, now, ...more });

test('hàng từ việc: chuyển Xong trong 72 giờ; quá 72 giờ, chưa Xong, sếp đã nhắn lại, đang giữ tin thì thôi', () => {
  assert.deepEqual(goods({ done: [done(1, 'feat: Bếp: cột mới', H)] }).map(g => [g.ten, g.duAn, g.gui, g.chatId, g.dong]), [['Bếp: cột mới', 'bep', false, 'c1', ['Xong rồi']]]);
  assert.equal(goods({ done: [done(1, 'x', LIFE - 1000)] }).length, 1); assert.equal(goods({ done: [done(1, 'x', LIFE)] }).length, 0); assert.equal(goods({ done: [done(1, 'x', H, { status: 'in_progress' })] }).length, 0);
  assert.equal(goods({ done: [done(1, 'x', 2 * H)] }, { says: { c1: [me('ok', now - H)] } }).length, 0, 'nhắn sau lúc giao là đã nhận'); assert.equal(goods({ done: [done(1, 'x', 2 * H)] }, { says: { c1: [me('làm đi', now - 3 * H)] } }).length, 1);
  assert.equal(goods({ done: [done(1, 'x', 2 * H)] }, { held: [{ chatId: 'c1', at: now - H }] }).length, 0); assert.equal(goods({ done: [done(1, 'x', H, { chat: { id: 'dong' } })] })[0].chatId, null, 'chat đã đóng: không có chỗ gửi');
});
test('hàng từ câu trả lời: phải có hình và sếp chưa nhắn gì sau đó; chat đang chạy hoặc đang hỏi thì chưa', () => {
  const says = v => ({ says: { c2: v } }), v = [me('vẽ đi', now - 3 * H), bot('Bản màu xanh', now - 2 * H, [page()]), bot('Đã dọn xong.', now - H)];
  assert.deepEqual(goods({}, says(v)).map(g => [g.ten, g.loai, g.gui, g.chatId]), [['Màu mới', 'giao diện', true, 'c2']]);
  assert.equal(goods({}, says([...v, me('được rồi', now - 1000)])).length, 0); assert.equal(goods({}, says([me('x', now - H), bot('không hình', now - H)])).length, 0); assert.equal(goods({}, says([bot('mất hình', now - H, [{ ...page(), missing: true }])])).length, 0);
  assert.equal(goods({}, says([bot('cũ', now - LIFE, [image])])).length, 0); assert.equal(goods({ chats: [chat('c2', { running: true })] }, says(v)).length, 0); assert.equal(goods({}, { ...says(v), asking: new Set(['c2']) }).length, 0);
  assert.equal(goods({}, says([bot('không rõ giờ sếp nhắn', null, [image])])).length, 1, 'không có giờ thì theo thứ tự trong chat');
});
test('một lần giao là một món: việc Xong kèm hình của chính nó; hình của lần khác không dính vào', () => {
  const says = { c1: [me('vẽ', now - 5 * H), bot('hình cũ', now - 4 * H, [image]), bot('hình mới', now - H - 5000, [page('Bộ nút')])] };
  const g = goods({ done: [done(1, 'Bộ nút mới', H)] }, { says }); assert.equal(g.length, 1); assert.deepEqual([g[0].tu, g[0].hinh[0].name], ['viec', 'Bộ nút']);
  assert.equal(goods({ done: [done(1, 'Việc khác', 3 * H)] }, { says: { c1: [bot('hình', now - 5 * H, [image])] } }).find(g => g.tu === 'viec').hinh.length, 0);
});
test('thùng: tối đa 5, mỗi chat một món trước, có hình trước, mới trước; để sau thì không đếm, đã nhận thì mất hẳn', () => {
  const g = (key, chatId, h, pic) => ({ key, chatId, at: now - h * H, hinh: pic ? [image] : [] }), all = [g('a1', 'a', 1), g('a2', 'a', 2, true), g('b1', 'b', 9, true), g('c1', 'c', 3), g('d1', 'd', 4), g('e1', 'e', 5), g('f1', 'f', 6)];
  const b = boxOf(all); assert.deepEqual([b.mon.map(x => x.key), b.con], [['b1', 'a1', 'c1', 'd1', 'e1'], 2]);
  const c = boxOf(all, { b1: { y: 'sau' }, a1: { y: 'dung' } }); assert.ok(!c.mon.some(x => ['a1', 'b1'].includes(x.key))); assert.deepEqual([c.sau.map(x => x.key), c.con], [['b1'], 0]);
});
test('chữ của món: hai dòng đầu, bỏ bảng và dấu trang trí; loại món', () => {
  assert.deepEqual(linesOf('## Xong\n\n| a | b |\n|---|---|\n- **Nút** mới ở [đây](x.md)\n::orca-visual{file="a.html"}\nba'), ['Xong', 'Nút mới ở đây']);
  assert.deepEqual([kindOf('Viết lại blog', [page()]), kindOf('Báo cáo tuần', [page()]), kindOf('Trang chủ', [image]), kindOf('Dọn máy')], ['bài viết', 'dữ liệu', 'giao diện', 'khác']);
});

const nv = (o = {}) => ({ id: 'b1', items: [], done: [], work: [], chats: [], all: [chat('cu', { lastActivityAt: now - 9 * D })], ...o }), need = (b, o = {}) => needsOf({ bots: [nv(b)], planned: new Set(), now, ...o }), kinds = l => l.map(n => n.loai);
const cam = (luc, o = {}) => ({ id: String(luc), luc, duoc: false, goc: 'viec:b1:1', botId: 'b1', chatId: 'c1', mon: 'Bộ nút', cau: 'Rối mắt', ...o });
test('đói: có dấu hiệu xin phép hay thiếu quyền mới báo', () => {
  assert.deepEqual(kinds(need({}, { stuck: [{ botId: 'b1', chatId: 'c1', vi: 'quyen', at: now }] })), ['doi']); assert.deepEqual(kinds(need({ chats: [chat('c1')] })), []);
  for (const t of ['Error: Not logged in', 'HTTP 403', 'Tài khoản chưa đăng nhập', 'Bot thiếu quyền đọc kho', 'token has expired']) assert.ok(LOCKED.test(t), t);
  for (const t of ['The worker\'s chat was closed in Orca', 'Sai chính tả ở trang đăng nhập', 'mất 4030 ms', 'build failed']) assert.ok(!LOCKED.test(t), t);
});
test('gãi đầu: cùng một việc bị làm lại từ 2 lần, tính lại từ đầu khi được khen hoặc sếp đã nói rõ', () => {
  const b = { chats: [chat('c1')] }; assert.deepEqual(kinds(need(b, { gu: [cam(now - 2 * H)] })), []); assert.deepEqual(need(b, { gu: [cam(now - 2 * H), cam(now - H)] }).map(n => [n.loai, n.n, n.mon]), [['gai', 2, 'Bộ nút']]);
  assert.deepEqual(kinds(need(b, { gu: [cam(now - 2 * H), cam(now - H, { goc: 'viec:b1:2' })] })), [], 'hai việc khác nhau'); assert.equal(redosOf([cam(1), cam(2), cam(3, { duoc: true }), cam(4)], 'viec:b1:1').length, 1);
  assert.deepEqual(kinds(need(b, { gu: [cam(now - 2 * H), cam(now - H)], eased: { 'gai|viec:b1:1': now } })), []);
});
test('mệt: từ 6 lần tóm tắt lại, chat còn dùng; đã mở chat mới thì thôi báo 3 ngày', () => {
  const b = { chats: [chat('c1')] }, t = (n, o) => ({ tired: [{ botId: 'b1', chatId: 'c1', title: 'x', n, at: now - H, ...o }] });
  assert.deepEqual(kinds(need(b, t(6))), ['met']); assert.deepEqual(kinds(need(b, t(5))), []); assert.deepEqual(kinds(need(b, t(9, { at: now - 4 * D }))), []); assert.deepEqual(kinds(need(b, { ...t(9), eased: { 'met|c1': now - D } })), []);
});
test('rảnh: đủ 7 ngày không việc không lượt; có lịch, đang tạm nghỉ, đọc thiếu hay chưa hỏi được lịch thì không nói', () => {
  assert.deepEqual(need({}).map(n => [n.loai, n.ngay]), [['ranh', 9]]); assert.deepEqual(kinds(need({ all: [chat('cu', { lastActivityAt: now - 6 * D })] })), []); assert.deepEqual(kinds(need({ items: [{ number: 1, status: 'waiting' }] })), []);
  assert.deepEqual(kinds(need({}, { planned: new Set(['b1']) })), []); assert.deepEqual(kinds(need({}, { planned: null })), []); assert.deepEqual(kinds(need({ paused: true })), []); assert.deepEqual(kinds(need({ work: null })), []); assert.deepEqual(kinds(need({ all: [] })), []);
});
test('mỗi bot một nhu cầu, cả văn phòng ba; tắt từng loại; Kệ thì im 7 ngày', () => {
  const bots = [1, 2, 3, 4, 5].map(i => nv({ id: 'b' + i })), stuck = [{ botId: 'b5', chatId: 'c', vi: 'cho', at: now }], tired = [{ botId: 'b5', chatId: 'c', n: 9, at: now }], run = o => needsOf({ bots, stuck, tired, planned: new Set(), now, ...o }).map(n => n.botId + n.loai);
  assert.equal(run().length, 3); assert.equal(run()[0], 'b5doi'); assert.equal(run().filter(x => x.startsWith('b5')).length, 1); assert.equal(run({ off: ['doi'] })[0], 'b5met'); assert.deepEqual(run({ off: ['doi', 'met', 'ranh'] }), []);
  assert.equal(run({ hush: { 'b5|doi': now + D } })[0], 'b5met'); assert.equal(run({ hush: { 'b5|doi': now - 1 } })[0], 'b5doi');
});

test('số tiền và số lãi bị che, lời khác giữ nguyên', () => {
  assert.equal(hideMoney('Lãi tuần 52 là 12.345 USD, tăng 8%.'), 'Lãi tuần … là …, tăng ….'); assert.equal(hideMoney('Giá $19.99 hay 450k đều cao'), 'Giá … hay … đều cao'); assert.equal(hideMoney('Con số 98.765 đó sai', [98765]), 'Con số … đó sai');
  for (const s of ['Làm lại 2 nút, chữ 16 px, PR 67', 'Rối mắt, 3 cột là đủ']) assert.equal(hideMoney(s), s);
});
test('sổ gu: lần đầu tạo hai tệp, md mỗi dự án 20 dòng mới nhất đúng lời sếp, việc riêng không vào md', () => {
  const dir = fs.mkdtempSync(path.join(root, 'so-')), b = createTasteBook({ dir, nameOf: id => ({ bep: 'Bếp' })[id] }); assert.deepEqual(fs.readdirSync(dir).sort(), ['so-gu.json', 'so-gu.md']);
  const good = { ten: 'Bảng', duAn: 'bep', loai: 'khác', goc: 'g', botId: 'b' }; for (let i = 1; i <= 23; i++) assert.ok(b.change(raw => b.note(raw, { good, duoc: false, cau: 'câu số ' + i, luc: now + i })).ok);
  b.change(raw => b.note(raw, { good: { ...good, ten: 'chuyện riêng' }, rieng: true, duoc: true, cau: 'Dùng được' })); const md = fs.readFileSync(b.page, 'utf8');
  assert.equal(md.match(/^- /gm).length, 20); assert.match(md, /## Bếp[^]*"câu số 23"/); assert.doesNotMatch(md, /"câu số 3"|chuyện riêng/); assert.equal(b.read().gu.length, 24);
});
test('sổ hỏng: báo, không ghi đè', () => {
  const dir = fs.mkdtempSync(path.join(root, 'so-')); fs.writeFileSync(path.join(dir, 'so-gu.json'), '{"gu": [hỏng'); const b = createTasteBook({ dir }); assert.match(b.read().error, /hỏng/); assert.equal(b.change(() => {}).ok, false); assert.equal(fs.readFileSync(path.join(dir, 'so-gu.json'), 'utf8'), '{"gu": [hỏng');
});
test('sổ gu: bot đang đọc tệp đúng lúc ghi thì vẫn ghi được', async t => {
  const dir = fs.mkdtempSync(path.join(root, 'so-')), b = createTasteBook({ dir }), reader = spawn(process.execPath, ['-e', 'const fs=require("fs"),nap=n=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,n);console.log(1);for(;;){let h;try{h=fs.openSync(process.argv[1])}catch{}nap(30);if(h!==undefined)fs.closeSync(h);nap(30)}', path.join(dir, 'so-gu.json')]); t.after(() => reader.kill());
  await new Promise(r => reader.stdout.once('data', r)); let lost = 0; for (let i = 0; i < 20; i++) { if (!b.change(raw => { raw.tat = ['lan-' + i]; }).ok) lost++; await new Promise(r => setTimeout(r, 7)); }
  assert.equal(lost, 0); assert.deepEqual(b.read().tat, ['lan-19']);
});

/* ---- qua API, Orca giả ---- */
const file = path.join(root, 's.json'), log = path.join(root, 'log'), sleep = ms => new Promise(r => setTimeout(r, ms));
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
const scratch = path.join(root, 'scratch'), visuals = path.join(scratch, crypto.createHash('sha256').update('c2').digest('hex').slice(0, 32)); fs.mkdirSync(visuals, { recursive: true }); fs.writeFileSync(path.join(visuals, 'm.html'), '<p>x</p>');
async function boot(extra = {}, box = fs.mkdtempSync(path.join(root, 'kho-')), config = null) {
  if (config) fs.writeFileSync(path.join(box, 'van-phong.json'), typeof config === 'string' ? config : JSON.stringify(config));
  const c = (id, title, ago, o) => ({ id, title, lastActivityAt: now - ago, lastTurn: { state: 'settled', at: now - ago, outcome: 'success' }, ...o });
  const s = { bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [c('c1', 'Home', H, { home: true }), c('c2', 'Trang chủ', H)], items: [], work: [], agents: [], unique: true, wait: { status: 'done', outcome: 'success' }, doneOf: { B: [done(7, 'Dọn kho', 2 * H)] },
    transcripts: { c2: { entries: [{ kind: 'message', role: 'user', text: 'vẽ đi' }, { kind: 'message', role: 'assistant', text: 'Đây ạ\n\n::orca-visual{file="m.html" title="Trang chủ mới"}' }] } }, ...extra };
  fs.writeFileSync(file, JSON.stringify(s)); fs.writeFileSync(log, '');
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, newsOf: async () => ({ ok: true, prs: [], commits: [], last: null }), seenFiles: { scratchRoot: scratch }, sessionLogs: { roots: [] } });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token }, get = async (q = '') => (await fetch(u + '/api/nhan-hang' + q, { headers })).json(), post = async (p, b, h = { origin: u }) => (await fetch(u + p, { method: 'POST', headers: { ...headers, ...h, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
  let r; for (let i = 0; i < 100; i++) { r = await get(); if (!r.dangDoc) break; await sleep(60); }
  return { srv, box, get, post, act: b => post('/api/nhan-hang', b), first: r, book: () => JSON.parse(fs.readFileSync(path.join(box, 'so-gu.json'), 'utf8')), sends: () => fs.readFileSync(log, 'utf8').split('\n').filter(l => l.includes('"agent","send"')).length, close: () => new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }) };
}
test('API: thấy cả hai loại hàng, nhận rồi thì mất, bấm trùng chỉ một dòng, để sau thì còn xem lại, cầu nối không tự gửi tin', async t => {
  const b = await boot(); t.after(b.close); assert.deepEqual(b.first.mon.map(g => [g.ten, g.gui]), [['Trang chủ mới', true], ['Dọn kho', false]]); assert.equal(b.first.duong, null);
  const [web, kho] = b.first.mon, rs = await Promise.all([b.act({ do: 'nhan', key: web.key, y: 'roi' }), b.act({ do: 'nhan', key: web.key, y: 'sai' })]); assert.ok(rs.every(r => r.ok)); assert.deepEqual(b.book().gu.map(g => [g.mon, g.cau, g.duoc]), [['Trang chủ mới', 'Rối mắt', false]]);
  const r = await b.act({ do: 'nhan', key: kho.key, y: 'sau' }); assert.deepEqual([r.mon.length, r.sau.length, r.daNhan], [0, 1, [web.key]]); assert.match(r.duong, /so-gu\.md$/); await b.act({ do: 'nhan', key: kho.key, y: 'dung' }); assert.equal((await b.get()).sau.length, 0);
  assert.equal((await b.act({ do: 'nhan', key: 'viec:b1:99:x', y: 'dung' })).ok, false); assert.equal((await b.act({ do: 'nhan', key: web.key, y: 'constructor' })).ok, false); assert.equal((await b.post('/api/nhan-hang', { do: 'cat' }, {})).ok, false, 'thiếu Origin'); assert.equal(b.sends(), 0);
  const { gu } = await b.get('?gu=1'); assert.equal(gu.length, 2); assert.ok((await b.act({ do: 'xoa', id: gu[0].id })).ok); assert.equal(b.book().gu.length, 1); assert.deepEqual(fs.readdirSync(b.box).filter(f => /gu/.test(f)).sort(), ['so-gu.json', 'so-gu.md']);
});
test('cấu hình: dự án khai trong van-phong.json có tên trong sổ gu; bot riêng thì lời dặn không vào so-gu.md; tệp cấu hình hỏng thì coi là riêng', async t => {
  const duAn = [{ id: 'kho', ten: 'Kho bột', tuKhoa: ['dọn kho'] }], md = b => fs.readFileSync(path.join(b.box, 'so-gu.md'), 'utf8'), take = async b => { const g = b.first.mon.find(g => g.ten === 'Dọn kho'); assert.ok((await b.act({ do: 'nhan', key: g.key, y: 'dung' })).ok); return g; };
  const a = await boot({}, undefined, { duAn }); t.after(a.close); assert.equal((await take(a)).duAn, 'Kho bột'); assert.match(md(a), /## Kho bột[^]*Dọn kho/);
  const b = await boot({}, undefined, { duAn, bot: { B: { rieng: true } } }); t.after(b.close); await take(b); assert.doesNotMatch(md(b), /Dọn kho/); assert.equal(b.book().gu[0].rieng, true); assert.equal((await b.get()).duong, null);
  const c = await boot({}, undefined, '{ hỏng'); t.after(c.close); await take(c); assert.doesNotMatch(md(c), /Dọn kho/);
});
test('API: hai máy cùng gửi một món chỉ ra một tin; mở lại game vẫn nhớ món đã nhận', async t => {
  const b = await boot(), [g] = b.first.mon, m = { botId: 'b1', chatId: g.chatId, text: 'Làm lại', requestId: g.ma }; const rs = await Promise.all([b.post('/api/send', m), b.post('/api/send', m)]); assert.ok(rs.every(r => r.ok)); await sleep(50); assert.ok((await b.post('/api/send', m)).duplicate); assert.equal(b.sends(), 1);
  assert.equal((await b.post('/api/send', { ...m, text: 'chữ khác' })).ok, false, 'món đã gửi rồi thì tin khác cho cùng món bị chặn'); await b.act({ do: 'nhan', key: g.key, y: 'roi' }); await b.close();
  const c = await boot({}, b.box); t.after(c.close); assert.ok(!c.first.mon.some(x => x.key === g.key));
});
test('API: rảnh, tắt loại, Kệ, có lịch chạy; sổ hỏng thì vẫn xem được hàng nhưng không ghi', async t => {
  const old = { chats: [{ id: 'c1', title: 'Home', home: true, lastActivityAt: now - 9 * D }], doneOf: {}, transcripts: {} }, b = await boot(old); assert.deepEqual(b.first.nhu.map(n => n.loai), ['ranh']);
  assert.deepEqual((await b.act({ do: 'tat', loai: 'ranh', tat: true })).nhu, []); assert.equal((await b.act({ do: 'tat', loai: 'ranh', tat: false })).nhu.length, 1); assert.deepEqual((await b.act({ do: 'ke', loai: 'ranh', botId: 'b1' })).nhu, []); await b.close();
  const c = await boot({ ...old, automations: [{ enabled: true, bot: { botId: 'b1' } }] }); assert.deepEqual(c.first.nhu, []); await c.close(); const e = await boot({ ...old, automations: 'hong' }); assert.deepEqual(e.first.nhu, []); await e.close();
  const box = fs.mkdtempSync(path.join(root, 'kho-')); fs.writeFileSync(path.join(box, 'so-gu.json'), 'hỏng'); const d = await boot({}, box); t.after(d.close); assert.equal(d.first.mon.length, 2); assert.match(d.first.loi, /hỏng/); assert.equal((await d.act({ do: 'nhan', key: d.first.mon[0].key, y: 'dung' })).ok, false); assert.equal(fs.readFileSync(path.join(box, 'so-gu.json'), 'utf8'), 'hỏng');
});
test('đếm lần tóm tắt lại: chỉ tính dòng thật, đọc tiếp phần mới thêm', async () => {
  const home = path.join(root, 'nha'), dir = path.join(root, 'phien', home.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, '11111111-2222-3333-4444-555555555555.jsonl'), line = o => JSON.stringify(o) + '\n', gon = line({ type: 'system', subtype: 'compact_boundary' }), said = 'Câu trả lời đủ dài để nhận ra đúng phiên này';
  fs.writeFileSync(f, gon + line({ type: 'user', timestamp: new Date().toISOString(), message: { content: 'nhắc tới ' + gon } }) + gon + line({ type: 'assistant', timestamp: new Date().toISOString(), message: { content: [{ type: 'text', text: said }] } }));
  const logs = createSessionLogs({ roots: [path.join(root, 'phien')] }); assert.equal(await logs.compacts('x'), null); await logs.enrich({ chatId: 'x', home, entries: [{ kind: 'message', role: 'user', text: 'nhắc tới' }, { kind: 'message', role: 'assistant', text: said }] });
  assert.equal(await logs.compacts('x'), 2); fs.appendFileSync(f, gon.trimEnd()); assert.equal(await logs.compacts('x'), 2, 'dòng viết dở chưa tính'); fs.appendFileSync(f, '\n'); assert.equal(await logs.compacts('x'), 3); assert.equal(await logs.compacts('x'), 3);
});
