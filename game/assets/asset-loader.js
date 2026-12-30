'use strict';
/* Nạp hình theo khai báo trong data/. Trong nhà nạp trước để vào việc ngay; rồi Phòng sản phẩm; sân, mái, mặt tiền nạp sau.
   Hình chưa về thì cảnh bỏ qua hình đó, không chờ. */
window.GameAssets = (() => {
  const M=window.OfficeLayout,W=window.WorldPlan,{phone}=window.Device,img={},N='assets/art/nguoi/',P='assets/art/phone/';
  const suit=window.Suits.now().id;
  const inside={...M.images,bots:N+'bots.webp',director:window.Suits.sheet(suit),props:'assets/interior/props.webp',
      ...(phone?{bots:P+'bots.webp',floor:P+'san.webp',windows:P+'cua-so-dem.webp',props:'assets/phone/props.webp'}:{})},
    outside={...W.images,...(phone?{ground:P+'dat.webp',roof:P+'mai.webp',facade:P+'mat-tien.webp'}:{})};      // điện thoại: ảnh nhẹ hơn
  const load=([key,src],late)=>new Promise((ok,no)=>{
    const im=new Image();if(late)im.fetchPriority='low';im.onerror=()=>no(new Error('Không đọc được '+src));
    im.onload=()=>im.decode().catch(()=>{}).then(()=>{img[key]=im;ok();});im.src=src;
  });
  const all=(list,late)=>Promise.all(Object.entries(list).map(e=>load(e,late))),again=ms=>new Promise(ok=>setTimeout(ok,ms));
  // mạng chập chờn: thử lại phần ngoài trời, không làm hỏng phần đang dùng
  const patient=list=>async()=>{for(let i=0;;i++)try{await all(Object.fromEntries(Object.entries(list).filter(([k])=>!img[k])),true);return true;}catch(e){if(i>4){console.warn(e.message);return false;}await again(1500*2**i);}};
  const ready=all(inside);
  const showroom=ready.then(patient(window.StandArt.images)),outdoors=showroom.then(patient(outside));
  outdoors.catch(()=>{});
  /** Nạp thêm một hình khi cần tới, mỗi hình một lần. */
  const asked=new Map(),need=(key,src)=>{if(!asked.has(key))asked.set(key,ready.then(patient({[key]:src})).then(ok=>{if(!ok)asked.delete(key);return ok;}));return asked.get(key);},settled=()=>Promise.all([showroom,...asked.values()]);
  return {img,suit,need,settled,ready,showroom,outdoors,size:i=>({w:i.naturalWidth||i.width,h:i.naturalHeight||i.height})};
})();
