// Tủ sách nghề. Cầu nối thật, Orca giả, sách mẫu. node tu-sach.test.cjs [pc|port|land]
const L=require('./lib.cjs'),{ck,until,bad,make}=require('./fake.cjs'),P=require('./phone-lib.cjs'),fs=require('fs'),path=require('path');
const mode=process.argv[2]||'pc',tel=mode==='port'||mode==='land',tag={pc:'1366',port:'iphone',land:'iphone-ngang'}[mode];
const setup=f=>{Object.assign(f.s,{launchMany:true,unique:true,says:{}});};
(async()=>{
let f,w,b,p,errors,tap;
if(tel){w=await P.world(setup);f=w.f;const ph=await P.phone(w,{land:mode==='land'});({b,p,errors,tap}=ph);await P.enter(w,ph);}
else{f=await make();setup(f);f.save();({b,p,errors}=await L.start(f.url,1366,768,{seen:true}));tap=async s=>(typeof s==='string'?await p.waitForSelector(s,{timeout:8000,visible:true}):s).click();}
fs.mkdirSync(L.V+'/shots',{recursive:true});
const shot=async n=>{await L.sleep(500);await p.screenshot({path:L.V+'/shots/'+tag+'-tu-'+n+'.png'});},text=s=>p.$eval(s,e=>e.innerText).catch(()=>''),sent=()=>f.calls().filter(a=>a[1]==='launch'||a[1]==='send');
const hit=async(s,t)=>{if(!await until(()=>p.evaluate((s,t)=>[...document.querySelectorAll(s)].some(b=>b.textContent.includes(t)&&b.getClientRects().length),s,t)))throw Error('không thấy '+s+' '+t+' | '+(await text('.sheet')).slice(0,300));const h=(await p.evaluateHandle((s,t)=>[...document.querySelectorAll(s)].find(b=>b.textContent.includes(t)&&b.getClientRects().length),s,t)).asElement();await h.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));await L.sleep(120);await tap(h);};
/* Không chữ nào bị cắt, nút đủ to, tấm không tràn màn */
const fits=async n=>{const r=await p.evaluate(tel=>{const s=document.querySelector('.tsach').getBoundingClientRect(),x=document.querySelector('.tsach>.bye').getBoundingClientRect();
  const cut=[...document.querySelectorAll('.tsach button,.tsach .ts-bien,.tsach .ts-tag,.tsach h2,.tsach h3,.tsach p')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+1&&e.clientWidth||e.tagName==='BUTTON'&&e.scrollHeight>e.clientHeight+1)).map(e=>e.textContent);
  const small=tel?[...document.querySelectorAll('.tsach button,.tsach summary')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.height<43.5||r.width<43.5);}).map(e=>e.textContent):[];
  return {ok:s.left>=-1&&s.right<=innerWidth+1&&s.top>=0&&s.bottom<=innerHeight+1&&x.top>=0&&x.right<=innerWidth+1&&!cut.length&&!small.length,cut,small,s:[s.left,s.top,s.right,s.bottom,innerWidth,innerHeight]};},tel);ck('vừa màn: '+n,r.ok,JSON.stringify(r));};
const spines=()=>p.$$eval('.ts-sach button',l=>l.map(b=>b.textContent));
const open=async()=>{await p.evaluate(()=>Hud.closeSheet());if(tel){await hit('#phone-tools button, .phone-tools button, #hud button','Thêm');}else await p.evaluate(()=>Hud.pause());await hit('.pause button','Tủ sách nghề');await until(async()=>!!await p.$('.tsach')&&!/Đang mở tủ/.test(await text('.ts-tu')));};
const slugOpen=()=>p.evaluate(()=>[Dialogue.slug,Dialogue.chatId]);
await until(()=>p.evaluate(()=>!!window.Receiving.data));
ck('tủ không tự hiện, không có chấm đỏ',await p.evaluate(()=>!Hud.sheetName&&!document.querySelector('.tsach')));
ck('không thêm nút ở hàng nút chính',await p.evaluate(()=>![...document.querySelectorAll('#tokens button,#dock~* button')].some(b=>/sách/i.test(b.title+b.textContent))));
// ---- mở từ menu
await open();ck('mở từ menu: 3 ngăn, 4 cuốn mẫu',(await p.$$('.ts-ke')).length===3&&(await spines()).length===4,await text('.ts-tu'));
ck('hai cuốn cùng ngăn đứng cạnh nhau',await p.$$eval('.ts-ke:first-of-type button, .ts-ke button',l=>Math.abs(l[0].getBoundingClientRect().bottom-l[1].getBoundingClientRect().bottom)<9));
ck('tên ngăn là phòng ban',(await p.$$eval('.ts-bien',l=>l.map(e=>e.textContent))).join()==='Bếp,Bán hàng,Quản lý');
ck('cuốn đầu mở sẵn, đúng thứ tự trên tờ',await until(async()=>/Phòng Bếp[\s\S]*Đã dùng thật[\s\S]*Thử công thức mới[\s\S]*Dùng khi: .*tủ kính\.[\s\S]*Bạn nhận được: [\s\S]*Giao cho ai\?[\s\S]*Trưởng nhóm[\s\S]*Soi lỗi[\s\S]*Người khác[\s\S]*Giao việc[\s\S]*Đọc cả cuốn/.test(await text('.ts-the'))),await text('.ts-the'));
ck('chưa ghi gì thì chưa bấm được',await p.$eval('.ts-go',b=>b.disabled));await fits('mở tủ');await shot('1-mo-tu');
await hit('.ts-sach button','Bài giới thiệu bánh');ck('mở cuốn khác: chưa thử, hai bot hợp nhất',await until(async()=>/Chưa thử với việc thật[\s\S]*Bài giới thiệu bánh/.test(await text('.ts-the')))&&(await p.$$('.ts-who .ts-bot')).length===2,await text('.ts-who'));
ck('đọc cả cuốn gập sẵn',await p.$eval('.ts-doc-box',d=>!d.open&&!d.querySelector('.ts-doc')));await hit('.ts-doc-box summary','Đọc cả cuốn');ck('mở ra thấy chữ SKILL.md, không kèm phần đầu',await until(async()=>/Các bước[\s\S]*Không hứa giao hàng/.test(await text('.ts-doc')))&&!/description:/.test(await text('.ts-doc')),await text('.ts-doc'));await fits('đọc cả cuốn');await shot('2-doc-ca-cuon');await hit('.ts-doc-box summary','Đọc cả cuốn');
// ---- chọn bot, ghi việc, xem tin
const second=await p.$$eval('.ts-who .ts-bot',l=>l[1].dataset.bot);await tap('.ts-who .ts-bot:nth-child(2)');ck('đổi sang bot thứ hai',await p.$eval('.ts-who .ts-bot.on',e=>e.dataset.bot)===second);
await hit('.ts-who button','Người khác');ck('Người khác: đủ 12 bot',await until(async()=>(await p.$$('.ts-all .ts-bot')).length===12));await fits('danh sách đủ bot');await shot('3-nguoi-khac');
await hit('.ts-all .ts-bot','Thư ký');ck('chọn bot ngoài hai gợi ý: thành thẻ thứ ba được chọn',(await p.$$('.ts-who .ts-bot')).length===3&&await p.$eval('.ts-who .ts-bot.on',e=>e.dataset.bot)==='thu-ky',await text('.ts-who'));
const WORK='Viết bài giới thiệu bánh mì bơ tỏi';if(tel){await hit('.ts-the textarea','');}else await p.click('.ts-the textarea');await p.keyboard.type(WORK);
if(tel){await p.evaluate(()=>__keyboard(innerWidth>innerHeight?210:350));await L.sleep(350);ck('đang gõ: ô chữ còn thấy trên bàn phím',await p.evaluate(()=>{const e=document.querySelector('.ts-the textarea');e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.bottom<=visualViewport.height+1&&r.top>=0;}));await shot('4-dang-go');await p.evaluate(()=>{__keyboard(0);document.activeElement.blur();});await L.sleep(350);}
await hit('.ts-say summary','Xem tin sẽ gửi');const preview=await p.$eval('.ts-say blockquote',e=>e.textContent),lines=preview.split('\n');
ck('nguyên văn tin: việc, tệp phải đọc, sổ gu nếu có, câu chưa phải lời duyệt',lines[0]===WORK&&/^Đọc tệp này trước rồi làm đúng các bước: .+[\\/]sach-mau[\\/]bai-gioi-thieu-banh[\\/]SKILL\.md$/.test(lines[1])&&fs.existsSync(lines[1].split('các bước: ')[1])&&lines.at(-1)==='Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.',preview);
await fits('xem tin');await shot('5-xem-tin');
// ---- hoàn tác, rời trang, đóng tủ
await hit('.ts-go','Giao việc');ck('đếm 5 giây, có Hoàn tác',/Sắp giao cho Thư ký/.test(await text('.ts-foot'))&&!!await p.$('.ts-undo'));await shot('6-dem-5-giay');await hit('.ts-undo','Hoàn tác');await L.sleep(5400);ck('hoàn tác: không gửi, chữ còn nguyên',!sent().length&&await p.$eval('.ts-the textarea',t=>t.value)===WORK);
await hit('.ts-go','Giao việc');await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await L.sleep(5400);ck('rời trang lúc đếm: không gửi',!sent().length&&!!await p.$('.ts-go'));
await hit('.ts-go','Giao việc');await tap('.tsach>.bye');await L.sleep(5400);ck('đóng tủ lúc đếm: không gửi',!sent().length);
// hết 5 giây, trang đang đọc lại cuốn sách (mạng chậm): vẫn chưa được đổi gì, rời trang là thôi gửi
await open();await hit('.ts-sach button','Bài giới thiệu bánh');await until(async()=>!await p.$eval('.ts-go',b=>b.disabled));
await p.evaluate(()=>{const get=OrcaLink.get;window.__tha=null;OrcaLink.get=(a,q)=>new Promise(ok=>{window.__tha=()=>{OrcaLink.get=get;ok(get(a,q));};});});await hit('.ts-go','Giao việc');await until(()=>p.evaluate(()=>!!window.__tha),12000);
await p.evaluate(()=>document.querySelector('.ts-sach button').click());ck('đang gửi thì không đổi sang cuốn khác',/Bài giới thiệu bánh/.test(await text('.ts-the h3')));
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));__tha();});await L.sleep(1500);ck('rời trang lúc đang đọc lại: không gửi',!sent().length&&!!await p.$('.ts-go')&&!!await p.$('.tsach'));await tap('.tsach>.bye');
// ---- giao thật (Orca giả)
await open();await hit('.ts-sach button','Bài giới thiệu bánh');await until(async()=>!!await p.$('.ts-the textarea'));ck('mở lại: chữ đang ghi còn đó',await p.$eval('.ts-the textarea',t=>t.value)===WORK);
await hit('.ts-who button','Người khác');await hit('.ts-all .ts-bot','Thư ký');await until(async()=>!await p.$eval('.ts-go',b=>b.disabled));
await p.evaluate(()=>{const b=document.querySelector('.ts-go');b.click();b.click();});const t0=Date.now();await L.sleep(3800);ck('chưa hết 5 giây thì chưa gửi',!sent().length);
ck('hết 5 giây: đúng một tin, chat mới',await until(()=>sent().length===1,12000)&&sent()[0][1]==='launch',JSON.stringify(sent()));await L.sleep(1500);ck('bấm hai lần vẫn một tin',sent().length===1,sent().length);
const prompt=sent()[0]?.find(a=>a.startsWith('--prompt='))?.slice(9);ck('tin gửi đúng từng chữ như bản xem trước',prompt===preview,JSON.stringify([prompt,preview]));
ck('mở chat mới của bot đã chọn',await until(async()=>{const [s,c]=await slugOpen();return s==='thu-ky'&&c&&!/^new\./.test(c);})&&!await p.$('.tsach'),JSON.stringify(await slugOpen()));await L.sleep(1500);await shot('7-da-giao');
ck('tin hiện trong sổ chat',(await text('#talk')).includes(WORK),(await text('#talk')).slice(0,400));await p.evaluate(()=>Dialogue.close());
// ---- mở từ kệ trong phòng Giám đốc
await p.evaluate(()=>{const c=VanPhong.camera,s=SkillShelf.spot;c.shot=null;c.focus=()=>({x:s.x+s.w/2+60,y:s.y+s.h/2+40});});await L.sleep(2200);await shot('8-ke-trong-phong');
await p.evaluate(()=>{const c=document.getElementById('invite');if(!c.hidden)c.querySelector('.no').click();});   // buổi sáng lời mời họp che mất kệ
const at=await p.evaluate(()=>{const s=SkillShelf.spot,q=VanPhong.camera.screen(s.x+s.w/2,s.y+s.h*.45),r=document.getElementById('world').getBoundingClientRect();return {x:q.x+r.left,y:q.y+r.top,el:document.elementFromPoint(q.x+r.left,q.y+r.top)?.id};});
if(tel)await p.touchscreen.tap(at.x,at.y);else await p.mouse.click(at.x,at.y);
ck('bấm vào kệ sách thì mở tủ',await until(async()=>!!await p.$('.tsach')),JSON.stringify(at));await p.evaluate(()=>{Hud.closeSheet();VanPhong.camera.focus=null;});
if(!tel){await p.evaluate(()=>{const u=SkillShelf.spot.use;Object.assign(VanPhong.boss,{x:u.x,y:u.y,path:null,sit:false});});ck('đứng cạnh kệ có lời nhắc',await until(async()=>/Tủ sách nghề/.test(await text('#prompt'))),await text('#prompt'));await p.keyboard.press('e');ck('phím E mở tủ',await until(async()=>!!await p.$('.tsach')));await p.evaluate(()=>Hud.closeSheet());}
// ---- bot bị xoá
await open();await hit('.ts-who button','Người khác');await hit('.ts-all .ts-bot','Thư ký');await p.$eval('.ts-the textarea',t=>{t.value='Thử khi bot mất';t.dispatchEvent(new Event('input'));});
const n=sent().length;f.s.bots=f.s.bots.filter(x=>x.name!=='Thu ky');f.save();   // cầu nối đọc lại danh sách bot mỗi phút
ck('bot bị xoá lúc đang mở tủ: bỏ chọn, nói rõ, nút khoá',await until(async()=>/không còn nữa/.test(await text('.ts-foot')),90000)&&await p.$eval('.ts-go',b=>b.disabled)&&!await p.$('.ts-who .ts-bot.on'),await text('.ts-the'));ck('không gửi cho ai',sent().length===n);await shot('9-bot-bi-xoa');
await hit('.ts-who button','Người khác');ck('danh sách không còn bot đã xoá',(await p.$$('.ts-all .ts-bot')).length===11);await hit('.ts-all button, .ts-who button','Quay lại');
// xoá đúng lúc đang đếm (trang biết trước khi hết 5 giây)
await hit('.ts-who .ts-bot','Soi lỗi');await hit('.ts-go','Giao việc');await p.evaluate(()=>{const d=Object.getOwnPropertyDescriptor(Coordination,'byId'),gone=Coordination.bySlug(document.querySelector('.ts-who .ts-bot.on').dataset.bot).id;window.__tra=()=>Object.defineProperty(Coordination,'byId',d);Object.defineProperty(Coordination,'byId',{configurable:true,get:()=>{const m=new Map(d.get());m.delete(gone);return m;}});});
ck('bot mất lúc đang đếm: không gửi, nói rõ',await until(async()=>/vừa bị xoá, nên chưa gửi|không còn nữa/.test(await text('.ts-foot')),12000)&&sent().length===n,await text('.ts-foot'));await p.evaluate(()=>__tra());
// ---- sách mất giữa chừng, tủ trống, tệp hỏng
const data=f.dir+'/bridge/.data',box=path.join(f.dir,'sach-thu'),conf=t=>fs.writeFileSync(data+'/tu-sach.json',t),put=(rel,t)=>{fs.mkdirSync(path.dirname(path.join(box,rel)),{recursive:true});fs.writeFileSync(path.join(box,rel),t);};
put('mot/SKILL.md','# Cuốn thử\n\n<img src=x onerror=window.__hong=1>\n\n[bấm](javascript:window.__hong=1)\n');conf(JSON.stringify({thuMuc:box}));
await open();ck('đọc thư mục mỗi lần mở: cuốn chưa có dòng nằm ở Chưa xếp phòng',(await spines()).join()==='Cuốn thử'&&/Chưa xếp phòng/.test(await text('.ts-tu')),await text('.ts-tu'));
await until(async()=>!!await p.$('.ts-doc-box'));await hit('.ts-doc-box summary','Đọc cả cuốn');await L.sleep(400);ck('mã trong sách không chạy, hiện như chữ',await p.evaluate(()=>!window.__hong&&!document.querySelector('.ts-doc img,.ts-doc a')&&/<img src=x/.test(document.querySelector('.ts-doc')?.textContent)));
ck('chưa gợi ý được bot thì có nút Chọn bot',/Chọn bot/.test(await text('.ts-who'))&&!await p.$('.ts-who .ts-bot'));
await hit('.ts-who button','Chọn bot');await hit('.ts-all .ts-bot','Soi lỗi');await p.$eval('.ts-the textarea',t=>{t.value='Thử khi sách mất';t.dispatchEvent(new Event('input'));});await hit('.ts-go','Giao việc');fs.rmSync(path.join(box,'mot'),{recursive:true});
ck('sách bị xoá lúc đang đếm: không gửi, nói rõ',await until(async()=>/không còn trong tủ.*Chưa gửi gì/s.test(await text('.ts-foot')),12000)&&sent().length===n,await text('.ts-foot'));
await open();ck('tủ trống: một câu, không vỡ',/Tủ chưa có cuốn nào/.test(await text('.ts-tu'))&&!(await spines()).length);await fits('tủ trống');await shot('10-tu-trong');
put('tot/SKILL.md','# Cuốn lành\n\nx\n');put('hong/SKILL.md','a\0b');put('README.md','không có bảng\n');await open();ck('tệp hỏng, bảng sai: câu rõ trong tủ, cuốn lành vẫn bày',/Chưa thấy bảng sách[\s\S]*"hong" chưa mở được/.test(await text('.ts-tu'))&&(await spines()).join()==='Cuốn lành',await text('.ts-tu'));await fits('tệp hỏng');await shot('11-tep-hong');
fs.rmSync(box,{recursive:true});await open();ck('thư mục mất: một câu rõ',/Không thấy thư mục sách/.test(await text('.ts-tu')),await text('.ts-tu'));
conf('{hỏng');await open();ck('tu-sach.json hỏng: một câu rõ',/tu-sach\.json bị hỏng/.test(await text('.ts-tu')));await fits('tệp cài đặt hỏng');
ck('không lỗi trên trang',!errors.length,JSON.stringify(errors.slice(0,3)));console.log(mode,'hỏng',bad());await b.close();tel?w.end():f.kill();process.exit(bad()?1:0);})().catch(e=>{console.log(e);process.exit(1)});
