// API dự án (Phòng sản phẩm) và họp sáng: ghép việc trong Orca, hàng mới ở kho mã, số kết quả. Không gọi AI. Số kết quả không vào log, không vào tin gửi bot.
import crypto from 'node:crypto';
import { createProjectBook } from './project-book.mjs';
import { NONE, collectThings, healthOf, meetingOf, unclear } from './projects.mjs';
import { createRepoNews } from './repo-news.mjs';

const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const text = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export function createProjectApi({ collector, dir, listed, focus = () => null, newsOf = createRepoNews(), clock = Date.now }) {
  const book = createProjectBook({ dir, listed });

  async function build() {
    const state = await collector.getState(), now = clock();
    if (!state.ok) return { ok: false, error: state.error };
    const { projects, given, today, error } = book.read(), nums = book.numbers(), { bots, book: kids } = collector.facts();
    const news = await Promise.all(projects.map(p => newsOf(p).catch(() => ({ ok: false, prs: [], commits: [], last: null }))));
    const things = collectThings(bots, kids, projects, given, now), list = projects.map((p, i) => healthOf(p, { things, news: news[i], src: nums.map[p.id], bots, now })), first = focus();
    for (const p of list) if (p.id === first) p.don = true;
    // việc số một: chỉ của hôm nay; tự xong khi bản sửa đã gộp hoặc việc trong Orca đã đóng
    let one = today?.ngay === dayOf(now) && today.viec ? { ...today.viec } : null;
    if (one && !one.xongLuc) {
      const pr = one.xong?.pr && news.flatMap(n => n?.prs ?? []).find(r => `${r.repo}#${r.number}` === one.xong.pr), t = one.xong?.viec && things.find(t => t.key === one.xong.viec);
      if (pr?.mergedAt || t?.status === 'done') one.xongLuc = pr?.mergedAt ?? t.updatedAt;
    }
    const away = bots.filter(b => !b.items).map(b => b.name);
    return {
      ok: true, duAn: list, hop: meetingOf(list, now), homNay: one, daHop: today?.ngay === dayOf(now) && !!(today.boQua || today.viec),
      chuaRo: unclear(things, now).slice(0, 40).map(t => ({ key: t.key, title: t.title, bot: bots.find(b => b.id === t.botId)?.name ?? '', botId: t.botId, chatId: t.chatId, xong: t.status === 'done' })),
      loi: [error, nums.error, away.length ? `Chưa đọc được việc của ${away.length} bot` : null].filter(Boolean),
    };
  }
  let flight = null;
  async function read(q = {}) {
    const r = await (flight ??= build().finally(() => { flight = null; }));
    if (!r.ok) return r;
    const rev = crypto.createHash('sha1').update(JSON.stringify(r)).digest('base64url').slice(0, 16);
    return q.rev === rev ? { ok: true, same: true, rev } : { ...r, rev, at: clock() };
  }

  /** gan: gán việc vào dự án. lo: chọn bot phụ trách, hoặc bot null + chuaCanBot. viec: ghi việc số một. xong / bo / boqua. */
  async function write(body) {
    const no = error => ({ ok: false, error }), { projects } = book.read(), known = id => projects.some(p => p.id === id), today = raw => (raw.homNay?.ngay === dayOf(clock()) ? raw.homNay : raw.homNay = { ngay: dayOf(clock()) });
    const done = async r => { if (!r.ok) return r; flight = null; return read(); }; // đọc lại từ đầu, không dùng lượt đọc bắt đầu trước khi ghi
    if (body.do === 'gan') {
      if (typeof body.key !== 'string' || !/^(viec:[\w-]{1,60}:\d{1,9}|con:[\w-]{1,80})$/.test(body.key)) return no('Không rõ việc nào');
      if (body.duAn !== null && body.duAn !== NONE && !known(body.duAn)) return no('Không có dự án này');
      return done(book.change(raw => { raw.gan ??= {}; delete raw.gan[body.key]; if (body.duAn) raw.gan[body.key] = body.duAn; }));
    }
    if (body.do === 'lo') {
      const bot = collector.facts().bots.find(b => b.slug === body.bot);
      if (!known(body.duAn) || (body.bot !== null && !bot)) return no('Không có dự án hoặc bot này');
      return done(book.change(raw => {
        let p = raw.duAn.find(p => p.id === body.duAn); if (!p) raw.duAn.push(p = { id: body.duAn }); // dự án khai trong van-phong.json
        p.bot = bot?.slug ?? null;
        if (bot) delete p.chuaCanBot; else if (body.chuaCanBot === true) p.chuaCanBot = true;
      }));
    }
    if (body.do === 'viec') {
      const v = body.viec ?? {}, ten = text(v.ten, 160), bot = collector.facts().bots.find(b => b.id === v.botId);
      if (!ten || !bot) return no('Thiếu tên việc hoặc bot');
      const xong = typeof v.xong?.pr === 'string' ? { pr: v.xong.pr.slice(0, 120) } : typeof v.xong?.viec === 'string' ? { viec: v.xong.viec.slice(0, 120) } : null;
      return done(book.change(raw => { today(raw).viec = { ten, duAn: known(v.duAn) ? v.duAn : null, botId: bot.id, chatId: text(v.chatId, 80), luc: clock(), xong, xongLuc: null }; }));
    }
    if (body.do === 'xong') return done(book.change(raw => { const v = today(raw).viec; if (v) v.xongLuc = clock(); }));
    if (body.do === 'bo') return done(book.change(raw => { today(raw).viec = null; }));
    if (body.do === 'boqua') return done(book.change(raw => { today(raw).boQua = true; }));
    return no('Không có lệnh này');
  }
  return { read, write };
}
