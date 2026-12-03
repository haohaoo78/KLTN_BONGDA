# Snapshot điều lệ khi công bố bốc thăm trực tiếp

Ngày kiểm chứng: 03/12/2026.

## Nguyên nhân và thay đổi

Luồng xác nhận/công bố thông thường đã lưu `fixtureRegulationSnapshot`, nhưng luồng bốc thăm trực tiếp tự công bố sau lượt cuối chỉ lưu phương án chia bảng. Vì thế một giải có điều lệ chính thức vẫn bị API bảng xếp hạng từ chối với `STANDINGS_RULES_UNDEFINED`.

[liveDrawRepository](../../services/tournament-service/src/repositories/liveDrawRepository.ts) hiện đọc và ghim điều lệ cùng thứ tự tiêu chí vào config của bản bốc thăm trong transaction công bố. [drawRegulationSnapshotRepository](../../services/tournament-service/src/repositories/drawRegulationSnapshotRepository.ts) khóa nguồn đọc, yêu cầu phiên bản đã công bố tồn tại, giữ nguyên điểm số/số lượt/cấu hình từ dữ liệu thật và không tạo giá trị mặc định thay điều lệ.

[Migration 29](../../services/tournament-service/src/db/liveDrawRegulationSnapshotMigration.ts) chỉ bổ sung snapshot đang thiếu khi tìm được một bản điều lệ gốc duy nhất từ các bản bổ sung đã công bố trước thời điểm công bố bốc thăm. Nguồn bổ sung là dữ liệu bất biến. Config ghi provenance của lần khôi phục. Không dùng điều lệ hiện tại để đoán lịch sử; không ghi đè snapshot hiện có; không sửa nhóm, thứ tự đội, mã trận, lịch hoặc kết quả.

## Kiểm chứng

- Tournament Service build và 61 kiểm thử đạt; 20 integration tests không bật vì yêu cầu database kiểm thử riêng. Có 3 regression tests cho việc lưu snapshot trong lượt cuối và chặn công bố khi thiếu phiên bản điều lệ.
- Chạy migration hai lần trong một transaction trên Docker rồi rollback để kiểm tra tính chạy lại an toàn và giữ nguyên dữ liệu trước khi triển khai.
- Rebuild và recreate riêng `tournament-service`; chạy `tournament-migrate`. Container và biến môi trường các dịch vụ khác giữ nguyên.
- TEST03: khôi phục snapshot phiên bản 1 cho draw `c5c4c2cc-b491-4490-976c-43018507707e`. API bảng xếp hạng trả 4 bảng, lần lượt 4/4/3/3 đội. Bước 4 tải lại không còn lỗi thiếu điều lệ chính thức. Chia bảng, vị trí đội và toàn bộ mã trận đã đối chiếu giữ nguyên.
- Không reset/seed, không tạo giải, không bốc lại hoặc công bố lại sơ đồ để kiểm thử. Luồng ghi lượt cuối được kiểm tra tự động; không thực hiện lượt bốc mới trên giải thật.

Bằng chứng triển khai: [test03-standings-deploy.json](../../output/test03-standings-deploy.json).

## Cảnh báo nghiệp vụ còn lại

TEST03 có tiêu chí `HEAD_TO_HEAD` nhưng snapshot điều lệ gốc chưa xác định nội dung cụ thể của tiêu chí đó. Bảng xếp hạng đọc vẫn trả các đội và số liệu; khi cần phân hạng, hệ thống giữ hạng chưa xác định và cảnh báo “Điều lệ chưa xác định nội dung tiêu chí đối đầu”. Bản sửa này không tự chọn chính sách đối đầu hoặc thay điều lệ; BTC sử dụng luồng bổ sung/áp dụng điều lệ hiện có để quy định chính sách trước khi chốt thứ hạng và đội đi tiếp.
