// Sổ dự án lúc đầu. Ghi vào du-lieu/du-an.json đúng một lần khi tệp chưa có.
// Muốn khai dự án của mình: sửa "duAn" trong du-lieu/van-phong.json (mẫu kèm chú thích: van-phong.mau.json ở gốc kho).
export const SEED = {
  luuY: 'Sổ do máy ghi. gan: việc đã gán vào dự án; homNay: việc số một trong ngày. Khai dự án ở van-phong.json, mục duAn.',
  duAn: [{ id: 'du-an-dau-tien', ten: 'Dự án đầu tiên', thuTu: 1, bot: null, botMa: null, kho: [], git: null, thuMuc: [], tuKhoa: ['dự án đầu tiên'] }],
  gan: {},
  homNay: null,
};
