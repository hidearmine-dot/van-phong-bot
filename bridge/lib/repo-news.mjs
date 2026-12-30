// Hàng mới ở kho mã: gh (GitHub, chỉ đọc) và git log (kho không có GitHub). Nhớ 15 phút, chỉ chạy khi có người mở trang.
// Đọc lỗi thì ok:false, không bao giờ trả danh sách rỗng như thể không có gì.
import { execFile } from 'node:child_process';
import { cleanEnv } from './orca.mjs';

const KEEP = 15 * 60e3, AGAIN = 60e3, DAY = 24 * 3600e3, SEP = '\x1f';
const exec = (file, args, opt = {}) => new Promise((ok, no) => execFile(file, args, { env: { ...cleanEnv(), GIT_OPTIONAL_LOCKS: '0', GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0' }, encoding: 'utf8', maxBuffer: 16 << 20, windowsHide: true, timeout: 20000, ...opt }, (e, out) => (e ? no(e) : ok(out))));
const script = bin => (file, args, opt) => (bin ? exec(process.execPath, [bin, file, ...args], opt) : exec(file, args, opt)); // công cụ giả khi kiểm

export function createRepoNews({ run = script(process.env.BRIDGE_REPO_BIN), keep = KEEP } = {}) {
  const cache = new Map(), flights = new Map(); // khoá -> { at, ok, prs|commits, last }

  async function github(repo) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('tên repo lạ');
    const ask = (state, n) => run('gh', ['pr', 'list', '-R', repo, '--state', state, '--limit', String(n), '--json', 'number,title,state,isDraft,createdAt,mergedAt,url']).then(t => JSON.parse(t));
    const all = (await Promise.all([ask('open', 50), ask('merged', 50)])).flat();
    const prs = all.map(p => ({ repo, number: p.number, title: String(p.title), state: p.state, draft: !!p.isDraft, createdAt: Date.parse(p.createdAt), mergedAt: Date.parse(p.mergedAt) || null, url: /^https:\/\/github\.com\//.test(p.url) ? p.url : `https://github.com/${repo}/pull/${p.number}` }));
    return { prs, last: Math.max(0, ...prs.map(p => p.mergedAt ?? 0)) || null };
  }
  async function local(dir) {
    const git = (...a) => run('git', ['-C', dir, ...a]);
    let branch = 'HEAD';
    for (const b of ['main', 'master']) try { await git('rev-parse', '--verify', '--quiet', 'refs/heads/' + b); branch = b; break; } catch { /* thử nhánh khác */ }
    const rows = (await git('log', branch, '-80', '--no-merges', `--format=%h${SEP}%cI${SEP}%an${SEP}%s`)).split('\n').filter(Boolean).map(l => l.split(SEP)).filter(r => r[2] !== 'Orca'); // bỏ điểm lưu tự động của Orca
    const commits = rows.map(([id, at, , ...t]) => ({ id, at: Date.parse(at), title: t.join(' ') }));
    return { commits: commits.filter(c => Date.now() - c.at < 30 * DAY), last: commits[0]?.at ?? null };
  }
  function refresh(key, fn) {
    if (!flights.has(key)) flights.set(key, fn().then(r => cache.set(key, { at: Date.now(), ok: true, ...r }), () => cache.set(key, { ...cache.get(key), at: Date.now() - keep + AGAIN, ok: false }))
      .finally(() => flights.delete(key)));
    return flights.get(key);
  }
  /** Tin của một dự án. Đã có bản cũ thì trả ngay và làm mới phía sau; chưa có gì thì chờ tối đa wait. */
  return async function newsOf(p, wait = 8000) {
    const jobs = [...p.kho.map(r => ['gh:' + r, () => github(r)]), ...(!p.kho.length && p.git ? [['git:' + p.git, () => local(p.git)]] : [])];
    if (!jobs.length) return null;
    const first = [];
    for (const [key, fn] of jobs) if (!cache.has(key) || Date.now() - cache.get(key).at > keep) { const f = refresh(key, fn); if (!cache.has(key)) first.push(f); }
    if (first.length) { let t; await Promise.race([Promise.all(first), new Promise(ok => { t = setTimeout(ok, wait); })]); clearTimeout(t); }
    const got = jobs.map(([k]) => cache.get(k)), last = Math.max(0, ...got.map(g => g?.last ?? 0)) || null;
    // lần này đọc lỗi: không đưa số cũ ra như số mới
    return { ok: got.every(g => g?.ok), at: Math.min(...got.map(g => g?.at ?? 0)), prs: got.flatMap(g => (g?.ok && g.prs) || []), commits: got.flatMap(g => (g?.ok && g.commits) || []), last };
  };
}
