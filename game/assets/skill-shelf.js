'use strict';
/* Tủ sách nghề: mỗi ngăn một phòng ban, mỗi cuốn một skill. Mở một cuốn, chọn bot, ghi một câu, Giao việc.
   Đọc lại thư mục mỗi lần mở. Chỉ gửi khi sếp bấm và hết 5 giây, vào chat mới của bot được chọn. Tủ không tự hiện. */
window.SkillShelf = (() => {
  const H=window.Hud,T=window.Coordination,link=window.OrcaLink,{phone}=window.Device,{el,btn}=H,WAIT=5000;
  const NOTICE='Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.',COLORS=['#c65a2e','#7a3b2a','#2f7d6b','#4a6fb0','#8a6a1f','#6b4a86'],LOOSE='Chưa xếp phòng';
  let view=null,data=null,picked=null,book=null,bookError='',who=null,lost='',note='',picking=false,step='chon',plan=null,timer=0;
  const drafts=new Map();                             // chữ đang ghi cho từng cuốn, còn đó khi đóng tủ rồi mở lại
  const ask=async p=>link.live?link.get('tu-sach',p):{ok:false,error:'Bản diễn mẫu không có tủ sách.'};
  const all=()=>data?.phong?.flatMap(p=>p.sach)??[],colorOf=id=>COLORS[Math.max(0,all().findIndex(b=>b.id===id))%COLORS.length];
  const bot=()=>(who?T.byId.get(who):null),dot=s=>(!s||/[.!?…]$/.test(s)?s:s+'.');
  /** Hai bot hợp nhất theo cột "Hợp với", chỉ lấy bot đang có. */
  const fit=b=>b.hopVoi.map(s=>T.bySlug(s)).filter(x=>x&&!x.paused).slice(0,2);
  /* Đúng từng chữ sẽ gửi: việc sếp ghi, tệp phải đọc, sổ gu, câu chưa phải lời duyệt. */
  const message=(text,file)=>text.trim()+'\nĐọc tệp này trước rồi làm đúng các bước: '+file+window.Receiving.guLine()+'\n'+NOTICE;

  /* ---- mở tủ ---- */
  async function open(){
    if(!T.link.connected){H.whisper('Đang mất kết nối với Orca.');return;}
    if(view)return;data=null;picked=null;book=null;bookError='';who=null;lost='';note='';picking=false;step='chon';plan=null;
    const mine=view={left:el('div','ts-tu'),right:el('div','ts-the'),parts:{}};
    H.sheet('tusach',el('div','sheet tsach',el('div','ts-in',mine.left,mine.right)),()=>{if(view!==mine)return;if(step!=='chon')H.whisper('Chưa gửi gì cho bot.');clearInterval(timer);view=null;});
    drawCase();drawCard();window.Receiving.load();                 // để có đường dẫn sổ gu
    await load();
  }
  async function load(){
    const mine=view,r=await ask();if(view!==mine||!mine)return;data=r;drawCase();
    const first=all()[0];if(first)pick(first.id,false);else drawCard();
  }
  async function pick(id,scroll=true){
    if(step!=='chon')return;picked=id;book=null;bookError='';picking=false;note='';lost='';
    const mine=view,b=all().find(b=>b.id===id);who=b?fit(b)[0]?.id??null:null;drawCase();drawCard();
    if(scroll&&phone)mine.right.scrollIntoView({block:'start',behavior:'smooth'});
    const r=await ask({cuon:id});if(view!==mine||picked!==id)return;
    if(!r.ok){bookError=r.error||'Chưa mở được cuốn này.';drawCard();return;}
    book=r;live();view.parts.fill?.();                 // không vẽ lại cả tờ: sếp có thể đang gõ
  }

  /* ---- bên trái: kệ ---- */
  function drawCase(){
    if(!view)return;const kids=[el('h2',null,'Tủ sách nghề')];
    if(!data)kids.push(el('p','ts-note','Đang mở tủ…'));
    else if(!data.ok)kids.push(el('p','ts-warn','Chưa mở được tủ: '+(data.error||'lỗi không rõ')),btn('ts-again',()=>{data=null;drawCase();load();},'Thử lại'));
    else{
      kids.push(...data.loi.map(t=>el('p','ts-warn',t)));
      if(data.mau)kids.push(el('p','ts-note','Đang bày sách mẫu.'));
      if(!all().length&&!data.loi.length)kids.push(el('p','ts-note','Tủ chưa có cuốn nào.'));
      for(const room of data.phong)kids.push(el('div','ts-ke',el('span','ts-bien',room.ten),el('div','ts-sach',...room.sach.map(b=>{
        const x=btn(b.id===picked?'on':'',()=>pick(b.id),b.ten);x.style.setProperty('--c',colorOf(b.id));x.dataset.cuon=b.id;x.setAttribute('aria-pressed',b.id===picked);return x;}))));
    }
    const y=view.left.scrollTop;view.left.replaceChildren(...kids);view.left.scrollTop=y;
  }

  /* ---- bên phải: một cuốn ---- */
  function drawCard(){
    if(!view)return;const b=all().find(b=>b.id===picked),right=view.right;view.parts={};right.hidden=!b;view.right.parentNode.classList.toggle('solo',!b);
    if(!b){right.replaceChildren();return;}
    const tag=el('span','ts-tag',b.phong===LOOSE?LOOSE:'Phòng '+b.phong);tag.style.background=colorOf(b.id);
    const line=(t,s)=>(s?el('p',null,el('b',null,t),' '+dot(s)):null);
    const head=[el('div','ts-tags',tag,el('span','ts-tag '+(b.daDung?'ok':'chua'),b.daDung?'Đã dùng thật':'Chưa thử với việc thật')),el('h3',null,b.ten),line('Dùng khi:',b.dungKhi),line('Bạn nhận được:',b.nhan),el('hr')].filter(Boolean);
    if(bookError){right.replaceChildren(...head,el('p','ts-fault',bookError),btn('ts-again',()=>pick(b.id,false),'Thử lại'));return;}
    const text=el('textarea'),who_=el('div','ts-who'),go=btn('ts-go',ready,'Giao việc'),says=el('blockquote'),preview=el('details','ts-say',el('summary',null,'Xem tin sẽ gửi'),says),foot=el('div','ts-foot');
    text.value=drafts.get(b.id)??'';text.maxLength=3000;text.spellcheck=false;text.placeholder='Ghi việc cần làm, một câu là đủ';text.setAttribute('aria-label','Việc cần giao');
    text.oninput=()=>{drafts.set(b.id,text.value);note='';live();};
    text.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();};
    const doc=el('details','ts-doc-box',el('summary',null,'Đọc cả cuốn'));
    const fill=()=>{if(!doc.open||doc.querySelector('.ts-doc')||!book)return;doc.append(el('div','ts-doc',...window.RichText.render(book.noiDung,[])));};doc.ontoggle=fill;
    view.parts={who:who_,text,go,says,preview,foot,fill};
    right.replaceChildren(...head,el('p','ts-ask',el('b',null,'Giao cho ai?')),who_,text,preview,go,foot,doc);
    drawWho();live();
  }
  const face=(x,on,run)=>{const c=btn('ts-bot'+(on?' on':''),run,H.pic(x),el('span',null,x.name));c.dataset.bot=x.slug;c.setAttribute('aria-pressed',on);return c;};
  const botsKey=()=>T.bots.map(b=>b.id+b.name+(b.paused?1:0)).join();   // chỉ vẽ lại thẻ bot khi danh sách đổi, để không trượt tay
  function drawWho(){
    const p=view?.parts,b=all().find(b=>b.id===picked);if(!p?.who||!b)return;view.bots=botsKey();
    if(picking){p.who.replaceChildren(el('div','ts-all',...H.sorted().map(x=>face(x,x.id===who,()=>choose(x.id)))),btn('ts-other',()=>{picking=false;drawWho();live();},'Quay lại'));return;}
    const two=fit(b),chosen=bot(),list=chosen&&!two.some(x=>x.id===chosen.id)?[...two,chosen]:two;
    p.who.replaceChildren(...list.map(x=>face(x,x.id===who,()=>choose(x.id))),btn('ts-other',()=>{if(step!=='chon')return;picking=true;drawWho();},list.length?'Người khác':'Chọn bot'));
  }
  function choose(id){if(step!=='chon')return;who=id;picking=false;lost='';note='';drawWho();live();}
  /** Phần đổi theo lúc gõ, lúc đổi bot, lúc đếm: không vẽ lại ô chữ. */
  function live(){
    const p=view?.parts;if(!p?.text)return;const x=bot(),text=p.text.value,counting=step==='dem';
    p.text.readOnly=counting;p.go.hidden=counting;p.go.disabled=!book||!x||!text.trim();p.preview.hidden=counting||!book||!text.trim();
    if(!p.preview.hidden)p.says.textContent=message(text,book.duongDan);
    if(counting){
      if(!p.foot.querySelector('.ts-undo'))p.foot.replaceChildren(el('p','ts-ask',el('b',null,'Sắp giao cho '+plan.name)),el('blockquote',null,plan.text),btn('ts-undo',()=>stop(),'Hoàn tác (5)'));
    }else p.foot.replaceChildren(...(note||lost?[el('p','ts-fault',note||lost)]:[]));
  }

  /* ---- giao việc ---- */
  function stop(why=''){clearInterval(timer);step='chon';plan=null;note=why;live();}
  function ready(){
    const x=bot(),text=view?.parts.text?.value??'';if(step!=='chon'||!book||!x||!text.trim())return;
    if(!T.link.connected){note='Đang mất kết nối với Orca, chưa gửi được.';live();return;}
    note='';step='dem';plan={cuon:picked,botId:x.id,name:x.name,words:text,text:message(text,book.duongDan)};live();
    view.parts.foot.scrollIntoView({block:'nearest'});
    const end=performance.now()+WAIT;clearInterval(timer);
    timer=setInterval(()=>{
      if(step!=='dem'){clearInterval(timer);return;}const left=end-performance.now(),u=view?.parts.foot?.querySelector('.ts-undo');
      if(u)u.textContent='Hoàn tác ('+Math.max(1,Math.ceil(left/1000))+')';if(left<=0){clearInterval(timer);send();}
    },120);
  }
  async function send(){
    const mine=view,p=plan;if(!p||step!=='dem')return;step='gui';
    const u=mine.parts.foot.querySelector('.ts-undo');if(u){u.disabled=true;u.textContent='Đang gửi…';}
    const r=await ask({cuon:p.cuon});if(view!==mine||plan!==p)return;                  // đóng tủ lúc này là thôi gửi
    const x=T.byId.get(p.botId),back=why=>{stop(why);drawWho();live();};
    if(!r.ok)return back((r.error||'Chưa đọc được cuốn này.')+' Chưa gửi gì.');
    if(!x)return back('Bot này vừa bị xoá, nên chưa gửi.');
    if(!T.link.connected)return back('Mất kết nối với Orca, nên chưa gửi.');
    if(message(p.words,r.duongDan)!==p.text){book=r;return back('Tin vừa đổi. Xem lại rồi bấm Giao việc.');}
    drafts.delete(p.cuon);step='chon';plan=null;H.closeSheet();
    H.openBot(x.slug,{chat:'new.'+x.id});window.Dialogue.give(x.slug,p.text);
  }
  // cả lúc đang đọc lại cuốn sách trước khi gửi
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&view&&step!=='chon'){stop();H.whisper('Chưa gửi, vì sếp vừa rời trang.');}});
  T.onChange(()=>{
    if(!view||!data?.ok||step==='gui')return;
    if(who&&!T.byId.has(who)){who=null;const why='Bot vừa chọn không còn nữa. Chọn bot khác.';if(step==='dem')stop(why);lost=why;}
    if(botsKey()===view.bots)return;drawWho();live();
  });

  /* ---- trên kệ trong phòng Giám đốc (kệ đã vẽ sẵn trong nền): chỗ bấm, chỗ đứng, tấm biển nhỏ ---- */
  const spot={x:24,y:44,w:70,h:92,use:{x:66,y:158},at:{x:58,y:54}};
  const hit=w=>w.x>=spot.x&&w.x<=spot.x+spot.w&&w.y>=spot.y&&w.y<=spot.y+spot.h;
  const sign=art=>art.board(58,134,62,15,'Tủ sách',9.5);
  return {open,hit,sign,spot,get step(){return step;}};
})();
