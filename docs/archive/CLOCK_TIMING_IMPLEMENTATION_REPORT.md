# Báo cáo hoàn thiện nhận biết hết giờ và vượt thời gian

## Đã triển khai

- Đồng hồ giao diện tiếp tục nội suy từ `serverNow` và snapshot backend khi trình duyệt đang mở, không reset khi tải lại snapshot.
- Khi đạt thời lượng chính thức, giao diện chuyển sang cảnh báo màu cam và hiển thị số giây đã vượt mốc cùng trạng thái chờ công bố bù giờ.
- Khi đã công bố bù giờ, giao diện hiển thị số phút đã công bố và thời gian còn lại dự kiến; đồng hồ không chạy lại từ đầu khi bấm bắt đầu bù giờ.
- Khi vượt mốc kết thúc dự kiến, giao diện chuyển màu đỏ, đếm `+mm:ss` liên tục và giữ nút xác nhận kết thúc hiệp.
- Các nút điều hành chính tiếp tục được tính theo trạng thái hiện tại, chỉ hiển thị hành động hợp lệ tiếp theo.
- Thêm cảnh báo âm thanh một lần khi bước qua mốc hết giờ chính thức hoặc mốc kết thúc dự kiến. Trình duyệt có thể chặn âm thanh trước thao tác người dùng; cảnh báo chữ vẫn luôn hiển thị.
- Demo time vẫn dùng luồng hiện tại và không thay đổi dữ liệu nghiệp vụ.

## Kiểm thử đã chạy

- `matchClockWorkflow.test.cjs`: 3/3.
- `matchClockTiming.test.cjs`: 11/11.
- `matchDemoTime.test.cjs`: 3/3.
- `git diff --check`: không có lỗi nội dung.

## Giới hạn còn lại

- Backend vẫn yêu cầu trọng tài xác nhận `DECLARE_ADDED_TIME` và `END_PERIOD`; hệ thống không tự kết thúc hiệp vì đó là quyết định chính thức của trọng tài.
- Chưa chạy được build/Docker runtime trong môi trường hiện tại vì shell không có `pnpm` và `docker`. Vì vậy kiểm thử trực tiếp SSE, nhiều trình duyệt và đồng hồ Futsal trên Docker được ghi nhận là chưa kiểm chứng.
