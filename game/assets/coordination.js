'use strict';
/* Ruột điều phối: ai chờ sếp, gửi việc một lần duy nhất, theo dõi việc đã giao, bảng việc 4 cột. */
window.Coordination = (() => {
  const link=window.OrcaLink,mode=link.live?'live':'sample',HOLD=90000;
  let bots=[],rooms=[],byId=new Map();   // rooms: chat của dự án, cùng khuôn với bot nhưng không vào danh sách bot
  const office={ten:document.title,bien:document.title.toLocaleUpperCase('vi'),ngan:document.title},NAME=document.querySelector('meta[name=apple-mobile-web-app-title]');   // tên văn phòng: van-phong.json
  let lead=null;
  const listeners=new Set(),answered=new Map(),flying=new Set();
  const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('van-phong-'+mode+'-'+k));localStorage.setItem('van-phong-'+mode+'-'+k,JSON.stringify(v));}catch{return null;}};
  const drafts=(link.live&&store('drafts'))||{};let sent=(link.live&&store('sent'))||[];
  const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}return (a>>>0).toString(36)+(b>>>0).toString(36)+s.length;};   // sổ trên máy không chứa chữ của tin
  const requests=new Map((link.live&&store('requests'))||[]),keepRequests=()=>{if(link.live)store('requests',[...requests].slice(-40));};
  const slugOf=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase().trim();
  const arr=v=>Array.isArray(v)?v:[];
  const emit=()=>listeners.forEach(f=>f());
  const chief=()=>bots.find(b=>b.slug===lead)??null;   // người chia việc, chỉ có khi khai trong cấu hình
  const askKey=(b,a)=>b.id+'|'+a.item+'|'+a.version+'|'+(a.question||a.title);
  const held=chatId=>link.hang.giu.filter(m=>m.chatId===chatId),mineHeld=(b,a)=>a.item!=null&&link.hang.giu.find(m=>m.botId===b.id&&m.item===a.item&&['giu','gui'].includes(m.state));   // câu đã có trả lời đang giữ
  const answeredAt=(b,a)=>{if(mineHeld(b,a))return Date.now();const t=answered.get(askKey(b,a));return t&&Date.now()-t<HOLD?t:0;};
  const openAsks=b=>b.asks.filter(a=>!answeredAt(b,a)),freshAsks=b=>openAsks(b).filter(a=>!a.old);
  const oldAsks=()=>bots.flatMap(b=>openAsks(b).filter(a=>a.old).map(a=>({b,a}))).sort((x,y)=>(y.a.since??0)-(x.a.since??0));   // chờ quá 3 ngày: chồng Việc cũ
  const waiting=()=>bots.filter(b=>b.state==='ask'&&(freshAsks(b).length||!b.asks.length)).sort((a,b)=>(b.since??0)-(a.since??0));  // mới hỏi đứng trước
  const chatOf=(b,id)=>b.chats.find(c=>c.id===id);
  /* việc con: tìm theo mã phiên, hoặc mã việc khi chưa biết phiên */
  const kidOf=(b,id)=>b.kids.find(k=>k.id===id||'viec.'+k.dispatchId===id)??null,kidsOf=(b,chatId)=>b.kids.filter(k=>k.parent===chatId);
  const homeChat=b=>b.chats.find(c=>c.home)??b.chats[0];
  const activeChat=b=>{
  const busy=b.works.map(w=>chatOf(b,w.chatId)).find(Boolean)??b.chats.find(c=>c.running);
    return busy??[...b.chats].sort((x,y)=>(y.lastActivityAt??0)-(x.lastActivityAt??0))[0];
  };
  const ago=t=>{
    if(!t)return '';const m=Math.max(0,Math.floor((Date.now()-t)/60000));
    return m<1?'vừa xong':m<60?m+' phút':m<1440?Math.floor(m/60)+' giờ'+(m%60&&m<600?' '+m%60+' phút':''):Math.floor(m/1440)+' ngày';
  };
  const failed=v=>/fail|error|crash|lỗi/i.test(v??''),finished=v=>/done|complete|success|closed|succeed|xong|ok/i.test(v??'');
  link.onChange((data)=>{
    if(data){
      if(data.congTy){Object.assign(office,data.congTy);if(NAME)NAME.content=office.ngan;}lead=data.truongNhom??null;
      bots=arr(data.bots).map(b=>({...b,slug:b.slug??b.id,fullName:b.name,name:b.ten||b.name||b.id,state:['ask','err','work','wait','rest'].includes(b.state)?b.state:'unknown',
        asks:arr(b.asks),works:arr(b.works),items:arr(b.items),
        chats:arr(b.chats).map(named),closed:arr(b.closed).map(c=>({...named(c),...(c.home?{title:'Chat chính cũ'}:{})})),
        kids:b.kids?arr(b.kids):arr(b.works).map((w,i)=>({id:'viec.mau'+i+b.id,parent:w.chatId,title:w.title,agent:w.agent??'claude',state:w.idle?'wait':'run',startedAt:w.startedAt,open:false}))}));
      rooms=arr(data.duAnChat).map(r=>({...r,room:true,slug:r.id,fullName:r.name,state:'rest',since:null,task:null,paused:false,works:[],items:[],chats:arr(r.chats).map(named),closed:arr(r.closed).map(named),kids:arr(r.works).map(k=>({...k,parent:null})),
        asks:arr(r.chats).filter(c=>c.waiting).map(c=>({item:null,title:c.title,version:null,chatId:c.id,since:c.lastActivityAt,comment:'',question:'Chat này đang chờ bạn trong Orca.',options:[],recommended:null}))}));
      byId=new Map([...bots,...rooms].map(b=>[b.id,b]));released();track();
    }
    emit();
  });
  function named(c){return {...c,title:c.home&&/^home$/i.test(c.title??'Home')?'Chat chính':c.title||'Chưa đặt tên'};}
  const STAGE={sent:'Đã nhận',work:'Đang làm',ask:'Đang chờ sếp',done:'Xong',err:'Lỗi'};
  /* Tin rời hàng giữ, từ máy nào bấm cũng vậy: lúc này mới tính là đã giao */
  const out=new Set(sent.map(j=>j.req).filter(Boolean));
  function released(){
    for(const m of link.hang.gui){
      if(out.has(m.id))continue;const b=byId.get(m.botId);if(!b)continue;out.add(m.id);if(b.room)continue;
      const a=m.item!=null&&b.asks.find(a=>a.item===m.item);if(a&&Date.now()-m.at<HOLD)answered.set(askKey(b,a),m.at);
      if(!kidOf(b,m.chatId)){sent.unshift({req:m.id,botId:b.id,name:b.name,chatId:m.chatId,chat:chatOf(b,m.chatId)?.title??'',text:m.text||'Ảnh, video sếp gửi',at:m.at,stage:'sent',changed:m.at,answer:m.item!=null});save();}
    }
  }
  function track(){
    let changed=false;
    for(const j of sent){
      if(j.stage==='done'||j.stage==='err')continue;
      const b=byId.get(j.botId),c=b&&chatOf(b,j.chatId);if(!b)continue;
      let next=j.stage;
      if(b.asks.some(a=>a.chatId===j.chatId&&(a.since??0)>j.at&&!answeredAt(b,a)))next='ask';
      else if(c?.running||b.works.some(w=>w.chatId===j.chatId)){next='work';j.started=true;}
      else if(c&&(c.lastActivityAt??0)>j.at&&(j.started||finished(c.lastOutcome)||failed(c.lastOutcome))&&Date.now()-j.at>4000)next=failed(c.lastOutcome)?'err':'done';
      if(next!==j.stage){j.stage=next;j.changed=Date.now();changed=true;}
    }
    if(changed)save();
  }
  function save(){sent=sent.slice(0,30);if(link.live)store('sent',sent.map(j=>({...j,text:''})));}
  const draft=key=>drafts[key]??'';
  function setDraft(key,text){if(text)drafts[key]=text;else delete drafts[key];if(link.live)store('drafts',drafts);}
  /* Khoá chống gửi trùng: cùng nơi nhận + cùng nội dung chưa thành công thì dùng lại requestId. */
  async function deliver({bot,chatId,text,ask=null,files=[],now=false,req=null}){
    const body=text.trim();if(!body&&!files.length)return {ok:false,error:'Tờ giấy còn trống'};
    if(!link.status.connected)return {ok:false,error:'Đang mất kết nối với Orca, chưa gửi được'};
    if(ask&&ask.item==null&&link.live)return {ok:false,error:'Câu này phải trả lời trong Orca'};
    if(ask&&answeredAt(bot,ask))return {ok:false,duplicate:true,error:'Câu này sếp đã trả lời rồi'};
    const lock=ask?askKey(bot,ask):bot.id+'|'+chatId+'|'+body+'|'+files.join()+(now?'|now':'');
    if(flying.has(lock))return {ok:false,duplicate:true,error:'Đang gửi'};
    const rk=hash(lock+'|'+body+(files.length||now?'|'+files.join()+'|'+now:'')+(req?'|'+req:''));if(req)requests.set(rk,req);if(!requests.has(rk))requests.set(rk,crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));
    keepRequests();flying.add(lock);emit();
    const r=await link.send({botId:bot.id,chatId,text:body,requestId:requests.get(rk),...(files.length?{files}:{}),...(now?{now}:{}),...(ask?.item!=null?{item:ask.item}:{})});
    flying.delete(lock);
    if(r.ok){
      const req=requests.get(rk);if(!r.held)out.add(req);requests.delete(rk);keepRequests();
      if(ask&&!r.held)answered.set(lock,Date.now());
      const chat=chatOf(bot,r.chatId??chatId);
      if(!bot.room&&!kidOf(bot,chatId)&&!r.held)sent.unshift({req,botId:bot.id,name:bot.name,chatId:r.chatId??chatId,chat:chatId==='new'?'Chat mới':chat?.title??'',text:body||'Ảnh, video sếp gửi',at:Date.now(),stage:'sent',changed:Date.now(),answer:!!ask});save();
    }
    if(r.dryRun)r.error='Cầu nối đang chạy thử: CHƯA gửi gì cho bot. Chữ vẫn còn nguyên trên giấy.';
    emit();return r;
  }
  const running=b=>b.kids?.length?b.kids.filter(k=>k.state==="run").length:b.works.filter(w=>!w.idle).length;
  const busy=(bot,ask)=>flying.has(ask?askKey(bot,ask):'');
  function board(){
    const now=Date.now(),cols={ask:[],work:[],wait:[],done:[]},used=new Set();
    const add=(col,b,title,at,extra={})=>{const k=b.id+'|'+title;if(used.has(k))return;used.add(k);cols[col].push({bot:b,title:title||'Chưa có tên việc',at,...extra});};
    for(const b of bots){
      for(const a of b.asks)add('ask',b,a.question||a.title,a.since??b.since,{answered:!!answeredAt(b,a),chatId:a.chatId,ask:a,old:!!a.old});
      if(b.state==='ask'&&!b.asks.length)add('ask',b,b.task,b.since);
      if(b.state==='err')add('ask',b,b.task,b.since,{error:true});
      for(const w of b.works)add(w.idle?'wait':'work',b,w.title,w.startedAt,{chatId:w.chatId,agent:w.agent});
      if(b.state==='work'&&!b.works.length)add('work',b,b.task,b.since);
      for(const i of b.items){
        if(finished(i.status)){if(now-(i.updatedAt??0)<864e5)add('done',b,i.title,i.updatedAt,{chatId:i.chatId});}
        else if(/wait|block|pending|hold|đợi/i.test(i.status??'')||i.wait)add('wait',b,i.title,i.updatedAt,{chatId:i.chatId,why:typeof i.wait==='string'?i.wait:i.wait?.reason??i.wait?.title??null});
      }
      if(b.state==='wait'&&!b.items.length)add('wait',b,b.task,b.since);
    }
    for(const j of sent)if(j.stage==='done'&&now-j.changed<864e5){const b=byId.get(j.botId);if(b)add('done',b,(j.text||'Việc sếp giao ở '+(j.chat||'chat')).split('\n')[0],j.changed,{chatId:j.chatId});}
    for(const k of ['ask','work','wait'])cols[k].sort((a,b)=>(a.at??0)-(b.at??0));cols.ask.reverse();cols.done.sort((a,b)=>(b.at??0)-(a.at??0));
    return cols;
  }
  return {office,chief,running,askKey,freshAsks,oldAsks,onChange(f){listeners.add(f);},waiting,openAsks,answeredAt,homeChat,activeChat,chatOf,held,mineHeld,kidOf,kidsOf,ago,deliver,busy,draft,setDraft,board,track,STAGE,norm:slugOf,
    get handoffs(){return link.latest?.handoffs??[];},get bots(){return bots;},get byId(){return byId;},get sent(){return sent;},get rooms(){return rooms;},bySlug:s=>bots.find(b=>b.slug===s)??rooms.find(b=>b.slug===s),get link(){return link.status;},live:link.live};
})();
