// Hình tự thêm: game/assets/nhan-vat/<tên>/. Thêm một thư mục là thêm một nhân vật, không sửa mã.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { characters } from '../lib/looks.mjs';
import { DESKS, createOffice } from '../lib/office.mjs';
import { dressPage } from '../lib/pages.mjs';

const box = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nhan-vat-')), game = path.join(dir, 'game'), data = path.join(dir, 'du-lieu'); fs.mkdirSync(data); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const add = (ten, seat, files = ['dang.png', 'chan-dung.png', 'do-tren-ban.png']) => { const d = path.join(game, 'assets/nhan-vat', ten); fs.mkdirSync(d, { recursive: true }); for (const f of files) fs.writeFileSync(path.join(d, f), 'x'); if (seat) fs.writeFileSync(path.join(d, 'cho-ngoi.json'), seat); };
  return { dir, game, data, add, config: c => fs.writeFileSync(path.join(data, 'van-phong.json'), JSON.stringify(c)), seat: (...slugs) => Object.fromEntries(createOffice({ dir: data, game }).dress({ ok: true, bots: slugs.map(slug => ({ slug, name: slug })) }).bots.map(b => [b.slug, b.cho])) }; };

test('thiếu tệp hay khai sai thì bỏ qua; thêm hay sửa hình là trang có dấu bản mới', t => {
  const b = box(t), page = () => dressPage(b.game, '<html lang="vi"></html>').stamp, empty = page();
  assert.deepEqual(characters(b.game), []);
  b.add('ca-voi', '\uFEFF{"phong":"truyen-thong"}'); b.add('khong-can-phong'); b.add('thieu-hinh', null, ['dang.png']); b.add('json-hong', '{'); b.add('Tên lạ');
  assert.deepEqual(characters(b.game).map(c => [c.ten, c.phong, c.dang]), [['ca-voi', 'truyen-thong', 'dang.png'], ['khong-can-phong', null, 'dang.png']]);
  const one = page(); assert.notEqual(one, empty); fs.writeFileSync(path.join(b.game, 'assets/nhan-vat/ca-voi/dang.webp'), 'xx'); assert.equal(characters(b.game)[0].dang, 'dang.webp'); assert.notEqual(page(), one);
});
test('bot trùng tên thư mục thì tự mặc và ngồi đúng phòng; bot khác thì ghi "hinh"; phòng trong van-phong.json đứng trên', t => {
  const b = box(t); b.add('ca-voi', '{"phong":"truyen-thong"}');
  const s = b.seat('a', 'ca-voi'); assert.deepEqual([s['ca-voi'].hinh, s['ca-voi'].rieng, s['ca-voi'].dang, DESKS[s['ca-voi'].ban]], ['ca-voi', true, 'dang.png', 'truyen-thong']); assert.equal(s.a.rieng, undefined);
  b.config({ bot: { a: { hinh: 'ca-voi', mau: 90 }, 'ca-voi': { hinh: 'cu', phong: 'tu-van' }, c: { hinh: 'soc' } } }); const u = b.seat('a', 'ca-voi', 'c');
  assert.deepEqual([u.a.hinh, u.a.rieng, u.a.mau], ['ca-voi', true, 90]); assert.deepEqual([u['ca-voi'].hinh, u['ca-voi'].rieng, DESKS[u['ca-voi'].ban]], ['cu', undefined, 'tu-van']); assert.deepEqual([u.c.hinh, u.c.rieng], ['soc', undefined]);
});
test('thêm hình cho bot đang ngồi: không giành bàn của ai; bỏ thư mục thì về hình có sẵn', t => {
  const b = box(t), old = b.seat(...'abcdefghijkl'), at = Object.fromEntries(Object.entries(old).map(([k, v]) => [k, v.ban])), who = Object.keys(at).find(k => at[k] === 0);
  b.add(who, '{"phong":"truyen-thong"}'); const now = b.seat(...'abcdefghijkl'); assert.equal(DESKS[now[who].ban], 'truyen-thong'); for (const k of Object.keys(at)) if (k !== who) assert.equal(now[k].ban, at[k], k);
  fs.rmSync(path.join(b.game, 'assets/nhan-vat'), { recursive: true }); assert.equal(b.seat(...'abcdefghijkl')[who].rieng, undefined);
});
