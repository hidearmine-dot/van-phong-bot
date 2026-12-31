'use strict';
/* Chat với dự án: danh sách hai nhóm trong khung sổ chat, và phần chọn kiểu ở ô chat mới.
   Mỗi dự án có kho trong Orca là một "phòng" (T.rooms) có cùng khuôn với bot, nên đọc, nhắn, hàng chờ, tệp dùng lại hết.
   act: { go, redraw, ready, brand, text (ô viết), chatId() }. Đã mở gì là do cầu nối giữ; trên máy chỉ có chữ chưa mở được. */
window.ProjectRoom = act => {
  const {el,btn,whisper}=window.Hud,T=window.Coordination,V=window.Conversation,A=window.Attachments,link=window.OrcaLink,R=window.Showroom,K=window.StandArt,OLD=3*864e5;
  const opened=new Set(),kinds=new Map(),files=new Map(),mine=new Set();let sending=null,error='',busy=null;     // opened: phòng đang mở phần chat cũ; mine: yêu cầu bấm từ máy này
  const codeKey=b=>'da-ma|'+b.duAn,wordKey=id=>'da-chu|'+id,kindOf=b=>kinds.get(b.id)??'hoi';
  const face=b=>{const i=el('img','stand');i.src=K.file(R.artOf({id:b.duAn}));i.alt='';i.draggable=false;return i;};
  const isOn=c=>c.running&&!c.waiting,count=b=>b.chats.filter(isOn).length+b.kids.filter(k=>k.state==='run').length;
  const about=b=>{const n=b.chats.length+b.kids.length,r=count(b);return n?n+' chat'+(r?' · '+r+' đang chạy':''):'Chưa có chat nào';};
  /** Dấu nhỏ ở quầy: có câu chờ thì '!', có trả lời mới thì số. */
  const news=b=>b.chats.filter(c=>c.waiting).length?'!':V.unread(b)||null;

  /* ---- danh sách ---- */
  function row(c,at,sub){
    const n=V.unreadChat(c.id),tag=c.waiting?el('b','wait','chờ bạn trả lời'):n?el('b','new',n+' mới'):isOn(c)?el('b','go','đang làm'):null;
    const x=btn('row chat'+(sub?' job':'')+(c.id===at?' on':''),()=>act.go(c.id),act.brand(c.agent),el('span',null,c.title,sub?el('em','by',sub):null),tag,el('small',null,sub??T.ago(c.lastActivityAt)));x.title=c.title;x.dataset.id=c.id;return el('div','line solo'+(c.id===at?' at':''),x);
  }
  const STATE={run:['go','đang làm'],ask:['wait','chờ người'],wait:['run','đứng đợi'],done:['done','xong'],err:['wait','lỗi'],stop:['run','đã dừng']};
  function job(k,at){
    const [cls,word]=STATE[k.state]??STATE.run,x=btn('row chat job'+(k.id===at?' on':''),()=>act.go(k.id),act.brand(k.agent),el('span',null,k.title,k.task?el('em',null,k.task):null,el('em','by',k.bot)),el('b',cls,word),el('small',null,k.bot));
    x.title=k.title+'\nBot giao: '+k.bot+', '+word+' '+T.ago(k.endedAt??k.startedAt);x.dataset.id=k.id;return el('div','line solo'+(k.id===at?' at':''),x);
  }
  /** Dòng của một chat mới đang mở hoặc mở không xong. */
  function opening(b,m){
    const wait=m.state==='gui',words=wait?m.kieu==='lam'?'Đang mở bản nháp riêng':'Đang mở chat mới':m.state==='xong'?'Đã mở, nhưng Orca không mở dạng chat':m.state==='loi'?'Chưa mở được':'Chưa rõ đã mở chưa',say=m.state==='xong'?'Xem ở mục Workspaces trong Orca, đúng dự án này.':m.error;
    const text=m.viec??T.draft(wordKey(m.id)).split('\n')[0],n=el('div','row opening is-'+m.state,el('i',wait?'st run':'st '+(m.state==='xong'?'done':'ask')),el('span',null,words,text?el('em',null,text):null,!wait&&say?el('em','why',say):null)),dis=busy===m.id;
    const one=(t,f,cls='mini')=>{const x=btn(cls,f,t);x.disabled=dis;x.dataset.id=t+m.id;return x;};
    return el('div','line solo new-line',n,wait?null:el('span','do',...[m.state==='chua'?one('Kiểm tra lại',()=>ask(b,m,'lai')):null,m.state==='loi'&&T.draft(wordKey(m.id))?one('Lấy lại chữ',()=>back(b,m)):null,one('Bỏ qua',()=>ask(b,m,'bo'))].filter(Boolean)));
  }
  const pending=b=>(b.moi??[]).filter(m=>m.state!=='xong'||m.hidden||m.chatId&&!T.chatOf(b,m.chatId)&&Date.now()-m.at<60000).map(m=>m.state==='xong'&&!m.hidden?{...m,state:'gui'}:m);
  function draw(b,at){
    const own=b.chats.filter(c=>!c.by),helped=b.chats.filter(c=>c.by),keep=c=>Date.now()-(c.lastActivityAt??0)<OLD||c.running||c.waiting||V.unreadChat(c.id)||c.id===at,now=own.filter(keep),old=own.filter(c=>!keep(c)),wide=opened.has(b.id),out=[el('h4','part','Chat của bạn')];
    out.push(...pending(b).map(m=>opening(b,m)),...now.map(c=>row(c,at)));
    if(!own.length&&!pending(b).length)out.push(el('p','hint','Chưa có chat nào. Hỏi câu đầu tiên ở ô bên dưới.'));
    if(old.length){const more=btn('row chat more',()=>{wide?opened.delete(b.id):opened.add(b.id);act.redraw();},el('i','ic '+(wide?'down':'right')),el('span',null,old.length+' chat cũ hơn'));more.setAttribute('aria-expanded',wide);more.dataset.id='cu.'+b.id;out.push(el('div','line solo',more),...(wide?old.map(c=>row(c,at)):[]));}
    if(b.kids.length||helped.length){const rank={ask:0,run:1,wait:2,err:3};out.push(el('h4','part','Bot đang cử người làm ở đây'),...[...b.kids].sort((x,y)=>(rank[x.state]??4)-(rank[y.state]??4)||(y.startedAt??0)-(x.startedAt??0)).map(k=>job(k,at)),...helped.map(c=>row(c,at,c.by)));}
    return out;
  }
  const key=(b,at)=>JSON.stringify([b.slug,at,opened.has(b.id),busy,b.moi,b.chats.map(c=>[c.id,c.title,c.running,c.waiting,c.by,V.unreadChat(c.id),T.ago(c.lastActivityAt)]),b.kids.map(k=>[k.id,k.title,k.task,k.state,k.bot])]);
  const find=(b,q)=>b.kids.filter(k=>T.norm(k.title+' '+(k.task??'')).includes(T.norm(q))).map(k=>job(k,null));

  /* ---- ô chat mới ---- */
  const title=el('b','for'),pick=el('div','kinds'),fault=el('p','fault'),box=el('div','newchat',title,pick,fault);pick.setAttribute('role','radiogroup');pick.setAttribute('aria-label','Kiểu chat mới');box.hidden=fault.hidden=true;
  const CHOICE=[['hoi','Hỏi và xem','Dặn chỉ đọc và trả lời, không sửa.'],['lam','Làm thay đổi','Làm trên bản nháp riêng, không đụng bản đang dùng.']];
  let room=null;const cards=CHOICE.map(([k,name,sub])=>{const x=btn('kind',()=>{if(!room||sending)return;if(kindOf(room)!==k){kinds.set(room.id,k);T.setDraft(codeKey(room),'');error='';}act.redraw();act.ready();},el('i'),el('span',null,el('b',null,name),el('small',null,sub)));x.setAttribute('role','radio');x.dataset.k=k;return x;});pick.append(...cards);
  function show(b){room=b;box.hidden=!b;if(!b)return;title.textContent='Chat mới với '+b.name;for(const x of cards){const on=x.dataset.k===kindOf(b);x.classList.toggle('on',on);x.setAttribute('aria-checked',on);x.disabled=!!sending;}fault.hidden=!error;fault.textContent=error;}
  const typed=b=>{T.setDraft(codeKey(b),'');if(error){error='';show(b);}};                     // đổi chữ là câu khác: mã mới
  const code=()=>'da-'+(crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));
  /** Gửi câu trong ô viết thành chat mới. Mã giữ nguyên tới khi có kết quả, nên bấm lại hay rớt mạng cũng không ra hai chat. */
  async function send(b){
    const text=act.text.value.trim(),at='new.'+b.id,list=A.list(at),kieu=kindOf(b);if(sending||!text&&!list.length||!T.link.connected)return;
    const id=T.draft(codeKey(b))||code();T.setDraft(codeKey(b),id);sending=b.id;error='';act.redraw();
    const up=list.length?await A.ready(list):{ok:true,ids:[]},r=up.ok?await link.put('du-an-chat',{do:'moi',duAn:b.duAn,kieu,text,files:up.ids,requestId:id}):up;
    if(r.ok){
      T.setDraft(codeKey(b),'');T.setDraft('chat|'+at,'');A.take(at);if(act.chatId()===at)act.clear();kinds.delete(b.id);const born=r.moi?.state==='xong'?r.moi.chatId:null;
      if(!born)mine.add(id);if(r.moi?.state!=='xong'){T.setDraft(wordKey(id),text);if(list.length)files.set(id,list);}
      await link.poll();
      sending=null;if(born){if(act.chatId()===at){act.born(born);return;}whisper(b.name+': chat mới đã mở, trợ lý đang làm.',6000);}
    }else{
      if(up.ok&&!r.unsure){T.setDraft(codeKey(b),'');if((await link.put('du-an-chat',{do:'bo',duAn:b.duAn,id})).ok)await link.poll();}   // chắc chắn chưa mở: chữ còn ở ô viết, khỏi cần dòng báo trong danh sách
      error=r.unsure?'Chưa chắc câu này đã tới. Bấm Gửi lần nữa, không ra hai chat.':r.error||'Chưa gửi được, thử lại.';
    }
    sending=null;act.redraw();act.ready();
  }
  async function ask(b,m,what){
    if(busy)return;busy=m.id;act.redraw();const r=await link.put('du-an-chat',{do:what,duAn:b.duAn,id:m.id});if(r.ok){if(what==='bo'){T.setDraft(wordKey(m.id),'');files.delete(m.id);}await link.poll();}
    busy=null;act.redraw();if(!r.ok)whisper(r.error||'Chưa làm được, thử lại.',6000);else if(what==='lai'&&r.moi?.state==='chua')whisper('Vẫn chưa thấy. '+r.moi.error,8000);
  }
  function back(b,m){                             // lấy chữ của câu chưa mở được về ô viết
    const at='new.'+b.id,was=T.draft('chat|'+at).trim(),text=T.draft(wordKey(m.id));T.setDraft('chat|'+at,was?text+'\n'+was:text);kinds.set(b.id,m.kieu);if(files.has(m.id))A.restore(at,files.get(m.id));act.go(at);ask(b,m,'bo');
  }
  /** Bản nháp mở lâu, xong lúc sếp đang xem chỗ khác: nói một câu, không tự nhảy chat. */
  T.onChange(()=>{
    for(const b of T.rooms)for(const m of b.moi??[])if(mine.has(m.id)&&m.state!=='gui'){mine.delete(m.id);if(m.state==='xong'){T.setDraft(wordKey(m.id),'');files.delete(m.id);if(m.chatId)whisper(b.name+': '+(m.kieu==='lam'?'bản nháp riêng đã mở':'chat mới đã mở')+', trợ lý đang làm.',6000);}else whisper(b.name+': '+(m.error??'chưa mở được chat mới.'),8000);}
  });
  return {draw,key,find,face,about,news,show,typed,send,box,kindOf,get sending(){return sending;}};
};
/* Dùng ở quầy, lưới quầy và tấm gỗ: phòng của một dự án, dấu nhỏ, mở sổ. Không có kho trong Orca thì trả null. */
window.ProjectRoom.of=duAn=>window.Coordination.rooms.find(r=>r.duAn===duAn)??null;
window.ProjectRoom.mark=duAn=>{const b=window.ProjectRoom.of(duAn);if(!b||!window.Coordination.link.connected)return null;return b.chats.some(c=>c.waiting)?'!':window.Conversation.unread(b)||null;};
window.ProjectRoom.open=duAn=>{const b=window.ProjectRoom.of(duAn);if(b)window.Hud.openBot(b.slug);};
