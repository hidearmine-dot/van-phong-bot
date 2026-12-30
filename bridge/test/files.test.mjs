// Tệp bot nhắc trong chat, mockup, tìm chat, gửi tài liệu, chuyển dữ liệu. node --test  (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { startServer } from '../server.mjs';
import { bareOf, scratchOf } from '../lib/seen-files.mjs';
import { fold } from '../lib/find.mjs';

const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cty-files-')));
const file = path.join(dir, 'orca.json'), log = path.join(dir, 'calls.log');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
const scratch = path.join(dir, 'scratch'), bots = path.join(dir, 'bots'), home = path.join(bots, 'nha'), out = path.join(dir, 'ngoai');
for (const d of [scratchOf(scratch, 'c1'), path.join(scratchOf(scratch, 'c1'), 'ph'), scratchOf(scratch, 'c2'), path.join(home, '.git'), out]) fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(home, 'bot.json'), '{"id":"b1"}');
const put = (d, n, t) => { fs.writeFileSync(path.join(d, n), t); return path.join(d, n); };
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(80, 7)]);
const chat = (id, title = id, x = {}) => ({ id, title, home: id === 'c1', lastActivityAt: 1, ...x });
const say = (...texts) => texts.map(text => ({ kind: 'message', role: 'assistant', text }));
const scenario = (transcripts, extra = {}) => fs.writeFileSync(file, JSON.stringify({ bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [chat('c1'), chat('c2')], items: [], work: [], agents: [], transcripts, ...extra }));

let n = 0;
async function boot(mediaDir = path.join(dir, `kho${++n}`)) {
  const s = await startServer({ port: 0, gameDir: dir, botsDir: bots, ledgerFile: path.join(mediaDir, 'requests.json'), mediaDir, phoneFile: path.join(dir, `p${n}.json`), dryRun: false, seenFiles: { scratchRoot: scratch, roots: [] } });
  const ask = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => {
    const req = http.request({ host: '127.0.0.1', port: s.port, path: url, method, agent: false, headers: { 'x-bridge-token': s.token, ...headers } }, r => { const got = []; r.on('data', c => got.push(c)); r.on('end', () => { const buf = Buffer.concat(got); ok({ status: r.statusCode, headers: r.headers, buf, text: buf.toString(), json: (() => { try { return JSON.parse(buf); } catch { return null; } })() }); }); });
    req.on('error', no); req.end(body);
  });
  const origin = `http://127.0.0.1:${s.port}`;
  const read = async (id = 'c1') => (await ask(`/api/chat?botId=b1&chatId=${id}`)).json;
  const up = (body, name) => ask('/api/upload?' + new URLSearchParams({ chatId: 'c1', name }), { method: 'POST', body, headers: { origin, 'content-type': 'application/octet-stream', 'content-length': body.length } }).then(r => r.json);
  const post = (url, body) => ask(url, { method: 'POST', body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json' } }).then(r => r.json);
  return { ask, read, up, post, mediaDir, close: () => { s.server.close(); s.server.closeAllConnections(); } };
}
/** Tệp nén tối thiểu với các tên cho sẵn, đủ để nhận Word/Excel. */
function zip(...names) {
  const local = [], central = []; let at = 0;
  for (const name of names) {
    const nm = Buffer.from(name), data = Buffer.from('<x/>'), crc = zlib.crc32(data), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt32LE(crc, 14); l.writeUInt32LE(4, 18); l.writeUInt32LE(4, 22); l.writeUInt16LE(nm.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(crc, 16); c.writeUInt32LE(4, 20); c.writeUInt32LE(4, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42);
    local.push(l, nm, data); central.push(c, nm); at += 30 + nm.length + 4;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(names.length, 8); e.writeUInt16LE(names.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...local, cd, e]);
}

test('nhận ra mockup, liên kết, đường dẫn trong tin của bot; tệp ngoài chỗ cho phép thì không', async t => {
  const s1 = scratchOf(scratch, 'c1');
  put(s1, 'khung.html', '<p>x</p>'); const img = put(home, 'Ảnh mới.png', PNG), md = put(home, 'ghi-chu.md', '# Chào'); put(home, 'so.csv', 'a,b\n1,2');
  const secret = put(out, 'ngoai.md', 'x'), exe = put(home, 'chay.cmd', 'x'), key = put(home, 'api-key.txt', 'x'), git = put(path.join(home, '.git'), 'a.txt', 'x');
  const deep = path.join(home, 'duong-tat'); fs.symlinkSync(out, deep, 'junction');
  const link = '/' + md.replaceAll('\\', '/').replace(/^\//, '');                                  // /C:/... hoặc /home/...: luôn đúng một dấu / ở đầu
  scenario({ c1: { entries: say(`Xong\n::orca-visual{file="khung.html" title="Khung mới"}\n::orca-visual{file="mat.html" title="Đã mất"}\n[ghi chú](${link}) và \`so.csv\`, ảnh ở ${img}.`,
    [secret, exe, key, git, path.join(deep, 'ngoai.md'), path.join(home, '..', '..', 'ngoai', 'ngoai.md'), '\\\\may\\o\\a.md', md + ':an.txt', 'C:\\Windows\\win.txt'].map(p => '`' + p + '`').join(' ') + ' `../../ngoai/ngoai.md` `bot.json`') } });
  const x = await boot(); t.after(x.close);
  const [a, b] = (await x.read()).entries;
  assert.deepEqual(a.refs.map(r => [r.kind, r.name, !!r.missing]), [['page', 'Khung mới', false], ['page', 'Đã mất', true], ['text', 'ghi-chu.md', false], ['table', 'so.csv', false], ['image', 'Ảnh mới.png', false]]);
  assert.deepEqual((b.refs ?? []).map(r => r.name), ['bot.json']);
  assert.ok(!JSON.stringify(a.refs.map(({ src, ...r }) => r)).includes(home.split(path.sep).at(-2)));   // thẻ không kèm đường dẫn
  const [page, , note, , pic] = a.refs;
  assert.ok((await x.ask(`/api/file?id=${pic.id}`)).buf.equals(PNG));
  assert.deepEqual((await x.ask(`/api/text?id=${note.id}`)).json, { ok: true, text: '# Chào', cut: false });
  const dl = await x.ask(`/api/file?id=${note.id}`); assert.match(dl.headers['content-disposition'], /^attachment/); assert.equal(dl.headers['content-type'], 'application/octet-stream');
  assert.equal((await x.ask(`/api/file?id=${page.id}`)).status, 404);                          // HTML không bao giờ ra bằng cửa tệp thường
  for (const id of [md, encodeURIComponent('../x'), 'a'.repeat(24), '']) for (const at of ['file', 'page', 'text']) assert.equal((await x.ask(`/api/${at}?id=${encodeURIComponent(id)}`)).status, 404);
  assert.equal((await x.ask(`/api/page?id=${note.id}`)).status, 404);
  assert.equal((await x.ask(`/api/page?id=${page.id}`, { headers: { 'x-bridge-token': 'sai' } })).status, 401);
  // sau khi thấy, tệp bị thay bằng đường tắt ra ngoài thì không mở nữa
  fs.rmSync(md); try { fs.symlinkSync(secret, md); assert.equal((await x.ask(`/api/text?id=${note.id}`)).status, 404); } catch (e) { if (e.code !== 'EPERM') throw e; }
  fs.rmSync(md, { force: true }); assert.equal((await x.ask(`/api/text?id=${note.id}`)).status, 404);
});

test('đường dẫn viết trần: nhận cả kiểu Windows lẫn macOS, Linux; địa chỉ web và chữ thường thì không', () => {
  const see = (posix, text) => [...text.matchAll(bareOf(posix))].map(m => m[0]);
  assert.deepEqual(see(false, 'Ảnh ở C:\\nhà\\Ảnh mới.png, bảng D:/a/b.csv.'), ['C:\\nhà\\Ảnh mới.png', 'D:/a/b.csv']);
  assert.deepEqual(see(false, 'ở /home/x/a.png'), []);
  assert.deepEqual(see(true, 'Ảnh ở /home/x/Ảnh mới.png, bảng:/Users/x/b.csv.'), ['/home/x/Ảnh mới.png', '/Users/x/b.csv']);
  assert.deepEqual(see(true, 'gõ /ghep rồi mở /home/x/a.md và /home/x/b.md'), ['/home/x/a.md', '/home/x/b.md']);
  for (const s of ['https://a.test/x/y.png', 'http://a.test/~u/y.pdf', '//may/o/a.md', 'là/hoặc b.md', 'ph/lap.png', './a.md', '~/a.md', '1 / 2 a.md', '(/home/x/a.md)', '/home/x/a.md.exe']) assert.deepEqual(see(true, s), [], s);
});

test('liên kết file:// và đường dẫn trần: trong chỗ cho phép thì mở được, ngoài thì không', async t => {
  const s1 = scratchOf(scratch, 'c1'), note = put(home, 'có dấu cách.md', 'chào'), pic = put(s1, 'trong.png', PNG), far = put(out, 'ngoai-xa.png', PNG), far2 = put(out, 'ngoai-xa.md', 'x'), key = put(home, 'token.md', 'x');
  put(s1, 'anh-file.html', `<p><img src="${pathToFileURL(pic).href}"><img src="${pic}"><img src="${pathToFileURL(far).href}"><img src="${far}"></p>`);
  scenario({ c1: { entries: say(`[ghi chú](${pathToFileURL(note).href})\n::orca-visual{file="anh-file.html"}`, `Xem ${far2} rồi [xa](${pathToFileURL(far2).href}), khoá ở ${key}, mạng //may/o/a.md và /etc/a.txt.`) } });
  const x = await boot(); t.after(x.close); const [a, b] = (await x.read()).entries;
  assert.deepEqual(a.refs.map(r => r.name), ['anh-file.html', 'có dấu cách.md']);
  assert.deepEqual(b.refs ?? [], []);
  assert.equal((await x.ask(`/api/text?id=${a.refs[1].id}`)).json.text, 'chào');
  assert.equal((await x.ask(`/api/page?id=${a.refs[0].id}`)).text.split('data:image/png;base64,').length - 1, 2); // hai cách viết của ảnh trong chỗ cho phép; hai ảnh ngoài thì không
});

test('thêm thư mục được xem bằng thu-muc-xem.json', async t => {
  const p = put(out, 'bang-gia.csv', 'a;b'); scenario({ c1: { entries: say('Xem `' + p + '`') } });
  const x = await boot(); t.after(x.close);
  assert.equal((await x.read()).entries[0].refs, undefined);
  fs.mkdirSync(x.mediaDir, { recursive: true }); fs.writeFileSync(path.join(x.mediaDir, 'thu-muc-xem.json'), JSON.stringify([out]));
  await new Promise(r => setTimeout(r, 5200));
  assert.equal((await x.read()).entries[0].refs[0].name, 'bang-gia.csv');
});

test('mockup: nguồn riêng, không mạng, có biến màu của Orca, ảnh cạnh trang được điền sẵn', async t => {
  const s1 = scratchOf(scratch, 'c1'); fs.writeFileSync(path.join(s1, 'ph', 'lap.png'), PNG); const far = put(out, 'xa.png', PNG);
  put(s1, 'anh.html', `<!doctype html><html><head><title>a</title></head><body><img src="ph/lap.png"><img src="../../ngoai/xa.png"><img src="${far}"><img src="https://evil.test/a.png"><div style="background:url(ph/lap.png)"></div><script>fetch('/api/state')</script></body></html>`);
  put(s1, 'thu-vien.html', '<script src="https://cdn.jsdelivr.net/npm/x.js"></script><p>bieu do</p>');
  scenario({ c1: { entries: say('::orca-visual{file="anh.html"}\n::orca-visual{file="thu-vien.html"}\n::orca-visual{file="../c.html"}') } });
  const x = await boot(); t.after(x.close);
  const { refs } = (await x.read()).entries[0]; assert.equal(refs.length, 2);
  const a = await x.ask(`/api/page?id=${refs[0].id}`), b = await x.ask(`/api/page?id=${refs[1].id}`), csp = a.headers['content-security-policy'];
  assert.match(csp, /^sandbox allow-scripts; default-src 'none'/); assert.ok(!/allow-same-origin|allow-top|allow-popups|https:/.test(csp));
  for (const p of ["connect-src 'none'", "form-action 'none'", "frame-ancestors 'self'", 'img-src data:']) assert.ok(csp.includes(p), p);
  assert.match(b.headers['content-security-policy'], /script-src 'unsafe-inline' data: https:\/\/cdn\.jsdelivr\.net/);
  assert.equal(a.text.split('data:image/png;base64,').length - 1, 2);                          // hai chỗ cùng thư mục; ảnh ngoài chỗ cho phép thì không
  assert.ok(a.text.includes('../../ngoai/xa.png') && a.text.includes('--background:#fffdf6') && a.text.indexOf('<style>') < a.text.indexOf('<title>'));
  assert.match((await x.ask('/')).headers['content-security-policy'], /frame-src 'self'/); assert.equal((await x.ask('/')).headers['x-frame-options'], 'DENY');
});

test('tìm chat: bỏ dấu, cả chat đã đóng, chỉ của bot đó; chat đã đóng chỉ đọc', async t => {
  assert.equal(fold('Đường Dẫn Ảnh'), 'duong dan anh');
  const long = 'mở đầu '.repeat(20) + 'chỗ Sai Màu này ' + 'phần sau '.repeat(20);
  scenario({ c1: { entries: say('không liên quan') }, c2: { entries: say('không') }, cu: { entries: [{ kind: 'message', role: 'user', text: long }, ...say('đã sửa sai màu')] } }, { allOf: { B: [chat('c1'), chat('c2'), chat('cu', 'Việc cũ', { closed: true, lastActivityAt: 0 })] } });
  const x = await boot(); t.after(x.close); const find = async q => (await x.ask('/api/find?' + new URLSearchParams({ botId: 'b1', q }))).json;
  const r = await find('SAI mau'); assert.deepEqual([r.ok, r.looked, r.of, r.results.length], [true, 3, 3, 1]);
  assert.deepEqual([r.results[0].chatId, r.results[0].closed, r.results[0].n, r.results[0].hits.map(h => h.hit)], ['cu', true, 2, ['sai màu', 'Sai Màu']]);
  assert.ok(r.results[0].hits.every(h => (h.pre + h.hit + h.post).length < 160));
  assert.deepEqual((await find('viec cu')).results.map(c => c.chatId), ['cu']);
  assert.equal((await find('a')).ok, false); assert.equal((await x.ask('/api/find?botId=la&q=abc')).json.ok, false);
  assert.equal((await x.read('cu')).ok, true); assert.equal((await x.read('cua-bot-khac')).ok, false);
  assert.equal((await x.post('/api/send', { botId: 'b1', chatId: 'cu', text: 'hi', requestId: 'req-dong-1' })).accepted, false);
  assert.ok(!fs.readdirSync(x.mediaDir, { recursive: true }).some(f => { try { return fs.readFileSync(path.join(x.mediaDir, f), 'utf8').includes('Sai Màu'); } catch { return false; } }));
});

test('gửi PDF, Word, Excel, chữ: nhận theo nội dung; macro, tệp giả, chữ hỏng bị từ chối', async t => {
  scenario({}); const x = await boot(); t.after(x.close);
  const docx = zip('[Content_Types].xml', 'word/document.xml'), xlsx = zip('[Content_Types].xml', 'xl/workbook.xml'), pdf = Buffer.from('%PDF-1.7\n' + 'x'.repeat(200));
  const ok = []; for (const [b, name] of [[pdf, 'Hợp đồng "A".pdf'], [docx, 'bao-cao.docx'], [xlsx, 'gia.xlsx'], [Buffer.from('tên;giá\nÁo;12\n'), 'gia.csv'], [Buffer.from('# Việc\n<script>1</script>'), 'viec.md'], [Buffer.from('a'), 'a.txt']]) { const r = await x.up(b, name); assert.deepEqual([r.ok, r.kind], [true, 'file'], name + r.error); ok.push(r.id); }
  for (const [b, name] of [[zip('[Content_Types].xml', 'xl/workbook.xml', 'xl/vbaProject.bin'), 'm.xlsx'], [zip('a.txt'), 'a.docx'], [docx.subarray(0, 60), 'cut.docx'], [Buffer.from([0x54, 0xea, 0x6e, 0x20, 0x41, 0x42]), 'ansi.txt'], [Buffer.concat([Buffer.alloc(200, 65), Buffer.from([0, 1])]), 'nhi-phan.txt'], [Buffer.from('MZ..'), 'a.exe'], [Buffer.from('<html>'), 'a.html']]) {
    assert.equal((await x.up(b, name)).code, 'type', name);
    assert.equal(fs.readdirSync(path.join(x.mediaDir, 'media')).length, 6, name);              // trả lời từ chối là đã dọn xong
  }
  assert.equal((await x.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'đọc giúp', files: ok, requestId: 'req-tailieu-1' })).accepted, true);
  const text = JSON.parse(fs.readFileSync(log, 'utf8').trim().split('\n').at(-1)).args.find(a => a.startsWith('--text=')).slice(7);
  assert.match(text, /- Tệp 1 \(PDF, tên gốc "Hợp đồng 'A'\.pdf"\): .+\.pdf\n- Tệp 2 \(Word, .+\.docx\n- Tệp 3 \(Excel/);
  scenario({ c1: { entries: [{ kind: 'message', role: 'user', text }] } }); await new Promise(r => setTimeout(r, 1600));
  const [e] = (await x.read()).entries; assert.deepEqual([e.text, e.media.length, e.media[3].ext, e.files], ['đọc giúp', 6, 'csv', undefined]);
  const p = await x.ask(`/api/media?id=${ok[0]}`); assert.deepEqual([p.headers['content-type'], p.headers['content-disposition']], ['application/pdf', 'inline']);
  for (const id of ok.slice(1)) assert.match((await x.ask(`/api/media?id=${id}`)).headers['content-disposition'], /^attachment/);
  assert.equal((await x.ask(`/api/text?id=${ok[3]}`)).json.text, 'tên;giá\nÁo;12\n'); assert.equal((await x.ask(`/api/text?id=${ok[0]}`)).status, 404);
});

test('kho của game nằm trong chỗ được xem nhưng khoá điện thoại và sổ gửi thì không mở được', async t => {
  const kho = path.join(scratch, 'cty', 'du-lieu'); fs.mkdirSync(path.join(kho, 'media'), { recursive: true });
  const a = put(kho, 'ghi.json', '{}'), b = put(path.join(kho, 'media'), 'a'.repeat(24) + '.png', PNG);
  scenario({ c1: { entries: say(`xem \`${a}\` và \`${b}\``) } }); const x = await boot(kho); t.after(x.close);
  assert.deepEqual((await x.read()).entries[0].refs.map(r => r.kind), ['image']);
});

test('chuyển dữ liệu từ bản trước: tệp, sổ, điện thoại dùng tiếp; chạy lại không hỏng; bản cũ còn nguyên', async t => {
  const root = path.join(dir, 'chuyen'), old = path.join(root, 'v5/bridge/.data'), next = path.join(root, 'v6/bridge'), kho = path.join(root, 'du-lieu');
  for (const d of ['tools', 'lib']) fs.cpSync(fileURLToPath(new URL('../' + d, import.meta.url)), path.join(next, d), { recursive: true });
  scenario({}); const a = await boot(old); const { id } = await a.up(PNG, 'cu.png');
  await a.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'xem', files: [id], requestId: 'req-ban-cu-1' });
  const text = JSON.parse(fs.readFileSync(log, 'utf8').trim().split('\n').at(-1)).args.find(x => x.startsWith('--text=')).slice(7); a.close();
  fs.writeFileSync(path.join(old, 'phone.json'), '{"key":"k","devices":[{"id":1}]}');
  const snap = () => fs.readdirSync(old, { recursive: true }).sort().map(f => { const p = path.join(old, f); return fs.statSync(p).isFile() ? f + fs.readFileSync(p, 'hex') : f; }).join('|'), before = snap();
  const run = () => spawnSync(process.execPath, [path.join(next, 'tools/chuyen-du-lieu.mjs'), old], { encoding: 'utf8', env: { ...process.env, CTY_DU_LIEU: kho } });
  const one = run(); assert.equal(one.status, 0, one.stderr); assert.match(one.stdout, /Tệp trong sổ: 1, vừa chép: 1 .*ghép: 1\. Mã tin đã gửi: 1/); assert.ok(!one.stdout.includes('"k"'));
  const b = await boot(kho); t.after(b.close); const mine = (await b.up(PNG, 'moi.png')).id;
  scenario({ c1: { entries: [{ kind: 'message', role: 'user', text }] } });
  assert.deepEqual((await b.read()).entries[0].media.map(m => m.id), [id]);                    // tin cũ ghi đường dẫn v5 vẫn ra ảnh
  assert.ok((await b.ask(`/api/media?id=${id}`)).buf.equals(PNG));
  assert.equal((await b.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'xem', files: [id], requestId: 'req-ban-cu-1' })).duplicate, true);
  assert.match(run().stdout, /vừa chép: 0/); assert.equal(JSON.parse(fs.readFileSync(path.join(kho, 'media.json'), 'utf8')).filter(f => [id, mine].includes(f.id)).length, 2);
  assert.equal(snap(), before);
});
