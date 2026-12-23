# Tempo — Quỹ thời gian cá nhân

Ứng dụng desktop tiếng Việt sử dụng **Tauri v2 + Rust + React + TypeScript + Tailwind CSS + SQLite**. Không cần tài khoản, API key hay dịch vụ backend.

## Bản Windows đã build

- [Bộ cài Windows x64](releases/Tempo_1.0.0_x64-setup.exe)
- [Bản portable Windows x64](releases/Tempo_1.0.0_windows-x64-portable.zip) — giải nén và chạy `Tempo.exe`, giữ `WebView2Loader.dll` cùng thư mục. Máy cần WebView2 Runtime.
- [SHA256 checksums](releases/SHA256SUMS.txt)
- [Ảnh giao diện](artifacts/dashboard.png), [widget](artifacts/widget.png).
- [Báo cáo kiểm thử và phạm vi đã xác minh](TESTING.md).

Bản Linux có cấu hình và workflow build sẵn, chưa được build/chạy trong phiên Windows này.

## Chạy ứng dụng

Cài Node.js 22 LTS, Rust stable và các dependency hệ thống của Tauri.

**Windows:** cách chuẩn là Rust `stable-x86_64-pc-windows-msvc`, Visual Studio Build Tools với **Desktop development with C++**, Windows SDK, và WebView2 Runtime. Xem [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

**Ubuntu/Debian:**

```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev librsvg2-dev libayatana-appindicator3-dev patchelf
```

Từ thư mục dự án:

```bash
npm ci
npm run tauri dev
```

`npm run dev` chỉ mở frontend Vite; các tính năng SQLite yêu cầu tiến trình Tauri. Ứng dụng hiển thị thông báo rõ ràng khi được mở trong trình duyệt thường và không ghi dữ liệu giả vào localStorage.

## Đóng gói

```bash
npm run tauri build
```

- Trên Windows: `src-tauri/target/release/bundle/nsis/*-setup.exe` và executable `src-tauri/target/release/tempo.exe`.
- Trên Linux: `src-tauri/target/release/bundle/deb/*.deb` và `src-tauri/target/release/bundle/appimage/*.AppImage`.
- `tauri.windows.conf.json` và `tauri.linux.conf.json` chọn định dạng tương ứng; build native trên mỗi hệ điều hành. [Tauri configuration files](https://v2.tauri.app/develop/configuration-files/)
- Workflow `.github/workflows/build.yml` đã cấu hình build/test Windows và Ubuntu rồi lưu bộ cài thành artifacts. Workflow chỉ chạy sau khi đưa dự án lên GitHub và kích hoạt workflow; không có bước tự phát hành release.
- Executable Windows cần WebView2; với bản GNU, giữ `WebView2Loader.dll` cạnh executable (đã có trong ZIP portable và NSIS). Bản NSIS có cơ chế bootstrap WebView2 của Tauri. Bộ cài hiện chưa được ký bằng chứng thư nhà phát hành.

## Các hành vi chính

- Thêm/sửa/xóa timer, màu tùy chọn, mục tiêu giờ/phút, lặp hàng tuần hoặc không lặp.
- Rust là nguồn trạng thái duy nhất. Hai cửa sổ gửi commands và nhận sự kiện `timer-state`; revision ngăn phản hồi cũ ghi đè trạng thái mới.
- Chỉ một timer chạy. Bắt đầu timer khác tự lưu phiên và tạm dừng timer trước.
- Đếm thời gian bằng `Instant` thay vì cộng/trừ theo số lần gọi interval của giao diện, nên việc render chậm không làm mất giây.
- Checkpoint SQLite mỗi 5 giây, lưu ngay khi thao tác và đóng app. Timer được tạm dừng khi đóng. Khi mở lại, bấm **Bắt đầu** để tiếp tục từ thời gian đã lưu; thời gian app không chạy không bị trừ.
- Nếu tiến trình bị kill hoặc mất điện, khôi phục checkpoint gần nhất: có thể mất tối đa khoảng 5 giây chưa checkpoint trong điều kiện hoạt động bình thường. Bảng phụ `active_session` phục hồi lịch sử phần phiên đã lưu, tránh đếm thời gian offline.
- Reset tuần theo 00:00 giờ local của ngày được chọn; kiểm tra lúc khởi động, khi thao tác, và mỗi phút. Reset tự động tạm dừng phiên đang chạy của timer đó và giữ lịch sử. Mốc giờ bị bỏ qua do DST dùng thời điểm local hợp lệ đầu tiên của ngày.
- Sửa mục tiêu giữ số giây đã dùng và tạm dừng timer được sửa. Reset thủ công giữ lịch sử; xóa timer xóa lịch sử liên quan.
- Hết giờ: lưu phiên đúng một lần và gửi notification hệ thống kèm tên âm thanh. Việc phát popup/âm thanh phụ thuộc quyền thông báo, chế độ Không làm phiền và sound theme của hệ điều hành; nên kiểm tra trên bản đã cài đặt.
- Widget mặc định ẩn, 260×84, nền trong suốt, luôn nổi, không hiện taskbar. Kéo vùng tên/đồng hồ để di chuyển; nút X chỉ ẩn widget. Đóng cửa sổ chính sẽ lưu và thoát cả ứng dụng.
- Plugin single-instance ngăn hai tiến trình đồng thời ghi cùng cơ sở dữ liệu.

## Sao lưu và khôi phục

Thanh công cụ có nút **Xuất JSON** và **Nhập JSON**, dùng hộp thoại chọn tệp native.

```json
{
  "version": 1,
  "exported_at": "2026-11-13T09:00:00Z",
  "timers": [],
  "sessions": []
}
```

Export tạm dừng timer đang chạy để bản sao lưu chứa đầy đủ phiên. Import kiểm tra phiên bản, UUID, ngày RFC3339, màu hex, giới hạn thời lượng, ID trùng trong tệp, tham chiếu timer và độ dài phiên. Giới hạn tệp 20 MB.

- **Gộp thêm:** giữ bản ghi hiện có khi trùng ID; thêm các ID mới.
- **Ghi đè toàn bộ:** thay thế cả timer và lịch sử, có xác nhận trước khi thực hiện.
- Import lỗi không thay đổi cơ sở dữ liệu. Ghi dữ liệu nằm trong một transaction SQLite; khi lưu thất bại, state mới chưa được công bố cho giao diện.

SQLite nằm tại `app.path().app_data_dir()/tempo.sqlite3`:

- Windows: `%APPDATA%/com.tempo.desktop/tempo.sqlite3`.
- Linux: `$XDG_DATA_HOME/com.tempo.desktop/tempo.sqlite3`, thường là `~/.local/share/com.tempo.desktop/tempo.sqlite3`.

`schema.sql` có hai bảng nghiệp vụ theo yêu cầu, `timers` và `sessions`, cùng bảng checkpoint phụ. `foreign_keys=ON`, WAL và `synchronous=FULL` được bật. SQLite được nhúng bằng `rusqlite/bundled`, không cần cài SQLite riêng.

Không cài `tauri-plugin-sql` vì SQL được thực thi trong Rust qua `rusqlite`; frontend không được cấp lệnh SQL tùy ý. Capabilities cấp quyền window/events/dialog/fs/notification. Quyền file cụ thể được bổ sung qua native file picker, không dùng quyền truy cập toàn bộ ổ đĩa.

## Cấu trúc

```text
src/
  App.tsx                  Cửa sổ chính, nhập/xuất dữ liệu
  useTimers.ts             Kết nối commands/events, xử lý lỗi
  types.ts                 Kiểu dữ liệu và định dạng thời gian
  components/              TimerCard, TimerForm, History, Widget
  styles.css               Dark theme và bố cục responsive
src-tauri/src/
  model.rs                 Schema JSON và validation
  engine.rs                Logic timer, phiên, reset tuần, import
  db.rs                    SQLite và checkpoint transaction
  schema.sql               Bảng/index/ràng buộc dữ liệu
  lib.rs                   Tauri commands, vòng tick, lifecycle
tests/core/                Kiểm thử production engine/SQLite không cần webview
tests/ui/                  Playwright kiểm tra UI qua IPC giả lập
artifacts/                 Ảnh giao diện từ kiểm thử
```

## Kiểm tra

```bash
npm run build
npm run test:core
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
npm run test:ui
```

Playwright dùng Chrome (`channel: chrome`); cần Chrome trên máy. Test UI giả lập IPC để kiểm tra form, thao tác, bộ lọc, hiển thị lỗi và bố cục; chúng không thay thế kiểm thử native dialog, desktop notification, kéo widget và restart ứng dụng thật.

Kiểm tra native trước khi phát hành:

1. Tạo 2 timer, chạy A rồi B; kiểm tra A dừng và có lịch sử.
2. Chạy 10 giây rồi đóng/mở app; kiểm tra số giây còn lại và lịch sử phiên.
3. Bật widget, kéo vị trí, Start/Pause cả hai chiều, ẩn widget và kiểm tra nút trên main.
4. Export; thử Merge hai lần; thử Replace; nhập JSON sai để kiểm tra dữ liệu không bị thay đổi.
5. Tạo timer 1 phút và đợi hết giờ; kiểm tra notification, âm thanh và lịch sử.
6. Kiểm tra reset tuần bằng bản sao lưu có `last_reset_at` thuộc tuần trước.

Các công cụ portable tải trong phiên triển khai nằm ở `.tools/`, bị loại khỏi Git. Không cần chúng nếu máy đã có Node/Rust trong PATH.

Trên máy hiện tại có thể nạp bộ công cụ cục bộ vào riêng cửa sổ PowerShell hiện hành:

```powershell
$env:PATH = "$PWD\.tools\node-v22.16.0-win-x64;$PWD\.tools\cargo\bin;$env:PATH"
$env:CARGO_HOME = "$PWD\.tools\cargo"
$env:RUSTUP_HOME = "$PWD\.tools\rustup"
npm.cmd run tauri dev
```

Toolchain cục bộ sử dụng Rust GNU cùng GCC sẵn có trên máy; không thay đổi PATH hệ thống.
