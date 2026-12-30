'use strict';
/* Danh sách chat dạng cây như Orca: chat mẹ, dưới là các việc con thụt vào. Dùng cho cả danh sách xổ xuống lẫn cột bên trái.
   Trên máy chỉ nhớ mã chat nào đang mở phần "đã xong". Mọi chữ đi qua textContent. */
window.ChatTree = act => {
  const {el,btn}=window.Hud,T=window.Coordination,V=window.Conversation,KEY='van-phong-cay';
  let opened;try{opened=new Set(JSON.parse(localStorage.getItem(KEY))??[]);}catch{opened=new Set();}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify([...opened].slice(-200)));}catch{}};
  const brand=a=>{const kind=/codex/i.test(a??'')?'codex':/claude/i.test(a??'')?'claude':'khac',i=el('i','ic '+kind);i.title={codex:'Codex',claude:'Claude'}[kind]??a??'Worker';return i;};
  const ORDER={ask:0,run:1,wait:2,err:3},WORD={ask:'chờ người',run:'đang làm',wait:'đứng đợi',err:'lỗi',stop:'đã dừng',done:'đã xong'};
  const stamp=k=>k.endedAt??k.startedAt??0,live=k=>['ask','run','wait'].includes(k.state)||k.state==='err'&&Date.now()-stamp(k)<864e5;
  const split=list=>({now:list.filter(live).sort((x,y)=>ORDER[x.state]-ORDER[y.state]||(y.startedAt??0)-(x.startedAt??0)),old:list.filter(k=>!live(k)).sort((x,y)=>stamp(y)-stamp(x))});
  /** Chat chính trước, rồi chat có câu chờ, rồi mới hoạt động; chat đã đóng mà không còn việc chạy thì xuống dưới; việc không rõ mẹ ở cuối. */
  function plan(b){
    const row=(c,shut)=>{const kids=T.kidsOf(b,c.id),s=split(kids),asks=T.openAsks(b).filter(a=>a.chatId===c.id);
      return {c,shut,...s,asks,run:kids.filter(k=>k.state==='run').length,rank:shut?s.now.length?2:3:c.home?0:asks.some(a=>!a.old)||kids.some(k=>k.state==='ask')?1:2};};
    const rows=[...b.chats.map(c=>row(c,false)),...b.closed.map(c=>row(c,true))].sort((x,y)=>x.rank-y.rank||(y.c.lastActivityAt??0)-(x.c.lastActivityAt??0)),stray=b.kids.filter(k=>!k.parent);
    if(stray.length)rows.push({c:{id:'viec-khac',title:'Việc khác'+(stray.some(k=>k.finding)?' (đang tìm chat mẹ…)':'')},group:true,...split(stray),asks:[],run:stray.filter(k=>k.state==='run').length});
    return rows;
  }
  const ago=k=>['done','stop','err'].includes(k.state)?T.ago(k.endedAt??k.startedAt):k.startedAt?T.ago(k.startedAt).replace('vừa xong','mới giao'):'';
  function kid(k,at,where=null){
    const n=btn('row kid'+(k.id===at?' on':'')+' is-'+k.state,()=>act.go(k.id),brand(k.agent),el('span',null,k.title,where?el('em',null,where):k.task&&live(k)?el('em',null,k.task):null),
      k.state==='ask'?el('b','wait','chờ người'):k.state==='err'?el('b','wait','lỗi'):k.state==='stop'?el('small',null,'đã dừng'):null,el('small',null,ago(k)),['ask','err'].includes(k.state)?null:el('i','st '+k.state));
    n.dataset.id=k.id;n.title=k.title+(k.task?'\n'+k.task:'')+'\n'+(brand(k.agent).title)+', '+WORD[k.state];n.setAttribute('aria-label',n.title.replaceAll('\n',', ')+', '+ago(k));return n;
  }
  function draw(b,at){
    const out=[];
    for(const r of plan(b)){
      const {c}=r,news=V.unreadChat(c.id),fresh=r.asks.filter(a=>!a.old).length,box=el('div','tree');
      const tags=[news?el('b','new',news+' mới'):null,fresh?el('b','wait',fresh+' câu chờ'):r.asks.length?el('b','run','việc cũ'):null,r.shut?el('b','run','đã đóng'):null,r.run?el('b','go',r.run+' đang chạy'):c.running?el('b','go','đang làm'):null];
      const inside=[el('i','ic '+(r.group?'khac':c.home?'home':'chat')),el('span',null,c.title),...tags,r.group?null:el('small',null,T.ago(c.lastActivityAt))];
      const head=r.group?el('div','row chat group',...inside.filter(Boolean)):btn('row chat'+(c.id===at?' on':''),()=>act.go(c.id),...inside);
      head.title=c.title;head.dataset.id=c.id;box.append(head,...r.now.map(k=>kid(k,at)));
      if(r.old.length){
        const on=opened.has(c.id),bad=r.old.filter(k=>k.state!=='done').length,more=btn('row kid more',()=>{on?opened.delete(c.id):opened.add(c.id);keep();act.redraw();},el('i','ic '+(on?'down':'right')),el('span',null,r.old.length-bad?(r.old.length-bad)+' việc đã xong'+(bad?', '+bad+' lỗi hoặc dừng':''):bad+' việc lỗi hoặc dừng'));
        more.setAttribute('aria-expanded',on);more.dataset.id='xong.'+c.id;box.append(more,...(on?r.old:r.old.filter(k=>k.id===at)).map(k=>kid(k,at)));   // đang đọc việc nào thì việc đó vẫn hiện
      }
      out.push(box);
    }
    return out;
  }
  const key=(b,at)=>JSON.stringify([b.slug,at,[...opened],b.kids.map(k=>[k.id,k.title,k.task,k.state,k.parent,!!k.finding,ago(k)]),b.closed.map(c=>c.id),b.chats.map(c=>[c.id,c.title,c.running,V.unreadChat(c.id),T.ago(c.lastActivityAt)]),T.openAsks(b).map(a=>[a.chatId,a.old])]);
  const mother=(b,k)=>k.parent?(T.chatOf(b,k.parent)??b.closed.find(c=>c.id===k.parent))?.title??null:null;
  const find=(b,q)=>{const n=T.norm(q);return b.kids.filter(k=>T.norm(k.title+' '+(k.task??'')).includes(n)).sort((x,y)=>live(y)-live(x)||stamp(y)-stamp(x)).slice(0,20).map(k=>kid(k,null,'việc con của: '+(mother(b,k)??'chưa rõ chat mẹ')));};
  return {draw,key,find,mother,brand};
};
