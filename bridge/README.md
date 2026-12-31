# Cầu nối trang game ↔ Orca

**Chạy:** ở thư mục gốc gõ `node start.mjs` (Windows: bấm đúp `bridge/start.cmd` cũng được). Trình duyệt tự mở địa chỉ có mã riêng. Đóng cửa sổ lệnh là tắt. Cần Node 22 trở lên và lệnh `orca`, không cài gói nào.

**Xem thử bằng dữ liệu bịa:** `node start.mjs --demo`. Dùng Orca giả trong `fake/`, dữ liệu nằm ở thư mục tạm, cổng 4620.

**Thử không gửi thật:** đặt biến `DRY_RUN=1` rồi chạy `node start.mjs` (PowerShell: `$env:DRY_RUN=1; node start.mjs`). Trạng thái là thật, lệnh gửi và mở chat chỉ được in ra.

## Ai ngồi đâu, mang hình nào (`lib/office.mjs`)
- Danh sách bot đọc từ Orca. Tự xếp 19 bàn, rồi 19 chỗ đứng ở Khu nghỉ và hành lang. Bot thứ 39 trở đi vẫn có trong danh sách nhưng không có chỗ. Quá 16 bot thì hình dùng lại, đổi màu.
- `du-lieu/van-phong.json`: tệp duy nhất người dùng sửa tay (tên văn phòng, phòng, hình, tên hiện, dự án). Tự tạo bản trống khi chưa có. Mẫu kèm chú thích: `van-phong.mau.json` ở gốc kho. Lưu xong là có tác dụng, không cần tắt mở. Tệp hỏng thì báo, dùng bản trước, không ghi đè.
- `du-lieu/cho-ngoi.json`: máy tự ghi chỗ và hình đã xếp để lần sau không đổi. Xoá thì xếp lại từ đầu.
- `/api/state` thêm `congTy`, `truongNhom`, `loiCauHinh`; mỗi bot thêm `ten` và `cho {ban, hinh, mau, rieng?, dang?, tu?}` (`null` khi hết chỗ). `rieng` và `dang`: hình ở thư mục riêng. `tu`: giờ thấy bot lần đầu, chỉ có ở bot vào sau.

## API
- `GET /api/state`: trạng thái các bot. Dạng dữ liệu: xem `../game/assets/data/sample-state.js`.
- `POST /api/open {botId, chatId}`
- `POST /api/send {botId, chatId | "new", text, requestId, item?, files?, now?}` trả `{ok, accepted, chatId, error}`
  - Chat đang bận thì tin được **giữ** ở cầu nối: trả thêm `held: true` và `hang`. `now: true` và chat mới thì không giữ. Không đọc được trạng thái chat thì gửi thẳng.
- `POST /api/hang {do, id | botId+chatId, by?}`: `gui` (gửi luôn), `het` (gửi hết luôn, đúng thứ tự), `sua` (rút tin, trả `message`; bấm lại cùng `by` vẫn lấy được), `bo`. Hàng hiện tại nằm ở `hang` trong `/api/state`: `giu` đang giữ, `gui` vừa rời hàng. Mã: `lib/held.mjs`, tệp `du-lieu/hang-giu.json`.
  - Bot xong lượt thì gửi tin đầu hàng, đợi lượt đó xong mới gửi tin sau. Tắt êm: chuyển hết sang hàng của Orca. Tắt đột ngột: tin thành `chua`, chỉ gửi khi sếp bấm.
- Ghi chú cho `/api/send`:
  - `item` là số việc đang trả lời. Có `item` thì tin được thêm `Trả lời việc #n "tên việc": ` ở đầu. Không có `item` thì chỉ thêm khi chữ trùng đúng một lựa chọn của câu hỏi trong chat đó.
  - `files`: mã tệp đã tải lên (tối đa 10), có tệp thì `text` được trống. `now: true` thêm `--now`: chen vào lượt đang chạy.
  - `chatId: "new"`: mở chat mới bằng `agent launch`, trả `chatId` thật. `hidden: true` nghĩa là Orca không mở dạng chat.
- `POST /api/upload?chatId&name`: thân là nguyên tệp, `application/octet-stream`. Trả `{ok, id, kind}`. Với chat mới, `chatId` là `new.<botId>`. Khung hình, ảnh nhỏ: `?of=<mã>&role=frame|thumb&t&w&h&dur`.
- `GET /api/media?id&v=thumb`: xem lại tệp theo mã, có Range.
- `POST /api/unattach {id}`: bỏ tệp chưa gửi.
- `GET /api/chat?botId&chatId&limit&rev`: đoạn chat đã làm sạch (tối đa 100 mục Orca), chỉ chat thuộc các bot trong Orca. Trả `{ok, at, state, more, rev, entries}`; gửi lại `rev` cũ mà chưa có gì mới thì trả `{ok, same:true}`.
  - `entries[].k`: `me` sếp (kèm `q` câu đang trả lời, `media` tệp gửi từ game, `files` số tệp khác), `bot` (kèm `refs`: tệp được nhắc), `steps` bước công cụ (`list[]`: `t` câu mô tả hoặc tên bằng lời thường, `at`, `end`, `bad`, `run`), `mail` thư giữa các agent hoặc lịch hẹn, `event` (`pending` là đang chờ người), `error`.
  - Có `at` (giờ) và `shots` (mã ảnh sếp dán trong Orca) khi `log` là `ok`. `turn`: giờ bắt đầu và số bước của lượt cuối. `log: none`: không nối được tệp phiên, chỉ có tên bước.
- `GET /api/shot?id`: ảnh sếp dán trong Orca. `GET /api/file|page|text?id`: tệp bot nhắc tới. `GET /api/page?id&flow=1`: mockup trong dòng chat. Mã chỉ sinh ra khi đọc chat, hết khi tắt cầu nối.
- `GET /api/find?botId&q`: tìm trong 40 chat mới nhất của bot (cả chat đã đóng), mỗi chat 100 mục cuối. Đệm 5 phút trong bộ nhớ.
- `GET /api/track?id`: tin đã gửi đang ở đâu (`queued`, `submitted`, `running`, `done`, `refused`, `unknown`). `id` là `track` mà `/api/send` trả về; chỉ nhận mã do chính cầu nối này gửi.

Vài trường dễ nhầm: `paused` (bot), `idle` (works), `since` và `old` (asks, chờ quá 3 ngày: không còn giữ bot ở trạng thái ask), `repliedAt` (chats, giờ trả lời xong gần nhất), `downSince` (khi mất kết nối).
`asks[].item = null` nghĩa là chat đang đứng chờ bạn (xin quyền...), không gắn việc nào.

## Chat mẹ và việc con (`lib/workers.mjs`)
- Mỗi bot có thêm `kids[]`: `{id, dispatchId, parent, title, task, agent, state, startedAt, endedAt, open, finding?}`. `state`: `run`, `ask`, `wait`, `err`, `stop`, `done`. `finding`: đang tìm chat mẹ. `closed[]`: chat mẹ đã đóng mà còn việc con.
- Tìm mẹ theo mã phiên của chat giao việc, ghi trong đề bài của worker. Không có thì mới dùng tên, và chỉ khi đúng một chat trùng tên. Vẫn không rõ thì `parent: null`, trang xếp vào "Việc khác".
- Mỗi worker chỉ tra một lần (`worker-show`, `agent read`, đôi khi `worker-read`), rồi nhớ mã phiên, thư mục, giờ kết thúc trong `du-lieu/viec-con.json`. Không lưu nội dung chat.
- Đọc và nhắn dùng lại `/api/chat`, `/api/send` với `chatId` là `id` của con. Chỉ nhận con thuộc việc của đúng bot đó. Chỉ gửi được khi `open`.
- `worker-read` trả cả suy nghĩ và nguyên văn lệnh; cầu nối bỏ hai thứ này, chỉ lấy câu mô tả, tên công cụ, giờ, xong hay lỗi.

## Giao việc con, cất và mở lại (`lib/kids-api.mjs`)
- `POST /api/viec-con {do, botId, ...}`, cả hai cửa, bắt buộc có Origin:
  - `giao {chatId, viec, requestId}`: gửi một tin vào chat mẹ qua `held.send` (việc sếp gõ + câu cố định `ASK`). Không gọi `worker-start`.
  - `cat {ids}`: một việc con hoặc một chat. `cat {ids, het: true}`: các việc con đã xong trong `ids`. `mo {ids}`: mở lại. `xong {id}`: sếp đã xem dòng tạm.
- Việc con: chỉ ẩn trong game, nhớ theo mã lượt (`dispatchId`). Chạy lại thì tự hiện. Chat: `orca bot chats close` và `open` (không `--focus`). Orca từ chối thì đổi lý do thành tiếng Việt ở bảng `WHY`.
- `/api/state` có thêm: `kids[].cat` (giờ cất), `chats[].cat` (biết là cất được), `nho[]` dòng tạm `{id, chatId, state, viec}`. `state`: `doi` tin còn xếp hàng, `dang`, `loi`, `luon` bot làm luôn, `khong` lượt hỏng nên chưa cử ai. `luon` và `khong` tự hết sau 10 phút.
- Sổ `du-lieu/viec-con-cat.json`: chỉ mã và giờ. Chữ của việc chỉ nằm trong bộ nhớ (tắt mở thì dòng tạm còn, chữ phụ mất).

## Trạng thái (ưu tiên từ trên xuống)
| state | khi nào |
|---|---|
| ask | có việc Needs you, hoặc chat đang chờ người |
| err | trong 24 giờ có worker hỏng, hoặc lượt chat gần nhất bị lỗi |
| work | chat đang chạy, worker đang làm, hoặc việc In progress |
| wait | việc Waiting, hoặc chỉ còn worker đứng yên |
| rest | còn lại |
| unknown | không đọc được |

Orca tắt: `ok:false`, mọi bot `unknown`, không giữ dữ liệu cũ.

## Nhịp đọc và tải máy
- Không ai mở trang (quá 30 giây) thì không gọi lệnh nào.
- `agent list` 4 giây một lần; bot có động tĩnh thì đọc lại ngay. Bot đang làm 10 giây, chờ/lỗi 30 giây, nghỉ 60 giây. Thư 15 giây.
- Tối đa 4 lệnh cùng lúc. Mỗi lệnh khoảng 150–190 ms (lâu nhất đo được 390 ms). Lần đọc đầu khoảng 3 giây.
- Đo 1 phút với trang đang mở: khoảng 110 lệnh. CPU của tiến trình Orca CLI con chưa đo được riêng.
- Sổ chat đang mở: thêm một lệnh đọc mỗi 2 đến 3 giây (khoảng 175 ms một lần), và một lệnh chờ 1 giây khi có tin chưa xong. Đọc chậm thì tự giãn tới 10 giây. Đóng sổ hoặc ẩn tab thì ngừng.
- Xem giờ từng lệnh: `BRIDGE_LOG=1`

## An toàn
Chỉ nghe `127.0.0.1`; mã mới mỗi lần chạy; cookie chỉ giữ một mã riêng để xem ảnh, tệp, không gọi được API; kiểm Host và Origin; không qua shell; chỉ có các API trên; mọi phản hồi kèm CSP chặn mã chèn, nối ra ngoài, ảnh ngoài và gán HTML bằng chuỗi. Nội dung chat chỉ nằm trong bộ nhớ vài giây, không ghi đĩa, không in ra; DRY_RUN chỉ in độ dài tin. Trước khi gọi CLI đã bỏ mọi biến `ORCA_*`, `CLAUDE*`. Sổ chống gửi trùng: `du-lieu/requests.json`. Không rõ tin đã tới chưa thì không tự gửi lại.

## Tiến trình, giờ, ảnh dán trong Orca (`lib/session-log.mjs`)
- Nguồn: tệp phiên Claude `%APPDATA%/orca/claude-profiles/*/home/projects/<nhà bot>/*.jsonl`. Chỉ đọc, chỉ thư mục nhà của đúng bot.
- Nối chat với tệp: các câu gần nhất của bot trong `agent read` phải có nguyên văn trong tin của bot ở đúng một tệp. Không tệp nào hoặc hai tệp cùng khớp thì không dùng.
- Chỉ lấy câu mô tả, tên công cụ, giờ, xong hay lỗi. Không lấy suy nghĩ, lệnh, kết quả công cụ. Câu mô tả được che chỗ giống khoá.
- Đọc 4 MB cuối, lùi thêm khi cần (tối đa 48 MB), sau đó chỉ đọc phần mới.
- Bot Codex: không có, trang ghi rõ.

## Tệp bot nhắc tới, mockup (`lib/seen-files.mjs`)
- Mockup `::orca-visual{...}`: chỉ tên trần, chỉ trong thư mục hình của đúng chat đó.
- Tệp khác: phải nằm trong nhà bot, `chat-scratch`, `~/orca/workspaces`, `~/Documents/outputs`, hoặc thư mục ghi trong `du-lieu/thu-muc-xem.json` (ví dụ `["D:\\du-an"]`). Bỏ thư mục ẩn, `node_modules`, tên giống khoá, ổ mạng, đường tắt ra ngoài.
- Trang HTML chạy trong iframe `sandbox="allow-scripts"` và CSP `sandbox` riêng: nguồn `null`, không cookie, không mạng, không cửa sổ mới, không đổi được trang game. Trang chỉ báo ra chiều cao và bề rộng. Thư viện chỉ từ CDN Orca cho phép; trang có ảnh trên máy thì không có CDN. Ảnh tối đa 8 MB một tệp, 16 MB và 32 ảnh một trang.

## Kho dữ liệu chung và đổi bản
- Kho nằm ở `du-lieu/` cạnh `start.mjs` (đổi bằng biến `CTY_DU_LIEU`). Git bỏ qua thư mục này. Khi tải bản mới của trò chơi, giữ lại thư mục đó hoặc trỏ `CTY_DU_LIEU` về nó.
- Một kho chỉ một cầu nối. Mở cái thứ hai thì báo lỗi rồi thoát. Thử nghiệm phải đặt `CTY_DU_LIEU` sang thư mục khác.
- `node bridge/tools/dung-em.mjs`: dừng êm. Cầu nối từ chối tin và tệp mới, chờ tin đang gửi có kết quả (tối đa 40 giây) rồi thoát. Lệnh đi qua ống riêng của máy (Windows: named pipe, macOS và Linux: socket trong thư mục tạm), không thêm API nào.
- `node bridge/tools/chuyen-du-lieu.mjs <thư mục dữ liệu cũ> [--tat-ban-cu]`: chép dữ liệu từ kho khác sang kho này. Có `--tat-ban-cu` thì chờ bản cũ gửi xong rồi tắt giúp (chỉ Windows). Chạy lại được nhiều lần, chỉ đọc bản cũ. Đừng xoá thư mục cũ: chat cũ còn ghi đường dẫn tới ảnh ở đó.

## Ảnh và video
- Orca CLI không có cờ đính kèm. Cầu nối lưu tệp vào `du-lieu/media`, rồi nối đường dẫn tuyệt đối vào cuối tin để bot tự mở. Khi đọc lại chat, đoạn đường dẫn được đổi thành mã tệp.
- Tài liệu: PDF, TXT, MD, CSV, XLSX, DOCX (tối đa 50 MB, không nhận tệp có macro).
- Nhận theo nội dung: PNG, JPEG, WebP, GIF (tối đa 25 MB), MP4, MOV, WebM (tối đa 500 MB). Cả kho tối đa 10 GB, ổ đĩa phải còn trống 2 GB. Tệp ghi dòng chảy ra đĩa.
- Tệp đã gửi không tự xoá. Nháp bỏ quên quá 7 ngày thì dọn khi khởi động.
- Đổi chỗ cầu nối thì trỏ `CTY_DU_LIEU` đúng kho; thiếu thì ảnh cũ trong chat chỉ còn dòng "Có tệp, mở trong Orca".
- CSP chỉ nới một chỗ: `media-src blob:`, để trích khung hình từ video vừa chọn.

## Chưa thử
- **macOS và Linux.** Mã có đường riêng nhưng chưa chạy trên máy thật: thư mục dữ liệu của Orca (`~/Library/Application Support/orca`, `~/.config/orca`), lệnh `orca` (trên Linux tên này có thể trùng trình đọc màn hình Orca; trỏ đúng tệp bằng `BRIDGE_ORCA_BIN`), socket dừng êm, nhận đường dẫn tệp kiểu `/Users/...` trong chat, Tailscale.
- Bài kiểm tự động dùng Orca, gh, Tailscale giả, không gửi tin thật.

## Lệnh Orca đang dùng
- Gửi vào chat có sẵn: `orca agent send`.
- Chat mới: `orca agent launch --worktree=path:<nhà bot> --surface=chat --prompt=...`. CLI không có lệnh riêng "chat mới cho bot"; đây là cách tương đương mở tab mới trong nhà bot. Chưa chọn được model riêng của bot.
- Mở chat: `orca bot chats open --focus`.

## Kiểm
Ở thư mục gốc: `npm test` (cầu nối), `npm install` rồi `npm run test:ui` (giao diện, cần Chrome). `node bridge/tools/snapshot.mjs` đọc Orca thật rồi so với CLI: chỉ đọc, không ghi, không gửi.

## Cửa điện thoại (mặc định tắt)
Bật bằng nút điện thoại trên trang máy tính. Khi bật, cầu nối mở thêm cổng `127.0.0.1:4611`; Tailscale Serve chuyển HTTPS vào đó. Cổng bận thì báo lỗi, không tự đổi cổng.

- Xem lệnh Tailscale: `node bridge/tools/phone-command.mjs` (chỉ in, không chạy). **Không bao giờ dùng `tailscale funnel`.**
- Cấu hình và danh sách máy: `du-lieu/phone.json` (tên máy, tài khoản chủ, khoá đường vào, mã băm chìa khoá từng máy). Chép cầu nối sang thư mục khác mà không mang theo tệp này thì khoá đổi, phải chạy lại lệnh Tailscale và ghép lại điện thoại.
- Mỗi yêu cầu phải qua lần lượt: khoá đường vào do Serve thêm vào đường dẫn; không có dấu Funnel, đúng tên máy, HTTPS, địa chỉ thuộc mạng Tailscale; `Tailscale-User-Login` đúng tài khoản chủ; Origin; chìa khoá của máy đã ghép.
- Mã ghép: 8 ký tự, một lần, 5 phút, sai 5 lần thì huỷ, đóng tấm trên máy tính là chết. Tối đa 10 máy; bỏ không 90 ngày thì phải ghép lại.
- Từ điện thoại chỉ gửi được qua `send`, `hang`, `upload`, `unattach`, `du-an`, `nhan-hang`, `hop-quyet`, `tuan`; còn lại chỉ đọc. Không mở tab Orca, không quản lý việc ghép.
- `GET|POST /api/phone` chỉ có ở cửa máy này: `{do: on|off|code|cancel|remove, id?}`.
- `GET /api/state?rev=`: chưa có gì đổi thì chỉ trả `{ok, at, rev, same:true}`.
- Khoá đường vào phân biệt Serve với trình duyệt hay máy khác, không chống được chương trình chạy sẵn trên chính máy tính này.

- **Không để màn trắng:** `lib/pages.mjs` chèn `game/assets/phone/watch.css` và `watch.js` thẳng vào HTML (CSP chỉ mở đúng mã băm) và gắn `?b=<dấu bản>` vào mã, kiểu dáng. Đừng đưa `<script src>` hay `<link rel=stylesheet>` trở lại phần `<head>`: Safari sẽ không vẽ gì khi còn chờ. Mã chạy xong phải gọi `OpenWatch.ok()`.
- `sw.js` chỉ giữ trang game khi đã đủ mọi tệp của đúng bản đó. Đổi bản thì đổi `BOX` trong `sw.js` và `BAN` trong `lib/pages.mjs`.
- `/ghep?lai=1`: mở trang ghép cả khi máy đã ghép.
- `POST /api/loi` (cả máy chưa ghép, vẫn phải qua Serve và đúng tài khoản): `{loi, dong, app, ban}`, tối đa 2 KB; mỗi giờ 30 dòng cho máy đã ghép, 6 dòng cho máy chưa ghép. Ghi vào `du-lieu/loi-dien-thoai.txt`, tối đa 64 KB, đã lọc mã, khoá, tên máy, lời chat.
- Tên văn phòng trên trang ghép, trang báo lỗi và trang báo mất nối lấy từ `van-phong.json`.

Kiểm: `npm test`, `npm run test:ui -- phone`, `npm run test:ui -- mo-dien-thoai` (Tailscale giả, Orca giả).

## Dự án (Phòng sản phẩm), họp sáng (`lib/projects.mjs`, `project-api.mjs`, `project-book.mjs`, `repo-news.mjs`)
- `GET /api/du-an?rev=` trả các dự án, ba dòng họp, việc số một, việc chưa rõ dự án. `POST /api/du-an` với `do`: `gan`, `lo`, `viec`, `xong`, `bo`, `boqua`.
- Khai dự án ở mục `duAn` của `du-lieu/van-phong.json`. `du-lieu/du-an.json` là sổ máy ghi: bot được chọn lo trong game, việc đã gán, việc số một; `quay` là hình cái quầy. Khi `van-phong.json` không có `duAn` thì danh sách lấy từ đây. Tệp hỏng thì báo, không ghi đè. `du-lieu/so-du-an.json`: số kết quả, do bạn hay bot của bạn ghi, cầu nối chỉ đọc. Dạng: `{"duAn": {"<id>": {"chiSo": "Đơn mỗi tuần", "donVi": "đơn", "capNhat": "2026-01-08", "diem": [{"tu": "2026-01-01", "den": "2026-01-07", "giaTri": 12}]}}}`.
- Đoán dự án theo repo, thư mục, cụm chữ. Cụm dài xét trước: có hai dự án "Bếp" và "Tin Bếp" thì việc "Tin Bếp: ..." không lẫn sang "Bếp". Dấu hiệu chỉ hai nơi thì để chưa rõ.
- `gh pr list` và `git log` chỉ đọc, nhớ 15 phút, chỉ chạy khi có trang đang mở. Lỗi thì `la.loi`, không bao giờ thành số 0.
- Số kết quả không vào log, không vào tin gửi bot. Kiểm bằng `test/projects.test.mjs`; `BRIDGE_REPO_BIN` thay gh và git bằng bản giả.

## Nhận hàng, sổ gu, nhu cầu (`lib/goods.mjs`, `needs.mjs`, `taste-book.mjs`, `chat-facts.mjs`, `reception.mjs`)
- `GET /api/nhan-hang?rev=` trả `mon` (tối đa 5), `con` (còn bao nhiêu), `sau` (món để sau), `daNhan`, `nhu` (tối đa 3), `tat`, `soGu`, `duong` (đường dẫn `so-gu.md`, chỉ có khi sổ có dòng), `dangDoc`. `?gu=1` trả các dòng sổ gu.
- `POST /api/nhan-hang` với `do`: `nhan` (`key`, `y`: dung, roi, sai, them, sau; `cau`), `cat` (cất hết), `xoa` (`id`), `tat` (`loai`, `tat`), `ke` (`botId`, `loai`), `go`.
- Gửi tin vẫn qua `/api/send`. Mỗi món có mã cố định `ma` làm `requestId`, nên hai máy cùng bấm cũng chỉ một tin.
- Luật là hàm thuần ở `goods.mjs` (72 giờ, 5 món) và `needs.mjs` (ngưỡng mệt 6, làm lại 2, rảnh 7 ngày, Kệ 7 ngày).
- Đọc chat ở nền, hai chat một lúc, chỉ đọc lại chat có đổi và chỉ khi có người đang mở game. Không gọi AI.
- Kho: `so-gu.json` (cả món đã nhận, loại đã tắt, "Kệ") và `so-gu.md`. Tệp hỏng thì báo lỗi, không ghi đè. Số tiền bị che. Dòng của bot có `"rieng": true` trong `van-phong.json` không vào `so-gu.md`.
- Kiểm: `test/reception.test.mjs`; giao diện `npm run test:ui -- nhan-hang`.

## Họp quyết, thăng chức, thứ sáu (`lib/council*.mjs`, `asking.mjs`, `promotion.mjs`, `week*.mjs`, `safe-book.mjs`)
- Gợi ý người họp: chữ trong `hopChuyen` của bot (`van-phong.json`), dự án bot lo, rồi tên các việc bot từng làm. Không khai `hopChuyen` vẫn gợi ý được. Bot có `"rieng": true` không được gợi ý, bạn vẫn chọn tay được. Người nói ngược là bot ít dính tới câu hỏi nhất, không phải bot đang giữ câu hỏi.
- `asking.mjs` là cửa hỏi riêng từng bot ở một chat mới, dùng chung cho họp quyết và hộp thư: gửi qua `held.send`, mã tin cố định theo ghế nên bấm hai lần không thành hai tin. Cầu nối tắt giữa lúc gửi thì lần sau báo lỗi và chờ sếp bấm, không tự gửi lại. Chữ bot trả lời chỉ nằm trong bộ nhớ.
- `GET /api/hop-quyet?rev=` trả `hop` (cuộc đang mở), `giao` (vừa chốt, chưa chọn giao ai), `nhac` (một quyết định đã đủ hai tuần). `POST` với `do`: `goi` (gợi ý ba bot, không gửi gì), `hoi`, `lai`, `chot`, `mo` (bấm nhầm, chọn lại), `gui`, `khoi`, `bo`, `ket`. Mỗi lúc một cuộc họp. Kho: `quyet-dinh.json`, tối đa 200 quyết định, số tiền bị che khi chốt.
- Trả lời đúng mẫu là ba dòng Chọn, Vì sao, Đổi ý nếu. Sai mẫu thì `kieu: tho` kèm ba dòng đầu. Đủ hai ý là chốt được.
- Thăng chức: mục `thang` trong `so-gu.json`, tính lại từ sổ gu mỗi lần đọc. `POST /api/nhan-hang` có thêm `thang` (`y`: duoc, thoi) và `rut`; `nhan` trả thêm `rut` khi vừa tự rút. `so-gu.md` có mục "Được tự quyết", kể cả dòng đã rút trong 60 ngày.
- Bot có `"rieng": true` thì tổng kết thứ sáu không nêu tên việc của bot đó.
- `GET /api/tuan?rev=&ke=1` trả bốn dòng (`dong`), dự án để chọn (`chon`), bot viết được thư (`ai`), hộp thư (`thu`). `POST` với `do`: `xem`, `don`, `hoi`, `lai`, `da`. Kho: `thu-sau.json`, không có chữ bot viết. Giờ thứ sáu theo giờ máy chạy cầu nối.
- Bot bị xoá: ghế họp và lá thư có `kieu: khongcon` (ý đã viết thì giữ, `ten` lưu sẵn trong sổ), không đợi, không gửi lại. Mục `thang.co` có `mat: true`, dòng của nó rời `so-gu.md` ở lần đọc sau, vẫn `rut` được. Danh sách bot trống là chưa đọc được, không coi là đã xoá.
- Chat mở ra để hỏi ý không báo "đã trả lời" (`quiet()` trong hai API, lọc ở `api.mjs`).
- Kiểm: `test/council.test.mjs`, `promotion.test.mjs`, `week.test.mjs`. Orca giả có `launchMany`, `says`, `launchFail` để mỗi chat mới có mã riêng và câu trả lời riêng.

## Tủ sách nghề (`lib/skill-shelf.mjs`)
- `GET /api/tu-sach` đọc tệp `README.md` và các thư mục có `SKILL.md` trong thư mục sách. Chỉ đọc, không sửa gì.
- Bày sách của bạn: tạo `du-lieu/tu-sach.json` ghi `{"thuMuc": "D:/sach-nghe"}`. Không có tệp này thì tủ bày bốn cuốn mẫu ở `bridge/sach-mau`.
- Bảng trong `README.md` của thư mục sách quyết định ngăn, tên sách và cột "Hợp với" (tên ngắn của bot, cách nhau bằng dấu phẩy). Chép bảng ở `bridge/sach-mau/README.md` rồi sửa. Cuốn chưa có dòng vẫn hiện ở ngăn "Chưa xếp phòng".
- Kiểm: `test/skill-shelf.test.mjs`; giao diện `npm run test:ui -- tu-sach`.

## Hình nhân vật (`lib/looks.mjs`)
Cầu nối phát hình theo thứ tự: hình ghi trong `van-phong.json`, thư mục riêng trùng tên bot, 12 hình có sẵn, 4 hình dự bị (`soc`, `canh-cut`, `vet`, `rua`, ở `game/assets/du-bi/`), rồi dùng lại và đổi màu.

**Thêm nhân vật của bạn:** tạo thư mục `game/assets/nhan-vat/<tên>/`, tên chỉ gồm chữ thường không dấu, số và dấu gạch ngang. Không phải sửa mã. Có sẵn một ví dụ là `tac-ke-hoa`.

| Tệp | Là gì |
|---|---|
| `dang.webp` (hoặc `dang.png`) | 18 khung 124x160 xếp một hàng, đúng thứ tự `poses` trong `game/assets/scene.js` |
| `chan-dung.png` | 112x112 |
| `do-tren-ban.png` | 144x144 |
| `cho-ngoi.json` (không bắt buộc) | `{"phong": "truyen-thong"}`: phòng muốn ngồi, tên phòng như trong `van-phong.mau.json` |

- Cho bot mặc: ghi `"hinh": "<tên thư mục>"` cho bot đó trong `van-phong.json`. Thư mục trùng tên ngắn của bot thì bot tự mặc.
- Lưu xong thì tải lại trang. Thiếu tệp hay khai sai thì cả thư mục bị bỏ qua, bot dùng hình khác.
- Đổi nội dung một hình đã dùng thì đổi luôn tên thư mục, vì điện thoại giữ hình cũ tới một ngày.
- Kiểm: `test/characters.test.mjs`; giao diện `npm run test:ui -- nhan-vat`.

## Bot mới và bot bị xoá
- Bot thêm vào khi văn phòng đã có người thì đi từ cửa vào, mang biển "Mới" 24 giờ. Giờ tính từ lúc cầu nối thấy bot lần đầu (`tu` trong `cho-ngoi.json`). Mỗi máy diễn cảnh đi vào một lần.
- Bot bị xoá trong Orca thì rời văn phòng, hình và bàn để cho người sau. Danh sách bot trống là chưa đọc được, không coi là đã xoá.
- Kiểm: `test/office.test.mjs`; giao diện `npm run test:ui -- du-bi`, `npm run test:ui -- gap-nhau`.

## Chat với dự án (`lib/project-rooms.mjs`, `project-chats.mjs`, `project-new.mjs`)
- Ghép: thư mục và kho của dự án (`van-phong.json` hoặc `du-an.json`) với `orca repo list`; chat lấy từ `orca worktree ps --json` (10 giây một lần, chỉ khi có người xem), kho đọc lại sau 60 giây. Không có kho thì không có phòng, trang không hiện nút.
- `/api/state` có `duAnChat[]`: `chats` (của bạn; `by` = bot mở hộ), `works` (worker còn chạy hoặc xong trong 24 giờ, `bot` = bot giao), `closed` (vừa đóng trong Orca), `moi` (chat đang mở). Không có đường dẫn, mã kho, tên nhánh.
- Chat và việc của bot có `"rieng": true` trong `van-phong.json`, chat trong nhà của bot, và chat không rõ ai mở đều không đưa ra (loại sau đếm ở `lost`).
- `/api/chat`, `/api/send`, `/api/hang` nhận `botId: "du-an.<dự án>"`; chat không nằm trong danh sách của đúng dự án đó thì từ chối.
- `POST /api/du-an-chat {do, duAn, ...}`: `moi {kieu: hoi|lam, text, files, requestId}`, `lai {id}` (hỏi lại Orca), `bo {id}` (bỏ dòng báo). Trường lạ là từ chối.
  - `hoi`: `orca agent launch` ở thư mục chính. `lam`: `orca worktree create --agent --prompt --no-parent`. Cả hai kèm một câu dặn cố định (`SAY`); đây là lời dặn, không phải khoá. Bản làm việc tạo ra không tự dọn.
  - Sổ `du-an-chat.json` giữ mã, giờ, trạng thái (`gui`, `xong`, `loi`, `chua`), không có chữ. Mất câu trả lời của Orca thì gửi lại bằng `--retry-launch=<mã Orca đưa>`, tối đa hai lần; vẫn không rõ thì `chua` và nói thật.
- Kiểm: `test/project-chats.test.mjs`, `project-new.test.mjs` (Orca giả).
