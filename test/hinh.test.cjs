// Bộ hình v6: chỗ đi tới được, bấm trúng từng bot (kể cả đang họp, ngồi quay lưng), sếp ngồi bàn, thiếu hình ngoài trời vẫn chạy, dung lượng.
const L=require('./lib.cjs'),F=require('./fake.cjs'),{ck,until}=F,path=require('path');
(async()=>{
const {b,p,errors}=await L.start(null,1366,768,{seen:true}),ev=(f,...a)=>p.evaluate(f,...a);await ev(()=>GameAssets.outdoors);
const reach=await ev(()=>{const M=OfficeLayout,N=OfficeNavigation,P=PlayerNavigation,out=[],start=N.snap(852,840),seen=new Set([start]);for(const c of seen)for(const n of N.edges[c])seen.add(n);
 const at=(n,x,y)=>{const c=N.snap(x,y),q=N.point(c);if(!seen.has(c)||Math.hypot(q.x-x,q.y-y)>13)out.push(n);};
 for(const d of M.desks)at(d.g,d.seat.x,d.seat.y);for(const [k,l] of Object.entries(M.slots))l.forEach(([x,y],i)=>at(k+i,x,y));
 for(const [n,q] of [['sếp',M.boss],['bảng',M.board.use],['việc cũ',M.pile.use]])if(!P.clear(q.x,q.y)||!P.path({x:852,y:1235},q))out.push(n);
 if(M.meetingSeats.length!==M.slots.meeting.length)out.push('ghế họp');return out;});
ck('Bàn, chỗ chờ, ghế họp, khu nghỉ, chỗ sếp đều đi tới được',!reach.length,reach);
const go=n=>ev(n=>{for(let i=0;i<n;i++)OfficeSimulator.advance(100);},n);
const picks=()=>ev(async()=>{const S=OfficeSimulator,G=GameScene,C=GameCamera,miss=[];S.paused=true;for(const a of S.actors){const q=S.place(a);C.focus=null;C.free={x:q.x,y:q.y};for(let i=0;i<60;i++)C.update(.05,Boss);G.draw(0,Effects.time);const s=C.screen(q.x,q.y-34),hit=G.pick(s.x,s.y);if(hit?.bot!==a.slug)miss.push(a.slug+'>'+JSON.stringify(hit));}S.paused=false;C.free=null;return miss;});
await ev(()=>{const st={},l=['ask','work','work','work','rest','work','ask','wait','ask','work','work','rest'];OfficeSimulator.actors.forEach((a,i)=>st[a.slug]={status:l[i],since:i+1});VanPhong.setState(null,st);});await go(400);
let m=await picks();ck('Bấm trúng cả 12 bot khi làm, nghỉ, chờ sếp',!m.length,m);
await ev(()=>{const S=OfficeSimulator;S.handoff(S.byId.get('do-thi-truong'),S.byId.get('cham-soc-khach'));});await until(async()=>{await go(10);return ev(()=>OfficeSimulator.meeting?.until>0);});await L.sleep(1100);
const pose=()=>ev(()=>['do-thi-truong','cham-soc-khach'].map(s=>{const S=OfficeSimulator,a=S.byId.get(s);return S.pose(a,S.place(a));}));await until(async()=>(await pose()).every(x=>/^sit/.test(x)),20000);const sit=await pose();ck('Họp: một bot ngồi nhìn ra, một bot ngồi quay lưng',sit.join()==='sit-south,sit-north',sit);
m=await picks();ck('Bấm trúng cả bot đang ngồi họp',!m.length,m);
const back=await ev(()=>{const S=OfficeSimulator,a=S.byId.get('tho-may'),p=S.place(a);return [S.pose(a,p),S.pose(a,p,'south')];});ck('Bàn quay lưng: làm thì nhìn vào máy, nói chuyện thì quay ra',back.join()==='type-north,sit-south',back);
await ev(()=>{GameCamera.free=null;Boss.place(OfficeLayout.boss);GameCamera.snap(Boss);});await L.sleep(200);
const desk=await ev(()=>GameCamera.screen(200,170));await p.mouse.click(desk.x,desk.y);ck('Bấm bàn Giám đốc: sếp vào ghế ngồi',await until(()=>ev(()=>Boss.view().seated)));
await p.keyboard.down('s');await L.sleep(700);await p.keyboard.up('s');const up=await ev(()=>({v:Boss.view().seated,y:Boss.y,ok:PlayerNavigation.clear(Boss.x,Boss.y)}));ck('Bấm phím đi: sếp đứng dậy rồi mới bước, không kẹt trong bàn',!up.v&&up.y>185&&up.ok,JSON.stringify(up));
const gait=await ev(()=>{const c=[0,0,0,0];for(let d=0;d<38;d+=.5){Boss.moving=true;Boss.distance=d;Boss.heading='east';c[+Boss.pose().at(-1)]++;}Boss.moving=false;return c;});ck('Hướng Đông: hai khung giống nhau lướt nhanh hơn khung co chân',gait[0]<gait[1]&&gait[2]<gait[3],gait);
ck('Không lỗi trang',!errors.filter(e=>!/manifest|ERR_FAILED/.test(e)).length,errors);await b.close();
// thiếu hình ngoài trời: trong nhà vẫn dùng được
const f=await F.make(),b2=await L.pp.launch({executablePath:L.CH.path,headless:true,defaultViewport:{width:393,height:760,deviceScaleFactor:2,hasTouch:true,isMobile:true}}),p2=await b2.newPage();
let block=true,sum=0;const c=await p2.createCDPSession(),ids=new Map();await c.send('Network.enable');c.on('Network.responseReceived',e=>ids.set(e.requestId,e.response.url));c.on('Network.loadingFinished',e=>{if(!/^data:/.test(ids.get(e.requestId)||'data:'))sum+=e.encodedDataLength;});
await p2.setRequestInterception(true);p2.on('request',r=>block&&/art\/(ngoai|phone\/(dat|mai|mat))/.test(r.url())?r.abort():r.continue());await p2.evaluateOnNewDocument(()=>localStorage.setItem('van-phong-vao-cua','1'));
await p2.goto(f.url+'&phone=1');ck('Hình ngoài trời chưa về: vẫn vào được công ty',await until(()=>p2.evaluate(()=>document.getElementById('loading').hidden&&!GameAssets.img.roof)));
await p2.evaluate(()=>{Lighting.mode='day';Boss.place({x:852,y:1090});});ck('Ra sân lúc chưa có mái: không trắng, không lỗi',await until(()=>p2.evaluate(()=>GameScene.roof===0&&GameCamera.y>1000&&GameScene.canvas.getContext('2d').getImageData(20,20,1,1).data[1]>120)));
block=false;ck('Có mạng lại thì tự nạp nốt sân và mái',await until(()=>p2.evaluate(()=>!!GameAssets.img.roof&&!!GameAssets.img.ground),15000));await L.sleep(600);
ck('Điện thoại tải lần đầu dưới 4 MB',sum<4*1048576&&sum>1048576,(sum/1048576).toFixed(2));console.log('    tải lần đầu',(sum/1048576).toFixed(2),'MB');
await b2.close();f.kill();process.exit(F.bad()?1:0);})().catch(e=>{console.error(e);process.exit(1);});
