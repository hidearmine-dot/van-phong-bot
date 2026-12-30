// In đúng lệnh Tailscale để mở và đóng đường vào cho điện thoại. CHỈ IN, không chạy lệnh nào làm thay đổi Tailscale.
// Chưa có cấu hình thì tạo (du-lieu/phone.json) từ tên máy và tài khoản Tailscale của chính máy này, vẫn để TẮT.
import path from 'node:path';
import { DATA } from '../lib/orca.mjs';
import { createDevices } from '../lib/phone-devices.mjs';
import { command, identity, tunnel } from '../lib/tailscale.mjs';

const devices = createDevices({ file: path.join(DATA, 'phone.json') }), { cfg } = devices;
if (devices.broken) { console.error(devices.broken); process.exit(1); }
if (!cfg.host || !cfg.owner || !cfg.key) {
  const me = await identity();
  if (!me) { console.error('Tailscale chưa chạy hoặc chưa đăng nhập.'); process.exit(1); }
  devices.setUp(me);
}
console.log(`Máy: ${cfg.host}\nTài khoản được vào: ${cfg.owner}\nCông tắc trong game: ${cfg.enabled ? 'BẬT' : 'tắt'}\nĐường vào hiện tại: ${await tunnel(cfg)}\n`);
console.log(`Mở:   ${command(cfg)}\nXem:  tailscale serve status\nĐóng: tailscale serve --https=443 off`);
