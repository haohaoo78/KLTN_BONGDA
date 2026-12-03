# Báo cáo Prompt 1–3A — chuẩn bị trận

**Ngày:** 01/12/2026  
**Phạm vi:** đội trưởng, trọng tài và BTC trong workflow chuẩn bị trận hiện có.

## Đã triển khai

- Mốc lập/nộp, sửa và chuẩn bị đội hình được kiểm tra từ lịch trận và các giá trị điều lệ tương ứng. Mốc mở chuẩn bị dùng `lineupEditMinutes`; hạn nộp đội hình vẫn được kiểm tra độc lập.
- Trọng tài ghi nhận trạng thái thực tế từng cầu thủ. Chỉ đội hình đã gửi mới được kiểm tra; danh sách bị khóa khi đến kickoff, nhưng trạng thái có mặt còn được cập nhật trong thời gian chờ trước trận.
- Xác nhận điều kiện được lưu riêng theo từng đội qua hồ sơ kiểm tra hiện có, kèm thời điểm/trọng tài xác nhận. Chỉ cho xác nhận khi đã kiểm tra đủ cầu thủ xuất phát, đủ số lượng tối thiểu, có thủ môn hợp lệ và không còn vấn đề bắt buộc.
- Yêu cầu điều chỉnh tự tổng hợp áo số, tên, vấn đề, số người có mặt/đủ điều kiện, mức tối thiểu và hạn phản hồi. Đội trưởng có thể điều chỉnh và gửi lại, hoặc xác nhận giữ nguyên để khóa danh sách; lựa chọn giữ nguyên phân biệt đủ quân số với chờ cầu thủ.
- Hết 15 phút theo QĐ11, trọng tài chỉ chuyển hồ sơ nếu dữ liệu điểm danh tại hạn đầy đủ và số cầu thủ hợp lệ dưới mức tối thiểu. Snapshot lưu thời gian, đội, phiên bản đội hình, số lượng và từng cầu thủ xuất phát cùng trạng thái, lý do, người/giờ kiểm tra.
- Hồ sơ QĐ11 được đưa vào hàng đợi quyết định hành chính hiện có của Bước 7. Không tự xử thua; nếu BTC chọn FORFEIT, backend buộc đội bị xử lý trùng đội trong bằng chứng. Quyết định có audit sẽ đóng hồ sơ chuẩn bị liên kết trong cùng transaction.
- Migrations phản hồi đội trưởng, điểm danh và snapshot QĐ11 lần lượt dùng version 32, 33 và 34. Version 31 đã dùng cho realtime outbox; version 29 cũng đã dùng cho canonical standings. Các migration mới phải được áp dụng sau khi sao lưu và xác nhận schema hiện tại.

## Kiểm tra

- `@sfl/match-service build`: đạt.
- `matchSquad.test.cjs`: 14/14 đạt, gồm khóa theo mốc điều lệ và ngoại lệ gửi lại khi trọng tài yêu cầu.
- `@sfl/web-client typecheck`: đạt.
- `@sfl/shared typecheck`: đạt.
- `git diff --check`: đạt.

## Giới hạn chưa kiểm thử

- Chưa chạy migration trên database, chưa build/recreate Docker và chưa thực hiện thao tác E2E bằng các actor. Cần triển khai trong môi trường có backup/approval rồi kiểm tra UI, API, realtime và quyết định BTC trước khi coi là nghiệm thu.
- Lần chạy toàn bộ `@sfl/match-service test` ban đầu chưa đạt do thiếu `SCHEDULING_DATABASE_URL`/`DISCIPLINE_DATABASE_URL` cùng một số test khác ngoài luồng này; sau đó build và bộ test mục tiêu đội hình đã đạt. Không coi lần chạy toàn bộ là PASS.
- Unit test không kiểm chứng transaction PostgreSQL, chạy đồng thời hoặc cập nhật SMTP/thông báo thực tế.
- 15 phút là thời gian chờ theo QĐ11; không phải thời lượng được lấy từ điều lệ mỗi giải. Kết luận xử thua vẫn thuộc BTC và phải có căn cứ điều lệ đã công bố.
