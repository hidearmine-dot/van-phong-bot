// API "Họp quyết". Sổ quyet-dinh.json: cuộc đang mở và các quyết định đã chốt. Không tự gửi gì: chỉ gửi khi trang báo sếp đã bấm và hết 5 giây.
import crypto from 'node:crypto';
import path from 'node:path';
import { createAsking, stopped } from './asking.mjs';
import { AGAIN, MAX_ASK, SEATS, SLOW, answerOf, question, suggest } from './council.mjs';
import { createProjectBook } from './project-book.mjs';
import { NONE, namedIn } from './projects.mjs';
import { createSafeBook } from './safe-book.mjs';
import { hideMoney } from './taste-book.mjs';

const KEEP = 200, ID = /^[\w-]{8,60}$/;
const one = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export function createCouncilApi({ collector, held, chats, dir, listed, isPrivate = () => false, topicsOf = () => [] }) {
  const projects = createProjectBook({ dir, listed }), asking = createAsking({ held, chats });
  const book = createSafeBook({ file: path.join(dir, 'quyet-dinh.json'), name: 'Sổ quyết định', blank: () => ({ hop: null, giao: null, so: [] }), good: r => Array.isArray(r.so) && (r.hop === null || Array.isArray(r.hop?.ghe)) });
  { const { raw } = book.read(); if (raw.hop?.ghe.some(s => s.tt === 'gui')) book.change(r => { stopped(r.hop.ghe); }); }
  const secrets = () => Object.values(projects.numbers().map).flatMap(s => [...(s?.diem ?? []), ...(s?.phu ?? []), ...(s?.chuoi ?? [])].map(x => x?.giaTri));
  const mask = (v, n) => hideMoney(one(v, n), secrets());
  const botOf = id => collector.facts().bots.find(b => b.id === id);
  const gone = id => { const { bots } = collector.facts(); return bots.length > 0 && !bots.some(b => b.id === id); }; // danh sách trống là chưa đọc được, không phải đã xoá
  const askOf = async a => { // câu đang chờ: lấy chữ ở Orca, không tin chữ của trang
    if (!a) return null;
    const s = await collector.getState(), b = s.bots.find(b => b.id === a.botId), q = b?.asks.find(x => x.item != null && x.item === a.item && (a.question == null || x.question === a.question));
    return q ? { botId: b.id, chatId: q.chatId, item: q.item, title: one(q.title, 200), question: one(q.question || q.title, 600), options: q.options.slice(0, 8).map(o => one(o, 160)) } : null;
  };
  const save = id => (ma, fn) => book.change(raw => { const s = raw.hop?.id === id && raw.hop.ghe.find(s => s.ma === ma); if (!s) return false; fn(s); });

  async function view(hop) {
    const y = await Promise.all(hop.ghe.map(s => asking.look(s, { answer: answerOf, slow: SLOW })));
    const ghe = hop.ghe.map((s, i) => ({ botId: s.botId, ten: s.ten ?? null, nguoc: !!s.nguoc, chatId: s.chatId ?? null, ...(gone(s.botId) && !['y', 'tho'].includes(y[i].kieu) ? { kieu: 'khongcon' } : y[i]) })), n = ghe.filter(g => ['y', 'tho'].includes(g.kieu)).length;
    const open = ghe.some(g => ['gui', 'nghi', 'cham', 'hoi'].includes(g.kieu));
    return { id: hop.id, cau: hop.cau, luc: hop.luc, ask: hop.ask, duAn: hop.duAn, botLo: hop.botLo, ghe, n, xongHet: !open, chot: n >= 2 || !open };
  }
  const due = (so, now = Date.now()) => so.filter(d => !d.ket && d.hen <= now).sort((a, b) => a.hen - b.hen)[0] ?? null;
  async function read(q = {}) {
    const { raw, error } = book.read(), d = due(raw.so);
    if (raw.hop && !collector.facts().bots.length) await collector.getState();
    const giao = raw.giao && Date.now() - raw.giao.luc < 24 * 3600e3 ? { ...raw.giao, hop: undefined } : null;
    const r = { ok: true, loi: error, giao, hop: raw.hop ? await view(raw.hop) : null, nhac: d && { id: d.id, cau: d.cau, quyet: d.quyet, luc: d.luc, theo: d.theo } };
    const rev = crypto.createHash('sha1').update(JSON.stringify(r)).digest('base64url').slice(0, 16);
    return q.rev === rev ? { ok: true, same: true, rev } : { ...r, rev };
  }

  /** goi: gợi ý ba bot, không ghi gì. hoi: gửi câu hỏi. lai: gửi lại ghế hỏng. chot: ghi quyết định. gui: đã giao cho bot nào. khoi: chỉ ghi lại, không giao. mo: bấm nhầm, chọn lại ý. bo: thôi họp. ket: hai tuần sau, đúng hay sai. */
  async function write(body = {}) {
    const no = error => ({ ok: false, error }), now = Date.now(), done = r => (r.ok ? read() : r), cau = typeof body.cau === 'string' ? body.cau.trim() : '';
    if (body.do === 'goi') {
      if (!cau || cau.length > MAX_ASK) return no(cau ? 'Câu hỏi dài quá' : 'Chưa có câu hỏi');
      const ask = await askOf(body.ask);
      if (body.ask && !ask) return no('Câu này không còn chờ sếp nữa');
      await collector.getState();
      const bots = collector.facts().bots.map(b => ({ ...b, rieng: isPrivate(b), hopChuyen: topicsOf(b) })), s = suggest(cau + (ask ? ' ' + ask.title : ''), bots, projects.read().projects, ask?.botId);
      return { ok: true, ...s, tin: question({ cau, ask }), tinNguoc: question({ cau, ask, nguoc: true }) };
    }
    if (body.do === 'hoi') {
      if (!ID.test(body.id ?? '')) return no('Thiếu mã cuộc họp');
      if (!cau || cau.length > MAX_ASK) return no('Chưa có câu hỏi');
      const ids = Array.isArray(body.bots) ? [...new Set(body.bots)] : [];
      const old = book.read().raw;
      if (old.hop?.id === body.id || old.so.some(d => d.id === body.id)) return read(); // bấm hai lần
      if (old.hop) return { ...await read(), ban: true };
      await collector.getState();
      if (ids.some(gone)) return no('Có bot vừa bị xoá khỏi Orca. Quay lại chọn người khác');
      if (ids.length !== SEATS || ids.some(id => !botOf(id)) || !ids.includes(body.nguoc)) return no(`Phải chọn đúng ${SEATS} bot, một bot nói ngược`);
      const ask = await askOf(body.ask);
      if (body.ask && !ask) return no('Câu này không còn chờ sếp nữa');
      const { projects: list } = projects.read(), named = namedIn(`${cau} ${ask?.title ?? ''}`, list), duAn = named.size === 1 ? [...named][0] : null;
      let mine = false;
      const r = book.change(raw => {
        if (raw.hop || raw.so.some(d => d.id === body.id)) return false; // máy kia vừa mở họp trước
        mine = true;
        raw.hop = { id: body.id, cau, luc: now, ask, duAn, botLo: ask?.botId ?? collector.facts().bots.find(b => b.slug === list.find(p => p.id === duAn)?.bot)?.id ?? null,
          ghe: ids.map((botId, i) => ({ botId, ten: botOf(botId).name, nguoc: botId === body.nguoc, ma: `hop.${body.id}.${i}`, chatId: null, luc: now, tt: 'gui', loi: null })) };
      });
      if (!r.ok) return r;
      if (mine) fire(r.raw.hop); // không bắt trang chờ: ghế hiện "Đang gửi"
      return mine || r.raw.hop?.id === body.id ? read() : { ...await read(), ban: true };
    }
    if (body.do === 'ket') {
      if (!['dung', 'sai', 'chua'].includes(body.y)) return no('Không rõ sếp chọn gì');
      let hit = false;
      const r = book.change(raw => { const d = raw.so.find(d => d.id === body.id); if (!d) return false; hit = true; if (d.ket || d.hen > now) return false; if (body.y === 'chua') d.hen = now + AGAIN; else Object.assign(d, { ket: body.y, ketLuc: now }); });
      return !r.ok || hit ? done(r) : no('Quyết định này không còn trong sổ');
    }
    if (body.do === 'gui') {
      if (!botOf(body.botId)) return no('Không có bot này');
      return done(book.change(raw => { const d = raw.so.find(d => d.id === body.id); if (!d || d.gui) return false; d.gui = { botId: body.botId, luc: now }; if (raw.giao?.id === d.id) raw.giao = null; }));
    }
    if (body.do === 'khoi') return done(book.change(raw => { if (raw.giao?.id !== body.id) return false; raw.giao = null; }));
    if (body.do === 'mo') return done(book.change(raw => { if (raw.hop || !raw.giao?.hop || raw.giao.id !== body.id) return false; raw.hop = raw.giao.hop; raw.giao = null; raw.so = raw.so.filter(d => d.id !== body.id); })); // bấm nhầm ý: về lại ba ý
    const hop = book.read().raw.hop;
    if (!hop || hop.id !== body.id) return ['chot', 'bo'].includes(body.do) && book.read().raw.so.some(d => d.id === body.id) ? { ...await read(), xong: true } : no('Cuộc họp này đã xong ở máy khác');
    if (body.do === 'lai') {
      const seat = hop.ghe.find(s => s.botId === body.botId);
      if (seat?.tt !== 'loi' || seat.daGui || gone(seat.botId)) return read();
      const r = book.change(raw => { const s = raw.hop?.id === hop.id && raw.hop.ghe.find(s => s.ma === seat.ma); if (s?.tt !== 'loi') return false; Object.assign(s, { tt: 'gui', loi: null }); });
      if (r.ok && r.raw.hop) fire(r.raw.hop);
      return done(r);
    }
    if (body.do === 'bo') return done(book.change(raw => { if (raw.hop?.id !== hop.id) return false; raw.nghe = [...(raw.nghe ?? []), ...raw.hop.ghe.filter(s => s.chatId).map(s => ({ c: s.chatId, t: now }))].slice(-60); raw.hop = null; }));
    if (body.do === 'chot') {
      const v = await view(hop), pick = v.ghe.filter(g => g.kieu === 'y' && (body.theo ?? []).includes(g.botId)), own = typeof body.noi === 'string' ? body.noi.trim() : '';
      const raws = v.ghe.filter(g => g.kieu === 'tho' && (body.theo ?? []).includes(g.botId));
      if (!own && !pick.length && !raws.length) return no('Chưa chọn ý nào');
      const name = id => botOf(id)?.name ?? hop.ghe.find(s => s.botId === id)?.ten ?? '', quyet = own || pick[0]?.chon || `Theo ý ${name(raws[0].botId)}: ${raws[0].dong[0] ?? ''}`;
      let same = false;
      const r = book.change(raw => {
        if (raw.hop?.id !== hop.id) { same = true; return false; } // máy kia chốt trước: giữ quyết định đầu
        raw.so.push({ id: hop.id, luc: now, cau: mask(hop.cau, 400), quyet: mask(quyet, 400), theo: own ? [] : [...pick, ...raws].map(g => g.botId), duAn: hop.duAn && hop.duAn !== NONE ? hop.duAn : null,
          y: v.ghe.map(g => ({ botId: g.botId, ten: name(g.botId), nguoc: g.nguoc, ...(g.kieu === 'y' ? { chon: mask(g.chon, 200), vi: mask(g.vi, 300), doi: mask(g.doi, 300) } : { thieu: g.kieu }) })), gui: null, hen: now + AGAIN, ket: null });
        raw.so = raw.so.slice(-KEEP);
        raw.nghe = [...(raw.nghe ?? []), ...raw.hop.ghe.filter(s => s.chatId).map(s => ({ c: s.chatId, t: now }))].slice(-60);
        raw.giao = { hop: raw.hop, id: hop.id, luc: now, quyet, cau: hop.cau, ask: hop.ask, botLo: [hop.botLo, ...pick.map(g => g.botId)].find(id => id && !gone(id)) ?? null }; // sếp chưa chọn giao cho ai: mở lại vẫn còn
        raw.hop = null;
      });
      if (!r.ok) return r;
      if (same) return { ...await read(), xong: true, truoc: true };
      return { ...await read(), xong: true };
    }
    return no('Không có lệnh này');
  }
  const fire = hop => { asking.send(hop.ghe, s => question({ cau: hop.cau, nguoc: s.nguoc, ask: hop.ask }), save(hop.id)).catch(e => console.error('Họp quyết:', e.message)); };
  /** Chat mở ra để hỏi ý thì không báo "đã trả lời": ý đã nằm trên thẻ. Sếp nhắn tiếp trong đó sau khi chốt thì báo như thường. */
  function quiet() { const { raw } = book.read(); return [...(raw.hop?.ghe ?? []).filter(s => s.chatId).map(s => ({ c: s.chatId, t: Infinity })), ...(raw.nghe ?? [])]; }
  return { read, write, quiet };
}
