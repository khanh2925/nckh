# KI-03: Chỉ Đường & Mạng Lối Đi (Indoor Routing & Walkway Network)

## 1. Mạng lối đi (walkway network)

Đồ thị vô hướng, lưu trong PostgreSQL (bảng `walkway_nodes`, `walkway_edges`, file `Back-End/database/03_walkways_schema.sql`), đọc/ghi qua `GET/PUT /api/walkways` (Spring Data JPA: entity `WalkwayNode`, `WalkwayEdge`, xem KI-04). Bản web tĩnh đọc `Front-End/public/data/walkways.json` (xuất bằng `npm run export-data`).

```text
{ "nodes": [ { "id": "T1-1-17", "terminal": "T1", "floor": 1, "lat": 10.8137, "lng": 106.6618, "connector": "Thang máy" } ],
  "edges": [ { "from": "T1-1-17", "to": "T1-0-42" } ] }
```

- **Node**: một điểm trên hành lang, tọa độ lat/lng (WGS84) như địa điểm. `connector` chỉ có ở điểm đổi tầng ("Thang máy", "Thang cuốn", "Thang bộ").
- **Edge**: đoạn đi thẳng được giữa 2 node, đi được 2 chiều. Hai node khác tầng = trục thang.
- Dữ liệu ban đầu (`04_walkways_seed.sql`) được **sinh tự động** từ mặt bằng SVG (đường tâm hành lang) và các địa điểm thang máy/thang cuốn/thang bộ. Đây là bản nháp: Admin cần kiểm tra và vẽ lại chỗ sai.

## 2. Admin vẽ lối đi (`WalkwayPanel.jsx`, `hooks/useWalkwayEditor.js`)

Admin → tab **Lối đi**. Bản nháp là cả mạng lối đi; chỉ ghi vào database khi bấm **Lưu lối đi** (PUT thay toàn bộ, trong 1 transaction).

| Công cụ | Thao tác |
|---|---|
| Vẽ | Bấm mặt bằng = thêm điểm nối với điểm trước; bấm điểm có sẵn = nối tới nó; bấm giữa một đoạn = chèn điểm (rẽ nhánh). Esc / bấm lại điểm cuối = kết thúc nét |
| Chọn | Đánh dấu điểm là thang, "Nối tới tầng này" (tạo/nối điểm thang cùng vị trí ở tầng khác), xóa điểm |
| Xóa | Bấm điểm (xóa cả đoạn nối) hoặc bấm đoạn |

Kéo điểm để dời vị trí. Ctrl+Z hoàn tác. Mở "Chỉ đường" khi đang vẽ để thử ngay trên bản nháp (lúc đó bản đồ khóa chỉnh sửa).

### Kiểm tra lối đi (`utils/walkwayCheck.js`)

Cuối tab **Lối đi** có mục **Kiểm tra lối đi** cho nhà ga đang xem, tính lại trên bản nháp sau mỗi thay đổi (vài ms):

- **Mảnh chính** = mảnh có nhiều địa điểm nối vào nhất. Các mảnh khác là **mảnh rời**: vẽ màu đỏ trên bản đồ, điểm của chúng tô đỏ.
- **Địa điểm không tới được**: `noWalkway` = không có đoạn lối đi cùng tầng trong 60 m; `isolated` = chỉ nối được vào mảnh rời.
- **Thang chưa nối tầng**: điểm có `connector` nhưng không có cạnh sang tầng khác.
- Thanh tiến độ `tới được / tổng` địa điểm. Bấm một mục → chuyển tầng, đưa bản đồ tới đó và khoanh đỏ.

`checkWalkways` dùng lại `buildGraph`, `findPieces`, `findEntries` của `routing.js` (đã export), nên "tới được" trùng đúng với việc `findRoute` tìm được đường từ mảnh chính (đã đối chiếu 264/264 địa điểm T2). Khi đổi luật nhập mạng (60 m, chiếu lên đoạn) trong routing, kiểm tra tự đổi theo.

Kết quả trên dữ liệu seed (23/10/2026): T1 189/189, T3 247/247, **T2 168/265 (63%)**: 4 mảnh rời, phần lớn Tầng trệt T2 tách khỏi mạng chính.

## 3. Thuật toán (`utils/routing.js`)

1. **Điểm bất kỳ**: điểm đi/đến là một địa điểm hoặc một vị trí bấm trên mặt bằng (`{ isPoint, terminal, floor, lat, lng }`). Chỉ hỗ trợ trong cùng một nhà ga.
2. **Nhập vào mạng**: tìm điểm gần nhất trên **đoạn** lối đi gần nhất cùng tầng (chiếu vuông góc lên đoạn, tối đa 60 m), không chỉ node gần nhất. Mạng có thể có nhiều "mảnh" chưa nối; hai đầu phải vào cùng một mảnh, chọn mảnh có tổng quãng đi bộ vào mạng ngắn nhất.
3. **Dijkstra** trên đồ thị + 2 node tạm (điểm vào/ra). Trọng số: cùng tầng = mét thật (lat/lng quy ra mét), đổi tầng = 30 m phạt.
4. **Chia chặng theo tầng** (`legs`): mỗi chặng có `floor`, `points` (lat/lng), `distance`, `connector` dùng để rời tầng.

Thời gian: `distance / 1.2 m/s + (số chặng - 1) × 45 s`, làm tròn lên phút.

## 4. Hiển thị (`MapView.jsx`)

Chỉ vẽ chặng của tầng đang xem: chấm xanh, icon người đi bộ có mũi tên hướng đi, nút đổi tầng ở cuối chặng, ghim ở đích. Điểm đi/đến chọn trên bản đồ có marker riêng khi chưa có đường.

## 5. Mô phỏng trên Mobile-App

- Trong cùng tòa, `src/indoor/route.js` chia đường thành chặng theo tòa và tầng. Mỗi chặng lưu điểm ra khỏi thang (`arrival`) và điểm lên thang tiếp theo (`lift`) khi có. Thời gian mẫu gồm đi bộ 1,2 m/s, chờ thang máy 35 giây và 5 giây mỗi tầng, hoặc 25 giây mỗi tầng với các thang khác.
- Giữa hai tòa thuộc IUH, ghép đường tới sảnh tòa đi, đường qua khuôn viên rồi đường từ sảnh tòa đến. Chặng ngoài trời có `floor.outdoor`. Tọa độ của chặng này thuộc `IUH_GROUND`. Các nút lối đi trong `src/indoor/campus.js` dùng gốc (3000, 3000), mỗi đơn vị tương ứng 6 px trên nền. Dijkstra dùng cùng mạng lối đi mà `CampusLayer.js` vẽ.
- Mô phỏng đi bộ (`src/indoor/useWalk.js`) làm theo màn Đang đi của bản web (`useTripEngine`): một chấm tự tiến dọc tuyến 1,3 m/giây (có nút 1×, 2×, 4×), bản đồ bám theo chấm, đoạn đã đi tô xám. Thanh trên báo chỗ rẽ sắp tới và số mét còn lại. Tới thang thì dừng, chờ bấm "Đã tới Tầng n" mới sang tầng mới; ra vào toà thì đi tiếp không hỏi. Tới đích hiện số mét và thời gian đã đi. Để biết đang ở bước nào, mỗi bước trong `route.steps` có `leg` (chặng) và `off` (mét tính từ đầu chặng), mỗi chặng có `meters`.
- Phòng, sảnh, lối nối và thời gian là dữ liệu giả lập. Không sử dụng cho dẫn đường thực địa. Các địa điểm khác vẫn chỉ hỗ trợ dẫn đường trong cùng một tòa.
