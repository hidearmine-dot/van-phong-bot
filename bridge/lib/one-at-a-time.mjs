// Giữ chỗ kho dữ liệu và nhận lệnh dừng êm, qua một ống tên riêng (chỉ tài khoản đang đăng nhập ghi được).
// Windows: ống tự mất khi tiến trình chết. macOS, Linux: tệp ống cũ còn sót thì được dọn ở lần mở sau. Không bao giờ kẹt khoá cũ và không cần mở thêm API nào trên cổng web.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const WIN = process.platform === 'win32';
// CTY_ONG: đầu tên ống, để bản này và một bản khác tên cùng giữ chỗ trên một kho
export const pipeOf = dir => { const name = (process.env.CTY_ONG || 'van-phong-bot-') + crypto.createHash('sha256').update(WIN ? path.resolve(dir).toLowerCase() : path.resolve(dir)).digest('hex').slice(0, 24); return WIN ? '\\\\.\\pipe\\' + name : path.join(os.tmpdir(), name + '.sock'); };

/** Trả false nếu đã có cầu nối khác giữ kho này. onStop(reply) được gọi khi có lệnh dừng. */
export const holdData = async (dir, onStop) => {
  if (!WIN && fs.existsSync(pipeOf(dir)) && !await isHeld(dir)) fs.rmSync(pipeOf(dir), { force: true });
  return listen(dir, onStop);
};
const listen = (dir, onStop) => new Promise((ok, no) => {
  const s = net.createServer(c => {
    let text = '';
    c.on('error', () => {});
    c.setEncoding('utf8').on('data', d => {
      text += d;
      if (text === 'dung\n') onStop(clean => c.end(clean ? 'xong' : 'chua-ro')); else if (text.length > 4) c.destroy();
    });
  });
  s.once('error', e => (e.code === 'EADDRINUSE' || e.code === 'EACCES' ? ok(false) : no(e)));
  s.listen(pipeOf(dir), () => { if (!WIN) fs.chmodSync(pipeOf(dir), 0o600); ok(true); });
});

/** Xin cầu nối đang giữ kho dừng êm. Trả 'xong' | 'chua-ro' | 'khong-chay' | 'qua-lau'. */
export const askStop = (dir, ms = 50000) => new Promise(ok => {
  const c = net.connect(pipeOf(dir));
  let text = '', met = false;
  const t = setTimeout(() => { ok('qua-lau'); c.destroy(); }, ms);
  const end = v => { clearTimeout(t); ok(v); };
  c.on('connect', () => { met = true; c.write('dung\n'); });
  c.setEncoding('utf8').on('data', d => { text += d; });
  c.on('error', () => end(met ? 'chua-ro' : 'khong-chay'));
  c.on('close', () => end(text || (met ? 'chua-ro' : 'khong-chay')));
});

/** Kho này đang có cầu nối dùng không? */
export const isHeld = dir => new Promise(ok => { const c = net.connect(pipeOf(dir)); c.on('connect', () => { ok(true); c.destroy(); }); c.on('error', () => ok(false)); });
