// Chỉ ĐỌC Tailscale: tên máy, tài khoản của máy này, và đường vào đã bật đúng chưa. Không bao giờ tự bật hay tắt.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function findCli() {
  if (process.env.BRIDGE_TAILSCALE_BIN) return process.env.BRIDGE_TAILSCALE_BIN; // giả khi kiểm
  const installed = path.join(process.env.ProgramFiles || 'C:/Program Files', 'Tailscale/tailscale.exe');
  return fs.existsSync(installed) ? installed : 'tailscale';
}

function read(args) {
  const cli = findCli();
  const [file, argv] = cli.endsWith('.mjs') ? [process.execPath, [cli, ...args]] : [cli, args];
  return new Promise(resolve => execFile(file, argv, { encoding: 'utf8', timeout: 8000, windowsHide: true, maxBuffer: 16 << 20 }, (err, out) => {
    try { resolve(err ? null : JSON.parse(out)); } catch { resolve(null); }
  }));
}

/** Tên máy và tài khoản chủ của chính máy này. */
export async function identity() {
  const s = await read(['status', '--json']);
  const host = s?.Self?.DNSName?.replace(/\.$/, '').toLowerCase(), owner = s?.User?.[s?.Self?.UserID]?.LoginName;
  if (s?.BackendState !== 'Running' || !host || !owner || s.Self.Tags?.length) return null;
  return { host, owner };
}

export const target = cfg => `http://127.0.0.1:${cfg.port}/${cfg.key}`;
export const command = cfg => `tailscale serve --bg --https=443 ${target(cfg)}`;

/** ready | missing | other (cổng 443 đang trỏ chỗ khác) | funnel (đang mở ra internet) | unknown */
export async function tunnel(cfg) {
  const s = await read(['serve', 'status', '--json']);
  if (!s) return 'unknown';
  const sets = [s, ...Object.values(s.Foreground ?? {})], ours = `:${cfg.port}`;
  let found = 'missing';
  for (const set of sets) for (const [at, web] of Object.entries(set.Web ?? {})) for (const [mount, h] of Object.entries(web.Handlers ?? {})) {
    const mine = !!h.Proxy && h.Proxy.includes(ours);
    if (mine && sets.some(x => x.AllowFunnel?.[at])) return 'funnel';
    if (at.toLowerCase() !== `${cfg.host}:443` || mount !== '/') continue;
    found = h.Proxy?.replace(/\/$/, '') === target(cfg) ? 'ready' : 'other';
  }
  return found;
}
