// Chỉ dùng khi kiểm: dời giờ của tiến trình cầu nối theo số mili giây trong tệp CTY_LECH_GIO. Game không có cửa nào để đổi giờ.
import fs from 'node:fs';
const Real = Date, file = process.env.CTY_LECH_GIO;let off = 0;
const look = () => { try { off = +fs.readFileSync(file, 'utf8') || 0; } catch { off = 0; } };look();if (file) setInterval(look, 200).unref();
globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + off); } static now() { return Real.now() + off; } };
