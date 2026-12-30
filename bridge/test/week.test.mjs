// Thứ sáu: tổng kết tuần và hộp thư. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { meetingOf } from '../lib/projects.mjs';
import { askLetter, letterOf, weekLines, weekOf, weekPicks, writers } from '../lib/week.mjs';
import { startServer } from '../server.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-sau-')), H = 3600e3, D = 24 * H, now = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
const it = (number, title, ago, o = {}) => ({ number, title, status: 'done', updatedAt: now - ago, closedAt: now - ago, links: [], chat: { id: 'c' }, ...o }), bot = (id, o = {}) => ({ id, slug: id, name: id, items: [], done: [], ...o });
const pj = (id, o = {}) => ({ id, ten: id, trongTam: false, thuTu: 1, vuong: [], hang: [], la: { vang: false, last: now }, buoc: { kind: 'giao' }, dangLam: [], ...o }), txt = o => weekLines({ bots: [], gu: [], list: [], now, ...o }).map(l => l.id + ': ' + l.text);

test('mở từ 15 giờ thứ sáu đến hết chủ nhật; tên tuần giữ nguyên cả tuần', () => {
  const t = (d, h, m = 0) => weekOf(new Date(2027, 0, d, h, m).getTime()); // 1/1/2027 là thứ sáu
  assert.deepEqual([t(1, 14, 59).mo, t(1, 15).mo, t(2, 9).mo, t(3, 23, 59).mo, t(4, 0).mo], [false, true, true, true, false]); assert.deepEqual([t(1, 15).id, t(3, 23).id, t(4, 0).id], ['2027-01-01', '2027-01-01', '2027-01-08']); assert.equal(weekOf(new Date(2026, 11, 28).getTime()).id, '2027-01-01');
});
test('tối đa bốn dòng, đúng số thật; thiếu thì nói thiếu; việc riêng không nêu tên', () => {
  const l = txt({ bots: [bot('a', { done: [it(1, 'fix: Nút lưu', H), it(2, 'Cũ', 8 * D)] }), bot('ke', { rieng: true, done: [it(3, 'chuyện riêng', 1)] })], gu: [{ id: 'x', goc: 'g', luc: now - H, duoc: false, mon: 'Bìa', cau: 'Sai ý' }, { id: 'y', goc: 'g', luc: now - 2 * H, duoc: false, mon: 'Bìa', cau: 'Sai ý' }, { id: 'z', luc: now - 9 * D, duoc: false, mon: 'Cũ' }], list: [pj('Bếp', { vuong: [{ kind: 'still', text: 'Lọc', since: now - 5 * D, who: 'Dev' }] }), pj('Web', { vuong: [{ kind: 'err', text: 'x', since: now - H }], la: { loi: true } })], gaps: ['việc của 2 bot'] });
  assert.equal(l.length, 4); assert.equal(l[0], 'xong: 2 việc, mới nhất là "Nút lưu".'); assert.equal(l[1], 'lai: 1 món: "Bìa".'); assert.match(l[2], /^vuong: Bếp: "Lọc" đứng yên 5 ngày/); assert.equal(l[3], 'thieu: Chưa đọc được việc của 2 bot; kho mã của Web.'); assert.doesNotMatch(l.join(), /chuyện riêng/);
  assert.match(txt({})[1], /Chưa rõ/); assert.match(txt({ list: null }).at(-1), /tình trạng dự án/); assert.match(txt({ guError: 'hỏng' }).at(-1), /sổ gu/); assert.match(txt({ gu: [{ id: 'x', luc: now, duoc: true }] })[1], /Không món nào, trong 1 món/); assert.match(txt({ list: [pj('Lịch in', { la: { vang: true, last: now - 40 * D } })] })[2], /Lịch in đứng yên 40 ngày/);
  assert.match(txt({ bots: [bot('a', { done: Array.from({ length: 20 }, (_, i) => it(i, 'v', H)) })] })[0], /Ít nhất 20 việc/);
});
test('dự án sếp chọn dồn sức lên đầu họp sáng', () => {
  const list = [pj('A', { trongTam: true, vuong: [{ id: 'a', kind: 'err', text: 'lỗi', since: 1 }] }), pj('B', { vuong: [{ id: 'b', kind: 'still', text: 'chờ', since: 1, target: {} }] })]; assert.equal(meetingOf(list, now).lines[1].duAn, 'A'); list[1].don = true; assert.equal(meetingOf(list, now).lines[1].duAn, 'B'); assert.equal(weekPicks(list, [{ id: 'vuong', duAn: 'B' }])[0].id, 'B');
});
test('hộp thư: chỉ bot có việc trong tuần, tối đa sáu; thư phải dẫn việc có thật', () => {
  const l = writers([...Array.from({ length: 8 }, (_, i) => bot('b' + i, { done: [it(i + 1, 'v' + i, H)] })), bot('ranh'), bot('cu', { done: [it(9, 'x', 8 * D)] }), bot('nghi', { paused: true, done: [it(9, 'x', H)] }), bot('ke', { rieng: true, done: [it(1, 'x', H), it(2, 'y', H)] })], now); assert.equal(l.length, 6); assert.ok(l.every(w => /^b\d$/.test(w.botId)));
  const q = askLetter([{ n: 12, t: 'Báo cáo' }]); assert.match(q, /#12 Báo cáo/); assert.match(q, /không nhắn hay gọi bot/); assert.match(q, /chưa phải lời duyệt/);
  const read = letterOf([{ n: 12, t: 'Báo cáo' }]), say = (text, state = 'done') => read({ state, entries: [{ k: 'bot', text }] }, {}); assert.deepEqual(say('**Báo cáo** #12 hay mà chưa ai làm.'), { kieu: 'y', cau: 'Báo cáo #12 hay mà chưa ai làm.', dan: { n: 12, t: 'Báo cáo' } }); assert.equal(say('Việc #99 rất hay').dan, null); assert.equal(say('để em xem', 'working'), null); assert.ok(say('dài '.repeat(300)).cau.length <= 300);
});

const file = path.join(root, 's.json'), log = path.join(root, 'log'); Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
test('API: xem không gửi gì; hỏi hai lần chỉ một lượt; một bot lỗi thì gửi lại được; cảm ơn không gửi tin; chọn dự án được nhớ', async t => {
  const home = id => [{ id: 'h' + id, title: 'Home', home: true, lastActivityAt: now, lastTurn: { state: 'settled', at: 1, outcome: 'success' } }], s = { bots: ['A', 'B', 'C'].map((name, i) => ({ id: 'b' + i, name, agent: 'claude' })), chatsOf: { A: home(0), B: home(1), C: home(2) }, itemsOf: {}, doneOf: { A: [it(5, 'Bảng tin', H)], B: [it(6, 'Nút', H)] }, launchMany: true, unique: true, says: { A: 'Bảng tin #5 xong mà chưa ai đọc.' }, launchFail: ['B'] }, save = () => fs.writeFileSync(file, JSON.stringify(s)); save(); fs.writeFileSync(log, '');
  const box = fs.mkdtempSync(path.join(root, 'kho-')), srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, newsOf: async () => ({ ok: true, prs: [], commits: [], last: null }), sessionLogs: { roots: [] } }); t.after(() => new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }));
  const u = `http://127.0.0.1:${srv.port}`, h = { 'x-bridge-token': srv.token }, get = async (q = '?ke=1') => (await fetch(u + '/api/tuan' + q, { headers: h })).json(), act = async b => (await fetch(u + '/api/tuan', { method: 'POST', headers: { ...h, origin: u, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json(), n = () => fs.readFileSync(log, 'utf8').split('\n').filter(l => /"agent","(launch|send)"/.test(l)).length;
  let r = await get(); assert.deepEqual(r.ai.sort(), ['b0', 'b1']); assert.match(r.dong[0].text, /^2 việc/); assert.ok(r.chon.length); assert.equal(n(), 0); assert.equal((await act({ do: 'hoi', bots: ['b2'] })).ok, false, 'bot không có việc'); assert.equal((await act({ do: 'don', duAn: 'khong-co' })).ok, false);
  await act({ do: 'don', duAn: 'du-an-dau-tien' }); assert.equal((await get()).don, 'du-an-dau-tien'); await act({ do: 'xem' }); assert.equal((await get('')).xem, true);
  await Promise.all([act({ do: 'hoi', bots: ['b0', 'b1'] }), act({ do: 'hoi', bots: ['b0', 'b1'] })]); const until = async f => { for (let i = 0; i < 100; i++) { r = await get(); if (f(r)) return; await sleep(60); } assert.fail(JSON.stringify(r.thu)); };
  const g = id => r.thu.ghe.find(x => x.botId === id); await until(r => r.thu && g('b0').kieu === 'y' && g('b1').kieu === 'loi'); assert.equal(n(), 2); assert.deepEqual(g('b0').dan, { n: 5, t: 'Bảng tin' }); s.launchFail = []; s.says.B = 'Mọi thứ đều tốt.'; save(); await act({ do: 'lai', botId: 'b1' }); await until(() => g('b1').kieu === 'y'); assert.equal(g('b1').dan, null);
  const k = n(); await act({ do: 'da', botId: 'b0', y: 'cam-on' }); await act({ do: 'da', botId: 'b0', y: 'viec' }); assert.equal((await get()).thu.ghe.find(x => x.botId === 'b0').da, 'cam-on', 'trả lời một lần'); assert.equal(n(), k); assert.doesNotMatch(fs.readFileSync(path.join(box, 'thu-sau.json'), 'utf8'), /chưa ai đọc/, 'chữ bot viết không xuống đĩa');
  const st = await (await fetch(u + '/api/state', { headers: h })).json(); assert.ok(st.bots.flatMap(b => b.chats).filter(c => !c.home).every(c => c.repliedAt == null || c.repliedAt > now));
});
