'use strict';
/* Cổng nối Orca. http: gọi API của chương trình cầu nối; file:// : dùng dữ liệu mẫu.
   Không giữ cảnh cũ như đang thật: mất liên lạc là báo ngay. */
window.OrcaLink = (() => {
  const live=/^https?:$/.test(location.protocol),{phone,remote}=window.Device;
  const DEAD=remote?'Không nối được với máy ở công ty':'Chương trình cầu nối không chạy';
  const listeners=new Set(),status={live,connected:!live,lostAt:null,error:null,lastGood:null,fetched:0,far:false};
  let hang={rev:0,giu:[],gui:[]};              // tin cầu nối đang giữ, chưa đưa cho Orca
  const takeHang=h=>{if(!(h?.rev>=hang.rev)||!Array.isArray(h.giu)||!Array.isArray(h.gui))return false;const news=h.rev!==hang.rev;hang=h;return news;};
  let latest=null,failures=0,timer=0,turn=0,rev=null;
  const url=path=>{if(path instanceof URL)return path;const u=new URL('api/'+path,location.href);u.search=location.search;return u;};
  async function call(path,body,ms){
    const stop=new AbortController(),t=setTimeout(()=>stop.abort(),ms);
    try{
      const r=await fetch(url(path),{method:body?'POST':'GET',cache:'no-store',signal:stop.signal,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
      let data=null;try{data=await r.json();}catch{}
      if(r.status===401&&data?.unpaired){location.replace('/ghep');throw Object.assign(new Error('Máy này chưa được ghép'),{definite:true});}   // máy vừa bị gỡ trên máy tính
      if(!r.ok)throw Object.assign(new Error(data?.error||(remote&&r.status>500?'Chương trình cầu nối trên máy tính chưa chạy':'Cầu nối trả lỗi '+r.status)),{definite:r.status<500,far:remote&&!data});
      if(!data)throw new Error('Cầu nối trả về dữ liệu không đọc được');
      return data;
    }catch(e){if(e instanceof TypeError||e.name==='AbortError')e.far=true;throw e;}finally{clearTimeout(t);}
  }
  const emit=()=>listeners.forEach(f=>f(latest,status));
  function lose(message,far=false){
    if(status.connected||!status.lostAt)status.lostAt=status.lastGood??Date.now();
    status.connected=false;status.error=message;status.far=far;emit();
  }
  async function poll(){
    clearTimeout(timer);const mine=++turn;if(phone&&document.hidden)return;      // điện thoại tắt màn hình thì thôi hỏi
    let wait=phone?5000:2500;const back=phone&&Date.now()-(status.lastGood??0)>20000;   // vừa mở lại sau lúc lâu: không để cảnh cũ trông như đang thật
    try{
      let data=live?await query('state',{rev},back?9000:15000):window.SampleOrca.get();if(mine!==turn)return;
      if(data.same&&latest)data={...latest,at:data.at};else rev=data.ok===false?null:data.rev??null;
      if(!Array.isArray(data.bots))throw new Error('Dữ liệu từ Orca thiếu danh sách bot');
      if(data.ok===false){if(data.downSince)status.lastGood=data.downSince;failures=9;throw new Error(data.error||'Orca không trả lời');}
      if(live&&data.at&&Date.now()-data.at>90000){status.lastGood=data.at;failures=9;throw new Error('Dữ liệu từ Orca đã cũ');}
      failures=0;latest=data;takeHang(data.hang);Object.assign(status,{connected:true,lostAt:null,error:null,lastGood:data.at??Date.now()});status.fetched++;emit();
    }catch(e){
      if(mine!==turn)return;failures++;wait=failures<2?900:phone?5000:3000;
      if(failures>=2||!latest||back)lose(navigator.onLine===false&&remote?'Điện thoại đang mất mạng':e.name==='AbortError'?(remote?'Máy ở công ty không trả lời':'Orca trả lời quá lâu'):e instanceof TypeError?(remote?'Máy tính có thể đang tắt hoặc điện thoại chưa bật Tailscale':DEAD):e.message,!!(remote&&e.far));
    }
    if(!live)wait=1000;
    timer=setTimeout(poll,wait);
  }
  // Trả {ok,accepted,chatId,error,unsure}. unsure = không biết tin đã tới chưa; gửi lại cùng requestId thì không trùng.
  async function send(message){
    try{
      const r=live?await call('send',message,30000):await window.SampleOrca.send(message);if(takeHang(r.hang)&&latest)emit();
      if(!r.ok||r.accepted===false)return {...r,ok:false,error:r.error||'Orca chưa nhận tin này'};
      setTimeout(poll,live?600:0);return r;
    }catch(e){
      return {ok:false,unsure:!e.definite,error:e.definite?e.message:(e.far&&remote?DEAD+'. ':'')+'Chưa chắc tin đã tới. Bấm gửi lại, bot sẽ không nhận hai lần.'};
    }
  }
  /* Hàng giữ: gui (gửi luôn) | het (gửi hết luôn) | sua | bo. Không bao giờ ném lỗi. */
  async function queue(body){
    try{const r=await call('hang',body,45000);if(takeHang(r.hang)&&latest)emit();return r;}
    catch(e){return {ok:false,unsure:!e.definite,error:e.definite?e.message:'Mất kết nối nên chưa rõ đã xong chưa. Xem lại hàng rồi bấm lần nữa, bot sẽ không nhận hai lần.'};}
  }
  /* Tải một tệp lên máy tính, có tiến độ. Không bao giờ ném lỗi. */
  function upload(blob,params,step,signal){
    return new Promise(done=>{
      const x=new XMLHttpRequest(),u=url('upload');for(const [k,v] of Object.entries(params))if(v!=null)u.searchParams.set(k,v);
      const end=r=>{signal?.removeEventListener('abort',stop);done(r);},stop=()=>x.abort(),lost={ok:false,error:remote?'Mất kết nối với máy ở công ty khi đang tải lên':'Mất kết nối khi đang tải lên'};
      if(signal?.aborted)return done({ok:false,error:'Đã bỏ'});signal?.addEventListener('abort',stop);
      x.open('POST',u);x.responseType='json';x.setRequestHeader('content-type','application/octet-stream');
      x.upload.onprogress=e=>{if(e.lengthComputable)step?.(e.loaded/e.total);};x.onerror=()=>end(lost);x.onabort=()=>end({ok:false,error:'Đã bỏ'});
      x.onload=()=>{if(x.status===401&&x.response?.unpaired)location.replace('/ghep');end(x.response?.ok?x.response:x.response??lost);};x.send(blob);
    });
  }
  const unattach=id=>call('unattach',{id},15000).catch(()=>({ok:false}));
  const mediaUrl=(id,small,dl)=>'api/media?id='+encodeURIComponent(id)+(small?'&v=thumb':'')+(dl?'&dl=1':'');
  const fileUrl=(id,dl)=>'api/file?id='+encodeURIComponent(id)+(dl?'&dl=1':''),pageUrl=(id,flow)=>'api/page?id='+encodeURIComponent(id)+(flow?'&flow=1':''),shotUrl=id=>'api/shot?id='+encodeURIComponent(id);   // tệp bot nhắc tới trong chat
  const soft=(path,params,ms)=>query(path,params,ms).catch(e=>({ok:false,error:e instanceof TypeError?DEAD:e.name==='AbortError'?'Lâu quá chưa xong, thử lại sau':e.message}));
  const text=id=>soft('text',{id},20000),find=(botId,q)=>live?soft('find',{botId,q},45000):Promise.resolve({ok:false,error:'Bản mẫu chỉ tìm theo tên'});
  async function open(botId,chatId){
    if(!live)return {ok:true,sample:true};
    try{const r=await call('open',{botId,chatId},15000);return r.ok===false?{ok:false,error:r.error||'Orca không mở được chat'}:{ok:true};}
    catch(e){return {ok:false,error:e.message};}
  }
  // Đọc chat và hỏi tình trạng tin đã gửi. Không bao giờ ném lỗi.
  const query=async(path,params,ms)=>{const u=url(path);for(const [k,v] of Object.entries(params))if(v!=null)u.searchParams.set(k,v);return call(u,null,ms);};
  async function chat(botId,chatId,rev){
    try{const r=live?await query('chat',{botId,chatId,limit:100,rev},20000):window.SampleOrca.chat(chatId);return r.ok?r:{ok:false,error:r.error||'Chưa đọc được chat'};}
    catch(e){return {ok:false,error:e.name==='AbortError'?'Orca đọc chat quá lâu':e instanceof TypeError?DEAD:e.message};}
  }
  async function track(id){try{return live?await query('track',{id},20000):{ok:false};}catch(e){return {ok:false,error:e.message};}}
  const projects=rev=>soft('du-an',{rev},30000),projectsWrite=body=>call('du-an',body,30000).catch(e=>({ok:false,error:e instanceof TypeError?DEAD:e.name==='AbortError'?'Cầu nối trả lời quá lâu':e.message}));   // dự án, họp sáng
  const goods=(rev,book)=>soft('nhan-hang',book?{gu:1}:{rev},30000),goodsWrite=body=>call('nhan-hang',body,30000).catch(e=>({ok:false,error:e instanceof TypeError?DEAD:e.name==='AbortError'?'Cầu nối trả lời quá lâu':e.message}));   // nhận hàng, sổ gu, nhu cầu
  const get=(path,params)=>soft(path,params??{},30000),put=(path,body)=>call(path,body,45000).catch(e=>({ok:false,unsure:!e.definite,error:e instanceof TypeError?DEAD:e.name==='AbortError'?'Cầu nối trả lời quá lâu':e.message}));   // họp quyết, tổng kết tuần
  async function phoneSetup(body){try{return await call('phone',body??null,20000);}catch(e){return {ok:false,error:e instanceof TypeError?DEAD:e.message};}}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(status.fetched||phone))poll();});
  if(remote){addEventListener('online',poll);addEventListener('offline',()=>{turn++;clearTimeout(timer);lose('Điện thoại đang mất mạng',true);});}
  return {live,status,poll,send,queue,upload,unattach,mediaUrl,fileUrl,pageUrl,shotUrl,text,find,open,chat,track,phoneSetup,projects,projectsWrite,goods,goodsWrite,get,put,onChange(f){listeners.add(f);},get latest(){return latest;},get hang(){return hang;}};
})();
