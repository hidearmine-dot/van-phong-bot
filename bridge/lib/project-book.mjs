// Sổ dự án (du-an.json, ghi được) và sổ số kết quả (so-du-an.json, CHỈ ĐỌC). Tệp hỏng thì báo, không bao giờ ghi đè lên tệp hỏng.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SEED } from './project-seed.mjs';

const MAX_GIVEN = 1000;
const home = p => String(p).replace(/^~(?=\/)/, os.homedir().replace(/\\/g, '/'));
const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);

/** listed(): dự án khai trong van-phong.json (hoặc null). Có khai thì đó là danh sách; du-an.json chỉ giữ phần chọn trong game (bot lo, chưa cần bot). */
export function createProjectBook({ dir, listed = () => null }) {
  const bookFile = path.join(dir, 'du-an.json'), numberFile = path.join(dir, 'so-du-an.json');
  const parse = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(bookFile, JSON.stringify(listed() ? { ...SEED, duAn: [] } : SEED, null, 1), { flag: 'wx' }); } catch { /* đã có: giữ nguyên */ }

  function read() {
    let raw = null, error = null; const mine = listed();
    try { raw = parse(bookFile); if (!Array.isArray(raw?.duAn) || (!raw.duAn.length && !mine)) throw new Error(); } catch { error = 'Sổ dự án (du-an.json) bị hỏng, đang dùng danh sách gốc. Chưa ghi gì vào tệp đó.'; raw = structuredClone(SEED); }
    const chosen = p => { const r = mine && raw.duAn.find(x => x?.id === p?.id); return r ? { ...p, ...('bot' in r ? { bot: r.bot } : {}), ...(r.chuaCanBot ? { chuaCanBot: true } : {}) } : p; };
    const seen = new Set(), projects = (mine ?? raw.duAn).map(chosen).filter(p => p && typeof p.id === 'string' && p.ten && !seen.has(p.id) && seen.add(p.id))
      .map(p => ({ ...p, ten: String(p.ten), kho: list(p.kho), tuKhoa: list(p.tuKhoa), nhacToi: list(p.nhacToi), thuMuc: list(p.thuMuc).map(home), git: typeof p.git === 'string' ? home(p.git) : null }))
      .sort((a, b) => !!b.trongTam - !!a.trongTam || (a.thuTu ?? 99) - (b.thuTu ?? 99));
    return { projects, given: raw.gan && typeof raw.gan === 'object' ? raw.gan : {}, today: raw.homNay ?? null, error, raw };
  }
  /** Đọc lại ngay trước khi ghi để không đè phần bot hay sếp vừa sửa tay. */
  function change(fn) {
    const { raw, error } = read();
    if (error) return { ok: false, error: 'Sổ dự án đang hỏng nên chưa ghi được' };
    fn(raw);
    const keys = Object.keys(raw.gan ??= {}); for (const k of keys.slice(0, Math.max(0, keys.length - MAX_GIVEN))) delete raw.gan[k];
    try { fs.writeFileSync(bookFile + '.moi', JSON.stringify(raw, null, 1)); fs.renameSync(bookFile + '.moi', bookFile); return { ok: true }; } catch { return { ok: false, error: 'Không ghi được sổ dự án' }; }
  }
  function numbers() {
    let text;
    try { text = fs.readFileSync(numberFile, 'utf8'); } catch { return { map: {}, error: null }; } // chưa có tệp: từng cây ghi "chưa có số"
    try { return { map: JSON.parse(text.replace(/^\uFEFF/, '')).duAn ?? {}, error: null }; } catch { return { map: {}, error: 'Tệp số kết quả (so-du-an.json) bị hỏng' }; }
  }
  return { read, change, numbers };
}
