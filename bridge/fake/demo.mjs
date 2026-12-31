// Bản xem thử: Orca giả với tiệm bánh bịa, dữ liệu trong thư mục tạm, xoá khi tắt. Không gọi Orca, GitHub hay Tailscale thật.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOK, BOTS, OFFICE } from './tiem-mau.mjs';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const here = name => fileURLToPath(new URL(name, import.meta.url));

const MOCKUP = '<!doctype html><meta charset="utf-8"><style>body{margin:0;font:18px sans-serif;background:#fff6e4;color:#4a2e1f}main{max-width:880px;margin:auto;padding:32px}h1{font-size:40px;margin:0 0 18px}.b{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.b div{background:#fff;border-radius:16px;padding:18px}.b i{display:block;height:120px;border-radius:12px;background:#f3c777;margin-bottom:12px}a{display:inline-block;margin-top:22px;padding:16px 28px;border-radius:14px;background:#d9632f;color:#fff}</style><main><h1>Tiệm bánh Nắng</h1><div class="b"><div><i></i>Bánh cốm</div><div><i></i>Bánh su kem</div><div><i></i>Hộp quà Tết</div></div><a>Đặt bánh</a></main>';

export function scenario(now = Date.now()) {
  const id = n => `demo-${String(n).padStart(2, '0')}`, dayOf = ms => { const d = new Date(now - ms); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
  const chat = (cid, title, ago, home, o = {}) => ({ id: cid, title, home: !!home, lastActivityAt: now - ago, lastAsked: '', lastSaid: 'Xong rồi sếp.', lastTurn: { state: 'settled', at: now - ago, outcome: 'success' }, ...o });
  const said = (me, ...bot) => ({ entries: [{ kind: 'message', role: 'user', text: me }, { kind: 'tool', name: 'Read', state: 'completed' }, { kind: 'tool', name: 'Edit', state: 'completed' }, ...bot.map(text => ({ kind: 'message', role: 'assistant', text }))], state: 'done' });
  const s = { bots: [], agents: [], work: [], workOf: {}, chatsOf: {}, itemsOf: {}, transcripts: {}, unique: true, launchMany: true, saysOf: {}, wait: { status: 'done', outcome: 'success' } };
  const talk = [
    ['Chia việc tuần này', 'Tuần này có **3 việc**:\n\n1. Bảng giá bánh Tết\n2. Trang đặt bánh trên điện thoại\n3. Chụp lại ảnh hộp quà'], ['Trang đặt bánh trên điện thoại', 'Nút **Đặt bánh** giờ nằm dưới cùng màn hình, bấm bằng ngón cái được.'],
    ['Kiểm trang đặt bánh', 'Đã thử 12 đơn, một đơn sai ngày giao. Đang tìm chỗ sai.'], ['Sao lưu ảnh sản phẩm', 'Đã sao lưu 214 ảnh. Ổ đĩa còn trống một nửa.'],
    ['Quán quanh đây bán gì', '| Quán | Món mới | Giá |\n|---|---|---|\n| Góc Phố | Bánh su kem trà | 28.000 |\n| Lá Sen | Bánh cốm dừa | 32.000 |'], ['Khách hay tìm gì', 'Tuần này khách tìm nhiều: *bánh ít ngọt*, *hộp quà Tết*, *bánh cho bé 1 tuổi*.'],
    ['Lịch đăng bài', 'Bài về bánh cốm hẹn 20 giờ tối nay.'], ['Tin sáng nay', 'Giá bơ giảm nhẹ. Hội chợ bánh mở cuối tuần.'], ['Sổ thu chi', 'Đã ghi xong hoá đơn bột và bơ của tuần này.'],
    ['Trả lời khách', 'Có 4 khách hỏi giao trong ngày, đã trả lời cả bốn.'], ['Việc hôm nay', 'Sếp có hẹn nhà in lúc 15 giờ.'], ['Dọn thư mục ảnh', 'Đã gom ảnh trùng, bớt được 3 GB.'],
  ];
  BOTS.forEach((b, i) => {
    s.bots.push({ id: `demo-bot-${i}`, name: b.name, agent: 'claude' });
    const [me, bot] = talk[i];
    s.chatsOf[b.name] = [chat(id(i), 'Home', (i + 1) * 23 * MIN, true), chat(id(i + 20), me, (i + 2) * 7 * HOUR)];
    s.itemsOf[b.name] = []; s.workOf[b.name] = []; s.transcripts[id(i)] = said(me, bot); s.transcripts[id(i + 20)] = said(me, 'Việc này xong rồi, sếp xem ở trên.');
  });
  const name = i => BOTS[i].name, item = (i, number, title, status, ago, more = {}) => s.itemsOf[name(i)].push({ number, title, status, updatedAt: now - ago, version: 1, chat: { id: id(i) }, links: [], ...more });
  const ask = (i, number, title, ago, gist, question, options) => item(i, number, title, 'needs_you', ago, { question: { asked: { at: now - ago }, gist, decisions: [{ question, replies: options.map((label, k) => ({ label, recommended: !k })) }] } });
  const run = (i, title, ago) => { s.agents.push({ orcaSessionId: id(i), kind: 'chat', state: 'working', workspace: name(i), updatedAt: now - ago }); s.transcripts[id(i)].state = 'working'; item(i, 40 + i, title, 'in_progress', ago); };
  ask(0, 11, 'Bảng giá bánh Tết', 6 * MIN, 'Có hai cách tính giá hộp quà.', 'Hộp quà Tết tính giá theo cách nào?', ['Một giá cho cả hộp', 'Cộng từng món', 'Để tôi xem lại']);
  ask(7, 12, 'Tin sáng nay', 21 * MIN, '', 'Gửi bản tin lúc 8 giờ sáng nhé?', ['Gửi lúc 8 giờ', 'Đổi giờ khác']);
  ask(9, 13, 'Khách hỏi đổi bánh', 5 * DAY, 'Khách đặt nhầm vị.', 'Cho khách đổi sang vị khác không?', ['Cho đổi', 'Không']);
  run(1, 'Bếp: trang đặt bánh trên điện thoại', 14 * MIN); run(5, 'Khách hay tìm gì trong tuần', 9 * MIN); run(8, 'Sổ thu chi tháng này', 18 * MIN); run(11, 'Dọn thư mục ảnh', 4 * MIN);
  item(6, 14, 'Bài về bánh cốm', 'waiting', 52 * MIN, { wait: { text: 'Đợi tới 20 giờ', at: now - 52 * MIN } });
  s.chatsOf[name(2)][0].lastTurn = { state: 'settled', at: now - 33 * MIN, outcome: 'failed' }; s.chatsOf[name(2)][0].lastActivityAt = now - 33 * MIN;
  item(4, 15, 'Đọc lại hợp đồng thuê quầy', 'in_progress', 2 * HOUR);
  // hàng chờ nhận ở quầy sảnh: một bản vẽ trong chat và hai việc vừa xong
  s.doneOf = {}; const done = (i, number, title, ago, closeNote) => { s.doneOf[name(i)] = [{ number, title, status: 'done', updatedAt: now - ago, closedAt: now - ago, chat: { id: id(i + 20) }, links: [], closeNote }]; };
  done(2, 21, 'Cửa hàng online: sửa nút đặt bánh', 50 * HOUR, 'Nút bấm một lần là nhận đơn.\nĐã thử 12 đơn.'); done(7, 22, 'Lọc tin trùng', 51 * HOUR, 'Bản tin không còn lặp tin.');
  s.transcripts[id(21)] = said('Vẽ thử trang đặt bánh', 'Bản vẽ đây ạ.\n\n::orca-visual{file="trang-dat-banh.html" title="Cửa hàng online: trang đặt bánh"}');
  const pr = (repo, number, title, made, merged) => ({ number, title, state: merged ? 'MERGED' : 'OPEN', isDraft: false, createdAt: new Date(now - made).toISOString(), mergedAt: merged ? new Date(now - merged).toISOString() : null, url: `https://github.com/${repo}/pull/${number}` });
  s.repo = { 'tiem-nang/bep-moi': { open: [pr('tiem-nang/bep-moi', 14, 'feat: thang điểm nếm thử', 5 * DAY)], merged: [pr('tiem-nang/bep-moi', 12, 'feat: xếp món theo điểm', 4 * DAY, 3 * DAY)] }, 'tiem-nang/tin-bep': { merged: [pr('tiem-nang/tin-bep', 30, 'feat: bộ lọc tin', 20 * HOUR, HOUR)] }, 'tiem-nang/lop-hoc': { merged: [pr('tiem-nang/lop-hoc', 8, 'feat: bài học nhồi bột', 3 * DAY, 2 * DAY)] } };
  const kyg = (den, giaTri) => ({ tu: dayOf(den + 7 * DAY), den: dayOf(den), giaTri });
  const numbers = { duAn: { 'cua-hang': { chiSo: 'Đơn mỗi tuần', donVi: 'đơn', capNhat: dayOf(DAY), nguon: 'số bịa để xem thử', diem: [kyg(15 * DAY, 31), kyg(8 * DAY, 36), kyg(DAY, 44)], phu: [] }, bep: { chiSo: 'Ý được chọn', donVi: 'ý', capNhat: dayOf(DAY), nguon: 'số bịa để xem thử', diem: [kyg(DAY, 0)], phu: [{ ten: 'Món mới trong 7 ngày', giaTri: 9 }, { ten: 'Món đang nếm thử', giaTri: 4 }] } } };
  // hàng "Đang đợi" đủ dài để thấy cột bảng việc cuộn được tới thẻ cuối
  [['Mẫu hộp quà mới', 'nhà in gửi mẫu'], ['Đặt bột cho tuần sau', 'bột mì về kho'], ['Bánh cưới ba tầng', 'khách chốt vị'], ['Sửa lò nướng số hai', 'thợ tới xem'], ['Ảnh chụp bánh mới', 'thợ ảnh gửi file'], ['Ruy băng buộc hộp', 'báo giá'], ['Khay mượn của quán bên', 'quán trả lại'], ['Mẻ men mới', 'men nở đủ'], ['Lịch giao cuối tuần', 'người giao nhận ca']].forEach(([title, text], k) => item([3, 10, 11][k % 3], 60 + k, title, 'waiting', (k + 1) * HOUR, { wait: { text, at: now - (k + 1) * HOUR } }));
  // việc con dưới một chat, để thử giao thêm, cất và mở lại
  s.workers = {};
  const kid = (i, key, mom, title, state, ago, dir) => {
    const dispatchId = 'ctx_demo_' + key, me = 'demo-con-' + key;
    s.workOf[name(i)].push({ dispatchId, title, agent: 'claude', state, startedAt: now - ago, source: { title: '?' } });
    s.workers[dispatchId] = { chat: me, dir, completedAt: state === 'working' ? null : new Date(now - ago / 2).toISOString(), messages: [{ role: 'user', from: { orchestration: { dispatchId }, senders: [{ relation: 'coordinator', party: { orcaSessionId: 'orca_session_id:' + mom } }] }, blocks: [] }] };
    s.transcripts[me] = said(title, state === 'working' ? 'Đang làm, xong sẽ báo ở chat mẹ.' : 'Xong rồi, kết quả đã báo ở chat mẹ.');
    if (state === 'working') { s.transcripts[me].state = 'working'; s.agents.push({ orcaSessionId: me, kind: 'chat', state: 'working', workspace: 'ban-phu', updatedAt: now - ago }); }
  };
  kid(0, 'gia', id(20), 'Tính giá ba cỡ hộp quà', 'completed', 3 * HOUR); kid(0, 'anh', id(20), 'Chọn ảnh cho bảng giá', 'completed', 2 * HOUR); kid(0, 'in', id(20), 'Soát chính tả trước khi in', 'completed', HOUR);
  // kho mã và chat của ba dự án, để thử "Chat với dự án". Dự án không có kho thì không có nút này.
  const code = k => `/demo/du-an/${k}`;
  s.repos = ['bep-moi', 'tin-bep', 'lop-hoc'].map(k => ({ id: 'kho-' + k, path: code(k), name: k, remote: 'tiem-nang/' + k }));
  const own = (cid, title, ago, bot, more) => { s.transcripts[cid] = said(title, bot); return { id: cid, title, at: now - ago, ...more }; };
  s.trees = [
    { repo: 'kho-bep-moi', path: code('bep-moi'), main: true, agents: [own('demo-da-1', 'Công thức bánh su bị nhạt', 40 * MIN, 'Mẻ thử còn thiếu 3 gam muối.'), own('demo-da-2', 'Xếp lại tủ bánh mẫu', 5 * DAY, 'Tủ bánh đã gọn hơn.')] },
    { repo: 'kho-bep-moi', path: code('ban-phu/bep'), agents: [] },
    { repo: 'kho-tin-bep', path: code('tin-bep'), main: true, agents: [own('demo-da-3', 'Lọc tin trùng trong bản tin', 3 * HOUR, 'Đã lọc, còn 12 tin.')] },
    { repo: 'kho-lop-hoc', path: code('lop-hoc'), main: true, agents: [] },
  ];
  kid(1, 'men', id(21), 'Thử men cho mẻ bánh cốm', 'working', 20 * MIN, code('ban-phu/bep'));
  return { s, numbers, mockup: { chat: id(21), name: 'trang-dat-banh.html', html: MOCKUP } };
}

/** Bot giả trả lời khi được hỏi riêng ở chat mới: họp quyết ba dòng, hộp thư một câu, còn lại là lời báo xem thử. */
function reply(prompt) {
  if (/^Chọn: …/m.test(prompt)) return /nói ngược/.test(prompt) ? 'Chọn: Để sang tháng sau\nVì sao: Tuần này bếp đang kín việc, thêm nữa thì việc nào cũng chậm.\nĐổi ý nếu: Có người rảnh trọn ba ngày.' : 'Chọn: Làm thử một tuần\nVì sao: Làm nhỏ thì biết ngay khách có thích không, sai cũng ít tốn.\nĐổi ý nếu: Sau một tuần không ai hỏi mua.';
  const n = /^- #(\d+)/m.exec(prompt)?.[1]; if (n && /dưới 40 chữ/.test(prompt)) return `Việc #${n} hay bị hỏi lại nhiều lần, sếp chốt sớm một câu thì cả tuần sau nhẹ hẳn.`;
  return DEMO_SAYS;
}
const DEMO_SAYS = 'Đây là **bản xem thử**, tin của sếp chưa đi đâu cả. Chạy `node start.mjs` khi đã có Orca để nói chuyện với bot thật.';

/** Tin gửi trong bản xem thử: bot giả làm vài giây rồi trả lời, để thấy đủ một vòng. */
function answer(dir, s, save, opened) {
  const log = path.join(dir, 'lenh.log'); let read = 0;
  const made = new Set();
  // chat mới với dự án: bot giả đọc một lúc rồi trả lời
  const born = () => {
    let rows = []; try { rows = fs.readFileSync(opened.replace(/\.mo$/, '.du-an'), 'utf8').trim().split('\n').map(x => JSON.parse(x)); } catch { return; }
    for (const c of rows) if (!made.has(c.id)) { made.add(c.id); s.transcripts[c.id] = { entries: [{ kind: 'message', role: 'user', text: c.prompt }, { kind: 'message', role: 'assistant', text: DEMO_SAYS }], state: 'done' }; (s.stateOf ??= {})[c.id] = 'done'; save(); }
  };
  const step = () => {
    let text = ''; try { text = fs.readFileSync(log, 'utf8'); } catch { return; }
    const lines = text.slice(read).split('\n'); read = text.length - lines.pop().length;
    for (const l of lines) {
      if (!l) continue; const { args } = JSON.parse(l), get = k => args.find(a => a.startsWith(k))?.slice(k.length);
      if (args[0] === 'worktree' && args[1] === 'create' || args[1] === 'launch' && !get('--bot=')) { setTimeout(born, 6000).unref(); continue; }
      if (args[0] === 'agent' && args[1] === 'launch') { setTimeout(() => { let l = []; try { l = fs.readFileSync(opened, 'utf8').trim().split('\n').map(x => JSON.parse(x)); } catch { /* chưa mở chat nào */ } for (const c of l) s.saysOf[c.id] ??= reply(c.prompt); save(); }, 4000 + 1500 * (read % 3)).unref(); continue; }
      if (args[0] !== 'agent' || args[1] !== 'send') continue;
      const cid = args[2].replace('orca_session_id:', ''), t = s.transcripts[cid], bot = BOTS.find(b => s.chatsOf[b.name].some(c => c.id === cid)); if (!t) continue;
      if (!bot) { t.entries.push({ kind: 'message', role: 'user', text: get('--text=') ?? '' }, { kind: 'message', role: 'assistant', text: DEMO_SAYS }); save(); continue; } // chat của dự án hay của việc con
      const chat = s.chatsOf[bot.name].find(c => c.id === cid), busy = { orcaSessionId: cid, kind: 'chat', state: 'working', workspace: bot.name, updatedAt: Date.now() };
      s.agents = [...s.agents.filter(a => a.orcaSessionId !== cid), busy]; s.itemsOf[bot.name] = s.itemsOf[bot.name].filter(i => i.chat.id !== cid);
      t.entries.push({ kind: 'message', role: 'user', text: get('--text=') ?? '' }, { kind: 'tool', name: 'Read', state: 'running' }); t.state = 'working'; save();
      setTimeout(() => {
        t.entries.at(-1).state = 'completed'; t.entries.push({ kind: 'message', role: 'assistant', text: DEMO_SAYS }); t.state = 'done';
        s.agents = s.agents.filter(a => a !== busy); Object.assign(chat, { lastActivityAt: Date.now(), lastTurn: { state: 'settled', at: Date.now(), outcome: 'success' } }); save();
      }, 5000).unref();
    }
  };
  setInterval(step, 400).unref();
}

export async function prepare() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'van-phong-bot-demo-')), data = path.join(dir, 'du-lieu'), file = path.join(dir, 'orca.json'), { s, numbers, mockup } = scenario();
  const box = path.join(dir, 'orca/chat-scratch', crypto.createHash('sha256').update(mockup.chat).digest('hex').slice(0, 32)); fs.mkdirSync(box, { recursive: true }); fs.writeFileSync(path.join(box, mockup.name), mockup.html);
  // ghi ra tệp cạnh rồi đổi tên: Orca giả không bao giờ đọc phải tệp viết dở
  const save = () => { fs.writeFileSync(file + '.moi', JSON.stringify(s)); for (let i = 0; ; i++) try { fs.renameSync(file + '.moi', file); return; } catch (e) { if (i > 200) throw e; } };
  save(); fs.mkdirSync(data); fs.writeFileSync(path.join(dir, 'lenh.log'), '');
  for (const [name, value] of [['van-phong.json', OFFICE], ['du-an.json', BOOK], ['so-du-an.json', numbers]]) fs.writeFileSync(path.join(data, name), JSON.stringify(value, null, 1));
  Object.assign(process.env, { CTY_DU_LIEU: data, APPDATA: dir, XDG_CONFIG_HOME: dir, PORT: process.env.PORT || '4620', BRIDGE_FAKE_FILE: file, BRIDGE_FAKE_LOG: path.join(dir, 'lenh.log'), BRIDGE_ORCA_BIN: here('./fake-orca.mjs'), BRIDGE_REPO_BIN: here('./fake-repo.mjs'), BRIDGE_TAILSCALE_BIN: here('./fake-tailscale.mjs'), FAKE_TAILSCALE_FILE: path.join(dir, 'khong-co.json') });
  delete process.env.DRY_RUN;
  answer(dir, s, save, file + '.mo');
  // một bot mới vào làm sau nửa phút, để thấy cảnh đi từ cửa vào và biển "Mới"
  setTimeout(() => { const name = 'Vẽ mẫu'; s.bots.push({ id: 'demo-bot-moi', name, agent: 'claude' }); s.chatsOf[name] = [{ ...s.chatsOf[BOTS[0].name][0], id: 'demo-moi', lastActivityAt: Date.now(), lastTurn: { state: 'settled', at: Date.now(), outcome: 'success' } }]; s.itemsOf[name] = []; s.workOf[name] = []; s.transcripts['demo-moi'] = { entries: [{ kind: 'message', role: 'assistant', text: 'Chào sếp, em mới vào làm.' }], state: 'done' }; save(); }, 30e3).unref();
  process.on('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* còn tệp đang mở: hệ điều hành tự dọn thư mục tạm */ } });
  console.log('Bản xem thử: tiệm bánh bịa, không nối với Orca, không gửi gì cho ai.');
}
