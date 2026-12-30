// Nhật ký lỗi điện thoại và trang chèn sẵn. node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { clean, createPhoneLog, kindOf } from '../lib/phone-log.mjs';
import { dressPage } from '../lib/pages.mjs';
import { createDevices } from '../lib/phone-devices.mjs';
import { createPhoneGate } from '../lib/phone-gate.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-log-')), GAME = path.resolve(import.meta.dirname, '../../game');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';

test('câu lỗi bị lọc: không còn mã, khoá, tên máy, email, lời chat', () => {
  const key = crypto.randomBytes(32).toString('base64url');
  const out = clean(`Lỗi ABCD EFGH ABCDEFGH https://may.mang-thu.ts.net/ghep#ABCDEFGH?x=1 may.mang-thu.ts.net chu@thu.test ${key} "sếp ơi chọn màu nào"\nhai`);
  for (const x of ['ABCD', 'ts.net', 'chu@', key, 'sếp ơi', '\n']) assert.ok(!out.includes(x), x + ' | ' + out);
  assert.equal(clean("undefined is not an object (evaluating 'window.StandArt.images')"), "undefined is not an object (evaluating 'window.StandArt.images')");
  assert.equal(clean('x'.repeat(20) + ' ').length, 20); assert.ok(clean('ab '.repeat(500)).length <= 160);
  assert.equal(kindOf(UA), 'iPhone 18.5, trình duyệt'); assert.equal(kindOf(UA.replace(/ Safari.*/, '')), 'iPhone 18.5, biểu tượng');
});

test('tệp nhật ký có trần dung lượng và trần số dòng mỗi giờ', () => {
  let at = Date.now(); const file = path.join(dir, 'a.txt'), log = createPhoneLog({ file, now: () => at });
  const send = paired => log.error(UA, { loi: 'abc '.repeat(40), dong: '/assets/game.js:3:4', ban: 'v13', app: true }, paired);
  assert.equal(Array.from({ length: 20 }, () => send(false)).filter(Boolean).length, 6);
  for (let i = 0; i < 60; i++) { at += 3601e3; for (let j = 0; j < 30; j++) assert.equal(send(true), true); assert.ok(fs.statSync(file).size <= 64 * 1024); }
  assert.match(fs.readFileSync(file, 'utf8').trim().split('\n').at(-1), /iPhone 18\.5, biểu tượng \| v13 \| đã ghép \| .*\| \/assets\/game\.js:3:4$/);
  log.error(UA, { loi: 'x', dong: '/ghep#ABCDEFGH', ban: '<b>' }, true);
  assert.ok(!fs.readFileSync(file, 'utf8').includes('ABCDEFGH'));
});

test('trang gửi đi: có chữ và lớp canh trước mọi tệp, CSP chỉ mở đúng mã băm', () => {
  for (const name of ['index.html', 'pairing.html']) {
    const { html, csp } = dressPage(GAME, fs.readFileSync(path.join(GAME, name), 'utf8')), head = html.slice(0, html.indexOf('</head>'));
    assert.ok(!/<script src|rel="stylesheet"|http-equiv/.test(head), 'phần head không được chờ tệp nào');
    assert.ok(html.indexOf('OpenWatch') < html.search(/<script src/)); assert.ok(!/<!--canh/.test(html));
    for (const m of html.matchAll(/(?:src|href)="(\/?assets\/[^"]+\.(?:js|css)[^"]*)"/g)) assert.match(m[1], /\?b=\w{10}$/);
    const policy = csp("script-src 'self'; style-src 'self'"); assert.ok(!/unsafe/.test(policy));
    for (const tag of ['script', 'style']) { const body = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(html)[1]; assert.ok(policy.includes(crypto.createHash('sha256').update(body).digest('base64')), tag); }
  }
});

test('cửa /api/loi: chưa ghép vẫn gửi được, nhưng phải qua Serve, có Origin, dưới 2 KB', async t => {
  const port = await new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const TEN = "Tiệm 'Nắng' <b>", file = path.join(dir, 'phone.json'), out = path.join(dir, 'b.txt'), host = 'may.mang-thu.ts.net';
  fs.writeFileSync(file, JSON.stringify({ enabled: true, port, host, owner: 'chu@thu.test', key: 'k'.repeat(32), devices: [] }));
  const gate = createPhoneGate({ devices: createDevices({ file }), handle: async () => false, game: GAME, log: createPhoneLog({ file: out }), name: () => TEN });
  await gate.start(); t.after(() => gate.close());
  const ask = (url, { body, ...h } = {}, key = 'k'.repeat(32)) => new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, path: `/${key}${url}`, method: body === undefined ? 'GET' : 'POST', agent: false, headers: { host, 'x-forwarded-proto': 'https', 'x-forwarded-for': '100.101.1.2', 'tailscale-user-login': 'chu@thu.test', 'user-agent': UA, ...(body === undefined ? {} : { origin: `https://${host}`, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }), ...h } }, res => { let s = ''; res.on('data', c => (s += c)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text: s })); });
    r.on('error', no); r.end(body);
  });
  const body = JSON.stringify({ loi: 'hỏng', dong: ':1:2', ban: 'v13', app: true });
  assert.equal((await ask('/api/loi', { body })).status, 200);
  assert.equal((await ask('/api/loi', { body }, 'x'.repeat(32))).status, 404);
  assert.equal((await ask('/api/loi', { body, 'tailscale-user-login': 'khac@thu.test' })).status, 403);
  assert.equal((await ask('/api/loi', { body, origin: 'https://la.test' })).status, 403);
  assert.equal((await ask('/api/loi', { body: JSON.stringify({ loi: 'a'.repeat(3000) }) })).status, 413);
  assert.match(fs.readFileSync(out, 'utf8'), /chưa ghép \| hỏng \| :1:2/);
  const wrong = await ask('/', { accept: 'text/html', 'tailscale-user-login': 'khac@thu.test' });
  assert.equal(wrong.status, 403); assert.match(wrong.text, /tài khoản khác[\s\S]*Thử lại/); assert.ok(!wrong.text.includes('chu@'));
  // tên văn phòng lấy từ cấu hình ở trang ghép, trang báo lỗi và trang báo mất nối trong sw.js; ký tự lạ không phá được trang hay mã
  const an = "Tiệm &#39;Nắng&#39; &#60;b&#62;", sw = await ask('/sw.js'); assert.ok(wrong.text.includes(`<title>${an}</title>`)); assert.ok((await ask('/ghep')).text.includes(`<title>Ghép điện thoại với ${an}</title>`));
  assert.ok(sw.text.includes(`<title>${an}</title>`)); new vm.Script(sw.text); assert.ok(!sw.text.includes('Văn phòng bot'));
  assert.equal((await ask('/ghep?lai=1')).status, 200); assert.equal((await ask('/ghep')).headers['x-cty-khung'], undefined);
});
