/* Canh lúc mở trang: chèn thẳng vào HTML nên chạy cả khi mọi tệp khác hỏng. Quá 8 giây hoặc có lỗi mà chưa vào được thì hiện một câu và nút bấm.
   Viết kiểu cũ (var, function) để máy nào cũng đọc được. */
(function(){
  'use strict';
  var d=document,far=location.protocol==='https:',pairing=location.pathname==='/ghep',KEY='cty-dang-mo',LIMIT=8000;
  var app=navigator.standalone===true||!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  var inside=false,failed=false,box=null,said={},count=0;
  function send(text,line){
    text=String(text).slice(0,300);if(!far||said[text]||count>=5||!window.fetch)return Promise.resolve(null);said[text]=1;count++;
    return fetch('/api/loi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({loi:text,dong:line||'',app:app,ban:d.documentElement.getAttribute('data-ban')||''})}).then(function(r){return r.status<500;},function(){return false;});
  }
  function mark(v){try{if(v)localStorage.setItem(KEY,v+' '+Date.now());else localStorage.removeItem(KEY);}catch(e){}}
  function make(tag,text,run){var n=d.createElement(tag);n.textContent=text;if(run){n.type='button';n.onclick=run;}return n;}
  function retry(){
    var go=function(){location.replace(pairing?'/ghep?lai=1':'/');};
    if(!failed||!window.caches)return go();                       // chỉ mạng chậm thì giữ khung đã có
    setTimeout(go,1500);caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x);}));}).then(go,go);
  }
  function show(title,text){
    if(inside||!d.body)return;if(!box){box=make('div','');box.id='stuck';box.setAttribute('role','alert');d.body.appendChild(box);}
    box.textContent='';box.appendChild(make('b',title));box.appendChild(make('p',text));box.appendChild(make('button','Thử lại',retry));
    if(far&&!pairing)box.appendChild(make('button','Ghép lại',function(){location.href='/ghep?lai=1';}));
  }
  function explain(reached){
    if(inside)return;
    if(navigator.onLine===false)show('Điện thoại đang mất mạng','Bật Wi-Fi hoặc 4G rồi bấm Thử lại.');
    else if(reached===false)show('Chưa nối được với máy ở công ty','Xem máy tính có đang bật game không, và Tailscale trên điện thoại có đang bật không. Rồi bấm Thử lại.');
    else if(failed)show(pairing?'Trang ghép gặp lỗi khi mở':'Game gặp lỗi khi mở','Bấm Thử lại. Nếu vẫn vậy, bấm Ghép lại hoặc xem tệp loi-dien-thoai.txt trong du-lieu trên máy tính.'.replace(pairing?' bấm Ghép lại hoặc':'\0',''));
    else show('Mạng đang chậm','Vẫn đang tải. Chờ thêm chút nữa hoặc bấm Thử lại.');
  }
  function fail(text,line){var first=!failed;if(!inside)failed=true;send(text,line).then(function(r){if(first&&!inside)setTimeout(function(){explain(r);},1200);});}
  function place(src,a,b){var p='';try{p=new URL(src,location.href).pathname;}catch(e){}return (p==='/'||p==='/ghep'?'':p)+':'+(a||0)+(b?':'+b:'');}
  addEventListener('error',function(e){
    var t=e.target;
    if(t&&t!==window&&t.tagName){if(/^(SCRIPT|LINK)$/.test(t.tagName))fail('Không tải được tệp',place(t.src||t.href,0));return;}
    fail(e.message||'Lỗi không rõ',place(e.filename,e.lineno,e.colno));
  },true);
  addEventListener('unhandledrejection',function(e){var r=e.reason;fail('Promise: '+(r&&r.message||r),'');});
  try{var last=(localStorage.getItem(KEY)||'').split(' ');if(last[1]&&Date.now()-last[1]<6e5)send('Lần trước tắt đột ngột khi '+(last[0]==='choi'?'đang chơi':'đang mở')+', có thể do hết bộ nhớ','');}catch(e){}
  if(!pairing)mark('mo');
  addEventListener('pagehide',function(){mark('');});
  d.addEventListener('visibilitychange',function(){if(!pairing)mark(d.hidden?'':inside?'choi':'mo');});
  setTimeout(function(){if(inside)return;explain(null);send('Quá 8 giây chưa vào được, trang ở bước '+d.readyState,'').then(explain);},LIMIT);
  window.OpenWatch={
    ok:function(){inside=true;if(!pairing)mark(d.hidden?'':'choi');if(box){box.remove();box=null;}},
    fail:function(e){fail(e&&e.message||e,'');}
  };
})();
