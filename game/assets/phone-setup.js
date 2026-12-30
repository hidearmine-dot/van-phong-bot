'use strict';
/* Tấm "Dùng trên điện thoại", chỉ có trên máy tính: công tắc, mã ghép dùng một lần, danh sách máy và nút gỡ. */
window.PhoneSetup = (() => {
  const H=window.Hud,T=window.Coordination,link=window.OrcaLink,{$,el,btn}=H,ours=link.live&&!window.Device.remote;
  let view=null,data=null,busy=false,note='',timer=0,key='',asking=null;
  const WAY={ready:['good','Đường vào Tailscale đã bật.'],missing:['bad','Đường vào Tailscale chưa bật, nên điện thoại chưa tới được máy này.'],other:['bad','Cổng 443 của Tailscale đang dành cho chương trình khác.'],
    funnel:['bad','Địa chỉ này đang mở ra internet bằng Funnel. Phải tắt Funnel thì mới ghép máy được.'],unknown:['bad','Chưa hỏi được Tailscale trên máy này.']};
  async function load(){clearTimeout(timer);const r=await link.phoneSetup();if(!view)return;if(r.ok)data=r;else note=r.error;draw();timer=setTimeout(load,3000);}
  async function act(body){if(busy)return;busy=true;note='';draw();const r=await link.phoneSetup(body);busy=false;if(r.ok)data=r;else note=r.error||'Chưa làm được';draw();}
  function open(){if(!ours)return;data=null;note='';key='';asking=null;view=el('div','body');H.sheet('phone',el('div','sheet scroll setup',el('h2',null,'Dùng trên điện thoại'),view),()=>{view=null;clearTimeout(timer);if(data?.code)link.phoneSetup({do:'cancel'});});load();}   // đóng tấm này thì mã chết theo
  function picture(text){
    const m=window.QrCode(text),c=el('canvas'),n=m.length+8;c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n,n);x.fillStyle='#000';m.forEach((r,j)=>r.forEach((on,i)=>{if(on)x.fillRect(i+4,j+4,1,1);}));c.setAttribute('role','img');c.setAttribute('aria-label','Mã QR để ghép điện thoại');return c;
  }
  const left=()=>{const s=Math.max(0,Math.ceil((data.code.until-Date.now())/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  function draw(){
    if(!view)return;const now=JSON.stringify([data&&{...data,code:data.code?.text,devices:data.devices.map(d=>[d.id,T.ago(d.lastAt)])},busy,note,asking]);
    if(now===key){const c=view.querySelector('.left');if(c&&data?.code)c.textContent=left();return;}key=now;
    if(!data){view.replaceChildren(el('p',note?'bad':'hint',note||'Đang xem…'));return;}
    const d=data,on=d.enabled,ready=on&&d.listening&&!['missing','other','funnel'].includes(d.way),[cls,text]=WAY[d.way]??WAY.unknown,sw=btn('switch'+(on?' on':''),()=>act({do:on?'off':'on'}),el('i'),on?'Đang cho điện thoại vào':'Đang tắt');sw.setAttribute('role','switch');sw.setAttribute('aria-checked',on);sw.disabled=busy;
    const out=[sw,el('p','hint','Chỉ tài khoản Tailscale của chủ, trên máy đã ghép, mới vào được. Máy khác trong mạng không vào được.')];
    if(note||d.error)out.push(el('p','bad',note||d.error));
    if(on){
      out.push(el('p',cls,text));
      if(d.way!=='ready'&&d.way!=='funnel'&&d.command)out.push(el('p','hint','Lệnh bật đường vào, chạy một lần trên máy này (mở cửa sổ lệnh rồi dán):'),el('code','cmd',d.command));
      out.push(el('h3',null,'Ghép thêm điện thoại'));
      if(d.code)out.push(el('div','qr',picture(d.code.link),el('div',null,el('p',null,'Quét bằng camera của điện thoại, hoặc gõ mã này:'),el('b','code',d.code.text.replace(/^(.{4})/,'$1 ')),el('p','hint','Dùng được một lần, còn ',el('b','left',left())),el('p','hint','Muốn dùng như ứng dụng: mở trang bằng Safari, chọn Chia sẻ, "Thêm vào MH chính", mở biểu tượng sư tử rồi gõ mã.'))));
      else{const b=btn('big',()=>act({do:'code'}),busy?'Đang tạo…':'Tạo mã ghép');b.disabled=busy||!ready;out.push(b);}
    }
    out.push(el('h3',null,'Máy đã ghép ('+d.devices.length+')'));
    for(const m of [...d.devices].sort((a,b)=>b.lastAt-a.lastAt))out.push(el('div','device',el('span',null,m.name,el('small',null,'Ghép '+new Date(m.createdAt).toLocaleDateString('vi-VN')+', dùng gần nhất: '+T.ago(m.lastAt)+(T.ago(m.lastAt)==='vừa xong'?'':' trước'))),
      btn('',()=>{if(asking===m.id){asking=null;act({do:'remove',id:m.id});}else{asking=m.id;draw();}},asking===m.id?'Bấm lần nữa để gỡ':'Gỡ')));
    if(!d.devices.length)out.push(el('p','hint','Chưa có máy nào.'));
    view.replaceChildren(...out);
  }
  setInterval(()=>{if(view&&data?.code){if(Date.now()>=data.code.until)load();else draw();}},1000);
  if(ours&&!window.Device.phone){$('token-phone').hidden=false;$('token-phone').onclick=open;}
  return {open};
})();
