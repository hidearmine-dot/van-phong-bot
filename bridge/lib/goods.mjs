// Nhận hàng: món nào là hàng, món nào sếp đã nhận. Toàn hàm thuần: không đọc đĩa, không gọi AI, không rõ thì không đoán.
import crypto from 'node:crypto';
import { NONE, namedIn, plain, projectOf } from './projects.mjs';

const MIN = 60e3, HOUR = 60 * MIN;
export const LIFE = 72 * HOUR, MOST = 5, NEAR = 30 * MIN;
const PIC = new Set(['page', 'image', 'video']);
const short = v => crypto.createHash('sha1').update(String(v)).digest('base64url').slice(0, 12);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** Các dòng chữ của một tin, bỏ dấu trang trí, bảng, mã và dòng chèn hình. */
export function linesOf(text, most = 2, width = 170) {
  return String(text ?? '').replace(/^\s*(```|~~~)[\s\S]*?^\s*\1.*$/gm, '').split('\n')
    .map(l => l.replace(/^::\S+\{.*\}\s*$/, '').replace(/^\s*(?:[-*+>]|#{1,6}|\d+[.)])\s+/, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`_]{1,3}(?=\S)|(?<=\S)[*`_]{1,3}/g, '').replace(/\s+/g, ' ').trim())
    .filter(l => l && !/^[|\-=─\s:]+$/.test(l) && !l.startsWith('|')).slice(0, most).map(l => cut(l, width));
}
const pics = refs => (refs ?? []).filter(r => PIC.has(r.kind) && !r.missing);
const sorted = refs => [...pics(refs)].sort((a, b) => (b.kind === 'page') - (a.kind === 'page')); // mockup trước, ảnh sau, giữ thứ tự trong tin

/** Loại món, theo thứ nhìn thấy được. */
export function kindOf(name, refs = []) {
  if (/^viết |viết bài|bài đăng|\bblog\b|kịch bản|caption|mô tả sản phẩm/i.test(name)) return 'bài viết';
  if (/báo cáo|số liệu|dữ liệu|bảng số|thống kê/i.test(name)) return 'dữ liệu';
  if (refs.some(r => ['page', 'image'].includes(r.kind))) return 'giao diện';
  return 'khác';
}

/** Lượt cuối của chat: giờ sếp nhắn gần nhất, các tin bot nói sau đó. entries: mục của mapEntries (có refs). */
export function readTurns(entries) {
  const me = entries.findLastIndex(e => e.k === 'me'), says = entries.map((e, i) => ({ e, i })).filter(x => x.e.k === 'bot' && x.e.text);
  return {
    meAt: me < 0 ? null : entries[me].at ?? null, asked: me >= 0,
    says: says.slice(-40).map(({ e, i }) => ({ at: e.at ?? null, after: i > me, text: e.text.slice(0, 1500), refs: e.refs ?? [], id: short(e.text) })),
    pending: entries.findLast(e => e.k === 'event' && e.pending)?.kind ?? null,
  };
}

const later = (a, b) => a != null && b != null && a > b;
/** Sếp đã nhắn trong chat sau lúc giao. Không biết giờ thì coi là chưa nhắn. */
const received = (chatId, at, fact, held) => later(fact?.meAt, at) || held.some(m => m.chatId === chatId && m.at > at);

/** Mọi món hàng còn trong 72 giờ mà sếp chưa nhận ở chat.
 *  bots: [{ id, name, items, done, chats }]; facts: Map chatId -> readTurns(); held: tin sếp đang giữ; asks: Set chatId đang có câu hỏi có nút bấm. */
export function goodsOf({ bots, facts, projects, given = {}, held = [], asking = new Set(), now = Date.now() }) {
  const out = [];
  for (const b of bots) {
    const open = new Map((b.chats ?? []).map(c => [c.id, c])), own = [];
    for (const i of b.done ?? []) {
      const at = i.closedAt ?? i.updatedAt, chatId = i.chat?.id ?? null, fact = facts.get(chatId);
      if (i.status !== 'done' || !at || now - at >= LIFE || received(chatId, at, fact, held)) continue;
      const near = (fact?.says ?? []).filter(s => s.at != null && Math.abs(s.at - at) <= NEAR), shown = near.findLast(s => pics(s.refs).length);
      const refs = sorted(shown?.refs), key = `viec:${b.id}:${i.number}`, links = i.links ?? [];
      const thing = { key, title: i.title, repos: links.map(l => /^([\w.-]+\/[\w.-]+)#\d+$/.exec(l.kind === 'pr' ? l.ref ?? '' : '')?.[1]).filter(Boolean) };
      own.push({ key: `${key}:${Math.trunc(at / 1000).toString(36)}`, goc: key, tu: 'viec', ten: plain(i.title), botId: b.id, chatId: open.has(chatId) ? chatId : null, at, hinh: refs, says: shown?.id ?? null,
        dong: linesOf(i.closeNote || near.at(-1)?.text), duAn: projectOf(thing, projects, given), gui: false });
    }
    for (const c of open.values()) {
      const fact = facts.get(c.id);
      if (!fact || c.running || asking.has(c.id)) continue;
      const said = fact.says.findLast(s => s.after && pics(s.refs).length);
      if (!said) continue;
      const at = said.at ?? c.lastActivityAt ?? 0, refs = sorted(said.refs);
      if (now - at >= LIFE || held.some(m => m.chatId === c.id && m.at > at)) continue;
      // cùng một lần giao thì chỉ một món: việc đã Xong thắng
      if (own.some(g => g.chatId === c.id && (g.says === said.id || Math.abs(g.at - at) <= NEAR))) continue;
      const home = c.home || /^home$/i.test(c.title ?? ''), named = refs.find(r => r.kind === 'page' && !/\.html?$/i.test(r.name))?.name, ten = named ?? (home ? linesOf(said.text, 1, 110)[0] : null) ?? (home ? 'Trả lời ở Chat chính' : plain(c.title));
      const goc = `chat:${c.id}${home ? ':' + short(ten) : ''}`, near = [...new Set([...(b.items ?? []), ...(b.done ?? [])].filter(i => i.chat?.id === c.id).map(i => projectOf({ key: `viec:${b.id}:${i.number}`, title: i.title }, projects, given)).filter(Boolean))];
      own.push({ key: `tra:${c.id}:${said.id}`, goc, tu: 'tra', ten, botId: b.id, chatId: c.id, at, hinh: refs, says: said.id, dong: linesOf(said.text),
        duAn: projectOf({ key: goc, title: `${ten}. ${home ? '' : c.title ?? ''}` }, projects, given) ?? (!home && near.length === 1 && !namedIn(ten, projects).size ? near[0] : null), gui: true });
    }
    out.push(...own);
  }
  for (const g of out) { g.loai = kindOf(g.ten, g.hinh); if (g.duAn === NONE) g.duAn = null; }
  return out;
}

/** Xếp hàng vào thùng: món đầu của mỗi chat trước, có hình trước, mới trước. Đã nhận thì thôi, để sau thì xếp riêng và không đếm. */
export function boxOf(goods, handled = {}) {
  const order = [...goods].sort((a, b) => b.at - a.at), seen = new Map();
  const rank = new Map(order.map(g => { const k = g.chatId ?? g.key, n = seen.get(k) ?? 0; seen.set(k, n + 1); return [g, n]; }));
  order.sort((a, b) => !!rank.get(a) - !!rank.get(b) || !!b.hinh.length - !!a.hinh.length || b.at - a.at);
  const fresh = order.filter(g => !handled[g.key]), later = order.filter(g => handled[g.key]?.y === 'sau');
  return { mon: fresh.slice(0, MOST), con: Math.max(0, fresh.length - MOST), sau: later };
}
