'use strict';
window.GameScene = (() => {
  const M=window.OfficeLayout,W=window.WorldPlan,S=window.OfficeSimulator,C=window.GameCamera,L=window.Lighting,F=window.Effects,A=window.BuildingArt,{img}=window.GameAssets,boss=window.Boss,T=window.Coordination;
  const Y=window.Showroom,canvas=document.getElementById('world');let ctx=canvas.getContext('2d',{alpha:false});A.use(ctx);
  const poses=['stand','type','sleep','south-0','south-1','south-2','south-3','east-0','east-1','east-2','east-3','north-0','north-1','north-2','north-3','sit-south','sit-north','type-north'];
  const FAMILY=window.Device.font,ui={hover:null,near:null,talk:null,alt:false,match:null};
  let roof=1,spots=[],bubbles=[];
  const ahead=(x,y)=>y>=896||x<0&&y>=M.wing.b;          // đứng trước mặt nhà: vẽ sau mái
  const front=W.props.filter(p=>ahead(p.x,p.y)),behind=W.props.filter(p=>!ahead(p.x,p.y));
  const lights=[...W.props.filter(p=>p.light).map(p=>({x:p.x+p.light[0],y:p.y+p.light[1]+10,r:p.light[2],a:.9})),{x:763,y:1090,r:90},{x:941,y:1090,r:90}];
  // tấm hình: mỗi hàng một nhân vật, mỗi cột một dáng theo thứ tự poses
  function sprite(sheet,row,state,x,y,h,squash=0,lean=0){
    const mirror=state.startsWith('west'),i=Math.max(0,poses.indexOf(mirror?state.replace('west','east'):state)),one=sheet.single,bots=one||sheet===img.bots,cw=(sheet.naturalWidth??sheet.width)/(bots?18:15),t=(sheet.naturalHeight??sheet.height)/(bots&&!one?12:1),w=h*cw/t;
    ctx.save();ctx.translate(x,y);if(mirror)ctx.scale(-1,1);if(lean)ctx.rotate(lean);ctx.scale(1,1+squash);ctx.drawImage(sheet,i*cw,row*t,cw,t,-w/2,-h*.97,w,h);ctx.restore();
  }
  /* Quá 16 bot thì có hình dùng lần hai: xoay màu một lần rồi giữ lại (cùng phép tính với hue-rotate của chân dung) */
  const tints=new Map();
  function tint(key,src,row,rows,deg){
    const old=tints.get(key);if(old?.src===src&&old.deg===deg)return old;const w=src.naturalWidth,h=src.naturalHeight/rows,c=document.createElement('canvas');c.width=w;c.height=h;c.single=true;c.src=src;c.deg=deg;tints.set(key,c);
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,row*h,w,h,0,0,w,h);
    try{
      const r=deg*Math.PI/180,C=Math.cos(r),Z=Math.sin(r),d=g.getImageData(0,0,w,h),p=d.data;
      for(let i=0;i<p.length;i+=4)if(p[i+3]){const R=p[i],G=p[i+1],B=p[i+2];p[i]=R*(.213+C*.787-Z*.213)+G*(.715-C*.715-Z*.715)+B*(.072-C*.072+Z*.928);p[i+1]=R*(.213-C*.213+Z*.143)+G*(.715+C*.285+Z*.14)+B*(.072-C*.072-Z*.283);p[i+2]=R*(.213-C*.213-Z*.787)+G*(.715-C*.715+Z*.715)+B*(.072+C*.928+Z*.072);}
      g.putImageData(d,0,0);
    }catch{}
    return c;
  }
  // tấm và hàng hình của một bot: hình tự thêm hay dự bị (một hàng), hoặc một hàng trong tấm chung. null = hình đang tải.
  function skin(a){
    const {art,hue,look}=a.desk,own=art&&img[art.img];if(art&&!own)return null;
    if(own){own.single=true;return [hue!=null?tint(a.slug,own,0,1,hue):own,0];}
    return hue!=null?[tint(a.slug,img.bots,look,12,hue),0]:[img.bots,look];
  }
  const shadow=(x,y,r=14)=>{ctx.fillStyle='rgba(64,38,24,.27)';ctx.beginPath();ctx.ellipse(x,y+1,r,r*.32,0,0,6.29);ctx.fill();};
  const SEATED=new Set(['type','sleep','sit-south','sit-north','type-north']);
  function facing(a,p){
    if(ui.talk!==a.slug||p.moving)return null;const dx=boss.x-p.x,dy=boss.y-p.y;
    if(Math.hypot(dx,dy)>190)return 'south';return Math.abs(dx)>Math.abs(dy)*.45?(dx>0?'east':'west'):dy>0?'south':'north';
  }
  function bot({a,p,state},t){
    const seated=SEATED.has(state),y=p.y+(!seated||p.seat?0:a.desk.back?5:-8),busy=a.status==='work'&&!p.seat;
    const wob=seated?(state==='sleep'?Math.sin(t*2)*.016:busy?Math.sin(t*15+a.i)*.011:Math.sin(t*2.4+a.i)*.008):p.moving?0:Math.sin(t*2.6+a.i)*.013;
    if(ui.match&&!ui.match.has(a.slug))ctx.globalAlpha=.3;
    if(!seated)shadow(p.x,p.y);const k=skin(a);if(k)sprite(...k,state,p.x,y,66,wob+(a.rise>S.seconds()?.05:0));
    if(a.status==='needs'&&!seated&&(p.heading!=='north'||!p.moving)){A.box(p.x+9,p.y-27,12,15,1.5,'#fffaf0',1.5);ctx.fillStyle='#b98f5e';ctx.fillRect(p.x+11.5,p.y-23,7,1.2);ctx.fillRect(p.x+11.5,p.y-19.6,7,1.2);ctx.fillRect(p.x+11.5,p.y-16.2,4.6,1.2);}
    if(S.carrying(a)&&p.heading!=='north')A.parcel(p.x,p.y-9,.95);
    ctx.globalAlpha=1;
  }
  const outline=(s,x,y,px,fill,w=4)=>{ctx.font=`700 ${px}px ${FAMILY}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=w;ctx.strokeStyle='#3a2418';ctx.strokeText(s,x,y);ctx.fillStyle=fill;ctx.fillText(s,x,y);};
  function plate(name,x,y,px,isNew){            // tên bot; người mới có thêm ô đỏ chữ Mới
    if(isNew){
      ctx.font=`700 ${px}px ${FAMILY}`;const w=ctx.measureText(name).width,pw=px*2.5,l=x-(w+pw+6)/2;A.use(ctx);A.box(l,y-px*.7,pw,px*1.4,5,'#d9432f',1.6);
      ctx.font=`800 ${px*.9}px ${FAMILY}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffaf0';ctx.fillText('Mới',l+pw/2,y+px*.05);x=l+pw+6+w/2;
    }
    outline(name,x,y,px,'#fff3d6');
  }
  const wrapped=new Map();
  function lines(s,width,px){
    const key=s+'|'+(width|0)+'|'+px;if(wrapped.has(key))return wrapped.get(key);if(wrapped.size>200)wrapped.clear();
    ctx.font=`700 ${px}px ${FAMILY}`;const out=[''];for(const w of s.split(/\s+/)){const n=out.at(-1)?out.at(-1)+' '+w:w;if(ctx.measureText(n).width>width&&out.at(-1))out.push(w);else out[out.length-1]=n;}
    if(out.length>3){out.length=3;out[2]=out[2].replace(/.{0,2}$/,'')+'…';}wrapped.set(key,out);return out;
  }
  /* Bong bóng không che sư tử: né sang bên, không đủ chỗ thì chỉ còn dấu tròn */
  let lion=null;
  function dodge(x,y,w,h,bob){
    const top=y-h-8+bob,at=l=>({l,top}),hit=(l,t)=>lion&&l<lion.r&&l+w>lion.l&&t<lion.b&&t+h>lion.t,l=x-w/2;if(!hit(l,top))return at(l);
    const most=w/2-15,side=[lion.r+3,lion.l-3-w].filter(v=>Math.abs(v-l)<=most).sort((a,b)=>Math.abs(a-l)-Math.abs(b-l))[0];if(side!=null)return at(side);
    return null;
  }
  function bubble(a,x,y,s,count,t,reply=false){
    const px=Math.max(12.5,Math.min(15,8*C.z)),width=window.Device.phone?Math.max(78,Math.min(150,66*C.z)):Math.max(92,Math.min(150,66*C.z)),rows=lines(s,width-14,px),w=width,h=rows.length*px*1.13+13,bob=Math.sin(t*4+a.i)*2.4;
    const at=dodge(x,y,w,h,bob);if(!at){badge(x,y,reply?String(count):count>1?count+'!':'!',reply?'#3f8f3a':'#d9432f');return;}const {l,top}=at;ctx.fillStyle='#fffaf0';ctx.strokeStyle='#4a2e1f';ctx.lineWidth=2.6;ctx.lineJoin='round';
    ctx.beginPath();ctx.roundRect(l,top,w,h,9);ctx.stroke();ctx.fill();ctx.beginPath();ctx.moveTo(x-7,top+h-1);ctx.lineTo(x,y+bob);ctx.lineTo(x+7,top+h-1);ctx.fill();ctx.stroke();ctx.fillRect(x-6,top+h-3,12,3);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#3a2418';ctx.font=`700 ${px}px ${FAMILY}`;rows.forEach((r,i)=>ctx.fillText(r,x,top+7+px*.56+i*px*1.13));
    {const n=reply?String(count):count>1?count+'!':'!';ctx.beginPath();ctx.arc(l+w-2,top+2,count>1?12:10,0,6.29);ctx.fillStyle=reply?'#3f8f3a':'#d9432f';ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font=`800 15px ${FAMILY}`;ctx.fillText(n,l+w-2,top+3);}
    bubbles.push({slug:a.slug,reply,x:l,y:top,w,h:h+8});
  }
  function badge(x,y,s,c){ctx.beginPath();ctx.arc(x,y-11,10.5,0,6.29);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#4a2e1f';ctx.lineWidth=2.4;ctx.stroke();ctx.fillStyle='#fffaf0';ctx.font=`800 14px ${FAMILY}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,x,y-10);}
  function labels(people,t){
    ctx.setTransform(C.ratio,0,0,C.ratio,0,0);bubbles=[];if(roof<.6)Y.signs(ctx);
    {const v=boss.view(),p=C.screen(v.x,v.y),k=C.z;lion={l:p.x-17*k,r:p.x+17*k,t:p.y-66*k,b:p.y+(v.seated?-12*k:2)};}
    if(roof>.6)return;
    for(const k of [...people].sort((a,b)=>a.p.y-b.p.y)){
      const {a,p}=k,seated=!p.moving&&a.cell===a.home&&a.wanted==='desk'&&a.desk.stand==null,s=C.screen(p.x,p.y-(seated?a.desk.back?57:66:63)),b=T.bySlug(a.slug);
      if(s.x<-80||s.x>C.cw+80||s.y<-40||s.y>C.ch+80||!b)continue;
      if(ui.match&&!ui.match.has(a.slug))continue;
      const post=S.postOf(a);if(post&&document.body.classList.contains('at-stand'))continue;
      const nw=window.Newcomers.fresh(b),named=nw||ui.alt||ui.hover===a.slug||ui.near===a.slug||ui.match?.has(a.slug)||a.status==='needs';let y=s.y;
      if(named&&ui.talk!==a.slug){plate(b.name+(window.Receiving?.raised(b.id)?' ✦':''),s.x,y-7,Math.max(13,Math.min(17,8.6*C.z)),nw);y-=17;}
      if(ui.talk===a.slug)continue;
      if(!T.link.connected){badge(s.x,y,'?','#8d8780');continue;}
      if(b.state==='ask'&&(a.wanted==='director'||a.role==='director'&&seated)&&!p.moving){const list=T.freshAsks(b),q=list[0]??b.asks[0],row2=!seated&&p.y>300,n=list.length;if(row2)badge(s.x,y,n>1?n+'!':'!','#d9432f');else bubble(a,s.x,y,q?.question||q?.title||b.task||'Cần gặp sếp',n,t);}
      else if(post&&window.Conversation.unread(b))badge(s.x,y,String(window.Conversation.unread(b)),'#3f8f3a');
      else if(window.Conversation.unread(b))bubble(a,s.x,y,'Đã trả lời',window.Conversation.unread(b),t,true);
      else if(b.state==='ask')badge(s.x,y,a.status==='needs'?'!':'✓',a.status==='needs'?'#d9432f':'#5f9a35');
      else if(b.state==='err')badge(s.x,y,'!','#d9432f');
      else if(post)continue;                    // ngồi ở quầy: không treo thêm nhãn nào
      else if(window.Needs.of(a.slug)){badge(s.x,y,window.Needs.KIND[window.Needs.of(a.slug).loai].i,'#fffaf0');bubbles.push({slug:a.slug,need:true,x:s.x-16,y:y-28,w:32,h:32});}
      else if(b.state==='unknown')badge(s.x,y,'?','#8d8780');
      else if(a.wanted==='meeting'&&!p.moving)badge(s.x,y,'…','#4e8f86');
      else if(b.state==='wait')badge(s.x,y,'⧗','#b98324');
      else if(k.state==='sleep'){const f=(t*.45+a.i*.3)%1;ctx.globalAlpha=1-f;outline('z',s.x+12+f*10,y-f*22,13+f*5,'#fff3d6',3);ctx.globalAlpha=1;}
    }
  }
  function letters(){
    for(const l of F.letters){const to=l.to(),k=l.t,x=l.from.x+(to.x-l.from.x)*k,y=l.from.y+(to.y-l.from.y)*k-Math.sin(k*Math.PI)*90;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(k*9)*.3);A.box(-10,-7,20,14,2,'#fffaf0',2);ctx.beginPath();ctx.moveTo(-9,-6);ctx.lineTo(0,1.5);ctx.lineTo(9,-6);ctx.strokeStyle='#4a2e1f';ctx.lineWidth=1.5;ctx.stroke();A.box(-3,-1,6,6,3,'#d9432f',1);ctx.restore();}
  }
  /* sân nới về trái: chép lật dải cỏ và đường ở mép trái của hình nền */
  function ground(){
    const g=img.ground,o=W.ground,{y,h}=W.bounds,k=g.naturalWidth/o.w,w=390;ctx.drawImage(g,o.x,y,o.w,h);
    ctx.save();ctx.translate(o.x,0);ctx.scale(-1,1);ctx.drawImage(g,0,0,w*k,g.naturalHeight,-.5,y,w,h);ctx.restore();ctx.drawImage(g,0,0,w*k,g.naturalHeight,o.x-2*w,y,w+.5,h);
  }
  function draw(dt,t){
    const p=L.phase(),z=C.z*C.ratio,vx=C.cw/2/C.z+90,vy=C.ch/2/C.z,mid=C.x-C.side/2/C.z,inside=(mid>-10&&mid<1714&&C.y>-60&&C.y<930||mid>M.wing.x-10&&mid<=0&&C.y>-150&&C.y<600)&&(boss.inside()||!!C.focus||!!C.free);
    const want=!img.roof?0:C.shot?(C.y<985?0:1):inside?0:1;      // mái chưa tải về thì cứ để nhà mở
    roof+=Math.sign(want-roof)*Math.min(Math.abs(want-roof),dt*2.8);
    if(C.side||!img.ground){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#9fcb62';ctx.fillRect(0,0,canvas.width,canvas.height);}
    ctx.setTransform(z,0,0,z,(C.cw/2-C.x*C.z)*C.ratio,(C.ch/2-C.y*C.z)*C.ratio);
    const seen=(x,y,h=0)=>Math.abs(x-C.x)<vx&&y>C.y-vy-6&&y-h<C.y+vy+6;
    ctx.imageSmoothingQuality='medium';if(img.ground)ground();
    const people=S.actors.map(a=>{const p=S.place(a,dt);return {a,p,state:S.pose(a,p,facing(a,p))};}),working=people.filter(k=>!k.p.moving&&k.a.cell===k.a.home&&k.a.wanted==='desk'&&k.a.status==='work'),busy=new Set(working.map(k=>k.a.role));
    for(const k of people)if(!k.p.moving&&k.a.wanted!=='desk')busy.add(k.a.wanted);if(boss.inside())busy.add(M.roomAt(boss.x,boss.y)?.id);busy.add('products');
    const at=(list,back)=>{for(const o of list)if(seen(o.x,o.y,o.h+20))back.push({y:o.y,f:()=>A.stand(o.k,o.x,o.y,o.h,o.shake||/tree|pine|blossom/.test(o.k)?F.sway(o,t):0)});};
    const fences=(test,back)=>{for(const [x,y] of W.fence)if(img.fence&&test(y)&&seen(x+30,y,40))back.push({y:y+1,f:()=>ctx.drawImage(img.fence,x,y-39,60.6,40)});};
    const mark=boss.mark&&(()=>{const m=boss.mark,q=1+Math.sin(m.t*7)*.13;ctx.strokeStyle='#fffaf0';ctx.lineWidth=2.6;ctx.beginPath();ctx.ellipse(m.x,m.y,10*q,4.4*q,0,0,6.29);ctx.stroke();ctx.strokeStyle='#f0a800';ctx.lineWidth=1.4;ctx.stroke();});
    // sếp: nhún theo bước. Hai khung chạm đất hướng Đông gần giống nhau nên cho người nghiêng khác nhau ở từng bước.
    const own=boss.view(),me=()=>{const w=own.walk,bob=w==null?0:Math.abs(Math.sin(w*Math.PI*2))*2.2,lean=w==null||!/east|west/.test(own.pose)?0:w<.5?.035:-.02;if(!own.seated)shadow(own.x,own.y,15);sprite(img.director,0,own.pose,own.x,own.y-bob,71,w==null?Math.sin(t*2.4)*.012:0,lean);};
    const dust=k=>{for(const b of F.bits)if(b.k===k){const q=b.t/b.life;ctx.globalAlpha=(1-q)*(k==='dust'?.75:1);if(k==='dust'){ctx.fillStyle=`rgb(${b.c})`;ctx.beginPath();ctx.arc(b.x,b.y,b.r*(1+q),0,6.29);ctx.fill();}else{ctx.fillStyle=b.c;ctx.strokeStyle='#4a2e1f';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(b.x,b.y,b.r*1.4,b.r*.8,b.a+b.t*3,0,6.29);ctx.fill();ctx.stroke();}ctx.globalAlpha=1;}};
    let q=[];at(behind,q);fences(y=>y<896,q);
    if(roof<1){
      A.floor(p,t);L.shafts(ctx,p);A.walls();A.tv(M.screen,t);window.SkillShelf.sign(A);dust('dust');if(mark&&boss.mark.y<896)mark();
      const crowd=[...people.map(k=>k.p),boss];
      for(const f of M.furniture)if(seen(f.x,f.y,f.h))q.push({y:f.y,f:()=>A.furniture(f,t)});
      if(T.link.connected&&T.oldAsks().length)q.push({y:193.2,f:()=>A.pile(M.pile,T.oldAsks().length)});
      {const n=window.Receiving.count();if(n&&seen(M.dock.x,M.dock.y+40,120))q.push({y:677,f:()=>A.goods(M.dock,n)});}
      if(own.y<193&&own.x>92)q.push({y:193,f:()=>ctx.drawImage(img['director-desk'],98,78,200,138)});           // sếp ngồi sau bàn
      if(people.some(k=>k.a.off.x||k.a.off.y)){q.push({y:755,f:()=>ctx.drawImage(img['meeting-table'],410,645,270,160)});for(let i=0;i<3;i++)q.push({y:790,f:()=>ctx.drawImage(img['meeting-chair-'+i],410,645,270,160)});}
      for(const d of M.desks)if(seen(d.x,d.y,90)){
        const on=working.some(k=>k.a.slug===d.g),k=d.back&&people.find(k=>k.a.slug===d.g),turned=!d.back||!k||k.p.moving?!d.back:k.state==='sit-south'||k.state==='sleep';   // ghế quay ra ngoài khi bot nói chuyện hoặc nghỉ
        q.push(turned?{y:d.seat.y-4,f:()=>A.prop(13,d.seat.x,d.seat.y+(d.back?14:8),41,47)}:{y:d.seat.y+8,f:()=>A.stand('chair-back',d.seat.x,d.seat.y+14,38)},{y:d.y,f:()=>A.desk(d,on,t,p)});
      }
      q.push(...Y.items(ctx,t));for(const r of M.rooms)if(r.side)q.push({y:r.side.y+r.side.half,f:()=>A.sideDoor(r,crowd)});
      for(const r of M.rooms)q.push(r.north?{y:r.doorY,f:()=>A.northFront(r,crowd)}:{y:r.y+r.wall-4,f:()=>A.southArch(r)});
      q.push({y:895,f:()=>A.southWall(crowd)});
      for(const k of people)if(seen(k.p.x,k.p.y,100))q.push({y:(k.p.seat?.front??k.p.y)+1,f:()=>bot(k,t)});
    }else{dust('dust');if(mark)mark();}
    const out=ahead(boss.x,boss.y);if(!out)q.push({y:boss.y+1.5,f:me});
    q.sort((a,b)=>a.y-b.y).forEach(k=>k.f());
    if(roof>0){ctx.globalAlpha=roof;A.wingRoof();if(img.facade)ctx.drawImage(img.facade,-18,726,1740,170);ctx.drawImage(img.roof,-18,-158,1740,900);A.board(852,700,206,38,T.office.bien,25);ctx.globalAlpha=1;}
    q=[];at(front,q);fences(y=>y>=896,q);q.push({y:W.gate.y,f:()=>{A.stand('gate',W.gate.x,W.gate.y+2,132);if(img.gate)A.text(T.office.bien,W.gate.x,W.gate.y-100,11.5,'#3a2418',700,62);}});
    for(const c of F.cars)q.push({y:c.y,f:()=>{ctx.save();ctx.translate(c.x,c.y+Math.sin(t*18)*.5);if(c.dir<0)ctx.scale(-1,1);A.stand(c.k,0,0,c.k==='car-side'?82:104);ctx.restore();}});
    if(out){if(mark&&boss.mark.y>=896&&roof<1)mark();q.push({y:boss.y+1.5,f:me});}
    q.sort((a,b)=>a.y-b.y).forEach(k=>k.f());dust('leaf');
    {const f=W.props.find(o=>o.water);if(f&&seen(f.x,f.y,100)){ctx.fillStyle='rgba(225,248,255,.95)';for(let i=0;i<6;i++){const k=(t*.9+i/6)%1,s=i%2?1:-1;ctx.globalAlpha=1-k*.6;ctx.beginPath();ctx.ellipse(f.x+s*(6+k*28),f.y-78+k*k*44,1.6,2.6,0,0,6.29);ctx.fill();}ctx.globalAlpha=1;}}
    L.paint(ctx,C,p,roof,busy,[...working.map(k=>M.deskBy[k.a.slug]).filter(d=>d.stand==null),...Y.lamps().map(q=>({x:q.x-8,y:q.y+46}))],F.clouds,[...lights,...F.cars.map(c=>({x:c.x+c.dir*110,y:c.y-14,r:90}))]);
    letters();labels(people,t);
    spots=people;return p;
  }
  function pick(mx,my){
    const at=C.world(mx,my),lion=!C.focus&&Math.abs(at.x-boss.x)<17&&at.y<boss.y-4&&at.y>boss.y-62;
    if(roof>.6)return lion?{suit:true}:null;
    const b=bubbles.findLast(b=>mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h);if(b)return b.need?{need:b.slug}:{bot:b.slug,reply:b.reply};
    const w=C.world(mx,my),hit=spots.filter(({p})=>Math.abs(w.x-p.x)<21&&w.y<p.y+6&&w.y>p.y-66).sort((a,b)=>b.p.y-a.p.y)[0];if(hit)return {bot:hit.a.slug};{const g=at.x<40?Y.pick(mx,my,at):null;if(g)return g;}if(lion)return {suit:true};
    if(Math.abs(w.x-M.screen.x)<M.screen.w/2&&Math.abs(w.y-M.screen.y)<M.screen.h/2)return {meet:true};
    if(Math.abs(w.x-M.dock.x)<56&&w.y<676&&w.y>600)return {goods:true};
    if(T.oldAsks().length&&Math.abs(w.x-M.pile.x)<24&&w.y<M.pile.y+6&&w.y>M.pile.y-40)return {pile:true};
    if(window.SkillShelf.hit(w))return {skills:true};
    if(w.x>104&&w.x<290&&w.y>84&&w.y<190)return {desk:true};
    if(Math.abs(w.x-M.board.x)<36&&w.y<M.board.y&&w.y>M.board.y-M.board.h)return {board:true};
    return null;
  }
  /* cho Phòng sản phẩm: mặt bot để làm thẻ hình, và bot ngồi vẽ vào khung hình khác */
  function bust(a){const k=skin(a);if(!k)return null;const [sheet,row]=k,cw=(sheet.naturalWidth??sheet.width)/18,ch=(sheet.naturalHeight??sheet.height)/(sheet.single?1:12);return {sheet,sx:cw*.06,sy:row*ch+ch*.04,sw:cw*.88,sh:ch*.8};}
  function seated(x,a,px,py){const keep=ctx;ctx=x;try{const k=skin(a);if(k)sprite(...k,'sit-south',px,py,66);}finally{ctx=keep;}}
  return {canvas,draw,pick,ui,bust,seated,get ctx(){return ctx;},get signs(){return {bubbles,lion};},get roof(){return roof;},set roof(v){roof=v;}};
})();
