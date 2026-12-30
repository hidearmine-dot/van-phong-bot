'use strict';
/* Dữ liệu dự án từ cầu nối: các quầy ở Phòng sản phẩm, ba dòng họp sáng, việc số một. Không cất số kết quả xuống máy. */
window.Projects = (() => {
  const T=window.Coordination,link=window.OrcaLink,{phone}=window.Device,listeners=new Set(),EVERY=phone?90000:60000;
  let data=null,rev=null,error=null,at=0,flight=null;
  const emit=()=>listeners.forEach(f=>f(data));
  const take=r=>{at=Date.now();if(r.ok){error=null;if(!r.same){data=r;rev=r.rev??null;}}else error=r.error||'Chưa đọc được dự án';emit();return r;};
  const load=()=>flight??=(link.live?link.projects(rev):Promise.resolve(window.SampleProjects())).then(take).finally(()=>{flight=null;});
  const tick=()=>{if(!document.hidden&&T.link.connected&&Date.now()-at>(error?15000:EVERY))load();};
  setInterval(tick,3000);T.onChange(()=>{if(!at&&T.link.connected)load();});
  async function write(body){
    if(!link.live){window.SampleProjects.write(body);return load();}
    const r=await link.projectsWrite(body);if(r.ok)rev=null;return r.ok?take(r):r;
  }
  const byId=id=>data?.duAn.find(p=>p.id===id)??null,num=v=>v.toLocaleString('vi-VN',{maximumFractionDigits:2});
  /* Đi tới đúng việc: chat (kèm câu đang hỏi), trang bản sửa trên GitHub, hoặc tấm dự án. */
  function go(t){
    if(!t)return;const H=window.Hud;
    if(t.kind==='url'){if(!/^https:\/\//.test(t.url))return;const a=document.createElement('a');a.href=t.url;a.target='_blank';a.rel='noopener noreferrer';a.click();return;}
    if(t.kind==='project'){window.ProjectCard.card(t.project);return;}
    const b=T.byId.get(t.botId);if(!b){H.whisper('Chưa thấy bot giữ việc này.');return;}
    const ask=t.item!=null?b.asks.find(a=>a.item===t.item):null,chat=ask?.chatId??t.chatId;H.openBot(b.slug,chat?{chat,...(ask?{ask}:{})}:{});
  }
  const nameOf=id=>T.byId.get(id)?.name??'bot';
  return {load,write,byId,num,go,nameOf,onChange(f){listeners.add(f);},get data(){return data;},get error(){return error;}};
})();
