// Ảnh và video sếp gửi kèm. Tệp nằm trong du-lieu/media, tên do máy sinh; sổ du-lieu/media.json nhớ mã -> tệp.
// Nhận theo nội dung (vài chục byte đầu), ghi thẳng ra đĩa, chỉ phục vụ lại theo mã trong sổ.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { json, sendFile } from './web.mjs';

const MB = 1024 * 1024, GB = 1024 * MB, DAY = 24 * 3600e3;
export const LIMITS = { image: 25 * MB, video: 500 * MB, file: 50 * MB, small: 3 * MB, total: 10 * GB, free: 2 * GB, perMessage: 10, frames: 12, idle: 60e3 };
const TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  pdf: 'application/pdf', txt: 'text/plain', md: 'text/plain', csv: 'text/plain', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const PLAIN = ['txt', 'md', 'csv'], LABEL = { pdf: 'PDF', txt: 'chữ', md: 'Markdown', csv: 'bảng CSV', xlsx: 'Excel', docx: 'Word' };
const WHAT = { image: 'Ảnh', video: 'Video', file: 'Tệp' };
const ID = /^[a-f0-9]{24}$/;
const MARK = 'Tệp sếp gửi kèm (mở từng đường dẫn để xem):';
const NO_FRAMES = 'Máy của sếp không trích được khung hình từ video này. Nếu không mở được video thì nói rõ cho sếp biết.';

/** Đoán loại tệp theo nội dung. Trả đuôi tệp, 'heic' (bot không mở được) hoặc null. */
export function sniff(b) {
  const text = (from, to) => b.toString('latin1', from, to);
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 5) === '%PDF-') return 'pdf';
  if (text(0, 4) === 'PK\x03\x04') return 'zip';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (/^GIF8[79]a/.test(text(0, 6))) return 'gif';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  if (text(4, 8) === 'ftyp') {
    const brand = text(8, 12);
    if (/^(hei[cxms]|hev[cxms]|mif1|msf1|avif|avis)$/.test(brand)) return 'heic';
    if (brand === 'qt  ') return 'mov';
    return /^(isom|iso\d|mp4\d|avc1|M4V |M4VH|M4VP|MSNV|dash|3g\w\w|mmp4|f4v )$/.test(brand) ? 'mp4' : null;
  }
  if (b.readUInt32BE(0) === 0x1a45dfa3 && text(0, 64).includes('webm')) return 'webm';
  return null;
}

/** Word hay Excel: đọc bảng mục lục cuối tệp nén. Có macro thì không nhận. */
async function office(file, size) {
  const fd = await fs.promises.open(file);
  try {
    const tail = Buffer.alloc(Math.min(size, 66000));
    await fd.read(tail, 0, tail.length, size - tail.length);
    const end = tail.lastIndexOf('PK\x05\x06', undefined, 'latin1');
    if (end < 0 || end + 20 > tail.length) return null;
    const len = tail.readUInt32LE(end + 12), at = tail.readUInt32LE(end + 16);
    if (len > 4 * MB || at + len > size) return null;
    const list = Buffer.alloc(len), names = new Set();
    await fd.read(list, 0, len, at);
    for (let i = 0; i + 46 <= len && list.readUInt32LE(i) === 0x02014b50;) { const n = list.readUInt16LE(i + 28); names.add(list.toString('utf8', i + 46, i + 46 + n)); i += 46 + n + list.readUInt16LE(i + 30) + list.readUInt16LE(i + 32); }
    if (!names.has('[Content_Types].xml') || [...names].some(n => /vbaProject/i.test(n))) return null;
    return names.has('word/document.xml') ? 'docx' : names.has('xl/workbook.xml') ? 'xlsx' : null;
  } finally { await fd.close(); }
}

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const whole = (v, max) => { const n = Math.round(Number(v)); return v != null && v !== '' && n >= 0 && n <= max ? n : null; };
const cleanName = v => String(v ?? '').replace(/[\p{C}\\/]+/gu, ' ').trim().slice(0, 120);

export function createMedia({ dir, limits = {} }) {
  const cap = { ...LIMITS, ...limits };
  const store = path.join(dir, 'media'), book = path.join(dir, 'media.json');
  const files = new Map(); // mã -> { id, ext, size, name, chatId, at, sent, of?, role?, t?, w?, h?, dur?, frames? }
  let coming = 0, stopped = false;
  const kindOf = f => { const k = TYPES[f.ext].split('/')[0]; return k === 'image' || k === 'video' ? k : 'file'; };
  const fileOf = f => path.join(store, `${f.id}.${f.ext}`);
  const parts = id => [...files.values()].filter(f => f.of === id);

  try {
    for (const f of JSON.parse(fs.readFileSync(book, 'utf8'))) if (ID.test(f.id) && TYPES[f.ext]) files.set(f.id, f);
  } catch { /* lần đầu */ }
  // Nháp bỏ quên quá 7 ngày và phần tải dở thì dọn; tệp đã gửi không bao giờ tự xoá
  try { for (const n of fs.readdirSync(store)) if (n.endsWith('.part')) fs.rmSync(path.join(store, n), { force: true }); } catch { /* chưa có thư mục */ }
  for (const f of [...files.values()]) if (!f.of && !f.sent && Date.now() - f.at > 7 * DAY) erase(f);

  function save() {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(book + '.tmp', JSON.stringify([...files.values()]));
    fs.renameSync(book + '.tmp', book);
  }
  function erase(f) {
    for (const x of [...parts(f.id), f]) { files.delete(x.id); try { fs.rmSync(fileOf(x), { force: true }); } catch { /* đang được đọc: lần sau dọn */ } }
    save();
  }

  /** POST /api/upload?chatId&name  hoặc  ?of=<mã cha>&role=thumb|frame&t&w&h&dur   Thân: nguyên nội dung tệp. */
  async function upload(req, res, q) {
    let written = 0, part = null, out = null, booked = 0;
    const refuse = async (status, error, code) => { // đóng và xoá phần tải dở xong rồi mới trả lời
      req.on('error', () => {});
      if (out && !out.closed) await new Promise(ok => { out.once('close', ok); out.destroy(); });
      if (part) await fs.promises.rm(part, { force: true }).catch(() => {}); // còn sót thì lần khởi động sau dọn
      if (res.destroyed || res.headersSent) return;
      res.setHeader('Connection', 'close');
      json(req, res, status, { ok: false, code, error });
      req.resume(); setTimeout(() => req.destroy(), 3000).unref(); // đọc bỏ phần còn lại một lúc để trình duyệt kịp nhận câu báo lỗi
    };
    if (stopped) return refuse(503, 'Game đang đổi bản, tệp này chưa gửi');
    const size = Number(req.headers['content-length']);
    if (!/^application\/octet-stream\b/.test(req.headers['content-type'] || '')) return refuse(415, 'Cần application/octet-stream');
    if (!Number.isSafeInteger(size) || size < 1) return refuse(411, 'Tệp trống', 'empty');
    const child = q.of !== undefined, parent = child ? files.get(String(q.of)) : null;
    if (child) {
      if (!parent || parent.of || parent.sent || !['thumb', 'frame'].includes(q.role) || (q.role === 'frame' && kindOf(parent) !== 'video')) return refuse(400, 'Không khớp tệp gốc');
      if (parts(parent.id).filter(f => f.role === q.role).length >= (q.role === 'thumb' ? 1 : cap.frames)) return refuse(400, 'Đủ hình rồi');
    } else if (typeof q.chatId !== 'string' || !/^[\w:.-]{1,120}$/.test(q.chatId)) return refuse(400, 'Mã chat hỏng');
    const tooBig = kind => `${WHAT[kind]} nặng quá ${Math.round((child ? cap.small : cap[kind]) / MB)} MB`;
    if (size > (child ? cap.small : Math.max(cap.image, cap.video))) return refuse(413, tooBig(child ? 'image' : 'video'), 'big');
    const used = [...files.values()].reduce((n, f) => n + f.size, 0);
    if (used + coming + size > cap.total) return refuse(413, 'Kho ảnh và video đã đầy. Dọn bớt thư mục media trong kho dữ liệu.', 'full');
    booked = size; coming += size;
    try {
      fs.mkdirSync(store, { recursive: true });
      const disk = await fs.promises.statfs(store);
      if (disk.bavail * disk.bsize < cap.free + size) return refuse(507, 'Ổ đĩa máy tính sắp đầy', 'full');
      const id = crypto.randomBytes(12).toString('hex');
      part = path.join(store, id + '.part');
      let head = Buffer.alloc(0), ext = null, letters = null;
      const other = 'Chỉ gửi được ảnh, video, PDF, Word, Excel và tệp chữ (txt, md, csv)', plain = /\.(txt|md|csv)$/i.exec(q.name ?? '')?.[1].toLowerCase();
      req.setTimeout(cap.idle, () => req.destroy(new Error('chờ quá lâu')));
      const push = async c => {
        written += c.length;
        if (letters) { if (c.some(b => b < 9 || (b > 13 && b < 32 && b !== 27))) throw Object.assign(new Error('không phải chữ'), { type: true }); try { letters.decode(c, { stream: true }); } catch { throw Object.assign(new Error('không phải chữ'), { type: true }); } }
         if (!out.write(c)) await new Promise(ok => { const go = () => { out.off('drain', go); out.off('close', go); ok(); }; out.on('drain', go); out.on('close', go); }); if (out.errored) throw out.errored; };
      const begin = async () => {
        ext = sniff(Buffer.concat([head, Buffer.alloc(64)]));
        if (!ext && plain && !child) { ext = plain; letters = new TextDecoder('utf-8', { fatal: true }); }
        if (!ext || ext === 'heic') return [415, ext ? 'Ảnh kiểu HEIC, bot không mở được' : other, ext ?? 'type'];
        const kind = ext === 'zip' ? 'file' : kindOf({ ext });
        if (child && !['jpg', 'png', 'webp'].includes(ext)) return [415, 'Khung hình phải là ảnh', 'type'];
        if (!child && size > cap[kind]) return [413, tooBig(kind), 'big'];
        out = fs.createWriteStream(part, { flags: 'wx' });
        await new Promise((ok, no) => { out.once('open', ok); out.once('error', no); });
        out.on('error', () => {});
        await push(head);
        return null;
      };
      for await (const c of req.iterator({ destroyOnReturn: false })) {
        if (written + head.length * !out + c.length > size) return refuse(413, 'Tệp dài hơn đã báo', 'big');
        if (out) { await push(c); continue; }
        head = Buffer.concat([head, c]);
        if (head.length < 64) continue;
        const bad = await begin();
        if (bad) return refuse(...bad);
      }
      if (!out) { const bad = await begin(); if (bad) return refuse(...bad); }
      if (written !== size) return refuse(400, 'Tải lên bị đứt', 'cut');
      await new Promise((ok, no) => { out.once('error', no); out.end(ok); });
      if (ext === 'zip' && !(ext = await office(part, size))) return refuse(415, 'Chỉ nhận Word (.docx) và Excel (.xlsx) không có macro', 'type');
      if (letters) try { letters.decode(); } catch { return refuse(415, other, 'type'); }
      if (child && files.get(parent.id)?.sent !== false) return refuse(400, 'Tệp gốc không còn là nháp');
      const f = { id, ext, size, chatId: child ? parent.chatId : q.chatId, at: Date.now(), sent: false, name: child ? '' : cleanName(q.name) };
      if (child) {
        Object.assign(f, { of: parent.id, role: q.role });
        if (q.role === 'frame') f.t = whole(q.t, 86400) ?? 0;
        else for (const k of ['w', 'h', 'dur']) { const n = whole(q[k], 1e5); if (n) parent[k] = n; }
      }
      await fs.promises.rename(part, fileOf(f));
      part = null;
      files.set(id, f);
      save();
      json(req, res, 200, { ok: true, id, kind: kindOf(f), size });
    } catch (e) {
      if (e.type) return refuse(415, 'Tệp này không phải chữ (UTF-8)', 'type');
      if (!req.destroyed) console.error('Tải lên lỗi:', e.code || e.message);
      refuse(500, 'Máy tính không ghi được tệp', 'disk');
    } finally { coming -= booked; }
  }

  /** GET /api/media?id&v=thumb   Chỉ theo mã trong sổ. Có Range để video tua được. */
  function serve(req, res, q) {
    const missing = () => json(req, res, 404, { ok: false, error: 'Không có tệp này' });
    let f = typeof q.id === 'string' && ID.test(q.id) ? files.get(q.id) : null;
    if (f && q.v === 'thumb') f = parts(f.id).find(x => x.role === 'thumb') ?? (kindOf(f) === 'image' ? f : null);
    if (!f) return missing();
    const show = kindOf(f) !== 'file' || (f.ext === 'pdf' && q.dl === undefined);
    sendFile(req, res, { file: fileOf(f), type: PLAIN.includes(f.ext) ? 'application/octet-stream' : TYPES[f.ext], etag: `"${f.id}"`, download: show ? null : f.name || `tep.${f.ext}`, pdf: f.ext === 'pdf' });
  }
  const text = id => { const f = typeof id === 'string' ? files.get(id) : null; return f && PLAIN.includes(f.ext) ? { file: fileOf(f), size: f.size, kind: f.ext === 'csv' ? 'table' : 'text' } : null; };

  /** Mô tả tệp cho trang, theo mã. */
  function meta(f) {
    const m = { id: f.id, kind: kindOf(f), name: f.name };
    for (const k of ['w', 'h', 'dur']) if (f[k]) m[k] = f[k];
    if (m.kind === 'file') Object.assign(m, { ext: f.ext, size: f.size });
    if (m.kind === 'video') m.frames = parts(f.id).filter(x => x.role === 'frame').length;
    return m;
  }
  const info = (ids = []) => ids.map(i => files.get(i)).filter(Boolean).map(meta);

  /** Bỏ đính kèm trước khi gửi. Tệp đã gửi thì giữ. */
  function discard({ id } = {}) {
    const f = typeof id === 'string' ? files.get(id) : null;
    if (!f || f.of) return { ok: false, error: 'Không có tệp này' };
    if (f.sent) return { ok: false, error: 'Tệp đã gửi thì giữ lại' };
    erase(f);
    return { ok: true };
  }

  /** Kiểm danh sách mã kèm theo một tin. Trả câu lỗi hoặc null. */
  function problem(ids, chatId) {
    if (!Array.isArray(ids) || ids.some(i => typeof i !== 'string') || new Set(ids).size !== ids.length) return 'Danh sách tệp hỏng';
    if (ids.length > cap.perMessage) return `Mỗi tin tối đa ${cap.perMessage} tệp`;
    for (const id of ids) {
      const f = files.get(id);
      if (!f || f.of || !fs.existsSync(fileOf(f))) return 'Có tệp không còn trên máy tính. Bỏ tệp đó rồi đính kèm lại.';
      if (f.chatId !== chatId) return 'Tệp này đính kèm cho chat khác';
    }
    return null;
  }
  const mark = (ids, sent) => { if (ids.length) { for (const i of ids) if (files.has(i)) files.get(i).sent = sent; save(); } };

  /** Đoạn chữ nối sau câu của sếp để bot tự mở tệp. */
  function describe(ids) {
    const lines = [MARK];
    ids.forEach((id, i) => {
      const f = files.get(id);
      if (kindOf(f) === 'image') { lines.push(`- Ảnh ${i + 1}: ${fileOf(f)}`); return; }
      if (kindOf(f) === 'file') { lines.push(`- Tệp ${i + 1} (${LABEL[f.ext]}${f.name ? `, tên gốc "${f.name.replaceAll('"', "'")}"` : ''}): ${fileOf(f)}`); return; }
      lines.push(`- Video ${i + 1}${f.dur ? ` (dài ${clock(f.dur)})` : ''}: ${fileOf(f)}`);
      const frames = parts(id).filter(x => x.role === 'frame').sort((a, b) => a.t - b.t);
      for (const x of frames) lines.push(`  - Khung hình lúc ${clock(x.t)}: ${fileOf(x)}`);
      lines.push(frames.length ? '  (Khung hình trích từ video, không kèm tiếng.)' : `  (${NO_FRAMES})`);
    });
    return lines.join('\n');
  }

  /** Bỏ đoạn đường dẫn khỏi tin đọc lại. Trả { text, media, lost } hoặc null nếu tin không có đoạn này. */
  function pull(text) {
    const at = text.lastIndexOf(MARK);
    if (at < 0 || (at > 0 && text[at - 1] !== '\n')) return null;
    const rows = text.slice(at + MARK.length).split('\n').filter(l => l.trim());
    if (!rows.length || !/^- (?:Ảnh|Video|Tệp) \d+/.test(rows[0])) return null;
    const media = [];
    let lost = 0;
    for (const row of rows) {
      if (!row.startsWith('- ')) continue;
      const f = files.get(/([a-f0-9]{24})\.\w{2,4}$/.exec(row)?.[1]);
      if (!f || f.of) { lost++; continue; }
      media.push(meta(f));
    }
    return { text: text.slice(0, at).trim(), media, lost };
  }

  return { stop() { stopped = true; }, busy: () => coming > 0, upload, serve, discard, problem, mark, info, describe, pull, text, has: id => files.has(id) };
}
