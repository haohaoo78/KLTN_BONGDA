# Tài liệu SÂN CỎ

## Chạy hệ thống và bộ dữ liệu chính thức

- [Chạy Docker](../HUONG_DAN_CHAY_DOCKER.md).
- [Reset và tạo bộ demo](./OFFICIAL_DEMO_SEED_GUIDE.md).
- [Tài khoản hiện hành](./OFFICIAL_DEMO_ACCOUNTS.md).
- [Kịch bản kiểm thử hiện hành](./OFFICIAL_DEMO_TEST_GUIDE.md).
- [Báo cáo lần seed](./OFFICIAL_DEMO_SEED_REPORT.md).

## Kiến trúc và nghiệp vụ

- [Tổng quan dự án](../PROJECT_OVERVIEW.md).
- [Trạng thái triển khai và giới hạn kiểm thử](./PROJECT_STATUS_OVERVIEW.md).
- [Kiến trúc năm service](./REFACTOR_8_TO_5.md).
- [Định tuyến API](./API_ROUTING.md).
- [Đăng ký đội tham gia giải](./TOURNAMENT_TEAM_REGISTRATION_WORKFLOW.md).
- [Bốc thăm và chia bảng](./DRAW_WORKFLOW.md).
- [Lập lịch](./STEP5_SMART_SETUP.md).
- [Điều hành trận đấu](./MATCH_OPERATION_BASELINE.md).
- [Đồng hồ và bù giờ](./MATCH_CLOCK_INTERRUPTION_WORKFLOW.md).
- [Thành tích cá nhân và đội bóng](./SPORTING_ACHIEVEMENTS.md).

## Tài liệu lịch sử

[archive/](./archive/) giữ các báo cáo theo đợt, thiết kế cũ và tài liệu khóa luận. Tài khoản, ID và kết quả kiểm thử trong đó chỉ phản ánh thời điểm lập báo cáo. Một số ảnh, log và backup thử nghiệm đã được dọn; không dùng chúng làm bằng chứng cho lần chạy hiện tại.

Kết quả chạy thử sinh trong `output/`, backup sinh trong `backups/` và cấu hình riêng tư sinh trong `.local-legacy-config/` được Git bỏ qua. Các thư mục này không phải mã nguồn của ứng dụng. File Compose và private state còn được container hoặc lượt reset hiện tại tham chiếu phải được giữ khi dọn dẹp.
