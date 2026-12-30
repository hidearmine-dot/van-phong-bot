// Ghi trọn tệp rồi mới đổi tên, nên không ai đọc phải tệp viết dở.
import fs from 'node:fs';

const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Windows không cho thay tệp đúng lúc có chương trình khác (bot, trình diệt virus) đang đọc: thử lại, tối đa khoảng nửa giây. */
export function putFile(file, text) {
  fs.writeFileSync(file + '.moi', text);
  for (let i = 0; ; i++) try { fs.renameSync(file + '.moi', file); return; } catch (e) { if (i >= 60 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; nap(1 + i % 16); }
}
