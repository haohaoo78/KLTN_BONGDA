# Khởi tạo bộ kiểm thử chính thức trên Docker

**ĐÃ ĐỐI SOÁT DỮ LIỆU** theo lần chạy 20261204072238385. Đăng nhập thực tế: 524/524. Xem phạm vi và giới hạn trong báo cáo.

[Tài khoản](./OFFICIAL_DEMO_ACCOUNTS.md) · [Hướng dẫn kiểm thử](./OFFICIAL_DEMO_TEST_GUIDE.md) · [Hướng dẫn seed](./OFFICIAL_DEMO_SEED_GUIDE.md) · [Báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md)

## Ba lệnh chính thức

Tại thư mục gốc repository trong PowerShell:

~~~powershell
.\scripts\demo-setup.ps1
.\scripts\demo.ps1 on
.\scripts\demo.ps1 off
~~~

[demo-setup.ps1](../scripts/demo-setup.ps1) là điểm vào duy nhất để reset/tạo lại bộ dữ liệu. Lượt mới mặc định **KHÔNG BACKUP** theo yêu cầu người dùng: không tạo archive volume hoặc pg_dump. Giữ một lần xác nhận đúng project/run trước khi xóa dữ liệu nghiệp vụ. [demo.ps1](../scripts/demo.ps1) dùng chung [cơ chế Demo](../scripts/demo-control.cjs) với setup. Seed cũ đã thay thế không còn là cách khởi tạo chính thức.

## Điều kiện môi trường

Cài Node.js theo [package.json](../package.json), pnpm và Docker Desktop/Compose hỗ trợ các override hiện có; chạy pnpm install nếu chưa có dependency. Tạo .env từ [.env.example](../.env.example), giữ secret cục bộ, kiểm Docker hoạt động. Script suy ra gốc từ vị trí script và tìm executable qua PATH/cấu hình hệ thống; không cần ổ đĩa cá nhân, ID cũ, dump hoặc fixture ngoài repository.

Máy mới chưa có SMTP thật vẫn seed được dưới boundary tắt email; cấu hình gốc trống được khôi phục đúng như trước. Luồng đăng ký/xác minh/reset sau seed cần SMTP provider thật. Không có Mailpit hay giả lập gửi thành công. Notification chặn đúng 524 địa chỉ fixture chính thức với EMAIL_FIXTURE_RECIPIENT trước khi tạo transport, kể cả khi thao tác phân công sau seed; địa chỉ Gmail thật ngoài bộ fixture vẫn dùng SMTP bình thường. Không dùng mật khẩu chung trên hệ thống công khai phục vụ người dùng thật.

## Phạm vi và thứ tự

1. Xác định đúng project/container của repository; khởi động hạ tầng/app cần thiết và áp dụng 5 migration jobs nếu thiếu. Từ chối production hoặc phạm vi không khớp. Không tạo project/database/service song song.
2. Kiểm tra phạm vi, worker Docker và snapshot schema/cấu hình nhỏ. Không sao lưu dữ liệu, không dừng PostgreSQL/Redis để nén volume và không chạy pg_dump. Sau xác nhận, dừng writer và reset đúng tám database cùng Redis DB 0; dữ liệu nghiệp vụ cũ không có bản khôi phục.
3. Giữ schema, migration ledger và volume; xóa dữ liệu nghiệp vụ, cache/session, offset và message trong phạm vi reset. Giữ database ngoài tám miền. Source hiện không có kho upload bền riêng ngoài volume khai báo; nếu triển khai thêm storage phải kiểm kê trước khi mở rộng reset.
4. Lưu cấu hình runtime gốc riêng tư, bị Git bỏ qua. Trong seed, Notification dùng NODE_ENV=test và MAIL_DELIVERY_MODE=disabled trên chính stack hiện có. Frontend tạm dừng để tránh thao tác đăng ký chen vào bộ seed; API nghiệp vụ vẫn chạy trên Gateway hiện tại. Bulk fixture xác minh/kích hoạt rõ ràng, không tạo token gửi Gmail giả lập. Frontend được khởi động lại sau khi khôi phục runtime.
5. Bootstrap Admin/danh mục; thiết lập đúng một BTC cho IUH, HUTECH, UEF, HUIT, HCMUTE và xác minh quyền trước khi tạo tài khoản thuộc trường, CLB, 480 cầu thủ. Danh mục nền có 10 trường, chỉ 5 trường dùng bộ dữ liệu; không thêm BTC cho các trường nền còn lại.
6. Duy nhất BTC IUH công bố bốn giải. TEST 01–03 dùng API lời mời/xác nhận/nộp hồ sơ. TEST 04 nhập aggregate đăng ký lịch sử đầy đủ, tiếp tục duyệt/chốt/bốc thăm/lịch/trọng tài/thi đấu qua nghiệp vụ hiện hành.
7. Đối soát; xử lý hết email seed khi còn disabled, kiểm không còn PENDING/uncertain hoặc SMTP SENT seed. Hàng đợi Organization được xử lý chủ động qua worker thật trên container hiện có, mỗi đợt tối đa 100 mục; giữ nguyên retry và idempotency. Checkpoint lưu số mục sẵn sàng/chờ retry/đang xử lý, giới hạn chờ tổng 10 phút. Khi lỗi giữ thông báo trong ứng dụng để tiếp tục, không xóa chúng và không đánh dấu SENT giả. Khôi phục chính xác SMTP/runtime gốc trong finally, giữ writer dừng nếu chưa đủ điều kiện an toàn.
8. Dùng chung applyDemo build/recreate frontend, Tournament, Match và bật các flag hiện có, kiểm cấu hình thực tế/sức khỏe. Đăng nhập, quyền, on/off, rerun và khởi tạo rỗng chỉ ghi ĐẠT khi có bằng chứng riêng.

Khóa trường và tiền tố đội **HCMUTE** được giữ ổn định. Tên pháp lý hiện hành trong danh mục source là **Trường Đại học Công nghệ Kỹ thuật Thành phố Hồ Chí Minh** (trước đây: Trường Đại học Sư phạm Kỹ thuật TP.HCM), theo [thông tin chính thức của trường](https://hcmute.edu.vn/Default.aspx?ArticleId=dc3789c0-eb58-4021-8855-aa69402241dd). HUIT dùng [website chính thức](https://huit.edu.vn/vi). Đây là đối chiếu danh mục nguồn; chưa chứng nhận bản ghi runtime nếu đối soát seed chưa đạt.


## TEST 04 – dữ liệu lịch sử

Mốc D: **2026-12-04**, múi giờ Asia/Ho_Chi_Minh. TEST 04: D−8…D+2; tứ kết D−6, bán kết D−4, hạng ba D−2, chung kết D+1. Mỗi nhánh có ít nhất 24 giờ hồi phục, tối đa 1 trận/đội/ngày. TEST 01 D+5…D+15, TEST 02 D+19…D+38, TEST 03 D+42…D+56; không chồng lấn.

[registration.cjs](../scripts/system-test-data/registration.cjs) nhập aggregate lịch sử với kiểm trường/chủ đội/roster/đồng thuận/reservation/claim/kỳ đăng ký. [historical-replay.cjs](../scripts/system-test-data/historical-replay.cjs) chạy một tiến trình hữu hạn trong Match container chính thức, xác minh actor qua Auth và gọi controller chuẩn cho lịch, đội hình, điều kiện, clock, sự kiện, luân lưu, biên bản, kết quả. Chỉ thời gian miền của tiến trình replay đặt theo mốc lịch sử; không đổi đồng hồ hệ điều hành/PostgreSQL, server đang chạy hoặc offset Demo đã lưu.

Audit/approval bằng NOW() giữ thời điểm nhập thật; không sửa lịch sử bất biến để giả đã nhập từ trước. Khiếu nại dùng ACTUAL_ENDED_AT, 24 giờ; 7 trận D−6/D−4/D−2 đóng hạn theo dữ liệu kết thúc thật, không rút ngắn điều lệ. Hai thủ môn #01/#02 có cờ isGoalkeeper nhất quán, một thủ môn xuất phát; mỗi hiệp giữ 25 phút. Sửa hẹp lỗi cờ thủ môn phải có kiểm thử, không nới validation để ép fixture. Chung kết phải giữ trống phân công/đội hình/sự kiện/biên bản/kết quả.

Thiết kế TEST 02 là ROUND_ROBIN: cho phép hòa, không luân lưu và không hiệp phụ theo thể thức/quy tắc điều hành. Validation nền legacy vẫn yêu cầu knockoutDecisionMethod=PENALTIES_ONLY và extraTimeMinutes trong 1–60 ngay cả khi vòng tròn; các giá trị thô này không được dùng để phân định trận vòng tròn. Màn hình tóm tắt điều lệ hiện còn có thể hiển thị trường nền thô gây hiểu nhầm. Chưa sửa UI ngoài phạm vi; không âm thầm đổi điều lệ và không coi mô tả này là bằng chứng runtime đã đạt.


## Tốc độ chạy

Khi source không đổi và image local đã build đầy đủ, chạy .\scripts\demo-setup.ps1 -SkipBuild để bỏ lượt build đầu. Thiếu image thì script dừng, không tự coi là đã build. Tùy chọn này không tạo backup, yêu cầu xác nhận reset, chạy migration và toàn bộ kiểm tra dữ liệu/524 tài khoản/phân quyền. Không dùng nếu cần áp dụng source mới. Bước bật Demo cuối seed tự tái sử dụng đúng image đã triển khai, không build lần hai.

Nếu chỉ sử dụng hệ thống đã seed xong thì không chạy lại demo-setup. Nếu run bị gián đoạn, dùng -ResumeRun để giữ các stage đã hoàn tất. Lượt mới không tạo backup; database ngoài tám miền vẫn được giữ nguyên.

Lệnh đầy đủ cho lượt mới là demo-setup.ps1 không có -SkipBuild: tự build source mới trước khi tạo dữ liệu. Cả bốn giải phải vượt kiểm tra điều lệ gốc và toàn bộ giá trị bản bổ sung đã công bố, đúng giải/phiên bản. Bộ dữ liệu mới khai báo rõ chính sách không nộp đội hình FORFEIT_0_3; quyết định vẫn cần hồ sơ và thẩm quyền BTC, không tự xử thua. Khi công bố bốc thăm, hệ thống chốt bản bổ sung đã công bố cùng điều lệ gốc trong snapshot; sơ đồ, BXH và trận mới kế thừa phiên bản đó, không cần quay lại áp dụng chữa lỗi. Bốc thăm trực tiếp và ngẫu nhiên/thủ công dùng cùng cơ chế chốt phiên bản. Không thay bản chốt của giải cũ hoặc trận đã tác nghiệp bằng điều lệ hiện tại. TEST01–03 vẫn dừng ở hồ sơ chờ duyệt; TEST04 có 7 trận hoàn tất và chung kết chờ thao tác, đúng mục tiêu bộ dữ liệu. -SkipBuild chỉ dùng sau khi image đã chứa bản sửa. Script không sao lưu và vẫn yêu cầu xác nhận reset đúng phạm vi.

## Lỗi, khôi phục và chạy lại

Snapshot môi trường chứa secret nằm trong thư mục cục bộ bị Git bỏ qua; không in rendered Compose, không commit/gửi chúng. Đây là override cho cùng project, không phải project hay hệ Demo mới. Khi lỗi vẫn khôi phục cấu hình và ngăn email seed flush; writer có thể được giữ dừng nếu kiểm an toàn chưa đạt. Đọc [báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md) trước khi tiếp tục.

Nếu run dừng ở test04-history sau khi reset hoàn tất và writer đang dừng, tiếp tục bằng PowerShell: .\scripts\demo-setup.ps1 -ResumeRun "<run-id>" -RebuildMatch. Tùy chọn này build riêng Match từ source hiện tại, ghi lại image mới trong state, giữ nguyên môi trường và các image khác, không reset hoặc chạy migration. Các stage đã hoàn tất được giữ. Chỉ dùng -RebuildMatch cho lỗi tại stage này; các lỗi sau đó dùng -ResumeRun không kèm rebuild. Không sửa private state bằng tay.

Nếu dừng tại mail-drain, dùng .\scripts\demo-setup.ps1 -ResumeRun "<run-id>" sau khi xử lý nguyên nhân. Các stage tạo tài khoản/đội/giải/lịch sử đã hoàn tất không chạy lại; không yêu cầu reset mới. Không chạy lệnh mặc định để chữa một lượt chưa hoàn tất vì sẽ tạo lượt backup/reset khác. Lỗi giới hạn chờ phải được đối chiếu với seedMailProgress trong checkpoint riêng tư, không coi là lỗi dữ liệu giải khi chưa có bằng chứng.

Để kiểm tra câu SQL đồng hồ mà không cập nhật dữ liệu: node scripts/system-test-data/check-clock-sql.cjs <run-id>. Script chỉ PREPARE câu truy vấn thật trên schema hiện có.

Chạy mới không có -ResumeRun sẽ xác nhận, reset không backup và tạo đúng một bộ, không gộp thêm tài khoản/giải. Khi được hỏi xác nhận, chỉ nhập RESET <project> <run-id>, không nhập phần hướng dẫn hoặc dấu >. -PrepareOnly chỉ kiểm tra/lập kế hoạch, không tạo backup. Lượt cũ khi resume giữ chính sách đã ghi; không sửa checkpoint để giả đã có backup. Cấu hình runtime nhỏ trong .local-legacy-config vẫn cần để giữ SMTP/Compose và tiếp tục lượt lỗi; đây không phải bản sao database.
