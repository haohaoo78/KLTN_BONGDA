# SÂN CỎ — Hướng dẫn bộ kiểm thử chính thức

> **ARCHIVED — Bộ dữ liệu cũ đã được thay thế.** Tài khoản, ID và lệnh bên dưới chỉ phục vụ tra cứu lịch sử. Các seed cũ đã bị khóa trước truy cập dữ liệu. Dùng [hướng dẫn seed chính thức](../OFFICIAL_DEMO_SEED_GUIDE.md), [tài khoản hiện hành](../OFFICIAL_DEMO_ACCOUNTS.md) và [hướng dẫn kiểm thử hiện hành](../OFFICIAL_DEMO_TEST_GUIDE.md).

Run 20261129022327350. [Thiết kế](./SYSTEM_TEST_DATA_DESIGN.md) · [Kết quả thực tế](./SYSTEM_TEST_DATA_VERIFICATION.md). Chỉ dùng http://localhost:5173, không frontend cổng khác.

**Cập nhật D_E2E 29/11/2026:** giải đang dùng để kiểm thử từ bước BTC duyệt đội có ID `c52e31d8-9641-41af-92f1-5e8e895c40e1`, do `btc06@sanco.test` quản lý. Giải đang `OPEN_REGISTRATION` với **8 hồ sơ PENDING**, mỗi đội 18 lời mời đã chấp nhận; chưa khóa roster, bốc thăm hoặc lập trận. Cấu hình đã công bố: 2 bảng cố định, tối đa 4 đội/bảng, 2 đội/bảng đi tiếp. Xem [hướng dẫn xuyên suốt D_E2E](./D_E2E_END_TO_END_TEST_GUIDE.md) để thao tác. Các đoạn bên dưới mô tả baseline trước lần dựng lại; xem [bổ sung xác minh](./SYSTEM_TEST_DATA_VERIFICATION.md) để phân biệt số liệu hiện tại.

## Tài khoản và mật khẩu

Mật khẩu riêng của bộ kiểm thử và danh sách đầy đủ 960 tài khoản nằm tại [credentials.json](../../.local-legacy-config/system-test-data/20261129022327350/credentials.json), trong thư mục đã được loại khỏi Git. Không đưa mật khẩu vào tài liệu commit. Email .test không nhận thư thật. Các tài khoản bị khóa, vô hiệu hóa hoặc chưa xác minh được tạo để kiểm tra thông báo từ chối đăng nhập.

Bản xuất đã đối soát từ state của lần chạy hoàn tất: [960 tài khoản](./SYSTEM_TEST_ACCOUNTS.csv) và [900 cầu thủ](./SYSTEM_TEST_PLAYERS.csv). Các tệp CSV không chứa mật khẩu, password hash, token hoặc cấu hình SMTP.

| Tài khoản | Vai trò | Phạm vi / mục đích |
| --- | --- | --- |
| admin01@sanco.test | ADMIN, VIEWER | Toàn hệ thống; ACTIVE, active=true, verified=true |
| btc01@sanco.test | BTC, VIEWER | school1; ACTIVE, active=true, verified=true |
| btc03@sanco.test | BTC, VIEWER | school2; ACTIVE, active=true, verified=true |
| btc04@sanco.test | BTC, VIEWER | school2; ACTIVE, active=true, verified=true |
| btc06@sanco.test | BTC, VIEWER | school3; ACTIVE, active=true, verified=true |
| btc07@sanco.test | BTC, VIEWER | school4; ACTIVE, active=true, verified=true |
| btc11@sanco.test | BTC, VIEWER | school6; ACTIVE, active=true, verified=true |
| player001@sanco.test | PLAYER, TEAM_CAPTAIN, VIEWER | school1; ACTIVE, active=true, verified=true |
| player181@sanco.test | PLAYER, TEAM_CAPTAIN, VIEWER | school2; ACTIVE, active=true, verified=true |
| captain32@sanco.test | TEAM_CAPTAIN, VIEWER | school5; ACTIVE, active=true, verified=true |
| captain37@sanco.test | TEAM_CAPTAIN, VIEWER | school6; ACTIVE, active=true, verified=true |
| player182@sanco.test | PLAYER, VIEWER | school2; ACTIVE, active=true, verified=true |
| player811@sanco.test | PLAYER, VIEWER | school1; ACTIVE, active=true, verified=true |
| referee01@sanco.test | REFEREE, VIEWER | school1; ACTIVE, active=true, verified=true |
| referee02@sanco.test | REFEREE, VIEWER | school2; ACTIVE, active=true, verified=true |
| referee03@sanco.test | REFEREE, VIEWER | school3; ACTIVE, active=true, verified=true |
| referee07@sanco.test | REFEREE, VIEWER | school7; ACTIVE, active=true, verified=true |
| viewer01@sanco.test | VIEWER | school1; ACTIVE, active=true, verified=true |
| viewer09@sanco.test | VIEWER | school1; LOCKED, active=false, verified=true |
| viewer10@sanco.test | VIEWER | school2; DISABLED, active=false, verified=true |
| viewer11@sanco.test | VIEWER | school3; ACTIVE, active=true, verified=false |
| viewer12@sanco.test | VIEWER | school4; LOCKED, active=false, verified=true |


## Thứ tự kiểm thủ công

1. Guest: xem giải, đội, lịch, BXH và chi tiết trận; không có menu cá nhân. Diễn biến, biên bản và kết quả chưa có dữ liệu vì chưa thi đấu.
2. Admin admin01: quản lý 960 tài khoản, 8 trường và 4 yêu cầu vai trò; kiểm tra tìm kiếm, lọc, phân trang. Admin không được tổ chức giải. viewer01/02 có yêu cầu vai trò chờ xử lý để kiểm thủ công.
3. BTC btc01/btc03/btc05: mở B_RR/B_KO/B_HYBRID, vào “Xét duyệt & chốt danh sách”. Tổng 22 hồ sơ PENDING, mỗi hồ sơ có 18 cầu thủ đã xác nhận. Các bước duyệt, khóa và bốc thăm dành cho người dùng thực hiện sau.
4. Captain captain32: team32 có 4 lời mời ở A_OPEN với các trạng thái ACCEPTED/DECLINED/CANCELLED/PENDING, một yêu cầu rút lời mời đã chấp nhận và một yêu cầu rời CLB đang chờ. Team32 chưa đủ roster để nộp hồ sơ mới. captain37/team37 hoàn toàn chưa đăng ký giải. Nhóm player811..900 hiện tự do; chọn đội cùng trường khi thử gia nhập.
5. Captain nhiều đội: player109 quản lý team07+08, player235 quản lý team14+15, player343 quản lý team20+21. Mỗi người vẫn chỉ có một membership active. Chuyển portal Player/Captain phải giữ đúng phạm vi; quyền quản lý hai đội không tạo membership thứ hai.
6. Hồ sơ phụ A_OPEN: team36 NEEDS_SUPPLEMENT; team41 REJECTED và được phép nộp lại; team45 WITHDRAWN. Dùng riêng từng hồ sơ cho ca tương ứng. Muốn bắt đầu mới có thể chọn team37 hoặc thành viên/tài khoản mới đã được duyệt hợp lệ.
7. Trọng tài: xem C_RR/C_KO/C_HYBRID, so sánh trợ lý/thư ký với trọng tài có FINALIZE. Tổ RR có 2 người, KO có 4 người, hybrid có 1 người. Một số nhánh còn WAITING entrant nên chưa được tác nghiệp; không đổi trạng thái để mở khóa.
8. Email thật: đăng ký tài khoản mới qua màn đăng ký, nhận email và xác minh theo luồng hiện tại. Không sửa email seed .test để thử inbox. Yêu cầu Player/Captain được BTC đúng trường xét duyệt; vai trò trọng tài được cấp theo luồng Admin/BTC hiện có.

## Giải Codex E2E và trận dành riêng

**D_E2E — Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt**, do BTC btc06@sanco.test quản lý. Có 4 đội team19/20/21/31 và 72 xác nhận cầu thủ. Hồ sơ dừng ở PENDING; chưa thực hiện E2E.

Lần kiểm thử tiếp theo bắt đầu từ BTC duyệt hồ sơ, rồi khóa roster, bốc thăm, sinh fixture, lập lịch, phân công trọng tài, chuẩn bị đội hình, điều hành đồng hồ, biên bản, kết quả/đội đi tiếp và kết thúc giải. Dự kiến có 5 trận sau khi sinh fixture. Giữ thời lượng 35 phút mỗi hiệp, deadline, thời gian server và cửa sổ 24 giờ; không dùng thay đổi đồng hồ để rút ngắn quy trình.

| Mốc D_E2E | Dữ liệu đã tạo |
| --- | --- |
| Tournament ID | 20ae113e-fa47-4fdd-993c-e32941294131 |
| Trạng thái | OPEN_REGISTRATION |
| Ngày bắt đầu giải | 06/12/2026 (2026-12-06) |
| Ngày kết thúc giải | 04/02/2027 (2027-02-04) |
| Kỳ đăng ký bắt đầu | 00:00:00 28/11/26 (UTC+07:00; 2026-11-27T17:00:00+00:00) |
| Kỳ đăng ký kết thúc | 23:59:59 6/12/26 (UTC+07:00; 2026-12-06T16:59:59.999+00:00) |


**Giới hạn thời gian đã biết:** có thể xét duyệt các hồ sơ PENDING hiện có, nhưng khóa roster phải chờ kỳ đăng ký thật kết thúc và sweep chuyển giải sang REGISTRATION_CLOSED. Hạn kết thúc đang lưu là 23:59:59 6/12/26 (UTC+07:00; 2026-12-06T16:59:59.999+00:00); ngày sớm nhất sau hạn đó là 07/12/2026 (2026-12-07). Ngày bắt đầu khai báo của giải là 06/12/2026 (2026-12-06). Mốc ngày bắt đầu giải không bỏ qua điều kiện đóng đăng ký hoặc các bước chuẩn bị thực tế. Không gọi TEST_CLOSE, không sửa ngày giải/kỳ đăng ký để mở khóa.

Lịch, giờ bắt đầu và tiến trình 5 trận phải nằm trong khoảng ngày đã công bố. Mỗi trận giữ 2×35 phút, thời gian nghỉ tối thiểu 60 phút và cửa sổ khiếu nại/kháng nghị 24 giờ theo điều lệ. Vì vậy chưa thể hứa chạy E2E toàn giải ngay trong ngày tạo dữ liệu hoặc trong một phiên liên tục ngắn.

### Trận dành riêng cho kiểm thử email thật

| Thông tin | Giá trị |
| --- | --- |
| Giải | C_RR — HUTECH Campus League – Sân 7 |
| Tournament ID | c55c2048-4920-4d98-999c-f4735694f1bd |
| Match ID | 6e94446e-9ce2-4077-997c-fe80133615c9 |
| Hai đội | HUTECH Tình nguyện — HUTECH Kinh tế |
| Home team ID | f32c028c-d94c-4798-a227-20e9337ebaea |
| Away team ID | 5070dc4d-f912-4616-a03a-ed932eeef08c |
| Giờ thi đấu | 10:51:00 4/12/26 (UTC+07:00; 2026-12-04T03:51:00.000Z) |
| Phân công tại thời điểm ghi nhận | UNASSIGNED |
| BTC | btc04@sanco.test |


Giữ nguyên ID trận trên trong mọi bước tự động: không tạo bản nháp tổ trọng tài, không phân công và không công bố phân công trước thao tác của người dùng. BTC của C_RR thêm trọng tài có email thật vào đội ngũ, khai báo chuyên môn sân 7 người và vị trí phù hợp, rồi phân công và công bố qua giao diện hiện có. Email kích hoạt tài khoản và email phân công là hai luồng riêng. Không có bước chấp nhận/từ chối phân công trong backend hiện tại.

Tài khoản trọng tài referee08@sanco.test đến referee12@sanco.test chưa có phân công trong nhóm C, dành cho giải D_E2E ở Prompt tiếp theo. BTC vẫn phải thêm vào đội ngũ của giải, kiểm tra hồ sơ/capability và công bố phân công theo điều kiện thực tế.

Automation E2E tiếp theo phải đọc manifest bảo vệ và gọi [assertE2EMutation](../../scripts/system-test-data/automation-policy.cjs) trước mutation, với run ID và tournament ID đúng. Guard từ chối trận email thật, giải ngoài D_E2E và run cũ; đây là kiểm soát ở script, không thay RBAC backend.

### Các trận mẫu đã chuẩn bị

| Giải / trận | Hai đội | Giờ thi đấu | Tài khoản trọng tài chính | Chuẩn bị / giải | Đồng hồ |
| --- | --- | --- | --- | --- | --- |
| C_RR — 46a0b576-4159-4be0-96a8-c7612e2b5606 | HUTECH Kinh tế — HUTECH Điện - Điện tử | 10:51:00 29/11/26 (UTC+07:00; 2026-11-29T03:51:00.000Z) | referee01@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |
| C_KO — 0b2d2ead-f3b4-4847-b6ca-be95a8b79c56 | UEH Tình nguyện — UEH Ngoại ngữ | 10:52:00 29/11/26 (UTC+07:00; 2026-11-29T03:52:00.000Z) | referee03@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |
| C_HYBRID — 81a95a3c-6b00-48a4-b970-5f7707c9425c | TDC Điện - Điện tử — UEF Điện - Điện tử | 10:52:00 30/11/26 (UTC+07:00; 2026-11-30T03:52:00.000Z) | referee07@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |


Đây là ảnh chụp trạng thái từ phản hồi API đã lưu trong lần chạy, không phải cam kết rằng nút bắt đầu trận luôn mở. Đồng hồ vẫn kiểm tra giờ kickoff thực tế, trạng thái giải, hai đội hình và capability của tài khoản. Không thay đổi lịch, deadline hoặc thời gian mô phỏng để bỏ qua gate. Các trận còn lại giữ nguyên phần chuẩn bị chưa thực hiện; nhánh knockout chưa xác định đủ hai đội vẫn chưa được tác nghiệp.

## CLB và giải cụ thể

| Khóa | CLB | Trường | Captain |
| --- | --- | --- | --- |
| team01 | IUH Công nghệ thông tin | IUH | player001@sanco.test |
| team02 | IUH Cơ khí | IUH | player019@sanco.test |
| team03 | IUH Điện - Điện tử | IUH | player037@sanco.test |
| team04 | IUH Kinh tế | IUH | player055@sanco.test |
| team05 | IUH Ngoại ngữ | IUH | player073@sanco.test |
| team06 | IUH Tình nguyện | IUH | player091@sanco.test |
| team07 | IUH Xây dựng | IUH | player109@sanco.test |
| team08 | IUH Tự động hóa | IUH | player109@sanco.test |
| team09 | HUTECH Công nghệ thông tin | HUTECH | player145@sanco.test |
| team10 | HUTECH Cơ khí | HUTECH | player163@sanco.test |
| team11 | HUTECH Điện - Điện tử | HUTECH | player181@sanco.test |
| team12 | HUTECH Kinh tế | HUTECH | player199@sanco.test |
| team13 | HUTECH Ngoại ngữ | HUTECH | player217@sanco.test |
| team14 | HUTECH Tình nguyện | HUTECH | player235@sanco.test |
| team15 | HUTECH Xây dựng | HUTECH | player235@sanco.test |
| team16 | UEF Công nghệ thông tin | UEF | player271@sanco.test |
| team17 | UEF Cơ khí | UEF | player289@sanco.test |
| team18 | UEF Điện - Điện tử | UEF | player307@sanco.test |
| team19 | UEF Kinh tế | UEF | player325@sanco.test |
| team20 | UEF Ngoại ngữ | UEF | player343@sanco.test |
| team21 | UEF Tình nguyện | UEF | player343@sanco.test |
| team22 | UEH Công nghệ thông tin | UEH | player379@sanco.test |
| team23 | UEH Cơ khí | UEH | player397@sanco.test |
| team24 | UEH Điện - Điện tử | UEH | player415@sanco.test |
| team25 | UEH Kinh tế | UEH | player433@sanco.test |
| team26 | UEH Ngoại ngữ | UEH | player451@sanco.test |
| team27 | UEH Tình nguyện | UEH | player469@sanco.test |
| team28 | Cao Thắng Công nghệ thông tin | Cao Thắng | captain28@sanco.test |
| team29 | Cao Thắng Cơ khí | Cao Thắng | captain29@sanco.test |
| team30 | Cao Thắng Điện - Điện tử | Cao Thắng | captain30@sanco.test |
| team31 | Cao Thắng Kinh tế | Cao Thắng | captain31@sanco.test |
| team32 | Cao Thắng Ngoại ngữ | Cao Thắng | captain32@sanco.test |
| team33 | HITC Công nghệ thông tin | HITC | captain33@sanco.test |
| team34 | HITC Cơ khí | HITC | captain34@sanco.test |
| team35 | HITC Điện - Điện tử | HITC | captain35@sanco.test |
| team36 | HITC Kinh tế | HITC | captain36@sanco.test |
| team37 | HITC Ngoại ngữ | HITC | captain37@sanco.test |
| team38 | TDC Công nghệ thông tin | TDC | captain38@sanco.test |
| team39 | TDC Cơ khí | TDC | captain39@sanco.test |
| team40 | TDC Điện - Điện tử | TDC | captain40@sanco.test |
| team41 | TDC Kinh tế | TDC | captain41@sanco.test |
| team42 | HCMCT Công nghệ thông tin | HCMCT | captain42@sanco.test |
| team43 | HCMCT Cơ khí | HCMCT | captain43@sanco.test |
| team44 | HCMCT Điện - Điện tử | HCMCT | captain44@sanco.test |
| team45 | HCMCT Kinh tế | HCMCT | captain45@sanco.test |


| Giải | ID thật | Trạng thái | BTC |
| --- | --- | --- | --- |
| B_RR — Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông | a0657589-7cb1-4851-80b0-a77dc47fa560 | OPEN_REGISTRATION | btc01@sanco.test |
| B_KO — Cúp Giao hữu Sinh viên Thành phố – Sân 11 | ed9c9f40-0c38-43df-8f0e-7ff664595113 | OPEN_REGISTRATION | btc03@sanco.test |
| B_HYBRID — Giải bóng đá 5 người Khối trường Thành phố – Cúp Kết nối | 4d415ba3-f93a-4e05-be46-8333d6dac043 | OPEN_REGISTRATION | btc05@sanco.test |
| C_RR — HUTECH Campus League – Sân 7 | c55c2048-4920-4d98-999c-f4735694f1bd | IN_PROGRESS | btc04@sanco.test |
| C_KO — UEH Cúp Đoàn kết – Sân 11 | dba8817f-49e9-4208-857a-c225e5e49345 | IN_PROGRESS | btc07@sanco.test |
| C_HYBRID — Cúp Giao lưu Sinh viên – Futsal Thành phố | 836edd0c-35c9-4733-a3ba-312439a6c028 | IN_PROGRESS | btc11@sanco.test |
| D_E2E — Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt | 20ae113e-fa47-4fdd-993c-e32941294131 | OPEN_REGISTRATION | btc06@sanco.test |
| A_OPEN — Cúp Tân Sinh viên Thành phố – Mở đăng ký mới | c12be26a-2801-4850-ab5a-9978c3d3e869 | OPEN_REGISTRATION | btc09@sanco.test |


## Màn hình có dữ liệu và chưa thể kết luận

Sau khi seed và đối soát thành công, các màn có dữ liệu gồm tài khoản, trường, yêu cầu vai trò, CLB, membership, hồ sơ PENDING của B/D, 18 fixture và lịch C, tổ trọng tài, roster, hồ sơ đội/cầu thủ công khai, thông báo trong ứng dụng và lịch theo phạm vi tài khoản. Mẫu chuẩn bị trận chỉ được xác nhận khi API cùng các gate thực tế đã đạt và được ghi trong bảng trên.

Chỉ phát sinh trong E2E: diễn biến, tỷ số trực tiếp, biên bản, kết quả chính thức, BXH/đội đi tiếp, khiếu nại, kháng nghị, đính chính, kỷ luật, vô địch và kết thúc giải. Trước khi có record, không tuyên bố đã kiểm giao diện có dữ liệu ở các nhánh này.

Các phần dành cho người dùng kiểm thủ công gồm email thật, duyệt vai trò, CLB mới, gia nhập/rời đội, hồ sơ B, bản nháp A và trận dành riêng cho phân công trọng tài. Các giới hạn source vẫn giữ nguyên: chưa có email mời membership riêng hoặc trọng tài chấp nhận/từ chối phân công; chưa hoàn thiện KO hai lượt/aggregate, hybrid redraw và rút đội sau khi xác nhận draw. Không tự sửa các lỗi B01–B15 trong baseline.

## Một lệnh reset/khởi tạo lại

Chỉ chạy khi chủ đích xóa dữ liệu development chính thức: `powershell -NoProfile -File scripts/test-seeds/Reset-OfficialSystemTestData.ps1 -Execute`. Mỗi lần phải tạo backup mới và kiểm tra môi trường; phạm vi reset chỉ gồm 8 database chính thức. Không chạy lại sau khi lần hiện tại đã hoàn tất.

Không có -Execute thì chỉ xuất thiết kế. -ResumeRun <run-id> tiếp tục phần chưa xong của một lần chạy, không reset lại. Không commit [thư mục private](../../.local-legacy-config) hoặc [backup official](../../backups/official-system-test).

## Phạm vi được bảo vệ cho automation tiếp theo

Đã xuất [protected-fixtures.json](../../scripts/system-test-data/protected-fixtures.json) từ ID thực tế và run 20261129022327350.

Trước mọi automation tiếp theo phải đọc tệp này, đối chiếu run/ID với dữ liệu hiện hành và chỉ cho phép mutation trong whitelist D_E2E. Từ chối tác động A/B/C hoặc trận email thật nằm trong deniedMatchIds. D_E2E vẫn phải tuân theo thời hạn đóng đăng ký thật và các bước nghiệp vụ còn lại. Đây là quy ước phạm vi cho công cụ kiểm thử, không bổ sung khóa hoặc quyền backend; người dùng vẫn thao tác theo quyền hiện có.

## Danh mục 124 ca và cách tiếp tục kiểm thử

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

