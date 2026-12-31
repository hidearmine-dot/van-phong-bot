'use strict';
/* Ô ghi việc con, nút Cất và Mở lại, thanh Hoàn tác trong danh sách chat. chat-tree.js vẽ dòng, ở đây lo việc bấm.
   Trên máy chỉ giữ chữ đang gõ (như ô viết của chat); đã cất gì, đang nhờ ai đều do cầu nối giữ. */
window.KidDesk = act => {
  const {el,btn}=window.Hud,T=window.Coordination,link=window.OrcaLink,{phone}=window.Device,STAY=8000;
  const busy=new Map();                          // mã -> chữ hiện trên nút trong lúc đợi
  let at=null,sending=false,error='',timer=0;    // at: {bot,chatId} của ô ghi đang mở
  const textKey=id=>'con|'+id,codeKey=id=>'con-ma|'+id,cut=s=>s.length>60?s.slice(0,58).trimEnd()+'…':s;
  const newCode=()=>'con-'+(crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));

  /* ---- ô ghi: một nút DOM duy nhất, không dựng lại, nên chữ và con trỏ còn nguyên khi danh sách tự làm mới ---- */
  const head=el('b'),text=el('textarea'),note=el('p'),give=btn('mini go',()=>send(),'Giao việc'),stop=btn('mini',()=>shut(),'Thôi'),form=el('div','newkid',head,text,note,el('div','two',give,stop));
  text.rows=2;text.maxLength=6500;text.placeholder='Ghi việc cần làm…';text.spellcheck=false;
  function show(){
    const lost=!T.link.connected;note.textContent=error||(lost?'Đang mất kết nối, chưa giao được. Chữ vẫn còn.':'Bot đọc việc này cùng những gì đã bàn trong chat mẹ, rồi cử một người làm riêng.');note.className=error||lost?'bad':'';
    give.textContent=sending?'Đang giao…':'Giao việc';give.disabled=sending||lost||!text.value.trim();text.readOnly=sending;stop.disabled=sending;
  }
  const grow=()=>{text.style.height='auto';text.style.height=Math.min(innerHeight*.3,text.scrollHeight+6)+'px';};
  text.oninput=()=>{if(!at)return;T.setDraft(textKey(at.chatId),text.value);T.setDraft(codeKey(at.chatId),'');error='';grow();show();};   // đổi chữ là việc khác: mã gửi mới
  text.onkeydown=e=>{
    if(e.altKey)return;e.stopPropagation();if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'&&!e.shiftKey&&!phone){e.preventDefault();if(!e.repeat)send();}else if(e.key==='Escape'){e.preventDefault();if(!sending)shut();}
  };
  text.onkeyup=e=>{if(e.key!=='Alt')e.stopPropagation();};
  function open(b,c){
    if(sending)return;if(at?.chatId===c.id){text.focus();return;}
    at={bot:b.id,chatId:c.id};error='';text.value=T.draft(textKey(c.id));head.textContent='Việc con mới trong "'+c.title+'"';text.setAttribute('aria-label',head.textContent);show();
    act.redraw();grow();text.focus({preventScroll:true});form.scrollIntoView({block:'nearest'});
  }
  if(phone)window.visualViewport?.addEventListener('resize',()=>{if(at&&document.activeElement===text)requestAnimationFrame(()=>form.scrollIntoView({block:'nearest'}));});   // bàn phím vừa lên hoặc vừa xuống
  function shut(){at=null;error='';act.redraw();act.ready();}      // chữ vẫn nằm trong nháp, mở lại là còn
  async function send(){
    const viec=text.value.trim();if(sending||!at||!viec||!T.link.connected)return;
    const me=at,code=T.draft(codeKey(me.chatId))||newCode();T.setDraft(codeKey(me.chatId),code);sending=true;error='';show();
    const r=await link.put('viec-con',{do:'giao',botId:me.bot,chatId:me.chatId,viec,requestId:code});
    if(r.ok){T.setDraft(textKey(me.chatId),'');T.setDraft(codeKey(me.chatId),'');await link.poll();if(at===me)at=null;}
    else error=r.unsure?'Chưa chắc tin đã tới. Bấm Giao việc lần nữa, bot sẽ không nhận hai lần.':r.error||'Chưa giao được, thử lại.';
    sending=false;show();act.redraw();if(r.ok)act.ready();else grow();
  }

  /* ---- cất, mở lại, hoàn tác ---- */
  const bar=el('div','putbar');bar.setAttribute('role','status');bar.hidden=true;
  function tell(words,undo,bad){
    clearTimeout(timer);bar.className='putbar'+(bad?' bad':'');bar.replaceChildren(el('span',null,words),...(undo?[btn('',undo,'Hoàn tác')]:[]));bar.hidden=false;
    timer=setTimeout(()=>{bar.hidden=true;},STAY);
  }
  async function run(b,ids,word,body){
    if(ids.some(i=>busy.has(i)))return null;for(const i of ids)busy.set(i,word);act.redraw();
    const r=await link.put('viec-con',{botId:b.id,ids,...body});if(r.ok)await link.poll();
    for(const i of ids)busy.delete(i);act.redraw();
    if(!r.ok)tell(r.unsure?'Mất kết nối nên chưa rõ đã xong chưa. Xem lại danh sách.':r.error||'Chưa làm được, thử lại.',null,true);return r.ok?r:null;
  }
  async function put(b,id,title){const r=await run(b,[id],'Đang cất…',{do:'cat'});if(r)tell('Đã cất "'+cut(title)+'"',()=>back(b,r.ids));}
  async function putAll(b,ids){const some=ids.slice(0,1000),r=await run(b,some,'Đang cất…',{do:'cat',het:true});if(r)tell('Đã cất '+r.ids.length+' việc con',()=>back(b,r.ids));}
  async function back(b,ids){bar.hidden=true;return !!await run(b,ids,'Đang mở…',{do:'mo'});}
  /** Bấm dòng tạm: mở chat; đã có kết cục thì dòng đó hết. */
  async function seen(b,p){act.go(p.chatId);if(['luon','khong'].includes(p.state)&&(await link.put('viec-con',{do:'xong',botId:b.id,id:p.id})).ok)link.poll();}

  /** Thay danh sách mà không nhấc ô ghi đang gõ ra khỏi trang (nhấc ra là mất con trỏ, mất bộ gõ, sập bàn phím điện thoại). */
  function place(box,nodes){
    const slot=nodes.map(n=>n.querySelector?.('.slot')).find(Boolean);
    if(!slot){box.replaceChildren(...nodes);return;}
    const next=slot.parentNode,old=box.contains(form)?form.parentNode:null;
    if(!old){slot.replaceWith(form);box.replaceChildren(...nodes);return;}
    for(const n of [...box.childNodes])if(n!==old)n.remove();
    const i=nodes.indexOf(next);old.before(...nodes.slice(0,i));old.after(...nodes.slice(i+1));
    for(const n of [...old.childNodes])if(n!==form)n.remove();
    const kids=[...next.childNodes],j=kids.indexOf(slot);form.before(...kids.slice(0,j));form.after(...kids.slice(j+1));
  }
  /** Đổi bot, hoặc chat mẹ vừa cất: ô ghi đóng lại, chữ còn trong nháp. */
  const check=b=>{if(at&&!sending&&(at.bot!==b.id||!T.chatOf(b,at.chatId)))at=null;show();};
  return {open,put,putAll,back,seen,place,check,bar,busy,isOpen:id=>at?.chatId===id,key:()=>[at?.chatId,[...busy.keys()].length,[...busy].slice(0,5)]};
};
