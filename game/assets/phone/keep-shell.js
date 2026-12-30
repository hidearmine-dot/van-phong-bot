'use strict';
/* Đăng ký sw.js ở cả trang ghép lẫn game: nhờ vậy máy công ty tắt thì lần mở sau vẫn có trang báo rõ, không trắng. */
(() => {
  if(location.protocol!=='https:'||!('serviceWorker' in navigator))return;
  const make=u=>u==='/sw.js'?u:null,rule=window.trustedTypes?.createPolicy('cty-sw',{createScriptURL:make});
  navigator.serviceWorker.register(rule?rule.createScriptURL('/sw.js'):'/sw.js').catch(()=>{});
})();
