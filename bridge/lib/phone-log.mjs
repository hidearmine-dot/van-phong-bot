// Nhật ký nhỏ của cửa điện thoại (du-lieu/loi-dien-thoai.txt): ai mở trang, lỗi gì, ở dòng nào.
// Không ghi mã ghép, chìa khoá, cookie, tên máy, địa chỉ, nội dung chat. Tệp không bao giờ vượt MAX.
import fs from 'node:fs';
import path from 'node:path';

const MAX = 64 * 1024, HOUR = 3600e3;
const PER_HOUR = { open: 60, paired: 30, stranger: 6 };

/** Bỏ mọi thứ có thể là bí mật hay lời trong chat, chỉ giữ câu lỗi của trình duyệt và của game. */
export function clean(text, max = 160) {
  return String(text ?? '').slice(0, 2000).normalize('NFC')
    .replace(/\b[a-z][a-z+.-]*:\/\/[^\s/"')]+/gi, '').replace(/[?#][^\s"')]*/g, '')
    .replace(/[^\s@"']+@[^\s@"']+/g, '•').replace(/[\w.-]+\.ts\.net\b/gi, '•')
    .replace(/(["'`“‘])(.*?)(["'`”’])/g, (all, a, inside, b) => (/^[\w.$/ -]{0,60}$/.test(inside) ? all : `${a}•${b}`))
    .replace(/\b[0-9A-Z]{4}[ -]?[0-9A-Z]{4}\b/g, '•').replace(/[\w-]{28,}/g, '•')
    .replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, max);
}

export function kindOf(ua = '', app = null) {
  const phone = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : 'Máy khác';
  const os = /(?:Version\/|Android )(\d{1,3}(?:\.\d{1,3})?)/.exec(ua)?.[1] ?? /OS (\d{1,3}_\d{1,3})/.exec(ua)?.[1]?.replace('_', '.') ?? '';
  // mở từ biểu tượng thì Safari iOS bỏ chữ "Safari/" khỏi tên trình duyệt
  const icon = app ?? (/iPhone|iPad/.test(ua) && !/Safari\//.test(ua));
  return `${phone}${os ? ' ' + os : ''}, ${icon ? 'biểu tượng' : 'trình duyệt'}`;
}

export function createPhoneLog({ file, now = Date.now }) {
  const used = {};
  function write(who, parts) {
    const u = used[who] && now() - used[who].from < HOUR ? used[who] : (used[who] = { from: now(), n: 0 });
    if (++u.n > PER_HOUR[who]) return false;
    const line = [new Date(now()).toLocaleString('sv-SE'), ...parts].join(' | ') + '\n';
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      let old = ''; try { old = fs.readFileSync(file, 'utf8'); } catch {}
      if (Buffer.byteLength(old + line) > MAX) { old = old.slice(-MAX / 4); old = old.slice(old.indexOf('\n') + 1); fs.writeFileSync(file, old + line, { mode: 0o600 }); }
      else fs.appendFileSync(file, line, { mode: 0o600 });
      return true;
    } catch (e) { console.error('Không ghi được nhật ký điện thoại:', e.code); return false; }
  }
  return {
    opened: (ua, what) => write('open', ['mở', kindOf(ua), what]),
    error(ua, body, paired) {
      const line = /^\/?(?:assets\/[\w/.-]{1,80})?:\d{1,6}(?::\d{1,6})?$/.test(body.dong) ? body.dong : '';
      return write(paired ? 'paired' : 'stranger', ['lỗi', kindOf(ua, typeof body.app === 'boolean' ? body.app : null),
        /^v\d{1,4}$/.test(body.ban) ? body.ban : 'bản lạ', paired ? 'đã ghép' : 'chưa ghép', clean(body.loi, paired ? 160 : 100), line]);
    },
  };
}
