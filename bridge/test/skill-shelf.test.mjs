// Tủ sách nghề: đọc thư mục skill. node --test (chỉ dùng sách mẫu và thư mục tạm)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createShelf, readTable } from '../lib/skill-shelf.mjs';
import { startServer } from '../server.mjs';

const slash = p => p.replaceAll('\\', '/');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-tu-'));
const HEAD = '| Phòng | Skill | Tên sách | Gọi khi | Bạn nhận được | Hợp với | Đã dùng thật |\n|---|---|---|---|---|---|---|\n';
const skill = (name, description = 'Mô tả ' + name, title = 'Tên ' + name) => `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${title}\n\nBước một.\n`;
const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
/** Một tủ riêng: trả { dir, books, read }. */
function box(files, config) {
  const dir = fs.mkdtempSync(path.join(root, 'k-')), books = path.join(dir, 'sach');
  fs.mkdirSync(books);
  for (const [f, t] of Object.entries(files)) write(path.join(books, f), t);
  write(path.join(dir, 'tu-sach.json'), config ?? JSON.stringify({ thuMuc: books }));
  const shelf = createShelf({ dir });
  return { dir, books, read: q => shelf.read(q) };
}
const ids = r => r.phong.flatMap(p => p.sach.map(s => s.id));

test('không có tu-sach.json thì bày sách mẫu: 4 cuốn, 3 phòng', () => {
  const r = createShelf({ dir: fs.mkdtempSync(path.join(root, 'trong-')) }).read();
  assert.equal(r.mau, true); assert.deepEqual(r.loi, []); assert.deepEqual(r.phong.map(p => [p.ten, p.sach.length]), [['Bếp', 2], ['Bán hàng', 1], ['Quản lý', 1]]);
});

test('đọc bảng theo tên cột; thiếu cột, đảo cột, thư mục không có SKILL.md, cuốn chưa có dòng', () => {
  const b = box({
    'README.md': '# x\n\n| Tên sách | `Skill` | Phòng |\n|:--|--|--:|\n| **Nướng bánh** | `nuong` | Bếp |\n| Không có | `vang` | Bếp |\n',
    'nuong/SKILL.md': skill('nuong'), 'la/SKILL.md': skill('la', '"Gói \'quà\' Tết."', 'Gói quà'), 'gap/SKILL.md': '---\nname: gap\ndescription: >-\n  Dòng một\n  dòng hai\n---\nkhông có tiêu đề\n', 'cong-cu/a.ps1': 'x',
  });
  const r = b.read(); assert.deepEqual(r.loi, []); assert.equal(r.mau, false);
  assert.deepEqual(r.phong.map(p => p.ten), ['Bếp', 'Chưa xếp phòng']); assert.deepEqual(ids(r), ['nuong', 'gap', 'la']);
  const [n] = r.phong[0].sach; assert.deepEqual([n.ten, n.dungKhi, n.nhan, n.hopVoi, n.daDung], ['Nướng bánh', 'Mô tả nuong', '', [], false]);
  const [g, l] = r.phong[1].sach; assert.deepEqual([g.ten, g.dungKhi], ['gap', 'Dòng một dòng hai']); assert.deepEqual([l.ten, l.dungKhi], ['Gói quà', "Gói 'quà' Tết."]);
  assert.ok(!('file' in n) && !('body' in n), 'danh sách không kèm đường dẫn hay chữ');
});

test('một cuốn: chữ và đường dẫn đầy đủ do cầu nối tra; đọc lại thư mục mỗi lần', () => {
  const b = box({ 'README.md': HEAD + '| Bếp | `a` | Sách A | khi | được | truong-nhom, Sai Tên, soi-loi | Rồi |\n', 'a/SKILL.md': skill('a') });
  const r = b.read({ cuon: 'a' }); assert.equal(r.ok, true); assert.equal(r.duongDan, slash(path.join(b.books, 'a', 'SKILL.md'))); assert.match(r.noiDung, /Bước một/); assert.doesNotMatch(r.noiDung, /description:/);
  assert.deepEqual([r.sach.hopVoi, r.sach.daDung], [['truong-nhom', 'soi-loi'], true]);
  write(path.join(b.books, 'b/SKILL.md'), skill('b')); assert.deepEqual(ids(b.read()), ['a', 'b']);
  fs.rmSync(path.join(b.books, 'a'), { recursive: true }); assert.equal(b.read({ cuon: 'a' }).ok, false);
});

test('tên lạ không đọc được ra ngoài thư mục', () => {
  const b = box({ 'a/SKILL.md': skill('a'), 'Ten_La/SKILL.md': skill('x') });
  write(path.join(b.dir, 'ngoai/SKILL.md'), skill('bi-mat'));
  for (const cuon of ['..', '../ngoai', '..\\ngoai', 'a/../../ngoai', 'C:', '', 'A', 'x'.repeat(65)]) assert.equal(b.read({ cuon }).ok, false, cuon);
  const r = b.read(); assert.deepEqual(ids(r), ['a']); assert.match(r.loi.join(), /Ten_La.*đặt tên không đúng/);
  fs.symlinkSync(path.join(b.dir, 'ngoai'), path.join(b.books, 'loi-ra'), 'junction');
  const s = b.read(); assert.deepEqual(ids(s), ['a']); assert.match(s.loi.join(), /loi-ra.*trỏ ra ngoài/); assert.match(b.read({ cuon: 'loi-ra' }).error, /trỏ ra ngoài/);
});

test('cả thư mục sách là đường nối (junction) thì vẫn đọc được', () => {
  const b = box({ 'a/SKILL.md': skill('a') }), noi = path.join(b.dir, 'noi');
  fs.symlinkSync(b.books, noi, 'junction'); write(path.join(b.dir, 'tu-sach.json'), JSON.stringify({ thuMuc: noi }));
  assert.deepEqual(ids(b.read()), ['a']); assert.equal(b.read({ cuon: 'a' }).duongDan, slash(path.join(noi, 'a', 'SKILL.md')));
});

test('tệp hỏng, quá lớn, trống: một câu rõ, cuốn khác vẫn bày', () => {
  const b = box({ 'tot/SKILL.md': skill('tot'), 'nhi-phan/SKILL.md': 'a\0b', 'lon/SKILL.md': 'x'.repeat(300 * 1024), 'trong/SKILL.md': '---\nname: t\n---\n', 'ma-la/SKILL.md': Buffer.from([0xc3, 0x28]) });
  fs.mkdirSync(path.join(b.books, 'la-thu-muc/SKILL.md'), { recursive: true });
  const r = b.read(), all = r.loi.join('\n'); assert.deepEqual(ids(r), ['tot']);
  for (const [id, why] of [['nhi-phan', /không phải tệp chữ/], ['lon', /lớn quá 200 KB/], ['trong', /trống/], ['ma-la', /UTF-8/], ['la-thu-muc', /không đọc được/]]) assert.match(all.split('\n').find(l => l.includes(`"${id}"`)) ?? '', why, id);
  assert.match(b.read({ cuon: 'lon' }).error, /lớn quá/);
});

test('bảng sai, README hỏng, không có README', () => {
  const a = box({ 'README.md': 'không có bảng nào', 'a/SKILL.md': skill('a') }).read(); assert.match(a.loi[0], /Chưa thấy bảng sách/); assert.deepEqual(a.phong[0].ten, 'Chưa xếp phòng');
  const b = box({ 'README.md': HEAD + '| Bếp | ../x | Sai |\n| Bếp |\n| Bếp | `a` | A |\n| Kho | `a` | A lần hai |\n', 'a/SKILL.md': skill('a') }).read(); assert.match(b.loi[0], /3 dòng không đọc được/); assert.equal(b.phong[0].sach[0].ten, 'A');
  const c = box({ 'README.md': 'x'.repeat(300 * 1024), 'a/SKILL.md': skill('a') }).read(); assert.match(c.loi[0], /README\.md: lớn quá/); assert.deepEqual(ids(c), ['a']);
  assert.deepEqual(box({ 'a/SKILL.md': skill('a') }).read().loi, []);
  assert.equal(readTable('| a | b |\n|---|---|\n| 1 | 2 |').found, false);
});

test('tủ trống, thư mục mất, tu-sach.json hỏng hoặc sai', () => {
  assert.deepEqual(box({}).read(), { ok: true, phong: [], loi: [], mau: false });
  const b = box({ 'a/SKILL.md': skill('a') }); fs.rmSync(b.books, { recursive: true }); assert.match(b.read().loi[0], /Không thấy thư mục sách/); assert.deepEqual(b.read().phong, []);
  assert.match(box({}, '{hỏng').read().loi[0], /bị hỏng/);
  for (const c of ['{}', '{"thuMuc": "tuong/doi"}', '{"thuMuc": 5}', 'null']) assert.match(box({}, c).read().loi[0], /chưa ghi đúng|bị hỏng/, c);
  assert.deepEqual(ids(box({ 'a/SKILL.md': skill('a') }).read()), ['a']);
});

test('API: chỉ đọc, cần mã; đường dẫn do cầu nối trả theo tên skill', async t => {
  const b = box({ 'a/SKILL.md': skill('a') });
  const srv = await startServer({ port: 0, gameDir: root, botsDir: root, ledgerFile: path.join(b.dir, 'requests.json'), phoneFile: path.join(b.dir, 'phone.json'), dryRun: true, sessionLogs: { roots: [] } });
  t.after(() => new Promise(r => { srv.server.close(r); srv.server.closeAllConnections(); }));
  const u = `http://127.0.0.1:${srv.port}`, get = async (p, h = { 'x-bridge-token': srv.token }) => { const r = await fetch(u + p, { headers: h }); return [r.status, await r.json()]; };
  assert.equal((await get('/api/tu-sach', {}))[0], 401);
  assert.deepEqual(ids((await get('/api/tu-sach'))[1]), ['a']);
  assert.equal((await get('/api/tu-sach?cuon=a'))[1].duongDan, slash(path.join(b.books, 'a', 'SKILL.md')));
  assert.equal((await get('/api/tu-sach?cuon=..%2F..'))[1].ok, false);
});
