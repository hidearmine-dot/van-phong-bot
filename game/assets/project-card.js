'use strict';
/* Các tấm của Phòng sản phẩm: tấm gỗ nhỏ khi tới một quầy, tấm đầy đủ, chọn bot phụ trách, gán việc chưa rõ, lưới quầy trên điện thoại. */
window.ProjectCard = (() => {
  const H=window.Hud,P=window.Projects,T=window.Coordination,C=window.GameCamera,R=window.Showroom,{phone}=window.Device,{el,btn}=H;
  const days=t=>T.ago(t).replace(/ \d+ phút$/,''),list=()=>P.data?.duAn??[];
  /* ---- tấm gỗ nhỏ: tên, chỗ vướng, món mới, tối đa hai nút ---- */
  function stuckLine(v){
    if(v.who==='sếp')return 'Chờ bạn '+days(v.since);if(v.kind==='pr'&&!v.who)return 'Chờ người nhận '+days(v.since);
    return (v.kind==='err'?'Đang lỗi ':'Đang vướng ')+days(v.since);
  }
  function brief(p){
    const out=[],v=p.vuong[0];if(v)out.push(['bad',stuckLine(v)]);
    if(p.la.loi)out.push(['dim','Chưa đọc được món mới']);else if(p.la.n)out.push(['ok',p.la.n+' món mới']);else if(p.la.vang)out.push(['dim','Lâu chưa làm, '+days(p.la.last)]);else out.push(['dim',p.dangLam.length?'Đang làm '+p.dangLam.length+' việc':'Chưa có món mới']);
    if(!p.bot&&!p.chuaCanBot&&out.length<3)out.push(['dim','Chưa có ai lo']);return out;
  }
  const room=p=>window.ProjectRoom.of(p.id),talk=p=>window.ProjectRoom.open(p.id);
  const badge=p=>{const n=window.ProjectRoom.mark(p.id);if(!n)return null;const u=el('u','tin'+(n==='!'?' wait':''),n>99?'99+':String(n));u.title=n==='!'?'Có chat đang chờ bạn trả lời':n+' trả lời mới';return u;};
  function moves(p){
    const v=p.vuong[0],b=p.bot&&T.byId.get(p.bot.id),out=[];
    if(room(p))return [['Chat với dự án',()=>talk(p),'go room',badge(p)],...(v?.target?[['Xem chỗ vướng',()=>P.go(v.target)]]:[]),['Giao việc',()=>give(p)]];     // có kho trong Orca: chat thẳng, tối đa ba nút
    if(v?.target)out.push(['Xem chỗ vướng',()=>P.go(v.target)]);
    if(b)out.push(['Mở chat',()=>H.openBot(b.slug)]);else if(!p.chuaCanBot)out.push(['Chọn bot',()=>choose(p)]);
    if(out.length<2)out.unshift(['Giao việc',()=>give(p)]);return out.slice(0,2);
  }
  function card(id,full=false){
    const p=P.byId(id);if(!p){H.whisper(P.error??'Đang đọc dự án…');P.load();return;}
    if(full){whole(p);return;}
    const body=el('div','in'),draw=()=>{const q=P.byId(id)??p;body.replaceChildren(el('h2',null,q.ten),...brief(q).map(([c,t])=>el('p',c,t)),el('div','acts',...moves(q).map(([t,f,cls,more],i)=>btn(cls??(i?'':'go'),f,t,more))),btn('all',()=>card(id,true),'Xem hết'));};draw();
    const node=el('div','sheet woodcard',...(phone?[R.still(p,210,150)]:[]),body);H.sheet('quay',node,()=>{C.focus=null;document.body.classList.remove('at-stand');open=opened=null;});document.body.classList.add('at-stand');open=draw;opened=()=>repaint(node,P.byId(id),210,150);R.focus(id);
  }
  let open=null,opened=null;
  /* ---- tấm đầy đủ ---- */
  const figure=s=>s.chuoi?s.chuoi.map(c=>P.num(c.giaTri)+' '+c.ten).join(' → '):s.chiSo+': '+P.num(s.giaTri)+(s.donVi?' '+s.donVi:'')+(s.tu?' ('+s.tu+' đến '+s.den+')':'');
  const when=t=>{const a=T.ago(t);return a==='vừa xong'?a:a+' trước';};
  function facts(p){
    const s=p.so,v=p.vuong[0],h=p.hang[0];
    const so=!s.co?['Chưa có số. Bot sẽ ghi vào sổ mỗi tuần.']:[s.huong?el('b',s.huong==='len'?'up':'down',{len:'▲ ',xuong:'▼ ',ngang:'= '}[s.huong]):null,figure(s)+'.',s.motKy?' Mới có '+s.motKy+' số liệu.':'',s.cu?el('em',null,' Số cũ, ghi ngày '+s.cu.ngay+'.'):null];
    const ra=p.la.loi?['Chưa đọc được kho mã, thử lại sau ít phút.']:h?[h.text+(h.live?', đã lên web':'')+', '+when(h.at)+'.']:[p.la.chua?'Chưa ghi nhận món nào mới.':'Không có món mới từ '+when(p.la.last)+'.'];
    const vuong=v?[el('em',null,v.kind==='ask'?'Chờ sếp: ':v.kind==='pr'?(v.who?v.who+' đang giữ: ':'Chưa ai nhận: '):(v.who??'Bot')+': '),v.text+', '+T.ago(v.since)+(p.soVuong>1?'. Còn '+(p.soVuong-1)+' chỗ nữa':'')+'.']:['Không vướng gì.'];
    return [['Con số',so],['Vừa ra',ra,h?.target?.kind==='project'?null:h?.target],['Vướng',vuong,v?.target],['Bước tiếp',[p.buoc.text+'.'],p.buoc.target]];
  }
  function whole(p){
    const rows=facts(p).map(([k,v,t])=>{const kids=v.filter(Boolean);return el('div','fact',el('span',null,k),t?btn('',()=>P.go(t),...kids):el('p',null,...kids));});
    H.sheet('du-an',el('div','sheet board pjcard full',el('h2',null,(p.trongTam?'★ ':'')+p.ten),el('div','facts',...rows),more(p),el('div','acts',...(room(p)?[btn('go room',()=>talk(p),'Chat với dự án',badge(p)),btn('',()=>give(p),'Giao việc')]:[btn('go',()=>give(p),'Giao việc')]),btn('',()=>card(p.id),'Gọn lại'))));
  }
  function more(p){
    const s=p.so,part=(t,kids)=>kids.length?[el('h3',null,t),el('ul','',...kids)]:[],row=(t,sub,target)=>el('li',null,target?btn('',()=>P.go(target),el('span',null,t),el('small',null,sub)):el('p',null,t,' ',el('small',null,sub)));
    return el('div','moreof',
      ...part('Số liệu',s.co?[...(s.chuoi?[]:s.phu.map(x=>row(x.ten+': '+P.num(x.giaTri),''))),row([s.ghiChu,s.nguon?'Nguồn: '+s.nguon+'.':null].filter(Boolean).join(' '),'')]:[]),
      ...part('Đang vướng',p.vuong.map(v=>row(v.text,(v.who??'chưa ai nhận')+', '+T.ago(v.since)+(v.kind==='pr'?', mở GitHub ↗':''),v.target))),
      ...part('Đang làm',p.dangLam.map(d=>row(d.text,d.bot??'',d.target))),
      ...part('Mới ra',p.hang.map(h=>row(h.text,when(h.at)+(h.live?', đã lên web':'')+(h.target?.kind==='url'?', mở GitHub ↗':''),h.target?.kind==='project'?null:h.target))),
      el('p','lead','Phụ trách: ',el('b',null,p.bot?P.nameOf(p.bot.id):p.chuaCanBot?'chưa cần bot':'chưa có ai'),' ',btn('',()=>choose(p),p.bot?'Đổi':'Chọn bot'),...(room(p)&&p.bot&&T.byId.get(p.bot.id)?[' ',btn('',()=>H.openBot(p.bot.slug),'Mở chat')]:[]),...(p.bot||p.chuaCanBot?[]:[' ',btn('',()=>noBot(p),'Chưa cần bot')])));
  }
  async function noBot(p){const r=await P.write({do:'lo',duAn:p.id,bot:null,chuaCanBot:true});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}if(H.sheetName==='du-an')card(p.id,true);}
  /* Giao việc: mở tờ giấy sẵn cho bot phụ trách; chưa có ai thì chọn bot trước. */
  function paper(p,slug){if(!T.draft('paper'))T.setDraft('paper','Dự án '+p.ten+': ');window.TaskPaper.open(slug);}
  function give(p){const b=p.bot&&T.byId.get(p.bot.id);if(b)paper(p,b.slug);else choose(p,slug=>paper(p,slug));}
  function choose(p,then){
    const keep=el('input');keep.type='checkbox';keep.checked=true;
    H.sheet('du-an',el('div','sheet board pjcard',el('h2',null,then?'Giao '+p.ten+' cho ai?':'Ai lo '+p.ten+'?'),el('div','team',...H.sorted().map(b=>H.face(b,async()=>{if(!then||keep.checked){const r=await P.write({do:'lo',duAn:p.id,bot:b.slug});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);if(!then)return;}}then?then(b.slug):card(p.id,true);}))),then?el('label','keep',keep,'Từ nay bot này lo dự án'):null));
  }
  /* Khay giấy, việc chưa rõ dự án: hỏi từng việc một, sếp bấm một lần là nhớ. */
  function unclear(){
    const all=P.data?.chuaRo??[],u=all[0];if(!u){H.closeSheet();H.whisper('Đã rõ hết việc thuộc dự án nào.');return;}
    const msg=el('p','err'),set=async(id,b)=>{b.closest('.sheet').querySelectorAll('button').forEach(x=>{x.disabled=true;});const r=await P.write({do:'gan',key:u.key,duAn:id});if(H.sheetName!=='gan')return;if(r.ok)unclear();else{msg.textContent='Chưa ghi được: '+r.error;b.closest('.sheet').querySelectorAll('button').forEach(x=>{x.disabled=false;});}},opt=(id,name)=>{const b=btn('',()=>set(id,b),name);return b;};
    H.sheet('gan',el('div','sheet board pjcard',el('h2',null,'Việc này của dự án nào?'),el('p','what',u.title),el('p','hint',u.bot+(u.xong?', đã xong':'')+'. Còn '+all.length+' việc chưa rõ.'),el('div','chips',...list().map(p=>opt(p.id,p.ten)),opt('khong','Không thuộc dự án nào')),msg));
  }
  /* Điện thoại: lưới 2 cột, mỗi ô một quầy, cùng hình với trong phòng */
  let gridView=null,gridKey='',artKey='';
  // hình nào đã về: hình về sau thì chỉ thay tranh, không dựng lại nút đang bấm
  const arrived=()=>[...Object.keys(window.StandArt.images),...list().map(p=>'stand-'+R.artOf(p))].filter(k=>window.GameAssets.img[k]).length;
  const repaint=(node,p,...size)=>p&&node?.querySelector('canvas')?.replaceWith(R.still(p,...size));
  const aloud=p=>{const s=R.look(p);return [p.ten,...brief(p).map(b=>b[1]),s.who==='khong'?'Chưa cần bot':p.bot?P.nameOf(p.bot.id)+' phụ trách':null].filter(Boolean).join('. ');};
  function grid(){gridView=el('div','plots');gridKey='';H.sheet('phong',el('div','sheet board stands',el('h2',null,'Phòng sản phẩm'),gridView),()=>{gridView=null;});fillGrid();}
  function fillGrid(){
    if(!gridView)return;const d=P.data,k=JSON.stringify([!!d,P.error,list().map(p=>[p.id,p.ten,p.trongTam,p.bot?.slug,R.look(p),window.ProjectRoom.mark(p.id)]),d?.chuaRo.length]),n=arrived();
    if(k===gridKey){if(n!==artKey){artKey=n;for(const b of gridView.querySelectorAll('.plot[data-id]'))repaint(b,P.byId(b.dataset.id));}return;}gridKey=k;artKey=n;
    if(!d){gridView.replaceChildren(el('p','hint',P.error??'Đang mở phòng…'));return;}
    gridView.replaceChildren(...(d.chuaRo.length?[btn('plot unsure',unclear,el('b',null,'Khay giấy: chưa rõ dự án'),el('u',null,String(d.chuaRo.length)))]:[]),...list().map(p=>{const s=R.look(p),b=btn('plot '+s.light+(p.trongTam?' main':''),()=>card(p.id),R.still(p),el('b',null,p.ten));b.dataset.id=p.id;const u=badge(p);if(u)b.append(u);b.setAttribute('aria-label',aloud(p)+(u?'. '+u.title:''));return b;}),
      ...(list().length?[]:[el('p','hint','Chưa có dự án nào trong sổ.')]),...d.loi.map(t=>el('p','hint',t)));
  }
  P.onChange(()=>{fillGrid();if(H.sheetName==='quay')open?.();});
  let was='';const marks=()=>{const k=T.rooms.map(r=>r.duAn+':'+window.ProjectRoom.mark(r.duAn)).join();if(k===was)return;was=k;fillGrid();if(H.sheetName==='quay')open?.();};T.onChange(marks);window.Conversation.onChange(marks);   // nút và dấu theo phòng chat
  const again=()=>{fillGrid();if(H.sheetName==='quay')opened?.();};window.GameAssets.showroom.then(again);setInterval(()=>{if(gridView)fillGrid();},1500);
  return {again,card,grid,unclear,choose,brief,moves};
})();
