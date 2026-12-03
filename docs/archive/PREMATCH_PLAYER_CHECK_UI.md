# Kiểm tra cầu thủ trước trận

Phạm vi ngày 03/12/2026: phần chuẩn bị trước trận của trọng tài và yêu cầu điều chỉnh trong form đội hình hiện có của đội trưởng.

## Giao diện và luồng thao tác

- Mỗi đội có một danh sách đội hình. Trước mốc chuẩn bị chỉ xem thông tin; từ mốc chuẩn bị, trọng tài có thẩm quyền kiểm tra trực tiếp tại cầu thủ.
- Ba nhóm hiển thị theo thứ tự: chưa kiểm tra, cần xử lý, đã xác nhận hợp lệ. Nhóm hợp lệ có thể thu gọn và mở lại. Việc đổi nhóm chỉ thay đổi cách hiển thị.
- Tiến độ, số người xuất phát hợp lệ và thông báo chờ được tính riêng cho từng đội. Không tự bắt đầu trận sau khi kiểm tra xong.
- Lý do vấn đề được nhập ngay tại dòng. Cầu thủ bị backend xác định không đủ điều kiện không thể được xác nhận hợp lệ từ giao diện.
- Nút gửi yêu cầu tại từng đội mở bản xem trước gồm ID, tên, số áo, vị trí, vai trò xuất phát/dự bị, kết quả kiểm tra và lý do. Phần ghi chú bổ sung là tùy chọn. Backend vẫn tổng hợp nội dung chính thức và thông báo đúng đội trưởng qua API hiện có.
- Form đội trưởng liệt kê cầu thủ cần xử lý và đánh dấu lý do tại dòng tương ứng. Yêu cầu vẫn đọc được khi hết hạn, nhưng không mở quyền chỉnh sửa quá hạn.
- Vắng mặt không tự trở thành lệnh thay người. Luồng cam kết giữ danh sách, chờ cầu thủ, QĐ11, nộp bổ sung và xác nhận điều kiện ra sân vẫn áp dụng theo nghiệp vụ hiện có.

## Bảo toàn dữ liệu và quyền

Không thêm endpoint, bảng dữ liệu, trạng thái nghiệp vụ hoặc migration. Backend hiện có đã chặn xác nhận cầu thủ không đủ điều kiện và đã giữ kết quả kiểm tra của người không đổi khi thay phiên bản đội hình. Cầu thủ đổi số áo/vị trí/vai trò hoặc bị loại chỉ mất kết quả kiểm tra hiện hành liên quan; phiên bản trước được lưu trong lịch sử. Cầu thủ mới chưa có kết quả kiểm tra. Vấn đề của cầu thủ không đổi tiếp tục được giữ.

Các mốc thời gian lấy từ đồng hồ hiệu lực và điều lệ hiện có; mốc chờ 15 phút giữ nguyên từ nghiệp vụ đang áp dụng. Không reset dữ liệu, tạo giải hoặc thay đổi phân công.

## Mã nguồn liên quan

- [Khung danh sách đội hình](../../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx): thêm điểm tích hợp nội dung kiểm tra, giữ cách xem đội hình ở các trang khác.
- [Bảng chuẩn bị trước trận](../../apps/web-client/src/components/referee/RefereePreparationPanel.tsx): bỏ bảng kiểm tra trùng lặp, giữ các luồng xử lý trước trận và thêm xem trước yêu cầu.
- [Danh sách kiểm tra tại từng đội](../../apps/web-client/src/components/referee/RefereeFieldCheckList.tsx).
- [Form đội trưởng](../../apps/web-client/src/components/MatchSquadEditor.tsx).
- [Trình bày và quyền thao tác](../../apps/web-client/src/utils/fieldCheckPresentation.ts).
- [CSS giới hạn trong phần chuẩn bị](../../apps/web-client/src/components/referee/referee-preparation.css).
- [Kiểm thử giao diện và dữ liệu trình bày](../../apps/web-client/scripts/fieldCheckPresentation.test.mjs).

## Kiểm chứng

- TypeScript frontend: đạt ở lượt kiểm tra sau khi hoàn thiện tích hợp.
- 16 kiểm thử trình bày kiểm tra tại sân và kiểm tra form đội hình: đạt.
- 18 kiểm thử nghiệp vụ đội hình hiện có: đạt, gồm giữ kết quả của cầu thủ không đổi, yêu cầu kiểm tra lại người thay đổi, giới hạn điều lệ và khóa theo thời gian.

Docker đã build và cập nhật riêng frontend. Đối chiếu trước/sau lượt triển khai cuối: các backend, cấu hình môi trường và nội dung bảng dữ liệu không đổi.

Kiểm tra trực tiếp trên trình duyệt và API thật:

- Trọng tài 01 mở phần trước trận của trận tứ kết đã chốt: hai danh sách riêng, mỗi đội 18 cầu thủ, 18 hợp lệ, 7 xuất phát hợp lệ, không còn bảng kiểm tra trùng lặp. Thứ tự ba nhóm đúng, thu gọn nhóm hợp lệ hoạt động.
- Trận đã chốt không hiển thị nút điểm danh; API từ chối ghi với HTTP 409. Đội trưởng gọi API điểm danh bị từ chối HTTP 403.
- Mobile rộng 390px: nội dung rộng 390px, không tràn ngang.
- Đội trưởng xem lịch TEST04: tứ kết và bán kết đã khóa; chung kết chưa mở chuẩn bị vì chưa phân công trọng tài. API đội hình chung kết từ chối HTTP 409 đúng điều kiện hiện tại.
- Roster trận chung kết của IUH Cơ khí trả đúng 17 cầu thủ đủ điều kiện và Vũ Minh An bị treo giò do thẻ đỏ trực tiếp. Chỉ đọc hồ sơ, không tạo đội hình.
- Sau kiểm tra trình duyệt/API, dữ liệu nghiệp vụ không đổi. Chung kết vẫn `SCHEDULED`, chưa có dòng đội hình hoặc điểm danh.

Ảnh thực tế: [desktop](../../output/pre-match-checks/referee-desktop.png), [thu gọn danh sách hợp lệ](../../output/pre-match-checks/referee-collapsed.png), [mobile](../../output/pre-match-checks/referee-mobile.png), [lịch đội trưởng](../../output/pre-match-checks/captain-schedule.png). Bằng chứng có cấu trúc: [triển khai](../../output/pre-match-checks/deploy.json), [kiểm tra UI/API](../../output/pre-match-checks/ui.json).

**Giới hạn:** chưa chạy xuyên suốt các thao tác ghi điểm danh, ghi vấn đề, gửi yêu cầu, đội trưởng nhận/sửa/gửi lại và trọng tài kiểm tra lại trên Docker. Cả 7 trận đã phân công đều `VERIFIED`; trận duy nhất chưa thi đấu là chung kết được người dùng yêu cầu giữ lại để tự thao tác. Chưa nhận xác nhận cho phép sử dụng trận này để kiểm thử. Không mở lại trận đã chốt, không tạo giải, không giả lập phản hồi API và không reset dữ liệu để thay thế việc kiểm thử còn thiếu. Các trường hợp giữ kết quả người không đổi, vô hiệu hóa người thay đổi và khóa đúng mốc được kiểm chứng bằng bộ kiểm thử mã; chưa coi đó là kiểm thử xuyên actor trên hệ thống thật.
