// Chat với dự án: ghép kho, hai nhóm, đọc và nhắn tiếp, dấu trả lời mới, chat lạ bị từ chối. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { buildRooms, matchRepos, noPath } from '../lib/project-rooms.mjs';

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

test('ghép kho: theo tên kho GitHub, rồi theo thư mục; kho lạ và dự án không có kho thì không có phòng', async t => {
  const m = matchRepos([{ id: 'a', path: 'D:/x', gitRemoteIdentity: { canonicalKey: 'github.com/chu/top-bep' } }, { id: 'b', path: 'd:\\MA\\Lop Hoc' }, { id: 'c', path: 'D:/ma/lop hoc 2' }, { id: 'd', path: 'D:/ma/lop hoc', kind: 'folder' }], BOOK.duAn);
  assert.deepEqual([...m], [['a', 'bep'], ['b', 'lop']]);
  assert.equal(buildRooms({ projects: BOOK.duAn, repos: [], rows: [] }).size, 0);
  const b = await boot(); t.after(b.close); assert.deepEqual((await b.rooms()).map(r => [r.duAn, r.id]), [['bep', 'du-an.bep'], ['lop', 'du-an.lop']]);
  b.s.repos.push({ id: 'k4', path: 'D:/ma/thiep', name: 'thiep', remote: 'chu/thiep' }); b.save(); const f = path.join(b.box, 'du-an.json'), book = JSON.parse(fs.readFileSync(f)); book.duAn[2].kho = ['chu/thiep']; fs.writeFileSync(f, JSON.stringify(book));
  assert.ok(!(await b.room('thiep')), 'chưa đọc lại danh sách kho');
});
test('hai nhóm: chat của sếp ở mọi bản làm việc, worker của bot có tên bot; không có gì của hai bot riêng, nhà của bot, kho lạ; không lộ đường dẫn, nhánh, mã kho', async t => {
  const b = await boot(); t.after(b.close); await b.known(); const r = await b.room();
  assert.deepEqual(r.chats.filter(c => !c.by).map(c => c.id).sort(), [1, 2, 3, 4].map(id)); assert.deepEqual(r.chats.filter(c => c.by).map(c => [c.id, c.by]), [[id(21), 'B']]);
  assert.deepEqual(r.works.map(k => [k.id, k.bot, k.state, k.open]).sort(), [[id(20), 'B', 'run', true], [id(22), 'B', 'done', false]], 'việc xong 3 ngày trước không hiện');
  assert.equal(r.chats.find(c => c.id === id(2)).title, 'Sửa bang.xlsx giúp'); assert.equal(r.chats.find(c => c.id === id(3)).running, true);
  const all = JSON.stringify(await b.rooms()); assert.ok(!/BI MAT|Mồ côi|Kho lạ|Nhà của/.test(all), all); assert.ok(!/[A-Za-z]:[\\/]|nhanh-|"k1"|nhap-1|cua-bot|github/.test(all), all);
  assert.equal((await b.get('/api/state')).bots.length, 3, 'dự án không lẫn vào danh sách bot'); assert.equal(noPath('xem \\\\may\\o dia\\a.md và C:/x/y z/b.txt'), 'xem a.md và b.txt');
});
test('đọc và nhắn tiếp đúng chat; chat dự án khác, chat nhà bot, chat bí mật, dự án lạ đều bị từ chối; không mở chat mới qua đường gửi thường', async t => {
  const b = await boot(s => { s.transcripts[id(1)] = { entries: [{ kind: 'message', role: 'assistant', text: 'Có 3 món.' }] }; }); t.after(b.close); await b.known();
  const read = (r, c) => b.get(`/api/chat?botId=${r}&chatId=${c}`), send = (r, c, text, n) => b.post('/api/send', { botId: r, chatId: c, text, requestId: 'gui-' + n });
  assert.match(JSON.stringify((await read('du-an.bep', id(1))).entries), /Có 3 món/);
  const r = await send('du-an.bep', id(1), 'tiếp nhé', 'mot'); assert.equal(r.ok, true, r.error); assert.deepEqual(b.cmd('agent send').map(a => [a[2], arg(a, '--text')]), [['orca_session_id:' + id(1), 'tiếp nhé']]);
  assert.equal((await send('du-an.bep', id(1), 'tiếp nhé', 'hai')).duplicate, true, 'bấm trùng');
  for (const [i, [room, c]] of [['du-an.bep', id(5)], ['du-an.bep', id(10)], ['du-an.bep', id(30)], ['du-an.bep', id(32)], ['du-an.bep', id(33)], ['du-an.bep', id(12)], ['du-an.bep', id(34)], ['du-an.bep', id(35)], ['du-an.bep', id(36)], ['du-an.bep', id(6)], ['du-an.thiep', id(1)], ['du-an.la', id(1)], ['b1', id(1)]].entries()) {
    assert.equal((await read(room, c)).ok, false, room + c); assert.equal((await send(room, c, 'lạ', 'la' + i)).ok, false, room + c);
  }
  assert.match((await send('du-an.bep', 'new', 'mở', 'moi')).error, /ô Chat mới/); assert.equal((await b.post('/api/open', { botId: 'du-an.bep', chatId: id(1) })).ok, false);
  assert.equal(b.cmd('agent send').length, 1); assert.equal(b.news().length, 0);
});
test('chat đang chạy thì tin nằm trong hàng giữ, rảnh thì gửi', async t => {
  const b = await boot(); t.after(b.close); await b.known();
  const r = await b.post('/api/send', { botId: 'du-an.bep', chatId: id(3), text: 'đợi nhé', requestId: 'giu-01' }); assert.equal(r.held, true, r.error); assert.equal(b.cmd('agent send').length, 0);
  b.s.stateOf = { [id(3)]: 'done' }; b.save(); assert.ok(await till(() => b.cmd('agent send').length === 1));
});
test('worker của bot mở từ sổ dự án: đi bằng bot đã giao, đang mở thì nhắn được, đã đóng thì chỉ đọc', async t => {
  const b = await boot(s => { s.transcripts[id(22)] = { entries: [{ kind: 'message', role: 'assistant', text: 'Kết quả đây' }] }; }); t.after(b.close); await b.known();
  const m = (c, n) => b.post('/api/send', { botId: 'du-an.bep', chatId: c, text: 'nhanh lên', requestId: 'con-' + n, now: true });
  assert.equal((await m(id(20), 'mot')).ok, true); assert.equal((await b.post('/api/send', { botId: 'b1', chatId: id(20), text: 'nhanh lên', requestId: 'con-khac', now: true })).duplicate, true, 'cùng chữ từ sổ của bot là một tin');
  assert.match(JSON.stringify((await b.get(`/api/chat?botId=du-an.bep&chatId=${id(22)}`)).entries), /Kết quả đây/); assert.match((await m(id(22), 'hai')).error, /đã đóng/); { const r = await b.post('/api/send', { botId: 'du-an.lop', chatId: id(20), text: 'x', requestId: 'con-sai' }); assert.equal(r.ok, false, JSON.stringify(r)); }
});
test('trả lời mới và đang chờ sếp: có giờ trả lời, có cờ chờ; chat vừa đóng thì vẫn đọc nốt được, không nhắn được', async t => {
  const b = await boot(); t.after(b.close); await b.known(); let c = (await b.room()).chats.find(c => c.id === id(1)); const was = c.repliedAt; assert.ok(was);
  b.s.trees[0].agents[0].repliedAt = Date.now(); b.s.stateOf = { [id(3)]: 'waiting' }; b.save();
  assert.ok(await till(async () => { const r = await b.room(); return r.chats.find(c => c.id === id(1)).repliedAt > was && r.chats.find(c => c.id === id(3)).waiting; }, 20000));
  b.s.trees[0].agents.shift(); b.save(); assert.ok(await till(async () => (await b.room()).closed.some(c => c.id === id(1)), 20000));
  assert.equal((await b.get(`/api/chat?botId=du-an.bep&chatId=${id(1)}`)).ok, true); assert.equal((await b.post('/api/send', { botId: 'du-an.bep', chatId: id(1), text: 'x', requestId: 'dong-1' })).ok, false);
});


test('bot riêng: vừa mở cầu nối chưa ai xem trang cũng đã kín; đổi cờ "rieng" lúc đang chạy thì chat từng hiện không còn, cả ở phần vừa đóng', async t => {
  const b = await boot(); t.after(b.close);
  for (const c of [30, 34]) assert.equal((await b.get(`/api/chat?botId=du-an.bep&chatId=${id(c)}`)).ok, false, 'chưa đọc /api/state: ' + c);
  await b.known(); assert.ok((await b.room()).chats.some(c => c.by === 'B'));
  fs.writeFileSync(path.join(b.box, 'van-phong.json'), JSON.stringify({ bot: { ...PRIVATE.bot, B: { rieng: true } } }));
  assert.ok(await till(async () => { const r = await b.room(); return !r.works.length && !r.chats.some(c => c.by); }, 20000));
  assert.ok(!/Bot mở hộ|Làm phần|Vừa xong/.test(JSON.stringify(await b.rooms())), JSON.stringify(await b.rooms()));
  assert.equal((await b.get(`/api/chat?botId=du-an.bep&chatId=${id(21)}`)).ok, false);
});
