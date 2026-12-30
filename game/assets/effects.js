'use strict';
/* Bụi chân, lá rụng, xe chạy, mây trôi, thư bay. */
window.Effects = (() => {
  const W=window.WorldPlan,bits=[],cars=[],letters=[],shaken=new Map(),clouds=Array.from({length:12},(_,i)=>({x:W.bounds.x+40+i*330+(i%3)*90,y:-260+((i*431)%1650),s:.8+(i%4)*.28}));
  let stride=0,nextCar=2.5,side=0,time=0;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  function footstep(x,y,outdoor){
    for(let i=0;i<3;i++)bits.push({k:'dust',x:x+rnd(-5,5),y:y+rnd(-2,2),vx:rnd(-9,9),vy:rnd(-13,-4),t:0,life:rnd(.3,.5),r:rnd(1.8,3.4),c:outdoor?'222,205,160':'238,214,180'});
  }
  function shake(p){
    if((shaken.get(p)??-9)>time-.9)return;shaken.set(p,time);
    for(let i=0;i<7;i++)bits.push({k:'leaf',x:p.x+rnd(-34,34),y:p.y-p.h*rnd(.35,.8),vx:rnd(-16,16),vy:rnd(16,38),t:0,life:rnd(.9,1.6),r:rnd(2,3.4),c:p.k==='blossom'?'#f6be3f':'#7dba45',a:rnd(0,6)});
  }
  function update(dt,boss,moved){
    time+=dt;
    if(moved>.15){
      stride+=moved;if(stride>27){stride=0;footstep(boss.x,boss.y,!boss.inside());}
      for(const p of W.props)if(p.shake&&Math.abs(p.x-boss.x)<(p.solid||10)+17&&Math.abs(p.y-boss.y)<22)shake(p);
    }
    for(let i=bits.length;i--;){const b=bits[i];b.t+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.k==='leaf')b.x+=Math.sin(b.t*7+b.a)*.5;if(b.t>b.life)bits.splice(i,1);}
    nextCar-=dt;
    if(nextCar<0){const l=W.road.lanes[side=1-side];cars.push({k:Math.random()<.5?'car-side':'van-side',dir:l.dir,y:l.y,x:l.dir>0?W.bounds.x-120:W.bounds.x+W.bounds.w+120,v:rnd(170,240)});nextCar=rnd(6,15);}
    for(let i=cars.length;i--;){const c=cars[i];c.x+=c.v*c.dir*dt;if(c.x<W.bounds.x-160||c.x>W.bounds.x+W.bounds.w+160)cars.splice(i,1);}
    for(const c of clouds){c.x+=11*dt;if(c.x>W.bounds.x+W.bounds.w+260)c.x=W.bounds.x-280;}
    for(let i=letters.length;i--;){const l=letters[i];l.t+=dt/l.time;if(l.t>=1){letters.splice(i,1);l.done?.();}}
  }
  const sway=(p,t)=>{const since=time-(shaken.get(p)??-9);return Math.sin(t*1.1+p.x*.013)*.012+(since<.9?Math.sin(since*26)*.055*(1-since/.9):0);};
  return {bits,cars,letters,clouds,update,sway,shake,mail(from,to,done){letters.push({from:{...from},to,t:0,time:.95,done});},get time(){return time;}};
})();
