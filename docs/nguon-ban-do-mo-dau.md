# Bản đồ mở đầu hành trình trong sổ

Asset: `public/maps/vietnam-region.svg`. Dữ liệu đường bao từ [Natural Earth, ne_110m_admin_0_countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson), trích Việt Nam và các nước lân cận để vẽ bản đồ khu vực. [Điều khoản sử dụng Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) xác nhận dữ liệu thuộc public domain.

Ảnh là bản đồ dẫn cảnh, không phải công cụ chỉ đường hoặc bộ ranh giới đầy đủ ở mọi cấp độ chi tiết. Điểm TP. Hồ Chí Minh đặt gần 106,7°Đ, 10,78°B để nối cảnh sang mô hình Sài Gòn. Mô hình thành phố và khuôn viên IUH ở sau vẫn là minh họa, không theo tỉ lệ địa lý.

`src/san-truong/atlas-flight.js` điều khiển zoom và mờ dần bằng Web Animations API. SVG khoảng 8KB được phục vụ cùng web; không có API key, tile server hoặc yêu cầu bản đồ bên ngoài khi khách mở thiệp. Nút bỏ qua đưa thẳng vào sân trường; chế độ giảm chuyển động bỏ qua cảnh bay.

Thứ tự này bắt đầu sau khi xem trao bằng và chọn “Mở cuốn sổ ký ức”. Cảnh trao bằng đầu không còn chạy đoạn zoom thành phố trước lễ.
