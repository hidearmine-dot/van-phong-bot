// Tiến trình chi tiết của chat Claude: đọc (chỉ đọc) phần đuôi tệp phiên trong đúng thư mục nhà của bot.
// Chỉ lấy ra: giờ, câu mô tả và tên công cụ, xong hay lỗi, ảnh trong tin của sếp. Không bao giờ lấy suy nghĩ,
// nguyên văn lệnh, kết quả công cụ. Không ghi, không khoá, không giữ nội dung ngoài bộ nhớ.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ORCA_HOME } from './orca.mjs';
import { json } from './web.mjs';

const MB = 1024 * 1024, FIRST = 4 * MB, MAX_BACK = 48 * MB, KEEP_EVENTS = 6000, KEEP_LOGS = 6;
const IMAGE = /^image\/(?:png|jpeg|gif|webp)$/;
export const norm = s => String(s).replace(/\[Image #\d+\]|^\[image\]$/gm, ' ').replace(/\s+/g, ' ').trim();

const NAMES = {
  Bash: 'Chạy lệnh', PowerShell: 'Chạy lệnh', shell: 'Chạy lệnh', exec_command: 'Chạy lệnh', Read: 'Đọc tệp', Write: 'Viết tệp', Edit: 'Sửa tệp', MultiEdit: 'Sửa tệp', NotebookEdit: 'Sửa tệp', apply_patch: 'Sửa tệp',
  Grep: 'Tìm trong tệp', Glob: 'Tìm tệp', WebSearch: 'Tìm trên mạng', web_search: 'Tìm trên mạng', WebFetch: 'Đọc trang web', Agent: 'Giao cho trợ lý phụ', Task: 'Giao cho trợ lý phụ', Skill: 'Mở hướng dẫn cách làm', view_image: 'Xem ảnh',
  TodoWrite: 'Ghi danh sách việc', update_plan: 'Ghi danh sách việc', ToolSearch: 'Tìm công cụ', Monitor: 'Theo dõi việc chạy nền', TaskOutput: 'Xem việc chạy nền', TaskStop: 'Dừng việc chạy nền', AskUserQuestion: 'Hỏi sếp',
};
/** Tên công cụ bằng lời thường. */
export function plainTool(name) {
  const n = String(name ?? '').slice(0, 80);
  if (NAMES[n]) return NAMES[n];
  const m = /^mcp__(.+?)__(.+)$/.exec(n);
  const nice = s => s.replace(/^claude_ai_/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return m ? `Dùng ${nice(m[1])}: ${nice(m[2])}` : `Dùng công cụ ${nice(n) || 'khác'}`;
}
/** Câu mô tả một dòng, che những gì giống khoá. */
export function plainSay(text) {
  if (typeof text !== 'string') return null;
  const s = text.replace(/\s+/g, ' ').trim()
    .replace(/((?:token|secret|passw(?:or)?d|api[-_ ]?key|mật khẩu|bearer)\s*[:=]?\s+|(?:token|secret|passw(?:or)?d|key)\s*[:=]\s*)\S*\d\S*/gi, '$1…')
    .replace(/[A-Za-z0-9_\-+/=]{28,}/g, w => (/\d/.test(w) && !/[\\/].*[\\/]/.test(w) ? '…' : w));
  return s ? (s.length > 180 ? s.slice(0, 179) + '…' : s) : null;
}

/** Một tệp phiên: đọc đuôi, đọc thêm phần mới, đọc lùi khi cần. */
class Log {
  constructor(file) { this.file = file; this.reset(); }
  reset() { this.events = []; this.tools = new Map(); this.ends = new Map(); this.start = this.end = 0; this.loaded = false; }

  async slice(from, to) {
    const h = await fs.open(this.file, 'r');
    try {
      const b = Buffer.allocUnsafe(to - from); let n = 0;
      while (n < b.length) { const r = await h.read(b, n, Math.min(MB, b.length - n), from + n); if (!r.bytesRead) break; n += r.bytesRead; }
      return b.subarray(0, n);
    } finally { await h.close(); }
  }
  /** Các dòng trọn vẹn trong buf (bắt đầu ở vị trí base của tệp) -> sự kiện. */
  async parse(buf, base) {
    const out = []; let at = 0, spent = performance.now();
    for (;;) {
      const nl = buf.indexOf(10, at);
      if (nl < 0) break;
      const len = nl - at;
      if (len > 2 && buf.toString('latin1', at, at + 13) !== '{"type":"api-') { // bản sao yêu cầu API: chiếm phần lớn tệp, không cần
        let row = null;
        try { row = JSON.parse(buf.toString('utf8', at, nl)); } catch { /* dòng hỏng */ }
        if (row) this.take(row, out, base + at, len);
      }
      at = nl + 1;
      if (performance.now() - spent > 25) { await new Promise(setImmediate); spent = performance.now(); } // nhường cho yêu cầu khác
    }
    return { out, used: at };
  }
  take(row, out, off, len) {
    if (row.isSidechain) return;
    const at = Date.parse(row.timestamp) || null;
    const tool = (id, name, input) => {
      if (typeof id !== 'string' || this.tools.has(id)) return;
      const t = { k: 'tool', name: String(name), say: plainSay(input?.description), at, ...this.ends.get(id) };
      this.tools.set(id, t); out.push(t);
    };
    const mine = content => {
      const parts = Array.isArray(content) ? content : [{ type: 'text', text: String(content ?? '') }];
      const shots = [];
      parts.forEach((p, i) => { if (p?.type === 'image' && p.source?.type === 'base64' && IMAGE.test(p.source.media_type)) shots.push(i); });
      const s = norm(parts.filter(p => p?.type === 'text').map(p => p.text).join('\n'));
      if (s || shots.length) out.push({ k: 'me', s, at, shots, off, len });
    };
    if (row.type === 'call-started') tool(row.toolUseId, row.name, row.input);
    else if (row.type === 'assistant') {
      for (const p of row.message?.content ?? []) {
        if (p.type === 'text' && p.text?.trim()) out.push({ k: 'say', s: norm(p.text), at });
        else if (p.type === 'tool_use') tool(p.id, p.name, p.input);
      }
    } else if (row.type === 'user' && !row.isCompactSummary) {
      const c = row.message?.content;
      const results = Array.isArray(c) ? c.filter(p => p?.type === 'tool_result') : [];
      for (const p of results) {
        const end = { end: at, bad: !!p.is_error }, t = this.tools.get(p.tool_use_id);
        if (t) Object.assign(t, end); else if (this.ends.size < 5000) this.ends.set(p.tool_use_id, end);
      }
      if (!results.length && !row.isMeta) mine(c);
    } else if (row.type === 'attachment' && row.attachment?.type === 'queued_command') mine(row.attachment.prompt);
  }
  async forward() {
    const { size } = await fs.stat(this.file);
    if (size < this.end || size - this.end > MAX_BACK) this.reset(); // tệp bị thay, hoặc bỏ quá lâu
    if (!this.loaded) { this.start = this.end = size; this.loaded = true; await this.back(FIRST, true); return; }
    if (size === this.end) return;
    const buf = await this.slice(this.end, size), { out, used } = await this.parse(buf, this.end);
    this.end += used; this.events.push(...out);
    if (this.events.length > KEEP_EVENTS) this.events.splice(0, this.events.length - KEEP_EVENTS);
  }
  /** Đọc lùi thêm. first: lần đầu, đuôi tệp có thể đang viết dở một dòng. */
  async back(bytes, first = false) {
    const to = this.start, from = Math.max(0, to - bytes);
    if (to <= 0) return false;
    const buf = await this.slice(from, to);
    const cut = from ? buf.indexOf(10) + 1 : 0;
    if (from && !cut) return bytes < MAX_BACK ? this.back(bytes * 3, first) : false; // một dòng dài hơn cả khúc vừa đọc
    const { out, used } = await this.parse(buf.subarray(cut), from + cut);
    this.start = from + cut; if (first) this.end = this.start + used;
    this.events.unshift(...out);
    return true;
  }
  get span() { return this.end - this.start; }
}

/** Ghép mục của `agent read` với sự kiện trong tệp: từ dưới lên, giữ thứ tự. Trả số thứ tự sự kiện (hoặc -1) cho từng mục. */
export function align(entries, events) {
  const spot = entries.map(() => -1);
  let hi = events.length;
  for (let i = entries.length - 1; i >= 0; i--) { // tin của bot: đúng nguyên văn
    const e = entries[i];
    if (e.kind !== 'message' || e.role !== 'assistant') continue;
    const s = norm(e.text ?? '');
    if (!s) continue;
    for (let j = hi - 1; j >= 0; j--) if (events[j].k === 'say' && (events[j].s === s || e.shortened && events[j].s.startsWith(s.replace(/\W+$/, '').slice(0, 300)))) { spot[i] = hi = j; break; }
  }
  const above = i => { for (let k = i + 1; k < spot.length; k++) if (spot[k] >= 0) return spot[k]; return events.length; };
  const below = i => { for (let k = i - 1; k >= 0; k--) if (spot[k] >= 0) return spot[k]; return -1; };
  for (let i = entries.length - 1; i >= 0; i--) { // tin gửi bot: tệp phiên có thể nối thêm chữ quanh lời gốc
    const e = entries[i];
    if (e.kind !== 'message' || e.role !== 'user') continue;
    const s = norm(e.text ?? '').slice(0, 1500), lo = below(i);
    for (let j = above(i) - 1; j > lo; j--) if (events[j].k === 'me' && (s ? events[j].s.includes(s) : events[j].shots.length)) { spot[i] = j; break; }
  }
  const used = new Set(), free = new Map(); // bước công cụ: cùng tên, trong cùng khoảng giữa hai tin (chạy song song thì thứ tự có thể khác)
  const edge = spot.slice();
  const up = i => { for (let k = i + 1; k < edge.length; k++) if (edge[k] >= 0) return edge[k]; return events.length; };
  const down = i => { for (let k = i - 1; k >= 0; k--) if (edge[k] >= 0) return edge[k]; return -1; };
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].kind !== 'tool') continue;
    const lo = down(i), k = lo + '|' + entries[i].name;
    let j = free.get(k) ?? up(i) - 1;
    while (j > lo && (events[j].k !== 'tool' || events[j].name !== entries[i].name || used.has(j))) j--;
    free.set(k, j - 1);
    if (j > lo) { spot[i] = j; used.add(j); }
  }
  return spot;
}

export function createSessionLogs({ roots } = {}) {
  const key = crypto.randomBytes(32), logs = new Map(), links = new Map(), shots = new Map();
  const base = path.join(ORCA_HOME, 'claude-profiles');

  async function foldersOf(home) {
    const name = home.replace(/[^A-Za-z0-9]/g, '-'), found = new Set();
    let tops = roots;
    if (!tops) { try { tops = (await fs.readdir(base)).map(p => path.join(base, p, 'home', 'projects')); } catch { tops = []; } }
    for (const top of tops) { try { found.add(await fs.realpath(path.join(top, name))); } catch { /* hồ sơ này không có bot */ } }
    return [...found];
  }
  function logOf(file) {
    const l = logs.get(file) ?? new Log(file);
    logs.delete(file); logs.set(file, l);
    while (logs.size > KEEP_LOGS) logs.delete(logs.keys().next().value);
    return l;
  }
  const spoken = entries => entries.filter(e => e.kind === 'message' && e.role === 'assistant' && !e.shortened && norm(e.text ?? '').length >= 24).map(e => norm(e.text));

  /** Nối chat với đúng một tệp phiên. Không chắc thì trả null, không đoán. */
  async function link(chatId, home, entries, activeAt) {
    const said = [...new Set(spoken(entries).slice(-6))];
    if (!said.length) return null;
    const recent = said.slice(-3), files = []; // câu mới nhất có thể chưa kịp ghi vào tệp, nên xét ba câu cuối
    for (const dir of await foldersOf(home)) {
      for (const n of await fs.readdir(dir)) {
        if (!/^[0-9a-f-]{36}\.jsonl$/.test(n)) continue;
        const file = path.join(dir, n), st = await fs.stat(file).catch(() => null);
        if (st?.isFile() && (!activeAt || st.mtimeMs > activeAt - 10 * 60e3)) files.push({ file, off: Math.abs(st.mtimeMs - (activeAt ?? Date.now())) });
      }
    }
    files.sort((a, b) => a.off - b.off);
    const sure = [], needles = recent.map(s => Buffer.from(JSON.stringify(entries.findLast(e => e.kind === 'message' && e.role === 'assistant' && norm(e.text ?? '') === s).text.trim()).slice(1, -1).slice(0, 400)));
    for (const { file } of files.slice(0, 40)) {
      const probe = new Log(file), { size } = await fs.stat(file);
      const tail = await probe.slice(Math.max(0, size - FIRST), size);
      if (!needles.some(n => tail.includes(n))) continue; // lọc nhanh, chưa tính là khớp
      await probe.forward();
      const says = probe.events.filter(e => e.k === 'say').map(e => e.s);
      if (!recent.some(s => says.includes(s))) continue;
      while (!said.every(s => says.includes(s)) && probe.span < 24 * MB && await probe.back(FIRST * 2)) { says.length = 0; says.push(...probe.events.filter(e => e.k === 'say').map(e => e.s)); }
      const hits = said.filter(s => says.includes(s)).length;
      const users = entries.filter(e => e.kind === 'message' && e.role === 'user').slice(-3).map(e => norm(e.text ?? '')).filter(s => s.length > 5);
      const heard = users.filter(s => probe.events.some(e => e.k === 'me' && e.s.includes(s.slice(0, 1500)))).length;
      if (hits >= Math.min(3, Math.max(1, said.length - 1)) && (hits > 1 || heard)) sure.push({ probe, last: recent.includes(says.findLast(s => s !== 'NO_REPLY')) });
    }
    const best = sure.length > 1 ? sure.filter(s => s.last) : sure; // phiên rẽ nhánh chép lịch sử cũ: chỉ bản đang nói câu mới nhất
    if (best.length !== 1) return null;
    logs.set(best[0].probe.file, best[0].probe);
    return best[0].probe.file;
  }

  /** Thêm giờ, câu mô tả, ảnh vào mục của `agent read`. Trả { entries, log: 'ok'|'none', turn }. */
  async function enrich({ chatId, home, entries, agent, activeAt }) {
    if (agent && agent !== 'claude' || !home) return { entries, log: 'none' };
    let l = links.get(chatId);
    if (l && !l.file && Date.now() < l.again) return { entries, log: 'none' };
    try {
      if (!l?.file) {
        const file = await link(chatId, home, entries, activeAt);
        const miss = (l?.miss ?? 0) + 1;
        links.set(chatId, l = file ? { file, odd: 0 } : { file: null, miss, again: Date.now() + Math.min(120e3, 6000 * miss) });
        if (links.size > 300) links.delete(links.keys().next().value);
        if (!file) return { entries, log: 'none' };
      }
      const log = logOf(l.file);
      log.busy = (log.busy ?? Promise.resolve()).catch(() => {}).then(async () => {
        await log.forward();
        let spot = align(entries, log.events);
        const first = entries.findIndex(e => e.kind === 'message' && e.role === 'assistant' && norm(e.text ?? '').length > 20);
        while (first >= 0 && spot[first] < 0 && log.span < MAX_BACK && await log.back(FIRST * 2)) spot = align(entries, log.events);
        return spot;
      });
      const spot = await log.busy, ev = log.events;
      const recent = entries.map((e, i) => (e.kind === 'message' && e.role === 'assistant' && !e.shortened && norm(e.text ?? '').length >= 24 ? i : -1)).filter(i => i >= 0).slice(-3);
      if (recent.length && recent.every(i => spot[i] < 0)) { if (++l.odd > 2) links.delete(chatId); return { entries, log: 'none' }; } // tệp không còn là của chat này
      l.odd = 0;
      const out = entries.map((e, i) => {
        const v = ev[spot[i]];
        if (!v) return e;
        if (v.k === 'tool') return { ...e, say: v.say, at: v.at, end: v.end ?? null, state: v.end ? (v.bad ? 'failed' : 'completed') : e.state === 'running' ? 'running' : e.state };
        return { ...e, at: v.at, ...(v.shots?.length ? { shots: v.shots.map(i => shot(l.file, v, i)) } : {}) };
      });
      const tip = Math.max(-1, ...spot);
      if (tip >= 0) for (let j = tip + 1; j < ev.length && ev[j].k === 'tool'; j++) out.push({ kind: 'tool', name: ev[j].name, say: ev[j].say, at: ev[j].at, end: ev[j].end ?? null, state: ev[j].end ? (ev[j].bad ? 'failed' : 'completed') : 'running' });
      const from = ev.findLastIndex(e => e.k === 'me');
      return { entries: out, log: 'ok', turn: from < 0 ? null : { at: ev[from].at, n: ev.slice(from).filter(e => e.k === 'tool').length } };
    } catch { return { entries, log: 'none' }; }
  }

  function shot(file, v, i) {
    const id = crypto.createHmac('sha256', key).update(`${file}|${v.off}|${i}`).digest('hex').slice(0, 24);
    shots.delete(id); shots.set(id, { file, off: v.off, len: v.len, i });
    if (shots.size > 3000) shots.delete(shots.keys().next().value);
    return id;
  }
  /** Phát một ảnh sếp đã gửi trong Orca, chỉ theo mã do cầu nối phát ra khi đọc chat. */
  async function serveShot(req, res, { id }) {
    const s = typeof id === 'string' ? shots.get(id) : null;
    const gone = () => json(req, res, 404, { ok: false, error: 'Ảnh không còn' });
    if (!s) return gone();
    const headers = { ETag: `"${id}"`, 'Cache-Control': 'private, no-cache', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': 'inline' };
    if (req.headers['if-none-match'] === headers.ETag) { res.writeHead(304, headers); return res.end(); }
    try {
      const row = JSON.parse((await new Log(s.file).slice(s.off, s.off + s.len)).toString('utf8'));
      const p = (row.message?.content ?? row.attachment?.prompt)[s.i], type = p.source.media_type;
      if (p.type !== 'image' || !IMAGE.test(type)) return gone();
      const body = Buffer.from(p.source.data, 'base64');
      res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': body.length });
      res.end(body);
    } catch { gone(); }
  }
  /** Số lần chat bị tóm tắt lại, đếm trong tệp phiên đã nối. Chỉ đọc phần tệp mới thêm. null = chưa nối được. */
  const counts = new Map(), NEEDLE = Buffer.from('"subtype":"compact_boundary"');
  async function compacts(chatId) {
    const file = links.get(chatId)?.file;
    if (!file) return null;
    try {
      const { size } = await fs.stat(file);
      let c = counts.get(file);
      if (!c || size < c.at) counts.set(file, c = { at: 0, n: 0 });
      const h = await fs.open(file, 'r'), buf = Buffer.allocUnsafe(4 * MB);
      try {
        while (c.at < size) {
          const { bytesRead } = await h.read(buf, 0, Math.min(buf.length, size - c.at), c.at), part = buf.subarray(0, bytesRead);
          if (!bytesRead) break;
          const last = c.at + bytesRead >= size, end = last ? part.lastIndexOf(10) + 1 : bytesRead; // dòng cuối đang viết dở: lần sau đọc lại
          for (let i = part.indexOf(NEEDLE); i >= 0 && i < end; i = part.indexOf(NEEDLE, i + NEEDLE.length)) c.n++;
          c.at += last ? end : bytesRead - NEEDLE.length + 1;
          if (last) break;
        }
      } finally { await h.close(); }
      return c.n;
    } catch { return null; }
  }
  return { enrich, compacts, serveShot, linked: id => !!links.get(id)?.file };
}
