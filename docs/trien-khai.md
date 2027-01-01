# Deploy lên Cloudflare Pages — làm theo từng bước

Bản chạy tay, theo đúng thứ tự. Mỗi bước có **cách kiểm** ngay sau đó, để nếu sai thì biết sai ở
đâu chứ không phải dò lại từ đầu.

> **Mọi lệnh trong file này chạy ở thư mục gốc dự án.** Mở terminal thì gõ trước:
>
> ```bash
> cd ~/WorkSpace/filgt/duan
> ```
>
> Đứng ở thư mục cha (`filgt`) sẽ ra `Cannot find module '.../tools/check-content.mjs'` —
> không phải lỗi dự án, chỉ là sai chỗ đứng. Kiểm nhanh: `ls package.json` phải thấy file.

Có hai cách đưa thiệp ra internet. File này nói về **Cloudflare Pages**: luôn online, có CDN, dữ
liệu lưu bút nằm ở Cloudflare. Cách còn lại là chạy Docker trên máy anh rồi mở Cloudflare Tunnel —
xem [chạy Docker](chay-docker.md), nhưng cách đó máy anh phải thức suốt. Code `functions/` giống
nhau ở cả hai cách, đổi cách không phải sửa dòng nào.

---

## Bước 0 — Chốt tên miền trước khi gõ lệnh nào

Đây là quyết định duy nhất không sửa lại được dễ dàng: `SITE_URL` đi vào thẻ xem trước của Zalo và
Messenger, và vào mọi link anh gửi cho khách. Đổi sau khi đã gửi link nghĩa là link cũ chết.

Anh có `kindredlattice.com`. Thông lệ là **để portfolio ở tên miền gốc, thiệp ở một tên miền con**:

| | địa chỉ | ai vào |
|---|---|---|
| portfolio | `kindredlattice.com` | người tuyển dụng |
| thiệp này | `graduation.kindredlattice.com` | khách mời |

Lý do tách: thiệp là việc của một tháng, portfolio thì anh giữ nhiều năm. Để lẫn vào nhau thì sau
lễ tốt nghiệp anh phải đi dọn, mà lúc đó link đã nằm trong tin nhắn của hàng chục người.

Nếu chưa muốn dùng tên miền riêng thì vẫn deploy được ngay với `https://duanbimat.pages.dev`, đổi
sang tên miền riêng sau cũng được — **nhưng** `pages.dev` không bật được luật nén cho mô hình 3D
(bước 8), nên khách sẽ tải thêm 1,6 MB.

**Anh đã chốt `graduation.kindredlattice.com`** (20/11/2026), nên từ đây trở xuống mọi lệnh đều
viết sẵn tên miền đó — anh chép nguyên dòng là được, không phải thay chỗ nào.

---

## Bước 1 — Đăng nhập Cloudflare

Hiện máy anh **chưa đăng nhập** (em đã kiểm: `wrangler whoami` trả "not authenticated").

```bash
npx wrangler login
```

Nó mở trình duyệt để anh bấm cho phép.

**Kiểm:**
```bash
npx wrangler whoami
```
Phải in ra email và Account ID. Còn báo "not authenticated" thì đừng đi tiếp — mọi bước sau đều
cần nó.

---

## Bước 2 — Tạo cơ sở dữ liệu D1

```bash
npx wrangler d1 create duanbimat
```

Lệnh in ra một khối như:

```
[[d1_databases]]
binding = "DB"
database_name = "duanbimat"
database_id = "a1b2c3d4-...-...-...-............"
```

Mở `wrangler.toml`, tìm dòng:

```toml
database_id = "THAY-BANG-D1-DATABASE-ID-THAT"
```

thay bằng `database_id` thật vừa in ra. **Chỉ đổi dòng đó**, giữ nguyên `binding`, `database_name`
và `migrations_dir`.

**Kiểm:**
```bash
node tools/check-content.mjs
```
Trước khi làm bước này nó báo hai lỗi. Sau bước này phải chỉ còn **một** lỗi là `SITE_URL` —
lỗi đó biến mất ở bước 6 vì anh truyền `SITE_URL` ngay trên dòng lệnh.

---

## Bước 3 — Tạo dự án Pages

```bash
npx wrangler pages project create duanbimat --production-branch main
```

Nếu nó báo tên đã tồn tại thì bỏ qua, dự án đã có sẵn.

---

## Bước 4 — Nạp bốn mã bí mật lên Cloudflare

`.dev.vars` trên máy anh chỉ dùng khi chạy thử ở máy. Bản trên mạng đọc secret của Cloudflare, nên
phải nạp riêng. Em đã kiểm: cả bốn mã đều đã có trong `.dev.vars`.

### Cách nhanh — một lệnh, nạp cả bốn

`wrangler pages secret bulk` đọc được thẳng định dạng `KEY=VALUE` của `.dev.vars`:

```bash
cd ~/WorkSpace/filgt/duan
npx wrangler pages secret bulk .dev.vars --project-name duanbimat
```

Cách này hơn dán tay ở chỗ **không giá trị nào hiện lên màn hình hay vào lịch sử terminal**, và
không bị lỗi dán thiếu một ký tự — sai một ký tự ở `INVITATION_ADMIN_TOKEN` thì anh nhận 401 mãi
mà không hiểu vì sao.

Nó nạp **mọi khoá có trong file**. File của anh đang có đúng bốn khoá, cả bốn đều cần lên
Cloudflare, nên dùng được. Sau này thêm biến chỉ dành cho máy ở nhà vào `.dev.vars` thì đừng dùng
lệnh này nữa, quay lại cách dán tay bên dưới.

### Cách dán tay — khi chỉ muốn đổi một mã

Hai mã **bắt buộc**:

```bash
npx wrangler pages secret put INVITATION_ADMIN_TOKEN --project-name duanbimat
npx wrangler pages secret put IP_SALT --project-name duanbimat
```

Lệnh sẽ hỏi giá trị — dán đúng giá trị đang có trong `.dev.vars` (mở file đó ra xem, đừng gõ lại
bằng tay). Nếu muốn dùng mã khác thì sinh mã mới:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Vì sao phải dài và ngẫu nhiên: trần chống dò là 10 lần sai mỗi 15 phút **cho từng IP**, nên người
có nhiều IP vẫn thử được rất nhiều lần. Mã tự nghĩ kiểu `nhon2026` là đoán ra.

Thiếu `INVITATION_ADMIN_TOKEN` → `/quan-ly-thiep` trả 503, anh không mở được trang quản lý.
Thiếu `IP_SALT` → `/api/feedback` và `/api/visits` trả 503, khách không gửi được lưu bút.

Hai mã Telegram (không bắt buộc, nhưng nên có — không thì anh chỉ biết có lưu bút khi tự vào xem):

```bash
npx wrangler pages secret put TELEGRAM_BOT_TOKEN --project-name duanbimat
npx wrangler pages secret put TELEGRAM_CHAT_ID --project-name duanbimat
```

Chưa có bot thì xem [bước lập bot](luu-but-telegram.md): nhắn `/newbot` cho
[@BotFather](https://t.me/BotFather), bấm **Start** với bot vừa tạo, dán token vào `.dev.vars` rồi
chạy `node tools/telegram-setup.mjs` để nó tự lấy Chat ID.

**Kiểm:**
```bash
npx wrangler pages secret list --project-name duanbimat
```
Phải thấy đủ bốn tên. Lệnh chỉ in **tên**, không in giá trị — đúng như vậy.

---

## Bước 5 — Danh sách khách (bỏ qua được)

Mặc định là **một link chung cho mọi người**: `https://graduation.kindredlattice.com/`. Ai mở
cũng thấy cuốn sổ, đi được sân trường, xem thiệp, gửi lưu bút. Hiện anh **chưa có**
`private/guests.json`, tức đang ở chế độ này — hoàn toàn dùng được.

Chỉ cần link riêng khi anh muốn một người có thư riêng hoặc phiếu "sẽ tới / bận" riêng:

```bash
cd ~/WorkSpace/filgt/duan
SITE_URL=https://graduation.kindredlattice.com npm run quan-ly     # mở http://127.0.0.1:5199
```

**Phải có `SITE_URL` ngay ở dòng này.** Trang quản lý dựng link bằng biến đó. Chạy trần
`npm run quan-ly` thì `private/links.csv` ra `/m/abc1234567/` — thiếu hẳn tên miền, dán vào tin
nhắn là link chết, mà nhìn thoáng qua trông vẫn như link thật.

- Điền: Tên, Nhóm (Bạn bè / Thầy cô / Gia đình), cách anh gọi họ, cách anh xưng, dòng nhắn riêng.
- Bấm **Lưu và build** → mỗi khách có link `/m/<mã>/`, hiện ngay dưới tên. Danh sách cũng ra
  `private/links.csv` (mở được bằng Excel, đã có BOM nên không lỗi tiếng Việt).
- **Đừng xoá rồi tạo lại một khách đã nhận link**: mã đổi là link cũ chết, mà anh không biết ai đã
  mở rồi.
- Thư riêng (`letter`) và ảnh riêng (`photos`, đặt ở `private/photos/<id>/`) sửa tay trong
  `private/guests.json`; trang quản lý giữ nguyên hai trường này.

**"Lưu và build" chỉ dựng ở máy, chưa đưa lên mạng.** Trang `/m/<mã>/` sinh ra trong `dist/`
lúc build, nên gửi link cho khách trước khi deploy thì họ gặp 404. Làm xong danh sách phải chạy
lại bước 6:

```bash
cd ~/WorkSpace/filgt/duan
SITE_URL=https://graduation.kindredlattice.com npm run deploy
```

Kiểm bằng chính link trong `private/links.csv` — mở thử một cái, phải thấy tên khách đó.

---

## Bước 6 — Deploy

```bash
SITE_URL=https://graduation.kindredlattice.com npm run deploy
```

Lệnh này làm bốn việc, theo thứ tự:

1. `tools/check-content.mjs` — **chặn** nếu nội dung còn dấu `[MẪU]`, thiếu `SITE_URL`, hoặc
   `database_id` chưa thật. Đây là chốt cuối để khách không thấy link hỏng ở thư cuối sổ.
2. `npm run build` — sinh `dist/`, kèm `/m/<mã>/` cho từng khách nếu có danh sách.
3. `wrangler d1 migrations apply duanbimat --remote` — áp cả 9 migration. **Phải có bước này**,
   không thì bảng `visit_sessions` và `ip_bans` chưa tồn tại và API trả 500.
4. `wrangler pages deploy dist`.

Dừng ở bước nào thì sửa bước đó rồi chạy lại cả lệnh — nó chạy lại được nhiều lần, không hỏng gì.

Xong, nó in ra một địa chỉ `https://<băm>.duanbimat.pages.dev`. Mở thử ngay.

---

## Bước 7 — Gắn tên miền riêng

Làm trên web, vì bước này cần sửa DNS:

1. `dash.cloudflare.com` → **Workers & Pages** → **duanbimat** → tab **Custom domains**.
2. **Set up a domain** → nhập `graduation.kindredlattice.com`.
3. Cloudflare tự thêm bản ghi CNAME nếu `kindredlattice.com` đã trỏ nameserver về Cloudflare. Chưa
   trỏ thì phải làm việc đó trước ở **Websites** → Add a site.
4. Chờ chứng chỉ HTTPS được cấp (thường vài phút, có thể tới 15).

**Kiểm:**
```bash
curl -sI https://graduation.kindredlattice.com | head -1
curl -sI https://graduation.kindredlattice.com/san-truong | grep -i content-security-policy
```
Dòng đầu phải là `HTTP/2 200`. Dòng sau phải có `frame-ancestors 'self'` — nếu không thấy header
nào thì `_headers` chưa được áp, kiểm lại là `dist/_headers` có nằm trong bản deploy.

Sau khi có tên miền riêng, **deploy lại một lần** với `SITE_URL` đúng tên miền đó, để thẻ xem
trước trên Zalo/Messenger trỏ đúng:

```bash
SITE_URL=https://graduation.kindredlattice.com npm run deploy
```

---

## Bước 8 — Bật nén cho mô hình 3D (một luật, miễn phí, đáng làm nhất)

Sân trường có **54 tệp `.glb`, tổng 2,18 MB**. Cloudflare **không nén `.glb`** vì kiểu
`model/gltf-binary` không nằm trong [danh sách nén mặc định](https://developers.cloudflare.com/speed/optimization/content/compression/).
Mà mấy tệp này nén rất tốt — em đo trên chính bản build:

```
2,18 MB  →  0,58 MB khi nén   (giảm 73%)
```

Tức một luật này tiết kiệm **1,6 MB mỗi lần khách mở sân trường lần đầu**.

1. `dash.cloudflare.com` → chọn `kindredlattice.com` → **Rules** → **Overview** →
   **Create rule** → **Compression Rule**.
   Đừng tìm mục "Compression Rules" riêng trong menu trái — Cloudflare đã bỏ nó, giờ mọi loại
   luật đều tạo từ trang **Overview**.
2. Điều kiện: **File extension** `equals` `glb` — gõ `glb`, **không** có dấu chấm.
3. Hành động: chọn **Brotli** (hoặc Zstandard).
4. Deploy luật.

Gói **Free dùng được**, hạn mức 10 luật, anh chỉ cần 1.

**Kiểm:**
```bash
curl -sI -H 'Accept-Encoding: br' https://graduation.kindredlattice.com/models/map/pigeon.glb | grep -i "content-encoding\|content-length"
```
Phải thấy `content-encoding: br`. Không thấy thì luật chưa ăn — kiểm lại điều kiện là `glb` chứ
không phải `.glb`.

**Chỉ làm được với tên miền riêng.** Compression Rules gắn với một zone, mà `duanbimat.pages.dev`
không phải zone của anh.

---

## Bước 9 — Kiểm sau khi deploy

Mở trên **điện thoại thật**, không chỉ trên laptop — khách của anh gần như toàn bộ mở link trong
trình duyệt nhúng của Zalo hoặc Messenger.

| việc | mong đợi |
|---|---|
| Mở `https://graduation.kindredlattice.com` | thấy bìa cuốn sổ, không lỗi |
| Đi hết 14 trang, mở sân trường | map Noel, có tuyết, có nhạc sau khi chạm lần đầu |
| Bấm nút `♪` | nhạc tắt được |
| Vào hội trường E4 | nhạc tự hạ xuống để nhường giọng đọc |
| Gửi một lưu bút thử | Telegram có tin báo |
| Mở `/quan-ly-thiep` | đòi mã; dán mã vào thì thấy lưu bút vừa gửi |
| Mở `/map-mock` (đường cũ) | tự chuyển sang `/san-truong`, **không** 404 |
| Dán link vào Zalo cho chính mình | thẻ xem trước có ảnh thiệp |

Và hai lệnh:

```bash
npm run responses     # in bảng toàn bộ RSVP và lưu bút
npm run qa:mobile -- --url https://graduation.kindredlattice.com   # đo lại ở 3 cỡ điện thoại
```

---

## Khi có gì sai

| hiện tượng | nguyên nhân gần như chắc chắn |
|---|---|
| API trả **500**, log nói `no such table` | migration chưa áp. Chạy `npx wrangler d1 migrations apply duanbimat --remote` |
| `/quan-ly-thiep` trả **503** | thiếu secret `INVITATION_ADMIN_TOKEN` trên Cloudflare (nạp vào `.dev.vars` là **không** đủ) |
| Gửi lưu bút trả **503** | thiếu secret `IP_SALT` |
| Gửi lưu bút trả **403** | gọi từ tên miền khác. Đúng như thiết kế — kiểm `Origin` ở `functions/_lib.js` |
| Trả **429** "tạm khoá địa chỉ này" | chính anh vừa gửi quá 20 request hỏng trong 10 phút. Tự mở lại sau 1 giờ, hoặc xoá dòng trong bảng `ip_bans` |
| Zalo không hiện ảnh xem trước | deploy mà thiếu `SITE_URL`, nên `og:image` là đường dẫn tương đối. Deploy lại kèm `SITE_URL` |
| Sân trường tải chậm, mô hình 3D lâu | chưa làm bước 8 |
| `deploy` dừng ngay, nói còn `[MẪU]` | còn ô nội dung chưa điền trong `src/content/story.js` |

Chi tiết các ngưỡng chống lạm dụng và lý do từng con số: [bảo mật](an-toan.md).
Hạn lưu lịch sử lượt xem (mặc định 90 ngày, đổi được): [thống kê lượt xem](thong-ke-luot-xem.md).
