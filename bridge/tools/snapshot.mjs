// Đối chiếu /api/state với chính Orca CLI trên máy này. Chỉ đọc, không ghi tệp nào trong kho. Chạy: node bridge/tools/snapshot.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../server.mjs';
import { orca, commandStats } from '../lib/orca.mjs';

const box = fs.mkdtempSync(path.join(os.tmpdir(), 'cty-snap-')); // không đụng kho dữ liệu, không mở cửa điện thoại
const s = await startServer({ port: 0, dryRun: true, ledgerFile: path.join(box, 'requests.json'), phoneFile: path.join(box, 'phone.json') });
const started = Date.now();
const state = await (await fetch(`http://127.0.0.1:${s.port}/api/state`, { headers: { 'x-bridge-token': s.token } })).json();
console.log('state ok', state.ok, 'bots', state.bots.length, 'handoffs', state.handoffs.length, `lần đầu ${Date.now() - started}ms`);

const list = (await orca(['bot', 'list', '--json'])).result.bots;
let bad = list.length === state.bots.length ? 0 : 1;
for (const b of list) {
  const [c, i, w] = await Promise.all([['chats'], ['item', 'list'], ['work', 'list']]
    .map(cmd => orca(['bot', ...cmd, `--bot=${b.name}`, ...(cmd[0] === 'item' ? ['--limit', '100'] : []), '--json'])));
  const mine = state.bots.find(x => x.id === b.id);
  const sorted = a => JSON.stringify([...a].sort());
  const checks = {
    chats: sorted(c.result.chats.map(x => x.id)) === sorted(mine.chats.map(x => x.id)),
    items: sorted(i.result.items.map(x => `${x.number}:${x.status}`)) === sorted(mine.items.filter(x => x.status !== 'done').map(x => `${x.number}:${x.status}`)),
    asks: sorted(new Set(i.result.items.filter(x => x.status === 'needs_you').map(x => x.number))) === sorted(new Set(mine.asks.filter(x => x.item).map(x => x.item))),
    works: sorted(w.result.items.filter(x => x.state === 'working').map(x => x.dispatchId)) === sorted(mine.works.map(x => x.dispatchId)),
  };
  const wrong = Object.keys(checks).filter(k => !checks[k]);
  bad += wrong.length;
  console.log(`${mine.name} | ${mine.slug} | ${mine.state} | asks ${mine.asks.length} works ${mine.works.length} items ${mine.items.length} chats ${mine.chats.length} | ${wrong.length ? 'LỆCH ' + wrong : 'khớp'}`);
}
console.log('lệch:', bad);
console.log(commandStats());

s.server.close();
