// API "Thứ sáu": tổng kết tuần (không gọi AI) và hộp thư (chỉ hỏi khi sếp bấm). Sổ thu-sau.json, không chứa chữ bot viết.
import crypto from 'node:crypto';
import path from 'node:path';
import { createAsking, stopped } from './asking.mjs';
import { SLOW } from './council.mjs';
import { createSafeBook } from './safe-book.mjs';
import { askLetter, known, letterOf, weekLines, weekOf, weekPicks, writers } from './week.mjs';

const FOCUS = 10 * 24 * 3600e3; // dự án sếp chọn được ưu tiên ở họp sáng chừng này

export function createWeekApi({ collector, held, chats, projectApi, taste, dir, isPrivate = () => false }) {
  const team = () => collector.facts().bots.map(b => ({ ...b, rieng: isPrivate(b) }));
  const asking = createAsking({ held, chats });
  const book = createSafeBook({ file: path.join(dir, 'thu-sau.json'), name: 'Sổ thứ sáu', blank: () => ({ tuan: null, don: null, thu: null, nghe: [] }), good: r => r.thu === null || Array.isArray(r.thu?.ghe) });
  { const { raw } = book.read(); if (raw.thu?.ghe.some(s => s.tt === 'gui')) book.change(r => { stopped(r.thu.ghe); }); }
  const focus = (now = Date.now()) => { const d = book.read().raw.don; return d && now - d.luc < FOCUS ? d.duAn : null; };
  const save = id => (ma, fn) => book.change(raw => { const s = raw.thu?.id === id && raw.thu.ghe.find(s => s.ma === ma); if (!s) return false; fn(s); });

  const gone = id => { const { bots } = collector.facts(); return bots.length > 0 && !bots.some(b => b.id === id); };
  async function mail(t) {
    const y = await Promise.all(t.ghe.map(s => asking.look(s, { answer: letterOf(s.viec), slow: SLOW })));
    return { luc: t.luc, ghe: t.ghe.map((s, i) => ({ botId: s.botId, ten: s.ten ?? null, chatId: s.chatId ?? null, da: s.da?.y ?? null, ...(gone(s.botId) && y[i].kieu !== 'y' ? { kieu: 'khongcon' } : y[i]) })) };
  }
  async function read(q = {}) {
    const { raw, error } = book.read(), week = weekOf(), r = { ok: true, loi: error, id: week.id, mo: week.mo, xem: raw.tuan?.id === week.id, don: raw.don?.tuan === week.id ? raw.don.duAn : null, thu: raw.thu?.id === week.id ? await mail(raw.thu) : null };
    if (q.ke !== undefined) {
      const p = await projectApi.read(), { gu, error: bad } = taste.read(), bots = team(), list = p.ok ? p.duAn : null;
      r.dong = weekLines({ bots, gu, guError: bad, list, gaps: bots.some(b => !b.done) ? [`việc của ${bots.filter(b => !b.done).length} bot`] : [] });
      r.chon = weekPicks(list, r.dong); r.ai = writers(bots).map(w => w.botId);
    }
    const rev = crypto.createHash('sha1').update(JSON.stringify(r)).digest('base64url').slice(0, 16);
    return q.rev === rev ? { ok: true, same: true, rev } : { ...r, rev };
  }

  /** xem: đã mở tổng kết. don: tuần tới dồn cho dự án nào. hoi: gửi thư hỏi. lai: hỏi lại bot lỗi. da: sếp đã trả lời một thư. */
  async function write(body = {}) {
    const no = error => ({ ok: false, error }), now = Date.now(), week = weekOf(now), done = r => (r.ok ? read(body.ke ? { ke: 1 } : {}) : r);
    if (body.do === 'xem') return done(book.change(raw => { if (raw.tuan?.id === week.id) return false; raw.tuan = { id: week.id, luc: now }; }));
    if (body.do === 'don') {
      const p = await projectApi.read();
      if (!p.ok || !known(body.duAn, p.duAn)) return no('Không có dự án này');
      return done(book.change(raw => { raw.don = { tuan: week.id, duAn: body.duAn, luc: now }; }));
    }
    if (body.do === 'hoi') {
      await collector.getState();
      const all = writers(team(), now), ids = Array.isArray(body.bots) ? body.bots : [], pick = all.filter(w => ids.includes(w.botId));
      if (book.read().raw.thu?.id === week.id) return read({ ke: 1 }); // bấm hai lần, hoặc máy kia đã hỏi
      if (!pick.length) return no('Chưa chọn bot nào có việc trong tuần');
      let mine = false;
      const r = book.change(raw => {
        if (raw.thu?.id === week.id) return false;
        mine = true;
        raw.nghe = [...(raw.nghe ?? []), ...heard(raw.thu, now)].slice(-80);
        raw.thu = { id: week.id, luc: now, ghe: pick.map(w => ({ botId: w.botId, ten: collector.facts().bots.find(b => b.id === w.botId)?.name ?? null, ma: `thu.${week.id}.${w.botId}`, chatId: null, luc: now, tt: 'gui', loi: null, viec: w.viec, da: null })) };
      });
      if (r.ok && mine) fire(r.raw.thu);
      return done(r);
    }
    const t = book.read().raw.thu, seat = t?.id === week.id ? t.ghe.find(s => s.botId === body.botId) : null;
    if (['lai', 'da'].includes(body.do) && !seat) return no('Thư này không còn');
    if (body.do === 'lai') {
      if (seat.tt !== 'loi' || seat.daGui || gone(seat.botId)) return read();
      const r = book.change(raw => { const s = raw.thu?.id === t.id && raw.thu.ghe.find(s => s.ma === seat.ma); if (s?.tt !== 'loi') return false; Object.assign(s, { tt: 'gui', loi: null }); });
      if (r.ok) fire(r.raw.thu);
      return done(r);
    }
    if (body.do === 'da') {
      if (!['viec', 'cam-on'].includes(body.y)) return no('Không rõ sếp chọn gì');
      return done(book.change(raw => { const s = raw.thu?.ghe.find(s => s.ma === seat.ma); if (!s || s.da) return false; s.da = { y: body.y, luc: now }; }));
    }
    return no('Không có lệnh này');
  }
  const fire = t => { asking.send(t.ghe, s => askLetter(s.viec), save(t.id)).catch(e => console.error('Hộp thư:', e.message)); };
  const heard = (t, late) => (t?.ghe ?? []).filter(s => s.chatId).map(s => ({ c: s.chatId, t: s.da?.luc ?? late }));
  /** Chat hỏi thư không báo "đã trả lời": thư đã nằm trong hộp. Thành việc rồi thì câu trả lời sau đó báo như thường. */
  const quiet = () => { const { raw } = book.read(); return [...heard(raw.thu, Infinity), ...(raw.nghe ?? [])]; };
  return { read, write, quiet, focus };
}
