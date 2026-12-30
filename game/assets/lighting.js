'use strict';
window.Lighting = (() => {
  const M=window.OfficeLayout,W=window.WorldPlan,cv=document.createElement('canvas'),c=cv.getContext('2d');
  const glow=document.createElement('canvas');glow.width=glow.height=128;
  {const g=glow.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,214,150,1)');r.addColorStop(.45,'rgba(255,184,104,.48)');r.addColorStop(1,'rgba(255,160,80,0)');g.fillStyle=r;g.fillRect(0,0,128,128);}
  const cloud=document.createElement('canvas');cloud.width=210;cloud.height=80;
  {const g=cloud.getContext('2d');if('filter' in g)g.filter='blur(6px)';else g.shadowColor='rgba(66,86,112,.5)',g.shadowBlur=12;g.fillStyle='rgba(66,86,112,.3)';g.beginPath();for(const [x,y,a,b] of [[105,44,62,18],[142,34,40,17],[68,42,38,14]]){g.moveTo(x+a,y);g.ellipse(x,y,a,b,0,0,6.29);}g.fill();}
  let mode='auto',clock=null;
  const date=()=>clock??new Date();
  // giờ: [đêm, màu nền ngoài trời, màu trong nhà, nắng xiên, độ nghiêng, tên buổi]
  const keys=[[0,[62,72,132],[150,138,160],0,0],[5.2,[70,80,140],[152,140,162],0,0],[6.6,[255,226,196],[255,242,226],.6,.95],[9,[255,248,232],[255,250,240],.8,.8],[12,[255,255,250],[255,255,250],.45,.2],[15,[255,250,234],[255,250,238],.6,-.5],
    [17.2,[255,214,160],[255,232,200],.7,-.95],[18.4,[196,150,160],[210,180,180],.2,-1],[19.4,[80,84,146],[160,146,166],0,0],[24,[62,72,132],[150,138,160],0,0]];
  function phase(){
    const d=date(),h=mode==='day'?10:mode==='night'?22:d.getHours()+d.getMinutes()/60;
    let i=0;while(i<keys.length-2&&keys[i+1][0]<=h)i++;const a=keys[i],b=keys[i+1],k=(h-a[0])/(b[0]-a[0]),mix=(x,y)=>x+(y-x)*k,rgb=(x,y)=>x.map((v,j)=>mix(v,y[j])|0);
    const out=rgb(a[1],b[1]),night=Math.max(0,Math.min(1,(250-out[0])/170));
    return {h,night,out,room:rgb(a[2],b[2]),sun:mix(a[3],b[3]),angle:mix(a[4],b[4]),name:h<5||h>=22?'Khuya':h<11?'Buổi sáng':h<13?'Buổi trưa':h<18?'Buổi chiều':'Buổi tối'};
  }
  const css=(v,k=1)=>`rgb(${v.map(x=>x*k|0)})`;
  function paint(ctx,cam,p,roof,busy,screens,clouds,sources){
    const q=.25,w=Math.ceil(cam.cw*q),h=Math.ceil(cam.ch*q);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.fillStyle=css(p.out);c.fillRect(0,0,w,h);
    c.setTransform(cam.z*q,0,0,cam.z*q,w/2-cam.x*cam.z*q,h/2-cam.y*cam.z*q);
    for(const k of clouds)c.drawImage(cloud,k.x-210*k.s,k.y-80*k.s,420*k.s,160*k.s);
    if(roof<1){
      c.globalAlpha=1-roof;c.fillStyle=css(p.room);c.fillRect(12,12,1680,884);{const z=M.wing;c.fillRect(z.x,z.y,12-z.x,z.b-z.y);}
      for(const r of M.rooms)if(!busy.has(r.id)){c.fillStyle=p.night>.4?'rgba(58,58,104,.42)':'rgba(120,104,96,.13)';c.fillRect(r.x,r.y,r.w,r.h);}
      c.globalAlpha=1;
    }
    const n=p.night;
    if(n>.05){
      c.globalCompositeOperation='lighter';
      const spot=(x,y,r,a)=>{c.globalAlpha=Math.min(1,a*n);c.drawImage(glow,x-r,y-r,r*2,r*2);};
      for(const s of sources)spot(s.x,s.y,s.r,s.a??.8);
      const inn=1-roof;
      if(inn>.02){
        for(const r of M.rooms){const on=busy.has(r.id);spot(r.x+r.w*.24,r.y+70,150,(on?.62:.16)*inn);spot(r.x+r.w*.78,r.y+70,150,(on?.62:.16)*inn);if(on)spot(r.x+r.w/2,r.y+230,210,.4*inn);}
        for(const x of [-650,-375,-110,120,420,720,1020,1320,1590])spot(x,456,130,.45*inn);spot(852,700,190,.7*inn);
        for(const d of screens)spot(d.x+8,d.y-46,54,.5*inn);
      }
      if(roof>.02){for(const x of [-650,-90])spot(x,450,110,.75*roof);for(const x of [146,428,1268,1558])spot(x-0,820,110,.75*roof);spot(852,840,170,.95*roof);spot(870,690,170,.5*roof);}
      c.globalAlpha=1;
    }
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='multiply';ctx.imageSmoothingEnabled=true;ctx.drawImage(cv,0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore();
  }
  function shafts(ctx,p){
    if(p.sun<.05)return;ctx.save();ctx.globalCompositeOperation='screen';
    for(const r of M.rooms.filter(r=>r.north&&!r.glass)){
      ctx.save();ctx.beginPath();ctx.rect(r.x+4,r.y+4,r.w-8,r.h-8);ctx.clip();
      for(let j=0;j<(r.w>400?6:4);j++){
        const x=r.x+70+j*(r.w>400?84:58),y=r.y+66,run=p.angle*110,g=ctx.createLinearGradient(x,y,x+run,y+190);
        g.addColorStop(0,`rgba(255,222,150,${p.sun*.26})`);g.addColorStop(1,'rgba(255,217,134,0)');ctx.fillStyle=g;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+38,y);ctx.lineTo(x+44+run,y+190);ctx.lineTo(x+run,y+190);ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  return {paint,shafts,phase,date,glow,get mode(){return mode;},set mode(v){mode=v;},setClock(d){clock=d;}};
})();
