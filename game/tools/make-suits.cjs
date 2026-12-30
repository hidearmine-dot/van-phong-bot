// Nhuộm áo vest cho sư tử: cả bộ khung đi, ngồi và chân dung. Màu đen là hình gốc nên không tạo thêm tệp.
// node make-suits.cjs <thư mục hình gốc> [ảnh soi.png]. Chỉ nhuộm mảng vải: tìm theo từng mảng liền nhau, chừa giày, mắt, bờm, cà vạt.
const path=require('path'),fs=require('fs'),os=require('os');
const pp=require(process.env.PUPPETEER||'puppeteer-core');
const SRC=path.resolve(process.argv[2]||(console.error('Thiếu thư mục hình gốc (không nằm trong kho này).'),process.exit(1)))+'/characters/',ART=path.join(__dirname,'../assets/art/');
const COLORS={xanh:[38,74,128],do:[138,34,40],reu:[40,96,72],kem:[214,184,136],tim:[126,104,176]};
const url=f=>'data:image/png;base64,'+fs.readFileSync(SRC+f,'base64');
(async()=>{
  const b=await pp.launch({executablePath:require('../../test/chrome.cjs').path,headless:true}),p=await b.newPage();await p.goto('about:blank');
  const files=await p.evaluate(async({sheet,face,COLORS})=>{
    const load=async s=>{const i=new Image();i.src=s;await i.decode();return i;},canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
    // Giày: mảng thấp nhất của mỗi khung. Khung 1, 2 đang ngồi nên ống quần cũng xuống gần sát đất.
    const shoe=(f,top,bottom)=>f<0?top>=455:f===1||f===2?bottom>=300||top>=290:top>=274||bottom>=292&&top>=255;
    function dye(img,cell,from,rgb){
      const W=img.naturalWidth,H=img.naturalHeight,c=canvas(W,H),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const I=x.getImageData(0,0,W,H),D=I.data,mark=new Uint8Array(W*H),area=new Uint8Array(W*H);
      const info=n=>{const R=D[n*4],G=D[n*4+1],B=D[n*4+2];return [(R+G+B)/3,Math.max(R,G,B)-Math.min(R,G,B),D[n*4+3]];},cloth=n=>{const [l,s,a]=info(n);return a>200&&l>=30&&l<=92&&s<22;};
      for(let n=0;n<W*H;n++){
        const y0=n/W|0;if(y0<from||mark[n]||!cloth(n))continue;const fr=cell?(n%W)/cell|0:-1,q=[n];mark[n]=1;let top=1e9,bottom=0;
        for(const m of q){const y=m/W|0;top=Math.min(top,y);bottom=Math.max(bottom,y);for(const k of [m-1,m+1,m-W,m+W])if(k>=from*W&&k<W*H&&!mark[k]&&(!cell||((k%W)/cell|0)===fr)&&cloth(k)){mark[k]=1;q.push(k);}}
        if(!shoe(fr,top,bottom)&&q.length>(top>=250?60:5))for(const m of q)area[m]=1;else for(const m of q)area[m]=3;
      }
      // nới 2 điểm để mép vải chuyển màu mềm
      const wide=Uint8Array.from(area);for(let r=0;r<2;r++){const was=Uint8Array.from(wide);for(let n=W;n<W*H-W;n++)if(!was[n]&&[n-1,n+1,n-W,n+W].some(k=>was[k]===1||was[k]===2))wide[n]=2;}
      for(let n=0;n<W*H;n++){
        if(wide[n]!==1&&wide[n]!==2)continue;const [l,s]=info(n),i=n*4;if(wide[n]===2&&s>(l>92?30:36))continue;
        const shade=Math.pow(Math.min(l,75)/54,.62),fill=rgb.map(v=>Math.min(255,v*shade)),t=wide[n]===1?1:Math.max(0,Math.min(1,(l-14)/38)),w=l>75?Math.min(1,(l-75)/165):0;
        for(let k=0;k<3;k++){const v=D[i+k]*(1-t)+fill[k]*t;D[i+k]=v*(1-w)+D[i+k]*w;}
      }
      x.putImageData(I,0,0);return c;
    }
    const out=(c,q)=>c.toDataURL('image/webp',q),S=await load(sheet),F=await load(face),made={},view=canvas(1500,1100),v=view.getContext('2d');v.fillStyle='#8cc88a';v.fillRect(0,0,1500,1100);
    const frames=(c,s)=>{const o=canvas(15*250*s,320*s),x=o.getContext('2d');x.imageSmoothingQuality='high';for(let i=0;i<15;i++)x.drawImage(c,i*320+35,0,250,320,i*250*s,0,250*s,320*s);return o;};
    let row=0;
    for(const [k,rgb] of Object.entries(COLORS)){
      const c=dye(S,320,150,rgb),f=dye(F,0,300,rgb),small=canvas(256,256),y=small.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(f,0,0,256,256);
      made['nguoi/su-tu-'+k]=out(frames(c,.75),.9);made['phone/su-tu-'+k]=out(frames(c,.5),.86);made['nguoi/chan-dung-'+k]=out(small,.9);
      [0,1,2,4,8,12].forEach((n,i)=>v.drawImage(c,n*320+35,130,250,190,i*250,row*220,280,213));row++;
    }
    return {made,view:view.toDataURL('image/png')};
  },{sheet:url('director.png'),face:url('director-portrait.png'),COLORS});
  for(const [k,d] of Object.entries(files.made)){const buf=Buffer.from(d.split(',')[1],'base64');fs.writeFileSync(ART+k+'.webp',buf);console.log(k,(buf.length/1024).toFixed(0)+' KB');}
  if(process.argv[3])fs.writeFileSync(process.argv[3],Buffer.from(files.view.split(',')[1],'base64'));await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
