---
name: Nhơn — ngày tốt nghiệp
colors:
  primary: "#172e4b"
  secondary: "#34465d"
  tertiary: "#edb8ca"
  neutral: "#f6f7f8"
  surface: "#ffffff"
  muted: "#596a7d"
typography:
  h1:
    fontFamily: Be Vietnam Pro
    fontWeight: 700
    fontSize: 3rem
    lineHeight: 1.25
  h2:
    fontFamily: Be Vietnam Pro
    fontWeight: 700
    fontSize: 2rem
    lineHeight: 1.35
  body-md:
    fontFamily: Be Vietnam Pro
    fontWeight: 400
    fontSize: 1rem
    lineHeight: 1.8
rounded:
  sm: 8px
  md: 16px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
---

# Thiết kế hiện hành — 12/11/2026

## Ý tưởng và phạm vi

Một lời mời tốt nghiệp của Nhơn, nối từ thiệp đến hội trường E4 và cuốn sổ bốn năm. Giao diện có màu xanh mực, hồng nhạt, nền sáng và chữ tiếng Việt rõ ràng. Map vẫn là mô hình chibi với cây, nước, mái ngói và vật liệu tự nhiên; màu UI không phủ lên toàn bộ cảnh.

Hệ hiện hành ở `src/styles/system.css` và `experience*.css`, dùng chung cho trang chính, iframe map và trang quản lý. Các CSS cũ nằm trong cascade layer `legacy` để hệ mới thắng nhất quán cả khi Vite đổi thứ tự stylesheet lúc build. Tài liệu bản cũ, gồm Phaser 2D, đã lưu ở [bản lưu thiết kế trước lần này](docs/design-archive-before-system-2026-11-12.md); không dùng màu hay font cũ làm chuẩn UI hiện tại.

## Người xem và việc chính

Bạn bè, gia đình và thầy cô mở một thiệp chung hoặc link cá nhân. Việc chính là biết ngày giờ, nơi tổ chức và vào E4 dự lễ. Sau lễ, họ tự chọn đọc 14 trang ký ức, ghé các góc sân, chơi minigame hoặc để lại lời chúc. Không bắt người xem hoàn thành truyện để mở thiệp.

## Font chữ

- Dùng **Be Vietnam Pro** xuyên suốt HTML, nút, trường nhập, nhãn map, texture chữ trên sổ 3D và ảnh thiệp cá nhân tải về.
- Tự lưu các file đầy đủ Regular, SemiBold và Bold trong `public/fonts/`. Không chia `unicode-range`: tránh dấu ghép chuyển sang một font khác. CSS khai báo nhóm 400–500, 600 và 700–900 bằng ba file tương ứng, không tạo nét giả.
- Văn bản thường 16px, dòng 1.8; nhãn 13–14px. Tiêu đề đậm, dòng 1.25–1.4; không nén dấu bằng line-height dưới 1. Chữ phụ dùng `#596a7d`, không giảm opacity để làm chữ khó đọc.
- Canvas chờ font tải xong trước khi vẽ. Tiêu đề truyện được đo lại theo độ rộng; nội dung 14 trang giữ nguyên.
- Font gốc và giấy phép: [Google Fonts / Be Vietnam Pro](https://github.com/google/fonts/tree/main/ofl/bevietnampro), SIL Open Font License, lưu ở `public/fonts/BeVietnamPro-OFL.txt`.
- Ba file đầy đủ được nén WOFF2 và tự lưu, tổng khoảng 117 KiB thay vì khoảng 400 KiB TTF; không cắt glyph tiếng Việt. Chỉ tải font từ cùng máy chủ của dự án.

## Màu, vật liệu và khoảng cách

Nền trang `#f6f7f8`, mặt giấy trắng; chữ chính xanh mực `#172e4b`; chữ nội dung `#34465d`. Hồng `#edb8ca` dành cho nút đến E4 và điểm nhấn; màu mực hồng `#743c53` cho thông điệp cá nhân. Giữ màu xanh lá cho trạng thái thành công. Form dùng đường viền `#c9d2de`, focus rõ và xuất hiện ngay. Bóng chỉ dành cho panel nổi, dialog và điều khiển trên cảnh 3D; không dùng bóng khối cứng trên mặt giấy.

Khung desktop 1080px, lề bằng nhau. Mobile 18px; form nhập tối thiểu 16px để tránh tự zoom trên iPhone. Ô điều khiển chính cao ít nhất 44px. Không dùng nhãn trang trí chữ hoa nhỏ phía trên tiêu đề.

## Các màn hình

### Thiệp và điều hướng

Phần tên chủ thiệp và ngày lễ cuộn cùng nội dung. Chỉ thanh điều hướng 56px desktop / 52px mobile bám trên cùng, gồm **Thiệp mời → Trò chơi → Lưu bút** theo đúng thứ tự nội dung và nút vào E4. Mobile rút tên nút thành “Vào E4”, giữ tên đầy đủ cho trình đọc màn hình. Menu nền trắng, mục hiện tại có gạch dưới; phần tên phía trên vẫn xanh mực. CSS mới ở `src/styles/invitation-nav.css`; không có tween đổi chiều cao theo từng khung cuộn. Chiều cao thanh menu được đo làm scroll margin. Đã bỏ nút “Về cuốn sổ”. Trước khi dự lễ, Esc không đóng thiệp để lộ cuốn sổ.

Màn thiệp có hai cột trên desktop: lời mời, ngày giờ và CTA bên trái; ảnh thiệp thật bên phải. Mobile xếp nội dung chính trước ảnh. Ảnh thiệp `public/thiep.jpg` là một vật kỷ niệm riêng, không phải bộ chữ UI. Giữ tải thiệp cá nhân, cách xưng hô, nội dung lời nhắn và RSVP. Ngày giờ lấy từ `src/content/story.js`.

Link cá nhân mở thêm popup chào đúng tên đã lưu trong thiệp. Cách gọi nằm trước tên để tên thật vẫn được hiển thị đầy đủ, kể cả người nhà và thầy cô. Popup có ngày giờ, hội trường và nút “Mở thiệp mời”; không tự chuyển cảnh hoặc tự đóng. Chỉ hiện một lần cho từng thiệp trong một tab, bỏ qua lúc quay từ map về sổ; link chung không đoán tên người xem. Dùng dialog gốc của trình duyệt để giữ focus và hỗ trợ Esc, chuyển động xuất hiện 200ms được tắt với reduced motion.

### Lưu bút

Lời dẫn và ảnh trường đi cùng form thẳng, không nghiêng hoặc parallax. Lưu D1 và hàng đợi Telegram giữ nguyên.

**Lưu bút là riêng tư.** Chủ dự án chốt: khách gửi được, nhưng không ai đọc được lời chúc của ai — chỉ chủ đọc ở `/quan-ly-thiep`. Vì vậy không còn khối “Những lời chúc ở lại”, không còn ô tick công khai, và `functions/api/feedback.js` **ép `is_public = 0`** chứ không tin vào dữ liệu gửi lên: chặn ở trình duyệt thôi thì một yêu cầu tự chế vẫn đẩy được lời chúc lên khối công khai. `tests/api.test.mjs` canh điều này. Ba đường dẫn cũ (`#lich-su-luu-but` và link xem thử) rơi về trang viết, không mở ra tấm trống.

Ô mồi nhử chống spam tên **`ghi-chu-them`**, không phải `website`. Tên cũ đúng loại mà Chrome và trình quản lý mật khẩu tự điền, nên khách thật bị tính là bot: máy chủ trả `{ok:true}` rồi bỏ lời chúc đi, mà giao diện vẫn báo “đã lưu”. Giờ thiếu `id` trong kết quả là báo lỗi thật, giữ nguyên nội dung để khách gửi lại.

Nội dung lời dẫn thiệp và đoạn mời nằm cùng nhau tại `ending.invite` trong `src/content/story.js`.

### Sau lễ

Trang **tự chuyển** sang trạng thái “đã tốt nghiệp” từ 0h ngày hôm sau lễ, qua `daTotNghiep()` ở cuối `src/content/story.js`. Không gõ cứng một cờ `true/false`: gõ cứng thì phải nhớ vào sửa đúng hôm đó, mà hôm đó chủ dự án đang ở hội trường.

Mốc tính theo **giờ Việt Nam (UTC+7)** rồi quy ra một thời điểm tuyệt đối, không đọc đồng hồ máy khách. So theo giờ máy thì hai người mở cùng lúc ở hai múi giờ lại thấy hai trang khác nhau, và chính chủ dự án cũng không biết khách đang thấy cái nào.

Khi đã tốt nghiệp:

- Chữ trên **trang** đổi sang thì quá khứ (`ending.invite.*Sau`), dòng ngày thành “Đã diễn ra · …”, nút vào hội trường thành “Xem lại lễ tốt nghiệp”.
- Chữ trên **tấm thiệp tải về giữ nguyên**. Thiệp là vật kỷ niệm; đổi chữ làm bản người tải hôm trước khác bản tải hôm sau.
- Ô trả lời “sẽ tới / bận” biến mất — sau lễ câu đó hết nghĩa — thay bằng mục **liên hệ** (`src/ui/lien-he.js`): Zalo, email, portfolio đặt **trước** form để ai chỉ cần số thì thấy ngay, rồi tới form chọn lý do (mục đầu chọn sẵn) và lời nhắn.
- Mục liên hệ **bật thành popup ngay khi vào**, một lần mỗi phiên (`sessionStorage`). Bật lại mỗi lần chuyển trang thì thành thứ phải đóng chứ không phải thứ để đọc — mà sổ này khách lật qua lại nhiều lần. Ai đóng rồi vẫn tìm lại được: mục liên hệ nằm nguyên trong thiệp.
- Khách có link riêng thấy **lời chào trước**, đóng xong mới tới chỗ liên hệ. `showRecipientWelcome()` trả về Promise để xếp hàng, không đoán bằng `setTimeout` — đoán sai thì hai hộp thoại chồng nhau, khách bấm hụt.
- Mục này dựng **hai lần** trên cùng một trang (popup và trong thiệp), nên mỗi bản tự đánh số cho id. Trùng id thì `<label for>` trỏ nhầm: bấm nhãn ở popup lại nhảy focus xuống ô trong thiệp, mà trình duyệt không báo gì.
- Mỗi kênh liên hệ chỉ còn **nhãn và giá trị**. Dòng chú thích cũ ("Nhắn cho nhanh", "Thư dài cũng được") là chữ cho vui, không giúp ai quyết định gì, mà làm mỗi hàng cao gấp rưỡi.
- Mục liên hệ **gửi qua `/api/feedback` sẵn có**, không dựng bảng mới. Đường đó đã có trần 5 lần/giờ theo IP, khoá IP khi bị dội, chốt chặn tên miền lạ, mồi nhử và báo Telegram; viết lại là chép toàn bộ mấy chốt đó, dễ sót. Phân biệt bằng tiền tố `[Liên hệ · <lý do>]` ở đầu lời nhắn.

### Trò chơi

Bắt sao, Rắn săn mồi và Lật cặp dùng cùng mặt giấy, console xanh mực, nút hồng và hệ chữ. Thanh chọn trò thể hiện rõ mục được chọn. Tự dừng khi đóng/ẩn; dữ liệu kỷ lục cũ vẫn được giữ. Lật thẻ khép trước khi xáo bài mới.

### Truyện, map và hội trường

Giữ đầy đủ 14 trang và minigame liên quan. Panel đọc dùng chữ 16px, ảnh minh họa có khung ổn định; bản đồ nghỉ trong lúc mở dialog. Nhân vật phụ có công việc tại cổng, sân, thang máy và sân khấu; đứng lâu thì gật đầu hoặc vẫy tay, mỗi người một nhịp riêng. Nhà phố, cây, xe cộ, đèn đường và cột điện quanh trường dùng mẫu 3D CC0 (xem [nguồn mô hình](docs/nguon-mo-hinh-map.md)), nhuộm theo bảng màu của dự án; cây và cột đều tránh lòng đường và mặt nước. Đồ án 3D là mô phỏng, không phải vị trí đo đạc thật.

Phần khám phá dùng hình ảnh **nhặt kỷ vật rồi kẹp lại vào sổ**: mỗi tờ giấy có số trang lớn và vòng đánh dấu trên sân, bảng hành trình cho thấy bốn năm cùng ảnh nhỏ của trang sắp tìm. Khi nhặt, lời mở hiện bên cạnh ảnh được che nhẹ nếu câu chuyện có trò đoán; qua minigame sẽ lộ ảnh thật và lời kết. Nút chơi gọi đúng tên trò, trò vẫn cho bỏ qua. Kẹp xong, người xem thấy trang đã sưu tầm và có nút dẫn tới trang kế. Bảng hành trình có một lưới tem đánh số những trang đã kẹp; chạm vào tem là mở lại trang đó mà không đụng tiến độ đang lưu. Hết một năm, máy quay lượn một vòng và ánh sáng chuyển sang tông của năm mới (sáng sớm, trưa, xế chiều, hoàng hôn) rồi mới hiện thẻ chuyển chương. Trên điện thoại, bảng hành trình thu gọn khi đã đứng cạnh tờ giấy để nhường chỗ cho cảnh. Giữ nguyên nội dung và thứ tự của 14 trang.

Đi bộ dùng WASD, phím mũi tên, D-pad hoặc chạm lối đi để tìm đường. Vận tốc tăng/giảm nhẹ, hướng quay đi theo góc ngắn nhất, tốc độ clip theo tốc độ dịch chuyển. Các điểm nối đường được tiêu thụ trong cùng một khung hình, không chèn nhịp đứng lại. Hai lối dốc của vườn khớp với hàm độ cao; mép vườn còn lại có va chạm để đi qua lối dốc. Camera bám nhanh hơn khi đi bộ, góc mặc định bớt nhìn thẳng xuống mũ. Nhóm sinh viên phụ tiến theo dt, không nhảy vị trí theo đồng hồ khi đóng/mở dialog. Trên điện thoại, phần chọn địa điểm được giấu trong lúc đi dạo và trở lại khi thoát để nhường chỗ cho cảnh.

Luồng chính: **thiệp → hội trường E4 và trao bằng → popup chúc mừng → mở cuốn sổ ký ức → bìa sổ mở và máy quay tiến vào trang → bản đồ Việt Nam zoom tới Sài Gòn → thành phố 3D → khuôn viên IUH và 14 trang**. Lượt vào E4 đầu đi thẳng vào hội trường; cảnh zoom địa lý chỉ diễn ra sau cuốn sổ. Popup vẫn cho xem lại thiệp hoặc ở lại hội trường, còn nút chính là “Mở cuốn sổ ký ức”.

Màn chúc mừng trình bày như một kỷ vật: trên máy tính, tấm bằng nằm trong một vùng giấy riêng bên trái; lời cảm ơn, ảnh bìa sổ thật và nút mở sổ ở bên phải. Tên Nhơn và câu “tốt nghiệp rồi!” là tiêu đề chính, có ngày lễ phía trên. Link “Lưu ảnh” tải đúng ảnh bằng đang hiển thị. “Xem lại thiệp mời” là thao tác phụ; nút đóng và phím Escape cho ở lại hội trường. Điện thoại xếp dọc, co ảnh bằng theo chiều cao màn hình và cho cuộn khi cần. Máy quay lùi ra sau lúc trao bằng; các nút trên nền tạm ẩn khi dialog mở để không lặp thao tác. Không blur nền, không hiệu ứng lặp; reduced motion bỏ chuyển động camera và hiệu ứng xuất hiện của dialog.

Lễ E4 có người trao, người nhận, khán giả vỗ tay, bằng thật dưới dạng mô hình có texture tên và logo. Người được xướng danh luôn là chủ cuốn sổ, không có ô cho khách tự nhập tên. Nhặt đủ 14 trang thì hiện **thư cuối sổ**: một lá thư ngỏ có lời chào, thân thư, chữ ký, và dưới chữ ký là những cách liên hệ (portfolio, Zalo, email). Cùng một lá thư dùng cho cả bản bản đồ lẫn bản sổ 3D, chỉ khác chữ trên nút. Sau khi dự lễ xong, cuốn sổ luôn có lối quay lại sân trường ở màn đầu, thanh dưới và trang cuối. Tiến độ dự lễ và 14 trang lưu riêng trong tab. Cảnh bay có nút bỏ qua; reduced motion đưa thẳng đến đích sau khi mở sổ. Bản đồ Việt Nam là ảnh SVG cục bộ dùng đường bao Natural Earth, không tải dịch vụ bản đồ. Nguồn và phạm vi ở [ghi chú bản đồ](docs/nguon-ban-do-mo-dau.md).

Lời chúc bằng bản thu của Nhơn bắt đầu khi nhân vật còn ở lối đi giữa hàng ghế. Nhân vật đi theo thảm, bước lên bốn bậc khớp độ cao sân khấu, tiến tới người trao và nhận bằng. Các góc máy theo từng chặng để thấy rõ việc bước lên bục. Mốc hoạt cảnh lấy từ lúc bắt đầu âm thanh; bằng vào tay ở giây 15,9, khớp đoạn trước câu mời vỗ tay cuối file. Khán giả vỗ tay trước ngực, tiếng vỗ tay thật phát cùng bốn vòi pháo giấy, ruy băng dài, hai vòi tia vàng và ba chùm pháo sáng bung nối tiếp trên cao. Mưa giấy phủ rộng sân khấu; hiệu ứng đặt phía sau nhân vật để vẫn thấy rõ mặt và bằng. Đợi hết bản thu gần 20 giây rồi mở popup; có nút “Bỏ qua phần lễ” và “Xem lại lễ nhận bằng” trong popup. Một nút bật/tắt âm thanh được chuyển từ sân khấu vào popup, không nhân đôi nút. Mở sổ hoặc rời lễ thì dừng âm thanh. Reduced motion vẫn đi đủ trình tự nhận bằng, với góc máy đứng yên và các chùm sáng, pháo giấy giữ tĩnh ở kích thước đầy đủ. Nội dung giọng đọc, cách đặt file và nguồn CC0 ở [âm thanh lễ tốt nghiệp](docs/am-thanh-le-tot-nghiep.md).

### Quản lý

Trang quản lý dùng cùng font và màu, form một cột trên điện thoại. Tạo/sửa thiệp, phản hồi, lịch sử lời nhắn, trạng thái Telegram và ẩn/hiện lời chúc công khai tiếp tục dùng API có xác thực. Không đưa token hoặc mã quản lý vào mã frontend.

Header là “Sổ hẹn ngày tốt nghiệp”, link về “Xem thiệp mời”, bỏ hai ghi chú dưới tiêu đề và ô đăng nhập. Quản lý chia 3 tab Tổng quan / Thiệp mời / Lưu bút. Tổng quan mở bằng ba con số rõ nghĩa: đang xem hiện tại, lượt ghé trong khoảng lọc, link thiệp đã mở. Tiếp theo là khách đang xem và lịch sử ghé thăm, mỗi lượt có tên, giờ vào/rời, vị trí xem, IP và nút “Xem chi tiết”. Biểu đồ, bốn số liệu bổ sung và bảng IP nằm trong “Biểu đồ và thống kê IP”, mặc định thu gọn. Nguồn Taste Achromatic ledger seed 219118056 tiếp tục định hướng chữ, màu và độ tĩnh; theo yêu cầu dễ đọc, ba số chính có khung giấy và ưu tiên danh sách người xem. Ghi chú bố cục ở [dashboard IP](docs/dashboard-ip-design.md).

Trên điện thoại ba số chính dùng nhãn ngắn một hàng để danh sách khách xuất hiện sớm; nhãn đầy đủ vẫn dành cho trình đọc màn hình. Các lượt xem xếp hai cột thông tin trong mỗi hàng; phần IP chi tiết xếp dọc. Bảng IP cuộn trong khung riêng, biểu đồ giữ chữ 12px. Khách đang xem được truy vấn riêng theo 90 giây gần nhất, kể cả lượt đã mở trước khoảng lọc. Khi đang mở lịch sử chi tiết, danh sách giữ nguyên vị trí và phần đang xem vẫn làm mới 30 giây. IP chỉ hiện sau xác thực, tên theo link thiệp, link chung là khách vãng lai. Nếu thiếu tín hiệu rời, hiện “Không còn kết nối”. Ghi chú ở [thống kê lượt xem](docs/thong-ke-luot-xem.md).

## Chuyển động và hiệu năng

CSS phản hồi nhấn khoảng 160ms, chỉ animate transform/opacity cho tương tác thường. Không thêm animation lặp vào form. Tiến trình bay dùng scaleX thay cho đổi width mỗi khung hình. Giữ static batching và tải hội trường khi cần. Trước khi vào sân trường, khách chọn mức đồ hoạ một lần mỗi phiên: 480p, 720p, 1080p hoặc Tự động; tỉ lệ điểm ảnh tính từ chiều cao khung hình thật nên mức đã chọn đúng với mọi màn hình, và mức quyết định cả bóng đổ lẫn số khán giả trong hội trường. Chế độ Tự động chỉ hạ xuống, không bao giờ tự nâng lên. Mẫu nhà chi tiết chỉ dựng trong vành đai quanh trường và hành lang vào cổng; ra xa giữ khối hộp, nhờ đó cảnh ngoài trời giữ khoảng 360 nghìn tam giác. Hộp thoại mở và đóng cùng một nhịp bằng `@starting-style` với `allow-discrete`, không dùng thư viện. Reduced motion tắt chuyển động trang trí — máy quay, xe cộ, cây đung đưa, cử chỉ nhàn rỗi — và giữ toàn bộ thao tác.

Không tuyên bố 60fps hoặc độ mượt trên máy thật dựa trên máy preview. Thay đổi chuyển động này cần cảm nhận lại trên thiết bị anh dùng.

### Lớp Noel

Sân trường **cố định là cảnh Noel** — không còn nút bật/tắt, không còn lựa chọn theo ngày. Chủ dự án chốt vậy, nên mọi đường tắt đã gỡ khỏi mã: không `setNoel` lộ ra ngoài, không khoá sessionStorage.

Lớp này là một `THREE.Group` riêng (`src/san-truong/noel.js`) dựng **sau** `optimizeStaticScene`, nên bật/tắt chỉ là đổi `visible` — không dựng lại cảnh, và lúc tắt thì không tốn lượt vẽ nào. Ba phần:

- **Tuyết rơi** — `THREE.Points` chứ không phải tấm phẳng: điểm luôn quay mặt về máy quay, tấm phẳng nhìn nghiêng ra hình chữ nhật trắng, đọc thành mẩu giấy. Hộp tuyết neo vào *điểm máy quay đang nhìn*, và nở theo khoảng cách máy quay (hệ số 1→7) cùng lúc với cỡ hạt, nên mật độ nhìn trên màn hình gần như không đổi từ tầm đi bộ tới tầm bay trên thành phố.
- **Trang trí sân trường** — 104 vật từ Kenney Holiday Kit, dựng bằng `InstancedMesh`.
- **Nhà phố và khối nhà trong trường** — 128 món: dây đèn vắt ngang mặt tiền, vòng nguyệt quế bên cửa, mảng tuyết trên nóc, cây thông cạnh cổng. Hai nguồn toạ độ khác nhau: 12 khối NHÀ A…G dựng bằng hình khối nên có sẵn `{x,z,w,d,h}`; còn nhà phố là mẫu Kenney, **chiều cao mái chỉ biết sau khi tải xong** (`baked.size.y` nhân tỉ lệ), nên city.js hứa ra ngoài qua `nhaSanSang`. Mái dốc không đội tuyết phẳng — chỉ tháp và nhà mái bằng mới có.
  Mỗi dây đèn 760 tam giác, nên nhà phố chỉ trang trí trong vành đai quanh trường và cổng, lại còn bỏ cách hai căn; trang trí hết thành phố là cộng thêm vài trăm nghìn tam giác.

**Độ dài đoạn dây đèn** là một đánh đổi không có con số đúng duy nhất. Mẫu `lights-colored` co **đều**, nên kéo dài 6,2 đơn vị là cao 1,96: dây võng sâu hoắm và bóng đèn phình to bằng chậu hoa. Nối nhiều đoạn ngắn thì bóng tròn đúng cỡ, nhưng mỗi đoạn vẫn tốn trọn 760 tam giác — chia đều 1,8 cho tất cả làm cảnh phình từ 462k lên 530k tam giác và mất 26% fps. Nên chọn theo **khoảng cách nhìn**: mặt đứng sân khấu 1,5 · khung màn hình 2,4 · khối nhà trong trường 2,8 · cổng trường 5,2 · nhà phố một đoạn trọn mặt tiền. Dây rủ từ chỗ **mắc** xuống dưới, nên `dayDen()` nhận cao độ điểm mắc rồi tự trừ chiều cao võng — đặt nhầm cao độ đáy là dây nằm ngang tầm chậu hoa và xuyên qua chúng.
- **Xe tuần lộc** — 15 chiếc ô tô ngoài đường đổi thành tuần lộc kéo xe trượt. Cả hai bộ cùng nằm trong một holder, đổi bằng `visible` nên bật/tắt tức thì. Xe tuần lộc phải dựng **sau** `dressVehicles()` vì hàm đó gọi `car.g.clear()`.
- **Nền tuyết** — `city.setWinter()` và `garden.setWinter()` đổi màu vật liệu mặt đất, cỏ, đường và mặt nước; không thêm một tam giác nào, và giữ bản màu gốc để tắt là về đúng cũ. Tông tuyết cố ý **xám-lam chứ không trắng tinh**: nền trắng thì bông tuyết trắng rơi trước mặt biến mất.

Bật Noel thì `paintSeason` vẫn ghi sổ tông của năm nhưng không vẽ ra cảnh — cắt cảnh sang năm mới vẫn chạy, ánh sáng giữ nguyên tông mùa đông, tắt Noel là trả về đúng tông năm đang đọc.

**Hội trường E4** có bộ trang trí riêng (`createHallNoel`): hai cây thông hai bên sân khấu, tám vòng nguyệt quế trên các ô tường, dây đèn vắt trên khung màn hình và chạy dọc mép sân khấu, hai chú lính bạch dương gác bậc lên sân khấu, quà dưới gốc thông, gậy kẹo viền lối đi giữa — 35 vật. Hội trường là một `THREE.Scene` riêng nên **không có tuyết rơi trong nhà**, và tông ấm của hội trường giữ nguyên: cây thông đỏ-vàng trên nền kem ấm mới ra không khí lễ. Hội trường dựng chậm (`ensureHall`), nên trạng thái Noel được áp lại ngay sau khi dựng.

**Trang phục**: mọi nhân vật đội mũ Noel — khán giả, người trao bằng, bác bảo vệ, người đi dạo. Riêng **nhân vật chính giữ mũ cử nhân và nhận khăn quàng đỏ**: đây là lễ tốt nghiệp của mình, chồng mũ Noel lên mũ cử nhân là hỏng cả hai. Mũ và khăn dựng bằng hình khối (`muNoel`, `khanNoel`), dùng chung hai material cho mọi nhân vật. Số đo lấy từ xương mẫu Kenney thật: nhân vật chibi có **xương đầu ở 48% chiều cao**, nên khăn phải đặt ở 43% — ngang vai, ngay dưới đầu; đặt cao hơn là khăn nằm lọt trong đầu, không ai thấy.

### Nhạc nền

Bản thu **"Jingle Bells" 120 nhịp/phút** (piano, chuông gõ, celesta) của Kevin MacLeod, giấy phép **CC BY 3.0** — bắt buộc ghi công, chỗ ghi nằm cùng khối với nguồn mô hình 3D. Chi tiết nguồn, cách chuyển mã và cách đổi bài: [nhạc nền](docs/nhac-nen.md).

- **Chọn nhạc vui, nhanh, thay cho hộp nhạc ru.** Bản cũ là "Silent Night" chậm và thưa — hợp cảnh tuyết nhưng không hợp một cuốn sổ mừng tốt nghiệp. Chuông gõ và celesta giữ được chất hộp nhạc của cảnh, còn 120 nhịp/phút thì đủ nảy.
- **Trả giá 1,0 MB cho việc đó**, sau khi từng chốt "0 byte". Ba cách giữ cho nó không đắt: `preload='none'` nên chưa chạm thì chưa tải byte nào và cảnh 3D được ưu tiên băng thông; tắt nhạc là không tải nữa; tải lỗi thì tự lùi về hộp nhạc tổng hợp.
- **Âm lượng 0,3 là tính ra, không chỉnh mò.** Bản thu đo được trung bình −14,2 dBFS; nhân 0,3 còn khoảng −25 dBFS. Đo lại bằng `node tools/soi-nhac.mjs`.
- **Cắt 1,84 giây lặng ở cuối tệp tải về.** Không cắt thì mỗi vòng lặp hụt gần hai giây, nghe như trang bị đơ. Nghỉ 5 giây giữa hai lượt là cố ý, để nhạc không dai dẳng.
- Đường lùi `src/san-truong/hop-nhac.js` vẫn là hộp nhạc Web Audio 0 byte, chơi cùng giai điệu: bốn bội âm **lệch hoà âm** (1 · 2,0 · 3,01 · 4,97) — tỉ lệ không nguyên chính là thứ làm nó ra tiếng thanh kim loại chứ không phải tiếng sáo — cộng lục lạc dựng từ nhiễu lọc dải quanh 3,4 kHz. Giai điệu của nó được `tests/nhac.test.mjs` canh từng nốt, vì viết theo trí nhớ thì lần đầu đã thừa một nốt.

Nút tắt nằm cùng cụm phóng to/thu nhỏ vì **cụm đó luôn hiện**; nhạc không tắt được ở mọi màn hình là tra tấn. Trình duyệt chặn phát trước khi khách tương tác nên nhạc chỉ mở sau cú chạm đầu tiên. Vào hội trường thì tự hạ xuống 12% để nhường giọng đọc và tiếng vỗ tay.

Mức 480p **chỉ thưa tuyết** (còn 40%, qua `drawRange`), giữ nguyên trang trí: cảnh ngoài trời nghẽn ở khâu tô điểm ảnh chứ không phải số tam giác, nên hàng nghìn điểm trong suốt mới là chỗ đáng cắt. Reduced motion vẫn có tuyết nhưng đứng im. Đo trên SwiftShader (phần mềm, trường hợp xấu nhất): bật Noel tốn khoảng **13% fps ngoài sân** (7,5 → 6,5) và **18% trong hội trường** (48,3 → 39,8). Tỉ lệ trong hội trường cao hơn vì nền ở đó vốn nhẹ, còn con số tuyệt đối thì vẫn rất thoáng.

## Điện thoại — ba luật đo được

Khách chính mở link trong trình duyệt nhúng của Zalo và Messenger, tức gần như toàn bộ là điện
thoại dọc. Ba luật dưới đây **đo bằng máy**, không bằng mắt: `npm run qa:mobile` chạy Chromium thật
ở 360×640 · 390×844 · 414×896 có bật chế độ cảm ứng, và đi vào tới chế độ đi dạo.

**1. Vùng bấm tối thiểu 44px.** Ngưỡng bắt buộc của WCAG 2.5.8 là 24px, 44px là cỡ đầu ngón tay
thật. Trước đây bản mobile *thu* `.controls` và `.move-pad` từ 44 về 42 để nhường chỗ — ngược hẳn
thực tế dùng, vì màn càng nhỏ thì càng chắc chắn là cảm ứng. Hết chỗ thì thu nhãn bên cạnh hoặc
giảm lề, **đừng thu nút**. Link nằm giữa một câu được WCAG miễn ngưỡng này ("inline target"), nên
mấy link ghi nguồn giấy phép giữ nguyên cỡ chữ.

**2. Sàn cỡ chữ 12px**, vì tiếng Việt có dấu: dưới mức đó dấu mất trên màn hình bẩn hoặc mắt kém.
Đúng ba chỗ được miễn, khai trong `tools/qa-mobile.mjs`: `.tam-brand-date` (chỉ ở ≤360px, để thanh
đầu trang không tràn), `.snake-game-stat` và `.quality-eyebrow` — cả ba là nhãn in hoa đứng cạnh
một con số hoặc một tiêu đề đã mang hết nghĩa. Khai danh sách miễn thay vì hạ ngưỡng xuống 11px,
để một nhãn 11px mới lọt vào sau này vẫn bị bắt.

**3. Khối nổi không được đè nhau.** Mọi khối trên sân trường đều `position:absolute` neo theo góc,
nên **không có layout nào đẩy chúng ra** khi một khối phình to — nới cỡ chữ một nhãn là nó lặng lẽ
trùm lên nút bên cạnh, không lỗi, không dấu hiệu. `qa:mobile` đo đè nhau bằng toạ độ thật.

Hai chỗ đã từng đè và cách chặn lại:

- `.scene-label` và `.controls` cùng `bottom:180px`. Nhãn rộng theo nội dung nên ở 360px nó trùm
  hẳn một nút. Chặn bề rộng `calc(100% - 225px)` và cắt bằng dấu ba chấm — **không** cho nó cao
  thêm, vì phía trên 8px là `.replay-flight`.
- Cụm nút lề phải xếp dọc, khe giữa hai nút chỉ **1px**: `.walk-toggle` 108 → `.story-launch` 153
  → `.graduation-action` 198. **Dời một nút là phải dời cả ba.** Mốc 108 chừa chỗ cho
  `.hall-status` bên trái, nhãn đó đã chốt 2 dòng nên chiều cao không còn thay đổi theo độ dài câu.

Một cái bẫy riêng: `.hall-status` có cỡ chữ ở **cả hai** `src/san-truong/style.css` và
`src/styles/experience-map.css`. File thứ hai nạp sau nên con số ở đó mới là con số thật — sửa bên
kia mà quên đây thì không thấy gì đổi.

## Nguồn và cách áp dụng

- [Taste Skill](https://github.com/Leonxlnx/taste-skill): bố cục theo nội dung thật, phân cấp chữ rõ, xem ảnh render desktop/mobile.
- [Impeccable](https://github.com/pbakaus/impeccable): hierarchy, typography, trạng thái tương tác, sự thống nhất giữa các màn. Đọc trực tiếp hướng dẫn; launcher/detector không được cài.
- [Hallmark](https://github.com/nutlope/hallmark): token chung, giới hạn khung, khả năng dùng cảm ứng, focus, bố cục không tràn và reduced motion. Không công bố điểm 57 tiêu chí hay đã chạy sloplint.
- [Emil Kowalski Skills](https://github.com/emilkowalski/skills): phản hồi thao tác ngắn, chuyển động ngắt được và dừng khi không hiển thị.
- [GSAP Skills](https://github.com/greensock/gsap-skills): tránh animation gây layout và tween chồng nhau, gộp đọc/ghi. Áp dụng nguyên tắc với CSS/Three.js hiện có, không thêm GSAP runtime.
- [Google DESIGN.md](https://github.com/google-labs-code/design.md): cấu trúc token và lý do thiết kế trong tài liệu này.

Các repo Awesome DESIGN.md, Open Design, Design OS Studio, React Bits, Scroll World và Canvas UI là nguồn công cụ/tham khảo. Chúng không đồng nghĩa với cùng một bộ skill; không khẳng định đã cài hoặc chạy các ứng dụng đó. Trải nghiệm đang dùng Three.js và DOM thật để các nút, form và lựa chọn văn bản hoạt động bình thường.
