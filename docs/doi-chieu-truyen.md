# Đối chiếu truyện

Nguồn: `nhons_journey_mvp.zip` anh gửi ngày 04/11/2026. Tên trong ngoặc là mục trong `game.js` của bản đó: `mems.*` là ký ức, `npcDialogue`, `completedMini`, `eventObject` là lời dẫn. Bản đó tự ghi "một số câu thoại do trợ lý sáng tác", nên em chỉ lấy sự việc, không lấy lời của Mướp.

Anh duyệt ba nhóm: **cột "Em tự suy ra"** (có thể sai), **mục "Em viết thêm"** (lời dẫn, không có sự việc mới), và **mục "Còn thiếu"**.

## 14 trang

| Trang | Nguồn | Em tự suy ra |
|---|---|---|
| 1. Tạm biệt căn phòng cũ | `mems.photo`, câu chốt là nguyên lời anh, giữ chữ "mình" với mọi người đọc | |
| 2. Học phí cuộc đời: 100 nghìn | `mems.taxi`, câu chốt giữ nguyên "=)))" | |
| 3. Ngày nhập học | `eventObject('enroll')`, `npcDialogue('dad2')` | "bước qua cổng trường, có ba đi kế bên": suy từ chuyện ba vào trường làm thủ tục cùng anh |
| 4. Mấy bạn ở đâu vậy? | `mems.friends` | Đặt ở năm hai. Anh kể "hồi còn học online", bản kia lại xếp chương bạn bè vào "những ngày năm nhất" |
| 5. Đại bản doanh Gò Vấp | `mems.dorm` | Bỏ số nhà 144 vì trang `/` là trang công khai, Google đọc được |
| 6. Đêm không tắt đèn | `mems.beach`, `completedMini('lamp')` | Đặt ở năm hai, anh chưa nói năm nào. Bỏ chi tiết Golden Bakery cho đủ 4 câu |
| 7. Điểm test thấp | `completedMini('model')` | Đặt ở năm ba |
| 8. Khóa luận học vượt | `mems.thesis` | |
| 9. Người chỉ đường lúc khó | `mems.thesis`, `npcDialogue('teacher')` | |
| 10. Ngày bảo vệ | `mems.thesis` | |
| 11. Từ AI tới thế giới hạ tầng | `mems.intern` | |
| 12. Trùm cuối TOEIC | `completedMini('toeic')` | |
| 13. Cuối năm tư, có người thương | Anh bổ sung ngày 05/11/2026 | Diễn đạt từ ý “cuối năm 4 có người yêu”; không thêm tên hay chi tiết gặp gỡ |
| 14. Cả nhà hỏi han | Anh bổ sung ngày 05/11/2026 | Diễn đạt từ ý gia đình hỏi han chuyện học, ăn ở và người yêu |

Câu mở và câu kết lấy từ `mems.graduation`: "Bốn năm trước ba đưa mình lên Sài Gòn nhập học", "Mình muốn đứng cạnh ba mẹ chụp một tấm ảnh thật đẹp. Cảm ơn ba mẹ. The best!".

Tên, trường, ngành lấy từ `config.js`: Nhơn, Đại học Công nghiệp TP. Hồ Chí Minh (IUH), Khoa học dữ liệu.

## Em viết thêm

Những câu này không có trong lời anh kể, nhưng cũng không thêm sự việc nào về anh:

- Chuyện gió thổi bay 14 trang sổ trước lễ một ngày, và anh định kẹp thiệp vào cuối sổ: khung truyện của game.
- Câu chốt dưới các trang 3, 5, 7, 8, 9, 10. Các trang còn lại là lời anh.
- Trang 7 đổi từ ngữ chuyên ngành sang lời thường cho ba mẹ, thầy cô ngoài ngành dễ đọc: paper thành "tài liệu", insight thành "hướng mới", model thành "mô hình", cải thiện baseline thành "cải thiện từng chút một".
- Câu mở đầu từng năm ở trang "Đọc câu chuyện" (năm ba có câu giải thích "train" cho ba mẹ, thầy cô ngoài ngành), và câu nối giữa các năm.
- Câu cuối trong hội trường: "Ngày 25/11 mình ra trường, mình muốn có {ban} đứng kế bên."
- Lời NPC: chú bảo vệ, cô bán cơm, bạn cùng trọ, giảng viên, bạn cùng khóa, chú gác cửa. NPC không đại diện cho người thật nào, chỉ nói về trang sổ và đường đi. Riêng "bạn cùng trọ" rủ chơi game, đi xem phim là lấy từ `mems.dorm`; hình nhân vật là nam, em chưa biết hai bạn cùng trọ là nam hay nữ.
- Câu hỏi lưu bút: "Trang cuối này mình để dành cho {ban}. Có kỷ niệm nào giữa {ban} với mình mà mình chưa kể không?…"

Không đưa vào: Mướp, tủ đồ, kho báu. Minigame (05/11, anh yêu cầu thêm): xếp vali kiểu Tetris, đừng tắt đèn, cứu điểm model, TOEIC lấy từ bản game thử; câu đố trang 2, 4, 5 chỉ hỏi điều có trong lời anh kể. Xem `src/so3d/games.js`.

## Thông tin lễ

Anh gửi ngày 04/11/2026: Hội trường E4, 12 Nguyễn Văn Bảo, phường Hạnh Thông, TP. Hồ Chí Minh, link bản đồ https://maps.app.goo.gl/6DHLRXXmnTZYY4YQ6. Thiệp ghi 8h30 sáng theo lời anh (kịch bản của trường: ca sáng phát bằng từ 8h30). Không ghi chỗ ngồi của phụ huynh.

## Cách xem

`npm run dev`, mở trang rồi bấm "Đọc câu chuyện" để đọc liền một mạch. Mỗi câu trong game đọc đúng theo người nhận: bạn bè thấy "mình", thầy cô thấy "em", ba mẹ thấy "con".

## Kéo dài lời trang sổ (05/11/2026, anh yêu cầu "dài hơn, đỡ cụt")

Lấy lại chi tiết có trong lời anh kể nhưng trước đó bị cắt: ăn hàu hải sản, Golden Bakery hôm sau (trang 6), "nói chuyện qua màn hình" lúc học online (trang 4), "một thế giới mới mở ra: từ AI tới những hệ thống phía sau màn hình" (trang 11). Thẻ "Trang cuối" in thêm `ending.letter.body` (vui vì đi hết chặng đường, chụp ảnh với ba mẹ, "the best!"). Trước 15/11/2026 trường này tên là `ending.hallLines`, gồm bốn câu rời; nay viết lại thành một lá thư ngỏ.

Câu cảm xúc / giải thích em viết thêm, không thêm sự việc:
- Trang 1: "Vui vì cuối cùng cũng đậu, buồn vì sắp phải xa nhà…", "coi như lời chào tạm biệt".
- Trang 2: "cái gì cũng lạ", "mà lỡ đi rồi".
- Trang 3: "Lần đầu bước vô trường đại học, mình thấy cái gì cũng mới", "ba vẫn chưa yên tâm về liền".
- Trang 5: "lịch học chẳng ai giống ai", "Căn trọ đó thành đại bản doanh của ba đứa suốt bốn năm".
- Trang 7: "Đâu phải lần nào cũng suôn sẻ", "từng chút, từng chút một".
- Trang 8: giải thích MLOps cho ba mẹ, thầy cô ngoài ngành ("lo cho mô hình từ lúc huấn luyện tới lúc đưa vào chạy thật").
- Trang 9: "hai đứa lại làm khóa luận lần đầu, nên có thầy cô chỉ dẫn là may mắn lắm".
- Trang 10: "Bao nhiêu ngày chọn hướng, bao nhiêu lần train đi train lại, giờ dồn hết vào một buổi".
- Trang 12: "vẫn còn cửa TOEIC chưa qua", "Thi xong bước ra… cứ đinh ninh".

Bản trước khi kéo dài: scratchpad `story-truoc-keo-dai.js`.

## Gọt mạch truyện cho người xem (05/11/2026)

- Trang đầu sổ bỏ câu "gió thổi bay mất 14 trang… thiệp kẹp cuối sổ" vì mảnh giấy ở màn đầu đã nói. Câu mới: "Mời {ban} nhảy vào sổ với {minh}, đi lại một vòng bốn năm, nhặt từng trang về nha."
- Thẻ chương mỗi năm chỉ in `intro` của năm đó. `bridge` không in nữa vì nó kể trước đúng chuyện của trang đầu năm (trang 4, trang 7).
- Intro năm nhất bỏ "100 nghìn" (trang 2 cho đoán giá): "…và chuyến xe đầu tiên lên Sài Gòn với ba."
- Thẻ "Trang cuối" bỏ câu tóm tắt năm tư, chỉ còn thân thư + câu báo đã nhặt đủ trang và mời lật trang cuối (khỏi trùng câu mở của lưu bút). Số trang được lấy tự động từ danh sách ký ức.
