'use strict';
/* Giữ khung game (trang, mã, hình) trên điện thoại. KHÔNG BAO GIỜ giữ /api hay nội dung chat.
   Mã và kiểu dáng có dấu ?b= của đúng bản đó. Trang mới chỉ được giữ khi đủ mọi tệp của nó, nên bản cũ và bản mới không trộn nhau. */
const BOX='van-phong-khung-3';
const NOTE='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Văn phòng bot</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#9fcb62;color:#3a2418;font:600 17px/1.4 -apple-system,sans-serif}main{max-width:350px;margin:16px;padding:22px;text-align:center;background:#fff6df;border:3px solid #4a2e1f;border-radius:14px}h1{margin:0;font-size:23px}a{display:block;margin-top:12px;padding:13px;font-size:19px;color:inherit;text-decoration:none;background:#f9c100;border:3px solid #4a2e1f;border-radius:12px}a+a{background:#fff}</style></head><body><main id="cho"><h1>Chưa nối được với máy ở công ty</h1><p>Xem máy tính có đang bật game không, và Tailscale trên điện thoại có đang bật không.</p><a href="/">Thử lại</a><a href="/ghep?lai=1">Ghép lại</a></main></body></html>';
const note=()=>new Response(NOTE,{status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==BOX)await caches.delete(k);await self.clients.claim();})()));
const fit=res=>res.ok&&!res.redirected&&res.type==='basic';
const keep=async(req,res)=>{if(fit(res)){const copy=res.clone();await (await caches.open(BOX)).put(req,copy);}return res;};
const busy=new Map();
/** Tệp có dấu bản: lấy từ kho, chưa có thì tải đúng một lần dù trang và phần giữ khung cùng cần. */
async function stamped(u){
  const box=await caches.open(BOX),old=await box.match(u);if(old)return old;
  if(!busy.has(u))busy.set(u,fetch(u).then(async r=>{if(fit(r))await box.put(u,r.clone());return r;}).finally(()=>busy.delete(u)));
  return (await busy.get(u)).clone();
}
async function keepShell(res){
  const box=await caches.open(BOX),html=await res.clone().text(),list=[...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\?b=\w+)"/g)].map(m=>new URL('/'+m[1],location.origin).href);
  if(!list.length)return;
  await Promise.all(list.map(async u=>{if(!fit(await stamped(u)))throw new Error('thiếu tệp');}));
  await box.put('/',res);
  const now=new Set(list);for(const r of await box.keys())if(new URL(r.url).searchParams.has('b')&&!now.has(r.url))await box.delete(r);
}
async function page(e,url){
  const old=url.pathname==='/'?await caches.match('/'):null;
  const stop=new AbortController(),net=fetch(e.request,{signal:stop.signal}).then(res=>{if(fit(res)&&res.headers.get('X-Cty-Khung'))e.waitUntil(keepShell(res.clone()).catch(()=>{}));return res;});
  e.waitUntil(net.catch(()=>{}));
  const res=await Promise.race([net.catch(()=>null),new Promise(ok=>setTimeout(ok,old?3500:12000,null))]);
  if(res&&res.status<500)return res;
  if(!old)stop.abort();                    // yêu cầu treo mà để đó thì lần Thử lại phải xếp hàng sau nó
  return old??note();
}
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return;
  if(req.mode==='navigate'){if(/^\/(ghep)?$/.test(url.pathname))e.respondWith(page(e,url));return;}
  if(/^\/(ghep|pairing)/.test(url.pathname)||url.pathname.includes('/phone/pairing'))return;
  if(url.searchParams.has('b')){e.respondWith(stamped(req.url));return;}      // đúng bản rồi, không cần hỏi lại
  e.respondWith((async()=>{
    const old=await caches.match(req),net=()=>fetch(req).then(res=>keep(req,res));
    if(!old)return net();
    if(/\.(png|webp|svg|jpg)$/.test(url.pathname)){e.waitUntil(net().catch(()=>{}));return old;}   // hình: dùng ngay bản có sẵn, lặng lẽ lấy bản mới
    try{const res=await net();return res.status<500?res:old;}catch{return old;}
  })());
});
