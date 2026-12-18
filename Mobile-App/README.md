# IndoorMap trên điện thoại

[Mở bản thử trên Expo Snack](https://snack.expo.dev/dPdIFljg2PQtEreNprDkY?platform=web&preview=true)

Mở **Web** để dùng ngay hoặc **My Device** để lấy mã QR cho Expo Go tương thích với SDK 57. Bản Snack dùng `react-native-svg` 15.15.4 và `react-native-safe-area-context` ~5.7.0. Mã của bản thử có thể xem được qua liên kết.

## Chạy từ dự án

Trong thư mục `Mobile-App`, chạy `npm ci` rồi `npm start`. Dự án trên máy dùng Expo SDK 58. Trang `/` mở IndoorMap. Trang `/airport` giữ bản thử sân bay cũ. Expo Router dùng `src/app`, còn Snack khởi chạy từ `App.js`. Hai bản dùng chung giao diện trong `src/indoor`.

## Thử các luồng

- Tại ga T1, chọn **08 → Chỉ đường → Soi chiếu an ninh → Mô phỏng đi bộ**. Chọn **Bước tiếp** để di chuyển, hoặc mở **Các bước** để chuyển thẳng đến một đoạn.
- Chọn **Đổi địa điểm → Đại học IUH → E2.01 → Chỉ đường → Tìm mốc khác**. Gõ **sanh** và chọn **Sảnh chính** để xem hai chặng ở hai tầng.
- Chọn **Đổi địa điểm → Bệnh viện mẫu** để tìm chuyên khoa, quầy tiếp nhận và nhà thuốc. Chạm biểu tượng dấu trang ở chi tiết một điểm để thêm vào **Đã lưu**.
- Chọn **Quản lý → Tạo địa điểm** để tạo bản nháp. Bản nháp không xuất hiện trong danh sách địa điểm công khai.

## Giới hạn

Bản mẫu dùng dữ liệu đóng gói tại máy. Định vị QR chỉ mô phỏng, không dùng camera. Danh sách đã lưu, vị trí và bản nháp được giữ trong bộ nhớ đến khi tải lại ứng dụng. Tuyến đường và thời gian chỉ để thử giao diện, không dùng để điều hướng thực tế. Mỗi tuyến nằm trong cùng một tòa nhà hoặc nhà ga. Nếu dữ liệu không có lối nối, hãy chọn mốc khác.
