# An toàn

## Báo lỗi an toàn

Bấm nút **[Report a vulnerability](https://github.com/hidearmine-dot/van-phong-bot/security/advisories/new)** trong mục **Security** của kho trên GitHub. Báo cáo này không công khai, chủ kho đọc được. Cần có tài khoản GitHub. Đừng mở issue hay pull request: ai cũng đọc được.

Ghi: lỗi là gì, các bước làm lại, và điều xấu nhất nó gây ra. Đừng gửi khoá, token hay nội dung chat thật.

In English: use **[Report a vulnerability](https://github.com/hidearmine-dot/van-phong-bot/security/advisories/new)** under the repository's **Security** tab. Do not open a public issue or pull request.

## Vì sao mã góp được soi kỹ

Game này gửi được tin cho mọi bot trên máy người dùng. Bot chạy được lệnh và đọc được tệp. Một đoạn mã xấu lọt vào có thể ra lệnh cho bot thay bạn. Cầu nối còn đọc nội dung chat và tệp bot nhắc tới.

Vì vậy những thứ sau bị xem rất kỹ, và thường bị từ chối:

- gói phụ thuộc mới;
- kết nối ra ngoài máy;
- thay đổi ở cách gửi tin, đọc tệp, kiểm mã truy cập, CSP;
- thay đổi trong `.github/`;
- mã khó đọc, mã nén, tệp chạy được.

## Khi chạy bản của người khác

Bản fork và pull request là mã của người khác. `--demo` chỉ thay dữ liệu và Orca bằng đồ giả, **nó không nhốt mã lại**. Mã lạ vẫn chạy với quyền của bạn trên máy. Chỉ chạy bản bạn tin, hoặc chạy trong máy ảo.

Cầu nối bảo vệ những gì: xem mục An toàn trong [bridge/README.md](bridge/README.md).
