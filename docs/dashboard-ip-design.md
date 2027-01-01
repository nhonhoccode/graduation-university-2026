# Dashboard IP — quyết định thiết kế

## Dữ liệu và việc cần làm

1. Chủ thiệp Nhơn mở trên máy tính và điện thoại để xem khách đang ở đâu trong hành trình IUH.
2. Đối tượng chính là lượt mở trang: thời gian bắt đầu / hoạt động cuối / kết thúc, trạng thái, thời gian tab hiển thị.
3. Người nhận gắn theo mã thiệp; khách mở link chung để tên Khách vãng lai.
4. IP mở phiên, IP gần nhất, IP kết thúc và IP sự kiện đến từ request server.
5. Các mốc đặc trưng: thiệp mời, hội trường E4, trao bằng, sổ bốn năm, map, 14 trang ký ức.
6. Dữ liệu là D1 hiện hành, quy mô ban đầu có thể bằng 0. Không thêm số tăng trưởng hoặc số liệu mẫu.
7. Việc chính: nhìn số người đang xem, tìm theo tên / IP và mở nhật ký của lượt đó.
8. Việc tiếp theo: chuyển tab tạo thiệp, sao chép link hoặc đọc lời chúc, không cuộn qua toàn bộ lịch sử truy cập để đến form.
9. Biểu đồ 7 / 30 ngày theo giờ Việt Nam; tổng lượt được tính từ chính các điểm ngày. Bộ lọc Tất cả có nhãn biểu đồ 30 ngày riêng.
10. Các trạng thái trống, đang tải, lỗi và mất kết nối giữ dữ liệu thật và vị trí vùng hiển thị.

## Hướng đã chọn

Taste app draw: **Achromatic ledger**, seed **219118056**, lưu trong `.taste-skill/admin-dashboard/direction.json`; không redraw. Giữ font Be Vietnam Pro và bảng màu sản phẩm. Khung cột 1080px và 3 tab dùng lại cấu trúc quản lý có sẵn; không thêm sidebar vào phạm vi tác vụ này. Các mục hiển thị thành từng panel thật với điều hướng phím.

Câu hỏi của màn: **Ai đang xem, ai đã ghé và họ xem tới đâu?** Sau phản hồi khó đọc, tổng quan đổi thành ba số chính, danh sách khách đang xem và lịch sử ghé. Tên, giờ vào/rời, nơi xem và IP được đặt trong từng lượt; toàn bộ IP và hành trình mở bằng “Xem chi tiết”. Biểu đồ và bốn số liệu bổ sung nằm trong mục thu gọn bên dưới. Các mốc thiệp → E4 → cuốn sổ → map và 14 trang ký ức tiếp tục là phần riêng của sản phẩm.

Lượt vào dùng màu mực hồng `#743c53`; lượt rời dùng xám và nét đứt, cùng nét trong chú giải. Không thêm hình trang trí, gradient, sparkline hoặc số liệu giả. KPI là chữ, không có icon. IP dùng monospace theo vai trò mã, số dùng tabular; nội dung thường vẫn dùng Be Vietnam Pro.

Lưới chính: 3 cột + 2 khe 16px trên desktop. Điện thoại giữ ba nhãn ngắn “Đang xem / Lượt ghé / Thiệp mở” với chữ số 26px, giúp danh sách người xem xuất hiện sớm; nhãn đầy đủ vẫn có trong cây truy cập. Biểu đồ SVG chỉ mở khi cần, đo chiều rộng thực, 230px desktop / 190px mobile; chữ trục 12px. Các lượt lịch sử dùng hai cột trên điện thoại; IP chi tiết xếp dọc. Danh sách đang xem lấy riêng từ dữ liệu đang kết nối trong 90 giây.

Đã build và kiểm tra cú pháp. Đã xem ảnh preview desktop 1440px và mobile 390px với D1 thật, cùng các dòng [MẪU] chỉ chặn response trong browser để xem trạng thái đang xem / đã rời / mất kết nối, tên dài và IPv6. Không ghi dữ liệu mẫu vào DB. Thu gọn ba số trên mobile và làm rõ dấu ngăn giờ/ngày sau lượt xem ảnh. Không thêm hoặc chạy bộ test / inspector tự động.
