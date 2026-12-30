// Phần chung của hai cửa (cửa máy này, cửa điện thoại): tiêu đề an toàn, JSON, đọc thân, phát tệp.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { dressPage, named } from './pages.mjs';

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain',
};

// Chat có thể chứa mã lấy từ web: không mã chèn, không nối ra ngoài, không ảnh ngoài, cấm gán HTML bằng chuỗi.
// blob: chỉ cho thẻ video, để trích khung hình từ tệp sếp vừa chọn ngay trên máy.
// Cửa điện thoại chỉ thêm đúng một chính sách tên cty-sw để đăng ký sw.js.
const csp = policy => ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "font-src 'self'", "media-src 'self' blob:", "frame-src 'self'",
  "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  "require-trusted-types-for 'script'", `trusted-types ${policy}`].join('; ');

export function guardHeaders(res, { remote = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', csp(remote ? 'cty-sw' : "'none'"));
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
}

const zips = req => /\bgzip\b/.test(req?.headers['accept-encoding'] || '');

function finish(req, res, status, headers, body) {
  const pack = body.length > 1200 && zips(req) && /text|json|javascript|svg/.test(headers['Content-Type']);
  const out = pack ? zlib.gzipSync(body, { level: 6 }) : body;
  res.writeHead(status, { ...headers, Vary: 'Accept-Encoding', 'Content-Length': out.length, ...(pack ? { 'Content-Encoding': 'gzip' } : {}) });
  res.end(out);
}

export const json = (req, res, status, body) =>
  finish(req, res, status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, Buffer.from(JSON.stringify(body)));

export const equal = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hash = v => crypto.createHash('sha256').update(v).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

export const cookieOf = (req, name) => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1);

/** Thân POST: đúng kiểu JSON, tối đa 64 KB. Trả { body } hoặc { status, error }. */
export async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return { status: 415, error: 'Cần application/json' };
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) return { status: 400, error: 'Tin quá lớn' };
    chunks.push(c);
  }
  try { return { body: JSON.parse(Buffer.concat(chunks).toString('utf8')) || {} }; } catch { return { status: 400, error: 'JSON hỏng' }; }
}

/** Phát một tệp đã qua kiểm: có Range, không cho đoán loại, không cho chạy gì. */
export function sendFile(req, res, { file, type, etag, download = null, pdf = false }) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return json(req, res, 404, { ok: false, error: 'Không có tệp này' });
    const name = download?.replace(/[\r\n"\\/]/g, ' ');
    const headers = { 'Content-Type': type, 'Cache-Control': 'private, no-cache', ETag: etag, 'Accept-Ranges': 'bytes',
      'Content-Disposition': name ? `attachment; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}` : 'inline',
      'Content-Security-Policy': pdf ? "default-src 'none'; frame-ancestors 'none'" : "default-src 'none'; style-src 'unsafe-inline'; sandbox" }; // trình xem PDF của trình duyệt không chạy được trong sandbox
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    let from = 0, to = st.size - 1, status = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2]) && st.size) {
      if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, st.size - Number(m[2]));
      if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      status = 206; headers['Content-Range'] = `bytes ${from}-${to}/${st.size}`;
    }
    res.writeHead(status, { ...headers, 'Content-Length': st.size ? to - from + 1 : 0 });
    if (!st.size) return res.end();
    const s = fs.createReadStream(file, { start: from, end: to });
    s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
  });
}

export function decodeText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1258').decode(buf); }
}

/** Chữ của một tệp để trang tự dựng bằng DOM. Tối đa 1 MB. */
export function sendText(req, res, f) {
  const max = 1024 * 1024;
  let buf;
  try { const fd = fs.openSync(f.file, 'r'); try { const b = Buffer.alloc(Math.min(max, fs.fstatSync(fd).size)); buf = b.subarray(0, fs.readSync(fd, b, 0, b.length, 0)); } finally { fs.closeSync(fd); } } catch { return json(req, res, 404, { ok: false, error: 'Không đọc được tệp' }); }
  const cut = f.size > max;
  if (cut) { let n = buf.length; while (n > 0 && (buf[n - 1] & 0xc0) === 0x80) n--; buf = buf.subarray(0, Math.max(0, n - 1)); } // đừng cắt giữa một chữ có dấu
  if (buf.includes(0) && !(buf[0] === 0xff && buf[1] === 0xfe)) return json(req, res, 415, { ok: false, error: 'Tệp này không phải chữ' });
  return json(req, res, 200, { ok: true, text: decodeText(buf), cut });
}

function servePage(req, res, game, file, name) {
  fs.readFile(file, 'utf8', (e, source) => {
    if (e) return json(req, res, 404, { ok: false, error: 'Không có' });
    const { html, stamp, csp } = dressPage(game, source, name), tag = `"${stamp}"`;
    const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-cache', ETag: tag, 'Content-Security-Policy': csp(String(res.getHeader('Content-Security-Policy') ?? '')),
      ...(path.basename(file) === 'index.html' ? { 'X-Cty-Khung': '1' } : {}) };   // chỉ trang này được sw.js giữ lại
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, headers); return res.end(); }
    finish(req, res, 200, headers, Buffer.from(html));
  });
}

export function serveFile(req, res, game, pathname, { keepImages = false, name: office } = {}) {
  const missing = () => json(req, res, 404, { ok: false, error: 'Không có' });
  let name;
  try { name = decodeURIComponent(pathname); } catch { return json(req, res, 400, { ok: false, error: 'Địa chỉ hỏng' }); }
  if (name.includes('\0')) return missing();
  const file = path.resolve(game, '.' + (name.endsWith('/') ? name + 'index.html' : name));
  const rel = path.relative(game, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(p => p.startsWith('.'))) return missing();
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return missing();
    if (file.endsWith('.html')) return servePage(req, res, game, file, office);
    const sw = rel === 'sw.js';   // tệp này có trang báo mất nối, mang tên văn phòng
    const tag = `"${st.size.toString(36)}-${Math.trunc(st.mtimeMs).toString(36)}${sw && office ? '-' + crypto.createHash('sha256').update(office).digest('hex').slice(0, 8) : ''}"`;
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = {
      'Content-Type': /text|javascript|json/.test(type) ? `${type}; charset=utf-8` : type,
      'Cache-Control': keepImages && type.startsWith('image/') ? 'private, max-age=86400' : 'private, no-cache', ETag: tag,
    };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, headers); return res.end(); }
    fs.readFile(file, (e, body) => (e ? missing() : finish(req, res, 200, headers, sw ? Buffer.from(named(body.toString('utf8'), office)) : body)));
  });
}
