'use strict';
/* Trang ghép. Mã nằm sau dấu # nên không đi vào địa chỉ gửi cho máy chủ; đọc xong là xoá khỏi thanh địa chỉ. */
(() => {
  const $=id=>document.getElementById(id),code=$('code'),go=$('go'),say=$('say'),app=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  const found=location.hash.slice(1).replace(/[^0-9a-z]/gi,'').slice(0,8).toUpperCase();
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  const pretty=v=>v.replace(/[^0-9a-z]/gi,'').slice(0,8).toUpperCase().replace(/^(.{4})(?=.)/,'$1 ');
  if(found){code.value=pretty(found);$('lead').textContent='Mã đã có sẵn. Bấm nút bên dưới để ghép.';}
  if(app){$('tip').hidden=true;$('own').hidden=false;}
  const ready=()=>{go.disabled=code.value.replace(/\s/g,'').length!==8;};
  code.oninput=()=>{const v=pretty(code.value);if(v!==code.value)code.value=v;ready();};code.onkeydown=e=>{if(e.key==='Enter')go.click();};ready();
  if(!/[?&]lai=1/.test(location.search))try{for(const k of Object.keys(localStorage))if(/^van-phong-(live|unsent|seen)/.test(k))localStorage.removeItem(k);}catch{}   // máy chưa ghép (hoặc vừa bị gỡ) thì không giữ chữ nháp
  go.onclick=async()=>{
    go.disabled=true;say.className='';say.textContent='Đang ghép…';
    const kind=/iPhone/.test(navigator.userAgent)?'iPhone':/iPad/.test(navigator.userAgent)?'iPad':/Android/.test(navigator.userAgent)?'Android':'Máy khác';
    try{
      const r=await fetch('/api/pair',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:code.value,name:kind+(app?', ứng dụng':', trình duyệt')})}),d=await r.json();
      if(!d.ok)throw new Error(d.error);
      say.className='ok';say.textContent='Đã ghép. Đang vào công ty…';location.replace('/');
    }catch(e){say.textContent=e instanceof TypeError||e instanceof SyntaxError?'Không nối được với máy ở công ty.':e.message;ready();}
  };
  window.OpenWatch?.ok();
})();
