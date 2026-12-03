# Đồng hồ trận đấu, gián đoạn và bù giờ

Phạm vi cập nhật: 04/12/2026. Giao diện điều hành trọng tài dùng đồng hồ và điều lệ đã ghim của trận; việc chọn lý do gián đoạn không thay đổi điều lệ.

## Trạng thái được lưu

- `match_clock_states` tiếp tục là nguồn trạng thái đồng hồ hiện tại. Mỗi lần đổi trạng thái dùng `expectedVersion`, cùng transaction với bản ghi lịch sử và phát `match.clock.changed` qua outbox/realtime hiện có.
- [Migration 2009](../services/match-service/src/db/matchClockInterruptionMigration.ts) thêm thời điểm công bố bù giờ, bảng `match_clock_interruptions` cho thời điểm hiệu lực và thời điểm thực, lý do/ghi chú, hiệp, cờ tính bù và thời lượng; `match_clock_periods` lưu thời gian thực của từng hiệp. Chỉ có một gián đoạn chưa đóng trên mỗi trận. Migration không sửa/xóa lịch sử hoặc dữ liệu trận; không thêm service hay database.
- Đồng hồ giao diện hiển thị `base minute của hiệp theo điều lệ + elapsed của hiệp hiện tại`; thời gian nghỉ và bù giờ của hiệp trước không dịch điểm bắt đầu hiệp sau. Backend tổng hợp riêng từng hiệp, làm tròn đề xuất lên phút tiếp theo.
- Với `CONTINUOUS`, ghi nhận gián đoạn giữ đồng hồ chính chạy và đồng hồ con ghi thời gian thực bị mất. Với `STOPPED`, đồng hồ chính dừng theo điều lệ, song khoảng thời gian riêng vẫn được ghi nhận. Không tạo gián đoạn trùng lặp. `RESUME` hoặc kết thúc hợp lệ đóng khoảng đang mở một lần.
- `NO_ADDED_TIME` giữ nguyên chính sách đó; UI không cho chọn tính bù. Với thời tiết, nghỉ uống nước và lý do khác, trọng tài phải chọn Có/Không. “Lý do khác” cần ghi nội dung. Thời gian gián đoạn thực lấy theo hai dấu thời gian thực, không tăng bởi offset Demo.
- Bù giờ là một lần công bố cho hiệp, kể cả 0 phút; timestamp phân biệt rõ đã công bố 0 với chưa công bố. Backend chặn kết thúc trước khi công bố (khi luật cho phép bù giờ), trước khi hết phút chính thức, hoặc trước hạn bù đã công bố. Sau khi hết hạn, đồng hồ vẫn chạy cho đến khi trọng tài chủ động kết thúc.
- Nghỉ giữa hiệp dùng thời lượng của bộ điều lệ được ghim; endpoint chặn bắt đầu hiệp mới cho tới thời điểm hết nghỉ, nhưng không tự bấm bắt đầu. Nếu điều lệ chứa `extraTimeHalfTimeMinutes`/`extraTimeBreakMinutes`, cùng khóa thời gian được áp dụng cho khoảng nghỉ loại trực tiếp/hiệp phụ. Nếu không có số liệu nghỉ bổ sung, hệ thống không tự đặt thời gian.
- Public live-state phát mốc phút toàn trận, trạng thái nghỉ/gián đoạn/bù giờ và tiến độ thời gian tối thiểu; chi tiết ghi chú riêng của trọng tài không công khai. Live-match list, chi tiết trận, ref operation, timeline biên bản và report snapshot dùng dữ liệu hiện có. Report snapshot thêm `timing.periods` và `timing.interruptions`.

## Demo

`HALF_TIME_END` vẫn chỉ tua `match_demo_times.offset_milliseconds`; hỗ trợ halftime và khoảng nghỉ hiệp phụ khi điều lệ có số phút. Đồng hồ/nghiệp vụ không tự đổi phase, bắt đầu hiệp hoặc kết thúc trận. Demo endpoint vẫn yêu cầu môi trường/giải allowlist và quyền final authority. `PERIOD_END` chỉ tua thời gian hiệu lực tới mốc chính thức + bù đã công bố; không tự công bố hay kết thúc. Khi Demo global bị tắt, `demoTimeWorkspace` không trả các nút và mutation API từ chối.

## Kiểm chứng

- Web Client TypeScript và Match Service build/typecheck phải hoàn tất trước triển khai.
- Tập clock/Demo unit tests bao phủ 42 trường hợp: hai kiểu đồng hồ, phút lũy kế, bù 0 và >0, chặn end trước công bố, phân loại/đếm thời gian, nghỉ regulation và nghỉ extra time có cấu hình, Demo half-time/extra-time break, quyền Demo và migration additive.
- Trên Docker, migrate match database, recreate riêng `match-service` và `web-client`, sau đó đọc clock/referee/public live-state qua API và chụp giao diện. Không thao tác event, không kết thúc/đổi pha, không reset/seed.

## Giới hạn kiểm thử hiện trường

TEST04 chỉ còn trận chung kết đang diễn ra; các trận đã kết thúc không cho phép replay các thao tác đồng hồ. Giữ nguyên trận đang hoạt động khi nghiệm thu: kiểm tra trực tiếp phần đọc UI/API và database state, không ghi thử tạm dừng/bù giờ hoặc Demo time-jump vào trận. Unit tests kiểm tra các chuyển trạng thái và giới hạn backend; không tuyên bố đã chạy E2E ghi dữ liệu lên một trận thử nghiệm thật.
