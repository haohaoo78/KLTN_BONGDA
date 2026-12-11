# Hướng dẫn cập nhật bộ seed và snapshot Demo

Áp dụng cho **Sân Cỏ trên máy LOCAL (Windows)**. Bộ seed định nghĩa dữ liệu ban đầu; snapshot là bản đã được xác minh và ký mà nút **Reset dữ liệu Demo** dùng để khôi phục. Nếu chỉ muốn quay về bộ dữ liệu hiện có, bấm Reset trong Admin; **không cần chạy lại seed**.

## 1. Chỉnh đúng file theo nội dung cần đổi

| Muốn đổi gì? | Chỉnh ở đâu? |
| --- | --- |
| Tài khoản mẫu, tên đội, cầu thủ, cấu hình và ngày mặc định của TEST01–TEST04 | [manifest.cjs](../scripts/system-test-data/manifest.cjs) |
| Cách tạo tài khoản, cấp vai trò, thành lập đội và gia nhập đội | [identity.cjs](../scripts/system-test-data/identity.cjs) |
| Đội tham gia từng giải, danh sách cầu thủ đăng ký và trạng thái hồ sơ | [registration.cjs](../scripts/system-test-data/registration.cjs) |
| Điều lệ, lịch và tiến độ chuẩn bị TEST04, bao gồm trạng thái của chung kết | [competition.cjs](../scripts/system-test-data/competition.cjs) |
| Tỷ số, bàn thắng, thẻ phạt và diễn biến các trận lịch sử của TEST04 | [historical-replay.cjs](../scripts/system-test-data/historical-replay.cjs) |
| Số lượng hoặc trạng thái mà hệ thống cần kiểm tra sau khi seed | [verify.cjs](../scripts/system-test-data/verify.cjs) |

Ví dụ: nếu chỉ đổi tên giải TEST01, bắt đầu ở [manifest.cjs](../scripts/system-test-data/manifest.cjs). Nếu muốn chung kết TEST04 mặc định **đã phân công trọng tài**, sửa bước tạo kịch bản và điều kiện xác minh tương ứng; không chỉ đổi kỳ vọng để bỏ qua lỗi.

**Không sửa trực tiếp tệp dump, manifest snapshot hoặc chữ ký.** Các thay đổi khi thao tác thử trên web không phải là nguồn tạo dữ liệu ban đầu.

## 2. Chuẩn bị trên LOCAL

1. Khởi động Docker Desktop. Mở PowerShell tại thư mục gốc dự án.
2. Vào **Admin → Cấu hình hệ thống → Bật Demo** nếu đang ở Thực tế. Đợi hệ thống mở lại.
3. Kiểm tra đang ở `activeMode: demo`, `phase: active`, không có tác vụ reset dở dang:

   ```powershell
   node scripts/data-mode.cjs status
   ```

Việc seed lại **thay thế tiến độ test đang có trong tám database Demo LOCAL**. Nó không dùng để reset dữ liệu Thực tế hoặc VPS. Nếu chỉ sửa script seed, quy trình dưới đây không yêu cầu build lại toàn bộ hệ thống.

## 3. Seed và tạo snapshot đã ký

Chạy khối lệnh sau trong cùng cửa sổ PowerShell. Không chạy song song với một thao tác đổi chế độ hoặc Reset khác.

```powershell
$dir = (Resolve-Path -LiteralPath '.local-legacy-config/data-mode' -ErrorAction Stop).Path
$state = Get-Content -LiteralPath (Join-Path $dir 'state.json') -Raw -ErrorAction Stop | ConvertFrom-Json
if ($state.activeMode -ne 'demo' -or $state.phase -ne 'active' -or
    -not $state.demoReady -or $state.snapshotResetPending -or
    (Test-Path -LiteralPath (Join-Path $dir 'operation.lock'))) {
    throw 'Chỉ chạy khi Demo LOCAL đã sẵn sàng và không có tác vụ đang chạy.'
}

$old = Join-Path $dir 'demo-snapshot'
if (Test-Path -LiteralPath $old) {
    $archive = Join-Path $dir ('demo-snapshot-archive-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff'))
    Move-Item -LiteralPath $old -Destination $archive -ErrorAction Stop
    Write-Host "Da luu snapshot cu tai: $archive"
}

node scripts/data-mode.cjs setup --reseed --capture-snapshot
if ($LASTEXITCODE -ne 0) { throw 'Seed hoặc tạo snapshot chưa hoàn tất. Xem thông báo lỗi phía trên.' }

node scripts/data-mode.cjs snapshot-check
if ($LASTEXITCODE -ne 0) { throw 'Snapshot mới chưa qua kiểm tra. Chưa dùng nút Reset.' }
```

Khi được hỏi, nhập đúng:

```text
RESET student-football-league DEMO
```

[Runner](../scripts/data-mode.cjs) sẽ chạy bộ seed, xác minh dữ liệu và quyền, rồi tạo snapshot có chữ ký **trước khi mở lại Demo**. `snapshot-check` phải xác nhận đủ tám payload và schema. Snapshot và khóa ký được giữ riêng trên host; không đưa lên GitHub.

## 4. Kiểm tra sau khi cập nhật

- Đăng nhập lại bằng tài khoản Admin Demo nếu phiên cũ hết hiệu lực. Mở giải hoặc hồ sơ vừa sửa và xác nhận dữ liệu ban đầu đúng như mong muốn.
- Để nghiệm thu Reset, thay đổi thử một trạng thái Demo có thể bỏ, rồi bấm **Admin → Cấu hình hệ thống → Reset dữ liệu Demo**. Sau khi hoàn tất, đăng nhập lại và kiểm tra trạng thái đã quay về giá trị mới trong bộ seed.
- Nếu seed hoặc bước xác minh thất bại: đọc lỗi và chạy lại lệnh `status` để xác định trạng thái. **Không** chụp dữ liệu test dở dang thành snapshot chuẩn hoặc tự ký lại snapshot cũ. Snapshot lưu riêng có thể thuộc lần seed trước, nên chỉ chuyển lại thư mục không bảo đảm Reset dùng được.

Xem [kết quả nghiệm thu LOCAL](./DEMO_SNAPSHOT_RESET_REPORT.md) để đối chiếu cách kiểm tra.
