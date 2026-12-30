// Tiệm bánh bịa dùng cho bản xem thử (--demo) và các bài kiểm. Mọi tên, việc, dự án, con số ở đây đều không có thật.
const HOME = '~/du-an/';
export const BOTS = [
  ['Truong nhom', 'Trưởng nhóm', 'ky-thuat', 'cu'], ['Tho code', 'Thợ code', 'ky-thuat', 'tai-nghe'], ['Soi loi', 'Soi lỗi', 'ky-thuat', 'meo'], ['Tho may', 'Thợ máy', 'ky-thuat', 'robot'],
  ['Do thi truong', 'Dò thị trường', 'nghien-cuu', 'dai-bang'], ['San tu khoa', 'Săn từ khoá', 'nghien-cuu', 'cao'], ['Dang bai', 'Đăng bài', 'truyen-thong', 'tho'], ['Diem tin', 'Điểm tin', 'truyen-thong', 'rong-xanh'],
  ['Ke toan', 'Kế toán', 'tu-van', 'ky-lan'], ['Cham soc khach', 'Chăm khách', 'tu-van', 'gau'], ['Thu ky', 'Thư ký', 'giam-doc', 'thu-ky'], ['Don kho', 'Dọn kho', 'hanh-chinh', 'gau-meo'],
].map(([name, ten, phong, hinh]) => ({ name, slug: name.toLowerCase().replaceAll(' ', '-'), ten, phong, hinh }));

/** Chuyện mỗi bot rành, để Họp quyết gợi ý người. */
const TOPICS = { 'truong-nhom': ['kế hoạch', 'ưu tiên', 'dồn sức', 'dự án', 'giao diện'], 'ke-toan': ['tiền', 'giá', 'chi phí', 'dồn sức', 'dự án'], 'soi-loi': ['lỗi', 'kiểm', 'chất lượng', 'dồn sức'], 'do-thi-truong': ['đối thủ', 'món mới', 'thị trường'], 'dang-bai': ['bài đăng', 'video', 'quảng cáo'] };
export const OFFICE = {
  congTy: { ten: 'Tiệm bánh Nắng', bien: 'TIỆM NẮNG' }, truongNhom: 'truong-nhom',
  bot: Object.fromEntries(BOTS.map(({ slug, ten, phong, hinh }) => [slug, { ten, phong, hinh, ...(TOPICS[slug] ? { hopChuyen: TOPICS[slug] } : {}) }])),
};

// tuKhoa: cụm chữ trong tên việc ("^" = chỉ khi đứng đầu câu). Cụm dài được xét trước, nên "Tin Bếp" thuộc Bản tin chứ không thuộc Bếp.
export const PROJECTS = [
  { id: 'cua-hang', quay: 'bang-chuyen', ten: 'Cửa hàng online', trongTam: true, thuTu: 1, bot: null, botMa: null, kho: [], git: null, thuMuc: [], tuKhoa: ['cửa hàng online', 'sổ bán hàng', '^shop'], nhacToi: ['shop'] },
  { id: 'bep', quay: 'nha-mau', ten: 'Bếp thử món', trongTam: true, thuTu: 2, bot: 'do-thi-truong', botMa: 'tho-code', kho: ['tiem-nang/bep-moi'], git: null, thuMuc: [HOME + 'bep-moi'], tuKhoa: ['bếp', 'bếp thử món', 'bếp món lạ', 'bep-moi'],
    chuoi: [{ so: 'Món mới trong 7 ngày', goi: 'món mới' }, { so: 'Món đang nếm thử', goi: 'đang nếm thử' }, { so: '*', goi: 'món lên thực đơn tháng này' }],
    khiSo0: { ten: 'Chốt một món để bán thử', tin: 'Tháng này chưa có món nào lên thực đơn. Nhờ bạn kể tên 3 món ngon nhất, ghi giá bột và giờ nướng từng món, rồi chờ sếp nếm.' } },
  { id: 'ban-tin', quay: 'sap-bao', ten: 'Bản tin', thuTu: 3, bot: 'truong-nhom', botMa: 'tho-code', kho: ['tiem-nang/tin-bep'], git: null, thuMuc: [HOME + 'tin-bep'], tuKhoa: ['tin bếp', 'tinbep', 'nhật ký bếp', 'bản tin', 'góc tin', '^tin'] },
  { id: 'lop-hoc', quay: 'lop-hoc', ten: 'Lớp học', thuTu: 4, bot: 'truong-nhom', botMa: 'tho-code', kho: ['tiem-nang/lop-hoc'], git: null, thuMuc: [HOME + 'lop-hoc'], tuKhoa: ['lớp học', 'sổ tay làm bánh'] },
  { id: 'chatbot', quay: 'robot', ten: 'Chatbot Nắng', thuTu: 5, bot: 'thu-ky', botMa: null, kho: [], git: HOME + 'chatbot-nang', thuMuc: [HOME + 'chatbot-nang'], tuKhoa: ['chatbot nắng'] },
  { id: 'video', quay: 'goc-quay', ten: 'Video ngắn', thuTu: 6, bot: null, botMa: null, kho: [], git: null, thuMuc: [], tuKhoa: ['^video'] },
  { id: 'lich', quay: 'chong-so', ten: 'Lịch in', thuTu: 7, bot: null, botMa: null, kho: [], git: HOME + 'lich-in', thuMuc: [HOME + 'lich-in'], tuKhoa: ['lịch in'] },
  { id: 'thiep', quay: 'hop-go', ten: 'Thiệp cưới', thuTu: 8, bot: null, botMa: null, kho: [], git: HOME + 'thiep-cuoi', thuMuc: [HOME + 'thiep-cuoi'], tuKhoa: ['thiệp cưới'] },
];
export const BOOK = { duAn: PROJECTS, gan: {}, homNay: null };
