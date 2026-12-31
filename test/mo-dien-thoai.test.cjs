// Mở game trên điện thoại không bao giờ được trắng. node mo-dien-thoai.test.cjs [ghep|cham|hong|tat|doi-ban|ban-cu|nhat-ky] [webkit]
// ban-cu: nâng từ một bản cũ thật lúc mạng chậm, cần BAN_CU=<thư mục game của bản đó>, không có thì bỏ qua.
// Mặc định dùng Chrome có sẵn. Thêm "webkit" thì cần PLAYWRIGHT=<thư mục node_modules/playwright> (npm install playwright ở một thư mục ngoài kho).
const L=require('./lib.cjs'),P=require('./phone-lib.cjs'),{ck,until,bad}=require('./fake.cjs'),fs=require('fs'),path=require('path'),http=require('http'),net=require('net');
const args=process.argv.slice(2),WK=args.includes('webkit'),only=args.find(a=>a!=='webkit'),URL0='https://'+P.HOST+'/';
const ICON=()=>Object.defineProperty(navigator,'standalone',{configurable:true,get:()=>true});
async function open(w,{icon=false}={}){
  let b,p,off=()=>{};const errors=[];
  if(WK){
    const {webkit,devices}=require(process.env.PLAYWRIGHT||'playwright'),px=http.createServer();   // WebKit không có host-resolver-rules nên đi qua proxy nhỏ
    px.on('connect',(q,s)=>{const c=net.connect(w.port,'127.0.0.1',()=>{s.write('HTTP/1.1 200 OK\r\n\r\n');c.pipe(s);s.pipe(c);});c.on('error',()=>s.destroy());s.on('error',()=>c.destroy());});
    await new Promise(r=>px.listen(0,'127.0.0.1',r));b=await webkit.launch({proxy:{server:'http://127.0.0.1:'+px.address().port}});off=()=>px.close();
    const c=await b.newContext({...devices['iPhone 14'],ignoreHTTPSErrors:true});if(icon)await c.addInitScript(ICON);p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  }else{const ph=await P.phone(w);({b,p}=ph);if(icon)await p.evaluateOnNewDocument(ICON);ph.errors.length=0;p.on('pageerror',e=>errors.push(e.message));}
  const k={p,errors,go:u=>p.goto(u||URL0,{timeout:16000}).catch(()=>{}),start:u=>{p.goto(u||URL0,{timeout:40000}).catch(()=>{});},
    text:()=>p.evaluate(()=>document.body?.innerText||'').catch(()=>''),has:(re,ms=9000)=>until(async()=>re.test(await k.text()),ms),
    painted:()=>p.evaluate(()=>performance.getEntriesByType('paint').find(x=>x.name==='first-contentful-paint')?.startTime??null).catch(()=>null),
    in:(ms=20000)=>until(()=>p.evaluate(()=>!!window.VanPhong&&document.getElementById('loading').hidden).catch(()=>false),ms),
    press:t=>p.evaluate(t=>{const n=[...document.querySelectorAll('button,a')].find(x=>x.textContent.includes(t));n?.click();return !!n;},t).catch(()=>false),
    shell:()=>until(()=>p.evaluate(async()=>!!(await caches.match('/'))).catch(()=>false),15000),
    async pair(){const {code}=await w.admin({do:'code'});await p.evaluate(c=>{const i=document.getElementById('code');i.value=c;i.oninput();document.getElementById('go').click();},code.text);},
    close:async()=>{await b.close();off();}};
  return k;
}
const slow=(w,re,ms)=>{w.hook=(q,r,pass)=>re.test(q.url)&&(setTimeout(pass,ms),true);};
const logOf=w=>{try{return fs.readFileSync(w.f.dir+'/bridge/.data/loi-dien-thoai.txt','utf8');}catch{return '';}};
const T={
  async ghep(w){
    const k=await open(w,{icon:true});await k.go();
    ck('biểu tượng chưa ghép: tới trang ghép, có câu giải thích',await k.has(/Biểu tượng này cần ghép riêng một lần/)&&/Tạo mã ghép/.test(await k.text())&&k.p.url().endsWith('/ghep'));
    await k.pair();ck('ghép xong vào được game',await k.in());ck('không có lỗi script',!k.errors.length,k.errors.join('\n'));ck('vào rồi thì không còn tấm báo kẹt',!(await k.p.$('#stuck')));
    await k.go(URL0+'ghep?lai=1');ck('máy đã ghép vẫn mở lại được trang ghép',await k.has(/Ghép điện thoại này/)&&w.cfg().devices.length===1);
    await k.go();ck('không ghép lại thì vẫn vào được như cũ',await k.in());await k.close();
    const s=await open(w);await s.go();ck('mở bằng Safari: không nhắc chuyện biểu tượng',await s.has(/Ghép điện thoại này/)&&!/cần ghép riêng/.test(await s.text()));await s.close();
  },
  async cham(w){
    const k=await open(w);slow(w,/pairing\.css/,12000);k.start();await L.sleep(2500);
    const a=await k.painted();ck('trang ghép: kiểu dáng chưa về vẫn thấy chữ',a!==null&&a<2000,a);ck('trang ghép: quá 8 giây có câu báo và nút',await k.has(/Mạng đang chậm[\s\S]*Thử lại/,8500));
    ck('trang ghép: tải xong thì tấm báo tự mất',await until(()=>k.p.evaluate(()=>!document.getElementById('stuck')&&!!window.OpenWatch).catch(()=>false),9000));
    slow(w,/receiving\.css/,14000);await k.pair();await until(()=>k.p.url()===URL0);await L.sleep(3000);
    const g=await k.painted();ck('game: kiểu dáng chưa về vẫn thấy chữ',g!==null&&g<2500&&/Đang mở cửa/.test(await k.text()),g);
    ck('game: quá 8 giây có câu báo, nút Thử lại và Ghép lại',await k.has(/Mạng đang chậm[\s\S]*Thử lại[\s\S]*Ghép lại/,9000));
    {const v=await k.in(),s=await k.p.evaluate(()=>document.getElementById('stuck')?.innerText);ck('game: cuối cùng vẫn vào, tấm báo tự mất',v&&!s,v+' '+s+' '+(await k.text()).slice(0,200)+k.errors);}await k.close();
  },
  async hong(w){
    const k=await open(w);await k.go();await k.pair();await k.in();await k.close();
    const n=await open(w);w.hook=(q,r)=>/scene\.js/.test(q.url)&&(r.writeHead(200,{'content-type':'text/javascript'}),r.end('const = 1;'),true);
    await n.go();await n.pair();ck('mã hỏng: có câu báo và nút, không đợi mãi',await n.has(/Game gặp lỗi khi mở[\s\S]*Thử lại[\s\S]*Ghép lại/,9000));
    ck('lỗi về tới nhật ký, có tên tệp và dòng',await until(()=>/lỗi \| .* \| v20 \| đã ghép \| .*\| \/assets\/scene\.js:1/.test(logOf(w)),4000),logOf(w));
    w.hook=null;await n.press('Thử lại');ck('sửa xong bấm Thử lại là vào',await n.in());await n.close();
  },
  async tat(w){
    const k=await open(w,{icon:true});await k.go();ck('đã đăng ký giữ khung ngay từ trang ghép',await until(()=>k.p.evaluate(()=>!!navigator.serviceWorker.controller),9000));
    w.down=true;await k.go();ck('chưa ghép, cầu nối tắt (502): có câu và nút',await k.has(/Chưa nối được với máy ở công ty[\s\S]*Thử lại[\s\S]*Ghép lại/));
    w.down='treo';await k.p.evaluate(()=>{window.__cu=1;});k.start();ck('chưa ghép, cầu nối treo: có câu và nút',await until(()=>k.p.evaluate(()=>!!document.getElementById('cho')&&!window.__cu).catch(()=>false),17000));
    w.down=false;await k.press('Thử lại');ck('cầu nối bật lại, bấm Thử lại là tới trang ghép',await k.has(/cần ghép riêng/));
    await k.pair();await k.in();await k.go();await k.in();ck('đã giữ đủ khung game',await k.shell());
    w.down=true;await k.go();ck('đã ghép, cầu nối tắt: vẫn mở game, có nút thử lại và ghép lại',await k.in()&&await k.has(/Không nối được với máy ở công ty[\s\S]*thử lại[\s\S]*Ghép lại/i));
    w.down=false;ck('bật lại thì tự nối',await until(()=>k.p.evaluate(()=>OrcaLink.status.connected),12000));
    w.cut();await k.go();ck('mất hẳn đường tới máy: vẫn mở và báo rõ',await k.in()&&await k.has(/Không nối được/,12000));await k.close();
  },
  async 'doi-ban'(w){
    const g=w.f.dir+'/game';try{fs.rmdirSync(g);}catch{fs.unlinkSync(g);}fs.cpSync(L.GAME,g,{recursive:true});       // bản chép riêng để đổi thử
    const k=await open(w);await k.go();await k.pair();await k.in();await k.go();await k.in();await k.shell();
    // bản mới: đổi tên một tệp và tệp khác cần tới tên mới
    fs.renameSync(g+'/assets/effects.js',g+'/assets/effects-moi.js');fs.writeFileSync(g+'/index.html',fs.readFileSync(g+'/index.html','utf8').replace('assets/effects.js','assets/effects-moi.js'));
    slow(w,/^\/$/,5000);k.errors.length=0;await k.go();ck('trang mới về chậm: vào bằng trọn bản cũ, không trộn',await k.in()&&!k.errors.length&&!(await k.p.$('script[src*="effects-moi"]')),k.errors.join('\n'));
    w.hook=null;await L.sleep(3500);await k.go();ck('lần sau: trọn bản mới',await k.in()&&!k.errors.length&&!!(await k.p.$('script[src*="effects-moi"]')),k.errors.join('\n'));
    await k.shell();await L.sleep(1500);const b=await k.p.evaluate(async()=>{const o=new Set();for(const n of await caches.keys())for(const r of await (await caches.open(n)).keys()){const v=new URL(r.url).searchParams.get('b');if(v)o.add(v);}return o.size;});ck('kho chỉ giữ một bản',b===1,b);await k.close();
  },
  async 'ban-cu'(w){
    if(!process.env.BAN_CU){console.log('    (bỏ qua: chưa có BAN_CU)');return;}
    const g=w.f.dir+'/game',boxes=()=>k.p.evaluate(async()=>(await caches.keys()).join()),now=/const BOX='([^']+)'/.exec(fs.readFileSync(L.GAME+'/sw.js','utf8'))[1];fs.rmdirSync(g);fs.cpSync(process.env.BAN_CU,g,{recursive:true});
    const k=await open(w,{icon:true});await k.go();await k.pair();await k.in();await k.go();await k.in();ck('đã giữ khung bản cũ',await k.shell()&&await boxes()!==now,await boxes());
    fs.rmSync(g,{recursive:true,force:true});fs.cpSync(L.GAME,g,{recursive:true});slow(w,/^\/$/,5000);k.errors.length=0;await k.go();ck('đổi sang bản mới, mạng chậm: không trắng, không lỗi',await k.in()&&!k.errors.length&&/\S/.test(await k.text()),k.errors.join('\n'));
    w.hook=null;await L.sleep(4000);await k.go();ck('lần sau: vào trọn bản mới, không lỗi',await k.in()&&!k.errors.length&&await k.p.evaluate(()=>!!window.Council&&!!window.Newcomers&&!!window.KidDesk),k.errors.join('\n'));
    ck('kho của bản cũ đã dọn',await until(async()=>await boxes()===now,9000));await k.close();
  },
  async 'nhat-ky'(w){
    const k=await open(w,{icon:true});await k.go();await k.has(/Ghép điện thoại/);ck('mở từ biểu tượng khi chưa ghép có trong nhật ký',await until(()=>/mở \| iPhone.*chưa ghép, chuyển sang trang ghép/.test(logOf(w)),3000));
    await k.pair();await k.in();await k.p.evaluate(()=>localStorage.setItem('cty-thu','1'));
    await k.p.evaluate(()=>{const giu=()=>localStorage.setItem('cty-dang-mo','choi '+Date.now());addEventListener('pagehide',giu);document.addEventListener('visibilitychange',giu);});await k.go();   // giả như bị iOS tắt ngang
    ck('lần trước tắt đột ngột thì có ghi',await until(()=>/Lần trước tắt đột ngột khi đang chơi/.test(logOf(w)),5000),logOf(w));
    const {code}=await w.admin({do:'code'});ck('nhật ký không có mã ghép, tên máy, khoá',![code.text,P.HOST,w.cfg().key,'chu@thu'].some(x=>logOf(w).includes(x)));await k.close();
  },
};
(async()=>{for(const n of only?[only]:Object.keys(T)){console.log('--',n,WK?'(WebKit)':'(Chrome)');const w=await P.world();try{await w.admin({do:'on'});w.pipe();await T[n](w);}catch(e){ck(n+' chạy trọn',false,e.stack);}finally{w.end();}}
console.log('MỞ ĐIỆN THOẠI hỏng',bad());process.exit(bad()?1:0);})();
