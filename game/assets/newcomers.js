'use strict';
/* Bot đến và đi theo danh sách của Orca. Chỗ và hình do cầu nối giao (bot.cho). Hình dự bị và hình tự thêm chỉ tải khi có bot dùng. */
window.Newcomers = (() => {
  const S=window.OfficeSimulator,A=window.GameAssets,KEY='van-phong-da-vao',wears=new Map();
  const fresh=b=>Date.now()-(b?.cho?.tu??0)<864e5;                  // bảng tên có chữ Mới trong 24 giờ đầu
  const mark=c=>c&&[c.ban,c.hinh,c.mau,!!c.rieng].join('/');
  let walked=[];try{walked=JSON.parse(localStorage.getItem(KEY))||[];}catch{}
  function sync(bots){
    if(!bots.length)return;                                          // chưa đọc được danh sách thì không ai phải đi
    const bySlug=new Map(bots.map(b=>[b.slug,b]));
    for(const a of [...S.actors]){const b=bySlug.get(a.slug);if(!b||b.cho&&mark(b.cho)!==wears.get(a.slug))S.dismiss(a.slug);}   // bị xoá, hoặc vừa đổi chỗ, đổi hình trong van-phong.json
    for(const b of bots){
      if(S.byId.has(b.slug))continue;
      const id=b.id+'|'+b.cho?.tu,enter=fresh(b)&&!walked.includes(id);   // người mới: lần đầu máy này thấy thì đi từ cửa vào
      if(!S.adopt(b,enter))continue;wears.set(b.slug,mark(b.cho));
      if(enter){walked=[...walked,id].slice(-50);try{localStorage.setItem(KEY,JSON.stringify(walked));}catch{}}
    }
    for(const {desk:{art}} of S.actors)if(art){A.need(art.img,art.dir+art.dang);A.need(art.prop,art.dir+'do-tren-ban.png');}   // mạng yếu tải hỏng thì lần đọc sau tải lại
  }
  return {sync,fresh};
})();
