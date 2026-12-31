'use strict';
/* Sổ trò chuyện mở bên phải: đọc chat thật, nhắn tiếp, đổi chat, đổi bot mà không phải đóng sổ. */
window.Dialogue = (() => {
  const H=window.Hud,T=window.Coordination,V=window.Conversation,A=window.Attachments,S=window.OfficeSimulator,C=window.GameCamera,G=window.GameScene,B=window.Boss,M=window.OfficeLayout,F=window.Effects,{$,el,btn}=H,root=$('talk'),{phone,remote}=window.Device;
  let now=null,headKey='',pickKey='',fresh=0,width=0;
  const ready=()=>{if(!phone)text.focus();};           // điện thoại: chỉ bật bàn phím khi sếp chạm ô gõ
  try{width=+localStorage.getItem('van-phong-so-rong-5')||0;}catch{}
  const bot=()=>now&&T.bySlug(now.slug),chat=()=>T.chatOf(bot(),now.chatId),draftKey=()=>'chat|'+now.chatId,isNew=()=>/^new\./.test(now?.chatId??'');
  /** Việc con đang xem. Orca thôi liệt kê thì vẫn cho đọc nốt, coi như đã đóng. */
  const kin=()=>{const k=now?.chatId?T.kidOf(bot(),now.chatId):null;if(k)now.kin=k;return k??(now?.kin&&now.kin.id===now.chatId?{...now.kin,open:false}:null);};
  const here=b=>T.openAsks(b).filter(a=>a.chatId===now.chatId).sort((a,b)=>(a.since??0)-(b.since??0));

  /* ---- khung sổ, dựng một lần ---- */
  const redraw=()=>{if(!now)return;pickKey='';render();if(!list.hidden)fill();},desk=window.KidDesk({go:id=>go(id),redraw,ready:()=>{if(now)ready();}}),tree=window.ChatTree({go:id=>go(id),redraw,desk,get room(){return room;}});
  const page=window.ChatPage({kid:id=>go(id),brand:a=>tree.brand(a),orca:()=>openOrca(),wide:()=>spread(true),answer:(a,text)=>answer(a,text),aim:a=>{const k=T.askKey(bot(),a);now.aim=now.aim===k?null:k;render();text.focus();},
    push:x=>hold(x,'gui'),toss:x=>hold(x,'bo'),pull:x=>pull(x),pushAll:()=>pushAll(),
    retry:m=>{V.retry(m);ready();},drop:m=>{V.drop(m);ready();},edit:m=>{V.drop(m,true);if(m.files.length)A.restore(m.chatId,m.files);text.value=text.value.trim()?m.text+'\n'+text.value:m.text;typed();text.focus();}});
  const face=el('div','bust'),name=el('div','name'),mark=btn('mark',()=>shelf()),kinBar=el('div','kin'),plus=btn('plus',()=>turn('new.'+bot().id),el('b',null,'＋'),el('span',null,' Chat mới')),list=el('div','shelf'),aim=el('div','aim'),text=el('textarea'),msg=el('span','hint'),seal=btn('seal',()=>send(),'Gửi'),grip=el('div','grip'),urge=btn('now',()=>send(true),'⚡ Nói ngay');
  const tray=window.AttachTray({chatId:()=>now?.chatId??null,focus:()=>ready(),changed:()=>{if(now)foot();}});urge.title='Chen vào việc bot đang làm, không đợi xong lượt (Ctrl+Enter)';urge.hidden=true;
  const hunt=el('input','hunt'),rows2=el('div','found');list.append(hunt,rows2,desk.bar);hunt.type='search';hunt.placeholder='Tìm chat theo tên hoặc nội dung';hunt.setAttribute('aria-label',hunt.placeholder);hunt.maxLength=80;hunt.spellcheck=false;
  const wide=btn('orca plain',()=>spread(),'⇔ Mở rộng');
  plus.title='Mở chat riêng cho một việc mới';plus.setAttribute('aria-label','Mở chat mới với bot này');
  if(phone)for(const b of [seal,urge])b.onmousedown=e=>e.preventDefault();       // gửi xong bàn phím vẫn mở để nhắn tiếp
  grip.title='Kéo để đổi bề rộng sổ';list.hidden=true;text.spellcheck=false;text.maxLength=7800;text.rows=1;kinBar.hidden=true;name.onclick=()=>{if(now&&T.running(bot())&&list.hidden)shelf();};text.setAttribute('aria-label','Viết cho bot');
  root.append(grip,el('header',null,face,name,el('div','tools',wide,btn('orca',()=>openOrca(),'Mở trong Orca ↗')),el('div','chatline',mark,plus),kinBar),page.root,list,el('div','pen',aim,tray.root,el('div','line',tray.clip,text,seal),el('div','tail',msg,urge)),btn('bye',()=>close(),'✕'));
  const room=window.ProjectRoom({go:id=>go(id),redraw,ready:()=>{if(now)ready();},brand:a=>tree.brand(a),text,chatId:()=>now?.chatId??null,clear:()=>{text.value='';tray.update();grow();},born:id=>{now.born=id;turn(id);}});aim.after(room.box);
  const lobby=()=>!!now&&!!bot()?.room&&isNew();                         // sảnh của dự án: danh sách chat nằm sẵn trong sổ, dưới là ô chat mới
  const limit=w=>Math.round(Math.max(Math.min(420,innerWidth),Math.min(innerWidth-84,w||Math.max(540,Math.min(1000,innerWidth*.53)))));
  const split=()=>root.classList.contains('split'),tuck=()=>{list.hidden=!split()&&!lobby();};   // cột bên trái thì không cất đi
  function size(){if(phone){C.side=0;return;}const w=limit(width),side=!!now&&w>=900&&(w>=1100||w>=limit(9e9)-2);if(side!==split()){root.classList.toggle('split',side);tuck();pickKey='';if(side&&now.chatId)fill();}C.side=now?Math.min(w,innerWidth-84):0;document.body.classList.toggle('bookwide',!!now&&innerWidth-w<330);document.documentElement.style.setProperty('--book',(now?w:0)+'px');wide.textContent=w>=limit(9e9)-2?'⇔ Thu gọn':'⇔ Mở rộng';}
  const store=()=>{try{localStorage.setItem('van-phong-so-rong-5',width);}catch{}};
  const spread=on=>{const big=limit(9e9);width=!on&&limit(width)>=big-2?0:big;size();store();};
  if(phone)window.PullDown(root,[grip,face,name],()=>close());else grip.onpointerdown=e=>{e.preventDefault();grip.setPointerCapture(e.pointerId);grip.onpointermove=e=>{width=limit(innerWidth-e.clientX);size();};grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;store();ready();};};
  addEventListener('resize',size);

  /* ---- mở, đổi bot, đổi chat ---- */
  function open(slug,opt={}){
    const b=T.bySlug(slug);if(!b)return;
    if(!T.link.connected&&!now){H.whisper('Đang mất kết nối với Orca, chưa nói chuyện được với '+b.name+'.');return;}
    if(now?.slug===slug&&!opt.chat&&!opt.reply){ready();return;}
    const byTime=[...b.chats].sort((x,y)=>(y.lastActivityAt??0)-(x.lastActivityAt??0)),asks=[...T.openAsks(b)].sort((x,y)=>!!x.old-!!y.old||(y.since??0)-(x.since??0));
    const first=opt.chat??(b.room?'new.'+b.id:opt.reply?null:asks.find(a=>T.chatOf(b,a.chatId))?.chatId)??byTime.find(c=>V.unreadChat(c.id))?.id??byTime[0]?.id;
    now={slug,chatId:null};G.ui.talk=slug;C.free=null;const a=S.byId.get(slug);
    if(a){C.focus=()=>S.place(a);}else if(b.room&&!phone&&window.Showroom.lookAt(b.duAn)){let at=null;C.focus=()=>at=window.Showroom.lookAt(b.duAn)??at;}B.stop();
    fresh=performance.now()+450;                // bấm đúp để mở bot không thành trả lời nhầm
    root.hidden=false;document.body.classList.add('talking');size();turn(first??'new.'+b.id,opt.ask);
  }
  function turn(id,ask,{old=null,look=null}={}){
    if(hunt.value){hunt.value='';got=null;asked++;clearTimeout(later);}
    const b=bot();now.chatId=id;now.old=old;now.look=look;now.goal=!!ask;root.classList.toggle('lobby',lobby());const mine=id?here(b):[],aimed=ask?mine.find(a=>T.askKey(b,a)===T.askKey(b,ask)):mine.length===1&&!mine[0].old?mine[0]:null;
    now.aim=aimed&&!(T.live&&aimed.item==null)?T.askKey(b,aimed):null;tuck();headKey='';
    text.value=T.draft(draftKey());tray.update();if(isNew())V.unwatch();else if(id)V.watch(b,id);render();grow();if(ask&&aimed&&!phone)page.find(aimed,b);ready();
  }
  /** Mở chat mẹ, chat đã đóng hoặc việc con theo mã. */
  function go(id){const b=bot(),shut=!T.chatOf(b,id)&&b.closed.find(c=>c.id===id);turn(id,null,{old:shut?{id,title:shut.title}:null});}
  function close(){if(!now)return;now=null;V.unwatch();root.hidden=true;list.hidden=true;document.body.classList.remove('talking');G.ui.talk=null;C.focus=null;size();document.activeElement?.blur?.();}

  /* ---- vẽ ---- */
  function render(){
    const b=bot();if(!b){close();return;}
    const k=kin();if(k&&k.id!==now.chatId){turn(k.id);return;}       // vừa biết phiên của worker: chuyển sang mã phiên
    if(now.chatId&&!k){const shut=b.closed.find(x=>x.id===now.chatId);if(chat())now.old=null;else if(shut)now.old={id:shut.id,title:shut.title};}   // vừa cất hoặc vừa mở lại, ở máy này hay máy kia
    if(now.chatId&&!isNew()&&!now.old&&!k&&now.born!==now.chatId&&!chat()&&T.link.connected&&b.chats.length&&!V.chat(now.chatId)){turn(b.room?'new.'+b.id:b.chats[0].id);return;}
    const asks=now.chatId?here(b):[],aimed=asks.find(a=>T.askKey(b,a)===now.aim)??null,c=chat(),working=!!now.chatId&&!isNew()&&T.link.connected&&atWork(b);
    const next=phone&&!asks.some(a=>!a.old)?T.waiting().find(x=>x!==b&&T.freshAsks(x).length):null;
    const away=T.openAsks(b).filter(a=>a.chatId!==now.chatId&&T.chatOf(b,a.chatId)),news=b.chats.filter(x=>x.id!==now.chatId&&V.unreadChat(x.id)),run=T.running(b);
    const mom=k&&tree.mother(b,k),mine=T.kidsOf(b,now.chatId).filter(x=>x.state==='run').length;
    const key=JSON.stringify([b.room&&[room.about(b),!!room.sending],k?.bot,now.old?.id,now.old&&desk.busy.has(now.old.id),b.slug,k&&[k.title,k.task,k.open,k.state,mom],mine,now.chatId,H.stateOf(b),T.ago(b.since),run,c?.title,away.length,news.length,aimed&&now.aim,working,T.link.connected,asks.length,next?.id]);
    if(key!==headKey){
      headKey=key;plus.classList.toggle('on',isNew());const place=M.rooms.find(r=>r.id===M.deskBy[b.slug]?.room);
      face.replaceChildren(b.room?room.face(b):H.pic(b));name.replaceChildren(el('b',null,b.name+(window.Receiving?.raised(b.id)?' ✦':'')),el('span',null,...b.room?[room.about(b)]:[(working&&!k&&['rest','wait','unknown'].includes(b.state)?'Đang làm':H.label(b))+(b.since&&b.state!=='rest'?' '+T.ago(b.since):''),run?', ':null,run?el('button','many',run+' việc đang chạy'):null,place?' · '+place.name:null].filter(Boolean)));
      kinBar.hidden=!k;if(k&&b.room){const x=T.bots.find(x=>x.fullName===k.bot);kinBar.replaceChildren(...[el('span',null,'Bot giao việc: ',el('b',null,x?.name??k.bot)),x?btn('',()=>open(x.slug,{chat:k.id}),'Mở sổ của bot'):null].filter(Boolean));}else if(k)kinBar.replaceChildren(...[el('span',null,'Việc con của: ',el('b',null,mom??'chưa rõ chat mẹ')),mom?btn('',()=>go(k.parent),'◂ Về chat mẹ'):null].filter(Boolean));
      mark.replaceChildren(...[k?tree.brand(k.agent):null,el('span',null,k?k.title:now.old?(b.room?'Đã đóng: ':'Đã cất: ')+now.old.title:c?.title??'Chat mới'),mine?el('b','go',mine+' đang chạy'):null,news.length?el('b','new',news.reduce((n,x)=>n+V.unreadChat(x.id),0)+' mới'):null,away.length?el('b','wait',away.length+' câu chờ'):null,el('i',null,'Đổi chat ▾')].filter(Boolean));mark.title=k?k.title+(k.task?'\n'+k.task:''):c?.title??'';
      aim.replaceChildren(...(k?!k.open&&mom?[el('span',null,'Việc con đã đóng, chỉ đọc được.'),btn('next',()=>go(k.parent),'Nhắn chat mẹ ▸')]:[]:now.old&&b.room?[el('span',null,'Chat này đã đóng trong Orca, chỉ đọc.')]:now.old&&T.live?[el('span',null,'Đã cất, chỉ đọc.'),btn('next',()=>desk.back(b,[now.old.id]),desk.busy.has(now.old.id)?'Đang mở…':'Mở lại chat')]:aimed?[el('span',null,'Trả lời câu: ',el('b',null,aimed.question||aimed.title)),btn('',()=>{now.aim=null;render();ready();},'Nhắn thường')]:away.length?[btn('',()=>{const a=[...away].sort((x,y)=>!!x.old-!!y.old||(y.since??0)-(x.since??0))[0];turn(a.chatId,a);},'Còn '+away.length+' câu chờ ở chat khác ▸')]:next?[btn('next',()=>{const a=T.freshAsks(next)[0];open(next.slug,{chat:a.chatId,ask:a});},'Tiếp: '+next.name+' đang chờ sếp ▸')]:[]));
      aim.hidden=!aim.childNodes.length;
    }
    now.locked=T.live&&asks.some(a=>a.item==null);
    page.update({b,chatId:now.chatId,c:isNew()?{entries:[],fresh:b.name,room:!!b.room}:now.chatId?V.chat(now.chatId):{entries:[]},asks,aim:aimed,out:now.chatId?V.outbox(now.chatId):[],held:now.chatId?T.held(now.chatId):[],acting,working,goal:now.goal,who:k?'Worker':b.room?'Trợ lý':null});if(!now.chatId||V.chat(now.chatId))now.goal=false;
    if(now.look&&V.chat(now.chatId)?.entries.length){const q=now.look;now.look=null;page.look(q);}
    room.show(lobby()?b:null);if(!list.hidden)fill();foot(working);
  }
  const atWork=b=>!(b.room&&now.old)&&V.working(b,now.chatId);           // chat dự án đã đóng trong Orca thì không còn ai làm
  function foot(working=atWork(bot())){
    const k=kin(),b=bot();
    const off=!T.link.connected?(T.link.far?'Không nối được với máy ở công ty':'Mất kết nối với Orca')+'. Chữ sếp đang viết vẫn còn nguyên.':now.locked?'Chat này đang chờ sếp cho phép trong Orca, nên chưa nhắn từ đây được.':k&&!k.open?'Việc con đã đóng nên chỉ xem lại.':now.old?b.room?'Muốn nhắn tiếp thì mở lại chat trong Orca, hoặc hỏi mới.':'Chat này đã cất nên chỉ xem lại. Bấm Mở lại chat để nhắn tiếp.':!now.chatId?'Bot này chưa có chat để nhắn.':'';
    msg.textContent=off||(k?'Đang nhắn worker, không phải bot chính. ':'')+(working&&!(k&&phone)?(k?'Worker':b.room?'Trợ lý':'Bot')+' đang làm: Gửi thì giữ đến lượt, Nói ngay thì chen vào. ':'')+(phone||working?'':'Enter gửi, Shift+Enter xuống dòng, Alt+1…9 đổi bot');msg.className=off?'err':'hint';
    if((k?!k.open&&k.parent:now.old&&T.live)&&T.link.connected)msg.textContent='';           // dòng phía trên ô viết đã nói
    text.placeholder=now.aim?'Viết câu trả lời…':lobby()?room.kindOf(b)==='lam'?'Muốn đổi gì ở '+b.name+'?':'Muốn hỏi gì về '+b.name+'?':isNew()?'Việc mới cho '+bot().name+'…':k?k.open?'Nhắn worker…':'Đã đóng':now.old&&b.room?'Đã đóng trong Orca, chỉ đọc':'Nhắn '+bot().name+'…';seal.disabled=urge.disabled=!!off||!text.value.trim()&&!A.list(now.chatId).length;urge.hidden=!working||!!off;tray.clip.disabled=!!off;
    const wait=lobby()&&room.sending===b.id;text.readOnly=wait;seal.textContent=wait?'Đang gửi':'Gửi';if(wait)seal.disabled=tray.clip.disabled=true;
  }
  function shelf(){if(split()||lobby()){hunt.focus();return;}list.hidden=!list.hidden;pickKey='';if(list.hidden){ready();return;}hunt.value='';got=null;fill();if(!phone)hunt.focus();}
  /* Tìm: tên chat lọc ngay, nội dung (kể cả chat đã đóng) hỏi cầu nối sau khi sếp ngừng gõ */
  let got=null,later=0,asked=0;
  async function seek(){
    clearTimeout(later);const q=hunt.value.trim(),b=bot(),mine=++asked;if(q.length<2){got=null;fill();return;}
    got={q,busy:true};fill();const r=await window.OrcaLink.find(b.id,q);if(mine!==asked||!now||bot()!==T.byId.get(b.id)||list.hidden)return;got={q,...r};fill();
  }
  hunt.oninput=()=>{clearTimeout(later);asked++;got=null;pickKey='';fill();later=setTimeout(seek,450);};
  hunt.onkeydown=e=>{if(e.altKey)return;e.stopPropagation();if(e.isComposing)return;if(e.key==='Enter')seek();else if(e.key==='Escape'){e.preventDefault();if(hunt.value){hunt.value='';hunt.oninput();}else if(split()||lobby())close();else{list.hidden=true;ready();}}};
  function results(){
    const q=hunt.value.trim(),b=bot(),names=b.chats.filter(c=>T.norm(c.title).includes(T.norm(q))),kids=tree.find(b,q);
    if(!got||got.busy)return [...kids,...names.map(c=>btn('',()=>turn(c.id),el('span',null,c.title),el('small',null,T.ago(c.lastActivityAt)))),...b.closed.filter(c=>T.norm(c.title).includes(T.norm(q))).map(c=>btn('',()=>go(c.id),el('span',null,c.title),el('b','run',b.room?'đã đóng':'đã cất'),el('small',null,T.ago(c.lastActivityAt)))),el('p','hint',q.length<2?'Gõ ít nhất 2 chữ để tìm trong nội dung.':'Đang tìm trong các chat…')];
    if(!got.ok)return [...kids,el('p','fault',got.error)];
    const note=el('p','hint',(got.results.length||kids.length?'':'Không thấy "'+q+'". ')+'Đã tìm '+got.looked+(got.looked<got.of?'/'+got.of:'')+' chat, mỗi chat 100 mục gần nhất.');
    return [...kids,...got.results.map(r=>{const c=T.chatOf(b,r.chatId),title=c?.title??(r.home?'Chat chính cũ':r.title||'Chưa đặt tên');return btn('hit',()=>turn(r.chatId,null,{old:r.closed&&!c?{id:r.chatId,title}:null,look:r.n?q:null}),el('span',null,title),r.closed&&!c?el('b','run',b.room?'đã đóng':'đã cất'):null,el('small',null,T.ago(r.at)),...r.hits.map(h=>el('em',null,h.k==='me'?'Sếp: ':'',h.pre,el('mark',null,h.hit),h.post)));}),note];
  }
  /* đang nhấn xuống thì khoan thay danh sách: thay đúng lúc đó là mất cú bấm */
  let press=false;const lift=()=>{if(press)setTimeout(()=>{press=false;if(now&&!list.hidden)fill();},80);};
  rows2.addEventListener('pointerdown',()=>{press=true;});rows2.addEventListener('click',()=>{press=false;},true);for(const k of ['pointerup','pointercancel','blur'])addEventListener(k,lift);
  function fill(){                               // cây chat và việc con; đang gõ ô tìm thì là kết quả tìm
    const b=bot();if(!b||press)return;desk.check(b);const q=hunt.value.trim(),k=q?'tim|'+q+'|'+(got?got.busy?'…':got.q:'')+'|'+b.slug:tree.key(b,now.chatId);if(k===pickKey)return;pickKey=k;
    const at=rows2.contains(document.activeElement)?document.activeElement.dataset.id:null,top=list.scrollTop;desk.place(rows2,q?results():tree.draw(b,now.chatId));list.scrollTop=top;
    if(at)[...rows2.querySelectorAll('[data-id]')].find(n=>n.dataset.id===at)?.focus({preventScroll:true});
  }

  /* ---- viết và gửi ---- */
  function grow(){text.style.height='0';text.style.height=Math.min(innerHeight*.3,text.scrollHeight)+'px';}
  function typed(){T.setDraft(draftKey(),text.value);if(lobby())room.typed(bot());grow();foot();}
  text.oninput=typed;
  text.onkeydown=e=>{
    if(e.altKey||e.key==='Alt')return;            // Alt+số do game.js đổi bot
    if(e.isComposing||e.keyCode===229){e.stopPropagation();return;}
    if(e.key==='Enter'&&!e.shiftKey&&!phone){e.preventDefault();if(!e.repeat)send(e.ctrlKey||e.metaKey);}
    else if(e.key==='Escape'){e.preventDefault();if(!list.hidden&&!split()&&!lobby())list.hidden=true;else close();}
    else if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();page.scroll(e.key==='PageUp'?-1:1);}
    e.stopPropagation();
  };
  text.onkeyup=e=>{if(e.key!=='Alt')e.stopPropagation();};
  function send(urgent=false){
    const b=bot(),body=text.value;if(lobby()){room.send(b);return;}if(!body.trim()&&!A.list(now.chatId).length||!now.chatId||now.locked||!T.link.connected)return;
    const ask=here(b).find(a=>T.askKey(b,a)===now.aim)??null;
    const files=A.take(now.chatId),rush=urgent===true&&V.working(b,now.chatId);text.value='';T.setDraft(draftKey(),'');now.aim=null;grow();deliver(b,now.chatId,body,ask,files,rush);ready();
  }
  /** Tủ sách nghề giao việc: tin đầu tiên của chat mới đang mở, đi đúng đường của nút Gửi. */
  function give(slug,body){if(now?.slug===slug&&isNew())deliver(bot(),now.chatId,body,null);}
  function answer(a,label){if(performance.now()<fresh||!T.link.connected)return;const b=bot();if(T.busy(b,a)||V.outbox(now.chatId).some(m=>m.ask&&T.askKey(b,m.ask)===T.askKey(b,a)))return;now.aim=null;deliver(b,now.chatId,label,a);ready();}
  async function deliver(b,chatId,body,ask,files=[],now2=false){
    const p=V.post({bot:b,chatId,text:body,ask,files,now:now2});render();page.bottom();const r=await p;
    if(r.ok&&/^new\./.test(chatId)){
      if(r.chatId){if(now?.chatId===chatId){now.born=r.chatId;turn(r.chatId);}}else H.whisper(T.live?'Đã giao cho '+b.name+', nhưng Orca không mở dạng chat nên phải xem trong Orca.':'Diễn mẫu, chưa gửi thật.',8000);
    }
    if(r.held)return;if(r.ok)fly(b.slug);else if(now?.chatId!==chatId)H.whisper('Chưa gửi được cho '+b.name+': '+r.error,7000);
  }
  /* ---- tin cầu nối đang giữ ---- */
  const acting=new Map(),link=window.OrcaLink,nap=ms=>new Promise(r=>setTimeout(r,ms));
  async function hold(x,what){
    if(acting.has(x.id))return;acting.set(x.id,what==='bo'?'Đang bỏ…':'Đang gửi…');render();ready();
    const r=await link.queue({do:what,id:x.id});acting.delete(x.id);if(now)render();
    if(!r.ok)H.whisper(r.error,7000);else if(what==='gui')fly(T.byId.get(x.botId)?.slug);
  }
  async function pushAll(){
    if(acting.has('het'))return;const b=bot(),chatId=now.chatId;acting.set('het','');render();ready();
    const r=await link.queue({do:'het',botId:b.id,chatId});acting.delete('het');if(now)render();if(r.ok)fly(b.slug);else H.whisper(r.error,7000);
  }
  /** Lấy tin về ô viết. Rớt mạng giữa chừng thì hỏi lại cùng một mã, nên chữ không mất và tin không bị lấy hai lần. */
  async function pull(x){
    if(acting.has(x.id))return;acting.set(x.id,'Đang lấy lại…');render();const by=crypto.randomUUID?.()??Date.now()+'-'+Math.random();let r,lost=false;
    for(let i=0;i<60;i++){r=await link.queue({do:'sua',id:x.id,by});if(!r.unsure)break;lost=true;await nap(2000);}
    acting.delete(x.id);const m=r.message??(lost&&!link.hang.giu.some(y=>y.id===x.id)?x:null);
    if(!m){if(now)render();H.whisper(r.error,7000);return;}
    const mine=now?.chatId===m.chatId,k='chat|'+m.chatId,old=mine?text.value:T.draft(k),val=old.trim()?[m.text,old].filter(Boolean).join('\n'):m.text;
    T.setDraft(k,val);if(m.files.length)A.restore(m.chatId,m.files.map(f=>A.unpack({...f,sid:f.id})));if(!mine)return;
    text.value=val;const a=m.item!=null&&bot().asks.find(a=>a.item===m.item);if(a)now.aim=T.askKey(bot(),a);render();grow();foot();text.focus();
  }
  function fly(slug){const a=S.byId.get(slug);if(a)F.mail({x:B.x,y:B.y-36},()=>{const p=S.coordinates(a);return {x:p.x,y:p.y-40};});}
  async function openOrca(){
    if(bot().room){const c=chat()??now.old??kin();H.whisper('Trong Orca: mục Workspaces, '+bot().name+(c?', chat "'+c.title+'"':'')+'.',7000);return;}
    const b=bot(),k=kin(),c=k?T.chatOf(b,k.parent)??b.closed.find(x=>x.id===k.parent):chat()??now.old;if(k&&!c){H.whisper('Chưa rõ chat mẹ của việc này. Tìm tên việc trong Orca.');return;}if(!c){H.whisper('Chat này chưa mở. Gửi tin đầu tiên trước.');return;}if(remote){H.whisper('Chỗ này phải mở trong Orca trên máy tính ở công ty.');return;}if(!T.live){H.whisper('Bản thật sẽ mở trong Orca: '+b.name+' › '+c.title);return;}
    H.whisper('Đang mở '+b.name+' › '+c.title+'…');const r=await window.OrcaLink.open(b.id,c.id);H.whisper(r.ok?k?'Đã mở chat mẹ trong Orca. Bấm tên việc con ở danh sách bên trái của Orca.':'Đã mở trong Orca: '+b.name+' › '+c.title:'Chưa mở được chat: '+r.error,6000);
  }
  // bấm vào giấy thì con trỏ về ô viết, trừ khi đang bôi chữ để chép
  root.addEventListener('click',e=>{if(!phone&&!e.composedPath().includes(list)&&now&&document.activeElement!==hunt&&!e.target.closest('a,summary,textarea,input,.shot,.doc,.inlink,.copy,.clip,.visual')&&!String(getSelection()))text.focus({preventScroll:true});});
  function key(e){                               // khi con trỏ không ở ô viết
    if(!now||/^[1-9]$/.test(e.key))return false;
    if(e.key==='Escape'){close();return true;}
    if(e.key==='PageUp'||e.key==='PageDown'){page.scroll(e.key==='PageUp'?-1:1);return true;}
    if(e.key.length===1&&!(e.key===' '&&document.activeElement?.closest('button,summary,a'))){ready();return 'type';}
    return e.key!=='Tab';
  }
  return {open,close,key,fly,give,refresh(){if(now)render();},get slug(){return now?.slug??null;},get chatId(){return now?.chatId??null;}};
})();
