// Gửi ảnh, video, "Nói ngay", chat mới. node media.test.cjs [phone]   (Orca giả, không gửi thật)
const L=require('./lib.cjs'),{make,ck,until,bad}=require('./fake.cjs'),PH=process.argv[2]==='phone',W=PH&&require('./phone-lib.cjs'),fs=require('fs'),path=require('path'),SHOTS=process.env.SHOTS;
(async()=>{let f,w,b,p,errors,ph;
if(PH){w=await W.world(x=>{x.s.wait={status:'done',outcome:'success'};});f=w.f;ph=await W.phone(w);({b,p,errors}=ph);await W.enter(w,ph);}else{f=await make({wait:{status:'done',outcome:'success'}});({b,p,errors}=await L.start(f.url,1366,768,{seen:true}));await p.waitForFunction(()=>document.querySelectorAll('.face').length===12,{timeout:15000});}
const tmp=n=>path.join(f.dir,n),shot=async n=>{if(SHOTS)await p.screenshot({path:SHOTS+'/'+(PH?'phone-':'pc-')+n+'.png'});},go=s=>PH?ph.tap(s):p.click(s),count=s=>p.$$eval(s,l=>l.length),text=s=>p.$eval(s,e=>e.innerText).catch(()=>''),body=()=>text('.pages');
const val=()=>p.$eval('.pen textarea',e=>e.value),store=()=>{try{return fs.readdirSync(f.dir+'/bridge/.data/media').filter(n=>!/\.part$/.test(n));}catch{return [];}},done=n=>until(async()=>await count('.att.done')===n,20000),msg=()=>f.sends().at(-1).find(a=>a.startsWith('--text=')).slice(7);
const bubble=t=>p.evaluate(t=>[...document.querySelectorAll('.me')].filter(n=>n.querySelector('.text')?.textContent===t).map(n=>n.querySelector('.sent')?.textContent??'').join('|'),t);
const open=slug=>p.evaluate(s=>Hud.openBot(s),slug).then(()=>L.sleep(500));
// tệp thử dựng ngay trong trình duyệt
await p.evaluate(async()=>{
  window.pic=(w,h,t,type='image/png')=>new Promise(ok=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#eef3f7';g.fillRect(0,0,w,h);g.fillStyle='#2b5d8a';g.fillRect(0,0,w,h*.14);g.fillStyle='#333';g.font='bold '+Math.round(h*.09)+'px sans-serif';g.fillText(t,w*.05,h*.4);g.fillStyle='#d9432f';g.fillRect(w*.05,h*.55,w*.5,h*.12);c.toBlob(ok,type,.9);});
  const c=document.createElement('canvas');c.width=640;c.height=360;const g=c.getContext('2d'),r=new MediaRecorder(c.captureStream(25)),got=[];r.ondataavailable=e=>got.push(e.data);r.start();
  const t0=performance.now();await new Promise(ok=>{const d=()=>{const t=(performance.now()-t0)/1000;g.fillStyle=`hsl(${t*80} 60% 50%)`;g.fillRect(0,0,640,360);g.fillStyle='#fff';g.font='90px sans-serif';g.fillText(t.toFixed(1)+'s',210,210);t<4?setTimeout(d,30):ok();};d();});
  await new Promise(ok=>{r.onstop=ok;r.stop();});window.film=new Blob(got,{type:r.mimeType});
  window.b64=async b=>{const a=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
});
const save=async(n,js)=>{fs.writeFileSync(tmp(n),Buffer.from(await p.evaluate(js),'base64'));return tmp(n);};
const wide=await save('IMG_0001.png','pic(1200,700,"Chỗ này sai").then(b64)'),tall=await save('IMG_0002.jpg','pic(900,1600,"Ảnh dọc","image/jpeg").then(b64)'),film=await save('quay.webm','b64(film)');
const raw=fs.readFileSync(tall),exif=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex');fs.writeFileSync(tmp('xoay.jpg'),Buffer.concat([raw.subarray(0,2),exif,raw.subarray(2)]));   // JPEG có dấu xoay
fs.writeFileSync(tmp('ghi-chu.exe'),'MZ');fs.writeFileSync(tmp('IMG_9.HEIC'),Buffer.concat([Buffer.from('00000018','hex'),Buffer.from('ftypheic'),Buffer.alloc(200)]));fs.writeFileSync(tmp('hong.mp4'),Buffer.concat([Buffer.from('00000018','hex'),Buffer.from('ftypisom'),Buffer.alloc(3000)]));
const choose=async(...n)=>(await p.$('.attach input')).uploadFile(...n);
const paste=(js,plain)=>p.evaluate(async(js,plain)=>{const d=new DataTransfer();d.items.add(new File([await eval(js)],'image.png',{type:'image/png'}));if(plain)d.setData('text/plain',plain);document.querySelector('.pen textarea').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));},js,plain).catch(async e=>{throw e;});

await open('tho-code');
if(!PH){
  // dán ảnh, gõ câu, Enter ngay khi chưa chắc đã tải xong
  await p.evaluate(()=>{window.shotFile=null;return pic(1200,700,'Chỗ này sai').then(b=>{window.shotFile=b;});});
  const put=plain=>p.evaluate(plain=>{const d=new DataTransfer();d.items.add(new File([shotFile],'image.png',{type:'image/png'}));if(plain)d.setData('text/plain',plain);document.querySelector('.pen textarea').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));},plain);
  await put('ô Excel');await L.sleep(200);ck('chép ô Excel thì lấy chữ, không thành ảnh',await count('.att')===0);
  await put();await p.keyboard.type('chỗ này sai');await p.keyboard.press('Enter');
  ck('dán ảnh, gõ, Enter: gửi một tin có câu và đường dẫn',await until(()=>f.sends().length===1)&&/^chỗ này sai\n\nTệp sếp gửi kèm[\s\S]*Ảnh 1: [A-Z]:\\.+[a-f0-9]{24}\.png$/.test(msg()),f.sends().length?msg():'chưa gửi');
  ck('tin vừa gửi hiện ảnh nhỏ, không lộ đường dẫn',await count('.me .shot canvas, .me .shot img')===1&&!/[A-Z]:\\|[a-f0-9]{24}/.test(await body()),await body());ck('ô nhắn trống lại',await val()===''&&await count('.att')===0);
  f.s.transcripts.c1.entries.push({kind:'message',role:'user',text:msg()},{kind:'message',role:'assistant',text:'Tôi thấy rồi\n[image]'});f.save();
  ck('tin thật thay bản tạm, ảnh vẫn hiện',await until(async()=>!(await count('.sent'))&&await count('.me .shot')===1&&/thấy rồi/.test(await body()))&&await until(()=>p.evaluate(()=>[...document.querySelectorAll('.me .shot img')].every(i=>i.naturalWidth>0))),await body());
  ck('ảnh bot gửi: báo mở trong Orca',/Bot gửi ảnh, mở trong Orca/.test(await body())&&!/\[image\]/.test(await body()));
  // kéo thả
  await p.evaluate(async()=>{const d=new DataTransfer();d.items.add(new File([shotFile],'tha.png',{type:'image/png'}));const o={dataTransfer:d,bubbles:true,cancelable:true},t=document.querySelector('.pages');window.kept=!t.dispatchEvent(new DragEvent('dragover',o));window.hot=document.getElementById('talk').classList.contains('dropping');t.dispatchEvent(new DragEvent('drop',o));document.getElementById('world').dispatchEvent(new DragEvent('drop',o));});
  ck('kéo thả vào sổ; thả ra ngoài không mất trang',await p.evaluate(()=>kept&&hot)&&await done(1)&&/Mở sổ chat/.test(await text('#whisper')));await p.click('.att .x');ck('bỏ thì xoá tệp trên máy',await until(()=>store().length===2),store().join());
}
// chọn nhiều tệp, nháp theo từng chat
const n0=store().length;await choose(wide,tall);ck('chọn nhiều tệp một lần',await done(2));await go('.pen textarea');await p.keyboard.type('nháp có ảnh');await shot('nhap');
await open('soi-loi');ck('đổi bot: nháp không đi theo',await count('.att')===0&&await val()==='');await open('tho-code');ck('quay lại: ảnh và chữ còn nguyên',await count('.att')===2&&await val()==='nháp có ảnh');
await p.reload();await p.waitForFunction(()=>document.querySelectorAll('.face').length===12,{timeout:20000});await open('tho-code');ck('mở lại trang: nháp còn cả ảnh',await count('.att.done')===2&&await val()==='nháp có ảnh'&&await until(()=>p.evaluate(()=>[...document.querySelectorAll('.att img')].every(i=>i.naturalWidth>0))));
const s0=f.sends().length;await go('.seal');ck('gửi hai ảnh một tin',await until(()=>f.sends().length===s0+1)&&/Ảnh 1: [\s\S]*Ảnh 2: /.test(msg())&&await count('.att')===0);
// loại không nhận
await choose(tmp('ghi-chu.exe'));ck('Loại lạ: nói bằng lời thường',await until(async()=>/Chỉ nhận ảnh, video/.test(await text('#whisper')))&&await count('.att')===0);
await choose(tmp('IMG_9.HEIC'));ck('HEIC không đổi được: báo rõ, không gửi',await until(async()=>/HEIC/.test(await text('.deaf')))&&await count('.att.error')===1);await go('.att .x');await until(async()=>!(await count('.att')));
// ảnh xoay
const before=new Set(store());await choose(tmp('xoay.jpg'));await done(1);const added=store().filter(n=>!before.has(n)).map(n=>f.dir+'/bridge/.data/media/'+n).sort((a,b)=>fs.statSync(b).size-fs.statSync(a).size)[0],head=fs.readFileSync(added);
ck('ảnh có dấu xoay được ghi lại đúng chiều, bỏ EXIF',!head.includes('Exif')&&await p.evaluate(()=>{const a=Attachments.list(Dialogue.chatId)[0];return a.w===1600&&a.h===900;}));await go('.att .x');await until(async()=>!(await count('.att')));
// video
await choose(film);ck('video: trích khung hình, ghi thời lượng',await done(1)&&await p.evaluate(()=>{const a=Attachments.list(Dialogue.chatId)[0];return a.frames>=3&&a.dur>=3&&a.dur<=5;}),await p.evaluate(()=>JSON.stringify(Attachments.list(Dialogue.chatId).map(({frames,dur,state,error})=>({frames,dur,state,error})))));
ck('nói rõ bot không nghe được tiếng',/không nghe được tiếng/.test(await text('.deaf')));await shot('video-nhap');let s1=f.sends().length;await go('.seal');ck('gửi chỉ có video, không chữ',await until(()=>f.sends().length===s1+1)&&/^Tệp sếp gửi kèm[\s\S]*Video 1 \(dài 0:0[345]\)[\s\S]*lúc 0:00[\s\S]*lúc 0:0[23][\s\S]*không kèm tiếng/.test(msg()),f.sends().length>s1?msg():'chưa gửi');
if(SHOTS){const fr=msg().match(/lúc 0:0[23]: (.+)$/m)[1];fs.copyFileSync(fr,SHOTS+'/khung-hinh.jpg');}
await choose(tmp('hong.mp4'));ck('video không giải mã được: vẫn gửi bản gốc, báo thật',await done(1)&&/có thể không xem được/.test(await text('.deaf')));s1=f.sends().length;await go('.seal');ck('tin ghi rõ không có khung hình',await until(()=>f.sends().length===s1+1)&&/không trích được khung hình/.test(msg()));
// xem to
const sent=f.sends().map(a=>a.find(x=>x.startsWith('--text=')).slice(7)).filter(t=>/Tệp sếp/.test(t)&&!/không trích/.test(t)).slice(-2);f.s.transcripts.c1.entries.push(...sent.map(t=>({kind:'message',role:'user',text:t})));f.save();await until(async()=>await count('.shot.video img')===1&&!(await p.evaluate(()=>[...document.querySelectorAll('.me')].filter(m=>m.querySelector('.sent')&&!/🎞/.test(m.innerText)).length)),12000);await L.sleep(300);await shot('trong-chat');
await p.evaluate(()=>{const v=[...document.querySelectorAll('.shot.video')].find(x=>x.querySelector('img'));v.scrollIntoView({block:'center'});});await L.sleep(300);await p.evaluate(()=>[...document.querySelectorAll('.shot.video')].find(x=>x.querySelector('img')).click());
ck('bấm mở to, video phát được',await until(()=>p.evaluate(()=>{const v=document.querySelector('.viewer video');return v&&v.currentTime>.3&&!v.error;})));await shot('xem-video');
if(PH)await ph.tap('.viewer .bye');else await p.keyboard.press('Escape');ck('đóng khung xem, sổ chat vẫn mở',!(await p.$('.viewer'))&&await p.evaluate(()=>!!Dialogue.slug));
await p.evaluate(()=>[...document.querySelectorAll('.shot.image')].at(-1).click());ck('ảnh mở to, lật ảnh kế',await until(()=>p.evaluate(()=>document.querySelector('.viewer img')?.naturalWidth>0))&&/2\/2/.test(await text('.viewer .cap')));await shot('xem-anh');await go('.side.prev');ck('lật về ảnh trước',/1\/2/.test(await text('.viewer .cap')));await go('.viewer .bye');
// tải lên hỏng giữa chừng
await p.evaluate(()=>{window.realUp=OrcaLink.upload;OrcaLink.upload=async()=>({ok:false,error:'Mất kết nối khi đang tải lên'});});await choose(wide);ck('tải hỏng: báo lỗi, có Tải lại',await until(async()=>await count('.att.error')===1&&/Mất kết nối/.test(await text('.deaf'))));
await p.evaluate(()=>{OrcaLink.upload=realUp;});await go('.att .again');ck('tải lại được',await done(1));await go('.att .x');
// Nói ngay
f.s.transcripts.c1.state='working';f.s.queued=true;f.s.unique=true;f.s.wait={status:'timed_out',stage:'queued'};f.save();ck('bot đang làm: hiện nút Nói ngay',await until(()=>p.evaluate(()=>!document.querySelector('.now').hidden)));
await go('.pen textarea');await p.keyboard.type('việc sau');await go('.seal');ck('chat rảnh mà Orca vẫn xếp hàng: nói rõ chỗ nằm',await until(async()=>/hàng chờ của Orca/.test(await bubble('việc sau')))&&!f.sends().at(-1).includes('--now'));
await p.reload();await p.waitForFunction(()=>document.querySelectorAll('.face').length===12,{timeout:20000});await open('tho-code');ck('mở lại trang vẫn thấy tin xếp hàng',await until(async()=>/hàng chờ của Orca/.test(await bubble('việc sau'))),await bubble('việc sau'));
f.s.queued=false;f.s.wait={status:'timed_out',stage:'running'};f.save();s1=f.sends().length;await until(()=>p.evaluate(()=>!document.querySelector('.now').hidden));await go('.pen textarea');await p.keyboard.type('dừng, đổi màu đỏ');await shot('noi-ngay');await go('.now');ck('Nói ngay: một tin, có --now',await until(()=>f.sends().length===s1+1)&&f.sends().at(-1).includes('--now')&&await until(async()=>/Đã chen vào/.test(await bubble('dừng, đổi màu đỏ'))));
// chat mới
f.s.transcripts.c1.state='done';f.save();await go('.plus');ck('chat mới: trang trống, ô nhắn trống',await until(async()=>/Chat mới với/.test(await body()))&&await val()==='');await choose(wide);await done(1);await go('.pen textarea');await p.keyboard.type('việc riêng');await shot('chat-moi');
await open('soi-loi');ck('nháp chat mới không sang bot khác',await count('.att')===0);await go('.plus');ck('chat mới của bot khác cũng trống',await count('.att')===0&&await val()==='');await open('tho-code');await go('.plus');ck('nháp chat mới còn nguyên',await count('.att')===1&&await val()==='việc riêng');
const id='11111111-2222-3333-4444-555555555555',launch=()=>f.calls().filter(a=>a[1]==='launch');f.s.transcripts[id]={entries:[{kind:'message',role:'assistant',text:'chào từ chat mới'}]};f.s.chatsOf['Tho code'].push(f.chat(id,'việc riêng',0));f.save();
await go('.seal');if(!PH)await p.keyboard.press('Enter');ck('tạo đúng một chat, đúng agent, có ảnh',await until(()=>launch().length===1)&&(await L.sleep(400),launch().length===1)&&launch()[0].includes('--agent=claude')&&launch()[0].includes('--surface=chat')&&/^--prompt=việc riêng\n\nTệp sếp gửi kèm/.test(launch()[0].find(a=>a.startsWith('--prompt='))));
ck('nhảy sang chat vừa mở',await until(async()=>await p.evaluate(()=>Dialogue.chatId)===id&&/chào từ chat mới/.test(await body())),await body());
if(PH){const o=await p.evaluate(()=>[...document.querySelectorAll('.clip,.seal,.plus,.now')].map(n=>n.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left>=0,r.right<=innerWidth,Math.min(r.width,r.height)>=43.5]).flat().every(Boolean));ck('nút đủ to, không tràn màn',o);
  await p.setViewport({width:375,height:667,deviceScaleFactor:2,isMobile:true,hasTouch:true});await L.sleep(400);await choose(wide,tall,film);await done(3);await p.evaluate(()=>{__keyboard(290);});await go('.pen textarea');await L.sleep(500);ck('375px có bàn phím: ô nhắn và ảnh vẫn thấy',await p.evaluate(()=>{const r=document.querySelector('.pen').getBoundingClientRect(),t=document.querySelector('.pen textarea').getBoundingClientRect();return r.bottom<=innerHeight-289&&t.width>150&&document.documentElement.scrollWidth<=innerWidth;}));await shot('375');}
const kept=await p.evaluate(()=>JSON.stringify({...localStorage}));ck('máy không lưu ảnh hay tin đã gửi',!/data:image|chỗ này sai|chen|việc riêng"/.test(kept),kept.slice(0,600));
process.exitCode=bad()?1:0;console.log('hỏng',bad(),[...new Set(errors)].slice(0,6));await b.close();w?w.end():f.kill();process.exit(process.exitCode);})().catch(e=>{console.log(e);process.exit(1)});
