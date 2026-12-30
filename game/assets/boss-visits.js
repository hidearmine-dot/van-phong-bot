'use strict';
/* Sư tử là sếp: nói chuyện với ai thì tới đứng cạnh người đó, có người vào phòng chờ thì về ghế ngồi tiếp. */
window.BossVisits = (() => {
  const M=window.OfficeLayout,N=window.OfficeNavigation,P=window.PlayerNavigation,S=window.OfficeSimulator,B=window.Boss,{phone}=window.Device,calm=matchMedia('(prefers-reduced-motion:reduce)');
  const SOON=1.8,QUIET=3000;                     // tới nơi trong chừng 2 giây; sếp vừa tự đi trong 3 giây, hay đang xem Phòng sản phẩm, thì không kéo về
  let talk=null,goal=null,hand=-1e9,auto=false,here=new Set();
  const still=()=>phone||calm.matches;           // điện thoại: khung chat che cảnh, chỉ đổi chỗ đứng
  const apart=(a,b)=>a[2]<=b[0]||a[0]>=b[2]||a[3]<=b[1]||a[1]>=b[3],body=(x,y)=>[x-16,y-58,x+16,y];
  /** Nơi bot đang ở, hoặc sắp tới nếu đang đi. */
  const spotOf=a=>{if(a.route)return {...N.point(a.goal),desk:a.wanted==='desk'};const p=S.place(a);return {x:p.x,y:p.y,desk:a.wanted==='desk'&&a.cell===a.home};};
  function beside(a){
    const p=spotOf(a),d=a.desk,others=S.actors.filter(o=>o!==a).map(spotOf),list=[];
    if(p.desk&&!d.back)for(const y of [30,18,44,6])list.push([-68,y],[92,y]);          // bàn ở trước mặt: đứng sát đầu bàn
    else if(p.desk)for(const y of [4,-2,12])list.push([-44,y],[44,y],[-60,y],[60,y]);
    for(const r of [42,54,68,84])for(const [x,y] of [[-1,0],[1,0],[-.8,.4],[.8,.4],[-.8,-.4],[.8,-.4],[0,.9],[0,-1.2]])list.push([x*r,y*r]);
    const ok=(q,strict)=>{
      if(!P.clear(q.x,q.y)||M.areaAt(q.x,q.y)!==M.areaAt(p.x,p.y))return false;const me=body(q.x,q.y);
      if(!apart(me,body(p.x,p.y))||M.desks.some(k=>(strict||k===d)&&!apart(me,[k.x-55,k.y-(k===d||q.y>k.y?66:36),k.x+55,k.y+2])))return false;
      return others.every(o=>strict?apart(me,body(o.x,o.y)):Math.hypot(o.x-q.x,o.y-q.y)>26);
    };
    const all=list.map(([x,y],i)=>({x:p.x+x,y:p.y+y,i}));
    for(const strict of [true,false]){const good=all.filter(q=>ok(q,strict)).sort((u,v)=>(u.i>>1)-(v.i>>1)||Math.hypot(u.x-B.x,u.y-B.y)-Math.hypot(v.x-B.x,v.y-B.y));if(good.length)return good[0];}
    return null;
  }
  function walk(){
    const a=S.byId.get(talk);if(!a)return;goal=a.goal+'|'+a.wanted;const q=beside(a);if(!q)return;      // hết chỗ đứng thì thôi
    const look=()=>S.place(a);auto=true;
    if(still()){const s=P.snap(q.x,q.y);if(s&&Math.hypot(s.x-q.x,s.y-q.y)<40){B.place(q);B.watch=look;}return;}
    if(Math.hypot(q.x-B.x,q.y-B.y)<6&&!B.sit){B.stop();B.watch=look;return;}
    if(B.go(q.x,q.y,null,SOON)){B.mark=null;B.watch=look;}
  }
  function home(){if(still()){B.seat();return;}auto=true;if(B.sitDown(SOON))B.mark=null;}
  return {
    /** Mở chat với một bot. Tìm đường ở khung hình sau, để khung chat mở ngay. */
    meet(slug){if(talk!==slug)S.listen(slug);talk=slug;goal=null;},
    /** Sếp tự điều khiển sư tử. */
    hand(){hand=performance.now();auto=false;},
    beside,
    tick(open,sheet){
      if(talk&&!open){talk=null;S.listen(null);}
      if(talk){const a=S.byId.get(talk);if(a&&goal!==a.goal+'|'+a.wanted)walk();}
      if(B.route&&!auto)hand=performance.now();
      // người mới vào phòng chờ: tính cả lúc vừa đứng dậy đi lẫn lúc vừa tới nơi
      const now=new Set();let knock=false;
      for(const a of S.actors)if(a.wanted==='director'){const k=a.slug+(a.route?'':'|toi');now.add(k);if(!here.has(k))knock=true;}
      here=now;if(knock&&!talk&&!sheet&&!B.sit&&B.inside()&&!window.Showroom.inRoom()&&!S.meeting?.hold&&performance.now()-hand>QUIET)home();
    }
  };
})();
