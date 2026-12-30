// Tệp bot nhắc tới trong chat: mockup (::orca-visual), liên kết, đường dẫn. Trang chỉ mở được tệp mà cầu nối
// đã thấy trong một tin của bot, nằm trong thư mục cho phép và thuộc loại xem được. Không chạy tệp nào.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decodeText, json, sendFile } from './web.mjs';
import { DATA, ORCA_HOME } from './orca.mjs';

const MB = 1024 * 1024;
const KINDS = {
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image', avif: 'image', bmp: 'image',
  html: 'page', htm: 'page', pdf: 'pdf', md: 'text', txt: 'text', log: 'text', json: 'text', csv: 'table',
  mp4: 'video', webm: 'video', mov: 'video', xlsx: 'file', docx: 'file', pptx: 'file',
};
const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp',
  pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
};
const EXTS = Object.keys(KINDS).join('|');
const POSIX = process.platform !== 'win32';
/** Đường dẫn đầy đủ viết trần trong câu. Windows: có chữ ổ đĩa. macOS, Linux: bắt đầu bằng một dấu /, không dính vào chữ hay địa chỉ web đứng trước, và không nuốt sang đường dẫn kế tiếp. */
export const bareOf = posix => posix
  ? new RegExp(`(?<![\\p{L}\\p{N}_\`(<"'/.~%&@#+)\\]}-])/(?![/\\s])(?:(?!\\s/)[^\\n\`"<>|*?]){1,240}?\\.(?:${EXTS})(?!\\w|\\.\\w)`, 'giu')
  : new RegExp(`(?<![\\w\`(<"'/])[A-Za-z]:[\\\\/][^\\n\`"<>|*?]{1,240}?\\.(?:${EXTS})(?!\\w|\\.\\w)`, 'gi');
const BARE = bareOf(POSIX);
const unfile = s => s.replace(/^file:\/\/\//i, POSIX ? '/' : '');           // file:///C:/a -> C:/a; file:///home/a -> /home/a
const isFull = s => /^[A-Za-z]:[\\/]/.test(s) || POSIX && /^\/(?!\/)/.test(s);
const SECRET = /secret|credential|token|passw|mat[-_ ]?khau|private[-_ ]?key|id_rsa|api[-_ ]?key/i;
export const scratchOf = (root, chatId) => path.join(root, crypto.createHash('sha256').update(chatId).digest('hex').slice(0, 32));

// Biến màu Orca chèn vào mockup. Ở đây là bảng màu sáng, hợp với giấy trong game.
const THEME = `:root{color-scheme:light;--background:#fffdf6;--foreground:#2b1c14;--card:#fff;--card-foreground:#2b1c14;--popover:#fff;--popover-foreground:#2b1c14;--primary:#8a4a12;--primary-foreground:#fff;--secondary:#f4ead2;--secondary-foreground:#3a2418;--muted:#f4ead2;--muted-foreground:#6d5644;--accent:#ffe9b8;--accent-foreground:#3a2418;--destructive:#c9301c;--destructive-foreground:#fff;--border:#dcc398;--input:#dcc398;--ring:#b98a1f;--radius:10px;--font-sans:system-ui,"Segoe UI",sans-serif;--font-mono:Consolas,ui-monospace,monospace;--chart-1:#2563eb;--chart-2:#16a34a;--chart-3:#ea8a0c;--chart-4:#9333ea;--chart-5:#dc2626}html{background:var(--background);color:var(--foreground);font-family:var(--font-sans)}body{margin:10px}`;
// Báo chiều cao và bề rộng thật cho khung ngoài. Ngoài hai con số này trang không nói được gì với game.
// Khung Nhận hàng (le=1): trang không tự có lề thì chữ dính mép. Đo chữ sát mép nhất rồi thêm cho đủ 16px hai bên.
// Trang đã có lề, hoặc có nền tràn hết bề ngang (không tính thẻ bo góc), thì để nguyên.
export const EDGE = `<script>(()=>{let done=false;const fix=()=>{const b=document.body;if(done||!b)return;const W=document.documentElement.clientWidth;let n=0;for(const x of b.querySelectorAll('*')){if(++n>1500)break;const r=x.getBoundingClientRect();if(r.width<W*.96||r.left>2||r.height<8)continue;const c=getComputedStyle(x);if(parseFloat(c.borderTopLeftRadius)>3)continue;if(c.backgroundImage!=='none'||!/^(transparent|rgba\\(.*, 0\\))$/.test(c.backgroundColor)||/^(IMG|VIDEO|CANVAS|SVG)$/i.test(x.tagName))return;}let l=1e9,k=0;const t=document.createTreeWalker(b,4),g=document.createRange();while(t.nextNode()&&++k<3000){if(!t.currentNode.data.trim()||/^(SCRIPT|STYLE)$/.test(t.currentNode.parentNode.tagName))continue;g.selectNodeContents(t.currentNode);const r=g.getBoundingClientRect();if(r.width>1&&r.height>1&&r.right>0)l=Math.min(l,r.left+scrollX);}if(l>=14||l<-1)return;done=true;const c=getComputedStyle(b),add=16-Math.max(0,l),pl=parseFloat(c.paddingLeft),pr=parseFloat(c.paddingRight);b.style.boxSizing='border-box';b.style.paddingLeft=pl+add+'px';b.style.paddingRight=Math.max(pr,pl)+add+'px';};document.readyState==='loading'?addEventListener('DOMContentLoaded',fix):fix();addEventListener('load',()=>{fix();setTimeout(fix,400);});})()</script>`;
const TALL = `<script>(()=>{let was=0,wide=0,left=300;const over=()=>{const e=document.documentElement;let w=e.scrollWidth,n=0;for(const x of document.body.querySelectorAll('*')){if(++n>800)break;if(x.clientWidth>200&&x.scrollWidth>x.clientWidth+4&&/auto|scroll/.test(getComputedStyle(x).overflowX))w=Math.max(w,innerWidth+x.scrollWidth-x.clientWidth);}return w;};const tell=()=>{const b=document.body;if(!b)return;const r=document.createRange();r.selectNodeContents(b);const c=getComputedStyle(b),h=Math.ceil(Math.max(r.getBoundingClientRect().bottom+(parseFloat(c.paddingBottom)||0),b.getBoundingClientRect().bottom)+scrollY+(parseFloat(c.marginBottom)||0));const w=over();if(h>0&&(Math.abs(h-was)>1||w!==wide)&&left-->0){was=h;wide=w;parent.postMessage({cao:h,rong:w},'*');}};const go=()=>{const o=new ResizeObserver(tell);o.observe(document.body);for(const n of document.body.children)o.observe(n);tell();};document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();addEventListener('load',tell);addEventListener('click',()=>setTimeout(tell,60));setInterval(tell,1500);})()</script>`;
const CDN = ['https://cdn.jsdelivr.net', 'https://unpkg.com', 'https://cdnjs.cloudflare.com', 'https://esm.sh'], FONT = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

export function createSeenFiles({ scratchRoot = path.join(ORCA_HOME, 'chat-scratch'), rootsFile, roots } = {}) {
  const key = crypto.randomBytes(32), seen = new Map(), memo = new Map();
  const outputs = path.join(os.homedir(), 'Documents', 'outputs');
  const base = roots ?? [path.join(os.homedir(), 'orca', 'workspaces'), outputs];
  const real = p => { try { return fs.realpathSync.native(p); } catch { return null; } };
  let extra = [], extraAt = -1;
  function allowed(home) {
    try { const at = fs.statSync(rootsFile).mtimeMs; if (at !== extraAt) { extraAt = at; extra = JSON.parse(fs.readFileSync(rootsFile, 'utf8')).filter(x => typeof x === 'string' && path.isAbsolute(x)); } } catch { /* không có thêm thư mục */ }
    return [home, scratchRoot, ...base, ...extra].filter(Boolean).map(real).filter(Boolean);
  }
  /** Đường dẫn thật nếu tệp được phép xem, hoặc null. */
  function permit(file, home) {
    if (!/^[A-Za-z]:[\\/]/.test(file) && !file.startsWith('/')) return null;
    if (file.startsWith('//') || /[:\0]/.test(file.slice(2))) return null;                      // ổ mạng, luồng phụ của NTFS
    const at = real(file);
    if (!at || SECRET.test(path.basename(at))) return null;
    // kho của game nằm trong chat-scratch nhưng giữ khoá điện thoại và sổ gửi: chỉ cho xem phần media
    if ([DATA, rootsFile && path.dirname(rootsFile)].some(d => { const r = d && real(d), rel = r && path.relative(r, at); return rel && !rel.startsWith('..') && !path.isAbsolute(rel) && rel.split(path.sep)[0] !== 'media'; })) return null;
    const inside = allowed(home).some(r => {
      const rel = path.relative(r, at);
      return rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !rel.split(path.sep).some(s => s.startsWith('.') || s === 'node_modules');
    });
    if (!inside) return null;
    const st = fs.statSync(at);
    return st.isFile() ? { file: at, size: st.size, v: Math.trunc(st.mtimeMs).toString(36) } : null;
  }

  const extOf = f => path.extname(f).slice(1).toLowerCase();
  function resolve(raw, { chatId, home, base: near }) { // near: chỗ làm của worker, chỉ để hiểu đường dẫn ngắn; vẫn phải qua permit
    let s = raw.trim().replace(/^<|>$/g, '').replace(/#L?\d+(?:-L?\d+)?$/, '').replace(/(\.\w{2,5}):\d+(?::\d+)?$/, '$1');
    if (/%[0-9a-f]{2}/i.test(s)) try { s = decodeURIComponent(s); } catch { /* để nguyên */ }
    s = unfile(s).replace(/^\/(?=[A-Za-z]:[\\/])/, '');
    if (!KINDS[extOf(s)] || s.length > 300) return null;
    if (/^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/')) return permit(s, home);
    if (/^[a-z]+:/i.test(s) || s.startsWith('\\') || s.split(/[\\/]/).includes('..')) return null;
    for (const dir of [near, home, scratchOf(scratchRoot, chatId), outputs]) { const hit = dir && permit(path.join(dir, s), home); if (hit) return hit; }
    return null;
  }

  /** Các tệp được nhắc trong một tin của bot. src là đúng đoạn chữ trong tin, để trang biết đặt vào đâu. */
  function refs(text, ctx) {
    const plain = text.replace(/^\s*(```|~~~)[\s\S]*?^\s*\1.*$/gm, ''), found = new Map();
    const note = (src, raw, title) => {
      if (found.has(src) || found.size >= 24) return;
      const k = `${ctx.chatId}|${raw}`;
      let hit = memo.get(k);
      if (!hit || Date.now() - hit.at > 5000) { memo.set(k, hit = { at: Date.now(), got: resolve(raw, ctx) }); if (memo.size > 3000) memo.delete(memo.keys().next().value); }
      // mockup: đúng thư mục hình của chat này, không theo đường tắt ra chỗ khác
      const got = title !== undefined && hit.got && path.dirname(hit.got.file) !== real(scratchOf(scratchRoot, ctx.chatId)) ? null : hit.got;
      if (!got) { if (title !== undefined) found.set(src, { src, kind: 'page', name: title || raw, missing: true }); return; }
      const id = crypto.createHmac('sha256', key).update(`${ctx.chatId}|${got.file}`).digest('hex').slice(0, 24), ext = extOf(got.file);
      seen.delete(id); seen.set(id, { file: got.file, ext, home: ctx.home });
      if (seen.size > 5000) seen.delete(seen.keys().next().value);
      found.set(src, { src, id, kind: KINDS[ext], ext, name: title || path.basename(got.file), size: got.size, v: got.v });
    };
    for (const m of plain.matchAll(/^::orca-visual\{(.*)\}[ \t]*$/gm)) {
      const file = /\bfile="([\w.-]+\.html)"/.exec(m[1])?.[1];
      if (file) note(m[0].trim(), path.join(scratchOf(scratchRoot, ctx.chatId), file), (/\btitle="([^"]{0,160})"/.exec(m[1])?.[1] ?? file).trim());
    }
    for (const m of plain.matchAll(/\]\((<[^>\n]+>|[^)\n]{3,300})\)/g)) { const u = m[1].replace(/^<|>$/g, ''); if (!/^(?:https?|item|mailto):/i.test(u)) note(u, u); }
    for (const m of plain.matchAll(/`([^`\n]{3,260})`/g)) note(m[1].trim(), m[1]);
    for (const m of plain.matchAll(BARE)) note(m[0], m[0]);
    return [...found.values()];
  }

  function find(id) { // kiểm lại lúc mở: tệp có thể đã đổi hoặc bị thay bằng đường tắt
    const s = typeof id === 'string' ? seen.get(id) : null;
    const now = s && permit(s.file, s.home);
    return now && now.file === s.file ? { ...s, ...now, kind: KINDS[s.ext], name: path.basename(s.file) } : null;
  }

  const gone = (req, res) => json(req, res, 404, { ok: false, error: 'Tệp không còn, hoặc không thuộc chỗ được xem' });
  function serve(req, res, q) {
    const f = find(q.id);
    if (!f || f.kind === 'page' && q.dl === undefined) return gone(req, res);
    const show = ['image', 'video', 'pdf'].includes(f.kind) && q.dl === undefined;
    sendFile(req, res, { file: f.file, type: show ? MIME[f.ext] : 'application/octet-stream', etag: `"${f.v}-${f.size}"`, download: show ? null : f.name, pdf: show && f.kind === 'pdf' });
  }

  /** Trang HTML bot làm: nguồn riêng (sandbox), không mạng, không gọi được API, chỉ nhúng được trong game.
   *  flow: đặt trong dòng chat, trang tự báo chiều cao; 100vh đổi thành số cố định để khung không lớn mãi. */
  function page(req, res, q) {
    const f = find(q.id);
    if (!f || f.kind !== 'page') return gone(req, res);
    if (f.size > 4 * MB) return json(req, res, 413, { ok: false, error: 'Trang nặng quá' });
    let left = 16 * MB, count = 0;
    const dir = path.dirname(f.file), kept = new Map();
    const inline = raw => {
      if (kept.has(raw)) return kept.get(raw);
      let s = raw.replace(/&amp;/g, '&'), out = null;
      try { s = decodeURIComponent(s); } catch { /* để nguyên */ }
      s = unfile(s).replace(/[?#].*$/, '');
      const abs = isFull(s), type = KINDS[extOf(s)] === 'image' && MIME[extOf(s)]; // như Orca: chỉ ảnh
      if (type && (abs || !/^(?:[a-z][\w+.-]*:|\/|\\)/i.test(s))) {
        const at = permit(abs ? s : path.join(dir, s), f.home);
        if (at && (abs || !path.relative(dir, at.file).startsWith('..')) && at.size <= 8 * MB && at.size <= left && count < 32) {
          left -= at.size; count++;
          out = `data:${type};base64,${fs.readFileSync(at.file).toString('base64')}`;
        }
      }
      kept.set(raw, out);
      return out;
    };
    let html = decodeText(fs.readFileSync(f.file));
    html = html.replace(/(["'(])([^"'()<>\n]{1,400}?\.(?:png|jpe?g|gif|webp|avif|bmp|svg))(?=["')])/gi, (all, open, ref) => { const d = inline(ref); return d ? open + d : all; });
    if (q.flow !== undefined) html = html.replace(/\b100[dsl]?vh\b/g, '640px');
    const style = `<meta charset="utf-8"><style>${THEME}</style>${q.le !== undefined ? EDGE : ''}${q.flow !== undefined ? TALL : ''}`, spot = /<head[^>]*>/i.exec(html) ?? /<html[^>]*>/i.exec(html) ?? /^\s*<!doctype[^>]*>/i.exec(html);
    html = spot ? html.slice(0, spot.index + spot[0].length) + style + html.slice(spot.index + spot[0].length) : style + html;
    // Như Orca: trang có ảnh trên máy thì không được nối ra kho thư viện ngoài
    const net = count ? [] : CDN, font = count ? [] : FONT;
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', ["sandbox allow-scripts", "default-src 'none'", ['script-src', "'unsafe-inline'", 'data:', ...net].join(' '), ['style-src', "'unsafe-inline'", 'data:', ...net, ...font].join(' '),
      'img-src data:', ['font-src', 'data:', ...net, ...font].join(' '), "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "frame-ancestors 'self'"].join('; '));
    const body = Buffer.from(html);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
    res.end(body);
  }

  return { refs, find, serve, page };
}
