'use strict';
window.GameCamera = (() => {
  const B=window.WorldPlan.bounds,{phone}=window.Device,cam={x:852,y:1100,z:1,cw:0,ch:0,ratio:1,zoom:1,free:null,focus:null,shot:null,side:0};   // side: số px bên phải bị cuốn sổ chat che
  const base=()=>phone?1.12:Math.max(1.42,cam.ch/1080*1.92),least=()=>Math.max(cam.cw/B.w,cam.ch/B.h);
  const goalZ=k=>Math.max(least(),Math.min(3.2,base()*k));
  function clamp(p,z){
    const hw=cam.cw/2/z,hh=cam.ch/2/z,fit=(v,lo,hi)=>lo>hi?(lo+hi)/2:Math.min(hi,Math.max(lo,v));
    return {x:fit(p.x,B.x+hw,B.x+B.w-hw+cam.side/z),y:fit(p.y,B.y+hh,B.y+B.h-hh)};
  }
  function resize(canvas){
    cam.cw=phone?canvas.clientWidth:innerWidth;cam.ch=phone?canvas.clientHeight:innerHeight;cam.ratio=Math.min(phone?2:1.5,devicePixelRatio||1);
    canvas.width=Math.round(cam.cw*cam.ratio);canvas.height=Math.round(cam.ch*cam.ratio);
    cam.zoom=Math.max(least()/base(),cam.zoom);
  }
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  // trong nhà thì ưu tiên thấy phòng ốc hơn bãi cỏ bên cạnh
  const EDGE=phone?14:90;
  function indoor(p,z,player){if(!player.inside())return p;const hw=cam.cw/2/z,hh=cam.ch/2/z,L=window.OfficeLayout;const wing=player.x<20;return {x:hw*2>L.width-L.left?p.x:Math.min(L.width+EDGE-hw,Math.max(L.left+hw-EDGE,p.x)),y:Math.max(hh-(wing?148:64),p.y)};}
  function target(player){
    if(cam.focus){const p=cam.focus();if(p.z)return {...clamp(p,p.z),z:p.z};const z=goalZ(Math.max(1.06,Math.min(cam.zoom,1.35)));const half=(cam.cw-cam.side)/2/z,L=window.OfficeLayout,x=half*2>L.width-L.left?p.x:Math.min(L.width+90-half,Math.max(L.left+half-90,p.x));return {...clamp({x:x+cam.side/2/z,y:Math.max(cam.ch/2/z-64,p.y-20)},z),z};}
    const z=goalZ(cam.zoom),p=cam.free??indoor({x:player.x,y:player.y-30},z,player);return {...clamp(p,z),z};
  }
  function update(dt,player){
    const t=target(player);
    if(cam.shot){
      const s=cam.shot;s.t=Math.min(1,s.t+dt/s.time);const k=ease(s.t);
      cam.x=s.from.x+(t.x-s.from.x)*k;cam.y=s.from.y+(t.y-s.from.y)*k;cam.z=s.from.z+(t.z-s.from.z)*k;
      const c=clamp(cam,cam.z);cam.x=c.x;cam.y=c.y;if(s.t>=1)cam.shot=null;return;
    }
    const k=1-Math.exp(-dt*(cam.focus?6.5:7.5));
    cam.x+=(t.x-cam.x)*k;cam.y+=(t.y-cam.y)*k;cam.z+=(t.z-cam.z)*k;
    cam.z=Math.max(least(),cam.z);const c=clamp(cam,cam.z);cam.x=c.x;cam.y=c.y;
  }
  function wheel(delta,mx,my,player){
    const before=world(mx,my),old=cam.zoom;
    cam.zoom=Math.max(least()/base(),Math.min(3/base(),cam.zoom*Math.exp(-delta*.0012)));
    if(cam.free&&old!==cam.zoom){const z=goalZ(cam.zoom);cam.free=clamp({x:before.x-(mx-cam.cw/2)/z,y:before.y-(my-cam.ch/2)/z},z);}
  }
  // hai ngón: phóng quanh điểm giữa hai ngón và kéo theo
  function pinch(ratio,mx,my,dx,dy){
    const w=world(mx-dx,my-dy);cam.zoom=Math.max(least()/base(),Math.min(3/base(),cam.zoom*ratio));const z=goalZ(cam.zoom);cam.focus=null;
    cam.free=clamp({x:w.x-(mx-cam.cw/2)/z,y:w.y-(my-cam.ch/2)/z},z);cam.x=cam.free.x;cam.y=cam.free.y;cam.z=z;
  }
  const screen=(x,y)=>({x:cam.cw/2+(x-cam.x)*cam.z,y:cam.ch/2+(y-cam.y)*cam.z});
  const world=(x,y)=>({x:cam.x+(x-cam.cw/2)/cam.z,y:cam.y+(y-cam.ch/2)/cam.z});
  return Object.assign(cam,{resize,update,screen,world,wheel,pinch,clamp,least,base,snap(p){const t=target(p);Object.assign(cam,{x:t.x,y:t.y,z:t.z,shot:null});},
    fly(from,time){Object.assign(cam,from);cam.shot={from:{...from},t:0,time};}});
})();
