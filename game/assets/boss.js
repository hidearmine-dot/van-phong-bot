'use strict';
/* Giám đốc: đi bằng phím hoặc theo đường tự tìm. */
window.Boss = (() => {
  const M=window.OfficeLayout,P=window.PlayerNavigation,W=window.WorldPlan,S=window.OfficeSimulator;
  const me={x:M.boss.x,y:M.boss.y,heading:'east',distance:0,moving:false,route:null,run:false,mark:null,arrive:null,stuck:0,pace:0,watch:null};
  let settle=0;                         // 0 đứng cạnh bàn, 1 đã ngồi vào ghế sếp
  const place=p=>{settle=0;return Object.assign(me,{x:p.x,y:p.y,route:null,mark:null,arrive:null,sit:false,pace:0,watch:null});};
  /* soon: số giây muốn tới nơi. Ở xa thì chạy nhanh hơn cho kịp, ở gần thì đi như thường. */
  function go(x,y,then=null,soon=0){
    const path=P.path(me,{x,y});if(!path)return false;
    let far=0,at=me;for(const p of path){far+=Math.hypot(p.x-at.x,p.y-at.y);at=p;}me.pace=soon?Math.max(230,far/Math.max(.4,soon-settle*.3)):0;me.watch=null;me.sit=false;me.route=path;me.arrive=then;me.mark={...path.at(-1),t:0};return true;
  }
  const sitDown=soon=>me.sit||go(M.boss.x,M.boss.y,()=>{me.sit=true;},soon);
  const seat=()=>{place(M.boss);me.sit=true;settle=1;};      // ngồi vào ghế ngay, không chạy
  const stop=()=>{me.route=null;me.arrive=null;me.mark=null;me.pace=0;};
  function slide(dx,dy){
    let moved=false;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/4));dx/=steps;dy/=steps;
    for(let i=0;i<steps;i++){
      const bx=me.x,by=me.y;
      if(dx&&P.clear(me.x+dx,me.y)){me.x+=dx;moved=true;}else if(dx&&!dy){const n=nudge('y',dx);moved=n||moved;}
      if(dy&&P.clear(me.x,me.y+dy)){me.y+=dy;moved=true;}else if(dy&&!dx){const n=nudge('x',dy);moved=n||moved;}
      if(dx&&dy&&me.x===bx&&me.y===by)for(const s of [.6,-.6,1.5,-1.5,3,-3,5,-5]){      // đi chéo vướng góc thì trượt qua góc
        if(P.clear(bx+s,by+dy)){me.x=bx+s;me.y=by+dy;moved=true;break;}
        if(P.clear(bx+dx,by+s)){me.x=bx+dx;me.y=by+s;moved=true;break;}
      }
    }
    return moved;
  }
  function nudge(axis,d){                 // vướng mép cửa thì tự lách sang bên thông
    for(const off of [6,-6,12,-12,18,-18,24,-24]){
      const x=me.x+(axis==='x'?off:d*2),y=me.y+(axis==='y'?off:d*2);
      if(!P.clear(x,y))continue;const s=Math.sign(off)*Math.min(Math.abs(d),Math.abs(off));
      const nx=me.x+(axis==='x'?s:0),ny=me.y+(axis==='y'?s:0);if(P.clear(nx,ny)){me.x=nx;me.y=ny;return true;}
    }
    return false;
  }
  function update(dt,keys){
    const px=me.x,py=me.y,speed=(me.run?330:205)*dt;let dx=keys.x,dy=keys.y;
    if(dx||dy){me.sit=false;me.watch=null;}
    settle=me.sit?Math.min(1,settle+dt*1.15):Math.max(0,settle-dt*3.4);
    if(settle)dx=dy=0;                  // đứng dậy khỏi ghế xong mới bước đi
    if(dx||dy){stop();const n=Math.hypot(dx,dy);slide(dx/n*speed,dy/n*speed);}
    else if(me.route&&!settle){
      let left=me.pace?me.pace*dt:speed*(me.route.length>1||me.far?1.12:1);
      while(left>0&&me.route?.length){
        const t=me.route[0],d=Math.hypot(t.x-me.x,t.y-me.y);
        if(d<=left){me.x=t.x;me.y=t.y;left-=d;me.route.shift();if(!me.route.length){const f=me.arrive;stop();f?.();}}
        else{dx=t.x-me.x;dy=t.y-me.y;me.x+=dx/d*left;me.y+=dy/d*left;left=0;}
      }
    }
    // nhường người đang đứng, không bao giờ chặn cứng
    if(me.moving)for(const a of S.actors){const p=S.coordinates(a),ex=me.x-p.x,ey=me.y-p.y,d=Math.hypot(ex,ey);if(d<15&&d>.1){const q=(15-d)*.35,nx=me.x+ex/d*q,ny=me.y+ey/d*q;if(P.clear(nx,ny)&&!me.route){me.x=nx;me.y=ny;}}}
    const mx=me.x-px,my=me.y-py,len=Math.hypot(mx,my);me.moving=len>.15;
    if(me.moving){me.distance+=len;const ax=Math.abs(mx),ay=Math.abs(my);if(ax>ay*1.15)me.heading=mx>0?'east':'west';else if(ay>ax*1.15)me.heading=my>0?'south':'north';}
    if(!me.moving&&!me.route&&!me.sit&&me.watch)face(me.watch());
    if(me.mark)me.mark.t+=dt;
    return len;
  }
  const face=p=>{const dx=p.x-me.x,dy=p.y-me.y;me.heading=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):dy>0?'south':'north';};
  // một vòng bước dài 38 đơn vị; hai khung chạm đất (0, 2) lướt nhanh, hai khung co chân giữ lâu hơn
  const beat=d=>{const k=d%38;return k<7?0:k<19?1:k<26?2:3;};
  const pose=()=>me.moving?me.heading+'-'+beat(me.distance):me.heading==='south'?'stand':me.heading==='north'?'north-2':me.heading+'-3';
  function view(){                        // chỗ và dáng để VẼ sếp
    if(!settle)return {x:me.x,y:me.y,pose:pose(),walk:me.moving?me.distance%38/38:null,seated:false};
    const a=M.boss,b=M.bossSeat.by,c=M.bossSeat,n=.26,k=settle<n?settle/n:(settle-n)/(1-n),[p,q]=settle<n?[a,b]:[b,c],back=!me.sit;
    if(settle===1)return {x:c.x,y:c.y,pose:'type',walk:null,seated:true};
    const d=settle*150;return {x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k,pose:(settle<n?back?'south':'north':back?'west':'east')+'-'+beat(d),walk:d%38/38,seated:false};
  }
  return Object.assign(me,{place,go,stop,sitDown,seat,update,face,pose,view,inside:()=>P.inBuilding(me.x,me.y)});
})();
