# SÂN CỎ — Thiết kế bộ dữ liệu kiểm thử chính thức 900 cầu thủ

> **ARCHIVED — Bộ dữ liệu cũ đã được thay thế.** Tài khoản, ID và lệnh bên dưới chỉ phục vụ tra cứu lịch sử. Các seed cũ đã bị khóa trước truy cập dữ liệu. Dùng [hướng dẫn seed chính thức](../OFFICIAL_DEMO_SEED_GUIDE.md), [tài khoản hiện hành](../OFFICIAL_DEMO_ACCOUNTS.md) và [hướng dẫn kiểm thử hiện hành](../OFFICIAL_DEMO_TEST_GUIDE.md).

Phiên bản sanco-official-900-v1. Run: 20261129022327350. Thiết kế được ghi trước reset/seed; dữ liệu thực tế và mức xác minh nằm ở [báo cáo kiểm tra](./SYSTEM_TEST_DATA_VERIFICATION.md). Căn cứ: [baseline](./SYSTEM_TEST_DATA_BASELINE.md), [hiện trạng UI](./UI_UX_CURRENT_STATE_REPORT.md), [kiểm tra UI cuối](./UI_UX_FINAL_VERIFICATION.md) và source được liên kết ở cuối. Không sửa giao diện hay nghiệp vụ.

**Lưu ý:** Phần thiết kế bên dưới là baseline lịch sử 4 đội. D_E2E hiện đã dựng lại thành 8 đội; xem [bổ sung xác minh](./SYSTEM_TEST_DATA_VERIFICATION.md). Không dùng các con số 40 hồ sơ/720 roster của baseline làm snapshot hiện tại.

## 1. Số lượng đã chốt trước chạy

| Loại | Dự kiến | Diễn giải |
| --- | --- | --- |
| Trường | 8 | 4 đại học, 4 cao đẳng; 2 BTC/trường |
| Admin | 2 | Tài khoản độc lập, không gán BTC |
| BTC | 16 | Hai người/trường; giải có ownership riêng |
| CLB / đội | 45 | Một entity teams; không tính thành 90 thực thể |
| Đội trưởng | 42 | 3 người quản lý 2 đội cùng trường |
| Cầu thủ độc lập | 900 | 900 users PLAYER và 900 players.user_id khác nhau |
| Captain kiêm Player | 24 | Nằm trong 900; không cộng thêm 24 người |
| Thành viên active | 810 | 45 đội ×18; mỗi user chỉ một membership active |
| Cầu thủ sẵn sàng gia nhập mới | 90 | Có lịch sử join/leave được duyệt; hiện không thuộc đội active |
| Trọng tài | 12 | Role thật, profile/crew theo giải |
| Viewer thuần | 12 | 8 đăng nhập được; 2 tài khoản khóa, 1 vô hiệu hóa, 1 chưa xác minh email |
| Tổng tài khoản | 960 | 900+18 Captain thuần+16 BTC+2 Admin+12 Referee+12 Viewer |
| Đa vai trò nghiệp vụ | 24 | Captain+Player; nếu tính VIEWER nền có 948 tài khoản nhiều role |
| Giải | 8 | B:3, C:3, D:1, A:1 |
| Hồ sơ luồng chính | 40 | B22 PENDING +C14 APPROVED +D4 PENDING |
| Hồ sơ phụ | 3 | A: NEEDS_SUPPLEMENT/REJECTED/WITHDRAWN |
| Roster luồng chính | 720 | 40×18; 720 xác nhận ACCEPTED riêng từng giải |
| Lời mời giải tổng | 778 | 720 chính+54 phụ+4 bản nháp; counts thực tế đối soát sau |
| Yêu cầu role chờ | 4 | Chưa cấp thêm role để người dùng duyệt |
| Yêu cầu CLB | 47 | 45 được duyệt tạo đội, 2 chờ |
| Yêu cầu join | 879 | 876 approved (900 trừ24 Captain tự thêm hợp lệ), 3 ca phụ |
| Yêu cầu leave | 91 | 90 approved lịch sử +1 pending |
| Sân | 3 | Một sân từng giải C, danh mục thật; thời gian không trùng |
| Fixture C | 18 | RR4:6; KO4:3; hybrid6:9 |
| Công bố crew | 17 | Một trận RR dành cho phân công thủ công |
| Assignment rows dự kiến | 31 | RR2 người, KO4 người, hybrid1 người; đối soát actual |
| Bảng/nhánh | Theo draw chính thức | C RR1 bảng; C hybrid2 bảng; KO và hybrid có nhánh chính thức |
| Đồng hồ đã chạy / event / report / result | 0 | Chưa thi đấu. Có thể tồn tại record đồng hồ NOT_STARTED do GET chuẩn bị; không có hoạt động clock hoặc tỷ số/BXH giả |


## 2. Phân bổ toàn bộ 900 người

| Trường | CLB | Active | Đã rời đội / tự do | Tổng Player |
| --- | --- | --- | --- | --- |
| Đại học Công nghiệp Thành phố Hồ Chí Minh | 8 | 144 | 16 | 160 |
| Trường Đại học Công nghệ Thành phố Hồ Chí Minh (HUTECH) | 7 | 126 | 14 | 140 |
| Trường Đại học Kinh tế - Tài chính Thành phố Hồ Chí Minh (UEF) | 6 | 108 | 12 | 120 |
| Đại học Kinh tế Thành phố Hồ Chí Minh (UEH) | 6 | 108 | 12 | 120 |
| Trường Cao đẳng Kỹ thuật Cao Thắng | 5 | 90 | 10 | 100 |
| Trường Cao đẳng Công Thương Thành phố Hồ Chí Minh | 5 | 90 | 10 | 100 |
| Trường Cao đẳng Công nghệ Thủ Đức | 4 | 72 | 8 | 80 |
| Trường Cao đẳng Giao thông vận tải Thành phố Hồ Chí Minh | 4 | 72 | 8 | 80 |


B có 396 cầu thủ thuộc 22 đội; C có 252 cầu thủ thuộc 14 đội; D có 72 cầu thủ thuộc 4 đội. Phần còn lại gồm 90 thành viên của 5 đội dự phòng và 90 cầu thủ hiện tự do. Tổng cộng: 396 + 252 + 72 + 90 + 90 = 900 người.

Trong nhóm dự phòng, 54 người có hồ sơ phụ. Một đội có 4 lời mời và bản nháp, một đội chưa có hồ sơ hay lời mời dự giải, để còn dữ liệu cho thao tác đăng ký mới. Lịch sử gia nhập/rời CLB, xác nhận lời mời dự giải và xác minh email là ba lớp dữ liệu riêng.

## 3. Danh sách giải và điểm dừng

| Khóa / giải | Nhóm | Thể thức / sân | Đội | BTC | Điểm dừng |
| --- | --- | --- | --- | --- | --- |
| B_RR — Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông | B | ROUND_ROBIN / 7 | 6 | btc01@sanco.test | OPEN; hồ sơ chính PENDING, chưa duyệt/lock/draw |
| B_KO — Cúp Giao hữu Sinh viên Thành phố – Sân 11 | B | KNOCKOUT / 11 | 8 | btc03@sanco.test | OPEN; hồ sơ chính PENDING, chưa duyệt/lock/draw |
| B_HYBRID — Giải bóng đá 5 người Khối trường Thành phố – Cúp Kết nối | B | GROUP_AND_KNOCKOUT / 5 | 8 | btc05@sanco.test | OPEN; hồ sơ chính PENDING, chưa duyệt/lock/draw |
| C_RR — HUTECH Campus League – Sân 7 | C | ROUND_ROBIN / 7 | 4 | btc04@sanco.test | Lịch+crew công bố; có mẫu chuẩn bị, chưa clock/events/results |
| C_KO — UEH Cúp Đoàn kết – Sân 11 | C | KNOCKOUT / 11 | 4 | btc07@sanco.test | Lịch+crew công bố; có mẫu chuẩn bị, chưa clock/events/results |
| C_HYBRID — Cúp Giao lưu Sinh viên – Futsal Thành phố | C | GROUP_AND_KNOCKOUT / 5 | 6 | btc11@sanco.test | Lịch+crew công bố; có mẫu chuẩn bị, chưa clock/events/results |
| D_E2E — Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt | D | GROUP_AND_KNOCKOUT / 7 | 4 | btc06@sanco.test | OPEN; hồ sơ chính PENDING, chưa duyệt/lock/draw |
| A_OPEN — Cúp Tân Sinh viên Thành phố – Mở đăng ký mới | A | ROUND_ROBIN / 7 | Mở mới | btc09@sanco.test | OPEN; có nháp và hồ sơ phụ |


Mỗi roster có 18 người, đúng 5/7/11 cầu thủ xuất phát theo loại sân, trong đó đúng một thủ môn. Số áo 1–18 không trùng. Hạn mức thủ môn là 1; không tạo thủ môn dự bị vì ràng buộc hiện tại. Đội hình từng trận vẫn tuân theo số dự bị của bộ luật, nên roster 18 người không đồng nghĩa cả 18 người được đưa vào mọi đội hình futsal.

Hybrid dùng 2 bảng, sức chứa khai báo tối thiểu 3 và 2 suất đi tiếp mỗi bảng. D có 4 đội được chia 2+2, là cấu hình source hiện cho phép. Giải thi đấu một lượt, không có trận tranh hạng ba; knockout dùng PENALTIES_ONLY. Điểm thắng/hòa/thua là 3/1/0; xử thua 3–0 chỉ qua đúng workflow có thẩm quyền.

Thời lượng gốc giữ nguyên: sân 5 là 2×20 phút, sân 7 là 2×35 phút, sân 11 là 2×45 phút. Không rút phút hoặc dùng demo-time. Lịch bố trí một trận mỗi ngày với thời gian nghỉ tối thiểu 60 phút, trong khung giải 60 ngày. Nhánh knockout có thể chưa xác định đủ hai đội; công bố lịch không tự mở quyền tác nghiệp cho những trận này.

B, D và A có kỳ đăng ký còn hiệu lực để thực hiện thao tác mới. C dùng kỳ đăng ký theo timestamp thực: nộp đủ hồ sơ, chờ hết hạn, rồi để sweep hiện tại đóng đăng ký. Không gán trực tiếp REGISTRATION_CLOSED. Sau đó các API hiện có lần lượt duyệt FIFO, khóa roster, bốc thăm, sinh fixture, lập lịch và phân công trọng tài.

Chỉ C được chuẩn bị các trận mẫu. D dừng ở PENDING để dành cho lần kiểm thử E2E tiếp theo. Ngày bắt đầu, thời lượng trận và cửa sổ khiếu nại/kháng nghị 24 giờ vẫn được giữ; không cam kết hoàn tất toàn giải D trong một phiên ngắn.

## 4. Danh tính và trường

Danh tính dùng họ tên giả lập, MSSV duy nhất và email miền .test. Hồ sơ có ngày sinh, khoa/ngành, niên khóa, vị trí, chân thuận, chiều cao, cân nặng và thông tin liên hệ giả. Không tạo tài khoản cho khách. Gia nhập CLB dùng yêu cầu gia nhập và quyết định của Captain hiện có; 24 Captain kiêm Player tự thêm hồ sơ cầu thủ bằng API đúng quyền sở hữu, không tạo lịch sử tự duyệt yêu cầu gia nhập.

Giữ stable catalog codes và chuẩn hóa tên hiển thị theo nguồn trường: [IUH](https://iuh.edu.vn/vi/ve-chung-toi.html), [HUTECH](https://www.hutech.edu.vn), [UEF](https://www.uef.edu.vn), [UEH](https://ueh.edu.vn), [Cao Thắng](https://caothang.edu.vn), [HITC](https://tuyensinh.hitc.edu.vn/), [TDC](https://tdc.edu.vn), [HCMCT](https://www.hcmct.edu.vn). Code SFL-HCM-HITU là khóa catalog cũ; shortName hiển thị HITC theo nhận diện trang hiện tại. Không sửa file catalog/migration.

## 5. Email, sao lưu và reset

Preflight xác minh cổng chính thức 5173, đúng Compose project, môi trường development/test, đủ dung lượng, snapshot cấu hình/image riêng tư và không có writer ngoài phạm vi. Backup gồm toàn bộ PostgreSQL volume khi đã dừng, Redis volume, 8 custom dumps và globals. Kiểm tra checksum, nội dung archive và danh sách dump trước reset.

Reset chỉ tác động 8 database chính thức và Redis DB 0; giữ nguyên migration ledger, DDL, khóa ngoại, CHECK, index và trigger. Các database QA ngoài phạm vi cùng toàn bộ volume được bảo toàn. Backup có dữ liệu nhạy cảm và nằm ngoài Git. Kết quả khôi phục image thực tế, gồm trường hợp phải đóng gói lại, được báo riêng trong tài liệu kiểm tra; không mặc định mọi image ID đều giữ nguyên.

Trong lúc seed, Auth dùng NODE_ENV=test và EMAIL_VERIFICATION_REQUIRED=false; Notification dùng NODE_ENV=test và MAIL_DELIVERY_MODE=disabled, trên chính các cổng hiện có. Giá trị SMTP gốc được giữ trong snapshot riêng tư. Tài khoản seed có trạng thái xác minh/hoạt động rõ ràng và bcrypt cost 10, không tạo token hoặc gửi SMTP.

Lời mời và phân công vẫn qua API cùng thông báo trong ứng dụng. Chế độ disabled trả lỗi rõ và ghi FAILED theo source, không giả thành SENT. Trước khi khôi phục SMTP phải kiểm tra không còn công việc email PENDING/uncertain, không có SMTP SENT và không tồn token reset/xác minh/kích hoạt. Nếu lần chạy dừng sau reset, writer được giữ tắt cho tới khi điều kiện khôi phục an toàn được xác minh.

## 6. Thứ tự và trường hợp

Thứ tự thực hiện: manifest và preflight → dừng writer → xác minh backup → reset theo allowlist → danh tính và ranh giới email → kích hoạt trường, duyệt CLB, membership và các hồ sơ phụ → hồ sơ B/D/A → kỳ đăng ký và hồ sơ C → hết hạn/sweep → duyệt, khóa, bốc thăm, fixture, quy tắc, lịch và trọng tài C → mẫu chuẩn bị → kiểm bất biến → làm sạch backlog → khôi phục runtime → kiểm đăng nhập, quyền và tra cứu công khai.

Giai đoạn này không điều hành trận, tạo biên bản, công nhận kết quả, khiếu nại, kháng nghị hay đính chính. Các điều kiện đó phát sinh trong E2E. Những lỗi backend đã nêu tại mục 17 của baseline không được tự sửa để seed đi qua.

Source: [manifest](../../scripts/system-test-data/manifest.cjs), [runtime](../../scripts/system-test-data/runtime.cjs), [identity](../../scripts/system-test-data/identity.cjs), [registration](../../scripts/system-test-data/registration.cjs), [competition](../../scripts/system-test-data/competition.cjs), [reset/mail](../../scripts/system-test-data/reset.cjs). Seed cũ chỉ chạy khi được gọi rõ ràng; lệnh thống nhất mới không gọi chúng lúc khởi động.

## 7. Ánh xạ đủ 124 ca nghiệp vụ với bộ dữ liệu

Bảng sau ánh xạ **đúng 124 ca nghiệp vụ** của mục 15 trong [baseline](./SYSTEM_TEST_DATA_BASELINE.md), giữ nguyên tên ca. Đây là độ bao phủ dữ liệu và lối tiếp tục kiểm thử, không phải 124 ca đã chạy thành công. “Tạo sẵn” chỉ nói có dữ liệu hoặc trạng thái làm tiền đề; trong cùng một ca, nhánh âm, lỗi SMTP, validation, timeout và UI vẫn cần bằng chứng riêng. Các số lượng danh tính đã qua đối soát của lần chạy; xem báo cáo kiểm tra để biết phạm vi API/runtime thực sự đã chạy.

“Tạo sẵn” / “Phát sinh khi user manual” / “E2E bước tiếp” / “Giới hạn” phân loại cách dùng fixture, không thay trạng thái backend. Cột điều kiện ghi rõ khi cần tạo dữ liệu mới. Không tạo request, clock, event, kết quả, khiếu nại hoặc trạng thái giả để làm đủ checklist. Không có workflow email mời vào CLB riêng; 90 cầu thủ tự do dùng join/leave thật.

### A. Tài khoản, xác thực và vai trò

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| A01 Đăng ký; Khách → Notification | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Dùng email thật mới; không tạo trước token hoặc thư xác minh. |
| A02 Xác minh email; Khách → Auth | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Cần token còn hạn từ A01; tài khoản seed verified không chứng minh luồng này. |
| A03 Gửi lại xác minh; Khách → Notification | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | viewer11 chưa xác minh; để kiểm inbox phải dùng email thật và chờ cooldown 60 giây. |
| A04 Login; sáu role → Gateway | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | 960 tài khoản; 4 ca login âm viewer09..12. Chỉ xem là đã kiểm nếu runtimeAccess có kết quả. |
| A05 Logout/refresh; user → Auth | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Tạo phiên hợp lệ rồi logout/refresh; không sửa token trong database. |
| A06 Quên/reset; Khách → Notification | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Cần email thật và token reset mới; seed không tạo token reset. |
| A07 Đổi mật khẩu; user → Auth | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Dùng một tài khoản dành riêng, mật khẩu hiện tại đúng; thay đổi sẽ ảnh hưởng login về sau. |
| A08 Hồ sơ cá nhân; user → Admin | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Hồ sơ seed có dữ liệu; mutation cập nhật và lịch sử mới do người dùng thực hiện. |
| A09 Đổi email; user → Notification | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Cần hai email thật và mật khẩu hiện tại; không đổi email seed để giả xác minh. |
| A10 Xin role; Viewer/Captain/Player → BTC/Admin | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | 4 đơn vai trò chờ xử lý; người dùng khác còn có thể xin role mình chưa có. |
| A11 Sửa/rút đơn role; owner → BTC/Admin | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Sửa/rút đúng một đơn PENDING đang có; không thử cả hai trên cùng bản ghi đã kết thúc. |
| A12 Duyệt role; BTC/Admin → applicant | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | 4 đơn PENDING và BTC đúng trường/Admin; quyết định mới dành cho người dùng. |
| A13 Tra cứu tài khoản/lịch sử; Admin → users | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | S0 Admin; filter role/status/school/date/search/page |
| A14 Tạo BTC/Referee; Admin → staff/Notify | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Tạo staff mới bằng email thật; giữ điều kiện trường và quyền Admin. |
| A15 Kích hoạt/gửi lại staff; staff/Admin → Notify | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | Cần staff vừa được cấp cùng token thật; 12 referee seed active không là ca kích hoạt. |
| A16 Quản trị profile/roles/status; Admin → user | Phát sinh khi user manual | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | viewer09..12 có dữ liệu trạng thái; thao tác khóa/mở/vô hiệu hóa mới phải dùng tài khoản phù hợp. |
| A17 Đa vai trò/chuyển portal; user → các scope | Tạo sẵn | admin01; viewer01..12; tài khoản email thật mới khi cần SMTP | 24 Captain+Player và 3 Captain quản lý hai đội; mỗi user vẫn một membership active. |

### I. Trường học

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| I01 Tạo/sửa trường; Admin → BTC | Phát sinh khi user manual | admin01; 8 trường, 2 BTC mỗi trường | 8 trường đã tạo; sửa hoặc tạo trường mới là thao tác thủ công, không tạo thêm trường giả để đủ ca. |
| I02 Gán nhiều BTC; Admin → BTC/trường | Tạo sẵn | admin01; 8 trường, 2 BTC mỗi trường | 16 BTC, hai người mỗi trường; ca gỡ BTC active cuối cần chuẩn bị riêng, không phá fixture đang dùng. |
| I03 Active/suspend trường; Admin → cácactor | Phát sinh khi user manual | admin01; 8 trường, 2 BTC mỗi trường | 8 trường đang ACTIVE; cần trường thử riêng hoặc ca đổi trạng thái có chủ đích. |
| I04 Danh mục/BTC/lịch sử; Admin/BTC/Khách → schools | Tạo sẵn | admin01; 8 trường, 2 BTC mỗi trường | Danh mục và liên kết hai BTC mỗi trường có sẵn; không có trường SUSPENDED được tạo thêm. |

### T. CLB và thành viên

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| T01 Xin CLB; Captain → BTC trường | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | Hai đơn CLB PENDING captain32/captain36 và 45 đơn đã duyệt. |
| T02 Duyệt CLB; BTC → Captain/Admin xem | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | BTC đúng trường xét hai đơn PENDING; Admin chỉ kiểm quyền xem, không cấp quyền duyệt thêm. |
| T03 Tạo đội trực tiếp; Captain → school | Giới hạn | captain32/team32; captain37/team37; player811..900 cùng trường | API tạo đội trực tiếp là nhánh legacy có khác biệt quy trình; seed tạo 45 đội qua duyệt CLB. |
| T04 Chọn/xem/sửa đội; Captain → Player | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | player109/team07+08, player235/team14+15, player343/team20+21; kiểm ownership từng đội. |
| T05 Link school legacy; Captain → school | Giới hạn | captain32/team32; captain37/team37; player811..900 cùng trường | Không có đội thiếu trường trong seed mới; cần fixture legacy tách biệt, không gỡ trường khỏi 45 đội. |
| T06 Thêm/sửa member; Captain → Player | Phát sinh khi user manual | captain32/team32; captain37/team37; player811..900 cùng trường | Đội có 18/25 thành viên; thêm/sửa qua Captain đúng quyền, không nhầm với roster đã nộp. |
| T07 Gia nhập; Player → Captain | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | 90 cầu thủ đã rời đội hiện tự do; join PENDING player873→team32 có sẵn. |
| T08 Sửa/rút join; Player → Captain | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | Ba đơn join PENDING/REJECTED/WITHDRAWN; muốn test transition mới chọn đơn còn PENDING hoặc gửi lại hợp lệ. |
| T09 Xét join; Captain → Player | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | captain32 có join chờ; người dùng quyết định, không giả thêm lời mời membership bằng email. |
| T10 Xin rời/hủy đơn; Player → Captain | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | 90 đơn leave lịch sử APPROVED và một đơn leave PENDING ở team32; muốn hủy cần đơn còn PENDING. |
| T11 Duyệt rời; Captain → Player | Tạo sẵn | captain32/team32; captain37/team37; player811..900 cùng trường | Xét đơn leave PENDING đúng đội; tham gia roster đang hiệu lực có thể chặn, không ép duyệt. |
| T12 Xóa member/đội legacy; Captain → related data | Giới hạn | captain32/team32; captain37/team37; player811..900 cùng trường | Không xóa thành viên/đội để kiểm nhanh; cascade legacy và tham chiếu khác service cần kiểm riêng. |

### R. Hồ sơ, lời mời và roster

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| R01 Chọn giải/eligible players; Captain → Tournament | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Đội dự phòng team37 và 90 cầu thủ tự do còn dành cho luồng mới; trường và membership vẫn phải đúng. |
| R02 Draft roster; Captain → Player | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | team32 có bản nháp A_OPEN, mới 4 lời mời nên chưa đủ roster18 để nộp. |
| R03 Gửi invitation giải; Captain → Player/Notify | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Gửi lời mời mới A_OPEN bằng Captain đúng đội; mail seed cũ FAILED do boundary, không giả đã đến inbox. |
| R04 Remind/cancel; Captain → Player | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Lời mời team32 có CANCELLED và PENDING; remind/cancel mới tuân cooldown, expiry và quyền hiện có. |
| R05 Xem/mở email invitation; Player → Captain | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Có lời mời trong ứng dụng; kiểm mở email cần lời mời mới gửi tới email thật sau khi SMTP khôi phục. |
| R06 Chấp nhận; Player → Captain/Tour | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | 720 lời mời chính ACCEPTED cùng claim tương ứng; nhận lời mời mới dùng ca PENDING còn hợp lệ. |
| R07 Từ chối; Player → Captain | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Lời mời DECLINED ở team32 có sẵn; transition từ PENDING do người dùng kiểm. |
| R08 Xin rút xác nhận; Player → Captain | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Có yêu cầu rút xác nhận đang chờ ở team32; không đồng nghĩa đã rời CLB. |
| R09 Quyết định rút Player; Captain → Player | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Captain team32 quyết định yêu cầu rút xác nhận PENDING; chưa có quyết định tự động cho ca này. |
| R10 Nộp đội; Captain → BTC | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | 40 hồ sơ chính đã nộp; team37/A_OPEN dành cho thao tác nộp mới sau khi đủ18 xác nhận. |
| R11 Xem hồ sơ/FIFO; BTC/Captain → team | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | B có22 hồ sơ và D có4 hồ sơ PENDING; xem đúng FIFO và đội sở hữu. |
| R12 Approve/reject; BTC → Captain/Players | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | C14 hồ sơ đã APPROVED; B/D vẫn PENDING để người dùng kiểm duyệt/reject, theo submission_sequence. |
| R13 Yêu cầu bổ sung; BTC → Captain | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | team36/A_OPEN có NEEDS_SUPPLEMENT cùng hạn bổ sung; yêu cầu mới chỉ khi kỳ đăng ký còn mở. |
| R14 Sửa/nộp lại; Captain → BTC | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | team36 bổ sung, team41 REJECTED được phép nộp lại; giữ đủ18 xác nhận và phiên bản hiện tại. |
| R15 Hết hạn supplement/conflict; hệ thống → Captain/BTC | Phát sinh khi user manual | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | Chưa tạo hồ sơ quá hạn supplement/conflict; phải chờ hạn thật, không chỉnh timestamp để giả hết hạn. |
| R16 Rút hồ sơ chưa approved; Captain → BTC/Players | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | team45/A_OPEN có WITHDRAWN; rút mới chọn hồ sơ PENDING thuộc đội và giữ lịch sử. |
| R17 Xin/hủy rút approved; Captain → BTC | Phát sinh khi user manual | B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước | B chưa APPROVED. Người dùng duyệt hồ sơ B trước lock rồi mới gửi/hủy yêu cầu rút; không dùng C đã draw. |
| R18 Duyệt rút đội; BTC → Captain/Match | Giới hạn | BTC tạo giải mới qua luồng A với hạn mức phù hợp; C/B chỉ kiểm nhánh chặn hiện tại | B và C có minTeams=maxTeams: rút một đội sẽ không đủ min. Ca duyệt rút thành công cần giải mới có minTeams thấp hơn số đội approved; chỉ kiểm nhánh chặn trên fixture hiện tại. |
| R19 Mở/đáp review approval; BTC/Captain → nhau | Phát sinh khi user manual | B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước | C đã lock/draw nên không phải fixture approved-prelock. Duyệt B thủ công rồi mở/đáp approval-review trước lock. |
| R20 Quyết định approval-review; BTC → Captain | Phát sinh khi user manual | B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước | Sau R19 ở B trước lock; REQUEST_SUPPLEMENT còn đòi kỳ đăng ký mở, REVOKE phải đúng gate. |
| R21 Yêu cầu đổi approved-roster; Captain → BTC | Phát sinh khi user manual | B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước | Duyệt B trước lock rồi đề xuất đổi roster; cần lời mời ACCEPTED và phiên bản hiện hành, chưa có request tạo sẵn. |
| R22 Bổ sung sau lock; Captain → BTC/Match | Giới hạn | BTC tạo giải mới qua luồng A với hạn mức phù hợp; C/B chỉ kiểm nhánh chặn hiện tại | Mọi giải seed minPlayers=maxPlayersPerTeam=18: không thể thêm người thứ19. Cần giải mới roster linh hoạt qua luồng A, đủ nhóm/lịch công bố, một suất roster còn trống, cầu thủ hợp lệ và deadline; C chỉ đủ cho kiểm nhánh từ chối. |
| R23 Xét thay roster; BTC → Captain/Player | Phát sinh khi user manual | B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước | Cần request R21 hoặc R22 hợp lệ do người dùng tạo; BTC xét đúng base version, không có quyết định giả sẵn. |
| R24 Chốt danh sách; BTC → tất cả đội | Tạo sẵn | B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội | C đã có snapshot lock; B/D chưa khóa. Muốn thao tác mới phải đủ approved và chờ đóng đăng ký thật. |

### G. Giải và điều lệ

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| G01 Tạo giải; BTC → school/đội | Tạo sẵn | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | 8 giải đã tạo qua BTC sở hữu; tạo giải mới bằng BTC đúng trường, không dùng Admin. |
| G02 Xem/sửa draft; BTC → public | Phát sinh khi user manual | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | Các giải hiện đã OPEN hoặc IN_PROGRESS; cần giải DRAFT mới để sửa cấu trúc. |
| G03 BTC giải; manager → BTC khác | Phát sinh khi user manual | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | Có ownership mỗi giải; thêm/gỡ BTC giải do manager đúng quyền thực hiện, không suy ra quyền từ cùng trường. |
| G04 Văn bản/phiên bản điều lệ; BTC → đội | Phát sinh khi user manual | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | Có văn bản/phiên bản gốc; sửa nội dung draft hoặc version mới cần đúng trạng thái, không sửa snapshot published. |
| G05 Kỳ đăng ký; BTC → Captain | Tạo sẵn | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | B/D/A kỳ đăng ký dài, C kỳ timestamp thật đã kết thúc; không xóa/đổi period để mở khóa sau seed. |
| G06 Mở/đóng nhận hồ sơ; BTC/hệ thống → đội | Tạo sẵn | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | C đóng bằng hết hạn/sweep; B/D/A vẫn mở. Đóng mới chờ hạn thật, không TEST_CLOSE. |
| G07 Bổ sung law; BTC → Referee | Tạo sẵn | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | 8 bổ sung law đã publish; thay đổi mới cần version/reason và luật theo đúng sân. |
| G08 Bind rules cho trận; BTC → crew | Tạo sẵn | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | C có binding cho18 fixture trước hoạt động; không apply lại lên trận đã LINEUP_CONFIRMED. |
| G09 Xóa giải draft; BTC → data | Phát sinh khi user manual | BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình | Cần giải DRAFT riêng chưa có dữ liệu phụ thuộc; không xóa8 giải để kiểm ca này. |

### D. Bốc thăm, fixture và đội đi tiếp

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| D01 Xem/preview draw; BTC → official teams | Tạo sẵn | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | C có approved/lock snapshot; B/D cần duyệt và lock hợp lệ trước preview mới. |
| D02 Lưu/confirm/publish draw; BTC → công khai | Tạo sẵn | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | C draw đã công bố, không tạo lại draw để test; B/D là luồng người dùng/E2E kế tiếp. |
| D03 Live draw schedule/control; BTC → mọi actor | Phát sinh khi user manual | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | Chưa tạo live draw session. Chọn giải B/D đã lock chưa draw và dùng giờ/sequence thật. |
| D04 Public draw/replay; Guest/Viewer → BTC | Tạo sẵn | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | Tra cứu draw published C; không có live session/replay được tạo sẵn. |
| D05 Sinh fixture; BTC → Match | Tạo sẵn | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | 18 fixture C gồm nhánh hybrid chưa rõ đội; không sinh song song hoặc ghi đè C. |
| D06 Validate/publish fixture; BTC → public/scheduling | Tạo sẵn | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | Fixture C đã validate/publish; B/D cần hoàn thành bước draw trước thao tác mới. |
| D07 Resolve hybrid qualifiers; BTC/hệ thống → KOteams | E2E bước tiếp | BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture | D_E2E sau đủ kết quả GROUP chính thức; không seed qualifier hoặc dùng live score chọn đội đi tiếp. |

### S. Lịch và nguồn lực

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| S01 Danh mục sân; BTC → lịch | Tạo sẵn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | 3 sân official của C có sẵn; tạo/sửa sân mới dành cho BTC, không làm hỏng lịch C. |
| S02 Khả dụng sân; BTC → lịch | Phát sinh khi user manual | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | Nguồn lực C có khả dụng đã xác nhận; bảng venue_availability và ca blackout mới chưa được tạo riêng. |
| S03 Thiết lập nguồn lực; BTC → Tournament | Tạo sẵn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | C có resources official; sau publish bị khóa. B/D dùng cấu hình mới khi đủ fixture. |
| S04 Lập lịch thủ công; BTC → đội | Tạo sẵn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | 18 lịch C được nhập qua endpoint official và validator; thao tác mới trên B/D, không ghi đè lịch đã publish. |
| S05 Đề xuất tự động; BTC → đội | Phát sinh khi user manual | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | Seed không chạy automatic-preview. Cần B/D có fixture published và resources hợp lệ để thử thuật toán. |
| S06 Khóa/kiểm lịch; BTC → lịch | Phát sinh khi user manual | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | Lịch C publish được bảo vệ; khóa/unlock và ca xung đột mới do người dùng kiểm, không giả đã chạy. |
| S07 Công bố lịch; BTC → public/crew/đội | Tạo sẵn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | C đã publish đủ18 non-BYE; B/D còn các bước trước. Một trận manual vẫn có lịch published nhưng chưa crew. |
| S08 Dời/hủy/xóa lịch; BTC → đội/crew | Phát sinh khi user manual | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | C có lịch published; dời/hủy cần reason/gates và sẽ ảnh hưởng crew. Không tự thay lịch mẫu hay trận dành riêng. |
| S09 Lịch chung/đội/cá nhân/phân công; actor → nhau | Tạo sẵn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | C có lịch chung/đội/cá nhân/phân công; 900 Player không đồng nghĩa tất cả đều có lịch. |
| S10 DEV snapshots; BTC → test data | Giới hạn | BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi | Không tạo test snapshot hoặc dùng engine test thay official; ngoài phạm vi bộ seed chính thức. |

### F. Trọng tài và phân công

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| F01 Thêm referee bằng email; BTC → user/Auth/Notify | Phát sinh khi user manual | BTC C; referee01..07 và tài khoản trọng tài email thật mới; Trận email thật được bảo vệ: 6e94446e-9ce2-4077-997c-fe80133615c9. | Giữ trận manual C_RR không phân công. BTC thêm tài khoản email thật qua luồng có quyền để thử access/assignment mail. |
| F02 Chuyên môn/gửi lại access; BTC → Referee | Tạo sẵn | BTC C; referee01..07 và tài khoản trọng tài email thật mới | 7 referee được thêm vào đội ngũ C với chuyên môn thực; gửi lại access bằng email thật là thao tác mới. |
| F03 Mô hình crew; BTC → Referee | Tạo sẵn | BTC C; referee01..07 và tài khoản trọng tài email thật mới | C_RR 2 vị trí, C_KO4, C_HYBRID1; đúng một FINALIZE. referee02/04/05 chỉ RECORD_EVENT;06 MANAGE_REPORT. |
| F04 Draft manual/auto referee; BTC → crew | Tạo sẵn | BTC C; referee01..07 và tài khoản trọng tài email thật mới | Có draft nguồn của17 crew published; chưa kiểm automatic suggestion, không sửa draft đã publish. |
| F05 Công bố crew; BTC → Referee/Notify | Phát sinh khi user manual | BTC C; referee01..07 và tài khoản trọng tài email thật mới; Trận email thật được bảo vệ: 6e94446e-9ce2-4077-997c-fe80133615c9. | 17 crew đã publish qua API; seed mail FAILED có chủ đích. Publish email thật chỉ ở trận manual sau cấu hình đúng. |
| F06 Thay thế/gửi lại mail; BTC → old/newcrew | Phát sinh khi user manual | BTC C; referee01..07 và tài khoản trọng tài email thật mới; Trận email thật được bảo vệ: 6e94446e-9ce2-4077-997c-fe80133615c9. | Chưa thay referee hoặc resend mail thật; dùng trận phù hợp chưa tác nghiệp, kiểm capability cũ/mới và lịch sử. |
| F07 Lịch/biên bản của tôi; Referee → BTC | Tạo sẵn | BTC C; referee01..07 và tài khoản trọng tài email thật mới | Lịch phân công C có dữ liệu; danh sách biên bản chưa có record vì chưa thi đấu. |

### M. Chuẩn bị và điều hành trận

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| M01 Chuẩn bị đội hình; Captain → Referee | Tạo sẵn | Nhóm C cho ba mẫu đã tạo; D_E2E dành cho thao tác mới ở Prompt tiếp theo | Có một sample mỗi giải C, hai squad SUBMITTED; các trận khác chưa chuẩn bị. Futsal chọn tối đa14 trong roster18. |
| M02 Kiểm squad; Referee → Captain | Tạo sẵn | Nhóm C cho ba mẫu đã tạo; D_E2E dành cho thao tác mới ở Prompt tiếp theo | Hai squad của mỗi sample đã được trọng tài chính review; người dùng kiểm yêu cầu sửa trên trận khác còn mở. |
| M03 Báo/xử lý chuẩn bị; Referee/BTC → đội | Phát sinh khi user manual | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Không có preparation issue giả. Tạo sự cố mới qua referee và BTC đúng quyền, không phá sample đã ready. |
| M04 Xác nhận ready; Referee → hai đội | Tạo sẵn | Nhóm C cho ba mẫu đã tạo; D_E2E dành cho thao tác mới ở Prompt tiếp theo | Ba sample C đã LINEUP_CONFIRMED qua API; không đồng nghĩa clock đã start. |
| M05 BTC mở điều hành giải; BTC → crew | Tạo sẵn | Nhóm C cho ba mẫu đã tạo; D_E2E dành cho thao tác mới ở Prompt tiếp theo | BTC đã mở3 giải C IN_PROGRESS; giải D vẫn PENDING và chưa mở điều hành. |
| M06 Kickoff; final crew → đội/public | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | C sample vẫn phải chờ kickoff thật; E2E D còn phải qua đăng ký/draw/lịch/crew/squad. Không bypass thời gian. |
| M07 Clock/hiệp/bù giờ; crewcap → public | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần START_MATCH hợp lệ, thời gian server và đủ nominal+added time; không có clock action/history seed. |
| M08 Bàn/thẻ/sự cố; event crew → players/public | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần trận đang thi đấu và capability RECORD_EVENT; chưa có bàn/thẻ/sự cố tạo sẵn. |
| M09 Thay người/ra-và o; event crew → Player | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần lineup và chain event đúng eligibility/substitution quota; chưa có thay người giả. |
| M10 Đính chính/void event; EDIT_EVENT → crew/public | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần event đã ghi thật, EDIT_EVENT, reason/revision; không xóa lịch sử để làm sạch test. |
| M11 Hiệp phụ/luân lưu; final crew → hai đội | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần trận hòa đúng stage/decision; extra-time không được tạo bằng đổi PENALTIES_ONLY, shootout phải đúng luật. |
| M12 Kết thúc trên sân; final crew → BTC/public | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Phải kết thúc đủ thời lượng/hiệp/shootout hợp lệ; chưa có trận FINISHED trong seed. |
| M13 Soạn/gửi biên bản; MANAGE_REPORT → final crew/BTC | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần FINISHED và outcome hợp lệ; thư ký06 chỉ có MANAGE_REPORT, không FINALIZE. |
| M14 Công nhận ordinary; FINALIZE → mọi actor | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần biên bản/kết quả khớp snapshot và final authority; chưa có official result, không yêu cầu BTC duyệt lại thông thường. |
| M15 Xét report ngoại lệ; BTC → Referee/đội | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần biên bản ngoại lệ requiresOrganizerReview; chưa tạo record chỉ để điền màn hình. |
| M16 Xin/duyệt correction; Referee/BTC → đội | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần kết quả VERIFIED chính thức và kiểm downstream ảnh hưởng; chưa có correction request. |
| M17 Forfeit trước trận; BTC → hai đội | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần match trước trận và policy có công bố; quyết định forfeit chưa được tạo sẵn, không sửa score trực tiếp. |
| M18 Sự cố/hoãn/tiếp tục/đá lại; Referee/BTC → crew/đội | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần hồ sơ sự cố, thẩm quyền/policy và trạng thái tương ứng; không tự seed postpone/replay/recognize. |
| M19 Yêu cầu hoãn Admin; Admin → BTC | E2E bước tiếp | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Cần trận cụ thể và yêu cầu hoãn từ Admin theo quyền hiện có; chưa có pause request. |
| M20 Dev time; Referee → match test | Giới hạn | Captain đúng đội, trọng tài có capability và BTC của giải D_E2E | Không dùng demo-time để vượt kickoff, deadline hoặc thời lượng trong bộ official; nhánh này giữ ngoài phạm vi. |

### K. Kỷ luật, khiếu nại và kháng nghị

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| K01 Card→suspension; hệ thống/Referee/BTC → Player | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần event thẻ chính thức và durable projection; chưa seed card/suspension từ dữ liệu không đầy đủ. |
| K02 Xem/lift án; BTC/Player → team | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần án phạt từ K01 hoặc quyết định hợp lệ; không tạo/lift giả trên cầu thủ. |
| K03 Gửi khi ếu nại; Captain/BTC → organizer | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần trận kết thúc và anchor/deadline đúng rules; không sửa updated_at để mở cửa sổ. |
| K04 Xét khi ếu nại; BTC → complainant | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần complaint thật đúng giải và BTC có quyền; chưa có hồ sơ khiếu nại seed. |
| K05 Kháng nghị; originalcomplainant → BTC | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần quyết định complaint đã công bố, đúng complainant và appeal window; chưa có appeal seed. |
| K06 Xét/list appeal; BTC → complainant | Giới hạn | D_E2E; Captain đúng đội và BTC btc06 | Baseline B03 ghi SOURCE gap routing complaint-appeals; cần xác minh riêng, không sửa backend trong seed và không bảo đảm happy path. |
| K07 Quyết định kỷ luật; BTC → Player/complaint | E2E bước tiếp | D_E2E; Captain đúng đội và BTC btc06 | Cần hồ sơ/participant/căn cứ và thời hạn hợp lệ; không seed kỷ luật không nguồn. |

### P. Tra cứu và realtime

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| P01 Tra cứu công khai; Guest/Viewer/tất cả → dữliệuchung | Tạo sẵn | Guest/viewer01; actor tra cứu cùng giải C/D | C có giải/đội/draw/fixture/lịch public; không công khai draft hoặc hồ sơ nội bộ. Result/report hiện trống có chủ đích. |
| P02 BXH/qualification/lots; BTC/public → đội | E2E bước tiếp | Guest/viewer01; actor tra cứu cùng giải C/D | Có thể xem bảng chưa có kết quả; populated standings/qualification cần official result, tie/lots cần kết quả và biên bản thật. |
| P03 Live/SSE reconnect; public/crew → Match | E2E bước tiếp | Guest/viewer01; actor tra cứu cùng giải C/D | Có endpoint SSE nhưng thay đổi live/reconnect phải kiểm khi E2E tạo hoạt động; không coi trạng thái kết nối là xác minh dữ liệu live. |

### N. Thông báo

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| N01 Thông báo cá nhân; allusers → Notify | Tạo sẵn | viewer01 và tài khoản có thông báo; Admin/BTC đúng quyền | Thông báo trong ứng dụng phát sinh qua API thực; mail seed thất bại có chủ đích không đồng nghĩa không có notification. |
| N02 Gửi notification thủ công; Admin/BTC → user | Phát sinh khi user manual | viewer01 và tài khoản có thông báo; Admin/BTC đúng quyền | Gửi notification mới là mutation thủ công; đúng scope Admin/BTC, không gửi hàng loạt chỉ để tăng số. |

### E. Tổng kết và kết thúc

| Mã và tên ca trong baseline | Nhóm dữ liệu / thao tác | Tài khoản hoặc cohort | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| E01 Tổng kết/vô địch; BTC/public → đội | E2E bước tiếp | D_E2E; BTC btc06 và tra cứu công khai | D_E2E cần đủ kết quả chính thức, phân hạng và winner; không suy ra vô địch từ thứ tự ID. |
| E02 Kết thúc giải; BTC → mọi actor | E2E bước tiếp | D_E2E; BTC btc06 và tra cứu công khai | Cần tất cả blocker/fences/policy đã giải quyết; không PUT COMPLETED hoặc current_step để giả hoàn tất. |


**Các nhánh chưa có fixture hợp lệ:** R17–R21 cần người dùng duyệt B thành APPROVED trước lock; không chuyển C đã draw ngược lại. R22 không thể thêm người thứ 19 vào các giải seed có min=max18; phải tạo giải mới qua luồng A với quota roster linh hoạt, còn suất và đúng điều kiện sau lock. R18 duyệt rút thành công cũng cần minTeams thấp hơn approved count. Các ca rate/giới hạn tần suất và thư đến inbox thật phát sinh khi kiểm thủ công, không được suy ra đã đạt từ tài khoản seed.

