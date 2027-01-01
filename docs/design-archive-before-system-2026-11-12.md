# DESIGN.md: Ép Trong Sổ

Tài liệu này ghi lại thiết kế bản Phaser 2D ban đầu. Trang hiện chạy từ `index.html` và `src/so3d/main.js`: cuốn sổ 3D có **14 trang**. Các mục Phaser, bản đồ 2D và bộ đếm 12 trang bên dưới là tư liệu của bản cũ.

## Trải nghiệm bản 3D hiện tại

- Bản phác thảo `/map-mock.html` mở rộng khu vườn mây thành khuôn viên IUH giữa một mô hình thành phố: các khối nhà dựa trên quan hệ trong sơ đồ tham khảo, có Nhà E và hội trường E4, kiến trúc mái dốc và vườn trên cao. Máy quay bay từ thành phố xuống trường; người xem có thể bỏ qua, xem lại, chọn góc nhìn, xoay và zoom. Đây là mô hình ý tưởng, vị trí và thành phố chưa theo tỉ lệ địa lý.
- Cổng bản mock ghi đầy đủ tên trường và dùng logo nhận diện IUH mới trên nền trắng; nguồn ảnh được ghi trong `docs/nguon-logo-iuh.md`. Cảnh dùng tường trắng ngà, mái ngói ấm, cây xanh đậm, hoa hồng và nước xanh ngọc; ánh sáng tạo độ tương phản rõ. Nhà phố có cửa và mái hiên, lối vào có hàng cau lấy cảm hứng từ ảnh trường. Giao diện chọn góc nhìn dùng nền phẳng và chữ dễ đọc để nhường chỗ cho cảnh.
- Các chi tiết bổ sung cho bản mô hình gồm lối băng qua đường và bậc vào cổng, góc để xe đạp, ghế chờ trong sân, bàn ngồi dưới dù ở vườn ven kênh. Đây là những chi tiết minh họa, không khẳng định đúng vị trí ngoài thực tế.
- Hàng cây vỉa hè, bụi hoa và hoa nước nối khu phố với công viên. Chim bồ câu đi lại, lá cau lay, thuyền trôi và gợn nước chuyển động nhẹ; các chuyển động dừng khi thiết bị bật chế độ giảm chuyển động. Nguồn và giấy phép các mô hình được ghi tại `docs/nguon-mo-hinh-map.md`.
- Chế độ đi dạo của bản map có một nhân vật do người xem điều khiển, cùng các nhân vật phụ di chuyển theo lộ trình. Khuôn viên và vườn cho phép đi bộ; tòa nhà, hồ và ranh giới trường bị chặn. Người xem nhập tên để được xướng danh trên màn hình, tự đi tới sân khấu và nhận cúp; giọng đọc tiếng Việt được dùng nếu trình duyệt có sẵn. Chế độ giảm chuyển động đưa nhân vật đến sân khấu tức thì.
- Cổng IUH có trụ, hàng rào, bồn hoa và chốt bảo vệ. Những người trong khuôn viên có hoạt động gắn với địa điểm: bảo vệ hướng dẫn xe ở cổng, từng đôi sinh viên đi cùng nhau, sinh viên chờ trước thang máy nhà V, và người trao bằng đợi trên sân khấu. Khi người xem lên nhận giải, bằng chuyển sang nhân vật của họ; các chuyển động tự động dừng ở chế độ giảm chuyển động.
- Hội trường E4 là một cảnh nội thất 3D riêng, lấy cảm hứng từ ảnh lễ tốt nghiệp IUH: màn hình lớn, rèm, bục nói, hoa và hàng ghế. Người chơi đi tới cửa Nhà E rồi vào hội trường, được xướng danh và lên nhận bằng; khán giả vỗ tay khi buổi lễ bắt đầu. Cảnh là bản mô phỏng, không phải bản vẽ đo đạc của E4.
- Trong lễ, máy quay bắt đầu từ hàng ghế rồi tiến gần sân khấu. Người trao bằng bước lại, chuyển một bìa bằng có mặt giấy, logo, tên và ngành học sang nhân vật chính. Nhân vật giữ bằng trước ngực; sau nhịp chụp hình mới mở tấm chúc mừng có ảnh kỷ vật và ba lựa chọn tiếp theo. Chế độ giảm chuyển động đưa thẳng đến tư thế đã nhận bằng.
- Thiệp riêng được tạo và quản lý tại `/quan-ly-thiep.html`; danh sách và phản hồi lưu trong D1 theo từng link. Cách chạy bản xem thử và cấu hình Cloudflare nằm tại `docs/quan-ly-thiep.md`.
- Nhân vật trong map dùng cùng bộ chibi Mini Characters, có hoạt ảnh đứng, đi và tương tác; nhân vật chính đội thêm mũ tốt nghiệp. Nguồn mô hình và giấy phép được ghi tại `docs/nguon-mo-hinh-map.md`.
- Khi vào link, thiệp riêng mở ngay, có lời mời theo người nhận và nút “Đến hội trường E4”. Người xem vào lễ trước; cảnh trao bằng kết thúc bằng hộp chúc mừng. Sau đó họ tự chọn khám phá 14 trang ký ức, xem lại thiệp hoặc ở lại hội trường. Việc xem thiệp và dự lễ không đánh dấu trang truyện là đã đọc.
- Phần khám phá 14 trang là lựa chọn riêng sau lễ, vẫn dùng đủ dữ liệu truyện và minigame ở `src/content/story.js` và `src/so3d/games.js`. Các trang nhặt được đồng bộ lại cuốn sổ trong cùng tab. Đọc xong chỉ mở lại thiệp; không tự chạy lại lễ. Cách xưng hô và thông tin khách được giữ khi chuyển cảnh.
- Trong sân, thao tác chính là chạm lối đi để nhân vật tự tìm đường; kéo chỉ xoay máy quay. WASD, phím mũi tên và nút cảm ứng vẫn dùng được. Chạm tờ giấy để đến gần; nút nhặt / phím E chỉ xuất hiện khi trong tầm. Bảng nhiệm vụ nhỏ hiển thị trang kế tiếp, khoảng cách và số trang đã kẹp, phần hướng dẫn nằm trong mục mở rộng.
- Bản đồ nhỏ cho thấy nhân vật, tờ giấy, khối nhà và năm góc ghé tự chọn. Bác bảo vệ, nhóm bạn, sảnh thang máy, thư viện và ghế vườn có lời nhắn ngắn ngay trong cảnh; dấu đã ghé lưu trong tab, độc lập với thứ tự truyện. Đường đi dùng nét đứt trên mặt sân, chọn nơi khác hoặc điều khiển tay sẽ đổi lộ trình.
- Nội dung đầu năm được ghép vào trang đọc đầu tiên của năm, giảm số lần ngắt cảnh. Trang đọc nằm bên phải trên máy tính, ở đáy màn hình trên điện thoại. Khi đọc hoặc chơi minigame, bản đồ dừng cập nhật và vẽ; khi tab bị ẩn cũng dừng. Hội trường chỉ được tạo và tải khi cần vào lễ.
- Các chi tiết tĩnh được gộp theo vật liệu và vùng để giảm lượt vẽ; vật thể chuyển động giữ riêng. Đo cùng góc máy tại 1440 × 900, DPR 1: toàn cảnh giảm 1.526 → 600 lượt vẽ, góc đi bộ 443 → 204. Đây là số lượt vẽ, không phải FPS đo trên thiết bị thật. Có chế độ hình ảnh nhẹ, tự bật khi thời gian khung hình cao kéo dài và cho người xem chọn lại.
- Cổng chuyển sang trong mờ khi biển cổng chắn nhân vật trong chế độ đi bộ; các góc xem cổng vẫn giữ vật liệu đầy đủ. Trên điện thoại, khi đã ở cạnh trang giấy, bảng trên cùng ẩn tiêu đề và dẫn đường trùng với thao tác nhặt ở dưới để nhường chỗ cho cảnh.
- Cuốn sổ trên bàn là nơi lưu lại các trang đã nhặt. Tiến độ đọc 14 trang và trạng thái dự lễ được lưu độc lập; đọc lại từ đầu không hủy trạng thái đã dự lễ.
- Chuyển cảnh 3D dùng nhịp máy quay lùi ra để thấy cuốn sổ lật, tiến vào trang đang đọc, lao qua mặt giấy rồi mở rộng sân trường. Khi quay lại, máy quay đi theo chiều ngược. Khung đọc trên điện thoại giữ đủ mép trang; chế độ giảm chuyển động chuyển cảnh tức thì.
- Trò chơi nhỏ nằm giữa một số trang sổ để nối câu chuyện với thao tác. Người xem có thể xem thiệp ngay từ màn đầu.
- Ở phần thiệp có mini arcade gồm ba trò độc lập với câu chuyện: “Bắt sao” (phản xạ), “Rắn săn mồi” (điều khiển) và “Lật cặp” (trí nhớ). Người xem đổi trò, tạm dừng và chơi lại; ảnh thiệp, thông tin lễ, bản đồ và lưu bút luôn mở được.
- Header thiệp theo hướng typography của Taste Skill: nền xanh mực `#172e4b`, tên Nhơn bằng Source Serif 4 cỡ lớn, ngày lễ 25.11 và giờ lễ lấy từ nội dung thật. Nút E4 hồng giấy `#edb8ca`; mục đang xem dùng mảng giấy sáng. Không dùng logo minh họa, số thứ tự trang trí hay chữ siêu nhỏ. Điều hướng và nút về sổ nằm ở hàng dưới; điện thoại gộp ngày vào tên chủ sổ để giữ nút E4 rõ ràng. Chiều cao header quyết định khoảng cuộn để không che tiêu đề. Hướng triển khai và nguồn skill nằm trong `docs/header-design-direction.md`.
- Thiệp chính dùng ảnh `public/thiep.jpg`. Ngày giờ và địa điểm chỉ đọc từ `src/content/story.js` để không lệch giữa các chỗ hiển thị.
- Trò phản xạ và trí nhớ dùng nút HTML; trò rắn dùng canvas cùng nút điều hướng và thao tác vuốt. Hiệu ứng tôn trọng `prefers-reduced-motion`.

## 1. Ý tưởng

**Bốn năm đại học được ép lại trong một cuốn sổ lưu bút.** Hôm trước lễ tốt nghiệp, gió thổi 14 trang sổ bay khắp trường. Người xem có thể đi nhặt lại trong một buổi chiều duy nhất, từ trưa tới hoàng hôn. Khi vừa vào, thiệp mở trước và đưa khách đến hội trường E4 dự lễ; khám phá 14 trang là lựa chọn sau lễ. Thiệp kẹp trong sổ, trang cuối để trống cho họ viết.

| Trong sản phẩm | Là vật gì |
|---|---|
| Màn mở đầu | Bìa sổ, nhãn vở ghi tên người nhận |
| Canvas game | Ký ức, phần duy nhất được phép là pixel |
| HUD | Mảnh giấy "Trang x/12" |
| Thẻ ký ức | Một trang sổ kẻ dòng có ảnh dán băng keo |
| Thư riêng | Một trang kẹp riêng, giấy khác màu |
| Thiệp | Mảnh giấy gấp ba, kẹp bông phượng ép |
| Feedback | Trang cuối của sổ, "Viết vào lưu bút" |

Ba quyết định giữ cả thiết kế:

1. **Lớp HTML là giấy, pixel chỉ thuộc về ký ức.** Chữ trên giấy là serif và mực bút bi, không dùng font pixel.
2. **Cả game là một buổi chiều.** Màn hình ngả nắng dần theo 4 khu, bóng đổ dài dần. Đây chính là "đổi dần sắc màu" trong hợp đồng.
3. **Hoa phượng đỏ chỉ xuất hiện một lần, đã ép khô, kẹp trong thiệp.** Câu chuyện diễn ra cuối tháng 11, nên cây phượng trong game chỉ có lá xanh và quả khô. Trang sổ vẫn giữ được thứ ngoài trường đã hết mùa.

Thước đo: thấy trang nào cũng nhận ra là đồ thật của sinh viên Việt Nam, không thấy "giao diện".

## 2. Màu pixel

### Bảng 32 màu

Chỉ dùng đúng 32 màu này trong `make-art.mjs`.

| Nhóm | Hex |
|---|---|
| Viền, bóng | `#141C2E` `#1B2F6B` `#3C4A6B` `#6F7C93` |
| Bê tông, vôi trắng | `#A7A294` `#C9C3B2` `#D5DAD6` `#FBFBF7` |
| Tường vôi vàng | `#F3DC8E` `#E8C35A` `#BF9238` `#8C6A2F` |
| Ngói, gạch, đất | `#D9694A` `#A8432B` `#6E2A1F` `#9A6E4A` |
| Cửa chớp, bảng xanh | `#3E8E7E` `#2A6F60` `#1F4F46` |
| Lá | `#8FBF4D` `#4E8A3C` `#2F6236` |
| Ghế nhựa, băng rôn, phượng ép | `#F2764F` `#E0352B` `#B4231C` |
| Hoa giấy | `#C93A6E` `#8F2450` |
| Xe máy, mái tôn | `#2F6FC4` `#5E9BB8` |
| Da, tóc | `#F0C29A` `#C98F66` `#2B2230` |

Tỉ lệ trong khung hình: khoảng 45% tường và sân, 25% mái, 20% lá, 5% cửa chớp, 5% đồ vật màu mạnh. Bộ ba vàng vôi, xanh cửa chớp, cam ngói là chữ ký của game.

Luật vẽ:

- PNG không có alpha bán trong suốt.
- Nguồn sáng ở trên trái, bóng đổ về bên phải.
- Tile không viền. Nhân vật và đồ vật viền `#141C2E`, không dùng đen thuần.
- Có dấu vết sử dụng: rêu ngói, vệt ẩm chân tường, giấy dán dở. Trường sạch bóng trông như game phương Tây.

### Ánh chiều theo khu

Đã thử trên Phaser 4.2.1, WebGL headless, màu ra đúng. Chưa thử trên máy thật.

Một `Rectangle` phủ camera, `setScrollFactor(0)`, `setBlendMode(MULTIPLY)`. Không cần vẽ lại tile. Đổi màu trong 1,2 giây theo 4 bậc khi người chơi sang khu mới.

| Khu | Giờ trong truyện | Màu phủ | Bóng đổ |
|---|---|---|---|
| Năm 1 | Quá trưa | `#FFFFFF` | ×1 |
| Năm 2 | Đầu chiều | `#FFEFC9` | ×2 |
| Năm 3 | Xế chiều | `#FFD49A` | ×3 |
| Năm 4 | Hoàng hôn | `#E9A06B` | ×4 |
| Hội trường, trong nhà | Đèn bật | `#FFEFC9` | Không có |

## 3. Token màu HTML

```css
:root {
  color-scheme: only light;
  --giay: #F1F2EC;     /* nền trang, trắng ngả xám */
  --giay-2: #E2E5DC;   /* bậc tông, thay cho đường kẻ */
  --nhan: #FBFBF7;     /* nhãn vở, thiệp, hộp thoại */
  --kep: #F3DC8E;      /* trang kẹp riêng */
  --muc: #1B2F6B;      /* mực bút bi, toàn bộ thân bài */
  --muc-2: #44506E;    /* ghi chú phụ */
  --dau: #B4231C;      /* nút chính, con dấu, lỗi */
  --dau-dam: #8C1A15;  /* đáy nút đỏ, trạng thái nhấn */
  --bia: #1F4F46;      /* bìa sổ, nền desktop */
  --bia-dam: #163A33;  /* đáy nút trên bìa */
  --keo: #E9D98F;      /* băng keo, focus trên nền tối */
  --man: #141C2E;      /* quanh canvas, nền khi canvas chưa có */
}
```

Thêm `<meta name="color-scheme" content="only light">`. `body` luôn có nền `--giay`.

Tương phản đã tính theo công thức WCAG:

| Cặp | Tỉ lệ | Cặp | Tỉ lệ |
|---|---|---|---|
| `--muc` trên `--giay` | 11,20 | `--nhan` trên `--dau` | 6,33 |
| `--muc` trên `--nhan` | 12,15 | `--nhan` trên `--dau-dam` | 8,90 |
| `--muc` trên `--giay-2` | 9,89 | `--dau` trên `--giay` | 5,83 |
| `--muc` trên `--keo` | 8,88 | `--dau` trên `--nhan` | 6,33 |
| `--muc-2` trên `--giay` | 7,12 | `--dau` trên `--giay-2` | 5,15 |
| `--muc-2` trên `--nhan` | 7,73 | `--nhan` trên `--bia` | 8,94 |
| `--muc-2` trên `--giay-2` | 6,29 | `--keo` trên `--bia` | 6,53 |

Trang kẹp riêng: `--muc` trên `--kep` 9,27, `--muc-2` trên `--kep` 5,90. Không đặt chữ nhỏ `--dau` trên `--keo` (4,62) hoặc `--kep` (4,83).

Giấy kẻ dòng: `public/art/giay-ke.png`, dòng `#C4D2E4`, lề đỏ `#E3A6A0`. Không dùng gradient CSS.

**Không có dark mode.** Sổ là vật thật và thiệp chỉ xem một vài lần.

## 4. Font và cỡ chữ

Hai font, tự host trong `public/fonts/`, mỗi kiểu có file `latin` và `vietnamese`. `@font-face` phải có `unicode-range`, dùng `font-display: swap`. Chỉ preload 2 file Source Serif 400.

| Vai trò | Font | Dung lượng (latin + vietnamese) |
|---|---|---|
| Thân bài, nút, form | Source Serif 4, 400 và 600 | 26,4 KB và 27,9 KB |
| Tên, tiêu đề, chữ viết tay | Charm 700 | 26,3 KB |

Tổng khoảng 81 KB. Dự phòng: `'Source Serif 4', Georgia, serif`.

| Token | Font | Cỡ / dòng | Dùng cho |
|---|---|---|---|
| `--c-nho` | Source Serif 400 | 16 / 1,5 | Chú thích, ghi chú, lỗi. Không có chữ nào nhỏ hơn |
| `--c-than` | Source Serif 400 | 17 / 1,55 | Thân bài, hội thoại, form |
| `--c-doc` | Source Serif 400 | 18 / 1,65 | Trang đọc câu chuyện, thư riêng |
| `--c-nhan` | Source Serif 600 | 17 / 1,3 | Nút, nhãn form, HUD |
| `--c-ngay` | Source Serif 600 | 20 / 1,35 | Ngày giờ trên thiệp |
| `--t-24` | Charm 700 | 24 / 1,25 | Tên người nói |
| `--t-30` | Charm 700 | 30 / 1,25 | Tiêu đề trang sổ, tiêu đề năm |
| `--t-38` | Charm 700 | 38 / 1,25 | `h1`, tên trên thiệp, `clamp` về 32 nếu dài |

Luật chữ:

- Charm chỉ dùng từ 24px trở lên (riêng ô lưu bút 22px) và không bao giờ cho đoạn văn dài. Tiêu đề tối đa 2 dòng.
- `lang="vi"`. Không `uppercase`, không giãn chữ, không chặn zoom.
- Ô nhập từ 16px trở lên để iOS không tự zoom.
- Dữ liệu tiếng Việt gọi `.normalize('NFC')` trong `fill()`, vì tên dán từ máy Mac có thể tách dấu khỏi chữ.
- Thân bài căn trái. Độ dài dòng tối đa 34em.

Giới hạn cho `story.js`: mỗi câu thoại tối đa 110 ký tự (đã đo: 3 dòng ở 390px, 4 dòng ở 320px). Một trang sổ tối đa 3–4 câu ngắn.

## 5. Spacing, lưới, góc

- Thang: 4, 8, 12, 16, 24, 32, 48.
- Mép ngoài 16px ở điện thoại. Dùng `100dvh` và `env(safe-area-inset-*)`.
- Cột giấy rộng tối đa 480px, trang đọc tối đa 640px.
- Chia cấp bằng khoảng trắng và bậc tông, không dùng đường kẻ.
- Góc vuông 0 ở mọi nơi. Ngoại lệ duy nhất là con dấu tròn.
- Không bóng mờ. Bóng cứng `0 4px 0` chỉ dùng cho nút, để người lớn tuổi thấy đó là thứ bấm được.
- Chỉ nhãn, ảnh dán và băng keo được nghiêng, tối đa 2°. Thân bài không nghiêng vì chữ sẽ mờ trên máy cũ.
- Tầng lớp: canvas 0, tên khu 10, hộp thoại 20, trang sổ 30, HUD 40. "Xem thiệp ngay" luôn ở trên cùng.

Vùng chạm tối thiểu 44×44px, nút chính cao 52px, cách nhau tối thiểu 8px.

## 6. Components và trạng thái

Phần tử nổi trên canvas gắn `data-ui`.

### Nút

| Trạng thái | Nút chính | Nút phụ | Link |
|---|---|---|---|
| Thường | Nền `--dau`, chữ `--nhan`, đáy `0 4px 0 --dau-dam` | Nền `--giay-2`, chữ `--muc`, đáy `0 4px 0 --muc-2` | Chữ `--muc`, gạch dưới 2px, cao 44px |
| Hover (`@media (hover:hover)`) | Nền `--dau-dam` | Nền `--keo` | Chữ `--dau` |
| Nhấn | Dịch xuống 4px, mất đáy | Như nút chính | Chữ `--dau` |
| Focus | Viền 3px `--muc`, cách 2px | Như nút chính | Như nút chính |
| Disabled | Nền `--giay-2`, chữ `--muc-2`, không đáy, có lý do bằng chữ gần đó | Như nút chính | Không dùng |
| Đang chạy | Chữ đổi theo việc ("Đang mở sổ…", "Đang gửi…"), `aria-busy`, chặn bấm lần hai, giữ nguyên bề rộng | Như nút chính | Không dùng |
| Lỗi | Nút đổi thành "Gửi lại", dữ liệu giữ nguyên | Như nút chính | Không dùng |

Trên nền `--bia`: nút phụ thành chữ `--nhan` không nền, focus viền `--keo`. Trên canvas, focus dùng viền 3px `--keo` cộng `box-shadow: 0 0 0 6px var(--man)`, vì nền là ảnh bất kỳ.

### Ô nhập

| Trạng thái | Cách hiện |
|---|---|
| Thường | Nền `--nhan`, chữ `--muc`, nhãn luôn hiện phía trên, không dùng placeholder thay nhãn |
| Focus | Viền 3px `--muc` |
| Lỗi | Viền 3px `--dau`, dòng lỗi `--dau` 16px ngay dưới, nối bằng `aria-describedby`, focus nhảy về ô đầu tiên lỗi |
| Disabled | Khi đang gửi: nền `--giay-2`, không sửa được |

Dữ liệu không bao giờ mất khi lỗi mạng. Lỗi viết rõ việc cần làm: "Chưa gửi được. Mạng đang yếu, {ban} bấm Gửi lại nha."

### Thành phần riêng

| Thành phần | Mô tả | Trạng thái |
|---|---|---|
| **Mảnh giấy HUD** | Nền `--nhan`, chữ `--c-nhan`, cao 44px, "Trang 5/12" | Đủ 8 trang: nền `--keo` |
| **Băng keo** | `keo.png`, mép răng cưa, chỉ trang trí | Không tương tác |
| **Tên khu** | Băng keo lớn dưới HUD, `role="status"`, hiện 1,5 giây | Không chặn thao tác |
| **Con dấu** | Tròn, viền kép `--dau`, nghiêng −8°, chữ Source Serif 600 20px, `aria-hidden` | Thiệp: "Hẹn 25.11". Sau RSVP: "Đã nhận" hoặc "Hẹn dịp khác" |
| **Ô đánh dấu RSVP** | `<input type="radio">` thật, vẽ như ô vở, cao 52px | Chọn: dấu tick mực, nền `--giay-2`. Focus như ô nhập |
| **Bộ đếm** | Hai nút 48px quanh một số, `role="group"`, số có `aria-live` | Tại 0 hoặc 5: nút tương ứng disabled |
| **Trang kẻ dòng** | Nền `giay-ke.png`, chữ không cần khớp dòng trừ ô lưu bút | Không tương tác |
| **Ô lưu bút** | `<textarea>` Charm 22px, dòng 28px trùng dòng kẻ, `background-attachment: local` | Như ô nhập. Đếm ký tự chỉ hiện từ 1.800 |
| **Ảnh dán** | Tỉ lệ 4:3, nghiêng −1°, 2 băng keo | Đang tải: nền `--giay-2`. Lỗi: `placeholder.png`. Trang không có ảnh: vật phẩm pixel ×8 |

### Trạng thái toàn trang

| Tình huống | Hiện gì |
|---|---|
| Đang nạp Phaser | Nút chính đổi "Đang mở sổ…". Nền `--man` khi canvas sắp vào |
| Nạp Phaser hoặc WebGL lỗi | Trang giấy: "Máy này chưa mở được phần đi dạo." và 2 nút: "Đọc câu chuyện", "Xem thiệp ngay" |
| Khách vãng lai | Không có RSVP, không có thư riêng. Nhãn ghi "Gửi: bạn" |
| `fastInvite` | Mở thẳng `#thiep`, dưới thiệp có nút phụ "Chơi game 4 năm của {minh}" |
| `localStorage` hỏng | Mọi thứ vẫn chạy, chỉ quên tiến độ |
| RSVP đã trả lời trước đó | Hiện tóm tắt và link "Đổi câu trả lời". Không nhớ được thì hiện form, gửi lại vẫn ghi đè đúng |

## 7. Bố cục từng màn

Kiểm ở 390×600, 320×520 (WebView có thể thấp hơn nhiều), 844×390 (xoay ngang) và 1440×900.

Nền chung ở desktop: `--bia`, cột giấy căn giữa.

### Mở đầu (bìa sổ)

Canvas chưa tải. Ảnh tĩnh.

**390px**, nền `--bia`:

1. Ảnh `cong-truong.png` tràn viền, ×3 (390×300), cao tối đa 45% màn. Máy hẹp thì cắt hai bên, giữ tỉ lệ số nguyên.
2. Nhãn vở `--nhan` nghiêng −1°: "Sổ lưu bút của {owner}", dưới là "Gửi:" 17px và tên Charm 32px.
3. `h1` Charm 38 lấy từ `site.intro.title`, tối đa 2 dòng.
4. Một câu kể chuyện gió làm bay trang sổ, có nhắc 25/11.
5. Ghim đáy cho tầm ngón cái: nút "Bắt đầu chơi", dưới là hai link "Xem thiệp ngay" và "Đọc câu chuyện".

**1440px:** hai cột không đối xứng. Trái là ảnh ×7 (910×700) sát mép trái. Phải là khối chữ rộng 420px trên nền `--bia`, thứ tự như trên, nút không ghim đáy.

### HUD trong game

**390px:** trái trên là mảnh giấy "Trang 5/12", phải trên là nút đỏ "Xem thiệp ngay" cao 44px, cả hai lề 8px. Đã đo chữ thật: padding ngang 24px vẫn vừa ở 320px. Tên khu hiện dưới HUD. Giữa và đáy màn trống cho ngón tay. Canvas phủ kín màn.

**1440px:** canvas phủ kín, zoom ×4. Nếu màn rộng hơn map thì phần dư là `--man`. HUD ở hai góc trên, lề 16px.

Zoom: `clamp(floor(min(w, h) / 120), 2, 4)`. Ở 360–390px là ×3, mỗi tile 48px, vừa cỡ ngón tay. Đặt bằng `scale.zoom` của Phaser, canvas nội bộ bằng cỡ màn chia zoom.

### Hộp hội thoại

**390px:** tấm đáy tràn viền nền `--nhan`, mép trên rách (`rach.png` 6px lặp ngang), cao tối đa 45dvh. Tên người nói Charm 24, thoại 17px, tối đa 3 dòng. Nút "Tiếp" 44px nằm hàng riêng bên phải, không đè chữ. Chạm vào đâu, Enter hoặc Space cũng sang câu. Chữ hiện nguyên câu, không gõ từng ký tự.

**1440px:** cùng tấm đó, rộng tối đa 720px, căn giữa, sát đáy.

### Trang sổ (ký ức)

Dùng panel `role="dialog"` có `aria-labelledby`. **Không dùng `showModal()`**, vì nó biến phần còn lại thành inert và che nút "Xem thiệp ngay", phá luật 1.

**390px:** trang kẻ dòng từ dưới HUD tới đáy, tự cuộn. Thứ tự: ảnh dán 358px, vật phẩm pixel ×4 ở góc ảnh, tiêu đề Charm 30, chú thích 16px, thân bài 17px. Trang không có ảnh thì chú thích là câu chốt, đứng sau thân bài. Nút "Kẹp vào sổ" ghim đáy. Esc cũng đóng được.

**1440px:** cột 480px căn giữa, canvas vẫn thấy ở hai bên, không phủ tối.

Trang kẹp riêng (thư riêng) dùng cùng bố cục, nền `--kep`, tiêu đề "Một trang kẹp riêng cho {ten}", thân bài 18px, có ảnh riêng nếu khách có.

### Trang thiệp (`#thiep`)

Làm lại ngày 04/11/2026 theo skill `design-taste-frontend` (hướng "Trang chính là đồ vật"), vì bản giấy kẻ dòng cột 480px trông yếu. Ý tưởng: chuyến xe ôm 100 nghìn ngày đầu lên trường thành tấm vé 0 đồng tới Hội trường E4. Mã ở `src/ui/invite.js` và `src/styles/thiep.css`; mọi quy tắc nằm trong `.trang-thiep`, nên bìa sổ, game và trang đọc vẫn theo các mục trên.

**Riêng trang này:** nền xám hồng `#ebe5e3`, mặt `#e1dad7`, mực nâu đen `#2b2622`, chữ phụ `#5f5652`, một màu nhấn xanh `#0f7d45` cho nút chính và con dấu. Chữ lớn Anton viết thường (dấu tiếng Việt chồng trên chữ hoa sẽ chạm dòng trên), chữ đọc Work Sans 400/600; cả hai tự host bản latin và vietnamese. Năm cỡ: 13–14, 17–19, 20–26, 40–72px và cỡ tên khách. Nút phẳng, góc vuông, không bóng. Ảnh trường để đen trắng.

Thứ tự từ trên xuống, HTML thuần, không tải Phaser:

1. **Màn đầu nền mực:** hàng trên cùng có tên chủ sổ ở giữa và link "Câu chuyện". Tên khách là tiêu đề "Mời {call} {name}", cỡ chia theo số chữ để luôn nằm trong hai dòng. Dưới là một câu nói đây là thiệp gì. Rồi tới chồng bìa hồ sơ: mỗi bìa sau lộ một dải có tab tên phần (Bốn năm, Lưu bút, Thư riêng, Trả lời), bấm thì cuộn tới phần đó mà không đổi hash.
2. **Tấm vé, bìa trước đang mở:** dòng to "25.11 · 8h30 sáng", nút chính (khách có token: "Trả lời thiệp"; vãng lai: "Chỉ đường"), rồi bảng Ngày / Nơi / Giá vé với nhãn đứng cạnh giá trị. Ảnh cổng trường năm 2011, lời mời, dòng nhắn riêng. Cuống vé tách bằng đường đục lỗ, có bông phượng ép và con dấu "Hẹn 25.11" đổi thành "Đã nhận" khi trả lời.
3. **Phiếu trả lời** (chỉ khách có token): khối mực có đường đục lỗ và hai khuyết tròn; câu hỏi bên trái, ô chọn theo vai bên phải, nút gửi xanh.
4. **Thư riêng:** một trang lớn nền mặt giấy.
5. **Lưu bút:** nền giấy ấm, câu hỏi và ảnh sân trường bên trái, form thẳng bên phải; điện thoại xếp một cột. Có tên hiển thị, lựa chọn công khai/gửi riêng và nút "Gửi lời chúc". Lịch sử chung nằm ngay dưới, chỉ hiện các lời chúc được người gửi đồng ý chia sẻ. Lời nhắn cũ giữ riêng. Sau khi gửi, form giữ vị trí và hiện xác nhận tại chỗ.
6. **Bốn năm, mười hai trang:** danh sách 12 trang. Máy tính có khung đồ vật dính bên trái, dòng nào đang xem thì khung đổi theo; điện thoại không có khung, đồ vật đứng đầu mỗi dòng. Bấm dòng mở câu chốt của trang.
7. **Mặt sau tấm thiệp:** mép trên răng cưa, lời cảm ơn, link địa điểm, tem ảnh nhà E, dòng ghi nguồn ảnh Wikimedia Commons.

Chuyển động: hai nếp giấy mở như cũ; các phần hiện dần khi lướt tới (chỉ khi JS đã gắn lớp, JS hỏng thì mọi thứ hiện sẵn); tab nhô lên khi rê chuột; nút thu nhẹ khi bấm. Lưu bút dùng ảnh tĩnh và không nghiêng form. Trò lật cặp xoay thẻ 260ms, khép thẻ trước khi đổi bộ bài; tự tạm dừng khi khuất hoặc đóng thiệp. Tất cả tắt theo `prefers-reduced-motion`.

Tiêu đề thiệp do giao diện rẽ nhánh, không dùng chuỗi `"Mời {ban} {ten}"`, kẻo khách vãng lai ra "Mời bạn bạn": có `name` thì "{call} {name}", người nhà (`group: "family"`) chỉ "{call}", không có `name` thì "bạn".

### Trang đọc câu chuyện (`#cau-chuyen`)

**390px:** một cột 18px/1,65. Thanh dính trên có "Năm 1 · 2 · 3 · 4" và "Xem thiệp ngay". Mỗi năm có tiêu đề Charm 30, đoạn mở, 3 trang sổ hiện đủ kèm ảnh dán, lời NPC trong `lines`, câu nối `bridge`. Không in câu chỉ đường `dan`. Không có animation. Hết trang là link sang thiệp.

**1440px:** cột 640px trên nền `--giay`, không có nền `--bia`, vì đây là trang để đọc lâu.

Người không chơi game phải đọc được đủ nội dung như người đã chơi.

## 8. Chuyển động

Mọi chuyển động dùng `steps()` để có chất stop-motion, không đòi 60fps. Chỉ đổi `transform`, `opacity`, một `clip-path` nhỏ. `will-change` chỉ bật trong lúc chạy. Không thư viện animation.

### Khoảnh khắc mở thiệp

Một đường duy nhất, chỉ khác cách kích hoạt:

- **Đi hết game:** cuối cảnh hội trường màn hình lóe trắng 2 khung như đèn flash, game kết thúc, trang sổ hiện ra với `hoi-truong.png` dán sẵn. Tờ giấy gấp đề "Gửi Hương" nằm chờ, chính người xem chạm để mở.
- **Mọi đường khác** ("Xem thiệp ngay", `fastInvite`): tự chạy ngay, không bắt chạm thêm, vì người bấm nút này muốn thấy thiệp liền.

| Thời điểm | Việc xảy ra | Kỹ thuật |
|---|---|---|
| 0–180ms | Băng keo bóc ra | `scaleX`, `translate` |
| 180–700ms | Hai nếp gấp mở, lệch nhau 120ms | `rotateX`, `backface-visibility`, `steps(5)` |
| 700–900ms | Bông phượng ép trượt ra, nằm ở góc thiệp | `translate`, `rotate`, `steps(4)` |
| 900–1300ms | Tên khách hiện như đang được viết | `clip-path`, `steps()` theo độ dài tên |
| 1300–1400ms | Dấu "Hẹn 25.11" đóng xuống, giấy nảy 2px đúng một khung | `scale` từ 1,6 về 1, `steps(3)` |

Luật an toàn:

- Thiệp mở sẵn trong HTML. Hai nếp gấp là lớp phủ `aria-hidden`, JS chỉ thêm class, nên JS hỏng thì thiệp vẫn đọc được.
- Chờ `document.fonts.ready` tối đa 400ms trước khi chạy, để tên không đổi font giữa chừng.
- Chạm lúc đang chạy thì nhảy tới cuối.
- Chạy một lần mỗi máy, nhớ bằng `localStorage` trong try/catch. Hỏng thì chạy lại, không sao.

### Chuyển động khác

| Chuyển động | Thời lượng | Khi giảm chuyển động |
|---|---|---|
| Đổi màu nắng giữa hai khu | 1,2 giây, 4 bậc | Đổi ngay |
| Một trang bay qua màn hình, chỉ hướng đi tiếp | 1,5 giây | Bỏ, câu `bridge` vẫn hiện |
| Vật phẩm nhún tại chỗ | 2 khung, 500ms | Đứng yên |
| Tên khu hiện rồi ẩn | 1,5 giây, `steps(2)` | Hiện rồi ẩn không chuyển động |
| Hộp thoại, trang sổ vào | 120ms, `steps(3)` | Hiện ngay |
| Flash cuối game | 2 khung | Bỏ, chuyển thẳng |
| Mở thiệp | 1,4 giây | Hiện sẵn trạng thái cuối |

Nhân vật đi bộ vẫn giữ, vì đó là phản hồi trực tiếp với thao tác của người xem.

## 9. Accessibility

- Thứ tự Tab trong game: "Xem thiệp ngay" trước, rồi hộp thoại hoặc trang sổ đang mở. Không bẫy focus, người dùng bàn phím phải tới được nút thiệp.
- Mở trang sổ: focus vào tiêu đề (`tabindex="-1"`). Đóng: focus về lại `body` để phím di chuyển hoạt động.
- Canvas `aria-hidden`. Mọi nội dung game đều có ở trang đọc câu chuyện.
- Hội thoại `aria-live="polite"`. Tên khu `role="status"`. Tiến độ cập nhật không đọc lên mỗi lần, chỉ có `aria-label` trên mảnh giấy.
- Mọi ảnh dán có `alt` lấy từ `caption`. Ảnh trang trí có `alt=""`.
- Lỗi form dùng `aria-describedby` và `aria-invalid`.
- Heading đúng cấp: mỗi màn một `h1`.
- Màu không phải tín hiệu duy nhất: RSVP và lỗi luôn có chữ.
- Không chặn pinch zoom. Trang vẫn đọc được khi phóng chữ 200%.

## 10. Danh sách pixel art

Tất cả sinh bằng `tools/make-art.mjs`. Thứ tự làm: **P1** bắt buộc, **P2** tạo chất Việt Nam, **P3** cắt trước nếu trễ.

Map gợi ý: dọc, 24 ô ngang × khoảng 90 ô cao, cổng ở dưới, hội trường ở trên. Mỗi khu một loại cây để người xem tự biết đang ở đâu.

### Tile 16×16 (`public/art/tiles.png`, `src/game/tiles.json`)

| Tên | Mô tả | `solid` | Ưu tiên |
|---|---|---|---|
| `san-xi-mang`, `san-xi-mang-2..7`, `san-xi-mang-vet` | Sân xi măng xám ấm. `san-xi-mang` trơn hoàn toàn, các bản số chỉ có vài cụm 2 pixel không trùng toạ độ, `-vet` có vệt ố. Bản trơn chiếm khoảng 2/3 sân, game bốc từ `mix.san` trong `tiles.json` | không | P1 |
| `san-xi-mang-nut..nut-4` | Vết nứt 1px gãy khúc, chạy qua mép sang ô kế bên nên đặt theo cặp ở `pairs` trong `tiles.json` | không | P1 |
| `gach-la-nem` | Gạch cam vuông 2 ô, mạch sáng, dùng cho sân trước nhà | không | P1 |
| `gach-hoa` | Gạch bông hành lang, hoa văn 4 cánh đơn giản | không | P2 |
| `co-bon` | Cỏ mọc lộn xộn trong bồn, cỏ không phủ sân | không | P1 |
| `tuong-voi`, `tuong-voi-2`, `tuong-voi-3` | Vôi vàng phẳng, mảng loang không đều, bản `-3` có vệt chảy dọc. Trộn theo `mix.tuong` | có | P1 |
| `tuong-voi-am` | Chân tường có vệt ẩm và dải vôi đậm | có | P1 |
| `go-trang` | Gờ trắng ngang giữa hai tầng | có | P1 |
| `cua-chop-tren`, `cua-chop-duoi` | Cửa chớp xanh 2 cánh, nan ngang sáng tối, khung nâu | có | P1 |
| `cua-go` | Cửa gỗ nâu đóng | có | P1 |
| `hoa-gio` | Gạch hoa gió ô thoáng | có | P2 |
| `lan-can` | Lan can con tiện trắng ngoài hành lang | có | P1 |
| `cot-hanh-lang` | Cột vuông vôi vàng, chân đậm | có | P1 |
| `cau-thang` | Bậc xi măng cầu thang lộ thiên | không | P2 |
| `mai-ngoi`, `mai-ngoi-reu`, `mai-ngoi-mep` | Ngói đỏ cam, bản có rêu rải rác, mép mái có bóng | có | P1 |
| `mai-ton` | Tôn xanh gợn sóng cho nhà xe | có | P1 |
| `rao-sat` | Hàng rào sắt thấp | có | P1 |
| `cong-sat-trai`, `cong-sat-phai` | Cổng sắt hai cánh | có | P1 |
| `cua-hoi-truong-dong`, `cua-hoi-truong-mo` | Cửa gỗ lớn của hội trường, hai trạng thái, ghép 4 ô | có / không | P1 |
| `san-go` | Sàn gỗ trong hội trường | không | P1 |
| `tuong-do` | Phông sân khấu đỏ | có | P1 |
| `bang-xanh` | Bảng xanh đóng khung gỗ, vệt phấn | có | P3 |
| `ke-sach` | Kệ gỗ nhiều gáy sách màu | có | P3 |
| `nuoc-ho`, `ho-*` | Bể cảnh xi măng nhỏ, nước xanh rêu sẫm có rêu nổi, thành ố. Không làm hồ rộng hay nước xanh dương, kẻo thành bể bơi | có | P3 |

### Nhân vật (`public/art/sprites.png`, khung 16×24)

Chân đặt trên 1 ô. Mọi nhân vật, kể cả NPC, có đủ 4 hướng × 3 khung: `<tên>-<down|up|left|right>-<0..2>`, hướng trái là hướng phải lật ngang. Tên ngắn như `npc-bao-ve` là `down-0`, dùng khi đứng yên. `npc-meo` là ngoại lệ, chỉ có 1 khung.

| Frame | Mô tả | Ưu tiên |
|---|---|---|
| `hero-*` | [MẪU] Sinh viên nam tóc ngắn đen, áo trắng, quần xanh đen, ba lô xanh. Sửa theo chủ dự án bằng bảng màu | P1 |
| `hero-cn-*` | Cùng người đó, áo cử nhân đen, mũ cử nhân, dải đỏ | P1 |
| `npc-bao-ve` | Bác bảo vệ áo xanh lính, mũ kêpi | P1 |
| `npc-gac-cua` | Người gác cửa hội trường, sơ mi trắng, quần đen, đeo thẻ | P1 |
| `npc-co-giao` | Cô giáo áo dài xanh, tóc búi | P1 |
| `npc-tra-da` | Cô bán trà đá đội nón lá, áo bà ba | P1 |
| `npc-ban-nam`, `npc-ban-nu` | Bạn học, hai kiểu tóc, áo thun | P1 |
| `npc-ban-mu` | Bạn đội mũ bảo hiểm, tay xách cặp | P2 |
| `npc-thay` | Thầy sơ mi, kính, cặp da | P2 |
| `npc-thu-thu` | Cô thủ thư đeo kính | P3 |
| `npc-khach` | Nhân vật trung tính cho `npc` của khách riêng, tóc đen, áo sáng | P1 |
| `npc-meo` | Mèo vàng nằm trên ghế đá | P3 |

Áo dài và nón lá mỗi thứ xuất hiện đúng một người, kẻo thành tranh du lịch.

### Vật phẩm (16×16, viền mực)

Đúng 9 đồ vật của `docs/viet-chuyen.md`. Mỗi món đặt trên một tờ giấy lót, giấy chỉ lộ ở góc dưới phải với một tam giác gió lật, để người xem hiểu đó là trang sổ. 2 khung: góc giấy lật cao hơn, vật thấp nhún thêm 1px. `make-art` xuất thêm mỗi món ra `public/art/vat/<frame>.png` cho lớp HTML, khỏi tải atlas.

| Frame | Mô tả | Ưu tiên |
|---|---|---|
| `item-anh` | Ảnh viền trắng in 2 người nhỏ | P1 |
| `item-thu` | Phong bì trắng có viền xanh đỏ | P1 |
| `item-the-sv` | Thẻ sinh viên, ô ảnh và vạch | P1 |
| `item-sach` | Giáo trình photo gáy xanh | P1 |
| `item-tra-da` | Cốc nhựa, đá và trà màu hổ phách | P1 |
| `item-ve-xe` | Vé xe buýt giấy dài có lỗ bấm | P1 |
| `item-usb` | USB nằm ngang, thân xanh, đầu cắm bạc có 2 lỗ | P1 |
| `item-mu-cu-nhan` | Mũ vuông đen, tua vàng | P1 |
| `item-bo-hoa` | Bó hoa giấy kraft | P1 |
| `trang-bay-0..3` | Trang sổ bay, 4 khung lật trong gió | P1 |
| `trang-kep` | Trang sổ có sợi chỉ đỏ, là thư riêng trong game, viền vàng để nổi hơn trang thường | P1 |

### Đạo cụ theo khu (tối đa 48×64, viền mực)

| Khu | Frame | Mô tả | Ưu tiên |
|---|---|---|---|
| Năm 1: cổng, sân | `cay-bang` | Cây bàng, tầng tán gần bằng nhau, xòe ngang, có khe thấy thân, gốc quét vôi trắng, lá đỏ rải rác. Không xếp nhỏ dần kẻo ra cây thông | P1 |
| | `la-bang` | Vài lá đỏ rụng trên sân | P2 |
| | `bot-bao-ve` | Bốt tôn nhỏ cạnh cổng | P1 |
| | `cot-co` | Cột cờ thép, cờ đỏ sao vàng, đế xi măng | P1 |
| | `bang-ron` | Băng rôn đỏ vạch vàng giả chữ | P1 |
| | `ghe-da` | Ghế đá mài có vệt đỏ khoá tặng | P1 |
| | `bon-hoa` | Bồn xi măng tròn | P2 |
| | `hoa-giay` | Hoa giấy leo trên hàng rào | P2 |
| | `bang-tin` | Bảng tin dán kín giấy | P2 |
| | `xe-so`, `xe-dap`, `ke-xe` | Xe số nhìn nghiêng có mũ bảo hiểm treo gương, xe đạp cũ, dãy xe sát nhau dưới mái tôn | P1 |
| Năm 2: quán, ký túc | `cay-xa-cu` | Thân lớn sần, tán rộng cao, gốc quét vôi | P1 |
| | `ghe-nhua`, `ban-nhua` | Ghế đỏ thấp, bàn xanh | P1 |
| | `am-tra`, `binh-da` | Ấm tích, bình đá | P2 |
| | `du-lon` | Dù lớn sọc xanh trắng | P1 |
| | `xe-banh-mi` | Xe đẩy kính, biển chỉ là vạch | P2 |
| | `quan-photo` | Mặt tiền nhỏ, máy photo, biển vạch | P3 |
| | `day-phoi` | Dây phơi quần áo nhiều màu | P1 |
| | `bon-inox` | Bồn nước inox trên mái | P1 |
| | `xo-nhua`, `dep-to-ong` | Xô đỏ, dép tổ ong trước cửa phòng | P2 |
| | `luoi-ban-cong` | Lưới sắt ban công | P3 |
| Năm 3: thư viện, giảng đường | `cay-phuong` | Tán lá kim xanh lởm chởm, quả khô dài treo lủng lẳng, không có hoa | P1 |
| | `trong-truong` | Trống trên giá gỗ | P2 |
| | `quat-tran` | Quạt trần 3 cánh, dùng trong hành lang và lớp | P2 |
| | `ban-ghe-go` | Bộ bàn ghế gỗ liền | P3 |
| | `chau-nuoc` | Bệ xi măng rửa tay có vòi | P3 |
| Năm 4: đường lên hội trường | `cay-cau` | Hàng cau vua thân trắng xám, thẳng tắp hai bên lối | P1 |
| | `day-dien` | Dây điện chạy ngang trên cao, chằng chịt vừa phải | P2 |
| Sân trước hội trường | `cay-bang-lang` | Thân xám nhẵn, tán tròn dày, chùm quả khô nâu, không có hoa | P3 |
| Hội trường | `rem-do` | Rèm nhung đỏ | P1 |
| | `phong-do` | Phông đỏ, vạch vàng giả chữ | P1 |
| | `chau-cuc` | Chậu cúc vàng sân khấu | P1 |
| | `hang-ghe` | Hàng ghế gỗ | P1 |
| Chung | `bong-tan` | Bóng hình thoi `#141C2E`, `setAlpha(0.22)` lúc chạy, `scaleX` số nguyên 1–4 theo khu | P3 |

### Ảnh rời

| File | Cỡ | Mô tả | Ưu tiên |
|---|---|---|---|
| `public/art/cong-truong.png` | 130×100 | Cổng sắt, tường vàng, cây bàng, một chiếc xe số, nắng trưa. Vẽ từ tile thật | P1 |
| `public/art/cong-truong-chieu.png` | 130×100 | Cùng ảnh, nhân màu `#E9A06B` trong `make-art`, thêm bóng dài. Trời đổi sang vôi sáng trước khi nhân màu, vì trời xanh nhân màu ra xám bùn | P1 |
| `public/art/hoi-truong.png` | 130×100 | Cửa hội trường và băng rôn lúc chiều | P1 |
| `public/art/phuong-ep.png` | 32×32 | Bông phượng 5 cánh ép dẹt, 4 cánh đỏ, cánh trên đốm trắng, cuống khô | P1 |
| `public/art/giay-ke.png` | 960×28 | Một dòng kẻ cao 28px, lề đỏ ở x=32, lặp dọc, không pixelate | P1 |
| `public/art/rach.png` | 32×6 | Mép giấy rách, lặp ngang | P1 |
| `public/art/keo.png` | 48×16 | Băng keo màu `--keo`, hai đầu răng cưa | P1 |
| `public/art/cham.png` | 6×2 | Dòng chấm của giấy mời, lặp ngang | P1 |
| `public/og.png` | 1200×630 | Cổng trường chiều phóng số nguyên, nội dung trong vùng giữa 630×630. Không có chữ, phần chữ nằm ở `og:title` | P1 |
| `public/favicon.png` | 32×32 | Bông phượng ép | P1 |
| `public/media/placeholder.png` | 240×180 | Trang sổ trống có một góc gấp, dùng khi ảnh lỗi | P1 |

`image-rendering: pixelated` cho mọi ảnh pixel, phóng số nguyên, trừ `giay-ke.png`.

### Không vẽ

Tủ locker, xe buýt vàng, tháp đồng hồ, gạch đỏ dây thường xuân, bãi cỏ rộng, cây thông, tulip, tuyết, rương báu, thanh máu. Không có hoa phượng, hoa bằng lăng trên cây. Không có chữ thật, kể cả biển hiệu. Không quốc huy, logo trường thật, chân dung lãnh tụ.

Lỗi đã thấy ở bản dựng thử, phải tránh:

- Cây bàng xếp nhỏ dần thành cây thông Noel.
- Giấy trắng trên sân bê tông bị chìm, nên hộp thoại là tấm tràn viền.
- Băng keo vàng chìm trên tường vàng, nên HUD dùng giấy trắng và nút đỏ.
- Con dấu đè lên số năm: dấu chỉ nằm ở góc trống của thiệp.

## 11. Những điều cấm

**Lớp HTML:** font pixel, font thứ ba, dark mode, gradient, kính mờ, bóng mờ, bo tròn, emoji, chữ viết hoa toàn bộ, nhãn nhỏ phía trên tiêu đề, đánh số 01/02/03, thanh điều hướng kiểu pill, nền kem đi với màu đất nung, màu tím.

**Trong game:** chữ tiếng Việt trong canvas, joystick ảo, minimap, túi đồ, điểm số, thành tích, bảng xếp hạng, gõ chữ từng ký tự, cổng hội trường khoá thiệp, ngày đêm thật, thời tiết, shader tuỳ biến.

**Hiệu ứng:** âm thanh, nhạc nền, confetti, hạt rơi, cánh hoa bay, parallax, cuộn chiếm quyền điều khiển, lật trang 3D toàn sổ, hiệu ứng lặp vô hạn không có nghĩa, thư viện animation.

**Nội dung:** bịa kỷ niệm, giả con dấu của trường, giả bằng tốt nghiệp, lời chúc công khai, bộ đếm ngược, nút thêm vào lịch, nút chia sẻ mạng xã hội, chuỗi "Mời {ban} {ten}".

**Kỹ thuật:** `showModal()` trên lớp game, gradient vẽ dòng kẻ, tải Phaser trước khi bấm "Bắt đầu", phụ thuộc mới cho hiệu ứng.

Hai ngoại lệ có chủ đích với bộ quy tắc thiết kế: dòng kẻ vở và dòng chấm giấy mời là chất liệu thật của chủ đề, nằm trong PNG.

## 12. Cần chốt

| Việc | Đề xuất | Ai chốt |
|---|---|---|
| `public/fonts/*` chưa có trong bảng phân chia file | Thêm vào hợp đồng, chủ sở hữu "giao diện" | Hợp đồng |
| Hash `#thiep`, `#cau-chuyen` chưa có trong hợp đồng | Dùng hash để nút Back chạy và `build-guests` không phải sinh thêm trang | Hợp đồng |
| `guests: 0-5` là tổng số người hay số người đi cùng | Hiểu là số người đi cùng, không tính khách | Backend |
| `ui` chưa có hàm hiện thư riêng | Dùng lại `ui.showMemory`, thêm `kind: 'letter'` | Hợp đồng |
| `npc` của khách không có `sprite` | Mặc định `npc-khach` | Hợp đồng |
| Trường thật chưa biết | Nếu trường không có tường vàng, mái ngói, sửa bảng màu và cây cho khớp | Chủ dự án |

## 13. Nguồn quyết định

Chấm 3 hướng, mỗi tiêu chí trên 10.

| Tiêu chí | Lưu bút | Ấm cúng | Bốn mùa |
|---|---|---|---|
| Cảm xúc hoài niệm thật | 9 | 8 | 6 |
| Chất Việt Nam | 8 | 9 | 7 |
| Khả thi khi vẽ bằng code | 8 | 7 | 6 |
| Đọc tốt trên máy rẻ, với người lớn tuổi | 9 | 8 | 5 |
| Không giống template AI | 9 | 7 | 7 |
| **Tổng trên 50** | **43** | **39** | **31** |

Lưu bút thắng vì trùng khít mạch truyện trong hợp đồng và là hướng duy nhất giữ chữ thân bài dễ đọc ở mọi nơi. Bốn mùa bị trừ vì năm 3 vấp ngã lại rơi vào mùa xuân tươi nhất, và hội thoại dùng font pixel.

| Lấy từ | Ý được ghép |
|---|---|
| Ấm cúng | Ánh chiều theo khu và bóng dài dần, dòng chấm giấy mời, dấu "Hẹn 25.11", nút có đáy cứng, chuẩn hoá NFC, không gõ chữ từng ký tự |
| Bốn mùa | Không dùng `showModal()`, công thức zoom, hash cho thiệp và trang đọc |
| Sửa khi ghép | HUD đổi thành "Trang x/12" theo hợp đồng; bỏ phượng đỏ và bằng lăng trên cây vì truyện ở tháng 11; thêm `trang-bay`, `trang-kep`, 9 đồ vật của phiếu viết chuyện |
