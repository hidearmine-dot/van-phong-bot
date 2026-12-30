'use strict';
/* QUẦY TRONG PHÒNG SẢN PHẨM. Muốn dự án có quầy riêng: ghi "quay" cho dự án đó trong du-lieu/van-phong.json, là một tên có trong data/stand-places.js.
   Dự án không ghi, hoặc ghi tên không có, thì dùng một trong các quầy common, chọn theo id nên không đổi. */
window.StandArt = (() => {
  const common=['hop-go','nha-mau','cay-kinh','chong-so'];
  // k: bề ngang so với cỡ chuẩn của một chỗ đặt quầy (OfficeLayout.stands)
  const wide={robot:.68,'goc-quay':.95,'bat-quai':.97,'banh-xe-so':.86,'hop-go':.9,'nha-mau':.9,'cay-kinh':.9,'chong-so':.9};
  const O='assets/art/quay/',items=Object.fromEntries(Object.entries(window.StandPlaces).map(([n,p])=>[n,{k:wide[n]??1,...p}])),file=n=>O+n+'.webp';
  // hình dùng chung nạp sẵn; hình từng quầy chỉ nạp khi có dự án dùng tới
  const images={room:file('phong'),front:file('vach-kinh'),...Object.fromEntries(['chuong','qua-1','qua-2','qua-3','ghe','vai'].map(n=>['stand-'+n,file(n)]))};
  return {common,items,images,file};
})();
