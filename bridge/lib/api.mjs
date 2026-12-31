// Các API dùng chung cho cả hai cửa. Trả true nếu đã xử lý.
import crypto from 'node:crypto';
import { json, readJson, sendText } from './web.mjs';

export function createApi({ office, held, projectApi, reception, council, week, collector, chats, actions, media, seen, find, logs, shelf, kids, rooms, fresh }) {
  // Trạng thái chưa đổi thì chỉ trả vài chục byte (điện thoại dùng mạng di động)
  async function state(known) {
    const s = office.dress(await collector.getState());
    if (s.ok) {
      s.hang = held.snapshot();
      kids.dress(s);
      await rooms.dress(s, fresh.of);
      const quiet = new Map([...council.quiet(), ...week.quiet()].map(q => [q.c, q.t]));
      if (quiet.size) for (const b of s.bots) for (const c of b.chats) if ((c.repliedAt ?? Infinity) <= (quiet.get(c.id) ?? 0)) c.repliedAt = null;
    }
    const { at, ...rest } = s;
    const rev = crypto.createHash('sha1').update(JSON.stringify(rest)).digest('base64url').slice(0, 16);
    return s.ok && known === rev ? { ok: true, at, rev, same: true } : { ...s, rev };
  }

  return async function handle(req, res, url, { posts }) {
    const { pathname } = url, q = Object.fromEntries(url.searchParams);
    if (req.method === 'GET') {
      if (pathname === '/api/state') { json(req, res, 200, await state(q.rev)); return true; }
      if (pathname === '/api/chat') { json(req, res, 200, await chats.read(rooms.route(q))); return true; }
      if (pathname === '/api/media') { media.serve(req, res, q); return true; }
      if (pathname === '/api/shot') { await logs.serveShot(req, res, q); return true; }
      if (pathname === '/api/file') { seen.serve(req, res, q); return true; }
      if (pathname === '/api/page') { seen.page(req, res, q); return true; }
      if (pathname === '/api/text') {
        const f = media.text(q.id) ?? seen.find(q.id);
        if (f && ['text', 'table'].includes(f.kind)) sendText(req, res, f); else json(req, res, 404, { ok: false, error: 'Tệp không còn, hoặc không thuộc chỗ được xem' });
        return true;
      }
      if (pathname === '/api/du-an') { json(req, res, 200, await projectApi.read(q)); return true; }
      if (pathname === '/api/nhan-hang') { json(req, res, 200, await reception.read(q)); return true; }
      if (pathname === '/api/hop-quyet') { json(req, res, 200, await council.read(q)); return true; }
      if (pathname === '/api/tuan') { json(req, res, 200, await week.read(q)); return true; }
      if (pathname === '/api/tu-sach') { json(req, res, 200, shelf.read(q)); return true; }
      if (pathname === '/api/find') { json(req, res, 200, await find(q)); return true; }
      if (pathname === '/api/track') { json(req, res, 200, await chats.track(q)); return true; }
    }
    if (req.method === 'POST' && posts.includes(pathname)) {
      if (!req.headers.origin) { json(req, res, 403, { ok: false, error: 'Thiếu Origin' }); return true; }
      if (pathname === '/api/upload') { await media.upload(req, res, q); return true; }
      const r = await readJson(req);
      if (r.body && pathname === '/api/du-an') { json(req, res, 200, await projectApi.write(r.body)); return true; }
      if (r.body && pathname === '/api/nhan-hang') { json(req, res, 200, await reception.write(r.body)); return true; }
      if (r.body && pathname === '/api/hop-quyet') { json(req, res, 200, await council.write(r.body)); return true; }
      if (r.body && pathname === '/api/tuan') { json(req, res, 200, await week.write(r.body)); return true; }
      if (r.body && pathname === '/api/send') { json(req, res, 200, await held.send(rooms.route(r.body))); return true; }
      if (r.body && pathname === '/api/du-an-chat') { json(req, res, 200, await fresh.write(r.body)); return true; }
      if (r.body && pathname === '/api/viec-con') { json(req, res, 200, await kids.write(r.body)); return true; }
      if (r.body && pathname === '/api/hang') { json(req, res, 200, await held.act(rooms.route(r.body))); return true; }
      json(req, res, r.status ?? 200, r.body ? await actions[pathname.slice(5)](r.body) : { ok: false, accepted: false, error: r.error });
      return true;
    }
    return false;
  };
}
