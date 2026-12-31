'use strict';
/* Trang giấy trong sổ: vẽ đoạn chat. Chỉ thêm/bớt mẩu đổi, để chữ đang bôi và chỗ đang đọc không nhảy.
   Mọi chữ đi qua textContent hoặc RichText (dựng bằng DOM). */
window.ChatPage = act => {
  const {el,btn}=window.Hud,W=window.MediaView,A=window.Attachments,T=window.Coordination,R=window.RichText,P=window.WorkSteps;
  const pages=el('div','pages'),jump=btn('jump',()=>bottom(true),'Xuống cuối ▾'),root=el('div','leaf',pages,jump);
  const day=at=>{const d=new Date(at-skew),n=new Date(),k=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),gap=Math.round((k(n)-k(d))/864e5);return gap<=0?'Hôm nay':gap===1?'Hôm qua':d.getDate()+'/'+(d.getMonth()+1)+(d.getFullYear()!==n.getFullYear()?'/'+d.getFullYear():'');};
  const beat=()=>{const h=pages.scrollHeight;for(const n of pages.querySelectorAll('[data-tick]'))n.textContent=P.clock(Date.now()-skew-n.dataset.tick);if(held&&pages.scrollHeight>h)bottom();};setInterval(()=>{if(chatId&&!document.hidden)beat();},1000);   // thêm một chữ số có thể làm dòng xuống hàng: đang ở cuối thì vẫn ở cuối
  let nodes=new Map(),chatId=null,placed=false;jump.hidden=true;pages.tabIndex=-1;
  const orca=(text='Mở trong Orca')=>btn('orca',act.orca,text);
  const short=name=>T.bots.find(b=>b.fullName===name)?.name??name;
  function long(node,text){                  // lời giao việc dài thì gập lại
    if(text.length<900&&text.split('\n').length<16)return node;
    node.classList.add('fold');const more=btn('more',()=>{const f=node.classList.toggle('fold');more.textContent=f?'Xem hết':'Gập lại';},'Xem hết');return el('div',null,node,more);
  }
  const copy=(text,name='⧉ Chép')=>{const b=btn('copy',()=>window.CopyText(text,b),name);return b;};
  const hour=at=>{const d=new Date(at-skew),n=el('time',null,String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'));n.title=d.toLocaleString('vi-VN');return n;};let skew=0;
  const foot=(at,text)=>at||text?el('div','foot',text?copy(text):null,at?hour(at):null):null;
  const me=(text,q,files,media,...foot)=>el('div','me',q?el('small','quote',q.length>150?q.slice(0,149)+'…':q):null,...(media?.length?[W.tiles(media.filter(m=>m.kind!=='file')),...media.filter(m=>m.kind==='file').map(window.DocView.card)]:[]),text?long(el('div','text',text),text):null,files?btn('file',act.orca,'📎 Có '+(files>1?files+' tệp':'tệp')+', mở trong Orca'):null,...foot);
  function entry(e){
    if(e.k==='me')return me(e.text,e.q,e.files,[...(e.media??[]),...(e.shots??[]).map(id=>({id,kind:'image',from:'shot',name:'Ảnh sếp gửi'}))],e.cut?orca('Tin bị Orca rút gọn, mở để đọc đủ'):null,foot(e.at,e.text));
    if(e.k==='bot'){const n=el('div','bot rich',...R.render(e.text,e.refs));for(const p of n.querySelectorAll('pre')){const w=el('div','code');p.replaceWith(w);w.append(p,copy(p.textContent,'Chép mã'));}n.querySelectorAll('.table').forEach(t=>t.before(btn('spread',act.wide,'Bảng rộng hơn trang. Bấm để mở rộng sổ ⇔')));if(e.files)n.append(btn('file',act.orca,'📎 Bot gửi '+(e.files>1?e.files+' ảnh':'ảnh')+', mở trong Orca'));if(e.cut)n.append(orca('Tin bị Orca rút gọn, mở để đọc đủ'));const f=foot(e.at,e.text.replace(/^::orca-visual\{.*\}\s*$/gm,'').trim());if(f)n.append(f);return n;}
    if(e.k==='mail'){
      const d=el('details','mail',el('summary',null,'✉ ',el('b',null,['Lịch hẹn','Chat mẹ'].includes(e.from)?e.from:'Thư từ '+short(e.from)),': '+e.subject));
      d.addEventListener('toggle',()=>{if(d.open&&d.childElementCount<2)d.append(el('div','rich',...R.render(e.text||'(thư trống)')));});return d;
    }
    if(e.k==='event'&&e.pending)return el('div','ask lock',el('b',null,'Bot đang chờ sếp trong Orca'),el('p',null,e.text),orca('Mở trong Orca để trả lời'));
    if(e.k==='error')return el('p','fault',e.text||'Lượt này gặp lỗi');
    return el('p','steps',e.text);
  }
  function ask(m,a){
    const head=el('b',null,(a.old?'Việc cũ, chờ ':'Đang chờ sếp, ')+T.ago(a.since));
    if(T.live&&a.item==null)return el('div','ask lock',head,el('p',null,'Chat này đang xin phép hoặc hỏi ngay trong Orca. Ở đây không duyệt quyền được.'),orca('Mở trong Orca để trả lời'));
    const busy=T.busy(m.b,a),one=(o,i)=>{const x=btn(i===a.recommended?'best':'',()=>act.answer(a,o),o,i===a.recommended?el('small',null,'★ bot đề xuất'):null);x.disabled=busy;return x;};
    const box=el('div','ask'+(a.old?' old':''),head,a.title&&a.title!==a.question?el('small','title',a.title):null,el('div','rich',...R.render(a.question||a.title)),
      a.comment&&a.comment!==a.question?el('div','rich note',...R.render(a.comment)):null,el('div','options',...(a.options??[]).map(one),btn('own'+(m.aim===a?' on':''),()=>act.aim(a),m.aim===a?'✎ Đang viết trả lời câu này':'✎ Tự viết câu trả lời')),T.live&&a.item!=null?btn('meet',()=>window.Council.fromAsk(m.b,a),'Khó chọn? Đem ra họp, hỏi 3 bot'):null);
    box.dataset.ask=T.askKey(m.b,a);return box;
  }
  const STATE={sending:'Đang gửi…',queued:'Đã nằm trong hàng chờ của Orca, giờ chỉ đẩy lên được trong Orca',received:'Bot đã nhận',running:'Bot đã nhận, đang làm',twin:'Vừa gửi y hệt cách đây vài giây nên không gửi lần nữa',now:{received:'Đã chen vào việc bot đang làm',running:'Đã chen vào việc bot đang làm'}};
  function mine(m){
    const bad=m.state==='error',foot=el('span','sent '+m.state,bad?m.error:m.blocked?'Bot đang chờ sếp cho phép trong Orca':m.state==='sending'&&A.progress(m.files)<1&&m.files.length?'Đang tải tệp lên '+Math.round(A.progress(m.files)*100)+'%':m.now&&m.state!=='sending'&&STATE.now[m.state]||STATE[m.state]);
    return me(m.text,m.ask?.question||m.ask?.title,0,m.files,foot,bad?el('span','fix',btn('again',()=>act.retry(m),'Gửi lại'),btn('',()=>act.edit(m),'Sửa'),btn('',()=>act.drop(m),'Bỏ')):m.state==='twin'?btn('fix',()=>act.drop(m),'Đã hiểu'):m.state==='queued'&&T.live?el('span','fix',orca()):null);
  }
  /* Tin cầu nối đang giữ: còn gửi luôn, sửa, bỏ được */
  function kept(m,x){
    const bad=['loi','chua'].includes(x.state),off=x.state==='gui'||m.acting.has(x.id),go=btn('push',()=>act.push(x),x.state==='loi'?'Gửi lại':'Gửi luôn'),all=[go,btn('',()=>act.pull(x),'Sửa'),btn('',()=>act.toss(x),'Bỏ')];for(const b of all)b.disabled=off;
    const a=x.item!=null&&m.b.asks.find(a=>a.item===x.item);go.title='Gửi ngay, không đợi bot làm xong';
    return me(x.text,a?a.question||a.title:x.item!=null?'Trả lời việc #'+x.item:null,0,x.files,el('span','sent '+(bad?'error':'held'),off?m.acting.get(x.id)??'Đang gửi…':x.state==='loi'?x.error||'Chưa gửi được':x.state==='chua'?'Chưa gửi, vì game đã tắt đột ngột':'Đang giữ, '+(m.who?'worker':'bot')+' xong việc sẽ gửi'),el('span','fix',...all));
  }
  const atEnd=()=>pages.scrollTop+pages.clientHeight>=pages.scrollHeight-50;
  function bottom(smooth){pages.scrollTo({top:pages.scrollHeight,behavior:smooth?'smooth':'auto'});jump.hidden=true;}
  function show(node){                       // câu trả lời dài hơn trang thì đưa về đầu câu để đọc từ trên xuống
    if(node&&node.offsetHeight>pages.clientHeight-70)pages.scrollTop=node.offsetTop-10;else bottom();
  }
  pages.addEventListener('scroll',()=>{if(atEnd()){jump.hidden=true;jump.classList.remove('news');}else if(placed)jump.hidden=false;},{passive:true});pages.addEventListener('scroll',()=>{held=atEnd();},{passive:true});
  pages.addEventListener('grow',()=>{if(held)bottom();});
  pages.addEventListener('load',()=>{if(held)bottom();},true);                       // ảnh nạp xong làm trang dài ra: đang ở cuối thì vẫn ở cuối
  function tables(){for(const t of pages.querySelectorAll('.table')){const b=t.previousElementSibling;if(b?.matches('.spread'))b.hidden=t.scrollWidth<=t.clientWidth+2;}}
  let was=0,held=true;new ResizeObserver(()=>{if(pages.clientWidth!==was){was=pages.clientWidth;tables();}if(held)bottom();}).observe(pages);   // đổi bề rộng: đang ở cuối thì vẫn ở cuối
  function update(m){
    const fresh=m.chatId!==chatId;if(fresh){chatId=m.chatId;nodes=new Map();pages.replaceChildren();placed=false;jump.hidden=true;jump.classList.remove('news');}
    const list=[],times=new Map(),c=m.c,put=(k,make,kind)=>{const n=(times.get(k)??0)+1;times.set(k,n);list.push([k+'#'+n,make,kind]);};
    if(!c)put('load',()=>el('p','hint','Đang mở chat…'));
    else{
      if(c.more||c.entries.length>95)put('top',()=>el('div','top','Cũ hơn nữa thì xem trong Orca. ',orca()));
      if(!c.entries.length&&!c.error)put('empty'+c.fresh,()=>el('p','hint',c.room?'Hỏi thẳng dự án ở ô bên dưới, hoặc chọn một chat ở danh sách bên trái.':c.fresh?'Chat mới với '+c.fresh+'. Viết việc cần làm rồi gửi, chat này chỉ dành cho việc đó.':'Chat này chưa có tin nào.'));
      if(c.skew!=null)skew=c.skew;let date=null;
      for(const g of P.group(c.entries,m.working)){
        const at=(g.e??g.live?.list?.[0]??g.did?.[0].list?.[0])?.at;if(at&&day(at)!==date){date=day(at);const d=date;put('ngay'+d,()=>el('div','day',d));}
        if(g.e)put(JSON.stringify(g.e),()=>entry(g.e),g.e.k);else if(g.live)put('live'+JSON.stringify(g.live),()=>P.live(g.live),'live');else put('did'+JSON.stringify([g.ms,g.did]),()=>P.done(g.did,g.ms),'did');
      }
    }
    const queued=m.out.filter(x=>x.state==='queued'),sent=x=>put(['out',x.id,x.state,x.blocked,x.error,...x.files.map(a=>a.state+a.pct+!!a.thumb)].join('|'),()=>mine(x),'out');
    m.out.filter(x=>x.state!=='queued').forEach(sent);
    if(c?.error)put('err'+c.error,()=>el('p','fault',c.error+'. Đang tự đọc lại…'));
    if(m.working){const last=c?.entries.at(-1),run=last?.list?.some(s=>s.run),idle=last?.list?Math.max(0,...last.list.map(s=>s.end??0)):last?.at,t=c?.turn,no=c&&c.log!=='ok'&&T.live;put(['work',run,idle,t?.at,t?.n].join('|'),()=>el('p','busy',el('i'),el('i'),el('i'),el('b',null,(m.who??m.b.name)+' đang làm'),...(t?.at?[' · ',P.tick(t.at)]:[]),t?.n?' · '+t.n+' bước':null,!run&&c?.log==='ok'?el('small',null,'Đang suy nghĩ hoặc viết câu trả lời',...(idle?[' · ',P.tick(idle)]:[])):null,no?el('small',null,c.agent&&c.agent!=='claude'?'Bot này chạy bằng '+(c.agent==='codex'?'Codex':c.agent)+': không có tiến trình chi tiết, viết xong đoạn nào hiện đoạn đó.':'Chưa nối được với phiên của chat này nên không có tiến trình chi tiết.'):null));}
    const jobs=T.kidsOf(m.b,m.chatId).filter(k=>['run','wait','ask'].includes(k.state));if(jobs.length)put('jobs'+JSON.stringify(jobs.map(w=>[w.id,w.title,w.task,w.state,w.startedAt])),()=>el('div','jobs',...jobs.map(w=>{const n=btn('job'+(w.state==='wait'?' idle':w.state==='ask'?' ask':''),()=>act.kid(w.id),act.brand(w.agent),el('b',null,w.title),el('small',null,{wait:'worker đang đợi',ask:'worker chờ người'}[w.state]??'worker đang làm'),w.startedAt?P.tick(w.startedAt):null);n.title='Xem việc con: '+w.title+(w.task?'\n'+w.task:'');return n;})));
    queued.forEach(sent);
    for(const x of m.held)put(['hold',x.id,x.state,x.error,m.acting.get(x.id)??''].join('|'),()=>kept(m,x),'hold');
    const n=m.held.filter(x=>x.state==='giu').length,off=m.acting.has('het');if(n>1)put(['holdbar',n,off].join('|'),()=>{const b=btn('push',act.pushAll,'Gửi hết luôn');b.disabled=off;return el('div','holdbar fix',el('b',null,off?'Đang gửi lần lượt…':n+' tin đang giữ'),b);},'hold');
    for(const a of m.asks)put(['ask',T.askKey(m.b,a),T.ago(a.since),m.aim===a,T.busy(m.b,a)].join('|'),()=>ask(m,a),'ask');
    const stuck=atEnd(),next=new Map(),born=[];let spot=null;
    for(const [k,make,kind] of list){let n=nodes.get(k);if(!n){n=make();born.push([n,kind]);}next.set(k,n);}
    for(const [k,n] of nodes)if(!next.has(k))n.remove();
    for(const n of next.values()){const at=spot?spot.nextSibling:pages.firstChild;if(n!==at)pages.insertBefore(n,at);spot=n;}
    nodes=next;beat();if(born.some(([,k])=>k==='bot'))tables();
    if(!placed){if(c){placed=true;if(m.goal&&window.Device.phone){const a=pages.querySelector('.ask');if(a){pages.scrollTop=a.offsetTop-8;held=false;jump.hidden=true;return;}}const last=pages.lastElementChild;show(m.goal?pages.querySelector('.ask'):last?.matches('.bot')?last:null);jump.hidden=atEnd();}return;}
    if(!born.length)return;
    const out=born.filter(([,k])=>k==='out').at(-1);if(out&&window.Device.phone){out[0].scrollIntoView({block:'center'});return;}   // màn hẹp: câu chờ bên dưới có thể đẩy tin vừa gửi ra khỏi tầm mắt
    if(out||m.goal)bottom();
    else if(stuck&&!born.some(([,k])=>k==='bot'))bottom();
    else if(stuck){const said=born.filter(([,k])=>k==='bot');show(said.length===1?said[0][0]:said[0]?.[0]);}
    else if(born.some(([,k])=>k==='bot')){jump.textContent='Có tin mới ▾';jump.classList.add('news');jump.hidden=false;return;}
    if(!jump.classList.contains('news'))jump.textContent='Xuống cuối ▾';
  }
  function look(q){                          // đưa tới tin khớp mới nhất khi mở từ ô tìm
    const n=[...pages.querySelectorAll('.me,.bot')].findLast(x=>T.norm(x.textContent).replace(/\s+/g,' ').includes(T.norm(q).replace(/\s+/g,' ')));if(!n)return;held=false;n.querySelector('.fold')?.classList.remove('fold');n.scrollIntoView({block:'center'});n.classList.remove('flash');void n.offsetWidth;n.classList.add('flash');
  }
  return {root,pages,update,bottom,look,scroll:d=>pages.scrollBy({top:d*pages.clientHeight*.85,behavior:'smooth'}),find(a,b){const k=T.askKey(b,a),n=[...pages.querySelectorAll('.ask')].find(x=>x.dataset.ask===k);if(n){n.scrollIntoView({block:'nearest'});n.classList.remove('flash');void n.offsetWidth;n.classList.add('flash');}}};
};
