// Cấu hình cửa điện thoại, danh sách máy đã ghép và mã ghép dùng một lần.
// Tệp trên máy chỉ giữ mã băm của chìa khoá từng máy; mã ghép chỉ nằm trong bộ nhớ.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { equal } from './web.mjs';

const CODE_LIFE = 5 * 60e3, MAX_WRONG = 5, MAX_DEVICES = 10;
const IDLE_LIFE = 90 * 864e5; // máy bỏ không quá 90 ngày thì phải ghép lại
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 chữ, bỏ 0 O 1 I dễ nhầm
const hash = v => crypto.createHash('sha256').update(v).digest('hex');
const tidy = v => String(v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

export function createDevices({ file, now = Date.now }) {
  let cfg = { enabled: false, port: 4611, host: '', owner: '', key: '', devices: [] };
  let broken = null, code = null, savedAt = 0;
  try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; if (!Array.isArray(cfg.devices)) cfg.devices = []; }
  catch (e) { if (e.code !== 'ENOENT') { broken = 'Tệp cấu hình điện thoại bị hỏng'; cfg.enabled = false; } }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(cfg, null, 1), { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
    savedAt = now(); broken = null;
  }
  const alive = d => now() - d.lastAt < IDLE_LIFE;

  function newCode() {
    code = { text: Array.from({ length: 8 }, () => LETTERS[crypto.randomInt(32)]).join(''), until: now() + CODE_LIFE, wrong: 0 };
    return code;
  }
  const liveCode = () => { if (code && now() >= code.until) code = null; return code; };

  /** Đúng mã thì mã chết ngay và trả chìa khoá của máy mới. Không có await nên hai máy không thể cùng dùng một mã. */
  function pair(text, name) {
    const c = liveCode();
    if (!c) return { error: 'Mã đã hết hạn hoặc đã dùng. Tạo mã mới trên máy tính.' };
    if (!equal(tidy(text), c.text)) {
      if (++c.wrong >= MAX_WRONG) code = null;
      return { error: code ? 'Mã chưa đúng.' : 'Sai quá nhiều lần nên mã đã bị huỷ. Tạo mã mới trên máy tính.' };
    }
    cfg.devices = cfg.devices.filter(alive);
    if (cfg.devices.length >= MAX_DEVICES) return { error: 'Đã đủ số máy được ghép. Gỡ bớt trên máy tính rồi thử lại.' };
    code = null;
    const id = crypto.randomBytes(6).toString('hex'), secret = crypto.randomBytes(32).toString('base64url'), at = now();
    cfg.devices.push({ id, hash: hash(secret), name: String(name ?? '').replace(/[^\p{L}\p{N} ,.()-]/gu, '').trim().slice(0, 40) || 'Điện thoại', createdAt: at, lastAt: at });
    save();
    return { cookie: `${id}.${secret}` };
  }

  function check(cookie) {
    const [id, secret] = String(cookie ?? '').split('.'), d = cfg.devices.find(x => x.id === id);
    if (!d || !secret || !equal(hash(secret), d.hash) || !alive(d)) return null;
    d.lastAt = now();
    if (now() - savedAt > 10 * 60e3) save();
    return d;
  }

  return {
    get cfg() { return cfg; }, get broken() { return broken; },
    set(patch) { Object.assign(cfg, patch); save(); },
    setUp({ host, owner }) { Object.assign(cfg, { host, owner, key: cfg.key || crypto.randomBytes(24).toString('base64url') }); save(); },
    newCode, liveCode, dropCode() { code = null; }, pair, check,
    remove(id) { const n = cfg.devices.length; cfg.devices = cfg.devices.filter(d => d.id !== id); save(); return cfg.devices.length < n; },
    list: () => cfg.devices.filter(alive).map(({ id, name, createdAt, lastAt }) => ({ id, name, createdAt, lastAt })),
  };
}
