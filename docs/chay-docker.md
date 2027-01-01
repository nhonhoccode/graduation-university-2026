# Chạy trên máy anh bằng Docker + Cloudflare Tunnel

Cách thứ hai để mở thiệp ra internet, thay cho Cloudflare Pages. Toàn bộ `functions/` **không sửa một dòng**: container vẫn chạy `wrangler pages dev`, tức vẫn runtime `workerd` thật và vẫn binding D1 thật (bản local, một file SQLite). Muốn quay về Pages thì chỉ đổi lệnh, không đổi code.

## Trước khi đọc tiếp — cái giá của cách này

| | Cloudflare Pages | Docker trên máy anh |
|---|---|---|
| Máy anh ngủ / mất mạng | thiệp vẫn mở được | **link chết** |
| Dữ liệu lưu bút | D1 của Cloudflare, có bản sao | **chỉ nằm trong ổ máy anh** |
| Tốc độ với khách ở xa | CDN gần họ | mọi request chạy về nhà anh |
| Hostname cố định | có sẵn `duanbimat.pages.dev` | cần tên miền, xem mục 3 |

Khách mở thiệp rải rác nhiều tuần, có người mở lúc nửa đêm. Nếu chọn cách này thì nhớ **chạy `npm run docker:sao-luu` định kỳ** (mục 5).

## 1. Chuẩn bị

Cần `.dev.vars` ở gốc dự án (đã có trong `.gitignore`, không bao giờ vào ảnh Docker — compose mount read-only):

```
INVITATION_ADMIN_TOKEN=<chuỗi dài ngẫu nhiên>
IP_SALT=<chuỗi dài ngẫu nhiên>
TELEGRAM_BOT_TOKEN=<không bắt buộc>
TELEGRAM_CHAT_ID=<không bắt buộc>
```

Thiếu `IP_SALT` thì `/api/feedback` và `/api/visits` trả 503. Thiếu `INVITATION_ADMIN_TOKEN` thì `/quan-ly-thiep.html` không mở được. Container in cảnh báo lúc khởi động nếu không thấy file.

`wrangler.toml` **không cần** `database_id` thật: D1 local không dùng tới nó.

## 2. Dựng và chạy

```
npm run build          # sinh dist/ (gồm /m/<mã>/ cho từng khách)
npm run docker:build   # ~2 phút lần đầu
npm run docker:up
npm run docker:log     # Ctrl-C để thoát, container vẫn chạy
```

`docker:build` chạy `tools/check-content.mjs --chi-noi-dung` trước, nên nó **từ chối build khi `story.js` còn `[MẪU]`**. Cần thế: ba ô trong `ending.contact` nếu còn dấu mẫu thì khách sẽ thấy đúng ba cái link hỏng ở thư cuối sổ — `zalo.me/0900000000`, `mailto:ten-that@gmail.com`, và một domain không tồn tại. Cờ `--chi-noi-dung` bỏ qua `SITE_URL` và `database_id` vì đường Docker không dùng tới.

Mở `http://127.0.0.1:8788`. Cổng chỉ mở trên `127.0.0.1`, không hở ra mạng LAN — ống tunnel đi vào qua mạng nội bộ của compose.

Dừng: `npm run docker:down`. Lệnh này **không** mất dữ liệu (volume có tên). Chỉ `docker compose down -v` mới xoá.

## 3. Mở ra internet — chọn một trong hai ống

### Ống nhanh (thử, không cần tài khoản)

```
docker compose --profile nhanh up -d
docker compose logs ong-nhanh | grep trycloudflare
```

Ra một URL `https://<bốn-từ-ngẫu-nhiên>.trycloudflare.com`. Chờ thêm chừng 15 giây sau khi URL hiện ra thì ống mới thông hẳn.

**URL này đổi mỗi lần khởi động lại.** Chỉ dùng để thử trên điện thoại, đừng gửi cho khách.

### Ống có tên (dùng thật, hostname cố định)

Cần một tên miền đã trỏ nameserver về Cloudflare. Tên miền rẻ nhất cũng mất tiền — nếu anh không mua thì cách này không chạy được, và `*.pages.dev` thì không dùng cho tunnel được.

1. `dash.cloudflare.com` → **Zero Trust** → Networks → **Tunnels** → Create a tunnel → chọn **Cloudflared**.
2. Đặt tên, copy **token** (chuỗi dài bắt đầu bằng `ey...`).
3. Trong tab **Public Hostname**, thêm: hostname `thiep.<ten-mien-cua-anh>`, service `HTTP`, URL `thiep:8788`.
4. Chạy:
   ```
   CLOUDFLARED_TOKEN=ey... docker compose --profile ten-mien up -d
   ```

Token truyền qua biến môi trường chứ không nằm trong `command`, nên không hiện ra ở `docker ps`. Đừng commit nó.

Xong thì đặt `SITE_URL=https://thiep.<ten-mien-cua-anh>` khi build để `og.png` và link chia sẻ trỏ đúng.

## 4. Thêm khách sau khi đã chạy

`dist/`, `functions/` và `migrations/` đều được mount từ máy vào container, nên **không phải build
lại ảnh Docker** khi sửa nội dung, sửa endpoint hay thêm migration. Không mount ba thư mục này thì
container lặng lẽ chạy bản cũ mà không có dấu hiệu gì — thêm migration xong vẫn thấy
"No migrations to apply", sửa endpoint xong vẫn thấy hành vi cũ.

```
npm run quan-ly     # thêm khách → bấm "Lưu và build"
```

Link `/m/<mã>/` mới có hiệu lực ngay. Chỉ khi sửa code trong `functions/` thì mới cần `npm run docker:build && npm run docker:up`.

## 5. Sao lưu — đừng bỏ qua mục này

Lưu bút, RSVP, danh sách thiệp, thống kê: tất cả nằm trong volume `duanbimat_d1`. Ổ chết là mất hết.

```
npm run docker:sao-luu
```

Ra `private/d1-<ngày>-<giờ>.tar.gz`. `private/` đã trong `.gitignore`. Chép file đó ra chỗ khác (Drive, USB) — để cùng một ổ thì sao lưu vô nghĩa.

Phục hồi:

```
npm run docker:down
docker run --rm -v duanbimat_d1:/d1 -v "$PWD/private":/vao alpine \
  sh -c 'rm -rf /d1/* && tar xzf /vao/d1-<ngày>-<giờ>.tar.gz -C /d1'
npm run docker:up
```

## 6. Những chỗ khác với Cloudflare Pages

Đã kiểm thật, chạy được bình thường: D1 đọc ghi, lưu bút, RSVP, thống kê, `/quan-ly-thiep.html` vẫn đòi mã (401 khi không có), chặn gọi từ trang khác (403), header `nosniff` và `Referrer-Policy` còn nguyên, IP khách qua tunnel là **IP thật** (`CF-Connecting-IP` được cloudflared chuyển tiếp), `country` cũng đúng.

Khác thật sự:

- **Worker chạy lại hàng đợi Telegram không có.** Trên Cloudflare, `wrangler.telegram.toml` chạy cron mỗi phút để gửi lại tin thất bại. Ở Docker không có cron trigger. Đường gửi chính vẫn hoạt động (`functions/api/feedback.js` gọi `flushFeedbackNotifications` ngay trong request). Nếu lần gửi đầu thất bại, tin nằm trong hàng đợi và được gửi lại khi **có người gửi lưu bút tiếp** (mỗi lần dọn tối đa 3 tin), hoặc anh bấm gửi lại ở `/quan-ly-thiep.html`.
- **`wrangler pages dev` là dev server**, không phải máy chủ dựng cho production. Với trăm khách thì thừa sức, nhưng nó không có CDN cache: mỗi lần khách mở là tải thật từ máy anh, kể cả ảnh và file `.glb` của sân trường 3D (nặng nhất trong cả dự án).
- **`308` ở `/san-truong.html`** chuyển sang `/san-truong` — đúng nét của Pages, không phải lỗi.
- Hạn mức D1 100.000 lượt ghi/ngày **không còn áp dụng** (SQLite trên máy anh). Trần `sequence` và các trần chống lạm dụng trong `functions/api/visits.js` thì vẫn nên giữ, vì giờ hết hạn mức nghĩa là hết dung lượng ổ.

## 7. Ảnh Docker có gì, không có gì

- **Không có** `private/guests.json` (thư riêng từng khách). Nó chỉ vào tầng `build` để sinh `/m/<mã>/`, tầng chạy không chép.
- **Không có** `.dev.vars`. Chỉ mount read-only lúc chạy.
- Base `node:24-slim`, **không dùng alpine**: `workerd` chỉ có bản glibc.
- Có cài `ca-certificates`. Thiếu nó `workerd` chết ngay lúc khởi động và không gọi được `api.telegram.org`.
- Ảnh **723 MB**. Phần lớn là `workerd` + `@cloudflare` (281 MB nhị phân runtime, bắt buộc). `node_modules` chép nguyên từ tầng build nên đúng y lockfile. Hai chỗ đã cắt: `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` (−400 MB trình duyệt test) và dùng `COPY --chown` thay cho `chown -R /app` (−444 MB, vì `chown -R` viết lại cả `node_modules` thành một tầng mới).
