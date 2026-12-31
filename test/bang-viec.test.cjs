// Bảng việc (phím B): thẻ nào cũng phải cuộn tới được, làm mới không nhảy chỗ. Dùng: node bang-viec.test.cjs pc|hd|nho|port|land
// CTY_BAN=<thư mục bản khác> để chạy đúng bài này trên bản đó (bài phải trượt trên v17).
const L=require('./lib.cjs'),{ck,bad,until,make}=require('./fake.cjs'),P=require('./phone-lib.cjs');
const MODE=process.argv[2]||'pc',SIZE={pc:[1366,768],hd:[1293,758],nho:[1010,740]}[MODE];
const WHY='chờ tiệm bột xác nhận số bao còn lại rồi mới đặt được chuyến xe tiếp theo về tiệm trong tháng này';
const pad=n=>String(n).padStart(2,'0'),WAIT=Array.from({length:7},(_,i)=>'Đợi số '+(i+1)+': hỏi lại nhà cung cấp về mẫu hộp mới'),DONE=Array.from({length:84},(_,i)=>'Xong số '+pad(i+1)+': soát lại danh sách món trong tủ bánh');
const fill=f=>{
  const item=(bot,number,title,status,ago,more)=>({number,title,status,updatedAt:f.now-ago,version:1,chat:{id:'d'+bot},links:[],...more});
  f.s.doneOf={};
  WAIT.forEach((t,i)=>f.s.itemsOf[f.names[i]].push(item(i,100+i,t,'waiting',(20-i)*36e5,{wait:{text:WHY}})));
  DONE.forEach((t,i)=>(f.s.doneOf[f.names[i%12]]??=[]).push(item(i%12,200+i,t,'done',(i+1)*6e5)));
  f.save();
};
// thẻ đang thấy trọn: bấm vào mép trên và mép dưới đều trúng chính nó
const seen=(p,i)=>p.evaluate(i=>[...document.querySelectorAll('.cork .col')[i].querySelectorAll('.memo')].filter(m=>{const r=m.getBoundingClientRect(),x=r.left+r.width/2;const y0=r.top+r.height/2,h=m.offsetHeight/2-6;return [y0-h,y0+h].every(y=>m.contains(document.elementFromPoint(x,y)));}).map(m=>m.querySelector('b').textContent),i);
const col=(p,i)=>p.evaluate(i=>{const r=document.querySelectorAll('.cork .col')[i].getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*.55,h:r.height};},i);
// nút "Xem thêm" chỉ tính khi người thật bấm trúng được
const more=(p,i)=>p.evaluate(i=>{const b=document.querySelectorAll('.cork .col')[i].querySelector('.more');if(!b)return null;const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return b.contains(document.elementFromPoint(x,y))?{x,y}:null;},i);
(async()=>{
  let b,p,errors,end,drag,tap,swipe;
  if(SIZE){
    const f=await make();fill(f);({b,p,errors}=await L.start(f.url,...SIZE,{seen:true,bars:true}));end=()=>f.kill();var F=f;
    drag=async(i,dy)=>{const c=await col(p,i);await p.mouse.move(c.x,c.y);await p.mouse.wheel({deltaY:dy});await L.sleep(90);};
    tap=async at=>{await p.mouse.click(at.x,at.y);await L.sleep(150);};
  }else{
    const w=await P.world(fill),ph=await P.phone(w,{land:MODE==='land'});({b,p,errors}=ph);await p.goto('about:blank');await P.enter(w,ph);end=()=>w.end();var F=w.f;
    // vuốt bằng một ngón thật trên màn hình: chạm, kéo, dừng rồi mới nhấc (không để trôi đà)
    swipe=async(x,y,dx,dy)=>{await p.touchscreen.touchStart(x,y);for(let n=1;n<=10;n++){await p.touchscreen.touchMove(x+dx*n/10,y+dy*n/10);await L.sleep(16);}await L.sleep(120);await p.touchscreen.touchEnd();await L.sleep(120);};
    drag=async(i,dy)=>{const c=await col(p,i),d=Math.sign(dy)*Math.min(Math.abs(dy),Math.round(c.h*.4));await swipe(c.x,c.y+d/2,0,-d);};
    tap=async at=>{await p.touchscreen.tap(at.x,at.y);await L.sleep(200);};
  }
  const bring=async i=>{if(SIZE)return;await p.evaluate(i=>{const k=document.querySelector('.cork'),c=k.children[i];k.scrollLeft+=c.getBoundingClientRect().left+c.offsetWidth/2-k.getBoundingClientRect().left-k.clientWidth/2;},i);await L.sleep(450);};
  const open=()=>p.evaluate(()=>TaskBoard.open());
  const heads=()=>p.evaluate(()=>[...document.querySelectorAll('.cork h3')].map(h=>h.textContent));
  await until(()=>p.evaluate(()=>window.Coordination.board().done.length===84&&window.Coordination.board().wait.length===7),20000);
  await open();await L.sleep(500);
  ck('cột đợi 7, cột xong 84',(await heads()).slice(2).join()==='Đang đợi (7),Vừa xong (84)',await heads());
  // đi hết một cột bằng lăn/vuốt, gặp nút xem thêm thì bấm
  const walk=async(i,titles)=>{
    await bring(i);const got=new Set();let still=0;
    for(let n=0;n<200&&got.size<titles.length&&still<5;n++){
      const before=got.size;for(const t of await seen(p,i))got.add(t);
      const at=await more(p,i);if(at){await tap(at);still=0;continue;}
      still=got.size===before?still+1:0;await drag(i,170);
    }
    return titles.filter(t=>!got.has(t));
  };
  const h0=await p.evaluate(()=>[...document.querySelectorAll('.cork h3, .cork .track')].map(e=>Math.round(e.getBoundingClientRect().top)));
  let lost=await walk(2,WAIT);ck('đủ 7 thẻ đợi đều cuộn tới được',!lost.length,'còn thiếu '+lost.length+': '+lost[0]);
  lost=await walk(3,DONE);ck('đủ 84 thẻ xong đều cuộn tới được',!lost.length,'còn thiếu '+lost.length+': '+lost[0]);
  ck('tên cột và dải việc đã giao đứng yên',JSON.stringify(h0)===JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.cork h3, .cork .track')].map(e=>Math.round(e.getBoundingClientRect().top)))));
  // đóng mở lại, đứng giữa cột rồi đợi dữ liệu mới về
  await p.evaluate(()=>Hud.closeSheet());await open();await L.sleep(400);await bring(3);
  let at=null;for(let n=0;n<30&&!(at=await more(p,3));n++)await drag(3,400);
  if(at)await tap(at);
  for(let n=0;n<3;n++)await drag(3,-260);await L.sleep(500);
  const state=()=>p.evaluate(()=>{const c=document.querySelectorAll('.cork .col')[3],s=c.querySelector('.pile')??c,top=s.getBoundingClientRect().top,m=[...c.querySelectorAll('.memo')].find(m=>m.getBoundingClientRect().top>=top+4);return {title:m?.querySelector('b').textContent,y:Math.round(m?.getBoundingClientRect().top??0),cards:c.querySelectorAll('.memo').length,scroll:Math.round(s.scrollTop),left:Math.round(document.querySelector('.cork').scrollLeft),same:document.activeElement===window.__f};});
  await p.evaluate(()=>{const c=document.querySelectorAll('.cork .col')[3],top=(c.querySelector('.pile')??c).getBoundingClientRect().top;window.__f=[...c.querySelectorAll('.memo')].find(m=>m.getBoundingClientRect().top>=top+4);window.__f?.focus({preventScroll:true});});
  const a=await state();ck('đang đứng giữa cột, đã mở thêm thẻ',a.scroll>100&&a.cards>20&&a.same,JSON.stringify(a));
  F.s.doneOf[F.names[0]].push({number:999,title:'Xong mới tinh vừa về',status:'done',updatedAt:Date.now(),version:1,chat:{id:'d0'},links:[]});F.save();
  ck('bảng tự làm mới',await until(async()=>(await heads())[3]==='Vừa xong (85)',90000),await heads());await L.sleep(1500);
  const z=await state();
  ck('làm mới không nhảy chỗ cuộn',z.title===a.title&&Math.abs(z.y-a.y)<=2&&z.left===a.left,JSON.stringify([a,z]));
  ck('số thẻ đã mở và nút đang chọn còn nguyên',z.cards>=a.cards&&z.same,JSON.stringify([a,z]));
  // thẻ trên cùng đang thấy được cập nhật, nhảy lên đầu cột: các thẻ còn lại đứng yên
  const two=()=>p.evaluate(()=>{const s=document.querySelectorAll('.cork .col')[3].querySelector('.pile');if(!s)return null;const top=s.getBoundingClientRect().top,l=[...s.querySelectorAll('.memo')],i=l.findIndex(m=>m.getBoundingClientRect().top>=top+4);return {first:l[i].querySelector('b').textContent,near:l[i?i-1:i+2].querySelector('b').textContent,y:Math.round(l[i?i-1:i+2].getBoundingClientRect().top),head:l[0].querySelector('b').textContent};});
  const q=await two();
  if(q){
    Object.values(F.s.doneOf).flat().find(x=>x.title===q.first).updatedAt=Date.now();F.save();
    ck('thẻ đổi thứ tự đã lên đầu cột',await until(async()=>(await two()).head===q.first,90000));await L.sleep(1500);
    const y=await p.evaluate(t=>Math.round([...document.querySelectorAll('.cork .col')[3].querySelectorAll('.memo')].find(m=>m.querySelector('b').textContent===t).getBoundingClientRect().top),q.near);
    ck('thẻ đổi thứ tự không kéo chỗ đang đọc đi theo',Math.abs(y-q.y)<=2,JSON.stringify([q.y,y]));
  }
  if(MODE==='pc'){
    // kéo thanh cuộn bằng chuột
    const bar=await p.evaluate(()=>{const s=document.querySelectorAll('.cork .pile')[3];if(!s)return null;s.scrollTop=0;const r=s.getBoundingClientRect();return {x:r.right-(s.offsetWidth-s.clientWidth)/2,y:r.top+22,w:s.offsetWidth-s.clientWidth,h:r.height};});
    ck('thanh cuộn hiện rõ',bar&&bar.w>=10,JSON.stringify(bar));
    if(bar){await p.mouse.move(bar.x,bar.y);await p.mouse.down();await p.mouse.move(bar.x,bar.y+bar.h/3,{steps:8});await p.mouse.up();await L.sleep(200);ck('kéo thanh cuộn được',(await state()).scroll>100);}
  }
  if(!SIZE){
    // vuốt ngang vẫn đổi cột được khi ngón tay đặt trên danh sách thẻ
    await bring(2);const c=await col(p,2),x0=await p.evaluate(()=>document.querySelector('.cork').scrollLeft);
    if(MODE==='port'){await swipe(c.x+125,c.y,-250,0);await L.sleep(900);ck('vuốt ngang trên thẻ vẫn sang cột kế',await p.evaluate(()=>document.querySelector('.cork').scrollLeft)>x0+100);}
  }
  const fade=await p.evaluate(()=>{const c=document.querySelectorAll('.cork .col')[3],s=c.querySelector('.pile');if(!s)return null;s.scrollTop=0;s.dispatchEvent(new Event('scroll'));const a=c.classList.contains('under');s.scrollTop=1e6;s.dispatchEvent(new Event('scroll'));return [a,c.classList.contains('under')];});
  ck('mép dưới mờ khi còn thẻ, hết thẻ thì rõ',fade&&fade[0]&&!fade[1],JSON.stringify(fade));
  ck('không lỗi trang',!errors.length,errors.join('\n'));
  await b.close();end();process.exit(bad()?1:0);
})();
