'use strict';
/* Ảnh, video trong sổ chat: ô nhỏ và khung xem to. Chỉ tải từ cầu nối, theo mã. */
window.MediaView = (() => {
  const {el,btn}=window.Hud,link=window.OrcaLink,at=(m,small)=>m.from==='shot'?link.shotUrl(m.id):m.from==='file'?link.fileUrl(m.id):link.mediaUrl(m.sid??m.id,small),F=window.VideoFrames,phone=window.Device.phone;
  let box=null,back=null;
  const heard=m=>m.frames?'Bot xem '+m.frames+' khung hình, không nghe được tiếng.':'Máy này không trích được khung hình. Bot chỉ có tệp gốc, có thể không xem được.';
  function copy(c){const n=el('canvas');n.width=c.width;n.height=c.height;n.getContext('2d').drawImage(c,0,0);return n;}
  /** Hình nhỏ của một tệp: bản nháp đang có trong máy, hoặc lấy từ cầu nối. */
  function small(m){
    if(m.kind==='file')return el('span','blank slip',window.DocView.badge(m),el('span',null,m.name||'Tệp'));
    if(m.thumb)return copy(m.thumb);const id=m.sid??m.id;
    if(!id||m.state&&m.state!=='done'||m.kind==='video'&&!m.frames)return el('span','blank',m.kind==='video'?'🎞':'🖼');
    const i=el('img');i.alt='';i.loading='lazy';i.decoding='async';i.draggable=false;i.onerror=()=>i.replaceWith(el('span','blank','Tệp không còn trên máy tính'));if(!m.w)i.onload=()=>i.closest('.shot')?.style.setProperty('--r',Math.max(.6,Math.min(2.2,i.naturalWidth/i.naturalHeight)));i.src=at(m,true);return i;
  }
  function tiles(list){
    const see=list.map(m=>({...m,id:m.sid??m.id}));
    return el('div','shots'+(list.length===1?' one':''),...list.map((m,i)=>{
      const t=btn('shot '+m.kind,()=>{if(see[i].id&&(!m.state||m.state==='done'))open(see,i);},small(m),m.kind==='video'?el('b','play','▶'):null,m.dur?el('small',null,F.clock(m.dur)):null);
      if(m.w&&m.h){const r=Math.max(.6,Math.min(2.2,m.w/m.h));t.style.setProperty('--r',r);}
      t.setAttribute('aria-label',(m.kind==='video'?'Xem video ':'Xem ảnh ')+(m.name||''));t.title=m.name||'';return t;
    }));
  }
  function open(list,i){
    close();back=document.activeElement;const m=list[i],go=d=>open(list,(i+d+list.length)%list.length);
    const stage=el('div','stage'),bar=el('div','cap',el('b',null,m.name||(m.kind==='video'?'Video':'Ảnh')),list.length>1?el('span',null,(i+1)+'/'+list.length):null,m.kind==='video'&&m.from!=='file'?el('span',null,heard(m)):null);
    if(m.kind==='video'){
      const v=el('video');v.controls=true;v.playsInline=true;v.autoplay=true;v.preload='metadata';if(m.frames)v.poster=at(m,true);
      v.onerror=()=>v.replaceWith(el('p','sorry','Trình duyệt này không phát được video.'));v.src=at(m);stage.append(v);
    }else{
      const p=el('img');p.alt=m.name||'';p.onerror=()=>p.replaceWith(el('p','sorry','Tệp không còn trên máy tính.'));p.src=at(m);
      p.onclick=e=>{const r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,big=stage.classList.toggle('big');if(big){const w=Math.max(p.naturalWidth/(phone?2:1),r.width*2);p.style.width=w+'px';stage.scrollTo(x*w-innerWidth/2,y*w*p.naturalHeight/p.naturalWidth-innerHeight/2);}else p.style.width='';};
      stage.append(p);
    }
    stage.addEventListener('click',e=>{if(e.target===stage)close();});
    frame(stage,bar,list.length>1?go:null);
  }
  /** Khung phủ kín màn, dùng chung cho ảnh, video và tài liệu. */
  function frame(stage,bar,go=null){
    if(Array.isArray(bar)){close();back=document.activeElement;bar=el('div','cap',...bar);}
    box=el('div','viewer',stage,bar,btn('bye',()=>close(),'✕'),go?btn('side prev',()=>go(-1),'‹'):null,go?btn('side next',()=>go(1),'›'):null);
    box.setAttribute('role','dialog');box.setAttribute('aria-label','Xem tệp');box.move=go;document.body.append(box);if(!phone)box.querySelector('.bye').focus();
  }
  function close(){if(!box)return false;const v=box.querySelector('video');if(v){v.onerror=null;v.pause();v.removeAttribute('src');v.load();}box.remove();box=null;if(!phone)back?.focus?.({preventScroll:true});return true;}
  addEventListener('keydown',e=>{               // đang xem to thì phím không lọt xuống game
    if(!box)return;e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();close();}else if(/^Arrow(Left|Right)$/.test(e.key)&&box.move&&document.activeElement?.tagName!=='VIDEO'){e.preventDefault();box.move(e.key==='ArrowLeft'?-1:1);}
  },true);
  return {small,tiles,open,frame,close,heard,get showing(){return !!box;}};
})();
