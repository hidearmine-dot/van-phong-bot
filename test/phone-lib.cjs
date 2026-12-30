// Tailscale Serve giả (HTTPS, tự đặt tiêu đề danh tính như bản thật) + điện thoại giả lập iPhone 11 Pro Max.
const L=require('./lib.cjs'),{make}=require('./fake.cjs'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),https=require('https'),net=require('net'),{execFileSync}=require('child_process');
const HOST='may-cong-ty.mang-thu.ts.net',OWNER='chu@thu.test';exports.HOST=HOST;
const free=()=>new Promise(ok=>{const s=net.createServer().listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>ok(port));});});
exports.world=async(setup=()=>{},more={})=>{
  const phonePort=await free(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'ctyv3-')),ts=path.join(dir,'ts.json'),key=path.join(dir,'k.pem'),crt=path.join(dir,'c.pem');
  execFileSync(process.env.OPENSSL||(process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl'),['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',crt,'-days','2','-subj','/CN='+HOST,'-addext','subjectAltName=DNS:'+HOST],{stdio:'ignore'});
  const say=serve=>fs.writeFileSync(ts,JSON.stringify({status:{BackendState:'Running',Self:{DNSName:HOST+'.',UserID:7},User:{7:{LoginName:OWNER}}},serve}));say({});
  Object.assign(process.env,{BRIDGE_TAILSCALE_BIN:L.V+'/bridge/fake/fake-tailscale.mjs',FAKE_TAILSCALE_FILE:ts});
  const f=await make({phonePort,...more});setup(f);f.save();
  const w={f,login:OWNER,down:false,bytes:0,hits:[],phonePort},cfg=()=>JSON.parse(fs.readFileSync(f.dir+'/bridge/.data/phone.json','utf8'));
  w.cfg=cfg;w.pipe=()=>say({Web:{[HOST+':443']:{Handlers:{'/':{Proxy:`http://127.0.0.1:${phonePort}/${cfg().key}`}}}}});   // như người dùng đã chạy lệnh
  const srv=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(crt)},(q,r)=>{
    if(w.down==='treo')return;if(w.down){r.writeHead(502);return r.end();}
    if(w.hook&&w.hook(q,r,()=>pass(q,r)))return;pass(q,r);
  });
  const pass=(q,r)=>{
    const headers={...q.headers,'x-forwarded-host':q.headers.host,'x-forwarded-proto':'https','x-forwarded-for':'100.101.1.2','tailscale-user-login':w.login};w.hits.push(q.method+' '+q.url);
    const p=http.request({host:'127.0.0.1',port:phonePort,method:q.method,path:'/'+cfg().key+q.url,headers},a=>{r.writeHead(a.statusCode,a.headers);a.on('data',c=>w.bytes+=c.length);a.pipe(r);});p.on('error',()=>{r.writeHead(502);r.end();});q.pipe(p);
  };
  w.port=await free();await new Promise(ok=>srv.listen(w.port,'127.0.0.1',ok));
  const dead=[];srv.on('connection',s=>{dead.push(s);});w.cut=()=>{w.closed=true;srv.close();dead.forEach(s=>s.destroy());};
  w.admin=async body=>{const u=new URL(f.url),r=await fetch(u.origin+'/api/phone',{method:'POST',headers:{'content-type':'application/json',origin:u.origin,'x-bridge-token':u.searchParams.get('k')},body:JSON.stringify(body)});return r.json();};
  w.end=()=>{srv.close();dead.forEach(s=>s.destroy());f.kill();};return w;
};
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
exports.phone=async(w,{land=false}={})=>{
  const pp=L.pp;
  const size=land?{width:896,height:414}:{width:414,height:896};
  const b=await pp.launch({executablePath:L.CH.path,headless:true,args:[...L.CH.args,'--ignore-certificate-errors',`--host-resolver-rules=MAP ${HOST}:443 127.0.0.1:${w.port}`]});
  const p=await b.newPage(),errors=[];await p.setUserAgent(UA);await p.setViewport({...size,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:land});
  // bàn phím ảo giả: đổi chiều cao vùng còn thấy, đúng cách Safari iOS báo cho trang
  await p.evaluateOnNewDocument(()=>{const real=window.visualViewport,fake=new EventTarget();let cut=0;Object.defineProperties(fake,{height:{get:()=>innerHeight-cut},width:{get:()=>innerWidth},offsetTop:{get:()=>0},scale:{get:()=>1}});Object.defineProperty(window,'visualViewport',{get:()=>fake});window.__keyboard=n=>{cut=n;fake.dispatchEvent(new Event('resize'));};real?.addEventListener('resize',()=>fake.dispatchEvent(new Event('resize')));});
  p.on('pageerror',e=>errors.push('PAGE '+e.stack));p.on('console',m=>{if(m.type()==='error')errors.push('CON '+m.text());});
  const tap=async s=>{const h=typeof s==='string'?await p.waitForSelector(s,{timeout:8000}):s,r=await h.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
  return {b,p,errors,tap,url:'https://'+HOST+'/'};
};
exports.enter=async(w,ph,n=12)=>{await w.admin({do:'on'});w.pipe();const {code}=await w.admin({do:'code'});await ph.p.goto(code.link);await ph.tap('#go');await ph.p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:20000});await ph.p.waitForFunction(n=>document.querySelectorAll('.face').length===n,{timeout:15000},n);};
