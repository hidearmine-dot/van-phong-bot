'use strict';
/* BẢN VẼ TẦNG. Thay phòng mới thì chỉ sửa file này và hình trong assets/art/trong.
   Đơn vị: 1 đơn vị = 2 px của ảnh nền. Ô đi lại 24 đơn vị, tâm ô = 12 + 24k.
   Nhà chính bắt đầu từ x = 0. Cánh trái (Phòng sản phẩm và khúc hành lang trước cửa) nằm ở x âm, bắt đầu từ (left, top). */
window.OfficeLayout = (() => {
  const width=1704,height=912,left=-768,top=-96,cell=24,bodyRadius=8;
  const I='assets/art/trong/',images={floor:I+'san.webp',windows:I+'cua-so-dem.webp',desk:I+'desk.webp','desk-rear':I+'desk-rear.webp','director-desk':I+'ban-giam-doc.webp','meeting-table':I+'ban-hop.webp','meeting-chair-0':I+'ghe-hop-1.webp','meeting-chair-1':I+'ghe-hop-2.webp','meeting-chair-2':I+'ghe-hop-3.webp'};
  for(const k of ['job-board','coat-rack','boxes','bin','printer','sofa','wallclock','kanban','chair-back','it-utility','research-samples','media-kit','admin-files','visitor-side-table','lounge-recycle','hall-credenza','lobby-bench','wastebasket','equipment-case','drawer-cabinet'])images[k]=I+k+'.webp';
  const TOP=24,TOP_H=360,HALL_Y=384,LOW=528,LOW_H=360,SOUTH=888;
  // north:true = phòng phía trên hành lang, vách kính trước; false = phòng phía dưới, tường có cửa vòm.
  // side = cửa thông sang phòng bên trái. glass = vách kính cao vẽ sẵn, không treo biển.
  const rooms=[
    {id:'products',name:'Phòng sản phẩm',tag:'SẢN PHẨM',x:-744,y:-72,w:768,h:456,door:-375,half:62,wall:116,color:'#c98a4a',north:true,glass:true},
    {id:'director',name:'Phòng Giám đốc',tag:'GIÁM ĐỐC',x:24,y:TOP,w:348,h:TOP_H,door:180,half:44,wall:92,color:'#c59a43',north:true,side:{y:228,half:34}},
    {id:'engineering',name:'Phòng Kỹ thuật',tag:'KỸ THUẬT',x:372,y:TOP,w:612,h:TOP_H,door:684,half:44,wall:122,color:'#578e90',north:true},
    {id:'market',name:'Phòng Nghiên cứu thị trường',tag:'NGHIÊN CỨU',x:984,y:TOP,w:348,h:TOP_H,door:1164,half:44,wall:102,color:'#7a8d63',north:true},
    {id:'media',name:'Phòng Truyền thông',tag:'TRUYỀN THÔNG',x:1332,y:TOP,w:348,h:TOP_H,door:1500,half:44,wall:130,color:'#a27984',north:true},
    {id:'admin',name:'Phòng Hành chính',tag:'HÀNH CHÍNH',x:24,y:LOW,w:348,h:LOW_H,door:198,half:31,wall:90,color:'#a98460',north:false},
    {id:'meeting',name:'Phòng họp',tag:'PHÒNG HỌP',x:372,y:LOW,w:348,h:LOW_H,door:546,half:29,wall:86,color:'#708d98',north:false},
    {id:'consulting',name:'Phòng Tư vấn',tag:'TƯ VẤN',x:984,y:LOW,w:348,h:LOW_H,door:1158,half:31,wall:88,color:'#968961',north:false},
    {id:'lounge',name:'Khu nghỉ',tag:'KHU NGHỈ',x:1332,y:LOW,w:348,h:LOW_H,door:1505,half:29,wall:88,color:'#8e8b64',north:false}
  ];
  rooms.forEach(r=>{r.doorY=r.north?r.y+r.h:r.y;});
  const lobby={id:'lobby',name:'Sảnh lễ tân',tag:'SẢNH',x:720,y:LOW,w:264,h:LOW_H,wall:88,doors:[758,946],half:27,color:'#c59a43'};
  const hall={id:'hall',name:'Hành lang',x:-744,y:HALL_Y,w:2424,h:144},wing={x:-756,y:-84,r:12,b:540};
  const entrance={x:852,y:SOUTH,half:44};
  /* Bàn: phòng, ghế (tâm ô), vật riêng trên bàn (ô trong props.webp), true = ngồi phía trước bàn, quay lưng ra ngoài.
     Thứ tự phải khớp với DESKS trong bridge/lib/office.mjs. Ai ngồi bàn nào do cầu nối xếp; bàn chưa có người thì g = null. */
  const plan=[
    ['engineering',588,180,0],['engineering',756,180,1],['engineering',588,348,2,true],['engineering',756,348,3,true],
    ['market',1068,228,4],['market',1236,228,5],['media',1404,228,6],['media',1572,228,7],
    ['consulting',1068,732,8],['consulting',1236,732,9],['director',300,252,10],['admin',204,732,11],
    // bảy bàn chỉ kê khi quá 12 bot (hàng thứ hai, quay mặt ra ngoài)
    ['market',1068,300,4],['market',1236,300,5],['media',1404,300,6],['media',1572,300,7],['consulting',1068,828,8],['consulting',1236,828,9],['admin',204,828,11]
  ].map(([room,sx,sy,prop,back=false],n)=>({n,g:null,room,prop,own:prop,back,look:0,hue:null,art:null,seat:{x:sx,y:sy},x:sx+12,y:back?sy-24:sy+48}));
  // hết bàn thì đứng ở Khu nghỉ, rồi hành lang (stand: không bàn, không vùng cản)
  const standing=[[1452,732],[1428,684],[1548,684],[1452,780],[1548,732],...[...Array(14)].map((_,i)=>[1044+i*48,492])];
  const desks=plan.slice(0,12),deskBy={};
  const looks=['cu','tai-nghe','meo','robot','dai-bang','cao','tho','rong-xanh','ky-lan','gau','thu-ky','gau-meo'];   // thứ tự hàng trong nguoi/bots.webp
  /* Hình ngoài 12 hình trên nằm riêng một thư mục, tải khi có bot dùng: dự bị (du-bi) hoặc tự thêm (nhan-vat, seat.rieng) */
  const artOf=s=>s.rieng||!looks.includes(s.hinh)?{dir:'assets/'+(s.rieng?'nhan-vat/':'du-bi/')+s.hinh+'/',dang:s.dang??'dang.webp',img:(s.rieng?'own-':'du-bi-')+s.hinh,prop:(s.rieng?'do-':'do-du-bi-')+s.hinh}:null;
  const slots={
    director:[[156,276],[228,276],[84,276],[252,348],[108,348],[300,348],[60,324]],
    overflow:[[228,420],[276,420],[324,420],[372,420],[420,420],[468,420],[516,420],[564,420]],
    meeting:[[540,636],[468,804],[468,636],[612,804],[612,636],[540,804]],
    dock:[[804,708]],
    lounge:[[1476,660],[1500,708],[1524,780],[1476,828]]
  };
  // ghế họp ứng với từng chỗ ở slots.meeting: đi tới chỗ đứng cạnh ghế rồi mới ngồi vào (ghế nằm trong vùng cản của bàn)
  const meetingSeats=[[546,691,1],[472,781,0],[472,691,0],[621,781,2],[621,691,2],[546,781,1]].map(([x,y,chair])=>({x,y,chair,far:y<750}));
  const bossSeat={x:198,y:146,by:{x:96,y:146}};       // ghế sếp sau bàn, đi vòng qua điểm by
  const screen={x:458,y:565,w:78,h:40,use:{x:458,y:630}};   // màn hình phòng họp (vẽ sẵn trong nền): bấm để họp sáng
  const boss={x:80,y:178};                      // chỗ sếp đứng khi mở trang
  const board={x:330,y:182,h:92,use:{x:324,y:204}};          // bảng việc: đứng gần bấm E
  const pile={x:236,y:134,use:{x:200,y:210}};                // chồng Việc cũ trên bàn Giám đốc: câu chờ quá 3 ngày
  const dock={x:852,y:640,w:62,use:{x:876,y:708}};             // bàn nhận hàng: quầy ở sảnh, hộp để giữa đèn và chuông
  const tray={x:-337,y:386,use:{x:-352,y:408}};                  // khay giấy ở cửa Phòng sản phẩm: việc chưa rõ của sản phẩm nào
  /* Phòng sản phẩm: tám chỗ đặt quầy theo thứ tự trong sổ (hai chỗ đầu ở giữa, to hơn). (x,y) là chân quầy.
     seat: quầy có hình riêng thì chỗ ngồi lấy theo hình, xem data/stands.js */
  const stands={big:200,small:134,tall:126,pitch:178,view:{x:-360,y:160,w:792,h:478},enter:{x:-372,y:182},
    spots:[[-496,132],[-270,134],[-76,130],[-660,130],[-684,300],[-492,300],[-280,300],[-76,300]].map(([x,y],i)=>({x,y,big:i<2}))};
  // vùng cản của đồ vẽ sẵn trong nền: [trái, trên, phải, dưới]
  const fixtures={
    products:[],
    director:[[104,89,290,192],[24,56,92,132]],
    engineering:[[372,117,440,150],[540,117,665,150],[915,95,980,150]],
    market:[[984,100,1110,132],[1266,53,1332,136]],
    media:[[1332,80,1440,170],[1442,84,1490,170],[1496,95,1640,166],[1630,80,1680,172]],
    admin:[[24,566,156,630],[242,560,372,630]],
    meeting:[[430,650,664,795]],
    consulting:[[984,564,1112,628],[1204,563,1332,628]],
    lounge:[[1332,573,1430,654],[1568,560,1680,630],[1568,640,1669,734],[1338,731,1466,828],[1594,786,1671,853]]
  };
  // đồ thêm đứng rời: hình trong assets/art/trong, chân ở (x,y); solid = nửa bề ngang cản đường
  const furniture=[
    {k:'job-board',x:330,y:182,h:92,solid:28},    {k:'plant',x:46,y:366,h:58,solid:12},{k:'plant',x:350,y:366,h:58,solid:12},
    {k:'coat-rack',x:402,y:228,h:78,solid:8},{k:'boxes',x:905,y:176,h:42,solid:24},{k:'plant',x:962,y:366,h:60,solid:12},{k:'bin',x:530,y:228,h:24,solid:0},{k:'bin',x:838,y:324,h:24,solid:0},{k:'printer',x:905,y:300,h:54,solid:26},{k:'plant',x:394,y:366,h:60,solid:12},
    {k:'boxes',x:1024,y:352,h:42,solid:24},{k:'wastebasket',x:1009,y:276,h:24,solid:0},{k:'plant',x:1312,y:366,h:58,solid:12},
    {k:'coat-rack',x:1357,y:368,h:78,solid:8},{k:'bin',x:1655,y:276,h:24,solid:0},{k:'plant',x:1660,y:366,h:58,solid:12},
    {k:'boxes',x:58,y:858,h:42,solid:24},{k:'wastebasket',x:142,y:784,h:24,solid:0},{k:'plant',x:350,y:876,h:58,solid:12},{k:'drawer-cabinet',x:60,y:716,h:42,solid:22,depth:10},{k:'coat-rack',x:344,y:746,h:78,solid:8},
    {k:'plant',x:394,y:876,h:58,solid:12},{k:'plant',x:698,y:876,h:58,solid:12},
    {k:'plant',x:1006,y:876,h:58,solid:12},{k:'bin',x:1009,y:780,h:24,solid:0},{k:'coat-rack',x:1306,y:872,h:78,solid:8},
    {k:'reception',x:852,y:676,h:99,solid:56,depth:30},{k:'cooler',x:744,y:674,h:74,solid:14},{k:'plant',x:962,y:676,h:62,solid:12},
    {k:'sofa',x:768,y:800,h:44,solid:34},{k:'plant',x:742,y:876,h:60,solid:12},{k:'plant',x:962,y:876,h:60,solid:12},{k:'sofa',x:936,y:800,h:44,solid:34},
    {k:'it-utility',x:450,y:314,h:48,solid:34,depth:11},{k:'research-samples',x:1254,y:358,h:42,solid:28,depth:10},{k:'media-kit',x:1604,y:362,h:48,solid:23,depth:10},{k:'admin-files',x:302,y:862,h:50,solid:21,depth:11},
    {k:'visitor-side-table',x:1246,y:872,h:44,solid:19,depth:12},{k:'lounge-recycle',x:1526,y:862,h:42,solid:30,depth:10},{k:'hall-credenza',x:84,y:518,h:36,solid:27,depth:8},{k:'lobby-bench',x:1606,y:518,h:34,solid:38,depth:9},
    {k:'equipment-case',x:1406,y:372,h:40,solid:20,depth:10},{k:'drawer-cabinet',x:1080,y:874,h:42,solid:22,depth:10}
  ];
  // thảm vẽ lên sàn: [x,y,w,h,màu]
  const rugs=[[528,196,316,152,'#c9d3c4'],[1016,256,280,62,'#d9d2b4'],[1352,250,300,62,'#e2cfd2'],[104,752,224,66,'#e3d3b5'],[1016,752,280,66,'#d6d8bf']];
  const marks={sign:{x:865,y:570,w:86},clock:{x:806,y:572},wall:[{k:'kanban',x:826,y:122,h:40}],server:{x:945,y:92},steam:{x:1396,y:589}};
  const assembly=[];
  const barrier=(l,r,y,cuts)=>{let x=l;for(const [c,h] of cuts){assembly.push([x,y-5,c-h,y+5]);x=c+h;}assembly.push([x,y-5,r,y+5]);};
  const upright=(x,a,b,cuts=[])=>{let y=a;for(const [c,h] of cuts){assembly.push([x-5,y,x+5,c-h]);y=c+h;}assembly.push([x-5,y,x+5,b]);};
  assembly.push([12,18,1692,29],[12,LOW,29,894],[1675,18,1692,894]);
  assembly.push([wing.x,wing.y,29,wing.y+17],[wing.x,wing.y,wing.x+17,wing.b],[wing.x,LOW-5,29,wing.b],[19,wing.y,29,29]);
  barrier(12,1692,SOUTH,[[entrance.x,entrance.half]]);
  for(const r of rooms){
    const next=rooms.find(o=>o.side&&o.x===r.x+r.w&&o.y<r.y+r.h&&r.y<o.y+o.h),cut=s=>s?[[s.y,s.half]]:[];
    upright(r.x,r.y,r.y+r.h,cut(r.side));upright(r.x+r.w,r.y,r.y+r.h,cut(next?.side));assembly.push(...fixtures[r.id]);
    if(r.north){barrier(r.x,r.x+r.w,r.doorY,[[r.door,r.half]]);assembly.push([r.x,r.y,r.x+r.w,r.y+r.wall]);}
    else{assembly.push([r.x,r.y,r.door-r.half,r.y+r.wall],[r.door+r.half,r.y,r.x+r.w,r.y+r.wall]);}
  }
  assembly.push([720,LOW,758-27,LOW+88],[758+27,LOW,946-27,LOW+88],[946+27,LOW,984,LOW+88]);
  const deskBox=p=>[p.x-53,p.y-34,p.x+53,p.y+2],boxOf=new Map();
  for(const p of desks)assembly.push(deskBox(p));
  for(const f of furniture)if(f.solid){boxOf.set(f,[f.x-f.solid,f.y-(f.depth??10),f.x+f.solid,f.y+1]);assembly.push(boxOf.get(f));}
  /** Cho bot nhận chỗ số seat.ban: bàn, hoặc chỗ đứng khi hết bàn. Bàn kê thêm thì cất đồ rời đứng đúng chỗ đó (added: phải tính lại đường đi). Hết chỗ thì trả null. */
  function take(g,seat){
    let d=plan[seat?.ban];const at=standing[seat?.ban-plan.length];
    if(at)d={n:seat.ban,g:null,room:roomAt(...at)?.id??'hall',stand:seat.ban-plan.length,back:false,seat:{x:at[0],y:at[1]},x:at[0],y:at[1]};
    if(!d||(d.g&&d.g!==g))return null;
    d.g=g;d.art=artOf(seat);d.look=Math.max(0,looks.indexOf(seat.hinh));d.hue=Number.isFinite(seat.mau)?seat.mau:null;d.prop=d.art?.prop??d.own;deskBy[g]=d;d.added=false;
    if(d.stand==null&&!desks.includes(d)){
      const from=d.back?d.y-40:d.seat.y-20,to=(d.back?d.seat.y:d.y)+30;
      d.moved=furniture.filter(f=>Math.abs(f.x-d.x)<82&&f.y>from&&f.y<to&&f.k!=='plant');
      for(const f of d.moved){furniture.splice(furniture.indexOf(f),1);const i=assembly.indexOf(boxOf.get(f));if(i>=0)assembly.splice(i,1);}
      d.box=deskBox(d);desks.push(d);assembly.push(d.box);d.added=true;
    }
    return d;
  }
  /** Bot không còn trong Orca: trả chỗ. Bàn kê thêm thì dọn đi, đồ đã cất về chỗ cũ; trả true nếu phải tính lại đường đi. */
  function leave(g){
    const d=deskBy[g];if(!d)return false;d.g=null;delete deskBy[g];d.art=null;d.prop=d.own;d.hue=null;if(!d.box)return false;
    desks.splice(desks.indexOf(d),1);assembly.splice(assembly.indexOf(d.box),1);d.box=null;
    for(const f of d.moved){furniture.push(f);if(boxOf.has(f))assembly.push(boxOf.get(f));}
    return true;
  }
  /** Đặt vùng cản cho các quầy đang bày. Gọi xong phải tính lại đường đi. */
  let standBoxes=[];
  function setStands(list){
    for(const b of standBoxes)assembly.splice(assembly.indexOf(b),1);
    standBoxes=list.map(({x,y,w})=>[x-w/2,y-30,x+w/2,y+1]);assembly.push(...standBoxes);
  }
  const inside=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
  const roomAt=(x,y)=>rooms.find(r=>inside(r,x,y));
  const areaAt=(x,y)=>roomAt(x,y)??[lobby,hall].find(r=>inside(r,x,y));
  const hit=(x,y,q,radius=bodyRadius)=>{const dx=x<q[0]?q[0]-x:x>q[2]?x-q[2]:0,dy=y<q[1]?q[1]-y:y>q[3]?y-q[3]:0;return dx<radius&&dy<radius&&dx*dx+dy*dy<radius*radius;};   // gọi hàng triệu lần lúc mở game: đừng dùng Math.hypot
  const within=(x,y)=>x>=32&&x<=1672&&y>=34&&y<=878||x>=-736&&x<=40&&y>=-60&&y<=516;
  const clear=(x,y)=>within(x,y)&&!assembly.some(b=>hit(x,y,b));
  return {looks,take,leave,setStands,stands,tray,wing,left,top,width,height,cell,bodyRadius,images,rooms,lobby,hall,entrance,desks,deskBy,slots,meetingSeats,bossSeat,boss,screen,board,pile,dock,fixtures,furniture,rugs,marks,
    obstacles:assembly,roomAt,areaAt,hit,clear,south:SOUTH,low:LOW,hallY:HALL_Y};
})();
