// Thăng chức: cùng một bot, cùng một dự án, 10 lần liền sếp bấm Dùng được thì được đề nghị cho tự quyết. Toàn hàm thuần.
// Không điểm, không xếp hạng. Trạng thái nằm trong so-gu.json, mục thang: { "<bot>|<dự án>": { tt: duoc | thoi | rut | tu-rut, luc, cau } }
import { NONE } from './projects.mjs';

export const NEED = 10;
export const ALWAYS = 'Tiền, xoá dữ liệu, gộp mã, đưa lên web, đăng công khai, đổi máy chủ, gửi tin cho người ngoài thì vẫn phải hỏi.';
const DAY = 24 * 3600e3;
export const keyOf = (botId, duAn) => `${botId}|${duAn}`;

/** Mười món gần nhất của cặp này đều dùng được, tính từ lần rút gần nhất. Chưa đủ thì null. Việc riêng của sếp không tính. */
export function streak(raw, botId, duAn) {
  if (!duAn || duAn === NONE) return null;
  const old = raw.thang?.[keyOf(botId, duAn)], from = ['rut', 'tu-rut'].includes(old?.tt) ? old.luc : 0;
  const l = raw.gu.filter(g => g.botId === botId && g.duAn === duAn && !g.rieng && g.luc > from).sort((a, b) => a.luc - b.luc).slice(-NEED);
  return l.length === NEED && l.every(g => g.duoc) ? l : null;
}
/** Một câu rõ phạm vi, luôn kèm những việc vẫn phải hỏi. */
export function scope(name, project, list) {
  const kinds = [...new Set(list.map(g => g.loai).filter(k => k && k !== 'khác'))];
  return `${name} được tự làm rồi báo sau trong dự án ${project}, với ${kinds.length ? 'các món ' + kinds.join(', ') : 'việc thường ngày'} như ${NEED} món gần nhất. ${ALWAYS}`;
}
/** moi: cặp vừa đủ mà chưa đề nghị lần nào (mỗi lúc một cặp). co: đang được tự quyết. cho: đủ nhưng sếp đã bấm Chưa. */
export function promotions(raw, { nameOf, projectOf }) {
  const seen = new Map(raw.gu.map(g => [keyOf(g.botId, g.duAn), g])), thang = raw.thang ?? {}, moi = [], co = [], cho = [];
  const row = (botId, duAn, more) => ({ botId, duAn, ten: nameOf(botId), noi: projectOf(duAn), ...more });
  for (const [k, g] of seen) {
    if (thang[k]?.tt === 'duoc') continue;
    const l = streak(raw, g.botId, g.duAn);
    if (l && nameOf(g.botId) && projectOf(g.duAn)) (thang[k]?.tt === 'thoi' ? cho : moi).push(row(g.botId, g.duAn, { n: NEED, cau: scope(nameOf(g.botId), projectOf(g.duAn), l), luc: l.at(-1).luc }));
  }
  for (const [k, t] of Object.entries(thang)) if (t.tt === 'duoc') { const [botId, duAn] = k.split('|'); co.push(row(botId, duAn, { cau: t.cau, luc: t.luc })); }
  return { moi: moi.sort((a, b) => b.luc - a.luc).slice(0, 1), co, cho };
}
/** Một lần phải làm lại là tự rút. Trả true nếu vừa rút. */
export function withdraw(raw, botId, duAn, luc, tt = 'tu-rut') {
  const t = raw.thang?.[keyOf(botId, duAn)];
  if (t?.tt !== 'duoc') return false;
  Object.assign(t, { tt, luc }); return true;
}
/** Phần cho bot đọc trong so-gu.md. Rút rồi thì nói rõ là đã rút, để bot đừng làm theo câu cũ. */
export function pageOf(thang = {}, dayOf, now = Date.now()) {
  const on = Object.values(thang).filter(t => t.tt === 'duoc'), off = Object.values(thang).filter(t => /rut$/.test(t.tt) && t.cau && now - t.luc < 60 * DAY);
  if (!on.length && !off.length) return [];
  return ['## Được tự quyết', '', 'Chỉ đúng bot và dự án có tên dưới đây. Không có tên thì vẫn hỏi như cũ.', 'Luật riêng trong SOUL.md của bạn vẫn đứng trên mục này.', '', ...on.map(t => `- ${dayOf(t.luc)} · ${t.cau}`), ...off.map(t => `- ${dayOf(t.luc)} · ĐÃ RÚT, từ nay phải hỏi lại: ${t.cau.split('. ')[0]}.`), ''];
}
