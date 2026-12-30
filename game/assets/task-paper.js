'use strict';
/* Tờ giấy giao việc (phím G): chọn một hoặc vài bot, viết, Enter. */
window.TaskPaper = (() => {
  const H=window.Hud,T=window.Coordination,{el,btn}=H;let team=new Set(),dest=null,sending=false,error='',done=new Set(),late=new Set(),view=null,tail=null;   // tail: dòng chỉ sổ gu, giữ nguyên khi gửi lại để không thành tin khác
  function open(pre){
    if(pre){team=new Set([pre]);dest=null;}done=new Set();error='';
    const text=el('textarea');text.spellcheck=false;text.maxLength=7800;text.placeholder='Viết việc cần làm…';text.value=T.draft('paper');
    view={faces:el('div','team'),to:el('p','to'),dest:el('div','dest'),text,msg:el('span','err'),seal:btn('seal',()=>send(),'Gửi')};
    text.oninput=()=>{T.setDraft('paper',text.value);error='';done=new Set();tail=null;foot();};
    text.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'&&!e.shiftKey&&!window.Device.phone){e.preventDefault();if(!e.repeat)send();}if(e.key!=='Escape')e.stopPropagation();};
    H.sheet('paper',el('div','sheet paper write',el('h2',null,'Giao việc'),view.faces,view.to,view.dest,text,el('div','foot',view.msg,view.seal)),()=>{view=null;});
    render();if(!window.Device.phone)text.focus();
  }
  const targets=()=>[...team].map(s=>T.bySlug(s)).filter(Boolean).map(b=>({b,chat:(team.size===1&&T.chatOf(b,dest))||T.homeChat(b)}));
  function toggle(s){team.has(s)?team.delete(s):team.add(s);dest=null;error='';render();if(!window.Device.phone)view.text.focus();}
  function render(){
    if(!view)return;
    view.faces.replaceChildren(...H.sorted().map(b=>{const f=H.face(b,()=>toggle(b.slug));f.classList.toggle('on',team.has(b.slug));f.setAttribute('aria-pressed',team.has(b.slug));return f;}));
    const list=targets(),lead=T.chief();
    if(!list.length){view.to.replaceChildren(el('span','hint','Bấm chân dung để chọn người nhận. Chưa biết giao ai? ',lead?btn('',()=>toggle(lead.slug),'Để '+lead.name+' chia việc'):null));view.dest.replaceChildren();}
    else{
      view.to.replaceChildren('Sẽ gửi tới: ',...list.flatMap(({b,chat},i)=>[i?'; ':'',el('b',null,b.name+' › '+(chat?.title??'chưa có chat'))]));
      const b=list[0].b,cur=list[0].chat;
      view.dest.replaceChildren(...(list.length===1?[...new Set([T.homeChat(b),T.activeChat(b),...b.chats])].filter(Boolean).slice(0,6).map(c=>{const x=btn(c.id===cur?.id?'on':'',()=>{dest=c.id;render();if(!window.Device.phone)view.text.focus();},c.title.length>34?c.title.slice(0,33)+'…':c.title);x.title=c.title;return x;}):[el('span','hint','Mỗi người nhận một bản trong Chat chính.')]));
    }
    foot();
  }
  function foot(){
    if(!view)return;view.msg.className=error?'err':'';view.msg.replaceChildren(error?error:sending?'Đang gửi…':el('span','hint',[window.Device.phone?'':'Enter để gửi, Shift+Enter xuống dòng',window.Receiving.guLine()?'Kèm dòng nhắc bot đọc sổ gu':''].filter(Boolean).join('. ')));
    view.seal.textContent=sending?'…':error?'Gửi lại':'Gửi';view.seal.disabled=sending||!team.size||!view.text.value.trim();
  }
  async function send(){
    if(sending||!view)return;if(!view.text.value.trim())return;tail??=window.Receiving.guLine();const text=view.text.value.trimEnd()+tail;
    if(!team.size){error='Chưa chọn người nhận';foot();return;}
    sending=true;error='';foot();const bad=[],sent=[];
    for(const {b,chat} of targets()){           // gửi lần lượt; người đã nhận thì không gửi lại khi bấm "Gửi lại"
      if(done.has(b.slug)){sent.push(b);continue;}
      const r=chat?await window.Conversation.post({bot:b,chatId:chat.id,text,quiet:true}):{ok:false,error:'chưa có chat'};
      if(r.ok){done.add(b.slug);sent.push(b);if(r.held)late.add(b.slug);else{late.delete(b.slug);window.Dialogue.fly(b.slug);}}else bad.push(b.name+': '+r.error);
    }
    sending=false;
    if(bad.length){for(const b of sent)team.delete(b.slug);error=bad.join('. ')+(sent.length?' ('+sent.map(b=>b.name).join(', ')+' đã nhận rồi)':'');if(view){render();view.text.focus();}else H.whisper('Chưa gửi được. '+error,7000);return;}
    T.setDraft('paper','');tail=null;team=new Set();done=new Set();if(H.sheetName==='paper')H.closeSheet();const names=l=>l.map(b=>b.name).join(', '),gone=sent.filter(b=>!late.has(b.slug)),kept=sent.filter(b=>late.has(b.slug));late=new Set();
    H.whisper([gone.length?(T.live?'Đã gửi cho ':'Diễn mẫu, chưa gửi thật: ')+names(gone):'',kept.length?names(kept)+' đang bận: tin đang giữ, xong việc sẽ gửi':''].filter(Boolean).join('. '),kept.length?7000:undefined);
  }
  return {open,refresh(){if(view&&!sending)render();}};
})();
