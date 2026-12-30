// Đổi bản: dừng êm, một kho một cầu nối, tắt bản cũ rồi chuyển dữ liệu. Chạy cầu nối thật trong tiến trình riêng, Orca giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cty-doi-'))), here = fileURLToPath(new URL('..', import.meta.url));
const scene = path.join(root, 's.json'), log = path.join(root, 'log'), kho = path.join(root, 'du-lieu');
fs.writeFileSync(log, '');
const copy = v => { const to = path.join(root, v, 'bridge'); fs.cpSync(here, to, { recursive: true, filter: f => !/[\\/]\.data/.test(f) }); fs.mkdirSync(path.join(root, v, 'game')); return to; };
const v6 = copy('v6');
const world = extra => fs.writeFileSync(scene, JSON.stringify({ bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [{ id: 'c1', title: 'x', home: true, lastActivityAt: 1 }], items: [], work: [], agents: [], transcripts: {}, ...extra }));
const env = extra => ({ ...process.env, PORT: '0', CTY_DU_LIEU: kho, DRY_RUN: '', APPDATA: root, BRIDGE_ORCA_BIN: path.join(v6, 'fake/fake-orca.mjs'), BRIDGE_FAKE_FILE: scene, BRIDGE_FAKE_LOG: log, ...extra });
function run(file, args = [], extra = {}) {
  const c = spawn(process.execPath, [file, ...args], { env: env(extra) }); let out = '';
  for (const s of [c.stdout, c.stderr]) s.on('data', d => { out += d; });
  const over = new Promise(r => c.on('exit', code => r({ code, out })));
  return { c, over, text: () => out };
}
async function serve(bridge, extra) {
  const p = run(path.join(bridge, 'server.mjs'), [], extra);
  for (let i = 0; i < 100 && !/\?k=/.test(p.text()); i++) await new Promise(r => setTimeout(r, 50));
  const url = new URL(/http:\/\/127\.0\.0\.1:\d+\/\?k=[\w-]+(?=\s)/.exec(p.text())[0]);
  const send = (text, requestId) => fetch(url.origin + '/api/send', { method: 'POST', headers: { origin: url.origin, 'content-type': 'application/json', 'x-bridge-token': url.searchParams.get('k') }, body: JSON.stringify({ botId: 'b1', chatId: 'c1', text, requestId }) }).then(r => r.json());
  return { ...p, send };
}
const sends = () => fs.readFileSync(log, 'utf8').split('\n').filter(l => l.includes('"agent","send"')).length;
const pause = ms => new Promise(r => setTimeout(r, ms));
const till = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); assert.ok(f()); };

test('dừng êm: tin đang gửi xong mới thoát, tin mới bị từ chối và không gửi, kho dùng tiếp được', async () => {
  world({ sendDelay: 2000 });
  const a = await serve(v6), before = sends();
  const first = a.send('đang trên đường', 'req-tren-duong'); await till(() => sends() > before);
  const twin = run(path.join(v6, 'server.mjs')); assert.deepEqual([(await twin.over).code, /Đã có một cầu nối khác/.test(twin.text())], [1, true]);
  const stop = run(path.join(v6, 'tools/dung-em.mjs')); await till(() => /Đang dừng/.test(a.text()));
  const late = await a.send('tới muộn', 'req-toi-muon'); assert.equal(late.accepted, false); assert.match(late.error, /đang đổi bản nên tin này chưa gửi/);
  assert.equal((await first).accepted, true);
  assert.match((await stop.over).out, /ĐÃ DỪNG\. Không có tin nào dở dang/); assert.equal((await a.over).code, 0);
  assert.equal(sends(), before + 1);
  assert.ok(new Map(JSON.parse(fs.readFileSync(path.join(kho, 'requests.json'), 'utf8'))).get('req-tren-duong').result.ok);
  world({}); const b = await serve(v6); assert.equal((await b.send('đang trên đường', 'req-tren-duong')).duplicate, true); assert.equal(sends(), before + 1);
  assert.match((await run(path.join(v6, 'tools/dung-em.mjs')).over).out, /ĐÃ DỪNG/); await b.over;
  assert.match((await run(path.join(v6, 'tools/dung-em.mjs')).over).out, /không chạy/);
});

test('đổi từ v5: không tắt khi chưa cho phép; cho phép thì chờ tin gửi xong rồi tắt và chuyển sổ', { skip: process.platform !== 'win32' && 'chỉ Windows tắt giúp được bản cũ' }, async () => {
  const v5 = copy('v5'), old = path.join(v5, '.data'), tool = path.join(v6, 'tools/chuyen-du-lieu.mjs'); fs.mkdirSync(old); fs.writeFileSync(path.join(old, 'phone.json'), '{"key":"k","devices":[]}');
  world({ sendDelay: 2500 }); const a = await serve(v5, { CTY_DU_LIEU: old }), before = sends();
  const first = a.send('tin sát giờ', 'req-sat-gio'); await till(() => sends() > before);
  const [no, yes] = await Promise.all([run(tool, [old]).over, run(tool, [old, '--tat-ban-cu']).over]);
  assert.deepEqual([no.code, /đang chạy/.test(no.out)], [1, true]);
  assert.equal(yes.code, 0, yes.out); assert.match(yes.out, /không có tin nào dở dang/); assert.match(yes.out, /ĐÃ CHUYỂN/);
  assert.equal((await first).accepted, true); await a.over;
  assert.ok(new Map(JSON.parse(fs.readFileSync(path.join(kho, 'requests.json'), 'utf8'))).get('req-sat-gio').result.ok);
});

test('tắt êm khi đang giữ tin: đưa hết sang hàng của Orca đúng thứ tự rồi mới thoát; tắt ngang thì tin nằm lại, mở ra không tự gửi', async () => {
  const busy = { queued: true, sendDelay: 200, agents: [{ orcaSessionId: 'c1', kind: 'chat', state: 'working', workspace: 'B', updatedAt: 1 }] }; world(busy);
  const args = () => fs.readFileSync(log, 'utf8').split('\n').filter(l => l.includes('"agent","send"')).map(l => JSON.parse(l).args), held = () => JSON.parse(fs.readFileSync(path.join(kho, 'hang-giu.json'), 'utf8')).giu;
  const a = await serve(v6), before = sends(); for (const [i, x] of ['giữ một', 'giữ hai', 'giữ ba'].entries()) assert.equal((await a.send(x, 'req-giu-' + i)).held, true);
  assert.equal(sends(), before); assert.equal(held().length, 3); assert.match((await run(path.join(v6, 'tools/dung-em.mjs')).over).out, /ĐÃ DỪNG/); assert.equal((await a.over).code, 0);
  assert.deepEqual(args().slice(before).map(x => [x[3], x.includes('--now')]), [['--text=giữ một', false], ['--text=giữ hai', false], ['--text=giữ ba', false]]); assert.equal(held().length, 0);
  const b = await serve(v6); assert.equal((await b.send('giữ bốn', 'req-giu-4')).held, true); b.c.kill('SIGKILL'); await b.over; world({}); const c = await serve(v6); await pause(3500);
  assert.equal(sends(), before + 3); assert.equal(held()[0].text, 'giữ bốn'); assert.match((await run(path.join(v6, 'tools/dung-em.mjs')).over).out, /DỪNG/); await c.over; assert.equal(sends(), before + 3); assert.equal(held().length, 1);
});
