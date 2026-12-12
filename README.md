# Airport Indoor Map

## Chỉ xem giao diện (không cần Back-End, không cần database)

Cần Node.js 22 (hoặc 20.19 trở lên). Không cần Java, PostgreSQL hay Docker.

```bash
cd Front-End
npm install
npm run dev:mock
```

Mở http://localhost:5173 trong trình duyệt.

- Trang khách: `/` (chọn Sân bay Tân Sơn Nhất).
- Chủ địa điểm (Builder): `/login`, email và mật khẩu đã điền sẵn, bấm Đăng nhập.
- Quản trị hệ thống: `/login` với một email có chữ `admin` (ví dụ `admin@vidu.vn`), mật khẩu bất kỳ.

Dữ liệu là bản chụp Tân Sơn Nhất thật (705 điểm, lối đi, 2 quy trình) trong `Front-End/public/mock/tan-son-nhat.json`. Mọi lời gọi `/api` được trả lời ngay trong trình duyệt bằng `Front-End/src/mock/mockApi.ts`. Sửa gì cũng lưu trong trình duyệt của bạn; mở http://localhost:5173/?mock-reset để về dữ liệu gốc.

## Chạy đầy đủ với Back-End

React + Leaflet → Spring Boot REST API → PostgreSQL.

Database gồm sáu bảng quan hệ: `terminals`, `floors`, `location_types`, `locations`, `facilities`, `location_facilities`, cùng hai bảng mạng lối đi cho chỉ đường: `walkway_nodes`, `walkway_edges`.

Xem [hướng dẫn tạo schema, nạp SQL và chạy project](Back-End/database/README.md) và [ERD](docs/knowledge/DATABASE_SCHEMA.md).

- `Back-End/database/01_schema.sql`: tạo trực tiếp schema hoàn chỉnh.
- `Back-End/database/02_seed.sql`: nạp 705 địa điểm và dữ liệu quan hệ bằng SQL.
- `Back-End/database/03_walkways_schema.sql`, `04_walkways_seed.sql`: bảng và dữ liệu lối đi ban đầu (database cũ chỉ cần chạy thêm 2 file này).
- Backend: Controller → Service → DAO → PostgreSQL; không đọc/ghi JSON để lưu địa điểm.
- Frontend: bản đồ, tìm kiếm, chỉ đường đa tầng giữa 2 vị trí bất kỳ trên mặt bằng, admin CRUD địa điểm và vẽ lối đi (Admin → tab Lối đi). Xem [KI-03](docs/knowledge/KI-03_INDOOR_ROUTING_NAVIGATION.md).

Khởi tạo database theo hướng dẫn trước, sau đó chạy:

```bash
cd Back-End
./mvnw spring-boot:run
```

Terminal khác:

```bash
cd Front-End
npm install
npm run dev -- --port 5174
```

## Deploy Cloudflare Workers + Render + Neon

Frontend (Cloudflare, deploy bằng GitHub Actions) dùng VITE_API_BASE_URL trỏ backend Render; local giữ proxy /api. Backend Docker trên Render kết nối Neon qua DB_URL/DB_USERNAME/DB_PASSWORD. Ai cũng xem được; sửa dữ liệu ở trang quản trị `/admin` (đăng nhập bằng ADMIN_PASSWORD). Xem [hướng dẫn](docs/CLOUD_DEPLOYMENT.md).
