# Lượt ghé thăm trong sổ quản lý

Mở `/quan-ly-thiep.html`, nhập mã quản lý và chọn tab **Tổng quan**. Trên cùng là số đang xem, lượt ghé và link thiệp đã mở. Sau đó là **Ai đang xem?** và **Lịch sử ghé thăm**. Mỗi lượt có tên, giờ vào/rời, nơi xem, IP gần nhất; bấm **Xem chi tiết** để mở toàn bộ IP và hành trình. Tìm theo tên hoặc IP, chọn 7 ngày / 30 ngày / tất cả. **Biểu đồ và thống kê IP** nằm phía dưới, mặc định thu gọn. Hai tab **Thiệp mời** và **Lưu bút** giữ chức năng tạo thiệp, phản hồi, quản lý lời chúc.

## Cách ghi nhận

- Một lần mở hoặc tải lại trang tạo một lượt xem. Mã ngẫu nhiên trong localStorage đếm các trình duyệt ghé thăm; xóa bộ nhớ hoặc dùng trình duyệt khác tạo mã mới.
- Tên và cách gọi lấy từ thiệp trong D1 hoặc trang `/m/<token>/` đã build. Link chung ghi **Khách vãng lai**. Tên theo người nhận của link; khi chuyển tiếp link, tên vẫn theo link gốc.
- Ghi nhận vào trang, chuyển giữa thiệp / trò chơi / lưu bút, vào E4, xem xong trao bằng, mở sổ, vào map và kẹp từng trang ký ức. Map nhúng dùng lượt xem của trang cha, tránh đếm trùng và chạy hai heartbeat.
- Heartbeat mỗi 30 giây khi trang đang hiện. Thời gian xem cộng khoảng thời gian tab hiển thị, cập nhật theo nhịp heartbeat hoặc thao tác; số liệu có độ trễ. Tab ẩn dừng cộng thời gian.
- `pagehide` gửi sự kiện rời trang bằng sendBeacon, dự phòng fetch keepalive. Khi nhận được, ghi **Đã rời trang** và giờ rời. Nếu trình duyệt bị tắt đột ngột, mất mạng hoặc không gửi được sự kiện cuối, sau 90 giây ghi **Không còn kết nối**; giờ cuối là lần server ghi nhận được.
- Bảng quản lý tự cập nhật 30 giây khi đang mở. Khi đọc chi tiết hoặc trang lịch sử cũ, giữ nguyên danh sách để tránh mất vị trí; số tổng quan và khách đang xem vẫn được làm mới. Danh sách đang xem lấy riêng từ các lượt có tín hiệu trong 90 giây, áp dụng bộ tìm tên/IP và độc lập khoảng ngày lịch sử.

## IP và dashboard

- Migration `0006_visit_ips.sql` lưu IP lúc vào, IP gần nhất, IP lúc rời và IP theo từng sự kiện. Khi đổi mạng làm đổi IP, nhịp heartbeat ghi thêm sự kiện thay đổi IP. Giá trị lấy từ request phía server, không nhận IP do JavaScript gửi trong JSON.
- Nguồn IP là `CF-Connecting-IP`. Với Pseudo IPv4 ở chế độ ghi đè, lấy IPv6 thật từ `CF-Connecting-IPv6`. Nguồn chính thức: [Cloudflare HTTP request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip), [CF-Connecting-IPv6](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ipv6). Không tự đoán IP từ query hay danh sách X-Forwarded-For. Local hoặc cấu hình đã bỏ header IP có thể hiện “Chưa ghi nhận”.
- IP chỉ trả về trong API quản lý đã xác thực. Không có API công khai đọc danh sách IP. IP băm có salt vẫn dùng cho giới hạn tạo lượt; IP gốc dùng cho lịch sử anh yêu cầu.
- Dữ liệu cũ chưa lưu IP vẫn để trống; IP băm trước đây không thể đổi ngược thành IP gốc. “IP lúc rời” chỉ có khi server nhận sự kiện rời cùng header IP.
- Ba số chính gồm đang xem hiện tại, lượt ghé và số link thiệp riêng đã mở. Bốn số bổ sung trong mục thu gọn gồm IP lúc vào khác nhau, trình duyệt khác nhau, lượt rời đã ghi nhận và thời gian xem trung bình. IP có thể dùng chung giữa nhiều thiết bị hoặc đổi theo mạng; tên vẫn theo link thiệp.
- Biểu đồ và tổng lượt vào/ra lấy từ cùng dữ liệu D1, chia ngày theo UTC+7. Lượt vào theo lúc mở phiên; lượt rời theo sự kiện `leave`, bao gồm phiên đã bắt đầu từ trước khoảng lọc. Chế độ “Tất cả” giữ tổng quan toàn bộ, còn biểu đồ ghi rõ 30 ngày gần nhất. Dữ liệu ngày trống bằng 0.
- Bảng IP cộng lượt vào theo IP mở phiên và lượt rời theo IP tại sự kiện rời. Nhật ký hiển thị các phiên có hoạt động trong khoảng lọc; có thể bao gồm phiên được mở từ trước. Không tự gán giờ rời cho phiên mất kết nối.

## Lưu trữ và truy cập

Migration `0005_visit_analytics.sql` thêm `visit_sessions` và `visit_events`; `0006_visit_ips.sql` bổ sung IP. Dữ liệu lưu trong D1 và tồn tại khi khởi động lại máy chủ. Mỗi lượt lưu tối đa 240 sự kiện chi tiết; heartbeat thông thường chỉ cập nhật dòng phiên. Endpoint công khai giới hạn dữ liệu đầu vào, xác thực mã thiệp phía server và giới hạn tạo lượt theo IP băm có salt. Ngoài IP gốc, lưu nhóm thiết bị, tên trình duyệt, quốc gia do Cloudflare cung cấp và tên miền nguồn; không lưu nguyên user agent hoặc query nguồn.

`POST /api/visits` nhận sự kiện. `GET /api/admin/visits` và thông tin lượt xem trên `/api/admin/invitations` yêu cầu cùng mã quản lý hiện có. Trang quản lý không tự ghi lượt truy cập của chính nó. Dữ liệu thống kê không gửi Telegram; thông báo lời nhắn cũ vẫn hoạt động độc lập.

## Hạn lưu và xoá

Lịch sử này có địa chỉ IP của khách, là dữ liệu cá nhân, nên không giữ vô hạn.

- **Hạn lưu mặc định 90 ngày.** Đổi bằng biến môi trường `VISIT_RETENTION_DAYS` (ví dụ `30`). Giá trị rác, số 0 hoặc số âm đều rơi về 90; trần là 3650 ngày.
- Việc dọn chạy **mỗi khi có một lượt xem mới được mở**, không chạy theo nhịp heartbeat, và mỗi lần xoá tối đa 200 phiên cũ nhất cùng các sự kiện của chúng. Cách này không cần cron (gói Pages miễn phí không có) và không đốt hạn mức ghi D1 mà RSVP với lưu bút cùng dùng.
- Sự kiện được xoá trước, phiên xoá sau, vì D1 không bảo đảm `ON DELETE CASCADE` được bật.
- Trong trang quản lý, mục **Biểu đồ và thống kê IP** có khối **Dọn lịch sử ghé thăm**: chọn 90 / 30 / 7 ngày hoặc *Xoá sạch lịch sử*, bấm rồi xác nhận một lần. Tương ứng `POST /api/admin/visits` với `{ action: 'purge', olderThanDays }`; `olderThanDays: 0` là xoá hết. Việc này không lấy lại được.
- Nếu DB chưa áp migration mới, phần dọn chỉ ghi cảnh báo vào log và việc ghi nhận lượt xem vẫn chạy bình thường.

## Giới hạn dò mã quản lý

`functions/_admin.js` chặn 10 lần nhập sai mã trong 15 phút theo IP đã băm (bảng `admin_attempts`, migration `0007_admin_attempts.sql`), rồi trả 429. Lần đăng nhập đúng xoá sạch số lần sai của chính IP đó, nên anh không tự khoá mình. Bảng chỉ lưu IP băm kèm salt, không lưu IP thô, và tự xoá bản ghi cũ hơn một ngày. Thiếu `IP_SALT` thì bỏ giới hạn và ghi cảnh báo, chứ không khoá trang quản lý.

Trên máy local:

```sh
CI=1 node node_modules/wrangler/bin/wrangler.js d1 migrations apply duanbimat --local
node node_modules/vite/bin/vite.js build --target es2018
node tools/build-guests.mjs
```

Khi triển khai Cloudflare thật, áp dụng migration D1 trên môi trường thật trước khi dùng bản frontend / Functions mới. Thống kê bắt đầu từ lúc bản này được chạy; không có dữ liệu truy cập cũ để khôi phục. Môi trường local và Cloudflare lưu riêng.
