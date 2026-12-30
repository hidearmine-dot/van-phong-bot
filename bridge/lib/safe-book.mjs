// Một sổ JSON nhỏ: ghi trọn rồi mới thay, tệp hỏng thì báo và không bao giờ ghi đè.
import fs from 'node:fs';
import path from 'node:path';
import { putFile } from './put-file.mjs';

export function createSafeBook({ file, blank, good = () => true, name }) {
  function read() {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { raw: blank(), error: null }; }
    try { const raw = { ...blank(), ...JSON.parse(text.replace(/^\uFEFF/, '')) }; if (!good(raw)) throw new Error('hỏng'); return { raw, error: null }; } catch { return { raw: blank(), error: `${name} (${path.basename(file)}) bị hỏng. Chưa ghi gì vào tệp đó.` }; }
  }
  /** fn sửa thẳng vào sổ; trả false thì thôi không ghi. */
  function change(fn) {
    const { raw, error } = read();
    if (error) return { ok: false, error };
    if (fn(raw) === false) return { ok: true, raw };
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); putFile(file, JSON.stringify(raw, null, 1)); return { ok: true, raw }; } catch { return { ok: false, error: `Máy tính không ghi được ${name.toLowerCase()}` }; }
  }
  return { read, change };
}
