# Nhật ký nghiệm thu SÂN CỎ

## Thu gọn Demo trước trận — 04/12/2026

- Bỏ nút “Đến mốc lập đội hình” và nút tiến mốc trùng ở giao diện trọng tài. Trước trận chỉ còn bật/tắt PREMATCH, KICKOFF; WAIT_END xuất hiện khi có đội đang chờ QĐ11 do backend xác định. Mốc chờ hỗ trợ bật/tắt trước khi trận bắt đầu, không sửa lịch, đội hình, điểm danh hoặc quyết định. Các mốc trong trận/nghỉ/sau trận giữ nguyên.
- Không đổi điều lệ hoặc quyền đội hình: công bố phân công chính thức mở quyền lập đội hình; hạn nộp, mốc chuẩn bị, yêu cầu điều chỉnh/nộp bổ sung và khóa tại kickoff vẫn được backend kiểm tra. Cập nhật hướng dẫn và template sinh hướng dẫn trong script seed, không reset/seed lại.
- Build Match, typecheck Web đạt. 45/45 test trong demoMilestones, matchDemoTime và matchSquad đạt, không bỏ qua. Lần đầu có một test nghỉ hiệp phụ lỗi do fixture thiếu decisionMethod; bổ sung đúng EXTRA_TIME_THEN_PENALTIES cho fixture, không thay đổi xử lý nghỉ hiệp phụ của ứng dụng. Hai ca mới kiểm bật/tắt WAIT_END bảo toàn dữ liệu và từ chối khi không có đội chờ hoặc đã bắt đầu trận.
- Rebuild/recreate riêng match-service và web-client trên Docker, giữ các lớp cấu hình môi trường hiện có. Match healthy, Web HTTP 200. Kiểm tra trình duyệt với referee08 hiện không có phân công chính thức; chưa thực thi UI hai mốc trước trận hoặc nhánh chờ trên dữ liệu thật trong lượt này. Không tự phân công hay tạo hồ sơ chờ để ép kiểm thử.

## Bộ mới hoàn tất và kịch bản báo cáo Bước 6 đến 8 — 04/12/2026

Lượt người dùng chạy `20261204072238385` đã hoàn tất từ đầu: NO_BACKUP, không có stage backup, đủ các stage preflight/reset/seed/invariants/mail-drain/demo/access/permissions; 524 đăng nhập và 51 kiểm tra phân quyền đạt. TEST04 còn chung kết `af03a92d-2fad-4444-951c-b83247fdb2a5`, lịch 05/12/2026 15:00; TEST01–03 đang đăng ký theo mục tiêu seed. Không suy ra từ đó rằng tất cả ca ngoại lệ đã đạt.

Đã mở rộng hướng dẫn kiểm thử hiện có thành kịch bản báo cáo 362 dòng, gồm tài khoản thật trong fixture, link mới, bảng quyền 1/2/3/4 người, chuẩn bị P1–P8, thao tác và lời trình bày từ Bước 6 đến tổng kết, các nhánh hồ sơ và ngoại lệ. Tích hợp qua `operation-demo-scenario.cjs` vào generator để không mất khi reset. Đã kiểm cú pháp, 10 liên kết nội bộ và các mục cần có; 20 test liên quan tài liệu/calendar/rules/demo-control đạt. Không thực hiện thao tác nghiệp vụ mới khi soạn và không đánh dấu các bước hướng dẫn là PASS. Các nhánh loại trừ nhau được tách trận; ghi rõ chưa nghiệm thu toàn bộ ba thể thức/nhánh thay thế án.

## Đổi reset mặc định sang không backup và dọn backup — 04/12/2026

- Người dùng yêu cầu bỏ backup cho những lượt chạy mới. `demo-setup.ps1` vẫn là lệnh duy nhất, build/migration như trước; `main.cjs` ghi chính sách NO_BACKUP đúng project/run, bỏ stage backup. Không tạo thư mục backup trong runtime; không chạy tar, pg_dump/pg_dumpall hoặc dừng PostgreSQL/Redis để sao lưu. Vẫn xác nhận RESET đúng project/run, kiểm container/connection, dừng writer, bảo toàn schema/migration/volume và 404 database ngoài phạm vi.
- Không giả backupComplete=true: preflight ghi backupSkipped=true, requiredBackupBytes=0; reset cho phép đúng chính sách này, từ chối sai project/run/thiếu xác nhận. Các lượt legacy khi resume vẫn dùng chính sách cũ. Recovery Match và kiểm tra Demo hỗ trợ chính sách mới. Mẫu tài liệu/README cập nhật đồng bộ.
- Đã kiểm tra đường dẫn tuyệt đối và không có reparse point trước khi xóa thư mục backup trong workspace: 33 file, 1.760.600.177 byte. Đã xóa 66 file dump/globals tạm có tên script cũ trong /tmp của PostgreSQL, 13.083.151 byte. Tổng 1.773.683.328 byte. Không xóa database, volume, ảnh Docker, tài liệu kiểm thử hoặc các cấu hình SMTP/Compose cần thiết.
- 90/90 test script đạt, 0 bỏ qua; PowerShell syntax và diff checks đạt. Preflight thật `precheck-no-backup-20261204` đạt, không tạo thư mục backups, không reset/seed. Lần chạy thử đầu preflight còn gặp điều kiện ước lượng backup cũ; đã sửa bỏ điều kiện cho NO_BACKUP và chạy lại đạt. Chưa thực hiện lượt reset mới theo chế độ này; để người dùng chủ động chạy. Dữ liệu hiện tại vẫn nguyên.

## Kiểm tra cuối trước khi người dùng chạy reset mới — 04/12/2026

- 83/83 test script đạt, 0 lỗi, 0 bỏ qua: `scripts/system-test-data/*.test.cjs` và `scripts/test-seeds/demo-control.test.cjs`. Log `output/acceptance-20261204/seed-final-precheck.log`. Không phải số test toàn ứng dụng.
- PowerShell parser xác nhận điểm vào `demo-setup.ps1` không có lỗi cú pháp. Compose profile apps config --quiet đạt. PostgreSQL PREPARE câu SQL clock hiện tại đạt, không thực hiện UPDATE.
- Chạy probe chỉ đọc trong container Organization thật: module worker tải được, đúng sfl_team, pending=0, không gọi xử lý/gửi thông báo. Bổ sung probe này vào preflight mặc định trước backup/reset; giữ giới hạn xử lý batch thật chỉ dưới boundary seed được xác minh.
- Preflight thật `precheck-20261204-final` đạt: đúng 8 database; 404 database ngoài phạm vi được giữ; local images và cấu hình override hợp lệ. Backup cần khoảng 5,39 GB, còn khoảng 27,30 GB tại thời điểm kiểm tra. Không backup, không dừng container, không reset, không seed, không đụng chung kết.
- Lượt dữ liệu trước đó `20261204055845266` đã phục hồi hoàn tất, 524 đăng nhập và 51 phân quyền đạt như ghi ở dưới. Lượt reset mới từ đầu với bản sửa cuối chưa được chạy; người dùng sẽ chủ động chạy lệnh mặc định. Không cam kết tuyệt đối không thể lỗi do môi trường hoặc nhánh chưa thực thi.

## Khôi phục lỗi seed mail-drain — 04/12/2026

- Người dùng chạy reset mới `20261204055845266`, đã qua identities/organizations/tournaments/registrations/test04-history/invariants; dừng do giới hạn chờ mail-drain. Checkpoint cleanup cũ ghi đã xóa 8 tác vụ Organization; chỉ 1.620 tác vụ invitation còn lại đã SENT (thông báo trong ứng dụng), attempts=1. Log không ghi delivery deferred. Không khẳng định nguyên nhân lỗi HTTP cụ thể vì payload của 8 tác vụ đã bị bản cũ xóa.
- Sửa `reset.cjs`: chủ động gọi worker Organization thật trong container hiện có, mỗi batch tối đa 100 mục; giữ nguyên retry/idempotency; lưu số pending/ready/delayed/processing trong private checkpoint; chặn công việc ngoài 524 tài khoản fixture và kiểm SMTP disabled. Tăng giới hạn chờ có kiểm soát lên 10 phút. Khi abort giữ thông báo trong ứng dụng, không xóa/giả SENT; vẫn dừng writer và hủy riêng tác vụ email dưới boundary seed.
- Tiếp tục bằng chính `demo-setup.ps1 -ResumeRun 20261204055845266`, exit 0; giữ toàn bộ stage đã tạo, không reset lần nữa. Run HOÀN TẤT, mail pending/uncertain=0, 524/524 đăng nhập thật, 51/51 kiểm tra phân quyền. Kiểm tra lại invariant ban đầu ĐẠT: 24 CLB, 480 cầu thủ, 37 hồ sơ chờ, 7 trận lịch sử hoàn tất, chung kết chưa đụng. Bảy ứng dụng đang chạy/healthy nếu có healthcheck, HTTP frontend 200; Demo on.
- 76/76 test script seed đạt, 0 bỏ qua; gồm test bảo toàn tám thông báo khi cleanup và worker không xử lý ngoài fixture. Bản sửa template tài liệu cũng được cập nhật để không bị mất khi sinh lại báo cáo.
- Giới hạn: đây là lượt phục hồi thành công sau lỗi, chưa chạy thêm một lượt reset mới từ đầu với bản sửa (tránh xóa dữ liệu vừa khởi tạo). Tám tác vụ thông báo đã bị cleanup cũ xóa không được tuyên bố là đã giao hoặc đã phục hồi; hồ sơ/roster/kết quả vẫn đạt bất biến. Quy trình batch mới được kiểm thử tự động; lượt resume thực tế không còn backlog do cleanup cũ đã xóa trước đó.

## Cập nhật mới nhất: chấp thuận kháng nghị và gỡ án — ĐẠT (04/12/2026)

Theo yêu cầu mới, chỉ hoàn tất nhánh kháng nghị rồi dừng để người dùng tự reset dữ liệu. Không chạy thêm ba giải hoặc reset/seed trong lượt này.

- TEST02, trận `8f52bac7-02e9-4959-bd32-1230bf3d2f74`, cầu thủ Hoàng Gia An (T06). Đội trưởng gửi hồ sơ DISCIPLINE qua giao diện thật; mã `4083579b-79b0-4e85-8465-13875b5be450`. Quyết định đầu REJECTED giữ nguyên án được chuẩn bị qua API BTC thật (không giả là thao tác UI).
- Đội trưởng gửi kháng nghị trên UI; mã `f7477551-5b96-4491-a395-83e0c60c22fa`. BTC vào Bước 7 → Kháng nghị → Xem / xử lý → nhập lý do → Chấp thuận kháng nghị → xác nhận. Audit API: kháng nghị APPROVED, khiếu nại UNDER_REVIEW, chưa có quyết định cuối, cầu thủ vẫn eligible=false. Mở lại hồ sơ không tự gỡ án.
- BTC vào Bước 7 → Khiếu nại → đúng hồ sơ → Ảnh hưởng tới án treo giò → Gỡ án theo quyết định → chọn Hoàng Gia An / Thẻ đỏ trực tiếp → nhập kết luận, căn cứ → Chấp thuận → Ghi quyết định. Đây là quyết định kiểm thử theo yêu cầu người dùng, không có chứng cứ bên ngoài bị giả mạo.
- Audit cuối ĐẠT: khiếu nại và kháng nghị APPROVED; originalDecision REJECTED được giữ, finalDecision.effect=LIFT_SUSPENSION; án `49830892-7865-49ad-8a6c-d90dd1eb1975` vẫn tồn tại và isActive=false; cầu thủ eligible=true ở trận tiếp `afede34a-b828-4ecd-98a7-f0444fd33465`. Thẻ RED_CARD vẫn giữ, tỷ số chính thức vẫn 1–2. Không đổi điều lệ, không sửa SQL, không tự chọn cầu thủ vào đội hình.
- Đăng nhập lại đội trưởng T06 qua UI: thấy quyết định ban đầu, án gốc 1 trận, quyết định cuối “Đã gỡ án theo quyết định cuối”, Kháng nghị · Đã chấp thuận, lịch sử 5 bước. Ảnh: `F-accepted-appeal-captain-final.png`, `F-accepted-appeal-BTC-lift-preview.png`. Bằng chứng API: `F-accepted-appeal.json`, script `scripts/acceptance/rr-accepted-appeal.cjs` có checkpoint và chỉ nhắm hồ sơ nêu trên; không gọi từ seed mặc định.
- Ràng buộc bổ sung quan sát được: đội trưởng đọc form trận tiếp khi chưa công bố trọng tài nhận 409 SQUAD_REFEREE_ASSIGNMENT_REQUIRED. Không mở quyền để ép test; đối chiếu eligibility bằng quyền BTC vốn được phép. Chưa kiểm tra UI form đội hình trận tiếp trong ca này.
- Chưa kết luận nhánh thay thế án theo số trận/khoảng thời gian đạt; ca này xác nhận chấp thuận kháng nghị và gỡ án. Người dùng yêu cầu dừng phạm vi rộng để chuẩn bị reset và kịch bản demo sau reset.

### Lượt chạy tự động trước khi thu hẹp phạm vi

Chạy lệnh test mặc định match-service: 339 ca, 296 đạt, 9 lỗi, 34 bỏ qua. Sáu file lỗi tải module do thiếu cấu hình SCHEDULING_DATABASE_URL hoặc DISCIPLINE_DATABASE_URL; một ca Demo nghỉ hiệp phụ thiếu điều kiện trong fixture; hai ca schedulingEngine sai kỳ vọng, cần phân tích tiếp. Chưa sửa/che các lỗi này. Chạy riêng refereePortal hiện tại: 7/7 đạt, khác số lượng bộ test cũ nên không tuyên bố đã sửa “8 lỗi cũ”. Log `current-match-tests.log`, `referee-portal-current.log`. Các ca bỏ qua không được tính đạt; kết quả không phải phần trăm hoàn thiện toàn hệ thống.

Tham chiếu [kế hoạch kiểm thử](./ACCEPTANCE_TEST_PLAN.md). Đây là nhật ký đang thực hiện, chưa phải kết luận toàn bộ hệ thống đạt.

## Mốc khởi đầu

- Run dữ liệu: `20261203162011685`.
- Trạng thái đọc trước khôi phục: đã qua `test04-history` và `invariants`; dừng tại `mail-drain` vì lỗi `UNKNOWN` khi ghi tài liệu hướng dẫn; runtime writer đang dừng, reset đã hoàn tất từ trước.
- Không thực hiện reset mới. Chưa vận hành ba giải còn lại hoặc chung kết trong đợt nghiệm thu này.
- Bản sửa chuẩn bị: ghi tài liệu qua file tạm và retry lỗi truy cập tạm thời; checkpoint dữ liệu là nguồn chính, lỗi xuất tài liệu được ghi cảnh báo thay vì tự hủy stage nghiệp vụ.
- Kiểm thử tự động liên quan bản sửa: 35/35 đạt. Đây chưa phải bằng chứng các ca nghiệp vụ A–G đã đạt.

## Kết quả từng ca

| Ca | Trạng thái | Thực tế / bằng chứng | Bước tiếp theo |
|---|---|---|---|
| A01 | ĐẠT | Run hoàn tất lúc 2026-12-03T17:27:33Z; giữ nguyên các stage đã hoàn tất, mail drain đạt, runtime và Demo bật; 524/524 đăng nhập; kiểm tra phân quyền cuối đạt. Không reset thêm. | Bắt đầu nghiệp vụ nghiệm thu. |
| A02 | ĐẠT | Các hướng dẫn đã được xuất trong lượt resume đến trạng thái HOÀN TẤT; 3 kiểm thử lỗi file tạm/khóa kéo dài/đầy đĩa đạt cùng các kiểm thử an toàn khác (35 tổng). | Theo dõi nếu ổ đĩa hoặc editor phát sinh lỗi truy cập mới. |
| C08 | ĐẠT UI/API | BTC chọn referee08 (Vũ Đình Dũng), lưu rồi công bố riêng chung kết TEST04. Giao diện tự cập nhật 8/8 phân công, tiến độ 6/8 và chuyển sang Bước 7, không F5; API xác nhận PUBLISHED, đúng người và currentStep=7. | Đã lưu ảnh và JSON C08. |
| A06 | ĐẠT nhánh điều khiển đồng hồ | Referee07, captain T01, player08 và viewer01 thử bắt đầu chung kết đều nhận 403; referee08 có quyền chính thức. | Tiếp tục đối chiếu các quyền khác trong từng hồ sơ. |
| D02 | ĐẠT UI | Chọn xuất phát/dự bị; chuyển hai chiều qua menu; loại Võ Minh An và thấy quay về danh sách chưa xếp, số lượng tự cập nhật. | Hoàn tất nhánh phân bổ chính. |
| D03 | ĐẠT UI/API | Lưu nháp hai người, tải lại bản lưu; API đọc lại đúng hai dòng và revision; guest không thấy dòng nháp nào. | Bằng chứng D03-D07. |
| D04 | ĐẠT UI/API | Trùng áo giữa xuất phát/dự bị hiển thị lỗi cả hai dòng và khóa gửi; backend từ chối trùng, trống và số 100. | Ảnh D04 và issue codes trong JSON. |
| D05 | ĐẠT API | Backend chặn thiếu GK, thiếu người theo minimumPlayers và quá số xuất phát theo startingPlayers. Không ép số tối thiểu thành 7. | Điều lệ TEST04: tối thiểu 4, tối đa 7 xuất phát. |
| D06 | ĐẠT UI/API | Vũ Minh An áo 8 có án đỏ bán kết, bị khóa trong UI; gửi qua API cũng bị SQUAD_PLAYER_INELIGIBLE. | Đối chiếu phục vụ án sau kết quả chính thức. |
| D07 | ĐẠT UI/API | Hai đội gửi hợp lệ; T01 17 người ban đầu, T05 18; T01 gửi cập nhật trước mốc chuẩn bị; lịch đội chuyển Đã gửi đội hình. | Lịch sử revision được giữ. |
| D09 | ĐẠT API/UI | Sau giờ thi đấu, field-response bị khóa SQUAD_MATCH_LOCKED; khi trận đã xác nhận sẵn sàng, captain cũng không tự sửa được. | Giữ lần thử quá hạn trong previousAttempts. |
| D10–D11 | ĐẠT UI/API nhánh hiện tại | T01 tách 12 chưa kiểm tra, 2 cần xử lý, 2 hợp lệ; T05 độc lập 18 chưa kiểm tra. Trước mốc chuẩn bị API chặn; sau mốc có thao tác trực tiếp trên từng người. | Sau xử lý đã kiểm tra đủ từng người, hai đội sẵn sàng nhưng không tự bắt đầu. |
| D12 | ĐẠT UI/API | Preview có số áo, tên, vị trí, đá chính/dự bị, trạng thái, lý do, ID. Captain T01 thấy đúng hai người và từng dòng; T05 không đổi revision/note. | Ảnh D12 của cả trọng tài và đội trưởng. |
| D13 | ĐẠT API, đã đối chiếu UI yêu cầu | Giữ checkedAt của GK2 không đổi; áo 3 đổi 33 bị xóa kiểm tra cũ; thêm 20 chưa kiểm tra; loại 19 khỏi danh sách/check hiện hành; dự bị 1 còn ABSENT đến khi kiểm tra lại. | JSON lưu before/after và lịch sử lần thử. |
| D18 | ĐẠT API | Revision cũ bị từ chối SQUAD_VERSION_CONFLICT, không ghi đè nháp mới. | D03-D07 JSON. |
| E01–E10 | ĐẠT các nhánh đã ghi trong E-first-half/E-second-half | API chặn kickoff sớm; Demo không tự bắt đầu; clock chạy khi gián đoạn; không chồng, không cộng bù cho khoảng bị loại; công bố 0/dương; chặn kết thúc sớm; khóa nghỉ, Demo hết nghỉ; hiệp 2 từ phút 25; không tự sửa bù đã công bố hoặc tự hết hiệp khi vượt mốc. | Hai JSON E ghi từng assertion và snapshot thời gian thật/effective. |
| E12–E14 | ĐẠT API | Bàn thắng idempotent; thay người giữ lineup xuất phát chính thức; ghi vàng + vàng thứ hai và đỏ trực tiếp. | Kiểm tra tiếp thống kê sau công nhận. |
| E17 | ĐẠT API | Hòa không được END_MATCH; luân lưu loại người bị đỏ, cân bằng 5 cầu thủ/đội; 10 lượt xác định 4–3; trận FINISHED, chưa tự coi là kết quả được duyệt. | Chuyển biên bản. |
| F01, F03, F04 | ĐẠT API | Lưu nháp → gửi → BTC yêu cầu sửa → gửi lại → duyệt; giữ hai submission snapshots. Công khai chỉ trở thành VERIFIED với tỷ số 1–1, luân lưu 4–3 sau duyệt. | F01-F04-report.json. |
| F05–F07 | ĐẠT API | Trọng tài gửi hồ sơ đối chiếu gián đoạn; BTC yêu cầu minh chứng; trọng tài bổ sung; BTC đóng hồ sơ. Giữ hai quyết định và một bổ sung; gửi lặp không nhân đôi. Không thay đổi tỷ số. | F05-F07-incident.json; chưa kiểm thử nhập form sự cố qua UI trong ca này. |
| F08–F11 | ĐẠT API và UI đọc quyết định | Sai đội bị 403, khiếu nại trùng bị chặn; chặn kháng nghị khi chưa có quyết định; tiếp nhận → bổ sung → bác → kháng nghị → giữ nguyên. UI đội trưởng hiển thị quyết định đầu/cuối, 5 lịch sử xử lý. | F08-F11-complaint.json; ảnh F10-captain-appeal-final.png. |
| F09 quá hạn | ĐẠT API | Sau Demo hết hạn khiếu nại, hồ sơ mới bị COMPLAINT_WINDOW_CLOSED. | G08-G12-final-completion.json. |
| G08–G09 nhánh TEST04 | ĐẠT API | Đủ 8 kết quả chính thức, bàn khớp sự kiện. Áo 16 vào sân tính thực thi đấu; GK dự bị áo 1 không vào sân: played=false, minutes=0. Áo 8 treo giò không có trong danh sách. Không tạo kiến tạo/danh hiệu cá nhân. | Chưa hoàn tất các nhánh đính chính và thống kê ba thể thức. |
| G10–G11 TEST04 | ĐẠT API | Chặn tổng kết sớm; sau xử lý hồ sơ và đóng hạn bằng Demo hiện có: canComplete=true, không blocker; BTC tổng kết thành COMPLETED. | Ba giải còn lại chưa tổng kết. |
| G09 huy chương TEST04 | ĐẠT API | Trước tổng kết champion=0. Sau tổng kết: T01 vô địch, T05 á quân, T03 hạng ba, mỗi thành tích đúng 1. | Cần đối chiếu UI BTC, khách và các actor sau tổng kết. |
| F02 TEST04 | ĐẠT UI danh sách hiện tại | Browser BTC Bước 7 chỉ hiển thị 8 biên bản TEST04; mở chung kết đúng hai đội, tỷ số 1–1, hiệp một 1–0 và lịch sử yêu cầu sửa → duyệt. Nút xét duyệt khóa sau công nhận. | Chưa có biên bản giải khác để thử lẫn dữ liệu sau khi ba giải còn lại vận hành. |
| B03–B04 TEST01 | ĐẠT API | T01 nhận yêu cầu bổ sung và gửi lại; BTC duyệt đúng FIFO. Từ chối hồ sơ cuối hàng đợi sau 13 hồ sơ trước, chốt đúng 13 đội. | Lần thử từ chối ngoài FIFO bị REGISTRATION_NOT_NEXT_IN_QUEUE, giữ log; không phải lỗi hệ thống. |
| B09–C03 TEST01 | ĐẠT API nhánh đã chạy | Đóng đăng ký bằng Demo, chốt 13 đội, RANDOM tạo nhánh sức chứa 16 đúng vị trí BYE; công bố fixtures và áp dụng bản bổ sung điều lệ đã có. | Hai yêu cầu cấu hình MANUAL ban đầu bị chặn vì sức chứa/vị trí BYE không hợp lệ; đã chuyển RANDOM hiện có, không sửa thuật toán. Chưa lập lịch/vận hành TEST01. |
| B02 TEST02, hồ sơ #6 | ĐẠT UI | Trực tiếp mở IUH Xây dựng, đối chiếu roster 18 người gồm hai GK; duyệt qua hai bước xác nhận. UI đổi Đã duyệt, lịch sử giữ snapshot 18 người, hồ sơ #7 đến lượt. | Đã duyệt 6/7; còn hồ sơ #7 chưa duyệt. Lượt API tự động đã dừng để trình chiếu UI theo yêu cầu người dùng. |
| B02, B09, B10 TEST02 tiếp theo | ĐẠT UI trên tab người dùng đang xem | Duyệt hồ sơ #7 qua xác nhận; 7 được duyệt, 0 chờ. Demo đóng đăng ký → kiểm tra điều kiện 5–8 đội → xác nhận chốt 7 đội. Khóa roster và mở Bước 3 không F5. | TEST02 hiện đã chốt đủ 7/7, thay cho mốc 6/7 ở dòng trước. |
| C01–C03 TEST02 | ĐẠT UI các bước đã chạy | RANDOM phân bổ 7 đội, lưu nháp, kiểm tra hợp lệ và công bố. Bước 4 tạo/công bố đúng 42 trận, 2 lượt, 7 vòng mỗi lượt, một đội nghỉ mỗi vòng. Ban đầu BXH báo thiếu nội dung đối đầu; áp dụng bản bổ sung 1 đã công bố qua đúng UI BTC vào 42 trận thì cảnh báo hết. Không sửa điều lệ. | Lưu ảnh C03-TEST02-head-to-head-warning.png. Đang ở Bước 5 cấu hình sân; chưa vận hành 42 trận. |
| C03 script hồi quy | ĐẠT tự động/API | Module dùng chung operation-bindings được gọi từ script dữ liệu chính và script nghiệm thu: chỉ chọn PUBLISHED đúng base version; giữ liên kết cũ/trận đã tác nghiệp; thiếu căn cứ thì dừng. 4 ca module và 3 ca lỗi ghi file đều đạt. API thật chạy lại TEST02/04: applied=0, trạng thái không đổi. | C03-script-rules-recheck.json. Không chạy reset/seed mới để chứng minh bản sửa. |
| A03–G14 còn lại | CHƯA CHẠY | Chưa có bằng chứng nghiệm thu mới. | Thực hiện theo thứ tự trong kế hoạch; tách từng ca khi chạy. |

## Lỗi và giới hạn mở

### Bản sửa cho lượt tạo dữ liệu mới — 04/12/2026

Theo yêu cầu chuyển trọng tâm sang một lệnh `demo-setup.ps1`: không reset hoặc chỉnh dữ liệu hiện tại. Script đã bổ sung kiểm tra đầy đủ cùng phiên bản cho cả bốn giải, gồm chính sách không nộp đội hình trong bộ mới; khâu kiểm tra cuối đối chiếu toàn bộ giá trị khai báo. Backend công bố bốc thăm thường/trực tiếp chốt bản bổ sung đã công bố cùng phiên bản gốc; trận mới dùng bản chốt khi chưa có binding riêng, BXH dùng chính sách xếp hạng trong bản chốt. Bản cũ không có snapshot không tự nhận điều lệ mới; binding riêng vẫn được ưu tiên.

Đã build tournament-service và match-service; 44 kiểm thử backend cùng 12 kiểm thử script/ghi file đạt (56 tổng). Luồng tạo/công bố điều lệ cả bốn giải được kiểm tra tự động bằng API stub trong unit test, không phải bằng chứng seed Docker mới. Chưa reset/seed mới, chưa rebuild container hiện tại theo chỉ dẫn người dùng “không tính bây chừ”; yêu cầu bootstrap runtime đã bị người dùng ngắt và không thử lại. Lệnh mặc định có build sẽ đưa các bản sửa vào lượt tạo dữ liệu sau. Chưa thể khẳng định mọi nghiệp vụ của cả bốn giải đã được nghiệm thu xuyên suốt.

1. Lỗi ghi file hướng dẫn đã được tái hiện qua log người dùng; không có đủ bằng chứng để kết luận nguyên nhân hệ điều hành cụ thể là antivirus, editor hay ổ đĩa. Bản sửa xử lý lỗi truy cập tạm và tách xuất báo cáo khỏi checkpoint nghiệp vụ.
2. Đã chạy lại bộ `refereePortal.test.cjs`: 47 ca, 39 đạt, 8 lỗi. Log hiện tại: `output/acceptance-20261204/referee-tests.txt`. Chưa phân loại hoặc sửa các lỗi này; kết quả unit test không thay thế kiểm thử giao diện thật.
3. Dữ liệu thi đấu sẽ thay đổi có chủ đích khi kiểm thử các giải. Chỉ dùng các API/UI đúng quyền; đọc DB dùng để đối chiếu, không sửa trực tiếp điều lệ/kết quả nhằm ép test đạt.
4. Phát hiện UI cần rà lại: tab phân công/công bố gom trận tranh hạng ba và chung kết vào cùng nhóm mang tiêu đề “Tranh hạng ba 2 trận”; nhãn từng dòng vẫn đúng. Bước 7 tách hai nhóm đúng. Chưa sửa hoặc đánh dấu đạt nhánh phân nhóm này.
5. Bản sửa source phân nhóm phân công đã tách khóa theo nhãn vòng knockout, hai regression tests đạt; chưa rebuild và kiểm thử Docker lại nên chưa đóng lỗi số 4. Bước 8 cũng đang gom hạng ba/chung kết thành “Chung kết 2 trận” trong cây, cần sửa riêng component dùng chung.
6. Form khiếu nại đội trưởng dùng danh sách chỉ chứa đội mình để tra tên đối thủ, nên hiện “Đội khách”. Source đã bổ sung đọc danh sách đội công khai của đúng giải; typecheck web đạt, chưa triển khai/retest Docker. Loại OFFICIATING trong hồ sơ API là chuỗi backend chấp nhận nhưng UI chưa có nhãn; các ca nhập từ UI sau này dùng REFEREE theo lựa chọn có sẵn, không tự tạo loại nghiệp vụ.


## C04 TEST02 ? th?i l??ng l?ch v? kh?a theo ?i?u l? (04/12/2026)

- Ph?t hi?n l?i th?t: ?? xu?t B??c 5 ?? r?t ngh? gi?a hi?p 10 ph?t theo ?i?u l? xu?ng 6 ph?t, l?m l?ch nh?p 56 ph?t/tr?n. Ch?a c?ng b? c?c l?ch sai.
- ?? s?a ngu?n d?ng chung: l?y th?i gian ngh? theo b?n ?i?u l? t?c nghi?p c?a t?ng giai ?o?n; kh?ng ?p d?ng heuristic khi ?? c? ngu?n ch?nh th?c. Backend t? ch?i c?ng b? l?ch l?ch ?i?u l? (409), gi? c? 42 l?ch ? DRAFT. B?ng ch?ng: `output/acceptance-20261204/C04-TEST02-halftime-publication-guard.json`.
- UI ?? tri?n khai Docker: M?i hi?p 25, ngh? gi?a hi?p 10 v? ngh? t?i thi?u 1440 ??u disabled. Khi c?n l?ch kh?a, chu?n b?/chuy?n ti?p c?ng kh?a; sau m? kh?a, hai th?ng s? ngu?n l?c n?y cho ch?nh, c?c th?ng s? b?t bu?c v?n kh?a. ?nh: `output/acceptance-20261204/C04-TEST02-rule-locked-timing.png`.
- S?a ???ng kh?i ph?c l?ch nh?p: cho ph?p thao t?c ch? m? kh?a, kh?ng ??i gi?/s?n/th?i l??ng/n?i dung v? kh?ng ?p d?ng cho l?ch c?ng b?. Vi?c s?a/l?u l?i/c?ng b? v?n qua ki?m tra ??y ??. ?? m? kh?a qua UI th?nh c?ng.
- Sau t?ng ngh? v? ??ng 10 ph?t, l?ch c? ph?t sinh xung ??t. ?? x?a ph?n gi?/s?n nh?p qua UI v? ?ang l?p l?i; gi? nguy?n fixtures, draw, ??i v? ?i?u l?. Kh?ng reset database.
- Build match-service, typecheck web v? Docker build/recreate match-service + web-client ??t; c? hai healthy. 13/13 ki?m th? li?n quan ??t (4 timing, 6 ngu?n ?i?u l?/seed b?n gi?i, 3 unlock repair). C?c b?n s?a pin ?i?u l?, ph?n nh?m v? t?n ??i th? tr??c ?? c?ng ?? c? trong image; hai l?i UI sau ch?a ??i chi?u l?i n?n ch?a ??ng.
- Ch?a ch?y seed/reset m?i. L?nh m?c ??nh `demo-setup.ps1` s? build c?c thay ??i ngu?n; profile l?ch trong script l?y c?ng periodMinutes/halfTimeMinutes v?i khai b?o ?i?u l?. Kh?ng c?n s?a tay ?i?u l? sau seed.


### C05 ti?p theo v? y?u c?u t? tr?ng t?i nhi?u ng??i

- ?? l?p l?i ph??ng ?n qua UI: 42/42 h?p l?, 0 l?i, 0 c?nh b?o; l?u/kh?a r?i c?ng b?. API x?c nh?n 42 PUBLISHED th?i l??ng 60 ph?t, 42 b?n nh?p c? CANCELLED c?n l?ch s?. UI t? chuy?n B??c 6, ti?n ?? 5/8, kh?ng F5. ?nh `output/acceptance-20261204/C05-TEST02-valid-42-schedules.png`.
- ?? th?m ba t?i kho?n tr?ng t?i hi?n c? qua UI tra c?u; kh?ng t?o t?i kho?n m?i. Email g?i t?i fixture b? ch?n EMAIL_FIXTURE_RECIPIENT; h? s? v?n l?u. Kh?ng th? g?i l?i.
- Ch?a khai b?o chuy?n m?n/lo?i b?ng/v? tr? th? picker kh?a v? hi?n th? r? l? do. ??y l? ??ng ?i?u ki?n hi?n c?; kh?ng b? ki?m tra ?? ?p ph?n c?ng.
- Theo ph?n h?i ng??i d?ng, form th?m/s?a tr?ng t?i m? s?n ph?n chuy?n m?n; ch? ??i c?ch tr?nh b?y, kh?ng ?p t?t c? th?ng tin t?y ch?n th?nh b?t bu?c.
- B? sung ca C10/C11/C12 cho t? 2/3/4 tr?ng t?i c?ng tr?n: c?n th?c thi c? quy?n thao t?c v? ??ng b?, ch?a ??nh d?u ??t ch? t? c?u h?nh.


### C10?C12: t? 2/3/4 tr?ng t?i ? ki?m tra ?ang thi ??u

- Qua UI BTC: c?u h?nh m?c ??nh hai v? tr? (ch?nh + th? k?); ngo?i l? tr?n v?ng 2 ba v? tr? (ch?nh + tr? l? 1/2); ngo?i l? tr?n v?ng 3 b?n v? tr? (th?m tr?ng t?i b?n). L?u v? c?ng b? ??ng ba tr?n; 39 tr?n kh?c ch?a ph?n c?ng, kh?ng t? g?n h?ng lo?t.
- API ??ng nh?p ch?n l??t b?ng ??ng t?i kho?n trong c?c t?: GET context ??ng v? tr?/quy?n; s?u l??t kh?ng c? FINALIZE th? START_MATCH ??u nh?n 403. C? ba ??ng h? gi? NOT_STARTED sau c?c th? t? ch?i. B?ng ch?ng `C10-C12-crew-permissions.json`.
- C?c ??i tr??ng g?i roster th?t, tr?ng t?i ch?nh ki?m tra ?? 18 ng??i/??i, s?u ??i h?nh h?p l?; c? ba tr?n LINEUP_CONFIRMED v? kh?ng t? b?t ??u. Giao di?n th? k? nh?n ??i h?nh/ki?m tra qua ??ng b? hi?n c?. `C10-C12-crew-preparation.json`.
- Th? b?t ??u tr??c khi BTC x?c nh?n IN_PROGRESS b? 409 MATCH_OPERATION_NOT_READY ??ng nghi?p v?; BTC sau ?? x?c nh?n qua operations/start. L?n ti?p t?c ban ??u g?i l?p KICKOFF d?ng toggle n?n tr? v? th?i gian th?t v? b? MATCH_KICKOFF_NOT_REACHED; ?? s?a script ki?m tra activeAction tr??c khi g?i, kh?ng s?a lu?t hay API Demo. L?ch s? l?n th? gi? trong JSON.
- Sau khi b?t ??u, 2/3/4 t?i kho?n l?n l??t ghi ??ng th?i c?c s? ki?n th?t qua HTTP. C? ba ca ??t: s? ki?n m?i ng??i ???c l?u, t? s? c?ng khai 1?0, replay operationId kh?ng c?ng tr?ng, ng??i kh?ng c? EDIT_EVENT b? 403 khi th? ??nh ch?nh, context c?a t?t c? ng??i trong t? th?ng nh?t. T? b?n ng??i c? s? ki?n thay ng??i c?p v?o/ra. B?ng ch?ng `C10-C12-crew-live.json`.
- UI th? k?: tr??c tr?n kh?ng c? ?i?u khi?n clock; khi thi ??u nh?n t? s? 1?0, th? v?ng v? di?n bi?n kh?ng c?n F5. C?c n?t ghi s? ki?n ???c m? theo RECORD_EVENT. ?nh `C10-secretary-live-two-referees.png`.
- Ch?a ho?n t?t nh?nh bi?n b?n/ph? duy?t/x?c nh?n cu?i cho ba t? nhi?u ng??i; ch?a ??nh d?u C10?C12 ??t tr?n lu?ng. C? ba tr?n hi?n ?ang FIRST_HALF trong b? d? li?u nghi?m thu.


### C10?C12 ho?n t?t nh?nh bi?n b?n v? k?t qu? ch?nh th?c

- ?? ho?n t?t hai hi?p c?a ba tr?n qua Demo ??ng m?c, c?ng b? 0 ph?t b? gi? sau h?t th?i gian ch?nh th?c; b?t ??u hi?p hai tr??c h?t ngh? ??u b? CLOCK_BREAK_NOT_COMPLETE. Sau Demo h?t ngh?, hi?p hai b?t ??u t? ph?t 25; k?t th?c do tr?ng t?i ch?nh ch? ??ng.
- T? 2: referee02 (th? k?) n?p ? referee01 y?u c?u ch?nh s?a ? th? k? g?i l?i ? referee01 x?c nh?n; APPROVED v4, hai snapshot, k?t qu? 1?0 VERIFIED.
- T? 3: referee02 (tr? l? 1) b? 403 khi th? n?p bi?n b?n; referee01 n?p h? s? y?u c?u BTC x? l?. Tr?ng t?i ch?nh th? duy?t thay BTC b? REPORT_ORGANIZER_REVIEW_REQUIRED; BTC duy?t ??ng quy?n, APPROVED v2, VERIFIED 2?1. C? th?m hai b?n sau l??t API ph?i h?p ban ??u; gi? nguy?n, ??i chi?u k?t qu?/snapshot/s? b?n t? s? ki?n th?t. Kh?ng ?p v? 1?0.
- T? 4: referee04 (tr?ng t?i b?n) n?p ? referee01 x?c nh?n; APPROVED v2, VERIFIED 1?0. T?i kho?n tr?ng t?i b?n m? ???c bi?n b?n ??ng tr?n; ?? b?n ng??i, hai hi?p, ??i h?nh ch?nh/d? b? v? hai GK m?i ??i, th? v? thay ng??i hi?n th? t? snapshot th?t.
- C? ba ca th? ng??i kh?ng FINALIZE t? x?c nh?n bi?n b?n ??u 403 FINAL_AUTHORITY_REQUIRED. Kh?ch ??c ???c ??ng k?t qu? ?? ???c c?ng nh?n. B?ng ch?ng `C10-C12-crew-reports.json` passed=true.
- ?nh sau tr?n: `C11-assistant-official-report.png`, `C12-fourth-official-approved-report.png`. Ch? k?t lu?n ??t c?c nh?nh ?? m? t?; ch?a ho?n th?nh nghi?m thu to?n b? TEST01/02/03 ho?c t?ng k?t TEST02.


### C12 tr?nh chi?u thao t?c g?i/ti?p nh?n tr?c ti?p UI

- Theo y?u c?u nh?n r? n?t G?i, d?ng th?m m?t fixture hi?n c? ? v?ng 4: `155389d0-959d-4048-babd-647228cb734a` (IUH CNTT ? IUH ?i?n??i?n t?), gi? nguy?n l?ch v? c?p ??u. Th?m ngo?i l? t? b?n ng??i b?ng API BTC th?t, chu?n b? ??i h?nh/ki?m tra t?ng c?u th?, ho?n t?t hai hi?p qua Demo; d?ng script tr??c khi t?o bi?n b?n. Kh?ng c? b?n th?ng/s? ki?n gi?; tr?n 0?0.
- UI ??ng nh?p referee04 (Ph?m ??nh D?ng, tr?ng t?i b?n) ? Sau tr?n: th?y Ho?n thi?n bi?n b?n, Xem tr??c, L?u nh?p v? G?i ng??i x?c nh?n cu?i. Nh?p ghi ch? r? l? ki?m th?, b?m G?i ? modal x?c nh?n ? G?i bi?n b?n. UI b?o ?? g?i bi?n b?n ??n ng??i x?c nh?n cu?i, chuy?n Ch? x?c nh?n, kh?ng c?n n?t g?i l?i.
- ??ng xu?t/??ng nh?p referee01 (Nguy?n ??nh D?ng, tr?ng t?i ch?nh) tr?n c?ng tab Agent Browser ? c?ng tr?n: th?y Ch? x?c nh?n c?ng ba n?t Xem b?n bi?n b?n ?? n?p / Y?u c?u ?i?u ch?nh / X?c nh?n k?t qu? & bi?n b?n. Ch?a b?m duy?t ?? ng??i d?ng quan s?t. ??y l? h? s? PENDING th?c, kh?ng m? l?i ho?c s?a m?t h? s? APPROVED.
- ?nh: `C12-UI-fourth-submit-button.png`, `C12-UI-main-referee-pending-actions.png`. Script chu?n b? `scripts/acceptance/rr-fourth-ui-prepare.cjs` c? ? d?ng tr??c bi?n b?n; kh?ng t? g?i ho?c t? duy?t. Tr?ng th?i 3 ca t? 2/3/4 tr??c ?? v?n APPROVED/VERIFIED; ca tr?nh chi?u UI b? sung n?y c?n ch? tr?ng t?i ch?nh.


## Tr?nh chi?u ??nh ch?nh b?n th?ng/th? v? khi?u n?i/kh?ng ngh? (04/12/2026)

### Bi?n b?n y?u c?u s?a ?kh?ng? ? ho?n t?t UI

Tr?n v?ng 4 `155389d0`: user y?u c?u ?i?u ch?nh v?i ? ki?n ?kh?ng?. ??ng nh?p referee04, th?y C?n b? sung, n?i dung c? ???c gi? v? form m? l?i. S?a ??ng ? Ghi ch? b? sung, l?u nh?p, t?i l?i v?n gi?, g?i l?i qua modal. ??ng nh?p referee01, th?y Ch? x?c nh?n v? m? ???c b?n n?p; x?c nh?n k?t qu? qua modal tr?n UI. Audit read-only ??t: APPROVED v5, VERIFIED 0?0, hai snapshot; b?n ??u kh?ng c? ?o?n b? sung, b?n sau c?; reviewHistory gi? nguy?n y?u c?u ?kh?ng? ? v2 v? ph? duy?t ? v5. B?ng ch?ng `C12-UI-revision-confirmation-audit.json`. Kh?ng g?i s?a t? s? ho?c s? ki?n trong ca s?a ghi ch? n?y.

### ??nh ch?nh chuy?n m?n ? ho?n t?t UI v? ??i chi?u backend

- Tr?ng t?i ch?nh t?i tr?n `8f52bac7`: Sau tr?n ? Y?u c?u ??nh ch?nh k?t qu?. Ch?n b?n Hu?nh Gia An GOAL ? OWN_GOAL; Ho?ng Gia An YELLOW_CARD ? RED_CARD; ?? xu?t t? s? 2?1 ? 1?2. G?i l? do qua modal. Khi PENDING, k?t qu? ch?nh th?c v?n 2?1.
- BTC: Gi?i ??u c?a t?i ? TEST02 ? B??c 7 ? Y?u c?u ??nh ch?nh ? m? h? s? `41be12e5` ? xem tr??c/sau hai s? ki?n ? nh?p c?n c? ? Duy?t ??nh ch?nh ? x?c nh?n. Kh?ng SQL, kh?ng s?a tr?c ti?p k?t qu? ho?c ?i?u l?.
- API audit ??t: APPROVED; public result v? stageScores 1?2; m?t OWN_GOAL, m?t RED_CARD; bi?n b?n v3 gi? hai snapshot; BXH t?nh l?i (IUH Kinh t? th?ng, IUH X?y d?ng thua). Tr?n k? ti?p `afede34a`, Ho?ng Gia An ?o 5 eligible=false: ?Th? ?? tr?c ti?p ? ?n 1 tr?n ? Tr?n ph?t sinh: 8f52... ? Ph?m vi: gi?i ??u?. B?ng ch?ng `F-professional-correction-audit.json`.

### Khi?u n?i v? kh?ng ngh? ? ho?n t?t nh?nh b?c/gi? nguy?n qua UI

- ??i tr??ng T06 Phan ??nh B?nh: Gi?i ??u c?a ??i ? Chi ti?t tham gia TEST02 ? Khi?u n?i / kh?ng ngh? ? ch?n ??ng tr?n ? g?i khi?u n?i RESULT, m? t? v? tham chi?u h? s? th?t. H? s? `20d3c67c`.
- BTC: B??c 7 ? Khi?u n?i ? Xem / x? l? ? nh?p c?n c? ? Ti?p nh?n x? l? (UNDER_REVIEW) ? nh?p k?t lu?n/c?n c? ? B?c khi?u n?i ? modal Ghi quy?t ??nh. Gi? nguy?n ?n, kh?ng t?c ??ng l?i t? s?/s? ki?n.
- ??i tr??ng nh?n ?? ph?n h?i, bi?n ph?p v? l?ch s? hai b??c. M? Kh?ng ngh? quy?t ??nh ? nh?p l? do/minh ch?ng b? sung ? G?i kh?ng ngh?. Audit x?c nh?n ch? m?t h? s? `c29f839d`, PENDING, l?u originalDecision ??ng khi?u n?i b? b?c. Kh?ng g?i l?p khi UI t?i ch?m.
- BTC: B??c 7 ? Kh?ng ngh? ? Xem / x? l? ? ??c quy?t ??nh g?c v? kh?ng ngh? ? nh?p L? do quy?t ??nh ? B?c kh?ng ngh?. API x?c nh?n REJECTED, finalDecision.outcome=UPHELD, ng??i/th?i ?i?m/l? do c? ??; quy?t ??nh g?c ???c gi?.
- ??ng nh?p l?i ??i tr??ng, m? ??ng h? s?: UI hi?n Quy?t ??nh ban ??u, Quy?t ??nh cu?i, Kh?ng ngh? ? Kh?ng ch?p thu?n, l?ch s? 3 b??c. Kh?ng c?n form g?i kh?ng ngh? l?n hai. B?ng ch?ng `F-UI-complaint-appeal-audit.json`; ?nh `F-complaint-BTC-decision-form.png`, `F-appeal-BTC-original-and-final-decision.png`, `F-appeal-captain-final-received.png`.
- Ph?n bi?t ph?m vi: ?? ??t ca b?c khi?u n?i/kh?ng ngh? v? gi? ?n; ch?a ki?m th? UI nh?nh ch?p thu?n kh?ng ngh? d?n t?i thay/g? ?n trong ??t n?y. Kh?ng k?t lu?n to?n h? th?ng ho?c c? b?n gi?i ?? nghi?m thu ho?n t?t.
- V?n ?? theo d?i: m?t l?n chuy?n t?i kho?n/t?i l?i h? s? tr?n browser ph?n h?i ch?m; API v?n x?c nh?n h? s? ?? l?u, ?i?u h??ng l?i trang g?c v? ??ng nh?p l?i ti?p t?c ???c. Ch?a ?? b?ng ch?ng quy nguy?n nh?n l? l?i backend hay v?ng refresh UI. Nhi?u m?n BTC v?n hi?n enum/ID thay t?n th?n thi?n, c?n ti?p t?c t?i ?u UX.
