'use strict';
/* Nửa dưới màn hình điện thoại: ai đang chờ (thẻ vuốt ngang), hàng chân dung, bốn nút. Chạm thẻ là mở đúng câu. */
window.WaitingCards = (() => {
  if(!window.Device.phone)return null;
  const H=window.Hud,T=window.Coordination,V=window.Conversation,{$,el,btn}=H,lane=$('lane'),head=el('h2'),row=el('div','cards'),tools=el('nav','tools');let key='';
  const icon=id=>$(id).querySelector('svg').cloneNode(true),tool=(id,name,run)=>btn('',run,icon(id),el('span',null,name));
  const more=document.createElementNS('http://www.w3.org/2000/svg','svg');more.setAttribute('viewBox','0 0 32 32');{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d','M6 9h20M6 16h20M6 23h20');more.append(p);}
  tools.append(tool('token-search','Tìm',()=>H.search()),tool('token-paper','Giao việc',()=>window.TaskPaper.open()),tool('token-board','Bảng việc',()=>window.TaskBoard.open()),tool('token-room','Sản phẩm',()=>window.Showroom.visit()),tool('token-meet','Họp',()=>window.Morning.open()),btn('',()=>H.pause(),more,el('span',null,'Thêm')));
  lane.append(head,row,$('dock'),tools);lane.hidden=false;
  const size=()=>document.documentElement.style.setProperty('--lane',lane.offsetHeight+'px');new ResizeObserver(()=>requestAnimationFrame(size)).observe(lane);
  const cut=(s,n)=>{s=String(s??'').replace(/[*`#]+/g,'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s;};
  function list(){
    const out=[];
    for(const b of T.waiting()){
      const asks=T.freshAsks(b);
      if(asks.length)for(const a of asks)out.push({k:'ask',b,at:a.since??b.since,text:a.question||a.title,foot:T.live&&a.item==null?'Phải trả lời trong Orca':a.options?.length?a.options.length+' lựa chọn, chạm để trả lời':'Chạm để trả lời',opt:{chat:a.chatId,ask:a}});
      else out.push({k:'ask',b,at:b.since,text:b.task||'Cần gặp sếp',foot:'Chạm để xem',opt:{}});
    }
    out.sort((x,y)=>(y.at??0)-(x.at??0));
    for(const b of T.bots)for(const c of b.chats)if(V.unreadChat(c.id))out.push({k:'news',b,at:c.repliedAt,text:'Đã trả lời: '+c.title,foot:'Chạm để đọc',opt:{chat:c.id}});
    for(const b of T.bots)if(b.state==='err')out.push({k:'err',b,at:b.since,text:b.task||'Đang gặp lỗi',foot:'Đang gặp lỗi, chạm để xem',opt:{}});
    return out;
  }
  function refresh(){
    const live=T.link.connected,items=live?list():[],old=live?T.oldAsks().length:0,n=items.filter(i=>i.k==='ask').length;
    const now=JSON.stringify([live,T.link.error,T.link.lostAt,old,items.map(i=>[i.k,i.b.id,i.text,T.ago(i.at),i.foot]),window.Receiving?.count(),window.Receiving?.data?.mon[0]?.key,window.Needs?.list()]);if(now===key)return;key=now;
    head.textContent=!live?(T.link.lostAt?'Không rõ ai đang chờ':'Đang hỏi thăm công ty…'):n?n+' câu đang chờ sếp':'Không ai chờ sếp';head.className=n?'hot':'';
    const n2=live?window.Receiving?.count()??0:0,need=live?window.Needs?.list()??[]:[];
    const x=row.scrollLeft,cards=items.map(i=>btn('card is-'+i.k,()=>H.openBot(i.b.slug,i.opt),H.pic(i.b),el('b',null,i.b.name),el('small',null,T.ago(i.at)),el('p',null,cut(i.text,170)),el('em',null,i.foot)));
    if(n2)cards.splice(n,0,btn('card is-goods',()=>window.Receiving.open(),el('b',null,'📦 Nhận hàng'),el('small'),el('p',null,window.Receiving.data.mon[0]?.ten??''),el('em',null,'Chạm để xem từng món'),el('b','num',String(n2))));
    if(need.length){const b=T.byId.get(need[0].botId);cards.push(btn('card is-need',()=>window.Needs.open(),H.pic(b),el('b',null,b.name+' '+window.Needs.KIND[need[0].loai].n.toLowerCase()),el('small'),el('p',null,window.Needs.say(need[0])),el('em',null,need.length>1?'Còn '+(need.length-1)+' người nữa':'Chạm để gỡ')));}
    if(old)cards.push(btn('card is-old',()=>window.OldAsks.open(),el('b',null,'Việc cũ'),el('small',null,old+' câu'),el('p',null,'Câu chờ sếp đã quá 3 ngày. Lúc nào rảnh hãy xem.'),el('em',null,'Chạm để xem')));
    if(!live&&T.link.lostAt)cards.push(btn('card is-lost',()=>{H.whisper('Đang thử nối lại…');window.OrcaLink.poll();},el('b',null,T.link.far?'Không nối được với máy ở công ty':'Mất kết nối với Orca'),el('small'),el('p',null,(T.link.error||'')+'. Chữ sếp đang viết dở vẫn còn trên điện thoại.'),el('em',null,'Đang tự nối lại. Chạm để thử lại ngay')),...(T.link.far?[btn('card is-pair',()=>{location.href='/ghep?lai=1';},el('b',null,'Ghép lại'),el('small'),el('p',null,'Chỉ cần khi máy ở công ty đang bật mà điện thoại vẫn không vào được.'),el('em',null,'Chạm để mở trang ghép'))]:[]));
    else if(live&&!cards.length)cards.push(el('div','card calm',el('b',null,'Yên tâm nhé'),el('small'),el('p',null,'Mọi người đang tự làm. Có ai cần sếp thì thẻ hiện ở đây.')));
    row.replaceChildren(...cards);row.scrollLeft=x;row.classList.toggle('one',cards.length===1);
  }
  refresh();size();
  return {refresh};
})();
