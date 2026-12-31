'use strict';
/* Vòng lặp chính, bàn phím, chuột, và chỗ nối trạng thái Orca vào hoạt cảnh. */
(() => {
  const H=window.Hud,T=window.Coordination,S=window.OfficeSimulator,G=window.GameScene,C=window.GameCamera,B=window.Boss,F=window.Effects,L=window.Lighting,D=window.Dialogue,M=window.OfficeLayout,N=window.BossVisits,{$}=H,link=window.OrcaLink,{phone}=window.Device;
  const held=new Set(),pendingHand=[],seenHand=new Set(),frames=[];let loop=0,last=0,slow=0,mini=0,started=false,drag=null,forced=false;
  const seen=()=>{try{const v=localStorage.getItem('van-phong-vao-cua');localStorage.setItem('van-phong-vao-cua','1');return !!v;}catch{return true;}};
  T.onChange(()=>{
    if(forced)return;S.paused=!T.link.connected;
    if(T.link.connected){
      const st={};window.Newcomers.sync(T.bots);                                       // bot mới có chỗ ngay, bot bị xoá thì rời
      for(const b of T.bots){const s=H.stateOf(b);st[b.slug]={status:s==='replied'?'wait':s,since:b.since??0};}
      S.setState(null,st);
      for(const h of T.handoffs){const k=h.from+h.to+h.at;if(seenHand.has(k))continue;seenHand.add(k);if(Date.now()-h.at<120000)pendingHand.push(h);}
      const h=pendingHand[0];if(h){const a=S.byId.get(T.byId.get(h.from)?.slug),b=S.byId.get(T.byId.get(h.to)?.slug);if(!a||!b||a===b||S.handoff(a,b)||Date.now()-h.at>120000)pendingHand.shift();}
    }
    H.refresh();D.refresh();window.TaskPaper.refresh();window.TaskBoard.refresh();window.OldAsks.refresh();window.WaitingCards?.refresh();
  });
  window.Conversation.onChange(()=>{H.refresh();D.refresh();window.WaitingCards?.refresh();});
  H.openBot=(slug,opt)=>{H.closeSheet();skipIntro();D.open(slug,opt);if(D.slug===slug&&S.byId.has(slug))N.meet(slug);H.refresh();};
  H.goto=p=>{D.close();C.free=null;skipIntro();N.hand();if(!B.go(p.x,p.y))H.whisper('Chỗ này sếp không vào được.');};
  $('token-search').onclick=()=>H.search();$('token-paper').onclick=()=>window.TaskPaper.open(near()?.bot);$('token-board').onclick=()=>window.TaskBoard.open();$('token-room').onclick=()=>window.Showroom.visit();$('token-meet').onclick=()=>meet();
  const meet=()=>{skipIntro();window.Morning.open();};
  const goods=()=>{skipIntro();window.Receiving.open();};
  const shelf=()=>{skipIntro();window.SkillShelf.open();};
  const skipIntro=()=>{if(C.shot?.intro)C.snap(B);};
  function near(){
    if(!T.link.connected||!B.inside())return null;let best=window.Showroom.near();if(best)return best;
    for(const a of S.actors){const p=S.place(a);if(p.moving||!T.bySlug(a.slug))continue;const seated=a.cell===a.home&&a.wanted==='desk',d=Math.hypot(p.x-B.x,(p.y+(seated&&!a.desk.back&&a.desk.stand==null?26:0)-B.y))*(a.status==='needs'?.85:1);
      if(d<62&&M.areaAt(p.x,p.y)===M.areaAt(B.x,B.y)&&(!best||d<best.d))best={d,bot:a.slug,p};}
    const u=M.board.use,d=Math.hypot(u.x-B.x,u.y-B.y);if(d<34&&(!best||d<best.d))best={d,board:true,p:{x:M.board.x,y:M.board.y-30}};
    const v=M.pile.use,g=Math.hypot(v.x-B.x,v.y-B.y);if(T.oldAsks().length&&g<30&&(!best||g<best.d))best={d:g,pile:true,p:{x:M.pile.x,y:M.pile.y-40}};
    const c=M.screen.use,e=Math.hypot(c.x-B.x,c.y-B.y);if(e<34&&(!best||e<best.d))best={d:e,meet:true,p:{x:M.screen.x,y:M.screen.y-14}};
    const o=M.dock.use,h=Math.hypot(o.x-B.x,o.y-B.y);if(h<40&&(!best||h<best.d))best={d:h,goods:true,p:{x:M.dock.x,y:M.dock.y+34}};
    const s=window.SkillShelf.spot,k=Math.hypot(s.use.x-B.x,s.use.y-B.y);if(k<34&&(!best||k<best.d))best={d:k,skills:true,p:s.at};
    if(!best&&(B.sit||Math.hypot(M.boss.x-B.x,M.boss.y-B.y)<16))best={d:0,suit:true,p:{x:B.view().x,y:B.view().y-(B.sit?96:8)}};
    return best;
  }
  const use=n=>{if(n?.stand)window.ProjectCard.card(n.stand);else if(n?.unclear)window.ProjectCard.unclear();else if(n?.goods)goods();else if(n?.meet)meet();else if(n?.suit)window.Suits.open();else if(n?.pile)window.OldAsks.open();else if(n?.board)window.TaskBoard.open();else if(n?.skills)shelf();else if(n?.bot)H.openBot(n.bot);};
  const DIR={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]},CODE={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'};
  addEventListener('keydown',e=>{
    if(e.key==='Alt'){e.preventDefault();G.ui.alt=true;return;}
    const num=/^Digit([1-9])$/.exec(e.code);if(e.altKey&&!e.ctrlKey&&num&&!H.sheetName){e.preventDefault();const b=H.order[+num[1]-1];if(b&&!e.repeat)H.openBot(b.slug);return;}   // Alt+số: đổi bot cả khi đang gõ
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const typing=/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if(C.shot?.intro){skipIntro();if(!/^[1-9]$/.test(e.key)&&!DIR[e.key.toLowerCase()]){e.preventDefault();return;}}
    if(e.key==='Escape'){if(!H.closeSheet()){if(D.slug)D.close();else H.pause();}e.preventDefault();return;}
    if(typing)return;
    if(H.sheetName){if(!e.repeat&&({m:'map',b:'board'}[e.key.toLowerCase()]===H.sheetName))H.closeSheet();return;}
    const used=D.slug&&D.key(e);if(used){if(used!=='type')e.preventDefault();return;}   // 'type': chữ rơi vào ô viết
    const k=CODE[e.code]??e.key.toLowerCase();
    if(e.key==='Shift')B.run=true;
    if(DIR[k]){held.add(k);C.free=null;e.preventDefault();return;}
    if(e.repeat)return;
    if(/^[1-9]$/.test(e.key)){const b=H.order[+e.key-1];if(b)H.openBot(b.slug);e.preventDefault();}
    else if(k==='e'||e.key==='Enter')use(near());
    else if(k==='g'){e.preventDefault();window.TaskPaper.open(near()?.bot);}
    else if(k==='b')window.TaskBoard.open();else if(k==='m')H.bigMap();
    else if(k==='v')window.Showroom.visit();else if(k==='h')meet();else if(k==='r')goods();
    else if(k==='/'){e.preventDefault();H.search();}
  });
  addEventListener('keyup',e=>{held.delete(CODE[e.code]??e.key.toLowerCase());if(e.key==='Shift')B.run=false;if(e.key==='Alt'){e.preventDefault();G.ui.alt=false;}});
  addEventListener('blur',()=>{held.clear();B.run=false;G.ui.alt=false;});
  const cv=G.canvas,fingers=new Map();let pair=null;$('prompt').onclick=()=>use(near());
  const spread=()=>{const [a,b]=[...fingers.values()];return {d:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};};
  cv.addEventListener('pointerdown',e=>{document.activeElement?.blur?.();if(e.button>1)return;if(C.shot?.intro){skipIntro();return;}cv.setPointerCapture(e.pointerId);if(e.pointerType==='touch'){fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===2){pair=spread();drag=null;return;}if(fingers.size>2)return;}drag={x:e.clientX,y:e.clientY,cx:C.x,cy:C.y,moved:false};});
  cv.addEventListener('pointermove',e=>{
    if(fingers.has(e.pointerId)){fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pair){if(fingers.size===2){const n=spread();C.pinch(n.d/pair.d,n.x,n.y,n.x-pair.x,n.y-pair.y);pair=n;}return;}}
    if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;if(!drag.moved)C.focus=null;drag.moved=true;cv.className='drag';C.free=C.clamp({x:drag.cx-dx/C.z,y:drag.cy-dy/C.z},C.z);C.x=C.free.x;C.y=C.free.y;return;}
    const p=G.pick(e.clientX,e.clientY);G.ui.hover=p?.bot??null;cv.className='walk';
  });
  cv.addEventListener('pointerup',e=>{
    fingers.delete(e.pointerId);if(pair){if(!fingers.size)pair=null;return;}const d=drag;drag=null;cv.className='walk';if(!d||d.moved)return;
    const p=G.pick(e.clientX,e.clientY);if(p?.bot){H.openBot(p.bot,p.reply?{reply:true}:undefined);return;}if(p?.need){window.Needs.open(p.need);return;}if(p?.goods&&!D.slug){goods();return;}if(p?.stand&&!D.slug){window.ProjectCard.card(p.stand);return;}if(p?.unclear&&!D.slug){window.ProjectCard.unclear();return;}if(p?.pile){window.OldAsks.open();return;}if(p?.board){window.TaskBoard.open();return;}if(p?.skills&&!D.slug){shelf();return;}
    if(D.slug){D.close();return;}if(p?.suit){window.Suits.open();return;}if(p?.meet){meet();return;}if(p?.desk){C.free=null;N.hand();B.sitDown();return;}const w=C.world(e.clientX,e.clientY);H.goto(w);
  });
  cv.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);if(!fingers.size)pair=null;drag=null;});cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{e.preventDefault();C.wheel(e.deltaY,e.clientX,e.clientY,B);},{passive:false});
  const refit=()=>{C.resize(cv);C.snap(B);if(started&&phone)G.draw(0,F.time);};phone?new ResizeObserver(()=>requestAnimationFrame(refit)).observe(cv):addEventListener('resize',refit);
  if(phone)document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(loop);if(!document.hidden&&started){last=performance.now();loop=requestAnimationFrame(frame);}});   // tắt màn hình là ngừng vẽ
  function frame(now){
    loop=requestAnimationFrame(frame);if(phone&&now-last<((D.slug||H.sheetName&&!/^(hop|quyet|sau)$/.test(H.sheetName))&&!C.shot?480:27))return;const dt=Math.min(.05,(now-last)/1000||0);if(last)frames.push(now-last);if(frames.length>900)frames.shift();last=now;const work=performance.now();
    const held2=H.sheetName||D.slug?new Set():held,dir={x:0,y:0};for(const k of held2){dir.x+=DIR[k][0];dir.y+=DIR[k][1];}dir.x=Math.sign(dir.x);dir.y=Math.sign(dir.y);
    if(dir.x||dir.y)N.hand();N.tick(D.slug,!!H.sheetName);const pause=H.sheetName==='pause';S.advance(pause?0:dt*1000);const moved=B.update(dt,dir);F.update(pause?0:dt,B,moved);C.update(dt,B);G.draw(dt,F.time);
    const n=!D.slug&&!H.sheetName?near():null,pr=$('prompt');G.ui.near=n?.bot??null;
    if(n){const p=C.screen(n.p.x,n.p.y+10);const text=n.stand?'Xem quầy':n.unclear?'Việc chưa rõ dự án':n.goods?'Nhận hàng':n.meet?'Họp sáng':n.suit?'Tủ đồ':n.pile?'Xem việc cũ':n.board?'Xem bảng việc':n.skills?'Tủ sách nghề':'Nói chuyện';if(pr.dataset.t!==text){pr.dataset.t=text;pr.replaceChildren(...(phone?[]:[H.el('kbd',null,'E')]),text);}pr.style.transform=`translate(${Math.round(p.x-62)}px,${Math.round(p.y+6)}px)`;}pr.hidden=!n;
    if(now-mini>120){mini=now;H.mini();H.drawBig();if(!C.shot)H.place();}
    if(now-slow>1000){slow=now;H.tick();H.refresh();D.refresh();window.TaskBoard.refresh();window.Suits.tick();window.Showroom.tick();window.Morning.refresh();window.Receiving.refresh();window.Needs.refresh();}
    api.work=api.work*.95+(performance.now()-work)*.05;
  }
  const api={work:0,setState(list,statuses,chats){forced=true;S.paused=false;S.setState(list,statuses,chats);},frames,
    perf(){const f=[...frames].sort((a,b)=>a-b),q=p=>+(f[Math.floor(f.length*p)]??0).toFixed(1);return {n:f.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(.999),work:+api.work.toFixed(2)};},resetPerf(){frames.length=0;},
    mode(m){L.mode=m;H.tick();},boss:B,camera:C,sim:S,scene:G,get talking(){return D.slug;},get sheet(){return H.sheetName;}};
  window.setState=api.setState;window.VanPhong=api;
  if(!T.live){const t=H.el('span','sample','Diễn mẫu');$('clock').querySelector('.plank').append(t);}
  link.poll();
  const first=!seen()||/[?&]intro=1/.test(location.search);
  // lần đầu có cảnh bay vào cửa: chờ sân và mái thêm một chút, mạng chậm quá thì vào thẳng trong nhà
  window.GameAssets.ready.then(()=>first&&Promise.race([window.GameAssets.outdoors,new Promise(ok=>setTimeout(ok,2500))])).then(()=>{
    C.resize(cv);$('loading').hidden=true;$('hud').hidden=false;const old=!first||!window.GameAssets.img.roof;
    G.roof=old?0:1;C.snap(B);if(!old){C.fly({x:852,y:1090,z:Math.max(C.least(),C.z*.86)},2);C.shot.intro=true;}
    H.tick();H.refresh();started=true;window.OpenWatch?.ok();window.WaitingCards?.refresh();loop=requestAnimationFrame(frame);
  }).catch(e=>{$('loading').textContent=e.message;console.error(e);window.OpenWatch?.fail(e);});
})();
