'use strict';
/* Vườn dự án ở sân trước: mỗi cây là một dự án. Cao = kết quả so với chính nó, lá mới = hàng mới, vàng = đứng yên, biển đỏ = vướng. */
window.Garden = (() => {
  const H=window.Hud,P=window.Projects,T=window.Coordination,A=window.BuildingArt,C=window.GameCamera,B=window.Boss,F=window.Effects,W=window.WorldPlan,{img,size}=window.GameAssets,{phone,font}=window.Device,{el,btn}=H;
  let boxes=[],zoomWas=null;const tinted=new Map();
  const spot=i=>W.garden[i],list=()=>P.data?.duAn??[],tall=(p,i)=>p.so.co?(98+p.so.cao*62)*(p.trongTam?1.1:1):66;
  /* tình trạng ngắn để ghi lên biển */
  const days=t=>T.ago(t).replace(/ \d+ phút$/,'');
  function notes(p){
    const v=p.vuong[0],out=[];
    if(v)out.push({c:'red',t:'Vướng: '+(v.kind==='pr'&&!v.who?'chưa ai nhận':v.who==='sếp'?'chờ sếp':'bot gỡ')+', '+days(v.since)});
    if(!p.bot)out.push({c:'grey',t:p.chuaCanBot?'Chưa cần bot':'Không ai lo'});
    if(p.la.loi)out.push({c:'gold',t:'Chưa đọc được hàng mới'});else if(p.la.vang)out.push({c:'gold',t:'Lá vàng, '+days(p.la.last)});
    if(!p.so.co)out.push({c:'paper',t:'Chưa có số'});else if(p.so.huong==='len')out.push({c:'green',t:'▲ đang lên'});else if(p.so.huong==='xuong')out.push({c:'red',t:'▼ đang xuống'});
    if(p.la.n&&out.length<3)out.push({c:'green',t:p.la.n+' lá mới'});
    return out;
  }
  // cây lá vàng: phủ màu lên bản chép của hình, làm một lần
  function art(k,yellow){
    const src=img[k];if(!src||!yellow)return src;if(tinted.has(k))return tinted.get(k);
    const s=size(src),c=document.createElement('canvas');c.width=s.w;c.height=s.h;const x=c.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='source-atop';const g=x.createLinearGradient(0,0,0,s.h);g.addColorStop(0,'rgba(238,178,38,.72)');g.addColorStop(.62,'rgba(214,142,30,.66)');g.addColorStop(.8,'rgba(214,142,30,0)');x.fillStyle=g;x.fillRect(0,0,s.w,s.h);tinted.set(k,c);return c;
  }
  function tree(x,p,o,h,t){                       // x: bút vẽ, gốc cây ở (o.x,o.y)
    const im=art(o.k,p.la.vang);if(!im)return;const r=p.trongTam?46:28,s=size(im),w=h*s.w/s.h,sway=Math.sin(t*1.1+o.x)*.012;
    x.fillStyle='#8a5a34';x.strokeStyle='#4a2e1f';x.lineWidth=2;x.beginPath();x.ellipse(o.x,o.y,r,r*.36,0,0,6.29);x.fill();x.stroke();x.fillStyle='#a9713f';x.beginPath();x.ellipse(o.x,o.y-1.5,r*.8,r*.24,0,0,6.29);x.fill();
    x.save();x.translate(o.x,o.y+2);x.rotate(sway);x.drawImage(im,-w/2,-h,w,h);
    for(let i=0;i<Math.min(12,p.la.n);i++){const a=i*2.4+o.x,q=.35+((i*37)%50)/100,lx=Math.cos(a)*w*.42*q*1.3,ly=-h*.62+Math.sin(a)*h*.27*q*1.3,b=1+Math.sin(t*2.4+i)*.12;x.save();x.translate(lx,ly);x.rotate(a);x.fillStyle='#d6f56b';x.strokeStyle='#3f6b1c';x.lineWidth=1.1;x.beginPath();x.moveTo(-6*b,0);x.quadraticCurveTo(0,-5*b,6*b,0);x.quadraticCurveTo(0,5*b,-6*b,0);x.fill();x.stroke();x.restore();}
    x.restore();
    if(p.trongTam){const fx=o.x+r*.72;x.strokeStyle='#4a2e1f';x.lineWidth=3;x.beginPath();x.moveTo(fx,o.y+3);x.lineTo(fx,o.y-50);x.stroke();const f=Math.sin(t*3+o.x)*2;x.fillStyle='#f9c100';x.lineWidth=1.8;x.beginPath();x.moveTo(fx,o.y-50);x.quadraticCurveTo(fx+13,o.y-52+f,fx+26,o.y-42+f);x.quadraticCurveTo(fx+13,o.y-38,fx,o.y-33);x.closePath();x.fill();x.stroke();}
  }
  /* cho scene.js: các vật cần xếp lớp theo chân */
  const items=(ctx,t)=>[...list().slice(0,W.garden.length).map((p,i)=>({y:spot(i).y,f:()=>tree(ctx,p,spot(i),tall(p,i),t)})),...(P.data?.chuaRo.length?[{y:W.unclear.y,f:()=>{A.box(W.unclear.x-22,W.unclear.y-8,4,12,1,'#8a5630',1.5);A.box(W.unclear.x+18,W.unclear.y-8,4,12,1,'#8a5630',1.5);}}]:[])];
  const TONE={red:['#d9432f','#fff'],grey:['#6d6257','#fff'],gold:['#f0b429','#3a2418'],green:['#4c8029','#fff'],paper:['#fffaf0','#3a2418'],name:['#f7dfae','#3a2418']};
  function plate(x,rows,cx,top,px){                // chồng biển gỗ, chữ luôn đủ cỡ để đọc
    const h=px+7;x.textAlign='center';x.textBaseline='middle';x.lineWidth=2;x.strokeStyle='#4a2e1f';let w=0;
    for(const r of rows){x.font=`700 ${px}px ${font}`;r.w=x.measureText(r.t).width+14;w=Math.max(w,r.w);}
    rows.forEach((r,i)=>{const y=top+i*(h+1),rw=i?r.w:w;x.fillStyle=TONE[r.c][0];x.beginPath();x.roundRect(cx-rw/2,y,rw,h,4);x.fill();x.stroke();x.fillStyle=TONE[r.c][1];x.font=`700 ${px}px ${font}`;x.fillText(r.t,cx,y+h/2+1);});
    return {x:cx-w/2,y:top,w,h:rows.length*(h+1)};
  }
  /* cho scene.js: biển tên, vẽ theo điểm ảnh màn hình */
  function signs(x){
    boxes=[];const px=Math.max(12,Math.min(15,8.4*C.z));
    list().slice(0,W.garden.length).forEach((p,i)=>{const s=C.screen(spot(i).x,spot(i).y+9);if(s.x<-90||s.x>C.cw+90||s.y<-160||s.y>C.ch+40)return;boxes.push({tree:p.id,...plate(x,[{c:'name',t:(p.trongTam?'★ ':'')+p.ten},...notes(p)],s.x,s.y,px)});});
    const n=P.data?.chuaRo.length;if(n){const s=C.screen(W.unclear.x,W.unclear.y-30);if(s.y>-60&&s.y<C.ch+40)boxes.push({unclear:true,...plate(x,[{c:'name',t:'Chưa rõ dự án'},{c:'paper',t:n+' việc, bấm để gán'}],s.x,s.y,px)});}
  }
  function pick(mx,my,w){
    const b=boxes.findLast(b=>mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h);if(b)return b.unclear?{unclear:true}:{tree:b.tree};
    const i=list().slice(0,W.garden.length).findLastIndex((p,i)=>{const o=spot(i),h=tall(p,i);return Math.abs(w.x-o.x)<h*.36&&w.y<o.y+8&&w.y>o.y-h;});return i<0?null:{tree:list()[i].id};
  }
  function near(){let best=null;list().slice(0,W.garden.length).forEach((p,i)=>{const o=spot(i),d=Math.hypot(o.x-B.x,o.y+14-B.y);if(d<58&&(!best||d<best.d))best={d,tree:p.id,p:{x:o.x,y:o.y-26}};});return best;}
  function visit(){
    P.load();if(phone){grid();return;}
    H.closeSheet();window.Dialogue.close();B.place({x:852,y:1122});B.heading='south';zoomWas??=C.zoom;const base=Math.max(1.42,C.ch/1080*1.92);C.zoom=Math.min(zoomWas,Math.max(C.least(),C.cw/1250)/base);C.free={x:665,y:1062};window.GameScene.roof=img.roof?1:0;C.snap(B);H.place();
  }
  const tick=()=>{if(zoomWas!=null&&B.inside()){C.zoom=zoomWas;zoomWas=null;}};

  /* ---- các tấm giấy ---- */
  const figure=s=>s.chuoi?s.chuoi.map(c=>P.num(c.giaTri)+' '+c.ten).join(' → '):s.chiSo+': '+P.num(s.giaTri)+(s.donVi?' '+s.donVi:'')+(s.tu?' ('+s.tu+' đến '+s.den+')':'');
  const when=t=>{const a=T.ago(t);return a==='vừa xong'?a:a+' trước';};
  function facts(p){
    const s=p.so,v=p.vuong[0],h=p.hang[0];
    const so=!s.co?['Chưa có số. Bot sẽ ghi vào sổ mỗi tuần.']:[s.huong?el('b',s.huong==='len'?'up':'down',{len:'▲ ',xuong:'▼ ',ngang:'= '}[s.huong]):null,figure(s)+'.',s.motKy?' Mới có '+s.motKy+' số liệu.':'',s.cu?el('em',null,' Số cũ, ghi ngày '+s.cu.ngay+'.'):null];
    const ra=p.la.loi?['Chưa đọc được kho mã, thử lại sau ít phút.']:h?[h.text+(h.live?', đã lên web':'')+', '+when(h.at)+'.']:[p.la.chua?'Chưa ghi nhận thứ gì mới.':'Không có gì mới từ '+when(p.la.last)+'.'];
    const vuong=v?[el('em',null,v.kind==='ask'?'Chờ sếp: ':v.kind==='pr'?(v.who?v.who+' đang giữ: ':'Chưa ai nhận: '):(v.who??'Bot')+': '),v.text+', '+T.ago(v.since)+(p.soVuong>1?'. Còn '+(p.soVuong-1)+' chỗ nữa':'')+'.']:['Không vướng gì.'];
    return [['Con số',so],['Vừa ra',ra,h?.target],['Vướng',vuong,v?.target],['Bước tiếp',[p.buoc.text+'.'],p.buoc.target]];
  }
  function card(id,full=false){
    const p=P.byId(id);if(!p){H.whisper(P.error??'Đang đọc dự án…');P.load();return;}
    const rows=facts(p).map(([k,v,t])=>{const kids=v.filter(Boolean),r=el('div','fact',el('span',null,k),t?btn('',()=>P.go(t),...kids):el('p',null,...kids));return r;});
    const tail=el('div','acts',btn('go',()=>give(p),'Giao việc'),btn('',()=>card(id,!full),full?'Gọn lại':'Xem hết'));
    H.sheet('cay',el('div','sheet board pjcard'+(full?' full':''),el('h2',null,(p.trongTam?'★ ':'')+p.ten),el('div','facts',...rows),...(full?[more(p)]:[]),tail));
  }
  function more(p){
    const s=p.so,part=(t,kids)=>kids.length?[el('h3',null,t),el('ul','',...kids)]:[],row=(t,sub,target)=>el('li',null,target?btn('',()=>P.go(target),el('span',null,t),el('small',null,sub)):el('p',null,t,' ',el('small',null,sub)));
    return el('div','moreof',
      ...part('Số liệu',s.co?[...(s.chuoi?[]:s.phu.map(x=>row(x.ten+': '+P.num(x.giaTri),''))),row([s.ghiChu,s.nguon?'Nguồn: '+s.nguon+'.':null].filter(Boolean).join(' '),'')]:[]),
      ...part('Đang vướng',p.vuong.map(v=>row(v.text,(v.who??'chưa ai nhận')+', '+T.ago(v.since)+(v.kind==='pr'?', mở GitHub ↗':''),v.target))),
      ...part('Đang làm',p.dangLam.map(d=>row(d.text,d.bot??'',d.target))),
      ...part('Mới ra',p.hang.map(h=>row(h.text,when(h.at)+(h.live?', đã lên web':'')+(h.target?.kind==='url'?', mở GitHub ↗':''),h.target?.kind==='project'?null:h.target))),
      el('p','lead','Phụ trách: ',el('b',null,p.bot?P.nameOf(p.bot.id):p.chuaCanBot?'chưa cần bot':'chưa có ai'),' ',btn('',()=>choose(p),p.bot?'Đổi':'Chọn bot'),...(p.bot||p.chuaCanBot?[]:[' ',btn('',()=>noBot(p),'Chưa cần bot')])));
  }
  async function noBot(p){const r=await P.write({do:'lo',duAn:p.id,bot:null,chuaCanBot:true});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}if(H.sheetName==='cay')card(p.id,true);}
  /* Giao việc: mở tờ giấy sẵn cho bot phụ trách; chưa có ai thì chọn bot trước. */
  function paper(p,slug){if(!T.draft('paper'))T.setDraft('paper','Dự án '+p.ten+': ');window.TaskPaper.open(slug);}
  function give(p){const b=p.bot&&T.byId.get(p.bot.id);if(b)paper(p,b.slug);else choose(p,slug=>paper(p,slug));}
  function choose(p,then){
    const keep=el('input');keep.type='checkbox';keep.checked=true;
    H.sheet('cay',el('div','sheet board pjcard',el('h2',null,then?'Giao '+p.ten+' cho ai?':'Ai lo '+p.ten+'?'),el('div','team',...H.sorted().map(b=>H.face(b,async()=>{if(!then||keep.checked){const r=await P.write({do:'lo',duAn:p.id,bot:b.slug});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);if(!then)return;}}then?then(b.slug):card(p.id,true);}))),then?el('label','keep',keep,'Từ nay bot này lo dự án'):null));
  }
  /* Việc chưa rõ dự án: hỏi từng việc một, sếp bấm một lần là nhớ. */
  function unclear(){
    const all=P.data?.chuaRo??[],u=all[0];if(!u){H.closeSheet();H.whisper('Đã rõ hết việc thuộc dự án nào.');return;}
    const msg=el('p','err'),set=async(id,b)=>{b.closest('.sheet').querySelectorAll('button').forEach(x=>{x.disabled=true;});const r=await P.write({do:'gan',key:u.key,duAn:id});if(H.sheetName!=='gan')return;if(r.ok)unclear();else{msg.textContent='Chưa ghi được: '+r.error;b.closest('.sheet').querySelectorAll('button').forEach(x=>{x.disabled=false;});}},opt=(id,name)=>{const b=btn('',()=>set(id,b),name);return b;};
    H.sheet('gan',el('div','sheet board pjcard',el('h2',null,'Việc này của dự án nào?'),el('p','what',u.title),el('p','hint',u.bot+(u.xong?', đã xong':'')+'. Còn '+all.length+' việc chưa rõ.'),el('div','chips',...list().map(p=>opt(p.id,p.ten)),opt('khong','Không thuộc dự án nào')),msg));
  }
  /* Điện thoại: lưới 2 cột */
  let gridView=null,gridKey='';
  function still(p,i){const c=el('canvas'),q=Math.min(2,devicePixelRatio||1);c.width=150*q;c.height=106*q;const x=c.getContext('2d');x.scale(q,q);const o={x:75,y:88,k:spot(i%W.garden.length).k};tree(x,p,o,p.so.co?Math.min(84,tall(p,i)*.5):50,0);return c;}
  function grid(){gridView=el('div','plots');gridKey='';H.sheet('vuon',el('div','sheet board yard',el('h2',null,'Vườn dự án'),gridView),()=>{gridView=null;});fillGrid();}
  function fillGrid(){
    if(!gridView)return;const d=P.data,k=JSON.stringify([!!d,P.error,!!img.tree,list().map(p=>[p.id,notes(p),p.so.cao]),d?.chuaRo.length]);if(k===gridKey)return;gridKey=k;
    if(!d){gridView.replaceChildren(el('p','hint',P.error??'Đang xem từng cây…'));return;}
    gridView.replaceChildren(...list().map((p,i)=>btn('plot'+(p.trongTam?' main':''),()=>card(p.id),still(p,i),el('b',null,(p.trongTam?'★ ':'')+p.ten),...notes(p).map(n=>el('i',n.c,n.t)))),...(d.chuaRo.length?[btn('plot unsure',unclear,el('b',null,'Chưa rõ dự án'),el('i','paper',d.chuaRo.length+' việc, chạm để gán'))]:[]),...d.loi.map(t=>el('p','hint',t)));
  }
  P.onChange(fillGrid);window.GameAssets.outdoors.then(fillGrid);
  return {items,signs,pick,near,visit,grid,card,unclear,choose,notes,tick,tall};
})();
