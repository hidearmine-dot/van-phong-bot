// Mở chat mới với dự án. hoi: chat ở thư mục chính, lời gửi kèm câu dặn chỉ đọc. lam: bản làm việc riêng.
// Mỗi mã yêu cầu chỉ được mở đúng một lần: đã đưa lệnh cho Orca mà không rõ kết quả thì chỉ gửi lại bằng mã Orca đưa,
// hoặc dò trong danh sách của Orca, không bao giờ mở lại từ đầu. Sổ du-an-chat.json không có chữ của sếp.
import crypto from 'node:crypto';
import path from 'node:path';
import { orca } from './orca.mjs';
import { createSafeBook } from './safe-book.mjs';
import { ROOM, draftName } from './project-rooms.mjs';

export const SAY = {
  hoi: 'Lưu ý cho lượt này và cả chat này: chỉ đọc và trả lời. Đừng sửa, tạo hay xoá tệp, và đừng chạy lệnh nào làm thay đổi mã, dữ liệu hay trang web. Muốn thay đổi gì thì nói ra để tôi quyết.',
  lam: 'Lưu ý: chỉ làm trong bản nháp riêng này. Khi tôi chưa duyệt thì không gộp vào bản chính, không đưa lên web, không xoá dữ liệu.',
};
const KEEP = 24 * 3600e3, SHOW = 2 * 60e3, MAX = 7000, LIVE = 6, TWIN = 15000;
const TIME = { hoi: 120e3, lam: 11 * 60e3 }; // Orca tự đợi tạo bản nháp tới 10 phút
const UNKNOWN = /^(agent_session_operation_(unknown|expired)|runtime_timeout|timeout|cli_failed|invalid_runtime_response)$/;
const FIELDS = ['do', 'duAn', 'kieu', 'text', 'files', 'requestId', 'id'];
const sha = s => crypto.createHash('sha256').update(s).digest('base64url').slice(0, 22);
const start = s => String(s).replace(/\s+/g, ' ').trim().slice(0, 80);

export function createProjectNew({ rooms, collector, media, dir, dryRun = false, pause = 2500 }) {
  const file = createSafeBook({ file: path.join(dir, 'du-an-chat.json'), name: 'Sổ chat dự án', blank: () => ({ moi: [] }), good: r => Array.isArray(r.moi) });
  // { id, duAn, kieu, h, dau (băm đầu câu, để dò), at, state: gui|xong|loi|chua, op, ten, chatId, kin, known, error, hidden, endedAt }
  let list = file.read().raw.moi.filter(e => e?.id && Date.now() - e.at < KEEP).map(e => (e.state === 'gui' ? { ...e, state: 'chua' } : e)); // tắt giữa chừng: chưa rõ
  const words = new Map(), flights = new Map(); // chữ của sếp chỉ nằm trong bộ nhớ
  let stopped = false, agent = null;
  const save = () => { const r = file.change(b => { b.moi = list; }); if (!r.ok) console.error('Chưa ghi được sổ chat dự án:', r.error); return r.ok; };
  const no = error => ({ ok: false, error });
  const set = (e, v) => { Object.assign(e, v); if (e.state !== 'gui') e.endedAt ??= Date.now(); save(); };

  const view = e => ({ id: e.id, kieu: e.kieu, at: e.at, state: e.state, chatId: e.chatId ?? null, error: e.error ?? null, lai: e.state === 'chua' && !!e.op, viec: words.get(e.id)?.text.split('\n')[0].slice(0, 120) ?? null, ...(e.hidden ? { hidden: true } : {}) });
  const of = duAn => { const now = Date.now(); return list.filter(e => e.duAn === duAn && now - e.at < KEEP && !(e.state === 'xong' && now - e.endedAt > SHOW)).map(view); };

  /** Trợ lý mặc định trong cài đặt của sếp. Không đưa model, nên Orca dùng model sếp đã chọn. */
  async function defaultAgent() {
    if (agent && Date.now() - agent.at < 5 * 60e3) return agent.id;
    const r = await orca(['agent', 'installed', '--json']), id = r.ok ? (r.result.agents ?? []).find(a => a.default)?.id : null;
    if (id && /^[\w.-]{1,40}$/.test(id)) { agent = { id, at: Date.now() }; return id; }
    return null;
  }

  const UNSURE = { hoi: 'Chưa rõ Orca đã mở chat này chưa. Xem mục Workspaces trong Orca, ở đúng dự án này, trước khi gửi lại.', lam: 'Chưa rõ Orca đã tạo bản nháp chưa. Xem mục Workspaces trong Orca, ở đúng dự án này, trước khi gửi lại.' };
  /** Lấy kết cục từ một lần gọi Orca. */
  function read(e, r, replay) {
    if (r.ok) {
      const o = (e.kieu === 'lam' ? r.result.launch : r.result)?.outcome ?? {}, id = typeof o.sessionId === 'string' ? o.sessionId.replace(/^orca_session_id:/i, '').toLowerCase() : null;
      return o.kind === 'structured' && id ? { state: 'xong', chatId: id, error: null } : { state: 'xong', chatId: null, hidden: true, error: null };
    }
    const { code } = r.error, op = r.raw.match(/--retry-launch[ =]([\w.:-]{8,120})/)?.[1] ?? r.json?.error?.data?.operationId ?? e.op ?? null;
    const none = r.error.effectsApplied === false || /Nothing was sent\.$/.test(r.error.message);
    // Lần gửi lại mà không tới được Orca thì chưa nói gì về lần đầu
    if (UNKNOWN.test(code) && !(none && !replay) || replay && /^(runtime_|incompatible)/.test(code)) return { state: 'chua', op, error: UNSURE[e.kieu] };
    console.error('Orca chưa mở chat dự án:', code);
    return { state: 'loi', op: null, error: code === 'runtime_unavailable' || code === 'cli_missing' ? 'Orca đang không chạy nên chưa mở được. Chưa có gì được tạo.' : 'Orca không mở được. Chưa có chat hay bản nháp nào được tạo, gửi lại được.' };
  }

  async function run(e, message) {
    const room = rooms.roomOf(ROOM + e.duAn), id = e.agent ?? await defaultAgent();
    if (!room || !id) { set(e, { state: 'loi', error: room ? 'Chưa đọc được trợ lý mặc định trong Orca. Chưa gửi gì.' : 'Dự án này không còn thư mục trong Orca' }); return; }
    if (!e.agent) { e.agent = id; save(); }
    const main = room.main.replaceAll('\\', '/');
    const args = e.kieu === 'hoi' ? ['agent', 'launch', `--agent=${id}`, `--worktree=path:${main}`, '--surface=chat', `--prompt=${message}`, '--json']
      : ['worktree', 'create', `--repo=id:${room.repoId}`, `--name=${e.ten}`, `--agent=${id}`, '--surface=chat', '--no-parent', `--prompt=${message}`, '--json'];
    for (let n = 0; ; n++) {
      const r = await orca(e.op ? [...args, `--retry-launch=${e.op}`] : args, { timeout: TIME[e.kieu], lane: 'make' });
      const got = read(e, r, !!e.op);
      if (got.state !== 'chua') { set(e, got); break; }
      e.op = got.op; save();
      if (got.op && n < 2 && !stopped) { await new Promise(ok => setTimeout(ok, pause)); continue; }
      set(e, got); break;
    }
    rooms.touch();
    if (e.state === 'chua') await rooms.load(); // biết đâu chat đã có trong danh sách
  }

  /** Dò yêu cầu chưa rõ trong danh sách vừa đọc: bản nháp theo tên riêng, chat theo đầu câu và chỉ nhận chat chưa từng có lúc gửi. */
  function settle() {
    for (const e of list.filter(e => e.state === 'chua')) {
      const room = rooms.roomOf(ROOM + e.duAn);
      if (!room) continue;
      const known = new Set(e.known), taken = new Set(list.map(x => x.chatId).filter(Boolean));
      const hit = e.kieu === 'lam' ? room.chats.find(c => path.basename(c.dir.replaceAll('\\', '/')).toLowerCase() === e.ten)
        : room.chats.find(c => !known.has(c.id) && !taken.has(c.id) && sha(start(c.prompt)) === e.dau);
      if (hit) set(e, { state: 'xong', chatId: hit.id, error: null, endedAt: Date.now() });
      else if (e.kieu === 'lam' && !e.thay && rooms.rows().some(w => w.repoId === room.repoId && path.basename(String(w.path).replaceAll('\\', '/')).toLowerCase() === e.ten)) set(e, { thay: true, error: 'Bản nháp đã có trong Orca nhưng chưa thấy chat trong đó. Mở Orca, mục Workspaces, ở đúng dự án này để xem.' });
    }
  }
  rooms.onLoad(settle);

  const share = (e, words = 7000) => Promise.race([flights.get(e.id) ?? null, new Promise(ok => setTimeout(ok, words))]).then(() => ({ ok: e.state !== 'loi', error: e.state === 'loi' ? e.error : null, moi: view(e) }));
  function go(e, message, files) {
    const f = run(e, message).catch(x => { console.error('Mở chat dự án:', x.message); set(e, { state: 'chua', error: UNSURE[e.kieu] }); })
      .finally(() => { flights.delete(e.id); if (e.state === 'loi') media.mark(files, false); });
    flights.set(e.id, f);
    return share(e, e.kieu === 'hoi' ? 7000 : 400);
  }

  async function open({ duAn, kieu = 'hoi', text = '', files = [], requestId }) {
    if (stopped) return no('Game đang đổi bản nên chưa gửi. Mở lại game rồi gửi lại.');
    if (typeof requestId !== 'string' || !/^[\w.:-]{6,100}$/.test(requestId)) return no('Thiếu requestId');
    if (typeof duAn !== 'string' || !Object.hasOwn(SAY, kieu)) return no('Không rõ dự án hoặc kiểu chat');
    if (typeof text !== 'string' || !Array.isArray(files) || !text.trim() && !files.length) return no('Chưa có chữ');
    if (text.length > MAX || text.includes('\0')) return no(`Câu dài quá ${MAX} ký tự hoặc có ký tự lạ`);
    const h = sha(JSON.stringify([duAn, kieu, text.trim(), files])), at = Date.now();
    const body = (text.trim() || 'Xem tệp gửi kèm.') + '\n\n' + SAY[kieu];
    const same = () => list.find(e => e.id === requestId) ?? list.find(e => e.h === h && (['gui', 'chua'].includes(e.state) || e.state === 'xong' && at - e.at < TWIN)); // máy khác, hay bấm trùng
    const again = e => {
      if (e.h !== h) return no('requestId đã dùng cho câu khác');
      if (e.state === 'chua' && e.op && !flights.has(e.id)) { set(e, { state: 'gui', error: null, endedAt: null }); return go(e, message(), files); }
      return e.state === 'loi' ? null : share(e).then(r => ({ ...r, duplicate: true }));
    };
    const message = () => (files.length ? body + '\n\n' + media.describe(files) : body);
    let old = same(), hit = old && again(old);
    if (hit) return hit;
    const found = await collector.lookup(ROOM + duAn);       // danh sách do cầu nối tự lập
    if (found.error) return no(found.error);
    const bad = files.length ? media.problem(files, `new.${ROOM}${duAn}`) : null;
    if (bad) return no(bad);
    if (dryRun) return { ...no('DRY_RUN: chưa mở thật'), dryRun: true };
    old = same(); hit = old && again(old);                     // yêu cầu trùng có thể vừa vào trong lúc đợi
    if (hit) return hit;
    if (list.filter(e => e.state === 'gui').length >= LIVE) return no('Đang mở nhiều chat mới cùng lúc. Đợi một chút rồi gửi lại.');
    const e = { id: requestId, duAn, kieu, h, dau: sha(start(message())), at, state: 'gui', op: null, known: found.all.map(c => c.id), chatId: null, error: null,
      ...(kieu === 'lam' ? { ten: draftName(text, sha(requestId + at).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)) } : {}) };
    list = [...list.filter(x => x.id !== requestId && Date.now() - x.at < KEEP), e].slice(-200);
    words.set(requestId, { text: text.trim(), files });
    if (!save()) { list = list.filter(x => x !== e); return no('Máy tính không ghi được đĩa nên chưa gửi'); }  // không ghi được sổ thì không dám mở
    media.mark(files, true);
    return go(e, message(), files);
  }

  /** moi: mở chat mới. lai: hỏi lại Orca bằng mã Orca đưa. bo: sếp đã xem dòng báo. */
  async function write(body = {}) {
    if (!body || typeof body !== 'object' || Object.keys(body).some(k => !FIELDS.includes(k))) return no('Yêu cầu có phần lạ');
    if (body.do === 'moi') return open(body);
    const e = list.find(e => e.id === body.id && e.duAn === body.duAn);
    if (!e) return no('Không còn yêu cầu này');
    if (body.do === 'bo') { if (e.state !== 'gui') { list = list.filter(x => x !== e); words.delete(e.id); save(); } return { ok: true }; }
    if (body.do === 'lai') {
      const w = words.get(e.id);
      if (e.state === 'chua' && e.op && w) return open({ duAn: e.duAn, kieu: e.kieu, text: w.text, files: w.files, requestId: e.id });
      await rooms.load();
      return { ok: true, moi: view(e) };
    }
    return no('Không có lệnh này');
  }

  return { write, of, stop() { stopped = true; }, busy: () => list.some(e => e.state === 'gui' && e.kieu === 'hoi' && flights.has(e.id)) };
}
