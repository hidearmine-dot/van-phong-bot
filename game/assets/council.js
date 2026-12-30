'use strict';
/* Họp quyết: gõ một câu, chọn ba bot, 5 giây hoàn tác, ba ý riêng đặt cạnh nhau, bấm một cái là chốt.
   Chỉ gửi khi sếp bấm. Chữ bot viết luôn hiện như chữ. Họp dở thì mở lại vẫn còn, kể cả ở máy khác. */
window.Council = (() => {
  const H=window.Hud,T=window.Coordination,V=window.Conversation,S=window.OfficeSimulator,C=window.GameCamera,link=window.OrcaLink,{phone}=window.Device,{el,btn}=H,WAIT=5000,PATH='hop-quyet';
  const NOTICE='Đây chưa phải lời duyệt viết mã, đưa lên web, chi tiền hay xoá dữ liệu.',OPEN=['gui','nghi'];
  let data=null,rev=null,at=0,error=null,flight=null,turn=0;const listeners=new Set();
  let busy=false,view=null,step='hoi',timer=0,cau='',ask=null,team=null,swap=0,own='',plan=null,to=null,key='';
  const cut=(s,n)=>(s.length>n?s.slice(0,n-1).trimEnd()+'…':s),bot=id=>T.byId.get(id),name=id=>bot(id)?.name??[...(data?.hop?.ghe??[]),...(team?.ten??[])].find(g=>g.botId===id)?.ten??'Bot';
  const lost=id=>T.link.connected&&T.bots.length>0&&!bot(id),GONE='Bot này không còn trong Orca.',face=id=>bot(id)?H.pic(bot(id)):el('em',null,'?');   // bot bị xoá thì hình đã giao cho người khác: để dấu hỏi
  /* ---- dữ liệu ---- */
  function take(r){at=Date.now();if(!r.ok){error=r.error||'Chưa đọc được sổ họp';return r;}error=null;if(!r.same&&'hop' in r){data=r;rev=r.rev??null;}arrive();listeners.forEach(f=>f());return r;}
  const load=()=>flight??=(async()=>{const mine=turn,r=link.live?await link.get(PATH,{rev}):{ok:true,hop:null,giao:null,nhac:null};return mine===turn?take(r):r;})().finally(()=>{flight=null;});   // đọc trước lúc ghi thì bỏ
  async function write(body){turn++;const r=link.live?await link.put(PATH,body):{ok:false,error:'Bản diễn mẫu không hỏi bot thật'};turn++;if(r.ok&&'hop' in r){rev=null;take(r);}return r;}
  const pending=()=>data?.hop?.ghe.some(g=>OPEN.includes(g.kieu));
  setInterval(()=>{if(!document.hidden&&T.link.connected&&Date.now()-at>(pending()?view?4000:15000:error?15000:60000))load();},1500);T.onChange(()=>{if(!at&&T.link.connected)load();else if(data)arrive();});
  /* ---- mở phòng họp ---- */
  const resume=()=>data?.hop?'cho':data?.giao?'giao':'hoi';
  function open(from=null,text=''){
    if(!T.link.connected){H.whisper('Đang mất kết nối với Orca.');return;}
    if(view)return;clearInterval(timer);plan=null;to=null;own='';team=null;ask=null;key='';if(text)cau=text;step=resume();
    if(from&&step==='cho')H.whisper('Đang có một cuộc họp chưa chốt. Chốt xong rồi đem câu này ra.',6500);
    else if(from){step='hoi';ask={botId:from.b.id,item:from.a.item,question:from.a.question,title:from.a.title};cau=String(from.a.question||from.a.title).slice(0,1100);}
    const mine=view={screen:el('div','tv'),dock:el('div','hopask')};
    H.sheet('quyet',el('div','sheet morning council',view.screen,el('i','gap'),view.dock),()=>{
      if(view!==mine)return;if(['dem','giaodem'].includes(step))H.whisper('Chưa gửi gì cho bot.');clearInterval(timer);view=null;gather();C.focus=null;document.body.classList.remove('hopping');window.Notice?.refresh();});
    document.body.classList.add('hopping');C.shot=null;C.free=null;C.focus=()=>({x:546,y:phone?(innerWidth>innerHeight?700:610):690});
    if(ask)invite();else render();load();
  }
  const seats=()=>data?.hop&&step==='cho'||step==='noi'?data.hop.ghe.map(g=>g.botId):team?.bots??[];
  /* Ba bot ngồi trong phòng họp từ lúc được hỏi tới lúc sếp chốt, nhưng không quá hai giờ. Họp sáng đang mở thì nhường phòng. */
  let sat='';
  function gather(){
    if(H.sheetName==='hop'){sat='';return;}const h=data?.hop,ids=view?seats():h&&Date.now()-h.luc<72e5?h.ghe.map(g=>g.botId):[],l=ids.map(i=>bot(i)?.slug).filter(s=>s&&S.byId.has(s)),k=l.join();
    if(k===sat&&(!k||S.meeting?.actors.length===l.length))return;if(k)S.gather(l);else if(sat)S.adjourn();sat=k;
  }
  const go=s=>{step=s;key='';render();};
  function arrive(){                                // có tin mới từ cầu nối: chỉ vẽ lại chỗ không có ô đang gõ hay đang đếm
    window.Notice?.refresh();if(!view){gather();return;}
    if(step==='hoi'&&data.hop&&!cau.trim()||step==='giao'&&data.hop)step='cho';
    else if(['cho','noi'].includes(step)&&!data.hop){step=data.giao?'giao':'hoi';if(!busy)H.whisper('Cuộc họp này vừa xong ở máy khác.');}
    else if(step==='hoi'&&data.giao&&!cau.trim())step='giao';else if(step==='giao'&&!data.giao)step='het';
    render(true);
  }
  function render(soft=false){
    if(!view)return;const now=JSON.stringify([step,team,swap,[...seats(),data?.giao?.botLo,to].filter(Boolean).map(lost),plan?.error,to,error,['cho','noi','giao'].includes(step)?[data?.hop,data?.giao]:0]);if(now===key)return;const typing=soft&&step==='noi';key=now;gather();
    const y=view.screen.scrollTop;view.screen.replaceChildren(...screen());view.screen.scrollTop=y;if(!typing)view.dock.replaceChildren(...dock());
  }
  /* ---- nửa trên: câu hỏi và ba ý ---- */
  const chatBtn=g=>btn('peek',()=>{H.closeSheet();H.openBot(bot(g.botId)?.slug,{chat:g.chatId});},'Mở chat');
  function card(g){
    const b=bot(g.botId),dead=g.kieu==='khongcon'||lost(g.botId),n=name(g.botId),head=(t)=>el('b',null,n+(t?' '+t:'')),tag=g.nguoc?el('em','nay','Nói ngược'):null,line=(t,s)=>el('p',null,el('i',null,t),s);
    const out=g.kieu==='y'?[head(),tag,el('strong',null,g.chon),line('Vì sao: ',g.vi),line('Đổi ý nếu: ',g.doi)]
      :g.kieu==='tho'?[head(),tag,...g.dong.map(t=>el('p',null,t)),el('small',null,'Trả lời không theo mẫu nên chỉ hiện mấy dòng đầu.'),b?chatBtn(g):null]
      :dead?[head(),tag]
      :g.kieu==='loi'?[head('chưa nhận được câu hỏi'),tag,el('p','bad',g.loi),g.lai?btn('peek',async e=>{e.target.disabled=true;const r=await write({do:'lai',id:data.hop.id,botId:g.botId});if(!r.ok){H.whisper('Chưa gửi lại được: '+r.error);key='';render();}},'Gửi lại'):null]
      :[head(),tag,el('p','wait',{gui:'Đang gửi câu hỏi…',nghi:'Đang nghĩ…',cham:'Hơn 10 phút chưa xong. Sếp chốt luôn cũng được.',hoi:'Đang hỏi lại hoặc xin phép, sếp xem trong chat.',mat:'Không đọc được chat này nữa.'}[g.kieu]??g.loi),g.chatId&&!OPEN.includes(g.kieu)?chatBtn(g):null];
    if(dead)out.push(el('p','bad',GONE+(['y','tho'].includes(g.kieu)?' Ý này viết trước khi bot bị xoá.':' Không đợi ý này nữa.')));
    return el('article','y '+(g.nguoc?'nguoc ':'')+'is-'+(dead?'khongcon':g.kieu),face(g.botId),el('div',null,...out.filter(Boolean)));
  }
  function screen(){
    const h=data?.hop;
    if(['cho','noi'].includes(step)&&h)return [el('h2',null,h.cau),el('div','ys',...h.ghe.map(card))];
    if(/^giao/.test(step)&&data?.giao)return [el('h2',null,'Đã chốt'),el('p','hopline',el('span',null,data.giao.quyet)),el('p','again','Hai tuần nữa họp sáng sẽ hỏi lại: đúng hay sai.')];
    if(step==='het')return [el('h2',null,'Xong rồi'),el('p','again','Hai tuần nữa họp sáng sẽ hỏi lại quyết định này đúng hay sai.')];
    return [el('h2',null,'Họp quyết'),el('p','again',step==='hoi'?'Ba bot trả lời riêng, không thấy ý nhau. Một bot có vai nói ngược.':cau)];
  }
  /* ---- nửa dưới: việc sếp cần bấm ---- */
  function area(value,holder,label,on,submit){
    const t=el('textarea');t.value=value;t.maxLength=1100;t.placeholder=holder;t.setAttribute('aria-label',label);t.oninput=()=>on(t.value);
    t.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'&&!e.shiftKey&&!phone){e.preventDefault();submit();}};if(!phone)requestAnimationFrame(()=>t.focus());return t;
  }
  const sending=(title,text,again)=>[el('h3',null,title),el('blockquote',null,text),...(/dem$/.test(step)?[el('div','count',el('i'),btn('undo',undo,'Hoàn tác'))]:/loi$/.test(step)?[el('p','fault',plan.error),el('div','acts',btn('go',again,'Gửi lại'),btn('',undo,'Quay lại'))]:[])];
  function dock(){
    const h=data?.hop,bad=error||data?.loi?[el('p','fault',error??data.loi)]:[];
    if(step==='hoi'){
      const next=btn('go',()=>invite(),'Chọn người trả lời'),t=area(cau,'Ví dụ: tuần tới dồn sức cho dự án nào?','Câu cần quyết',v=>{cau=v;next.disabled=!cau.trim();},()=>{if(cau.trim())next.click();});next.disabled=!cau.trim();
      return [...bad,el('h3',null,'Sếp đang phân vân chuyện gì?'),t,el('div','acts',next)];
    }
    if(step==='tim')return [el('h3',null,'Đang xem bot nào hợp chuyện này…')];
    if(step==='bot')return [el('h3',null,'Thay '+name(team.bots[swap])+' bằng ai?'),el('div','team',...H.sorted().filter(b=>!team.bots.includes(b.id)).map(b=>H.face(b,()=>{if(team.nguoc===team.bots[swap])team.nguoc=b.id;team.bots[swap]=b.id;team.ten.push({botId:b.id,ten:b.name});go('ba');}))),el('div','acts',btn('',()=>go('ba'),'Quay lại'))];
    if(step==='ba'){
      const says=el('details',null,el('summary',null,'Xem tin sẽ gửi'),el('blockquote',null,team.tin+'\n\nBot nói ngược nhận thêm một dòng:\n'+team.tinNguoc.split('\n').find(l=>/nói ngược/.test(l))));
      return [el('div','trio',...team.bots.map((id,i)=>{const b=bot(id),no=team.nguoc===id;return el('div',(no?'nguoc':'')+(b?'':' trong'),btn('who',()=>{swap=i;go('bot');},face(id),el('b',null,name(id)),el('small',null,b?'Đổi người':'Không còn, chọn người khác')),btn('role',()=>{team.nguoc=id;go('ba');},no?'✓ Nói ngược':'Cho nói ngược'));})),
        says,el('div','acts cost',el('p',null,'Hỏi 3 bot, tốn khoảng 3 lượt trả lời.'),btn('',()=>{team=null;ask=null;go('hoi');},'Sửa câu hỏi'),Object.assign(btn('go',ready,'Hỏi 3 bot'),{disabled:team.bots.some(lost)}))];
    }
    if(['dem','gui','loi'].includes(step))return sending(step==='dem'?'Sắp hỏi '+team.bots.map(name).join(', '):step==='gui'?'Đang gửi…':'Chưa gửi được',cau,commit);
    if(step==='noi'){const ok=btn('go',()=>settle({noi:own}),'Chốt'),t=area(own,'Tôi quyết là…','Quyết định của sếp',v=>{own=v;ok.disabled=!own.trim();},()=>{if(own.trim())ok.click();});ok.disabled=!own.trim();return [t,el('div','acts',ok,btn('',()=>go('cho'),'Quay lại'))];}
    if(step==='cho'&&h){
      const by=new Map();for(const g of h.ghe)if(g.kieu==='y'||g.kieu==='tho'){const t=g.kieu==='y'?g.chon:'Theo ý '+name(g.botId),k=t.toLowerCase().replace(/[.\s]+$/,'');by.set(k,{t,ids:[...(by.get(k)?.ids??[]),g.botId]});}
      const say=btn('',()=>go('noi'),el('span',null,'Để tôi nói'),el('small',null,'Gõ hoặc đọc một câu')),drop=btn('quiet',async()=>{if(drop.dataset.sure){busy=true;const r=await write({do:'bo',id:h.id});busy=false;if(r.ok)H.closeSheet();else H.whisper('Chưa bỏ được: '+r.error);return;}drop.dataset.sure=1;drop.textContent='Bỏ thật? Không ghi lại gì';},'Bỏ cuộc họp này');
      return [...bad,el('h3',null,h.chot?h.n?'Sếp chọn theo ý nào?':'Chưa bot nào trả lời được':'Đang đợi ba bot, xong '+h.n+'/3'),h.chot?null:el('p','to','Sếp cứ làm việc khác. Có ý rồi game sẽ báo.'),
        el('div','picks',...(h.chot?[...by.values()].map(v=>btn('',()=>settle({theo:v.ids}),el('span',null,cut(v.t,80)),el('small',null,v.ids.map(name).join(', ')))):[]),say),drop].filter(Boolean);
    }
    if(/^giao/.test(step)&&(data?.giao||plan)){
      const g=data?.giao,b=bot(to??g?.botLo);
      if(step==='giaobot')return [el('h3',null,'Giao cho ai?'),el('div','team',...H.sorted().map(b=>H.face(b,()=>{to=b.id;go('giao');}))),el('div','acts',btn('',()=>go('giao'),'Quay lại'))];
      if(step!=='giao')return sending(step==='giaodem'?'Sắp gửi cho '+plan.b.name:step==='giaogui'?'Đang gửi cho '+plan.b.name+'…':'Chưa gửi được',plan.text,hand);
      const end=async d=>{if(d==='khoi')step='het';const r=await write({do:d,id:g.id});if(!r.ok){H.whisper('Chưa ghi được: '+r.error);return;}if(d==='khoi')H.closeSheet();};
      return [...bad,el('h3',null,b?'Báo cho '+b.name+' làm theo?':'Báo cho bot nào làm theo?'),el('div','acts',b?btn('go',()=>handReady(b),'Gửi cho '+b.name):null,btn(b?'':'go',()=>go('giaobot'),b?'Người khác':'Chọn bot'),btn('',()=>end('khoi'),'Chỉ ghi lại'),btn('',()=>end('mo'),'Chọn lại ý'))];
    }
    return [el('div','acts',btn('go',()=>H.closeSheet(),'Tan họp'))];
  }
  /* ---- bấm nút ---- */
  async function invite(){
    go('tim');const r=await write({do:'goi',cau,...(ask?{ask}:{})});if(!view||step!=='tim')return;if(!r.ok){H.whisper(r.error,6000);ask=null;go('hoi');return;}
    team={ten:r.bots.filter(bot).map(i=>({botId:i,ten:bot(i).name})),bots:r.bots.filter(bot),nguoc:r.nguoc,tin:r.tin,tinNguoc:r.tinNguoc};if(team.bots.length<3){H.whisper('Chưa đủ ba bot để họp.');go('hoi');return;}go('ba');
  }
  function count(run){
    const end=performance.now()+WAIT,mine=step;clearInterval(timer);
    timer=setInterval(()=>{if(step!==mine){clearInterval(timer);return;}const left=end-performance.now(),u=view?.dock.querySelector('.undo');if(u)u.textContent='Hoàn tác ('+Math.max(1,Math.ceil(left/1000))+')';if(left<=0){clearInterval(timer);run();}},120);
  }
  function undo(){clearInterval(timer);const s=/^giao/.test(step)?'giao':'ba';plan=null;go(s);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&view&&['dem','giaodem'].includes(step)){undo();H.whisper('Chưa gửi, vì sếp vừa rời trang.');}});
  function ready(){if(step!=='ba')return;plan={id:crypto.randomUUID()};go('dem');count(commit);}
  async function commit(){
    if(!plan||step==='gui')return;const mine=plan;plan.error=null;go('gui');const r=await write({do:'hoi',id:mine.id,cau,bots:team.bots,nguoc:team.nguoc,...(ask?{ask}:{})}),on=view&&plan===mine;
    if(!r.ok){mine.error=r.unsure?'Mất mạng giữa chừng, chưa rõ đã gửi chưa. Bấm Gửi lại sẽ không hỏi hai lần.':r.error;if(on)go('loi');else H.whisper('Chưa hỏi được ba bot: '+mine.error,7000);return;}
    if(r.ban){H.whisper('Máy khác vừa mở một cuộc họp. Chốt cuộc đó trước nhé.',6500);if(on){plan=null;go('cho');}return;}
    cau='';ask=null;plan=null;team=null;if(on)go(resume());else H.whisper('Đã hỏi ba bot. Có ý rồi game sẽ báo.');
  }
  async function settle(pick){
    if(busy||!data?.hop)return;busy=true;const r=await write({do:'chot',id:data.hop.id,...pick});busy=false;
    if(!r.ok){H.whisper('Chưa chốt được: '+r.error,6000);return;}if(r.truoc)H.whisper('Máy khác đã chốt trước, giữ quyết định đó.',6000);own='';to=null;if(view)go(resume());
  }
  function handReady(b){                             // từ một câu đang chờ thì trả lời thẳng câu đó, không thì nhắn vào chat chính
    const g=data.giao,a=g.ask?.botId===b.id?T.openAsks(b).find(a=>a.item===g.ask.item&&a.question===g.ask.question):null,chat=a?T.chatOf(b,a.chatId):T.homeChat(b);if(!chat){H.whisper(b.name+' chưa có chat nào để nhận tin.');return;}
    plan={g,b,a,chatId:chat.id,text:(a?g.quyet:'Tôi đã quyết: '+g.quyet+'\nChuyện này: '+cut(g.cau,400)+'\nBạn làm tiếp phần của mình theo hướng đó.')+'\n'+NOTICE+window.Receiving.guLine()};go('giaodem');count(hand);
  }
  async function hand(){
    if(!plan||step==='giaogui')return;const mine=plan,{g,b}=mine;mine.error=null;go('giaogui');const on=()=>view&&plan===mine;
    await flight;const now=await load();if(!now.ok){mine.error=now.error;if(on())go('giaoloi');return;}
    if(data?.giao?.id!==g.id){H.whisper('Việc này sếp đã xử lý ở máy khác, nên không gửi nữa.',6000);if(on()){plan=null;go('het');}return;}
    const r=await V.post({bot:b,chatId:mine.chatId,text:mine.text,quiet:true,...(mine.a?{ask:mine.a}:{}),req:'quyet.'+g.id+'.'+b.id});
    if(!r.ok){mine.error=r.error;if(on())go('giaoloi');else H.whisper('Chưa gửi được cho '+b.name+': '+r.error,7000);return;}
    if(!r.held)window.Dialogue.fly(b.slug);H.whisper(r.held?b.name+' đang bận: tin đang giữ, xong việc sẽ gửi.':'Đã gửi quyết định cho '+b.name+'.');
    await write({do:'gui',id:g.id,botId:b.id});if(on()){plan=null;go('het');}
  }
  /* ---- chỗ đứng ở nơi khác: họp sáng, thẻ báo ---- */
  const door=()=>btn('door',()=>open(),data?.hop?'Đang họp quyết: '+data.hop.n+'/3 ý đã về. Xem':'Có chuyện khó chọn? Đem ra họp, hỏi 3 bot');
  let asked=0;
  function reminder(redraw){
    const d=data?.nhac;if(!d)return [];const days=Math.round((Date.now()-d.luc)/864e5),say=async y=>{if(asked)return;asked=1;const r=await write({do:'ket',id:d.id,y});asked=0;H.whisper(r.ok?y==='chua'?'Hai tuần nữa hỏi lại.':'Đã ghi vào sổ quyết định.':'Chưa ghi được: '+r.error);redraw();};
    return [el('div','hopline ask2',el('b','todo','Nhìn lại'),el('span',null,(days>=13&&days<=15?'Hai tuần':days+' ngày')+' trước sếp chốt: "'+cut(d.quyet,110)+'". Đúng hay sai?'),el('div',null,btn('',()=>say('dung'),'Đúng'),btn('',()=>say('sai'),'Sai'),btn('',()=>say('chua'),'Chưa rõ')))];
  }
  const news=()=>{const h=data?.hop;return h&&!pending()?{id:'hop.'+h.id,title:h.n?(h.n===3?'Ba':h.n===2?'Hai':'Một')+' ý đã về':'Họp quyết bị vướng',sub:h.n?'Sếp chọn một ý là xong':'Bot chưa trả lời được',go:()=>open()}:null;};
  return {open,load,door,reminder,news,fromAsk:(b,a)=>open({b,a}),onChange(f){listeners.add(f);},get data(){return data;},get step(){return step;}};
})();
