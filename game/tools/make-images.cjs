// Nén bộ hình gốc về đúng cỡ hiển thị, ghi vào assets/art. Đổi hình gốc thì chạy lại: node make-images.cjs <thư mục hình gốc>
// Đổi nội dung một hình đã phát hành thì đổi luôn tên tệp: điện thoại giữ hình cũ theo tên.
const path=require('path'),fs=require('fs'),os=require('os');
const pp=require(process.env.PUPPETEER||'puppeteer-core');
const SRC=path.resolve(process.argv[2]||(console.error('Thiếu thư mục hình gốc (không nằm trong kho này).'),process.exit(1))).replaceAll('\\','/'),OUT=path.join(__dirname,'../assets/art/');
// k = số px cho mỗi đơn vị cảnh. Máy tính hiển thị 1,9 đến 2,9; iPhone khoảng 2,2.
const jobs=[],add=(out,src,o)=>jobs.push({out,src:SRC+'/'+src,...o});
const IN={'job-board':92,'coat-rack':78,boxes:42,bin:24,printer:54,sofa:44,wallclock:24,kanban:40,'it-utility':48,'research-samples':42,'media-kit':48,'admin-files':50,'visitor-side-table':44,'lounge-recycle':42,'hall-credenza':36,'lobby-bench':34,'chair-back':38,wastebasket:24,'equipment-case':40,'drawer-cabinet':42};
const OUTD={tree:156,pine:156,blossom:138,bush:44,flowers:30,lamp:108,fountain:96,bench:46,flag:170,mailbox:46,'car-front':74,'car-front-2':74,scooter:46,'car-side':82,'van-side':104,fence:40,gate:132};
for(const [n,h] of Object.entries(IN))add('trong/'+n,`interior/${n}.png`,{h:h*3,q:.86});
for(const n of ['desk','desk-rear'])add('trong/'+n,`interior/${n}.png`,{h:146,q:.9});
add('trong/ban-giam-doc','interior/occluders/director-desk.png',{h:276,q:.88});
add('trong/ban-hop','interior/occluders/meeting-table.png',{h:320,q:.88});
for(const i of [1,2,3])add('trong/ghe-hop-'+i,`interior/occluders/meeting-chair-${i}.png`,{h:320,q:.85});
for(const [n,h] of Object.entries(OUTD))add('ngoai/'+n,`outdoor/${n}.png`,{h:Math.round(h*2.5),q:.84});
add('trong/san','interior/floor.webp',{q:.82,floor:true});add('phone/san','interior/floor.webp',{q:.62,floor:true});
add('trong/cua-so-dem','interior/night-windows.webp',{h:1368,q:.7});add('phone/cua-so-dem','interior/night-windows.webp',{h:912,q:.6});
add('ngoai/dat','outdoor/ground.webp',{q:.76});add('phone/dat','outdoor/ground.webp',{h:1830,q:.66});
add('ngoai/mai','outdoor/roof.webp',{h:1350,q:.78});add('phone/mai','outdoor/roof.webp',{h:1080,q:.64});
add('ngoai/mat-tien','outdoor/facade.webp',{q:.76});add('phone/mat-tien','outdoor/facade.webp',{h:255,q:.65});
// nhân vật: cắt bớt lề trống hai bên mỗi khung (bot 160 -> 124, sư tử 320 -> 250) cho nhẹ bộ nhớ
add('nguoi/bots','characters/bots-plus.webp',{cell:160,keep:124,q:.88});add('phone/bots','characters/bots-plus.webp',{cell:160,keep:124,q:.8});
add('nguoi/su-tu','characters/director.png',{cell:320,keep:250,scale:.75,q:.9});add('phone/su-tu','characters/director.png',{cell:320,keep:250,scale:.5,q:.86});
add('khung/go','ui/wood-frame.png',{h:290,q:.84});add('khung/chan-dung','ui/portrait-frame.png',{h:212,q:.88});add('khung/thoai','ui/dialog-frame.png',{h:280,q:.86});add('khung/giay','ui/parchment.png',{h:442,q:.82});
add('nguoi/chan-dung-su-tu','characters/director-portrait.png',{h:256,q:.9});
(async()=>{
  const b=await pp.launch({executablePath:require('../../test/chrome.cjs').path,headless:true,args:['--allow-file-access-from-files']}),p=await b.newPage();
  const page=path.join(os.tmpdir(),'cty-nen-hinh.html');fs.writeFileSync(page,'<title>nén</title>');await p.goto('file:///'+page.replaceAll('\\','/'));
  let total=0;const only=process.env.ONLY&&new RegExp(process.env.ONLY);
  for(const j of jobs){
    if(only&&!only.test(j.out))continue;
    const r=await p.evaluate(async j=>{
      const i=new Image();i.src='file:///'+encodeURI(j.src);await i.decode();
      const W=i.naturalWidth,H=i.naturalHeight,c=document.createElement('canvas'),x=c.getContext('2d');
      if(j.cell){
        const s=j.scale||1,n=W/j.cell,m=H/j.cell,off=(j.cell-j.keep)/2;c.width=n*j.keep*s;c.height=H*s;x.imageSmoothingQuality='high';
        const t=document.createElement('canvas');t.width=W;t.height=H;const y=t.getContext('2d',{willReadFrequently:true});y.drawImage(i,0,0);const d=y.getImageData(0,0,W,H).data;let cut=0;
        for(let v=0;v<H;v++)for(let u=0;u<W;u++){const k=u%j.cell;if((k<off||k>=off+j.keep)&&d[(v*W+u)*4+3]>24)cut++;}
        for(let v=0;v<m;v++)for(let u=0;u<n;u++)x.drawImage(i,u*j.cell+off,v*j.cell,j.keep,j.cell,u*j.keep*s,v*j.cell*s,j.keep*s,j.cell*s);
        const blob=await new Promise(ok=>c.toBlob(ok,'image/webp',j.q));return {w:c.width,h:c.height,cut,data:await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(blob);})};
      }
      const k=Math.min(1,(j.h||H)/H);c.width=Math.round(W*k);c.height=Math.round(H*k);x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);
      if(j.floor){          // hai cửa sổ (phòng Kỹ thuật, phòng họp) trong hình gốc bị cắt cụt chân rèm: chép cửa sổ nguyên vẹn ở Khu nghỉ sang
        for(const [dx,dy] of [[-1541,0],[-1155,-1004]]){
          x.drawImage(i,2717+dx,1171+dy,176,13,2717+dx,1155+dy,176,13);                                    // xoá vết cắt bằng mảng tường ngay bên dưới
          for(const [l,t,w,h] of [[2717,1063,176,60],[2725,1123,168,32],[2725,1155,22,11],[2861,1155,32,11]])x.drawImage(i,l,t,w,h,l+dx,t+dy,w,h);
        }
      }
      const blob=await new Promise(ok=>c.toBlob(ok,'image/webp',j.q));
      return {w:c.width,h:c.height,data:await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(blob);})};
    },j);
    const buf=Buffer.from(r.data.split(',')[1],'base64'),f=OUT+j.out+'.webp';fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,buf);total+=buf.length;
    console.log(j.out.padEnd(26),`${r.w}x${r.h}`.padEnd(11),(buf.length/1024).toFixed(0)+' KB',r.cut?`MẤT ${r.cut} điểm ở lề`:'');
  }
  // biểu tượng trên màn hình điện thoại
  for(const n of [180,192,512]){const d=await p.evaluate(async(src,n)=>{const i=new Image();i.src='file:///'+encodeURI(src);await i.decode();const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),g=x.createRadialGradient(n/2,n*.42,n*.1,n/2,n/2,n*.75);g.addColorStop(0,'#ffe07a');g.addColorStop(1,'#f0a800');x.fillStyle=g;x.fillRect(0,0,n,n);x.imageSmoothingQuality='high';x.drawImage(i,-n*.13,n*.03,n*1.26,n*1.26);return c.toDataURL('image/png');},SRC+'/characters/director-portrait.png',n);fs.writeFileSync(path.join(__dirname,'../assets/phone/icon-'+n+'.png'),Buffer.from(d.split(',')[1],'base64'));}
  console.log('Tổng',(total/1048576).toFixed(2),'MB');await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
