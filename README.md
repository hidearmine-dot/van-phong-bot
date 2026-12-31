# Văn phòng bot

[English](README.en.md)

Trang game chạy trên máy bạn. Các bot Orca của bạn là nhân vật trong một văn phòng: nhìn là biết bot nào đang làm, đang chờ bạn, hay đang nghỉ. Bấm vào bot để đọc chat và nhắn việc.

![Văn phòng bot](docs/anh/van-phong.png)

Miễn phí, mã nguồn mở theo giấy phép MIT.

## Chạy thử trong vài phút, không cần Orca

Không cần tài khoản GitHub, không cần biết viết mã.

1. Cài [Node.js](https://nodejs.org) bản 22 trở lên. Đã có rồi thì bỏ qua.
2. Ở đầu trang này trên GitHub, bấm nút xanh **Code**, rồi **Download ZIP**. Giải nén tệp vừa tải.
3. Mở thư mục vừa giải nén cho tới khi thấy tệp `start.mjs`, rồi mở cửa sổ lệnh ngay tại đó:
   - Windows: bấm vào thanh địa chỉ của cửa sổ thư mục, gõ `cmd`, nhấn Enter.
   - macOS: bấm chuột phải vào thư mục trong Finder, chọn **New Terminal at Folder**.
4. Gõ lệnh này rồi nhấn Enter. Không cần cài gói nào:

```
node start.mjs --demo
```

Trình duyệt mở ra một văn phòng. Mọi thứ bạn thấy là dữ liệu bịa, không có tin nào tới bot thật. Nếu trình duyệt không tự mở, hãy mở địa chỉ mà cửa sổ lệnh in ra. Muốn tắt thì đóng cửa sổ lệnh.

## Chạy thật với bot của bạn

Cần máy đã cài Orca và đã có bot.

```
node start.mjs
```

Lưu ý: ở chế độ này, tin bạn gõ trong game được gửi tới bot thật, và bot có thể chạy lệnh trên máy bạn.

Trang chỉ nghe trên chính máy này (`127.0.0.1`). Xem từ điện thoại là tính năng tắt sẵn, cách bật ở [bridge/README.md](bridge/README.md).

Dự án được làm trên Windows. macOS và Linux chưa được thử trên máy thật.

## Trong văn phòng có gì

- **Bảng việc** (phím B): bốn cột chờ sếp, đang làm, đang đợi, vừa xong. Mỗi cột cuộn riêng tới thẻ cuối.
- **Việc con**: trong danh sách chat của một bot, bấm **+ Việc con** dưới chat còn mở. Game gửi một tin vào chat đó, nhờ bot cử người làm riêng. Bot có cử người hay không là việc của bot.
- **Cất chat**: bấm **Cất** để danh sách gọn, mở lại trong nhóm **Đã cất**. Cất việc con chỉ ẩn trong game. Cất chat thì đóng chat đó trong Orca; Orca từ chối thì game nói lý do.
- **Chat với dự án**: dự án có kho mã đã thêm vào Orca thì quầy có nút chat thẳng, không qua bot nào. Chat mới có hai kiểu. **Hỏi và xem** chỉ là lời dặn trợ lý đừng sửa gì, **không phải khoá**. **Làm thay đổi** tạo một bản làm việc riêng trong Orca, và bản đó **không tự dọn**: xong việc thì bạn xoá trong Orca. Chat và việc của bot có `"rieng": true` không hiện ở đây.
- **Nhận hàng** (phím R): bot làm xong thì món nằm ở quầy sảnh. Xem từng món rồi bấm Dùng được, Rối mắt, Sai ý hoặc Nói thêm. Chỉ khi bạn bấm, tin mới được gửi, và bạn có 5 giây để hoàn tác.
- **Sổ gu**: lời bạn dặn được ghi vào `du-lieu/so-gu.md`, để bot đọc trước khi làm việc sau. Bot làm chuyện riêng thì thêm `"rieng": true` trong `van-phong.json`, lời dặn sẽ không vào tệp này.
- **Phòng sản phẩm** (phím V): mỗi dự án một quầy. Đèn sáng là có việc đang chạy hoặc món mới, chuông đỏ là đang vướng, vải phủ là lâu chưa làm. Chưa khai dự án thì game tạo sẵn một dự án đầu tiên.
- **Nhân viên đang cần gì**: báo khi bot thiếu quyền, bị làm lại nhiều lần, chat quá dài hoặc rảnh 7 ngày. Tắt từng loại trong menu.
- **Người mới**: tạo bot trong Orca thì trong game có người đi từ cửa vào bàn, mang biển "Mới" 24 giờ. Xoá bot thì người đó rời đi.
- **Họp quyết** (trong menu): bạn hỏi một câu, ba bot trả lời riêng, một bot được giao nói ngược. Bạn chốt, và hai tuần sau game hỏi lại quyết định đó có đúng không. Mỗi cuộc họp mở ba chat mới với bot thật.
- **Thăng chức**: một bot được bấm Dùng được 10 lần liền trong một dự án thì game đề nghị cho bot tự làm rồi báo sau. Bạn đồng ý mới có hiệu lực. Bot bị làm lại một lần là tự mất quyền. Tiền, xoá dữ liệu, gộp mã, đưa lên web, đăng công khai thì bot vẫn phải hỏi.
- **Thứ sáu**: chiều thứ sáu có bốn dòng tổng kết tuần. Muốn thì bấm để các bot viết thư góp ý cho bạn.
- **Tủ sách nghề** (kệ sách trong phòng Giám đốc, hoặc trong menu): các skill của bạn bày thành sách, chọn một cuốn rồi giao cho bot. Lúc đầu là bốn cuốn mẫu. Muốn bày sách của bạn thì tạo `du-lieu/tu-sach.json`, ghi `{"thuMuc": "D:/sach-nghe"}`.

![Chat với dự án: chat của bạn, người các bot đang cử, và hai kiểu chat mới](docs/anh/chat-du-an.webp)

![Bot mới đi vào bàn, có biển "Mới"](docs/anh/nguoi-moi.webp)

![Họp quyết: ba bot trả lời, một bot nói ngược](docs/anh/hop-quyet.webp)

![Tủ sách nghề với sách mẫu](docs/anh/tu-sach.webp)

## Chỉnh phòng và nhân vật

- Game tự xếp 19 bàn, đông hơn thì có thêm 19 chỗ đứng. Muốn đổi tên văn phòng, bot nào ngồi phòng nào, mang hình nào, hay tên dự án: sửa `du-lieu/van-phong.json` (tự tạo khi chạy lần đầu) rồi tải lại trang. Cách viết xem [van-phong.mau.json](van-phong.mau.json). Thư mục `du-lieu/` là của riêng máy bạn, không đưa lên git.
- Bố trí phòng và bàn: [floor-plan.js](game/assets/data/floor-plan.js). Cảnh ngoài trời: [world-plan.js](game/assets/data/world-plan.js).
- Thêm nhân vật của bạn: thêm một thư mục hình vào `game/assets/nhan-vat/`, xem [bridge/README.md](bridge/README.md), mục Hình nhân vật.
- Thay hình và các phần khác: [game/README.md](game/README.md).

Cách dễ nhất: nhờ AI của bạn. Ví dụ: "Đọc README.md và game/README.md, rồi đổi màu tường phòng họp. Chạy `node start.mjs --demo` cho tôi xem."

## Cùng làm

- **Góp ý, báo lỗi:** mở một [Issue](https://github.com/hidearmine-dot/van-phong-bot/issues/new/choose).
- **Góp mã:** bấm **Fork**, sửa trên bản của bạn, rồi mở **Pull request**. Cách làm từng bước ở [CONTRIBUTING.md](CONTRIBUTING.md).

Chủ kho quyết tính năng nào được nhận.

Báo lỗi an toàn: xem [SECURITY.md](SECURITY.md).

## Giấy phép

[MIT](LICENSE): bạn được dùng, sửa, chia sẻ, kể cả cho việc thương mại, miễn là giữ dòng bản quyền và giấy phép. Ghi công bên thứ ba, nguồn gốc hình và âm thanh ở [CREDITS.md](CREDITS.md).
