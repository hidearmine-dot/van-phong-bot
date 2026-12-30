'use strict';
/* Đang ở máy nào: điện thoại hay máy tính, mở tại chỗ hay từ xa. Nạp trước mọi tệp khác.
   Đồng thời theo dõi vùng còn thấy được khi bàn phím ảo bật lên. */
window.Device = (() => {
  const root=document.documentElement,forced=/[?&]phone=1/.test(location.search);
  const phone=forced||matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<600,remote=location.protocol==='https:';
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const font=phone?'ui-rounded,-apple-system,"Trebuchet MS",sans-serif':'Candara,"Trebuchet MS",sans-serif';
  root.classList.toggle('phone',phone);root.classList.toggle('remote',remote);
  if(phone){
    const vv=window.visualViewport;let full=0,wide=0;
    const fit=()=>{
      const h=vv?.height??innerHeight;if(innerWidth!==wide){wide=innerWidth;full=0;}full=Math.max(full,h,innerHeight);
      root.style.setProperty('--vvh',Math.round(h)+'px');root.style.setProperty('--vvt',Math.round(vv?.offsetTop??0)+'px');
      root.classList.toggle('typing',full-h>140);if(scrollY&&!vv?.offsetTop)scrollTo(0,0);
    };
    vv?.addEventListener('resize',fit);vv?.addEventListener('scroll',fit);addEventListener('resize',fit);fit();
    for(const k of ['gesturestart','gesturechange'])document.addEventListener(k,e=>e.preventDefault(),{passive:false});   // Safari: chụm tay chỉ phóng cảnh, không phóng trang
  }
  if(remote&&'serviceWorker' in navigator){              // giữ khung game trên máy để máy công ty tắt vẫn mở ra và báo rõ
    const make=u=>u==='/sw.js'?u:null,rule=window.trustedTypes?.createPolicy('cty-sw',{createScriptURL:make});
    navigator.serviceWorker.register(rule?rule.createScriptURL('/sw.js'):'/sw.js').catch(()=>{});
  }
  return {phone,remote,standalone,font};
})();
