# attic — mã đã nghỉ, giữ lại để tra cứu

Thư mục này **không** nằm trong bản build. Vite chỉ đóng gói những gì đi từ `index.html`,
`san-truong.html`, `quan-ly-thiep.html`, nên không file nào ở đây được gửi tới khách.

Giữ lại thay vì xoá vì dự án không dùng git: xoá là mất hẳn. Khi nào chắc không cần nữa thì xoá cả thư mục.

## `ban-2d-phaser/` — bản game pixel 2D đầu tiên (nghỉ ngày 13/11/2026)

Đây là bản Phaser 2D mà `DESIGN.md` và `docs/hop-dong.md` gọi là "tư liệu của bản cũ".
Trang đang chạy dùng `src/so3d/main.js` (cuốn sổ 3D) và `src/san-truong/main.js` (khuôn viên IUH),
nên toàn bộ nhóm file dưới đây không còn đường nào gọi tới — kiểm bằng cách dò đồ thị import
từ ba trang HTML: 15 file, 2236 dòng, không file nào tới được.

| Đường dẫn cũ | Việc nó từng làm |
| --- | --- |
| `src/main.js` | Điểm vào bản 2D, nối màn mở đầu với Phaser |
| `src/game/{index,scene,world,path}.js` | Scene Phaser, map tile 16×16, tìm đường A*/BFS |
| `src/ui/{index,invite,opening,reading,cover,error}.js` | Hội thoại, trang sổ, thiệp và trang đọc của bản 2D |
| `src/styles/{main,game,motion}.css` | Bộ style của bản 2D (`main.css` là file gốc `@import` cả bộ) |
| `src/so3d/world3d.js` | Thế giới "đi bộ trong sổ", bị thay bằng iframe `san-truong.html` |
| `tests/{world,path}.test.mjs` | Test map và tìm đường của bản 2D |
| `tools/qa.mjs` | Bộ QA Playwright của bản 2D (còn kiểm "bìa không được tải Phaser", bấm nút "Bắt đầu chơi" nay không còn) |
| `tools/render-map.mjs` | Ghép toàn map 2D thành PNG; import `src/game/world.js` nên nghỉ theo |

Hai file ở đây còn import ra ngoài và **sẽ không chạy nguyên trạng**: `qa.mjs` cần `tools/browser.mjs`
(vẫn ở `tools/` vì là helper chung, không riêng bản 2D) và `render-map.mjs` cần `src/game/world.js`
(nằm ngay trong thư mục này). Muốn chạy lại thì sửa đường dẫn import cho đúng chỗ mới.

Cùng lúc đó, `phaser` được bỏ khỏi `dependencies` trong `package.json`.

### Những gì **không** nghỉ, đừng chuyển theo

- `tools/make-art.mjs` và `tests/art.test.mjs` vẫn dùng: bản 3D còn đọc `public/art/vat/*.png`,
  `cong-truong.png`, `hoi-truong.png`, `giay-ke.png` do `make-art` sinh ra.
- **`src/game/tiles.json` vẫn ở chỗ cũ**, dù `src/game/` giờ chỉ còn đúng file đó. Nó thuộc nhóm "art"
  trong bảng phân chia file của hợp đồng: `tools/make-art.mjs` *ghi* nó, còn `tests/art.test.mjs` và
  `tools/render-map.mjs` *đọc* nó. Chuyển nó đi là `npm test` đỏ ngay.
- `src/progress.js`, `src/ui/{guest,rsvp,paper,dom}.js` vẫn được bản 3D dùng.

### Muốn dựng lại bản 2D

Chuyển các file về đúng đường dẫn cũ và thêm lại `phaser` vào `dependencies`.
`src/game/tiles.json` không phải chuyển vì chưa bao giờ rời chỗ.
