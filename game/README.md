# Phần game

**Mở thật:** `node start.mjs` ở thư mục gốc (trạng thái và tin gửi đi qua Orca). **Xem thử đủ chức năng:** `node start.mjs --demo`. **Xem nhanh không cần Node:** bấm đúp `index.html`, không gửi gì thật.

**Trò chuyện:** bấm bot để mở sổ bên phải. Enter gửi, Shift+Enter xuống dòng, Alt+1…9 đổi bot khi đang gõ, PageUp/PageDown lật trang, Esc đóng. Kéo mép trái để đổi bề rộng.

Phím: WASD/mũi tên đi, Shift chạy, E nói chuyện, 1-9 gặp ngay từng bot, G giao việc, B bảng việc, V Phòng sản phẩm, H họp sáng, R nhận hàng, M bản đồ, / tìm, Alt hiện tên, Esc tạm dừng. `?intro=1` xem lại cảnh vào cửa.

| Muốn thay | Sửa ở |
|---|---|
| Bot nào ngồi phòng nào, mang hình nào, tên văn phòng, dự án | `du-lieu/van-phong.json`, không sửa mã (xem `van-phong.mau.json`) |
| Bố trí phòng, bàn, chỗ chờ, vùng cản, ảnh nền | `assets/data/floor-plan.js` + `assets/art/trong/` |
| Cảnh ngoài trời, vị trí cây cảnh/xe/hàng rào, đường dẫn hình | `assets/data/world-plan.js` + `assets/art/ngoai/` |
| Sư tử Giám đốc | `assets/art/nguoi/su-tu*.webp` (15 khung một hàng: đứng, gõ, ngủ, nam ×4, đông ×4, bắc ×4) |
| 12 nhân vật và chân dung | `assets/art/nguoi/bots.webp` (mỗi hàng một hình) + `assets/characters/avatars/`; thứ tự hàng ở `looks` trong `floor-plan.js` |
| 4 hình dự bị cho bot vào sau | `assets/du-bi/<tên>/`; thứ tự phát ở `RESERVE` trong `../bridge/lib/looks.mjs` |
| Thêm nhân vật của bạn | Một thư mục trong `assets/nhan-vat/`, không sửa mã. Cách làm: `../bridge/README.md`, mục Hình nhân vật |
| Dữ liệu mẫu | `assets/data/sample-bots.js`, `sample-state.js`, `sample-projects.js` (mở `index.html`); `../bridge/fake/` (`--demo`) |

Mã: `orca-link.js` gọi API; `coordination.js` ai chờ sếp, chống gửi trùng, theo dõi việc; `simulation.js` hoạt cảnh theo trạng thái; `boss-visits.js` sư tử tới cạnh người đang nói chuyện, về ghế khi có người vào phòng; bàn và hình của từng bot do cầu nối xếp (`cho` trong `/api/state`), 12 bàn có sẵn, 7 bàn kê thêm khi đông người, rồi chỗ đứng; `newcomers.js` cảnh bot mới đi vào và biển "Mới"; `scene*.js`, `lighting.js` vẽ; `conversation.js` đọc chat, tin vừa gửi, chưa đọc; `dialogue.js` khung sổ và ô viết; `chat-page.js` trang chat; `chat-tree.js` + `chat-tree.css` cây chat mẹ và việc con; `rich-text.js` Markdown thành DOM an toàn; `old-asks.js` chồng việc cũ; `task-paper.js`, `task-board.js`, `panels.js`, `hud.js` giao diện.
`window.setState(danhSachBot, trangThai, chat)` vẫn dùng được để ép trạng thái bằng tay (khi đó ngừng nghe Orca).
`tools/make-images.cjs <thư mục hình gốc>`: nén hình gốc về đúng cỡ hiển thị, ghi vào `assets/art/` (bản `phone/` nhẹ hơn). Hình gốc cỡ lớn không nằm trong kho này; thay một hình thì sửa thẳng tệp trong `assets/art/`, giữ đúng cỡ và vị trí khung. Đổi nội dung một hình đã phát hành thì đổi tên tệp, vì điện thoại giữ hình theo tên.
`asset-loader.js` nạp trong nhà trước, sân và mái sau; thiếu hình ngoài trời thì vẫn dùng được.

## Bảng việc cuộn được (v18)

- Phím B: mỗi cột cuộn riêng (lăn chuột, kéo thanh, vuốt), mỗi lần 20 thẻ, cuối cột bấm "Xem thêm". Bảng tự làm mới không đổi chỗ đang đọc.
- Kiểm: `node test/bang-viec.test.cjs pc|hd|nho|port|land`.

## Điện thoại và âm thanh
- `assets/device.js` nhận ra điện thoại; toàn bộ giao diện điện thoại nằm trong `assets/phone/`. Thử trên máy tính: thêm `?phone=1` rồi thu nhỏ cửa sổ.
- `assets/audio/`: mọi tiếng do mã tạo ra bằng Web Audio, không có tệp âm thanh.
- `sw.js` giữ khung game trên điện thoại, không giữ `/api`.
- `assets/phone/watch.js` canh lúc mở trang: quá 8 giây hoặc có lỗi thì hiện câu báo và nút Thử lại. Lỗi ghi ở `du-lieu/loi-dien-thoai.txt`.

## Tủ sách nghề
- `assets/skill-shelf.js` + `skill-shelf.css`: mở từ kệ sách trong phòng Giám đốc hoặc dòng "Tủ sách nghề" trong menu (điện thoại: nút Thêm). Giao việc đi qua sổ chat (`Dialogue.give`), 5 giây hoàn tác.
- Cầu nối: `bridge/lib/skill-shelf.mjs`, `GET /api/tu-sach`. Thư mục sách ghi ở `du-lieu/tu-sach.json` `{"thuMuc": "..."}`; không có tệp đó thì bày `bridge/sach-mau`.
- Kiểm: `npm run test:ui -- tu-sach`.

## Phòng sản phẩm, họp sáng, tủ đồ
- Phòng nằm ở cánh trái, cạnh phòng Giám đốc (`products` trong `floor-plan.js`, chỗ đặt quầy ở `stands`). Mỗi dự án một quầy, tám quầy một trang.
- Đọc một quầy: đèn sáng = có việc đang chạy hoặc có món mới; tắt = không có gì; đèn không tắt không sáng = chưa đọc được kho mã; chuông đỏ = có chỗ vướng; 1 đến 3 hộp quà = món mới; phủ vải = lâu chưa làm. Bot phụ trách rảnh thì ngồi ở quầy, đang bận thì có thẻ hình; ghế trống = chưa có ai lo; không ghế = chưa cần bot.
- Chọn hình quầy cho dự án: `quay` trong `du-lieu/van-phong.json`. Dự án không ghi thì tự nhận một quầy chung, chọn theo id nên không đổi.
- Thay hình: sửa tệp trong `assets/art/quay/`; đổi cỡ hay chỗ đặt chuông, quà, ghế thì sửa `assets/data/stand-places.js`.
- `projects.js` đọc dữ liệu (60 giây một lần), `showroom.js` xếp và vẽ quầy, `project-card.js` các tấm giấy và lưới trên điện thoại, `showroom.css`, `morning.js` họp và gửi việc số một, `suits.js` tủ đồ, `company.css` kiểu dáng.
- Hình áo do `tools/make-suits.cjs` nhuộm từ hình gốc.
- Phím V: Phòng sản phẩm. Phím H: họp sáng. Kiểm: `npm run test:ui -- cong-ty`, `npm run test:ui -- phong-san-pham`.

## Nhận hàng, sổ gu, nhu cầu nhân viên
- `assets/receiving.js`: thùng hàng (phím R, nút hộp, quầy ở sảnh, thẻ trên điện thoại), mỗi lần một món; sổ gu.
- `assets/needs.js`: mỗi lần một nhân viên, một câu; bật tắt từng loại trong menu.
- `Receiving.guLine()` là dòng chỉ bot đọc sổ gu, nối vào tin giao việc, tin họp sáng và tin làm lại.

## Họp quyết, thăng chức, thứ sáu
- `assets/council.js`: họp quyết. Mở từ menu, từ họp sáng, từ nút "Đem ra họp" dưới câu đang chờ. Cũng giữ dòng nhắc hai tuần sau của họp sáng (`Council.reminder`).
- `assets/friday.js`: tổng kết tuần và hộp thư. `assets/notice.js`: một thẻ báo ở góc, họp sáng mời thì thẻ này nhường.
- Thăng chức nằm trong `receiving.js` (đề nghị ở cuối lượt, mục "Được tự quyết" trong sổ gu). `Receiving.raised(botId)` cho biết có dấu ✦ trên bảng tên hay không.
- Kiểu dáng của cả ba: `council.css`.
- Kiểm: `npm run test:ui -- hop-quyet`, `-- thang-chuc`, `-- thu-sau`. `npm run test:ui -- gap-nhau` kiểm bot mới (hình dự bị) và bot bị xoá ở ba chỗ này. `test/doi-gio.mjs` dời giờ của cầu nối khi kiểm, game không có cửa đổi giờ.

## Việc con và cất trong danh sách chat
- `assets/chat-tree.js` vẽ dòng, `assets/kid-desk.js` lo ô ghi, Cất, Mở lại, Hoàn tác. Kiểu dáng ở `chat-tree.css`.
- Ô ghi là một nút DOM duy nhất: `KidDesk.place` thay phần còn lại của danh sách quanh nó, để không mất con trỏ và bàn phím.
- Kiểm: `npm run test:ui -- viec-con`, `node --test bridge/test/kids-api.test.mjs`.

## Chat với dự án
- Mỗi dự án có kho trong Orca là một "phòng" trong `Coordination.rooms`, mã `du-an.<dự án>`, cùng khuôn với bot nên đọc, nhắn, hàng chờ, ảnh, tệp dùng lại nguyên. Phòng không nằm trong `bots`, nên không ai chạy vào phòng sếp vì nó.
- `assets/project-room.js`: hai nhóm trong danh sách, ô chat mới hai kiểu, dòng "Đang mở bản nháp riêng". `ProjectRoom.of/mark/open` cho quầy, lưới quầy và tấm gỗ. Kiểu dáng ở `project-room.css`.
- Kiểm: `npm run test:ui -- du-an-chat`.
