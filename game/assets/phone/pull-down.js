'use strict';
/* Kéo tấm giấy xuống để đóng. Kéo từ phần đầu tờ, để thân tờ vẫn cuộn đọc bình thường. */
window.PullDown = (sheet,handles,close) => {
  let from=null,by=0;
  for(const h of handles){
    h.classList.add('pull');
    h.addEventListener('pointerdown',e=>{from=e.clientY;by=0;h.setPointerCapture(e.pointerId);sheet.classList.add('pulling');});
    h.addEventListener('pointermove',e=>{if(from===null)return;by=Math.max(0,e.clientY-from);sheet.style.transform=by>4?`translateY(${by}px)`:'';});
    const end=e=>{if(from===null)return;from=null;sheet.classList.remove('pulling');sheet.style.transform='';if(by>90&&e.type==='pointerup')close();};
    h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
  }
};
