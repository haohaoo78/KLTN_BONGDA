# Kết quả vận hành giải D_E2E

Ngày kiểm tra: 29/11/2026. Môi trường: Docker chính thức tại `http://localhost:5173`, API và database hiện có. Không reset/seed, không ghi trực tiếp database để tạo kết quả, không thay đổi giải khác.

## Kết quả đã xác minh trên giao diện

- Giải `c52e31d8-9641-41af-92f1-5e8e895c40e1` (Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt) có 8 đội, 2 bảng, mỗi bảng 2 đội đi tiếp. BTC hoàn tất 8/8 bước; trạng thái sau khi tải lại là **Đã kết thúc**.
- 15/15 trận có kết quả và biên bản được trọng tài có phân công xác nhận: 12 trận vòng bảng, 2 bán kết và 1 chung kết. Bước tổng kết hiển thị 15 trận hợp lệ đã giải quyết, 0 hồ sơ mở, 0 đồng bộ chờ và 0 biên bản thiếu.
- Bảng A: HITC Ngoại ngữ 7 điểm, Cao Thắng Ngoại ngữ 6, HCMCT Kinh tế 4, UEF Kinh tế 0. Bảng B: Cao Thắng Kinh tế 7, UEF Ngoại ngữ 6, UEF Tình nguyện 4, TDC Kinh tế 0. Giao diện công khai chỉ dùng kết quả chính thức và sơ đồ tự điền đúng bốn đội đi tiếp.
- Bán kết: HITC Ngoại ngữ 2–1 UEF Ngoại ngữ; Cao Thắng Kinh tế 1–0 Cao Thắng Ngoại ngữ. Chung kết: **HITC Ngoại ngữ 2–1 Cao Thắng Kinh tế**. Bước tổng kết xác định HITC Ngoại ngữ là đội vô địch.
- Đội hình vòng bảng, bán kết và chung kết được gửi từ tài khoản đội trưởng quản lý đúng đội; trọng tài kiểm tra đội hình trước khi bắt đầu. Trận đầu ghi nhận bàn thắng, thẻ vàng, thẻ đỏ và một cặp thay người; sau thẻ đỏ đội UEF Kinh tế còn 6 người trên sân.
- Trong lúc chung kết diễn ra, giao diện Viewer hiển thị tỷ số LIVE 2–1. Tải lại trang trọng tài giữ nguyên tỷ số và diễn biến. Giao diện khách sau khi giải kết thúc hiển thị trạng thái **Đã kết thúc** và nhánh chung kết có kết quả chính thức.

## Lỗi frontend đã sửa trong lượt vận hành

- [BtcTournamentWorkspace.tsx](../../apps/web-client/src/components/BtcTournamentWorkspace.tsx): bước 8 trước đây chỉ mở khi giải đã `COMPLETED`, khiến BTC không thể vào màn hình để hoàn tất giải. Bước 8 nay mở khi bước 7 hoàn tất; lệnh kết thúc vẫn đi qua đối soát backend. Đã xác minh trên Docker sau khi build lại: trước lệnh 7/8, sau lệnh và tải lại 8/8.
- [RefereeOperationPage.tsx](../../apps/web-client/src/components/referee/RefereeOperationPage.tsx) và [referee-portal.css](../../apps/web-client/src/components/referee/referee-portal.css): thêm hướng dẫn tại công cụ tác nghiệp khi trận đang diễn ra và có cầu thủ bị truất quyền. Với luật bóng đá 7 người `REST_OF_MATCH`, đội đá thiếu người và lối tắt chỉ mở form thay **cầu thủ khác** đang trên sân. Với luật futsal `FUTSAL_TWO_MINUTES`, lối tắt mở form bổ sung người sau truất quyền; điều kiện thời gian/bàn thắng tiếp tục do backend kiểm tra. Form thay người thường vẫn lưu người ra và người vào theo cặp. Trận đã kết thúc chỉ hiển thị diễn biến để xem lại, không còn hiển thị hướng dẫn thao tác này.

## Kiểm tra kỹ thuật và giới hạn

- `corepack pnpm --filter @sfl/web-client typecheck`: đạt. `docker compose --profile apps build web-client`: đạt. Chỉ container web-client được cập nhật bằng `docker compose --profile apps up -d --no-deps --no-build web-client`.
- Có một phản hồi xung đột phiên đồng hồ khi thao tác quá nhanh sau nút Demo hết giờ nghỉ. Tải lại trạng thái, chờ đồng bộ rồi bấm thao tác chính thức đã tiếp tục được; không có kết quả trận nào bị nhân đôi. Cần kiểm tra sâu hơn trải nghiệm đồng bộ khi thao tác liên tục hoặc từ nhiều thiết bị.
- **Chưa kiểm chứng**: gửi/nhận email SMTP thực tế của mọi thông báo phân công (UI xác nhận đã đưa 14 email/thông báo vào hàng đợi); kiểm thử đồng thời bằng nhiều phiên độc lập; khiếu nại, kháng nghị, đính chính, xử lý sự cố và luân lưu trong giải này; lối tắt truất quyền ở một trận đang diễn ra (kể cả futsal). Giải D_E2E không có trận tranh hạng ba theo sơ đồ đã công bố.
- Trạng thái LIVE kéo dài bất thường của một trận thuộc giải khác được nhìn thấy trên trang chủ trong lúc kiểm tra. Không tác động giải đó trong lượt vận hành này.
