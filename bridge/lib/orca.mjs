// Gọi Orca CLI: không qua shell, bỏ danh tính phiên/bot, tối đa 4 lệnh cùng lúc, đo giờ.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Dữ liệu riêng của máy này: tệp đã gửi, sổ, cấu hình, điện thoại đã ghép. Không bao giờ vào git. Đổi chỗ bằng biến CTY_DU_LIEU. */
export const DATA = path.resolve(process.env.CTY_DU_LIEU || path.join(ROOT, '..', 'du-lieu'));
/** Thư mục dữ liệu của ứng dụng Orca. Mới kiểm trên Windows; macOS và Linux theo chỗ quen dùng của ứng dụng Electron. */
export const ORCA_HOME = path.join(process.env.APPDATA || (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config')), 'orca');
const MAX_PARALLEL = 4;

export function cleanEnv(source = process.env) {
  return Object.fromEntries(Object.entries(source).filter(([k]) => !/^(ORCA_|CLAUDE)/i.test(k)));
}

function findCli() {
  if (process.env.BRIDGE_ORCA_BIN) return process.env.BRIDGE_ORCA_BIN; // chỉ đường tới lệnh orca khi máy cài chỗ khác; cũng là CLI giả khi kiểm
  const installed = path.join(process.env.LOCALAPPDATA || '', 'Programs/orca/resources/bin/orca.exe');
  return fs.existsSync(installed) ? installed : 'orca';
}

// Lệnh chờ (agent wait) đi làn riêng để không giữ chỗ của lệnh đọc
const lanes = { main: { max: MAX_PARALLEL, active: 0, queue: [] }, wait: { max: 2, active: 0, queue: [] }, find: { max: 2, active: 0, queue: [] }, make: { max: 3, active: 0, queue: [] } }; // make: mở chat mới, tạo bản nháp (có thể mất nhiều phút)
const stats = new Map();

function slot(l) {
  if (l.active < l.max) { l.active++; return Promise.resolve(); }
  return new Promise(resolve => l.queue.push(resolve));
}
function release(l) {
  const next = l.queue.shift();
  if (next) next(); else l.active--;
}

export function commandStats() {
  return Object.fromEntries([...stats].map(([k, s]) => [k, { n: s.n, avgMs: Math.round(s.total / s.n), maxMs: s.max }]));
}

/** Trả { ok, json, result, error:{code,message,effectsApplied}, raw, ms }. Không bao giờ ném lỗi. */
export async function orca(args, { timeout = 20000, lane = 'main' } = {}) {
  await slot(lanes[lane]);
  const started = Date.now();
  try {
    const cli = findCli();
    const [file, argv] = cli.endsWith('.mjs') ? [process.execPath, [cli, ...args]] : [cli, args];
    const { err, stdout, stderr } = await new Promise(resolve => {
      execFile(file, argv, { env: cleanEnv(), cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, windowsHide: true, timeout },
        (err, stdout, stderr) => resolve({ err, stdout, stderr }));
    });
    const ms = Date.now() - started;
    const name = args.filter(a => !a.startsWith('-')).slice(0, args[1] === 'item' || args[1] === 'work' || args[2] === 'open' ? 3 : 2).join(' ');
    const s = stats.get(name) || { n: 0, total: 0, max: 0 };
    s.n++; s.total += ms; s.max = Math.max(s.max, ms); stats.set(name, s);
    if (process.env.BRIDGE_LOG) console.log(`[orca] ${name} ${ms}ms`);

    let json = null;
    try { json = JSON.parse(stdout); } catch { /* không phải JSON */ }
    if (!err && json?.ok) return { ok: true, json, result: json.result, ms, raw: stdout };
    const e = json?.error;
    return {
      ok: false, json, ms, raw: `${stdout}\n${stderr}`,
      error: {
        code: e?.code || (err?.killed ? 'timeout' : err?.code === 'ENOENT' ? 'cli_missing' : 'cli_failed'),
        message: e?.message || (err?.code === 'ENOENT' ? 'Không thấy lệnh orca trên máy này. Cài và mở Orca, hoặc xem thử bằng: node start.mjs --demo' : err?.killed ? 'Orca không trả lời kịp' : // không dùng err.message: nó chép cả dòng lệnh, tức cả chữ của tin
          (stderr?.trim() || `Orca CLI lỗi (mã ${err?.code ?? '?'})`).slice(0, 300)),
        // false = Orca xác nhận chưa làm gì; null = không rõ
        effectsApplied: e?.data?.effectsApplied ?? (err?.code === 'ENOENT' ? false : null),
      },
    };
  } finally {
    release(lanes[lane]);
  }
}
