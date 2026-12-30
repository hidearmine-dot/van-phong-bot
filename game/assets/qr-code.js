'use strict';
/* Tạo mã QR tại chỗ (không gọi dịch vụ ngoài): chữ thường, mức sửa lỗi M, cỡ 1 đến 10. QrCode(text) -> mảng hàng true/false.
   Cách tính mã định dạng, mã phiên bản giống thư viện QR Code generator của Project Nayuki, nên ghi công:
   Copyright (c) Project Nayuki. (MIT License) https://www.nayuki.io/page/qr-code-generator-library */
window.QrCode = text => {
  const EC=[10,16,26,18,24,16,18,22,22,26],BLOCKS=[1,1,1,2,2,4,4,4,5,5],TOTAL=[26,44,70,100,134,172,196,242,292,346],ALIGN=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  const bytes=new TextEncoder().encode(text),v=TOTAL.findIndex((t,i)=>t-EC[i]*BLOCKS[i]>=bytes.length+(i>8?3:2));if(v<0)throw new Error('Chữ quá dài cho mã QR');
  const size=21+v*4,room=TOTAL[v]-EC[v]*BLOCKS[v];
  /* dữ liệu */
  const bits=[],put=(n,len)=>{for(let i=len-1;i>=0;i--)bits.push(n>>i&1);};put(4,4);put(bytes.length,v>8?16:8);bytes.forEach(b=>put(b,8));for(let i=0;i<4&&bits.length<room*8;i++)bits.push(0);while(bits.length%8)bits.push(0);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;data.length<room;i++)data.push(i%2?17:236);
  /* sửa lỗi Reed-Solomon */
  const exp=[],log=[];for(let i=0,x=1;i<255;i++){exp[i]=x;log[x]=i;x<<=1;if(x>255)x^=285;}const mul=(a,b)=>a&&b?exp[(log[a]+log[b])%255]:0;
  let gen=[1];for(let i=0;i<EC[v];i++){const g=[...gen,0];gen.forEach((c,j)=>{g[j+1]^=mul(c,exp[i]);});gen=g;}
  const n=BLOCKS[v],base=Math.floor(room/n),longs=room%n,parts=[];let at=0;
  for(let i=0;i<n;i++){const d=data.slice(at,at+=base+(i>=n-longs?1:0)),r=[...d,...Array(EC[v]).fill(0)];d.forEach((_,j)=>{const f=r[j];if(f)gen.forEach((g,k)=>{r[j+k]^=mul(g,f);});});parts.push([d,r.slice(d.length)]);}
  const all=[];for(let i=0;i<=base;i++)for(const [d] of parts)if(i<d.length)all.push(d[i]);for(let i=0;i<EC[v];i++)for(const [,e] of parts)all.push(e[i]);
  /* khung cố định */
  const m=Array.from({length:size},()=>Array(size).fill(null)),set=(x,y,on)=>{if(x>=0&&y>=0&&x<size&&y<size)m[y][x]=!!on;};
  for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4);}
  const A=ALIGN[v],e=A.length-1;A.forEach((cx,i)=>A.forEach((cy,j)=>{if(i===0&&j===0||i===0&&j===e||i===e&&j===0)return;for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(cx+x,cy+y,Math.max(Math.abs(x),Math.abs(y))!==1);}));
  for(let i=8;i<size-8;i++){m[6][i]=i%2===0;m[i][6]=i%2===0;}
  const spots=[[],[]];for(let i=0;i<15;i++){spots[0].push(i<6?[8,i]:i<8?[8,i+1]:i===8?[7,8]:[14-i,8]);spots[1].push(i<8?[size-1-i,8]:[8,size-15+i]);}
  spots.flat().forEach(([x,y])=>set(x,y,false));set(8,size-8,true);
  if(v>5){let r=v+1;for(let i=0;i<12;i++)r=r<<1^(r>>11)*0x1f25;const w=v+1<<12|r;for(let i=0;i<18;i++){const a=size-11+i%3,b=i/3|0;set(a,b,w>>i&1);set(b,a,w>>i&1);}}
  const free=m.map(r=>r.map(c=>c===null));
  let k=0;for(let x=size-1,up=true;x>0;x-=2,up=!up){if(x===6)x--;for(let i=0;i<size;i++){const y=up?size-1-i:i;for(const c of [x,x-1])if(free[y][c]){m[y][c]=!!(all[k>>3]>>(7-(k&7))&1);k++;}}}
  /* thử 8 kiểu phủ, lấy kiểu dễ đọc nhất */
  const MASK=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>((x/3|0)+(y/2|0))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
  let best=null;MASK.forEach((f,id)=>{
    const q=m.map((r,y)=>r.map((c,x)=>free[y][x]?c!==!f(x,y):c));let r=id;for(let i=0;i<10;i++)r=r<<1^(r>>9)*0x537;const w=(id<<10|r)^0x5412;for(const s of spots)s.forEach(([x,y],i)=>{q[y][x]=!!(w>>i&1);});
    let bad=0,dark=0;const lines=[...q,...q.map((_,x)=>q.map(r=>r[x]))];
    for(const l of lines){let run=1;for(let i=1;i<=size;i++){if(i<size&&l[i]===l[i-1])run++;else{if(run>4)bad+=run-2;run=1;}}const s=l.map(Number).join('');for(const p of ['10111010000','00001011101'])for(let i=s.indexOf(p);i>=0;i=s.indexOf(p,i+1))bad+=40;}
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){dark+=q[y][x];if(x&&y&&q[y][x]===q[y-1][x]&&q[y][x]===q[y][x-1]&&q[y][x]===q[y-1][x-1])bad+=3;}
    bad+=Math.floor(Math.abs(dark/size/size*20-10))*10;if(!best||bad<best.bad)best={bad,q};
  });
  return best.q;
};
