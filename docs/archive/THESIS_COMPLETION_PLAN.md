# Kế hoạch hoàn thiện SÂN CỎ cho khóa luận Hệ thống thông tin

Ngày lập: 29/11/2026. Đây là kế hoạch cho các lượt làm việc tiếp theo, không phải xác nhận các mục bên dưới đã hoàn thành. Bằng chứng đầu vào: [vận hành D_E2E](./D_E2E_EXECUTION_REPORT.md) và [rà soát UI/UX](./UI_UX_FINAL_VERIFICATION.md). Báo cáo UI/UX được lập trước lượt vận hành D_E2E; với các luồng đã chạy sau đó, ưu tiên bằng chứng mới hơn.

## Đích nghiệm thu

- Một giải 8 đội, 2 bảng, 15 trận đã chạy hết quy trình và có thể mở lại để đối chiếu quyết định, biên bản, BXH, nhánh loại trực tiếp, đội vô địch. Giữ nguyên giải D_E2E đã hoàn tất làm bằng chứng; không reset hoặc seed lại.
- Các luồng cốt lõi không lộ dữ liệu ngoài quyền, không báo thành công giả, không cần sửa database thủ công để tiếp tục nghiệp vụ.
- Demo ổn định trên Docker chính thức tại `http://localhost:5173`, có kịch bản dự phòng khi mạng, email hoặc dữ liệu của một ca phụ không sẵn sàng.
- Báo cáo khóa luận tách rõ yêu cầu, thiết kế, cài đặt, kiểm thử, kết quả đo được và giới hạn; không gọi hệ thống là production-ready nếu chưa có bằng chứng.

## P0 — Xử lý trước khi trình bày hoặc cho người khác test

1. **Rà soát ranh giới dữ liệu đội.** Tái hiện bằng Guest, Viewer, Player, Captain và BTC các phản hồi danh sách/chi tiết đội. Xác định trường nào thực sự được phép công khai; điều chỉnh projection và kiểm tra quyền ở Organization/Gateway theo hợp đồng hiện tại. Thêm test chứng minh tài khoản ngoài phạm vi không nhận `contactEmail`, `contactPhone`, `captainId` hoặc thông tin nội bộ khác nếu không có quyền. Kiểm tra DTO báo cáo trận công khai có che phần ghi chú/hồ sơ nội bộ hay không. Chỉ sửa sau khi đối chiếu nghiệp vụ, không che ở CSS.
2. **Kiểm tra trạng thái LIVE và đồng hồ.** Xác định trận thuộc giải khác từng hiển thị LIVE kéo dài: trạng thái trận, clock, bản ghi sự kiện và quyền thao tác. Không tự kết thúc trận hoặc chỉnh DB. Tái hiện xung đột phiên khi dùng nút Demo hết giờ nghỉ rồi bấm thao tác chính thức liên tiếp; khi server trả xung đột, UI phải tải lại version và hướng dẫn người dùng rõ ràng, không tạo sự kiện trùng. Test hai trình duyệt độc lập trên trận kiểm thử phù hợp.
3. **Kiểm tra chất lượng dữ liệu diễn biến.** Một số sự kiện của trận D_E2E hiện hiển thị phút `0′` dù trận có các hiệp. Truy nguồn timestamp/phase/clock của sự kiện và cách render ở trang công khai; phân biệt dữ liệu được ghi tại phút 0 thật với dữ liệu thiếu. Sửa cách trình bày hoặc ghi nhận nguồn nếu có lỗi xác minh được; không sửa lịch sử trận bằng cập nhật DB tùy tiện.
4. **Ổn định bản chạy.** Chạy typecheck, test liên quan, build các service đã sửa, kiểm tra `docker compose --profile apps ps`, healthcheck và các route chính. Kiểm tra Guest, BTC, Captain, Player, Referee, Viewer và Admin sau khi cập nhật. Giữ log lỗi và bằng chứng từng ca; không dùng kết quả build thay cho kiểm thử nghiệp vụ.

**Điều kiện xong P0:** Có test hồi quy quyền dữ liệu; không còn ca LIVE sai chưa giải thích; thao tác đồng hồ lỗi có phản hồi có thể phục hồi; trang trận hiển thị phút diễn biến đúng theo dữ liệu hoặc ghi rõ giới hạn dữ liệu; bản Docker đang phục vụ đúng source mới.

## P1 — Hoàn thiện kiểm thử nghiệp vụ còn thiếu

5. **Chọn ca kiểm thử có phạm vi riêng, không đụng D_E2E đã hoàn tất.** Dùng dữ liệu hiện có trước; chỉ tạo ca mới khi thực sự cần và ghi lại mục đích. Không dùng trận dành riêng cho email thật để chạy hàng loạt. Với mỗi ca, ghi actor, dữ liệu đầu vào, thao tác UI, API, trạng thái sau reload và kết quả giữa các actor.
6. **Nhánh tranh chấp và kỷ luật.** Kiểm thử một khiếu nại, quyết định xử lý, kháng nghị, đính chính và tình huống thẻ/treo giò có ảnh hưởng tới eligibility trận sau. Kiểm tra quyền gửi/xử lý, deadline, lịch sử, thông báo và kết quả chính thức. Nếu chưa đủ dữ liệu hoặc điều lệ không áp dụng, ghi CHƯA KIỂM CHỨNG, không ép trạng thái.
7. **Nhánh trận đấu đặc biệt.** Kiểm thử sự cố, forfeit và một trận knockout hòa có hiệp phụ/luân lưu theo điều lệ phù hợp. Xác minh đội thắng đi tiếp đúng nguồn; công cụ trọng tài chỉ hoạt động trong capability được cấp. Kiểm tra lối tắt sau truất quyền trên trận đang diễn ra: luật sân 7 người phải đá thiếu người, futsal chỉ bổ sung khi điều kiện thật cho phép.
8. **Tài khoản và thông báo.** Dùng số lượng email nhỏ có kiểm soát để kiểm thử đăng ký/xác minh/reset, một thông báo phân công và một thông báo quyết định nghiệp vụ. Đối chiếu trạng thái outbox, email đến, liên kết/token hết hạn và trường hợp gửi thất bại. Không phát thư hàng loạt cho dữ liệu E2E.
9. **Quyền sở hữu nhiều vai trò.** Chuẩn bị hoặc khôi phục một tài khoản BTC thứ hai hợp lệ để chứng minh không quản lý được giải ngoài phạm vi; kiểm tra Captain nhiều đội và người dùng nhiều role. Test cả API ghi bị từ chối, không chỉ menu ẩn. Không dùng tài khoản có credential tài liệu đã trả 401 để kết luận về ownership.

**Điều kiện xong P1:** Mỗi nhánh có biên bản test PASS/FAIL/CHƯA KIỂM CHỨNG, bằng chứng UI và trạng thái sau reload. Lỗi tìm thấy được sửa đúng service sở hữu, thêm test hồi quy rồi kiểm tra lại trên Docker.

## P2 — Đóng gói khóa luận và buổi bảo vệ

10. **Chốt tài liệu thiết kế.** Sơ đồ kiến trúc 5 backend service, Gateway, web client, Redis và các database đang tách riêng; sơ đồ actor/quyền; ERD các thực thể chính; state diagram giải, hồ sơ, trận và kết quả; sequence của một luồng quan trọng. Ghi rõ service sở hữu dữ liệu và lý do tách miền, cùng chi phí triển khai microservice.
11. **Chốt đánh giá có số liệu.** Lập bảng yêu cầu → component/API → test → kết quả. Dùng bằng chứng D_E2E: 8 đội, 2 bảng, 15/15 trận chính thức, 4 đội đi tiếp, 1 vô địch. Đếm ca test đạt/thất bại/bỏ qua từ lần chạy cuối, không lấy số liệu cũ sau khi sửa. Thêm giới hạn về hiệu năng, accessibility, nhiều phiên và dữ liệu thử nghiệm.
12. **Tập kịch bản demo 10–15 phút.** Guest xem giải/BXH/sơ đồ → BTC xem 8 bước và quyết định → Captain xem đội hình/hồ sơ → Referee mở biên bản trận đã xác nhận → Viewer xem kết quả chung kết. Dùng dữ liệu D_E2E đã có để demo đọc; thao tác ghi chỉ trên ca riêng có thể kiểm soát. Chuẩn bị ảnh/chụp màn hình và clip ngắn dự phòng nếu Docker hoặc mạng gặp sự cố.
13. **Dọn bàn giao.** Rà soát tài liệu hướng dẫn cũ: [hướng dẫn D_E2E](./D_E2E_END_TO_END_TEST_GUIDE.md) mô tả điểm xuất phát `OPEN_REGISTRATION`, hiện đã lỗi thời vì giải hoàn tất. Đánh dấu là lịch sử hoặc cập nhật hướng dẫn xem lại. Kiểm tra secret/test credential không bị commit, gom các thay đổi đang chưa commit thành commit có phạm vi rõ, xuất danh sách phiên bản và lệnh dựng lại môi trường mà không reset dữ liệu.

**Điều kiện xong P2:** Người khác có thể dựng/chạy hệ thống theo tài liệu, theo dõi được bằng chứng cho từng kết luận trong luận văn và xem demo mà không phải điều chỉnh database hoặc chờ một giải mới chạy hết vòng đời.

## Thứ tự làm khi quay lại

Buổi 1: P0.1–P0.3, ghi lỗi và sửa từng nguyên nhân đã xác nhận. Buổi 2: P0.4 và P1.5–P1.7. Buổi 3: P1.8–P1.9. Buổi 4: P2.10–P2.13 và diễn tập. Thời lượng phụ thuộc dữ liệu/SMTP, nên không coi đây là cam kết tiến độ. Sau mỗi buổi cập nhật bằng chứng; không chuyển ca FAIL thành PASS chỉ vì code đã build.
