'use strict';
/* Họp sáng: ba dòng, chọn việc số một, 5 giây để hoàn tác rồi mới gửi. Dữ liệu ghép sẵn ở cầu nối, không gọi AI. */
window.Morning = (() => {
  const H=window.Hud,P=window.Projects,T=window.Coordination,V=window.Conversation,S=window.OfficeSimulator,C=window.GameCamera,L=window.Lighting,{phone}=window.Device,{$,el,btn}=H,KEY='van-phong-hop',WAIT=5000;
  const NOTICE='Đây chưa phải lời duyệt đưa lên web, chi tiền hay xoá dữ liệu.',TAG={dem:['Đêm qua','ok'],vuong:['Vướng','bad'],dang:['Đáng làm','todo']};
  let view=null,step='chon',pick=null,plan=null,timer=0,own='',ownBot=null,frozen=null;
  const day=()=>{const d=L.date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');},mark=()=>{try{localStorage.setItem(KEY,day());}catch{}},seen=()=>{try{return localStorage.getItem(KEY)===day();}catch{return false;}};
  const one=()=>{const v=P.data?.homNay;return v&&!v.xongLuc?v:null;};
  /* ---- phòng họp ---- */
  function open(){
    const first=!view;if(!first)return;mark();step='chon';pick=plan=null;frozen=null;
    view={screen:el('div','tv'),dock:el('div','hopask')};
    H.sheet('hop',el('div','sheet morning',view.screen,el('i','gap'),view.dock),()=>{
      if(step==='dem')H.whisper('Chưa gửi gì cho bot.');clearInterval(timer);view=null;S.adjourn();C.focus=null;window.Suits.meeting=false;document.body.classList.remove('hopping');invite();});
    document.body.classList.add('hopping');window.Suits.meeting=true;C.shot=null;C.free=null;C.focus=()=>({x:546,y:phone?638:738});
    if(P.data&&!P.data.daHop)P.write({do:'boqua'});P.load().then(()=>{if(view&&step==='chon'){const was=JSON.stringify(frozen?.hop);freeze();if(JSON.stringify(frozen?.hop)!==was)render();}});freeze();render();
  }
  function freeze(){                              // chốt nội dung lúc mở: đang đọc thì dòng không nhảy
    if(!P.data||pick)return;frozen=P.data;const ids=new Set();
    for(const x of [...frozen.hop.lines.map(l=>l.target?.botId),...frozen.hop.picks.map(p=>p.botId),...frozen.hop.lines.map(l=>P.byId(l.duAn)?.bot?.id)])if(x)ids.add(x);
    const slugs=[...ids].map(i=>T.byId.get(i)?.slug).filter(Boolean);if(slugs.length<2){const lead=T.chief()?.slug??S.actors.find(a=>!slugs.includes(a.slug))?.slug;if(lead)slugs.push(lead);}S.gather([...new Set(slugs)]);
  }
  const leave=t=>{H.closeSheet();P.go(t);};
  function render(){
    if(!view)return;const d=frozen;
    view.screen.replaceChildren(el('h2',null,L.phase().h<12?'Sáng nay, sếp cần biết 3 điều':'Hôm nay, sếp cần biết 3 điều'),...(d?d.hop.lines.map(l=>{const [t,c]=TAG[l.id],kids=[el('b',c,t),el('span',null,l.text,l.target?.kind==='url'?el('small',null,' Mở GitHub ↗'):null)];return l.target?btn('hopline',()=>leave(l.target),...kids):el('p','hopline',...kids);}):[el('p','hopline',el('span',null,P.error??'Đang ghép tin từ các bot…'))]),...(d?.loi??[]).slice(0,1).map(t=>el('p','fault',t)),...window.Council.reminder(render));
    view.dock.replaceChildren(...dock(),...(['chon','doi'].includes(step)?[window.Council.door()]:[]));
  }
  function dock(){
    const now=one(),bot=plan&&T.byId.get(plan.botId);
    if(step==='dem'||step==='gui'||step==='loi')return [
      el('h3',null,step==='dem'?'Sắp giao cho '+bot.name:step==='gui'?'Đang gửi cho '+bot.name+'…':'Chưa gửi được'),el('p','to',bot.name+' › '+plan.chat.title+' sẽ nhận nguyên văn:'),el('blockquote',null,plan.text),
      ...(step==='dem'?[el('div','count',el('i'),btn('undo',undo,'Hoàn tác'))]:step==='loi'?[el('p','fault',plan.error),el('div','acts',btn('go',commit,'Gửi lại'),btn('',()=>leave({kind:'chat',botId:plan.botId,chatId:plan.chat.id}),'Mở chat xem'),btn('',undo,'Chọn lại'))]:[])];
    if(step==='xong')return [el('h3',null,plan.held?'Đang giữ tin cho '+bot.name:'Đã giao cho '+bot.name),el('p',null,plan.warn??'Việc số một hiện trên biển giờ tới khi xong.'),el('div','acts',btn('go',()=>H.closeSheet(),'Tan họp'))];
    if(step==='bot')return [el('h3',null,pick?'Giao cho ai?':'Ai làm việc này?'),el('div','team',...H.sorted().map(b=>H.face(b,()=>ready(b)))),el('div','acts',btn('',back,'Quay lại'))];
    if(step==='noi'){
      const t=el('textarea');t.value=own;t.maxLength=3000;t.placeholder='Hôm nay việc quan trọng nhất là…';t.setAttribute('aria-label','Việc số một hôm nay');const next=btn('go',()=>{pick=null;step='bot';render();},'Chọn người làm');next.disabled=!own.trim();t.oninput=()=>{own=t.value;next.disabled=!own.trim();};t.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'&&!e.shiftKey&&!phone){e.preventDefault();if(own.trim())next.click();}};
      if(!phone)requestAnimationFrame(()=>t.focus());return [el('h3',null,'Việc số một hôm nay là gì?'),t,el('div','acts',next,btn('',back,'Quay lại'))];
    }
    if(now&&step!=='doi')return [el('h3',null,'Việc số một hôm nay'),el('p','first',now.ten),el('p','to',P.nameOf(now.botId)+' đang giữ, từ '+new Date(now.luc).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})),el('div','acts',btn('go',()=>leave({kind:'chat',botId:now.botId,chatId:now.chatId}),'Mở chat'),btn('',finish,'Đã xong'),btn('',()=>{step='doi';render();},'Chọn việc khác'))];
    const picks=frozen?.hop.picks??[];
    return [el('h3',null,'Việc số một hôm nay là gì?'),el('div','picks',...picks.map(p=>btn('',()=>choose(p),el('span',null,p.ten),el('small',null,p.mode==='mo'?'Sếp trả lời trong chat':p.botId?P.nameOf(p.botId)+' nhận':'Sếp chọn bot'))),btn('',()=>{step='noi';render();},el('span',null,'Để tôi nói'),el('small',null,'Gõ hoặc đọc một câu')))];
  }
  function back(){step='chon';pick=null;if(one())step='doi';render();}
  async function choose(p){
    pick=p;
    if(p.mode==='mo'){const r=await P.write({do:'viec',viec:{ten:p.ten,duAn:p.duAn,botId:p.botId,chatId:p.target?.chatId??null,xong:p.xong}});if(!r.ok)H.whisper('Chưa ghi được việc số một: '+r.error);leave(p.target);return;}
    const b=p.botId&&T.byId.get(p.botId);if(b)ready(b);else{step='bot';render();}
  }
  function ready(b){                               // hiện đúng người nhận và đúng chữ sẽ gửi, rồi đếm 5 giây
    const chat=(pick?.chatId&&T.chatOf(b,pick.chatId))||T.homeChat(b);if(!chat){H.whisper(b.name+' chưa có chat nào để nhận việc.');return;}
    plan={botId:b.id,chat:{id:chat.id,title:chat.title},text:(pick?pick.tin:'Việc số một hôm nay.\n'+own.trim()+'\n'+NOTICE)+window.Receiving.guLine(),ten:pick?.ten??own.trim().split('\n')[0].slice(0,120),pick};
    step='dem';render();const end=performance.now()+WAIT;clearInterval(timer);
    timer=setInterval(()=>{if(step!=='dem'){clearInterval(timer);return;}const left=end-performance.now(),u=view?.dock.querySelector('.undo');if(u)u.textContent='Hoàn tác ('+Math.max(1,Math.ceil(left/1000))+')';if(left<=0){clearInterval(timer);commit();}},120);
  }
  function undo(){clearInterval(timer);plan=null;back();}
  // khoá điện thoại hay đổi thẻ giữa lúc đếm: coi như hoàn tác, không gửi lén về sau
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&step==='dem'&&view){undo();H.whisper('Chưa gửi, vì sếp vừa rời trang.');}});
  async function commit(){
    if(!plan||step==='gui')return;const mine=plan;step='gui';render();const b=T.byId.get(mine.botId);
    const r=b?await V.post({bot:b,chatId:mine.chat.id,text:mine.text,quiet:true}):{ok:false,error:'Không còn thấy bot này'};
    if(!r.ok){mine.error=r.error;if(view&&plan===mine){step='loi';render();}else H.whisper('Chưa giao được việc số một: '+r.error,7000);return;}
    if(r.held){mine.held=true;mine.warn=b.name+' đang bận, xong việc sẽ gửi. Muốn gửi luôn thì mở chat.';}else window.Dialogue.fly(b.slug);const w=await P.write({do:'viec',viec:{ten:mine.ten,duAn:mine.pick?.duAn??null,botId:b.id,chatId:r.chatId??mine.chat.id,xong:mine.pick?.xong??null}});
    if(mine.pick?.nhanLo)await P.write({do:'lo',duAn:mine.pick.duAn,bot:b.slug});if(!w.ok)mine.warn=(r.held?'Tin đang giữ, xong việc sẽ gửi':'Tin đã gửi')+', nhưng chưa ghi được lên biển giờ: '+w.error;
    own='';if(view&&plan===mine){step='xong';render();}else H.whisper(r.held?b.name+' đang bận: việc số một đang giữ, xong việc sẽ gửi.':'Đã giao việc số một cho '+b.name+'.');
  }
  async function finish(){const r=await P.write({do:'xong'});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}H.whisper('Xong việc số một hôm nay.');if(view){step='doi';render();}}
  /* ---- lời mời buổi sáng và việc số một trên biển giờ ---- */
  const card=el('div');card.id='invite';card.hidden=true;card.append(btn('go',()=>open(),el('b',null,'Họp sáng, 1 phút'),el('span',null,'Đêm qua có gì, hôm nay làm gì')),btn('no',()=>{mark();card.hidden=true;P.write({do:'boqua'});},'Để sau'));$('hud').append(card);
  function invite(){const h=L.date().getHours();card.hidden=!(h>=6&&h<12&&P.data&&!P.data.daHop&&!seen()&&!H.sheetName&&T.link.connected);}
  const sign=btn('',()=>open());sign.id='clock-one';sign.hidden=true;$('clock').querySelector('.plank').append(sign);
  function refresh(){const v=one();sign.hidden=!v;if(v){const t='★ '+v.ten;if(sign.textContent!==t)sign.textContent=t;sign.title='Việc số một hôm nay: '+v.ten;}invite();}
  P.onChange(()=>{refresh();if(view&&step==='chon'&&!frozen){freeze();render();}});
  return {open,refresh,get step(){return step;}};
})();
