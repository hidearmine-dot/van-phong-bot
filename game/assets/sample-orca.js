'use strict';
/* Orca giả cho bản mở từ file://: nhận tin, bot làm một lúc rồi xong. Không gửi gì đi đâu. */
window.SampleOrca = (() => {
  let state=null,talks=new Map(),timers=[],nextHandoff=0,handIx=0;const seen=new Map();
  const get=()=>{
    const now=Date.now();
    if(!state){state=window.SampleState(now);nextHandoff=now+26000;}
    for(const t of timers.filter(t=>t.at<=now)){timers.splice(timers.indexOf(t),1);t.run(now);}
    state.at=now;state.handoffs=state.handoffs.filter(h=>now-h.at<15000);
    if(now>=nextHandoff)handoff();
    return structuredClone(state);
  };
  function handoff(){
    const now=Date.now(),free=state.bots.filter(b=>['work','rest'].includes(b.state));
    nextHandoff=now+48000;if(free.length<2)return false;
    const from=free[handIx++%free.length],to=free[(handIx+2)%free.length];
    if(from===to)return false;
    state.handoffs.push({from:from.id,to:to.id,title:from.task,at:now});return true;
  }
  async function send({botId,chatId,text,requestId}){
    await new Promise(r=>setTimeout(r,260));
    if(seen.has(requestId))return seen.get(requestId);
    const b=state.bots.find(x=>x.id===botId),now=Date.now();
    if(!b)return {ok:false,accepted:false,error:'Không thấy bot này'};
    const title=text.split('\n')[0].slice(0,70);
    let chat=b.chats.find(c=>c.id===chatId);
    if(chatId==='new'){chat={id:botId+'#n'+now,title,home:false,lastOutcome:null,lastSaid:null};b.chats.splice(1,0,chat);}
    const answered=b.asks.find(a=>a.chatId===chat.id);
    b.asks=b.asks.filter(a=>a!==answered);const said=talk(chat.id);said.push({k:'me',text});
    Object.assign(chat,{running:true,lastActivityAt:now});
    const work={title:answered?answered.title:title,agent:null,startedAt:now,dispatchId:null,chatId:chat.id};
    timers.push({at:now+3500,run(t){b.works.push(work);b.state=b.asks.length?'ask':'work';b.since=t;b.task=work.title;}});
    timers.push({at:now+14000,run(t){
      b.works=b.works.filter(w=>w!==work);Object.assign(chat,{running:false,lastOutcome:'completed',lastActivityAt:t,repliedAt:t});said.push({k:'steps',n:4,bad:0,list:['Đọc tệp','Sửa tệp','Chạy lệnh','Kiểm lại'].map(t=>({t}))},{k:'bot',text:'**Diễn mẫu:** bot thật sẽ trả lời ở đây. Tin của sếp chưa được gửi đi đâu.'});
      b.items.push({number:900+seen.size,title:work.title,status:'done',updatedAt:t,chatId:chat.id,wait:null});
      if(!b.asks.length&&!b.works.length){b.state='rest';b.since=t;}
    }});
    const result={ok:true,accepted:true,chatId:chat.id,error:null};seen.set(requestId,result);return result;
  }
  function talk(id){
    if(!talks.has(id)){const b=state.bots.find(b=>b.chats.some(c=>c.id===id)),c=b.chats.find(c=>c.id===id);talks.set(id,[{k:'me',text:c.title},{k:'steps',n:3,bad:0,list:['Đọc tệp','Sửa tệp','Kiểm lại'].map(t=>({t}))},{k:'bot',text:'Đây là **đoạn chat mẫu**, chưa nối với Orca.\n\n- Việc gần nhất: '+b.task+'\n- Mở bằng `start.cmd` để xem chat thật\n\n| Phím | Để làm gì |\n|---|---|\n| Enter | gửi |\n| Shift+Enter | xuống dòng |\n| Alt+1…9 | đổi bot |'}]);}
    return talks.get(id);
  }
  function chat(id){get();if(/^viec\.mau/.test(id))return {ok:true,at:Date.now(),state:'working',more:false,entries:[{k:'mail',from:'Chat mẹ',subject:'Giao việc mẫu',text:'Đây là việc con mẫu, chưa nối với Orca.'},{k:'steps',n:2,bad:0,list:[{t:'Đọc tệp'},{t:'Sửa tệp',run:true}]}]};const c=state.bots.flatMap(b=>b.chats).find(c=>c.id===id);if(!c)return {ok:false,error:'Không có chat này'};return {ok:true,at:Date.now(),state:c.running?'working':'done',more:false,entries:structuredClone(talk(id))};}
  return {get,chat,send,handoff,open:async()=>({ok:true})};
})();
