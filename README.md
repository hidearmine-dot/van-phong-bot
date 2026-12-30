# Văn phòng bot

[English](README.en.md)

Trang game chạy trên máy bạn. Các bot Orca của bạn là nhân vật trong một văn phòng: nhìn là biết bot nào đang làm, đang chờ bạn, hay đang nghỉ. Bấm vào bot để đọc chat và nhắn việc.

![Văn phòng bot](docs/anh/van-phong.png)

**Kho này riêng tư, chỉ dành cho người được mời.** Bạn được tải, chạy và sửa cho mình dùng. Đừng đăng lại, đừng gửi mã hay tệp ZIP cho người chưa được mời. Ai muốn dùng thì bảo họ hỏi chủ kho.

## Tải về

1. Đăng nhập GitHub bằng đúng tài khoản được mời.
2. Nhận lời mời: mở thư GitHub gửi, hoặc trang [thông báo](https://github.com/notifications), bấm **Accept invitation**.
3. Mở trang kho: <https://github.com/hidearmine-dot/van-phong-bot>. Thấy lỗi 404 là bạn chưa nhận lời mời hoặc đang ở tài khoản khác.
4. Bấm nút **Code**, rồi **Download ZIP**, và giải nén. Quen git thì dùng `git clone` với địa chỉ ở trên; máy hỏi thì đăng nhập GitHub.

## Chạy thử, không cần Orca

Cần [Node.js](https://nodejs.org) bản 22 trở lên. Không cần cài gói nào.

Mở cửa sổ lệnh trong thư mục vừa giải nén, gõ:

```
node start.mjs --demo
```

Mọi thứ bạn thấy là dữ liệu bịa. Không có tin nào tới bot thật. Nếu trình duyệt không tự mở, hãy mở địa chỉ mà cửa sổ lệnh in ra.

## Chạy thật với bot của bạn

Cần máy đã cài Orca và đã có bot.

```
node start.mjs
```

Lưu ý: ở chế độ này, tin bạn gõ trong game được gửi tới bot thật, và bot có thể chạy lệnh trên máy bạn.

Trang chỉ nghe trên chính máy này (`127.0.0.1`). Xem từ điện thoại là tính năng tắt sẵn, cách bật ở [bridge/README.md](bridge/README.md).

Dự án được làm trên Windows. macOS và Linux chưa được thử trên máy thật.

## Trong văn phòng có gì

- **Nhận hàng** (phím R): bot làm xong thì món nằm ở quầy sảnh. Xem từng món rồi bấm Dùng được, Rối mắt, Sai ý hoặc Nói thêm. Chỉ khi bạn bấm, tin mới được gửi, và bạn có 5 giây để hoàn tác.
- **Sổ gu**: lời bạn dặn được ghi vào `du-lieu/so-gu.md`, để bot đọc trước khi làm việc sau. Bot làm chuyện riêng thì thêm `"rieng": true` trong `van-phong.json`, lời dặn sẽ không vào tệp này.
- **Phòng sản phẩm** (phím V): mỗi dự án một quầy. Đèn sáng là có việc đang chạy hoặc món mới, chuông đỏ là đang vướng, vải phủ là lâu chưa làm. Chưa khai dự án thì game tạo sẵn một dự án đầu tiên.
- **Nhân viên đang cần gì**: báo khi bot thiếu quyền, bị làm lại nhiều lần, chat quá dài hoặc rảnh 7 ngày. Tắt từng loại trong menu.

## Chỉnh phòng và nhân vật

- Game tự xếp chỗ cho tối đa 16 bot. Muốn đổi tên văn phòng, bot nào ngồi phòng nào, mang hình nào, hay tên dự án: sửa `du-lieu/van-phong.json` (tự tạo khi chạy lần đầu) rồi tải lại trang. Cách viết xem [van-phong.mau.json](van-phong.mau.json). Thư mục `du-lieu/` là của riêng máy bạn, không đưa lên git.
- Bố trí phòng và bàn: [floor-plan.js](game/assets/data/floor-plan.js). Cảnh ngoài trời: [world-plan.js](game/assets/data/world-plan.js).
- Thay hình và các phần khác: [game/README.md](game/README.md).

Cách dễ nhất: nhờ AI của bạn. Ví dụ: "Đọc README.md và game/README.md, rồi đổi màu tường phòng họp. Chạy `node start.mjs --demo` cho tôi xem."

## Góp lại

Làm được thứ hay thì gửi về. Xem [CONTRIBUTING.md](CONTRIBUTING.md). Chủ kho là người quyết tính năng nào được nhận.

Báo lỗi an toàn: xem [SECURITY.md](SECURITY.md).

## Giấy phép

Đọc [LICENSE](LICENSE). Tóm tắt: người được mời dùng và sửa cho mình thì được; đăng lại công khai, chuyển cho người chưa được mời hay bán thì không. Nguồn gốc hình và âm thanh ghi ở [CREDITS.md](CREDITS.md).
