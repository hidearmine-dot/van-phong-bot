'use strict';
/* Phần nhà: sàn, tường, cửa, biển phòng, đồ rời. */
window.BuildingArt = (() => {
  const M=window.OfficeLayout,{img,size}=window.GameAssets,INK='#4a2e1f',ease=new Map();
  let ctx;
  const use=c=>{ctx=c;};
  function box(x,y,w,h,r,fill,line=2,stroke=INK){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(line){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}}
  const prop=(i,x,y,w,h=w)=>ctx.drawImage(img.props,i%4*144,(i/4|0)*144,144,144,x-w/2,y-h,w,h);
  function stand(k,x,y,h,rot=0){if(!img[k])return;const s=size(img[k]),w=h*s.w/s.h;if(rot){ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.drawImage(img[k],-w/2,-h,w,h);ctx.restore();}else ctx.drawImage(img[k],x-w/2,y-h,w,h);}
  const text=(s,x,y,px,fill,weight=700,room=0)=>{ctx.font=`${weight} ${px}px ${window.Device.font}`;if(room){const w=ctx.measureText(s).width;if(w>room)ctx.font=`${weight} ${px*room/w}px ${window.Device.font}`;}   // tên dài thì thu chữ cho vừa biển
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fill;ctx.fillText(s,x,y);};
  function board(x,y,w,h,label,px,hang=0){
    if(hang){ctx.strokeStyle=INK;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x-w*.32,y-h/2-hang);ctx.lineTo(x-w*.32,y-h/2);ctx.moveTo(x+w*.32,y-h/2-hang);ctx.lineTo(x+w*.32,y-h/2);ctx.stroke();}
    box(x-w/2,y-h/2,w,h,4,'#8a5630',2);box(x-w/2+3,y-h/2+3,w-6,h-6,2.5,'#f7dfae',1.1);text(label,x,y+.8,px,'#3a2418',700,w-12);
  }
  /* Cánh trái: nền Phòng sản phẩm, và hành lang nối dài bằng chính nền hành lang nhà chính (hoa văn thảm lặp mỗi 44 đơn vị) */
  // mặt kính ba cửa sổ, chừa rèm, theo điểm ảnh của phong-nen.png: để ban đêm chỉ tối phần kính
  const PANES=[[293,283,275,493,482,475],[730,720,712,922,908,902],[1165,1155,1147,1361,1349,1343]].map(([a,b,c,d,e,f])=>[[a,66],[b,103],[c,118],[c,153],[d,153],[d,118],[e,103],[f,66]]);
  function wingFloor(p){
    const r=M.rooms.find(r=>r.glass),f=img.floor,k=f.naturalWidth/M.width,strip=(sx,w,dx,dw=w)=>ctx.drawImage(f,sx*k,384*k,w*k,144*k,dx,384,dw,144);
    ctx.save();ctx.beginPath();ctx.rect(-744,384,848,144);ctx.clip();for(let i=1;i<=4;i++)strip(230,265,230-264*i,265);strip(26,79,-722);strip(26,14,-744,23);ctx.restore();
    if(img.room)ctx.drawImage(img.room,r.x,r.y,r.w,r.h);else{ctx.fillStyle='#f1b27a';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle='#ffd9b0';ctx.fillRect(r.x,r.y,r.w,r.wall-10);}
    if(p.night>.05&&img.room){ctx.fillStyle=`rgba(28,34,84,${Math.min(.72,p.night*.8)})`;ctx.beginPath();for(const w of PANES)w.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](r.x+(x-115)*r.w/1435,r.y+(y-22)*r.h/863));ctx.fill();}
  }
  function floor(p,t){
    ctx.drawImage(img.floor,24,24,3360,1768,12,12,1680,884);wingFloor(p);
    for(const [x,y,w,h,c] of M.rugs){box(x,y,w,h,9,c,1.6,'#9a7a55');box(x+5,y+5,w-10,h-10,6,'rgba(255,255,255,0)',1.3,'rgba(255,250,232,.75)');}
    if(p.night>.05){ctx.globalAlpha=Math.min(1,p.night*1.2);ctx.drawImage(img.windows,0,0,M.width,M.height);ctx.globalAlpha=1;}
    for(const d of M.marks.wall)stand(d.k,d.x,d.y,d.h);
    const s=M.marks.sign;board(s.x,s.y,s.w,25,window.Coordination.office.bien,13.5);clock(M.marks.clock);
    const v=M.marks.server;for(let i=0;i<5;i++)if(Math.sin(t*(3+i*.8)+i*3)>-.05){ctx.fillStyle=i===2?'#ffca6b':'#99f0b0';ctx.fillRect(v.x+8,v.y-14+i*8.2,3,2);}
    const q=M.marks.steam;for(let i=0;i<4;i++){const f=(t*.55+i*.25)%1;ctx.fillStyle=`rgba(255,250,235,${.4*(1-f)})`;ctx.beginPath();ctx.ellipse(q.x+Math.sin(t*2+i+f*6)*4,q.y-f*30,2+5*f,1.5+3.4*f,0,0,6.3);ctx.fill();}
  }
  function clock({x,y}){
    const d=window.Lighting.date();stand('wallclock',x,y+12,24);
    for(const [a,l,c,w] of [[(d.getHours()%12+d.getMinutes()/60)*Math.PI/6,4.6,INK,1.8],[d.getMinutes()*Math.PI/30,6.8,INK,1.4],[d.getSeconds()*Math.PI/30,7,'#cf4a35',.8]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.sin(a)*l,y-Math.cos(a)*l);ctx.stroke();}
  }
  function wallCap(x,y,w,h){box(x,y,w,h,2,'#c08a5a',2);ctx.fillStyle='rgba(255,236,200,.45)';ctx.fillRect(x+2,y+1.6,w-4,Math.min(3,h/3));}
  function walls(){
    const z=M.wing,d=M.rooms.find(r=>r.side);wallCap(12,12,1680,13);wallCap(z.x,z.y,24-z.x+6,13);wallCap(z.x,z.y,13,z.b-z.y);wallCap(z.x,523,24-z.x,13);wallCap(12,523,13,373);wallCap(18,z.y,12,d.side.y-d.side.half-z.y);wallCap(18,d.side.y+d.side.half,12,384-d.side.y-d.side.half);wallCap(1679,12,13,884);
    for(const r of M.rooms){if(r.x>30)wallCap(r.x-5,r.y,10,r.h);}
    wallCap(979,528,10,360);wallCap(715,528,10,360);
    for(const [a,b] of [[24,167],[229,517],[575,731],[785,919],[973,1127],[1189,1476],[1534,1680]])wallCap(a,523,b-a,9);
  }
  function openness(id,near){const k=(ease.get(id)??0)*.86+(near?.14:0);ease.set(id,k);return k;}
  function glass(l,y,w){if(w<=1)return;box(l,y-15,w,20,2,'rgba(196,233,230,.5)',1.9);ctx.fillStyle='rgba(255,255,255,.6)';ctx.fillRect(l+3,y-12,Math.min(26,w-6),1.8);ctx.fillStyle='#d9a066';ctx.fillRect(l+1,y+1,w-2,3);}
  // vách kính + khung cửa + biển treo của phòng phía trên
  function northFront(r,people){
    if(r.glass&&img.front){const h=r.h*img.front.naturalHeight/863;ctx.drawImage(img.front,r.x,r.y+r.h-h,r.w,h);return;}
    const y=r.doorY,k=openness(r.id,people.some(p=>Math.abs(p.x-r.door)<40&&Math.abs(p.y-y)<44)),h=r.half;
    glass(r.x+5,y,r.door-h-r.x-7);glass(r.door+h+2,y,r.x+r.w-r.door-h-7);
    const leaf=(h-3)*(1-k*.86);glass(r.door-h+3,y,leaf);glass(r.door+h-3-leaf,y,leaf);
    for(const x of [r.door-h,r.door+h])box(x-3.5,y-31,7,37,2,'#b87d49',2);
    ctx.globalAlpha=1-k*.72;box(r.door-h-7,y-38,h*2+14,7,2.5,'#a86a3a',2);sign(r,r.door,y-21);ctx.globalAlpha=1;
  }
  const wide=new Map();
  function sign(r,x,y){if(!wide.has(r.id)){ctx.font='700 11px '+window.Device.font;wide.set(r.id,ctx.measureText(r.tag).width+18);}board(x,y,wide.get(r.id),19,r.tag,11,3);}
  /* cửa thông giữa hai phòng, trên tường dọc: hai trụ và cánh kính mở dần khi có người tới */
  function sideDoor(r,people){
    const {y,half:h}=r.side,x=r.x,k=openness('side-'+r.id,people.some(p=>Math.abs(p.x-x)<46&&Math.abs(p.y-y)<44)),leaf=(h-4)*(1-k*.88);
    for(const t of [y-h+3,y+h-3-leaf]){box(x-3,t-6,6,leaf+4,2,'rgba(196,233,230,.72)',1.8);ctx.fillStyle='rgba(255,255,255,.65)';ctx.fillRect(x-1.4,t-2,1.8,Math.max(0,leaf-6));}
    for(const t of [y-h,y+h])box(x-7,t-7,14,11,2,'#b87d49',2);
  }
  function southArch(r){                 // vòm cửa che đầu người đi qua, biển gắn trên vòm
    const x=r.door-r.half-6,w=r.half*2+12;ctx.drawImage(img.floor,x*2,532*2,w*2,14*2,x,532,w,14);wallCap(x-2,523,w+4,9);sign(r,r.door,527);
  }
  function southWall(people){
    const e=M.entrance,k=openness('entrance',people.some(p=>Math.abs(p.x-e.x)<60&&Math.abs(p.y-e.y)<56));
    wallCap(12,880,e.x-e.half-12,16);wallCap(e.x+e.half,880,1692-e.x-e.half,16);
    const leaf=(e.half-2)*(1-k*.88);glass(e.x-e.half+1,892,leaf);glass(e.x+e.half-1-leaf,892,leaf);
    for(const x of [e.x-e.half,e.x+e.half])box(x-5,868,10,30,2,'#b87d49',2);
  }
  function desk(d,on,t,p){
    ctx.drawImage(d.back?img['desk-rear']:img.desk,d.x-57,d.y-83,114,86);if(typeof d.prop!=='string')prop(d.prop,d.x-38,d.y-43,23);else if(img[d.prop])ctx.drawImage(img[d.prop],d.x-49.5,d.y-66,23,23);
    if(d.back){if(on)code(d,t);return;}
    if(on){ctx.globalAlpha=.32+.12*Math.sin(t*3+d.x);ctx.strokeStyle='#a9f0ff';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(d.x+4,d.y-70);ctx.lineTo(d.x+46,d.y-70);ctx.stroke();ctx.globalAlpha=1;}
  }
  // màn hình nhìn thấy được ở bàn quay lưng: vài dòng chữ chạy khi bot đang làm
  function code(d,t){
    const x=d.x+4,y=d.y-77;ctx.fillStyle='#16303a';ctx.fillRect(x,y,32,18);
    for(let i=0;i<5;i++){const n=Math.floor(t*1.6+d.x)+i,w=6+(n*37%19);ctx.fillStyle=n%3?'#8fe3c4':'#ffd27a';ctx.fillRect(x+3+(n%2)*3,y+2.4+i*3.1,i===4?w*((t*1.6+d.x)%1):w,1.5);}
    ctx.globalAlpha=.10+.05*Math.sin(t*3+d.x);ctx.fillStyle='#a9f0ff';ctx.fillRect(x-3,y-3,38,24);ctx.globalAlpha=1;
  }
  function furniture(f,t){
    if(f.k==='plant'){const w=f.h;ctx.save();ctx.translate(f.x,f.y);ctx.drawImage(img.props,0,3*144+100,144,44,-w/2,-w*44/144,w,w*44/144);ctx.translate(0,-w*44/144);ctx.rotate(Math.sin(t*1.5+f.x*.02)*.035);ctx.drawImage(img.props,0,3*144,144,101,-w/2,-w*100/144,w,w*101/144);ctx.restore();}
    else if(f.k==='reception')prop(14,f.x,f.y,126,99);else if(f.k==='cooler')prop(15,f.x,f.y,58,76);
    else stand(f.k,f.x,f.y,f.h);
  }
  // chồng "Việc cũ" trên bàn Giám đốc: mỗi câu một tờ, có biển ghi số
  function pile({x,y},n){
    const k=Math.min(7,n+1);for(let i=0;i<k;i++){ctx.save();ctx.translate(x+(i%2?1.4:-1),y-i*3);ctx.rotate((i%3-1)*.05);box(-17,-10,34,11,1.5,i%2?'#fffaf0':'#f3e3bd',1.5);ctx.restore();}
    board(x,y-k*3-13,58,17,'Việc cũ '+n,10.5);
  }
  /* hộp hàng: bot ôm trên tay, hoặc xếp trên quầy sảnh kèm biển ghi số */
  function parcel(x,y,s=1){box(x-10*s,y-15*s,20*s,15*s,1.5,'#d9a066',1.8);ctx.fillStyle='#f3dfb2';ctx.fillRect(x-2.4*s,y-14*s,4.8*s,13*s);ctx.fillStyle='#b8793f';ctx.fillRect(x-9*s,y-10.5*s,18*s,1.4);}
  function goods({x,y},n){const k=Math.min(3,n);if(k>2)parcel(x,y-14);parcel(x-(k>1?11:0),y);if(k>1)parcel(x+11,y);board(x,y+24,92,18,'Nhận hàng '+n,11.5);}
  // màn hình phòng họp: ba dòng Đêm qua, Vướng, Đáng làm
  function tv({x,y},t){['#6fbf5f','#e0604a','#f0b429'].forEach((c,i)=>{const w=44+((i*17)%14),yy=y-11+i*9;ctx.fillStyle=c;ctx.fillRect(x-32,yy,9,4);ctx.fillStyle='rgba(235,244,250,.85)';ctx.fillRect(x-20,yy+.8,w*Math.min(1,.7+.3*Math.sin(t*.6+i)**2),2.4);});}
  /* Mái cánh trái lấy một dải liền 0..790 của hình mái nhà chính nên không có vệt nối dọc. Bỏ các hàng ngói có ống khói (168..536). Làm một lần. */
  let cap=null;
  function wingRoof(){
    if(!img.roof||!img.facade)return;const f=img.facade,q=f.naturalWidth/1740,left=-774;ctx.drawImage(f,0,0,790*q,f.naturalHeight,left,370,790,170);
    if(cap?.src!==img.roof){
      const s=img.roof.naturalWidth/1740,c=document.createElement('canvas'),x=c.getContext('2d'),A0=158,B0=537,rest=900-B0;c.src=img.roof;c.width=790*s;c.height=(A0+rest)*s;
      x.drawImage(img.roof,0,0,790*s,A0*s,0,0,790*s,A0*s);x.drawImage(img.roof,0,B0*s,790*s,rest*s,0,A0*s,790*s,rest*s);cap=c;
    }
    ctx.drawImage(cap,left,386-521,790,521);
  }
  return {wingRoof,sideDoor,tv,parcel,goods,use,pile,floor,walls,northFront,southArch,southWall,desk,furniture,stand,prop,box,text,board};
})();
