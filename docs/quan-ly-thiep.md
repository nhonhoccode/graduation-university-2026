# Quản lý thiệp và phản hồi

Tiêu đề trang là **Sổ hẹn ngày tốt nghiệp**. Có 3 tab **Tổng quan / Thiệp mời / Lưu bút**. Tổng quan ưu tiên khách đang xem và lịch sử ghé, có tìm tên/IP, lọc thời gian, giờ vào/rời và nút **Xem chi tiết**. Biểu đồ ngày, thống kê bổ sung và bảng IP nằm trong mục thu gọn bên dưới. Xem [cách ghi nhận và triển khai thống kê](thong-ke-luot-xem.md). Hai dòng ghi chú dưới tiêu đề và ô đăng nhập đã được bỏ.

## Xem thử trên máy này

Bản Pages đang chạy tại `http://127.0.0.1:8788`. Mở `/quan-ly-thiep.html`, lấy mã quản lý trong `private/ma-quan-ly-xem-thu.txt`, rồi tạo thiệp. Mã và dữ liệu này chỉ dùng trên máy, không phải mã hay dữ liệu Cloudflare thật. Dữ liệu D1 xem thử nằm trong `.wrangler/state/` và còn lại khi khởi động lại máy chủ.

Mỗi khách có một link riêng. Thiệp hiện tên, cách xưng hô, lời nhắn và thư riêng nếu có; khách có thể tải ảnh thiệp kèm tên và gửi phản hồi. Danh sách quản lý cho phép sửa, xóa, sao chép link và xem trạng thái đi/không đi, số người đi cùng, lời nhắn. Các link được sao chép từ bản `127.0.0.1` chỉ xem được trên máy này.

Khi mở link riêng, khách thấy popup chào tên lấy trực tiếp từ thiệp anh tạo, kèm ngày giờ và hội trường. Bấm “Mở thiệp mời” để xem thiệp đầy đủ, rồi chọn đến E4. Popup chỉ hiện một lần cho từng thiệp trong cùng tab; tên khác hoặc thiệp khác có lời chào riêng. Link chung không có popup tên.

Phần **Lưu bút và lịch sử gửi** lưu tên, nội dung, thời gian, lựa chọn công khai/gửi riêng và trạng thái Telegram. Anh có thể ẩn lời chúc công khai, hiện lại hoặc gửi lại thông báo đang chờ. Người xem chỉ thấy các lời chúc được chọn công khai. Hướng dẫn tạo bot và kết nối ở [Lưu bút và Telegram](luu-but-telegram.md).

Khởi động lại bản xem thử sau khi sửa mã:

```sh
node node_modules/vite/bin/vite.js build --target es2018
node tools/build-guests.mjs
node node_modules/wrangler/bin/wrangler.js pages dev dist --ip 127.0.0.1 --port 8788
```

Nếu cài lại từ đầu, chạy `CI=1 node node_modules/wrangler/bin/wrangler.js d1 migrations apply duanbimat --local` trước khi mở Pages. File `.dev.vars` cấu hình `INVITATION_ADMIN_TOKEN` và `IP_SALT` cho máy này; không đưa file đó vào git hoặc gửi kèm thiệp.

## Khi đưa lên Cloudflare Pages

1. Tạo hoặc chọn D1 database cho dự án, thay `database_id` mẫu trong `wrangler.toml` bằng ID thật và giữ binding `DB`. Cấu hình domain Pages của anh.
2. Thiết lập secret `INVITATION_ADMIN_TOKEN` có giá trị dài, ngẫu nhiên trong môi trường Pages; đây là mã để vào `/quan-ly-thiep.html`. Cấu hình `IP_SALT` riêng cho lưu bút như hướng dẫn triển khai hiện tại. Không dùng lại mã xem thử.
3. Áp dụng các migration trong `migrations/` cho D1 thật, bao gồm `0003_invitations.sql`, `0004_public_guestbook.sql`, `0005_visit_analytics.sql` và `0006_visit_ips.sql`, rồi build và triển khai Pages Functions cùng giao diện. Việc này cần tài khoản Cloudflare được đăng nhập và cấu hình ID database thật.
4. Mở trang quản lý bằng domain thật, tạo lại hoặc nhập từng khách. Danh sách và phản hồi trên Cloudflare là dữ liệu riêng, không tự đồng bộ với bản xem thử trên máy. Link chỉ dùng được cho người khác khi domain thật đã được triển khai.

Tài liệu chính thức: [Pages Functions: bindings](https://developers.cloudflare.com/pages/functions/bindings/), [D1 migrations](https://developers.cloudflare.com/workers/wrangler/commands/d1/), [chạy Pages trên máy](https://developers.cloudflare.com/pages/functions/local-development/).
