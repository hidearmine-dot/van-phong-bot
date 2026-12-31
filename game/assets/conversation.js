'use strict';
/* Trò chuyện hai chiều: đọc chat đang mở theo nhịp, giữ tin vừa gửi tới khi thấy nó trong chat, đếm trả lời chưa đọc.
   Nội dung chat chỉ nằm trong bộ nhớ trang. Trên máy chỉ lưu: giờ xem cuối, và chữ của sếp CHƯA gửi được. */
window.Conversation = (() => {
  const T=window.Coordination,A=window.Attachments,link=window.OrcaLink,chats=new Map(),outbox=new Map(),chain=new Map(),listeners=new Set();
  const key=k=>'van-phong-'+k,load=k=>{try{return link.live?JSON.parse(localStorage.getItem(key(k))):null;}catch{return null;}},save=(k,v)=>{if(link.live)try{localStorage.setItem(key(k),JSON.stringify(v));}catch{}};
  const same=s=>String(s??'').replace(/\s+/g,' ').trim(),emit=()=>listeners.forEach(f=>f());
  let view=null,timer=0,turn=0,serial=0,stats={reads:0,ms:0};

  /* ---- chưa đọc: chỉ nhớ giờ, lần đầu mở trang thì mọi tin cũ coi như đã xem ---- */
  let seen=load('seen');if(!seen?.at)seen=null;
  const looking=id=>view?.chatId===id&&!document.hidden;
  function count(){
    if(!link.status.connected||!T.bots.length)return;
    let dirty=false;const first=!seen;if(first){seen={base:link.latest?.at??Date.now(),at:{},n:{}};dirty=true;}
    const note=(c,base)=>{
      const at=c.repliedAt??0,was=seen.at[c.id]??(first&&at?at:Math.min(at||base,base));
      if(at>was){seen.n[c.id]=looking(c.id)?0:(seen.n[c.id]??0)+1;dirty=true;}
      if(seen.at[c.id]!==Math.max(at,was)){seen.at[c.id]=Math.max(at,was);dirty=true;}
    };
    for(const b of T.bots)for(const c of b.chats)note(c,seen.base);
    if(T.rooms.length){                       // chat của dự án: lần đầu thấy thì tin cũ coi như đã xem
      if(!seen.rooms){seen.rooms=link.latest?.at??Date.now();dirty=true;}
      for(const b of T.rooms)for(const c of b.chats)if(!c.by)note(c,seen.rooms);
    }
    if(dirty)save('seen',seen);
  }
  function read(id,at=0){if(!seen)return;const n=seen.n[id];if(!n&&at<=(seen.at[id]??0))return;delete seen.n[id];seen.at[id]=Math.max(at,seen.at[id]??0);save('seen',seen);}
  const unreadChat=id=>seen?.n[id]??0,unread=b=>b.chats.reduce((n,c)=>n+unreadChat(c.id),0),total=()=>T.bots.reduce((n,b)=>n+unread(b),0);

  /* ---- đọc chat đang mở ---- */
  const chat=id=>chats.get(id);
  const waiting=id=>(outbox.get(id)??[]).filter(m=>['queued','received','running'].includes(m.state));
  const working=(b,id)=>chats.get(id)?.state==='working'||!!T.chatOf(b,id)?.running||T.kidOf(b,id)?.state==='run'||waiting(id).some(m=>m.state==='running');
  function watch(b,id){if(view?.chatId===id&&view.botId===b.id)return;view={botId:b.id,chatId:id};read(id);pull();}
  function unwatch(){view=null;clearTimeout(timer);turn++;}
  async function pull(){
    clearTimeout(timer);const v=view,mine=++turn;if(!v||document.hidden)return;
    const old=chats.get(v.chatId),t=performance.now(),r=await link.chat(v.botId,v.chatId,old?.rev),took=performance.now()-t;stats.reads++;stats.ms+=took;
    if(r.ok){
      const c=r.same?Object.assign(old,{error:null,state:r.state}):{entries:r.entries,rev:r.rev,state:r.state,more:r.more,log:r.log,turn:r.turn,agent:r.agent,skew:Math.min(old?.skew??1/0,Date.now()-r.at),error:null};
      chats.delete(v.chatId);chats.set(v.chatId,c);if(chats.size>12)chats.delete(chats.keys().next().value);
      settle(v.chatId);if(r.state!=='working'&&looking(v.chatId))read(v.chatId,r.at);
    }else chats.set(v.chatId,{entries:[],...old,error:r.error});
    if(mine===turn)await follow(v.chatId);
    unsent();emit();if(mine!==turn)return;
    const b=T.byId.get(v.botId);timer=setTimeout(pull,!r.ok?4000:Math.min(10000,Math.max(b&&working(b,v.chatId)||waiting(v.chatId).length?window.Device.phone?3000:2000:window.Device.phone?5000:2700,took*6)));  // đọc chậm thì tự giãn ra
  }
  const soon=()=>{if(view){clearTimeout(timer);timer=setTimeout(pull,350);}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);return;}if(view){read(view.chatId);pull();emit();}});

  /* ---- tin vừa gửi ---- */
  const match=(e,m)=>e.k==='me'&&(m.files?.length?m.files.every(a=>e.media?.some(x=>x.id===a.sid)):!e.media&&same(e.text)===same(m.text));   // có tệp thì so mã tệp, không so chữ
  const copies=(id,m)=>(chats.get(id)?.entries??[]).filter(e=>match(e,m)).length;
  function settle(id){                       // tin đã hiện trong chat thật thì bỏ bản tạm
    const list=outbox.get(id);if(!list)return;
    const left=list.filter(m=>{
      if(m.state==='sending'||m.state==='error')return true;
      if(m.from){const all=chats.get(id).entries,last=all.findLast(e=>e.k==='me');return !(m.done||all.some(e=>match(e,m)&&(e.at?e.at>=m.from-5000:e===last)));}
      const n=copies(id,m);if(m.had==null){const last=chats.get(id).entries.findLast(e=>e.k==='me');return !(m.done||m.old&&n||last&&match(last,m));}
      if(n>m.had||m.done)return false;m.had=Math.min(m.had,n);return true;
    });
    left.length?outbox.set(id,left):outbox.delete(id);
  }
  async function follow(id){
    await Promise.all(waiting(id).filter(m=>m.track).map(async m=>{
      const r=await link.track(m.track);if(r.gone)Object.assign(m,{track:null,state:'received',done:true});if(!r.ok)return;m.blocked=!!r.blocked;
      if(r.stage==='queued')m.state='queued';else if(r.stage==='submitted')m.state='received';else if(r.stage==='running')m.state='running';
      else if(r.stage==='refused')Object.assign(m,{state:'error',error:'Bot không nhận tin này',track:null});
      else{m.track=null;m.state='received';m.done=r.stage==='done';}
    }));
  }
  // giữ qua lần mở lại trang: tin chưa gửi được, và tin còn xếp hàng (bot chưa đọc)
  let kept='';const unsent=()=>{const l=[...outbox.values()].flat().filter(m=>['sending','error'].includes(m.state)||m.state==='queued'&&m.track).map(({botId,chatId,text,ask,files,now,state,track})=>({botId,chatId,text,ask,now,...(files.length?{files:files.map(A.pack)}:{}),...(state==='queued'?{track}:{})})),s=JSON.stringify(l);if(s!==kept){kept=s;save('unsent',l);}};
  function add(m){const list=outbox.get(m.chatId)??[];list.push(m);outbox.set(m.chatId,list);return m;}
  for(const m of load('unsent')??[])add({...m,files:(m.files??[]).map(A.unpack),id:++serial,had:null,...(m.track?{state:'queued',old:true}:{state:'error'}),error:m.track?'':'Trang đóng khi tin chưa gửi xong. Bấm gửi lại, bot sẽ không nhận hai lần.'});
  /* Tin rời hàng giữ (cầu nối tự gửi, hoặc bấm ở máy khác): hiện tiếp như tin vừa gửi tới khi thấy nó trong chat */
  const taken=new Set([...outbox.values()].flat().map(m=>m.track).filter(Boolean));
  function released(){
    for(const g of link.hang.gui){
      const k=g.track??g.id;if(taken.has(k))continue;const list=outbox.get(g.chatId)??[];if(list.some(m=>m.state==='sending'&&same(m.text)===same(g.text)))continue;taken.add(k);if(list.some(m=>m.track===k))continue;
      add({id:++serial,quiet:false,botId:g.botId,chatId:g.chatId,text:g.text,files:g.files.map(f=>A.unpack({...f,sid:f.id})),now:g.now,ask:null,had:null,from:g.at,at:g.at,track:g.track,state:g.queued?'queued':'received',error:''});if(chats.has(g.chatId))settle(g.chatId);
    }
  }
  const born=id=>/^new\./.test(id);           // 'new.<bot>': chat chưa mở, tin đầu tiên sẽ mở
  function post({bot,chatId,text,ask=null,quiet=false,files=[],now=false,req=null}){
    const m=add({id:++serial,quiet,botId:bot.id,chatId,text:text.trim(),files,now,req,ask:ask&&{item:ask.item,version:ask.version,question:ask.question,title:ask.title},had:chats.has(chatId)?copies(chatId,{text,files:files.some(a=>!a.sid)?[]:files})*!files.length:null,at:Date.now()});return run(m);
  }
  function run(m){
    m.state='sending';m.error='';unsent();emit();
    const go=async()=>{                      // cùng một chat thì gửi lần lượt, đúng thứ tự sếp gõ
      const up=m.files.length?await A.ready(m.files):{ok:true,ids:[]};unsent();
      const bot=T.byId.get(m.botId),r=!up.ok?up:bot?await T.deliver({bot,chatId:born(m.chatId)?'new':m.chatId,text:m.text,ask:m.ask,files:up.ids,now:m.now,req:m.req}):{ok:false,error:'Không thấy bot này'};
      if(r.track)taken.add(r.track);
      if(r.held&&!r.twin){drop(m,true);return r;}             // cầu nối đang giữ: hiện ở hàng giữ, không phải tin đã gửi
      if(r.ok)Object.assign(m,{state:r.twin?'twin':r.queued?'queued':'received',track:r.track??null});else Object.assign(m,{state:'error',error:r.error||'Chưa gửi được'});
      if(r.ok&&born(m.chatId)){outbox.set(m.chatId,(outbox.get(m.chatId)??[]).filter(x=>x!==m));if(r.chatId)add(Object.assign(m,{chatId:r.chatId,had:null}));}
      if(!r.ok&&m.quiet)drop(m);unsent();emit();soon();return r;
    };
    const p=(chain.get(m.chatId)??Promise.resolve()).then(go);chain.set(m.chatId,p.catch(()=>{}));return p;
  }
  function drop(m,keepFiles=false){if(!keepFiles)m.files.forEach(A.discard);const l=(outbox.get(m.chatId)??[]).filter(x=>x!==m);l.length?outbox.set(m.chatId,l):outbox.delete(m.chatId);unsent();emit();}
  A.onChange(()=>{if([...outbox.values()].flat().some(m=>m.state==='sending'&&m.files.length))emit();});
  T.onChange(()=>{count();released();if(view&&link.status.connected){const b=T.byId.get(view.botId),c=chats.get(view.chatId);if(b&&c&&!T.kidOf(b,view.chatId)&&!!T.chatOf(b,view.chatId)?.running!==(c.state==='working'))soon();}});
  return {chat,watch,unwatch,working,post,retry:run,drop,outbox:id=>outbox.get(id)??[],unread,unreadChat,total,onChange(f){listeners.add(f);},stats,get view(){return view;}};
})();
