// Hình nhân vật: 12 hình có sẵn, 4 hình dự bị (game/assets/du-bi), và hình tự thêm (game/assets/nhan-vat/<tên>/, xem README).
import fs from 'node:fs';
import path from 'node:path';

export const LOOKS = ['cu', 'tai-nghe', 'meo', 'robot', 'dai-bang', 'cao', 'tho', 'rong-xanh', 'ky-lan', 'gau', 'thu-ky', 'gau-meo'];
export const RESERVE = ['soc', 'canh-cut', 'vet', 'rua']; // thứ tự phát cho bot vào sau, khi 12 hình trên đã có người dùng

/** Mỗi thư mục là một nhân vật. Bot trùng tên thư mục thì tự mặc; bot khác thì ghi "hinh" trong van-phong.json. Thiếu tệp hay khai sai thì bỏ qua cả thư mục. */
export function characters(game) {
  const root = path.join(game, 'assets/nhan-vat');
  let names;
  try { names = fs.readdirSync(root).filter(n => /^[a-z0-9][a-z0-9-]*$/.test(n)).sort(); } catch { return []; }
  return names.flatMap(ten => {
    try {
      const at = f => path.join(root, ten, f), dang = fs.existsSync(at('dang.webp')) ? 'dang.webp' : 'dang.png';
      const mark = [dang, 'chan-dung.png', 'do-tren-ban.png'].map(f => { const s = fs.statSync(at(f)); return `${s.size}:${s.mtimeMs}`; }).join();
      const phong = fs.existsSync(at('cho-ngoi.json')) ? JSON.parse(fs.readFileSync(at('cho-ngoi.json'), 'utf8').replace(/^\uFEFF/, '')).phong ?? null : null;
      return [{ ten, dang, phong, mark }];
    } catch { return []; }
  });
}
