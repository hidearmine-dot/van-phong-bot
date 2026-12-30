// Văn phòng của người lạ: 1, 5, 16 bot với tên lạ, không có tệp cấu hình nào. node bot-la.test.cjs [1|5|16] [phone]   SHOTS=<thư mục> để chụp
const L=require('./lib.cjs'),{make,ck,until,bad}=require('./fake.cjs'),PH=require('./phone-lib.cjs'),fs=require('fs'),n=Number(process.argv[2]||5),tel=process.argv[3]==='phone',SHOTS=process.env.SHOTS;
const NAMES=['Zorblax','Ông Kẹ 7','mr. 猫','🦊 Fox','QUẢN GIA','a','Bot số 1','Bot số 2','x_y-z','Ñandú','Cô Ba Bán Hàng','Rất là dài tên của một con bot nọ','123','e-mail','Tí <b>đậm</b>','Tèo'].slice(0,n);
(async()=>{
const old={names:NAMES,office:null,book:null};let f,w,ph,b,p,errors;
if(tel){w=await PH.world(x=>{f=x;},old);ph=await PH.phone(w);await PH.enter(w,ph,n);({b,p,errors}=ph);}else{f=await make(old);({b,p,errors}=await L.start(f.url,1366,768,{seen:true}));}
const seats=()=>p.evaluate(()=>OfficeSimulator.actors.map(a=>[a.slug,a.desk.x+','+a.desk.y,(a.desk.art?.dir??a.desk.look)+'/'+a.desk.hue]).sort());
ck('đủ bot, ai cũng có bàn riêng',await until(async()=>(await seats()).length===n&&await p.evaluate(n=>document.querySelectorAll('.face').length===n,n),15000),JSON.stringify(await seats()));
const at=await seats();ck('không ai trùng bàn, không ai trùng hình và màu',new Set(at.map(x=>x[1])).size===n&&new Set(at.map(x=>x[2])).size===n,JSON.stringify(at));
ck('tên hiện đúng như trong Orca, không thành mã',await p.evaluate(names=>{const all=OfficeSimulator.actors.map(a=>a.slug);return all.length===names.length&&!document.querySelector('.face b b,.name b b');},NAMES));
if(SHOTS){await L.sleep(1500);await p.screenshot({path:`${SHOTS}/la-${n}-${tel?'iphone':'1366'}.png`});}
const slugs=at.map(x=>x[0]);let opened=0;for(const s of slugs){await p.evaluate(s=>Hud.openBot(s),s);if(await until(()=>p.evaluate(s=>Dialogue.slug===s&&/Trả lời của/.test(document.getElementById('talk').innerText),s),6000))opened++;await p.evaluate(()=>{Dialogue.close();Hud.closeSheet();});}
ck('mở được chat của từng bot',opened===n,opened+'/'+n);
await p.evaluate(s=>Hud.openBot(s),slugs[0]);await until(()=>p.$('#talk textarea'));await p.focus('#talk textarea');await p.keyboard.type('chào bạn');
if(tel)await p.evaluate(()=>[...document.querySelectorAll('#talk button')].find(x=>/^Gửi$/.test(x.textContent.trim())||x.classList.contains('send'))?.click());else await p.keyboard.press('Enter');
ck('gửi được một tin, đúng một lần',await until(()=>f.sends().length===1)&&(await L.sleep(400),f.sends().length===1)&&/chào bạn/.test(f.sends()[0][3]),JSON.stringify(f.sends()));await p.evaluate(()=>{Dialogue.close();Hud.closeSheet();});
f.ask(0,9,'c0',6e4,'Chọn màu nào?',['Đỏ','Xanh']);f.s.agents=[{orcaSessionId:'c0',kind:'chat',state:'waiting',workspace:f.names[0],updatedAt:Date.now()}];f.save();
ck('bot có câu hỏi thì vào phòng chờ hoặc hỏi tại bàn',await until(()=>p.evaluate(()=>OfficeSimulator.actors.filter(a=>a.status==='needs').length===1),20000));
ck('sổ dự án tự tạo với một dự án đầu tiên',await until(()=>fs.existsSync(f.dir+'/bridge/.data/du-an.json')&&JSON.parse(fs.readFileSync(f.dir+'/bridge/.data/du-an.json','utf8')).duAn.length===1));
ck('máy tự tạo tệp cấu hình để sửa, và sổ chỗ ngồi',fs.existsSync(f.dir+'/bridge/.data/van-phong.json')&&Object.keys(JSON.parse(fs.readFileSync(f.dir+'/bridge/.data/cho-ngoi.json','utf8'))).length===n);
await p.reload();await p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:20000});await until(async()=>(await seats()).length===n,15000);ck('tải lại trang: cùng bàn, cùng hình',JSON.stringify(await seats())===JSON.stringify(at));
if(n>1&&!tel){const file=f.dir+'/bridge/.data/van-phong.json',c=JSON.parse(fs.readFileSync(file,'utf8'));c.bot={[NAMES[0]]:{ten:'Bác Tư',phong:'giam-doc',hinh:'gau'}};c.congTy={ten:'Nhà Cú'};fs.writeFileSync(file,JSON.stringify(c));
await p.reload();await p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:20000});
ck('sửa tệp cấu hình rồi tải lại: đúng tên, phòng, hình',await until(()=>p.evaluate(()=>{const a=OfficeSimulator.byId.get('zorblax');return !!a&&OfficeLayout.looks[a.desk.look]==='gau'&&OfficeLayout.roomAt(a.desk.seat.x,a.desk.seat.y).id==='director'&&[...document.querySelectorAll('.face')].some(x=>/Bác Tư/.test(x.title+x.innerText+x.getAttribute('aria-label')));}),15000),await p.evaluate(()=>{const a=OfficeSimulator.byId.get('zorblax');return JSON.stringify([a?.desk.look,document.querySelector('.face')?.outerHTML.slice(0,300)]);}));}
ck('không lỗi trên trang',!errors.length,JSON.stringify(errors.slice(0,3)));console.log(n,tel?'iphone':'pc','hỏng',bad());await b.close();tel?w.end():f.kill();process.exit(bad()?1:0);})().catch(e=>{console.log(e);process.exit(1)});
