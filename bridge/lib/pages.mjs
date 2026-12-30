// Trang HTML gửi đi: chèn sẵn lớp canh màn hình (chữ và nút hiện ngay, không chờ tệp nào), gắn dấu bản vào mã và kiểu dáng.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { characters } from './looks.mjs';

export const BAN = 'v17', TEN = 'Văn phòng bot';
/** Chữ đặt vào HTML, dùng được cả khi HTML nằm trong một chuỗi JS (sw.js). */
const safe = s => String(s).replace(/[&<>"'`\\]/g, c => `&#${c.charCodeAt(0)};`);
/** Tên văn phòng trong cấu hình thay cho tên chung ở index.html, pairing.html, sw.js. */
export const named = (source, name = TEN) => source.replaceAll(TEN, () => safe(name));
const read = f => { try { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim(); } catch { return ''; } };
const sha = s => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;

/** Trả { html, stamp, csp }. csp(chính sách cũ) chỉ mở thêm đúng mã băm của hai khối chèn sẵn, không mở 'unsafe-inline'. */
export function dressPage(game, source, name = TEN) {
  // Cầu nối đã gửi CSP bằng tiêu đề, chặt hơn thẻ meta (thẻ này chỉ dành cho lúc mở thẳng tệp)
  let html = named(source, name).replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  const files = [...html.matchAll(/(?:src|href)="\/?(assets\/[^"?]+\.(?:js|css))"/g)].map(m => m[1]);
  const mark = files.map(f => { try { const s = fs.statSync(path.join(game, f)); return `${f}:${s.size}:${s.mtimeMs}`; } catch { return f; } }).join('|');
  const style = read(path.join(game, 'assets/phone/watch.css')), script = read(path.join(game, 'assets/phone/watch.js'));
  const own = JSON.stringify(characters(game));                // thêm hay sửa hình riêng cũng là bản mới
  const stamp = crypto.createHash('sha256').update([BAN, name, source, style, script, mark, own].join('\n')).digest('hex').slice(0, 10);
  // Dấu ?b= đổi khi bất cứ tệp nào đổi, nên máy đang giữ bản cũ không bao giờ trộn tệp cũ với trang mới
  html = html.replace(/((?:src|href)="\/?assets\/[^"?]+\.(?:js|css))"/g, `$1?b=${stamp}"`)
    .replace('<html ', () => `<html data-ban="${BAN}" `)
    .replace('<!--canh-kieu-->', () => (style ? `<style>${style}</style>` : ''))
    .replace('<!--canh-ma-->', () => (script ? `<script>${script}</script>` : ''));
  const csp = old => old.replace("script-src 'self'", `script-src 'self' ${sha(script)}`).replace("style-src 'self'", `style-src 'self' ${sha(style)}`);
  return { html, stamp, csp };
}

/** Trang báo một câu và một nút, không cần tệp nào khác. Dùng khi chưa được phép vào hoặc cầu nối lỗi. */
export function sendNote(res, status, title, text, name = TEN) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" });
  res.end(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(name)}</title><body bgcolor="#9fcb62" text="#3a2418"><br><br><center><h1>${safe(title)}</h1><h3>${safe(text)}</h3><h2><a href="/">Thử lại</a></h2></center>`);
}
