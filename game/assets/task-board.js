'use strict';
/* Bảng việc (phím B): 4 cột lấy từ Orca, và dải theo dõi việc sếp đã giao. */
window.TaskBoard = (() => {
  const H=window.Hud,T=window.Coordination,{el,btn}=H,COL=[['ask','Chờ sếp','#f9c94d'],['work','Đang làm','#a9cf80'],['wait','Đang đợi','#efa765'],['done','Vừa xong','#b5cfd6']];
  let view=null,page={},key='';
  function open(){page={};key='';view=el('div','cork');H.sheet('board',el('div','sheet corkboard',view),()=>{view=null;});render();}
  const goto=(slug,c)=>{H.closeSheet();H.openBot(slug,c?.chatId?{chat:c.chatId,ask:c.ask}:undefined);};
  function memo(c,i,k){
    const why=c.why?'Đợi: '+c.why:c.answered?'sếp đã trả lời':c.old?'việc cũ, chờ quá 3 ngày':c.error?'đang gặp lỗi':null;
    const m=btn('memo'+(c.error?' error':'')+(c.answered?' replied':''),()=>goto(c.bot.slug,c),H.pic(c.bot),el('span',null,el('b',null,c.title),el('small',null,c.bot.name+(c.at?' · '+(k==='done'?(T.ago(c.at)==='vừa xong'?'vừa xong':T.ago(c.at)+' trước'):T.ago(c.at)==='vừa xong'?'mới đây':T.ago(c.at)):'')),why?el('small',null,why):null));
    m.style.setProperty('--a',[-1.1,.8,-.5,1.2][i%4]+'deg');m.title=c.title+(why?'\n'+why:'');return m;
  }
  function render(){
    if(!view)return;
    if(!T.link.connected){key='';view.replaceChildren(el('p','offline','Mất kết nối với Orca, nên bảng việc đang trống. Nối lại được là việc hiện ra ngay.'));return;}
    const cols=T.board(),per=window.Device.phone?8:Math.max(3,Math.floor((view.clientHeight-160)/92));
    const now=JSON.stringify([per,page,T.link.connected,T.sent.map(j=>j.stage),Object.values(cols).map(l=>l.map(c=>[c.title,T.ago(c.at),c.answered]))]);if(now===key)return;key=now;
    const node=COL.map(([k,name,color])=>{
      const list=cols[k],pages=Math.max(1,Math.ceil(list.length/per)),p=(page[k]??0)%pages,h=el('h3',null,name+' ('+list.length+')');h.style.setProperty('--c',color);
      return el('div','col',h,...list.slice(p*per,p*per+per).map((c,i)=>memo(c,i,k)),pages>1?btn('more',()=>{page[k]=p+1;render();},'Xem tiếp, trang '+(p+1)+'/'+pages):null,list.length?null:el('span','hint','Chưa có việc nào'));
    });
    const jobs=T.sent.slice(0,2).map(j=>{const b=T.byId.get(j.botId),x=btn('',()=>b&&goto(b.slug,j),el('b',j.stage,T.STAGE[j.stage]),' · '+j.name+(j.chat?' › '+j.chat:'')+(j.text?': '+j.text.split('\n')[0]:''));x.title=j.text;return x;});
    const hand=[...T.handoffs].sort((a,b)=>b.at-a.at).slice(0,2).map(h=>{const a=T.byId.get(h.from),b=T.byId.get(h.to);return b&&btn('',()=>goto(b.slug),(a?.name??'Bot')+' ➜ '+b.name+': '+(h.title||'giao việc'));}).filter(Boolean);
    const strip=el('div','track',el('h4',null,'Việc đã giao'),...[0,1].flatMap(i=>[jobs[i]??el('span','hint',i||T.sent.length?'':'Sếp chưa giao việc nào từ đây'),hand[i]??el('span','hint',i||hand.length?'':'Chưa có bot nào giao việc cho nhau')]));
    view.replaceChildren(...node,strip);
  }
  return {open,refresh:render};
})();
