# Nguồn mô hình 3D trong map

- `pigeon.glb`: **Pigeon by Polyfork**, https://polyfork.dev/asset/pigeon-base, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tệp GLB gốc được đưa vào cảnh, điều chỉnh kích thước và vị trí, dùng chuyển động Walk có sẵn. Dòng ghi công xuất hiện trên trang map.
- `bicycle.glb`, `bench.glb`, `canoe.glb`, `flowering-tree.glb`: từ [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly), giấy phép CC0 1.0. Mô hình được đổi kích thước; nền nước của thuyền và nền cỏ của cây được ẩn, tán hoa được đổi sang màu hồng. `flowering-tree.glb` còn được gộp thành `InstancedMesh` cho toàn bộ cây ngoài thành phố.
- `city/`: nhà phố, đèn đường, cột điện và đèn giao thông từ [City Kit (Commercial)](https://kenney.nl/assets/city-kit-commercial), [City Kit (Roads)](https://kenney.nl/assets/city-kit-roads) và [Car Kit](https://kenney.nl/assets/car-kit) by Kenney, **CC0 1.0**. Chỉ lấy những tệp thật sự dùng, không chép cả bộ. Mọi mẫu dùng chung một bảng màu `city/Textures/colormap.png` (11 KB) nên tệp GLB rất nhẹ. Nhà được nhuộm màu theo bảng màu của dự án bằng `InstancedMesh.setColorAt`: tường kem ăn màu, mái và khung cửa vốn sẫm nên vẫn giữ chi tiết. `low-detail-building-*` thực ra là cao ốc hẹp, được dùng làm nhà cao tầng mặt tiền hẹp.
- `cars/`: xe cộ từ [Car Kit](https://kenney.nl/assets/car-kit) by Kenney, **CC0 1.0**. Để riêng thư mục chứ không gộp vào `city/` vì Car Kit có `colormap.png` riêng, khác bảng màu của City Kit; gộp chung là xe lấy nhầm bảng màu, taxi ra xanh thay vì vàng.
- `people/kenney/`: sáu nhân vật từ [Mini Characters](https://kenney.nl/assets/mini-characters) by Kenney, CC0 1.0, tải từ [bản lưu công khai](https://github.com/Mathis-14/mantra-raise-hackathon/tree/main/game/assets/models/mini-characters). Các mẫu dùng hoạt ảnh gốc; nhân vật chính được gắn thêm mũ tốt nghiệp.
- `noel/`: 15 mẫu trang trí Giáng sinh từ [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney, **CC0 1.0** (bộ gốc 99 mẫu, chỉ lấy phần dùng tới). Cây thông trang trí, tùng tuyết, người tuyết, hộp quà, gậy kẹo, vòng nguyệt quế, dây đèn nháy, đống tuyết, xe trượt, tuần lộc, đèn lồng, chú lính bạch dương, mảng tuyết phẳng. Dùng chung cho sân trường, hội trường E4, nhà phố, khối nhà trong trường, và xe tuần lộc chạy ngoài đường. Tổng 684 KB.
  - **Mũ Noel và khăn quàng KHÔNG lấy từ đây** — Holiday Kit không có mũ Santa. Chúng được dựng bằng hình khối trong `src/san-truong/noel.js` (`muNoel`, `khanNoel`), đi đúng lối mũ tốt nghiệp sẵn có.
  - Thư mục riêng, **không gộp vào `city/`**: Holiday Kit có `colormap.png` riêng (`424e7b35…`) khác City Kit (`0d6f4b08…`) — đúng lý do đã tách `cars/`.
  - Bốn mẫu **nằm ngang** (`lights-colored` 1,01 × 0,32 × 0,06 · `snow-pile` 0,99 × 0,2 × 1,11 · `sled` 0,63 × 0,38 × 1 · các hộp quà) phải khai `axis: 'wide'` trong `src/san-truong/noel.js`. Để mặc định đo theo chiều cao là chia cho một con số bé xíu: `snow-pile` với `span: 2.8` cho hệ số 14, ra một đống tuyết rộng 15 đơn vị — to hơn cả toà nhà.
  - Kích thước gốc từng mẫu đo bằng cách đọc `accessors[].min/max` của POSITION trong khối JSON của tệp GLB, không cần mở trình duyệt.
## Nén mô hình (`npm run model`)

**Bản gốc nằm ở `assets/models-goc/`, không phải `public/models/`.** Thư mục `public/` được Vite
chép nguyên vào `dist/`, nên bản gốc để ở đó là đóng gói cả phần thừa. `public/models/` là **kết
quả sinh ra**, đừng sửa tay: thêm mẫu mới thì bỏ vào `assets/models-goc/` rồi chạy `npm run model`.

Công cụ (`tools/toi-uu-model.mjs`) làm ba việc, kết quả **4,92 MB → 2,18 MB (−56%)**:

1. **Bỏ clip hoạt ảnh không dùng** — 146 clip. Mẫu Kenney có 32 clip mỗi nhân vật (nhảy, bắn, xe
   lăn…), dự án chỉ dùng 8. Chim bồ câu có 3 clip, dùng đúng 1. Danh sách giữ lại nằm ngay trong
   script và **phải khớp** với `people.js` dòng 65-71, `hall-e4.js` (hàm `actor`), `city.js` dòng 712
   — cắt nhầm là nhân vật đứng đơ.
2. **Lượng tử hoá** (`KHR_mesh_quantization`) — toạ độ từ FLOAT32 xuống Int16. Chạy được ở trình
   duyệt mà không cần tải thêm bộ giải: đây là tiện ích chuẩn, GLTFLoader của dự án đọc sẵn (khác
   Draco và meshopt — hai cái đó cần wasm riêng).
3. **Trả bảng màu về tệp dùng chung** — gltf-transform luôn nhúng ảnh vào `.glb` khi ghi nhị phân,
   mà 49 mẫu dùng chung đúng 4 tệp `colormap.png`: nhúng vào từng tệp là nhân bản 547 KB. Tệ hơn
   nữa sau khi bật nén, vì PNG đã nén sẵn nên brotli không ép nhỏ thêm. Script gỡ ảnh ra khỏi
   buffer rồi trả `uri` về như cũ.

### Cái bẫy của lượng tử hoá

Mẫu đã lượng tử hoá lưu toạ độ dạng **số nguyên chuẩn hoá**. three.js dựng đúng vì nó giải ở khâu
tô bóng, nhưng `BufferGeometry.applyMatrix4()` ghi thẳng số thực vào mảng Int16 — tràn số và làm
méo mô hình. Triệu chứng đo được: người tuyết rộng 1,03 thay vì 1,9 đơn vị, cây thông bẹp dí.

Hai chỗ nướng hình học bằng ma trận (`bakeModel` trong city.js, `nuong` trong noel.js) phải gọi
`boLuongTu()` của `src/san-truong/bo-luong-tu.js` trước. Chỗ nào dùng `fitted()` thì không sao —
hàm đó chỉ đặt `model.scale`, không đụng tới thuộc tính.

## Mô hình giữ lại nhưng chưa dùng

Sáu tệp dưới đây được giữ cho lần sau, hiện không có cảnh nào nạp. Chúng nằm ở `assets/models-du-tru/`
chứ không phải `public/models/`: thư mục `public/` được Vite copy nguyên vào `dist/`, nên để ở đó là
đóng gói thêm 7,3 MB vào mỗi lần deploy mà không khách nào tải. Khi cần dùng lại, chuyển tệp về
`public/models/people/` rồi tham chiếu như các mô hình trên.

- `quaternius-suit.glb`, `quaternius-casual.glb`, `quaternius-jeans.glb`, `quaternius-dress.glb`: [Business Man](https://poly.pizza/m/JFrLIKqvCH), [Casual Character](https://poly.pizza/m/kZ3DmIoGip) và hai mẫu [Animated Woman](https://poly.pizza/m/nIItLV9nxS), [Animated Woman](https://poly.pizza/m/qJ2gsTUBHL) by Quaternius, CC0 1.0.
- `hoodie.glb`, `backpack.glb`: [Student in a Hoodie](https://polyfork.dev/asset/student-in-a-hoodie-7c8223) và [Student with Backpack](https://polyfork.dev/asset/student-with-backpack-65d2b4) by Polyfork, CC BY 4.0.
- `src/san-truong/vendor/`: GLTFLoader, BufferGeometryUtils và SkeletonUtils từ [three.js r170](https://github.com/mrdoob/three.js/tree/r170/examples/jsm), giấy phép MIT; các đường dẫn import được chỉnh để dùng bản Three.js sẵn có của dự án. Văn bản giấy phép nằm tại `src/so3d/THREE-LICENSE`.
