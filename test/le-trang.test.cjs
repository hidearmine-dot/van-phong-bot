// Trang bot làm trong khung Nhận hàng: không tự có lề thì thêm khoảng 16px, đã có lề hoặc nền tràn mép thì giữ nguyên. node le-trang.test.cjs
const L=require('./lib.cjs'),{ck,bad}=require('./fake.cjs'),{pathToFileURL}=require('url');(async()=>{
const {EDGE}=await import(pathToFileURL(L.V+'/bridge/lib/seen-files.mjs').href),{b,p}=await L.start('file:///'+L.GAME+'/index.html',900,600,{seen:true});
const left=async(body,css='')=>{const q=await b.newPage();await q.setViewport({width:700,height:500});await q.setContent('<!doctype html><html><head><style>html{background:#fffdf6}body{margin:10px}</style>'+EDGE+'<style>'+css+'</style></head><body>'+body+'</body></html>',{waitUntil:'load'});await L.sleep(600);const r=await q.evaluate(()=>{const g=document.createRange(),n=document.querySelector('.t').firstChild;g.selectNodeContents(n);const a=g.getBoundingClientRect(),b=document.querySelector('.r')?.getBoundingClientRect();return {l:Math.round(a.left),r:b?Math.round(innerWidth-b.right):null,pad:document.body.style.paddingLeft,over:document.documentElement.scrollWidth>innerWidth};});await q.close();return r;};
const is=(n,r,l,pad)=>ck(n,Math.abs(r.l-l)<=1&&!!r.pad===pad&&!r.over,JSON.stringify(r));
is('margin 0: chữ cách mép 16',await left('<h1 class="t">Báo cáo</h1><p class="r">Dòng chữ</p>','*{margin:0}'),16,true);
is('body có màu nền nhưng không lề: vẫn thêm',await left('<h2 class="t">Báo cáo</h2>','body{margin:0;background:#eee}'),16,true);
is('lề mặc định 10: cho đủ 16',await left('<p class="t">Báo cáo</p>'),16,true);
is('đã có lề 24: giữ nguyên',await left('<main class="t">Báo cáo</main>','body{margin:0;padding:24px}'),24,false);
is('khung giữa có lề riêng: giữ nguyên',await left('<main><p class="t">Báo cáo</p></main>','body{margin:0}main{max-width:500px;margin:auto}'),100,false);
is('nền màu tràn mép: giữ nguyên',await left('<header><b class="t">Báo cáo</b></header><p>Thân</p>','body{margin:0}header{background:#246;color:#fff;padding:20px 6px}'),6,false);
is('nền chuyển màu tràn mép: giữ nguyên',await left('<section><b class="t">Báo cáo</b></section>','body{margin:0}section{background:linear-gradient(#fff,#ddd);padding:20px 4px}'),4,false);
is('thẻ bo góc rộng hết khung, tiêu đề dính mép: vẫn thêm',await left('<h2 class="t">Khung</h2><div class="r" style="background:#111;border-radius:14px;padding:20px">x</div>','body{margin:0}'),16,true);
{const r=await left('<table class="r" style="width:100%"><tr><td class="t">Báo cáo</td></tr></table>','body{margin:0;width:100%}');ck('bảng rộng hết khung: lề hai bên bằng nhau, không tràn ngang',Math.abs(r.r-(r.l-3))<=1&&r.l===16&&!r.over,JSON.stringify(r));}
console.log('hỏng',bad());await b.close();process.exit(bad()?1:0);})().catch(e=>{console.log(e);process.exit(1);});
