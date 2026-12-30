'use strict';
/* Bảng gỗ, kệ chân dung, bản đồ nhỏ và các mảnh dùng chung của giao diện. */
window.Hud = (() => {
  const T=window.Coordination,S=window.OfficeSimulator,M=window.OfficeLayout,B=window.Boss,L=window.Lighting,A=window.GameAssets;
  const $=id=>document.getElementById(id);
  const el=(tag,cls,...kids)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(tag==='button')n.type='button';n.append(...kids.filter(k=>k!=null));return n;};
  const btn=(cls,run,...kids)=>{const b=el('button',cls,...kids);b.onclick=run;return b;};
  const api={$,el,btn,openBot(){},goto(){}};
  let hush=0,faceKey='',order=[],where=null;
  api.whisper=(text,ms=4200)=>{clearTimeout(hush);$('whisper').textContent=text;$('whisper').hidden=false;hush=setTimeout(()=>{$('whisper').hidden=true;},ms);};
  const LABEL={ask:'Đang chờ sếp',err:'Đang gặp lỗi',work:'Đang làm',wait:'Đang đợi',rest:'Đang nghỉ',unknown:'Chưa rõ trạng thái'};
  api.stateOf=b=>!T.link.connected?'unknown':b.state==='ask'&&b.asks.length&&!T.freshAsks(b).length?'replied':b.state;
  api.label=b=>{const s=api.stateOf(b);return s==='replied'?b.asks.some(a=>T.mineHeld(b,a))?'Đang giữ câu trả lời của sếp':'Đã nhận câu trả lời':LABEL[s];};
  // quá 16 bot thì người sau chưa có bàn, chưa có hình: ô chữ cái
  api.pic=b=>{const d=M.deskBy[b.slug];if(!d)return el('em',null,(b.name||'?')[0]);const i=el('img');i.src='assets/characters/avatars/'+M.looks[d.look]+'.png';if(d.hue!=null)i.style.filter='hue-rotate('+d.hue+'deg)';i.alt='';i.draggable=false;return i;};
  function face(b,run){
    const s=api.stateOf(b),f=btn('face '+(s==='replied'?'wait':s),run,el('i'),api.pic(b),el('span',null,b.name));f.dataset.bot=b.slug;f.setAttribute('aria-label',b.name+', '+api.label(b));
    if(s==='ask'){const n=T.freshAsks(b).length;f.append(el('u',null,n>1?n+'!':'!'));}else if(s==='err')f.append(el('u',null,'!'));
    const fresh=window.Conversation.unread(b);if(fresh){const g=el('b','new',fresh>99?'99+':String(fresh));g.title=fresh+' trả lời chưa đọc';f.append(g);f.setAttribute('aria-label',f.getAttribute('aria-label')+', '+fresh+' trả lời chưa đọc');}
    const r=T.running(b);if(r&&s!=='unknown'){const g=el('s',null,'⚒'+(r>1?r:''));g.title=r+' việc đang chạy';f.append(g);}
    return f;
  }
  api.face=face;
  api.sorted=()=>{
    const rank={ask:0,err:1,work:2,replied:3,wait:3,rest:4,unknown:5},desk=b=>{const i=M.desks.findIndex(d=>d.g===b.slug);return i<0?99:i;};
    return [...T.bots].sort((a,b)=>rank[api.stateOf(a)]-rank[api.stateOf(b)]||(api.stateOf(a)==='ask'?(b.since??0)-(a.since??0):desk(a)-desk(b)));
  };
  function refresh(){
    const now=api.sorted(),was=order.map(b=>b.slug);          // đang mở sổ chat thì giữ nguyên thứ tự để phím số không nhảy
    order=window.Dialogue?.slug&&was.length?now.sort((a,b)=>(was.indexOf(a.slug)+1||99)-(was.indexOf(b.slug)+1||99)):now;
    const key=order.map(b=>[b.slug,api.stateOf(b),T.freshAsks(b).length,T.running(b),window.Conversation.unread(b),window.Dialogue?.slug===b.slug]).join('|');
    if(key!==faceKey){faceKey=key;$('dock').replaceChildren(...order.map((b,i)=>{const f=face(b,()=>api.openBot(b.slug));f.classList.toggle('here',window.Dialogue?.slug===b.slug);if(i<9)f.append(el('small',null,String(i+1)));return f;}));}
    const w=T.waiting().length,q=T.waiting().reduce((n,b)=>n+Math.max(1,T.freshAsks(b).length),0),live=T.link.connected;
    $('clock-wait').textContent=!live?'Không rõ ai đang chờ':w?w+' người đang chờ sếp'+(q>w?' ('+q+' câu)':''):'Không ai chờ sếp';
    const news=live?window.Conversation.total():0,old=live?T.oldAsks().length:0;
    $('clock-old').hidden=!old;$('clock-old').textContent='Việc cũ: '+old+' câu';
    document.title=(live&&(news||w)?'('+[news&&news+' mới',w&&w+' chờ'].filter(Boolean).join(', ')+') ':'')+T.office.ten;
    const lost=!live&&!!T.link.lostAt;$('lost').hidden=!lost;document.body.classList.toggle('lost',lost);
    if(lost){$('lost-title').textContent=(T.link.far?'Không nối được với máy ở công ty từ ':'Mất kết nối với Orca từ ')+new Date(T.link.lostAt).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});$('lost-text').textContent=(T.link.error||'Orca không trả lời')+'. Đang tự nối lại…';}
  }
  $('clock-wait').onclick=()=>{const b=T.waiting()[0];if(b)api.openBot(b.slug);};
  $('clock-old').onclick=()=>window.OldAsks.open();
  function tick(){
    const d=L.date();$('clock-time').textContent=d.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',hour12:false});$('clock-part').textContent=L.phase().name;
  }
  const COLORS={ask:'#d9432f',err:'#8f1f12',work:'#4c9a2a',replied:'#e58c3b',wait:'#e58c3b',rest:'#7f9aa5',unknown:'#8d8780'};
  function map(cv,w,h,big){
    const q=Math.min(2,devicePixelRatio||1);if(cv.width!==w*q){cv.width=w*q;cv.height=h*q;}
    const c=cv.getContext('2d');c.setTransform(q,0,0,q,0,0);c.fillStyle='#f3dfb2';c.fillRect(0,0,w,h);
    const pad=big?16:6,k=Math.min((w-pad*2)/M.width,(h-pad*2)/M.height),ox=(w-M.width*k)/2,oy=(h-M.height*k)/2,X=x=>ox+x*k,Y=y=>oy+y*k;
    if(big){c.drawImage(A.img.floor,X(0),Y(0),M.width*k,M.height*k);c.fillStyle='rgba(255,240,205,.5)';c.fillRect(X(0),Y(0),M.width*k,M.height*k);}
    c.lineJoin='round';
    for(const r of [...M.rooms,M.hall,M.lobby]){if(!big){c.fillStyle=r.color?r.color+'66':'#fff3d6';c.fillRect(X(r.x),Y(r.y),r.w*k,r.h*k);}c.strokeStyle='#4a2e1f';c.lineWidth=big?3:1.5;c.strokeRect(X(r.x),Y(r.y),r.w*k,r.h*k);}
    c.fillStyle=big?'#ffe9c4':'#f3dfb2';for(const r of M.rooms)c.fillRect(X(r.door-r.half),Y(r.doorY)-(big?3:1.5),r.half*2*k,big?6:3);c.fillRect(X(852-44),Y(888)-2,88*k,big?6:4);
    c.fillRect(X(M.lobby.x+4),Y(M.lobby.y)-2,(M.lobby.w-8)*k,4);
    if(big)for(const r of [...M.rooms,M.lobby]){c.font='700 '+Math.max(15,w*.019|0)+'px Candara,sans-serif';c.textAlign='center';c.lineWidth=5;c.strokeStyle='#fff6df';const y=Y(r.y)+26;c.strokeText(r.name.replace('Phòng Nghiên cứu thị trường','Nghiên cứu thị trường'),X(r.x+r.w/2),y);c.fillStyle='#3a2418';c.fillText(r.name.replace('Phòng Nghiên cứu thị trường','Nghiên cứu thị trường'),X(r.x+r.w/2),y);}
    for(const a of S.actors){
      const b=T.bySlug(a.slug);if(!b)continue;const p=S.coordinates(a),s=api.stateOf(b),hot=s==='ask',R=(big?9:3.6)+(hot?Math.sin(performance.now()/180)*.9+.8:0);
      c.beginPath();c.arc(X(p.x),Y(p.y),R,0,6.3);c.fillStyle=COLORS[s];c.fill();c.strokeStyle='#3a2418';c.lineWidth=big?2.4:1.3;c.stroke();
      if(big){c.font='700 14px Candara,sans-serif';c.lineWidth=4;c.strokeStyle='#fff6df';c.strokeText(b.name,X(p.x),Y(p.y)+24);c.fillStyle='#3a2418';c.fillText(b.name,X(p.x),Y(p.y)+24);}
    }
    const bx=Math.max(5,Math.min(w-5,X(B.x))),by=Math.max(6,Math.min(h-5,Y(B.y))),z=big?2:1;c.beginPath();for(let i=0;i<10;i++){const a=i*.6283-1.571,r=(i%2?3:7)*z;c[i?'lineTo':'moveTo'](bx+Math.cos(a)*r,by+Math.sin(a)*r);}c.closePath();c.fillStyle='#f9c100';c.fill();c.strokeStyle='#3a2418';c.lineWidth=big?2.4:1.6;c.stroke();
    // chấm Vườn dự án: nằm ngoài mép dưới toà nhà
    {const x=X(852)+(big?0:0),y=big?h-13:h-10,r=big?12:8;c.beginPath();c.arc(x,y,r,0,6.3);c.fillStyle='#6faf43';c.fill();c.strokeStyle='#3a2418';c.lineWidth=big?2.6:1.8;c.stroke();c.fillStyle='#fff6df';c.beginPath();c.moveTo(x,y-r*.62);c.lineTo(x+r*.52,y+r*.3);c.lineTo(x-r*.52,y+r*.3);c.fill();c.fillRect(x-r*.12,y+r*.3,r*.24,r*.34);cv._yard={x,y,r:r+(big?10:6)};if(big){c.font='700 16px Candara,sans-serif';c.textAlign='left';c.lineWidth=5;c.strokeStyle='#fff6df';c.strokeText('Vườn dự án',x+18,y+5);c.fillStyle='#3a2418';c.fillText('Vườn dự án',x+18,y+5);cv._yard.w=110;}}
    cv._to=(mx,my)=>({x:(mx-ox)/k,y:(my-oy)/k});
  }
  api.map=map;
  api.mapClick=(cv,e)=>{
    const r=cv.getBoundingClientRect(),cs=getComputedStyle(cv),mx=e.clientX-r.left-parseFloat(cs.borderLeftWidth),my=e.clientY-r.top-parseFloat(cs.borderTopWidth),g=cv._yard;if(g&&Math.abs(my-g.y)<g.r&&mx>g.x-g.r&&mx<g.x+g.r+(g.w??0)){window.Garden.visit();return;}const p=cv._to(e.clientX-r.left-parseFloat(cs.borderLeftWidth),e.clientY-r.top-parseFloat(cs.borderTopWidth));
    const a=S.actors.map(a=>({a,p:S.coordinates(a)})).map(k=>({...k,d:Math.hypot(k.p.x-p.x,k.p.y-p.y)})).sort((x,y)=>x.d-y.d)[0];
    api.goto(a&&a.d<48?{x:a.p.x+34,y:a.p.y+62}:p);
  };
  $('minimap').onclick=e=>api.mapClick($('minimap'),e);
  function place(){
    const a=B.inside()?M.areaAt(B.x,B.y):null,n=a?a.name:B.y>1206?'Vỉa hè':B.y>896?'Sân trước':B.inside()?where:'Khu vườn';
    if(!n||n===where)return;where=n;const p=$('place');p.textContent=n;p.classList.remove('show');void p.offsetWidth;p.classList.add('show');
  }
  Object.defineProperty(api,"order",{get:()=>order});
  return Object.assign(api,{refresh,tick,place,mini(){const c=$('minimap');map(c,c.clientWidth,c.clientHeight,false);}});
})();
