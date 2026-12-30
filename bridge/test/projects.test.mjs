// Dự án, họp sáng: gán đúng dự án, số thiếu/cũ/hỏng, gh lỗi, luật 3 dòng, việc số một. node --test (Orca, gh và git giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTICE, collectThings, healthOf, meetingOf, numberOf, projectOf, unclear } from '../lib/projects.mjs';
import { createProjectBook } from '../lib/project-book.mjs';
import { createRepoNews } from '../lib/repo-news.mjs';
import { BOOK, PROJECTS as P } from '../fake/tiem-mau.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-du-an-')), H = 3600e3, D = 24 * H;
const now = new Date(2026, 11, 30, 9).getTime(), byId = id => P.find(p => p.id === id);
const of = (title, more = {}, given) => projectOf({ key: 'viec:b:1', title, ...more }, P, given);
const BOTS = ['do-thi-truong', 'tho-code', 'truong-nhom', 'thu-ky'].map((slug, i) => ({ id: 'b' + i, slug, name: slug.toUpperCase() }));
const num = (...v) => ({ chiSo: 'Lãi', donVi: 'đồng', capNhat: '2026-12-29', diem: v.map((giaTri, i) => ({ tu: `2026-12-0${i + 1}`, den: `2026-12-0${i + 7}`, giaTri })) });
const pr = (number, title, o) => ({ repo: 'tiem-nang/bep-moi', number, title, state: 'MERGED', draft: false, createdAt: now - 9 * D, mergedAt: null, url: 'https://github.com/tiem-nang/bep-moi/pull/' + number, ...o });
const news = (prs, o) => ({ ok: true, prs, commits: [], last: Math.max(0, ...prs.map(p => p.mergedAt ?? 0)) || null, ...o });
const health = (id, o = {}) => healthOf(byId(id), { things: [], news: null, src: null, bots: BOTS, now, ...o });
const item = (n, title, status, o = {}) => ({ number: n, title, status, updatedAt: now - 5 * H, chat: { id: 'c1' }, links: [], ...o });
const things = (items, more = {}, given = {}) => collectThings([{ id: 'b1', items, ...more }], new Map(), P, given, now);

test('Bếp và Tin Bếp không bao giờ lẫn nhau', () => {
  for (const t of ['Bếp: chấm điểm mã', 'Bếp món lạ thêm nguồn', 'Sửa lỗi BẾP MÓN LẠ', 'bep-moi: hàng chờ']) assert.equal(of(t), 'bep', t);
  for (const t of ['Tin Bếp: lọc tin', 'tin-bep bản mới', 'TinBep sửa trang', 'Nhật ký Bếp đổi màu', 'Góc tin: ô tìm', 'Đưa Tin Bếp lên web']) assert.equal(of(t), 'ban-tin', t);
  assert.equal(of('Nối Tin Bếp với Bếp thử món'), null, 'nhắc cả hai: hỏi sếp');
  assert.equal(of('Sửa nút', { repos: ['tiem-nang/tin-bep'] }), 'ban-tin'); assert.equal(of('Sửa nút', { repos: ['tiem-nang/bep-moi'] }), 'bep');
  assert.equal(of('Bếp: sửa nút', { repos: ['tiem-nang/tin-bep'] }), null, 'tên và kho mã nói ngược nhau');
  assert.equal(of('Trọng tâm quý tới: Shop và Bếp'), null); assert.equal(of('Đọc lại hợp đồng'), null, 'không đoán');
  assert.equal(of('Đọc lại hợp đồng', {}, { 'viec:b:1': 'cua-hang' }), 'cua-hang'); assert.equal(of('Bếp x', {}, { 'viec:b:1': 'khong' }), 'khong', 'tay sếp gán thắng');
});
test('việc chưa rõ: gán rồi thì thôi hỏi, việc con theo việc mẹ', () => {
  const mom = item(1, 'Bộ nút mới', 'in_progress', { links: [{ kind: 'dispatch', ref: 'ctx_1' }] }), work = [{ dispatchId: 'ctx_1', title: 'Vẽ nút', state: 'working', startedAt: now - H }];
  assert.deepEqual(unclear(things([mom], { work }), now).map(t => t.key), ['viec:b1:1']);
  const t = things([mom], { work }, { 'viec:b1:1': 'lop-hoc' }); assert.deepEqual(t.map(x => x.project), ['lop-hoc', 'lop-hoc']); assert.equal(unclear(t, now).length, 0);
  assert.equal(unclear(things([], { done: [item(2, 'Việc cũ', 'done', { updatedAt: now - 9 * D })] }), now).length, 0);
});
test('số kết quả: thiếu, một kỳ, tăng giảm, số âm, số cũ, tệp hỏng', () => {
  assert.equal(numberOf(null, null, now).co, false); assert.equal(numberOf({ diem: [{ giaTri: 'x' }] }, null, now).co, false);
  const one = numberOf(num(5), null, now); assert.deepEqual([one.cao, one.motKy, one.huong], [.5, 'một tuần', null]);
  const up = numberOf(num(10, 12, 20), null, now), down = numberOf(num(10, 12, 4), null, now), neg = numberOf(num(10, -3), null, now); assert.ok(up.cao > .5 && up.huong === 'len'); assert.ok(down.cao < .5 && down.huong === 'xuong'); assert.ok(neg.cao >= 0 && neg.huong === 'xuong');
  assert.equal(one.cu, null); assert.equal(numberOf({ ...num(5), capNhat: '2026-12-20' }, null, now).cu, null, 'đúng 10 ngày thì chưa cũ'); assert.equal(numberOf({ ...num(5), capNhat: '2026-12-10' }, null, now).cu.ngay, '10/12'); assert.equal(numberOf({ ...num(5), capNhat: undefined }, null, now).cu.ngay, 'chưa rõ');
  const box = fs.mkdtempSync(path.join(dir, 'k-')), b = createProjectBook({ dir: box }); assert.deepEqual(b.numbers(), { map: {}, error: null });
  fs.writeFileSync(box + '/so-du-an.json', '{hỏng'); assert.match(b.numbers().error, /hỏng/); assert.equal(fs.readFileSync(box + '/so-du-an.json', 'utf8'), '{hỏng');
});
test('Bếp hiện chuỗi 60, 25, 0 và nhắc chọn ý', () => {
  const src = { ...num(0), phu: [{ ten: 'Món mới trong 7 ngày', giaTri: 60 }, { ten: 'Món đang nếm thử', giaTri: 25 }] }, h = health('bep', { src });
  assert.deepEqual(h.so.chuoi.map(c => c.giaTri), [60, 25, 0]); assert.equal(h.buoc.kind, 'so0');
});
test('món mới, lâu chưa làm, vướng, không ai lo', () => {
  const h = health('bep', { news: news([pr(1, 'feat: nút lọc', { mergedAt: now - D }), pr(2, 'docs: ghi chú', { mergedAt: now - D }), pr(3, 'fix: cũ', { mergedAt: now - 8 * D }), pr(14, 'luật chấm', { state: 'OPEN', createdAt: now - 5 * D }), pr(15, 'mới mở', { state: 'OPEN', createdAt: now - H })]) });
  assert.equal(h.la.n, 1); assert.equal(h.la.vang, false); assert.deepEqual(h.vuong.map(v => [v.kind, v.number, v.who]), [['pr', 14, null]]);
  assert.equal(health('bep', { news: news([pr(1, 'x', { mergedAt: now - 15 * D })]) }).la.vang, true); assert.equal(health('bep', { news: news([pr(1, 'x', { mergedAt: now - 13 * D })]) }).la.vang, false);
  const none = health('video'); assert.deepEqual([none.bot, none.la.chua, none.la.vang, none.buoc.kind], [null, true, false, 'lo']);
  const held = health('bep', { things: things([item(3, 'Bếp PR 14: luật chấm', 'in_progress')]), news: news([pr(14, 'luật chấm', { state: 'OPEN' })]) }); assert.equal(held.vuong.find(v => v.kind === 'pr').who, 'THO-CODE');
});
test('chưa cần bot: thôi nhắc, chỗ vướng vẫn hiện, dự án khác không đổi', () => {
  const flagged = P.map(p => (p.id === 'cua-hang' ? { ...p, chuaCanBot: true } : p)), all = (book, t = []) => book.map(p => healthOf(p, { things: t, news: null, src: null, bots: BOTS, now }));
  const before = all(P), after = all(flagged), m = meetingOf(after, now);
  assert.equal(before[0].buoc.kind, 'lo'); assert.deepEqual([after[0].buoc.kind, after[0].bot, after[0].chuaCanBot], ['giao', null, true]);
  assert.doesNotMatch(JSON.stringify([m.lines, m.picks]), /cua-hang|Cửa hàng online/);
  assert.deepEqual(after.slice(1), before.slice(1));
  const stuck = all(flagged, things([item(1, 'Cửa hàng online: chọn giá', 'needs_you', { question: { asked: { at: now - D } } })])), s = meetingOf(stuck, now);
  assert.equal(stuck[0].vuong.length, 1); assert.equal(s.lines[1].duAn, 'cua-hang'); assert.match(s.lines[1].text, /chọn giá/); assert.equal(s.picks[0].duAn, 'cua-hang'); assert.ok(!s.picks.some(p => p.nhanLo && p.duAn === 'cua-hang'));
  const zero = healthOf({ ...byId('bep'), bot: null, botMa: null, chuaCanBot: true }, { things: [], news: null, src: num(0), bots: BOTS, now });
  assert.deepEqual([zero.buoc.kind, zero.buoc.botId], ['so0', null]); const pick = meetingOf([zero], now).picks[0]; assert.equal(pick.botId, null); assert.ok(!pick.nhanLo); assert.match(pick.tin, /3 món ngon nhất/); // trang thấy botId null thì hỏi sếp giao cho ai
});
test('gh lỗi: báo chưa đọc được, không báo 0 hay lâu chưa làm', async () => {
  let fail = true, calls = 0; const read = createRepoNews({ keep: 20, run: async (tool, a) => { calls++; assert.deepEqual([tool, a[0], a[1]], ['gh', 'pr', 'list']); if (fail) throw new Error('mạng'); return '[]'; } }), n = await read(byId('bep'));
  assert.equal(n.ok, false); const h = health('bep', { news: n }); assert.deepEqual([h.la.loi, h.la.vang, h.la.chua], [true, false, false]);
  assert.match(meetingOf([h], now).lines[0].text, /^Chưa đọc được kho mã của Bếp thử món/); assert.equal(await read(byId('cua-hang')), null);
  const keep = createRepoNews({ run: async () => { calls++; return '[]'; } }); calls = 0; await keep(byId('bep')); await keep(byId('bep')); assert.equal(calls, 2, 'nhớ 15 phút: lần sau không gọi lại'); fail = false;
});
test('ba dòng: luôn đủ 3, Shop và Bếp trước, rồi gấp, rồi chờ lâu', () => {
  const ask = (n, title, ago) => item(n, title, 'needs_you', { question: { asked: { at: now - ago } } }), src = { ...num(0) };
  const list = t => P.map(p => health(p.id, { things: t, src: p.id === 'bep' ? src : null, news: p.id === 'bep' ? news([pr(14, 'luật chấm', { state: 'OPEN', createdAt: now - 5 * D })]) : p.id === 'ban-tin' ? news([pr(9, 'feat: bộ lọc', { mergedAt: now - 3 * H })]) : null }));
  const m = meetingOf(list(things([ask(1, 'Lớp học: chọn màu', 20 * D)])), now); assert.deepEqual(m.lines.map(l => l.id), ['dem', 'vuong', 'dang']);
  assert.match(m.lines[0].text, /^Bản tin: bộ lọc/i); assert.equal(m.lines[1].duAn, 'bep', 'trọng tâm đứng trước việc chờ lâu hơn'); assert.equal(m.lines[2].duAn, 'cua-hang'); assert.ok(m.picks.length <= 3); assert.equal(m.picks[1].nhanLo, true);
  const far = P.filter(p => !p.trongTam).map(p => health(p.id, { things: things([ask(1, 'Lớp học: chọn màu', 2 * D), ask(2, 'Chatbot Nắng: chọn tên', 9 * D)]) })), l = meetingOf(far, now).lines; assert.equal(l[0].text, 'Không có gì mới từ 18 giờ hôm qua.'); assert.equal(l[1].duAn, 'chatbot', 'cùng loại: chờ lâu hơn đứng trước');
  const err = things([ask(1, 'Chatbot Nắng: chọn tên', 9 * D)], { work: [{ dispatchId: 'ctx_9', title: 'Lớp học: vẽ', state: 'failed', startedAt: now - H }] }); assert.equal(meetingOf(P.map(p => health(p.id, { things: err })), now).lines[1].duAn, 'lop-hoc', 'lỗi gấp hơn câu hỏi');
  const quiet = meetingOf([], now); assert.equal(quiet.lines.length, 3); assert.equal(quiet.lines[1].text, 'Không có gì đang vướng.'); assert.deepEqual(quiet.picks, []);
});
test('tin gửi bot: có câu chưa duyệt, không bao giờ có số kết quả', () => {
  const src = { ...num(98765.43), phu: [{ ten: 'Lãi tháng', giaTri: 45678 }], ghiChu: 'mật 777' }, list = P.map(p => health(p.id, { src: { ...src, diem: p.id === 'bep' ? num(0).diem : src.diem } })), m = meetingOf(list, now);
  assert.equal(m.picks.length, 3); for (const p of m.picks) assert.ok(p.tin.endsWith(NOTICE)); assert.doesNotMatch(JSON.stringify(m), /98765|45678|777|Lãi/);
});
test('sổ dự án: chỉ tạo khi chưa có, không đè tệp sẵn có hay tệp hỏng', () => {
  const box = fs.mkdtempSync(path.join(dir, 's-')), f = box + '/du-an.json'; createProjectBook({ dir: box }); assert.equal(JSON.parse(fs.readFileSync(f)).duAn.length, 1); assert.equal(fs.existsSync(box + '/so-du-an.json'), false);
  const mine = JSON.stringify({ duAn: [{ id: 'x', ten: 'Của sếp', them: 1 }] }); fs.writeFileSync(f, mine); const b = createProjectBook({ dir: box }); assert.equal(fs.readFileSync(f, 'utf8'), mine); b.change(r => { r.gan = { a: 'x' }; }); assert.equal(JSON.parse(fs.readFileSync(f)).duAn[0].them, 1);
  fs.writeFileSync(f, '{hỏng'); const c = createProjectBook({ dir: box }); assert.match(c.read().error, /hỏng/); assert.equal(c.change(() => {}).ok, false); assert.equal(fs.readFileSync(f, 'utf8'), '{hỏng');
});

test('qua cửa API: gán, chọn bot, việc số một, tự xong khi việc đóng, log không có số', async t => {
  const box = fs.mkdtempSync(path.join(dir, 'api-')), file = box + '/s.json', secret = 24680.13, today = Date.now(), logs = [];
  const s = { bots: [{ id: 'b1', name: 'Do thi truong', agent: 'claude' }, { id: 'b2', name: 'Tho code', agent: 'claude' }], agents: [], work: [], chats: [], itemsOf: { 'Do thi truong': [{ ...item(7, 'Đọc hợp đồng', 'in_progress'), updatedAt: today - H }] } }, save = () => fs.writeFileSync(file, JSON.stringify(s)); save();
  Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_REPO_BIN: fileURLToPath(new URL('../fake/fake-repo.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: box + '/log' });
  fs.writeFileSync(box + '/du-an.json', JSON.stringify(BOOK)); fs.writeFileSync(box + '/so-du-an.json', JSON.stringify({ duAn: { 'cua-hang': num(secret) } })); const before = fs.readFileSync(box + '/so-du-an.json', 'utf8');
  for (const k of ['log', 'error', 'warn']) { const real = console[k]; console[k] = (...a) => { logs.push(a.join(' ')); }; t.after(() => { console[k] = real; }); }
  const { startServer } = await import('../server.mjs'), srv = await startServer({ port: 0, gameDir: box, botsDir: box, ledgerFile: box + '/requests.json', phoneFile: box + '/phone.json', dryRun: false }); t.after(() => srv.server.close());
  const u = `http://127.0.0.1:${srv.port}`, head = { 'x-bridge-token': srv.token }, get = async (q = '') => (await fetch(u + '/api/du-an' + q, { headers: head })).json(), post = async b => (await fetch(u + '/api/du-an', { method: 'POST', headers: { ...head, origin: u, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
  assert.equal((await fetch(u + '/api/du-an')).status, 401, 'không có khoá thì không đọc được số'); const a = await get(); assert.equal(a.duAn.length, 8); assert.equal(a.duAn[0].so.giaTri, secret); assert.equal((await get('?rev=' + a.rev)).same, true); assert.equal(a.chuaRo[0].key, 'viec:b1:7');
  const g = await post({ do: 'gan', key: 'viec:b1:7', duAn: 'cua-hang' }); assert.equal(g.chuaRo.length, 0); assert.equal((await post({ do: 'gan', key: '../x', duAn: 'cua-hang' })).ok, false); assert.equal((await post({ do: 'gan', key: 'viec:b1:7', duAn: 'la' })).ok, false);
  assert.equal((await post({ do: 'lo', duAn: 'cua-hang', bot: 'tho-code' })).duAn[0].bot.slug, 'tho-code'); assert.equal((await post({ do: 'lo', duAn: 'cua-hang', bot: 'bot-la' })).ok, false);
  const cuaHang = () => JSON.parse(fs.readFileSync(box + '/du-an.json', 'utf8')).duAn.find(p => p.id === 'cua-hang');
  const off = await post({ do: 'lo', duAn: 'cua-hang', bot: null, chuaCanBot: true }); assert.deepEqual([off.duAn[0].bot, off.duAn[0].chuaCanBot, cuaHang().chuaCanBot], [null, true, true]); assert.ok(!off.hop.picks.some(p => p.nhanLo && p.duAn === 'cua-hang'));
  const on = await post({ do: 'lo', duAn: 'cua-hang', bot: 'tho-code' }); assert.deepEqual([on.duAn[0].bot.slug, on.duAn[0].chuaCanBot, 'chuaCanBot' in cuaHang()], ['tho-code', false, false]);
  const v = await post({ do: 'viec', viec: { ten: 'Đọc hợp đồng', duAn: 'cua-hang', botId: 'b1', chatId: 'c1', xong: { viec: 'viec:b1:7' } } }); assert.equal(v.homNay.xongLuc, null); assert.equal(v.daHop, true); assert.ok((await post({ do: 'xong' })).homNay.xongLuc); assert.equal((await post({ do: 'bo' })).homNay, null);
  assert.equal(fs.readFileSync(box + '/so-du-an.json', 'utf8'), before); assert.doesNotMatch(logs.join('\n') + fs.readFileSync(box + '/du-an.json', 'utf8') + fs.readFileSync(box + '/log', 'utf8') + (fs.existsSync(box + '/requests.json') ? fs.readFileSync(box + '/requests.json', 'utf8') : ''), /24680/);
});
