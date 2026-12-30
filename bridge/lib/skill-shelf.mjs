// Tủ sách nghề: đọc thẳng thư mục skill mỗi lần mở tủ, không chép ra bản thứ hai. Chỉ đọc.
// Thư mục ghi ở du-lieu/tu-sach.json {"thuMuc": "..."}; không có tệp đó thì bày sách mẫu trong bridge/sach-mau.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './orca.mjs';

const ID = /^[a-z0-9-]{1,64}$/;
const MAX_FILE = 200 * 1024, MAX_BOOKS = 100, MAX_DIRS = 500;
const LOOSE = 'Chưa xếp phòng';

const key = s => String(s).normalize('NFC').replace(/[`*]/g, '').trim().toLowerCase();
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const clean = (s, n) => clip(String(s ?? '').replace(/\*\*|`/g, ''), n);

/** Chữ của một tệp nằm trong root, có giới hạn cỡ. Ném lỗi là một câu ngắn nói vì sao. */
function readWithin(root, file, max = MAX_FILE) {
  let real;
  try { real = fs.realpathSync(file); } catch { throw new Error('không đọc được'); }
  const rel = path.relative(root, real);
  if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw new Error('trỏ ra ngoài thư mục sách');
  let buf;
  try {
    const st = fs.statSync(real);
    if (!st.isFile()) throw new Error();
    if (st.size > max) return tooBig(max);
    buf = fs.readFileSync(real);
  } catch (e) { if (e.big) throw e; throw new Error('không đọc được'); }
  if (buf.length > max) tooBig(max);
  if (buf.includes(0)) throw new Error('không phải tệp chữ');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { throw new Error('không phải chữ UTF-8'); }
}
function tooBig(max) { throw Object.assign(new Error(`lớn quá ${Math.round(max / 1024)} KB`), { big: true }); }

/** Tách phần đầu --- ... --- của SKILL.md. Chỉ cần dòng description. */
function split(text) {
  const t = text.replace(/\r\n?/g, '\n');
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(t);
  if (!m) return { body: t, description: '' };
  const lines = m[1].split('\n'), i = lines.findIndex(l => /^description\s*:/.test(l));
  let description = '';
  if (i >= 0) {
    description = lines[i].replace(/^description\s*:\s*/, '');
    const folded = /^[>|][+-]?$/.test(description.trim());
    if (folded) description = '';
    for (let k = i + 1; k < lines.length && /^\s+\S/.test(lines[k]); k++) description += ' ' + lines[k].trim();
    description = description.trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
  }
  return { body: t.slice(m[0].length), description };
}

const cells = line => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());

/** Bảng trong README.md, đọc theo tên cột; thiếu cột nào thì ô đó trống. */
export function readTable(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const at = lines.findIndex((l, i) => l.trim().startsWith('|') && cells(l).some(c => key(c) === 'skill') && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1] ?? ''));
  if (at < 0) return { rows: [], bad: 0, found: false };
  const head = cells(lines[at]).map(key), rows = [];
  let bad = 0;
  for (let i = at + 2; i < lines.length && lines[i].trim().startsWith('|'); i++) {
    const c = cells(lines[i]), get = name => { const k = head.indexOf(key(name)); return k < 0 ? '' : c[k] ?? ''; };
    const id = get('Skill').replace(/[`*]/g, '').trim();
    if (!ID.test(id) || rows.some(r => r.id === id)) { bad++; continue; }
    rows.push({
      id, phong: clean(get('Phòng'), 30), ten: clean(get('Tên sách'), 80), dungKhi: clean(get('Gọi khi'), 300), nhan: clean(get('Bạn nhận được'), 300),
      hopVoi: get('Hợp với').replace(/[`*]/g, '').split(/[,;]/).map(s => s.trim()).filter(s => ID.test(s)).slice(0, 8),
      daDung: /^(rồi|có|x|✓)/.test(key(get('Đã dùng thật'))),
    });
  }
  return { rows, bad, found: true };
}

export function createShelf({ dir, sample = path.join(ROOT, 'sach-mau') }) {
  const config = path.join(dir, 'tu-sach.json');

  function where() {
    let raw;
    try { raw = fs.readFileSync(config, 'utf8'); } catch (e) {
      if (e.code === 'ENOENT') return { folder: sample, mau: true };
      return { error: 'Không đọc được tệp du-lieu/tu-sach.json.' };
    }
    let folder;
    try { folder = JSON.parse(raw.replace(/^﻿/, '')).thuMuc; } catch { return { error: 'Tệp du-lieu/tu-sach.json bị hỏng.' }; }
    if (typeof folder !== 'string' || !path.isAbsolute(folder)) return { error: 'Tệp du-lieu/tu-sach.json chưa ghi đúng đường dẫn thư mục sách.' };
    return { folder: path.resolve(folder), mau: false };
  }

  /** Đọc cả thư mục. books giữ đúng thứ tự bày: theo bảng, rồi tới cuốn chưa có dòng. */
  function scan() {
    const at = where(), loi = [];
    if (at.error) return { books: [], loi: [at.error], mau: false };
    let root, names;
    try { root = fs.realpathSync(at.folder); names = fs.readdirSync(root).sort().slice(0, MAX_DIRS); } catch { return { books: [], loi: ['Không thấy thư mục sách. Có thể thư mục đã bị đổi tên hoặc xoá.'], mau: at.mau }; }

    let table = { rows: [], bad: 0, found: false };
    if (names.includes('README.md')) {
      try {
        table = readTable(readWithin(root, path.join(root, 'README.md')));
        if (!table.found) loi.push('Chưa thấy bảng sách trong README.md, nên sách nằm ở ngăn Chưa xếp phòng.');
        else if (table.bad) loi.push(`Bảng trong README.md có ${table.bad} dòng không đọc được.`);
      } catch (e) { loi.push(`Không dùng được README.md: ${e.message}.`); }
    }

    const found = new Map();
    for (const id of names) {
      const file = path.join(at.folder, id, 'SKILL.md');
      if (id.startsWith('.') || !fs.existsSync(file)) continue;
      if (!ID.test(id)) { loi.push(`Thư mục "${clip(id, 40)}" đặt tên không đúng (chỉ chữ thường không dấu, số, gạch nối) nên chưa bày.`); continue; }
      if (found.size >= MAX_BOOKS) { loi.push(`Tủ chỉ bày ${MAX_BOOKS} cuốn đầu.`); break; }
      try {
        const { body, description } = split(readWithin(root, file));
        if (!body.trim()) throw new Error('trống');
        found.set(id, { id, file, body, description, heading: /^#[ \t]+(.+)$/m.exec(body)?.[1] ?? '' });
      } catch (e) { loi.push(`Cuốn "${id}" chưa mở được: tệp SKILL.md ${e.message}.`); }
    }

    const make = (f, row) => ({
      id: f.id, phong: row?.phong || LOOSE, ten: row?.ten || clean(f.heading, 80) || f.id,
      dungKhi: row?.dungKhi || clip(f.description, 300), nhan: row?.nhan ?? '', hopVoi: row?.hopVoi ?? [], daDung: !!row?.daDung,
      file: f.file, body: f.body,
    });
    const listed = table.rows.filter(r => found.has(r.id)).map(r => make(found.get(r.id), r));
    const rest = [...found.values()].filter(f => !table.rows.some(r => r.id === f.id)).map(f => make(f));
    return { books: [...listed, ...rest], loi, mau: at.mau };
  }

  const card = ({ file, body, ...b }) => b;

  /** GET /api/tu-sach: cả tủ. ?cuon=<tên skill>: một cuốn kèm chữ và đường dẫn. Trang chỉ gửi tên skill. */
  function read({ cuon } = {}) {
    if (cuon !== undefined && !ID.test(cuon)) return { ok: false, error: 'Tên sách không hợp lệ' };
    const { books, loi, mau } = scan();
    if (cuon !== undefined) {
      const b = books.find(b => b.id === cuon);
      return b ? { ok: true, sach: card(b), noiDung: b.body, duongDan: b.file.replaceAll('\\', '/') } : { ok: false, error: loi.find(l => l.includes(`"${cuon}"`)) ?? 'Cuốn này không còn trong tủ.' };
    }
    const rooms = new Map();
    for (const b of books) rooms.set(b.phong, [...(rooms.get(b.phong) ?? []), card(b)]);
    const loose = rooms.get(LOOSE);
    if (loose) { rooms.delete(LOOSE); rooms.set(LOOSE, loose); }
    return { ok: true, phong: [...rooms].map(([ten, sach]) => ({ ten, sach })), loi, mau };
  }

  return { read };
}
