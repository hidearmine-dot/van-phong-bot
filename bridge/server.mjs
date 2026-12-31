// Cầu nối trang game <-> Orca. Hai cửa, đều chỉ nghe 127.0.0.1: cửa máy này (mỗi lần chạy một mã riêng)
// và cửa điện thoại (mặc định tắt, xem lib/phone-gate.mjs).
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DATA, ROOT } from './lib/orca.mjs';
import { holdData } from './lib/one-at-a-time.mjs';
import { createCollector } from './lib/collect.mjs';
import { createActions } from './lib/act.mjs';
import { createHeld } from './lib/held.mjs';
import { createChats } from './lib/chat.mjs';
import { createMedia } from './lib/media.mjs';
import { createSeenFiles } from './lib/seen-files.mjs';
import { createSessionLogs } from './lib/session-log.mjs';
import { createOffice } from './lib/office.mjs';
import { createProjectApi } from './lib/project-api.mjs';
import { createChatFacts } from './lib/chat-facts.mjs';
import { createReception } from './lib/reception.mjs';
import { createCouncilApi } from './lib/council-api.mjs';
import { createWeekApi } from './lib/week-api.mjs';
import { createKidsApi } from './lib/kids-api.mjs';
import { createProjectChats } from './lib/project-chats.mjs';
import { createProjectNew } from './lib/project-new.mjs';
import { createFind } from './lib/find.mjs';
import { createShelf } from './lib/skill-shelf.mjs';
import { createApi } from './lib/api.mjs';
import { createDevices } from './lib/phone-devices.mjs';
import { createPhoneLog } from './lib/phone-log.mjs';
import { createPhoneGate } from './lib/phone-gate.mjs';
import { cookieOf, equal, guardHeaders, json, readJson, serveFile } from './lib/web.mjs';

export async function startServer({
  port = Number(process.env.PORT) || 4610,
  gameDir = path.resolve(ROOT, '..', 'game'),
  ledgerFile = path.join(DATA, 'requests.json'),
  phoneFile = path.join(DATA, 'phone.json'),
  token = crypto.randomBytes(18).toString('base64url'),
  dryRun = !!process.env.DRY_RUN,
  mediaDir = path.dirname(ledgerFile),
  mediaLimits,
  seenFiles = {},
  sessionLogs = {},
  botsDir,
  newsOf,
  heldEvery,
  heldBlind,
} = {}) {
  const collector = createCollector({ botsDir, kidsFile: path.join(mediaDir, 'viec-con.json') });
  const media = createMedia({ dir: mediaDir, limits: mediaLimits });
  const seen = createSeenFiles({ rootsFile: path.join(mediaDir, 'thu-muc-xem.json'), ...seenFiles });
  const actions = createActions({ collector, ledgerFile, media, dryRun });
  const logs = createSessionLogs(sessionLogs);
  const chats = createChats({ collector, actions, media, seen, logs });
  const held = createHeld({ actions, chats, collector, media, file: path.join(mediaDir, 'hang-giu.json'), dryRun, every: heldEvery, blind: heldBlind });
  const office = createOffice({ dir: mediaDir, game: path.resolve(gameDir) });
  const projectApi = createProjectApi({ collector, dir: mediaDir, listed: office.projects, focus: () => week.focus(), ...(newsOf ? { newsOf } : {}) });
  // sổ phiên riêng cho việc đọc nền, để không đẩy chat sếp đang mở ra khỏi bộ nhớ
  const facts = createChatFacts({ collector, seen, media, logs: createSessionLogs(sessionLogs) });
  const reception = createReception({ collector, facts, held, dir: mediaDir, listed: office.projects, isPrivate: office.isPrivate });
  const council = createCouncilApi({ collector, held, chats, dir: mediaDir, listed: office.projects, isPrivate: office.isPrivate, topicsOf: office.topicsOf });
  const week = createWeekApi({ collector, held, chats, projectApi, taste: reception.taste, dir: mediaDir, isPrivate: office.isPrivate });
  const kids = createKidsApi({ collector, held, actions, chats, dir: mediaDir, dryRun });
  const rooms = createProjectChats({ collector, dir: mediaDir, listed: office.projects, isPrivate: office.isPrivate });
  collector.attach(rooms);
  const fresh = createProjectNew({ rooms, collector, media, dir: mediaDir, dryRun });
  const handle = createApi({ rooms, fresh, kids, office, held, projectApi, reception, council, week, collector, chats, actions, media, seen, logs, find: createFind({ collector }), shelf: createShelf({ dir: mediaDir }) });
  const game = path.resolve(gameDir);
  const phone = createPhoneGate({ devices: createDevices({ file: phoneFile }), handle, game, name: office.name, log: createPhoneLog({ file: path.join(mediaDir, 'loi-dien-thoai.txt') }) });
  // Cookie không phân biệt cổng: chương trình khác trên 127.0.0.1 cũng nhận được. Nên cookie chỉ giữ mã xem tệp, cho <img>, <video>, <iframe>; API khác phải có mã thật.
  const viewToken = crypto.randomBytes(18).toString('base64url'), VIEWS = new Set(['/api/media', '/api/shot', '/api/file', '/api/page']);
  let cookieName;

  const authorised = (req, url) => [req.headers['x-bridge-token'], url.searchParams.get('k')].some(v => equal(v, token))
    || (req.method === 'GET' && VIEWS.has(url.pathname) && equal(cookieOf(req, cookieName), viewToken));

  const server = http.createServer({ requestTimeout: 0 }, async (req, res) => {
    guardHeaders(res);
    const no = (status, error) => json(req, res, status, { ok: false, error });
    try {
      const actual = server.address().port;
      const host = req.headers.host;
      if (host !== `127.0.0.1:${actual}` && host !== `localhost:${actual}`) return no(403, 'Host lạ');
      const origin = req.headers.origin;
      if (origin !== undefined && origin !== `http://${host}`) return no(403, 'Origin lạ');
      if (req.headers['sec-fetch-site'] === 'cross-site' && req.url.startsWith('/api/')) return no(403, 'Trang khác gọi');

      const url = new URL(req.url, `http://${host}`);
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET') return no(405, 'Không hỗ trợ');
        if (equal(url.searchParams.get('k'), token)) res.setHeader('Set-Cookie', `${cookieName}=${viewToken}; HttpOnly; SameSite=Strict; Path=/`);
        return serveFile(req, res, game, url.pathname, { name: office.name() });
      }
      if (!authorised(req, url)) return no(401, 'Sai mã. Mở lại bằng địa chỉ trong cửa sổ lệnh.');
      if (await handle(req, res, url, { posts: ['/api/send', '/api/hang', '/api/open', '/api/upload', '/api/unattach', '/api/du-an', '/api/nhan-hang', '/api/hop-quyet', '/api/tuan', '/api/viec-con', '/api/du-an-chat'] })) return;
      if (url.pathname === '/api/phone' && req.method === 'GET') return json(req, res, 200, await phone.status());
      if (url.pathname === '/api/phone' && req.method === 'POST') {
        if (!origin) return no(403, 'Thiếu Origin');
        const r = await readJson(req);
        return r.body ? json(req, res, 200, await phone.admin(r.body)) : no(r.status, r.error);
      }
      return no(404, 'Không có API này');
    } catch (e) {
      console.error(e);
      if (!res.headersSent) json(req, res, 500, { ok: false, accepted: false, error: 'Cầu nối lỗi: ' + e.message });
    }
  });
  server.on('close', () => { collector.stop(); held.stop(); phone.close(); });

  const listen = p => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(p, '127.0.0.1', () => { server.off('error', reject); resolve(); });
  });
  try { await listen(port); } catch (e) { if (e.code !== 'EADDRINUSE') throw e; await listen(0); }
  const actual = server.address().port;
  cookieName = `cty_xem_${actual}`;
  await phone.start();
  /** Dừng êm: đưa tin đang giữ sang hàng chờ của Orca, thôi nhận tin và tệp mới, chờ tin đang gửi có kết quả và trả lời xong cho trang rồi mới đóng. */
  let ending;
  const drain = (ms = 40000) => ending ??= (async () => {
    media.stop();
    const until = Date.now() + ms, left = await held.close(Math.min(25000, ms * .7)); // hàng giữ sang Orca trước, rồi mới thôi gửi
    actions.stop(); fresh.stop();
    while ((actions.busy() || media.busy() || fresh.busy()) && Date.now() < until) await new Promise(r => setTimeout(r, 50));
    const clean = !actions.busy() && !fresh.busy() && !left;
    await new Promise(r => setTimeout(r, 300)); // câu trả lời cuối kịp về tới trang
    await new Promise(r => { server.close(r); server.closeAllConnections(); });
    return clean;
  })();
  return { drain, held, server, port: actual, token, url: `http://127.0.0.1:${actual}/?k=${token}` };
}

/** Mở trình duyệt mặc định. Không mở được thì thôi, địa chỉ vẫn in trong cửa sổ lệnh. */
function openPage(url) {
  const [file, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  execFile(file, args, () => {});
}

export async function main({ open = false } = {}) {
  let running = null, leaving = null;
  const leave = async reply => {
    if (!leaving) console.log('Đang dừng: chờ tin đang gửi xong…');
    const clean = await (leaving ??= running ? running.drain() : Promise.resolve(true));
    reply?.(clean); console.log(clean ? 'Đã dừng.' : 'Đã dừng, có tin chưa rõ kết quả. Mở chat kiểm tra trước khi gửi lại.');
    setTimeout(() => process.exit(0), 100);
  };
  // Một kho dữ liệu chỉ một cầu nối: hai cái cùng ghi thì sổ chống gửi trùng sẽ sai
  if (!await holdData(DATA, leave)) { console.error('Đã có một cầu nối khác đang chạy với cùng dữ liệu. Tắt nó trước: node bridge/tools/dung-em.mjs'); process.exit(1); }
  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(s, () => leave());
  running = await startServer();
  const { url } = running;
  console.log(`Cầu nối đang chạy: ${url}`);
  console.log(process.env.DRY_RUN ? 'DRY_RUN: không gửi, không mở chat thật.' : 'Đóng cửa sổ này để tắt.');
  if (open) openPage(url);
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main({ open: process.argv.includes('--open') });
