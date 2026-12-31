// npm run test:ui: bài kiểm giao diện, cần Chrome. Mặc định 3 bài một lúc; bài gửi video chạy riêng sau cùng.
//   node test/chay-het.mjs phone        chỉ chạy các bài có chữ "phone"
//   SONG_SONG=1 node test/chay-het.mjs  máy yếu thì chạy từng bài
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const dir = import.meta.dirname, modes = { 'bang-viec': ['pc', 'hd', 'nho', 'port', 'land'], 'du-an-chat': ['pc', 'nho', 'port', 'land'], 'viec-con': ['pc', 'nho', 'port', 'land'], 'bot-la': ['1', '5', '16', '5 phone', '16 phone'], 'cay-chat': ['', 'phone', 'land'], 'du-bi': ['pc', 'port'], 'gap-nhau': ['pc', 'port'], 'hop-quyet': ['pc', 'hd', 'nho', 'port', 'land'], 'nhan-vat': ['pc', 'port'], 'thang-chuc': ['pc', 'hd', 'nho', 'port', 'land'], 'thu-sau': ['pc', 'hd', 'nho', 'port', 'land'], 'tu-sach': ['pc', 'port', 'land'], 'cong-ty': ['pc', 'hd', 'port', 'land'], 'hang-cho': ['pc', 'nho', 'port'], media: ['', 'phone'], 'mo-dien-thoai': ['ghep', 'cham', 'hong', 'tat', 'doi-ban', 'nhat-ky'], 'nhan-hang': ['pc', 'hd', 'nho', 'port', 'land'], phone: ['', 'land'], 'phong-san-pham': ['pc', 'hd', 'nho', 'port'], 'su-tu': ['pc', 'nho', 'port', 'calm'], 'tai-lieu': ['', 'phone'], 'tien-trinh': ['', 'phone'] };
const only = process.argv[2] ?? '', limit = Number(process.env.SONG_SONG) || 3;
const jobs = fs.readdirSync(dir).filter(f => f.endsWith('.test.cjs')).flatMap(f => (modes[f.split('.')[0]] ?? ['']).map(m => ({ f, m, name: (f.split('.')[0] + ' ' + m).trim() }))).filter(j => j.name.includes(only));
const run = j => new Promise(done => {
  const at = Date.now(), c = spawn(process.execPath, [path.join(dir, j.f), ...(j.m ? j.m.split(' ') : [])], { cwd: path.join(dir, '..') }); let out = '';
  for (const s of [c.stdout, c.stderr]) s.on('data', d => { out += d; });
  const late = setTimeout(() => { out += '\nHỎNG quá 8 phút, đã dừng'; c.kill(); }, 480e3);
  c.on('close', code => { clearTimeout(late); j.ok = code === 0; console.log(`${j.ok ? 'ĐẠT ' : 'HỎNG'} ${j.name} (${Math.round((Date.now() - at) / 1000)} giây)`); if (!j.ok) console.log(out.split('\n').filter(l => !/^\s*OK/.test(l)).join('\n').slice(-3000)); done(); });
});
const alone = jobs.filter(j => j.f.startsWith('media')), queue = jobs.filter(j => !alone.includes(j));
await Promise.all(Array.from({ length: limit }, async () => { while (queue.length) await run(queue.shift()); }));
for (const j of alone) await run(j);
const bad = jobs.filter(j => !j.ok);
console.log(bad.length ? `${bad.length}/${jobs.length} bài HỎNG: ${bad.map(j => j.name).join(', ')}` : `Đủ ${jobs.length} bài đạt.`);
process.exitCode = bad.length || !jobs.length ? 1 : 0;
