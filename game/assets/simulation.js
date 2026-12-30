'use strict';
/* Hoạt cảnh: chỉ diễn lại trạng thái nhận từ setState, không tự nghĩ ra trạng thái. */
window.OfficeSimulator = (() => {
  const M=window.OfficeLayout,N=window.OfficeNavigation,stepMs=200;
  const aliases={ask:'needs',needs:'needs',needs_you:'needs','cần sếp':'needs',err:'error',error:'error','lỗi':'error',work:'work',working:'work','đang làm':'work',
    wait:'wait',waiting:'wait',rest:'rest',idle:'rest','đang nghỉ':'rest',unknown:'unknown',handoff:'handoff'};
  const slot=(name,i)=>N.snap(...M.slots[name][i%M.slots[name].length]);
  let tick=0,partial=0,serial=0,meet=null,paused=false,ready=false;
  const audit={offFloor:0,overlap:0,minSeparation:Infinity,maxMoving:0,arrivals:{}};
  const seat=(d,bot,i=d.n)=>{
    const home=N.snap(d.seat.x,d.seat.y);
    return {i,bot,slug:d.g,desk:d,off:{x:0,y:0},home,cell:home,goal:home,wanted:'desk',role:d.room,route:null,heading:'south',distance:0,status:'unknown',where:'desk',intent:'desk',stamp:i,changed:0,rise:0,retry:0};
  },actors=[],byId=new Map();
  // người vừa tới đứng ở cửa chính rồi mới đi vào; năm người cùng tới thì đứng năm ô cạnh nhau
  const toDoor=a=>{const c=[[852,840],[828,864],[876,864],[804,840],[900,840]].map(p=>N.snap(...p)).find(c=>!actors.some(k=>k!==a&&k.cell===c));if(c!=null){a.cell=c;a.route=null;a.intent=null;}};
  const rebuild=()=>{N.rebuild();window.PlayerNavigation.rebuild();resettle();};
  /** Bot có mặt trong Orca: nhận chỗ cầu nối đã xếp (bot.cho). Vào sau khi mở cửa thì đi từ cửa chính (enter: cả khi vừa mở game). false = hết cả chỗ đứng. */
  function adopt(bot,enter){
    if(byId.has(bot.slug))return true;const d=M.take(bot.slug,bot.cho);if(!d)return false;
    const a=seat(d,{g:bot.slug,n:bot.name});actors.push(a);actors.sort((x,y)=>x.i-y.i);byId.set(a.slug,a);
    if(d.added)rebuild();
    if(ready)toDoor(a);else a.enter=enter;
    return true;
  }
  /** Bot bị xoá khỏi Orca: rời văn phòng, trả chỗ. */
  function dismiss(slug){
    const a=byId.get(slug);if(!a)return;actors.splice(actors.indexOf(a),1);byId.delete(slug);posts.delete(slug);parcels=parcels.filter(p=>p.a!==a);
    if(meet)meet.actors=meet.actors.filter(k=>k!==a);
    if(M.leave(slug))rebuild();
  }
  const seconds=()=>(tick*stepMs+partial)/1000;
  const entry=(c,id)=>c instanceof Map?c.get(id):Array.isArray(c)?c.find(v=>v&&(v.slug??v.g??v.id)===id):c?.[id];
  /* Giữ hàm cũ: setState(danh sách bot, trạng thái, chat). Trạng thái: chữ, hoặc {status,since,to}. */
  function setState(list,statuses,chats){
    for(const a of actors){
      const info=entry(list,a.slug),talk=entry(chats,a.slug);
      if(info||talk)a.bot={...a.bot,n:info?.name??info?.n??a.bot.n,l:info?.task??info?.l??a.bot.l,c:Array.isArray(talk)?talk:info?.c??a.bot.c};
      const raw=entry(statuses,a.slug)??info?.status,data=typeof raw==='string'?{status:raw}:raw;if(!data)continue;
      const status=aliases[data.status??data.state]??'unknown';
      if(status==='handoff'){const to=byId.get(data.to??data.target);if(to)handoff(a,to);continue;}
      const stamp=data.since??a.stamp;
      if(a.status!==status){
        if(a.status==='work')a.rise=seconds()+.55;
        a.status=status;a.changed=seconds();a.where='desk';a.stamp=data.since??++serial;
      }else if(status==='needs')a.stamp=stamp;
    }
    if(!ready){ready=true;settle();for(const a of actors)if(a.enter){a.enter=false;toDoor(a);}}
  }
  function handoff(a,b){
    if(meet||!a||!b||a===b||[a,b].some(x=>['needs','error','unknown'].includes(x.status)))return false;
    meet={actors:[a,b],until:0,limit:seconds()+60};return true;
  }
  /* họp sáng: các bot liên quan vào ngồi tới khi tan họp */
  function gather(slugs){const list=slugs.map(s=>byId.get(s)).filter(a=>a&&a.status!=='unknown').slice(0,M.meetingSeats.length);meet=list.length?{actors:list,until:0,limit:Infinity,hold:true}:meet;return list.length;}
  const adjourn=()=>{if(meet?.hold)meet=null;};
  function breaks(){                       // người nghỉ thay phiên ra khu cà phê, tối đa hai người
    const free=actors.filter(a=>a.status==='rest'&&a.role!=='director'&&!meet?.actors.includes(a)&&!posts.has(a.slug)),turn=Math.floor(seconds()/38);
    for(const a of free)a.where='desk';
    if(free.length&&seconds()>5)for(let i=0;i<Math.min(2,free.length);i++)free[(turn+i)%free.length].where='lounge';
  }
  /* giao hàng: ôm hộp ra quầy sảnh, đặt xuống rồi về. Lần lượt từng người. */
  let parcels=[];const canCarry=a=>!['needs','error','unknown'].includes(a.status)&&a.slug!==talk&&!meet?.actors.includes(a);
  function carry(slug){const a=byId.get(slug);if(!a||parcels.length>2||parcels.some(p=>p.a===a))return false;parcels.push({a,until:0,limit:0});return true;}
  function handDown(){const p=parcels[0];if(!p)return;p.limit||=seconds()+70;if(!canCarry(p.a)||seconds()>p.limit){parcels.shift();return;}if(!p.a.route&&p.a.cell===p.a.goal&&p.a.wanted==='dock'){p.until||=seconds()+1.6;if(seconds()>p.until)parcels.shift();}}
  /* Phòng sản phẩm: bot phụ trách mà đang rảnh thì ngồi ở quầy của mình. Bận việc hay chờ sếp thì vẫn ở bàn, ở phòng Giám đốc. */
  const posts=new Map(),idle=a=>a.status==='rest'||a.status==='wait';let early=true;
  function setPosts(list){posts.clear();for(const p of list)posts.set(p.slug,p);if(ready&&early&&seconds()<20&&!talk){early=false;desires();for(const a of actors)if(a.wanted==='stand'){a.cell=a.goal;a.route=null;a.intent='stand';const s=posts.get(a.slug).seat,q=N.point(a.cell);a.off={x:s.x-q.x,y:s.y-q.y};}}}   // vừa mở game: đã ngồi sẵn, không diễn cảnh đi
  const postOf=a=>!a.route&&a.wanted==='stand'&&a.intent==='stand'&&a.cell===a.goal?posts.get(a.slug)?.id??null:null;
  /** Đồ đạc vừa đổi chỗ: tính lại chỗ đứng của mọi người. */
  function resettle(){for(const a of actors){a.home=N.snap(a.desk.seat.x,a.desk.seat.y);a.route=null;a.plannedGoal=null;if(!N.open[a.cell]){const q=N.point(a.cell);a.cell=N.snap(q.x,q.y);}}}
  /* Đang nói chuyện với một bot đang nghỉ thì bot đứng lại tại chỗ, không bỏ đi giữa câu chuyện */
  let talk=null,halt=null;
  function desires(){
    breaks();
    const queue=actors.filter(a=>a.status==='needs'&&a.role!=='director').sort((a,b)=>b.stamp-a.stamp||a.i-b.i),rest=actors.filter(a=>a.where==='lounge'&&a.status==='rest');
    for(const a of actors){
      if(meet?.actors.includes(a)){a.goal=slot('meeting',meet.actors.indexOf(a));a.wanted='meeting';}
      else if(queue.includes(a)){const q=queue.indexOf(a);const n=M.slots.director.length;a.goal=q<n?slot('director',q):slot('overflow',q-n);a.wanted=q<n?'director':'overflow';}
      else if(parcels[0]?.a===a&&canCarry(a)){a.goal=slot('dock',0);a.wanted='dock';}
      else if(posts.has(a.slug)&&idle(a)&&(a.slug!==talk||postOf(a))){a.goal=posts.get(a.slug).cell;a.wanted='stand';}
      else if(a.slug===talk&&(a.status==='rest'||posts.has(a.slug)&&idle(a))&&(halt??=a.cell)!==a.home){a.goal=halt;a.wanted=a.where='lounge';}
      else if(rest.includes(a)&&a.slug!==talk){a.goal=slot('lounge',a.i%M.slots.lounge.length);if(rest.some(b=>b!==a&&b.i<a.i&&b.goal===a.goal))a.goal=slot('lounge',a.i+1);a.wanted='lounge';}
      else{a.goal=a.home;a.wanted='desk';}
    }
  }
  function arrive(a){
    if(a.intent===a.wanted)return;a.intent=a.wanted;a.heading='south';
    const log=audit.arrivals[a.slug]??={};log[a.intent]=(log[a.intent]??0)+1;
  }
  function stage(){
    handDown();desires();
    if(meet&&!meet.hold){
      if(meet.actors.some(a=>['needs','error'].includes(a.status))||seconds()>meet.limit)meet=null;
      else if(meet.actors.every(a=>!a.route&&a.cell===a.goal)){meet.until||=seconds()+14;if(seconds()>meet.until)meet=null;}
    }
    let traveling=actors.filter(a=>a.route).length;
    for(const a of [...actors].sort((x,y)=>Number(y.status==='needs')-Number(x.status==='needs')||x.stamp-y.stamp)){
      if(a.route&&a.plannedGoal===a.goal)continue;
      if(!a.route&&a.cell===a.goal){arrive(a);continue;}
      if((!a.route&&traveling>=4)||a.retry>tick||seconds()<a.rise)continue;
      const nodes=N.plan(a,a.goal,actors,tick);
      if(!nodes){a.retry=tick+5;continue;}
      const had=!!a.route;a.route=nodes.length>1?{nodes,tick}:null;a.plannedGoal=a.goal;if(a.route&&!had)traveling++;
    }
    audit.maxMoving=Math.max(audit.maxMoving,traveling);
  }
  function settle(){desires();for(const a of actors){a.cell=a.goal;a.route=null;a.intent=a.wanted;}}
  function coordinates(a,f=partial/stepMs){
    const b=N.point(a.cell),next=N.point(N.locate(a,tick+1)),dx=next.x-b.x,dy=next.y-b.y,moving=!!(dx||dy);
    const edge=moving&&(a.route?.tick===tick||a.route?.nodes.length===tick-a.route?.tick+2),e=edge?f*f*(3-2*f):f;
    return {x:b.x+dx*e,y:b.y+dy*e,moving,heading:dx>0?'east':dx<0?'west':dy>0?'south':dy<0?'north':a.heading,distance:a.distance+(moving?M.cell*e:0)};
  }
  function check(){
    for(const f of [0,.5,1]){
      const all=actors.map(a=>coordinates(a,f));
      all.forEach((p,i)=>{
        if(!M.clear(p.x,p.y))audit.offFloor++;
        for(let j=0;j<i;j++){const d=Math.hypot(p.x-all[j].x,p.y-all[j].y);audit.minSeparation=Math.min(audit.minSeparation,d);if(d<M.bodyRadius*2)audit.overlap++;}
      });
    }
  }
  function finishTick(){
    if(api.checking)check();
    for(const a of actors){
      const next=N.locate(a,tick+1);if(next!==a.cell){a.heading=coordinates(a,1).heading;a.distance+=M.cell;}
      a.cell=next;if(a.route&&tick+1>=a.route.tick+a.route.nodes.length-1)a.route=null;
    }
    tick++;stage();
  }
  function advance(ms){
    if(paused||!ready)return;
    let left=partial+Math.max(0,ms);while(left>=stepMs){left-=stepMs;partial=0;finishTick();}partial=left;
  }
  // ghế họp: chỉ là chỗ VẼ. Trên bản đồ đi lại, bot vẫn đứng ở ô cạnh ghế.
  const seatOf=(a,p)=>!p.moving&&postOf(a)?posts.get(a.slug).seat:!p.moving&&!a.route&&a.wanted==='meeting'&&a.intent==='meeting'&&a.cell===a.goal&&meet?.actors.includes(a)?M.meetingSeats[meet.actors.indexOf(a)]:null;
  function place(a,dt=0){                  // toạ độ để vẽ, bấm và treo biển tên: trượt dần vào ghế hoặc ra khỏi ghế
    const p=coordinates(a),s=seatOf(a,p),o=a.off,tx=s?s.x-p.x:0,ty=s?s.y-p.y:0,d=Math.hypot(tx-o.x,ty-o.y),go=dt*(s?95:190);
    if(d<=go){o.x=tx;o.y=ty;}else{o.x+=(tx-o.x)/d*go;o.y+=(ty-o.y)/d*go;}
    p.x+=o.x;p.y+=o.y;p.seat=s;return p;
  }
  function pose(a,p,face){
    if(p.moving)return p.heading+'-'+(Math.floor(p.distance/8.25)%4);
    const atDesk=!a.route&&a.cell===a.home&&a.wanted==='desk',s=seatOf(a,p);
    if(s){const dx=s.x-p.x,dy=s.y-p.y,left=Math.hypot(dx,dy);if(left>5)return (dy>0?'south-':'north-')+(Math.floor(left/8.25)%4);return s.far?'sit-south':'sit-north';}
    if(atDesk&&a.status!=='unknown'&&a.desk.stand==null){
      if(a.status==='rest'&&!face&&seconds()-a.changed>14)return 'sleep';
      return a.desk.back?(face?'sit-south':a.status==='work'?'type-north':'sit-north'):'type';
    }
    return face==='east'||face==='west'?face+'-1':face==='north'?'north-1':'stand';
  }
  const api={actors,byId,audit,checking:false,advance,coordinates,place,pose,setState,adopt,dismiss,setPosts,postOf,resettle,carry,carrying:a=>parcels[0]?.a===a&&a.wanted==='dock',listen(slug){talk=slug;halt=null;},handoff,gather,adjourn,seconds,stepMs,get paused(){return paused;},set paused(v){paused=!!v;},get meeting(){return meet;},get tick(){return tick;}};
  return api;
})();
