# Nguồn gốc hình, âm thanh, chữ

Mã trong kho theo [giấy phép riêng của kho](LICENSE), chỉ dành cho người được mời. Trang này ghi từng nhóm tài nguyên lấy ở đâu. Chỗ nào không rõ thì ghi không rõ.

**Về hình do AI tạo.** Hình trong kho được tạo bằng công cụ tạo hình có sẵn của Codex (OpenAI), không chép từ bộ hình có sẵn nào. Ở nhiều nước hình do AI tạo có thể không được bảo hộ bản quyền, nên kho này không hứa gì về quyền độc quyền đối với chúng. Cột bên phải ghi "AI" nghĩa là đúng như câu này.

| Nhóm | Nằm ở | Từ đâu | Quyền dùng |
|---|---|---|---|
| 12 chân dung | `game/assets/characters/avatars/` | AI vẽ mới bằng công cụ tạo hình của Codex (OpenAI). 11 hình theo đề bài "nhân vật chibi gốc, không dựa trên nhân vật có bản quyền hay người thật". Hình `ky-lan` vẽ ngày 28/12/2026, đề bài bắt đầu bằng "Create a single original square 1:1 chibi bot avatar"; hình tham khảo chỉ là ba ảnh của chính bộ này (hai chân dung và ảnh tổng hợp), để giữ nét vẽ | AI |
| Nhân vật đi, đứng, ngồi, gõ, ngủ | `game/assets/art/nguoi/bots.webp`, bản nhẹ trong `art/phone/` | AI vẽ từ 12 chân dung trên; cắt khung bằng công cụ agent-sprite-forge | AI |
| Sư tử Giám đốc và 5 màu áo | `game/assets/art/nguoi/su-tu*.webp`, `chan-dung-*.webp` | Hình gốc do AI vẽ cho dự án này. Màu áo do `game/tools/make-suits.cjs` nhuộm | AI |
| Phòng, bàn ghế, đồ vật | `game/assets/art/trong/`, `game/assets/interior/`, `game/assets/phone/props.webp` | AI vẽ cho dự án này, rồi cắt, ghép và nén bằng mã | AI |
| Sân, nhà, cây, xe | `game/assets/art/ngoai/` | AI vẽ cho dự án này | AI |
| Khung giấy, gỗ, hộp thoại | `game/assets/art/khung/` | AI vẽ cho dự án này | AI |
| Biểu tượng ứng dụng | `game/assets/phone/icon-*.png` | Làm từ hình của bộ trên | Như hình gốc |
| Âm thanh, nhạc nền | `game/assets/audio/` | Mã Web Audio tự tạo tiếng lúc chạy. Không có tệp ghi âm, không dùng mẫu của ai | Theo LICENSE |
| Phông chữ | không có tệp phông nào trong kho | Dùng phông có sẵn trên máy người xem (Candara, Trebuchet MS, phông tròn của hệ điều hành...) | Không phát hành phông nào |
| Tạo mã QR | `game/assets/qr-code.js` | Mã viết trong dự án này; không thấy ghi công thư viện nào. "QR Code" là nhãn hiệu của DENSO WAVE | Theo LICENSE |

## Công cụ đã dùng lúc làm hình

- [agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) (MIT, © 2026 0x0funky): cắt khung và soát hình. Mã của họ không nằm trong kho này.

## Gói dùng khi kiểm

- `puppeteer-core` (Apache-2.0): chỉ tải về khi chạy `npm install` để kiểm giao diện. Trò chơi không cần gói nào.

## Không có trong kho

Hình gốc cỡ lớn (khoảng 27 MB) không kèm theo. Hai tệp `game/tools/make-images.cjs` và `make-suits.cjs` cần bộ hình đó mới chạy được.
