# KI-10 · Builder & Admin v2 (web) — React + TypeScript

Đợt 2 của frontend v2: màn hình quản trị địa điểm (Builder, vai trò `VENUE_ADMIN`) và quản trị hệ thống
(Admin, vai trò `SYSTEM_ADMIN`). Giao diện dựng trên **shadcn/ui** (Tailwind v4, Radix, phông Inter, màu chủ đạo xanh dương).
Chỉ làm frontend: phần nào backend chưa có API thì hiện "Chưa khả dụng" (`Alert`), không giả số liệu.

## Bộ giao diện (shadcn/ui) — mọi màn máy tính dùng chung

- Thành phần: `src/components/ui/*` (sinh bằng `npx shadcn add …`, cấu hình `components.json`, alias `@/` = `src/`). Không sửa tay trừ khi cần.
- Theme: `src/console/app.css` — biến shadcn chỉ bật khi có `.cb-root` (`:root:has(.cb-root)`), vì trùng tên với token
  của app khách (`--muted`, `--accent`…). Màu chủ đạo, màu trạng thái (`success`, `warning`, `destructive`) đặt ở đây.
- Khung: `src/console/Shell.tsx` — `ConsoleFrame` theo mẫu shadcn "sidebar-07": sidebar thu gọn được (đầu: logo hoặc menu
  chọn địa điểm; giữa: `NavGroup`/`NavItem`; đáy: tài khoản) + header 56 (nút thu gọn, breadcrumb = tên trang, nút của trang).
  Màn sửa trên bản đồ (`editor`, `walkways`, `plan`, `test`, `journeys`) tự thu sidebar về dạng icon.
- Khuôn trang: `src/console/page.tsx` — `Page` (nút đưa lên header; `wide` 1152 / `narrow` 768; lề 24, khối cách 24),
  `Section`, `Stat`, `EmptyState`, `ErrorState`. **Tên trang không lặp trong trang** (header đã có).
- Màn bản đồ chép bố cục `EditorPage`: panel trái 256 · canvas (điều khiển nổi) · panel phải 320.
- Marker Leaflet: `builder/map.css` + `mapColors()` trong `builder/layers.tsx` (màu theo theme).
- `console/ui.tsx` chỉ còn: `FeedbackProvider`/`useFeedback` (sonner + AlertDialog), `useAction`, `COLORS`, `ICONS`.
- Icon giao diện: `lucide-react`. Bootstrap Icons chỉ cho biểu tượng loại địa điểm lưu trong CSDL (`type.icon`).
- Trang 404 (`portal/ComingSoon.tsx`) dùng cùng theme (tự gắn `.cb-root`).

## Cấu trúc

```
Front-End/src/
  console/              nền dùng chung Builder + Admin
    http.ts             fetch + Bearer token (localStorage "indoor-map.token"), lỗi {message} -> ApiError, 401 -> đăng xuất
    api.ts              authApi, venueApi, planApi, catalogApi, locationApi, walkwayApi, adminApi
    auth.tsx            AuthProvider (gọi /me khi mở), useAuth, RequireAuth({role}) -> /login?next=
    ui.tsx              FeedbackProvider (toast + confirm), useAction, COLORS, ICONS
    app.css             Tailwind + theme shadcn
    page.tsx            Page, Section, Stat, EmptyState, ErrorState
    Shell.tsx           ConsoleFrame, NavGroup, NavItem, HeaderActions, HeaderStatus, SaveState
    ConsoleRoot.tsx     provider, .cb-root, cho phép tạo địa điểm trên điện thoại, giới hạn trình biên tập ở màn hình từ 900 px
    routes.tsx          bảng route (lazy)
  builder/
    Workspace.tsx       tải toàn bộ dữ liệu 1 địa điểm, model = buildVenueModel(data), reload/patch, khung + sidebar bước
    EditorMap.tsx       Leaflet + lớp bản vẽ (SVG hoặc ảnh), render-prop nhận map
    layers.tsx          ClickLayer, PlacesLayer (kéo được), ZonesLayer, DraftPolygonLayer, WalkwayPreviewLayer
    AuthPages.tsx       đăng nhập, đăng ký (tài khoản mới ở trạng thái PENDING), quên mật khẩu, bảo trì
    FloorIllustration.tsx  sơ đồ 2D thu nhỏ khi tạo địa điểm
    LoginLight.tsx      đèn pin ở ô mật khẩu đăng nhập, hỗ trợ chuột, cảm ứng, bàn phím và giảm chuyển động
    landscape.css       biểu mẫu xác thực một cột căn giữa trên nền sơ đồ ngày/đêm
    blueprint.svg       bản vẽ nền minh họa, không gắn với địa điểm thật
    onboarding.css      giao diện xác thực, trang tạo địa điểm chia cột theo bề rộng vùng nội dung
    FloorList.tsx       floorLabel()
    map.css             marker Leaflet của trình biên tập
    pages/              từng màn hình (bảng dưới)
  admin/AdminPages.tsx  khung Admin, tổng quan, kiểm duyệt địa điểm, người dùng, danh mục (loại mẫu)
  admin/AdminSystem.tsx cấu hình hệ thống (tab Cấu hình + tab Nhật ký), nhật ký mẫu dùng chung cho Tổng quan
  admin/AdminWorkflows.tsx  danh mục: quy trình mẫu
packages/core/src/
  checks.ts             analyzeVenue(): nút lẻ, mảnh lối đi rời, điểm không tới được, thang chưa nối, tầng thiếu bản vẽ
  projection.ts         + anchorsFromTwoPoints (2 cặp điểm bất kỳ -> anchor/end/depthScale), describeProjection
```

## Màn hình ↔ route

| Màn hình | Route | Tệp | API |
|---|---|---|---|
| Đăng nhập (`?next=`, `?registered=1`, `?expired=1`) / Đăng ký | `/login`, `/register` | `AuthPages.tsx` | `/api/auth/*` |
| Quên mật khẩu | `/forgot` | `AuthPages.tsx` | **chưa có API** (gửi đi hiện "Chưa khả dụng") |
| Bảo trì / lỗi máy chủ | `/maintenance` | `AuthPages.tsx` | **chưa có API** chế độ bảo trì |
| Địa điểm của tôi | `/builder` | `VenuesPage.tsx` | `/api/my/venues` |
| Tạo địa điểm (xem trước thông tin, chọn vị trí qua Nominatim/OSM hoặc ghim, khoanh vùng tùy chọn từ 3 đỉnh) | `/builder/new` | `VenueCreatePage.tsx` | `POST /api/venues` |
| Thống kê | `/builder/stats` | `SimplePages.tsx` | số liệu từ dữ liệu địa điểm; lượt dùng **chưa có API** |
| Tài khoản | `/builder/account` | `SimplePages.tsx` | `/api/auth/me`, đổi mật khẩu |
| Thông báo | `/builder/notifications` | `NotificationsPage.tsx` | **chưa có API** |
| Toà nhà và tầng | `/builder/v/:id/buildings` | `BuildingsPage.tsx` | buildings/floors CRUD |
| Mặt bằng (tải & căn chỉnh) | `/builder/v/:id/plan` | `CalibratePage.tsx` | `PUT .../floors/{id}/plan` |
| Điểm và vùng | `/builder/v/:id/editor` | `EditorPage.tsx` | locations, zones |
| Nhập CSV / GeoJSON | `/builder/v/:id/import` | `ImportPage.tsx` | tạo hàng loạt locations |
| Lối đi, nối tầng | `/builder/v/:id/walkways` | `WalkwaysPage.tsx` | `PUT .../walkways` (thay cả mạng) |
| Thử chỉ đường (một tuyến / hàng loạt) | `/builder/v/:id/test` | `TestPage.tsx` | — (routing của core trên bản nháp) |
| Xuất bản | `/builder/v/:id/publish` | `PublishPage.tsx` | publish / unpublish; lịch sử phát hành **chưa có API** |
| Quy trình | `/builder/v/:id/journeys` | `JourneysPage.tsx` | `journeyApi`: danh sách trái, các bước giữa (thử tuyến từ một điểm + câu trả lời, dùng `planJourney`), thuộc tính bước phải |
| Mã QR định vị | `/builder/v/:id/qr` | `QrPage.tsx` | — (tính ở client) |
| In tem mã QR (`?codes=`) | `/builder/v/:id/qr-print` | `QrPrintPage.tsx` | — |
| Loại và tiện ích | `/builder/v/:id/types` | `TypesPage.tsx` | types, facilities, copy mẫu |
| Mốc camera | `/builder/v/:id/landmarks` | `SimplePages.tsx` | **chưa có API** |
| Cài đặt địa điểm (thông tin, vị trí ghim, phạm vi, xoá) | `/builder/v/:id/settings` | `VenueSettingsPage.tsx` | `PUT/DELETE /api/venues/{id}` |
| Khác biệt bản nháp | `/builder/v/:id/diff` | `DiffPage.tsx` | **chưa có API** (sửa là lưu thẳng, không có bản công khai riêng) |
| Admin · Tổng quan | `/admin` | `AdminPages.tsx` | `/api/admin/*` |
| Admin · Kiểm duyệt địa điểm | `/admin/review` | | đổi trạng thái, chuyển chủ sở hữu; lịch sử kiểm duyệt là dữ liệu mẫu |
| Admin · Người dùng | `/admin/users` | | duyệt / khoá / mở khoá |
| Admin · Danh mục | `/admin/templates` | `AdminPages.tsx`, `AdminWorkflows.tsx` | loại mẫu: API thật, mẫu thiếu `kind` được xem là mẫu Chung; quy trình mẫu: **chưa có API**, lưu `localStorage` |
| Admin · Cấu hình hệ thống | `/admin/settings` | `AdminSystem.tsx` | **chưa có API**: sửa được, lưu `localStorage` (`indoor-map.systemConfig`); tab Nhật ký (`?tab=logs`) là dữ liệu mẫu. `/admin/logs` chuyển hướng về đây |

Thanh bên Admin = Tổng quan + đúng bốn use case của quản trị hệ thống trong `docs/uml/01_usecase.drawio`
(Kiểm duyệt địa điểm, Quản lý người dùng, Quản lý danh mục, Cấu hình hệ thống). Số liệu chưa có API gắn nhãn "Chưa khả dụng". Các màn demo cục bộ như nhật ký và quy trình mẫu dùng nhãn "Dữ liệu minh hoạ".
| 404 | mọi đường dẫn khác | `portal/ComingSoon.tsx` | — |

## Ghi chú kỹ thuật

- **Căn chỉnh mặt bằng**: khung trái là ảnh (CRS.Simple, pixel (x,y) ↔ latLng(−y, x)), khung phải là bản đồ thật.
  Chấm A, B ở cả hai bên → `anchorsFromTwoPoints` ra phép đồng dạng (xoay + tỉ lệ), `depthScale` chỉnh co giãn chiều sâu.
  Tệp SVG/PNG/JPG tối đa 8 MB, gửi lên dạng data URL.
  **Tỉ lệ theo số đo thật** (`withMeasuredDistance`): gõ khoảng cách thật A–B (thước, máy laser, app Đo) → giữ A và hướng A→B
  trên bản đồ, kéo B tới đúng khoảng cách đó; bản đồ đường phố chỉ còn quyết định vị trí + hướng. SVG có
  `data-px-per-meter="100"` trên thẻ gốc (mặt bằng xuất từ LiDAR/RoomPlan, CAD có thước) thì tự áp dụng, không cần gõ.
- **Lối đi**: sửa trên bản sao cục bộ (có hoàn tác), lưu là thay toàn bộ mạng; rời trang khi chưa lưu sẽ bị hỏi.
  Nối tầng: chọn nút thang → nối với nút chồng đúng vị trí hoặc gần nhất ở tầng kia.
- **Chép tầng** (toà nhiều tầng giống nhau): nút "Chép tầng" ở trang Toà nhà và tầng, hoặc menu "…" của một tầng →
  `CopyFloorDialog.tsx`; phần tính nằm ở `copyFloor.ts` (`planCopy`, thuần, không gọi API). Chỉ chép trong cùng một toà.
  - Bản vẽ: tầng đích chưa có bản vẽ nhận cả bản vẽ + mốc; có bản vẽ cùng `width/height` chỉ nhận `anchor/end/depthScale`;
    khác khổ thì bỏ qua (phải tự căn).
  - Vùng (đa giác pixel) và x/y của điểm chỉ chép sang tầng cùng khổ; điểm luôn giữ lat/lng. Bỏ vùng/điểm trùng tên đã có.
    Điểm chọn theo loại, mặc định `FIXED_TYPES` (thang máy, thang cuốn, cầu thang, WC); phòng không chép vì mỗi tầng một tên.
  - Lối đi: nút của tầng đích bị thay hết (cạnh dính vào chúng mất theo), chép nút + cạnh cùng tầng với mã mới
    `<toà>-<mức>-c…`. "Nối thang": đi theo thứ tự mức của cả toà, nối nút thang chép với nút chép ở tầng liền kề,
    hoặc với nút thang sẵn có cách < 3 m nếu tầng liền kề không nằm trong lần chép.
  - Gửi tuần tự: `setPlan` từng tầng → `createZone` → `locations/import` → `PUT walkways` (một lần). Không gộp giao dịch:
    lỗi giữa chừng thì phần đã gửi vẫn còn.
- **Mã QR** = id nút lối đi, URL `/q/<slug>/<mã>`. Gợi ý = nút thang + giao lộ ≥ 3 nhánh, cách nhau ≥ 30 m.
  Backend chưa có bảng mã QR nên danh sách đã chọn / đã in / đã dán (`printed[]`, thời điểm `times{}`) lưu tạm
  `localStorage["indoor-map.qr.<venueId>"]` (dữ liệu cũ vẫn đọc được). In tem: `qr-print?codes=a,b` hoặc mọi mã đã tạo.
- **Kiểm tra trước khi xuất bản** chạy hoàn toàn ở client (`analyzeVenue` + routing 50 cặp ngẫu nhiên).

- Phiên hết hạn: 401 → `auth.tsx` đặt cờ `expired`, `RequireAuth` chuyển tới `/login?next=…&expired=1`.
- Rời trang khi chưa lưu chỉ chặn bằng `beforeunload` (app dùng `BrowserRouter`, chưa có `useBlocker`).

## Việc còn chờ backend

API thống kê lượt xem/tìm kiếm, nhật ký hệ thống, cấu hình hệ thống, bảng mã QR, mốc camera, lịch sử phiên bản xuất bản,
quy trình mẫu theo loại hình (UC029) và phiên bản quy trình (BR-35), thông báo, đặt lại mật khẩu, chế độ bảo trì, thành viên địa điểm.

## Kiểm thử

`tsc -b`, `eslint`, `vite build`, 18 test core đều qua. Luồng giao diện đã chạy end-to-end bằng Playwright
trên API giả lập (không commit) — cần chạy lại với backend Spring Boot thật.
