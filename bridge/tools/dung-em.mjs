// Dừng cầu nối êm trước khi đổi bản: thôi nhận tin mới, chờ tin đang gửi có kết quả rồi mới thoát.
//   node dung-em.mjs
import { DATA } from '../lib/orca.mjs';
import { askStop } from '../lib/one-at-a-time.mjs';

const said = { xong: 'ĐÃ DỪNG. Không có tin nào dở dang.', 'khong-chay': 'Cầu nối không chạy, không cần dừng.',
  'chua-ro': 'ĐÃ DỪNG, nhưng có tin chưa rõ kết quả. Mở chat kiểm tra trước khi gửi lại.', 'qua-lau': 'CHƯA DỪNG sau 50 giây. Xem cửa sổ game.' };
const got = await askStop(DATA);
console.log(said[got] ?? said['chua-ro']);
process.exit(got === 'qua-lau' ? 1 : 0);
