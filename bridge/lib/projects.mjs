// Lớp dự án: việc nào thuộc dự án nào, dự án đang ra sao, ba dòng họp sáng. Toàn hàm thuần, không gọi AI, không đọc đĩa.
// Không chắc thì để "chưa rõ dự án" (null), không đoán.
const HOUR = 3600e3, DAY = 24 * HOUR;
export const LEAF = 7 * DAY, YELLOW = 14 * DAY, OLD_NUMBER = 10, SLOW_PR = 2 * DAY, STILL = 3 * DAY;
export const NOTICE = 'Đây chưa phải lời duyệt đưa lên web, chi tiền hay xoá dữ liệu.';
export const NONE = 'khong'; // sếp nói rõ: việc này không thuộc dự án nào

export const norm = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const plain = t => String(t ?? '').replace(/^\w+(\([^)]*\))?!?:\s*/, '').replace(/\s+/g, ' ').trim();
const cut = (s, n = 90) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const inner = t => /^(docs|test|tests|chore|ci|build|style|refactor)\b[(:!]/i.test(t); // việc nội bộ: không tới tay người dùng

/** Dự án được gọi tên trong câu. Cụm dài ăn trước và bị xoá khỏi câu: "Tin Bếp" không bao giờ còn sót chữ "Bếp". */
export function namedIn(title, projects, field = 'tuKhoa') {
  let text = ` ${norm(title)} `;
  const hits = new Set();
  const words = projects.flatMap(p => (p[field] ?? []).map(k => ({ id: p.id, start: k.startsWith('^'), k: norm(k.replace(/^\^/, '')) }))).filter(w => w.k);
  for (const w of words.sort((a, b) => b.k.length - a.k.length)) {
    const re = new RegExp(`${w.start ? '^' : ''} ${w.k}(?= )`, 'g'), rest = text.replace(re, ' ·');
    if (rest !== text) { hits.add(w.id); text = rest; }
  }
  return hits;
}

const under = (dir, root) => { const d = dir.replace(/\\/g, '/').toLowerCase().replace(/\/+$/, '') + '/', r = root.replace(/\\/g, '/').toLowerCase().replace(/\/+$/, '') + '/'; return d.startsWith(r); };
/** Dự án của một repo GitHub hoặc một thư mục làm việc. */
export const ofRepo = (repo, projects) => projects.find(p => (p.kho ?? []).some(k => k.toLowerCase() === String(repo).toLowerCase()))?.id ?? null;
export const ofDir = (dir, projects) => (dir ? projects.find(p => (p.thuMuc ?? []).some(r => under(dir, r)))?.id ?? null : null);

/** Tay sếp gán > repo của PR, thư mục, tên việc. Các dấu hiệu chỉ về hai dự án khác nhau thì coi là chưa rõ. */
export function projectOf(thing, projects, given = {}) {
  const hand = given[thing.key];
  if (hand === NONE || projects.some(p => p.id === hand)) return hand;
  const code = [...(thing.repos ?? []).map(r => ofRepo(r, projects)), ...(thing.dirs ?? []).map(d => ofDir(d, projects))].filter(Boolean);
  const found = new Set([...code, ...namedIn(thing.title, projects)]);
  // nhacToi: chữ quá chung ("Cửa hàng") không đủ để gán, nhưng đủ để thấy câu nói tới hơn một dự án
  if (!code.length) for (const id of namedIn(thing.title, projects, 'nhacToi')) if (found.size) found.add(id);
  return found.size === 1 ? [...found][0] : null;
}

/** Gom việc của các bot. bots: [{ id, items, done, work, state }] dữ liệu Orca; book: sổ việc con (mã việc -> thư mục). */
export function collectThings(bots, book, projects, given, now = Date.now()) {
  const out = [];
  for (const b of bots) {
    const claimed = new Map(), items = [...(b.items ?? []), ...(b.done ?? [])];
    for (const i of items) {
      const links = i.links ?? [], dispatches = links.filter(l => l.kind === 'dispatch').flatMap(l => [l.ref, l.latest]).filter(Boolean);
      const t = {
        key: `viec:${b.id}:${i.number}`, kind: 'item', botId: b.id, number: i.number, title: i.title, status: i.status, updatedAt: i.updatedAt, chatId: i.chat?.id ?? null,
        since: i.status === 'needs_you' ? i.question?.asked?.at ?? i.updatedAt : i.updatedAt, wait: i.wait?.text ?? null,
        repos: links.map(l => /^([\w.-]+\/[\w.-]+)#\d+$/.exec(l.kind === 'pr' ? l.ref ?? '' : '')?.[1]).filter(Boolean),
        prs: links.filter(l => l.kind === 'pr').map(l => l.ref), dirs: dispatches.map(d => book.get(d)?.dir).filter(Boolean), busy: false,
      };
      t.project = projectOf(t, projects, given); out.push(t);
      for (const d of dispatches) claimed.set(d, t);
    }
    const list = b.work ?? [];
    for (const w of list) {
      const home = claimed.get(w.dispatchId), redone = list.some(o => o.title === w.title && o.startedAt > w.startedAt);
      if (home && w.state === 'working') home.busy = true;
      if (w.state !== 'working' && !(w.state === 'failed' && now - w.startedAt < DAY && !redone)) continue;
      const t = { key: `con:${w.dispatchId}`, kind: 'work', botId: b.id, title: w.title, status: w.state, updatedAt: w.startedAt, since: w.startedAt, chatId: book.get(w.dispatchId)?.parent ?? null,
        repos: [], prs: [], dirs: [book.get(w.dispatchId)?.dir].filter(Boolean), busy: w.state === 'working', of: home?.key ?? null };
      t.project = given[t.key] ? projectOf(t, projects, given) : home?.project ?? projectOf(t, projects, given);
      out.push(t);
    }
  }
  return out;
}

/** Việc cần sếp gán: còn mở hoặc vừa xong trong 7 ngày. Việc con đi theo việc mẹ nên không hỏi hai lần. */
export const unclear = (things, now = Date.now()) => things.filter(t => t.project == null && !(t.kind === 'work' && t.of) && (t.status !== 'done' || now - t.updatedAt < LEAF))
  .sort((a, b) => (a.status === 'done') - (b.status === 'done') || b.updatedAt - a.updatedAt);

const dayMs = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d ?? ''); return m ? new Date(+m[1], m[2] - 1, +m[3]).getTime() : null; };
const vnDay = d => { const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(d ?? ''); return m ? `${+m[2]}/${+m[1]}` : ''; };

/** Số kết quả của dự án. cao: 0..1, chỉ so với chính dự án đó các kỳ trước. */
export function numberOf(src, p, now = Date.now()) {
  const points = (Array.isArray(src?.diem) ? src.diem : []).filter(d => Number.isFinite(d?.giaTri)).sort((a, b) => String(a.den).localeCompare(String(b.den)));
  if (!points.length) return { co: false, cao: 0, huong: null };
  const last = points.at(-1), before = points.slice(0, -1).map(d => d.giaTri), avg = before.reduce((a, b) => a + b, 0) / (before.length || 1), prev = before.at(-1);
  const scale = Math.max(Math.abs(avg), Math.abs(last.giaTri)), k = !before.length ? .5 : !scale ? .3 : Math.max(0, Math.min(1, .5 + (last.giaTri - avg) / scale * .5));
  const at = dayMs(src.capNhat), days = at == null ? null : Math.floor((now - at) / DAY), span = (dayMs(last.den) - dayMs(last.tu)) / DAY;
  const extra = (Array.isArray(src.phu) ? src.phu : []).filter(x => x?.ten && Number.isFinite(x.giaTri)).slice(0, 4).map(x => ({ ten: x.ten, giaTri: x.giaTri }));
  // chuỗi: từ đầu vào tới kết quả, ví dụ mã mới -> đang theo dõi -> được chọn
  const chain = (p?.chuoi ?? []).map(c => ({ ten: c.goi, giaTri: c.so === '*' ? last.giaTri : extra.find(x => x.ten === c.so)?.giaTri })).filter(c => Number.isFinite(c.giaTri));
  return {
    co: true, chiSo: src.chiSo ?? 'Kết quả', donVi: src.donVi ?? '', giaTri: last.giaTri, tu: vnDay(last.tu), den: vnDay(last.den), cao: k,
    huong: prev == null ? null : last.giaTri > prev ? 'len' : last.giaTri < prev ? 'xuong' : 'ngang', motKy: !before.length ? (span >= 4 && span <= 8 ? 'một tuần' : 'một kỳ') : null,
    cu: days == null || days > OLD_NUMBER ? { ngay: vnDay(src.capNhat) || 'chưa rõ', so: days } : null, nguon: src.nguon ?? null, ghiChu: src.ghiChu ?? null, phu: extra, chuoi: chain.length > 1 ? chain : null,
  };
}

const span = ms => { const h = Math.max(1, Math.round(ms / HOUR)); return h < 24 ? `${h} giờ` : `${Math.floor(ms / DAY)} ngày`; };
const mentions = (title, n) => new RegExp(`\\bPR\\s*#?${n}\\b`, 'i').test(title);

/** Tình trạng một dự án. news: { ok, prs, commits, last } | null khi dự án không có kho mã. */
export function healthOf(p, { things, news, src, bots, now = Date.now() }) {
  const mine = things.filter(t => t.project === p.id), so = numberOf(src, p, now), who = slug => bots.find(b => b.slug === slug) ?? null, name = id => bots.find(b => b.id === id)?.name ?? null;
  const bot = who(p.bot), coder = who(p.botMa) ?? bot, ref = b => (b ? { id: b.id, slug: b.slug, name: b.name } : null);
  const chat = t => (t.chatId ? { kind: 'chat', botId: t.botId, chatId: t.chatId } : { kind: 'bot', botId: t.botId });

  // hàng tới tay người dùng: bản đã gộp, bản đưa lên web, bản ghi ở kho mã không có GitHub
  const ships = [], used = new Set(), deploys = mine.filter(t => t.kind === 'item' && t.status === 'done' && /^(deploy|đưa|đăng)\s/i.test(t.title.normalize('NFC')));
  for (const r of news?.prs ?? []) {
    if (!r.mergedAt || inner(r.title)) continue;
    const live = deploys.find(t => mentions(t.title, r.number)); if (live) used.add(live);
    ships.push({ id: `pr:${r.repo}#${r.number}`, text: cut(plain(r.title)), at: live ? Math.max(live.updatedAt, r.mergedAt) : r.mergedAt, live: !!live, target: live ? chat(live) : { kind: 'url', url: r.url } });
  }
  for (const c of news?.commits ?? []) if (!inner(c.title)) ships.push({ id: 'git:' + c.id, text: cut(plain(c.title)), at: c.at, live: false, target: { kind: 'project', project: p.id } });
  for (const t of deploys) if (!used.has(t)) ships.push({ id: t.key, text: cut(t.title), at: t.updatedAt, live: true, target: chat(t) });
  ships.sort((a, b) => b.at - a.at);
  const fresh = ships.filter(s => now - s.at < LEAF).length, readable = news ? news.ok : null, last = Math.max(ships[0]?.at ?? 0, news?.last ?? 0) || null;
  const leaf = { n: fresh, vang: !fresh && readable !== false && last != null && now - last > YELLOW, loi: readable === false, chua: readable !== false && last == null, last };

  // đang vướng: ai phải gỡ
  const stuck = [];
  for (const t of mine) {
    const age = now - t.since;
    if (t.kind === 'item' && t.status === 'needs_you') stuck.push({ id: t.key, kind: 'ask', text: cut(t.title), who: 'sếp', since: t.since, botId: t.botId, target: { ...chat(t), item: t.number }, item: t.number });
    else if (t.kind === 'work' && t.status === 'failed') stuck.push({ id: t.key, kind: 'err', text: cut(t.title), who: name(t.botId), since: t.since, botId: t.botId, target: chat(t) });
    else if (t.kind === 'item' && t.status === 'in_progress' && !t.busy && age > STILL) stuck.push({ id: t.key, kind: 'still', text: cut(t.title), who: name(t.botId), since: t.since, botId: t.botId, target: chat(t) });
  }
  const open = mine.filter(t => t.status !== 'done');
  for (const r of news?.prs ?? []) {
    if (r.state !== 'OPEN' || r.draft || inner(r.title) || now - r.createdAt < SLOW_PR) continue;
    const hold = open.find(t => (mentions(t.title, r.number) && (t.repos.includes(r.repo) || t.dirs.length || t.kind === 'item')) || t.prs.includes(`${r.repo}#${r.number}`));
    stuck.push({ id: `pr:${r.repo}#${r.number}`, kind: 'pr', number: r.number, repo: r.repo, url: r.url, text: cut(plain(r.title)), who: hold ? name(hold.botId) : null, since: r.createdAt, botId: hold?.botId ?? coder?.id ?? null, target: { kind: 'url', url: r.url } });
  }
  const RANK = { err: 0, ask: 1, pr: 2, still: 3 };
  stuck.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.since - b.since);

  const doing = open.filter(t => t.busy && !(t.kind === 'item' && open.some(o => o.of === t.key))), planned = open.filter(t => t.kind === 'item' && (t.status === 'planned' || t.status === 'in_progress') && !t.busy);
  let step;
  // sếp đã nói chưa cần bot (chuaCanBot): thôi nhắc, xét tiếp như mọi dự án, chỉ là không có bot
  if (!bot && !p.chuaCanBot) step = { id: 'lo:' + p.id, kind: 'lo', text: 'Chọn một bot lo dự án này' };
  else if (so.co && so.giaTri === 0 && p.khiSo0) step = { id: 'so0:' + p.id, kind: 'so0', text: p.khiSo0.ten, tin: p.khiSo0.tin, botId: bot?.id ?? null };
  else if (doing.length) step = { id: doing[0].key, kind: 'doing', text: 'Đang làm: ' + cut(doing[0].title), botId: doing[0].botId, target: chat(doing[0]) };
  else if (stuck.length) step = { id: stuck[0].id, kind: 'stuck', text: 'Gỡ chỗ vướng ở trên', botId: stuck[0].botId };
  else if (planned.length) step = { id: planned[0].key, kind: 'lam', text: 'Làm tiếp: ' + cut(planned[0].title), title: planned[0].title, botId: planned[0].botId, chatId: planned[0].chatId, since: planned[0].since, target: chat(planned[0]) };
  else step = { id: 'giao:' + p.id, kind: 'giao', text: 'Chưa có việc nào đang chạy. Giao một việc' };
  return { id: p.id, ten: p.ten, quay: typeof p.quay === 'string' ? p.quay : null, trongTam: !!p.trongTam, thuTu: p.thuTu ?? 99, bot: ref(bot), chuaCanBot: !bot && !!p.chuaCanBot, coder: ref(coder), so, la: leaf, hang: ships.slice(0, 12), vuong: stuck.slice(0, 8), soVuong: stuck.length, buoc: step,
    dangLam: doing.slice(0, 6).map(t => ({ text: cut(t.title), bot: name(t.botId), target: chat(t) })) };
}

export const stuckText = (s, now) => s.kind === 'pr' ? `bản sửa "${cut(s.text, 60)}" nằm chờ ${span(now - s.since)}, ${s.who ? s.who + ' đang giữ' : 'chưa ai nhận'}.`
  : s.kind === 'ask' ? `"${cut(s.text, 70)}" chờ sếp trả lời ${span(now - s.since)}.` : s.kind === 'err' ? `"${cut(s.text, 70)}" bị lỗi, ${s.who ?? 'bot'} phải làm lại.` : `"${cut(s.text, 70)}" đứng yên ${span(now - s.since)}, ${s.who ?? 'chưa ai'} đang giữ.`;

/** Việc giao được từ một chỗ vướng hoặc một bước tiếp. mode 'mo': sếp phải tự trả lời, không gửi thay. Tin không bao giờ kèm số kết quả. */
export function taskOf(p, x, now = Date.now()) {
  const base = { id: x.id, duAn: p.id, botId: x.botId ?? p.bot?.id ?? null, chatId: null, mode: 'gui' }, say = body => `Việc số một hôm nay của dự án ${p.ten}.\n${body}\n${NOTICE}`;
  if (x.kind === 'pr') return { ...base, ten: `Gỡ bản sửa PR ${x.number} của ${p.ten}`, xong: { pr: x.id.slice(3) }, tin: say(`Bản sửa PR ${x.number} "${x.text}" (${x.url}) đã chờ ${span(now - x.since)}${x.who ? '' : ', chưa ai nhận'}. Hãy xem lại, chạy kiểm tra, rồi báo sếp một câu: gộp được chưa, còn thiếu gì.`) };
  if (x.kind === 'ask') return { ...base, mode: 'mo', ten: `Trả lời: ${x.text}`, target: x.target, xong: { viec: x.id }, tin: null };
  if (x.kind === 'err') return { ...base, ten: `Sửa lỗi: ${x.text}`, tin: say(`Việc con "${x.text}" vừa bị lỗi. Hãy xem lỗi ở đâu, làm lại cho xong, rồi báo sếp một câu.`) };
  if (x.kind === 'still') return { ...base, ten: `Làm tiếp: ${x.text}`, chatId: x.target.chatId ?? null, xong: { viec: x.id }, tin: say(`Việc "${x.text}" đã đứng yên ${span(now - x.since)}. Hãy báo sếp một câu đang vướng gì, rồi làm tiếp.`) };
  if (x.kind === 'lam') return { ...base, ten: `Làm tiếp: ${cut(x.title, 70)}`, chatId: x.chatId ?? null, xong: { viec: x.id }, tin: say(`Hãy làm tiếp việc "${x.title}", xong báo sếp một câu.`) };
  if (x.kind === 'so0') return { ...base, ten: `${p.ten}: ${x.text}`, tin: say(x.tin) };
  if (x.kind === 'lo') return { ...base, botId: null, nhanLo: true, ten: `Giao một bot lo ${p.ten}`, tin: say('Từ nay sếp giao bạn lo dự án này. Hôm nay hãy xem tình hình rồi nêu 3 việc đáng làm nhất, mỗi việc một câu vì sao, và đợi sếp chọn. Chưa đủ dữ liệu hay quyền thì nói rõ đang thiếu gì.') };
  return null;
}

/** Ba dòng họp sáng và tối đa 3 lựa chọn. Mỗi dòng: dự án trọng tâm trước, rồi việc gấp, rồi chờ lâu. */
export function meetingOf(list, now = Date.now()) {
  const d = new Date(now), from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 18).getTime(), lead = p => (p.don ? 0 : p.trongTam ? 1 : 2); // don: dự án sếp chọn dồn sức hôm thứ sáu
  const night = list.flatMap(p => p.hang.filter(s => s.at >= from).map(s => ({ p, s }))).sort((a, b) => lead(a.p) - lead(b.p) || b.s.live - a.s.live || b.s.at - a.s.at);
  const blind = list.filter(p => p.la.loi).map(p => p.ten);
  const lines = [night.length ? { id: 'dem', duAn: night[0].p.id, text: `${night[0].p.ten}: ${night[0].s.text}${night[0].s.live ? ', đã lên web' : night[0].s.id.startsWith('pr:') ? ', đã gộp mã' : ''}.${night.length > 1 ? ` Và ${night.length - 1} thứ khác.` : ''}`, target: night[0].s.target }
    : { id: 'dem', duAn: null, text: blind.length ? `Chưa đọc được kho mã của ${blind.join(', ')}.` : 'Không có gì mới từ 18 giờ hôm qua.', target: null }];

  const URGENT = { err: 0, ask: 1, pr: 2, still: 3 };
  const stuck = list.flatMap(p => p.vuong.map(s => ({ p, s }))).sort((a, b) => lead(a.p) - lead(b.p) || URGENT[a.s.kind] - URGENT[b.s.kind] || a.s.since - b.s.since), top = stuck[0];
  lines.push(top ? { id: 'vuong', duAn: top.p.id, text: `${top.p.ten}: ${stuckText(top.s, now)}`, target: top.s.target } : { id: 'vuong', duAn: null, text: 'Không có gì đang vướng.', target: null });

  // Đáng làm: khác việc đang vướng ở trên, ưu tiên dự án trọng tâm còn lại
  const WEIGHT = { ask: 0, lo: 1, so0: 1, err: 2, pr: 2, still: 3, lam: 4 };
  const pool = list.flatMap(p => [...(['lo', 'so0', 'lam'].includes(p.buoc.kind) ? [{ p, s: p.buoc }] : []), ...p.vuong.map(s => ({ p, s }))]).filter(x => x.s.id !== top?.s.id)
    .sort((a, b) => lead(a.p) - lead(b.p) || (a.p === top?.p) - (b.p === top?.p) || WEIGHT[a.s.kind] - WEIGHT[b.s.kind] || a.p.thuTu - b.p.thuTu || (a.s.since ?? now) - (b.s.since ?? now));
  const next = pool[0];
  lines.push(next ? { id: 'dang', duAn: next.p.id, text: `${next.p.ten}: ${next.s.kind === 'lo' ? 'chưa có ai lo, chọn một bot để bắt đầu.' : next.s.kind === 'so0' ? next.s.text[0].toLowerCase() + next.s.text.slice(1) + '.' : next.s.kind === 'lam' ? next.s.text[0].toLowerCase() + next.s.text.slice(1) + '.' : stuckText(next.s, now)}`, target: next.s.target ?? { kind: 'project', project: next.p.id } }
    : { id: 'dang', duAn: null, text: 'Chưa thấy việc nào nổi lên. Sếp nói một câu là giao được.', target: null });

  const picks = [];
  for (const x of [top, ...pool]) { if (!x || picks.length >= 3) continue; const t = taskOf(x.p, x.s, now); if (t && !picks.some(k => k.id === t.id)) picks.push(t); }
  return { lines, picks };
}
