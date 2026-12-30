// Đưa dữ liệu của bản cũ ra kho dùng chung du-lieu: tệp đã gửi, sổ media, điện thoại đã ghép, sổ chống gửi trùng.
//   node chuyen-du-lieu.mjs <thư mục>                 lấy từ kho dữ liệu của bản cũ, bản cũ phải tắt rồi
//   node chuyen-du-lieu.mjs <thư mục> --tat-ban-cu    chờ bản cũ gửi xong tin đang dở, tắt nó, rồi chuyển (chỉ Windows)
// Chỉ đọc dữ liệu bản cũ, không xoá gì ở đó. Chạy lại nhiều lần được. Không in nội dung hay khoá.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DATA as to } from '../lib/orca.mjs';
import { isHeld } from '../lib/one-at-a-time.mjs';

const args = process.argv.slice(2), close = args.includes('--tat-ban-cu');
const stop = text => { console.error('CHƯA CHUYỂN: ' + text); process.exit(1); };
const read = (dir, name) => { try { return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; return stop(`tệp ${name} ở ${dir} hỏng, xem lại bằng tay.`); } };
if (!args.some(a => !a.startsWith('--'))) stop('thiếu thư mục dữ liệu của bản cũ. Cách gọi: node bridge/tools/chuyen-du-lieu.mjs <thư mục>');
const from = path.resolve(args.find(a => !a.startsWith('--')));
const wait = ms => new Promise(r => setTimeout(r, ms));

if (from.toLowerCase() === to.toLowerCase()) stop('nơi lấy trùng nơi chép.');
if (!fs.existsSync(path.join(from, 'media.json')) && !fs.existsSync(path.join(from, 'phone.json'))) stop(`không thấy dữ liệu ở ${from}`);

// Cầu nối đang chạy sẽ ghi đè sổ bằng bản nhớ trong đầu nó
if (await isHeld(to)) stop('có cầu nối đang dùng kho mới. Dừng nó trước: node dung-em.mjs');
const oldServer = path.join(path.dirname(from), 'server.mjs').toLowerCase();
function oldPids() {
  if (process.platform !== 'win32') return []; // macOS, Linux: người dùng tự tắt bản cũ trước
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"name='node.exe'\" | Select-Object ProcessId,CommandLine) | ConvertTo-Json -Compress"], { encoding: 'utf8', windowsHide: true });
    return [JSON.parse(out || '[]')].flat().filter(p => p?.CommandLine?.toLowerCase().replaceAll('/', '\\').includes(oldServer)).map(p => p.ProcessId);
  } catch { return stop('không kiểm được cầu nối cũ đã tắt chưa.'); }
}
// Bản cũ ghi mã tin vào sổ TRƯỚC khi gửi và ghi kết quả sau khi gửi, nên mục chưa có kết quả là tin đang trên đường
const open = () => { try { return JSON.parse(fs.readFileSync(path.join(from, 'requests.json'), 'utf8')).filter(([, e]) => !e.result && Date.now() - e.at < 60000).length; } catch (e) { return e.code === 'ENOENT' ? 0 : 1; } };
const uploading = () => { try { return fs.readdirSync(path.join(from, 'media')).some(n => n.endsWith('.part') && Date.now() - fs.statSync(path.join(from, 'media', n)).mtimeMs < 5000); } catch { return false; } };
const pids = oldPids();
if (pids.length && !close) stop(`cầu nối ở ${path.dirname(from)} đang chạy. Tắt game rồi chạy lại, hoặc thêm --tat-ban-cu để chờ tin gửi xong rồi tắt giúp.`);
if (pids.length) {
  console.log('Chờ bản cũ gửi xong tin đang dở…');
  const until = Date.now() + 90000;
  let quiet = 0; // phải yên liên tục 1 giây mới tắt
  while (quiet < 10) { if (Date.now() > until) stop('bản cũ vẫn đang gửi sau 90 giây. Thử lại sau.'); quiet = open() || uploading() ? 0 : quiet + 1; await wait(100); }
  for (const p of pids) try { process.kill(p); } catch { /* vừa tự tắt */ }
  await wait(700);
  if (oldPids().length) stop('không tắt được bản cũ.');
  console.log(open() ? 'ĐÃ TẮT bản cũ, nhưng có tin vừa gửi chưa rõ kết quả: mở chat kiểm tra trước khi gửi lại.' : 'ĐÃ TẮT bản cũ, không có tin nào dở dang.');
}

const oldBook = read(from, 'media.json') ?? [], newBook = read(to, 'media.json') ?? [], have = new Set(newBook.map(f => f.id));
fs.mkdirSync(path.join(to, 'media'), { recursive: true });
let copied = 0, bytes = 0;
const lost = [];
for (const f of oldBook) {
  const name = `${f.id}.${f.ext}`, a = path.join(from, 'media', name), b = path.join(to, 'media', name);
  if (!/^[a-f0-9]{24}\.\w{2,4}$/.test(name) || !fs.existsSync(a)) { lost.push(f.id); continue; }
  if (fs.existsSync(b) && fs.statSync(b).size === fs.statSync(a).size) continue;
  fs.copyFileSync(a, b + '.part'); fs.renameSync(b + '.part', b);
  copied++; bytes += fs.statSync(b).size;
}
const write = (name, value) => { fs.writeFileSync(path.join(to, name + '.tmp'), JSON.stringify(value)); fs.renameSync(path.join(to, name + '.tmp'), path.join(to, name)); };
write('media.json', [...newBook, ...oldBook.filter(f => !have.has(f.id))]);
const sent = new Map(read(from, 'requests.json') ?? []);
for (const [k, v] of read(to, 'requests.json') ?? []) sent.set(k, v);
write('requests.json', [...sent]);
// Điện thoại: bản nào đổi sau thì dùng, bản kia giữ lại một bản lưu
for (const name of ['phone.json', 'thu-muc-xem.json']) {
  const a = path.join(from, name), b = path.join(to, name);
  if (!fs.existsSync(a)) continue;
  if (fs.existsSync(b)) {
    if (fs.readFileSync(a).equals(fs.readFileSync(b)) || fs.statSync(b).mtimeMs >= fs.statSync(a).mtimeMs) continue;
    fs.copyFileSync(b, b + '.truoc');
  }
  fs.copyFileSync(a, b);
}
// Soát lại: mọi mục trong sổ phải có tệp đúng cỡ
const bad = read(to, 'media.json').filter(f => { try { return fs.statSync(path.join(to, 'media', `${f.id}.${f.ext}`)).size !== f.size; } catch { return true; } });
const wrong = bad.filter(f => !lost.includes(f.id));
if (wrong.length) stop(`${wrong.length} tệp chép chưa đúng cỡ. Chạy lại lệnh này.`);
console.log(`ĐÃ CHUYỂN. Tệp trong sổ: ${oldBook.length}, vừa chép: ${copied} (${(bytes / 1048576).toFixed(1)} MB). Điện thoại đã ghép: ${read(to, 'phone.json')?.devices?.length ?? 0}. Mã tin đã gửi: ${sent.size}.`);
if (lost.length) console.log(`Bản cũ cũng đã thiếu ${lost.length} tệp.`);
console.log('Giữ nguyên thư mục bản cũ: chat cũ còn ghi đường dẫn tới đó.');
