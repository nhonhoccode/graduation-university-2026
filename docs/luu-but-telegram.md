# Lưu bút và Telegram

## Tạo bot và kết nối trên máy anh

1. Mở [@BotFather](https://t.me/BotFather) trên Telegram, gửi `/newbot`.
2. Đặt tên bot, sau đó chọn username duy nhất kết thúc bằng `bot`. BotFather cấp một token.
3. Mở bot vừa tạo và bấm **Start** hoặc gửi `/start`.
4. Mở `.dev.vars` ở thư mục dự án, điền token vào dòng `TELEGRAM_BOT_TOKEN=`. Giữ các dòng cấu hình có sẵn.
5. Chạy từ thư mục `duan`:

   ```bash
   node tools/telegram-setup.mjs
   ```

   Lệnh nhận diện bot và lưu `TELEGRAM_CHAT_ID` vào `.dev.vars`, không gửi tin thử. Nếu bot có nhiều cuộc trò chuyện, lệnh hiện danh sách để anh chọn Chat ID và điền vào file. Nếu chưa thấy cuộc trò chuyện, gửi `/start` cho bot rồi chạy lại.

6. Dừng và mở lại Pages dev để nạp hai giá trị mới:

   ```bash
   node node_modules/wrangler/bin/wrangler.js pages dev dist --ip 127.0.0.1 --port 8788
   ```

7. Mở `http://127.0.0.1:8788/quan-ly-thiep.html`, nhập mã quản lý đã lưu ở `private/ma-quan-ly-xem-thu.txt`. Trong **Lưu bút và lịch sử gửi**, bấm **Gửi tin đang chờ**, sau vài giây bấm **Cập nhật lưu bút** để xem trạng thái.

Token chỉ nằm trong cấu hình máy chủ. `.dev.vars` và `private/` đã được bỏ qua khi đưa lên Git. Nếu token bị lộ, thu hồi bằng BotFather và thay token mới.

Tham khảo chính thức: [tạo bot](https://core.telegram.org/bots/features#botfather), [đọc cuộc trò chuyện qua getUpdates](https://core.telegram.org/bots/api#getupdates).

## Lưu bút hoạt động như thế nào

- Mở nhanh bằng nút **Lưu bút**, hoặc `/#so-luu-but`. Phần **Những lời chúc ở lại** ở ngay dưới form, có tên, thời gian theo giờ Việt Nam và nút xem các lời chúc trước.
- Người gửi chọn hiển thị công khai hoặc bỏ chọn để gửi riêng. Trang quản lý thấy cả hai loại; lịch sử chung chỉ trả tên, lời chúc, thời gian và ID của lời nhắn công khai chưa bị ẩn.
- Lời nhắn từ phiên bản cũ giữ riêng vì form trước đây hứa chỉ chủ sổ đọc. Trang quản lý không cho đổi các lời nhắn riêng thành công khai.
- Nội dung nhập dở được giữ trên trình duyệt theo từng thiệp. Nếu kết nối gián đoạn, gửi lại cùng lần gửi không tạo thêm bản ghi. Giới hạn gửi là 5 lời nhắn/giờ theo địa chỉ mạng và 200 lời nhắn/giờ toàn trang.
- Lưu D1 thành công thì báo thành công ngay; Telegram chạy ở nền. Thiếu cấu hình vẫn giữ tin ở trạng thái chờ. Không hiển thị token, địa chỉ IP hay mã thiệp qua API lịch sử chung.
- Trang quản lý có nút ẩn/hiện lại lời chúc công khai và trạng thái Telegram. Khi thất bại, tin được hẹn gửi lại; mỗi lượt nhận lời chúc mới hoặc bấm gửi lại trong quản lý xử lý tối đa 3 tin.
- Hệ thống ưu tiên không mất thông báo. Nếu Telegram đã nhận tin nhưng kết nối đứt trước khi máy chủ ghi nhận, lần thử lại có thể gửi trùng.

## Triển khai Cloudflare

Pages và Worker bên dưới phải dùng **cùng D1 thật**. Thay placeholder `database_id` trong `wrangler.toml` và `wrangler.telegram.toml` trước khi deploy.

1. Áp dụng migrations, gồm `0004_public_guestbook.sql`:

   ```bash
   node node_modules/wrangler/bin/wrangler.js d1 migrations apply duanbimat --remote
   ```

2. Đặt secret cho Pages, nhập giá trị khi lệnh yêu cầu:

   ```bash
   node node_modules/wrangler/bin/wrangler.js pages secret put TELEGRAM_BOT_TOKEN --project-name duanbimat
   node node_modules/wrangler/bin/wrangler.js pages secret put TELEGRAM_CHAT_ID --project-name duanbimat
   ```

   Pages cũng cần `IP_SALT` và `INVITATION_ADMIN_TOKEN` để lưu lời chúc và mở trang quản lý. Đặt các secret tương ứng cho môi trường Production/Preview mà anh sử dụng; deploy lại Pages sau khi thay cấu hình.

3. Để hàng đợi tự chạy kể cả khi không có ai mở web, triển khai Worker theo lịch mỗi phút:

   ```bash
   node node_modules/wrangler/bin/wrangler.js deploy --config wrangler.telegram.toml
   node node_modules/wrangler/bin/wrangler.js secret put TELEGRAM_BOT_TOKEN --config wrangler.telegram.toml
   node node_modules/wrangler/bin/wrangler.js secret put TELEGRAM_CHAT_ID --config wrangler.telegram.toml
   ```

   Worker xử lý tối đa 10 tin mỗi lượt. Secret của Pages không tự chuyển sang Worker, cần điền riêng như trên. Worker không mở endpoint công khai. Cấu hình local không tự triển khai Worker này.

4. Build và triển khai Pages theo [ghi chú triển khai](trien-khai.md), mở trang quản lý để theo dõi lịch sử và trạng thái thông báo.

API Telegram dùng [sendMessage](https://core.telegram.org/bots/api#sendmessage). Lịch chạy nền dùng [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).
