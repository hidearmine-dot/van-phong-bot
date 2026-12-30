// Mở Văn phòng bot.
//   node start.mjs          chạy thật với Orca trên máy này
//   node start.mjs --demo   xem thử bằng dữ liệu bịa, không cần Orca, không gửi gì cho ai
//   --khong-mo              không tự mở trình duyệt, chỉ in địa chỉ
const args = process.argv.slice(2), known = ['--demo', '--khong-mo'];
const odd = args.find(a => !known.includes(a));
if (odd) { console.error(`Không hiểu "${odd}". Dùng: node start.mjs [--demo] [--khong-mo]`); process.exit(1); }
if (Number(process.versions.node.split('.')[0]) < 22) { console.error(`Cần Node.js 22 trở lên, máy này đang có ${process.versions.node}. Tải ở https://nodejs.org`); process.exit(1); }

if (args.includes('--demo')) await (await import('./bridge/fake/demo.mjs')).prepare(); // đặt biến môi trường trước khi nạp cầu nối
const { main } = await import('./bridge/server.mjs');
await main({ open: !args.includes('--khong-mo') });
