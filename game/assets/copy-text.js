'use strict';
/* Chép chữ vào bộ nhớ tạm. Trang mở bằng 127.0.0.1 hoặc https nên có clipboard; không thì dùng cách cũ. */
window.CopyText = async (text,button) => {
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}catch{
    const t=document.createElement('textarea');t.value=text;t.className='offscreen';document.body.append(t);t.select();try{ok=document.execCommand('copy');}catch{}t.remove();
  }
  const was=button.textContent;button.textContent=ok?'✓ Đã chép':'Chưa chép được';setTimeout(()=>{button.textContent=was;},1600);
};
