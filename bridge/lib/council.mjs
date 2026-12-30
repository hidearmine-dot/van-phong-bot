// Họp quyết: chọn ba bot, viết tin hỏi, đọc ba dòng trả lời. Toàn hàm thuần: không gọi AI, không đọc đĩa, không gửi gì.
import { linesOf } from './goods.mjs';
import { namedIn, norm } from './projects.mjs';

export const SEATS = 3, SLOW = 10 * 60e3, AGAIN = 14 * 24 * 3600e3, MAX_ASK = 1200;
export const NOTICE = 'Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.';
const ONLY = 'Chỉ trả lời, không làm gì: không sửa tệp, không giao việc, không nhắn hay gọi bot, agent nào khác. Chỉ được đọc dữ liệu của chính bạn.';
const TRUE = 'Dựa trên dữ liệu thật bạn đang giữ. Không có dữ liệu thì nói thẳng là không có, đừng đoán.';

const has = (text, k) => ` ${text} `.includes(` ${k} `);
const COMMON = new Set('cho cua voi khi nao thi lam mot hai nay viec bot sep nen hay khong duoc truoc sau them moi cac nhung trong theo'.split(' '));

/** Ba bot hợp câu hỏi nhất, người cuối nói ngược. bots: [{ id, slug, name, paused, items, done, rieng, hopChuyen }]. lead: bot đang giữ câu hỏi.
    Điểm: chữ khai trong "hopChuyen" (van-phong.json, không bắt buộc), dự án được nhắc tới, việc từng làm, tên bot; bằng nhau thì bot nhiều việc hơn.
    Bot "rieng" (việc riêng của sếp) không tự gợi ý, sếp vẫn chọn tay được. */
export function suggest(cau, bots, projects, lead = null) {
  const text = norm(cau), named = namedIn(cau, projects), words = new Set(text.split(' ').filter(w => w.length > 2 && !COMMON.has(w))), hits = t => { const s = new Set(norm(t).split(' ')); return [...words].filter(w => s.has(w)).length; };
  const rows = bots.filter(b => !b.paused && !b.rieng).map(b => {
    let n = 0;
    for (const k of b.hopChuyen ?? []) { const w = norm(k); if (w && has(text, w)) n += 3; }
    for (const p of projects) if (named.has(p.id)) n += p.bot === b.slug ? 6 : p.botMa === b.slug ? 3 : 0;
    const works = [...(b.items ?? []), ...(b.done ?? [])];
    n += Math.min(4, Math.max(0, ...works.map(i => hits(i.title)))) + Math.min(2, hits(b.name));
    if (b.id === lead) n += 100;
    return { b, n: n + Math.min(9, works.length) / 100 };
  }).sort((x, y) => y.n - x.n).slice(0, SEATS).map(r => r.b);
  // nói ngược: người ít dính tới chuyện này nhất; không bao giờ là bot đang giữ câu hỏi
  const other = rows.findLast(b => b.id !== lead) ?? rows.at(-1);
  return { bots: rows.map(b => b.id), nguoc: other?.id ?? null };
}

/** Tin gửi cho một bot. ask: câu đang chờ mà sếp đem ra họp. */
export function question({ cau, nguoc = false, ask = null }) {
  return [
    'Sếp cần ý riêng của bạn để tự quyết một chuyện.',
    `Câu hỏi: ${cau.trim()}`,
    ...(ask ? [`Câu này đang chờ ở việc #${ask.item} "${ask.title}".${ask.options?.length ? ` Các hướng đang có: ${ask.options.join(' | ')}.` : ''}`] : []),
    ...(nguoc ? ['Vai của bạn: người nói ngược. Tìm lý do thật mạnh nhất để không đi theo hướng ai cũng dễ chọn, kể cả đừng làm gì lúc này. Vẫn phải nói thật.'] : []),
    ONLY, TRUE,
    'Trả lời đúng ba dòng, mỗi dòng một câu ngắn, không thêm gì khác:', 'Chọn: …', 'Vì sao: …', 'Đổi ý nếu: …',
    NOTICE,
  ].join('\n');
}

const LABEL = /^[\s>*_\-•\d.)#]*(chọn|vì sao|đổi ý nếu)[\s*_]*[:：][\s*_]*(.*)$/iu;
const KEY = { 'chọn': 'chon', 'vì sao': 'vi', 'đổi ý nếu': 'doi' };
const short = (s, n) => { const t = s.replace(/\s+/g, ' ').replace(/\*\*|__|`/g, '').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** Ba dòng của bot, hoặc null khi sai mẫu. Dòng xuống hàng giữa câu vẫn nhận. */
export function parse(text) {
  const out = {};
  let key = null;
  for (const line of String(text ?? '').normalize('NFC').split('\n')) {
    const m = LABEL.exec(line);
    if (m) { key = KEY[m[1].toLowerCase()]; if (out[key] != null) return null; out[key] = m[2]; } else if (!line.trim()) { if (out.doi) key = null; } else if (key) out[key] += ' ' + line;
  }
  const r = { chon: short(out.chon ?? '', 140), vi: short(out.vi ?? '', 260), doi: short(out.doi ?? '', 220) };
  return r.chon && r.vi && r.doi && ![r.chon, r.vi, r.doi].includes('…') ? r : null;
}

/** Bot đã trả lời chưa, đọc từ đoạn chat (mục của mapTranscript). null: còn nghĩ. */
export function answerOf(chat, { since = 0, now = Date.now(), read = parse } = {}) {
  const says = (chat.entries ?? []).filter(e => e.k === 'bot' && e.text?.trim()), busy = chat.state === 'working';
  const hit = says.map(e => read(e.text)).findLast(Boolean);
  if (hit) return { kieu: 'y', ...hit };
  if ((chat.entries ?? []).some(e => e.k === 'event' && e.pending) || /^(blocked|waiting)$/.test(chat.state ?? '')) return { kieu: 'hoi' };
  if (busy) return null;
  if (says.length && chat.state) return { kieu: 'tho', dong: linesOf(says.at(-1).text, 3, 190) };
  const bad = (chat.entries ?? []).findLast(e => e.k === 'error');
  if (bad) return { kieu: 'hong', loi: 'Bot gặp lỗi giữa chừng' };
  return now - since > 90e3 && chat.state ? { kieu: 'hong', loi: 'Bot dừng mà chưa trả lời' } : null;
}
