'use strict';
/* Phòng sản phẩm: mỗi dự án một quầy. Tình trạng nằm ở chính cái quầy: đèn = đang chạy hoặc có món mới, chuông = có chỗ vướng,
   hộp quà = món mới, vải phủ = lâu chưa làm, người ngồi = bot phụ trách. Hình và chỗ đặt từng món ở data/stands.js. */
window.Showroom = (() => {
  const H=window.Hud,P=window.Projects,S=window.OfficeSimulator,N=window.OfficeNavigation,A=window.BuildingArt,C=window.GameCamera,B=window.Boss,W=window.PlayerNavigation,M=window.OfficeLayout,L=window.Lighting,K=window.StandArt,{img,size}=window.GameAssets,{phone,font}=window.Device,{el,btn}=H;
  const Q=M.stands,PER=Q.spots.length,shades=new Map();let page=0,plates=[],zoomWas=null,layoutKey='',postKey='';
  const all=()=>P.data?.duAn??[],pages=()=>Math.max(1,Math.ceil(all().length/PER)),shown=()=>all().slice(page*PER,page*PER+PER),room=M.rooms.find(r=>r.id==='products');
  /* ---- đọc tình trạng: chỉ từ dữ liệu, không đoán ---- */
  function look(p){
    const n=p.la.n,busy=p.dangLam.length>0;
    return {light:busy||n>0?'sang':p.la.loi?'chua-ro':'tat',bell:p.soVuong>0||p.vuong.length>0,gifts:Math.min(3,n),cover:!p.la.loi&&!busy&&!!p.la.vang,who:p.bot?atStand(p)?'bot':'the':p.chuaCanBot?'khong':'ghe'};
  }
  const actor=p=>p.bot?S.byId.get(p.bot.slug):null,atStand=p=>{const a=actor(p);return !!a&&S.postOf(a)===p.id;};
  /* ---- quầy nào, đặt ở đâu ---- */
  const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h;};
  const artOf=p=>Object.hasOwn(K.items,p.quay??'')?p.quay:K.common[hash(p.id)%K.common.length];
  function geometry(p,i){
    const key=artOf(p),a=K.items[key],s=all().length===1?{x:-374,y:132,big:true}:Q.spots[i],big=s.big&&(p.trongTam||all().length===1);
    let w=(big?Q.big:Q.small)*a.k,h=w*a.h/a.w;if(h>Q.tall){w*=Q.tall/h;h=Q.tall;}
    const sx=Math.max(-738+w/2,s.x),at=([u,v])=>({x:sx+(u-a.foot[0])*w,y:s.y+(v-a.foot[1])*h});
    return {p,i,key,a,x:sx,y:s.y,w,h,big,at};
  }
  const stands=()=>shown().map(geometry);
  const seatOf=g=>{const q=g.at(g.a.seat);return {x:Math.max(-722,Math.min(4,q.x)),y:q.y,far:true,front:g.y+.5};};
  /* Bày lại phòng khi số quầy đổi, rồi báo cho hoạt cảnh biết bot nào ngồi quầy nào.
     Bot có bàn trong phòng Giám đốc (trợ lý) luôn ngồi cạnh sếp, quầy của họ chỉ dựng thẻ hình. */
  function arrange(){
    for(const k of new Set(all().map(artOf)))if(!img['stand-'+k])window.GameAssets.need('stand-'+k,K.file(k)).then(()=>window.ProjectCard?.again());
    page=Math.min(page,pages()-1);const list=stands(),k=list.map(g=>[g.x|0,g.y|0,g.w|0]).join('|');
    if(k!==layoutKey){layoutKey=k;M.setStands(list.map(g=>({x:g.x,y:g.y,w:g.w*(g.a.solid??.9)})));const z=M.wing,box=[z.x,z.y,z.r+20,z.b];N.rebuild(box);W.rebuild(box);S.resettle();if(!W.clear(B.x,B.y)&&!B.sit){const q=W.snap(B.x,B.y);if(q)B.place(q);}}
    const used=new Set(),cells=new Set(),posts=[];
    for(const g of list){const s=g.p.bot?.slug;if(!s||used.has(s)||!S.byId.has(s)||S.byId.get(s).role==='director')continue;const seat=seatOf(g),cell=N.near(seat.x,seat.y+10,cells);if(cell<0)continue;used.add(s);cells.add(cell);posts.push({slug:s,id:g.p.id,cell,seat});}
    const pk=JSON.stringify(posts);if(pk!==postKey){postKey=pk;S.setPosts(posts);}
    pager();
  }
  function turn(d){const n=pages();page=(page+d+n)%n;arrange();}
  /* ---- vẽ ---- */
  // quầy tắt đèn: hình tối đi, tô một lần rồi giữ lại
  function shaded(key){
    const src=img['stand-'+key];if(!src)return null;if(shades.has(key))return shades.get(key);
    const s=size(src),c=document.createElement('canvas');c.width=s.w;c.height=s.h;const x=c.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='source-atop';x.fillStyle='rgba(66,52,74,.34)';x.fillRect(0,0,s.w,s.h);shades.set(key,c);return c;
  }
  const put=(x,k,q,w)=>{const im=img['stand-'+k];if(!im)return;const s=size(im),h=w*s.h/s.w;x.drawImage(im,q.x-w/2,q.y-h,w,h);};
  function face(x,p,q){                           // thẻ hình nhỏ của bot, dựng trên ghế khi bot đang bận ở chỗ khác
    const a=actor(p),w=25,h=29,l=q.x-w/2,t=q.y-h;x.save();x.lineJoin='round';
    x.beginPath();x.roundRect(l,t,w,h,3);x.fillStyle='#fffaf0';x.fill();x.lineWidth=2;x.strokeStyle='#4a2e1f';x.stroke();
    const face=a&&window.GameScene.bust(a);if(face){const {sheet,sx,sy,sw,sh}=face;x.beginPath();x.rect(l+2.5,t+2.5,w-5,h-5);x.clip();x.fillStyle='#ffe3b0';x.fill();x.drawImage(sheet,sx,sy,sw,sh,l+2.5,t+3,w-5,(w-5)*sh/sw);}
    x.restore();
  }
  function ringLight(x,g,t){                      // đèn vòng: sáng ở vành và hắt ra ngoài, để trống vật ở giữa
    const [u,v,rr,th]=g.a.ring,q=g.at([u,v]),R=rr*g.w,b=th*g.w,out=R*1.65,k=.9+Math.sin(t*2.2+g.x)*.05,f=x.createRadialGradient(q.x,q.y,R-b/2,q.x,q.y,out);
    f.addColorStop(0,'rgba(255,226,160,0)');f.addColorStop(.12,'rgba(255,220,150,.62)');f.addColorStop(.4,'rgba(255,196,110,.24)');f.addColorStop(1,'rgba(255,170,90,0)');
    x.save();x.globalCompositeOperation='screen';x.globalAlpha=k;x.fillStyle=f;x.beginPath();x.arc(q.x,q.y,out,0,6.29);x.arc(q.x,q.y,R-b/2,0,6.29,true);x.fill();x.globalCompositeOperation='source-over';x.strokeStyle='#fff2c9';x.lineWidth=b*.62;x.beginPath();x.arc(q.x,q.y,R,0,6.29);x.stroke();x.restore();
  }
  function drawStand(x,g,t=0){
    const s=look(g.p),{a}=g,im=s.light==='tat'?shaded(g.key):img['stand-'+g.key],seat=seatOf(g),part=(k,[u,v,w])=>put(x,k,g.at([u,v]),w*g.w);
    x.fillStyle='rgba(64,38,24,.2)';x.beginPath();x.ellipse(g.x,g.y-3,g.w*.5,9,0,0,6.29);x.fill();
    if(s.light==='sang'){x.save();x.globalCompositeOperation='screen';x.globalAlpha=.42;x.drawImage(L.glow,g.x-g.w*.72,g.y-30,g.w*1.44,60);x.restore();}
    if(im)x.drawImage(im,g.x-a.foot[0]*g.w,g.y-a.foot[1]*g.h,g.w,g.h);else{A.use(x);A.box(g.x-g.w/2,g.y-34,g.w,34,4,'#c98d55',2);}
    if(s.light==='sang'&&a.ring)ringLight(x,g,t);else if(s.light==='sang'){const q=g.at(a.lamp),r=(a.glow??.3)*g.w*(1+Math.sin(t*2.2+g.x)*.03);x.save();x.globalCompositeOperation='screen';x.drawImage(L.glow,q.x-r,q.y-r,r*2,r*2);x.globalAlpha=.75;x.drawImage(L.glow,q.x-r*.42,q.y-r*.42,r*.84,r*.84);x.restore();}
    if(s.cover&&img['stand-vai']){const [u,v,w,h]=a.cloth,q=g.at([u,v]);x.drawImage(img['stand-vai'],q.x,q.y,w*g.w,h*g.h);}
    for(let i=0;i<s.gifts;i++)part('qua-'+(i+1),a.gifts[i]);
    if(s.bell){const q=g.at(a.bell),ring=Math.max(0,Math.sin(t*1.7+g.x))**8*Math.sin(t*34)*.12;x.save();x.translate(q.x,q.y);x.rotate(ring);put(x,'chuong',{x:0,y:0},a.bell[2]*g.w);x.restore();}
    if(s.who!=='khong')part('ghe',a.chair);
    if(s.who==='the'){const c=g.at(a.chair);face(x,g.p,{x:c.x,y:c.y-a.chair[2]*g.w*.82});}
  }
  function tray(x){                               // khay giấy ở cửa phòng, có số việc chưa rõ
    const n=P.data?.chuaRo.length;if(!n)return;const {x:cx,y}=M.tray;A.use(x);
    A.box(cx-17,y-20,4,20,1,'#8a5630',1.6);A.box(cx+13,y-20,4,20,1,'#8a5630',1.6);A.box(cx-21,y-26,42,9,2,'#c98d55',2);
    for(let i=0;i<Math.min(4,n);i++){x.save();x.translate(cx-1,y-27-i*3);x.rotate((i%3-1)*.06);A.box(-15,-7,30,8,1,i%2?'#fffaf0':'#f3e3bd',1.3);x.restore();}
    const top=y-46-Math.min(4,n)*3;x.beginPath();x.arc(cx-18,top+10,n>9?10:8.5,0,6.29);x.fillStyle='#d9432f';x.fill();x.lineWidth=2;x.strokeStyle='#4a2e1f';x.stroke();A.text(n>99?'99+':String(n),cx-18,top+10.6,n>9?10:11.5,'#fff',800);
  }
  /* cho scene.js: các vật cần xếp lớp theo chân */
  const items=(x,t)=>[...stands().map(g=>({y:g.y,f:()=>drawStand(x,g,t)})),...(P.data?.chuaRo.length?[{y:M.tray.y,f:()=>tray(x)}]:[])];
  const lamps=()=>stands().filter(g=>look(g.p).light==='sang').map(g=>g.at(g.a.lamp));
  /* Bảng tên dưới chân quầy, vẽ theo điểm ảnh màn hình. Bề ngang không quá khoảng cách tới quầy bên cạnh nên không bao giờ chồng nhau. */
  function wrap(x,s,max){
    const fit=t=>x.measureText(t).width<=max,cut=t=>{if(fit(t))return t;while(t.length>1&&!fit(t+'…'))t=t.slice(0,-1).trimEnd();return t+'…';};if(fit(s))return [s];
    const words=s.split(/\s+/);let one=words.shift();while(words.length&&fit(one+' '+words[0]))one+=' '+words.shift();return words.length?[cut(one),cut(words.join(' '))]:[cut(one)];
  }
  function plate(x,g,list,z){                     // cỡ chữ theo mức phóng; tên dài thì xuống hàng
    const px=Math.max(11.5,Math.min(25,16.2*z)),gap=Math.min(Q.pitch*1.3,...list.filter(o=>o!==g&&o.y>g.y-60&&o.y<g.y+60).map(o=>Math.abs(o.x-g.x)))*z-8,pad=px*.72;
    x.font=`700 ${px}px ${font}`;const rows=wrap(x,g.p.ten,Math.max(14,gap-pad*2));return {px,rows,w:Math.min(gap,Math.max(...rows.map(r=>x.measureText(r).width))+pad*2),h:rows.length*px*1.08+px*.72};
  }
  function signs(x){
    plates=[];if(H.sheetName==='quay')return;const list=stands();x.textAlign='center';x.textBaseline='middle';
    for(const g of list){
      const s=C.screen(g.x,g.y+9);if(s.x<-200||s.x>C.cw+200||s.y<-90||s.y>C.ch+40)continue;
      const {px,rows,w,h}=plate(x,g,list,C.z),l=s.x-w/2,r=Math.min(7,px*.36);
      x.fillStyle='rgba(58,36,24,.28)';x.beginPath();x.roundRect(l,s.y+2.5,w,h,r);x.fill();const f=x.createLinearGradient(0,s.y,0,s.y+h);f.addColorStop(0,'#fff3d2');f.addColorStop(1,'#f0d9a6');
      x.fillStyle=f;x.strokeStyle='#5a3a26';x.lineWidth=Math.max(1.8,px*.12);x.beginPath();x.roundRect(l,s.y,w,h,r);x.fill();x.stroke();x.fillStyle='#3a2418';rows.forEach((t,i)=>x.fillText(t,s.x,s.y+h/2+(i-(rows.length-1)/2)*px*1.08+px*.05));
      const m=window.ProjectRoom.mark(g.p.id);if(m){const q=Math.max(9,px*.62),t=m==='!'?'!':m>9?'9+':String(m);x.beginPath();x.arc(l+w-2,s.y+1,q,0,6.29);x.fillStyle=m==='!'?'#d9432f':'#3f8f3a';x.fill();x.lineWidth=Math.max(1.8,px*.12);x.strokeStyle='#4a2e1f';x.stroke();x.fillStyle='#fff';x.font=`800 ${q*1.15}px ${font}`;x.fillText(t,l+w-2,s.y+1.5+q*.05);}
      plates.push({id:g.p.id,x:l,y:s.y,w,h});
    }
  }
  function pick(mx,my,w){
    const b=plates.find(b=>mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h);if(b)return {stand:b.id};
    if(P.data?.chuaRo.length&&Math.abs(w.x-M.tray.x)<28&&w.y<M.tray.y+4&&w.y>M.tray.y-62)return {unclear:true};
    const g=stands().findLast(g=>Math.abs(w.x-g.x)<g.w/2&&w.y<g.y+4&&w.y>g.y-g.h);return g?{stand:g.p.id}:null;
  }
  const inRoom=()=>M.areaAt(B.x,B.y)===room&&B.inside();
  function near(){
    if(!B.inside())return null;const u=M.tray.use,d=Math.hypot(u.x-B.x,u.y-B.y);if(P.data?.chuaRo.length&&d<34)return {d,unclear:true,p:{x:M.tray.x,y:M.tray.y-70}};
    if(!inRoom())return null;let best=null;
    for(const g of stands()){const dx=Math.max(0,Math.abs(B.x-g.x)-g.w*.36),dy=B.y-(g.y+24),k=Math.hypot(dx,dy);if(k<44&&(!best||k<best.d))best={d:k,stand:g.p.id,p:{x:g.x,y:g.y-g.h-20}};}
    return best;
  }
  /* ---- camera ---- */
  const viewZoom=()=>Math.max(C.least(),Math.min(C.cw/Q.view.w,(C.ch-64)/Q.view.h));
  /* Khung nhìn khi mở phòng: mọi quầy, bảng tên, bot ngồi quầy (và khay giấy nếu còn chỗ) nằm ngoài đồng hồ, bản đồ nhỏ, cụm nút, thanh nhân viên.
     Chỗ của các thứ đó đo thẳng trên màn hình, nên đổi cỡ cửa sổ hay thêm nút vẫn đúng. */
  let framed=null,frameKey='';
  const covers=()=>[...document.querySelectorAll('#clock .plank,#minimap,#corner button,#dock .face,#stand-pages')].map(n=>n.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left-8|0,r.top-12|0,Math.ceil(r.right+8),Math.ceil(r.bottom+10)]);
  function solve(tray){
    const no=covers(),x=window.GameScene.ctx,list=stands(),M6=6,top=viewZoom();x.save();
    const solid=list.flatMap(g=>{const q=seatOf(g);return [[g.x-g.w/2,g.y-g.h,g.x+g.w/2,g.y+6],...(look(g.p).who==='khong'?[]:[[q.x-24,q.y-66,q.x+24,q.y+6]])];});if(tray)solid.push([M.tray.x-30,M.tray.y-62,M.tray.x+24,M.tray.y+2]);
    let found=null;
    for(let z=top;z>top*.5&&!found;z-=.012){
      const box=[...solid.map(b=>b.map(v=>v*z)),...list.map(g=>{const p=plate(x,g,list,z);return [g.x*z-p.w/2,(g.y+9)*z,g.x*z+p.w/2,(g.y+9)*z+p.h+4];})];if(!box.length)break;
      const lo=i=>Math.min(...box.map(b=>b[i])),hi=i=>Math.max(...box.map(b=>b[i])),x0=M6-lo(0),x1=C.cw-M6-hi(2),y0=M6-lo(1),y1=C.ch-M6-hi(3);if(x0>x1||y0>y1)continue;let best=1e9;const mx=C.cw/2-Q.view.x*z,my=C.ch/2-(Q.view.y+20)*z;
      for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){const tx=x0+(x1-x0)*i/16,ty=y0+(y1-y0)*j/16,d=Math.hypot(tx-mx,ty-my);if(d<best&&!box.some(b=>no.some(n=>b[0]+tx<n[2]&&b[2]+tx>n[0]&&b[1]+ty<n[3]&&b[3]+ty>n[1]))){best=d;found={z,x:(C.cw/2-tx)/z,y:(C.ch/2-ty)/z};}}
    }
    x.restore();return found;
  }
  const keyNow=()=>[C.cw,C.ch,layoutKey,page,!!P.data?.chuaRo.length,all().map(p=>p.ten).join(),covers().join()].join('|');
  function frame(){
    frameKey=keyNow();const plain=solve(false),tray=P.data?.chuaRo.length?solve(true):null,v=tray&&tray.z>(plain?.z??0)*.93?tray:plain,z=v?.z??viewZoom();
    C.zoom=z/C.base();C.free=framed=v?{x:v.x,y:v.y}:{x:Q.view.x,y:Q.view.y+26/z};
  }
  function visit(){
    P.load();if(phone){window.ProjectCard.grid();return;}
    H.closeSheet();window.Dialogue.close();if(!inRoom()){B.place(W.snap(Q.enter.x,Q.enter.y)??Q.enter);B.heading='south';}zoomWas??=C.zoom;window.GameScene.roof=0;pager();frame();C.snap(B);H.place();
  }
  function focus(id){                             // lại gần một quầy, chừa bên phải cho tấm gỗ
    const i=all().findIndex(p=>p.id===id);if(i<0)return;const want=i/PER|0;if(want!==page){page=want;arrange();}
    const g=()=>stands().find(g=>g.p.id===id);if(phone)return;C.shot=null;
    {const s=g(),x=s.x+s.w/2+26,y=s.y+32;if(inRoom()&&Math.abs(B.x-s.x)<s.w/2+16&&B.y>s.y&&B.y<s.y+110&&W.clear(x,y)){B.go(x,y);B.mark=null;}}       // sếp bước sang bên, không che quầy
    C.focus=()=>{const s=g();if(!s)return {x:Q.view.x,y:Q.view.y};const z=Math.min(6,C.ch/200,C.cw*.6/(s.w+66));return {x:s.x+C.cw*.17/z,y:s.y-s.h*.36,z};};
  }
  /** Nhìn vào quầy khi đang mở sổ chat của dự án đó. */
  const lookAt=id=>{const g=stands().find(g=>g.p.id===id);return g?{x:g.x,y:g.y-g.h*.4}:null;};
  const tick=()=>{if(zoomWas!=null&&!inRoom()&&!C.focus){C.zoom=zoomWas;zoomWas=null;C.free=null;}pager();if(framed&&C.free===framed&&!C.focus&&inRoom()&&!H.sheetName&&!window.Dialogue.slug&&keyNow()!==frameKey)frame();};
  /* Quá tám dự án: lật trang. Trang đang khuất mà có chuông thì nút lật có chấm đỏ. */
  const bar=el('div');bar.id='stand-pages';bar.hidden=true;const label=el('b'),dot=el('u'),next=btn('',()=>turn(1),'▶',dot);next.setAttribute('aria-label','Các quầy tiếp theo');{const back=btn('',()=>turn(-1),'◀');back.setAttribute('aria-label','Các quầy trước');bar.append(back,label,next);}H.$('hud').append(bar);
  function pager(){
    const n=pages(),on=n>1&&inRoom()&&!phone||n>1&&phone&&inRoom()&&!H.sheetName;bar.hidden=!on;if(!on)return;const t='Quầy '+(page*PER+1)+' đến '+Math.min(all().length,page*PER+PER)+' / '+all().length;if(label.textContent!==t)label.textContent=t;
    dot.hidden=!all().some((p,i)=>(i/PER|0)!==page&&look(p).bell);
  }
  /* Hình một quầy để đặt vào lưới trên điện thoại */
  function still(p,w=168,h=132){
    const c=el('canvas'),q=Math.min(3,devicePixelRatio||1);c.width=w*q;c.height=h*q;const x=c.getContext('2d'),i=all().indexOf(p),g=geometry(p,i%PER),seat=seatOf(g);
    const l=Math.min(g.x-g.w/2,seat.x-22),r=Math.max(g.x+g.w/2,seat.x+22),t=g.y-Math.max(g.h,74),k=Math.min((w-10)/(r-l),(h-14)/(g.y+10-t));x.scale(q,q);x.translate(w/2,h-6);x.scale(k,k);x.translate(-(l+r)/2,-(g.y+8));drawStand(x,g,0);
    if(look(p).who==='bot'){const a=actor(p);window.GameScene.seated(x,a,seat.x,seat.y);}
    A.use(window.GameScene.ctx);return c;
  }
  P.onChange(arrange);window.Coordination.onChange(arrange);
  return {look,lookAt,items,lamps,signs,pick,near,visit,focus,tick,arrange,still,turn,artOf,stands,inRoom,get page(){return page;},get pages(){return pages();},get plates(){return plates;}};
})();
