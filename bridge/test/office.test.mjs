// Xếp chỗ cho bot của người lạ: 1, 5, 16, 19, 40 bot; cùng một bot luôn cùng một hình; cấu hình sửa tay; cấu hình hỏng. Không chạm Orca.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESKS, LOOKS, PLACES, arrange, createOffice } from '../lib/office.mjs';
import { RESERVE } from '../lib/looks.mjs';
import { slugify } from '../lib/derive.mjs';

const box = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vp-cho-')), root = path.join(import.meta.dirname, '../..');
const ODD = ['Zorblax', 'Ông Kẹ 7', 'mr. 猫', '🦊 Fox', 'QUẢN GIA', 'a', 'Bot số 1', 'Bot số 2', 'x_y-z', 'Ñandú', 'Привет', 'Cô Ba', 'Rất là dài tên của một con bot nọ', '123', 'e-mail', 'Tí', 'Tèo', 'Sửu', 'Dần', 'Mão'];
const crew = n => ODD.slice(0, n).map(name => ({ id: 'id-' + name, name, slug: slugify(name) }));
const state = bots => ({ ok: true, bots });
const view = s => Object.fromEntries(s.bots.map(b => [b.slug, b.cho && `${b.cho.ban}/${b.cho.hinh}/${b.cho.mau}`]));

test('1, 5, 12, 16 bot tên lạ: ai cũng có bàn riêng và hình riêng', () => {
  for (const n of [1, 5, 12, 16]) {
    const { seats } = arrange(crew(n)), all = [...seats.values()];
    assert.equal(all.length, n); assert.equal(new Set(all.map(s => s.ban)).size, n, 'mỗi bot một bàn'); assert.equal(new Set(all.map(s => s.hinh + s.mau)).size, n, 'không ai trùng hình và màu');
    if (n <= 12) assert.ok(all.every(s => s.ban < 12 && s.mau === null), 'chưa quá 12 thì ngồi bàn sẵn có, hình gốc');
    assert.equal(all.filter(s => RESERVE.includes(s.hinh)).length, Math.max(0, n - 12), 'hết 12 hình thì tới hình dự bị'); assert.ok(all.every(s => s.mau === null && s.ban < DESKS.length));
  }
});
test('đông hơn: 19 bàn, rồi chỗ đứng, rồi mới hết chỗ; quá 16 bot thì dùng lại hình, đổi màu, không ai trùng', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ name: 'Bot ' + i, slug: 'bot-' + i })), of = n => createOffice({ dir: box() }).dress(state(many.slice(0, n))).bots.map(b => b.cho);
  const at19 = of(19), at20 = of(20), at40 = of(40); assert.ok(at19.every(c => c.ban < DESKS.length)); assert.equal(at20.filter(c => c.ban >= DESKS.length).length, 1);
  assert.equal(at40.filter(Boolean).length, PLACES); assert.equal(new Set(at40.filter(Boolean).map(c => c.ban)).size, PLACES); assert.equal(new Set(at20.map(c => c.hinh + c.mau)).size, 20);
});
test('bot vào sau: có giờ vào để treo biển Mới, mở lại vẫn giờ đó; lần mở đầu tiên thì không ai là mới; bị xoá rồi tạo lại thì là mới', () => {
  const dir = box(), first = createOffice({ dir }).dress(state(crew(5))); assert.ok(first.bots.every(b => b.cho.tu === undefined));
  const o = createOffice({ dir }), s = o.dress(state(crew(6))), late = s.bots[5].cho; assert.ok(Date.now() - late.tu < 5000); assert.ok(s.bots.slice(0, 5).every(b => b.cho.tu === undefined));
  o.dress({ ok: true, bots: [] }); assert.equal(createOffice({ dir }).dress(state(crew(6))).bots[5].cho.tu, late.tu, 'danh sách trống không phải là đã xoá');
  const book = () => JSON.parse(fs.readFileSync(dir + '/cho-ngoi.json', 'utf8')); o.dress(state(crew(5))); assert.equal(book()[crew(6)[5].slug].vang, true);
  const b = book(); b[crew(6)[5].slug].tu = 5; fs.writeFileSync(dir + '/cho-ngoi.json', JSON.stringify(b)); const again = createOffice({ dir }).dress(state(crew(6))).bots[5].cho; assert.ok(again.tu > 5); assert.deepEqual([again.ban, again.hinh], [late.ban, late.hinh]); assert.equal(book()[crew(6)[5].slug].vang, undefined);
});
test('người đứng thì đứng yên một chỗ khi có người mới; có bàn trống thì được ngồi', () => {
  const list = n => Array.from({ length: n }, (_, i) => ({ slug: 'm' + String(i).padStart(2, '0') })), a = arrange(list(21)), stand = r => [...r.seats].filter(([, s]) => s.ban >= DESKS.length).map(([k, s]) => k + s.ban);
  const b = arrange([{ slug: 'a' }, ...list(21)], {}, a.book); assert.deepEqual(stand(b).filter(k => k[0] === 'm').sort(), stand(a).sort()); assert.equal(stand(b).length, 3);
  assert.equal(stand(arrange(list(21).slice(1), {}, a.book)).length, 1);
});
test('cùng một bot luôn cùng bàn cùng hình: mở lại, đổi thứ tự, thêm bot, bớt bot rồi thêm lại', () => {
  const dir = box(), first = view(createOffice({ dir }).dress(state(crew(5)))), same = (s, why) => { for (const k of Object.keys(first)) if (k in s) assert.equal(s[k], first[k], why + ': ' + k); };
  same(view(createOffice({ dir }).dress(state(crew(5).reverse()))), 'đổi thứ tự');
  const o = createOffice({ dir }); same(view(o.dress(state(crew(16)))), 'thêm 11 bot'); same(view(o.dress(state(crew(2)))), 'bớt còn 2'); same(view(o.dress(state(crew(9)))), 'thêm lại');
  same(view(createOffice({ dir }).dress(state(crew(5)))), 'mở lại lần nữa');
  assert.deepEqual(view(createOffice({ dir: box() }).dress(state(crew(5)))), first, 'máy khác, cùng danh sách bot: xếp y như nhau');
});
test('Orca lỗi hay chưa đọc được: không xếp lại, không ghi sổ', () => {
  const dir = box(), o = createOffice({ dir }); o.dress({ ok: false, bots: [] }); o.dress(state([])); assert.equal(fs.existsSync(dir + '/cho-ngoi.json'), false);
});
test('sửa cấu hình lúc đang chạy: đúng phòng, hình, tên, dự án; viết tên có dấu cũng nhận', () => {
  const dir = box(), file = dir + '/van-phong.json', o = createOffice({ dir }), bots = crew(5); o.dress(state(bots)); assert.equal(o.projects(), null);
  fs.writeFileSync(file, JSON.stringify({ congTy: { ten: 'Nhà Cú' }, truongNhom: 'Quản gia', bot: { 'Quản gia': { ten: 'Bác Tư', phong: 'giam-doc', hinh: 'thu-ky' }, zorblax: { phong: 'tu-van', hinh: 'meo', mau: 400 } }, duAn: [{ id: 'a', ten: 'A' }] }));
  const s = o.dress(state(bots)), by = n => s.bots.find(b => b.slug === n); assert.deepEqual([s.congTy.ten, s.congTy.bien, s.truongNhom], ['Nhà Cú', 'NHÀ CÚ', 'quan-gia']);
  assert.deepEqual([by('quan-gia').ten, DESKS[by('quan-gia').cho.ban], by('quan-gia').cho.hinh], ['Bác Tư', 'giam-doc', 'thu-ky']); assert.deepEqual([DESKS[by('zorblax').cho.ban], by('zorblax').cho.hinh, by('zorblax').cho.mau], ['tu-van', 'meo', 40]);
  assert.equal(new Set(s.bots.map(b => b.cho.ban)).size, 5); assert.equal(o.projects().length, 1);
});
test('tên có chữ Đ: Orca đặt thư mục thiếu chữ đ, viết tên hiện hay tên thư mục trong cấu hình đều nhận; nhắc bot không có thì báo', () => {
  for (const key of ['Đăng bài', 'dang bai', 'ang-bai']) {
    const dir = box(), said = [], real = console.log; fs.writeFileSync(dir + '/van-phong.json', JSON.stringify({ truongNhom: key, bot: { [key]: { ten: 'Cô Tư', phong: 'giam-doc', hinh: 'tho' }, 'Bot ma': { hinh: 'cu' } }, duAn: [{ id: 'a', ten: 'A', bot: key, botMa: null }] }));
    const o = createOffice({ dir }); console.log = x => said.push(x); const s = o.dress(state([{ name: 'Đăng bài', slug: 'ang-bai' }])); console.log = real;
    assert.deepEqual([s.truongNhom, s.bots[0].ten, DESKS[s.bots[0].cho.ban], s.bots[0].cho.hinh, o.projects()[0].bot, o.projects()[0].botMa], ['ang-bai', 'Cô Tư', 'giam-doc', 'tho', 'ang-bai', null], key); assert.match(said.join(), /bot-ma: không thấy bot nào tên này/);
  }
});
test('cấu hình hỏng hoặc ghi sai: báo, không ghi đè, vẫn chạy', () => {
  const dir = box(), file = dir + '/van-phong.json'; fs.writeFileSync(file, '{ "bot": {,}'); const real = console.error; console.error = () => {}; const o = createOffice({ dir }), s = o.dress(state(crew(5))); console.error = real;
  assert.match(s.loiCauHinh, /hỏng/); assert.equal(s.bots.filter(b => b.cho).length, 5); assert.equal(fs.readFileSync(file, 'utf8'), '{ "bot": {,}');
  const { seats, notes } = arrange(crew(1), { zorblax: { phong: 'ho-boi', hinh: 'voi' } }); assert.equal(seats.size, 1); assert.equal(notes.length, 2);
});
test('tệp mẫu kèm chú thích đọc được và dùng được nguyên xi', () => {
  const dir = box(); fs.copyFileSync(path.join(root, 'van-phong.mau.json'), dir + '/van-phong.json');
  const o = createOffice({ dir }), names = ['Tho code', 'Thu ky'], s = o.dress(state(names.map(name => ({ name, slug: slugify(name) }))));
  assert.equal(s.loiCauHinh, null); assert.deepEqual(s.bots.map(b => [b.ten, DESKS[b.cho.ban], b.cho.hinh]), [['Thợ code', 'ky-thuat', 'tai-nghe'], ['Thư ký', 'giam-doc', 'thu-ky']]); assert.ok(o.projects().filter(p => p.id).length >= 1);
});
