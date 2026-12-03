# Rà soát Bước 7 – Điều hành, kỷ luật và hồ sơ xử lý

> Cập nhật theo actor ở mục 18 (28 nhóm UI/quyền, 18 test hồi quy, bản chạy và bảo toàn 22 bảng).
> Cập nhật 03/12/2026: mục 12–17 ghi phần đã hoàn thiện tiếp theo thẩm quyền BTC hiện có, các kết quả kiểm thử mới và các giới hạn còn lại. Mục 1–11 giữ bằng chứng lượt 02/12.

Ngày: **02/12/2026**. Phạm vi: hệ thống SFTMS hiện có, đủ năm runtime service. **Chưa reset dữ liệu, chưa chạy seed chính thức.**

## 1. Kết luận nghiệm thu

Đã sửa nhóm lỗi đã kiểm chứng về tổng hợp hồ sơ, lịch sử, ban hành/gỡ án, gửi lặp, hiệu lực án, quyền xem và đồng bộ bền vững. Giữ nguyên bảy tab Bước 7. Chưa thể kết luận toàn bộ nghiệp vụ trong yêu cầu đã hoàn chỉnh: các khoảng trống và trường hợp chưa kiểm chứng nằm ở mục 8–9.

Không tính kiểm tra source, unit test hoặc dữ liệu dựng trong database QA thành E2E thao tác người dùng. Không coi build hoặc healthcheck là nghiệm thu nghiệp vụ.

| Lớp kiểm chứng | Kết quả / bằng chứng |
|---|---|
| Unit tập trung cho hồ sơ, kỷ luật, biên bản và đội hình | **35 PASS**, [log](../../output/administration-audit/unit-tests.log) |
| Hồi quy lịch cá nhân, lịch đội, chuẩn bị đội hình | **32 PASS**, ba bộ test frontend hiện có |
| Toàn bộ Match suite | **328 PASS, 2 FAIL, 34 SKIP**, [log](../../output/administration-audit/full-match-tests.log). Hai FAIL thuộc scheduler, nêu ở mục 9. |
| API/PostgreSQL, bản sao dữ liệu hiện tại | [Lượt 02](../../output/administration-audit/qa-results-02.json), [kiểm thử bổ sung](../../output/administration-audit/qa-results-02-extra.json). Mỗi ca có trạng thái riêng; không gộp ca bị chặn vào PASS. |
| Trình duyệt | **22 PASS + 4 PASS kiểm tra giao diện cuối**, [thao tác](../../output/administration-audit/ui-results.json), [modal/bộ lọc/mobile](../../output/administration-audit/visual-results.json), ảnh mục 7 |
| Bảo toàn dữ liệu hiện tại | **18/18 bảng không đổi số dòng và fingerprint**: [trước](../../output/administration-audit/official-before.json), [sau](../../output/administration-audit/official-after.json), [chênh lệch rỗng](../../output/administration-audit/official-differences.json). Không đại diện mọi bảng hệ thống. |
| Phiên bản chạy thực tế | [Runtime proof](../../output/administration-audit/runtime-proof.json): 5 compiled hashes và 2 asset HTTP khớp; health 3003/3005/8080 thành công; hai migration mới có trong ledger |

## 2. Căn cứ và giới hạn thẩm quyền

Đối chiếu [Use Case/SRS hiện tại](./Usecase_da_chinh_sua_v2.md), đặc biệt UC 3.4.25–30, 3.4.33–34, mục 3.5–3.7; [baseline vận hành](../MATCH_OPERATION_BASELINE.md), [ma trận luật](../MATCH_RULES_MATRIX.md), [báo cáo biên bản](./MATCH_OPERATION_PROMPT_08_REPORT.md), [projection/kỷ luật](./MATCH_OPERATION_PROMPT_09_REPORT.md), [hành chính/tổng kết](./MATCH_OPERATION_PROMPT_10_REPORT.md), [tiền trận](./PRE_MATCH_LINEUP_E2E_TEST_REPORT.md), [lịch đội](./TEAM_SCHEDULE_UI_REVIEW.md) và [lịch cầu thủ](./PLAYER_SCHEDULE_UI_REVIEW.md).

- Bổ sung nghiệp vụ tại mục **3.7.5** quy định người có thẩm quyền cuối của tổ trọng tài xác nhận trận thông thường; BTC xử lý ngoại lệ. Giữ quy trình này, không thêm lượt BTC duyệt thường lệ.
- Mức phạt tự động lấy từ điều lệ đã công bố/gắn cho trận. Không thay đổi ngưỡng vàng, số trận phạt đỏ, tỷ số xử thua hoặc chính sách chuyển giai đoạn để kiểm thử.
- Quy trình kháng nghị hiện chỉ hỗ trợ xem xét lại khiếu nại. SRS cũng ghi việc kháng nghị/mở khóa/sửa kết quả cần quyền và Use Case riêng. Không diễn giải thao tác chấp thuận kháng nghị thành tự động xóa án hoặc tự sửa kết quả.
- Không cấp quyền gửi báo cáo hành chính cho PLAYER hoặc đội trưởng khi tài liệu/API hiện tại không cấp quyền đó.

Đã đọc các controller, route, service, repository và schema liên quan trong Match/Discipline/Scheduling; luồng quản lý giải ở Tournament; quyền sở hữu cầu thủ/đội từ Organization; session Gateway/Auth và notification API hiện có. Đây là rà soát các miền liên quan, không tuyên bố kiểm chứng từng dòng toàn bộ monorepo.

## 3. Dữ liệu và môi trường kiểm thử

### 3.1. Dữ liệu hiện tại – chỉ thao tác xem

[Kiểm kê schema và dữ liệu đầu lượt](../../output/administration-audit/inventory.json): 13 giải, 63 trận, 6 hồ sơ hành chính, 3 quyết định hành chính, 19 biên bản, 17 bản ghi thẻ, 10 án; **0 khiếu nại, 0 kháng nghị, 0 quyết định kỷ luật bổ sung** ban đầu. Không dùng số liệu này làm hằng số trong giao diện.

| Mã | Giải / trận / tài khoản |
|---|---|
| RR | IUH mùa Đông, `a0657589-7cb1-4851-80b0-a77dc47fa560`, BTC chủ giải; vòng tròn |
| KO | UEH Đoàn kết, `dba8817f-49e9-4208-857a-c225e5e49345`, **btc07@sanco.test**; loại trực tiếp |
| MIX | Futsal Thành phố, `836edd0c-35c9-4733-a3ba-312439a6c028`, BTC chủ giải; kết hợp |
| DONE | Hành trình Sân Cỏ, `c52e31d8-9641-41af-92f1-5e8e895c40e1`; giải COMPLETED có vô địch chính thức |
| P | **player308@sanco.test**, cầu thủ `2424d1f5-6aeb-401c-bdb0-f1a0c821c4c4`; án phát sinh từ trận `81a95a3c-6b00-48a4-b970-5f7707c9425c`, trận kế tiếp `90d54179-1104-44a6-b0d6-0afc98a53b5d` |

### 3.2. Phạm vi ghi được cô lập

Phục hồi bản sao **dữ liệu hiện tại**, không dùng seed mới:

- `sfl_admin_audit_match_20261202_02`
- `sfl_admin_audit_scheduling_20261202_02`
- `sfl_admin_audit_discipline_20261202_02`

Bản sao lượt 01 được giữ làm bằng chứng lượt đầu. Archive PostgreSQL ở [thư mục sao lưu](../../backups/administration-audit-20261202-02); phục hồi vào database mới đã chạy thành công. Không restore đè database thật, không drop database/volume.

Các ca API đi qua **session Auth thật và middleware Gateway thật**, các router/service/repository đã biên dịch của dự án. Organization/Tournament được đọc qua API của chủ sở hữu. Không truy cập database service khác từ code ứng dụng.

**F1** trong bảng kiểm thử: giải KO, trận bán kết `0b2d2ead-f3b4-4847-b6ca-be95a8b79c56`; BTC **btc07@sanco.test**, đội trưởng **player469@sanco.test**. Tài khoản ngoài quyền: **btc01@sanco.test**, **player019@sanco.test**, **player315@sanco.test**. ID hồ sơ/quyết định phát sinh nằm trong JSON bằng chứng của từng ca.

Proxy tạm `19780` phục vụ đúng frontend đang chạy và chuyển API Match vào bản sao. Đây là dụng cụ QA, không thêm route sản phẩm, runtime service hoặc hệ thống Demo. Nội dung hồ sơ kiểm thử được ghi rõ “Controlled isolated QA”.

## 4. Lỗi đã sửa và kiểm thử lại

| Mã lỗi | Trước sửa | Thay đổi | Kiểm thử lại |
|---|---|---|---|
| FIX-01 | Hàng đợi Bước 7 thiếu khiếu nại, kháng nghị, đính chính, biên bản cần BTC kiểm tra; vấn đề QĐ11 có thể bị đếm hai lần | Read projection từ bản ghi thật, giữ ID nguồn và liên kết vấn đề QĐ11, không tạo kho hồ sơ thứ hai | G02, UI queue, unit dossier |
| FIX-02 | Tab lịch sử chính chỉ có quyết định hành chính | Gộp lịch sử khiếu nại/kháng nghị, kỷ luật, gỡ án, đính chính, xử thua; lọc loại, đội, trận, giai đoạn, vòng, ngày, trạng thái | G01–02, UI history |
| FIX-03 | Gửi cùng quyết định hai lần tạo hai án | Khóa hồ sơ trong transaction; trả quyết định cũ cho payload tương đương, chặn payload khác cho cùng đối tượng/sự việc | C01–02, hai request đồng thời |
| FIX-04 | Khiếu nại lặp không được chặn | Advisory lock và đối chiếu nội dung/đội/trận/loại; hồ sơ sự cố đang mở cũng chống gửi lặp | D02, B01 |
| FIX-05 | Tạo án rời quyết định, gỡ án không có căn cứ/lịch sử | Giữ path cũ nhưng từ chối tạo án rời; gỡ án bắt buộc lý do, actor, snapshot trước/sau; bảo toàn ngày gốc | C03–04, G01 |
| FIX-06 | Ngày không hợp lệ có thể lọt; án chưa hiệu lực đã báo treo giò | Kiểm tra ngày hữu hạn, một loại thời hạn; kiểm tra ngày bắt đầu, đội và giai đoạn khi áp dụng theo trận | C05, unit discipline |
| FIX-07 | Án bổ sung không có hàng đợi kiểm tra lại đội hình/thông báo | Outbox trong cùng transaction Discipline; retry bền vững, khóa lấy việc, idempotency key từng người nhận; kiểm tra lại đội hình, SSE độc lập lỗi thông báo | N01, unit delivery, unit squad revalidation |
| FIX-08 | Lịch sử quyết định có thể sửa; căn cứ có thể thay đổi sau xem xét lại | Trigger bảo vệ quyết định/gỡ án; snapshot hồ sơ tại lúc ban hành; không backfill hoặc suy diễn dữ liệu cũ | G01, D05 |
| FIX-09 | Kháng nghị bị bác không lưu quyết định ban đầu | Lưu snapshot lúc gửi, bảo toàn khi xét duyệt; giữ lịch sử khi mở lại hồ sơ | E01, D05 |
| FIX-10 | API cá nhân chỉ trả boolean; API thẻ công khai chưa kiểm tra publication | Trả chi tiết án cho đúng chủ hồ sơ; kiểm tra giải/fixture công khai và loại metadata người phát hành khỏi projection thẻ | C05, UI player; negative publication cần thêm fixture, mục 8 |
| FIX-11 | UI khiếu nại thiếu tiếp nhận và cho bấm khi chưa đủ căn cứ | Dùng UNDER_REVIEW hiện có, yêu cầu lý do mọi quyết định, xác nhận trước kết luận, tải lại số hồ sơ ngay sau thành công | D04 và lượt UI QA |
| FIX-12 | Thông báo có matchId chưa mở được trận liên quan | Liên kết tới route chi tiết trận hiện có; chỉ chấp nhận UUID, không mở URL tùy ý từ payload | Source review; chưa có ca UI notification delivery thành công trong lượt này |

Án tự động và bổ sung hiển thị riêng. Khi tính thống kê truất quyền, thẻ vàng thứ hai được tính vào vàng và đỏ/đuổi khỏi sân; cách tính án vẫn theo policy riêng của giải.

## 5. Kiểm thử API/PostgreSQL chi tiết

Điều kiện chung: F1 đã có kết quả chính thức và đội hình thật trong bản sao. Không sửa kết quả, không cho đội đi tiếp bằng frontend. “Repository” dưới đây chỉ rõ ca không đi qua bước gửi API.

| Test | Thao tác / mong đợi | Thực tế và bằng chứng | Kết quả / sửa liên quan |
|---|---|---|---|
| M01 | Chạy migration hai lần; án cũ không đổi | So sánh toàn bộ hàng sanctions trước/sau; ledger duy nhất; [JSON](../../output/administration-audit/qa-results-02-extra.json) | PASS API/PostgreSQL, FIX-08 |
| H01 | BTC ngoài giải, PLAYER và request không session đọc workspace | Lần lượt 404, 403, 401; không đọc hồ sơ | PASS API, [lượt 02](../../output/administration-audit/qa-results-02.json) |
| H02 | Đội trưởng player019 gửi khiếu nại cho đội F1 | 403 dù có role TEAM_CAPTAIN | PASS API |
| D01 | Đội trưởng F1 gửi vào thời gian hiện tại | 409 COMPLAINT_WINDOW_CLOSED; không đổi điều lệ/mốc trận | PASS ca từ chối. Ca tiếp nhận thời gian thực bị BLOCKED bởi fixture hết hạn |
| D02 | Gửi lại nội dung cùng đội/trận/loại | 409 COMPLAINT_DUPLICATE, một hồ sơ; kiểm tra repository/PostgreSQL vì D01 hết hạn | PASS repository, FIX-04 |
| D03 | PLAYER gửi yêu cầu khiếu nại | 403 tại role/service | PASS API |
| D04 | BTC ngoài giải duyệt; BTC đúng giải tiếp nhận rồi chấp thuận | Ngoài quyền 404; UNDER_REVIEW → APPROVED, hai history rows có căn cứ | PASS API/PostgreSQL, FIX-11 |
| C01 | Hai POST quyết định đồng thời, cùng F1/cầu thủ/nội dung | Cùng decisionId, một decision, một suspension | PASS API/PostgreSQL, FIX-03 |
| C02 | Retry nhưng đổi số trận | 409 DISCIPLINE_DECISION_EXISTS, không thêm án | PASS API, FIX-03 |
| C03 | POST /suspensions trực tiếp không có quyết định | 409 DISCIPLINARY_DECISION_REQUIRED | PASS API, FIX-05 |
| C04 | Gỡ thiếu lý do, sau đó gỡ hợp lệ và retry | 400 trước; sau đó một history, is_active=false, start/end gốc nguyên vẹn | PASS API/PostgreSQL, FIX-05 |
| C05 | Quyết định theo ngày trong tương lai; thử ngày sai/cầu thủ ngoài trận | 400 ngày sai; 409 ngoài trận; án hợp lệ chưa có hiệu lực không khóa cầu thủ hiện tại. Chủ cầu thủ xem chi tiết; player315 xem thay bị 403 | PASS API/PostgreSQL, FIX-06/10 |
| G01 | UPDATE decision và DELETE lịch sử gỡ án | PostgreSQL từ chối append-only | PASS PostgreSQL, FIX-08 |
| E01 | Gửi kháng nghị từ repository để kiểm tra workflow cũ; BTC chấp thuận xem xét lại | Khiếu nại mở lại UNDER_REVIEW; snapshot ban đầu vẫn APPROVED. Không coi đây là nghiệm thu thẩm quyền kháng nghị | PASS hành vi API/repository hiện có; thẩm quyền BLOCKED, FIX-09 |
| E02 | Kháng nghị khiếu nại chưa có quyết định | 409 COMPLAINT_REVIEW_TIME_MISSING | PASS API |
| B01 | Gửi sự cố đang mở hai lần rồi DISMISS và retry | Một case; cùng decisionId; alreadyApplied=true; result trước/sau bằng nhau | PASS API/PostgreSQL, FIX-04 |
| G02 | Đọc workspace sau các thay đổi | Queue/history chứa đúng source ID; thống kê bằng bản ghi DB; không bỏ lịch sử án | PASS API/PostgreSQL, FIX-01/02 |
| G03 | Đọc điều kiện tổng kết F1 và DONE | F1 có blocker; DONE giữ champion chính thức và các trận resolved. Không bấm kết thúc giải thật | PASS API đọc; ca chuyển trạng thái mới chưa chạy |
| N01 | Làm endpoint Notification không kết nối được **trong host QA** | Job giữ pending, attempts/error được lưu; không giả thành công, không gửi SMTP giả | PASS fault injection, FIX-07 |
| D05 | Cố định dependency clock **chỉ trong tiến trình QA**, dùng nguyên anchor/window điều lệ; gửi trong hạn rồi sau hạn | Trong hạn 201; sau hạn 409. Ban hành warning, mở lại và đổi kết luận qua workflow; case_snapshot quyết định giữ nguyên | PASS API/PostgreSQL có điều khiển thời gian, [bằng chứng](../../output/administration-audit/qa-results-02-extra.json), FIX-08 |

N01 kiểm chứng lưu/retry khi lỗi, **không chứng minh giao nhận thành công tới mọi actor**. Unit delivery có kiểm tra danh sách recipient, chống trùng key, không lộ minh chứng và vẫn phát SSE khi thông báo lỗi; transport trong unit được stub, không tính là gửi thông báo thật.

## 6. Unit, hồi quy và phạm vi thẻ phạt

[35 unit tập trung](../../output/administration-audit/unit-tests.log) kiểm tra: vàng chưa ngưỡng/đủ ngưỡng, replay/void, vàng thứ hai/đỏ, scope/reset/concurrent theo điều lệ, không cộng luân lưu vào bàn thường, deadline riêng cho kháng nghị, quyền final authority, snapshot biên bản, ba tình huống đội hình bị thay đổi kỷ luật, dữ liệu vào sai, án tương lai, scope đội/giai đoạn, outbox retry và queue QĐ11.

Unit không có tài khoản đăng nhập và không ghi dữ liệu giải. Các test opt-in cần DB của suite cũ vẫn **SKIP**, không được cộng vào PASS.

Hồi quy frontend 32/32: cơ chế phân bổ, áo trùng/thiếu/sai, giới hạn theo điều lệ, thủ môn, quyền/hạn chỉnh sửa, trạng thái cá nhân, dự bị không vào sân, sơ đồ/hành trình và lịch sử vòng bảng. Không thay nghiệp vụ đội hình để làm giao diện mới hoạt động.

## 7. Giao diện thực tế

Ảnh lấy từ Chrome thật chạy frontend/API dự án. Ảnh có tiền tố **live** là dữ liệu hiện tại; tiền tố **qa** là database bản sao nói ở mục 3.2.

- [Bước 7 vòng tròn](../../output/administration-audit/live-round-robin.png)
- [Hồ sơ cần xử lý trên dữ liệu hiện tại](../../output/administration-audit/live-queue.png)
- [Kỷ luật và thống kê thực tế](../../output/administration-audit/live-discipline-hybrid.png)
- [Hàng đợi QA](../../output/administration-audit/qa-queue.png)
- [Chi tiết khiếu nại QA](../../output/administration-audit/qa-complaint-detail.png)
- [Lịch sử nhiều loại hồ sơ QA](../../output/administration-audit/qa-history.png)
- [Modal hồ sơ và lịch sử quyết định QA](../../output/administration-audit/qa-history-detail.png)
- [Mobile QA](../../output/administration-audit/qa-mobile.png)
- [Chi tiết án của chính cầu thủ](../../output/administration-audit/player-sanction-detail.png)

Kết quả thao tác, tài khoản và số lượng nằm trong [ui-results.json](../../output/administration-audit/ui-results.json); modal cuối, lọc ngày kết hợp/đặt lại và mobile nằm trong [visual-results.json](../../output/administration-audit/visual-results.json). Các lượt đầu có lỗi kịch bản do bấm trước khi workflow sẵn sàng/chưa chờ danh sách tải lại; đã sửa phần chờ của harness và giữ log các lượt trước. Không sửa API nghiệp vụ để vượt qua lỗi harness.

## 8. Ma trận A–H và các phần còn tồn tại

Các dòng BLOCKED bên dưới cần công việc tiếp hoặc căn cứ bổ sung. Không có nghĩa API được phép bỏ qua guard để hoàn tất ca kiểm thử.

| Nhóm / trường hợp bắt buộc | Mức đã kiểm tra / thực tế | Trạng thái nghiệm thu E2E |
|---|---|---|
| A – Một vàng; tích lũy đủ ngưỡng | Unit projection; thẻ/án thật đọc từ API | PASS unit, chưa tái tạo trọn luồng UI thẻ mới |
| A – Hai vàng; đỏ trực tiếp | Unit; đọc án player308 và các án RR, backend policy riêng | PASS unit/đọc UI, chưa ghi thẻ mới trên trận thật |
| A – Một/nhiều trận cấm, hoàn thành | Unit, C01/C05; dữ liệu COMPLETED hiện tại | PASS có phạm vi, chưa điều hành đủ nhiều trận mới để chấp hành án |
| A – Chuyển vòng bảng sang knockout | Unit scope/reset; lịch sử MIX/DONE vẫn tồn tại | BLOCKED E2E mới: không có chuỗi án đang hiệu lực đi qua một vòng knockout mới trong lượt này |
| A – Đội hình gửi trước án | Unit squad invalidation giữ entries/revision, gỡ approval; outbox mới gọi cùng hàm | PASS unit; BLOCKED ca nhiều browser với án bổ sung mới |
| A – Trọng tài từ chối người treo giò | Service field-check/save đã kiểm tra điều kiện; kiểm thử trước ở báo cáo tiền trận | SOURCE/kiểm thử trước; chưa lặp thao tác referee mới trong lượt này |
| A/F – Đính chính thẻ làm đổi án | Unit replay/void hiện có; outbox reconcile | BLOCKED E2E sau biên bản khóa: chưa có workflow yêu cầu sửa chi tiết từng event được BTC duyệt |
| B – Referee gửi sự cố | Route giới hạn crew + RECORD_EVENT; B01 kiểm tra BTC ghi/đóng | BLOCKED UI referee mới; không dùng quyền BTC để giả PASS referee |
| B – Vắng mặt, dưới chuẩn nhưng đủ minimum, quá hạn QĐ11 | Source guard và test suite/biên bản trước; đọc hồ sơ hiện tại | Chưa lặp toàn chuỗi mới. Không tự xử thua vì thiếu thao tác kiểm tra |
| B – Bỏ cuộc, gián đoạn, không thể tiếp tục | Có incident và các action theo policy; thiếu policy phải chặn | BLOCKED hành trình mới cho POSTPONE/SUSPEND/CANCEL/REPLAY/RECOGNIZE trong lượt này |
| B – BTC yêu cầu bổ sung báo cáo | Hành chính có REQUEST_EVIDENCE; biên bản có REVISION_REQUIRED | Chưa có luồng trả lời/bổ sung **hồ sơ sự cố** có version; BLOCKED phần hai chiều |
| C – Xem chứng cứ, ban hành, hiệu lực, lịch sử, chống trùng | C01–05/G01, UI bảng án, snapshot | PASS các ca đã nêu; chưa hỗ trợ sourceCaseId sự cố làm căn cứ án bổ sung |
| C – Referee đề xuất án → BTC quyết định | API án bổ sung hiện chỉ liên kết complaint | BLOCKED: cần nối incident/preparation issue vào model căn cứ, không tạo khiếu nại giả thay báo cáo |
| D – Trong hạn/quá hạn/sai quyền/minh chứng | D01–05/H02, evidence dạng text hiện có | PASS API; trong hạn dùng clock host QA |
| D – Tiếp nhận/chấp nhận/từ chối | D04, UI QA tiếp nhận/bác | PASS các ca API/UI được lưu |
| D – Yêu cầu bổ sung và giải trình | SRS có “Yêu cầu bổ sung”, model ComplaintStatus chưa có trạng thái/response/version tương ứng | BLOCKED, không giả UNDER_REVIEW là đã có chức năng bổ sung |
| D – Chấp nhận một phần | Không có model/decision effect có cấu trúc | BLOCKED; không tự thêm trạng thái |
| D – Chấp nhận khiếu nại tự áp ảnh hưởng | API lưu kết luận; tỷ số/kỷ luật phải qua quyết định riêng có audit | Chưa có transaction điều phối hoàn tất toàn bộ hiệu ứng của hồ sơ; BLOCKED E2E |
| E – Liên kết quyết định, chưa quyết định, snapshot ban đầu | E01/E02/D05 | PASS hành vi hiện có |
| E – Quá hạn, sai quyền, căn cứ mới | Deadline riêng/ownership có trong source; chưa chạy đủ ca API kháng nghị riêng | BLOCKED ca mới, không dùng hạn khiếu nại thay hạn kháng nghị |
| E – Thẩm quyền, giữ nguyên/thay quyết định cuối | Model hiện chỉ approve/reject để mở lại complaint; chưa có quy trình phúc quyết đủ rõ | BLOCKED quy định/Use Case; gửi kháng nghị không tự hoãn án |
| F – Sai người ghi bàn/nhận thẻ/loại thẻ/thay người/áo sau khóa | API correction kết quả chỉ lưu score proposal; event correction bị guard sau khóa | BLOCKED workflow đính chính từng trường, không cho BTC sửa event tùy ý |
| F – Đính chính điểm/BXH/sơ đồ, vòng sau đã thi đấu | Guard và projection có source/unit/integration opt-in cũ | Chưa tạo ca API mới của cả chuỗi; BLOCKED E2E; không xóa/thay trận đã diễn ra |
| G – Đúng tab/count/filter/lịch sử/không mất dữ liệu | G01–02, UI; before/after, case snapshot | PASS các ca cụ thể |
| G – Thống kê theo giải | Tổng hợp DB thật cho trận, hồ sơ, thẻ, án | PASS đọc API/UI; chưa có mọi chiều lọc đội/vòng/thời gian cho từng chỉ số |
| G – Xuất báo cáo | Biên bản có luồng xem/in hiện tại; không tạo phân hệ export mới | BLOCKED xuất PDF/Excel báo cáo hành chính tổng hợp nếu muốn nghiệm thu chức năng này |
| G – Cấm kết thúc khi chưa đủ; được kết thúc khi đủ | G03 đọc blockers và giải đã COMPLETED giữ champion | PASS API đọc; BLOCKED thao tác chuyển một giải mới sang COMPLETED trong lượt này |
| G – Hồ sơ không ảnh hưởng vẫn cho kết thúc | Gate hiện còn chặn mọi incident/preparation/pause mở, thiếu phân loại tác động | BLOCKED: cần căn cứ điều lệ và model effect/blocking scope; không tự coi mọi hồ sơ là blocker bắt buộc |
| H – BTC/đội trưởng/PLAYER/viewer | H01/H02/C05; guard API thật, thông tin thẻ công khai lọc fixture | PASS các ca ghi rõ; negative unpublished fixture của cards mới chưa có ca API riêng |
| H – Referee theo phân công | Crew/capability guards hiện có, suite hiện có | Chưa phủ mọi capability/UI referee trong lượt này |
| H – Realtime, reload, retry | SSE/outbox hiện có, unit retry và UI reload đọc dữ liệu | Chưa fault-injection mọi thời điểm commit/ack, restart và đa client |
| H – Notification giao nhận thành công đủ actor | Outbox mới có owner/captain/organizer, source card reconcile cũng enqueue | N01 chỉ kiểm tra lỗi; **BLOCKED E2E delivery thành công** và toàn chuỗi email thực |
| H – Thông báo báo cáo sự cố/đính chính cũ | Một số luồng cũ chưa có outbox bền vững cho mọi loại report | BLOCKED; outbox Discipline mới không được báo là đã phủ mọi nghiệp vụ Match |

## 9. Vấn đề cần xử lý tiếp theo

1. **Bổ sung hồ sơ hai chiều:** thống nhất trạng thái, người được trả lời, deadline, lịch sử/version và attachment permissions. Không chỉ thêm nút UI.
2. **Nguồn quyết định kỷ luật:** nối báo cáo referee/incident tới quyết định bổ sung và căn cứ điều lệ; hiện quyết định gắn complaint đã chấp thuận. Chưa có workflow thay thế/giảm án theo số trận có version, chỉ có gỡ án được audit.
   Chưa nghiệm thu điều phối án thủ công với án tự động/nhiều án đồng thời. Tạo án bổ sung mới khi còn án khác bị chặn để đối chiếu, không tự áp số trận cộng dồn hoặc song song. Cần bổ sung quy trình giải quyết khi thẻ tự động phát sinh sau một án bổ sung đã ban hành.
3. **Kháng nghị:** chốt chủ thể giải quyết, số cấp, số lần, căn cứ mới, hiệu lực quyết định đang kháng nghị, cách ban hành quyết định cuối. Không phát minh một cấp BTC mới hoặc mặc định xóa án.
4. **Đính chính sau khóa:** cần đề xuất dữ liệu event trước/sau, xét duyệt và áp dụng nguyên tử tới thẻ/án/thống kê/đội hình; score correction không thay thế luồng này.
5. **Tổng kết:** phân loại ảnh hưởng thực tế của incident/quyết định/hồ sơ trước khi thay gate; bổ sung thử hoàn tất trên fixture QA đủ điều kiện. Chưa tự nới gate theo suy đoán.
6. **Hiển thị:** một số trạng thái chi tiết chuẩn bị/đang chờ/đình chỉ còn đọc trong chi tiết thay vì bộ lọc trạng thái tổng hợp; danh sách án chưa có toàn bộ dữ liệu quyết định/chuỗi nguồn thẻ hiển thị thành tên trận ở mọi actor. Lịch sử cũ thiếu snapshot không được dựng lại như dữ liệu gốc.
7. **Thông báo:** kiểm thử successful delivery và các route mở đúng hồ sơ riêng tư theo actor; hiện link chung mở chi tiết trận và vẫn chịu permission/visibility.
8. **Hai FAIL của suite mở rộng:** `automatic planner supports a prioritized objective to preserve a valid existing schedule`; `the automatic runtime budget can exceed the old fifteen-second clamp`. Đã có cùng lỗi trong [báo cáo tiền trận](./PRE_MATCH_LINEUP_E2E_TEST_REPORT.md). Không sửa scheduler để làm lượt kiểm thử này xanh.

Các khoảng trống này được xác định rõ; **chưa đủ căn cứ tuyên bố hoàn thiện toàn bộ Bước 7 hoặc production-ready**.

## 10. File chỉnh sửa trong lượt này

Danh sách là phần thay đổi cho yêu cầu này; working tree còn nhiều thay đổi có trước được giữ lại, không reset/stash/commit gộp.

| Nhóm | File |
| Tài liệu liên quan | [baseline](../MATCH_OPERATION_BASELINE.md), [API routing](../API_ROUTING.md), [lịch cầu thủ](./PLAYER_SCHEDULE_UI_REVIEW.md), báo cáo này |
|---|---|
| Read model hồ sơ | [tournamentDossierWorkspace.ts](../../services/match-service/src/services/tournamentDossierWorkspace.ts), [tournamentOperationsService.ts](../../services/match-service/src/services/tournamentOperationsService.ts) |
| Quyết định, kiểm tra án, snapshot/idempotency | [disciplineService.ts](../../services/match-service/src/discipline/services/disciplineService.ts), [disciplineRepository.ts](../../services/match-service/src/discipline/repositories/disciplineRepository.ts), [disciplineController.ts](../../services/match-service/src/discipline/controllers/disciplineController.ts), [disciplineProjection.ts](../../services/match-service/src/discipline/services/disciplineProjection.ts) |
| Delivery/revalidation | [disciplineWorkflowDelivery.ts](../../services/match-service/src/discipline/services/disciplineWorkflowDelivery.ts), [matchAdministrationDelivery.ts](../../services/match-service/src/services/matchAdministrationDelivery.ts), [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts) |
| Hồ sơ sự cố chống gửi lặp | [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts) |
| Migration mới | [disciplineWorkflowMigration.ts](../../services/match-service/src/db/disciplineWorkflowMigration.ts), [migrate.ts](../../services/match-service/src/db/migrate.ts). Discipline **2001/2002**, additive, transactional, chạy lại an toàn. Không sửa nội dung migration cũ. |
| Nguồn recipient đúng service | [matchOperationRulesController.ts](../../services/tournament-service/src/controllers/matchOperationRulesController.ts) |
| Bước 7 và hợp đồng API | [Step7MatchAdministrationWorkspace.tsx](../../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx), [TournamentDisciplineSection.tsx](../../apps/web-client/src/components/TournamentDisciplineSection.tsx), [MatchOperationsPanel.tsx](../../apps/web-client/src/components/MatchOperationsPanel.tsx), [competition.ts](../../apps/web-client/src/api/competition.ts), [App.css](../../apps/web-client/src/App.css) |
| Cá nhân và thông báo | [PlayerParticipationWorkspace.tsx](../../apps/web-client/src/components/PlayerParticipationWorkspace.tsx), [NotificationsPanel.tsx](../../apps/web-client/src/components/NotificationsPanel.tsx) |
| Test mới | [disciplineWorkflow.test.cjs](../../services/match-service/tests/disciplineWorkflow.test.cjs), [disciplineWorkflowDelivery.test.cjs](../../services/match-service/tests/disciplineWorkflowDelivery.test.cjs), [tournamentDossierWorkspace.test.cjs](../../services/match-service/tests/tournamentDossierWorkspace.test.cjs) |
| QA chạy lại | [API/PostgreSQL](../../output/administration-qa.cjs), [UI](../../output/administration-ui.cjs), [preservation](../../output/administration-preservation.cjs); helper trình duyệt hiện có thêm baseUrl tùy chọn để dùng bản sao |

## 11. Triển khai và dữ liệu

Build Match/Tournament/Web thành công; frontend còn cảnh báo bundle lớn của Vite. Áp dụng riêng hai migration Discipline mới, chạy lại các image liên quan trên Compose hiện tại. Giữ cấu hình Demo Time đang dùng; không tạo chế độ Demo mới.

Không chạy reset, seed, không sửa điều lệ đã công bố, không ghi thẻ/kết quả/đội đi tiếp lên database hiện tại để tạo ảnh. Những thao tác tiếp nhận/bác hồ sơ của lượt UI được thực hiện ở bản sao QA. Bộ fingerprint 18 bảng và ảnh/JSON là bằng chứng có giới hạn đã nêu, không thay thế kiểm thử đầy đủ các dòng BLOCKED.



## 12. Cập nhật tiếp ngày 03/12/2026 — thẩm quyền BTC hiện có

Người dùng đã chốt: **“BTC quản lý giải xử lý theo quyền hiện có”**. Kháng nghị và quyết định cuối tiếp tục dùng kiểm tra manager-access của chính giải, không thêm cấp xét xử hay vai trò khác. Việc tiếp nhận kháng nghị không tự hoãn/gỡ án.

Các kết luận ở mục 1–11 là ảnh chụp lượt rà soát trước. Những dòng BLOCKED về bổ sung hai chiều, nguồn báo cáo kỷ luật, quyết định cuối kháng nghị, đính chính sự kiện trước khi giải COMPLETED và giao nhận in-app đã được xử lý tiếp như dưới đây. Không diễn giải cập nhật này thành toàn bộ ma trận đều PASS.

### 12.1. Thay đổi đã thực hiện

- Khiếu nại có NEEDS_SUPPLEMENT, version và lịch sử yêu cầu/giải trình. Đội trưởng gửi bổ sung theo quyền đội; dữ liệu gốc giữ nguyên. Phiên bản cũ bị từ chối; gửi lại cùng nội dung/yêu cầu không thêm bản ghi.
- Trọng tài có RECORD_EVENT báo cáo từ trận được phân công, gồm đội/cầu thủ, thời điểm và đề xuất xem xét. Backend kiểm tra đối tượng thuộc trận. BTC yêu cầu bổ sung; trọng tài trả lời từng yêu cầu trong hồ sơ gốc. Thư ký chỉ có READ không được gửi thay.
- Quyết định kỷ luật nhận báo cáo sự cố làm căn cứ, không tạo khiếu nại giả. Snapshot giữ hồ sơ, bổ sung và điều lệ. Bản ghi Discipline được áp dụng bền vững về Match, có receipt và kiểm tra phiên bản; quyết định trùng không tạo thêm án.
- Kháng nghị lưu quyết định ban đầu bất biến và kết luận cuối. BTC chọn rõ giữ nguyên, gỡ hoặc thay án liên quan. Gỡ/thay án và lịch sử cùng transaction Discipline; gỡ án không tự xác nhận lại đội hình. Quyết định thay thế giữ phạm vi của án gốc; số trận/khoảng ngày trước–sau được lưu để hiển thị.
- Form BTC hỗ trợ biện pháp không tạo án, theo số trận hoặc theo khoảng thời gian, dùng API hiện có. Phạm vi giai đoạn/toàn giải được đóng băng từ điều lệ của trận; không do client tự nới. Trận ngoài phạm vi không được tính là đã chấp hành án giai đoạn.
- Yêu cầu đính chính hiện có nhận đề xuất sự kiện, cặp thay người, số áo/vị trí và thời tiết/khán giả/ghi chú biên bản. Đề xuất chưa đổi dữ liệu chính thức. Chỉ khi BTC duyệt mới áp dụng trong Match transaction: kiểm tra source/version, chuỗi thi đấu, số áo/thủ môn, tỷ số và ảnh hưởng BXH/nhánh đấu. Thao tác sửa event thông thường vẫn bị khóa.
- Đính chính tạo phiên bản biên bản mới từ dữ liệu canonical, giữ nguyên mọi submission trước đó và thêm review liên quan. Không để trang biên bản tiếp tục đọc sự kiện/số áo cũ sau khi đã duyệt. Ghi chú kết quả được giữ nguyên nếu chỉ sửa metadata biên bản.
- Trận cũ chưa có field-check chỉ được đối chiếu đội hình cũ đã xác nhận của hai đội và biên bản APPROVED trong luồng xét duyệt lịch sử. Không ghi thêm lịch sử có mặt, không vượt qua ABSENT/INELIGIBLE/MISMATCH, không dùng fallback này cho ghi event thông thường.
- Incident/correction có outbox giao nhận in-app bền vững, key riêng theo sự kiện/người nhận. Hàng đợi chưa giao không được trình bày như đã đồng bộ. Không chuyển chứng cứ nội bộ vào nội dung notification chung.
- Xuất CSV UTF-8 theo đúng bộ lọc đang xem, có bảo vệ công thức bảng tính; có thao tác in/lưu PDF của trình duyệt. Không tạo phân hệ báo cáo hoặc route mới. CSV là CSV mở bằng Excel, không phải workbook XLSX.

### 12.2. Migration và triển khai

Chỉ thêm **Discipline 2003/2004/2005** và **Match 2006/2007/2008**. Mỗi migration có transaction và ledger chạy lại an toàn. Không sửa SQL của migration 2001/2002 đã áp dụng. Các bảng nghiệp vụ, database và volume cũ được giữ lại.

Đã build/cập nhật Match và Web, giữ các service còn lại theo kiến trúc năm miền. [Runtime proof](../../output/administration-followup/runtime-proof.json) đối chiếu 10 compiled hashes, 2 asset HTTP/Docker/local build, ledger sáu migration và health. Health/build không thay thế kiểm thử nghiệp vụ. Vite còn cảnh báo bundle lớn.

Fingerprint **18 bảng** trước/sau có **0 chênh lệch**: [trước](../../output/administration-followup/official-before.json), [sau](../../output/administration-followup/official-after.json), [so sánh](../../output/administration-followup/official-differences.json). Đây là kiểm tra có giới hạn trên các bảng đã liệt kê, không phải tuyên bố mọi metadata/session trong toàn hệ thống không đổi. Không reset, seed, sửa điều lệ công bố, tạo thẻ/kết quả/án thử trên database chính thức.

## 13. Dữ liệu, tài khoản và mức kiểm chứng của lượt tiếp

Các database QA là bản sao dữ liệu hiện tại, có tiền tố sfl_admin_followup, các lượt 03/04/05. Lượt 05 dùng Match, Scheduling, Discipline và Notification tách biệt. Auth và quyền Gateway thật; Organization/Tournament được đọc qua service hiện có. Notification dùng controller/service/repository thật và database Notification bản sao; không dùng mock thành công. Không gọi luồng SMTP/email trong các ca này; SMTP thực và secrets không thay đổi.

| Ngữ cảnh | Dữ liệu / tài khoản |
|---|---|
| KO | UEH Cúp Đoàn kết; giải dba8817f-49e9-4208-857a-c225e5e49345; trận 0b2d2ead-f3b4-4847-b6ca-be95a8b79c56 |
| Actor KO | BTC btc07@sanco.test; đội trưởng player469@sanco.test; trọng tài chính referee03@sanco.test |
| Quyền âm | btc01@sanco.test ngoài giải KO; referee01 không được phân công; referee06 thuộc tổ nhưng không có RECORD_EVENT; player315 |
| Đính chính RR | Trận 048260a7-a6ef-4342-9618-401d462241f1, giải a0657589-7cb1-4851-80b0-a77dc47fa560; BTC chủ giải đăng nhập thật |
| Giới hạn actor RR | Tài khoản trọng tài cuối của trận RR không có mật khẩu demo được biết: tạo đề xuất qua service/PostgreSQL bằng identity đang được phân công, không đổi mật khẩu/role, không giả header. Duyệt vẫn qua API BTC thật. COR-05 và UI-COR thực hiện toàn bộ gửi/duyệt bằng session trọng tài–BTC thật trên KO. |

Các ca trong hạn dùng **clock phụ thuộc QA** nằm trong cửa sổ đã công bố; không sửa deadline/điều lệ và không tính là E2E theo wall-clock hiện tại. Ngày giờ gốc và mọi case đã gửi vẫn giữ nguyên. Những mô tả/metadata có tiền tố QA là dữ liệu kiểm thử tạo qua luồng backend ở bản sao, không phải dữ liệu giả đặt trên UI chính thức.

### 13.1. Kết quả theo lớp

| Lớp | Kết quả |
|---|---|
| Main API/PostgreSQL lượt 05 | **27/27 PASS**; [JSON](../../output/administration-followup/qa-results-05-main.json) |
| Bổ sung phạm vi/ngày hiệu lực/gỡ án | **6/6 PASS** gồm M01 chạy lại; [JSON](../../output/administration-followup/qa-results-05-scope.json). SCOPE-03 PASS việc chặn an toàn, không phải PASS điều phối nhiều án. |
| Kiểm tra lại kháng nghị/terms cuối | **15/15 PASS**; [JSON](../../output/administration-followup/qa-results-05-appeal-terms.json), không cộng trùng các mã đã có |
| Browser | **13/13 mã kiểm tra riêng biệt PASS**; [hồ sơ/export/mobile](../../output/administration-followup/followup-ui-results.json), [đính chính/SSE/reload](../../output/administration-followup/correction-ui-results.json). File có các lần resume lặp mã; số này đếm distinct ID. |
| Frontend regression | **34 PASS**; [log](../../output/administration-followup/frontend-tests.log) |
| Toàn Match suite | **335 PASS, 2 FAIL, 34 SKIP / 371**; [log](../../output/administration-followup/full-match-tests.log). Hai FAIL scheduler cũ giữ nguyên, không gộp SKIP vào PASS. |
| Typecheck/build | Match/Web typecheck và build thành công; Compose config --quiet thành công |

### 13.2. Quy trình kiểm thử có thể chạy lại

SUP-01–04: đội trưởng tạo hồ sơ trong cửa sổ QA → BTC yêu cầu bổ sung → kiểm tra sai quyền/stale version → trả lời hai lần theo hai yêu cầu → BTC quyết định; đối chiếu dữ liệu gốc, version, history và số dòng.

INC-01–06: BTC ghi báo cáo hợp lệ → thử nguồn sai/version cũ → gửi đồng thời cùng quyết định → thử quyết định mâu thuẫn → chạy delivery thật → kiểm tra source được ghi nhận một lần, kết quả không đổi và cầu thủ nhận thông tin án của chính mình.

APP-01–03/SCOPE-05: liên kết quyết định đã có → BTC chấp thuận xem lại nhưng án còn hiệu lực → thử effect sai phải rollback → thay/gỡ án rõ ràng → kiểm tra quyết định ban đầu/cuối và trigger bất biến. Bác kháng nghị giữ nguyên quyết định ban đầu.

REF-01–04: session trọng tài chính gửi báo cáo có đội/cầu thủ/thời điểm → chặn actor ngoài phân công/READ-only → BTC yêu cầu bổ sung → gửi reply đồng thời/stale → thêm yêu cầu thứ hai → kiểm tra lịch sử và delivery tới các bên. UI-REF/BTC thực hiện reply thứ hai bằng nút thật.

COR-01–07: đề xuất người ghi bàn, thẻ, cặp thay người, áo và report metadata → trước duyệt canonical không đổi → chặn sửa event thông thường/sai BTC → duyệt nguyên tử → kiểm tra source void/supersedes, cặp thay người, outbox thẻ và report snapshot append-only → cố tình trùng áo hoặc lệch tỷ số phải rollback toàn bộ rồi BTC từ chối hồ sơ. UI-COR gửi/duyệt metadata+áo và đọc lại report; UI-SSE quan sát stream giữa hai actor, payload public không có Match ID.

SCOPE-01–05: tạo án ngày trong tương lai và án số trận từ complaint, so scope snapshot với bản điều lệ → chạy đủ chuỗi canonical discipline trước khi kết luận tư cách → kiểm tra không bị đánh dấu treo giò trước ngày hiệu lực → chặn án chồng chưa có điều phối → kháng nghị và quyết định gỡ án có lịch sử.

## 14. Ma trận test chi tiết lượt 05

Điều kiện/giải/trận/tài khoản chung theo mục 13; fixture ID, input, kết quả thực tế và before/after nằm trong từng JSON được liên kết. Tên test mô tả kết quả mong đợi; PASS chỉ áp dụng hành vi đã ghi, không áp dụng toàn bộ nhóm A–H.

| Mã | Kiểm tra thực hiện | Kết quả | Bằng chứng |
|---|---|---|---|
| M01 | Additive migration is repeatable and preserves all current sanctions | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| SUP-01 | Create real in-window complaint with original evidence retained | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| SUP-02 | BTC requests supplement; wrong organizer and player cannot respond | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| SUP-03 | Captain response is versioned, idempotent, preserves original complaint/evidence | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| SUP-04 | New request invalidates old response; final decision keeps every request/response | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| NOTIFY-01 | Actual Notification service persists scoped in-app delivery once per recipient/key | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-01 | Record an incident as the discipline source without manufacturing a complaint | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-02 | Source scope and version are checked before a disciplinary decision | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-03 | Concurrent issue creates one sanction and one decision bound to the incident | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-04 | Conflicting administrative resolution cannot overwrite an issued disciplinary decision | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-05 | Durable application closes source, retains sporting results and is safe after commit/retry | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| INC-06 | Affected player receives the decision and sees their own effective sanction | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| APP-01 | BTC accepts reconsideration without automatically lifting the sanction | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| APP-02 | Invalid effects roll back; valid final replacement preserves both decisions and original sanction | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| APP-03 | Rejected appeal keeps the original decision and has an immutable final outcome | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| REF-01 | Assigned referee records an incident; outsiders and players cannot read or report | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| REF-02 | BTC requests evidence; only the assigned competent referee can respond | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| REF-03 | A second evidence request retains the first response and appears in the BTC history | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| REF-04 | Real Notification service delivers report, evidence request and supplement without duplicate | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-01 | Professional correction is proposed by current final referee; source stays unchanged before approval | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-02 | Only owning BTC can approve; ordinary event endpoint cannot bypass official lock | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-03 | Approval atomically replaces scorer/card/substitution pair and match jersey while preserving report/source history | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-04 | Card correction is delivered through the existing durable discipline projection | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-05 | Real final-referee session proposes a match-jersey correction; owning BTC approves through the same existing API | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-06 | Invalid jersey proposal rolls back the approval and retains a reviewable rejected request | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| COR-07 | Score/event mismatch rolls back new events, histories, outbox and report changes atomically | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |
| DELIVERY-01 | All new incident/correction messages reach the real isolated Notification service once per recipient | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-main.json) |

| Mã | Kiểm tra thực hiện | Kết quả | Bằng chứng |
|---|---|---|---|
| SCOPE-01 | Date-based manual sanction freezes the published scope and effective interval | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-scope.json) |
| SCOPE-02 | Player sees the future decision without being incorrectly marked suspended now | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-scope.json) |
| SCOPE-03 | A second active manual sanction is retained for review instead of silently compounded | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-scope.json) |
| SCOPE-04 | Complaint-based match-count measure also freezes the source scope | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-scope.json) |
| SCOPE-05 | Final appeal can explicitly lift a related sanction and preserve the original decision | PASS | [JSON chi tiết](../../output/administration-followup/qa-results-05-scope.json) |

| Mã | Kiểm tra thực hiện | Kết quả | Bằng chứng |
|---|---|---|---|
| UI-REF-01 | Assigned referee sees BTC request and retained original evidence | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-REF-02 | Actual submit appends second response; request becomes pending BTC review | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-BTC-01 | Owning BTC sees both referee supplements inside the existing incident modal | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-APP-01 | BTC sees initial and final appeal decisions with existing tournament authority | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-EXPORT-01 | CSV download uses only the visible filtered correction records | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-PRINT-01 | Print action isolates the real filtered table and cleans up afterwards | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-RESP-01 | Followup screens fit mobile width | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |
| UI-NET-01 | No API 5xx during observed BTC flow | PASS | [JSON chi tiết](../../output/administration-followup/followup-ui-results.json) |

| Mã | Kiểm tra thực hiện | Kết quả | Bằng chứng |
|---|---|---|---|
| UI-COR-01 | Assigned final referee submits report metadata and match shirt through the existing correction form | PASS | [JSON chi tiết](../../output/administration-followup/correction-ui-results.json) |
| UI-SSE-01 | BTC approval reaches another actor through the real public invalidation feed | PASS | [JSON chi tiết](../../output/administration-followup/correction-ui-results.json) |
| UI-COR-02 | BTC approval publishes a new report snapshot and the corrected match-only shirt | PASS | [JSON chi tiết](../../output/administration-followup/correction-ui-results.json) |
| UI-COR-03 | Reloading the official referee report shows the corrected metadata and retained versions | PASS | [JSON chi tiết](../../output/administration-followup/correction-ui-results.json) |
| UI-COR-NET | No API 5xx in observed correction flow | PASS | [JSON chi tiết](../../output/administration-followup/correction-ui-results.json) |

### 14.1. Các lỗi kịch bản được giữ lại

- Lượt đầu SUP-03: proxy QA không nhận query string complaints, đã sửa route matching của harness, không sửa API nghiệp vụ để vượt kiểm tra.
- Lượt referee đầu: chọn thư ký READ-only làm người gửi; backend chặn đúng. Đổi sang trọng tài chính hợp lệ. Mẫu regex lỗi bất biến được sửa để nhận thông báo append-only hiện có.
- Scope đầu: kiểm tra tư cách trước khi xử lý RECONCILE_RESULT còn chờ nên nhận null (chưa xác định), không phải false. Đã chạy worker canonical thật rồi kiểm tra lại; không sửa backend thành đủ điều kiện khi còn pending. [Lượt đầu](../../output/administration-followup/qa-results-05-scope-first.json).
- UI export đầu đếm nhầm tổng correction của hai giải; đã đối chiếu đúng số hồ sơ API của giải đang xem. [Lượt đầu](../../output/administration-followup/followup-ui-results-05-first.json).
- UI prompt đầu tìm input thay vì textarea của DialogProvider; sửa selector và chạy lại, không bỏ qua hộp thoại. [Lượt đầu](../../output/administration-followup/correction-ui-results-first.json).

## 15. Ảnh giao diện thực tế

Các ảnh QA lấy từ Chrome chạy bản build/API thật trên database bản sao. Không dùng mockup hoặc chèn dữ liệu vào component để chụp ảnh.

- [Trọng tài nhận yêu cầu bổ sung](../../output/administration-followup/qa-referee-evidence-request.png)
- [Lịch sử giải trình của trọng tài](../../output/administration-followup/qa-referee-supplement-history.png)
- [BTC xem bổ sung trong hồ sơ gốc](../../output/administration-followup/qa-btc-incident-supplements.png)
- [Quyết định ban đầu/cuối và số trận sau điều chỉnh](../../output/administration-followup/qa-appeal-final-decision.png)
- [Trọng tài chuẩn bị đề xuất đính chính](../../output/administration-followup/qa-referee-correction-proposal.png)
- [BTC đối chiếu dữ liệu đính chính](../../output/administration-followup/qa-btc-correction-before-after.png)
- [Biên bản sau đính chính được tải lại](../../output/administration-followup/qa-referee-corrected-report.png)
- [Mobile](../../output/administration-followup/qa-followup-mobile.png)

Kiểm tra chỉ đọc trên bản đang chạy: [JSON live smoke](../../output/administration-followup/live-smoke.json), [form báo cáo trọng tài](../../output/administration-followup/live-referee-incident-form.png), [hồ sơ BTC từ dữ liệu hiện tại](../../output/administration-followup/live-btc-current-queue.png). Các ảnh live không gửi thêm hồ sơ hoặc án phạt.

Kiểm tra nút in đã xác nhận tạo bản sao bảng đang lọc và dọn DOM sau thao tác; **chưa tự động thao tác hộp thoại hệ điều hành để lưu file PDF**. CSV dùng dữ liệu bộ lọc thật, kiểm tra riêng chống formula injection và Unicode. Không tuyên bố đã có exporter XLSX/PDF server mới.

## 16. Các vấn đề còn tồn tại — chưa nghiệm thu toàn bộ Bước 7

1. **Kết thúc giải và hồ sơ không ảnh hưởng:** gate hiện vẫn có thể chặn mọi incident/preparation/pause mở. Chưa có phân loại ảnh hưởng được audit để loại đúng hồ sơ không liên quan khỏi điều kiện hoàn tất. Không đánh dấu yêu cầu này PASS chỉ vì summary đọc được hoặc giải mẫu đã COMPLETED.
2. **Sau khi giải COMPLETED:** completion fence vẫn chặn ghi thể thao thông thường, kể cả luồng sửa cần đụng dữ liệu đã đóng. Chưa có quy trình ngoại lệ hậu tổng kết đầy đủ để đồng bộ lại thứ hạng/vô địch giữa Match và Tournament. Không mở khóa tự do để vượt guard.
3. **Nhiều án:** án tự động có policy SEQUENTIAL/CONCURRENT; phối hợp mọi tổ hợp án bổ sung/án tự động, kể cả án ngày, chưa được điều phối đầy đủ. Tạo thêm án khi đã có án khác đang active bị chặn có lý do (SCOPE-03). Không báo là đã xử lý cộng dồn/song song.
4. **Nhánh đấu đã đi tiếp/đã thi đấu:** guard hiện có bảo vệ dữ liệu; chưa chạy trọn ca mới E2E từ thay kết quả nhóm tới vòng sau đã đá, lịch/phân công và tổng kết. Đề xuất xung đột không được tự xóa/tráo đội hoặc ghi đè kết quả. Kết luận complaint có effect án rõ ràng; thay đổi kết quả vẫn phải qua hồ sơ đính chính/quyết định phù hợp, không coi APPROVED là mọi ảnh hưởng xuyên miền đã tự hoàn tất.
5. **Độ phủ:** chưa có mọi biến thể thẻ/phạm vi/chuyển giai đoạn chạy lại bằng UI thật trong lượt này; một phần chỉ có unit/source và bằng chứng lượt trước. Chưa fault-injection mọi thời điểm commit/ack/restart, chưa gửi SMTP thật, chưa kiểm tra toàn bộ bộ lọc cho từng chỉ số thống kê. UI ngày hiệu lực mới được nối và API kiểm tra; không tính là một lượt ban hành ngày hoàn chỉnh bằng UI nếu chưa thao tác.
6. **Hai FAIL cũ:** automatic planner supports a prioritized objective to preserve a valid existing schedule; the automatic runtime budget can exceed the old fifteen-second clamp. Không sửa scheduler ngoài phạm vi lượt tiếp này. Bundle Vite lớn vẫn là giới hạn kỹ thuật.

Các mục này đáp ứng phần “xác định rõ vấn đề còn tồn tại” trong điều kiện hoàn thành của yêu cầu; không phải xác nhận production-ready hoặc toàn bộ ma trận PASS. Chưa reset hay chạy seed chính thức.

## 17. File của lượt hoàn thiện tiếp

Working tree có thay đổi từ các lượt trước; danh sách dưới tập trung phần được sửa/nối trong lượt này, không phải commit gộp toàn bộ repo.

| Nhóm | File |
|---|---|
| Hợp đồng API và actor | [competition.ts](../../apps/web-client/src/api/competition.ts), [match.ts](../../services/match-service/src/models/match.ts), [discipline.ts](../../services/match-service/src/discipline/models/discipline.ts), [matchController.ts](../../services/match-service/src/controllers/matchController.ts), [matchRoutes.ts](../../services/match-service/src/routes/matchRoutes.ts), [disciplineController.ts](../../services/match-service/src/discipline/controllers/disciplineController.ts), [disciplineRoutes.ts](../../services/match-service/src/discipline/routes/disciplineRoutes.ts) |
| Hồ sơ và quyết định BTC | [Step7MatchAdministrationWorkspace.tsx](../../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx), [MatchOperationsPanel.tsx](../../apps/web-client/src/components/MatchOperationsPanel.tsx), [TournamentDisciplineSection.tsx](../../apps/web-client/src/components/TournamentDisciplineSection.tsx), [ComplaintHistory.tsx](../../apps/web-client/src/components/ComplaintHistory.tsx), [ComplaintDecisionEffectForm.tsx](../../apps/web-client/src/components/ComplaintDecisionEffectForm.tsx), [AppealDecisionSummary.tsx](../../apps/web-client/src/components/AppealDecisionSummary.tsx), [ProfessionalCorrectionSummary.tsx](../../apps/web-client/src/components/ProfessionalCorrectionSummary.tsx) |
| Đội trưởng và trọng tài | [TeamComplaintPanel.tsx](../../apps/web-client/src/components/TeamComplaintPanel.tsx), [RefereeIncidentCases.tsx](../../apps/web-client/src/components/referee/RefereeIncidentCases.tsx), [RefereeProfessionalCorrectionFields.tsx](../../apps/web-client/src/components/referee/RefereeProfessionalCorrectionFields.tsx), [RefereeOperationPage.tsx](../../apps/web-client/src/components/referee/RefereeOperationPage.tsx), [RefereeMatchDetailPage.tsx](../../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| Xuất/in và style | [administrationReportExport.ts](../../apps/web-client/src/utils/administrationReportExport.ts), [App.css](../../apps/web-client/src/App.css) |
| Bổ sung và thông báo sự cố | [matchCaseWorkflow.ts](../../services/match-service/src/services/matchCaseWorkflow.ts), [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts), [matchAdministrationDelivery.ts](../../services/match-service/src/services/matchAdministrationDelivery.ts), [tournamentDossierWorkspace.ts](../../services/match-service/src/services/tournamentDossierWorkspace.ts), [tournamentOperationsService.ts](../../services/match-service/src/services/tournamentOperationsService.ts) |
| Kỷ luật/kháng nghị | [disciplineService.ts](../../services/match-service/src/discipline/services/disciplineService.ts), [disciplineRepository.ts](../../services/match-service/src/discipline/repositories/disciplineRepository.ts), [administrativeDisciplineService.ts](../../services/match-service/src/discipline/services/administrativeDisciplineService.ts), [incidentDecisionApplication.ts](../../services/match-service/src/discipline/services/incidentDecisionApplication.ts), [complaintDecisionEffect.ts](../../services/match-service/src/discipline/services/complaintDecisionEffect.ts), [manualDisciplineScope.ts](../../services/match-service/src/discipline/services/manualDisciplineScope.ts), [disciplineProjection.ts](../../services/match-service/src/discipline/services/disciplineProjection.ts), [disciplineWorkflowDelivery.ts](../../services/match-service/src/discipline/services/disciplineWorkflowDelivery.ts) |
| Đính chính/biên bản | [matchService.ts](../../services/match-service/src/services/matchService.ts), [matchRepository.ts](../../services/match-service/src/repositories/matchRepository.ts), [matchEventMutationRepository.ts](../../services/match-service/src/repositories/matchEventMutationRepository.ts), [matchProfessionalCorrection.ts](../../services/match-service/src/repositories/matchProfessionalCorrection.ts), [matchCorrectedReportSnapshot.ts](../../services/match-service/src/repositories/matchCorrectedReportSnapshot.ts), [matchFieldAvailability.ts](../../services/match-service/src/services/matchFieldAvailability.ts) |
| Migration bổ sung | [complaintSupplementMigration.ts](../../services/match-service/src/db/complaintSupplementMigration.ts), [disciplineIncidentSourceMigration.ts](../../services/match-service/src/db/disciplineIncidentSourceMigration.ts), [complaintAppealFinalizationMigration.ts](../../services/match-service/src/db/complaintAppealFinalizationMigration.ts), [matchCaseSupplementMigration.ts](../../services/match-service/src/db/matchCaseSupplementMigration.ts), [matchCorrectionProposalMigration.ts](../../services/match-service/src/db/matchCorrectionProposalMigration.ts), [matchCorrectionDeliveryMigration.ts](../../services/match-service/src/db/matchCorrectionDeliveryMigration.ts), [migrate.ts](../../services/match-service/src/db/migrate.ts) |
| Kiểm thử mới | [historicalCorrectionAvailability.test.cjs](../../services/match-service/tests/historicalCorrectionAvailability.test.cjs), [manualDisciplineScope.test.cjs](../../services/match-service/tests/manualDisciplineScope.test.cjs), [administrationReportExport.test.mjs](../../apps/web-client/scripts/administrationReportExport.test.mjs) |

Các harness và bằng chứng nằm ở [output](../../output/administration-followup); backup QA: [lượt 03](../../backups/administration-followup-20261202-03), [lượt 04](../../backups/administration-followup-20261202-04), [lượt 05](../../backups/administration-followup-20261202-05). Không đăng ký chúng như bộ seed chính thức.

## 18. Hoàn thiện giao diện và luồng theo actor — 03/12/2026

### 18.1. Thay đổi đã triển khai

- **Đội trưởng:** giải được chọn từ đăng ký thật của đội; vẫn giữ đăng ký cũ để tra cứu. Form khiếu nại/bổ sung/kháng nghị có giới hạn đúng API, lỗi tại input, hủy nhập và bộ lọc trạng thái/tìm hồ sơ. Thêm khu vực thu gọn thẻ, án và quyết định của đội trong trang hồ sơ hiện có; backend bắt buộc đội thuộc quyền quản lý và bỏ minh chứng/tài khoản nội bộ. Quyết định cá nhân được đối chiếu theo đội trong trận nguồn thay vì tự gán theo đội gửi khiếu nại. Không xác minh được hồ sơ cũ thì không tự gán đối tượng.
- **Trọng tài:** báo cáo sự cố có bố cục hai cột trên desktop, một cột trên mobile, tự lấy giải/trận/người gửi, lọc cầu thủ theo đội, lỗi dưới input và hủy nhập. Danh sách hồ sơ có lọc trạng thái; yêu cầu bổ sung giữ nguyên hồ sơ gốc. Có lịch sử yêu cầu đính chính ngay ở chi tiết/tác nghiệp trận, chỉ đọc hồ sơ chính trọng tài gửi. Tái sử dụng phần so sánh đính chính hiện có; không gọi API quản trị BTC từ giao diện trọng tài.
- **Cầu thủ:** xem lịch sử thẻ, án đã gỡ/đã chấp hành/còn hiệu lực và quyết định đã ban hành cho chính mình ngay trong lịch cá nhân, kể cả khi hiện không bị treo giò. Endpoint tiếp tục xác minh chủ hồ sơ cầu thủ; không có nút quản lý đội hình hoặc xử lý thay trọng tài/BTC.
- **BTC:** lý do và lỗi API xuất hiện ngay trong modal xử lý; lỗi ngắn tại ô nhập; form ban hành có hủy nhập và bỏ sự cố đã xử lý khỏi danh sách làm căn cứ mới. Sửa thông báo sai “đã đóng hồ sơ” khi chỉ tiếp nhận/yêu cầu bổ sung. Quyền quyết định vẫn là BTC quản lý giải hiện có.
- **Viewer/Khách:** dùng dữ liệu công khai hiện có. Sửa API thẻ thiếu header xác thực khi hỏi Tournament service, nguyên nhân gây 503 dù giải hợp lệ. Không mở dữ liệu hồ sơ nội bộ hoặc cho phép khách sửa dữ liệu.
- **Đồng bộ:** tận dụng SSE và polling dự phòng đang có. Sửa dependency bộ chọn giải để một lần tải lại danh sách giải không xóa nội dung khiếu nại đang nhập. Backend kiểm tra giới hạn và kiểu dữ liệu kháng nghị trước khi đọc/ghi hồ sơ. Không đổi thuật toán lịch, quyền đi tiếp, điều lệ, cơ chế án, chuẩn bị đội hình hoặc kiểm tra trước trận.

Không thêm runtime service, route frontend, menu hoặc luồng quản trị song song. Không có migration mới trong lượt này; không sửa SQL migration đã áp dụng. Minh chứng tiếp tục là nội dung/liên kết theo cơ chế hiện có; không tuyên bố đã thêm upload tệp.

### 18.2. Kiểm thử thực tế và phân biệt môi trường

- **28 nhóm kiểm tra UI/quyền qua trình duyệt thật** được tổng hợp từ các đoạn thực thi nối tiếp trên cùng hồ sơ, cộng **5 kiểm tra chỉ đọc bản đang chạy**. [Bằng chứng tổng hợp](../../output/administration-actors/verified-results.json). Không tính các lỗi bộ chờ/selector/harness thành lỗi nghiệp vụ đã sửa, hoặc coi một script dừng giữa chừng là toàn bộ PASS. Các assertion đã qua và file gốc được ghi riêng phía dưới.
- **18/18 test hồi quy**, không skip: [log](../../output/administration-actors/targeted-tests.log). Có kiểm tra bắt buộc phạm vi người gửi/trận, quyền đọc đội theo đội hình nguồn, header xác thực visibility, kiểu dữ liệu kháng nghị, giới hạn nội dung và revalidate đội hình khi phát sinh án. Match/Web typecheck, build shared/Match/Web và Docker build qua. Không chạy lại toàn bộ suite scheduling trong lượt UI này; hai FAIL cũ ở mục 16 vẫn chưa được xử lý.
- Luồng UI khiếu nại: đội trưởng gửi → BTC yêu cầu bổ sung → đội trưởng trả lời → BTC chấp thuận → người gửi thấy lịch sử/quyết định → kháng nghị → BTC bác có căn cứ → người gửi thấy quyết định cuối và thông báo thật. Tỷ số/án không tự thay đổi vì kết luận không có biện pháp thay đổi thể thao.
- Luồng UI báo cáo: trọng tài gửi sự cố gắn đúng đội/cầu thủ/thời điểm/minh chứng/đề xuất → BTC ban hành cảnh cáo qua form và xác nhận hiện có → trọng tài thấy hồ sơ đã xử lý → cầu thủ và đội trưởng thấy quyết định → thông báo cá nhân được giao thật. Cảnh cáo không tạo án treo giò giả, kết quả công khai được giữ nguyên.
- Đọc lại các yêu cầu đính chính đã được duyệt trong lượt trước ngay trên giao diện trọng tài, giữ đối chiếu dữ liệu trước/sau. Lượt này không tạo một lần đính chính chuyên môn mới; bằng chứng submit/approve/reload của lượt trước nằm ở mục 14–15.
- Kiểm tra Player khác, trọng tài không được giao trận và đội trưởng hỏi đội đối thủ đều bị chặn; Viewer không đọc hồ sơ riêng, Guest nhận 401 khi hỏi hồ sơ bảo vệ. Cùng một kết quả công khai hiển thị cho Viewer/Guest. Responsive được kiểm tra ở 390px, không tràn ngang tài liệu.

**Dữ liệu QA:** mọi thao tác gửi/giải trình/quyết định trong lượt này chạy bằng tài khoản thật và cùng build/router/controller/service trên các database bản sao hiện có lượt 05. Không có dữ liệu chèn vào component, mock response, seed mới hoặc reset. Ca còn hạn dùng đồng hồ dependency trong tiến trình QA cho đúng một trận; không sửa đồng hồ lưu, thời hạn điều lệ hoặc runtime thật. Ca quá hạn dùng đồng hồ thật, nhận 409 COMPLAINT_WINDOW_CLOSED, giữ nguyên nội dung nhập. [Kết quả quá hạn](../../output/administration-actors/deadline-ui-result.json).

Bộ QA ban đầu dùng session bắt buộc cho cả projection công khai; đã sửa harness để đọc chính hàm apiSession của gateway ứng dụng. Bản thật không có lỗi Guest này và đã trả 200 khi kiểm tra trực tiếp. Ngược lại, lỗi thiếu trusted header ở API thẻ là lỗi source thật, đã sửa và có test hồi quy/live check 200.

| Mã | Assertion đã kiểm chứng | Kết quả | Bằng chứng |
|---|---|---|---|
| ACT-CAP-SCOPE | Captain tournament choices match the selected team registrations | PASS | [JSON](../../output/administration-actors/ui-supplement-results.json) |
| ACT-CAP-VALIDATE | Empty grounds show inline error without a network submission | PASS | [JSON](../../output/administration-actors/ui-supplement-results.json) |
| ACT-CAP-SEND | Captain submits complaint through actual existing form | PASS | [JSON](../../output/administration-actors/ui-supplement-results.json) |
| ACT-CAP-SUPPLEMENT | BTC requests evidence, captain receives it live and responds through UI | PASS | [JSON](../../output/administration-actors/ui-supplement-results.json) |
| ACT-CAP-DECISION | Captain receives final decision and retained original/supplement history live | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-CAP-APPEAL | Original sender submits an appeal through the existing disclosure form | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-APPEAL-DECISION | BTC decides appeal and original captain sees final outcome without altering sports data | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-REF-HISTORY | Referee sees only own correction requests and actual decisions | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-REF-VALIDATE | Incident form shows field error and preserves real match context | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-PLAYER-HISTORY | Player reads own issued decision, original/replaced sanctions and completion history | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-PERMISSIONS | Other players and unassigned referee cannot read private dossiers | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-RESPONSIVE | Report form fits 390px viewport | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-NOTIFICATIONS | Real Notification service delivers complaint and appeal decisions to sender | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-NET | No API 5xx during observed actor flows | PASS | [JSON](../../output/administration-actors/ui-finish-results.json) |
| ACT-VIEWER | Viewer sees official result and cannot access private correction dossiers | PASS | [JSON](../../output/administration-actors/public-ui-results.json) |
| ACT-GUEST | Guest and Viewer receive the same published result; private requests stay protected | PASS | [JSON](../../output/administration-actors/public-ui-results.json) |
| ACT-CAP-FILTER | Captain dossier search combines with selected team and tournament | PASS | [JSON](../../output/administration-actors/public-ui-results.json) |
| ACT-REF-TEAM-FILTER | Incident player choices belong to the selected participating team | PASS | [JSON](../../output/administration-actors/public-ui-results.json) |
| ACT-PUBLIC-NET | No API 5xx across public views and final layout checks | PASS | [JSON](../../output/administration-actors/public-ui-results.json) |
| ACT-INCIDENT-SEND | Assigned referee submits scoped player incident with original evidence and proposal | PASS | [JSON](../../output/administration-actors/incident-ui-results.json) |
| ACT-INCIDENT-DECISION | Owning BTC issues actual warning through existing form and confirmation | PASS | [JSON](../../output/administration-actors/incident-ui-results.json) |
| ACT-INCIDENT-REF-RESULT | Referee receives final incident disposition with history through realtime | PASS | [JSON](../../output/administration-actors/incident-ui-results.json) |
| ACT-INCIDENT-PLAYER-RESULT | Affected player sees the new warning decision without a fabricated suspension | PASS | [JSON](../../output/administration-actors/incident-ui-results.json) |
| ACT-INCIDENT-SYNC | Real personal notification delivered; official sporting result preserved | PASS | [JSON](../../output/administration-actors/incident-ui-results.json) |
| ACT-CAP-DISCIPLINE | Captain reads own team sanctions and current decisions without internal evidence/account fields | PASS | [JSON](../../output/administration-actors/captain-discipline-ui-results.json) |
| ACT-CAP-DISCIPLINE-SCOPE | Omitting team scope or asking for the opposing team is forbidden | PASS | [JSON](../../output/administration-actors/captain-discipline-ui-results.json) |
| ACT-CAP-DISCIPLINE-UI | Existing dossier area shows team discipline on desktop and mobile | PASS | [JSON](../../output/administration-actors/captain-discipline-ui-results.json) |
| ACT-CAP-DEADLINE | Expired complaint is rejected by actual policy and grounds remain editable | PASS | [JSON](../../output/administration-actors/deadline-ui-result.json) |

### 18.3. Bản đang chạy và bảo toàn dữ liệu

Chỉ recreate Match service và Web. [Runtime proof](../../output/administration-actors/runtime-proof.json): 8 tệp JS backend khớp SHA-256 local/container; frontend HTTP/container đúng `/assets/index-CLZEcPmv.js`, `/assets/index-DTi2FXMC.css`; bốn health endpoint 200. [Live smoke](../../output/administration-actors/live-results.json) dùng đúng tài khoản actor và Khách; không gửi hồ sơ hay quyết định vào dữ liệu thật.

**22 bảng nghiệp vụ trước/sau trùng count và digest, khác biệt = 0.** [Trước](../../output/administration-actors/official-before.json), [sau](../../output/administration-actors/official-after.json), [đối chiếu](../../output/administration-actors/official-differences.json). Không reset database/volume, không chạy bộ seed chính thức.

### 18.4. Ảnh giao diện thực tế

- [Form trọng tài gọn trên bản đang chạy](../../output/administration-actors/live-referee-compact-report.png)
- [Tra cứu kỷ luật đội trên bản đang chạy](../../output/administration-actors/live-captain-team-discipline.png)
- [Tra cứu cá nhân trên bản đang chạy](../../output/administration-actors/live-player-personal-history.png)
- [Khách xem kết quả chính thức trên bản đang chạy](../../output/administration-actors/live-guest-official-result.png)
- [QA: đội trưởng xem án và quyết định vừa ban hành](../../output/administration-actors/captain-team-discipline.png)
- [QA: cầu thủ nhận quyết định mới](../../output/administration-actors/player-new-incident-decision.png)
- [QA: đội trưởng xem quyết định cuối sau kháng nghị](../../output/administration-actors/captain-filtered-final-history.png)
- [QA: lịch sử đính chính của trọng tài](../../output/administration-actors/referee-correction-history.png)
- [QA: form báo cáo và lỗi tại input](../../output/administration-actors/referee-incident-final-layout.png)
- [QA: giao diện mobile](../../output/administration-actors/captain-team-discipline-mobile.png)

### 18.5. Danh sách file chỉnh sửa của lượt theo actor

- **API và quyền đọc:** [matchController.ts](../../services/match-service/src/controllers/matchController.ts), [matchRoutes.ts](../../services/match-service/src/routes/matchRoutes.ts), [matchRepository.ts](../../services/match-service/src/repositories/matchRepository.ts), [disciplineController.ts](../../services/match-service/src/discipline/controllers/disciplineController.ts), [disciplineRoutes.ts](../../services/match-service/src/discipline/routes/disciplineRoutes.ts), [discipline.ts](../../services/match-service/src/discipline/models/discipline.ts), [disciplineRepository.ts](../../services/match-service/src/discipline/repositories/disciplineRepository.ts), [disciplineService.ts](../../services/match-service/src/discipline/services/disciplineService.ts), [teamDisciplineRead.ts](../../services/match-service/src/discipline/services/teamDisciplineRead.ts).
- **Giao diện dùng chung / BTC:** [client.ts](../../apps/web-client/src/api/client.ts), [competition.ts](../../apps/web-client/src/api/competition.ts), [ProfessionalCorrectionSummary.tsx](../../apps/web-client/src/components/ProfessionalCorrectionSummary.tsx), [MatchOperationsPanel.tsx](../../apps/web-client/src/components/MatchOperationsPanel.tsx), [TournamentDisciplineSection.tsx](../../apps/web-client/src/components/TournamentDisciplineSection.tsx), [dossier-forms.css](../../apps/web-client/src/components/dossier-forms.css), [administrationFormValidation.ts](../../apps/web-client/src/components/administrationFormValidation.ts).
- **Đội trưởng / Cầu thủ:** [TeamComplaintPanel.tsx](../../apps/web-client/src/components/TeamComplaintPanel.tsx), [TeamDisciplineSummary.tsx](../../apps/web-client/src/components/TeamDisciplineSummary.tsx), [PlayerParticipationWorkspace.tsx](../../apps/web-client/src/components/PlayerParticipationWorkspace.tsx).
- **Trọng tài:** [RefereeIncidentCases.tsx](../../apps/web-client/src/components/referee/RefereeIncidentCases.tsx), [RefereeCorrectionHistory.tsx](../../apps/web-client/src/components/referee/RefereeCorrectionHistory.tsx), [RefereeOperationPage.tsx](../../apps/web-client/src/components/referee/RefereeOperationPage.tsx), [RefereeMatchDetailPage.tsx](../../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx).
- **Kiểm thử hồi quy:** [administrationFormValidation.test.mjs](../../apps/web-client/scripts/administrationFormValidation.test.mjs), [disciplineWorkflow.test.cjs](../../services/match-service/tests/disciplineWorkflow.test.cjs), [correctionDossierRead.test.cjs](../../services/match-service/tests/correctionDossierRead.test.cjs), [teamDisciplineRead.test.cjs](../../services/match-service/tests/teamDisciplineRead.test.cjs), [cardVisibilityAuthorization.test.cjs](../../services/match-service/tests/cardVisibilityAuthorization.test.cjs).
- **Tài liệu:** [API_ROUTING.md](../API_ROUTING.md).

Các script kiểm thử/runtime trong [thư mục bằng chứng](../../output/administration-actors) và các harness liên quan ở output được bổ sung riêng; không phải bộ seed chính thức.

### 18.6. Giới hạn còn lại

Không tuyên bố nghiệm thu toàn bộ Bước 7. Các giới hạn nghiệp vụ/độ phủ ở mục 16 vẫn còn: phối hợp mọi tổ hợp án bổ sung/tự động/ngày; ngoại lệ chỉnh sửa sau COMPLETED; ma trận đổi kết quả ảnh hưởng vòng sau đã thi đấu; phân loại hồ sơ chặn tổng kết; các điểm fault-injection và SMTP. Không mở guard hoặc tự đặt điều lệ để biến các nhánh đó thành PASS. Luồng thao tác mới của lượt này chạy trên giải loại trực tiếp; chưa chạy lại trọn bộ UI gửi/xử lý mới trên cả vòng tròn và kết hợp. Các ảnh dữ liệu giàu tình huống là QA, không phải án mới trên giải thật. Vite vẫn cảnh báo bundle lớn.
