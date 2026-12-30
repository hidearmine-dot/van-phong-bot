// Bot có hình tự thêm (assets/nhan-vat/<tên>/): đúng hình, đúng phòng, tới được bàn, xếp hàng được, không đổi màu. Chạy: node nhan-vat.test.cjs [pc|port]
const L=require('./lib.cjs'),{make,ck,until,bad}=require('./fake.cjs'),PH=require('./phone-lib.cjs'),tel=process.argv[2]==='port',SLUG='tac-ke-hoa',NAME='Tac ke hoa';
(async()=>{let f,w,b,p,errors;
const add=(i,name)=>{f.names[i]=name;f.s.bots.push({id:'b'+i,name,agent:'claude'});f.s.chatsOf[name]=[f.chat('c'+i,'Home',36e5,true)];f.s.itemsOf[name]=[];f.s.transcripts['c'+i]={entries:[{kind:'message',role:'assistant',text:'Chào sếp, em làm phần hình ảnh và ý tưởng.'}]};f.save();};
const both=x=>{f=x;add(12,NAME);add(13,'Ban hang moi');};
if(tel){w=await PH.world(both);const ph=await PH.phone(w);({b,p,errors}=ph);await w.admin({do:'on'});w.pipe();const {code}=await w.admin({do:'code'});await p.goto(code.link);await ph.tap('#go');await p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:20000});}
else{f=await make();both(f);({b,p,errors}=await L.start(f.url,1366,768,{seen:true}));}
await p.waitForFunction(()=>document.querySelectorAll('.face').length===14,{timeout:20000});await p.evaluate(()=>VanPhong.mode('day'));await p.waitForFunction(s=>GameAssets.img['own-'+s]&&GameAssets.img['do-'+s],{timeout:20000},SLUG);await L.sleep(1500);
const tag=tel?'iphone':'1366',shot=n=>p.screenshot({path:L.V+'/shots/'+tag+'-'+n+'.png'}),ev=(fn,...a)=>p.evaluate(fn,...a);
const d=await ev(s=>{const M=OfficeLayout,a=OfficeSimulator.byId.get(s),d=a.desk,q=OfficeSimulator.place(a),img=GameAssets.img,N=OfficeNavigation,box=k=>[k.x-53,k.y-34,k.x+53,k.y+2],x=(u,v)=>u[0]<v[2]&&v[0]<u[2]&&u[1]<v[3]&&v[1]<u[3],bs=BossVisits.beside(a);
  return {room:d.room,seat:d.seat,back:d.back,home:a.cell===a.home&&a.wanted==='desk'&&!q.moving,own:!!img['own-'+s]&&GameScene.bust(a).sheet===img['own-'+s],prop:!!img['do-'+s]&&d.prop==='do-'+s,
    clash:M.desks.filter(k=>k!==d&&x(box(k),box(d))).map(k=>k.g),stuff:M.furniture.filter(f=>f.solid&&x([f.x-f.solid,f.y-(f.depth??10),f.x+f.solid,f.y+1],box(d))).map(f=>f.k),
    paths:M.desks.filter(k=>!N.staticPath(N.snap(852,840),N.snap(k.seat.x,k.seat.y))).map(k=>k.g),beside:!!bs&&!!PlayerNavigation.path({x:852,y:852},bs),
    door:!!N.staticPath(N.snap(852,840),N.snap(1500,360)),name:Coordination.bySlug(s).name};},SLUG);
ck('ngồi phòng Truyền thông, quay mặt ra ngoài',d.room==='media'&&!d.back&&d.seat.x===1404&&d.home,JSON.stringify(d));
ck('dùng hình riêng và đồ trên bàn riêng',d.own&&d.prop);ck('bàn không chồng bàn khác hay đồ khác',!d.clash.length&&!d.stuff.length,JSON.stringify([d.clash,d.stuff]));
ck('mọi bàn vẫn tới được, sếp đứng cạnh được',!d.paths.length&&d.beside&&d.door,JSON.stringify(d.paths));ck('có tên',d.name===NAME);
const face=sel=>ev(sel=>[...document.querySelectorAll(sel)].map(i=>({src:i.getAttribute('src'),f:i.style.filter,ok:i.complete&&i.naturalWidth>0})),sel),mine=l=>l.length>0&&l.every(i=>i.src==='assets/nhan-vat/'+SLUG+'/chan-dung.png'&&!i.f&&i.ok);
ck('thanh dưới: chân dung riêng, không đổi màu',mine(await face(`.face[data-bot="${SLUG}"] img`)));
ck('bot chưa có hình mặc nhân vật dự bị, ngồi quay mặt ra',await ev(()=>{const a=OfficeSimulator.byId.get('ban-hang-moi'),i=document.querySelector('.face[data-bot="ban-hang-moi"] img');return !a.desk.back&&a.desk.room==='market'&&i.getAttribute('src')==='assets/du-bi/soc/chan-dung.png'&&!i.style.filter;}));
await ev(t=>{GameCamera.free={x:t?1440:1500,y:250};if(!t)GameCamera.zoom*=1.5;},tel);await L.sleep(2500);await shot('phong-truyen-thong');await ev(t=>{GameCamera.free=null;if(!t)GameCamera.zoom/=1.5;},tel);
await ev(s=>Hud.openBot(s),SLUG);await until(()=>p.$('#talk .bust img'));await L.sleep(tel?2500:3000);
ck('khung chat: đúng chân dung và phòng',mine(await face('#talk .bust img'))&&await ev(()=>/Phòng Truyền thông/.test(document.querySelector('#talk .name span').textContent)));await shot('khung-chat');await ev(()=>{Dialogue.close();Hud.closeSheet();});
ck('ghế ở Phòng sản phẩm: vẽ đúng hình',await ev(s=>{const x=document.createElement('canvas').getContext('2d'),used=[],real=x.drawImage.bind(x);x.drawImage=(im,...r)=>{used.push(im);real(im,...r);};GameScene.seated(x,OfficeSimulator.byId.get(s),60,90);return used.length===1&&used[0]===GameAssets.img['own-'+s];},SLUG));
await ev(s=>OfficeSimulator.gather([s,'truong-nhom']),SLUG);ck('vào họp ngồi được',await until(()=>ev(s=>{const a=OfficeSimulator.byId.get(s),q=OfficeSimulator.place(a);return !!q.seat&&/^sit-/.test(OfficeSimulator.pose(a,q,null));},SLUG),90000));
if(!tel){await ev(()=>{GameCamera.free={x:546,y:720};});await L.sleep(2000);await shot('hop');}await ev(()=>{OfficeSimulator.adjourn();GameCamera.free=null;});
f.ask(12,72,'c12',1000,'Sếp chọn giúp màu nào cho ảnh bìa?',['Đỏ','Xanh']);f.s.agents.push({orcaSessionId:'c12',kind:'chat',state:'waiting',workspace:NAME,updatedAt:Date.now()});f.save();
ck('đứng xếp hàng ở phòng sếp',await until(()=>ev(s=>{const a=OfficeSimulator.byId.get(s);return a.wanted==='director'&&!a.route&&a.cell===a.goal;},SLUG),90000));
ck('đứng đúng hình',await ev(s=>{const a=OfficeSimulator.byId.get(s);return GameScene.bust(a).sheet===GameAssets.img['own-'+s];},SLUG));
await ev(()=>{Boss.seat();Dialogue.close();GameCamera.free=null;});await L.sleep(1500);if(!tel)await ev(()=>{GameCamera.free={x:198,y:230};});else await ev(s=>{const q=OfficeSimulator.place(OfficeSimulator.byId.get(s));GameCamera.free={x:q.x,y:q.y};},SLUG);await L.sleep(1800);await shot('xep-hang-phong-sep');
await ev(()=>{GameCamera.free=null;Hud.bigMap();});await L.sleep(800);await shot('ban-do');
ck('không lỗi trên trang',!errors.length,JSON.stringify(errors.slice(0,3)));console.log(tag,'hỏng',bad());await b.close();tel?w.end():f.kill();process.exit(bad()?1:0);})().catch(e=>{console.log(e);process.exit(1)});
