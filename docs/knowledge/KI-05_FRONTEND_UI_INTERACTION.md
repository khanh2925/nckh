# KI-05: Giao Diện Người Dùng & Tương Tác React (Frontend UI & Interaction)

## 1. Kiến Trúc Quản Lý Trạng Thái (Central State Management)

Ứng dụng Frontend được thiết kế theo mô hình State tập trung tại `App.jsx`, đóng vai trò là "Single Source of State" điều phối luồng dữ liệu xuống các components con:

```text
                             ┌──────────────┐
                             │   App.jsx    │
                             └──────┬───────┘
         ┌──────────────────┬───────┴──────────┬─────────────────┐
         ▼                  ▼                  ▼                 ▼
   ┌───────────┐      ┌───────────┐      ┌───────────┐     ┌───────────┐
   │  Header   │      │  MapView  │      │ SearchBox │     │ Admin/    │
   │ (Ga/Tầng) │      │ (Leaflet) │      │ (Tiếng V) │     │ Routing   │
   └───────────┘      └───────────┘      └───────────┘     └───────────┘
```

### Các State Trọng Tâm:
1. **Dữ liệu & Định danh**:
   - `locations`: Danh sách toàn bộ địa điểm tải từ backend (`GET /api/locations`).
   - `terminal` & `floor`: Nhà ga đang chọn (`T1`, `T2`, `T3`) và Tầng đang hiển thị (`0`, `1`, `2`, `3`).
   - `selectedId`: ID của địa điểm đang được mở popup chi tiết (`LocationDetail.jsx`).
2. **Chế độ Chỉ đường (Routing Mode)**:
   - `isRouting`: Cờ bật/tắt giao diện chỉ đường.
   - `routeFrom`, `routeTo`: Điểm xuất phát và điểm đích, là một địa điểm hoặc một vị trí bất kỳ bấm trên mặt bằng (`isPoint: true`).
   - `pickTarget`: đầu nào sẽ nhận cú bấm tiếp theo trên bản đồ (nút tâm ngắm trong `RoutePanel`); mặc định là đầu còn thiếu.
   - `route`: Kết quả tính toán từ `useMemo` gọi `findRoute(walkways, from, to)` (xem KI-03).
3. **Chế độ Quản trị (Admin Mode)**:
   - `role`: `"user"` hoặc `"admin"`.
   - `editingId`: ID địa điểm đang chỉnh sửa hoặc `"new"` khi thêm mới.
   - `isPicking` & `pickedPoint`: Chế độ nhấp trực tiếp lên bản đồ để lấy tọa độ `lat, lng`.
   - `adminTab`: `"locations"` (CRUD địa điểm) hoặc `"walkways"` (vẽ lối đi bằng `useWalkwayEditor`).

---

## 2. Các Thành Phần Giao Diện Chính

### 2.1. Bản Đồ Tương Tác (`MapView.jsx`)
- Sử dụng **Leaflet** kết hợp plugin xoay bản đồ `leaflet-rotate`.
- **Lớp phủ mặt bằng (SVG Floor Overlay)**: Tự động đổi file SVG mặt bằng theo `terminal` và `floor` tương ứng (được định nghĩa trong `data/floors.js`).
- **Render Marker**:
  - Tự động gán Icon và Màu sắc dựa trên phân loại loại địa điểm (`data/locationTypes.js`).
  - Hỗ trợ tooltip xem nhanh khi hover chuột (`Hover Preview`).
- **Tương tác click trên bản đồ**:
  - Ở chế độ Admin Pick: Bắt sự kiện click để lấy tọa độ pixel `projection.toImagePoint(latlng)`.
  - Ở chế độ xem: Mở chi tiết địa điểm hoặc chọn điểm đi/đến.

### 2.2. Tìm Kiếm Thông Minh Bỏ Dấu Tiếng Việt (`SearchBox.jsx` & `text.js`)
- Người dùng có thể tìm kiếm không dấu hoặc có dấu (Ví dụ: `cua 14` tìm ra `Cửa 14`, `ve sinh` tìm ra `Nhà vệ sinh`).
- Hàm `normalizeText` trong `text.js` chuẩn hóa ký tự Unicode và loại bỏ toàn bộ dấu thanh/dấu mũ tiếng Việt.

- Kết quả ưu tiên nhà ga rồi tầng đang xem, ghi rõ `Loại · Ga · Tầng · Khu`. Bàn phím: ↑ ↓ chọn, Enter mở, Esc đóng (combobox/listbox ARIA). Danh sách đóng khi ô tìm kiếm mất focus.

### 2.3. Lọc Theo Nhóm Danh Mục (`CategoryFilter.jsx`)
- Phân loại trực quan:
  - 🚪 **Cửa ra máy bay (Gates)**
  - 🛂 **Thủ tục & An ninh (Check-in, Security)**
  - 🍜 **Ăn uống & Mua sắm (F&B, Duty Free)**
  - 🚻 **Tiện ích công cộng (Restrooms, ATM, Information)**
  - 🚗 **Giao thông & Đỗ xe (Taxi, Parking, Shuttle Bus)**

### 2.4. Quản Trị Trực Tiếp Cho Admin (`AdminPanel.jsx` & `AdminLocationForm.jsx`)
- Cho phép Admin xem danh sách theo tầng, tìm kiếm, sửa thông tin, xóa và thêm địa điểm mới.
- Tính năng **Chọn tọa độ trực quan trên bản đồ (Point Picker)**: Admin chỉ cần nhấn "Chọn trên bản đồ" và click vào vị trí mong muốn, tọa độ pixel `x, y` và `lat, lng` sẽ tự động điền vào form.

## 2.5. Quy ước giao diện điện thoại (< 768px)

- Header 2 dòng: logo + ô chọn nhà ga (đóng vai trò tiêu đề); dòng dưới là tab tầng tên ngắn (`floorLabel`: "Tầng trệt", "Tầng 1"), tên đầy đủ ở `title`.
- Chi tiết địa điểm, chỉ đường, Admin là bottom sheet trượt lên. Khi chọn địa điểm, bản đồ đặt nó ở ~30% chiều cao màn hình để không bị sheet che. Bản đồ xoay (bearing 85°) nên dời bản đồ bằng `containerPointToLatLng`, không dùng `panBy` (panBy đi theo trục chưa xoay).
- Panel xuất hiện có hiệu ứng ngắn; tắt khi `prefers-reduced-motion`.
- Marker cửa ra máy bay chỉ hiện số khi tên dạng `Cửa 09` / `Cửa 01-05` (độ rộng theo độ dài số); tên khác (dữ liệu gán nhầm loại, ví dụ "Cửa Hàng Sasco") dùng icon thường.
- Chi tiết: điện thoại là link `tel:`, website mở tab mới; giờ mở cửa tiếng Anh từ dữ liệu crawl được đổi sang tiếng Việt / 24 giờ ("24 Hours" → "Mở cửa 24 giờ", "5AM-9PM" → "05:00 – 21:00").

## 2.6. Hiệu năng bản đồ (zoom)

- Mặt bằng và ảnh khuôn viên vẽ bằng **SVG nhúng** (`utils/inlineSvg.js` + `L.svgOverlay`), không dùng `L.imageOverlay(url)`. Ảnh `<img>` SVG bị vẽ lại toàn bộ sau mỗi lần zoom (khuôn viên ~24000×15000 px ở zoom 19.5) làm bản đồ đơ; SVG nhúng chỉ vẽ phần trong màn hình. `inlineSvg` thêm tiền tố cho class/id vì các file CorelDRAW trùng tên class (`.fil0`…).
- Marker địa điểm được tạo một lần và cache theo id; zoom/xoay chỉ tính lại marker nào đủ chỗ hiện (ẩn/hiện), kéo bản đồ không đụng marker. Không dùng CSS `filter` trên pane bản đồ.
- `zoomDelta: 1` (nút +/−). Con lăn chuột và **chụm touchpad** dùng `utils/smoothWheelZoom.js` (tắt `scrollWheelZoom` của Leaflet): mỗi sự kiện wheel đổi zoom đích và vẽ lại ngay ở khung hình kế tiếp bằng `map._move(..., { pinch: true })`, giữ điểm dưới con trỏ đứng yên (tính cả góc xoay bản đồ), hết cử chỉ thì snap như pinch của leaflet-rotate. Handler mặc định của Leaflet chờ ngừng cuộn mới animate nên zoom bằng touchpad bị trễ, không bám tay.

## 2.7. Ứng dụng quản trị `/admin` (`src/admin/`)

Trang công khai (`App.jsx`) chỉ có bản đồ, tìm kiếm, chỉ đường; không còn chế độ Admin. `Root.jsx` chuyển mọi đường dẫn `/admin…` sang `AdminApp` sau khi đăng nhập (`LoginDialog asPage`). Không dùng thư viện router: `history.pushState` + `popstate`; Cloudflare/Vite trả `index.html` cho mọi đường dẫn.

| Đường dẫn | Trang | Nội dung |
|---|---|---|
| `/admin` | `OverviewPage` | Bảng theo nhà ga/tầng (số địa điểm, điểm lối đi, % chỉ đường tới được, mảnh rời), "Việc cần làm", số địa điểm theo nhóm |
| `/admin/locations` | `LocationsPage` + `LocationEditor` (+ `LocationsTable`) | **Bản đồ là trung tâm**: trái = danh sách địa điểm của tầng đang xem (tìm kiếm thì tìm mọi nhà ga, lọc nhóm), giữa = bản đồ (chọn ga/tầng ở góc; bấm marker để sửa), phải = ngăn sửa khi đang sửa. "Thêm địa điểm"/"Dời vị trí" → chế độ đặt (con trỏ ngắm, thông báo dưới bản đồ, Esc hủy) → bấm mặt bằng; ga/tầng lấy theo chỗ đặt, không chọn tay. Chế độ "Bảng": tìm/lọc/sắp xếp mọi địa điểm, bấm dòng → mở trên bản đồ. Xóa bấm 2 lần. URL `?edit=<id>`, `?view=table`, `?terminal=T2&floor=0` |
| `/admin/walkways` | `WalkwaysPage` | Trình vẽ lối đi toàn màn hình (`useWalkwayEditor` với `initialNetwork`) + `WalkwayPanel` và kiểm tra lối đi. `?terminal=T2`. Rời trang khi chưa lưu → hỏi lại (cả khi đóng tab) |
| `/admin/quality` | `QualityPage` | Lối đi: % tới được, mảnh rời, thang chưa nối. Dữ liệu (`admin/dataChecks.js`): loại cửa ra máy bay nhưng tên không phải số cửa, tên "vệ sinh" sai loại, "Của" gõ nhầm "Cửa", chưa phân loại, thiếu lat/lng, nghi trùng (cùng tên, cùng tầng, < 3 m), cách lối đi > 20 m. Mỗi dòng có "Sửa"/"Vẽ lối đi" |

Giao diện: `admin/admin.css`, font Be Vietnam Pro (Google Fonts trong `index.html`). Sidebar màu than chì, trang hiện tại đánh dấu bằng ô vàng `#F2B705` (kiểu biển chỉ dẫn sân bay); màu đỏ thương hiệu chỉ cho logo và xóa. Dưới 992px sidebar thành thanh biểu tượng phía trên; trang Địa điểm xếp bản đồ trên, danh sách dưới, ngăn sửa phủ toàn màn hình. `MapView` theo dõi kích thước khung (ResizeObserver → `invalidateSize`) vì panel bên cạnh mở/đóng làm đổi kích thước bản đồ.

Đăng nhập: `api/auth.js` (`login`, `logout`, `getSession`, token trong `sessionStorage` + bộ nhớ). `request()` trong `locationApi.js` gắn `Authorization: Bearer` cho POST/PUT/DELETE; bị 401/403 → xóa phiên, sự kiện `admin-session-expired` → `AdminApp` hiện hộp đăng nhập, dữ liệu đang sửa vẫn giữ.

## API khi deploy cloud

locationApi.js dùng VITE_API_BASE_URL là origin Render ở production; không đặt biến thì local dùng /api qua Vite proxy, bản build dùng file JSON trong public/data. Bản build không có Admin (`canEdit`). Không đặt credentials database trong frontend. Chi tiết tại [hướng dẫn](../CLOUD_DEPLOYMENT.md).

## Bản thử IndoorMap trên Expo

- `Mobile-App/src/app/index.js` và `Mobile-App/App.js` dùng chung `src/indoor/Explorer.js` cho Expo Router và Snack. Bản cũ vẫn mở được ở `/airport`.
- `src/indoor/catalog.js` định nghĩa nhóm điểm, nhãn và tiện ích theo địa điểm. Nhóm hiển thị phụ thuộc vào các điểm hiện có trong tòa nhà. Sân bay dùng `src/data/plans.js`. Trường học và bệnh viện dùng `src/data/campus.js`.
- `Plan.js` và `route.js` trong `src/indoor` dùng tọa độ mặt bằng của từng tầng và mạng lối đi mẫu. Không gọi API định vị hay ghi dữ liệu máy chủ. Mốc QR, bản nháp và danh sách lưu chỉ tồn tại trong phiên. Xem [cách thử](../../Mobile-App/README.md).
- App mở vào trang `world` (`src/indoor/World.js`): bản đồ phố OpenStreetMap (dùng lại `src/map/TileLayer.js`, phủ lớp xám cho dịu) có ghim các địa điểm. Mỗi địa điểm có `spots` trong `catalog.js` là toạ độ tâm từng toà nhà (WGS84; sân bay tính từ `geo` của mặt bằng, trường và bệnh viện mẫu là toạ độ thử). App xin quyền vị trí bằng `expo-location`; có vị trí thì danh sách xếp theo khoảng cách, nơi gần nhất được tô nổi và bản đồ tự khung cả chỗ mình đứng lẫn toà nhà gần nhất. Chạm ghim hoặc dòng trong danh sách gọi `app.enter(venue, code)` để vào thẳng bản đồ trong nhà (trang `map`); nút quay lại từ `map` về `world`. Tab đầu là Bản đồ, Khám phá là tab thứ hai. Mặt bằng có `geo` (các ga sân bay) vẽ nền phố bên dưới trong `Plan.js`.
- Quy trình nằm trong `src/indoor/journeys.js`: `JOURNEYS` theo loại địa điểm (sân bay có Đi máy bay và Vừa hạ cánh, bệnh viện có Khám bệnh, trường có Buổi học đầu tiên). Mỗi bước có `find`/`fallback` để chọn nơi làm bước đó trong toà nhà đang xem. Màn Khám phá hiện mục Quy trình ngay dưới ô tìm kiếm; `src/indoor/Journey.js` là màn vuốt từng thẻ lớn, hình minh hoạ lấy từ `src/StepArt.js` theo khoá bước. `Explorer` giữ `journey` (quy trình đang mở) và `journeyDone` (mã `quytrinh.buoc` đã xong, xoá khi đổi địa điểm).
- Chỉ đường trong app (`src/indoor/route.js`) tìm trên một đồ thị chung cho cả toà nhà: nút lối đi của mọi tầng, nút thang (nối vào lối đi gần nhất) và cạnh dọc giữa hai thang cùng loại chồng lên nhau (lệch dưới `STACK` = 15 m) ở hai tầng liền kề. Đổi tầng quy ra mét: `BOARD` tính một lần khi vào và ra khỏi thang (thang máy 50, thang cuốn 10, thang bộ 0), `CLIMB` tính cho mỗi tầng (thang máy 8, thang cuốn 30, thang bộ 45); nhờ vậy lên một tầng app gợi ý thang cuốn hoặc thang bộ, lên nhiều tầng thì chọn thang máy. Lối đi trong dữ liệu có chỗ đứt: khe dưới `BRIDGE` = 25 m nối thẳng, khe lớn hơn vẫn nối nhưng tính gấp đôi cộng `GAP` = 60 m. Điểm đi và điểm đến gắn vào 4 nút gần nhất. Đường đi được chia thành chặng theo tầng (`legs`), có thể đổi tầng nhiều lần; mỗi lần đổi tầng là một bước có `transfer: { from, to, lift }`. Đồ thị được dựng một lần cho mỗi toà rồi giữ lại.
- Khi mô phỏng đi bộ, bước có `transfer` hiện thẻ số tầng lớn và nút "Đã tới Tầng N"; nhãn tầng trên bản đồ đổi màu khi vừa ra khỏi thang. Nút "3D" trên bản đồ trong nhà (toà nhiều tầng, trang `map` và `route`) mở `src/indoor/Stack3D.js`: các tầng vẽ nghiêng xếp chồng bằng SVG, tầng thấp ở dưới, chạm một tầng để vào mặt bằng tầng đó. Toà trên 5 tầng chỉ trải rộng tầng đang xem, hai tầng kề và các tầng tuyến đường đi qua; các tầng còn lại ép thành lát mỏng có nhãn gộp ("Tầng 3–14"), chạm vào thì mở các tầng quanh giữa nhóm. Khung tấm tầng tính từ đường SVG của mặt bằng. Đang chỉ đường thì tuyến vẽ xuyên các tầng, đoạn đi thang là nét đứt.
- Chấm trên bản đồ trong nhà tô theo loại (`mapColors` trong `palette.js`: ăn uống, vệ sinh, thang, thủ tục); các nút tiện ích dưới bản đồ dùng cùng màu làm chú giải. Phần còn lại của app chỉ dùng màu thương hiệu.
- Đại học IUH có 12 toà (`src/data/iuh.js`, mã `IUH_A`, `IUH_E`, ... sinh bằng `scripts/build-iuh-data.py`). Đường bao toà lấy từ OpenStreetMap (`scripts/iuh-buildings.json`), nên mặt bằng nằm đúng chỗ và đúng góc trên nền phố; số tầng (4 đến 12) và phòng bên trong là dữ liệu mẫu: hành lang giữa, phòng hai bên, thang bộ hai đầu, thang máy cùng một chỗ ở mọi tầng. Mỗi tầng có `frame` (khung bao toà) để bản đồ mở vừa cả toà nghiêng. Nhà E cũ trong `campus.js` không dùng nữa. Mỗi địa điểm có `unit` (nhà ga, toà nhà, khu) cho chữ "Chọn toà nhà", "12 toà nhà".
- Bản đồ trong nhà (`Plan.js`) nhận `neighbors`: các toà khác cùng địa điểm, đặt vào toạ độ tầng đang xem qua `geo` của hai mặt bằng (`placeNear`). Có toà bên cạnh thì cho thu nhỏ tới 0,15 lần khung vừa toà (không có thì 0,65); thu nhỏ dưới 0,5 thì ẩn điểm trong toà, chỉ hiện viền và tên các toà, bấm tên để sang toà đó. Chỉ bật ở trang bản đồ, không bật khi đang chỉ đường. Địa điểm có `ground` (IUH: `IUH_GROUND`, ranh giới trường và đường quanh trường lấy từ OSM, sinh từ `scripts/iuh-ground.json`) thì vẽ nền đó, không tải nền phố OSM; ở xa, toà đang xem vẽ gọn thành một khối màu nhấn.
- Các màn phụ của khách trên Mobile-App (`src/indoor/Extras.js`, trạng thái trong `Explorer.js`):
  - **Quét mã QR** (trang `scan`, `expo-camera`): xin quyền camera, khung ngắm, nhập mã tay, báo mã lạ. Mã mốc là `uid` của điểm (`<toà>-<tầng>-<id>`), đọc được cả đường dẫn có `?at=<mã>`. Quét xong gọi `app.arrive(p)`: đang có điểm đến thì vẽ tuyến luôn, chưa có thì mở bảng "Bạn đang ở đây".
  - **Bạn đang ở đâu?** (trang `pin`): kéo bản đồ cho dấu ngắm trùng chỗ đứng; `Plan` nhận ref `pin` và ghi toạ độ bản vẽ ở giữa khung. Điểm đi tạo ra có `uid: 'pin'`.
  - **Cài đặt** (tab thứ tư, thay tab Quản lý của bản mẫu): chỉ dùng thang máy (`planRoute` với `liftOnly`, không có tuyến thì dùng tuyến thường), rung khi tới chỗ rẽ (`expo-haptics`), đọc chỉ dẫn (`expo-speech`, vi-VN), xoá điểm đã lưu.
  - **Menu Thêm khi đang đi**: các bước, chia sẻ tuyến, báo sai đường, cài đặt, kết thúc chỉ đường (có hỏi lại).
  - **Chia sẻ tuyến**: `Share` của hệ điều hành, liên kết có `?to=<uid>&from=<uid>`; mở liên kết thì vào thẳng tuyến hoặc điểm đến (`Linking.useURL`).
  - **Báo sai đường** (trang `report`): loại lỗi, ghi chú, kèm tuyến. Chưa có backend nên báo cáo lưu trên máy (`store.js`, khoá `reports`).
  - Điểm đã lưu và cài đặt lưu bằng AsyncStorage (`src/indoor/store.js`), mở lại app vẫn còn.
- Quy trình thủ tục trên Mobile-App (`src/indoor/journeys.js`, `Journey.js`):
  - Tab **Thủ tục** (trang `journeys`) liệt kê quy trình của mọi địa điểm; tab Khám phá vẫn hiện quy trình của địa điểm đang xem.
  - Mỗi quy trình có thể có **câu hỏi đầu** (`ask`), bước có `when(answer)` chỉ hiện khi khớp câu trả lời (`stepsFor`). Sau đó là **tổng quan** (các bước, nơi làm, số phút) rồi **từng bước** dạng thẻ lớn.
  - Một bước có nhiều nơi làm được thì khách đổi nơi (`placesFor`, lưu trong `journeyPicks`).
  - "Chỉ đường tới đây" gọi `app.guide(place, stepId)`: đã biết chỗ đứng thì vẽ tuyến luôn. Tới nơi, thẻ Đã tới có nút "Đã xong bước này" (`app.finishStep`): đánh dấu xong, lấy nơi đó làm điểm đi cho bước kế, quay lại quy trình.
  - Bước đã xong, câu trả lời và nơi đã chọn lưu trên máy (`store.js`, khoá `journeys`). Dữ liệu quy trình vẫn viết sẵn trong app, chưa lấy từ backend.
- Bản đồ phố mở đầu (`World.js`): phóng gần thì mỗi toà vẽ thành khối màu theo đường bao thật (`FOOTPRINTS`, lấy tầng có đường bao gọn và rộng nhất), kiểu bản đồ nhà ga của VietJet. Toà cách nhau đủ xa (Ga T1, Ga T2) thì mỗi toà một ghim; toà sát nhau (khuôn viên IUH) thì một ghim cho cả địa điểm, tên toà ghi nhỏ trên khối, bấm để vào toà đó. Nền phố OSM mờ hơn khi nhìn gần.
- Chữ trên giao diện không dùng dấu chấm giữa để nối thông tin; dùng dấu phẩy.
- Màu chủ đạo của app là xanh ngọc, một tông duy nhất: `blue` trong `Kit.js` là `#0A8476` (icon, chữ nhấn, nút chính, tuyến đường), nền ô và icon tiện ích là `#DCF5F0`. Icon và chữ đặt trên nền nhạt phải đủ tương phản (khoảng 4:1 trở lên). Nền bản đồ tầng trong `Plan.js` để xám trung tính cho tuyến xanh ngọc nổi lên. App cũ ở `/airport` vẫn còn màu xanh dương.

### Cập nhật giao diện bản đồ Mobile-App

- Ghim và danh sách IUH cùng mở trang `campus`, căn vừa 12 tòa. Chạm khối nhà, mã nhà hoặc chọn từ danh sách để vào `map`. Quay lại hoặc thu nhỏ qua ngưỡng 0,56 ở IUH sẽ về khuôn viên. Bản đồ phố giữ khung nhìn trước khi vào tòa.
- Tìm từ bản đồ phố áp dụng cho mọi địa điểm. Tìm và lọc trong IUH áp dụng cho cả trường. Thanh tầng 2D giữ độ phóng khi chuyển tầng. Tòa trên 5 tầng có bảng chọn dạng lưới, kể cả khi mở một nhóm tầng trong 3D.
- Trong chế độ xem tuyến, thanh chặng tách tầng đi, đoạn đi thang, tầng đến và khuôn viên nếu có. 3D chỉ hiện tầng có chặng trong tòa hiện tại. Bước mô phỏng xác định theo tòa và tầng hoặc chặng ngoài trời. Xem thêm KI-03 mục 5.
