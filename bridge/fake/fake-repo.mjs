// gh và git giả: đọc khoá "repo" trong BRIDGE_FAKE_FILE. repo["chu/kho"] = { open:[…], merged:[…] } | "hong"; repo["git:<thư mục>"] = [[mã, ngày, tác giả, tên]…] | "hong".
import fs from 'node:fs';
const [tool, ...a] = process.argv.slice(2);
let repo = {}; try { repo = JSON.parse(fs.readFileSync(process.env.BRIDGE_FAKE_FILE, 'utf8')).repo ?? {}; } catch { /* không có kịch bản: kho trống */ }
const say = t => { process.stdout.write(t); process.exit(0); }, val = k => a[a.indexOf(k) + 1];
if (tool === 'gh') {
  if (a[0] !== 'pr' || a[1] !== 'list') process.exit(9); // chỉ được đọc
  const r = repo[val('-R')] ?? {}; if (r === 'hong') process.exit(1);
  say(JSON.stringify(r[val('--state')] ?? []));
}
const g = repo['git:' + val('-C')] ?? []; if (g === 'hong') process.exit(1);
if (a.includes('rev-parse')) say('abc');
if (a.includes('log')) say(g.map(c => c.join('\x1f')).join('\n'));
process.exit(9);
