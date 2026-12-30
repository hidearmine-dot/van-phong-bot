'use strict';
/* Thứ sáu: bốn dòng tổng kết ghép từ dữ liệu có sẵn, một câu chọn dự án, rồi hộp thư. Chỉ hỏi bot khi sếp bấm, báo trước tốn mấy lượt. */
window.Friday = (() => {
  const H=window.Hud,T=window.Coordination,V=window.Conversation,C=window.GameCamera,link=window.OrcaLink,{phone}=window.Device,{el,btn}=H,WAIT=5000,PATH='tuan';
  const NOTICE='Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.',TAG={xong:['Xong','ok'],lai:['Làm lại','bad'],vuong:['Vướng','todo'],thieu:['Thiếu','miss']},OPEN=['gui','nghi'];
  let data=null,sum=null,rev=null,at=0,error=null,flight=null,turn=0,view=null,step='ke',timer=0,off=new Set(),ix=0,plan=null,key='',more=false,busy=false;
  const bot=id=>T.byId.get(id),name=id=>bot(id)?.name??data?.thu?.ghe.find(g=>g.botId===id)?.ten??'Bot',lost=id=>T.link.connected&&T.bots.length>0&&!bot(id),cut=(s,n)=>(s.length>n?s.slice(0,n-1).trimEnd()+'…':s);
  function take(r){at=Date.now();if(!r.ok){error=r.error||'Chưa đọc được tổng kết';}else{error=null;if(!r.same&&'id' in r){data=r;rev=r.rev;if(r.dong)sum=r;}}window.Notice?.refresh();if(view)render(true);return r;}
  const load=()=>flight??=(async()=>{const mine=turn,r=link.live?await link.get(PATH,{rev,...(view?{ke:1}:{})}):{ok:true,id:'mau',mo:false,thu:null,dong:[{id:'thieu',text:'Bản diễn mẫu không có dữ liệu tuần.'}],chon:[],ai:[]};return mine===turn?take(r):r;})().finally(()=>{flight=null;});
  async function write(body){turn++;const r=link.live?await link.put(PATH,{...body,ke:1}):{ok:false,error:'Bản diễn mẫu không ghi sổ'};turn++;if(r.ok)take(r);return r;}
  const pending=()=>data?.thu?.ghe.some(g=>OPEN.includes(g.kieu)),left=()=>(data?.thu?.ghe??[]).filter(g=>g.kieu==='y'&&!g.da);
  setInterval(()=>{if(!document.hidden&&T.link.connected&&Date.now()-at>(pending()?view?4000:20000:error?20000:120000))load();},2000);T.onChange(()=>{if(!at&&T.link.connected)load();else if(view)render(true);});
  function open(to='ke'){
    if(!T.link.connected){H.whisper('Đang mất kết nối với Orca.');return;}
    step=to;ix=0;key='';plan=null;more=false;rev=null;off=new Set();const mine=view={screen:el('div','tv'),dock:el('div','hopask')};
    H.sheet('sau',el('div','sheet morning council friday',view.screen,el('i','gap'),view.dock),()=>{if(view!==mine)return;if(step==='dem'||step==='hoidem')H.whisper('Chưa gửi gì cho bot.');clearInterval(timer);view=null;C.focus=null;document.body.classList.remove('hopping');window.Notice?.refresh();});
    document.body.classList.add('hopping');C.shot=null;C.free=null;C.focus=()=>({x:1505,y:phone?640:720});render();                    // khu nghỉ: cuối tuần ngồi sofa
    (flight??Promise.resolve()).then(load).then(()=>{if(view===mine&&data&&!data.xem&&data.mo)write({do:'xem'});});
  }
  const go=s=>{step=s;key='';render();},seats=()=>(data?.thu?.ghe??[]);
  function render(soft=false){
    if(!view)return;if(soft&&['dem','hoidem'].includes(step))return;const now=JSON.stringify([step,ix,more,seats().map(g=>lost(g.botId)),[...off],plan?.error,error,data?.don,data?.thu,sum?.dong,sum?.chon,sum?.ai]);if(now===key)return;key=now;
    const y=view.screen.scrollTop;view.screen.replaceChildren(...screen());view.screen.scrollTop=y;view.dock.replaceChildren(...dock());
  }
  function screen(){
    if(step==='thu'&&data?.thu||['dem','gui','loi'].includes(step)){
      const l=seats(),g=l[ix=Math.min(ix,l.length-1)],b=bot(g.botId),body=g.kieu==='y'?[el('p',null,'"'+g.cau+'"'),el('small',g.dan?'':'bad',g.dan?'Việc #'+g.dan.n+' '+g.dan.t:'Không dẫn được việc nào có thật, nên đọc cho biết thôi.'),lost(g.botId)?el('small','bad','Bot này không còn trong Orca, nên không giao thành việc được.'):null].filter(Boolean)
        :[el('p',g.kieu==='loi'||g.kieu==='hong'?'bad':'',{gui:'Đang gửi lời hỏi…',nghi:'Đang nghĩ…',cham:'Hơn 10 phút chưa viết xong.',hoi:'Đang hỏi lại hoặc xin phép, sếp xem trong chat.',mat:'Không đọc được chat này nữa.',khongcon:'Bot này không còn trong Orca.'}[lost(g.botId)?'khongcon':g.kieu]??g.loi)];
      return [el('h2',null,'Hộp thư thứ sáu'+(l.length>1?' · '+(ix+1)+'/'+l.length:'')),el('div','letter',b?H.pic(b):el('em',null,'?'),el('div',null,el('b',null,name(g.botId)),...body))];
    }
    if(['hoi','hoidem'].includes(step))return [el('h2',null,'Hộp thư thứ sáu'),el('p','again','Mỗi bot viết một câu thật về tuần qua, phải dẫn một việc có thật. Đọc xong, câu nào hay thì bấm thành việc.')];
    return [el('h2',null,data?.mo===false?'Bảy ngày qua':'Tổng kết tuần'),...(sum?sum.dong.map(l=>el('p','hopline',el('b',TAG[l.id][1],TAG[l.id][0]),el('span',null,l.text))):[el('p','hopline',el('span',null,error??'Đang ghép tin trong tuần…'))])];
  }
  const count2=n=>'Hỏi '+n+' bot, tốn khoảng '+n+' lượt trả lời.';
  const mailDoor=()=>seats().length?btn('door',()=>go('thu'),'Hộp thư: '+(left().length?left().length+' câu chưa đọc':pending()?'các bot đang viết':'đã đọc hết')):sum?.ai.length?btn('door',()=>go('hoi'),'Mở hộp thư: nghe mỗi bot một câu thật'):el('p','to','Tuần này chưa bot nào có việc để viết thư.');
  function dock(){
    const bad=error||data?.loi?[el('p','fault',error??data.loi)]:[];
    if(step==='ke'){
      if(!sum)return [...bad,el('h3',null,'Đợi một chút…')];
      const list=sum.chon,don=list.find(p=>p.id===data?.don);
      if(don&&!more)return [...bad,el('h3',null,'Tuần tới dồn cho '+don.ten),el('p','to','Họp sáng tuần tới xếp việc của '+don.ten+' lên đầu.'),el('div','acts',btn('go',()=>H.closeSheet(),'Xong'),btn('',()=>{more=true;render();},'Đổi')),mailDoor()];
      return [...bad,el('h3',null,'Tuần tới dồn sức cho dự án nào?'),el('div','picks',...(more?list:list.slice(0,3)).map(p=>btn(p.id===data?.don?'on':'',()=>choose(p),el('span',null,p.ten))),...(!more&&list.length>3?[btn('',()=>{more=true;render();},el('span',null,'Dự án khác'))]:[])),
        btn('door',()=>window.Council.open(null,'Tuần tới dồn sức cho dự án nào?'),'Chưa chắc? Đem ra họp, hỏi 3 bot'),mailDoor()];
    }
    if(step==='hoi'){
      const ids=sum.ai.filter(i=>!off.has(i)&&bot(i)),ok=btn('go',()=>{if(step!=='hoi')return;go('hoidem');count(ask);},'Hỏi '+ids.length+' bot');ok.disabled=!ids.length;
      return [el('div','team',...sum.ai.filter(bot).map(i=>{const f=H.face(bot(i),()=>{off.has(i)?off.delete(i):off.add(i);render();});f.classList.toggle('off',off.has(i));f.setAttribute('aria-pressed',String(!off.has(i)));return f;})),el('p','to','Bấm vào hình để bớt người.'),el('div','acts cost',el('p',null,ids.length?count2(ids.length):'Chọn ít nhất một bot.'),btn('',()=>go('ke'),'Quay lại'),ok)];
    }
    if(step==='hoidem')return [el('h3',null,'Sắp hỏi '+sum.ai.filter(i=>!off.has(i)&&bot(i)).map(name).join(', ')),el('div','count',el('i'),btn('undo',undo,'Hoàn tác'))];
    if(step==='hoigui')return [el('h3',null,'Đang gửi…')];
    if(step==='hoiloi')return [el('h3',null,'Chưa gửi được'),el('p','fault',plan.error),el('div','acts',btn('go',ask,'Gửi lại'),btn('',()=>go('hoi'),'Quay lại'))];
    if(['dem','gui','loi'].includes(step))return [el('h3',null,step==='dem'?'Sắp gửi cho '+plan.b.name:step==='gui'?'Đang gửi cho '+plan.b.name+'…':'Chưa gửi được'),el('blockquote',null,plan.text),...(step==='dem'?[el('div','count',el('i'),btn('undo',undo,'Hoàn tác'))]:step==='loi'?[el('p','fault',plan.error),el('div','acts',btn('go',commit,'Gửi lại'),btn('',undo,'Quay lại'))]:[])];
    const l=seats(),g=l[ix];if(!g)return [el('div','acts',btn('go',()=>go('ke'),'Quay lại'))];
    const chat=g.chatId&&bot(g.botId)?btn('',()=>{H.closeSheet();H.openBot(bot(g.botId)?.slug,{chat:g.chatId});},'Mở chat'):null,nav=l.length>1?btn('step',()=>{ix=(ix+1)%l.length;render();},'Thư kế ›'):null;
    const main=g.da?[el('h3',null,g.da==='viec'?'Đã thành việc':'Đã cảm ơn')]:g.kieu==='y'?[bot(g.botId)?btn('go',()=>ready(g),'Thành việc'):null,btn(bot(g.botId)?'':'go',()=>thank(g),'Cảm ơn')]:g.kieu==='loi'&&g.lai&&bot(g.botId)?[btn('go',async()=>{const r=await write({do:'lai',botId:g.botId});if(!r.ok)H.whisper('Chưa gửi lại được: '+r.error);},'Gửi lại')]:[];
    return [...bad,...(g.da?main:[]),el('div','acts',...(g.da?[]:main),...(g.da||g.kieu!=='y'?[chat]:[]),nav,btn('',()=>go('ke'),'Tổng kết'))];
  }
  /* ---- bấm nút ---- */
  async function choose(p){if(busy)return;busy=true;const r=await write({do:'don',duAn:p.id});busy=false;more=false;if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}key='';render();}
  function count(run){const end=performance.now()+WAIT,mine=step;clearInterval(timer);timer=setInterval(()=>{if(step!==mine){clearInterval(timer);return;}const l=end-performance.now(),u=view?.dock.querySelector('.undo');if(u)u.textContent='Hoàn tác ('+Math.max(1,Math.ceil(l/1000))+')';if(l<=0){clearInterval(timer);run();}},120);}
  function undo(){clearInterval(timer);plan=null;go(step==='hoidem'?'hoi':'thu');}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&view&&['dem','hoidem'].includes(step)){undo();H.whisper('Chưa gửi, vì sếp vừa rời trang.');}});
  async function ask(){
    if(step==='hoigui')return;const mine=view,ids=sum.ai.filter(i=>!off.has(i)&&bot(i));plan={};go('hoigui');const r=await write({do:'hoi',bots:ids});
    if(!r.ok){plan={error:r.unsure?'Mất mạng giữa chừng, chưa rõ đã gửi chưa. Bấm Gửi lại sẽ không hỏi hai lần.':r.error};if(view===mine&&mine)go('hoiloi');else H.whisper('Chưa hỏi được: '+plan.error,7000);return;}
    plan=null;ix=0;if(view===mine&&mine)go('thu');else H.whisper('Đã hỏi '+ids.length+' bot. Có thư rồi game sẽ báo.');
  }
  const next=()=>{const l=seats(),i=l.findIndex(g=>g.kieu==='y'&&!g.da);if(i>=0)ix=i;};
  async function thank(g){if(busy)return;busy=true;const r=await write({do:'da',botId:g.botId,y:'cam-on'});busy=false;if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}next();key='';render();}   // chỉ ghi nhận, không gửi tin nên không tốn lượt
  function ready(g){
    const b=bot(g.botId);if(step!=='thu'||!b)return;if(!T.chatOf(b,g.chatId)){H.whisper('Chat của thư này đã đóng, nhắn vào chat chính giúp nhé.',6000);return;}
    plan={g,b,text:'Câu này của bạn tôi muốn thành việc: "'+g.cau+'"\nGhi nó thành một việc, viết cách làm trong ba dòng rồi đợi tôi chọn, chưa làm vội.\n'+NOTICE+window.Receiving.guLine()};go('dem');count(commit);
  }
  async function commit(){
    if(!plan||step==='gui')return;const mine=plan,{g,b}=mine,on=()=>view&&plan===mine;mine.error=null;go('gui');await flight;const now=await load();if(!now.ok){mine.error=now.error;if(on())go('loi');return;}
    if(seats().find(s=>s.botId===g.botId)?.da){H.whisper('Thư này sếp đã trả lời ở máy khác, nên không gửi nữa.',6000);if(on()){plan=null;go('thu');}return;}
    const r=await V.post({bot:b,chatId:g.chatId,text:mine.text,quiet:true,req:'thanhviec.'+data.id+'.'+b.id});
    if(!r.ok){mine.error=r.error;if(on())go('loi');else H.whisper('Chưa gửi được cho '+b.name+': '+r.error,7000);return;}
    if(!r.held)window.Dialogue.fly(b.slug);H.whisper('Đã giao cho '+b.name+'.');await write({do:'da',botId:b.id,y:'viec'});if(on()){plan=null;next();go('thu');}
  }
  function news(){
    if(!data)return null;const n=left().length;if(n&&!pending())return {id:'thu.'+data.id,title:'Hộp thư: '+n+' câu',sub:'Mỗi bot một câu thật',go:()=>open('thu')};
    return data.mo&&!data.xem&&!data.thu?{id:'sau.'+data.id,title:'Tổng kết tuần',sub:'Vài dòng và một câu hỏi',go:()=>open()}:null;
  }
  return {open,load,news,get data(){return data;},get step(){return step;}};
})();
