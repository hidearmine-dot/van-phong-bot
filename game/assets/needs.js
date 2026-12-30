'use strict';
/* Nhân viên đang cần gì: chỉ hiện dấu hiệu cầu nối đo được, mỗi lần một người, một câu, một hàng nút. */
window.Needs = (() => {
  const H=window.Hud,T=window.Coordination,R=window.Receiving,link=window.OrcaLink,{phone,remote}=window.Device,{$,el,btn}=H;
  const KIND={doi:{n:'Đói',i:'🍚',fix:'Mở đúng chỗ để cấp'},gai:{n:'Gãi đầu',i:'🤔',fix:'Nói rõ hơn'},met:{n:'Mệt',i:'😮‍💨',fix:'Mở chat mới'},ranh:{n:'Rảnh',i:'☕',fix:'Giao việc'}};
  const TIP={doi:'chờ sếp cho phép, hoặc thiếu quyền',gai:'một việc bị làm lại từ 2 lần',met:'chat bị tóm tắt lại từ 6 lần',ranh:'7 ngày không có việc'};
  let ix=0;const list=()=>T.link.connected?(R.data?.nhu??[]).filter(n=>T.byId.has(n.botId)):[],of=slug=>list().find(n=>T.byId.get(n.botId).slug===slug)??null,cut=(s,n)=>(s.length>n?s.slice(0,n-1)+'…':s);
  const chatName=n=>/^home$/i.test(n.chat??'')?'Chat chính':'"'+cut(n.chat??'chat này',46)+'"';
  const say=n=>n.loai==='doi'?(n.vi==='cho'?'Chờ sếp cho phép mới làm tiếp được.':'Việc con hỏng vì thiếu quyền hoặc chưa đăng nhập.'):n.loai==='gai'?'"'+cut(n.mon,70)+'" bị làm lại '+n.n+' lần.':n.loai==='met'?chatName(n)+' đã bị tóm tắt lại '+n.n+' lần, dễ quên ý cũ.':n.ngay+' ngày chưa có việc nào.';
  function open(slug){
    const all=list(),i=slug?all.findIndex(n=>T.byId.get(n.botId).slug===slug):0;ix=Math.max(0,i);if(!all.length){H.whisper('Không ai cần gì. Yên tâm nhé.');return;}
    const n=all[ix],b=T.byId.get(n.botId),k=KIND[n.loai];
    H.sheet('nhu',el('div','sheet board need-card',el('div','need-top',H.pic(b),el('div',null,el('h2',null,b.name+' '+k.n.toLowerCase()+' '+k.i),el('p',null,say(n)))),el('div','acts',btn('go',()=>fix(n,b),k.fix),btn('',()=>hush(n,b),'Kệ'),all.length>1?btn('',()=>open(T.byId.get(all[(ix+1)%all.length].botId)?.slug),'Người kế ›'):null)));
  }
  async function hush(n,b){H.closeSheet();const r=await R.write({do:'ke',botId:n.botId,loai:n.loai});H.whisper(r.ok?'Thôi báo '+b.name+' '+KIND[n.loai].n.toLowerCase()+' trong 7 ngày.':'Chưa ghi được: '+r.error);}
  const eased=n=>R.write({do:'go',botId:n.botId,loai:n.loai,goc:n.goc,chatId:n.chatId});
  /** Để sẵn chữ trong ô viết. Chữ sếp đang gõ dở ở đó thì giữ lại bên dưới. */
  function lay(b,chatId,text){const key='chat|'+chatId,was=T.draft(key).trim();T.setDraft(key,(was&&!was.includes(text.split('\n')[0])?text+'\n\n'+was:was||text).slice(0,7800));H.openBot(b.slug,{chat:chatId});}
  const day=t=>{const d=new Date(t);return d.getDate()+'/'+(d.getMonth()+1);};
  async function fix(n,b){
    H.closeSheet();
    if(n.loai==='ranh'){window.TaskPaper.open(b.slug);return;}
    if(n.loai==='doi'){
      const kin=n.chatId&&(T.chatOf(b,n.chatId)||T.kidOf(b,n.chatId));H.openBot(b.slug,kin?{chat:n.chatId}:{});
      if(remote||phone||!link.live||!kin){H.whisper('Việc cấp quyền phải làm trong Orca trên máy tính.',6000);return;}
      const r=await link.open(b.id,n.chatId);H.whisper(r.ok?'Đã mở đúng chat trong Orca. Cấp quyền ở đó.':'Chưa mở được Orca: '+r.error,6000);return;
    }
    const fresh='new.'+b.id;
    if(n.loai==='gai'){lay(b,T.chatOf(b,n.chatId)?n.chatId:fresh,'Tôi nói rõ hơn về "'+n.mon+'". Các lần tôi chê trước:\n'+(n.che??[]).map(c=>'- '+day(c.luc)+': '+c.cau).join('\n')+'\nÝ tôi là: ');eased(n);return;}
    lay(b,fresh,'Nối tiếp chat '+chatName(n)+', chat đó dài quá nên tôi mở chat mới.\n'+(n.viec?.length?'Việc đang dở:\n'+n.viec.map(v=>'- '+v).join('\n')+'\n':'')+'Đọc lại đoạn cuối chat cũ rồi nói tôi nghe trong 3 dòng: đang làm tới đâu, bước kế là gì. Lệnh đọc: orca agent read orca_session_id:'+n.chatId+' --limit 40'+R.guLine());
    H.whisper('Tin nối việc đã soạn sẵn, bấm Gửi mới mở chat. Chat cũ vẫn còn.',6500);eased(n);
  }
  /* bật tắt từng loại */
  function settings(){
    const row=k=>{const box=el('input');box.type='checkbox';box.checked=!(R.data?.tat??[]).includes(k);box.onchange=async()=>{const r=await R.write({do:'tat',loai:k,tat:!box.checked});if(!r.ok){box.checked=!box.checked;H.whisper('Chưa ghi được: '+r.error);}};return el('label','keep',box,el('span',null,KIND[k].i+' '+KIND[k].n,el('small',null,TIP[k])));};
    H.sheet('nhu-cai',el('div','sheet board need-card',el('h2',null,'Báo khi nhân viên'),...Object.keys(KIND).map(row)));
  }
  const token=$('token-need'),num=el('b','num');token.append(num);token.onclick=()=>open();
  function refresh(){const n=list().length;token.hidden=!n;num.textContent=n;window.WaitingCards?.refresh();}
  R.onChange(refresh);refresh();
  return {open,settings,of,list,say,KIND,refresh};
})();
