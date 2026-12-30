// Ai ngồi bàn nào, mang hình nào. Tự xếp cho 1 đến 16 bot; cùng một bot luôn cùng một hình và một bàn.
//   du-lieu/van-phong.json  người dùng sửa tay (không bắt buộc). Mẫu kèm chú thích: van-phong.mau.json ở gốc kho.
//   du-lieu/cho-ngoi.json   máy tự ghi: chỗ đã xếp, để lần sau không đổi. Xoá tệp này là xếp lại từ đầu.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { slugify } from './derive.mjs';

export const LOOKS = ['cu', 'tai-nghe', 'meo', 'robot', 'dai-bang', 'cao', 'tho', 'rong-xanh', 'ky-lan', 'gau', 'thu-ky', 'gau-meo'];
// Thứ tự bàn khớp với game/assets/data/floor-plan.js: 12 bàn có sẵn, rồi 4 bàn kê thêm khi đông người.
export const DESKS = ['ky-thuat', 'ky-thuat', 'ky-thuat', 'ky-thuat', 'nghien-cuu', 'nghien-cuu', 'truyen-thong', 'truyen-thong', 'tu-van', 'tu-van', 'giam-doc', 'hanh-chinh', 'nghien-cuu', 'nghien-cuu', 'truyen-thong', 'truyen-thong'];
export const ROOMS = [...new Set(DESKS)];
const FILL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 10, 12, 13, 14, 15]; // bàn trong phòng Giám đốc để sau cùng của 12 bàn đầu
const HUES = [330, 260, 190, 120];
export const START = {
  huongDan: ['Sửa tệp này để đổi tên văn phòng, chỗ ngồi, hình và dự án. Để trống "bot" thì tự xếp.', 'Mẫu đầy đủ kèm chú thích: van-phong.mau.json ở thư mục gốc.', 'Tên từng bot dùng ở đây: xem cho-ngoi.json cạnh tệp này. Sửa xong thì tải lại trang.'],
  congTy: { ten: 'Văn phòng bot' }, truongNhom: null, bot: {},
};

const num = s => crypto.createHash('sha256').update(s).digest().readUInt32BE(0);
const text = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const plainObject = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/** Hàm thuần. bots: [{ slug, name }]; wish: { slug: { ten, phong, hinh, mau } }; old: { slug: { ban, hinh, mau } }. Trả { seats, book, notes }. */
export function arrange(bots, wish = {}, old = {}) {
  const notes = [], seats = new Map(), taken = new Set(), book = { ...old };
  const order = [...bots.filter(b => wish[b.slug]), ...bots.filter(b => !wish[b.slug])];
  order.sort((a, b) => { const k = Object.keys(wish), i = k.indexOf(a.slug), j = k.indexOf(b.slug); return (i < 0) - (j < 0) || (i < 0 ? (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0) : i - j); });
  const here = new Set(bots.map(b => b.slug)), sit = (b, n) => { taken.add(n); seats.set(b.slug, { ban: n }); };
  // 1. Phòng ghi trong cấu hình, theo đúng thứ tự trong tệp
  for (const b of order) {
    const room = wish[b.slug]?.phong; if (!room) continue;
    if (!ROOMS.includes(room)) { notes.push(`${b.slug}: không có phòng "${room}"`); continue; }
    const n = DESKS.findIndex((r, i) => r === room && !taken.has(i));
    if (n < 0) notes.push(`${b.slug}: phòng "${room}" hết bàn, xếp chỗ khác`); else sit(b, n);
  }
  // 2. Chỗ cũ, 3. chỗ trống; bàn của bot vắng mặt chỉ lấy khi không còn chỗ nào khác
  for (const b of order) { const n = old[b.slug]?.ban; if (!seats.has(b.slug) && Number.isInteger(n) && n >= 0 && n < DESKS.length && !taken.has(n)) sit(b, n); }
  const away = new Set(Object.entries(old).filter(([s]) => !here.has(s)).map(([, v]) => v.ban));
  for (const b of order) if (!seats.has(b.slug)) { const free = FILL.filter(n => !taken.has(n)), n = free.find(n => !away.has(n)) ?? free[0]; if (n != null) sit(b, n); }

  // Hình: cấu hình, rồi hình đã nhớ, rồi hình tính từ tên. Hết 12 hình thì dùng lại, đổi màu.
  const looks = new Map(), used = new Map(), wear = (b, hinh, mau = null) => { looks.set(b.slug, { hinh, mau }); used.set(hinh, [...(used.get(hinh) ?? []), mau]); };
  for (const b of order) {
    const w = wish[b.slug]; if (!w?.hinh) continue;
    if (!LOOKS.includes(w.hinh)) { notes.push(`${b.slug}: không có hình "${w.hinh}"`); continue; }
    wear(b, w.hinh, Number.isFinite(w.mau) ? ((w.mau % 360) + 360) % 360 : null);
  }
  for (const b of order) { const o = old[b.slug]; if (!looks.has(b.slug) && LOOKS.includes(o?.hinh)) wear(b, o.hinh, Number.isFinite(o.mau) ? o.mau : null); }
  for (const b of order) {
    if (looks.has(b.slug)) continue;
    const from = num(b.slug), ring = LOOKS.map((_, i) => LOOKS[(from + i) % LOOKS.length]), least = Math.min(...LOOKS.map(k => used.get(k)?.length ?? 0));
    const hinh = ring.find(k => (used.get(k)?.length ?? 0) === least), seen = used.get(hinh) ?? [];
    wear(b, hinh, seen.length ? HUES.map((_, i) => HUES[(from + i) % HUES.length]).find(h => !seen.includes(h)) ?? HUES[from % HUES.length] : null);
  }
  for (const b of order) {
    const seat = seats.get(b.slug), look = looks.get(b.slug);
    if (seat) { book[b.slug] = { ban: seat.ban, phong: DESKS[seat.ban], ...look }; for (const [s, v] of Object.entries(book)) if (s !== b.slug && !here.has(s) && v.ban === seat.ban) delete book[s]; }
    else { delete book[b.slug]; looks.delete(b.slug); }
  }
  return { seats: new Map([...seats].map(([s, v]) => [s, { ...v, ...looks.get(s) }])), book, notes };
}

export function createOffice({ dir }) {
  const file = path.join(dir, 'van-phong.json'), bookFile = path.join(dir, 'cho-ngoi.json');
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(START, null, 2) + '\n', { flag: 'wx' }); } catch { /* đã có: giữ nguyên */ }
  const parse = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
  let cfg = START, error = null, stamp = null, book = null, key = null, made = null, told = '';

  /** Đọc lại khi tệp đổi. Tệp hỏng thì báo và giữ bản đọc được gần nhất, không ghi đè. */
  function config() {
    let at = null; try { const s = fs.statSync(file); at = s.mtimeMs + ':' + s.size; } catch { /* không có tệp */ }
    if (at !== stamp) {
      stamp = at; key = null;
      try { cfg = at == null ? START : plainObject(parse(file)) ?? (() => { throw new Error(); })(); error = null; } catch { error = 'Tệp cấu hình van-phong.json bị hỏng (thường do thừa hoặc thiếu dấu phẩy). Đang dùng bản trước đó.'; console.error(error); }
    }
    return cfg;
  }
  /** Tên trong cấu hình viết kiểu nào cũng được: tên thư mục "tho-may", hay tên hiện "Thợ máy". Orca bỏ chữ đ khi đặt tên thư mục ("Đăng bài" -> ang-bai) nên phải so cả hai. */
  let alias = new Map();
  const slugOf = v => { const k = slugify(v); return alias.get(k) ?? k; };
  const wishes = () => Object.fromEntries(Object.entries(plainObject(config().bot) ?? {}).filter(([, v]) => plainObject(v)).map(([k, v]) => [slugOf(k), v]));

  /** Gắn chỗ ngồi vào trạng thái gửi ra trang. */
  function dress(state) {
    if (state.ok && state.bots.length) alias = new Map([...state.bots.map(b => [slugify(b.name ?? b.slug), b.slug]), ...state.bots.map(b => [b.slug, b.slug])]);
    const c = config(), wish = wishes(), list = state.bots.map(b => ({ slug: b.slug }));
    if (state.ok && list.length) {
      const k = JSON.stringify([list, wish]);
      if (k !== key) {
        if (!book) { try { book = plainObject(parse(bookFile)) ?? {}; } catch { book = {}; } }
        made = arrange(list, wish, book); key = k;
        if (JSON.stringify(made.book) !== JSON.stringify(book)) { book = made.book; try { fs.writeFileSync(bookFile + '.moi', JSON.stringify(book, null, 1)); fs.renameSync(bookFile + '.moi', bookFile); } catch { console.error('Không ghi được cho-ngoi.json'); } }
        const say = [...made.notes, ...Object.keys(wish).filter(s => !list.some(b => b.slug === s)).map(s => `${s}: không thấy bot nào tên này trong Orca`)].join('\n'); if (say && say !== told) console.log('Cấu hình văn phòng:\n' + say); told = say;
      }
    }
    const ten = text(c.congTy?.ten, 40) ?? START.congTy.ten, bien = text(c.congTy?.bien, 24);
    return { ...state, congTy: { ten, bien: bien ?? ten.toLocaleUpperCase('vi'), ngan: bien ?? ten }, truongNhom: text(c.truongNhom, 80) ? slugOf(c.truongNhom) : null, loiCauHinh: error,
      bots: state.bots.map(b => ({ ...b, ten: text(wish[b.slug]?.ten, 40), cho: made?.seats.get(b.slug) ?? null })) };
  }
  /** Tên văn phòng, cho trang ghép và các trang báo lỗi. */
  const name = () => text(config().congTy?.ten, 40) ?? START.congTy.ten;
  /** Bot có "rieng": true: lời sếp dặn bot này không chép sang so-gu.md cho bot khác đọc. Chưa đọc được cấu hình lần nào thì coi là riêng cho chắc. */
  function isPrivate(bot) {
    const c = config(); if (error && c === START) return true;
    const mine = [bot?.slug, slugify(bot?.name ?? '')];
    return Object.entries(plainObject(c.bot) ?? {}).some(([k, v]) => v?.rieng === true && mine.includes(slugify(k)));
  }
  return { dress, name, isPrivate, projects: () => { const l = config().duAn; return Array.isArray(l) && l.length ? l.map(p => (plainObject(p) ? { ...p, ...(text(p.bot, 80) ? { bot: slugOf(p.bot) } : {}), ...(text(p.botMa, 80) ? { botMa: slugOf(p.botMa) } : {}) } : p)) : null; } };
}
