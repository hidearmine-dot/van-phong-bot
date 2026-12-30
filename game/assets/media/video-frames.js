'use strict';
/* Trích khung hình từ video ngay trên máy: rải đều theo thời lượng, có dải ghi giờ bên dưới.
   Bot chỉ xem được hình tĩnh. Trình duyệt không giải mã được video thì trả null. */
window.VideoFrames = (() => {
  const sleep=ms=>new Promise(ok=>setTimeout(ok,ms)),clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const jpeg=(c,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('không nén được hình')),'image/jpeg',q));
  function shrink(src,w,h,max,strip=0){
    const k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k))+strip;
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height-strip);return c;
  }
  async function grab(file){
    const v=document.createElement('video'),url=URL.createObjectURL(file);v.muted=true;v.playsInline=true;v.preload='auto';
    const until=(name,ms,go)=>new Promise((ok,no)=>{
      const end=f=>x=>{clearTimeout(t);v.removeEventListener(name,good);v.removeEventListener('error',bad);f(x);},good=end(ok),bad=end(()=>no(new Error('không giải mã được'))),t=setTimeout(bad,ms);
      v.addEventListener(name,good);v.addEventListener('error',bad);go?.();
    });
    try{
      await until('loadedmetadata',15000,()=>{v.src=url;v.load();});
      const w=v.videoWidth,h=v.videoHeight;if(!w||!h)return null;
      if(!Number.isFinite(v.duration)){v.currentTime=1e7;for(let i=0;i<40&&!Number.isFinite(v.duration);i++)await sleep(100);}   // video quay từ trình duyệt không ghi thời lượng
      const dur=Number.isFinite(v.duration)?v.duration:v.currentTime;
      if(v.readyState<2){try{await Promise.race([v.play(),sleep(3000)]);}catch{}v.pause();}       // Safari iPhone chỉ nạp hình sau khi thử phát
      const n=Math.max(1,Math.min(10,Math.max(3,Math.ceil(dur/3)))),frames=[];let thumb=null;
      for(let i=0;i<n;i++){
        const t=dur*(i+.5)/n;
        try{await until('seeked',9000,()=>{v.currentTime=t;});}catch{break;}
        await Promise.race([new Promise(ok=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(ok):requestAnimationFrame(ok)),sleep(120)]);
        const c=shrink(v,w,h,1280,34),g=c.getContext('2d');g.fillStyle='#241409';g.fillRect(0,c.height-34,c.width,34);g.fillStyle='#ffe9b8';g.font='bold 22px sans-serif';g.textBaseline='middle';g.fillText(clock(t)+' / '+clock(dur),10,c.height-16);
        frames.push({t:Math.floor(t),blob:await jpeg(c,.82)});thumb??=shrink(v,w,h,480);
      }
      return frames.length?{w,h,dur:Math.max(1,Math.round(dur)),frames,thumb}:null;
    }catch{return null;}finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}
  }
  return {grab,shrink,jpeg,clock};
})();
