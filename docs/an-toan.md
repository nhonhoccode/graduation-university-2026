# Bảo mật: những gì đang chặn, và chặn bằng cách nào

Ghi lại để lần sau sửa không gỡ nhầm. Mỗi mục đều nói rõ **vì sao** chứ không chỉ *làm gì*.

## 1. Khoá tạm IP khi có người dò hệ thống

Gửi hỏng quá **20 lần trong 10 phút** thì khoá IP **1 giờ**. Hết hạn tự mở, không cần ai gỡ tay —
cố ý vậy, vì khách bị khoá oan mà phải chờ anh gỡ thì coi như mất khách.

Code: `functions/_chan.js`, gắn vào `post()` và `get()` ở `functions/_lib.js` nên **mọi endpoint
đều được bọc**, không phải nhớ gắn từng chỗ. Bảng: `abuse_strikes` + `ip_bans` (migration 0009).

**Chỉ đếm 400/401/403/404.** Khách thật gần như không bao giờ gặp mấy mã này; chúng chỉ xuất hiện
khi ai đó sửa tay nội dung gửi lên, đoán mã thiệp, hay thử mã quản lý.

Ba loại cố ý **không** đếm:

| mã | vì sao bỏ qua |
|---|---|
| `429` | Các trần sẵn có (lưu bút 5/giờ, RSVP 20/giờ, mã quản lý 10 lần sai/15 phút) đã trả 429 rồi. Đếm thêm là phạt chồng. Quan trọng hơn: **anh gõ sai mã quản lý sẽ ăn 10 lần 401 rồi chuyển sang 429** — dừng ở 10, chưa chạm trần 20, nên không tự khoá mình ra khỏi trang quản lý. |
| `409` | Lưu bút gửi lại trùng nội dung. Khách thật gặp. |
| `5xx` | Lỗi của mình, không phải lỗi của khách. |

IP lưu dạng **băm** ở hai bảng này (giống `admin_attempts`, `feedback`), không giữ IP thô.

Khi có người bị khoá, Telegram nhận một tin: lý do, đường dẫn gần nhất, lần thứ mấy, 12 ký tự đầu
của dấu băm. Gửi ngoài đường request (`waitUntil`) nên không làm chậm ai.

**Hỏng cấu hình thì MỞ, không chặn.** Thiếu `IP_SALT` hoặc chưa áp migration 0009 thì không khoá
được ai, nhưng site vẫn chạy. Chọn vậy vì khoá nhầm cả site tệ hơn nhiều so với tạm thời không
cấm được ai.

## 2. Chống clickjacking

| trang | cho nhúng iframe? | vì sao |
|---|---|---|
| `/quan-ly-thiep*` | **không** (`frame-ancestors 'none'` + `X-Frame-Options: DENY`) | Đây là chỗ duy nhất có nút gây hậu quả: xoá thiệp, ẩn lưu bút, dọn lịch sử. Mã quản lý nằm trong `sessionStorage`, nên kẻ xấu nhúng được trang này rồi phủ nút giả lên là thao tác được với phiên đã đăng nhập của anh. |
| `/san-truong*` | **cùng origin** (`frame-ancestors 'self'`) | Chính cuốn sổ nhúng sân trường bằng iframe. `'none'` là hỏng cả hành trình 14 trang. |
| thiệp (`/`, `/m/*`) | **có** | Zalo và Messenger có thể mở link trong khung của app. Siết mà chưa thử trên máy thật là có nguy cơ khách bấm vào thấy trang trắng. Chấp nhận được vì trang thiệp không có nút nào gây hậu quả khi bị lừa bấm. |

## 3. Quyền trình duyệt

`Permissions-Policy` từ chối camera, micro, vị trí, cảm biến, thanh toán, USB, XR. Dự án không
dùng cái nào (đã rà `src/`).

**Cố ý không liệt kê `clipboard-write`**: nút "Sao chép link" ở trang quản lý và nút chia sẻ thiệp
cần nó. Thêm vào danh sách từ chối là hai nút đó chết im lặng.

## 3b. Content-Security-Policy

Siết được chặt vì bản build **không có script nội tuyến, không style nội tuyến trong HTML, không
Worker, không tải gì từ tên miền ngoài** (đã kiểm `dist/`). Đã thử bằng trình duyệt thật trên cả ba
trang: không trang nào vi phạm, mà script từ CDN ngoài thì bị chặn đúng như mong muốn.

```
default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self';
script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; media-src 'self';
connect-src 'self'; worker-src 'self' blob:; frame-src 'self'
```

**Ba chỗ bắt buộc chừa** — gỡ là vỡ tính năng chứ không phải tăng bảo mật:

| chừa gì | ai cần |
|---|---|
| `img-src data:` | GLTFLoader đọc ảnh nhúng dạng `data:` |
| `img-src blob:` | thiệp cá nhân và tệp lịch `.ics` dùng `createObjectURL` |
| `style-src 'unsafe-inline'` | vài chỗ đặt style bằng JS (ô đếm fps, bảng bay) |

`script-src` **không** có `'unsafe-inline'` và **không** có `'unsafe-eval'` — hai thứ này làm CSP
gần như vô nghĩa. `tests/headers.test.mjs` chốt lại cả hai.

`frame-ancestors` cố ý **không** đặt ở khối `/*`: mỗi trang một kiểu (mục 2). Đặt ở đó là trang
thiệp hết nhúng được vào Zalo/Messenger.

## 3c. HSTS

`max-age=15552000` (180 ngày), **không** `includeSubDomains`. Nếu sau này site nằm ở tên miền gốc
thì chỉ thị đó ép **mọi** tên miền con phải có HTTPS hợp lệ — một cái chưa sẵn sàng là chết cả nó.
Khi nào chắc chắn toàn bộ tên miền con đều HTTPS thì thêm vào cũng chưa muộn.

## 3d. Phụ thuộc

`dependencies` **rỗng** — dự án không có thư viện chạy thật nào, mọi thứ đều là công cụ build.
`npm audit --omit=dev` ra **0 lỗ hổng**.

`npm audit` đầy đủ báo 4 mục high, tất cả quy về một cái: `picomatch` ReDoS, đi vào qua cây phụ
thuộc của vite. **Cố ý không vá**, vì ba lẽ:

1. Nó chỉ chạy lúc build, trên các mẫu glob của chính dự án — không có đường cho dữ liệu kẻ xấu vào.
2. Nó không được deploy: `dist/` chỉ có HTML, CSS, JS đã gói và tài sản tĩnh.
3. `npm audit fix --force` **hạ vite từ 8 xuống 6.2.7**. Đổi một rủi ro lý thuyết lấy một bản build
   lùi hai phiên bản lớn là lỗ vốn.

## 3e. Quyền tệp trên máy

`private/` chứa tên khách và thư riêng từng người. Trước đây là `drwxrwxr-x` — **mọi tài khoản trên
máy đọc được**. Đã siết về `drwx------`. `.dev.vars` vốn đã đúng (`-rw-------`).

## 4. Mỗi endpoint phải chốt phương thức

Pages không có `onRequestHead`/`onRequestPut`. Thiếu `export const onRequest` thì phương thức
không khai sẽ **rơi xuống trình phục vụ tệp tĩnh** và trả 200 trong khi `GET` trả 401 — route quản
lý không được phép trả 200 cho phương thức nào cả. Giờ mọi endpoint đều có chốt trả 405.

Còn sót: `HEAD` vẫn rơi xuống trang mặc định của Pages và trả 200. **Không lộ dữ liệu** (HEAD không
có thân, và nội dung trả về là `index.html` chứ không phải dữ liệu quản lý), nên để vậy.

## 5. Những thứ đã có sẵn từ trước

- **Mã quản lý so sánh theo thời gian hằng số** (băm SHA-256 rồi XOR từng byte) — `functions/_admin.js`.
- **Không có `innerHTML` ở bất kỳ đâu.** Mọi dữ liệu khách vào DOM qua `src/ui/dom.js`, luôn thành
  text node. Đây là lý do XSS gần như không có đường vào.
- **Kiểm `Origin` + `sec-fetch-site`** trên `/api/rsvp`, `/api/feedback`, `/api/visits`.
- **Trần ghi** trên `/api/visits` (`sequence ≤ 2000`, 60 phiên/IP/giờ, 2000 phiên/giờ toàn cục).
- **`tools/quan-ly.mjs` kiểm cả `Host` lẫn `Origin`** — chống DNS rebinding đọc `private/guests.json`.
- **Test chặn `dist/` chứa `private/`** hoặc tên khách lọt vào bundle.

## 6. Khi nào phải đổi `INVITATION_ADMIN_TOKEN`

Đổi ngay nếu mã lọt ra chỗ khác: dán nhầm vào chat, ảnh chụp màn hình, hay commit nhầm.

```bash
# sinh mã mới
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Rồi sửa dòng `INVITATION_ADMIN_TOKEN=` trong `.dev.vars`, và nếu đã deploy thì:

```bash
npx wrangler pages secret put INVITATION_ADMIN_TOKEN --project-name duanbimat
```

Mã cũ chết ngay khi secret mới có hiệu lực. Không cần làm gì thêm — mã không được lưu ở đâu khác
ngoài `sessionStorage` của trình duyệt anh, và nó tự mất khi đóng tab.
