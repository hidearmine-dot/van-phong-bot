// Cửa điện thoại: một cổng 127.0.0.1 riêng, chỉ mở khi chủ bật, chỉ nhận yêu cầu do Tailscale Serve chuyển vào.
// Mỗi yêu cầu phải qua đủ: khoá đường vào -> đúng tên máy, HTTPS, không Funnel -> đúng tài khoản chủ -> Origin -> máy đã ghép.
import http from 'node:http';
import net from 'node:net';
import { cookieOf, equal, guardHeaders, json, readJson, serveFile } from './web.mjs';
import { sendNote } from './pages.mjs';
import { command, identity, tunnel } from './tailscale.mjs';

const COOKIE = '__Host-cty_may';
const tailnet = new net.BlockList();
tailnet.addSubnet('100.64.0.0', 10, 'ipv4');
tailnet.addSubnet('fd7a:115c:a1e0::', 48, 'ipv6');
const inTailnet = ip => typeof ip === 'string' && !!net.isIP(ip) && tailnet.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
// Máy chưa ghép chỉ thấy trang ghép, biểu tượng và tệp khai báo ứng dụng
const OPEN = /^\/(?:app\.webmanifest|sw\.js|assets\/phone\/(?:pairing\.(?:css|js)|keep-shell\.js|icon-\d+\.png))$/;

export function createPhoneGate({ devices, handle, game, log, name = () => undefined }) {
  let server = null, error = null, way = 'unknown', wayAt = 0;
  const { cfg } = devices;

  function refuse(req) {
    if (!req.url.startsWith(`/${cfg.key}/`) && req.url !== `/${cfg.key}`) return [404, 'Không có'];        // không đi qua Serve
    const h = req.headers;
    if (h['tailscale-funnel-request'] !== undefined) return [403, 'Không nhận từ internet'];
    if (h.host?.toLowerCase() !== cfg.host || h['x-forwarded-proto'] !== 'https' || !inTailnet(h['x-forwarded-for'])) return [403, 'Đường vào lạ'];
    if (!equal(String(h['tailscale-user-login'] ?? '').toLowerCase(), cfg.owner.toLowerCase())) return [403, 'Tài khoản này không được vào'];
    if (h.origin !== undefined && h.origin !== `https://${cfg.host}`) return [403, 'Origin lạ'];
    return null;
  }

  async function onRequest(req, res) {
    guardHeaders(res, { remote: true });
    try {
      const no = refuse(req);
      if (no && no[0] === 403 && /text\/html/.test(req.headers.accept)) return sendNote(res, 403, 'Chưa vào được công ty', no[1] === 'Tài khoản này không được vào' ? 'Tailscale trên điện thoại đang dùng tài khoản khác với máy tính. Đổi đúng tài khoản rồi bấm Thử lại.' : no[1] + '. Xem phần dùng điện thoại trong README của kho.', name());
      if (no) return json(req, res, no[0], { ok: false, error: no[1] });
      const url = new URL(req.url.slice(cfg.key.length + 1) || '/', `https://${cfg.host}`);
      const isApi = url.pathname.startsWith('/api/');
      if (isApi && req.headers['sec-fetch-site'] === 'cross-site') return json(req, res, 403, { ok: false, error: 'Trang khác gọi' });
      if (!isApi && req.method !== 'GET') return json(req, res, 405, { ok: false, error: 'Không hỗ trợ' });

      const device = devices.check(cookieOf(req, COOKIE));
      if (req.method === 'POST' && url.pathname === '/api/pair') {
        if (!req.headers.origin) return json(req, res, 403, { ok: false, error: 'Thiếu Origin' });
        const r = await readJson(req);
        if (!r.body) return json(req, res, r.status, { ok: false, error: r.error });
        const made = devices.pair(r.body.code, r.body.name);
        if (made.error) return json(req, res, 403, { ok: false, error: made.error });
        res.setHeader('Set-Cookie', `${COOKIE}=${made.cookie}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${400 * 86400}`);
        return json(req, res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/loi') {       // lỗi phía điện thoại; máy chưa ghép cũng gửi được, nhưng ngắn và ít lần
        if (!req.headers.origin) return json(req, res, 403, { ok: false, error: 'Thiếu Origin' });
        if (!(Number(req.headers['content-length']) <= 2048)) return json(req, res, 413, { ok: false, error: 'Tin quá lớn' });
        const r = await readJson(req);
        if (!r.body) return json(req, res, r.status, { ok: false, error: r.error });
        return json(req, res, 200, { ok: log.error(req.headers['user-agent'], r.body, !!device) });
      }
      if (!isApi && /^\/(ghep)?$/.test(url.pathname)) log.opened(req.headers['user-agent'], device ? 'đã ghép' : url.pathname === '/' ? 'chưa ghép, chuyển sang trang ghép' : 'chưa ghép, xem trang ghép');
      if (!device) {
        if (isApi) return json(req, res, 401, { ok: false, unpaired: true, error: 'Máy này chưa được ghép' });
        if (url.pathname === '/ghep') return serveFile(req, res, game, '/pairing.html', { name: name() });
        if (OPEN.test(url.pathname)) return serveFile(req, res, game, url.pathname, { keepImages: true, name: name() });
        if (url.pathname !== '/') return json(req, res, 401, { ok: false, unpaired: true, error: 'Máy này chưa được ghép' });
        res.writeHead(302, { Location: '/ghep', 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (isApi) {                              // điện thoại không mở được tab Orca trên máy tính, không chỉnh được việc ghép
        if (await handle(req, res, url, { posts: ['/api/send', '/api/hang', '/api/upload', '/api/unattach', '/api/du-an', '/api/nhan-hang', '/api/hop-quyet', '/api/tuan', '/api/viec-con', '/api/du-an-chat'] })) return;
        return json(req, res, 404, { ok: false, error: 'Không có API này' });
      }
      if (url.pathname === '/ghep' && url.searchParams.get('lai') === '1') return serveFile(req, res, game, '/pairing.html', { name: name() });   // tự bấm Ghép lại
      if (url.pathname === '/ghep') { res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' }); return res.end(); }
      return serveFile(req, res, game, url.pathname, { keepImages: true, name: name() });
    } catch (e) {
      console.error('Cửa điện thoại lỗi:', e.message);
      if (!res.headersSent && !req.url.includes('/api/') && /text\/html/.test(req.headers.accept)) return sendNote(res, 500, 'Máy ở công ty gặp lỗi', 'Chờ một phút rồi bấm Thử lại.', name());
      if (!res.headersSent) json(req, res, 500, { ok: false, accepted: false, error: 'Cầu nối lỗi' });
    }
  }

  async function open() {
    if (server) return;
    error = null;
    const s = http.createServer({ requestTimeout: 0 }, onRequest); // video dài qua mạng di động có thể tải lâu; media.mjs tự ngắt khi đứng im
    try { // Serve trỏ vào đúng cổng này nên bận thì báo lỗi, không tự đổi sang cổng khác
      await new Promise((ok, no) => { s.once('error', no); s.listen(cfg.port, '127.0.0.1', () => { s.off('error', no); ok(); }); });
      server = s;
    } catch (e) { error = e.code === 'EADDRINUSE' ? `Cổng ${cfg.port} đang bận. Có thể một cầu nối khác đang chạy.` : 'Không mở được cổng cho điện thoại'; }
  }
  function close() { devices.dropCode(); const s = server; server = null; if (s) { s.close(); s.closeAllConnections(); } }

  async function status(fresh = false) {
    if (cfg.host && (fresh || Date.now() - wayAt > 2500)) { way = await tunnel(cfg); wayAt = Date.now(); }
    const code = devices.liveCode();
    return {
      ok: true, enabled: cfg.enabled, listening: !!server, error: error ?? devices.broken, host: cfg.host, way,
      owner: cfg.owner.replace(/^(.).*?(@.*)?$/, '$1•••$2'), command: cfg.host ? command(cfg) : null,
      code: code && { text: code.text, until: code.until, link: `https://${cfg.host}/ghep#${code.text}` }, devices: devices.list(),
    };
  }

  /** Lệnh từ máy tính (cửa máy này). */
  async function admin(body) {
    const no = text => ({ ok: false, error: text });
    if (body.do === 'on') {
      if (devices.broken) return no(devices.broken);
      if (!cfg.host || !cfg.owner || !cfg.key) {
        const me = await identity();
        if (!me) return no('Tailscale trên máy tính chưa chạy hoặc chưa đăng nhập');
        devices.setUp(me);
      }
      await open();
      if (!server) return no(error);
      devices.set({ enabled: true });
      return status(true);
    }
    if (body.do === 'off') { close(); devices.set({ enabled: false }); return status(); }
    if (body.do === 'code') {
      if (!server) return no('Chưa bật cho điện thoại vào');
      const s = await status(true);
      if (s.way === 'funnel') return no('Địa chỉ này đang mở ra internet bằng Funnel. Phải tắt Funnel trước.');
      if (s.way === 'missing' || s.way === 'other') return no('Tailscale chưa chuyển vào đây. Chạy lệnh bên dưới trước.');
      devices.newCode();
      return status();
    }
    if (body.do === 'cancel') { devices.dropCode(); return status(); }
    if (body.do === 'remove') return devices.remove(String(body.id)) ? status() : no('Không thấy máy này');
    return no('Không có lệnh này');
  }

  return { open, close, status, admin, start: () => (cfg.enabled ? open() : null) };
}
