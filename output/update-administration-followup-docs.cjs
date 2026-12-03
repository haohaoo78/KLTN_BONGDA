const fs=require('node:fs');
const dir='output/administration-followup',read=name=>JSON.parse(fs.readFileSync(`${dir}/${name}`,'utf8'));
const main=read('qa-results-05-main.json'),scope=read('qa-results-05-scope.json'),terms=read('qa-results-05-appeal-terms.json');
const ui=[...new Map([...read('followup-ui-results.json').results,...read('correction-ui-results.json').results].map(r=>[r.id,r])).values()];
const runtime=read('runtime-proof.json'),differences=read('official-differences.json');
const cell=value=>String(value??'').replaceAll('|','\\|').replaceAll('\n',' ');
function table(items,file){return '| Mã | Kiểm tra thực hiện | Kết quả | Bằng chứng |\n|---|---|---|---|\n'+items.map(i=>`| ${cell(i.id)} | ${cell(i.name)} | ${cell(i.status)} | [JSON chi tiết](../${dir}/${file}) |`).join('\n');}
const pass=items=>items.filter(i=>i.status==='PASS').length;
const files=[
 ['Hợp đồng API và actor','apps/web-client/src/api/competition.ts','services/match-service/src/models/match.ts','services/match-service/src/discipline/models/discipline.ts','services/match-service/src/controllers/matchController.ts','services/match-service/src/routes/matchRoutes.ts','services/match-service/src/discipline/controllers/disciplineController.ts','services/match-service/src/discipline/routes/disciplineRoutes.ts'],
 ['Hồ sơ và quyết định BTC','apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx','apps/web-client/src/components/MatchOperationsPanel.tsx','apps/web-client/src/components/TournamentDisciplineSection.tsx','apps/web-client/src/components/ComplaintHistory.tsx','apps/web-client/src/components/ComplaintDecisionEffectForm.tsx','apps/web-client/src/components/AppealDecisionSummary.tsx','apps/web-client/src/components/ProfessionalCorrectionSummary.tsx'],
 ['Đội trưởng và trọng tài','apps/web-client/src/components/TeamComplaintPanel.tsx','apps/web-client/src/components/referee/RefereeIncidentCases.tsx','apps/web-client/src/components/referee/RefereeProfessionalCorrectionFields.tsx','apps/web-client/src/components/referee/RefereeOperationPage.tsx','apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx'],
 ['Xuất/in và style','apps/web-client/src/utils/administrationReportExport.ts','apps/web-client/src/App.css'],
 ['Bổ sung và thông báo sự cố','services/match-service/src/services/matchCaseWorkflow.ts','services/match-service/src/repositories/matchAdministrationRepository.ts','services/match-service/src/services/matchAdministrationDelivery.ts','services/match-service/src/services/tournamentDossierWorkspace.ts','services/match-service/src/services/tournamentOperationsService.ts'],
 ['Kỷ luật/kháng nghị','services/match-service/src/discipline/services/disciplineService.ts','services/match-service/src/discipline/repositories/disciplineRepository.ts','services/match-service/src/discipline/services/administrativeDisciplineService.ts','services/match-service/src/discipline/services/incidentDecisionApplication.ts','services/match-service/src/discipline/services/complaintDecisionEffect.ts','services/match-service/src/discipline/services/manualDisciplineScope.ts','services/match-service/src/discipline/services/disciplineProjection.ts','services/match-service/src/discipline/services/disciplineWorkflowDelivery.ts'],
 ['Đính chính/biên bản','services/match-service/src/services/matchService.ts','services/match-service/src/repositories/matchRepository.ts','services/match-service/src/repositories/matchEventMutationRepository.ts','services/match-service/src/repositories/matchProfessionalCorrection.ts','services/match-service/src/repositories/matchCorrectedReportSnapshot.ts','services/match-service/src/services/matchFieldAvailability.ts'],
 ['Migration bổ sung','services/match-service/src/db/complaintSupplementMigration.ts','services/match-service/src/db/disciplineIncidentSourceMigration.ts','services/match-service/src/db/complaintAppealFinalizationMigration.ts','services/match-service/src/db/matchCaseSupplementMigration.ts','services/match-service/src/db/matchCorrectionProposalMigration.ts','services/match-service/src/db/matchCorrectionDeliveryMigration.ts','services/match-service/src/db/migrate.ts'],
 ['Kiểm thử mới','services/match-service/tests/historicalCorrectionAvailability.test.cjs','services/match-service/tests/manualDisciplineScope.test.cjs','apps/web-client/scripts/administrationReportExport.test.mjs']
];
let text=`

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

Đã build/cập nhật Match và Web, giữ các service còn lại theo kiến trúc năm miền. [Runtime proof](../${dir}/runtime-proof.json) đối chiếu ${runtime.compiled.length} compiled hashes, ${runtime.frontend.length} asset HTTP/Docker/local build, ledger sáu migration và health. Health/build không thay thế kiểm thử nghiệp vụ. Vite còn cảnh báo bundle lớn.

Fingerprint **18 bảng** trước/sau có **${differences.length} chênh lệch**: [trước](../${dir}/official-before.json), [sau](../${dir}/official-after.json), [so sánh](../${dir}/official-differences.json). Đây là kiểm tra có giới hạn trên các bảng đã liệt kê, không phải tuyên bố mọi metadata/session trong toàn hệ thống không đổi. Không reset, seed, sửa điều lệ công bố, tạo thẻ/kết quả/án thử trên database chính thức.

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
| Main API/PostgreSQL lượt 05 | **${pass(main.checks)}/${main.checks.length} PASS**; [JSON](../${dir}/qa-results-05-main.json) |
| Bổ sung phạm vi/ngày hiệu lực/gỡ án | **${pass(scope.checks)}/${scope.checks.length} PASS** gồm M01 chạy lại; [JSON](../${dir}/qa-results-05-scope.json). SCOPE-03 PASS việc chặn an toàn, không phải PASS điều phối nhiều án. |
| Kiểm tra lại kháng nghị/terms cuối | **${pass(terms.checks)}/${terms.checks.length} PASS**; [JSON](../${dir}/qa-results-05-appeal-terms.json), không cộng trùng các mã đã có |
| Browser | **${pass(ui)}/${ui.length} mã kiểm tra riêng biệt PASS**; [hồ sơ/export/mobile](../${dir}/followup-ui-results.json), [đính chính/SSE/reload](../${dir}/correction-ui-results.json). File có các lần resume lặp mã; số này đếm distinct ID. |
| Frontend regression | **34 PASS**; [log](../${dir}/frontend-tests.log) |
| Toàn Match suite | **335 PASS, 2 FAIL, 34 SKIP / 371**; [log](../${dir}/full-match-tests.log). Hai FAIL scheduler cũ giữ nguyên, không gộp SKIP vào PASS. |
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

${table(main.checks,'qa-results-05-main.json')}

${table(scope.checks.filter(c=>c.id!=='M01'),'qa-results-05-scope.json')}

${table(ui.filter(c=>!c.id.startsWith('UI-COR')&&c.id!=='UI-SSE-01'),'followup-ui-results.json')}

${table(ui.filter(c=>c.id.startsWith('UI-COR')||c.id==='UI-SSE-01'),'correction-ui-results.json')}

### 14.1. Các lỗi kịch bản được giữ lại

- Lượt đầu SUP-03: proxy QA không nhận query string complaints, đã sửa route matching của harness, không sửa API nghiệp vụ để vượt kiểm tra.
- Lượt referee đầu: chọn thư ký READ-only làm người gửi; backend chặn đúng. Đổi sang trọng tài chính hợp lệ. Mẫu regex lỗi bất biến được sửa để nhận thông báo append-only hiện có.
- Scope đầu: kiểm tra tư cách trước khi xử lý RECONCILE_RESULT còn chờ nên nhận null (chưa xác định), không phải false. Đã chạy worker canonical thật rồi kiểm tra lại; không sửa backend thành đủ điều kiện khi còn pending. [Lượt đầu](../${dir}/qa-results-05-scope-first.json).
- UI export đầu đếm nhầm tổng correction của hai giải; đã đối chiếu đúng số hồ sơ API của giải đang xem. [Lượt đầu](../${dir}/followup-ui-results-05-first.json).
- UI prompt đầu tìm input thay vì textarea của DialogProvider; sửa selector và chạy lại, không bỏ qua hộp thoại. [Lượt đầu](../${dir}/correction-ui-results-first.json).

## 15. Ảnh giao diện thực tế

Các ảnh QA lấy từ Chrome chạy bản build/API thật trên database bản sao. Không dùng mockup hoặc chèn dữ liệu vào component để chụp ảnh.

- [Trọng tài nhận yêu cầu bổ sung](../${dir}/qa-referee-evidence-request.png)
- [Lịch sử giải trình của trọng tài](../${dir}/qa-referee-supplement-history.png)
- [BTC xem bổ sung trong hồ sơ gốc](../${dir}/qa-btc-incident-supplements.png)
- [Quyết định ban đầu/cuối và số trận sau điều chỉnh](../${dir}/qa-appeal-final-decision.png)
- [Trọng tài chuẩn bị đề xuất đính chính](../${dir}/qa-referee-correction-proposal.png)
- [BTC đối chiếu dữ liệu đính chính](../${dir}/qa-btc-correction-before-after.png)
- [Biên bản sau đính chính được tải lại](../${dir}/qa-referee-corrected-report.png)
- [Mobile](../${dir}/qa-followup-mobile.png)

Kiểm tra chỉ đọc trên bản đang chạy: [JSON live smoke](../${dir}/live-smoke.json), [form báo cáo trọng tài](../${dir}/live-referee-incident-form.png), [hồ sơ BTC từ dữ liệu hiện tại](../${dir}/live-btc-current-queue.png). Các ảnh live không gửi thêm hồ sơ hoặc án phạt.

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
${files.map(([label,...paths])=>'| '+label+' | '+paths.map(p=>`[${p.split('/').at(-1)}](../${p})`).join(', ')+' |').join('\n')}

Các harness và bằng chứng nằm ở [output](../${dir}/); backup QA: [lượt 03](../backups/administration-followup-20261202-03/), [lượt 04](../backups/administration-followup-20261202-04/), [lượt 05](../backups/administration-followup-20261202-05/). Không đăng ký chúng như bộ seed chính thức.
`;
const path='docs/MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md';let original=fs.readFileSync(path,'utf8').split('\n## 12.')[0];
const note='> Cập nhật 03/12/2026: mục 12–17 ghi phần đã hoàn thiện tiếp theo thẩm quyền BTC hiện có, các kết quả kiểm thử mới và các giới hạn còn lại. Mục 1–11 giữ bằng chứng lượt 02/12.\n';
if(!original.includes('> Cập nhật 03/12/2026:'))original=original.replace('\n\n','\n\n'+note+'\n');fs.writeFileSync(path,original+text);
function append(path,marker,body){let s=fs.readFileSync(path,'utf8');if(!s.includes(marker))fs.writeFileSync(path,s+'\n\n'+body+'\n');}
append('docs/API_ROUTING.md','Step 7 follow-up 03/12/2026',`### Step 7 follow-up 03/12/2026\n\n- POST /complaints/:id/supplements: TEAM_CAPTAIN, ownership + expectedVersion, NEEDS_SUPPLEMENT.\n- GET /matches/:matchId/administrative-cases: BTC chủ giải hoặc REFEREE được phân công (READ).\n- POST /matches/:matchId/administrative-cases/:caseId/supplements: REFEREE có RECORD_EVENT; chỉ trả lời yêu cầu bổ sung còn hiện hành.\n- POST administrative-cases hiện có nhận thêm playerId/occurredAt/proposedAction; đội/cầu thủ kiểm tra theo trận.\n- PUT complaints/:id/review giữ API cũ, thêm expectedVersion và effect NONE/LIFT_SUSPENSION/REPLACE_SUSPENSION; quyết định cuối dùng đúng BTC quản lý giải.\n- POST /matches/:matchId/result-correction-requests giữ route cũ, thêm eventChanges/lineupChanges/reportChanges; gửi bởi trọng tài FINALIZE được phân công. BTC xét duyệt bằng route review hiện có; ordinary event API không nhận đặc quyền này.\n- POST /disciplinary-decisions giữ route cũ, thêm administrativeCaseId/expectedCaseVersion/teamId làm nguồn thay cho complaintId khi xử lý báo cáo.\n- CSV/in dùng dữ liệu authorized hiện có, không thêm export service.\n\nChi tiết và giới hạn: [báo cáo](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md#12-cập-nhật-tiếp-ngày-03122026--thẩm-quyền-btc-hiện-có).`);
append('docs/MATCH_OPERATION_BASELINE.md','Bổ sung nghiệp vụ 03/12/2026',`## Bổ sung nghiệp vụ 03/12/2026\n\nBTC quản lý giải giải quyết kháng nghị theo quyền manager-access hiện có (người dùng đã xác nhận). Bổ sung hồ sơ hai chiều, nguồn báo cáo cho kỷ luật, kết luận cuối và effect án rõ ràng; không tự đình chỉ án khi nhận kháng nghị. Đính chính chuyên môn dùng đề xuất bất biến và duyệt có scope/version, append phiên bản biên bản mới; không mở ordinary event edits. Ban bổ sung đóng băng phạm vi từ điều lệ; ngày hiệu lực dùng luồng hiện có. Incident/correction delivery dùng outbox trong Match, notification service thật.\n\nChưa có ngoại lệ sửa tự do sau COMPLETED, chưa điều phối hết án thủ công/tự động đồng thời, chưa phân loại xong mọi hồ sơ không ảnh hưởng để hoàn tất giải. [Báo cáo kiểm chứng và giới hạn](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md).`);
console.log(JSON.stringify({main:main.checks.length,scopeDistinct:scope.checks.filter(c=>c.id!=='M01').length,browserDistinct:ui.length,officialDifferences:differences.length}));
