// Tailscale giả khi kiểm: chỉ trả lời hai lệnh đọc. Lệnh khác thì báo lỗi, để lộ ngay nếu mã lỡ gọi lệnh thay đổi.
import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync(process.env.FAKE_TAILSCALE_FILE, 'utf8')), cmd = process.argv.slice(2).join(' ');
fs.appendFileSync(process.env.FAKE_TAILSCALE_FILE + '.log', cmd + '\n');
if (cmd === 'status --json' && s.status) console.log(JSON.stringify(s.status));
else if (cmd === 'serve status --json' && s.serve) console.log(JSON.stringify(s.serve));
else process.exit(1);
