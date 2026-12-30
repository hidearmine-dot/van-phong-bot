// API "Nhận hàng", "Sổ gu" và "Nhân viên đang cần gì". Chỉ ghép dữ liệu có sẵn, không gọi AI, không tự gửi tin nào:
// tin do trang gửi qua /api/send như mọi tin khác, xong mới báo về đây để ghi sổ.
import crypto from 'node:crypto';
import { NONE } from './projects.mjs';
import { boxOf, goodsOf } from './goods.mjs';
import { HUSH, KINDS, needsOf, redosOf } from './needs.mjs';
import { createProjectBook } from './project-book.mjs';
import { keyOf, promotions, scope, streak, withdraw } from './promotion.mjs';
import { createTasteBook } from './taste-book.mjs';

const SAY = { dung: 'Dùng được', roi: 'Rối mắt', sai: 'Sai ý' };

export function createReception({ collector, facts, held, dir, listed, isPrivate = () => false }) {
  const projects = createProjectBook({ dir, listed });
  const titles = () => new Map(projects.read().projects.map(p => [p.id, p.ten]));
  const secrets = () => Object.values(projects.numbers().map).flatMap(s => [...(s?.diem ?? []), ...(s?.phu ?? []), ...(s?.chuoi ?? [])].map(x => x?.giaTri));
  const gone = id => { const { bots } = collector.facts(); return bots.length > 0 && !bots.some(b => b.id === id); }; // danh sách trống là chưa đọc được
  const taste = createTasteBook({ dir, nameOf: id => titles().get(id) ?? id, secrets, gone });
  const botName = id => collector.facts().bots.find(b => b.id === id)?.name ?? null, projectName = id => titles().get(id) ?? null;
  const raises = book => { const r = promotions(book, { nameOf: botName, projectOf: projectName }); return { ...r, co: r.co.map(t => ({ ...t, mat: gone(t.botId) })) }; };
  let open = [];         // khoá các món đang chờ, theo lần ghép gần nhất
  let known = new Map(); // key -> món, để lúc ghi sổ không phải tin chữ của trang

  async function build() {
    const state = await collector.getState();
    if (!state.ok) return { ok: false, error: state.error };
    facts.run();
    taste.refresh(); // bot vừa bị xoá thì quyền của nó rời khỏi so-gu.md, để bot trùng tên sau này không làm theo
    const book = taste.read(), { projects: list, given } = projects.read(), { bots } = collector.facts(), names = titles(), now = Date.now();
    const running = new Set(state.bots.flatMap(b => b.chats.filter(c => c.running).map(c => c.id))), asking = new Set(state.bots.flatMap(b => b.asks.map(a => a.chatId)));
    const goods = goodsOf({ bots: bots.map(b => ({ ...b, chats: (b.chats ?? []).map(c => ({ ...c, running: running.has(c.id) })) })), facts: facts.chats, projects: list, given: Object.fromEntries(Object.entries(given)), held: held.snapshot().giu, asking, now });
    for (const g of goods) known.set(g.key, g);
    if (known.size > 500) known = new Map([...known].slice(-300));
    open = goods.filter(g => !book.hang[g.key]).map(g => g.key);
    const box = boxOf(goods, book.hang), title = id => bots.flatMap(b => b.chats ?? []).find(c => c.id === id)?.title ?? null;
    const view = g => ({ key: g.key, ma: 'hang.' + crypto.createHash('sha256').update(g.key).digest('hex').slice(0, 24), ten: g.ten, duAn: g.duAn && g.duAn !== NONE ? names.get(g.duAn) ?? null : null, loai: g.loai, botId: g.botId, chatId: g.chatId, at: g.at, hinh: g.hinh.slice(0, 8), dong: g.dong, gui: g.gui });
    const needs = needsOf({ bots, stuck: facts.stuck(), tired: facts.tired(), planned: facts.planned, gu: book.gu, hush: book.ke, eased: book.xong, off: book.tat, now }).map(n => ({
      ...n, ...(n.chatId ? { chat: title(n.chatId), con: bots.some(b => (b.chats ?? []).some(c => c.id === n.chatId)) } : {}),
      ...(n.loai === 'gai' ? { che: redosOf(book.gu, n.goc, book.xong[`gai|${n.goc}`]).slice(-5).map(g => ({ luc: g.luc, cau: g.cau })) } : {}),
      ...(n.loai === 'met' ? { viec: (bots.find(b => b.id === n.botId)?.items ?? []).filter(i => i.chat?.id === n.chatId).slice(0, 6).map(i => `#${i.number} ${i.title}`) } : {}),
    }));
    return { ok: true, mon: box.mon.map(view), con: box.con, sau: box.sau.slice(0, 10).map(view), daNhan: Object.keys(book.hang).filter(k => book.hang[k].y !== 'sau').slice(-60), nhu: needs, tat: book.tat.filter(k => KINDS.includes(k)),
      soGu: book.gu.length, duong: book.gu.some(g => !g.rieng) ? taste.page.replaceAll('\\', '/') : null, thang: raises(book), loi: book.error, dangDoc: facts.busy };
  }
  let flight = null;
  async function read(q = {}) {
    if (q.gu !== undefined) {
      const book = taste.read(), { gu, error } = book, names = titles();
      return { ok: true, loi: error, thang: raises(book), gu: gu.toReversed().slice(0, 300).map(g => ({ id: g.id, luc: g.luc, mon: g.mon, duAn: names.get(g.duAn) ?? null, loai: g.loai, duoc: g.duoc, cau: g.cau, rieng: !!g.rieng })) };
    }
    const r = await (flight ??= build().finally(() => { flight = null; }));
    if (!r.ok) return r;
    const rev = crypto.createHash('sha1').update(JSON.stringify(r)).digest('base64url').slice(0, 16);
    return q.rev === rev ? { ok: true, same: true, rev } : { ...r, rev };
  }

  /** nhan: nhận một món (y: dung | roi | sai | them | sau). cat: để sau cả phần còn lại. xoa: bỏ một dòng gu. tat: bật tắt một loại nhu cầu. ke: thôi báo 7 ngày. go: sếp đã gỡ. thang: cho tự quyết (y: duoc) hay chưa. rut: rút lại. */
  async function write(body = {}) {
    const no = error => ({ ok: false, error }), now = Date.now();
    const done = r => { flight = null; return r.ok ? read() : r; };
    if (body.do === 'nhan') {
      const good = known.get(body.key), y = body.y;
      if (!good) return no('Món này không còn trong thùng');
      if (y !== 'sau' && y !== 'them' && !Object.hasOwn(SAY, y)) return no('Không rõ sếp chọn gì');
      const cau = y === 'them' ? String(body.cau ?? '').trim() : SAY[y];
      if (y === 'them' && !cau) return no('Chưa có chữ');
      let rut = false;
      const r = await done(taste.change(raw => {
        const old = raw.hang[good.key];
        if (old && old.y !== 'sau') return; // bấm trùng, hoặc máy kia vừa nhận: giữ lần đầu
        raw.hang[good.key] = { y, luc: now };
        if (y !== 'sau') taste.note(raw, { good, rieng: isPrivate(collector.facts().bots.find(b => b.id === good.botId)), duoc: y === 'dung', cau, luc: now });
        if (y !== 'sau' && y !== 'dung') rut = withdraw(raw, good.botId, good.duAn, now);
      }));
      return rut ? { ...r, rut: { ten: botName(good.botId), noi: projectName(good.duAn) } } : r;
    }
    if (body.do === 'thang' || body.do === 'rut') {
      const { botId, duAn } = body, k = keyOf(botId, duAn), ten = botName(botId), noi = projectName(duAn);
      if (body.do === 'rut' && taste.read().thang[k]) return done(taste.change(raw => { withdraw(raw, botId, duAn, now, 'rut'); })); // bot hay dự án không còn thì vẫn rút được
      if (!ten || !noi) return no('Không có bot hoặc dự án này');
      const l = streak(taste.read(), botId, duAn);
      if (!l) return no('Chưa đủ 10 lần liền dùng được');
      return done(taste.change(raw => { if (raw.thang[k]?.tt === 'duoc') return; raw.thang[k] = body.y === 'duoc' ? { tt: 'duoc', luc: now, cau: scope(ten, noi, l) } : { tt: 'thoi', luc: now }; }));
    }
    if (body.do === 'cat') { const keys = open; return done(taste.change(raw => { for (const k of keys) raw.hang[k] ??= { y: 'sau', luc: now }; })); }
    if (body.do === 'xoa') { if (!taste.read().gu.some(g => g.id === body.id)) return no('Dòng này không còn trong sổ'); return done(taste.change(raw => { raw.gu = raw.gu.filter(g => g.id !== body.id); })); }
    if (body.do === 'tat') { if (!KINDS.includes(body.loai)) return no('Không có loại này'); return done(taste.change(raw => { raw.tat = raw.tat.filter(k => k !== body.loai); if (body.tat === true) raw.tat.push(body.loai); })); }
    if (body.do === 'ke' || body.do === 'go') {
      if (!KINDS.includes(body.loai) || !collector.facts().bots.some(b => b.id === body.botId)) return no('Không rõ nhu cầu nào');
      if (body.do === 'ke') return done(taste.change(raw => { raw.ke[`${body.botId}|${body.loai}`] = now + HUSH; }));
      const ref = body.loai === 'gai' ? body.goc : body.chatId;
      if (typeof ref !== 'string' || ref.length > 200) return no('Không rõ nhu cầu nào');
      return done(taste.change(raw => { raw.xong[`${body.loai}|${ref}`] = now; }));
    }
    return no('Không có lệnh này');
  }
  return { read, write, taste };
}
