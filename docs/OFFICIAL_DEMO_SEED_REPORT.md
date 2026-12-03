# Báo cáo khởi tạo bộ kiểm thử chính thức Sân Cỏ

**THIẾT KẾ / ĐANG KHỞI TẠO — CHƯA XÁC MINH dữ liệu thực tế.** Các bảng phân bổ là manifest mục tiêu, không phải bằng chứng seed hoặc đăng nhập thành công.

[Tài khoản](./OFFICIAL_DEMO_ACCOUNTS.md) · [Hướng dẫn kiểm thử](./OFFICIAL_DEMO_TEST_GUIDE.md) · [Hướng dẫn seed](./OFFICIAL_DEMO_SEED_GUIDE.md) · [Báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md)

| Thuộc tính | Giá trị |
| --- | --- |
| Run | 20261203162011685 |
| Ngày D / múi giờ | 2026-12-03 / Asia/Ho_Chi_Minh |
| Trạng thái runner | CHƯA CHẠY / ĐANG KHỞI TẠO |
| Stage hiện tại | identities |
| Stage hoàn thành | preflight, backup, reset |

## Số lượng mục tiêu và quan sát

Cột Quan sát chỉ lấy từ verification.initial.counts, không lấy manifest để giả số database.

| Nội dung | Mục tiêu | Quan sát |
| --- | --- | --- |
| Danh mục trường nền | 10 | CHƯA XÁC MINH |
| Trường sử dụng | 5 | CHƯA XÁC MINH |
| Admin | 1 | CHƯA XÁC MINH |
| BTC | 5 | CHƯA XÁC MINH |
| Đội trưởng riêng | 24 | CHƯA XÁC MINH |
| Cầu thủ | 480 | CHƯA XÁC MINH |
| Trọng tài | 12 | CHƯA XÁC MINH |
| Viewer độc lập | 2 | CHƯA XÁC MINH |
| Tài khoản | 524 | CHƯA XÁC MINH |
| Đội bóng | 24 | CHƯA XÁC MINH |
| Giải | 4 | CHƯA XÁC MINH |
| Hồ sơ PENDING | 37 | CHƯA XÁC MINH |
| Hồ sơ APPROVED | 8 | CHƯA XÁC MINH |
| Lượt roster | 810 | CHƯA XÁC MINH |
| Lời mời ACCEPTED | 810 | CHƯA XÁC MINH |
| Trận TEST 04 | 8 | CHƯA XÁC MINH |
| Trận hoàn tất TEST 04 | 7 | CHƯA XÁC MINH |

## Trạng thái giải

| Giải | Mục tiêu | Trạng thái quan sát | Hồ sơ quan sát (PENDING / APPROVED) | Roster quan sát | Đội / lượt cầu thủ mục tiêu | Ngày thi đấu |
| --- | --- | --- | --- | --- | --- | --- |
| TEST01 | OPEN_REGISTRATION; PENDING; dừng Bước 2 | CHƯA XÁC MINH | CHƯA XÁC MINH | CHƯA XÁC MINH | 14 / 252 | 2026-12-08 → 2026-12-18 |
| TEST02 | OPEN_REGISTRATION; PENDING; dừng Bước 2 | CHƯA XÁC MINH | CHƯA XÁC MINH | CHƯA XÁC MINH | 7 / 126 | 2026-12-22 → 2027-01-10 |
| TEST03 | OPEN_REGISTRATION; PENDING; dừng Bước 2 | CHƯA XÁC MINH | CHƯA XÁC MINH | CHƯA XÁC MINH | 16 / 288 | 2027-01-14 → 2027-01-28 |
| TEST04 | IN_PROGRESS; 7/8 hoàn tất; chung kết UNASSIGNED | CHƯA XÁC MINH | CHƯA XÁC MINH | CHƯA XÁC MINH | 8 / 144 | 2026-11-25 → 2026-12-05 |

TEST 01: 14 hồ sơ/252 lượt; TEST 02: 7/126; TEST 03: 16/288; TEST 04: 8/144. Đây là tổng mục tiêu, không thay cột quan sát.

## Bằng chứng thực hiện

| Kiểm tra | Kết quả | Chi tiết |
| --- | --- | --- |
| Backup hoàn tất | ĐẠT | 11 file có manifest/hash; chưa chứng nhận restore |
| Reset / giữ schema | ĐẠT | Lưu digest schema/migration; không công bố secret snapshot |
| Số lượng và bất biến | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Kiểm thử mã nguồn liên quan | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Đăng nhập thật | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Phân quyền | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Không còn email seed queue/uncertain | CHƯA XÁC MINH | Không giả SENT; disabled không phải thư đã giao |
| Cấu hình runtime/SMTP gốc | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Bản sửa source khi tiếp tục run | Không có bản build phục hồi được ghi nhận |  |
| Chặn thư tới Gmail fixture sau seed | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Runtime đang chạy | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Kiểm tra bàn giao cuối | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Demo on/off thực tế | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Thao tác Demo dương tính TEST 01 | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Nút Demo trên trình duyệt của 7 actor, cả on/off | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Dữ liệu không đổi qua on/off | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Chạy lại seed | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Demo on/off và thao tác thật ở lượt đầu | CHƯA XÁC MINH | CHƯA XÁC MINH |
| Khởi tạo từ dữ liệu nghiệp vụ trống | CHƯA XÁC MINH | CHƯA XÁC MINH |
| SMTP nhận thư thật | CHƯA XÁC MINH | Không gửi Gmail seed; cần inbox thật và bằng chứng riêng |
| Toàn bộ UI / E2E chung kết | CHƯA XÁC MINH | Chung kết chừa cho người dùng; API/build/healthcheck không chứng minh UI |

## Source chính đã cập nhật

- Điểm vào PowerShell: [demo-setup.ps1](../scripts/demo-setup.ps1), [demo.ps1](../scripts/demo.ps1); cấu hình Demo chung: [demo-control.cjs](../scripts/demo-control.cjs).
- Bộ dữ liệu và quy trình: [manifest.cjs](../scripts/system-test-data/manifest.cjs), [main.cjs](../scripts/system-test-data/main.cjs), [reset.cjs](../scripts/system-test-data/reset.cjs), [identity.cjs](../scripts/system-test-data/identity.cjs), [registration.cjs](../scripts/system-test-data/registration.cjs), [competition.cjs](../scripts/system-test-data/competition.cjs), [historical-replay.cjs](../scripts/system-test-data/historical-replay.cjs).
- Đối soát: [verify.cjs](../scripts/system-test-data/verify.cjs), [calendar.cjs](../scripts/system-test-data/calendar.cjs), [verify-rerun.cjs](../scripts/system-test-data/verify-rerun.cjs), [validate-runtime.cjs](../scripts/system-test-data/validate-runtime.cjs), [verify-demo.cjs](../scripts/system-test-data/verify-demo.cjs), [demo-browser.cjs](../scripts/system-test-data/demo-browser.cjs).
- Sửa hẹp thủ môn dự bị: [tournamentInvitationLineup.ts](../services/organization-service/src/services/tournamentInvitationLineup.ts) và controller hiện có. Chặn địa chỉ email fixture: [officialFixtureRecipient.ts](../services/notification-service/src/services/officialFixtureRecipient.ts), [emailDeliveryService.ts](../services/notification-service/src/services/emailDeliveryService.ts).
- Tài liệu: [README](../README.md) và bốn tài liệu chính thức ở đầu báo cáo. Các điểm vào seed cũ đã được chặn trước thao tác dữ liệu; migration và seed nền tảng được giữ.

## Dữ liệu lịch sử và giới hạn

TEST 04 dùng aggregate đăng ký lịch sử đầy đủ, replay controller chuẩn trong Match container chính thức. Mốc thi đấu D−6/D−4/D−2; complaintAnchor=ACTUAL_ENDED_AT, 24 giờ. Audit/approval NOW() giữ thời điểm nhập thật, không viết lại lịch sử bất biến. T01 số 08 phải có thẻ đỏ bán kết 1 và án chung kết; hai thủ môn giữ cờ đúng, mỗi hiệp 25 phút.

Khóa trường và tiền tố đội **HCMUTE** được giữ ổn định. Tên pháp lý hiện hành trong danh mục source là **Trường Đại học Công nghệ Kỹ thuật Thành phố Hồ Chí Minh** (trước đây: Trường Đại học Sư phạm Kỹ thuật TP.HCM), theo [thông tin chính thức của trường](https://hcmute.edu.vn/Default.aspx?ArticleId=dc3789c0-eb58-4021-8855-aa69402241dd). HUIT dùng [website chính thức](https://huit.edu.vn/vi). Đây là đối chiếu danh mục nguồn; chưa chứng nhận bản ghi runtime nếu đối soát seed chưa đạt.

Thiết kế TEST 02 là ROUND_ROBIN: cho phép hòa, không luân lưu và không hiệp phụ theo thể thức/quy tắc điều hành. Validation nền legacy vẫn yêu cầu knockoutDecisionMethod=PENALTIES_ONLY và extraTimeMinutes trong 1–60 ngay cả khi vòng tròn; các giá trị thô này không được dùng để phân định trận vòng tròn. Màn hình tóm tắt điều lệ hiện còn có thể hiển thị trường nền thô gây hiểu nhầm. Chưa sửa UI ngoài phạm vi; không âm thầm đổi điều lệ và không coi mô tả này là bằng chứng runtime đã đạt.


Chung kết T01–T05 có lịch D+1/sân; mục tiêu chưa phân công, đội hình, kiểm trước trận, clock/sự kiện/tỷ số/biên bản/kết quả, chưa vô địch/á quân. T03 hạng ba sau kết quả chính thức. Chỉ khi đối soát initial đạt mới coi các bất biến này đã được quan sát.

Backup được kiểm archive/catalog/hash không đồng nghĩa thử restore. SMTP gốc có thể trống trên máy mới; khôi phục đúng không chứng minh provider hay inbox. Kiểm tra chưa có state luôn giữ CHƯA XÁC MINH. Không kết luận production-ready từ seed, typecheck, build hoặc healthcheck.
