// Việc con: ai là mẹ, một dòng cho nhiều lượt, đọc và nhắn worker, không lộ suy nghĩ và lệnh. node --test (Orca giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { mapKids, mergeKid, parentIn } from '../lib/workers.mjs';
import { mapTranscript } from '../lib/transcript.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-viec-'));
const file = path.join(dir, 's.json'), log = path.join(dir, 'log');
Object.assign(process.env, { BRIDGE_ORCA_BIN: fileURLToPath(new URL('../fake/fake-orca.mjs', import.meta.url)), BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: log });
const id = n => `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`;
const now = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
const chat = (n, title, more) => ({ id: id(n), title, home: false, lastActivityAt: now - n * 1000, lastTurn: { state: 'settled', outcome: 'success' }, ...more });
const brief = (mom, me, task = 'Làm việc này') => `You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:${mom}\nYour task ID is: task_1\nYour Orca session ID is: orca_session_id:${me}\n\nThe coordinator cannot see this chat. LOI-DAN-CUA-ORCA\n\n=== TASK ===\n${task}`;
const work = (d, title, from, more) => ({ dispatchId: d, title, agent: 'claude', state: 'working', startedAt: now - 60e3, source: { source: 'app', title: from }, ...more });
const say = (role, text) => ({ kind: 'message', role, text });
const calls = () => fs.readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l).args);

async function boot(s, opts = {}) {
  const save = () => fs.writeFileSync(file, JSON.stringify({ bots: [{ id: 'b1', name: 'BOT A', agent: 'claude' }, { id: 'b2', name: 'BOT B', agent: 'claude' }], agents: [], items: [], ...s }));
  save(); fs.rmSync(log, { force: true });
  const box = opts.box ?? fs.mkdtempSync(path.join(dir, 'kho-'));
  const srv = await startServer({ port: 0, gameDir: dir, botsDir: dir, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json'), dryRun: false, ...opts });
  const u = `http://127.0.0.1:${srv.port}`, headers = { 'x-bridge-token': srv.token };
  const get = async p => (await fetch(u + p, { headers })).json();
  const post = async (p, body) => (await fetch(u + p, { method: 'POST', headers: { ...headers, origin: u, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const kids = async (n = 0) => (await get('/api/state')).bots[n].kids;
  const until = async f => { for (let i = 0; i < 80; i++) { const v = await f(); if (v) return v; await sleep(50); } return null; };
  return { box, save, get, post, kids, until, read: (c, b = 'b1') => get(`/api/chat?botId=${b}&chatId=${encodeURIComponent(c)}`), close: () => srv.server.close() };
}

test('mẹ tìm theo mã: hai chat trùng tên, mẹ đổi tên, mẹ đã đóng, việc của worker khác giao', async t => {
  const s = {
    chatsOf: { 'BOT A': [chat(1, 'Trùng tên'), chat(2, 'Trùng tên'), chat(3, 'Tên mới sau khi đổi')], 'BOT B': [] },
    allOf: { 'BOT A': [chat(1, 'Trùng tên'), chat(2, 'Trùng tên'), chat(3, 'Tên mới sau khi đổi'), chat(4, 'Mẹ đã đóng', { closed: true })] },
    workOf: { 'BOT A': [work('ctx_a1', 'Việc 1', 'Trùng tên'), work('ctx_a2', 'Việc 2', 'Trùng tên'), work('ctx_a3', 'Việc 3', 'Tên cũ'), work('ctx_a4', 'Việc 4', 'Mẹ đã đóng', { state: 'completed' }),
      work('ctx_a5', 'Việc 5', 'Trùng tên'), work('ctx_a6', 'Việc 6', 'Tên mới sau khi đổi'), work('ctx_a7', 'Cháu', 'x')] },
    workers: { ctx_a1: { chat: id(11) }, ctx_a2: { chat: id(12) }, ctx_a3: { chat: id(13) }, ctx_a4: { chat: id(14), completedAt: new Date(now - 5e3).toISOString() }, ctx_a5: { broken: true }, ctx_a6: { broken: true }, ctx_a7: { chat: id(17) } },
    transcripts: Object.fromEntries([[11, 1], [12, 2], [13, 3], [14, 4], [17, 11]].map(([k, m]) => [id(k), { entries: [say('user', brief(id(m), id(k)))] }])),
  };
  const b = await boot(s); t.after(b.close);
  const row = await b.until(async () => { const k = Object.fromEntries((await b.kids()).map(k => [k.task ?? k.title, k])); return k['Việc 2'].parent && k['Việc 1'].parent && k['Việc 3'].parent && k['Cháu'].parent && k['Việc 4'].endedAt ? k : null; });
  assert.ok(row);
  assert.deepEqual(['Việc 1', 'Việc 2', 'Việc 3', 'Việc 4', 'Cháu'].map(n => row[n].parent), [id(1), id(2), id(3), id(4), id(1)]);
  assert.equal(row['Việc 5'].parent, null, 'tên trùng thì không đoán');
  assert.equal(row['Việc 6'].parent, id(3), 'không có mã thì lùi về tên khớp đúng một chat');
  assert.deepEqual((await b.get('/api/state')).bots[0].closed.map(c => c.id), [id(4)]);
  // bật lại: đọc sổ, không tra nữa; sổ chỉ có mã
  await sleep(700);
  const book = fs.readFileSync(path.join(b.box, 'viec-con.json'), 'utf8');
  assert.ok(!/Việc|Trùng|LOI-DAN/.test(book)); assert.ok(book.includes(id(2)));
  const again = await boot(s, { box: b.box }); t.after(again.close);
  assert.equal((await again.kids()).find(k => k.title === 'Việc 2').parent, id(2));
  await sleep(300);
  assert.ok(!calls().some(a => a.includes('ctx_a1') || a.includes('ctx_a2')), 'việc đã biết thì không hỏi Orca lại');
});

test('nhiều lượt một dòng, lỗi, chờ người, đứng đợi, Codex, 30 việc con', () => {
  const chats = [chat(1, 'Mẹ')], book = new Map([['d1', { chat: id(11), parent: id(1) }], ['d2', { chat: id(11), parent: id(1) }], ['d3', { chat: id(13), parent: id(1) }]]);
  const agents = [{ orcaSessionId: id(11), kind: 'chat', state: 'working', title: 'Tên worker trong Orca' }, { orcaSessionId: id(13), kind: 'chat', state: 'blocked' }];
  const list = mapKids({ chats, agents, book, work: [work('d1', 'Lượt đầu', 'Mẹ', { startedAt: 1, state: 'completed' }), work('d2', 'Lượt hai', 'Mẹ', { startedAt: 9 }), work('d3', 'Hỏi', 'Mẹ', { agent: 'codex' }),
    work('d4', 'Hỏng', 'Mẹ', { state: 'failed' }), work('d5', 'Dừng', 'Mẹ', { state: 'stopped' }), work('d6', 'Đợi', 'Mẹ', { idle: true }), ...Array.from({ length: 30 }, (_, i) => work('x' + i, 'Việc ' + i, 'Mẹ', { startedAt: i }))] });
  assert.equal(list.length, 35);
  const of = n => list.find(k => k.title === n || k.task === n);
  assert.deepEqual([of('Lượt hai').title, of('Lượt hai').state, of('Lượt hai').open, of('Lượt đầu')], ['Tên worker trong Orca', 'run', true, undefined]);
  assert.deepEqual([of('Hỏi').state, of('Hỏi').agent, of('Hỏng').state, of('Dừng').state, of('Đợi').state, of('Đợi').open], ['ask', 'codex', 'err', 'stop', 'wait', false]);
  assert.ok(list.every(k => k.parent === id(1)));
});

test('mã mẹ chỉ lấy từ lời giao việc, không lấy từ chữ khác', () => {
  assert.equal(parentIn([brief(id(1), id(9)), brief(id(2), id(9)), `Your coordinator's Orca session ID is: orca_session_id:${id(3)}`]), id(2));
  assert.equal(parentIn(['chào']), null);
});

test('đoạn chat worker: chữ đủ, có giờ, không lộ suy nghĩ, lệnh, kết quả, lời dặn của Orca', async t => {
  const long = 'Câu trả lời dài. '.repeat(120).trim(), messages = [
    { role: 'user', timestamp: now - 9e4, blocks: [{ type: 'text', text: brief(id(1), id(11)).slice(0, 1200) }] },
    { role: 'reasoning', timestamp: now - 8e4, blocks: [{ type: 'text', text: 'SUY-NGHI' }] },
    { role: 'assistant', timestamp: now - 7e4, blocks: [{ type: 'tool-call', name: 'Bash', input: { command: 'LENH-THO', description: 'Chạy bài kiểm' }, state: 'completed', callId: 'c', durationMs: 4000 }, { type: 'tool-result', output: 'KET-QUA', callId: 'c', isError: true }] },
    { role: 'assistant', timestamp: now - 6e4, blocks: [{ type: 'text', text: long.slice(0, 1200) + '…' }] }];
  const b = await boot({ chatsOf: { 'BOT A': [chat(1, 'Mẹ')], 'BOT B': [chat(5, 'Khác')] }, workOf: { 'BOT A': [work('ctx_1', 'Việc 1', 'Mẹ'), work('ctx_2', 'Dạng cửa sổ lệnh', 'Mẹ', { state: 'completed' })] },
    agents: [{ orcaSessionId: id(11), kind: 'chat', state: 'working', workspace: 'x' }], workers: { ctx_1: { chat: id(11), messages }, ctx_2: { messages } },
    transcripts: { [id(11)]: { state: 'working', agent: 'claude', entries: [say('user', brief(id(1), id(11))), { kind: 'tool', name: 'Bash', state: 'completed' }, say('assistant', long), say('user', `──── From: ORCA (orca_session_id:${id(1)}) (status) ────\nSubject: Chỉnh hướng\nlàm gọn hơn\n────────────────────────────`), say('user', 'sếp gõ thẳng')] } } });
  t.after(b.close);
  await b.until(async () => (await b.kids()).find(k => k.id === id(11) && k.parent));
  const c = await b.read(id(11));
  assert.deepEqual(c.entries.map(e => e.k), ['mail', 'steps', 'bot', 'mail', 'me']);
  assert.deepEqual([c.entries[0].from, c.entries[0].text, c.entries[3].from], ['Chat mẹ', 'Làm việc này', 'Chat mẹ']);
  assert.deepEqual(c.entries[1].list, [{ t: 'Chạy bài kiểm', at: now - 7e4, end: now - 66e3, bad: true }]);
  assert.equal(c.entries[2].text, long); assert.equal(c.entries[2].at, now - 6e4); assert.equal(c.log, 'ok');
  assert.equal((await b.get(`/api/chat?botId=b1&chatId=${id(11)}&rev=${c.rev}`)).same, true);
  const old = await b.read('viec.ctx_2');           // không có phiên chat: đọc bằng worker-read
  assert.ok(old.ok && old.entries.some(e => e.k === 'bot'));
  assert.ok(!/SUY-NGHI|LENH-THO|KET-QUA|LOI-DAN/.test(JSON.stringify([c, old])));
  assert.equal((await b.read(id(11), 'b2')).ok, false, 'bot khác không đọc được');
  assert.equal((await b.read(id(77))).ok, false);
});

test('nhắn worker: đúng phiên, một lần; đã đóng, của bot khác thì từ chối', async t => {
  const b = await boot({ chatsOf: { 'BOT A': [chat(1, 'Mẹ')], 'BOT B': [chat(5, 'Khác')] }, workOf: { 'BOT A': [work('ctx_1', 'Mở', 'Mẹ'), work('ctx_2', 'Đóng', 'Mẹ', { state: 'completed' })] },
    agents: [{ orcaSessionId: id(11), kind: 'chat', state: 'done', workspace: 'x' }, { orcaSessionId: id(99), kind: 'chat', state: 'done', workspace: 'Chat riêng của người khác' }],
    workers: { ctx_1: { chat: id(11) }, ctx_2: { chat: id(12) } }, transcripts: {} });
  t.after(b.close);
  await b.until(async () => (await b.kids()).every(k => !k.id.startsWith('viec.')));
  const send = (chatId, botId = 'b1', n = Math.random()) => b.post('/api/send', { botId, chatId, text: 'chào', requestId: 'req-0000' + n });
  const sends = () => calls().filter(a => a[0] === 'agent' && a[1] === 'send');
  const [x, y] = await Promise.all([send(id(11), 'b1', 1), send(id(11), 'b1', 1)]);
  assert.ok(x.ok && y.ok); assert.equal(sends().length, 1); assert.equal(sends()[0][2], `orca_session_id:${id(11)}`);
  assert.match((await send(id(12))).error, /đã đóng/);
  assert.match((await send(id(11), 'b2')).error, /không thuộc bot/);
  assert.match((await send(id(99))).error, /không thuộc bot/);
  assert.equal((await b.post('/api/open', { botId: 'b1', chatId: id(99) })).ok, false);
  assert.equal(sends().length, 1);
});

test('ghép giờ khi một bên thiếu', () => {
  assert.equal(mapTranscript({ entries: mergeKid(null, [{ role: 'assistant', timestamp: 5, blocks: [{ type: 'text', text: 'xong' }] }]) }).entries[0].text, 'xong');
  assert.equal(mergeKid([say('assistant', 'Viewed image\n[image]')], [])[0].kind, 'tool');
});
