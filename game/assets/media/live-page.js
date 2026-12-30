'use strict';
/* Trang bot vẽ (mockup) chạy ngay trong dòng chat, cao vừa nội dung. Khung cách ly: nguồn riêng, không mạng, không gọi được
   cầu nối, không mở cửa sổ, không đổi được trang game. Trang chỉ báo ra ngoài hai con số: chiều cao và bề rộng. */
window.LivePage = (() => {
  const {el,btn}=window.Hud,link=window.OrcaLink,boxes=new Set(),tall=new Map(),MOST=window.Device.phone?4:8,LOW=60,HIGH=3200;let order=0;
  let near=null;const watch=()=>near??=new IntersectionObserver(list=>{for(const x of list){const b=x.target.box;b.near=x.isIntersecting;if(b.near)start(b);}},{root:document.querySelector('#talk .pages'),rootMargin:'900px 0px'});   // phải tính từ chính trang giấy đang cuộn
  function start(b){
    b.used=++order;if(b.frame||!b.root.isConnected)return;
    for(const o of boxes)if(!o.root.isConnected){near.unobserve(o.root);boxes.delete(o);}
    boxes.add(b);const running=[...boxes].filter(o=>o.frame);
    if(running.length>=MOST){const o=running.filter(o=>!o.near).sort((x,y)=>x.used-y.used)[0];if(o){o.frame.remove();o.frame=null;o.scale=0;}}   // xa màn hình thì tắt cho nhẹ máy
    const f=b.frame=el('iframe');f.setAttribute('sandbox','allow-scripts');f.referrerPolicy='no-referrer';f.title=b.ref.name;f.src=link.pageUrl(b.ref.id,true);b.hold.replaceChildren(f);
  }
  addEventListener('message',e=>{
    let h=e.data?.cao;if(e.origin!=='null'||typeof h!=='number'||!(h>0&&h<1e6))return;
    const b=[...boxes].find(b=>b.frame&&b.frame.contentWindow===e.source);if(!b)return;
    const w=e.data.rong,room=b.hold.clientWidth-20;       // điện thoại: trang vẽ cho màn rộng thì thu nhỏ để thấy trọn, phóng to thì xem cỡ thật
    if(window.Device.phone&&room>0&&w>room*1.12&&w<1e4&&!b.scale){const real=Math.min(1100,Math.ceil(w));b.scale=room/real;b.frame.style.cssText='width:'+real+'px;height:'+h+'px;transform-origin:0 0;transform:scale('+b.scale+')';}
    if(b.scale){b.frame.style.height=Math.min(HIGH,h)+'px';h=h*b.scale;}
    const now=Math.min(HIGH,Math.max(LOW,Math.ceil(h))),step=now-(b.h??0);
    if(b.h!=null&&step>0&&step<=80&&step===b.step){if(++b.loop>2)return;}else b.loop=0;b.step=step;   // trang cao theo khung thì dừng, đừng đuổi nhau mãi
    b.h=now;tall.set(b.ref.id,now);b.hold.style.height=now+'px';b.root.dispatchEvent(new CustomEvent('grow',{bubbles:true}));
  });
  function box(ref){
    const hold=el('div','hold'),root=el('figure','visual',el('figcaption',null,el('b',null,ref.name),btn('grow',()=>window.DocView.open(ref),'⤢ Phóng to')),hold);
    hold.style.height=(tall.get(ref.id)??320)+'px';root.box={ref,root,hold,frame:null,h:null,near:false,loop:0};watch().observe(root);return root;
  }
  return {box};
})();
