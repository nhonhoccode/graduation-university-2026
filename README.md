# Sổ lưu bút ngày tốt nghiệp của Nhơn

Thiệp mời, lễ nhận bằng ở hội trường E4, cuốn sổ 14 trang, bản đồ IUH và lưu bút.
Giao diện dùng Vite và Three.js; API dùng Cloudflare Pages Functions và D1.

## Chạy ở máy

```bash
npm ci
npm run build
npx wrangler pages dev dist
```

Trang quản lý nằm ở `/quan-ly-thiep.html`. Biến bí mật để chạy local đặt trong
`.dev.vars`; danh sách khách riêng đặt trong `private/`. Hai nơi này được loại
khỏi Git. Cấu hình triển khai và tên miền nằm trong [hướng dẫn Cloudflare](docs/trien-khai.md).
