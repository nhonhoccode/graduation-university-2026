# Hướng thiết kế header thiệp — 12/11/2026

Tài liệu này lưu phương án header trước lần đồng bộ toàn web. Font, màu và quy tắc hiện hành đọc ở [DESIGN.md](../DESIGN.md).

## Phạm vi

Thiết kế lại header của tấm thiệp toàn màn hình. Người xem cần mở thiệp, đến hội trường E4, chuyển sang lưu bút hoặc trò chơi và quay về sổ. Tên chủ sổ, ngày giờ lễ đọc từ `src/content/story.js`; giữ luồng cá nhân hóa và truyện 14 trang.

## Skill thực sự dùng

- [Taste Skill](https://github.com/Leonxlnx/taste-skill): đọc bản local tại `.claude/skills/design-taste-frontend/SKILL.md`; chạy `scripts/draw.mjs` cho brief header sự kiện. Ba hướng được gợi ý: name-as-monument, type-only-statement, page-is-the-object. Chọn **type-only-statement — Type and nothing else**, seed **1576228493**. Giữ font hiện có và phối xanh mực–hồng giấy theo sở thích đã nêu của chủ dự án. Bản vẽ hướng được lưu ở `.taste-skill/direction.json`.
- [Impeccable](https://github.com/pbakaus/impeccable): đọc SKILL.md và các hướng dẫn `craft-floor`, `typeset`, `bolder`, `new-work` từ nguồn chính thức. Dùng phân cấp chữ, tương phản, vùng màu, trạng thái thao tác và bố cục thích ứng. Bộ launcher chưa được cài; ngữ cảnh được đọc trực tiếp từ DESIGN.md và mã dự án. Không tuyên bố đã chạy detector của Impeccable.
- [Skills của Emil Kowalski](https://github.com/emilkowalski/skills): đọc `emil-design-eng`, áp dụng phản hồi nhấn 160ms, chuyển động transform, hover chỉ trên thiết bị có chuột và tắt chuyển động khi người xem yêu cầu giảm chuyển động.

## Ý tưởng và quyết định

Ngày tốt nghiệp thật của Nhơn trở thành nội dung chính của đầu thiệp. Cỡ chữ và các mảng màu tạo nhận diện; người xem nhìn thấy chủ tiệc, ngày lễ và nút đến E4 trước khi đọc phần dưới.

| Trước | Sau | Lý do |
| --- | --- | --- |
| Logo cuốn sổ nhỏ, chữ phụ 9–10px | Tên Nhơn 58px trên máy tính, 38–42px trên điện thoại | Tạo một điểm nhìn rõ, dùng font serif đang có |
| Kem và đất nung, đường kẻ trang trí | Xanh mực, chữ sáng, một nút hồng giấy | Đổi tương phản rõ và đáp ứng bảng màu người dùng thích |
| Ngày lễ không hiện trong header | 25.11 và giờ lễ trên desktop; ngày đầy đủ trên mobile | Header có thông tin thực, không chỉ là thương hiệu |
| Gạch chân mảnh, ba kiểu chữ nhỏ | Các mục cùng một kiểu, mục đang xem là mảng giấy sáng | Dễ nhận biết khi cuộn và khi dùng cảm ứng |
| Số “03” đứng cạnh trò chơi | Nhãn Trò chơi | Bớt chi tiết không cần để quyết định thao tác |

Token header: nền `#172e4b`, chữ `#f7f5ef`, chữ phụ `#ccd7e4`, nút chính `#edb8ca`, mục hiện tại `#f2eee5`. Chỉ dùng Source Serif 4 và Work Sans đã tự lưu trong dự án; không tải thêm thư viện hay font. Hiệu ứng nằm ở nút E4; header không có chuyển động lặp.

Đây là thay đổi một thành phần trong trải nghiệm có sẵn: hướng typography được thu vào header, không biến header thành hero toàn màn hình. Không áp các yêu cầu số lượng ảnh, cảnh cuộn hay số hiệu ứng của một trang landing mới vào thanh điều hướng. Không đổi backend hay nội dung truyện.

## Đánh giá bản xem trước

Bản cũ thiếu một điểm nhìn; quá nhiều cỡ chữ gần nhau và nút chính dùng cùng màu với các nút form. Bản mới tạo hai khối: tên/ngày lễ và thao tác E4; điều hướng chuyển thành hàng riêng. Cần xem đồng thời màn hình rộng, tablet và điện thoại để bắt trường hợp chữ và nút chạm nhau. Không có thang điểm hay chứng nhận tự động được công bố.

Đã xem ảnh render bản build ở 1440, 768, 390 và 320px: chữ, nút E4 và các mục không chồng nhau; mobile giữ ngày lễ bên dưới tên. Lượt xem đầu còn lộ dải nền của phần trước giữa header và lưu bút: đã bỏ khoảng cuộn thừa 20px cho lưu bút để tab giấy nối trực tiếp với nền nội dung. Header vẫn cao khoảng 150–180px tùy màn hình; đây là đánh đổi của bố cục hai hàng, không phải phép đo độ mượt trên thiết bị thật. Không chạy bộ kiểm tra toàn trang của Taste hoặc detector của Impeccable cho thay đổi thành phần này.
