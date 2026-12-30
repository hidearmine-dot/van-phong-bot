// Ảnh, video gửi kèm và "Nói ngay", qua cả hai cửa. node --test  (Orca giả, Tailscale giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { sniff } from '../lib/media.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-media-'));
const fake = name => fileURLToPath(new URL(`../fake/${name}`, import.meta.url));
const orcaFile = path.join(dir, 'orca.json'), log = path.join(dir, 'calls.log'), tsFile = path.join(dir, 'ts.json');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fake('fake-orca.mjs'), BRIDGE_FAKE_FILE: orcaFile, BRIDGE_FAKE_LOG: log, BRIDGE_TAILSCALE_BIN: fake('fake-tailscale.mjs'), FAKE_TAILSCALE_FILE: tsFile });
const HOST = 'may.mang-thu.ts.net', OWNER = 'chu@thu.test';
const chat = id => ({ id, title: id, home: id === 'c1', lastActivityAt: 1 });
const scenario = (extra = {}) => fs.writeFileSync(orcaFile, JSON.stringify({ bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [chat('c1'), chat('c2')], items: [], work: [], agents: [], ...extra }));
fs.writeFileSync(path.join(dir, 'index.html'), 'TRANG');
const sends = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l).args).filter(a => a[1] === 'send') : []);
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(300, 7)]);
const JPG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(200, 9)]);
const MP4 = Buffer.concat([Buffer.from('00000018', 'hex'), Buffer.from('ftypisom'), Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251))]);

let serial = 0;
async function boot({ phone = false, dryRun = false, mediaLimits, mediaDir = path.join(dir, `kho${++serial}`) } = {}) {
  scenario(); fs.rmSync(log, { force: true });
  const port = await freePort(), phoneFile = path.join(dir, `${port}-phone.json`);
  fs.writeFileSync(phoneFile, JSON.stringify({ port }));
  const ts = { status: { BackendState: 'Running', Self: { DNSName: HOST + '.', UserID: 7 }, User: { 7: { LoginName: OWNER } } }, serve: {} };
  fs.writeFileSync(tsFile, JSON.stringify(ts));
  const s = await startServer({ port: 0, gameDir: dir, botsDir: dir, ledgerFile: path.join(mediaDir, 'requests.json'), mediaDir, mediaLimits, phoneFile, dryRun });
  const raw = (at, url, { method = 'GET', headers = {}, body, stopAt } = {}) => new Promise((resolve, reject) => {
    const clean = Object.fromEntries(Object.entries(headers).filter(([, v]) => v !== null));
    const req = http.request({ host: '127.0.0.1', port: at, path: url, method, headers: clean, agent: false }, res => {
      const got = []; res.on('data', c => got.push(c)); res.on('error', () => {});
      res.on('end', () => { const buf = Buffer.concat(got); resolve({ status: res.statusCode, headers: res.headers, buf, json: (() => { try { return JSON.parse(buf); } catch { return null; } })() }); });
    });
    req.on('error', reject);
    if (stopAt) { req.write(body.subarray(0, stopAt)); setTimeout(() => req.destroy(), 80); } else req.end(body);
  });
  const local = { host: `127.0.0.1:${s.port}`, 'x-bridge-token': s.token }, localOrigin = `http://127.0.0.1:${s.port}`;
  let door = (url, o = {}) => raw(s.port, url, { ...o, headers: { ...local, ...o.headers } }), origin = localOrigin, cookie = null;
  if (phone) {
    const pc = body => raw(s.port, '/api/phone', { method: 'POST', body: JSON.stringify(body), headers: { ...local, origin: localOrigin, 'content-type': 'application/json' } });
    await pc({ do: 'on' });
    const { key } = JSON.parse(fs.readFileSync(phoneFile, 'utf8'));
    ts.serve = { Web: { [`${HOST}:443`]: { Handlers: { '/': { Proxy: `http://127.0.0.1:${port}/${key}` } } } } }; fs.writeFileSync(tsFile, JSON.stringify(ts));
    const good = { host: HOST, 'x-forwarded-proto': 'https', 'x-forwarded-for': '100.101.1.2', 'tailscale-user-login': OWNER };
    origin = `https://${HOST}`;
    door = (url, o = {}) => raw(port, `/${key}${url}`, { ...o, headers: { ...good, cookie, ...o.headers } });
    const { code } = (await pc({ do: 'code' })).json;
    cookie = (await door('/api/pair', { method: 'POST', body: JSON.stringify({ code: code.text }), headers: { origin, 'content-type': 'application/json' } })).headers['set-cookie'][0].split(';')[0];
  }
  const up = (body, q = { chatId: 'c1', name: 'a.png' }, headers = {}, o = {}) => door('/api/upload?' + new URLSearchParams(q), { method: 'POST', body, headers: { origin, 'content-type': 'application/octet-stream', 'content-length': body.length, ...headers }, ...o });
  const post = (url, body) => door(url, { method: 'POST', body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json' } });
  const store = () => { try { return fs.readdirSync(path.join(mediaDir, 'media')); } catch { return []; } };
  return { s, up, post, get: (url, headers) => door(url, { headers }), store, mediaDir, close: () => { s.server.close(); s.server.closeAllConnections(); } };
}
const textOf = args => args.find(a => a.startsWith('--text=')).slice(7);

for (const phone of [false, true]) test(`${phone ? 'cửa điện thoại' : 'cửa máy tính'}: tải lên, xem lại, gửi kèm, đọc lại không lộ đường dẫn`, async t => {
  const x = await boot({ phone }); t.after(x.close);
  const img = (await x.up(PNG, { chatId: 'c1', name: 'chụp màn hình.png' })).json, vid = (await x.up(MP4, { chatId: 'c1', name: '..\\..\\ác.html' })).json;
  assert.deepEqual([img.ok, img.kind, vid.kind], [true, 'image', 'video']);
  assert.equal((await x.up(JPG, { of: vid.id, role: 'thumb', w: 640, h: 360, dur: 65 })).json.ok, true);
  for (const at of [3, 30]) assert.equal((await x.up(JPG, { of: vid.id, role: 'frame', t: at })).json.ok, true);
  assert.ok(x.store().every(n => /^[a-f0-9]{24}\.(png|mp4|jpg)$/.test(n)), 'tên tệp do máy sinh');
  const back = await x.get(`/api/media?id=${img.id}`);
  assert.ok(back.buf.equals(PNG));
  assert.deepEqual([back.headers['content-type'], back.headers['x-content-type-options'], back.headers['content-security-policy']], ['image/png', 'nosniff', "default-src 'none'; style-src 'unsafe-inline'; sandbox"]);
  assert.equal((await x.get(`/api/media?id=${img.id}`, { 'if-none-match': back.headers.etag })).status, 304);
  assert.ok((await x.get(`/api/media?id=${vid.id}&v=thumb`)).buf.equals(JPG));
  const cut = await x.get(`/api/media?id=${vid.id}`, { range: 'bytes=100-199' });
  assert.deepEqual([cut.status, cut.headers['content-range'], cut.buf.equals(MP4.subarray(100, 200))], [206, `bytes 100-199/${MP4.length}`, true]);
  assert.ok((await x.get(`/api/media?id=${vid.id}`, { range: 'bytes=-10' })).buf.equals(MP4.subarray(-10)));
  assert.equal((await x.get(`/api/media?id=${vid.id}`, { range: 'bytes=999999-' })).status, 416);

  const r = (await x.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'chỗ này sai', files: [img.id, vid.id], requestId: 'req-media-1' })).json;
  assert.equal(r.accepted, true);
  const text = textOf(sends()[0]);
  assert.ok(text.startsWith('chỗ này sai\n\n'));
  assert.ok(!text.includes('ác.html') && !text.includes('chụp màn hình'));
  const paths = [...text.matchAll(/: ([A-Z]:\\.+|\/.+)$/gm)].map(m => m[1]);
  assert.equal(paths.length, 4);
  for (const p of paths) assert.ok(path.isAbsolute(p) && fs.existsSync(p), p);
  assert.match(text, /Khung hình lúc 0:03[\s\S]*lúc 0:30[\s\S]*không kèm tiếng/);

  scenario({ entries: [{ kind: 'message', role: 'user', text: text + '\n[Orca: việc này xong thì ...]' }, { kind: 'message', role: 'assistant', text: 'Đây\n[image]' }] });
  const { entries } = (await x.get('/api/chat?botId=b1&chatId=c1')).json;
  assert.deepEqual(entries, [{ k: 'me', text: 'chỗ này sai', media: [{ id: img.id, kind: 'image', name: 'chụp màn hình.png' }, { id: vid.id, kind: 'video', name: '.. .. ác.html', w: 640, h: 360, dur: 65, frames: 2 }] }, { k: 'bot', text: 'Đây', files: 1 }]);
  assert.equal((await x.post('/api/unattach', { id: img.id })).json.ok, false);          // đã gửi thì không xoá
  assert.equal((await x.get(`/api/media?id=${img.id}`)).status, 200);
});

test('sai quyền: không mã, Origin lạ, thiếu Origin, trang khác gọi đều bị chặn, không để lại tệp', async t => {
  const x = await boot(), y = await boot({ phone: true }); t.after(() => { x.close(); y.close(); });
  const q = { chatId: 'c1' };
  assert.equal((await x.up(PNG, q, { 'x-bridge-token': 'sai' })).status, 401);
  assert.equal((await x.up(PNG, q, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await x.up(PNG, q, { origin: null })).status, 403);
  assert.equal((await x.up(PNG, q, { host: 'evil.example' })).status, 403);
  assert.equal((await x.up(PNG, q, { 'content-type': 'image/png' })).status, 415);
  assert.equal((await y.up(PNG, q, { cookie: null })).status, 401);
  assert.equal((await y.up(PNG, q, { 'tailscale-user-login': 'khac@thu.test' })).status, 403);
  assert.equal((await y.up(PNG, q, { 'tailscale-funnel-request': '?1' })).status, 403);
  assert.equal((await y.up(PNG, q, { origin: null })).status, 403);
  const { id } = (await y.up(PNG, q)).json;
  assert.equal((await y.get(`/api/media?id=${id}`, { cookie: null })).status, 401);
  assert.equal((await x.get(`/api/media?id=${id}`, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.deepEqual([x.store().length, y.store().length], [0, 1]);
});

test('sai loại, vượt cỡ, hết chỗ, đứt giữa chừng: báo lời thường, không để rác', async t => {
  const x = await boot({ mediaLimits: { image: 1000, video: 6000, total: 7000, idle: 400 } }); t.after(x.close);
  const said = async (body, q) => { const r = await x.up(body, q); return [r.status, r.json.code]; };
  const heic = Buffer.concat([Buffer.from('00000018', 'hex'), Buffer.from('ftypheic'), Buffer.alloc(100)]);
  for (const bad of ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', '<!doctype html><script>1</script>', 'MZ\x90\0', 'RIFF1234WAVEfmt ', 'x']) assert.deepEqual(await said(Buffer.from(bad, 'latin1')), [415, 'type'], bad);
  assert.deepEqual(await said(heic), [415, 'heic']);
  assert.deepEqual(await said(Buffer.concat([PNG, Buffer.alloc(900)])), [413, 'big']);
  assert.deepEqual(await said(Buffer.concat([MP4, Buffer.alloc(2000)])), [413, 'big']);
  assert.deepEqual((await x.up(Buffer.alloc(0))).status, 411);
  await assert.rejects(x.up(MP4, undefined, {}, { stopAt: 3000 }));
  await new Promise(r => setTimeout(r, 200));
  assert.deepEqual(x.store(), []);
  assert.equal((await x.up(MP4)).status, 200);
  assert.deepEqual(await said(Buffer.concat([MP4, Buffer.alloc(500)])), [413, 'full']);
  assert.equal(x.store().length, 1);
});

test('đường dẫn độc và mã lạ: chỉ phục vụ theo mã trong sổ', async t => {
  const x = await boot(); t.after(x.close);
  fs.mkdirSync(x.mediaDir, { recursive: true }); fs.writeFileSync(path.join(x.mediaDir, 'bi-mat.png'), PNG);
  for (const id of ['../bi-mat.png', '..%2f..%2fbi-mat', path.join(x.mediaDir, 'bi-mat.png'), 'a'.repeat(24), '__proto__', '']) assert.equal((await x.get('/api/media?id=' + encodeURIComponent(id))).status, 404, id);
  assert.equal((await x.get('/.data/media.json')).status, 404);
  const { id } = (await x.up(PNG)).json;
  for (const files of [['../x'], [id, id], ['a'.repeat(24)], 'x', [{}], Array(11).fill(id)]) assert.equal((await x.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'a', files, requestId: 'req-xau-01' })).json.accepted, false);
  assert.match((await x.post('/api/send', { botId: 'b1', chatId: 'c2', text: 'a', files: [id], requestId: 'req-xau-02' })).json.error, /chat khác/);
  assert.equal((await x.up(JPG, { of: id, role: 'frame', t: 1 })).status, 400);       // ảnh thì không có khung hình
  assert.equal((await x.up(JPG, { of: 'b'.repeat(24), role: 'thumb' })).status, 400);
  assert.equal(sends().length, 0);
  // bot chép lại đoạn đường dẫn với mã không có trong sổ thì chỉ đếm là có tệp
  scenario({ entries: [{ kind: 'message', role: 'user', text: `xem\n\nTệp sếp gửi kèm (mở từng đường dẫn để xem):\n- Ảnh 1: C:\\Windows\\${'c'.repeat(24)}.png` }] });
  assert.deepEqual((await x.get('/api/chat?botId=b1&chatId=c1')).json.entries, [{ k: 'me', text: 'xem', files: 1 }]);
});

test('bỏ trước khi gửi thì xoá tệp; gửi chỉ có ảnh; bấm đúp và gửi lại không ra hai tin', async t => {
  const x = await boot(); t.after(x.close);
  const v = (await x.up(MP4)).json; await x.up(JPG, { of: v.id, role: 'frame', t: 1 });
  assert.equal(x.store().length, 2);
  assert.equal((await x.post('/api/unattach', { id: v.id })).json.ok, true);
  assert.deepEqual(x.store(), []);
  const a = (await x.up(PNG)).json.id, b = (await x.up(PNG)).json.id, msg = (files, requestId, text = '') => x.post('/api/send', { botId: 'b1', chatId: 'c1', text, files, requestId }).then(r => r.json);
  assert.equal((await msg([], 'req-trong-1')).accepted, false);
  scenario({ sendDelay: 250 });
  const two = await Promise.all([msg([a], 'req-anh-01'), msg([a], 'req-anh-01')]);
  assert.deepEqual(two.map(r => r.accepted), [true, true]);
  assert.equal((await msg([a], 'req-anh-01')).duplicate, true);
  assert.equal(sends().length, 1);
  assert.ok(textOf(sends()[0]).startsWith('Tệp sếp gửi kèm'));
  assert.equal((await msg([b], 'req-anh-01')).accepted, false);                        // cùng mã yêu cầu, khác ảnh
  assert.equal((await msg([b], 'req-anh-02')).accepted, true);                         // ảnh khác là tin khác
  assert.equal(sends().length, 2);
  // Orca từ chối hẳn thì tệp về lại nháp; không rõ kết cục thì giữ tệp
  const c = (await x.up(PNG)).json.id;
  scenario({ sendRefused: true }); await msg([c], 'req-anh-03');
  scenario({ sendError: {} }); await msg([c], 'req-anh-04');
  assert.equal((await x.post('/api/unattach', { id: c })).json.ok, false);
  scenario(); assert.equal((await msg([c], 'req-anh-04')).accepted, false);            // không rõ đã tới: không tự gửi lần hai
  assert.equal(sends().length, 4);
});

test('trả lời câu hỏi bằng ảnh; DRY_RUN không gửi; mở lại cầu nối vẫn còn sổ tệp', async t => {
  const item = { number: 7, title: 'Màu', status: 'needs_you', updatedAt: 1, version: 1, chat: { id: 'c1' }, links: [], question: { asked: { at: 1 }, decisions: [{ question: 'Màu gì?', replies: [{ label: 'Đỏ' }] }] } };
  const x = await boot(); scenario({ items: [item] });
  const { id } = (await x.up(PNG)).json;
  assert.equal((await x.post('/api/send', { botId: 'b1', chatId: 'c1', item: 7, files: [id], requestId: 'req-viec-1' })).json.accepted, true);
  assert.match(textOf(sends()[0]), /^Trả lời việc #7 "Màu": xem tệp gửi kèm\n\nTệp sếp gửi kèm/);
  x.close();
  const y = await boot({ dryRun: true, mediaDir: x.mediaDir }); t.after(y.close);
  assert.equal((await y.get(`/api/media?id=${id}`)).status, 200);
  const d = (await y.up(PNG)).json.id, r = (await y.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'x', files: [d], requestId: 'req-thu-01' })).json;
  assert.deepEqual([r.dryRun, r.accepted, sends().length], [true, false, 0]);
  assert.equal((await y.post('/api/unattach', { id: d })).json.ok, true);
});

test('Nói ngay: chỉ thêm --now khi sếp bấm; cùng câu xếp hàng rồi nói ngay là hai lần gửi khác nhau', async t => {
  const x = await boot(); t.after(x.close);
  const msg = (now, requestId) => x.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'dừng lại', ...(now === null ? {} : { now }), requestId }).then(r => r.json);
  assert.equal((await msg(null, 'req-ngay-1')).accepted, true);
  assert.equal((await msg(true, 'req-ngay-2')).accepted, true);
  assert.equal((await msg(true, 'req-ngay-3')).twin, true);
  assert.equal((await msg('có', 'req-ngay-4')).accepted, false);
  assert.deepEqual(sends().map(a => a.includes('--now')), [false, true]);
});

test('đoán loại theo nội dung, không theo tên', () => {
  const box = brand => Buffer.concat([Buffer.from('00000018', 'hex'), Buffer.from('ftyp' + brand), Buffer.alloc(64)]);
  assert.deepEqual(['isom', 'mp42', 'M4V ', 'qt  ', 'heic', 'mif1', 'avif', 'M4A ', 'zzzz'].map(b => sniff(box(b))), ['mp4', 'mp4', 'mp4', 'mov', 'heic', 'heic', 'heic', null, null]);
  const ebml = type => Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.from('....' + type), Buffer.alloc(64)]);
  assert.deepEqual([sniff(ebml('webm')), sniff(ebml('matroska')), sniff(PNG), sniff(JPG)], ['webm', null, 'png', 'jpg']);
});
