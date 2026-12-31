// Cửa điện thoại. node --test  (Tailscale giả, Orca giả; không chạy lệnh tailscale thật)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { createDevices } from '../lib/phone-devices.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-phone-'));
const fake = name => fileURLToPath(new URL(`../fake/${name}`, import.meta.url));
const orcaFile = path.join(dir, 'orca.json'), log = path.join(dir, 'calls.log'), tsFile = path.join(dir, 'ts.json');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fake('fake-orca.mjs'), BRIDGE_FAKE_FILE: orcaFile, BRIDGE_FAKE_LOG: log,
  BRIDGE_TAILSCALE_BIN: fake('fake-tailscale.mjs'), FAKE_TAILSCALE_FILE: tsFile });
const HOST = 'may.mang-thu.ts.net', OWNER = 'chu@thu.test';
fs.writeFileSync(orcaFile, JSON.stringify({ bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [{ id: 'c1', title: 'Home', home: true, lastActivityAt: 1 }], items: [], work: [], agents: [] }));
const game = path.join(dir, 'game');
fs.mkdirSync(path.join(game, 'assets/phone'), { recursive: true });
for (const [f, t] of [['index.html', 'TRANG GAME'], ['pairing.html', 'TRANG GHEP'], ['assets/game.js', 'x'], ['assets/phone/pairing.js', 'y'], ['app.webmanifest', '{}']]) fs.writeFileSync(path.join(game, f), t);
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const sends = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(l => /"send"|"launch"/.test(l)).length : 0);

const call = (port, url, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: url, method, headers, agent: false }, res => {
    let text = ''; res.setEncoding('utf8'); res.on('data', c => (text += c));
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() }));
  });
  req.on('error', reject); req.end(body);
});

async function boot({ on = true, serve = true } = {}) {
  const port = await freePort(), phoneFile = path.join(dir, `${port}-phone.json`);
  fs.writeFileSync(phoneFile, JSON.stringify({ port }));
  const ts = { status: { BackendState: 'Running', Self: { DNSName: HOST + '.', UserID: 7 }, User: { 7: { LoginName: OWNER } } }, serve: {} };
  const saveTs = () => fs.writeFileSync(tsFile, JSON.stringify(ts)); saveTs();
  const s = await startServer({ port: 0, gameDir: game, botsDir: dir, ledgerFile: path.join(dir, `${port}-l.json`), phoneFile, dryRun: false });
  const pc = (body, headers = {}) => call(s.port, '/api/phone', body ? { method: 'POST', body: JSON.stringify(body),
    headers: { 'x-bridge-token': s.token, origin: `http://127.0.0.1:${s.port}`, 'content-type': 'application/json', ...headers } } : { headers: { 'x-bridge-token': s.token, ...headers } });
  const cfg = () => JSON.parse(fs.readFileSync(phoneFile, 'utf8'));
  if (on) assert.equal((await pc({ do: 'on' })).json.listening, true);
  const via = (funnel = false) => { ts.serve = { Web: { [`${HOST}:443`]: { Handlers: { '/': { Proxy: `http://127.0.0.1:${port}/${cfg().key}` } } } }, ...(funnel ? { AllowFunnel: { [`${HOST}:443`]: true } } : {}) }; saveTs(); };
  if (on && serve) via();
  // như Serve thật: thêm khoá vào đường dẫn, tự đặt các tiêu đề danh tính
  const good = { host: HOST, 'x-forwarded-host': HOST, 'x-forwarded-proto': 'https', 'x-forwarded-for': '100.101.1.2', 'tailscale-user-login': OWNER };
  const ask = (url, o = {}) => call(port, `/${o.key ?? cfg().key}${url}`, { ...o, headers: Object.fromEntries(Object.entries({ ...good, ...o.headers }).filter(([, v]) => v !== null)) });
  const post = (url, body, headers = {}) => ask(url, { method: 'POST', body: JSON.stringify(body), headers: { origin: `https://${HOST}`, 'content-type': 'application/json', ...headers } });
  const pair = async () => { const { code } = (await pc({ do: 'code' })).json, r = await post('/api/pair', { code: code.text, name: 'iPhone' }); return { code: code.text, r, cookie: r.headers['set-cookie']?.[0].split(';')[0] }; };
  return { s, port, pc, cfg, ts, via, ask, post, pair, phoneFile, close: () => s.server.close() };
}

test('mặc định tắt: không mở cổng nào cho điện thoại; tắt là cắt ngay', async t => {
  const x = await boot({ on: false }); t.after(x.close);
  const st = (await x.pc()).json;
  assert.deepEqual([st.enabled, st.listening, st.command, st.devices.length], [false, false, null, 0]);
  await assert.rejects(call(x.port, '/'));
  assert.equal((await x.pc({ do: 'code' })).json.ok, false);
  const on = (await x.pc({ do: 'on' })).json;
  assert.match(on.command, new RegExp(`^tailscale serve --bg --https=443 http://127\\.0\\.0\\.1:${x.port}/[\\w-]{32}$`));
  assert.equal(on.owner, 'c•••@thu.test');                                   // không hiện trọn tài khoản
  assert.equal((await x.pc({ do: 'code' })).json.ok, false);                 // Serve chưa bật thì không phát mã
  x.via(); const { cookie } = await x.pair();
  assert.equal((await x.ask('/api/state', { headers: { cookie } })).status, 200);
  await x.pc({ do: 'off' });
  await assert.rejects(call(x.port, '/'));
  assert.ok(!/funnel|serve --bg|reset/.test(fs.readFileSync(tsFile + '.log', 'utf8')));   // chưa từng gọi lệnh thay đổi
});

test('chỉ nhận đường qua Serve, đúng tên máy, đúng tài khoản, không Funnel', async t => {
  const x = await boot(); t.after(x.close);
  const { cookie } = await x.pair(), as = headers => x.ask('/api/state', { headers: { cookie, ...headers } }).then(r => r.status);
  assert.equal(await as({}), 200);
  assert.equal((await x.ask('/api/state', { headers: { cookie }, key: 'a'.repeat(32) })).status, 404); // tự gọi cổng, không qua Serve
  assert.equal((await call(x.port, '/api/state', { headers: { host: HOST, cookie, 'tailscale-user-login': OWNER } })).status, 404);
  for (const host of ['evil.example', `127.0.0.1:${x.port}`, `${HOST}.evil.test`, `${HOST}:8443`]) assert.equal(await as({ host }), 403, host);
  for (const login of ['khac@thu.test', '', null, OWNER + ', khac@thu.test']) assert.equal(await as({ 'tailscale-user-login': login }), 403, String(login));
  assert.equal(await as({ 'tailscale-funnel-request': '?1' }), 403);
  assert.equal(await as({ 'x-forwarded-proto': 'http' }), 403);
  for (const ip of [null, '8.8.8.8', '100.101.1.2, 8.8.8.8', 'x']) assert.equal(await as({ 'x-forwarded-for': ip }), 403, String(ip));
  assert.equal(await as({ 'x-forwarded-for': 'fd7a:115c:a1e0::1' }), 200);
  assert.equal(await as({ 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await as({ origin: 'https://evil.example' }), 403);
  // cửa máy này không nhận tên máy của Tailscale
  assert.equal((await call(x.s.port, '/api/state', { headers: { host: HOST, 'x-bridge-token': x.s.token } })).status, 403);
});

test('máy chưa ghép chỉ thấy trang ghép; không đọc, không gửi được gì', async t => {
  const x = await boot(); t.after(x.close);
  const before = sends(), msg = { botId: 'b1', chatId: 'c1', text: 'hi', requestId: 'req-000001' };
  for (const cookie of [null, '__Host-cty_may=abc.def', '__Host-cty_may=', `__Host-cty_may=${'a'.repeat(12)}.${'b'.repeat(43)}`]) {
    for (const u of ['/api/state', '/api/chat?botId=b1&chatId=c1', '/api/track?id=abcdefgh', '/api/phone', '/assets/game.js', '/index.html', '/sample.js'])
      assert.equal((await x.ask(u, { headers: { cookie } })).status, 401, u);
    assert.equal((await x.post('/api/send', msg, { cookie })).status, 401);
    assert.equal((await x.post('/api/du-an-chat', { do: 'moi', duAn: 'bep', kieu: 'hoi', text: 'hi', requestId: 'req-000008' }, { cookie })).status, 401);
    const home = await x.ask('/', { headers: { cookie } }); assert.deepEqual([home.status, home.headers.location], [302, '/ghep']);
  }
  assert.equal((await x.ask('/ghep')).text, 'TRANG GHEP');
  assert.equal((await x.ask('/assets/phone/pairing.js')).status, 200);
  assert.equal((await x.ask('/assets/phone/..%2f..%2findex.html')).status, 401);
  assert.equal(sends(), before);
});

test('mã ghép: một lần, sai 5 lần thì huỷ, tạo mã mới thì mã cũ chết', async t => {
  const x = await boot(); t.after(x.close);
  const { code, r, cookie } = await x.pair();
  assert.equal(r.status, 200);
  assert.match(r.headers['set-cookie'][0], /^__Host-cty_may=[\w.-]+; HttpOnly; Secure; SameSite=Strict; Path=\/; Max-Age=\d+$/);
  assert.equal((await x.post('/api/pair', { code })).status, 403);                    // dùng lại
  const first = (await x.pc({ do: 'code' })).json.code.text, second = (await x.pc({ do: 'code' })).json.code.text;
  assert.equal((await x.post('/api/pair', { code: first })).status, 403);
  assert.equal((await x.post('/api/pair', { code: second }, { 'tailscale-user-login': 'khac@thu.test' })).status, 403);
  assert.equal((await x.post('/api/pair', { code: second }, { origin: null })).status, 403);
  const both = await Promise.all([1, 2, 3].map(() => x.post('/api/pair', { code: second.toLowerCase().replace(/(.{4})/, '$1 - ') })));   // gõ tay, bấm dồn
  assert.deepEqual(both.map(r => r.status).sort(), [200, 403, 403]);
  const third = (await x.pc({ do: 'code' })).json.code.text;
  for (let i = 0; i < 5; i++) assert.equal((await x.post('/api/pair', { code: 'SAIMASAI' })).status, 403);
  assert.equal((await x.post('/api/pair', { code: third })).status, 403);
  const disk = fs.readFileSync(x.phoneFile, 'utf8');                                  // tệp không giữ chìa khoá hay mã
  assert.ok(!disk.includes(cookie.split('.')[1]) && !disk.includes(third));
});

test('mã hết hạn đúng 5 phút; máy bỏ không 90 ngày phải ghép lại', () => {
  let now = 1e12; const d = createDevices({ file: path.join(dir, 'gio.json'), now: () => now });
  const a = d.newCode().text; now += 5 * 60e3; assert.ok(d.pair(a, 'x').error);
  const b = d.newCode().text; now += 5 * 60e3 - 1; const { cookie } = d.pair(b, '<img src=x>\u0000');
  assert.ok(d.check(cookie)); assert.ok(!/[<>]/.test(d.list()[0].name));
  now += 89 * 864e5; assert.ok(d.check(cookie)); now += 91 * 864e5; assert.equal(d.check(cookie), null);
});

test('máy đã ghép: đọc và gửi được; không mở tab, không tự ghép thêm; gỡ là chặn ngay', async t => {
  const x = await boot(); t.after(x.close);
  const { cookie } = await x.pair(), h = { cookie };
  assert.equal((await x.ask('/', { headers: h })).text, 'TRANG GAME');
  const st = (await x.ask('/api/state', { headers: h })).json;
  assert.equal(st.bots.length, 1);
  const again = (await x.ask(`/api/state?rev=${st.rev}`, { headers: h })).json;
  assert.deepEqual([again.same, again.bots], [true, undefined]);
  const n = sends(); assert.equal((await x.post('/api/send', { botId: 'b1', chatId: 'c1', text: 'hi', requestId: 'req-000009' }, h)).json.accepted, true); assert.equal(sends(), n + 1);
  assert.equal((await x.post('/api/open', { botId: 'b1', chatId: 'c1' }, h)).status, 404);
  assert.equal((await x.post('/api/phone', { do: 'code' }, h)).status, 404);
  assert.equal((await x.ask('/api/phone', { headers: h })).status, 404);
  assert.equal((await x.post('/api/send', { botId: 'b1' }, { ...h, origin: null })).status, 403);
  // Chat với dự án: cùng cửa, cùng luật; đường dẫn, mã kho, lệnh từ trang đều bị từ chối và không lọt lại trong câu trả lời
  const ask = { do: 'moi', duAn: 'khong-co', kieu: 'hoi', text: 'hi', requestId: 'req-000010' };
  assert.equal((await x.post('/api/du-an-chat', ask, { ...h, origin: null })).status, 403);
  assert.equal((await x.post('/api/du-an-chat', ask, { ...h, origin: 'https://la.test' })).status, 403);
  for (const more of [{}, { repo: 'id:kho-1' }, { worktree: 'path:C:/x' }, { duAn: 'C:/x' }]) { const r = await x.post('/api/du-an-chat', { ...ask, ...more }, h); assert.notEqual(r.json?.ok, true); assert.doesNotMatch(r.text, /C:|kho-1/); }
  const [d] = (await x.pc()).json.devices; assert.equal(d.name, 'iPhone'); assert.equal(d.hash, undefined);
  assert.equal((await x.pc({ do: 'remove', id: d.id })).json.devices.length, 0);
  assert.equal((await x.ask('/api/state', { headers: h })).status, 401);
  // lệnh quản lý chỉ nhận từ trang trên máy tính
  assert.equal((await x.pc({ do: 'on' }, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await x.pc({ do: 'on' }, { 'x-bridge-token': 'sai' })).status, 401);
});

test('Funnel đang mở hoặc cổng 443 trỏ chỗ khác thì không phát mã', async t => {
  const x = await boot(); t.after(x.close);
  x.via(true); let r = (await x.pc({ do: 'code' })).json; assert.equal(r.ok, false); assert.match(r.error, /Funnel/);
  x.ts.serve = { Web: { [`${HOST}:443`]: { Handlers: { '/': { Proxy: 'http://127.0.0.1:3000' } } } } }; fs.writeFileSync(tsFile, JSON.stringify(x.ts));
  r = (await x.pc({ do: 'code' })).json; assert.equal(r.ok, false);
  x.via(); assert.equal((await x.pc({ do: 'code' })).json.ok, true);
});

test('bật rồi khởi động lại thì tự mở lại; tệp cấu hình hỏng thì coi như tắt', async () => {
  const x = await boot(); const { cookie } = await x.pair(); await new Promise(ok => { x.s.server.close(ok); x.s.server.closeAllConnections(); });
  const y = await startServer({ port: 0, gameDir: game, botsDir: dir, ledgerFile: path.join(dir, 'z.json'), phoneFile: x.phoneFile, dryRun: false });
  assert.equal((await x.ask('/api/state', { headers: { cookie } })).status, 200); y.server.close();
  fs.writeFileSync(x.phoneFile, '{hỏng'); const d = createDevices({ file: x.phoneFile }); assert.equal(d.cfg.enabled, false); assert.ok(d.broken);
});
