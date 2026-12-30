// Thăng chức: đủ 10 lần liền mới đề nghị, đề nghị một lần, làm lại là tự rút. node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ALWAYS, promotions, streak, withdraw } from '../lib/promotion.mjs';
import { createReception } from '../lib/reception.mjs';
import { createTasteBook } from '../lib/taste-book.mjs';
import { PROJECTS } from '../fake/tiem-mau.mjs';

const g = (i, o = {}) => ({ id: 'g' + i, luc: 1000 + i, botId: 'b1', duAn: 'bep', loai: 'giao diện', duoc: true, mon: 'm', cau: 'Dùng được', goc: 'g' + i, ...o }), ten = (n, o) => Array.from({ length: n }, (_, i) => g(i, o));
const who = { nameOf: id => ({ b1: 'QA', b2: 'Dev' })[id] ?? null, projectOf: id => ({ bep: 'Bếp', 'lop-hoc': 'Lớp học' })[id] ?? null }, P = (gu, thang) => promotions({ gu, thang }, who);
test('đủ 10 lần liền, cùng bot, cùng dự án; 9 lần, có một lần làm lại, chưa rõ dự án, việc riêng thì không', () => {
  assert.equal(P(ten(10)).moi.length, 1); assert.equal(P(ten(9)).moi.length, 0); assert.equal(P([...ten(9), g(20, { duoc: false })]).moi.length, 0); assert.equal(P([...ten(5), g(5, { duoc: false }), ...ten(5).map((x, i) => ({ ...x, luc: 2000 + i }))]).moi.length, 0);
  assert.equal(P([g(-1, { duoc: false }), ...ten(10)]).moi.length, 1, 'lỗi cũ trước đó không tính'); assert.equal(P([...ten(5), ...ten(5, { duAn: 'lop-hoc' })]).moi.length, 0); assert.equal(P([...ten(5), ...ten(5, { botId: 'b2' })]).moi.length, 0);
  for (const o of [{ duAn: null }, { duAn: 'khong' }, { rieng: true }, { duAn: 'da-xoa' }, { botId: 'bot-da-xoa' }]) assert.equal(P(ten(10, o)).moi.length, 0, JSON.stringify(o));
  const [m] = P(ten(10)).moi; assert.match(m.cau, /^QA được tự làm rồi báo sau trong dự án Bếp, với các món giao diện/); assert.ok(m.cau.endsWith(ALWAYS)); assert.equal(P([...ten(10), ...ten(10, { botId: 'b2' })]).moi.length, 1, 'mỗi lúc một đề nghị');
});
test('đề nghị một lần; từng bấm Chưa thì vẫn cho được trong sổ gu; rút rồi thì đếm lại từ đầu', () => {
  assert.deepEqual([P(ten(10), { 'b1|bep': { tt: 'thoi', luc: 1 } }).moi.length, P(ten(10), { 'b1|bep': { tt: 'thoi', luc: 1 } }).cho.length], [0, 1]);
  const raw = { gu: ten(10), thang: { 'b1|bep': { tt: 'duoc', luc: 1500, cau: 'c' } } }; assert.equal(P(raw.gu, raw.thang).co.length, 1); assert.equal(withdraw(raw, 'b2', 'bep', 3000), false); assert.equal(withdraw(raw, 'b1', 'bep', 3000), true); assert.equal(withdraw(raw, 'b1', 'bep', 3001), false);
  assert.equal(streak(raw, 'b1', 'bep'), null); raw.gu.push(...ten(10).map((x, i) => ({ ...x, luc: 4000 + i }))); assert.equal(P(raw.gu, raw.thang).moi.length, 1);
});
test('sổ và API: ghi mục Được tự quyết cho bot đọc, rút thì ghi là đã rút, làm lại tự rút và báo, chưa đủ thì chối', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-thang-')), now = Date.now(), b = createTasteBook({ dir }); b.change(raw => { raw.gu = ten(10).map(x => ({ ...x, luc: now - 1e6 + x.luc })); }); const bots = [{ id: 'b1', slug: 'qa', name: 'QA', items: [], chats: [{ id: 'c1' }], done: [1, 2].map(n => ({ number: n, title: 'Bếp: món ' + n, status: 'done', updatedAt: now - n, closedAt: now - n, chat: { id: 'c1' }, links: [], closeNote: 'x' })) }];
  const collector = { getState: async () => ({ ok: true, bots: bots.map(b => ({ ...b, asks: [] })) }), facts: () => ({ bots }) }, r = createReception({ collector, dir, listed: () => PROJECTS, held: { snapshot: () => ({ giu: [] }) }, facts: { run() {}, chats: new Map(), stuck: () => [], tired: () => [], planned: null, busy: false } }), md = () => fs.readFileSync(path.join(dir, 'so-gu.md'), 'utf8');
  const a = await r.read(); assert.equal(a.thang.moi[0].botId, 'b1'); assert.doesNotMatch(md(), /tự quyết/); assert.equal((await r.write({ do: 'thang', botId: 'b1', duAn: 'lop-hoc', y: 'duoc' })).ok, false);
  const c = await r.write({ do: 'thang', botId: 'b1', duAn: 'bep', y: 'duoc' }); assert.deepEqual([c.thang.moi.length, c.thang.co.length], [0, 1]); assert.match(md(), /## Được tự quyết[^]*QA được tự làm rồi báo sau[^]*vẫn phải hỏi/); await r.write({ do: 'thang', botId: 'b1', duAn: 'bep', y: 'thoi' }); assert.equal((await r.read()).thang.co.length, 1, 'máy kia bấm Chưa muộn không huỷ');
  const [m1, m2] = a.mon; assert.equal((await r.write({ do: 'nhan', key: m1.key, y: 'dung' })).rut, undefined); const d = await r.write({ do: 'nhan', key: m2.key, y: 'sai' }); assert.equal(d.rut.ten, 'QA'); assert.equal(d.thang.co.length, 0); assert.match(md(), /ĐÃ RÚT, từ nay phải hỏi lại: QA/); assert.equal((await r.write({ do: 'nhan', key: m2.key, y: 'sai' })).rut, undefined, 'bấm hai lần báo một lần');
});
test('mục cho bot đọc: luôn phải hỏi khi gộp mã, đưa lên web; SOUL.md đứng trên; bot bị xoá thì dòng của nó biến mất nhưng vẫn rút được', async () => {
  assert.equal(ALWAYS, 'Tiền, xoá dữ liệu, gộp mã, đưa lên web, đăng công khai, đổi máy chủ, gửi tin cho người ngoài thì vẫn phải hỏi.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-thang-')); createTasteBook({ dir }).change(raw => { raw.gu = ten(10); raw.thang = { 'b1|bep': { tt: 'duoc', luc: Date.now(), cau: 'QA được tự làm. ' + ALWAYS } }; });
  let bots = [{ id: 'b1', slug: 'qa', name: 'QA', items: [], chats: [], done: [] }]; const collector = { getState: async () => ({ ok: true, bots: bots.map(b => ({ ...b, asks: [] })) }), facts: () => ({ bots }) }, md = () => fs.readFileSync(path.join(dir, 'so-gu.md'), 'utf8');
  const r = createReception({ collector, dir, listed: () => PROJECTS, held: { snapshot: () => ({ giu: [] }) }, facts: { run() {}, chats: new Map(), stuck: () => [], tired: () => [], planned: null, busy: false } });
  assert.equal((await r.read()).thang.co[0].mat, false); assert.match(md(), /Luật riêng trong SOUL\.md của bạn vẫn đứng trên mục này\.\n\n- /);
  bots = []; assert.equal((await r.read()).thang.co[0].mat, false, 'danh sách trống là chưa đọc được'); assert.match(md(), /Được tự quyết/);
  bots = [{ id: 'b9', slug: 'qa', name: 'QA', items: [], chats: [], done: [] }]; assert.equal((await r.read()).thang.co[0].mat, true); assert.doesNotMatch(md(), /tự quyết|QA được/);
  const x = await r.write({ do: 'rut', botId: 'b1', duAn: 'bep' }); assert.equal(x.ok, true); assert.equal(x.thang.co.length, 0);
});
