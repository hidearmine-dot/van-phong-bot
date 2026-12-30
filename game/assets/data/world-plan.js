'use strict';
/* CẢNH NGOÀI TRỜI. Mỗi hình là một file trong assets/art/ngoai, do tools/make-images.cjs nén từ hình gốc.
   Vật có chân ở (x,y); h = chiều cao; solid = nửa bề ngang cản đường. */
window.WorldPlan = (() => {
  const LEFT=780,bounds={x:-440-LEFT,y:-340,w:2584+LEFT,h:1830},ground={x:-440,w:2584};   // ground: phần có hình nền; bên trái nối bằng ảnh lật của chính nó
  const walk={x0:-310-LEFT,y0:-236,x1:2010,y1:1268};
  const O='assets/art/ngoai/',at=(...names)=>Object.fromEntries(names.map(n=>[n,O+n+'.webp']));
  const images={ground:O+'dat.webp',roof:O+'mai.webp',facade:O+'mat-tien.webp',
    ...at('gate','tree','pine','blossom','bush','fence','lamp','bench','flag','mailbox','fountain','flowers','car-front','car-front-2','car-side','van-side','scooter')};
  const building={x:8,y:-86,r:1696,b:900,roofY:-86};
  const gate={x:852,y:1206,half:62},drive={x:1530,half:62};gate.fenceY=1206;
  const props=[];
  const put=(k,x,y,h,solid=0,extra={})=>props.push({k,x,y,h,solid,...extra});
  // cây trong sân
  for(const [k,x,y,h] of [['tree',-930,120,150],['blossom',-900,430,138],['tree',-1010,700,152],['pine',-860,860,150],['blossom',-985,1090,138],['tree',-690,1100,150],['blossom',-545,790,138],['pine',-400,1010,150],['tree',-215,700,152],['pine',-90,900,150],['tree',-230,1090,150],
    ['tree',1800,140,150],['pine',1930,330,152],['blossom',1810,560,138],['tree',1940,800,152],['pine',1790,960,146],['tree',1900,1130,148],
    ['tree',60,-130,146],['pine',330,-140,144],['blossom',610,-128,130],['tree',890,-135,146],['pine',1170,-140,144],['blossom',1420,-128,130],['tree',1660,-135,146],
    ['tree',300,1010,146],['blossom',140,1130,136],['blossom',566,1005,134],['tree',1160,1130,146]])put(k,x,y,h,9,{shake:true});
  // cây ngoài hàng rào và bên kia đường
  for(const [k,x,y,h] of [['tree',-1175,-60,156],['pine',-1165,250,156],['tree',-1180,560,156],['pine',-1170,860,154],['tree',-1175,1130,156],['tree',-960,-262,150],['pine',-690,-268,146],['blossom',-430,-264,138],['tree',2095,-60,156],['pine',2090,260,156],['tree',2100,560,156],['pine',2085,860,154],['tree',2095,1130,156],
    ['pine',-200,-262,150],['tree',180,-268,150],['pine',480,-262,146],['tree',760,-268,150],['blossom',1040,-264,138],['tree',1300,-268,150],['pine',1560,-262,146],['tree',1840,-268,150]])put(k,x,y,h,0);
  for(let i=0,x=-400-LEFT;x<2140;x+=182+((i*37)%50),i++)put(['tree','pine','blossom'][i%3],x,1534,140,0,{front:true});
  for(const x of [-760,-560,-330,-140])put('bush',x,600,44,20,{shake:true});
  for(const x of [-660,-450,-240])put('flowers',x,588,30,46);
  for(const x of [-60,430,1300,1720])put('bush',x,x%3?1010:940,44,20,{shake:true});
  for(const x of [250,470])put('bush',x,1188,42,20,{shake:true});
  for(const x of [140,330,520,1130,1320,1500,1650])put('flowers',x,926,30,46);
  put('flowers',700,926,30,46);
  for(let x=70;x<1660;x+=132)put('bush',x+(x%3)*9,2,40,0);
  for(const y of [1000,1130]){put('lamp',775,y,104,5,{light:[0,-92,150]});put('lamp',929,y,104,5,{light:[0,-92,150]});}
  for(const x of [-930,-540,-150,380,1290,1960])put('lamp',x,1226,108,5,{light:[0,-96,170]});
  put('lamp',-300,860,104,5,{light:[0,-92,150]});put('lamp',-850,640,104,5,{light:[0,-92,150]});put('lamp',-880,250,104,5,{light:[0,-92,150]});put('lamp',1770,360,104,5,{light:[0,-92,150]});
  put('fountain',420,1100,96,62,{depth:46,water:true});put('bench',290,1160,46,34);
  put('flag',962,1004,170,6);put('mailbox',738,1228,46,9);
  put('car-front',1395,1100,74,38,{depth:36});put('car-front-2',1690,1100,74,38,{depth:36});put('scooter',1520,1046,46,22);put('scooter',1575,1046,46,22);
  // hàng rào: đoạn dài 60 đơn vị
  const fence=[];
  for(let x=-326-LEFT;x<2026;x+=60){const c=x+30;if(Math.abs(c-gate.x)>gate.half+22&&Math.abs(c-drive.x)>drive.half+24)fence.push([x,gate.fenceY]);fence.push([x,-240]);}
  const solids=[[-400-LEFT,-330,2100,-240],[-400-LEFT,-330,-318-LEFT,1500],[2022,-330,2100,1500]];
  for(const [x,y] of fence)solids.push([x-1,y-6,x+61,y+3]);
  solids.push([gate.x-gate.half-28,gate.y-10,gate.x-gate.half+4,gate.y+3],[gate.x+gate.half-4,gate.y-10,gate.x+gate.half+28,gate.y+3]);
  for(const p of props)if(p.solid)solids.push([p.x-p.solid,p.y-(p.depth??9),p.x+p.solid,p.y+2]);
  const road={top:1290,bottom:1420,lanes:[{y:1346,dir:-1},{y:1408,dir:1}]};
  return {ground,bounds,walk,images,building,gate,drive,props,fence,solids,road,start:{x:852,y:1235}};
})();
