# Hợp đồng kiến trúc

Tài liệu kiến trúc của bản Phaser 2D ban đầu. Trang đang chạy hiện dùng `index.html` → `src/so3d/main.js` với cuốn sổ 3D và 14 trang ký ức. Đọc `DESIGN.md` phần “Trải nghiệm bản 3D hiện tại” trước khi sửa giao diện đang chạy; các quy tắc Phaser và bộ đếm 12 trang bên dưới là tư liệu cũ.

## Sản phẩm

Web cá nhân kể 4 năm đại học bằng game pixel 2D đi dạo trong trường, kết thúc bằng thiệp mời lễ tốt nghiệp ngày **25/11/2026** và phần gửi feedback.

- Khách cụ thể: link riêng `/m/<token>/`, có xưng hô riêng, thư riêng, ảnh riêng, RSVP.
- Khách vãng lai: `/`, thiệp chung, có giờ và địa điểm thật, gửi được feedback, không có RSVP.
- Người xem chủ yếu mở bằng điện thoại dọc, qua trình duyệt nhúng trong Zalo/Messenger. Có cả người lớn tuổi không chơi game.

## Luật không được phá

1. **Thiệp luôn tới được:** nút "Xem thiệp ngay" có ở mọi màn hình kể cả khi game đang chạy. Thiệp, feedback và trang "Đọc câu chuyện" là HTML thuần, không phụ thuộc Phaser hay WebGL.
2. **Engine 3D nạp lười:** `src/so3d/main.js` chỉ `await import('./three.module.min.js')` sau khi thiệp đã hiện và bấm được. Mở thiệp không tải three.js (khoảng 640 KB). Import động hỏng thì rơi về `plainInvite()`. Bản Phaser cũ cũng theo luật này; xem `attic/README.md`.
3. **Chữ đọc được là HTML đè lên canvas**, không vẽ chữ tiếng Việt trong canvas. Thân bài tối thiểu 16px.
4. **Không có danh sách khách trong bundle JS.** Dữ liệu khách chỉ nằm trong đúng trang của khách đó. Token ngẫu nhiên, không suy ra được từ tên. `private/` không bao giờ được copy vào `dist/`.
5. **Không bịa kỷ niệm thật.** Sự thật chỉ lấy từ lời kể của chủ dự án (`nhons_journey_mvp.zip`, 04/11/2026), đối chiếu từng trang ở `docs/doi-chieu-truyen.md`. Thông tin chưa có (giờ, hội trường, địa chỉ, bản đồ) mang dấu `[MẪU]`, build in cảnh báo nếu còn sót. Lời dẫn và lời NPC được viết thêm nhưng không được thêm sự việc mới về chủ dự án.
6. Tôn trọng `prefers-reduced-motion`. Vào được bằng bàn phím. Mọi `localStorage` bọc try/catch và trang vẫn chạy khi nó hỏng.
7. Không thêm dependency khi vài dòng làm được. Không React, không Tailwind. JS thuần + Vite, three.js tự host trong `src/so3d/three.module.min.js`. `phaser` đã bỏ khỏi `dependencies` ngày 13/11/2026 cùng lúc bản 2D nghỉ, nên hiện **không có dependency chạy thật nào**, chỉ còn devDependencies.

## Phân chia file

| Đường dẫn | Chủ sở hữu | Việc |
|---|---|---|
| `DESIGN.md` | thiết kế | Định hướng thị giác, token màu, font, trạng thái |
| `tools/make-art.mjs` | art | Vẽ pixel art bằng code, sinh `public/art/*` (không dependency, PNG tự mã hoá bằng `node:zlib`) |
| `public/art/tiles.png`, `src/game/tiles.json` | art | Tileset 16×16, map `tên → chỉ số ô` kèm cờ `solid` |
| `public/art/sprites.png`, `public/art/sprites.json` | art | Atlas Phaser (JSON Hash): nhân vật, đạo cụ, vật phẩm |
| `public/og.png`, `public/favicon.png`, `public/media/placeholder.png` | art | Ảnh chia sẻ 1200×630, favicon, ảnh giữ chỗ |
| `src/content/story.js` | nội dung | Toàn bộ chữ và ký ức |
| `src/so3d/*` | game | Cuốn sổ 3D: lật trang, vẽ mặt giấy, minigame, arcade |
| `src/san-truong/*` | game | Khuôn viên IUH, đi dạo, hành trình 14 trang, hội trường E4 |
| `index.html`, `san-truong.html`, `src/ui/*`, `src/styles/*`, `src/progress.js` | giao diện | Màn mở đầu, thiệp, lưu bút, trang đọc, RSVP |
| `quan-ly-thiep.html`, `src/admin/*` | giao diện | Trang quản lý thiệp, lưu bút, thống kê lượt xem |
| `functions/*`, `migrations/*`, `wrangler.toml`, `public/_headers`, `tools/build-guests.mjs`, `tools/check-content.mjs`, `tools/responses.mjs`, `private/guests.example.json` | backend | API, sinh trang khách, chặn deploy, xem phản hồi |
| `tests/*` | ai viết phần nào thì test phần đó | `node --test tests/*.test.mjs`; mock D1 dùng chung ở `tests/d1-mock.mjs` |
| `attic/*` | — | Mã đã nghỉ, không nằm trong bản build. Xem `attic/README.md` |

Bản Phaser 2D (`src/main.js`, `src/game/*`, `src/ui/{index,invite,opening,reading,cover,error}.js`,
`src/styles/{main,game,motion}.css`, `src/so3d/world3d.js`, `tools/qa.mjs`) đã chuyển vào `attic/`
ngày 13/11/2026 sau khi dò đồ thị import từ ba trang HTML và xác nhận không file nào tới được.
`src/game/tiles.json` vẫn ở chỗ cũ vì thuộc nhóm art: `make-art.mjs` ghi nó và `art.test.mjs` đọc nó.
`tools/render-map.mjs` cũng nghỉ theo vì nó đọc `src/game/world.js`.

`tools/browser.mjs` đã có: `launch()` mở Chromium headless có WebGL. Mọi kiểm thử trình duyệt dùng hàm này.

## Dữ liệu khách

`private/guests.json` (gitignore, chủ dự án tự sửa):

```json
[
  {
    "id": "huong",
    "name": "Hương",
    "call": "bạn",
    "self": "mình",
    "group": "friend",
    "letter": "Thư riêng, nhiều đoạn cách nhau bằng dòng trống",
    "letterSpot": "ky-tuc",
    "npc": { "spot": "thu-vien", "lines": ["Câu thoại riêng"] },
    "photos": ["huong-1.webp"],
    "note": "Dòng nhắn riêng trên thiệp",
    "fastInvite": false
  }
]
```

Chỉ `id`, `name` bắt buộc. Mặc định `call: "bạn"`, `self: "mình"`, `group: "friend"`. Trang của khách có `fastInvite: true` mở thẳng thiệp, có nút mời đi dạo (dành cho thầy cô, người lớn tuổi).

`group` quyết định cách gọi: `friend` gọi tên riêng và ô RSVP là "Mình sẽ tới"; `teacher` gọi `{call} {name}`, ô RSVP là "Cô sẽ tới"; `family` chỉ gọi `{call}` ("Mời ba", không phải "ba Tuấn"), ô RSVP là "Ba sẽ tới". Build cảnh báo khi `call` là thầy, cô, ba, bố, mẹ, má mà `group` bỏ trống hoặc là `friend`.

```json
{ "id": "ba", "name": "Ba", "call": "ba", "self": "con", "group": "family", "fastInvite": true }
```

`tools/build-guests.mjs`, chạy sau `vite build`:

- Lần đầu sinh `token` (10 ký tự base32 từ `crypto.randomBytes`), ghi lại vào `guests.json` để link không đổi.
- Với mỗi khách sinh `dist/m/<token>/index.html` từ `dist/index.html`: thay `og:title`, `og:description`, thêm `noindex`, nhúng dữ liệu khách vào `<script type="application/json" id="guest-data">`. Dữ liệu nhúng phải được escape chống đóng thẻ `</script>`.
- Copy `private/photos/<id>/*` sang `dist/m/<token>/` rồi đổi tên ảnh trong `photos` thành URL đầy đủ. Ảnh nặng hơn 500 KB thì cảnh báo, chủ dự án tự nén (không thêm thư viện xử lý ảnh).
- Ghi `private/links.csv`: tên, link.
- In cảnh báo nếu còn `[MẪU]` trong `story.js`.

Trang `/` không có `guest-data`, khi đó dùng khách mặc định: `{ token: null, name: null, call: "bạn", self: "mình", group: "stranger" }`.

## Xưng hô

Chuỗi trong `story.js` dùng biến: `{ban}` `{Ban}` (cách gọi khách), `{minh}` `{Minh}` (cách tự xưng), `{ten}` (tên khách, rỗng thì rơi về `{ban}`). Hàm `fill(text, guest)` ở `src/content/fill.js`.

## `src/content/story.js`

```js
export const site = {
  owner: { name, school, major },           // [MẪU] tới khi có thật
  ceremony: { isoDate: '2026-11-25', dateText: 'Thứ Tư, 25 tháng 11 năm 2026', time, place, address, mapUrl },
  intro: { title, lines: [], dan: [] },
}
export const zones = [ // đúng 4 phần tử, theo thứ tự năm
  {
    id: 'nam-1', year: 1, title, subtitle, intro, bridge, dan: [],
    memories: [ { id, spot, item, title, text, photo, caption } ],  // 3 ký ức mỗi năm
    npcs: [ { id, spot, sprite, name, lines: [], dan: [] } ],
  },
]
export const ending = {
  gate: { id, spot, sprite, name, lines: [], locked: [] },
  letter: { eyebrow, heading, greeting, body: [], signOff },   // thư cuối sổ, thay hallLines cũ
  contact: { lead, portfolio, zalo, email },                   // để trống ô nào thì ẩn ô đó
  invite: { heading, intro, body }, feedback: { heading, prompt },
}
```

`spot` là tên vị trí trong map, `item` và `sprite` là tên frame trong `sprites.json`.

`dan` là câu chỉ đường: game đọc nối sau `lines` (của `intro`, NPC) hoặc sau `bridge`, còn trang "Đọc câu chuyện" không in. `lines` và `bridge` phải đọc được khi không có game. `zone.intro` và `zone.subtitle` chỉ hiện ở trang đọc, game chỉ hiện tiêu đề năm.

## Game và giao diện nói chuyện qua đâu

`src/game/index.js` export `startGame(parent, { guest, progress, ui })`, trả về `{ destroy() }`. Game không tự đụng DOM ngoài canvas.

`ui` do `src/ui/index.js` cung cấp:

```js
ui.showDialogue({ speaker, lines })  // Promise xong khi đọc hết
ui.showMemory(memory)                // Promise xong khi đóng
ui.showZoneTitle(zone)               // không chặn
ui.setProgress(found, total)
ui.openEnding()                      // sau cảnh hội trường: thiệp, RSVP, feedback
```

Trong lúc một Promise chưa xong, game khoá di chuyển. `src/progress.js` export `loadProgress(token)`, `saveProgress(token, data)`; `data = { found: [memoryId], letter: bool, x, y }`.

Tiến độ chỉ được lưu sau khi đọc xong lời mở đầu. Một trang chỉ vào `found` khi đã đóng trang đó; rời giữa trang thì lần sau mở lại đúng trang đó. Bản nháp lưu bút cũng lưu theo token, khoá `luu-but-nhap:<token>`.

## Luật chơi

- Một map liền ở tile 16×16, 4 khu năm 1 → 4 nối nhau, hội trường ở cuối. Chạm vào đâu nhân vật tự tìm đường tới đó (A*/BFS trên lưới, 4 hướng). Máy tính dùng thêm mũi tên/WASD; Enter/Space để tương tác.
- Đi tới vật phẩm thì nhặt, chạm NPC thì đi tới cạnh rồi nói chuyện.
- Cửa hội trường mở ngay khi đóng trang thứ 8/12. Thư riêng không tính vào điểm. Chưa đủ thì NPC gác cửa nói còn thiếu bao nhiêu. "Xem thiệp ngay" không phụ thuộc điều này.
- Mất WebGL mà sau 3 giây máy không trả lại thì game tự dựng lại từ tiến độ đã lưu, chỉ khi người xem còn ở màn game và app đang hiện.
- Zoom số nguyên, không làm mờ pixel. Camera bám nhân vật, giới hạn trong map. Xoay/đổi cỡ màn hình không vỡ layout.
- Lấy lại tiến độ khi tải lại trang.

## Quyết định bổ sung (thay cho mục 12 của DESIGN.md)

- `public/fonts/*` thuộc phần giao diện, lấy woff2 latin + vietnamese từ Fontsource, license OFL.
- Trang thiệp dùng ảnh trường năm 2011 từ Wikimedia Commons (CC BY-SA 3.0), bản thu nhỏ ở `public/anh/`, bản gốc và giấy phép ở `assets/credits.json`. Nguồn ghi ở chân thiệp; không ảnh nào được giới thiệu là ảnh của chủ dự án.
- Điều hướng bằng hash: `#thiep`, `#cau-chuyen`, nút Back phải chạy đúng. Không sinh thêm trang.
- RSVP `guests` là số người đi cùng, không tính khách.
- Thư riêng dùng `ui.showMemory({ kind: 'letter', ... })`.
- `npc` của khách thiếu `sprite` thì dùng `npc-khach`.
- Dấu `[MẪU]` đứng đầu chuỗi trong `story.js`. `fill()` bỏ dấu này khi hiển thị để xem thử cho thoải mái. `npm run build` chỉ cảnh báo, nhưng `npm run deploy` **từ chối chạy** khi `story.js` còn `[MẪU]`, để không bao giờ gửi giờ/địa điểm giả cho khách.
- Lễ E4 có âm thanh theo yêu cầu bổ sung: vỗ tay và lời chúc lúc nhận bằng, có nút bật/tắt. Xem [âm thanh lễ tốt nghiệp](am-thanh-le-tot-nghiep.md).
- Trang khách nằm ở `/m/<token>/` nên mọi đường dẫn asset phải tuyệt đối từ gốc.

## Tên vị trí trên map (`spot`)

`src/game/world.js` phải có đúng các tên này, nội dung dùng đúng các tên này.

| Khu | Bối cảnh | Ký ức | NPC |
|---|---|---|---|
| `nam-1` | Cổng, sân cờ, nhà xe, cây bàng | `n1-san-co`, `n1-bang-tin`, `n1-ghe-da` | `n1-bao-ve`, `n1-ban` |
| `nam-2` | Quán trà đá, ký túc, sân phơi, cây xà cừ | `n2-quan-tra`, `n2-ky-tuc`, `n2-san-phoi` | `n2-tra-da`, `n2-ban` |
| `nam-3` | Thư viện, giảng đường, hành lang, cây phượng | `n3-thu-vien`, `n3-giang-duong`, `n3-hanh-lang` | `n3-thu-thu`, `n3-thay` |
| `nam-4` | Đường cau lên hội trường | `n4-loi-cau`, `n4-phong-do-an`, `n4-bac-thang` | `n4-co-giao`, `n4-ban` |
| Hội trường | Sân trước, cửa, bên trong | | `gac-cua` |

Vị trí dành cho `letterSpot` và `npc.spot` của khách: `ghe-da`, `quan-tra`, `ky-tuc`, `thu-vien`, `loi-cau`. Tên sai thì rơi về `ghe-da`, không được làm hỏng game. Điểm xuất phát là `xuat-phat` ở cổng.

## Mạch truyện

Một sợi chỉ xuyên suốt: **cuốn sổ lưu bút bị rơi mất trang**. Hôm trước lễ tốt nghiệp, gió thổi 12 trang sổ bay khắp trường. Người chơi đi nhặt lại, mỗi ký ức là một trang. Thiệp mời kẹp trong sổ, trang cuối để trống dành cho người chơi viết: đó chính là phần feedback. Trong code, `memory` hiển thị như một trang sổ, HUD là "Trang x/12".

- **Vai:** người chơi điều khiển chủ dự án, chủ dự án kể ở ngôi thứ nhất và nói trực tiếp với khách ("{Ban} đi cùng {minh} một vòng nhé"). Tới hội trường, nhân vật đổi sang áo cử nhân.
- **Cung cảm xúc:** năm 1 rời nhà lên Sài Gòn → năm 2 có bạn → năm 3 thi AI, khóa luận, train đi train lại → năm 4 bảo vệ, đi làm, vượt TOEIC → hội trường: cảm ơn ba mẹ và mời.
- **Nhịp mỗi năm:** 3 trang theo thứ tự thời gian, có chuyện vui, chuyện khó và một con người khi lời kể có đủ; không bịa thêm cho đủ nhịp. Mỗi trang tối đa 3–4 câu ngắn.
- **Không có chỗ đứt:** mỗi năm kết bằng một câu nối dẫn sang năm sau, thêm một trang bay qua màn hình chỉ hướng đi tiếp. Câu nối nghe khi đóng trang cuối của năm, hoặc khi bước sang năm kế tiếp mà chưa nhặt đủ; năm 4 không có năm sau nên người đi vội nghe ở ô cửa hội trường rồi đi tiếp. Đóng trang nào cũng có một trang bay chỉ tới trang còn thiếu. NPC dẫn đường bằng lời thoại trong truyện, không dùng hướng dẫn kiểu menu. Map liền, đi qua ranh giới hai năm chỉ hiện tiêu đề nhẹ và đổi dần sắc màu, không có màn tải hay cắt cảnh. Không khoá cứng theo năm, nhưng đường đi tự nhiên dẫn theo thứ tự.
- **Độ dài:** chơi trọn trong 5–8 phút. Nhặt đủ 8 trang là vào được hội trường, nên người vội vẫn có một kết trọn vẹn.
- **Khoá truyện:** câu đầu tiên và câu cuối cùng của game gọi lại nhau (cùng hình ảnh cổng trường ngày đầu), và trang cuối hỏi khách một câu thật, không phải "Bạn thấy web thế nào?".
- **Khách riêng:** thư riêng là "một trang kẹp riêng cho {ten}", xuất hiện đúng lúc trong mạch truyện, không phải vật phẩm phụ.

Thêm vào `story.js`: mỗi `zone` có `bridge` (câu nối sang năm sau, phải đứng được một mình vì người đi vội chưa đọc trang trước đó), `site.intro` kể chuyện gió làm bay trang sổ, `ending.feedback.prompt` là câu hỏi của trang cuối.

## API (Cloudflare Pages Functions + D1, binding `DB`)

- `POST /api/rsvp` `{ token, attending: bool, guests: 0-5, note }`. Token hợp lệ khi `env.ASSETS.fetch('/m/<token>/')` trả 200 (token phải khớp `^[a-z2-7]{10}$` trước khi fetch). Ghi đè theo token, chỉ giữ câu trả lời mới nhất.
- `POST /api/feedback` `{ token?, name?, message, website }`. `website` là ô bẫy bot: có giá trị thì trả 200 và bỏ qua. `message` 1–2000 ký tự, `name` tối đa 80. Giới hạn 5 lần/giờ theo SHA-256 của IP (băm kèm secret `IP_SALT`, IPv6 gộp theo /64), không lưu IP thô. Thêm trần chung 200 dòng/giờ cho cả site để feedback không đốt hạn mức ghi D1 mà RSVP cùng dùng.
- Thiếu binding `DB` hoặc secret `IP_SALT` thì `/api/feedback` trả **503** (khách không cần biết tên secret), còn log của server ghi rõ thiếu cái nào.
- Tên người gửi trong tin Telegram: ưu tiên tên khách tự gõ, nếu trống thì suy từ token (tra `invitations`, rồi tới trang `/m/<token>/`). Gõ tên khác tên trên link thì báo cả hai dạng `Lan (link của thầy Hùng)`. Không được để khách mở link riêng mà báo về là "Một người bạn".
- Chỉ nhận `application/json`, body tối đa 8 KB, sai thì 4xx JSON `{ error }`, không lộ stack.
- `tools/responses.mjs`: gọi `wrangler d1 execute --remote --json`, ghép với `private/guests.json`, in bảng RSVP và feedback.

Vãng lai không có RSVP. Feedback không hiện công khai, chỉ chủ dự án đọc.

### Thống kê lượt xem

- `POST /api/visits` nhận các sự kiện vòng đời trong danh sách cố định. Chi tiết ở [thống kê lượt xem](thong-ke-luot-xem.md).
- **Lịch sử lượt xem có lưu IP thô** theo yêu cầu của chủ dự án, chỉ đọc được qua API quản lý đã xác thực. Đây là ngoại lệ có chủ ý so với luật "không lưu IP thô" của `/api/feedback` ở trên — **đừng đổi sang IP băm**, sẽ làm mất phần lịch sử chủ dự án muốn giữ.
- Vì là dữ liệu cá nhân, có hạn lưu: mặc định **90 ngày**, đổi bằng biến môi trường `VISIT_RETENTION_DAYS`. Dọn dần mỗi khi mở một lượt xem mới, tối đa 200 dòng một lần, để không đốt hạn mức ghi D1. Trang quản lý có thêm nút xoá tay (`POST /api/admin/visits` với `{ action: 'purge', olderThanDays }`).

### Trang quản lý

- Mọi `/api/admin/*` đi qua `authorize()` ở `functions/_admin.js`: so mã bằng SHA-256 theo thời gian hằng định, và **giới hạn 10 lần nhập sai trong 15 phút theo IP băm** rồi trả 429. Đăng nhập đúng xoá sạch số lần sai của chính IP đó. Thiếu `IP_SALT` thì bỏ giới hạn (có cảnh báo trong log) chứ không khoá trang của chủ dự án.

## Lệnh

- `npm run art` vẽ lại pixel art.
- `npm run dev`, `npm run build` (vite build + build-guests), `npm run preview`.
- `npm test` chạy `node --test tests/`.
- `npm run responses`.
- `npm run deploy` deploy lên Cloudflare Pages (chủ dự án tự chạy): từ chối khi `story.js` còn `[MẪU]` hoặc `SITE_URL` không phải https tuyệt đối, rồi build, chạy migration D1 trên remote, deploy.

Lần deploy đầu, theo thứ tự:

1. `npx wrangler d1 create duanbimat`, chép `database_id` vào `wrangler.toml`.
2. `npx wrangler pages project create duanbimat --production-branch main`.
3. `npx wrangler pages secret put IP_SALT --project-name duanbimat`, giá trị là một chuỗi ngẫu nhiên dài. Thiếu thì `/api/feedback` trả 503 và trang quản lý mất phần giới hạn nhập sai mã.
4. `SITE_URL=https://ten-mien-cua-ban npm run deploy`.
5. Mở một link khách thật, gửi thử một RSVP và một lưu bút, rồi `npm run responses` thấy đủ hai dòng mới được gửi link cho khách.

Hạn mức gói miễn phí của Functions (100.000 request/ngày) code không chặn được. Muốn chắc hơn thì gắn tên miền riêng kèm rule rate limit cho `/api/*`.
