# Âm thanh lễ tốt nghiệp

## Bản thu giọng đọc

Nội dung giọng đọc nằm trong [loi-chuc-tot-nghiep.txt](loi-chuc-tot-nghiep.txt). Bản thu hiện tại do Nhơn cung cấp từ `soundTotNghiep.wav`, dài 19,91 giây, mono PCM 16 bit, 48 kHz. Bản gốc được sao chép nguyên vẹn vào `public/audio/chuc-mung-tot-nghiep.wav`.

### Định dạng và dung lượng

`site.ceremony.voiceSrc` là **danh sách theo thứ tự ưu tiên**, không phải một chuỗi: `decode()` trong
`src/ui/ceremony-audio.js` thử từng nguồn, dùng bản đầu tiên giải mã được.

| Tệp | Dung lượng | Dùng khi |
| --- | --- | --- |
| `chuc-mung-tot-nghiep.m4a` | 247 KB | Mặc định. AAC 96 kbps mono, dựng từ WAV gốc bằng ffmpeg |
| `chuc-mung-tot-nghiep.wav` | 1,9 MB | Dự phòng khi trình duyệt không giải mã được AAC (ví dụ Firefox trên Linux thiếu codec hệ thống) |
| `vo-tay.m4a` | 74 KB | Mặc định. AAC 64 kbps mono |
| `vo-tay.wav` | 345 KB | Dự phòng |

Hai bản của mỗi tệp dài đúng bằng nhau (giọng đọc 19,91 giây, vỗ tay 8,00 giây) nên mọi mốc hoạt cảnh
trong `ceremony-timeline.js` giữ nguyên. Khách mở bằng 4G gần như luôn nhận bản `.m4a`, nhẹ hơn 7,6 lần.
Lệnh dựng lại khi thay bản thu mới:

```
ffmpeg -y -i public/audio/chuc-mung-tot-nghiep.wav -c:a aac -b:a 96k -ac 1 -movflags +faststart public/audio/chuc-mung-tot-nghiep.m4a
```

Máy không có ffmpeg hệ thống thì dùng tạm bản tải qua npm, không cần `sudo` và không thêm dependency
vào dự án: `npm install ffmpeg-static --no-save --prefix /tmp/ff`, binary ở
`/tmp/ff/node_modules/ffmpeg-static/ffmpeg`. Nếu không nén được, cứ xoá hai tệp `.m4a` đi: code tự dùng WAV.

`site.ceremony.voiceSrc` trong `src/content/story.js` trỏ đến `/audio/chuc-mung-tot-nghiep.m4a`, dự phòng `/audio/chuc-mung-tot-nghiep.wav`. Bản thu được tải trước khi bắt đầu lễ, rồi phát cùng đoạn đi từ hàng ghế lên sân khấu. Tiếng vỗ tay giảm xuống 18% khi có giọng đọc. Nếu thay bản thu sau này, thay file hoặc đổi đường dẫn này, cập nhật `voiceDuration` / `voiceAwardAt` rồi build lại. Khi không tải được file, dùng giọng tiếng Việt của thiết bị nếu có; thiết bị không có giọng tiếng Việt vẫn phát vỗ tay và hiển thị lời chúc trên sân khấu.

Người được xướng danh luôn là chủ cuốn sổ (`site.owner.name`); ô cho khách tự nhập tên đã bỏ, vì đây là lễ tốt nghiệp của Nhơn chứ không phải của khách. Nhánh đọc bằng giọng tiếng Việt của thiết bị vẫn giữ, nhưng giờ chỉ dùng khi không tải được bản thu.

## Thời điểm và điều khiển

Lời chúc bắt đầu khi Nhơn còn ở lối đi giữa hàng ghế. Hoạt cảnh nhận mốc bắt đầu và thời lượng từ trình phát âm thanh trên trang cha để không phụ thuộc thời gian tải iframe. Nhân vật đi dọc thảm, bước qua bốn bậc có độ cao khớp sân khấu, tiến tới người trao rồi nhận bằng. Máy quay có góc riêng cho lối đi, bậc thang, trao bằng và khán giả.

Với file hiện tại, bằng vào tay ở giây 15,9, sau khoảng nghỉ 15,3–15,9 giây và trước câu mời vỗ tay cuối bản thu. Tiếng vỗ tay, bốn vòi pháo giấy, hai vòi tia vàng và ba chùm pháo sáng phát ở mốc này; voice tiếp tục liền mạch. Các chùm sáng bung lần lượt trong hơn một giây đầu, sau đó giấy và ruy băng rơi rộng quanh sân khấu. Cảnh giữ lại đến hết bản thu gần 20 giây rồi mới mở popup. Nút “Bỏ qua phần lễ” cho xem ngay kỷ vật và dừng âm thanh. Khi bật lại âm thanh trong buổi lễ, bản thu tiếp tục từ đúng vị trí của hoạt cảnh.

Âm thanh được mở từ thao tác bấm vào E4 trên trang thiệp. Cảnh nhúng gửi lệnh đến trang cha bằng cầu nối kiểm tra origin và đúng iframe. Nút “Âm thanh: Bật/Tắt” có cả trong hội trường và popup. Nếu trình duyệt chặn phát, nút đổi thành “Bật âm thanh”; bấm để nghe tiếp từ vị trí hiện tại. Lựa chọn tắt được nhớ trong tab. Rời lễ, mở sổ hoặc ẩn tab thì dừng âm thanh. Reduced motion vẫn đi đủ lối đi, bậc thang và trao bằng theo voice; giữ góc máy đứng yên và pháo giấy tĩnh. Popup mở sau buổi lễ hoặc khi khách bấm “Bỏ qua phần lễ”. Nút “Xem lại lễ nhận bằng” trong popup chạy lại cả hoạt cảnh và bản thu từ đầu.

## Nguồn tiếng vỗ tay

- Tác giả: Amada44.
- Tác phẩm: [Sound Effects - Applause after a concert](https://commons.wikimedia.org/wiki/File:Sound_Effects_-_Applause_after_a_concert.ogg).
- Giấy phép: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- File dùng trong dự án: `public/audio/vo-tay.wav`, trích từ giây 2–10, chuyển mono PCM 22.05 kHz, thêm fade đầu/cuối, khoảng 345 KiB; kèm bản `vo-tay.m4a` (AAC 64 kbps, 74 KiB) được dùng trước. Tải từ máy chủ của dự án khi chuẩn bị lễ.
- Hiệu ứng tạo trong mã nguồn: desktop có 840 mảnh giấy, 48 dải ruy băng và 720 tia sáng; thiết bị cảm ứng dùng 520 / 32 / 460. Dùng hai instanced mesh, một tập điểm sáng với texture gradient 48px tạo trong canvas và một tập vệt sáng, tổng cộng bốn lượt vẽ. Không thêm bóng đổ, thư viện hoặc hậu kỳ bloom. Chỉ cập nhật trong khoảng 5,2 giây sau lúc nhận bằng.
- Reduced motion dùng 180 mảnh giấy, 18 dải ruy băng và 240 tia sáng trải rộng trên sân khấu, dựng một lần rồi giữ tĩnh. Giữ rõ khuôn mặt và tấm bằng ở phía trước các hiệu ứng.

Tham khảo cách xử lý thao tác mở âm thanh và trường hợp trình duyệt chặn: [MDN autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).
