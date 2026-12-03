# Báo cáo Prompt 3B — Demo và luồng trước trận

## Trạng thái

Đã hoàn thiện thay đổi source cho Demo mốc trước trận và điểm danh khi bắt đầu trận. Chưa triển khai lên Docker/runtime, chưa chạy migration hoặc thao tác dữ liệu. Trình duyệt local đang ở trạng thái Guest; các ca UI cần trọng tài, đội trưởng và BTC đều **chưa chạy**. Không có dữ liệu nào được reset, seed, tua giờ hoặc sửa trong runtime.

## Thay đổi source

- Mốc Demo trước trận đi theo điều lệ: mở đội hình tại `lineupSubmissionMinutes`, chuẩn bị tại `lineupEditMinutes` (fallback về `lineupSubmissionMinutes`), rồi kickoff. Không đổi lịch gốc hoặc tự gửi/xác nhận đội hình hay bắt đầu trận.
- Mốc QĐ11 +15 phút chỉ được chọn khi đội đã cam kết `KEEP_WAIT`, toàn bộ cầu thủ xuất phát đã được kiểm tra và số có mặt hợp lệ còn dưới mức tối thiểu. Mốc Demo chỉ đổi giờ nghiệp vụ; lập hồ sơ QĐ11 và quyết định BTC vẫn là thao tác riêng.
- UI trọng tài gom Demo trước trận thành một khu vực tuần tự, hiển thị giờ giả lập, kickoff, phase, bước kế tiếp và đội chờ. Khi phase trận không còn `NOT_STARTED`, UI không hiển thị lại mốc trước trận.
- Không cung cấp nút tắt/tua lùi sau mốc nghiệp vụ đầu tiên. Backend từ chối `DISABLE` nếu điều đó làm lùi thời gian hoặc mở lại quyền đã khóa.
- Cầu thủ xuất phát chỉ được tính là đang thi đấu khi điểm danh là `PRESENT_VALID`; kiểm tra áp dụng lúc bắt đầu trận, dựng chuỗi sự kiện, thay người và xác định ứng viên luân lưu.
- Cập nhật [DEMO_TIME_SUPPORT.md](../DEMO_TIME_SUPPORT.md) với hành vi source hiện tại và lưu ý chưa triển khai.

## Kiểm thử tự động

| Kiểm tra | Kết quả |
| --- | --- |
| `corepack pnpm --filter @sfl/match-service build` | PASS |
| `corepack pnpm --filter @sfl/web-client typecheck` | PASS |
| `corepack pnpm --filter @sfl/web-client build` | PASS; Vite còn cảnh báo bundle JS lớn hơn 500 kB |
| 6 file test liên quan Match: Demo milestone, field availability, clock timing/workflow, start prerequisites, squad | PASS — 51/51 |
| `git diff --check` | PASS |
| Browser UI runtime | Mở trang Guest thành công; chưa xác thực và chưa xem được workspace trọng tài/đội trưởng |
| Migration, Docker redeploy, API mutation, E2E | CHƯA CHẠY |

Build/typecheck và unit test không chứng minh đã nghiệm thu production/runtime.

## Checklist tự nghiệm thu UI — 8 ca chưa chạy

Chỉ chạy trên DEV/TEST được cho phép, bằng các tài khoản có đúng quyền và một trận test chưa vận hành. Không dùng trận email thật hoặc trận đang diễn ra. Không reset/seed; không thử đi thử lại các nút làm thay đổi dữ liệu nếu không có kế hoạch khôi phục.

| # | Tác nhân | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| 1 | Trọng tài có quyền FINALIZE | Mở workspace Trước trận trước mốc đội hình; kiểm tra Demo hiển thị giờ hiện tại, kickoff, phase và mốc đầu tiên. | Chỉ có một mốc tiếp theo; không có nút tắt/hoàn tất đội hình. |
| 2 | Trọng tài | Bấm Demo mở mốc đội hình. | Giờ nghiệp vụ đến hạn mở đội hình theo điều lệ; trạng thái trận, lịch và dữ liệu đội hình không tự đổi. |
| 3 | Đội trưởng | Đăng nhập đội mình và thao tác gửi đội hình bằng nút nghiệp vụ chính thức. | Đội hình được xử lý riêng; bấm Demo không tự gửi hoặc xác nhận thay đội trưởng. |
| 4 | Trọng tài | Đến mốc chuẩn bị theo `lineupEditMinutes`; kiểm tra cầu thủ xuất phát từng người. | Form/ quyền tuân theo hạn điều lệ; chỉ `PRESENT_VALID` được tính có mặt; Demo không tự duyệt. |
| 5 | Đội trưởng rồi trọng tài | Chọn cam kết chờ nếu chưa đủ quân; kiểm tra nút Demo và trạng thái đội chờ. | `WAIT_END` chỉ khả dụng cho `KEEP_WAIT`, đã kiểm tra đủ cầu thủ xuất phát và thiếu mức tối thiểu. Đội đủ quân/không cam kết chờ không có nút này. |
| 6 | Trọng tài | Tiến Demo đến kickoff rồi đến hết 15 phút chờ QĐ11 khi đủ điều kiện. | Chỉ giờ nghiệp vụ thay đổi; không tự lập sự cố, không tự xử thua và không bắt đầu trận. |
| 7 | Trọng tài rồi BTC | Sau hạn, lập hồ sơ QĐ11 bằng thao tác chính thức; BTC mở Bước 7 để ra quyết định có lý do. | Hồ sơ chứa bằng chứng điểm danh; quyết định phải khớp đội và là thao tác riêng có audit. |
| 8 | Trọng tài | Thử bắt đầu trận bằng thao tác chính thức sau khi điều kiện được giải quyết; kiểm tra desktop 1440×900 và mobile 390×844. | Chỉ cầu thủ có mặt hợp lệ được tính vào active lineup; không đủ cầu thủ/thủ môn thì từ chối. Sau khi bắt đầu, không còn mốc Demo trước trận hoặc cách tua lùi/mở lại quyền. |

## Điều kiện để tiếp tục E2E

1. Người dùng mở phiên trình duyệt local và tự đăng nhập tài khoản DEV/TEST được cấp quyền (không gửi mật khẩu/token trong chat).
2. Xác nhận trận được chọn là dữ liệu test chưa vận hành, các vai trò trọng tài/đội trưởng/BTC có thể truy cập, và cho phép triển khai source lên runtime local.
3. Trước khi chạy migration Prompt 1–3A, sao lưu các database Match theo quy trình dự án. Không chạy reset/seed.
4. Ghi PASS/FAIL riêng cho từng ca, actor thực tế, kích thước viewport và lỗi thông báo; nếu dữ liệu hiện có không đáp ứng điều kiện thì ghi BLOCKED, không tạo dữ liệu giả để tuyên bố E2E.
