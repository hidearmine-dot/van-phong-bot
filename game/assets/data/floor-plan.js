'use strict';
/* BẢN VẼ TẦNG. Thay phòng mới thì chỉ sửa file này và hình trong assets/art/trong.
   Đơn vị: 1 đơn vị = 2 px của ảnh nền. Ô đi lại 24 đơn vị, tâm ô = 12 + 24k. */
window.OfficeLayout = (() => {
  const width=1704,height=912,cell=24,bodyRadius=8;
  const I='assets/art/trong/',images={floor:I+'san.webp',windows:I+'cua-so-dem.webp',desk:I+'desk.webp','desk-rear':I+'desk-rear.webp','director-desk':I+'ban-giam-doc.webp','meeting-table':I+'ban-hop.webp','meeting-chair-0':I+'ghe-hop-1.webp','meeting-chair-1':I+'ghe-hop-2.webp','meeting-chair-2':I+'ghe-hop-3.webp'};
  for(const k of ['job-board','coat-rack','boxes','bin','printer','sofa','wallclock','kanban','chair-back','it-utility','research-samples','media-kit','admin-files','visitor-side-table','lounge-recycle','hall-credenza','lobby-bench','wastebasket','equipment-case','drawer-cabinet'])images[k]=I+k+'.webp';
  const TOP=24,TOP_H=360,HALL_Y=384,LOW=528,LOW_H=360,SOUTH=888;
  // north:true = phòng phía trên hành lang, vách kính trước; false = phòng phía dưới, tường có cửa vòm.
  const rooms=[
    {id:'director',name:'Phòng Giám đốc',tag:'GIÁM ĐỐC',x:24,y:TOP,w:348,h:TOP_H,door:180,half:44,wall:92,color:'#c59a43',north:true},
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
  const hall={id:'hall',name:'Hành lang',x:24,y:HALL_Y,w:1656,h:144};
  const entrance={x:852,y:SOUTH,half:44};
  /* Bàn: phòng, ghế (tâm ô), vật riêng trên bàn (ô trong props.webp), true = ngồi phía trước bàn, quay lưng ra ngoài.
     Thứ tự phải khớp với DESKS trong bridge/lib/office.mjs. Ai ngồi bàn nào do cầu nối xếp; bàn chưa có người thì g = null. */
  const plan=[
    ['engineering',588,180,0],['engineering',756,180,1],['engineering',588,348,2,true],['engineering',756,348,3,true],
    ['market',1068,228,4],['market',1236,228,5],['media',1404,228,6],['media',1572,228,7],
    ['consulting',1068,732,8],['consulting',1236,732,9],['director',300,252,10],['admin',204,732,11],
    // bốn bàn chỉ kê khi quá 12 bot (hàng dưới, như phòng Kỹ thuật)
    ['market',1068,348,4,true],['market',1236,348,5,true],['media',1404,348,6,true],['media',1572,348,7,true]
  ].map(([room,sx,sy,prop,back=false],n)=>({n,g:null,room,prop,back,look:0,hue:null,seat:{x:sx,y:sy},x:sx+12,y:back?sy-24:sy+48}));
  const desks=plan.slice(0,12),deskBy={};
  const looks=['cu','tai-nghe','meo','robot','dai-bang','cao','tho','rong-xanh','ky-lan','gau','thu-ky','gau-meo'];   // thứ tự hàng trong nguoi/bots.webp
  const slots={
    director:[[156,276],[228,276],[84,276],[252,348],[108,348],[300,348],[60,324]],
    overflow:[[228,420],[276,420],[324,420],[372,420],[420,420],[468,420],[516,420],[564,420]],
    meeting:[[540,636],[468,804],[468,636],[612,804],[612,636],[540,804]],
    lounge:[[1476,660],[1500,708],[1524,780],[1476,828]]
  };
  // ghế họp ứng với từng chỗ ở slots.meeting: đi tới chỗ đứng cạnh ghế rồi mới ngồi vào (ghế nằm trong vùng cản của bàn)
  const meetingSeats=[[546,691,1],[472,781,0],[472,691,0],[621,781,2],[621,691,2],[546,781,1]].map(([x,y,chair])=>({x,y,chair,far:y<750}));
  const bossSeat={x:198,y:146,by:{x:96,y:146}};       // ghế sếp sau bàn, đi vòng qua điểm by
  const screen={x:458,y:565,w:78,h:40,use:{x:458,y:630}};   // màn hình phòng họp (vẽ sẵn trong nền): bấm để họp sáng
  const boss={x:80,y:178};                      // chỗ sếp đứng khi mở trang
  const board={x:330,y:182,h:92,use:{x:324,y:204}};          // bảng việc: đứng gần bấm E
  const pile={x:236,y:134,use:{x:200,y:210}};                // chồng Việc cũ trên bàn Giám đốc: câu chờ quá 3 ngày
  // vùng cản của đồ vẽ sẵn trong nền: [trái, trên, phải, dưới]
  const fixtures={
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
  assembly.push([12,18,1692,29],[12,18,29,894],[1675,18,1692,894]);
  barrier(12,1692,SOUTH,[[entrance.x,entrance.half]]);
  for(const r of rooms){
    assembly.push([r.x-5,r.y,r.x+5,r.y+r.h],[r.x+r.w-5,r.y,r.x+r.w+5,r.y+r.h],...fixtures[r.id]);
    if(r.north){barrier(r.x,r.x+r.w,r.doorY,[[r.door,r.half]]);assembly.push([r.x,r.y,r.x+r.w,r.y+r.wall]);}
    else{assembly.push([r.x,r.y,r.door-r.half,r.y+r.wall],[r.door+r.half,r.y,r.x+r.w,r.y+r.wall]);}
  }
  assembly.push([720,LOW,758-27,LOW+88],[758+27,LOW,946-27,LOW+88],[946+27,LOW,984,LOW+88]);
  const deskBox=p=>[p.x-53,p.y-34,p.x+53,p.y+2],boxOf=new Map();
  for(const p of desks)assembly.push(deskBox(p));
  for(const f of furniture)if(f.solid){boxOf.set(f,[f.x-f.solid,f.y-(f.depth??10),f.x+f.solid,f.y+1]);assembly.push(boxOf.get(f));}
  /** Cho bot ngồi bàn số seat.ban. Bàn kê thêm thì cất đồ rời đứng đúng chỗ đó (added: phải tính lại đường đi). Không còn bàn thì trả null. */
  function take(g,seat){
    const d=plan[seat?.ban];if(!d||(d.g&&d.g!==g))return null;d.g=g;d.look=Math.max(0,looks.indexOf(seat.hinh));d.hue=Number.isFinite(seat.mau)?seat.mau:null;deskBy[g]=d;d.added=false;
    if(!desks.includes(d)){
      const {x,y}=d.seat;
      for(const f of furniture.filter(f=>Math.abs(f.x-d.x)<82&&f.y>d.y-40&&f.y<y+30&&f.k!=='plant')){furniture.splice(furniture.indexOf(f),1);const i=assembly.indexOf(boxOf.get(f));if(i>=0)assembly.splice(i,1);}
      desks.push(d);assembly.push(deskBox(d));d.added=true;
    }
    return d;
  }
  /** Bot không còn trong Orca: trả bàn. */
  function leave(g){const d=deskBy[g];if(d){d.g=null;delete deskBy[g];}}
  const inside=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
  const roomAt=(x,y)=>rooms.find(r=>inside(r,x,y));
  const areaAt=(x,y)=>roomAt(x,y)??[lobby,hall].find(r=>inside(r,x,y));
  const hit=(x,y,[l,t,r,b],radius=bodyRadius)=>Math.hypot(x-Math.min(r,Math.max(l,x)),y-Math.min(b,Math.max(t,y)))<radius;
  const clear=(x,y)=>x>=32&&x<=1672&&y>=34&&y<=878&&!assembly.some(b=>hit(x,y,b));
  return {looks,take,leave,width,height,cell,bodyRadius,images,rooms,lobby,hall,entrance,desks,deskBy,slots,meetingSeats,bossSeat,boss,screen,board,pile,fixtures,furniture,rugs,marks,
    obstacles:assembly,roomAt,areaAt,hit,clear,south:SOUTH,low:LOW,hallY:HALL_Y};
})();
