'use strict';
/* Danh sách chat dạng cây như Orca: chat mẹ, dưới là các việc con thụt vào. Dùng cho cả danh sách xổ xuống lẫn cột bên trái.
   Trên máy chỉ nhớ mã chat nào đang mở phần "đã xong". Mọi chữ đi qua textContent. Nút Việc con, Cất, Mở lại: kid-desk.js lo phần bấm. */
window.ChatTree = act => {
  const {el,btn}=window.Hud,T=window.Coordination,V=window.Conversation,{phone}=window.Device,desk=act.desk,KEY='van-phong-cay';
  let opened,dots=null,group=null;try{opened=new Set(JSON.parse(localStorage.getItem(KEY))??[]);}catch{opened=new Set();}   // dots: dòng đang mở nút (điện thoại dọc); group: bot đang mở nhóm Đã cất
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify([...opened].slice(-200)));}catch{}};
  const brand=a=>{const kind=/codex/i.test(a??'')?'codex':/claude/i.test(a??'')?'claude':'khac',i=el('i','ic '+kind);i.title={codex:'Codex',claude:'Claude'}[kind]??a??'Worker';return i;};
  const ORDER={ask:0,run:1,wait:2,err:3},WORD={ask:'chờ người',run:'đang làm',wait:'đứng đợi',err:'lỗi',stop:'đã dừng',done:'đã xong'};
  const stamp=k=>k.endedAt??k.startedAt??0,live=k=>['ask','run','wait'].includes(k.state)||k.state==='err'&&Date.now()-stamp(k)<864e5,over=k=>['done','stop','err'].includes(k.state)&&!!k.dispatchId;
  const split=list=>({now:list.filter(live).sort((x,y)=>ORDER[x.state]-ORDER[y.state]||(y.startedAt??0)-(x.startedAt??0)),old:list.filter(k=>!live(k)).sort((x,y)=>stamp(y)-stamp(x))});
  /** Chat chính trước, rồi chat có câu chờ, rồi mới hoạt động; việc không rõ mẹ ở cuối. away: chat đã đóng mà không còn việc chạy, và việc con đã cất. */
  function plan(b){
    const row=(c,shut)=>{const kids=T.kidsOf(b,c.id).filter(k=>!k.cat),s=split(kids),asks=T.openAsks(b).filter(a=>a.chatId===c.id);
      return {c,shut,...s,asks,run:kids.filter(k=>k.state==='run').length,rank:c.home&&!shut?0:asks.some(a=>!a.old)||kids.some(k=>k.state==='ask')?1:2};};
    const every=[...b.chats.map(c=>row(c,false)),...b.closed.map(c=>row(c,true))].sort((x,y)=>x.rank-y.rank||(y.c.lastActivityAt??0)-(x.c.lastActivityAt??0)),gone=r=>r.shut&&!r.now.length;
    const rows=every.filter(r=>!gone(r)),stray=b.kids.filter(k=>!k.parent&&!k.cat);
    if(stray.length)rows.push({c:{id:'viec-khac',title:'Việc khác'+(stray.some(k=>k.finding)?' (đang tìm chat mẹ…)':'')},group:true,...split(stray),asks:[],run:stray.filter(k=>k.state==='run').length});
    return {rows,done:rows.flatMap(r=>r.old).filter(k=>k.state==='done'&&k.dispatchId),chats:every.filter(gone),kids:b.kids.filter(k=>k.cat).sort((x,y)=>y.cat-x.cat||stamp(y)-stamp(x))};
  }
  const ago=k=>['done','stop','err'].includes(k.state)?T.ago(k.endedAt??k.startedAt):k.startedAt?T.ago(k.startedAt).replace('vừa xong','mới giao'):'';
  /* một dòng: nút mở chat, bên cạnh là các nút việc của dòng đó */
  const mini=(id,label,say,cls,run)=>{const wait=desk.busy.get(id),m=btn('mini '+cls,run,wait&&cls!=='add'?wait:label);m.disabled=!!wait;m.dataset.id=cls+'.'+id;m.setAttribute('aria-label',say);return m;};
  const line=(row,cls,...acts)=>el('div','line'+(cls?' '+cls:''),row,acts.length?el('span','do',...acts):null);
  function kidRow(k,at,where=null){
    const n=btn('row kid'+(k.id===at?' on':'')+' is-'+k.state,()=>act.go(k.id),brand(k.agent),el('span',null,k.title,where?el('em',null,where):k.task&&live(k)?el('em',null,k.task):null),
      k.state==='ask'?el('b','wait','chờ người'):k.state==='err'?el('b','wait','lỗi'):k.state==='stop'?el('small',null,'đã dừng'):null,el('small',null,ago(k)),['ask','err'].includes(k.state)?null:el('i','st '+k.state));
    n.dataset.id=k.id;n.title=k.title+(k.task?'\n'+k.task:'')+'\n'+(brand(k.agent).title)+', '+WORD[k.state];n.setAttribute('aria-label',n.title.replaceAll('\n',', ')+', '+ago(k));return n;
  }
  const kid=(b,k,at)=>line(kidRow(k,at),(k.id===at?'at ':'')+'solo',...(over(k)&&T.live?[mini(k.id,'Cất','Cất việc '+k.title,'put',()=>desk.put(b,k.id,k.title))]:[]));
  const ASKING={dang:['Đang nhờ bot cử người'],doi:['Đang nhờ bot cử người','Đợi bot xong lượt đang làm'],loi:['Chưa nhờ được, bấm để xem'],luon:['Bot làm luôn trong chat mẹ','Bấm để xem trả lời'],khong:['Bot chưa cử ai, bấm để xem']};
  /** Dòng tạm trong lúc nhờ bot cử người. */
  function asking(b,p){
    const [words,more]=ASKING[p.state]??ASKING.dang,wait=['dang','doi'].includes(p.state),sub=[p.viec,more].filter(Boolean).join(' · ');
    const n=btn('row kid asking',()=>desk.seen(b,p),el('i','ic khac'),el('span',null,words,sub?el('em',null,sub):null),wait?el('i','st run'):null);n.dataset.id='nho.'+p.id;n.title=words+(sub?'\n'+sub:'');return line(n,'');
  }
  function chat(b,r,at,away=false){
    const {c}=r,news=V.unreadChat(c.id),fresh=r.asks.filter(a=>!a.old).length,box=el('div','tree'),on=c.id===at;
    const tags=[news?el('b','new',news+' mới'):null,fresh?el('b','wait',fresh+' câu chờ'):r.asks.length?el('b','run','việc cũ'):null,r.shut&&!away?el('b','run','đã cất'):null,r.run?el('b','go',r.run+' đang chạy'):c.running?el('b','go','đang làm'):null];
    const inside=[el('i','ic '+(r.group?'khac':c.home?'home':'chat')),el('span',null,c.title),...tags,r.group?null:el('small',null,T.ago(c.lastActivityAt))];
    const head=r.group?el('div','row chat group',...inside.filter(Boolean)):btn('row chat'+(on?' on':''),()=>act.go(c.id),...inside);
    head.title=c.title;head.dataset.id=c.id;
    const acts=!T.live||r.group?[]:r.shut?[mini(c.id,'Mở lại','Mở lại chat '+c.title,'back',()=>desk.back(b,[c.id]))]
      :[mini(c.id,'+ Việc con','Tạo việc con trong '+c.title,'add',()=>{dots=null;desk.open(b,c);}),...(c.cat?[mini(c.id,'Cất','Cất chat '+c.title,'put',()=>desk.put(b,c.id,c.title))]:[])];
    const solo=acts.length<2&&(c.home||r.shut),top=line(head,[on?'at':'',solo?'solo':'',dots===c.id||on?'show':'',away?'gone':''].filter(Boolean).join(' '),...acts);
    if(phone&&acts.length&&!solo&&!on){const more=btn('dots',()=>{dots=dots===c.id?null:c.id;act.redraw();},'⋯');more.dataset.id='nut.'+c.id;more.setAttribute('aria-label','Việc với '+c.title);more.setAttribute('aria-expanded',dots===c.id);head.after(more);}
    box.append(top,...(desk.isOpen(c.id)?[el('i','slot')]:[]),...(b.nho??[]).filter(p=>p.chatId===c.id).map(p=>asking(b,p)),...r.now.map(k=>kid(b,k,at)));
    if(r.old.length){
      const wide=opened.has(c.id),bad=r.old.filter(k=>k.state!=='done').length,more=btn('row kid more',()=>{wide?opened.delete(c.id):opened.add(c.id);keep();act.redraw();},el('i','ic '+(wide?'down':'right')),el('span',null,r.old.length-bad?(r.old.length-bad)+' việc đã xong'+(bad?', '+bad+' lỗi hoặc dừng':''):bad+' việc lỗi hoặc dừng'));
      more.setAttribute('aria-expanded',wide);more.dataset.id='xong.'+c.id;box.append(line(more,''),...(wide?r.old:r.old.filter(k=>k.id===at)).map(k=>kid(b,k,at)));   // đang đọc việc nào thì việc đó vẫn hiện
    }
    return box;
  }
  function draw(b,at){
    if(b.room)return act.room.draw(b,at);
    const p=plan(b),n=p.chats.length+p.kids.length,out=p.rows.map(r=>chat(b,r,at));
    if(p.done.length>1&&T.live)out.unshift(el('div','tidy',el('span',null,'Có ',el('b',null,p.done.length+' việc con'),' đã xong'),mini(p.done[0].id,'Cất hết','Cất hết '+p.done.length+' việc con đã xong','put all',()=>desk.putAll(b,p.done.map(k=>k.id)))));
    if(!n)return out;
    const on=group===b.id,head=btn('row chat put-head',()=>{group=on?null:b.id;act.redraw();},el('i','ic '+(on?'down':'right')),el('span',null,'Đã cất ('+n+')'),el('small',null,on?'':'bấm để mở lại'));head.setAttribute('aria-expanded',on);head.dataset.id='da-cat';
    out.push(el('div','tree away',line(head,''),...(on?p.kids.map(k=>line(kidRow(k,at,'việc con của: '+(mother(b,k)??'chưa rõ chat mẹ')),'gone solo',mini(k.id,'Mở lại','Mở lại việc '+k.title,'back',()=>desk.back(b,[k.id])))):[])),...(on?p.chats.map(r=>chat(b,r,at,true)):[]));
    return out;
  }
  const key=(b,at)=>b.room?act.room.key(b,at):JSON.stringify([b.slug,at,[...opened],dots,group,desk.key(),b.nho,b.kids.map(k=>[k.id,k.title,k.task,k.state,k.parent,!!k.finding,k.cat,ago(k)]),b.closed.map(c=>c.id),b.chats.map(c=>[c.id,c.title,c.running,c.cat,V.unreadChat(c.id),T.ago(c.lastActivityAt)]),T.openAsks(b).map(a=>[a.chatId,a.old])]);
  const mother=(b,k)=>k.parent?(T.chatOf(b,k.parent)??b.closed.find(c=>c.id===k.parent))?.title??null:null;
  const find=(b,q)=>{if(b.room)return act.room.find(b,q);const n=T.norm(q);return b.kids.filter(k=>T.norm(k.title+' '+(k.task??'')).includes(n)).sort((x,y)=>live(y)-live(x)||!!x.cat-!!y.cat||stamp(y)-stamp(x)).slice(0,20).map(k=>kidRow(k,null,(k.cat?'đã cất · ':'')+'việc con của: '+(mother(b,k)??'chưa rõ chat mẹ')));};
  return {draw,key,find,mother,brand};
};
