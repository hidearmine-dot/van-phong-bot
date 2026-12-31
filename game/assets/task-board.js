'use strict';
/* Bảng việc (phím B): 4 cột lấy từ Orca, và dải theo dõi việc sếp đã giao. Mỗi cột cuộn riêng.
   Bảng tự làm mới mỗi giây, nên chỉ vá đúng chỗ đổi: khung cột không bao giờ dựng lại, thẻ cũ giữ nguyên nút. */
window.TaskBoard = (() => {
  const H=window.Hud,T=window.Coordination,{el,btn}=H,COL=[['ask','Chờ sếp','#f9c94d'],['work','Đang làm','#a9cf80'],['wait','Đang đợi','#efa765'],['done','Vừa xong','#b5cfd6']];
  const STEP=20;   // số thẻ mỗi lần mở thêm
  let view=null,cols=[],strip=null,offline=null,watch=null;
  const goto=(slug,c)=>{H.closeSheet();H.openBot(slug,c?.chatId?{chat:c.chatId,ask:c.ask}:undefined);};
  const under=c=>c.box.classList.toggle('under',c.pile.scrollHeight-c.pile.scrollTop-c.pile.clientHeight>4);
  function open(){
    const mine=el('div','cork');let seen=null;
    cols=COL.map(([k,name,color])=>{
      const h=el('h3');h.style.setProperty('--c',color);
      const pile=el('div','pile'),box=el('div','col',h,pile),c={k,name,h,pile,box,shown:STEP,cards:new Map()};
      pile.dataset.col=k;pile.onscroll=()=>under(c);
      c.more=btn('more',()=>more(c));c.none=el('span','hint','Chưa có việc nào');return c;
    });
    strip=el('div','track');offline=el('p','offline','Mất kết nối với Orca, nên bảng việc đang trống. Nối lại được là việc hiện ra ngay.');offline.hidden=true;
    mine.append(...cols.map(c=>c.box),strip);
    H.sheet('board',el('div','sheet corkboard',mine,offline),()=>{seen?.disconnect();if(view===mine)view=null;});
    view=mine;seen=watch=new ResizeObserver(()=>cols.forEach(under));cols.forEach(c=>watch.observe(c.pile));render();
  }
  function more(c){
    const had=document.activeElement===c.more,from=c.shown;c.shown+=STEP;render();
    if(had)c.pile.children[from]?.focus({preventScroll:true});   // bấm bằng bàn phím: đứng ở thẻ mới đầu tiên
  }
  function memo(col,c,i){
    const key=c.bot.id+'|'+c.title;let m=col.cards.get(key);
    if(!m){m=btn('',()=>goto(m.card.bot.slug,m.card));m.dataset.key=key;m.style.setProperty('--a',[-1.1,.8,-.5,1.2][i%4]+'deg');col.cards.set(key,m);}
    m.card=c;
    const why=c.why?'Đợi: '+c.why:c.answered?'sếp đã trả lời':c.old?'việc cũ, chờ quá 3 ngày':c.error?'đang gặp lỗi':null;
    const ago=c.at?T.ago(c.at):'',when=!ago?'':' · '+(col.k==='done'?(ago==='vừa xong'?ago:ago+' trước'):ago==='vừa xong'?'mới đây':ago),line=c.bot.name+when,sig=JSON.stringify([c.bot.slug,c.title,line,why,!!c.error,!!c.answered]);
    if(sig!==m.sig){
      m.sig=sig;m.className='memo'+(c.error?' error':'')+(c.answered?' replied':'');m.title=c.title+(why?'\n'+why:'');
      m.replaceChildren(H.pic(c.bot),el('span',null,el('b',null,c.title),el('small',null,line),why?el('small',null,why):null));
    }
    return m;
  }
  function fill(col,list){
    const title=col.name+' ('+list.length+')';if(col.h.textContent!==title)col.h.textContent=title;
    const pile=col.pile,want=list.slice(0,col.shown).map((c,i)=>memo(col,c,i)),left=list.length-want.length;
    // Nhớ các thẻ đang thấy và chỗ của chúng, để thẻ mới chen lên đầu không đẩy trôi chỗ đang đọc. Đang ở đầu cột thì cứ ở đầu.
    const top=pile.scrollTop,marks=top>0?[...pile.children].filter(n=>n.dataset.key&&n.offsetTop+n.offsetHeight>top).map(n=>[n,n.offsetTop-top,n.previousElementSibling]):[];
    if(left>0){const text='Xem thêm (còn '+left+')';if(col.more.textContent!==text)col.more.textContent=text;want.push(col.more);}
    if(!list.length)want.push(col.none);
    const keep=new Set(want);for(const [key,m] of col.cards)if(!keep.has(m))col.cards.delete(key);
    for(const n of [...pile.children])if(!keep.has(n))n.remove();
    want.forEach((n,i)=>{if(pile.children[i]!==n)pile.insertBefore(n,pile.children[i]??null);});
    // Ưu tiên thẻ vẫn đứng sau đúng thẻ cũ: thẻ vừa đổi thứ tự không được kéo cả cột đi theo
    const mark=marks.find(([n,,prev])=>keep.has(n)&&n.previousElementSibling===prev)??marks.find(([n])=>keep.has(n));
    if(mark){const to=mark[0].offsetTop-mark[1];if(Math.abs(pile.scrollTop-to)>1)pile.scrollTop=to;}
    under(col);
  }
  function track(){
    const jobs=T.sent.slice(0,2),hand=[...T.handoffs].sort((a,b)=>b.at-a.at).slice(0,2).map(h=>({h,a:T.byId.get(h.from),b:T.byId.get(h.to)})).filter(x=>x.b);
    const sig=JSON.stringify([T.sent.length,jobs.map(j=>[j.stage,j.name,j.chat,j.text,T.byId.has(j.botId)]),hand.map(x=>[x.a?.name,x.b.slug,x.h.title])]);if(sig===strip.sig)return;strip.sig=sig;
    const at=[...strip.children].indexOf(document.activeElement);
    const sent=jobs.map(j=>{const x=btn('',()=>{const b=T.byId.get(j.botId);if(b)goto(b.slug,j);},el('b',j.stage,T.STAGE[j.stage]),' · '+j.name+(j.chat?' › '+j.chat:'')+(j.text?': '+j.text.split('\n')[0]:''));x.title=j.text;return x;});
    const given=hand.map(({h,a,b})=>btn('',()=>goto(b.slug),(a?.name??'Bot')+' ➜ '+b.name+': '+(h.title||'giao việc')));
    strip.replaceChildren(el('h4',null,'Việc đã giao'),...[0,1].flatMap(i=>[sent[i]??el('span','hint',i||T.sent.length?'':'Sếp chưa giao việc nào từ đây'),given[i]??el('span','hint',i||given.length?'':'Chưa có bot nào giao việc cho nhau')]));
    if(at>0)strip.children[at]?.focus({preventScroll:true});
  }
  function render(){
    if(!view)return;
    // Mất kết nối: chỉ giấu các cột (không gỡ khỏi trang), nối lại là còn nguyên chỗ cuộn
    const off=!T.link.connected;view.classList.toggle('off',off);offline.hidden=!off;if(off)return;
    const had=document.activeElement,board=T.board();
    cols.forEach(c=>fill(c,board[c.k]));track();
    if(had&&had!==document.activeElement&&had.isConnected&&view.contains(had))had.focus({preventScroll:true});   // nút bị dời chỗ thì trả lại con trỏ
  }
  return {open,refresh:render};
})();
