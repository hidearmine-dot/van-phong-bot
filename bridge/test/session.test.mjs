// Tiến trình, giờ và ảnh lấy từ tệp phiên giả. node --test  (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { plainSay, plainTool } from '../lib/session-log.mjs';

const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cty-phien-')));
const file = path.join(dir, 'orca.json');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: path.join(dir, 'log') });
const bots = path.join(dir, 'bots'), home = path.join(bots, 'nha'), top = path.join(dir, 'projects'), proj = path.join(top, home.replace(/[^A-Za-z0-9]/g, '-'));
fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(proj, { recursive: true }); fs.writeFileSync(path.join(home, 'bot.json'), '{"id":"b1"}');
const T0 = Date.now() - 600e3, ts = s => new Date(T0 + s * 1000).toISOString();
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(90, 5)]);
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const user = (s, content, x = {}) => ({ type: 'user', timestamp: ts(s), message: { role: 'user', content }, ...x });
const bot = (s, ...content) => ({ type: 'assistant', timestamp: ts(s), message: { role: 'assistant', content } });
const say = text => ({ type: 'text', text }), use = (tid, name, input) => ({ type: 'tool_use', id: tid, name, input });
const result = (s, tid, bad, content = 'KET-QUA-THO') => user(s, [{ type: 'tool_result', tool_use_id: tid, is_error: !!bad, content }]);
const write = (n, rows) => { const f = path.join(proj, `${id(n)}.jsonl`); fs.writeFileSync(f, rows.map(r => JSON.stringify(r) + '\n').join('')); return f; };
const LAST = 'Xong phần đầu, tôi kiểm lại rồi báo sếp ngay.', MID = 'Tôi xem ảnh rồi, giờ sửa phần chân trang trước.';
const rows = [
  { type: 'api-request-blob', message: { role: 'user', content: [say(LAST)] } },
  user(0, [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG.toString('base64') } }, say('[Image #1] sửa giúp chân trang\n<nhac-he-thong>RIENG</nhac-he-thong>')]),
  user(1, 'TÓM TẮT sửa giúp chân trang', { isCompactSummary: true }),
  bot(2, { type: 'thinking', thinking: 'SUY-NGHI-RIENG' }), bot(3, say(MID)),
  { type: 'call-started', timestamp: ts(4), toolUseId: 't1', name: 'Bash', input: { command: 'LENH-THO --token=abc', description: 'Chạy bài kiểm chân trang' } },
  bot(5, use('t1', 'Bash', { command: 'LENH-THO --token=abc', description: 'Chạy bài kiểm chân trang' })), result(9, 't1', true),
  bot(10, use('t2', 'Read', { file_path: 'C:/bi-mat.txt' })), result(11, 't2'),
  bot(12, say(LAST)),
];
const entries = [
  { kind: 'message', role: 'user', text: '[Image #1] sửa giúp chân trang\n[image]' }, { kind: 'message', role: 'assistant', text: MID },
  { kind: 'tool', name: 'Bash', state: 'failed' }, { kind: 'tool', name: 'Read', state: 'completed' }, { kind: 'message', role: 'assistant', text: LAST },
];
const scenario = (list = entries, extra = {}) => fs.writeFileSync(file, JSON.stringify({ bots: [{ id: 'b1', name: 'B', agent: 'claude' }], chats: [{ id: 'c1', title: 'x', home: true, lastActivityAt: T0 }], items: [], work: [], agents: [], transcripts: { c1: { entries: list, state: 'working', ...extra } } }));
async function boot(t) {
  const m = fs.mkdtempSync(path.join(dir, 'kho-'));
  const s = await startServer({ port: 0, gameDir: dir, botsDir: bots, ledgerFile: path.join(m, 'requests.json'), mediaDir: m, phoneFile: path.join(m, 'p.json'), dryRun: true, sessionLogs: { roots: [top] } });
  t.after(() => { s.server.close(); s.server.closeAllConnections(); });
  const ask = (url, headers = {}) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: s.port, path: url, agent: false, headers: { 'x-bridge-token': s.token, ...headers } }, r => { const got = []; r.on('data', c => got.push(c)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, buf: Buffer.concat(got) })); }).on('error', no));
  return { ask, read: async () => JSON.parse((await ask('/api/chat?botId=b1&chatId=c1')).buf) };
}
const clear = () => { for (const f of fs.readdirSync(proj)) fs.rmSync(path.join(proj, f)); };

test('nối đúng tệp: có giờ, câu mô tả, bước lỗi, ảnh sếp gửi; không lộ lệnh, kết quả, suy nghĩ', async t => {
  clear(); const f = write(1, rows); write(2, [user(0, 'việc khác'), bot(1, say('Một câu trả lời khác hẳn của phiên khác.'))]); scenario();
  const before = fs.readFileSync(f), x = await boot(t), c = await x.read();
  assert.equal(c.log, 'ok');
  assert.deepEqual(c.entries.map(e => [e.k, e.at ?? null]), [['me', T0], ['bot', T0 + 3000], ['steps', null], ['bot', T0 + 12000]]);
  assert.deepEqual(c.entries[2].list, [{ t: 'Chạy bài kiểm chân trang', at: T0 + 4000, end: T0 + 9000, bad: true }, { t: 'Đọc tệp', at: T0 + 10000, end: T0 + 11000 }]);
  assert.deepEqual(c.turn, { at: T0, n: 2 });
  assert.doesNotMatch(JSON.stringify(c), /LENH-THO|KET-QUA|SUY-NGHI|RIENG|bi-mat|jsonl|TÓM TẮT/);
  const [shot] = c.entries[0].shots; assert.equal(c.entries[0].files, undefined);
  const img = await x.ask('/api/shot?id=' + shot);
  assert.equal(img.headers['content-type'], 'image/png'); assert.ok(img.buf.equals(PNG)); assert.match(img.headers['content-security-policy'], /sandbox/); assert.equal(img.headers['x-content-type-options'], 'nosniff');
  assert.equal((await x.ask('/api/shot?id=' + shot, { 'if-none-match': img.headers.etag })).status, 304);
  for (const bad of ['', 'a'.repeat(24), encodeURIComponent(f)]) assert.equal((await x.ask('/api/shot?id=' + bad)).status, 404);
  assert.equal((await x.ask('/api/shot?id=' + shot, { 'x-bridge-token': 'sai' })).status, 401);
  assert.ok(fs.readFileSync(f).equals(before), 'tệp phiên không đổi');
});

test('bước mới viết thêm hiện ngay, kể cả khi dòng cuối đang viết dở', async t => {
  clear(); const f = write(1, rows); scenario(); const x = await boot(t); await x.read();
  const line = JSON.stringify(bot(20, use('t3', 'Grep', { description: null }))) + '\n';
  fs.appendFileSync(f, line.slice(0, 40)); await new Promise(r => setTimeout(r, 1600));
  assert.equal((await x.read()).entries.length, 4);
  fs.appendFileSync(f, line.slice(40)); await new Promise(r => setTimeout(r, 1600));
  const c = await x.read(); assert.deepEqual(c.entries.at(-1).list, [{ t: 'Tìm trong tệp', at: T0 + 20000, run: true }]); assert.equal(c.turn.n, 3);
});

test('không chắc thì không đoán: hai phiên cùng câu, phiên khác, bot Codex', async t => {
  clear(); write(1, rows); write(2, rows); scenario(); const a = await (await boot(t)).read();
  assert.equal(a.log, 'none'); assert.equal(a.entries[0].files, 1); assert.deepEqual(a.entries[2].list.map(s => s.t), ['Chạy lệnh', 'Đọc tệp']);
  clear(); write(1, [...rows]); write(2, [...rows, bot(30, say('Phiên rẽ nhánh đã nói tiếp câu này rồi.'))]); assert.equal((await (await boot(t)).read()).log, 'ok', 'bản rẽ nhánh nói tiếp thì chọn bản gốc');
  clear(); write(1, [user(0, 'x'), user(1, [{ type: 'tool_result', tool_use_id: 'q', content: LAST + MID }])]); assert.equal((await (await boot(t)).read()).log, 'none', 'chỉ nhắc lại chữ trong kết quả công cụ thì không phải');
});

test('tệp lớn: chỉ đọc phần đuôi, đọc lùi khi cần', async t => {
  clear(); const f = path.join(proj, `${id(1)}.jsonl`), fat = JSON.stringify({ type: 'api-request-blob', message: 'x'.repeat(1 << 20) }) + '\n', h = fs.openSync(f, 'w');
  for (let i = 0; i < 100; i++) fs.writeSync(h, fat);
  fs.writeSync(h, rows.slice(0, 5).map(r => JSON.stringify(r) + '\n').join('')); for (let i = 0; i < 9; i++) fs.writeSync(h, fat); fs.writeSync(h, rows.slice(5).map(r => JSON.stringify(r) + '\n').join('')); fs.closeSync(h);
  scenario(); const x = await boot(t), t1 = performance.now(), c = await x.read(), ms = performance.now() - t1; assert.equal(c.log, 'ok'); assert.equal(c.entries[0].at, T0); assert.ok(ms < 2500, `${ms} ms`);
});

test('tên công cụ bằng lời thường; mô tả che chỗ giống khoá', () => {
  assert.equal(plainTool('Edit'), 'Sửa tệp'); assert.equal(plainTool('mcp__claude_ai_Kho__sql'), 'Dùng Kho: sql'); assert.equal(plainTool('<b>x'), 'Dùng công cụ b x');
  assert.equal(plainSay('Gọi web với token sk1234567 rồi xem'), 'Gọi web với token … rồi xem'); assert.doesNotMatch(plainSay('dùng AbCdEfGhIjKlMnOpQrStUvWx12345678'), /AbCd/); assert.equal(plainSay('Tìm key còn thiếu trong bảng'), 'Tìm key còn thiếu trong bảng'); assert.equal(plainSay(5), null);
});
