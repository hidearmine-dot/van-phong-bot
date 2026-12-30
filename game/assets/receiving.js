'use strict';
/* Nhận hàng: mỗi lần một món, nhìn hình rồi bấm một cái. Tin làm lại hiện nguyên văn, 5 giây hoàn tác, gửi qua đúng đường gửi chung.
   Kèm sổ gu: xem và xoá từng dòng. Dữ liệu ghép sẵn ở cầu nối, không gọi AI. */
window.Receiving = (() => {
  const H=window.Hud,T=window.Coordination,V=window.Conversation,S=window.OfficeSimulator,link=window.OrcaLink,{phone}=window.Device,{$,el,btn}=H,WAIT=5000,EVERY=phone?60000:40000;
  const NOTICE='Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.',SAY={roi:'Rối mắt',sai:'Sai ý'};
  let data=null,rev=null,at=0,error=null,flight=null,old=null;const listeners=new Set(),gone=new Map();
  let view=null,queue=[],busy=Promise.resolve(),ix=0,pic=0,step='xem',plan=null,timer=0,own='';
  /* ---- dữ liệu ---- */
  const emit=()=>listeners.forEach(f=>f(data));
  function take(r){
    at=Date.now();if(!r.ok){error=r.error||'Chưa đọc được thùng hàng';return r;}error=null;if(r.same)return r;
    data=r;rev=r.rev??null;const now=new Set(r.mon.map(g=>g.key)),fresh=r.mon.filter(g=>!old?.has(g.key)&&!gone.has(g.key)).sort((a,b)=>b.at-a.at);
    if(!r.dangDoc){for(const g of old?fresh.slice(0,2):fresh.slice(0,1)){const b=T.byId.get(g.botId);if(b)S.carry(b.slug);}old=new Set([...(old??[]),...now]);}   // bot ôm hộp ra sảnh; vừa mở trang thì chỉ một người
    for(const [k,t] of gone)if(Date.now()-t>120000)gone.delete(k);refresh();emit();return r;
  }
  const load=()=>flight??=(link.live?link.goods(rev):Promise.resolve({ok:true,mon:[],con:0,sau:[],daNhan:[],nhu:[],tat:[],soGu:0,duong:null})).then(take).finally(()=>{flight=null;});
  async function write(body){const r=link.live?await link.goodsWrite(body):{ok:false,error:'Bản diễn mẫu không ghi sổ'};if(r.ok){rev=null;take(r);}return r;}
  setInterval(()=>{if(!document.hidden&&T.link.connected&&Date.now()-at>(data?.dangDoc?4000:error?15000:EVERY))load();},2000);T.onChange(()=>{if(!at&&T.link.connected)load();});
  const fresh=()=>(data?.mon??[]).filter(g=>!gone.has(g.key)),count=()=>T.link.connected?fresh().length:0,nameOf=g=>T.byId.get(g.botId)?.name??'Bot';
  /** Bot được tự quyết ở dự án nào: dấu nhỏ trên bảng tên. */
  const raised=botId=>(data?.thang?.co??[]).some(t=>t.botId===botId),raisedAt=g=>(data?.thang?.co??[]).some(t=>t.botId===g.botId&&t.noi===g.duAn);
  /** Dòng chỉ bot đọc sổ gu, nối vào tin giao việc và tin làm lại. Sổ còn trống thì không có dòng nào. */
  const guLine=()=>data?.duong?'\nĐọc gu của tôi trước khi làm: '+data.duong:'';
  /* ---- mở thùng ---- */
  function open(list){
    if(!T.link.connected){H.whisper('Đang mất kết nối với Orca.');return;}
    offer=null;queue=[...(list??fresh())];ix=0;pic=0;step=queue.length?'xem':'het';plan=null;own='';
    const mine=view={head:el('div','rcv-head'),stage:el('div','rcv-stage'),dock:el('div','rcv-dock')};
    H.sheet('hang',el('div','sheet rcv',view.head,view.stage,view.dock),()=>{if(view!==mine)return;if(step==='dem')H.whisper('Chưa gửi gì cho bot.');clearInterval(timer);if(step==='dem')step='xem';if(step==='het'&&offer)answer('thoi');view=null;});
    render();if(!list)load().then(()=>{if(view&&step==='het'&&!ix&&fresh().length)open();});
  }
  const here=()=>queue[ix];
  function render(){
    if(!view)return;const g=here(),end=step==='het'||step==='ghi'||!g;view.head.parentNode.classList.toggle('rcv-end',end);view.head.parentNode.classList.toggle('rcv-say',step!=='xem'&&!end);
    if(end){view.head.replaceChildren();view.shown=null;view.stage.replaceChildren();view.dock.replaceChildren(...ending());return;}
    view.head.replaceChildren(el('b',null,g.ten),el('span',null,[g.duAn??'Chưa rõ dự án',nameOf(g),T.ago(g.at)+(T.ago(g.at)==='vừa xong'?'':' trước')].join(' · ')),queue.length>1?el('i',null,(ix+1)+'/'+queue.length):'');
    if(view.shown!==g.key+pic){view.shown=g.key+pic;view.stage.replaceChildren(...picture(g));}
    view.dock.replaceChildren(...dock(g));
  }
  function picture(g){
    const r=g.hinh[pic];if(!r)return [el('div','rcv-note',...(g.dong.length?g.dong:['Bot không để lại báo cáo cho việc này.']).map(t=>el('p',null,t)))];
    const m={...r,from:'file'},out=[],lost=()=>el('p','rcv-lost','Hình không còn trên máy tính.');
    if(r.kind==='page')out.push(live(r));
    else if(r.kind==='video'){const v=el('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=link.fileUrl(r.id);v.onerror=()=>v.replaceWith(lost());out.push(v);}
    else{const i=el('img');i.alt=g.ten;i.draggable=false;i.src=link.fileUrl(r.id);i.onerror=()=>i.replaceWith(lost());i.onclick=()=>window.DocView.open(m);out.push(i);}
    if(r.kind!=='video')out.push(btn('rcv-big',()=>window.DocView.open(m),'⤢ Phóng to'));
    if(g.hinh.length>1){const go=d=>()=>{pic=(pic+d+g.hinh.length)%g.hinh.length;render();};out.push(btn('rcv-side prev',go(-1),'‹'),btn('rcv-side next',go(1),'›'),el('em','rcv-n','Hình '+(pic+1)+'/'+g.hinh.length));}
    return out;
  }
  /* Mockup chạy trong khung cách ly như trong chat; trang rộng hơn chỗ xem thì thu lại cho thấy trọn bề ngang */
  let frame=null;
  function live(r){const f=el('iframe');f.setAttribute('sandbox','allow-scripts');f.referrerPolicy='no-referrer';f.title=r.name;f.src=link.pageUrl(r.id,true)+'&le=1';frame=f;return f;}
  addEventListener('message',e=>{
    const w=e.data?.rong;if(!frame?.isConnected||e.source!==frame.contentWindow||e.origin!=='null'||!(w>0&&w<1e4)||frame.dataset.k)return;const box=frame.parentNode,room=box.clientWidth;
    if(w>room*1.06){const k=room/Math.min(1400,w);frame.dataset.k=k;frame.style.cssText='width:'+Math.ceil(room/k)+'px;height:'+Math.ceil(box.clientHeight/k)+'px;transform-origin:0 0;transform:scale('+k+')';}
  });
  function dock(g){
    if(step==='dem'||step==='gui'||step==='loi')return [
      el('h3',null,step==='dem'?'Sắp gửi cho '+nameOf(g):step==='gui'?'Đang gửi cho '+nameOf(g)+'…':'Chưa gửi được'),el('blockquote',null,plan.text),
      ...(step==='dem'?[el('div','count',el('i'),btn('undo',undo,'Hoàn tác'))]:step==='loi'?[el('p','fault',plan.error),el('div','acts',btn('go',commit,'Gửi lại'),btn('',undo,'Chọn lại'))]:[])];
    if(step==='noi'){
      const t=el('textarea');t.value=own;t.maxLength=3000;t.placeholder='Muốn sửa thế nào?';t.setAttribute('aria-label','Nói thêm về món này');const go=btn('go',()=>ready('them'),'Gửi'),ok=()=>{own=t.value;go.disabled=!own.trim();};ok();t.oninput=ok;
      t.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'&&!e.shiftKey&&!phone){e.preventDefault();if(!go.disabled)go.click();}};requestAnimationFrame(()=>t.focus());
      return [t,el('div','acts',go,btn('',()=>{step='xem';render();},'Quay lại'))];
    }
    return [...(data?.loi?[el('p','fault',data.loi)]:[]),el('div','rcv-row',btn('good',()=>choose('dung'),'Dùng được'),btn('',()=>choose('roi'),'Rối mắt'),btn('',()=>choose('sai'),'Sai ý'),btn('',()=>choose('them'),'Nói thêm'),btn('later',()=>choose('sau'),'Để sau'))];
  }
  /* Đề nghị thăng chức: chỉ một lần, ở cuối lượt. Đóng lại coi như Chưa; đổi ý thì vào sổ gu. */
  let offer=null;
  async function answer(y){const t=offer;if(!t)return;offer=null;if(view){render();}const r=await write({do:'thang',botId:t.botId,duAn:t.duAn,y});if(!r.ok)H.whisper('Chưa ghi được: '+r.error,6000);else if(y==='duoc')H.whisper(t.ten+' được tự quyết ở '+t.noi+'. Muốn rút thì mở sổ gu.',6000);}
  function raise(){
    const t=offer,b=T.byId.get(t.botId);
    return [el('div','raise',H.pic(b),el('div',null,el('h3',null,'Đề nghị thăng chức: '+b.name),el('p',null,t.n+' lần liền sếp bấm Dùng được ở '+t.noi+'. Cho '+b.name+' tự làm rồi báo, khỏi hỏi trước?'))),el('p','scope',t.cau),el('div','acts',btn('go',()=>answer('duoc'),'Đồng ý'),btn('',()=>answer('thoi'),'Chưa'))];
  }
  function ending(){
    if(offer&&!T.byId.has(offer.botId))offer=null;if(offer)return raise();if(step==='ghi')return [el('h3',null,'Đang ghi sổ…')];
    const left=fresh().filter(g=>!queue.includes(g)),more=left.length+(data?.con??0),later=(data?.sau??[]).filter(g=>!queue.includes(g)||step==='het'),acts=[];
    if(more)acts.push(btn('go',()=>open(),'Xem tiếp'),btn('',async()=>{const r=await write({do:'cat'});if(!r.ok){H.whisper('Chưa cất được: '+r.error);return;}H.closeSheet();},'Cất hết'));
    else acts.push(btn('go',()=>H.closeSheet(),'Xong'));
    if(!more&&later.length)acts.push(btn('',()=>open(later),'Xem '+later.length+' món để sau'));if(data?.soGu)acts.push(btn('',()=>book(),'Sổ gu'));
    return [el('h3',null,more?'Còn '+more+' món nữa':ix?'Hết hàng rồi':data?.dangDoc?'Đang xem các chat…':error??'Chưa có món nào chờ nhận'),...(data?.loi?[el('p','fault',data.loi)]:[]),el('div','acts',...acts)];
  }
  /* ---- bấm nút ---- */
  function next(){plan=null;own='';pic=0;ix++;step=ix<queue.length?'xem':'ghi';render();if(step==='ghi'){const v=view,wait=ms=>new Promise(ok=>setTimeout(ok,ms));Promise.race([busy,wait(4000)]).then(()=>{if(step!=='ghi'||view!==v||!v)return;step='het';const t=data?.thang?.moi[0];offer=t&&T.byId.has(t.botId)?t:null;render();});}}
  function record(g,y,cau){gone.set(g.key,Date.now());refresh();busy=write({do:'nhan',key:g.key,y,...(cau?{cau}:{})}).then(r=>{if(r.rut)H.whisper('Đã rút quyền tự quyết của '+r.rut.ten+' ở '+r.rut.noi+', vì món này phải làm lại.',8000);if(!r.ok){gone.delete(g.key);refresh();H.whisper('Chưa ghi được vào sổ: '+r.error,7000);}});}
  function choose(y){
    const g=here();if(!g||step!=='xem')return;
    if(y==='sau'||y==='dung'&&!g.gui){record(g,y);next();return;}
    if(y==='them'){step='noi';render();return;}ready(y);
  }
  const words=(g,y)=>y==='dung'?'Tôi đã xem "'+g.ten+'": dùng được.\n'+NOTICE:'Làm lại "'+g.ten+'": '+(y==='them'?own.trim():SAY[y].toLowerCase()+'.')+(raisedAt(g)?'\nTừ nay ở dự án '+g.duAn+' bạn hỏi tôi trước khi làm, quyền tự quyết đã rút.':'')+guLine();
  function ready(y){                              // hiện đúng chữ sẽ gửi, đếm 5 giây như họp sáng
    const g=here();if(!g.chatId){record(g,y,own.trim());H.whisper('Đã ghi vào sổ gu. Chat của việc này đã đóng nên không gửi tin.',6000);next();return;}
    plan={g,y,text:words(g,y),cau:own.trim()};step='dem';render();const end=performance.now()+WAIT;clearInterval(timer);
    timer=setInterval(()=>{if(step!=='dem'){clearInterval(timer);return;}const left=end-performance.now(),u=view?.dock.querySelector('.undo');if(u)u.textContent='Hoàn tác ('+Math.max(1,Math.ceil(left/1000))+')';if(left<=0){clearInterval(timer);commit();}},120);
  }
  function undo(){clearInterval(timer);const y=plan?.y;plan=null;step=y==='them'?'noi':'xem';render();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&step==='dem'&&view){undo();H.whisper('Chưa gửi, vì sếp vừa rời trang.');}});
  async function commit(){
    if(!plan||step==='gui')return;const mine=plan,{g}=mine,b=T.byId.get(g.botId);step='gui';render();const on=()=>view&&plan===mine;
    await flight;await load();if(data?.daNhan.includes(g.key)){gone.set(g.key,Date.now());refresh();H.whisper('Món này sếp đã nhận ở máy khác, nên không gửi nữa.',6000);if(on())next();return;}
    const r=b?await V.post({bot:b,chatId:g.chatId,text:mine.text,quiet:true,req:g.ma}):{ok:false,error:'Không còn thấy bot này'};
    if(!r.ok){mine.error=r.error;if(on()){step='loi';render();}else H.whisper('Chưa gửi được cho '+nameOf(g)+': '+r.error,7000);return;}
    record(g,mine.y,mine.cau);if(!r.held&&b)window.Dialogue.fly(b.slug);H.whisper(r.held?b.name+' đang bận: tin đang giữ, xong việc sẽ gửi.':'Đã gửi cho '+b.name+'.');if(on())next();
  }
  /* ---- sổ gu ---- */
  async function book(){
    const list=el('div','gu-list',el('p','hint','Đang mở sổ…'));H.sheet('gu',el('div','sheet board gu-book',el('h2',null,'Sổ gu của sếp'),list));
    const r=link.live?await link.goods(null,true):{ok:true,gu:[]};if(!list.isConnected)return;if(!r.ok||r.loi){list.replaceChildren(el('p','fault',r.error??r.loi));return;}
    const by=new Map();for(const g of r.gu){const k=g.duAn??'Chưa rõ dự án';by.set(k,[...(by.get(k)??[]),g]);}
    const row=g=>{
      const d=new Date(g.luc),x=btn('gu-x',async()=>{if(!x.classList.contains('sure')){x.classList.add('sure');x.textContent='Xoá?';setTimeout(()=>{if(x.isConnected&&!x.disabled){x.classList.remove('sure');x.textContent='✕';}},4000);return;}x.disabled=true;const w=await write({do:'xoa',id:g.id});if(w.ok)n.remove();else{x.disabled=false;H.whisper('Chưa xoá được: '+w.error);}},'✕');x.setAttribute('aria-label','Xoá dòng này');
      const n=el('li',null,el('span',g.duoc?'yes':'no',g.duoc?'✓':'↻'),el('p',null,el('b',null,g.cau),el('small',null,g.mon+' · '+g.loai+' · '+d.getDate()+'/'+(d.getMonth()+1)+(g.rieng?' · riêng, bot khác không thấy':''))),x);return n;};
    /* được tự quyết: rút một bấm có hỏi lại; bot đủ mà sếp từng bấm Chưa thì vẫn cho được ở đây */
    const sure=(b,ask,run)=>{b.onclick=async()=>{if(!b.dataset.sure){const was=b.textContent;b.dataset.sure=1;b.textContent=ask;setTimeout(()=>{if(b.isConnected&&!b.disabled){delete b.dataset.sure;b.textContent=was;}},4000);return;}b.disabled=true;const w=await run();if(w.ok)book();else{b.disabled=false;H.whisper('Chưa ghi được: '+w.error);}};return b;};
    const right=(t,on)=>el('li','right',el('span','yes',on?'✦':'?'),el('p',null,el('b',null,t.cau),on?el('small',t.mat?'bad':null,t.mat?'Bot này không còn trong Orca, quyền không còn hiệu lực.':'Từ '+new Date(t.luc).toLocaleDateString('vi-VN')):el('small',null,'Đủ 10 lần liền, sếp chưa đồng ý')),on?sure(btn('gu-x rut',null,'Rút lại'),'Rút thật?',()=>write({do:'rut',botId:t.botId,duAn:t.duAn})):sure(btn('gu-x',null,'Cho tự quyết'),'Cho thật?',()=>write({do:'thang',botId:t.botId,duAn:t.duAn,y:'duoc'})));
    const rights=[...(r.thang?.co??[]).map(t=>right(t,true)),...(r.thang?.cho??[]).map(t=>right(t,false))];
    list.replaceChildren(...(rights.length?[el('h3',null,'Được tự quyết'),el('ul',null,...rights)]:[]),...(by.size?[...by].flatMap(([k,l])=>[el('h3',null,k),el('ul',null,...l.map(row))]):[el('p','hint','Chưa có dòng nào. Bấm nút khi nhận hàng là sổ tự ghi.')]));
  }
  /* ---- con số trên nút ---- */
  const token=$('token-goods'),num=el('b','num');token.append(num);token.onclick=()=>open();
  function refresh(){const n=count();num.textContent=n;num.hidden=!n;token.setAttribute('aria-label',n?n+' món chờ nhận':'Nhận hàng');window.WaitingCards?.refresh();}
  refresh();
  return {open,book,load,write,refresh,guLine,raised,count,onChange(f){listeners.add(f);},get data(){return data;},get step(){return step;}};
})();
