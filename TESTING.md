# Kết quả kiểm tra — 13/11/2026

## Đã đạt

- `npm run build`: TypeScript strict và Vite production build.
- `cargo check --manifest-path src-tauri/Cargo.toml`: toàn bộ Rust/Tauri commands, plugins và capabilities.
- `cargo test --manifest-path tests/core/Cargo.toml`: **9/9** kiểm thử engine và SQLite production.
- `npm run test:ui`: **4/4** Playwright tests; kiểm tra CRUD, Start/Pause, lọc lịch sử, lỗi backend, widget 260×84 và viewport 760px. IPC được giả lập riêng trong bộ test UI.
- `npm run tauri build`: executable Windows và NSIS installer, Rust 1.100.0 GNU x64 + GCC hiện có trên máy.

## Kiểm tra ứng dụng Windows thật

Đã chạy executable release và bản portable bàn giao, dùng SQLite thật:

1. Khởi động thành công, tạo timer 1 giờ.
2. Rust đếm ngược; bật widget và hiển thị cùng timer.
3. Tạm dừng từ widget; main chuyển sang trạng thái dừng, cả hai hiển thị `00:59:38`.
4. SQLite ghi một phiên đúng **22 giây**.
5. Đóng rồi mở bản portable; vẫn giữ **3578 giây** và phiên đã lưu.
6. Xuất JSON bằng hộp thoại Windows, đọc lại tệp và kiểm tra đúng schema/version/dữ liệu.
7. Nhập lại tệp bằng chế độ Merge; vẫn chỉ có một timer và một phiên, không trùng ID.

Sau kiểm tra, ứng dụng đã được đóng và duy nhất timer thử nghiệm có UUID đã ghi nhận cùng lịch sử liên quan đã được dọn khỏi SQLite. Không đưa dữ liệu thử vào bộ cài hoặc ZIP portable.

Bản GNU phụ thuộc `WebView2Loader.dll`. DLL đã có cạnh `releases/Tempo.exe` và trong ZIP portable; NSIS tự đóng gói loader. Bộ cài NSIS đã tạo thành công nhưng chưa chạy quy trình cài đặt vào hệ thống.

Ảnh `artifacts/dashboard.png`, `timer-form.png`, `widget.png` được tạo bằng kiểm thử UI với dữ liệu fixture để minh họa giao diện; không phải dữ liệu được cài sẵn trong ứng dụng.

## Phạm vi chưa xác minh

- Chưa build hoặc chạy Linux trong môi trường Windows này. Có cấu hình `.deb`/`.AppImage` và GitHub Actions cho Ubuntu.
- Chưa xác minh popup/âm thanh hệ thống lúc hết giờ trên bản đã cài đặt, hoặc kéo widget trên nhiều màn hình/DPI.
- Reset tuần, hoàn thành timer, phục hồi checkpoint khi crash và rollback import đã được kiểm thử ở engine/SQLite; chưa mô phỏng mất điện hay chờ qua mốc tuần trên desktop thật.
- Chưa ký số bộ cài Windows.

## Tính toàn vẹn tệp

`releases/SHA256SUMS.txt` chứa SHA256 của executable, installer, loader DLL và ZIP portable.
