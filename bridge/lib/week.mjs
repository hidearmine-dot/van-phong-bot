// Thứ sáu: tổng kết tuần và hộp thư. Toàn hàm thuần, chỉ ghép dữ liệu có sẵn, không gọi AI. Thiếu gì thì nói thiếu.
import { NOTICE, answerOf } from './council.mjs';
import { NONE, stuckText } from './projects.mjs';

const HOUR = 3600e3, DAY = 24 * HOUR;
export const WEEK = 7 * DAY, MAX_LETTERS = 6;
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const plain = t => cut(t, 200).replace(/^\w+(\([^)]*\))?!?:\s*/, '');
const at = i => i.closedAt ?? i.updatedAt ?? 0;

/** Tuần tính từ thứ hai, gọi tên theo ngày thứ sáu. mo: từ 15 giờ thứ sáu đến hết chủ nhật. Theo giờ của máy ở công ty. */
export function weekOf(now = Date.now()) {
  const d = new Date(now), w = (d.getDay() + 6) % 7, f = new Date(d.getFullYear(), d.getMonth(), d.getDate() - w + 4, 15), p = n => String(n).padStart(2, '0');
  return { id: `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}`, mo: now >= f.getTime() };
}

/** Tối đa bốn dòng. bots: collector.facts().bots, rieng = việc riêng của sếp: chỉ đếm, không nêu tên việc, không hỏi thư; gu: sổ gu; list: tình trạng dự án (healthOf), null nếu chưa đọc được. */
export function weekLines({ bots, gu, guError = null, list, gaps = [], now = Date.now() }) {
  const from = now - WEEK, out = [], miss = [...gaps];
  const done = bots.flatMap(b => (b.done ?? []).filter(i => i.status === 'done' && at(i) >= from).map(i => ({ b, i }))).sort((x, y) => at(y.i) - at(x.i)), full = bots.some(b => (b.done?.length ?? 0) >= 20 && b.done.every(i => at(i) >= from));
  const names = done.filter(x => !x.b.rieng).slice(0, 2).map(x => `"${cut(plain(x.i.title), 60)}"`);
  out.push({ id: 'xong', text: done.length ? `${full ? 'Ít nhất ' : ''}${done.length} việc${names.length ? ', mới nhất là ' + names.join(' và ') : ''}.` : 'Bảy ngày qua chưa có việc nào chuyển sang Xong.' });
  const seen = gu.filter(g => g.luc >= from), bad = seen.filter(g => !g.duoc), items = [...new Map(bad.map(g => [g.goc ?? g.id, g])).values()].sort((a, b) => b.luc - a.luc);
  if (guError) miss.push('sổ gu');
  else if (!seen.length) out.push({ id: 'lai', text: 'Chưa rõ: tuần này sếp chưa nhận món nào ở quầy.' });
  else out.push({ id: 'lai', text: items.length ? `${items.length} món: ${items.slice(0, 2).map(g => `"${cut(g.mon, 50)}"`).join(', ')}${items.length > 2 ? '…' : '.'}` : `Không món nào, trong ${seen.length} món sếp đã xem.` });
  if (list) {
    const stuck = list.flatMap(p => p.vuong.map(s => ({ p, s }))).sort((a, b) => a.s.since - b.s.since)[0], still = list.filter(p => p.la.vang && p.la.last).sort((a, b) => a.la.last - b.la.last)[0];
    if (stuck) out.push({ id: 'vuong', duAn: stuck.p.id, text: `${stuck.p.ten}: ${stuckText(stuck.s, now)}` });
    else out.push(still ? { id: 'vuong', duAn: still.id, text: `${still.ten} đứng yên ${Math.floor((now - still.la.last) / DAY)} ngày.` } : { id: 'vuong', duAn: null, text: 'Không dự án nào vướng.' });
    const blind = list.filter(p => p.la.loi).map(p => p.ten); if (blind.length) miss.push('kho mã của ' + blind.slice(0, 3).join(', '));
  } else miss.push('tình trạng dự án');
  if (miss.length) out.push({ id: 'thieu', text: cut('Chưa đọc được ' + miss.join('; ') + '.', 160) });
  return out.slice(0, 4);
}
/** Dự án nên hỏi tới trước: đang vướng lâu nhất, trọng tâm, rồi dự án có nhiều việc đang chạy. */
export function weekPicks(list, lines) {
  const first = lines.find(l => l.id === 'vuong')?.duAn;
  return [...(list ?? [])].sort((a, b) => (b.id === first) - (a.id === first) || b.trongTam - a.trongTam || (b.dangLam?.length ?? 0) - (a.dangLam?.length ?? 0) || a.thuTu - b.thuTu).map(p => ({ id: p.id, ten: p.ten }));
}

/** Bot có việc thật trong tuần, tối đa sáu. */
export function writers(bots, now = Date.now()) {
  const from = now - WEEK;
  return bots.filter(b => !b.paused && !b.rieng).map(b => ({ b, l: [...(b.items ?? []), ...(b.done ?? [])].filter(i => at(i) >= from).sort((x, y) => at(y) - at(x)) })).filter(x => x.l.length)
    .sort((x, y) => y.l.length - x.l.length || at(y.l[0]) - at(x.l[0])).slice(0, MAX_LETTERS).map(x => ({ botId: x.b.id, viec: x.l.slice(0, 8).map(i => ({ n: i.number, t: cut(i.title, 120) })) }));
}
export const askLetter = viec => [
  'Cuối tuần rồi. Sếp muốn nghe một câu thật lòng của bạn về tuần qua: điều hay mà chưa ai làm tiếp, điều đang vướng, hoặc điều sếp nên đổi.',
  'Việc bạn có trong tuần:', ...viec.map(v => `- #${v.n} ${v.t}`),
  'Trả lời đúng một câu, dưới 40 chữ, dẫn số của một việc có thật ở trên, ví dụ #' + viec[0].n + '. Không khen xã giao, không bịa. Không có gì đáng nói thì trả lời: Tuần này không có gì.',
  'Chỉ trả lời, không làm gì: không sửa tệp, không giao việc, không nhắn hay gọi bot, agent nào khác.', NOTICE,
].join('\n');
/** Đọc thư từ chat. viec: các việc đã hỏi. dan: việc thật được dẫn, null nếu bot không dẫn được việc nào. */
export function letterOf(viec) {
  return (chat, o) => {
    const a = answerOf(chat, { ...o, read: () => null });
    if (a?.kieu !== 'tho') return a;
    const cau = cut(a.dong.join(' '), 300), n = [...cau.matchAll(/#\s?(\d{1,9})/g)].map(m => +m[1]), dan = viec.find(v => n.includes(v.n)) ?? null;
    return cau ? { kieu: 'y', cau, dan } : { kieu: 'hong', loi: 'Bot trả lời trống' };
  };
}
export const known = (id, list) => id !== NONE && list.some(p => p.id === id);
