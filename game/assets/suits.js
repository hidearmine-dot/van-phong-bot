'use strict';
/* Tủ đồ Giám đốc: 6 màu vest. Nhớ trên máy này. Chỉ tải hình của màu đang mặc.
   Hình các màu do tools/make-suits.cjs nhuộm từ hình gốc; màu đen là hình gốc. */
window.Suits = (() => {
  const LIST=[['den','Đen','#363234'],['xanh','Xanh','#264a80'],['do','Đỏ','#8a2228'],['reu','Xanh rêu','#286048'],['kem','Kem','#d6b888'],['tim','Tím','#7e68b0']].map(([id,name,color])=>({id,name,color}));
  const KEY='van-phong-ao',{phone}=window.Device,has=id=>LIST.some(c=>c.id===id),listeners=new Set();
  let mode='auto',meeting=false,worn=null,turn=0;try{const v=localStorage.getItem(KEY);if(has(v))mode=v;}catch{}
  const date=()=>window.Lighting?.date()??new Date();
  let moon=null;try{moon=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'});}catch{}
  /* Ngày lễ: theo ngày dương, riêng Tết và Giỗ Tổ tính theo âm lịch có sẵn trong trình duyệt. */
  function holiday(d){
    const k=d.getDate()+'/'+(d.getMonth()+1),fixed={'1/1':'Năm mới','30/4':'ngày Thống nhất','1/5':'Quốc tế Lao động','2/9':'Quốc khánh','24/12':'Giáng sinh','25/12':'Giáng sinh'}[k];if(fixed)return fixed;
    try{const p=Object.fromEntries(moon.formatToParts(d).map(x=>[x.type,x.value]));if(p.month==='1'&&+p.day<=5)return 'Tết';if(p.month==='3'&&p.day==='10')return 'Giỗ Tổ';}catch{}return null;
  }
  function auto(d=date()){
    const h=d.getHours(),day=holiday(d);
    if(day)return {id:'do',why:'hôm nay là '+day};if(meeting)return {id:'xanh',why:'đang họp'};if(h>=18||h<5)return {id:'tim',why:'buổi tối'};return {id:'den',why:'giờ làm việc'};
  }
  const now=()=>mode==='auto'?auto():{id:mode,why:'sếp chọn'};
  const file=(id,face)=>'assets/art/'+(face?'nguoi/chan-dung-':phone?'phone/su-tu-':'nguoi/su-tu-')+id+'.webp';
  const sheet=(id=now().id)=>id==='den'?'assets/art/'+(phone?'phone':'nguoi')+'/su-tu.webp':file(id),face=(id=now().id)=>id==='den'?'assets/art/nguoi/chan-dung-su-tu.webp':file(id,true);
  /* Thay hình khi đã tải xong; tải lỗi thì mặc nguyên áo cũ và thử lại sau. */
  function tick(){
    const id=now().id,G=window.GameAssets;if(!G?.img.director||id===worn)return;if(worn===null&&G.suit===id){worn=id;return;}
    const mine=++turn,old=worn;worn=id;const im=new Image();im.onload=()=>im.decode().catch(()=>{}).then(()=>{if(mine===turn){G.img.director=im;listeners.forEach(f=>f());}});im.onerror=()=>{if(mine===turn)setTimeout(()=>{if(mine===turn)worn=old;},8000);};im.src=sheet(id);
  }
  function set(v){mode=has(v)?v:'auto';try{localStorage.setItem(KEY,mode);}catch{}tick();}
  return {LIST,holiday,auto,now,sheet,face,tick,set,onChange(f){listeners.add(f);},get mode(){return mode;},set meeting(v){meeting=!!v;tick();},open(){
    const H=window.Hud,{el,btn}=H,pic=el('img'),why=el('p','why'),row=el('div','swatches'),self=btn('self',()=>{set('auto');draw();},'Tự đổi theo giờ và dịp');pic.alt='';
    const draw=()=>{const n=now(),c=LIST.find(c=>c.id===n.id);pic.src=face(n.id);why.textContent=mode==='auto'?'Đang mặc '+c.name.toLowerCase()+', vì '+n.why+'.':'Đang mặc '+c.name.toLowerCase()+'.';self.classList.toggle('on',mode==='auto');self.setAttribute('aria-pressed',mode==='auto');
      row.replaceChildren(...LIST.map(c=>{const b=btn(mode===c.id?'on':'',()=>{set(c.id);draw();},el('i'),el('span',null,c.name));b.firstChild.style.background=c.color;b.setAttribute('aria-pressed',mode===c.id);return b;}));};
    draw();H.sheet('tudo',el('div','sheet board suit',el('h2',null,'Tủ đồ Giám đốc'),pic,why,row,self,el('p','hint','Sáng đen, họp xanh, tối tím, ngày lễ đỏ.')));
  }};
})();
