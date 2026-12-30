// Tìm chat cũ của một bot theo tên và nội dung, kể cả chat đã đóng. Đọc tối đa 40 chat gần nhất, mỗi chat 100 mục cuối
// (Orca chỉ cho đọc chừng đó). Kết quả đọc giữ trong bộ nhớ 5 phút, không ghi đĩa.
import { orca } from './orca.mjs';
import { mapEntries } from './transcript.mjs';

const CHATS = 40, KEEP = 5 * 60e3;
/** Bỏ dấu, chữ thường, giữ nguyên độ dài để cắt đúng đoạn trong câu gốc. */
export const fold = s => { let out = ''; for (const c of s) { const f = c.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase(); out += f.length === c.length ? f : c.length === 1 ? (f[0] ?? ' ') : c; } return out; };

export function createFind({ collector }) {
  const kept = new Map(); // chatId -> { at, mark, rows }
  async function rowsOf(c) {
    const old = kept.get(c.id);
    if (old && old.mark === c.lastActivityAt && Date.now() - old.at < KEEP) return old.rows;
    const r = await orca(['agent', 'read', `orca_session_id:${c.id}`, '--limit=100', '--json'], { timeout: 15000, lane: 'find' });
    if (!r.ok) return null;
    const rows = mapEntries(r.result.entries ?? [], collector.nameOfChat).filter(e => (e.k === 'me' || e.k === 'bot') && e.text)
      .map(e => { const text = e.text.normalize('NFC').replace(/^::orca-visual\{.*?(?:title="([^"]*)")?\}$/gm, '$1').replace(/\s+/g, ' '); return { k: e.k, text, plain: fold(text) }; });
    kept.set(c.id, { at: Date.now(), mark: c.lastActivityAt, rows });
    return rows;
  }
  const sweep = setInterval(() => { for (const [k, v] of kept) if (Date.now() - v.at > KEEP) kept.delete(k); }, 60e3);
  sweep.unref();

  return async function find({ botId, q }) {
    const want = fold(String(q ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()).slice(0, 80);
    if (want.length < 2) return { ok: false, error: 'Gõ ít nhất 2 chữ' };
    const found = await collector.lookup(botId);
    if (found.error) return { ok: false, error: found.error };
    const open = new Set(found.chats.map(c => c.id)), every = [...new Map([...found.all, ...found.chats].map(c => [c.id, c])).values()].sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0));
    const list = every.slice(0, CHATS);
    let unread = 0;
    const results = (await Promise.all(list.map(async c => {
      const rows = await rowsOf(c);
      if (!rows) unread++;
      const hits = [];
      let n = 0;
      for (const r of (rows ?? []).toReversed()) {
        const at = r.plain.indexOf(want);
        if (at < 0) continue;
        n++;
        if (hits.length < 2) hits.push({ k: r.k, pre: (at > 40 ? '…' : '') + r.text.slice(Math.max(0, at - 40), at), hit: r.text.slice(at, at + want.length), post: r.text.slice(at + want.length, at + want.length + 70) });
      }
      const named = fold((c.title ?? '').normalize('NFC')).includes(want);
      return n || named ? { chatId: c.id, title: c.title ?? null, home: !!c.home, closed: !open.has(c.id), at: c.lastActivityAt ?? null, n, hits } : null;
    }))).filter(Boolean);
    return { ok: true, results, looked: list.length - unread, of: every.length };
  };
}
