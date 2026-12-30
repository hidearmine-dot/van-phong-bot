// Bot mới tự nhận nhân vật dự bị. Chạy: node du-bi.test.cjs [pc|port]
const L=require('./lib.cjs'),{make,ck,until,bad}=require('./fake.cjs'),PH=require('./phone-lib.cjs'),fs=require('fs'),tel=process.argv[2]==='port';
(async()=>{let f,w,b,p,errors,ph;
const add=(i,name)=>{f.names[i]=name;f.s.bots.push({id:'b'+i,name,agent:'claude'});f.s.chatsOf[name]=[f.chat('c'+i,'Home',36e5,true)];f.s.itemsOf[name]=[];f.s.transcripts['c'+i]={entries:[{kind:'message',role:'assistant',text:'Chào sếp, em mới vào. Sếp giao việc đầu tiên nhé.'}]};};
const drop=i=>{f.s.bots=f.s.bots.filter(x=>x.id!=='b'+i);};
if(tel){w=await PH.world(x=>{f=x;f.quen();add(12,'Ban hang moi');});ph=await PH.phone(w);({b,p,errors}=ph);await w.admin({do:'on'});w.pipe();const {code}=await w.admin({do:'code'});await p.goto(code.link);await ph.tap('#go');}
else{f=await make();f.quen();add(12,'Ban hang moi');f.save();({b,p,errors}=await L.start(f.url,1366,768,{seen:true}));}
const url=tel?ph.url:f.url,ready=()=>p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:20000}),tag=tel?'iphone':'1366';
const ev=(fn,...a)=>p.evaluate(fn,...a),shot=n=>p.screenshot({path:L.V+'/shots/'+tag+'-'+n+'.png'}),count=n=>p.waitForFunction(n=>document.querySelectorAll('.face').length===n,{timeout:100000,polling:500},n);
const who=slug=>ev(s=>{const a=OfficeSimulator.byId.get(s);if(!a)return null;const c=a.desk.art,b=Coordination.bySlug(s),i=document.querySelector('.face[data-bot="'+s+'"] img'),q=OfficeSimulator.place(a);
  return {src:i?.getAttribute('src'),f:i?.style.filter,nv:c?.dir.split('/')[2],hue:a.desk.hue,room:a.desk.room,back:a.desk.back,stand:a.desk.stand??null,x:q.x,y:q.y,home:a.cell===a.home&&!q.moving,fresh:Newcomers.fresh(b),loaded:!!GameAssets.img[c?.img]};},slug);
const loaded=()=>ev(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('assets/du-bi/')).map(n=>n.split('du-bi/')[1]));
const follow=async(slug,n,z=1.6)=>{await ev((s,z,t)=>{window.__z=GameCamera.zoom;if(!t)GameCamera.zoom*=z;GameCamera.free=null;GameCamera.focus=()=>OfficeSimulator.place(OfficeSimulator.byId.get(s));},slug,z,tel);await L.sleep(n);};
const unfollow=()=>ev(()=>{GameCamera.focus=null;GameCamera.zoom=window.__z;});
await ready();await ev(()=>VanPhong.mode('day'));await count(13);const S='ban-hang-moi';
let a=await who(S);ck('một bot mới: nhận sóc, có chữ Mới, chân dung đúng, không đổi màu',a.nv==='soc'&&a.fresh&&a.src==='assets/du-bi/soc/chan-dung.png'&&!a.f,JSON.stringify(a));
ck('vừa mở game: người mới đang đi từ cửa vào',!a.home&&a.y>600,JSON.stringify(a));await follow(S,900);await shot('moi-buoc-vao');
ck('tới bàn, quay mặt ra ngoài',await until(async()=>(await who(S)).home,60000));a=await who(S);ck('ngồi bàn phòng Nghiên cứu, không quay lưng',a.room==='market'&&a.back===false&&a.loaded,JSON.stringify(a));await L.sleep(1500);await shot('moi-ngoi-ban');await unfollow();
ck('chỉ tải hình của người đang dùng',(await loaded()).every(n=>n.startsWith('soc/')),JSON.stringify(await loaded()));
await ev(s=>Hud.openBot(s),S);await until(()=>p.$('#talk .bust img'));await L.sleep(2500);ck('bấm vào thì chat như mọi bot',await ev(()=>document.querySelector('#talk .bust img').getAttribute('src')==='assets/du-bi/soc/chan-dung.png'&&/giao việc đầu tiên/.test(document.querySelector('#talk').innerText)));await shot('moi-khung-chat');await ev(()=>{Dialogue.close();Hud.closeSheet();});
if(!tel){
  // năm người: đủ bốn hình rồi dùng lại đổi màu
  for(const [i,n] of [[13,'Giao hang'],[14,'Kho hang'],[15,'Lam kem'],[16,'Phap che']])add(i,n);f.save();await count(17);
  const five=[];for(const s of [S,'giao-hang','kho-hang','lam-kem','phap-che'])five.push(await who(s));
  ck('năm bot mới: soc, canh-cut, vet, rua, người thứ năm dùng lại một hình và đổi màu',five.slice(0,4).map(x=>x.nv).join()==='soc,canh-cut,vet,rua'&&five.slice(0,4).every(x=>/du-bi/.test(x.src)&&!x.f)&&five[4].hue>0&&/hue-rotate/.test(five[4].f),JSON.stringify(five.map(x=>[x.nv,x.hue,x.src])));
  ck('cả năm đi tới chỗ, đều quay mặt ra',await until(()=>ev(()=>OfficeSimulator.actors.filter(a=>a.i>=12).every(a=>!a.route&&(a.cell===a.home||a.wanted==='lounge'))),120000)&&five.every(x=>x.back===false),JSON.stringify(five.map(x=>x.back)));
  await ev(()=>{window.__z=GameCamera.zoom;GameCamera.zoom*=.62;GameCamera.focus=()=>({x:1330,y:250});});await L.sleep(3000);await shot('bon-nguoi-du-bi');await unfollow();
  // mở lại, máy thứ hai: cùng người
  const before=JSON.stringify(five.map(x=>[x.nv,x.hue]));const same=async q=>JSON.stringify(await q.evaluate(()=>['ban-hang-moi','giao-hang','kho-hang','lam-kem','phap-che'].map(s=>(({art,hue})=>[art?.dir.split('/')[2],hue])(OfficeLayout.deskBy[s]))))===before;
  await p.goto(url);await ready();await count(17);ck('mở lại vẫn đúng người, đã vào rồi thì ngồi sẵn',await same(p)&&(await who(S)).home);
  const two=await L.start(f.url,1366,768,{seen:true});await two.p.waitForFunction(()=>document.querySelectorAll('.face').length===17,{timeout:20000});ck('máy thứ hai thấy giống',await same(two.p));await two.b.close();
  // mất nối, danh sách trống
  f.s.down=true;f.save();await until(()=>ev(()=>!Coordination.link.connected),40000);await L.sleep(1500);ck('mất nối: không ai bị coi là đã xoá',await ev(()=>OfficeSimulator.actors.filter(a=>a.i>=12).length===5));
  f.s.down=false;const all=f.s.bots;f.s.bots=[];f.save();await L.sleep(70000);ck('danh sách trống: không ai rời đi',await ev(()=>OfficeSimulator.actors.filter(a=>a.i>=12).length===5));
  f.s.bots=all;f.save();await until(()=>ev(()=>Coordination.link.connected&&Coordination.bots.length===17),90000);ck('nối lại vẫn đúng người',await same(p));
  // xoá rồi thêm
  drop(13);f.save();await count(16);ck('bot bị xoá: rời công ty',!(await who('giao-hang'))&&await ev(()=>OfficeSimulator.actors.length===16&&!OfficeLayout.deskBy['giao-hang']));
  add(17,'Thiet ke');f.save();await count(17);a=await who('thiet-ke');ck('người sau nhận hình vừa trả và chỗ vừa trống',a.nv==='canh-cut'&&!a.hue&&a.back===false&&a.stand===null,JSON.stringify(a));
  // hết bàn: đứng, vẫn thấy và bấm được
  for(let i=18;i<22;i++)add(i,'Bot thu '+i);f.save();await count(21);await L.sleep(1000);
  const st=await ev(()=>OfficeSimulator.actors.filter(a=>a.i>=12).map(a=>({s:a.slug,stand:a.desk.stand??null,open:!!OfficeNavigation.staticPath(OfficeNavigation.snap(852,840),a.home),clear:OfficeLayout.clear(OfficeNavigation.point(a.home).x,OfficeNavigation.point(a.home).y)})));
  ck('hết bàn thì đứng, ai cũng tới được chỗ mình',st.length===9&&st.filter(x=>x.stand!==null).length===2&&st.every(x=>x.open&&x.clear),JSON.stringify(st));
  ck('mọi bàn vẫn thông',await ev(()=>OfficeLayout.desks.every(d=>OfficeNavigation.staticPath(OfficeNavigation.snap(852,840),OfficeNavigation.snap(d.seat.x,d.seat.y)))));
  const s=st.find(x=>x.stand!==null).s;await until(()=>ev(s=>{const a=OfficeSimulator.byId.get(s);return !a.route;},s),120000);await follow(s,2500,1.2);await shot('het-ban-dung');
  ck('người đứng bấm được',await ev(s=>{const q=OfficeSimulator.place(OfficeSimulator.byId.get(s)),c=GameCamera.screen(q.x,q.y-30);return GameScene.pick(c.x,c.y)?.bot===s;},s));await unfollow();
  // sau 24 giờ, và đã có hình riêng
  await ev(()=>{const real=Date.now;Date.now=()=>real()+25*3600e3;});ck('sau 24 giờ hết chữ Mới',await ev(()=>Coordination.bots.every(b=>!Newcomers.fresh(b))));await p.goto(url);await ready();
}else{await ev(()=>{Boss.seat();GameCamera.free=null;});}
ck('không lỗi trên trang',!errors.filter(e=>!/503|502|Failed to load/.test(e)).length,JSON.stringify(errors.slice(0,3)));console.log(tag,'hỏng',bad());await b.close();tel?w.end():f.kill();process.exit(bad()?1:0);})().catch(e=>{console.log(e);process.exit(1)});
