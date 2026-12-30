'use strict';
/* Giữ khung game (trang, mã, hình) trên điện thoại. KHÔNG BAO GIỜ giữ /api hay nội dung chat. */
const BOX='van-phong-khung-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==BOX)await caches.delete(k);await self.clients.claim();})()));
const keep=async(req,res)=>{if(res.ok&&!res.redirected&&res.type==='basic')await (await caches.open(BOX)).put(req,res.clone());return res;};
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||/^\/(ghep|pairing)/.test(url.pathname)||url.pathname.includes('/phone/pairing'))return;
  const image=/\.(png|webp|svg|jpg)$/.test(url.pathname);
  e.respondWith((async()=>{
    const old=await caches.match(req,{ignoreSearch:true});
    const net=fetch(req).then(res=>keep(req,res));
    if(!old)return net;
    if(image){e.waitUntil(net.catch(()=>{}));return old;}                    // hình: dùng ngay bản có sẵn, lặng lẽ lấy bản mới
    const late=new Promise(ok=>setTimeout(ok,3500,null));net.catch(()=>{});    // mã: ưu tiên bản mới, mạng chậm quá thì dùng bản có sẵn
    try{const res=await Promise.race([net,late]);return res&&res.status<500?res:old;}catch{return old;}
  })());
});
