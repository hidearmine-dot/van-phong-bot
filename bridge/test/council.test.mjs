// Họp quyết: luật thuần và API. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGAIN, answerOf, parse, question, suggest } from '../lib/council.mjs';
import { PROJECTS } from '../fake/tiem-mau.mjs';
import { createSafeBook } from '../lib/safe-book.mjs';
import { createOffice } from '../lib/office.mjs';
import { startServer } from '../server.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-hop-')), sleep = ms => new Promise(r => setTimeout(r, ms));
const TOPICS = { 'ke-toan': ['tiền', 'chi phí', 'dồn sức'], 'soi-loi': ['lỗi', 'Kiểm'], 'do-thi-truong': ['đối thủ', 'món mới'], 'truong-nhom': ['kế hoạch', 'dồn sức'] };
const names = ['Truong nhom', 'Soi loi', 'Do thi truong', 'Ke toan', 'Cham soc khach', 'Diem tin'], slug = n => n.toLowerCase().replaceAll(' ', '-');
const bots = names.map((n, i) => ({ id: 'b' + i, slug: slug(n), name: n, items: [], done: [], ...(slug(n) === 'cham-soc-khach' ? { rieng: true } : {}), hopChuyen: TOPICS[slug(n)] })), sug = (c, o = {}, lead) => { const r = suggest(c, o.bots ?? bots, PROJECTS, lead); return { ten: r.bots.map(id => bots.find(b => b.id === id).slug), nguoc: bots.find(b => b.id === r.nguoc)?.slug }; };

test('gợi ý ba bot hợp chuyện, một bot nói ngược; việc riêng và bot tạm nghỉ thì không gợi ý', () => {
  const a = sug('Tuần tới dồn sức cho dự án nào?'); assert.equal(a.ten.length, 3); assert.ok(a.ten.includes('ke-toan') && a.ten.includes('truong-nhom')); assert.equal(a.nguoc, a.ten[2], 'nói ngược: người ít dính nhất');
  assert.equal(sug('Có nên lọc thêm đối thủ ở phố bên không').ten[0], 'do-thi-truong'); for (const c of ['kết nối', 'xyz', 'tâm sự']) assert.ok(!sug(c).ten.includes('cham-soc-khach'), c);
  assert.ok(!sug('đối thủ mới', { bots: bots.map(b => (b.slug === 'do-thi-truong' ? { ...b, paused: true } : b)) }).ten.includes('do-thi-truong'));
  const q = sug('Kiểm lỗi nào trước', {}, 'b1'); assert.equal(q.ten[0], 'soi-loi', 'bot đang giữ câu hỏi luôn có mặt'); assert.notEqual(q.nguoc, 'soi-loi', 'không nói ngược chính mình');
});
test('không khai "hopChuyen" vẫn gợi ý được: theo việc từng làm, dự án được nhắc, tên bot; không ai dính thì bot nhiều việc đứng trước', () => {
  const plain = (o = {}) => names.map((name, i) => ({ id: 'b' + i, slug: slug(name), name, items: [], done: [], ...o[slug(name)] })), top = (c, o) => { const l = plain(o); return l.find(b => b.id === suggest(c, l, PROJECTS).bots[0]).slug; };
  assert.equal(top('Có nên đổi bao bì hộp quà không?', { 'diem-tin': { done: [{ title: 'Vẽ lại bao bì hộp quà' }] } }), 'diem-tin'); assert.equal(top('Bếp thử món nên làm gì tiếp?'), 'do-thi-truong', 'bot lo dự án'); assert.equal(top('Kế toán cần thêm người không?'), 'ke-toan');
  assert.equal(top('Xyz?', { 'soi-loi': { done: [{ title: 'a' }, { title: 'b' }] } }), 'soi-loi'); assert.equal(suggest('Xyz?', [], PROJECTS).nguoc, null);
});
test('tin hỏi: dặn chỉ trả lời, ba dòng, chưa phải lời duyệt; vai nói ngược chỉ ở một bot; không nhắc tên hai bot kia', () => {
  const a = question({ cau: 'Bán gì?' }), b = question({ cau: 'Bán gì?', nguoc: true, ask: { item: 7, title: 'Chọn màu', options: ['Xanh', 'Đỏ'] } });
  for (const t of [a, b]) { assert.match(t, /Chỉ trả lời, không làm gì/); assert.match(t, /không nhắn hay gọi bot/); assert.match(t, /Chọn: …\nVì sao: …\nĐổi ý nếu: …/); assert.match(t, /chưa phải lời duyệt/); assert.match(t, /Không có dữ liệu thì nói thẳng/); }
  assert.doesNotMatch(a, /nói ngược/); assert.match(b, /nói ngược/); assert.match(b, /#7 "Chọn màu"[^\n]*Xanh \| Đỏ/);
});
test('đọc ba dòng: chịu dấu trang trí và câu xuống hàng; thiếu dòng, lặp dòng, để trống thì là sai mẫu', () => {
  const ok = { chon: 'Bếp', vi: 'Gần tiền', doi: '30 ngày không có gì' };
  assert.deepEqual(parse('Chọn: Bếp\nVì sao: Gần tiền\nĐổi ý nếu: 30 ngày không có gì'), ok); assert.deepEqual(parse('Dạ sếp.\n\n**Chọn:** Bếp\n- **Vì sao**: Gần\ntiền\n3. Đổi ý nếu： 30 ngày không có gì\n\nHết.'), ok); assert.deepEqual(parse('Chọn: Bếp\nVì sao: Gần tiền\nĐổi ý nếu: 30 ngày không có gì'.normalize('NFD')), ok);
  for (const t of ['', 'Em nghĩ là Bếp', 'Chọn: A\nVì sao: B', 'Chọn: A\nChọn: B\nVì sao: C\nĐổi ý nếu: D', 'Chọn: …\nVì sao: …\nĐổi ý nếu: …', 'Chọn:\nVì sao: b\nĐổi ý nếu: c']) assert.equal(parse(t), null, t);
  assert.ok(parse(`Chọn: ${'a'.repeat(999)}\nVì sao: b\nĐổi ý nếu: c`).chon.length <= 140);
});
test('trạng thái câu trả lời: đang nghĩ, sai mẫu, đang hỏi, lỗi', () => {
  const chat = (state, ...e) => ({ state, entries: e }), bot = text => ({ k: 'bot', text }), good = bot('Chọn: a\nVì sao: b\nĐổi ý nếu: c'), k = (c, o) => answerOf(c, o)?.kieu;
  assert.equal(k(chat('working', bot('để em xem'))), undefined); assert.equal(k(chat('done', good)), 'y'); assert.equal(k(chat('done', bot('để em xem'), good, bot('xong ạ'))), 'y'); assert.deepEqual(answerOf(chat('done', bot('Em chịu.\nKhông rõ.'))), { kieu: 'tho', dong: ['Em chịu.', 'Không rõ.'] });
  assert.equal(k(chat('blocked')), 'hoi'); assert.equal(k(chat('done', { k: 'error', text: 'x' })), 'hong'); assert.equal(k(chat('done'), { since: Date.now() }), undefined); assert.equal(k(chat('done'), { since: 1 }), 'hong');
});
test('sổ hỏng thì báo, không ghi đè', () => {
  const file = path.join(root, 'hong.json'); fs.writeFileSync(file, '{"so":'); const b = createSafeBook({ file, blank: () => ({ so: [] }), good: r => Array.isArray(r.so), name: 'Sổ thử' });
  assert.match(b.read().error, /Sổ thử/); assert.equal(b.change(r => { r.so.push(1); }).ok, false); assert.equal(fs.readFileSync(file, 'utf8'), '{"so":');
});

test('cấu hình: hopChuyen và rieng lấy từ van-phong.json, viết tên có dấu cũng nhận, khai sai thì bỏ qua', () => {
  const dir = fs.mkdtempSync(path.join(root, 'cau-hinh-')); fs.writeFileSync(path.join(dir, 'van-phong.json'), JSON.stringify({ bot: { 'Kế toán': { hopChuyen: ['tiền', 5, 'chi phí'] }, 'soi-loi': { hopChuyen: 'lỗi' }, 'Cham soc khach': { rieng: true } } }));
  const o = createOffice({ dir }), of = name => ({ name, slug: slug(name) }); assert.deepEqual(o.topicsOf(of('Ke toan')), ['tiền', 'chi phí']); assert.deepEqual(o.topicsOf(of('Soi loi')), []); assert.deepEqual(o.topicsOf(of('Diem tin')), []); assert.equal(o.isPrivate(of('Cham soc khach')), true); assert.equal(o.isPrivate(of('Ke toan')), false);
});

/* ---- qua API, Orca giả ---- */
const file = path.join(root, 's.json'), log = path.join(root, 'log'), Y = (a, b = 'vì vậy', c = 'khác đi') => `Chọn: ${a}\nVì sao: ${b}\nĐổi ý nếu: ${c}`;
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
const boot = async (t, extra = {}, box = fs.mkdtempSync(path.join(root, 'kho-'))) => {
  const s = { bots: bots.map(({ id, name }) => ({ id, name, agent: 'claude' })), chatsOf: {}, itemsOf: {}, launchMany: true, unique: true, says: {}, ...extra }; for (const b of bots) s.chatsOf[b.name] ??= [{ id: 'home-' + b.id, title: 'Home', home: true, lastActivityAt: 1, lastTurn: { state: 'settled', at: 1, outcome: 'success' } }];
  const save = () => fs.writeFileSync(file, JSON.stringify(s)); save(); if (!extra.tiep) { fs.writeFileSync(log, ''); fs.rmSync(file + '.mo', { force: true }); }
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, newsOf: async () => ({ ok: true, prs: [], commits: [], last: null }), sessionLogs: { roots: [] } });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token }, get = async (p = '/api/hop-quyet') => (await fetch(u + p, { headers })).json(), act = async (b, h = { origin: u }) => (await fetch(u + '/api/hop-quyet', { method: 'POST', headers: { ...headers, ...h, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
  const until = async f => { let r; for (let i = 0; i < 120; i++) { r = await get(); if (f(r)) return r; await sleep(60); } assert.fail('đợi mãi không thấy: ' + JSON.stringify(r)); };
  const close = () => new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }); let shut = false; const end = async () => { if (!shut) { shut = true; await close(); } }; t.after(end);
  return { s, save, box, get, act, until, end, book: () => JSON.parse(fs.readFileSync(path.join(box, 'quyet-dinh.json'), 'utf8')), launches: () => fs.readFileSync(log, 'utf8').split('\n').filter(l => l.includes('"agent","launch"')).map(l => JSON.parse(l).args) };
};
const HOP = { do: 'hoi', id: 'hop-thu-0001', cau: 'Tuần tới dồn sức cho Bếp hay Bản tin?', bots: ['b0', 'b1', 'b3'], nguoc: 'b1' };

test('API: gợi ý không gửi gì; hỏi ba bot ở ba chat mới, bấm hai lần vẫn ba tin; chốt, giao, nhắc sau hai tuần', async t => {
  const b = await boot(t, { says: { 'Truong nhom': Y('Bếp'), 'Soi loi': Y('Đừng làm gì'), 'Ke toan': Y('Bản tin', 'lãi 12.345 USD') } });
  const g = await b.act({ do: 'goi', cau: HOP.cau }); assert.equal(g.bots.length, 3); fs.writeFileSync(path.join(b.box, 'van-phong.json'), JSON.stringify({ bot: { 'diem-tin': { hopChuyen: ['dồn sức'] }, 'truong-nhom': { rieng: true } } })); const g2 = await b.act({ do: 'goi', cau: HOP.cau }); assert.equal(g2.bots[0], 'b5', 'cấu hình có tác dụng ngay'); assert.ok(!g2.bots.includes('b0')); assert.match(g.tin, /Tuần tới dồn sức/); assert.match(g.tinNguoc, /nói ngược/); assert.equal(b.launches().length, 0);
  assert.equal((await b.act(HOP, {})).ok, false, 'thiếu Origin'); assert.equal((await b.act({ ...HOP, bots: ['b0', 'b1'] })).ok, false); assert.equal((await b.act({ ...HOP, nguoc: 'b2' })).ok, false); assert.equal(b.launches().length, 0);
  const [x, y] = await Promise.all([b.act(HOP), b.act(HOP)]); assert.ok(x.ok && y.ok);
  const r = await b.until(r => r.hop?.xongHet); assert.equal(b.launches().length, 3); assert.deepEqual(r.hop.ghe.map(s => [s.botId, s.kieu, s.chon, s.nguoc]), [['b0', 'y', 'Bếp', false], ['b1', 'y', 'Đừng làm gì', true], ['b3', 'y', 'Bản tin', false]]);
  const P = b.launches().map(a => a.find(x => x.startsWith('--prompt='))); assert.equal(P.filter(p => /người nói ngược/.test(p)).length, 1); for (const p of P) for (const n of names) assert.ok(!p.includes(n), 'không lộ tên bot khác');
  assert.equal((await b.act({ ...HOP, id: 'hop-thu-0002' })).ban, true, 'mỗi lúc một cuộc họp'); assert.equal(b.launches().length, 3);
  assert.equal((await b.act({ do: 'chot', id: HOP.id, theo: [] })).ok, false); const c = await b.act({ do: 'chot', id: HOP.id, theo: ['b3'] }); assert.equal(c.hop, null); assert.deepEqual([c.giao.quyet, c.giao.id], ['Bản tin', HOP.id]);
  assert.equal(c.giao.hop, undefined); const m = await b.act({ do: 'mo', id: HOP.id }); assert.equal(m.hop.ghe[0].chon, 'Bếp'); assert.equal(b.book().so.length, 0); await b.act({ do: 'chot', id: HOP.id, theo: ['b3'] }); assert.ok((await b.act({ do: 'chot', id: HOP.id, theo: ['b0'] })).xong, 'máy thứ hai chốt sau'); let so = b.book().so; assert.equal(so.length, 1); assert.equal(so[0].quyet, 'Bản tin'); assert.equal(so[0].y.length, 3); assert.doesNotMatch(JSON.stringify(so), /12\.345/);
  await b.act({ do: 'gui', id: HOP.id, botId: 'b3' }); assert.equal((await b.get()).giao, null); assert.equal(b.book().so[0].gui.botId, 'b3'); assert.equal((await b.act(HOP)).hop, null, 'gửi lại mã cũ không mở họp lần nữa'); assert.equal(b.launches().length, 3);
  assert.equal((await b.get()).nhac, null); const k = b.book(); k.so[0].hen = Date.now() - 1; fs.writeFileSync(path.join(b.box, 'quyet-dinh.json'), JSON.stringify(k)); assert.equal((await b.get()).nhac.quyet, 'Bản tin');
  await b.act({ do: 'ket', id: HOP.id, y: 'chua' }); assert.ok(b.book().so[0].hen > Date.now() + AGAIN - 9e4); assert.equal((await b.get()).nhac, null); k.so[0].hen = 1; fs.writeFileSync(path.join(b.box, 'quyet-dinh.json'), JSON.stringify(k)); await b.act({ do: 'ket', id: HOP.id, y: 'dung' }); await b.act({ do: 'ket', id: HOP.id, y: 'sai' }); assert.equal(b.book().so[0].ket, 'dung', 'trả lời một lần');
  const st = await b.get('/api/state'); assert.ok(st.bots.every(x => x.chats.filter(c => !c.home).every(c => c.repliedAt == null)), 'chat họp không báo chưa đọc');
});
test('API: một bot lỗi, một bot sai mẫu, vẫn chốt được; gửi lại ghế hỏng', async t => {
  const b = await boot(t, { launchFail: ['Ke toan'], says: { 'Truong nhom': Y('Bếp'), 'Soi loi': 'Theo em thì chưa rõ.\nCần thêm số.' } }); await b.act(HOP);
  let r = await b.until(r => r.hop?.xongHet); assert.deepEqual(r.hop.ghe.map(s => s.kieu), ['y', 'tho', 'loi']); assert.equal(r.hop.chot, true); assert.deepEqual(r.hop.ghe[1].dong, ['Theo em thì chưa rõ.', 'Cần thêm số.']); assert.equal(r.hop.ghe[2].lai, true);
  b.s.launchFail = []; b.save(); await b.act({ do: 'lai', id: HOP.id, botId: 'b3' }); r = await b.until(r => r.hop.ghe[2].kieu === 'nghi'); assert.equal(r.hop.chot, true, 'hai ý là chốt được dù một bot chậm'); assert.equal(r.hop.xongHet, false);
  const c = await b.act({ do: 'chot', id: HOP.id, noi: 'Tôi chọn Bản tin' }); assert.equal(c.giao.quyet, 'Tôi chọn Bản tin'); assert.deepEqual(b.book().so[0].theo, []); await b.act({ do: 'khoi', id: HOP.id }); assert.equal((await b.get()).giao, null);
});
test('API: tắt cầu nối giữa lúc gửi thì mở lại không tự gửi; sếp bấm gửi lại không thành hai tin; bỏ họp không ghi sổ', async t => {
  const box = fs.mkdtempSync(path.join(root, 'kho-')); fs.writeFileSync(path.join(box, 'quyet-dinh.json'), JSON.stringify({ hop: { id: HOP.id, cau: HOP.cau, luc: 1, ask: null, duAn: null, botLo: null, ghe: ['b0', 'b1', 'b3'].map((botId, i) => ({ botId, nguoc: i === 1, ma: `hop.${HOP.id}.${i}`, chatId: null, luc: 1, tt: 'gui', loi: null })) }, so: [] }));
  const b = await boot(t, {}, box); await sleep(300); let r = await b.get(); assert.deepEqual(r.hop.ghe.map(s => s.kieu), ['loi', 'loi', 'loi']); assert.equal(b.launches().length, 0);
  await Promise.all([b.act({ do: 'lai', id: HOP.id, botId: 'b0' }), b.act({ do: 'lai', id: HOP.id, botId: 'b0' })]); await b.until(r => r.hop.ghe[0].kieu === 'nghi'); assert.equal(b.launches().length, 1);
  await b.act({ do: 'bo', id: HOP.id }); r = await b.get(); assert.equal(r.hop, null); assert.equal(b.book().so.length, 0);
});
test('API: đem câu đang chờ ra họp lấy chữ ở Orca; câu đã xong thì báo', async t => {
  const ask = { number: 7, title: 'Chọn màu', status: 'needs_you', updatedAt: Date.now(), version: 1, chat: { id: 'home-b0' }, links: [], question: { asked: { at: Date.now() }, decisions: [{ question: 'Màu nào?', replies: [{ label: 'Xanh' }, { label: 'Đỏ' }] }] } };
  const b = await boot(t, { itemsOf: { 'Truong nhom': [ask] } }), g = await b.act({ do: 'goi', cau: 'Màu nào?', ask: { botId: 'b0', item: 7, question: 'Màu nào?', title: 'chữ giả' } }); assert.equal(g.bots[0], 'b0'); assert.match(g.tin, /#7 "Chọn màu"/); assert.equal((await b.act({ do: 'goi', cau: 'x', ask: { botId: 'b0', item: 8 } })).ok, false);
});
test('bot bị xoá giữa chừng: ghế báo khongcon, hai ý còn lại vẫn chốt được, tên giữ nguyên, không gửi lại cho bot đã xoá', async t => {
  const says = { 'Truong nhom': Y('Bếp'), 'Ke toan': Y('Bản tin') }, b = await boot(t, { says });
  await b.act({ ...HOP, id: 'hop-xoa-0001' }); await b.until(r => r.hop?.n === 2);
  await b.end(); const c = await boot(t, { says, bots: bots.filter(x => x.id !== 'b1').map(({ id, name }) => ({ id, name, agent: 'claude' })), tiep: true }, b.box); // mở lại cầu nối thì đọc danh sách bot ngay
  const r = await c.until(r => r.hop?.n === 2), g = r.hop.ghe.find(g => g.botId === 'b1'); assert.equal(g.kieu, 'khongcon'); assert.equal(g.ten, 'Soi loi'); assert.equal(r.hop.xongHet, true); assert.equal(r.hop.chot, true);
  const n = c.launches().length; await c.act({ do: 'lai', id: 'hop-xoa-0001', botId: 'b1' }); await sleep(200); assert.equal(c.launches().length, n);
  await c.act({ do: 'chot', id: 'hop-xoa-0001', theo: ['b0'] }); const y = c.book().so[0].y.find(y => y.botId === 'b1'); assert.deepEqual([y.ten, y.thieu], ['Soi loi', 'khongcon']);
  assert.match((await c.act({ ...HOP, id: 'hop-xoa-0002' })).error, /vừa bị xoá/);
});
