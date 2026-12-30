'use strict';
/* Bot bịa của một tiệm bánh bịa, chỉ dùng khi mở thẳng index.html. g: tên máy, n: tên hiện, l: việc gần nhất, c: tên các chat; ban, hinh: chỗ ngồi và hình. */
window.BotMau=[
  ['truong-nhom','Trưởng nhóm','Chờ sếp chọn cách tính giá hộp quà',['Bảng giá bánh Tết','Chat chính','Chia việc tuần này'],'cu'],
  ['tho-code','Thợ code','Trang đặt bánh trên điện thoại',['Chat chính','Nút Đặt bánh cho dễ bấm'],'tai-nghe'],
  ['soi-loi','Soi lỗi','Một đơn thử sai ngày giao',['Chat chính','Kiểm trang đặt bánh'],'meo'],
  ['tho-may','Thợ máy','Sao lưu ảnh sản phẩm',['Chat chính'],'robot'],
  ['do-thi-truong','Dò thị trường','Quán quanh đây có 2 món mới',['Chat chính','Giá bánh quanh đây'],'dai-bang'],
  ['san-tu-khoa','Săn từ khoá','Khách hay tìm gì trong tuần',['Chat chính'],'cao'],
  ['dang-bai','Đăng bài','Bài bánh cốm hẹn đăng 20 giờ',['Chat chính'],'tho'],
  ['diem-tin','Điểm tin','Hỏi sếp giờ gửi bản tin',['Chat chính'],'rong-xanh'],
  ['ke-toan','Kế toán','Sổ thu chi tháng này',['Chat chính'],'ky-lan'],
  ['cham-soc-khach','Chăm khách','Đã trả lời 4 khách',['Chat chính','Khách đổi vị bánh'],'gau'],
  ['thu-ky','Thư ký','Nhắc hẹn nhà in lúc 15 giờ',['Chat chính'],'thu-ky'],
  ['don-kho','Dọn kho','Gom ảnh trùng, bớt 3 GB',['Chat chính'],'gau-meo']
].map(([g,n,l,c,hinh],ban)=>({g,n,l,hinh,ban,c:c.map((t,i)=>({t,a:Date.now()-(i+1)*7*36e5}))}));
