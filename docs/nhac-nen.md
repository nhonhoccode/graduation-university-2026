# Nhạc nền sân trường

Bản thu `public/audio/nhac-noel.m4a`, 1,0 MB, dài 100 giây, lặp lại với 5 giây nghỉ giữa hai lượt.

## Bài gì, của ai, dùng được không

| | |
|---|---|
| Tên | **Jingle Bells** (bản 120 nhịp/phút) |
| Tác giả bản phối | Kevin MacLeod — [incompetech.com](https://incompetech.com/) |
| Nhạc cụ | Piano, chuông gõ (glockenspiel), celesta |
| Giấy phép | [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Giai điệu gốc | James Lord Pierpont, 1857 — đã thuộc phạm vi công cộng |

**CC BY 3.0 bắt buộc ghi công.** Chỗ ghi nằm trong `san-truong.html`, khối
`<details class="asset-credit">` — cùng chỗ với nguồn mô hình 3D. Đổi sang bài khác thì **phải**
sửa dòng đó theo, không thì đang dùng sai giấy phép.

Chọn bản này vì ba lẽ: nhanh và nảy (120 nhịp/phút, tác giả ghi "bouncy, bright, uplifting"),
chơi bằng chuông gõ và celesta nên hợp với chất hộp nhạc cảnh tuyết, và dài 1 phút 42 — đủ để
không nghe ra là đang lặp, mà vẫn nhẹ tệp.

## Làm lại y hệt

Máy không có `ffmpeg`, nhưng có `gstreamer` với đủ bộ giải mã và mã hoá.

```bash
# 1. Lấy danh mục rồi tìm bài. Nhóm thể loại "9" là Holiday.
curl -sS -o /tmp/pieces.json https://incompetech.com/music/royalty-free/pieces.json

# 2. Tải bản gốc (3,99 MB, 320 kbps). Tên tệp là "Jingle Bells 3.mp3" chứ không phải
#    "Jingle Bells.mp3" — tên sau là bản 90 nhịp/phút, chậm hơn, dàn kèn sáo.
curl -sS -o /tmp/goc.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jingle%20Bells%203.mp3"

# 3. Giải mã ra WAV để cắt được bằng tay.
gst-launch-1.0 -q filesrc location=/tmp/goc.mp3 ! decodebin ! audioconvert ! audioresample \
  ! audio/x-raw,format=S16LE,rate=44100,channels=2 ! wavenc ! filesink location=/tmp/day.wav

# 4. Cắt lặng cuối (xem mục dưới), rồi mã hoá lại.
gst-launch-1.0 -q filesrc location=/tmp/cat.wav ! decodebin ! audioconvert ! audioresample \
  ! audio/x-raw,rate=44100,channels=2 ! avenc_aac bitrate=80000 ! mp4mux \
  ! filesink location=public/audio/nhac-noel.m4a

# 5. Kiểm.
node tools/soi-nhac.mjs public/audio/nhac-noel.m4a
```

### Vì sao `avenc_aac` chứ không phải `voaacenc`

Máy có cả hai. `voaacenc` ở 64 kbps cho ra 903 KB, nhẹ hơn 100 KB — nhưng nó là bộ mã hoá yếu,
mà tiếng chuông gõ lại toàn âm bật nhanh, đúng thứ bị nhoè trước tiên khi bitrate thấp. Trả thêm
100 KB để tiếng chuông còn sắc là đáng.

### Vì sao phải cắt đuôi

Bản tải về dài 102,08 giây nhưng **1,84 giây cuối là lặng**. Cứ mỗi vòng lặp là hụt gần hai giây,
nghe như trang bị đơ. Cắt tới mẫu cuối còn trên −50 dBFS, rồi vuốt nhỏ 80 ms để chỗ nối không
kêu "tách".

Đo trước và sau:

```
trước:  102,08s   lặng cuối 1,84s
sau:    100,47s   lặng cuối 0,23s
```

## Âm lượng đặt ở đâu

`src/san-truong/nhac-nen.js`, hằng `AM_LUONG = 0.3`.

Con số này tính ra chứ không chỉnh mò: bản thu có mức trung bình **−14,2 dBFS**, nhân 0,3 là
hạ 10,5 dB, còn khoảng **−25 dBFS** — nghe rõ là có nhạc nhưng vẫn nằm sau cảnh. Đo lại bất cứ
lúc nào bằng `node tools/soi-nhac.mjs`.

Vào hội trường E4 thì tự hạ còn 12% để nhường giọng đọc và tiếng vỗ tay.

## Khi tệp tải lỗi

`src/san-truong/hop-nhac.js` là **đường lùi**: hộp nhạc dựng bằng Web Audio, chơi cùng giai điệu
"Jingle Bells", nặng 0 byte. Mạng yếu hay trình duyệt không giải mã được AAC thì khách vẫn có
nhạc thay vì im lặng.

Nghe thử đường lùi mà không cần mở cả trang 3D:

```bash
node tools/nghe-thu-nhac.mjs        # ghi ra /tmp/nhac-nen-thu.wav
```

Giai điệu của nó được `tests/nhac.test.mjs` canh từng nốt — chuỗi nốt chép từ các bản dạy đàn
phổ thông, vì lần đầu dựng bài này đã thừa hẳn một nốt ở câu "one-horse open sleigh".

## Đổi sang bài khác

1. Chọn bài trong danh mục, ưu tiên nhóm Holiday và tốc độ ≥ 100 nhịp/phút.
2. Chạy lại các lệnh ở trên.
3. `node tools/soi-nhac.mjs` — nếu lặng cuối > 0,5 giây thì phải cắt.
4. Tính lại `AM_LUONG` từ mức trung bình đo được.
5. **Sửa dòng ghi công trong `san-truong.html`.**
