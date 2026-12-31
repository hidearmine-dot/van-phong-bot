// Chat mới với dự án: hai kiểu, bấm trùng, hai máy, mất câu trả lời, tắt giữa chừng, chỉ nhận dự án có sẵn. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { draftName } from '../lib/project-rooms.mjs';
import { SAY } from '../lib/project-new.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-da-')), FAKE = fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url));
const id = n => `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`, DAY = 864e5, MIN = 6e4;
const sleep = ms => new Promise(r => setTimeout(r, ms)), till = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await sleep(80); } return false; };
const BOOK = { duAn: [
  { id: 'bep', ten: 'Bep', thuTu: 1, kho: ['Chu/Top-Bep'], thuMuc: [] },
  { id: 'lop', ten: 'Lop Hoc', thuTu: 2, kho: [], git: 'D:/ma/lop hoc', thuMuc: ['D:/ma/lop hoc'] },
  { id: 'thiep', ten: 'Thiệp', thuTu: 3, kho: [], thuMuc: [] }], gan: {}, homNay: null };
// hai bot riêng: chat và việc của cả hai không bao giờ được lọt vào chat dự án
const PRIVATE = { bot: { 'Bot So rieng': { rieng: true }, 'Bot Thu rieng': { rieng: true } } };
const base = () => ({
  bots: [{ id: 'b1', name: 'B', agent: 'claude' }, { id: 'bk', name: 'Bot So rieng', agent: 'claude' }, { id: 'bk2', name: 'Bot Thu rieng', agent: 'claude' }], unique: true, wait: { status: 'timed_out', stage: 'running' }, waitOf: {}, transcripts: {}, workers: {}, agents: [],
  repos: [{ id: 'k1', path: 'D:/ma/bep', name: 'top-bep', remote: 'chu/top-bep' }, { id: 'k2', path: 'D:\\ma\\lop hoc', name: 'lop' }, { id: 'k3', path: 'D:/ma/la', name: 'la', remote: 'ai/khac' }],
  trees: [
    { repo: 'k1', path: 'D:/ma/bep', main: true, agents: [{ id: id(1), title: 'Bộ lọc quà', ago: 30 * MIN }, { id: id(2), title: 'Sửa D:\\so 1\\thu muc\\bang.xlsx giúp', ago: 5 * DAY }] },
    { repo: 'k1', path: 'C:/ban/bep/nhap-1', agents: [{ id: id(3), title: 'Đang chạy', state: 'working', ago: MIN }, { id: id(4), title: 'Con của chat sếp', parent: id(1), ago: MIN }] },
    { repo: 'k1', path: 'C:/ban/bep/cua-bot', bot: 'B', agents: [{ id: id(20), title: 'Làm phần 1', state: 'working', parent: id(10) }, { id: id(21), title: 'Bot mở hộ', parent: id(10) }] },
    { repo: 'k1', path: 'C:/ban/bep/kin', bot: 'Bot So rieng', agents: [{ id: id(30), title: 'BI MAT A' }] },
    { repo: 'k1', path: 'C:/ban/bep/kin2', agents: [{ id: id(31), title: 'BI MAT B', parent: id(11) }, { id: id(32), title: 'BI MAT C', state: 'working' }, { id: id(33), title: 'Mồ côi', parent: id(99) }] },
    { repo: 'k2', path: 'D:\\ma\\lop hoc', main: true, agents: [{ id: id(5), title: 'Chat Long', ago: MIN }] },
    { repo: 'k3', path: 'D:/ma/la', main: true, agents: [{ id: id(6), title: 'Kho lạ' }] },
    { home: true, bot: 'B', path: 'C:/nha/b', agents: [{ id: id(10), title: 'Nhà của B' }] },
    { home: true, bot: 'Bot So rieng', path: 'C:/nha/kn', agents: [{ id: id(11), title: 'BI MAT D' }] },
    { repo: 'k1', path: 'C:/ban/bep/kin3', bot: 'Bot Thu rieng', agents: [{ id: id(34), title: 'BI MAT E' }] },
    { repo: 'k1', path: 'C:/ban/bep/kin4', agents: [{ id: id(35), title: 'BI MAT F', parent: id(12) }, { id: id(36), title: 'BI MAT G', state: 'working' }] },
    { home: true, bot: 'Bot Thu rieng', path: 'C:/nha/tr', agents: [{ id: id(12), title: 'BI MAT H' }] }],
  chatsOf: { B: [{ id: id(10), title: 'Home', home: true, lastActivityAt: 1, lastTurn: { state: 'settled', outcome: 'success' } }], 'Bot So rieng': [{ id: id(11), title: 'Home', home: true, lastActivityAt: 1 }], 'Bot Thu rieng': [{ id: id(12), title: 'Home', home: true, lastActivityAt: 1 }] }, itemsOf: {},
  workOf: { B: [], 'Bot So rieng': [], 'Bot Thu rieng': [] },
});
const worker = (s, bot, n, d, title, state, dir, mom, endedAgo = 0) => { s.workOf[bot].push({ dispatchId: d, title, agent: 'claude', state, startedAt: Date.now() - endedAgo - 2 * 36e5, source: { title: '?' } }); s.workers[d] = { chat: id(n), dir, completedAt: state === 'working' ? null : new Date(Date.now() - endedAgo).toISOString(), messages: [{ role: 'user', from: { orchestration: { dispatchId: d }, senders: [{ relation: 'coordinator', party: { orcaSessionId: 'orca_session_id:' + id(mom) } }] }, blocks: [] }] }; };
let turn = 0;
async function boot(edit = () => {}, opts = {}) {
  const file = opts.file ?? path.join(root, `s${++turn}.json`), log = file + '.log', s = opts.s ?? base();
  Object.assign(process.env, { BRIDGE_ORCA_BIN: FAKE, BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
  if (!opts.s) {
    worker(s, 'B', 20, 'ctx_20', 'Làm phần 1', 'working', 'C:\\ban\\bep\\cua-bot', 10);
    worker(s, 'B', 22, 'ctx_22', 'Vừa xong', 'completed', 'C:\\ban\\bep\\cua-bot', 10, 36e5);
    worker(s, 'B', 23, 'ctx_23', 'Xong lâu rồi', 'completed', 'C:\\ban\\bep\\cua-bot', 10, 3 * DAY);
    worker(s, 'Bot So rieng', 32, 'ctx_32', 'BI MAT C', 'working', 'C:\\ban\\bep\\kin2', 11);
    worker(s, 'Bot Thu rieng', 36, 'ctx_36', 'BI MAT G', 'working', 'C:\\ban\\bep\\kin4', 12);
  }
  edit(s);
  const save = () => { fs.writeFileSync(file + '.t', JSON.stringify(s)); for (let i = 0; ; i++) try { fs.renameSync(file + '.t', file); return; } catch (e) { if (i > 200) throw e; } };
  save();
  const box = opts.box ?? fs.mkdtempSync(path.join(root, 'kho-')); if (!opts.box) for (const [n, v] of [['du-an.json', BOOK], ['van-phong.json', PRIVATE]]) fs.writeFileSync(path.join(box, n), JSON.stringify(v));
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, heldEvery: 150, heldBlind: 600, ...opts });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token };
  const raw = (p, body, h = { origin: u }) => fetch(u + p, { method: 'POST', headers: { ...headers, ...h, 'content-type': 'application/json' }, body: JSON.stringify(body) }), post = async (p, body) => (await raw(p, body)).json();
  const get = async p => (await fetch(u + p, { headers })).json(), rooms = async () => (await get('/api/state')).duAnChat ?? [], room = async (n = 'bep') => (await rooms()).find(r => r.duAn === n);
  const calls = () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).args), cmd = w => calls().filter(a => a.join(' ').startsWith(w));
  const known = () => till(async () => { const r = await room(); return r?.works.length === 2 && r.chats.length === 5; });
  return { s, save, box, file, srv, u, headers, raw, post, get, rooms, room, calls, cmd, known, moi: body => post('/api/du-an-chat', { do: 'moi', duAn: 'bep', ...body }), news: () => calls().filter(a => a[1] === 'launch' || a[0] === 'worktree' && a[1] === 'create'),
    close: () => srv.server.listening && new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }) };
}
const arg = (a, k) => a.find(x => x.startsWith(k + '='))?.slice(k.length + 1);

test('Hỏi và xem: mở chat ở thư mục chính bằng trợ lý mặc định, kèm câu dặn; không chọn model; bấm trùng và hai máy chỉ một chat', async t => {
  const b = await boot(s => { s.newDelay = 300; }); t.after(b.close); await b.known(); const m = { text: ' Vì sao ít mã? ', requestId: 'hoi-0001' };
  const rs = await Promise.all([b.moi(m), b.moi(m), b.moi({ ...m, requestId: 'may-khac-1' })]); assert.ok(rs.every(r => r.ok && r.moi.state === 'xong' && r.moi.chatId === rs[0].moi.chatId), JSON.stringify(rs)); assert.equal((await b.moi(m)).duplicate, true); assert.equal((await b.moi({ ...m, requestId: 'may-ba-01' })).duplicate, true);
  assert.equal(b.news().length, 1); const a = b.news()[0]; assert.deepEqual(a, ['agent', 'launch', '--agent=claude', '--worktree=path:D:/ma/bep', '--surface=chat', '--prompt=Vì sao ít mã?\n\n' + SAY.hoi, '--json']);
  const c = rs[0].moi.chatId; assert.ok(await till(async () => (await b.room()).chats.some(x => x.id === c && !x.by))); assert.equal((await b.get(`/api/chat?botId=du-an.bep&chatId=${c}`)).ok, true);
  assert.ok(!fs.readFileSync(path.join(b.box, 'du-an-chat.json'), 'utf8').includes('ít mã'), 'sổ không có chữ của sếp'); assert.equal((await b.moi({ text: 'câu khác', requestId: 'hoi-0001' })).ok, false);
});
test('Làm thay đổi: trả lời ngay trong lúc Orca còn tạo bản nháp, đúng lệnh, tên ngắn không dấu; xong thì có chat', async t => {
  const b = await boot(s => { s.newDelay = 2500; }); t.after(b.close); await b.known(); const at = Date.now(), r = await b.moi({ kieu: 'lam', text: 'Đổi màu nút Gửi ở trang ý tưởng nhé', requestId: 'lam-0001' });
  assert.ok(Date.now() - at < 1500); assert.deepEqual([r.ok, r.moi.state, r.moi.viec], [true, 'gui', 'Đổi màu nút Gửi ở trang ý tưởng nhé']); assert.equal((await b.room()).moi[0].state, 'gui'); assert.equal((await b.moi({ kieu: 'lam', text: 'Đổi màu nút Gửi ở trang ý tưởng nhé', requestId: 'lam-khac1' })).duplicate, true);
  assert.ok(await till(async () => (await b.room()).moi[0]?.state === 'xong')); assert.equal(b.news().length, 1); const a = b.news()[0];
  assert.deepEqual([a[0], a[1], arg(a, '--repo'), arg(a, '--agent'), arg(a, '--surface'), arg(a, '--prompt')], ['worktree', 'create', 'id:k1', 'claude', 'chat', 'Đổi màu nút Gửi ở trang ý tưởng nhé\n\n' + SAY.lam]); assert.match(arg(a, '--name'), /^doi-mau-nut-gui-o-[a-z0-9]{1,5}$/); assert.ok(a.includes('--no-parent') && !a.some(x => /activate|run-hooks|model|effort/.test(x)));
  const c = (await b.room()).moi[0].chatId; assert.ok(await till(async () => (await b.room()).chats.some(x => x.id === c))); assert.equal(draftName('!!!', 'ab'), 'viec-moi-ab');
});
test('mất câu trả lời có mã: tự gửi lại đúng mã Orca đưa, không ra hai chat hay hai bản nháp', async t => {
  for (const kieu of ['hoi', 'lam']) {
    const b = await boot(s => { s.newError = { code: 'agent_session_operation_unknown', made: true, times: 1 }; }); t.after(b.close); await b.known();
    await b.moi({ kieu, text: 'thử mất mạng', requestId: 'mat-' + kieu }); assert.ok(await till(async () => (await b.room()).moi[0]?.state === 'xong'));
    const l = b.news(); assert.equal(l.length, 2); assert.ok(!arg(l[0], '--retry-launch') && arg(l[1], '--retry-launch')); assert.deepEqual(l[1].filter(a => !a.startsWith('--retry')), l[0]); assert.equal(fs.readFileSync(b.file + '.du-an', 'utf8').trim().split('\n').length, 1);
  }
});
test('không rõ kết quả và không có mã: không mở lại; thấy chat trong danh sách thì nhận; không thấy thì nói thật', async t => {
  const b = await boot(s => { s.newError = { code: 'agent_session_operation_unknown', made: true, noOp: true }; s.newSlowList = true; }); t.after(b.close); await b.known(); const m = { text: 'câu không rõ', requestId: 'ro-0001' };
  const r = await b.moi(m); assert.deepEqual([r.ok, r.moi.state, r.moi.lai], [true, 'chua', false]); assert.match(r.moi.error, /Chưa rõ[\s\S]*Workspaces/); await b.moi(m); await b.moi({ ...m, requestId: 'ro-khac1' }); await b.post('/api/du-an-chat', { do: 'lai', duAn: 'bep', id: 'ro-0001' }); assert.equal(b.news().length, 1);
  b.s.newSlowList = false; b.save(); assert.equal((await b.post('/api/du-an-chat', { do: 'lai', duAn: 'bep', id: 'ro-0001' })).moi.state, 'xong'); assert.equal(b.news().length, 1);
});
test('Orca từ chối hẳn: báo lỗi, không lộ chữ của Orca, gửi lại được cùng mã; Orca mở dạng cửa sổ lệnh thì nói thật', async t => {
  const b = await boot(s => { s.newError = { code: 'invalid_argument', message: 'bad path D:/ma/bep', data: { effectsApplied: false }, noOp: true, times: 1 }; }); t.after(b.close); await b.known(); const m = { text: 'câu bị từ chối', requestId: 'tu-0001' };
  const r = await b.moi(m); assert.equal(r.ok, false); assert.ok(!/D:/.test(JSON.stringify(r))); assert.match(r.error, /Chưa có chat hay bản nháp/); const again = await b.moi(m); assert.equal(again.moi.state, 'xong'); assert.equal(b.news().length, 2); assert.ok(!arg(b.news()[1], '--retry-launch'));
  b.s.newKind = 'terminal'; b.save(); const w = await b.moi({ text: 'cửa sổ', requestId: 'tu-0002' }); assert.deepEqual([w.moi.state, w.moi.chatId, w.moi.hidden], ['xong', null, true]);
});
test('tắt cầu nối giữa chừng: mở lại thì là chưa rõ, không tự mở lại; bản nháp dò theo tên', async t => {
  const b = await boot(s => { s.newDelay = 1500; }); await b.known(); await b.moi({ kieu: 'lam', text: 'việc dở', requestId: 'tat-0001' }); await sleep(200); await b.close();
  const c = await boot(() => {}, { s: b.s, box: b.box, file: b.file }); t.after(c.close); const first = (await c.room())?.moi[0]; assert.ok(!first || ['chua', 'xong'].includes(first.state)); await sleep(2500);
  assert.equal((await c.post('/api/du-an-chat', { do: 'lai', duAn: 'bep', id: 'tat-0001' })).moi.state, 'xong'); assert.equal(c.news().length, 1);
});
test('chỉ nhận dự án và phần đã định: đường dẫn, mã kho, lệnh lạ, dự án lạ bị từ chối; DRY_RUN không gọi Orca', async t => {
  const b = await boot(); t.after(b.close); await b.known();
  for (const x of [{ path: 'D:/x' }, { repo: 'k1' }, { agent: 'codex' }, { model: 'to' }, { args: ['--x'] }]) assert.equal((await b.moi({ text: 'x', requestId: 'la-00001', ...x })).ok, false);
  for (const x of [{ duAn: 'thiep' }, { duAn: 'k1' }, { duAn: '../bep' }, { duAn: 'du-an.bep' }, { kieu: 'xoa' }, { kieu: 'constructor' }, { text: '' }, { text: 'x'.repeat(7001) }, { files: ['a'.repeat(24)] }, { requestId: 'x' }]) assert.equal((await b.moi({ text: 'x', requestId: 'la-00002', ...x })).ok, false, JSON.stringify(x).slice(0, 60));
  assert.equal((await b.raw('/api/du-an-chat', { do: 'moi' }, {})).status, 403); assert.equal((await b.raw('/api/du-an-chat', { do: 'moi' }, { origin: 'http://xau.test' })).status, 403); assert.equal(b.news().length, 0);
  const d = await boot(() => {}, { dryRun: true }); t.after(d.close); await d.known(); assert.equal((await d.moi({ text: 'x', requestId: 'kho-0001' })).dryRun, true); assert.equal(d.news().length, 0);
});
test('tệp đính kèm đi cùng chat mới, đường dẫn chỉ nằm trong lời gửi cho trợ lý', async t => {
  const b = await boot(); t.after(b.close); await b.known(); const up = await (await fetch(b.u + '/api/upload?chatId=new.du-an.bep&name=ghi.txt', { method: 'POST', headers: { ...b.headers, origin: b.u, 'content-type': 'application/octet-stream' }, body: 'x'.repeat(100) })).json(); assert.ok(up.ok, up.error);
  const r = await b.moi({ text: 'đọc tệp này', files: [up.id], requestId: 'tep-0001' }); assert.equal(r.moi.state, 'xong', JSON.stringify(r)); assert.ok(arg(b.news()[0], '--prompt').startsWith('đọc tệp này\n\n' + SAY.hoi)); assert.match(arg(b.news()[0], '--prompt'), new RegExp(up.id)); assert.ok(!/media/.test(JSON.stringify(r)));
});
test('đọc danh sách lỗi hay chậm: trạng thái bot vẫn về, không có phòng nào bị dựng sai', async t => {
  const b = await boot(s => { s.psFail = true; }); t.after(b.close); const s = await b.get('/api/state'); assert.equal(s.ok, true); assert.deepEqual(s.duAnChat, []); assert.equal((await b.moi({ text: 'x', requestId: 'loi-0001' })).ok, false);
});
