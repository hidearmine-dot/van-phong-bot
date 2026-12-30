// Sổ gu của sếp: so-gu.json (game đọc và ghi) và so-gu.md (bot đọc trước khi làm). Tệp hỏng thì báo, không bao giờ ghi đè.
// Cùng tệp này nhớ món đã nhận, món để sau và cài đặt nhu cầu, để kho không thêm tệp nào khác. Số tiền bị che trước khi ghi.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pageOf } from './promotion.mjs';
import { putFile } from './put-file.mjs';

const DAY = 24 * 3600e3, KEEP = 600, PER = 20;
const UNIT = '(?:[$€₫]|usd|vnd|vnđ|đô(?: la)?|đồng|(?:nghìn|ngàn|triệu|tỷ|tỉ|tr)(?: đồng| đô| usd)?|đ|k)';
const MONEY = [new RegExp(`(?:[$€₫]|\\b(?:usd|vnd))\\s*-?\\d[\\d.,]*(?:\\s*${UNIT})?(?![\\p{L}\\d])`, 'giu'), new RegExp(`-?\\d[\\d.,]*\\s*${UNIT}(?![\\p{L}\\d])`, 'giu')];
const ABOUT = /lãi|lợi nhuận|doanh thu|biên lợi|\b(?:profit|margin|revenue|roi|loi nhuan|doanh thu|lai (?:rong|gop|thang|tuan|nam|hom))\b/iu;

/** Che số tiền: số đi với đơn vị tiền, mọi số trong câu nói về lãi hay doanh thu, và đúng các số trong sổ kết quả. */
export function hideMoney(text, secrets = []) {
  let s = String(text ?? '');
  const known = new Set(secrets.filter(n => Number.isFinite(n) && Math.abs(n) >= 10).flatMap(n => [n, Math.round(n)].flatMap(v => [String(v), String(v).replace('.', ','), v.toLocaleString('vi-VN'), v.toLocaleString('en-US')])));
  s = s.replace(/\d[\d.,]*\d|\d/g, n => (known.has(n) ? '…' : n));
  for (const re of MONEY) s = s.replace(re, '…');
  return s.split(/((?<=[.!?])\s+|\n)/).map(p => (ABOUT.test(p) ? p.replace(/-?\d[\d.,]*(?:\s*%)?/g, '…') : p)).join('').replace(/…(?:\s*…)+/g, '…');
}
const one = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const dayOf = t => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

export function createTasteBook({ dir, nameOf = id => id, secrets = () => [], gone = () => false }) {
  const file = path.join(dir, 'so-gu.json'), page = path.join(dir, 'so-gu.md');
  const blank = () => ({ gu: [], hang: {}, tat: [], ke: {}, xong: {}, thang: {} });
  let broken = false;

  function read() {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') { broken = false; return { ...blank(), error: null }; } }
    try {
      const raw = JSON.parse(text.replace(/^\uFEFF/, ''));
      if (!Array.isArray(raw.gu)) throw new Error('hỏng');
      broken = false;
      return { ...blank(), ...raw, gu: raw.gu.filter(g => g && typeof g.id === 'string'), error: null };
    } catch { broken = true; return { ...blank(), error: 'Sổ gu (so-gu.json) bị hỏng. Chưa ghi gì vào tệp đó.' }; }
  }
  /** Bản cho bot đọc: đúng lời sếp, mỗi dự án tối đa 20 dòng mới nhất. */
  function markdown({ gu, thang }) {
    const by = new Map();
    for (const g of [...gu].sort((a, b) => b.luc - a.luc)) { if (g.rieng) continue; const k = g.duAn ?? ''; if (!by.has(k)) by.set(k, []); if (by.get(k).length < PER) by.get(k).push(g); }
    const names = [...by.keys()].sort((a, b) => !a - !b || String(nameOf(a)).localeCompare(String(nameOf(b)), 'vi'));
    return ['# Gu của sếp', '', 'Đọc phần dự án của mình trước khi làm. Mỗi dòng: ngày, loại, dùng được hay làm lại, món gì, lời sếp. Game tự ghi tệp này, đừng sửa tay.', '', ...pageOf(Object.fromEntries(Object.entries(thang ?? {}).filter(([k]) => !gone(k.split('|')[0]))), dayOf),
      ...(names.length ? names.flatMap(k => [`## ${k ? one(nameOf(k), 80) : 'Chưa rõ dự án'}`, '', ...by.get(k).map(g => `- ${dayOf(g.luc)} · ${g.loai} · ${g.duoc ? 'dùng được' : 'làm lại'} · ${g.mon} · "${g.cau}"`), '']) : ['Chưa có dòng nào.', ''])].join('\n');
  }
  const publish = raw => { const s = markdown(raw); let old = null; try { old = fs.readFileSync(page, 'utf8'); } catch { /* chưa có */ } if (old !== s) putFile(page, s); };

  function change(fn) {
    const raw = read();
    if (raw.error) return { ok: false, error: 'Sổ gu đang hỏng nên chưa ghi được' };
    delete raw.error;
    fn(raw);
    const now = Date.now(), prune = (o, dead) => { for (const [k, v] of Object.entries(o)) if (dead(v)) delete o[k]; };
    prune(raw.hang, h => now - h.luc > 10 * DAY); prune(raw.ke, t => t < now); prune(raw.xong, t => now - t > 30 * DAY);
    raw.gu = raw.gu.slice(-KEEP);
    try { fs.mkdirSync(dir, { recursive: true }); putFile(file, JSON.stringify(raw, null, 1)); } catch { return { ok: false, error: 'Máy tính không ghi được sổ gu' }; }
    try { publish(raw); } catch { /* lần ghi sau, hoặc lần mở sau, tự viết lại */ }
    return { ok: true };
  }
  /** Ghi một nhận xét. good: món hàng ở cầu nối, không lấy chữ của trang. rieng: việc riêng của sếp, không chép sang bản cho cả nhóm bot đọc. */
  function note(raw, { good, rieng = false, duoc, cau, luc = Date.now() }) {
    const s = secrets();
    raw.gu.push({ id: crypto.randomBytes(6).toString('hex'), luc, mon: hideMoney(one(good.ten, 160), s), duAn: good.duAn ?? null, loai: good.loai, duoc, cau: hideMoney(one(cau, 400), s), goc: good.goc, botId: good.botId, chatId: good.chatId, ...(rieng ? { rieng: true } : {}) });
  }

  try { // lần đầu: tạo hai tệp trống. Đã có thì chỉ viết lại bản đọc từ sổ còn tốt
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(blank(), null, 1), { flag: 'wx' });
    const now = read(); if (!now.error) publish(now);
  } catch { /* đĩa chỉ đọc: read() vẫn chạy */ }
  /** Viết lại bản đọc nếu nó khác sổ. */
  const refresh = () => { try { const now = read(); if (!now.error) publish(now); } catch { /* lần sau */ } };
  return { read, change, note, refresh, markdown, page, get broken() { return broken; } };
}
