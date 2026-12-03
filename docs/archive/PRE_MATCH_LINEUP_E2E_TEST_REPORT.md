# Kiểm thử chuẩn bị đội hình và kiểm tra điều kiện trước trận

Ngày kiểm thử: 02/12/2026, UTC+7. Báo cáo tạo lúc 2026-12-02T09:35:32.932Z.

**Kết luận: đã chạy được các nhánh chính bằng giao diện thật, nhưng chưa đủ căn cứ nghiệm thu toàn diện.** Có 72 ca PASS có bằng chứng UI/API và 22 ca BLOCKED được tách rõ dưới đây. Những ca án mới xuyên hai trận, chuyển vòng và nhánh chưa thực hiện không được tính PASS. Lỗi tái hiện đã sửa và kết quả thử lại được ghi riêng.

## 1. Môi trường, bảo toàn và mức bằng chứng

- Giao diện chính thức: http://localhost:5173. Chrome thật chạy headless, các actor có browser context/cookie phiên đăng nhập riêng; không giả API, không thay Date.now. Ảnh là screenshot giao diện đang chạy.
- Đăng nhập Auth bằng tài khoản hiện hữu, thao tác đúng vai trò/đội/phân công. Không đổi vai trò, không đổi mật khẩu, không lưu password/cookie trong báo cáo.
- Không reset/seed, không sửa roster/điều lệ để vượt test, không ghi SQL trực tiếp vào dữ liệu nghiệp vụ. Mọi ghi nghiệp vụ dùng UI hoặc API được ghi rõ; đọc PostgreSQL dùng default_transaction_read_only=on. Không migration mới.
- Thời gian dùng nút Demo chính thức; offset riêng từng trận lưu ở backend. Không đổi giờ máy chủ, không đổi ngày/sân lịch thi đấu.
- UI+API: đã bấm/nhập trên form chính thức rồi đọc API đối chiếu. API: chỉ gửi request trực tiếp với session đúng actor. Unit/source không được thay thế E2E.
- Các lỗi HARNESS trong log từng lượt (chờ bất đồng bộ, selector, ảnh) không là lỗi sản phẩm; chỉ giữ kết quả ca đã thực hiện, có assert/bằng chứng thành công. Chưa hoàn thành không được nâng thành PASS.
- Một số ảnh chụp giữa luồng, vì vậy trạng thái trong ảnh có thể cũ hơn trạng thái cuối ở mục 6.

## 2. Dữ liệu và tài khoản đã sử dụng

| Mã | Giải/trận hiện hữu | Vai trò |
|---|---|---|
| F5 | Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d` | player307, player235; referee07 (các tài khoản @sanco.test) |
| RR | HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6` | player181, player217; referee01; BTC HUTECH (các tài khoản @sanco.test) |
| LATE | Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8` | captain30, captain44; referee07 (các tài khoản @sanco.test) |
| KO | UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6` | player433; referee03; btc07 (các tài khoản @sanco.test) |
| LEGACY | Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c` | player307, player235; referee07 (các tài khoản @sanco.test) |

Nguồn chọn dữ liệu: [inventory.json](../../output/preparation-audit/inventory.json), [schema.json](../../output/preparation-audit/schema.json). Roster/điều lệ được đọc lại từ API trong từng lượt. Giới hạn đã quan sát: Futsal 5 xuất phát/tối thiểu 3, sân 7 là 7/tối thiểu 4, sân 11 là 11/tối thiểu 7; số dự bị/hạn gửi đều lấy từ bản áp dụng của chính trận.

## 3. Lỗi đã phát hiện và sửa

| Lỗi | Tái hiện | Sửa gốc | Thử lại / giới hạn |
|---|---|---|---|
| Vị trí trống/ALIEN vẫn gửi được | API trả 200, revision 4 và 6; sau mỗi lượt trả về danh sách hợp lệ bằng quy trình gửi cập nhật | [Validation](../../services/match-service/src/services/matchSquadValidation.ts) kiểm tra vị trí; giữ alias cũ | [api-before-fix.json](../../output/preparation-audit/api-before-fix.json) → [api-position-retest.json](../../output/preparation-audit/api-position-retest.json): 409 đúng mã, không tăng revision |
| Điểm danh cũ còn sau đổi số áo | FIELD-05 trước sửa FAIL khi trường số áo đổi nhưng fieldChecks giữ nguyên | [Repository](../../services/match-service/src/repositories/matchSquadRepository.ts) xóa kiểm tra của dòng đổi số áo/vị trí/phân bổ hoặc bị loại; không xóa dòng không đổi | FIELD-05 thử lại PASS; [field-results.json](../../output/preparation-audit/field-results.json) |
| Form có lựa chọn chưa lưu không nhận quyền bổ sung mới | UI ref đang chờ nộp, UI captain vẫn không thấy grant; [sync-before-fix.png](../../output/preparation-audit/sync-before-fix.png) | [Merge metadata](../../apps/web-client/src/utils/squadEditorValidation.ts) cập nhật quyền/thời hạn/trạng thái, giữ bản đang chỉnh và revision gốc khi có danh sách remote xung đột | LATE-01, LATE-02 qua UI sau triển khai; 2 unit test xung đột |
| Lập hồ sơ không nộp trả 500 | PostgreSQL 42P18 tại jsonb_build_object tham số lịch sử hết hạn | [Repository hành chính](../../services/match-service/src/repositories/matchAdministrationRepository.ts) cast requestId UUID và deadline TIMESTAMPTZ | FINAL-LATE-05 thử UI thành công; lịch sử EXPIRED và hồ sơ riêng |
| Thiếu thông báo khi án mới làm bản gửi mất hiệu lực | Đối chiếu pipeline kỷ luật trước sửa | [Revalidation](../../services/match-service/src/services/squadDisciplineRevalidation.ts) nối outbox; bỏ xác nhận, phát realtime/thông báo, giữ entries/revision lịch sử; idempotent/retry, chặn race người đã bị loại khỏi bản mới | 3 unit test đạt; E2E BAN-B/SYNC-BAN còn BLOCKED, không ghi đã nghiệm thu |
| Mất phản hồi cam kết sau xác nhận, khóa cả yêu cầu hợp lệ mới | Database có FIELD_RESPONSE nhưng response_choice bị xóa sau APPROVE; [database-before-commit-fix.json](../../output/preparation-audit/database-before-commit-fix.json) | [Review](../../services/match-service/src/services/matchSquadService.ts) giữ phản hồi/khóa khi APPROVE; yêu cầu mới trước kickoff chỉ mở khi có vấn đề được ghi nhận, hết kickoff vẫn từ chối | COMMIT-01…05 UI/API PASS; [commitment-results.json](../../output/preparation-audit/commitment-results.json) |
| Nút chuẩn bị bật thoáng khi tải lại; mốc Lịch đội dùng hằng 3 phút | Ca GATE-01 tái hiện nút đang biết chưa phân công lại bật lúc loading | [Lịch đội](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) giữ kết quả đã xác minh khi refresh, khóa trạng thái chưa biết/lỗi; mốc chuẩn bị lấy từ điều lệ | GATE-01 thử lại, [gate-results.json](../../output/preparation-audit/gate-results.json) |
| Chữ hạn phản hồi/hồ sơ lệch UTC+7 | Container UTC định dạng vi-VN nhưng chưa đặt timeZone; chữ deadline lệch 7 giờ so với UI | [Bộ định dạng](../../services/match-service/src/lib/matchTimeLabel.ts) đặt Asia/Ho_Chi_Minh, dùng chung trong ghi chú yêu cầu và hồ sơ | 2 unit test ép TZ=UTC và qua ngày; nằm trong bộ 43 test. Không sửa nội dung lịch sử cũ |

Đồng thời backend không cho đánh dấu PRESENT_VALID đối với người không còn đủ tư cách; KEEP kiểm tra lại danh sách, không dùng cam kết vượt lỗi bắt buộc; xác nhận đội yêu cầu kiểm tra tất cả người trong danh sách. Referee và Lịch của đội hiển thị rõ bản đã gửi không còn hợp lệ; số liệu điểm danh bổ sung đã kiểm tra/vắng/không đủ điều kiện. Không thiết kế lại các trang.

## 4. Kết quả tự động và triển khai

- Match Service build đạt, Web Client typecheck/build đạt. Chỉ recreate Match Service/Web Client.
- Bộ mục tiêu: **43/43** ([targeted-final.log](../../output/preparation-audit/targeted-final.log)); Web Client: **8/8** ([frontend-final.log](../../output/preparation-audit/frontend-final.log)).
- Hồi quy Match Service rộng: xem [backend-regression-final.log](../../output/preparation-audit/backend-regression-final.log). Có **2 kiểm thử schedulingEngine FAIL**, các DB integration bị SKIP theo điều kiện sẵn có. Không tuyên bố toàn bộ bộ test xanh. Lượt ban đầu thiếu biến môi trường giả đã được chạy lại với đủ biến unit test; không dùng DSN nghiệp vụ.
- Hai kiểm thử bộ lập lịch FAIL: chuỗi giờ 08:10 khác 08:10:00; kiểm thử budget >15 giây chưa đạt. Các file bộ lập lịch không được sửa trong đợt chuẩn bị đội hình này.

Hai test dưới đây vẫn FAIL sau khi build mới cả shared và Match Service. Đây là kết quả unit/regression riêng, chưa kết luận cả hai là lỗi nghiệp vụ đã tái hiện trên UI; không gộp vào 72 ca UI/API PASS.

| Kiểm thử FAIL | Mong đợi / thực tế | File cần rà soát |
|---|---|---|
| Giữ lịch khi ưu tiên MINIMIZE_CHANGES | Expected chuỗi 2026-12-01T08:10:00; actual 2026-12-01T08:10 | [test](../../services/match-service/tests/schedulingEngine.test.cjs#L423), [planner](../../packages/shared/src/automaticSchedulePlanner.ts) |
| Runtime budget tự động | maxRuntimeMs=30_000; assertion elapsedMs >=20_000 không đạt | [test](../../services/match-service/tests/schedulingEngine.test.cjs#L516), [planner](../../packages/shared/src/automaticSchedulePlanner.ts) |

## 5. Danh mục ca kiểm thử chi tiết

| Nhóm yêu cầu | Phạm vi đã có bằng chứng | Phần chưa nghiệm thu |
|---|---|---|
| 1. Trước chuẩn bị | Nháp/gửi/gửi lại/chỉnh chưa gửi, một hoặc hai đội gửi; API từ chối dữ liệu sai | Không lấy phiên bản đang chỉnh làm bản chính thức |
| 2. Án phát sinh sau chuẩn bị | Ban hiện hữu bị khóa; API từ chối đưa vào đội hình | Chuỗi phát sinh án mới xuyên hai trận còn BLOCKED |
| 3–4. Trọng tài trước/đến mốc | Chỉ xem trước mốc; điểm danh và khóa đội trưởng khi đến mốc | Các nhánh án mới phụ thuộc nhóm 2 |
| 5. Yêu cầu cập nhật | Nhận yêu cầu, sửa số áo/thay người, chuyển dự bị/xuất phát, gửi sai/gửi đúng, kiểm tra lại | Không coi dữ liệu mới chưa kiểm tra là đã xác nhận |
| 6. Chưa nộp | Nộp bổ sung một lần; yêu cầu không phản hồi hết hạn; hồ sơ riêng không dùng QĐ11 | Xử thua không nộp cần quy định riêng |
| 7–8. Thiếu người/xác nhận | KEEP_SHORT/KEEP_WAIT, hai đội xác nhận riêng, MISMATCH/INELIGIBLE chặn KEEP | Bắt đầu đá thiếu với cả hai đội sẵn sàng và hai đội thiếu thực tế chưa chạy |
| 9. Kickoff | Khóa API/form, không yêu cầu mới, không tự bắt đầu | CHANGES_REQUESTED còn treo tại kickoff chưa chạy riêng |
| 10. Chờ 15 phút | Hết chờ → hồ sơ → BTC 0–3 → kết quả/BXH | Nhánh đến đủ trước hạn và hai đội thiếu thực tế chưa chạy |
| 11. Đồng bộ actor | Context độc lập, bản gửi/referee request, thông báo thật trong DB | Thông báo án mới còn phụ thuộc nhóm 2 |
| 12. Demo | Chuẩn bị/kickoff/wait/tắt bật; không tự xác nhận/xử thua; không đổi lịch hoặc Demo trận ngoài tập thử | Chưa mọi hoán vị sai thứ tự/đăng nhập lại |
| 13. Thể thức | Vòng tròn sân 7, vòng bảng sân 5, khóa/nộp thiếu ở knockout sân 11 | Luồng hợp lệ đầy đủ sân 11 và chuyển vòng/án chưa chạy |
| 14–15. Báo cáo/sửa lỗi | Bằng chứng từng ca, sửa gốc và thử lại các lỗi tái hiện | Còn giới hạn E2E và 2 kiểm thử lập lịch FAIL trong hồi quy rộng |


Mỗi ca ghi điều kiện, fixture, actor, bước, mong đợi, thực tế, mức bằng chứng, trạng thái và nguồn. PASS chỉ áp dụng đúng nhánh đã thực hiện.

### F5-PRE-01 — Hai đội chưa gửi

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Trọng tài mở trước mốc chuẩn bị; đọc hai trạng thái gửi.
- **Mong đợi:** Hai đội chưa gửi; không được xác nhận hoặc bắt đầu.
- **Thực tế:** Hai đội chưa gửi; trọng tài thấy danh sách rỗng, nút bắt đầu khóa.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json), [base-both-unsubmitted-90d54179-1104-44a6-b0d6-0afc98a53b5d.png](../../output/preparation-audit/base-both-unsubmitted-90d54179-1104-44a6-b0d6-0afc98a53b5d.png), [initial-referee.png](../../output/preparation-audit/initial-referee.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-02 — Lưu nháp thật thành công

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Đội trưởng mở form → Lưu nháp; trọng tài tải danh sách.
- **Mong đợi:** Bản nháp lưu thật nhưng không trở thành danh sách chính thức.
- **Thực tế:** Lưu nháp thật thành công; trọng tài vẫn thấy chưa gửi.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json), [base-draft-90d54179-1104-44a6-b0d6-0afc98a53b5d.png](../../output/preparation-audit/base-draft-90d54179-1104-44a6-b0d6-0afc98a53b5d.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-API-too-few — SQUAD_INVALID [{"code":"SQUAD_TOO_FEW_PLAYERS","message":"Cần ít nhất 3 cầu thủ xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_TOO_FEW_PLAYERS","message":"Cần ít nhất 3 cầu thủ xuất phát."}]
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-API-too-many — SQUAD_INVALID [{"code":"SQUAD_STARTER_LIMIT","message":"Chỉ được tối đa 5 cầu thủ xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_STARTER_LIMIT","message":"Chỉ được tối đa 5 cầu thủ xuất phát."}]
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-API-duplicate — SQUAD_INVALID [{"code":"SQUAD_DUPLICATE_SHIRT","message":"Số áo bị trùng trong đội hình trận.","playerId":"3c7158fd-6c47-4cdd-a1e0-1223b290c2ee","field":"jerseyNumber"}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_DUPLICATE_SHIRT","message":"Số áo bị trùng trong đội hình trận.","playerId":"3c7158fd-6c47-4cdd-a1e0-1223b290c2ee","field":"jerseyNumber"}]
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-API-no-keeper — SQUAD_INVALID [{"code":"SQUAD_GOALKEEPER_REQUIRED","message":"Cần đúng 1 thủ môn trong đội hình xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_GOALKEEPER_REQUIRED","message":"Cần đúng 1 thủ môn trong đội hình xuất phát."}]
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-API-outside-roster — SQUAD_INVALID [{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ không thuộc roster chính thức của đội trong giải.","playerId":"00000000-0000-4000-8000-000000000001"}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ không thuộc roster chính thức của đội trong giải.","playerId":"00000000-0000-4000-8000-000000000001"}]
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-API-suspended — {"message":"Đội hình chưa hợp lệ.","code":"SQUAD_INVALID","details":{"issues":[{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ đang bị treo giò trong trận này.","playerId":"2424d1f5-6aeb-401c-bdb0-f1a0c821c4c4"}]}}

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** {"message":"Đội hình chưa hợp lệ.","code":"SQUAD_INVALID","details":{"issues":[{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ đang bị treo giò trong trận này.","playerId":"2424d1f5-6aeb-401c-bdb0-f1a0c821c4c4"}]}}
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### F5-PRE-03-0 — Đội UEF Điện - Điện tử gửi revision 2, 6 cầu thủ.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Chọn cầu thủ bằng nút Xuất phát/Dự bị → Gửi đội hình.
- **Mong đợi:** Lưu phiên bản gửi hợp lệ của đội nhà; trọng tài nhận đúng phiên bản.
- **Thực tế:** Đội UEF Điện - Điện tử gửi revision 2, 6 cầu thủ.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json), [base-submitted-0-90d54179-1104-44a6-b0d6-0afc98a53b5d.png](../../output/preparation-audit/base-submitted-0-90d54179-1104-44a6-b0d6-0afc98a53b5d.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-04 — Một đội gửi, đội còn lại chưa gửi

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Sau khi đội nhà gửi, trọng tài đọc cả hai đội.
- **Mong đợi:** Phân biệt một đội đã gửi, đội còn lại chưa gửi.
- **Thực tế:** Một đội gửi, đội còn lại chưa gửi; trọng tài nhận đúng phiên bản.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-05 — Sửa số áo chưa gửi không xuất hiện trong bản chính thức của trọng tài.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Đổi số áo trong form nhưng chưa gửi → trọng tài đọc API chính thức.
- **Mong đợi:** Không dùng chỉnh sửa cục bộ làm danh sách kiểm tra.
- **Thực tế:** Sửa số áo chưa gửi không xuất hiện trong bản chính thức của trọng tài.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-06 — Gửi lại trước hạn tạo revision mới và giữ lịch sử.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Bấm Cập nhật đội hình trước hạn → đối chiếu revision/lịch sử.
- **Mong đợi:** Phiên bản mới tăng đúng một; giữ lịch sử đã gửi.
- **Thực tế:** Gửi lại trước hạn tạo revision mới và giữ lịch sử.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-03-1 — Đội HUTECH Xây dựng gửi revision 1, 6 cầu thủ.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Đội trưởng đội khách phân bổ → Gửi đội hình.
- **Mong đợi:** Đội khách có phiên bản gửi riêng, không ghi đè đội nhà.
- **Thực tế:** Đội HUTECH Xây dựng gửi revision 1, 6 cầu thủ.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json), [base-submitted-1-90d54179-1104-44a6-b0d6-0afc98a53b5d.png](../../output/preparation-audit/base-submitted-1-90d54179-1104-44a6-b0d6-0afc98a53b5d.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-PRE-07 — Cả hai đội gửi hợp lệ

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test, player235@sanco.test (Đội trưởng); referee07@sanco.test (Trọng tài).
- **Bước:** Hai đội gửi → trọng tài tải lại trang Trước trận.
- **Mong đợi:** Có hai danh sách; chưa đến giờ/chưa kiểm tra thì không được bắt đầu.
- **Thực tế:** Cả hai đội gửi hợp lệ; chưa kiểm tra và chưa đến giờ nên chưa được bắt đầu.
- **Bằng chứng:** [base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json](../../output/preparation-audit/base-results-90d54179-1104-44a6-b0d6-0afc98a53b5d.json), [base-both-submitted-90d54179-1104-44a6-b0d6-0afc98a53b5d.png](../../output/preparation-audit/base-both-submitted-90d54179-1104-44a6-b0d6-0afc98a53b5d.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-01 — Hai đội chưa gửi

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Trọng tài mở trước mốc chuẩn bị; đọc hai trạng thái gửi.
- **Mong đợi:** Hai đội chưa gửi; không được xác nhận hoặc bắt đầu.
- **Thực tế:** Hai đội chưa gửi; trọng tài thấy danh sách rỗng, nút bắt đầu khóa.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json), [base-both-unsubmitted-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png](../../output/preparation-audit/base-both-unsubmitted-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-02 — Lưu nháp thật thành công

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Đội trưởng mở form → Lưu nháp; trọng tài tải danh sách.
- **Mong đợi:** Bản nháp lưu thật nhưng không trở thành danh sách chính thức.
- **Thực tế:** Lưu nháp thật thành công; trọng tài vẫn thấy chưa gửi.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json), [base-draft-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png](../../output/preparation-audit/base-draft-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-API-too-few — SQUAD_INVALID [{"code":"SQUAD_TOO_FEW_PLAYERS","message":"Cần ít nhất 4 cầu thủ xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_TOO_FEW_PLAYERS","message":"Cần ít nhất 4 cầu thủ xuất phát."}]
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### RR-API-too-many — SQUAD_INVALID [{"code":"SQUAD_STARTER_LIMIT","message":"Chỉ được tối đa 7 cầu thủ xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_STARTER_LIMIT","message":"Chỉ được tối đa 7 cầu thủ xuất phát."}]
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### RR-API-duplicate — SQUAD_INVALID [{"code":"SQUAD_DUPLICATE_SHIRT","message":"Số áo bị trùng trong đội hình trận.","playerId":"5a018ca8-a521-4f65-9d96-a73cea8ea9c0","field":"jerseyNumber"}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_DUPLICATE_SHIRT","message":"Số áo bị trùng trong đội hình trận.","playerId":"5a018ca8-a521-4f65-9d96-a73cea8ea9c0","field":"jerseyNumber"}]
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### RR-API-no-keeper — SQUAD_INVALID [{"code":"SQUAD_GOALKEEPER_REQUIRED","message":"Cần đúng 1 thủ môn trong đội hình xuất phát."}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_GOALKEEPER_REQUIRED","message":"Cần đúng 1 thủ môn trong đội hình xuất phát."}]
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### RR-API-outside-roster — SQUAD_INVALID [{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ không thuộc roster chính thức của đội trong giải.","playerId":"00000000-0000-4000-8000-000000000001"}]

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Gửi payload sai qua API, giữ expectedRevision hiện hành; đối chiếu revision sau lỗi.
- **Mong đợi:** HTTP 409, có lỗi cụ thể và không ghi đè bản hợp lệ.
- **Thực tế:** SQUAD_INVALID [{"code":"SQUAD_PLAYER_INELIGIBLE","message":"Cầu thủ không thuộc roster chính thức của đội trong giải.","playerId":"00000000-0000-4000-8000-000000000001"}]
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### RR-PRE-03-0 — Đội HUTECH Điện - Điện tử gửi revision 2, 8 cầu thủ.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Chọn cầu thủ bằng nút Xuất phát/Dự bị → Gửi đội hình.
- **Mong đợi:** Lưu phiên bản gửi hợp lệ của đội nhà; trọng tài nhận đúng phiên bản.
- **Thực tế:** Đội HUTECH Điện - Điện tử gửi revision 2, 8 cầu thủ.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json), [base-submitted-0-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png](../../output/preparation-audit/base-submitted-0-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-04 — Một đội gửi, đội còn lại chưa gửi

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Sau khi đội nhà gửi, trọng tài đọc cả hai đội.
- **Mong đợi:** Phân biệt một đội đã gửi, đội còn lại chưa gửi.
- **Thực tế:** Một đội gửi, đội còn lại chưa gửi; trọng tài nhận đúng phiên bản.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-05 — Sửa số áo chưa gửi không xuất hiện trong bản chính thức của trọng tài.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Đổi số áo trong form nhưng chưa gửi → trọng tài đọc API chính thức.
- **Mong đợi:** Không dùng chỉnh sửa cục bộ làm danh sách kiểm tra.
- **Thực tế:** Sửa số áo chưa gửi không xuất hiện trong bản chính thức của trọng tài.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-06 — Gửi lại trước hạn tạo revision mới và giữ lịch sử.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Bấm Cập nhật đội hình trước hạn → đối chiếu revision/lịch sử.
- **Mong đợi:** Phiên bản mới tăng đúng một; giữ lịch sử đã gửi.
- **Thực tế:** Gửi lại trước hạn tạo revision mới và giữ lịch sử.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-03-1 — Đội HUTECH Ngoại ngữ gửi revision 1, 8 cầu thủ.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Đội trưởng đội khách phân bổ → Gửi đội hình.
- **Mong đợi:** Đội khách có phiên bản gửi riêng, không ghi đè đội nhà.
- **Thực tế:** Đội HUTECH Ngoại ngữ gửi revision 1, 8 cầu thủ.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json), [base-submitted-1-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png](../../output/preparation-audit/base-submitted-1-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### RR-PRE-07 — Cả hai đội gửi hợp lệ

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test, player217@sanco.test (Đội trưởng); referee01@sanco.test (Trọng tài).
- **Bước:** Hai đội gửi → trọng tài tải lại trang Trước trận.
- **Mong đợi:** Có hai danh sách; chưa đến giờ/chưa kiểm tra thì không được bắt đầu.
- **Thực tế:** Cả hai đội gửi hợp lệ; chưa kiểm tra và chưa đến giờ nên chưa được bắt đầu.
- **Bằng chứng:** [base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json](../../output/preparation-audit/base-results-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.json), [base-both-submitted-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png](../../output/preparation-audit/base-both-submitted-4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### F5-FIELD-01 — Demo chuẩn bị dùng thời gian backend

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Mở form đội trưởng; trọng tài bấm Demo Đến giờ chuẩn bị; thử gửi API.
- **Mong đợi:** Cùng thời gian backend; form đang mở và API cùng khóa quyền sửa tự do.
- **Thực tế:** Demo chuẩn bị dùng thời gian backend; đội trưởng đang mở form tự khóa, API gửi tùy ý bị từ chối.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json), [field-captain-locked.png](../../output/preparation-audit/field-captain-locked.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-02 — Cầu thủ chưa kiểm tra có trạng thái Chưa kiểm tra

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Mở bảng điểm danh sau mốc chuẩn bị.
- **Mong đợi:** Chưa kiểm tra là trạng thái riêng, không mặc định vắng.
- **Thực tế:** Cầu thủ chưa kiểm tra có trạng thái Chưa kiểm tra; không mặc định vắng.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json), [field-unchecked.png](../../output/preparation-audit/field-unchecked.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-03 — Yêu cầu có tên, lý do và hạn

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Điểm danh vắng một cầu thủ → Yêu cầu điều chỉnh → mở form đội trưởng.
- **Mong đợi:** Hiển thị tên, lý do và hạn; đội trưởng có quyền xử lý đúng yêu cầu.
- **Thực tế:** Yêu cầu có tên, lý do và hạn; đội trưởng nhận đồng bộ và được mở quyền điều chỉnh.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json), [field-correction-request.png](../../output/preparation-audit/field-correction-request.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-04 — Gửi sai không tiêu thụ yêu cầu cập nhật.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Trong yêu cầu mở, gửi danh sách rỗng qua API.
- **Mong đợi:** Backend từ chối; yêu cầu vẫn còn để sửa và gửi hợp lệ.
- **Thực tế:** Gửi sai không tiêu thụ yêu cầu cập nhật.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-05 — Dữ liệu thay đổi phải kiểm tra lại.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Đổi số áo cầu thủ đã kiểm tra → gửi cập nhật → đọc fieldChecks.
- **Mong đợi:** Xóa kiểm tra của thông tin đã thay đổi; phải kiểm tra lại.
- **Thực tế:** Dữ liệu thay đổi phải kiểm tra lại.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-06 — Một yêu cầu chỉ cho gửi thành công một lần

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Sau lần gửi cập nhật thành công, thử gửi lại cùng yêu cầu.
- **Mong đợi:** Khóa lại; không được sử dụng yêu cầu thành công lần thứ hai.
- **Thực tế:** Một yêu cầu chỉ cho gửi thành công một lần; sau gửi form khóa lại.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-07 — Hai đội được xác nhận riêng

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Kiểm tra toàn bộ danh sách hai đội, xác nhận từng đội riêng.
- **Mong đợi:** Hai đội được xác nhận; trước kickoff vẫn không được bắt đầu.
- **Thực tế:** Hai đội được xác nhận riêng; chưa đến kickoff nên vẫn không được bắt đầu.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json), [field-both-approved.png](../../output/preparation-audit/field-both-approved.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-08 — Demo kickoff chỉ đổi thời gian

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Trọng tài bấm Demo Đến giờ thi đấu.
- **Mong đợi:** Chỉ mở điều kiện thời gian; không tự bắt đầu hoặc xác nhận cầu thủ.
- **Thực tế:** Demo kickoff chỉ đổi thời gian; hai đội đã kiểm tra hợp lệ mới được mở nút bắt đầu.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-FIELD-09 — Bắt đầu trận thật chỉ sau khi hai đội đã kiểm tra và đến giờ.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player307@sanco.test; referee07@sanco.test.
- **Bước:** Khi hai đội hợp lệ và đến giờ, bấm Bắt đầu trận.
- **Mong đợi:** Chuyển IN_PROGRESS/FIRST_HALF qua thao tác trọng tài chính.
- **Thực tế:** Bắt đầu trận thật chỉ sau khi hai đội đã kiểm tra và đến giờ.
- **Bằng chứng:** [field-results.json](../../output/preparation-audit/field-results.json), [field-started.png](../../output/preparation-audit/field-started.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-01 — Chưa kiểm tra không được xác nhận đủ điều kiện.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Tại mốc chuẩn bị, gọi xác nhận khi chưa kiểm tra.
- **Mong đợi:** Từ chối FIELD_CHECK_INCOMPLETE.
- **Thực tế:** Chưa kiểm tra không được xác nhận đủ điều kiện.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-02 — Đã kiểm tra đầy đủ

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Điểm danh 3 người hợp lệ trên tối thiểu 4; gọi xác nhận.
- **Mong đợi:** Từ chối FIELD_CHECK_INSUFFICIENT.
- **Thực tế:** Đã kiểm tra đầy đủ; đội nhà chỉ 3/4 người hợp lệ, không được xác nhận.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-03 — Đã đối chiếu backend sau khi UI hoàn thành: KEEP_WAIT, danh sách khóa.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Yêu cầu điều chỉnh; đội trưởng chọn Giữ nguyên và chờ cầu thủ.
- **Mong đợi:** Lưu KEEP_WAIT, khóa danh sách; chưa đủ điều kiện ra sân.
- **Thực tế:** Đã đối chiếu backend sau khi UI hoàn thành: KEEP_WAIT, danh sách khóa.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json), [wait-captain-committed.png](../../output/preparation-audit/wait-captain-committed.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-04 — Kickoff khóa gửi/sửa, thiếu tối thiểu nên không được bắt đầu.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Demo kickoff; thử gửi/sửa danh sách qua API.
- **Mong đợi:** Không mở lại quyền sửa; không được bắt đầu khi chưa đủ tối thiểu.
- **Thực tế:** Kickoff khóa gửi/sửa, thiếu tối thiểu nên không được bắt đầu.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-05 — Hết chờ tại kickoff +15 phút, giữ số người thực tế, không tự xử thua.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Demo Hết thời gian chờ QĐ11 → đọc thời gian và kết quả.
- **Mong đợi:** Hạn chờ = kickoff +15 phút; không tự xử thua hoặc công bố.
- **Thực tế:** Hết chờ tại kickoff +15 phút, giữ số người thực tế, không tự xử thua.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json), [wait-expired-no-auto-result.png](../../output/preparation-audit/wait-expired-no-auto-result.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-06 — Hồ sơ QĐ11 có chứng cứ điểm danh được chuyển BTC.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** Bấm Ghi nhận QĐ11 và chuyển BTC.
- **Mong đợi:** Lưu chứng cứ quân số/điểm danh tại hạn; chuyển hồ sơ hành chính.
- **Thực tế:** Hồ sơ QĐ11 có chứng cứ điểm danh được chuyển BTC.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json), [wait-qd11-reported.png](../../output/preparation-audit/wait-qd11-reported.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-WAIT-07 — BTC quản lý giải nhận đúng hồ sơ và chứng cứ.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** player181@sanco.test; referee01@sanco.test; BTC quản lý HUTECH.
- **Bước:** BTC mở giải và đọc hồ sơ hành chính của trận.
- **Mong đợi:** BTC nhận đúng hồ sơ, chứng cứ và chính sách.
- **Thực tế:** BTC quản lý giải nhận đúng hồ sơ và chứng cứ.
- **Bằng chứng:** [wait-results.json](../../output/preparation-audit/wait-results.json), [wait-btc-administration.json](../../output/preparation-audit/wait-btc-administration.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-LATE-01 — Yêu cầu nộp bổ sung mở đúng quyền

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test (Cao Thắng Điện - Điện tử); referee07@sanco.test.
- **Bước:** Mở form có thủ môn chưa lưu; trọng tài yêu cầu nộp bổ sung; gửi thử danh sách rỗng.
- **Mong đợi:** Nhận quyền mới ngay khi giữ form mở; gửi sai không tiêu thụ lượt.
- **Thực tế:** Yêu cầu nộp bổ sung mở đúng quyền; gửi sai không tiêu thụ lượt.
- **Bằng chứng:** [late-results.json](../../output/preparation-audit/late-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-LATE-02 — Nộp bổ sung thành công đúng một lượt

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test (Cao Thắng Điện - Điện tử); referee07@sanco.test.
- **Bước:** Phân bổ 5 người theo điều lệ → Gửi đội hình → xác nhận nộp bổ sung → thử gửi lần hai.
- **Mong đợi:** Một lần thành công, request COMPLETED; không tự gửi lại.
- **Thực tế:** Nộp bổ sung thành công đúng một lượt; form và API khóa gửi lại.
- **Bằng chứng:** [late-results.json](../../output/preparation-audit/late-results.json), [late-submitted-locked.png](../../output/preparation-audit/late-submitted-locked.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-LATE-03 — Đội có 4 người hợp lệ trên tối thiểu 3

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test (Cao Thắng Điện - Điện tử); referee07@sanco.test.
- **Bước:** Điểm danh 4/5 có mặt, 1 vắng; yêu cầu xử lý; đội trưởng cam kết đá thiếu; trọng tài xác nhận.
- **Mong đợi:** 4 người >= tối thiểu 3; chấp nhận thiếu người và xác nhận riêng đội, không ép đủ 5.
- **Thực tế:** Đội có 4 người hợp lệ trên tối thiểu 3; cam kết đá thiếu, trọng tài xác nhận riêng đội đó, không chờ đủ 5.
- **Bằng chứng:** [late-results.json](../../output/preparation-audit/late-results.json), [late-keep-short.png](../../output/preparation-audit/late-keep-short.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-LATE-04 — Hết chuẩn bị, đội chưa phản hồi không được coi đã gửi hoặc đủ điều kiện.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test (Cao Thắng Điện - Điện tử); referee07@sanco.test.
- **Bước:** Đội còn lại có yêu cầu bổ sung nhưng không phản hồi; Demo kickoff.
- **Mong đợi:** Chưa nộp vẫn là chưa nộp; không tự coi đủ điều kiện.
- **Thực tế:** Hết chuẩn bị, đội chưa phản hồi không được coi đã gửi hoặc đủ điều kiện.
- **Bằng chứng:** [late-results.json](../../output/preparation-audit/late-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-COMMIT-01 — Trọng tài tạo yêu cầu mới hợp lệ sau cam kết, mở đúng quyền sửa trước kickoff.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Trong thời gian chuẩn bị, ghi vấn đề mới rồi trọng tài tạo yêu cầu điều chỉnh mới sau cam kết.
- **Mong đợi:** Chỉ yêu cầu hợp lệ của trọng tài mới mở lại quyền sửa; xóa khóa/cam kết cũ của yêu cầu trước.
- **Thực tế:** Trọng tài tạo yêu cầu mới hợp lệ sau cam kết, mở đúng quyền sửa trước kickoff.
- **Bằng chứng:** [commitment-results.json](../../output/preparation-audit/commitment-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-COMMIT-02 — MISMATCH không thể cam kết giữ nguyên để bỏ qua lỗi bắt buộc.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Ghi MISMATCH và gửi KEEP qua API; quan sát form đội trưởng.
- **Mong đợi:** Không hiển thị lựa chọn KEEP và backend từ chối lỗi bắt buộc.
- **Thực tế:** MISMATCH không thể cam kết giữ nguyên để bỏ qua lỗi bắt buộc.
- **Bằng chứng:** [commitment-results.json](../../output/preparation-audit/commitment-results.json), [commit-mismatch-blocked.png](../../output/preparation-audit/commit-mismatch-blocked.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-COMMIT-03 — INELIGIBLE không thể dùng KEEP để vượt qua kiểm tra tại sân.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Ghi INELIGIBLE tại sân rồi thử KEEP.
- **Mong đợi:** Không cho dùng cam kết để vượt kiểm tra tư cách thực tế.
- **Thực tế:** INELIGIBLE không thể dùng KEEP để vượt qua kiểm tra tại sân.
- **Bằng chứng:** [commitment-results.json](../../output/preparation-audit/commitment-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-COMMIT-04 — Sau xác nhận, giữ KEEP_SHORT và lockedAt

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Sau xác minh lại vấn đề, đội trưởng KEEP_SHORT; trọng tài xác nhận.
- **Mong đợi:** Giữ responseChoice và lockedAt sau phê duyệt; hiển thị phản hồi cho trọng tài.
- **Thực tế:** Sau xác nhận, giữ KEEP_SHORT và lockedAt; trọng tài xem được phản hồi cam kết.
- **Bằng chứng:** [commitment-results.json](../../output/preparation-audit/commitment-results.json), [commit-kept-after-approval.png](../../output/preparation-audit/commit-kept-after-approval.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-COMMIT-05 — Sau kickoff không được tạo yêu cầu chỉnh sửa mới.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Demo kickoff rồi gọi REQUEST_CHANGES.
- **Mong đợi:** Từ chối SQUAD_MATCH_LOCKED; không mở yêu cầu sau giờ đấu.
- **Thực tế:** Sau kickoff không được tạo yêu cầu chỉnh sửa mới.
- **Bằng chứng:** [commitment-results.json](../../output/preparation-audit/commitment-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-REPLACE-01 — Hoàng Xuân Bình quay về chưa xếp

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Trọng tài yêu cầu thay người → loại người vắng → chọn người mới Dự bị → chuyển Xuất phát → gửi cập nhật.
- **Mong đợi:** Dùng phiên bản mới, giữ lịch sử và kiểm tra lại người mới trước xác nhận.
- **Thực tế:** Hoàng Xuân Bình quay về chưa xếp; Hồ Xuân Bình được chọn Dự bị, chuyển Xuất phát và gửi bản mới hợp lệ.
- **Bằng chứng:** [replacement-results.json](../../output/preparation-audit/replacement-results.json), [replacement-submitted.png](../../output/preparation-audit/replacement-submitted.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-REPLACE-02 — Cầu thủ mới chưa kiểm tra nên backend từ chối xác nhận.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Gọi APPROVE khi cầu thủ mới chưa được kiểm tra.
- **Mong đợi:** Backend từ chối FIELD_CHECK_INCOMPLETE.
- **Thực tế:** Cầu thủ mới chưa kiểm tra nên backend từ chối xác nhận.
- **Bằng chứng:** [replacement-results.json](../../output/preparation-audit/replacement-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### F5-REPLACE-03 — Trọng tài nhận phiên bản mới, kiểm tra cầu thủ thay thế và xác nhận lại.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain30@sanco.test; referee07@sanco.test.
- **Bước:** Kiểm tra người mới có mặt hợp lệ → xác nhận lại.
- **Mong đợi:** Dùng phiên bản mới, giữ lịch sử và kiểm tra lại người mới trước xác nhận.
- **Thực tế:** Trọng tài nhận phiên bản mới, kiểm tra cầu thủ thay thế và xác nhận lại.
- **Bằng chứng:** [replacement-results.json](../../output/preparation-audit/replacement-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-GATE-01 — Có lịch nhưng chưa phân công trọng tài: nút khóa và API từ chối, không bỏ qua phân công.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Trận đã có lịch công bố, chưa có phân công trọng tài; đội thuộc tài khoản đội trưởng đang dùng.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Tình nguyện – HUTECH Kinh tế; Bảng A · Lượt 1 · Vòng 3; ID `6e94446e-9ce2-4077-997c-fe80133615c9`.
- **Actor:** player235@sanco.test.
- **Bước:** Mở Lịch đội, quan sát nút chưa phân công qua các lần tải lại; gọi GET workspace cùng đội.
- **Mong đợi:** Không bật nút trong lúc tải lại; API từ chối SQUAD_REFEREE_ASSIGNMENT_REQUIRED.
- **Thực tế:** Có lịch nhưng chưa phân công trọng tài: nút khóa và API từ chối, không bỏ qua phân công.
- **Bằng chứng:** [gate-results.json](../../output/preparation-audit/gate-results.json), [scheduled-not-assigned.png](../../output/preparation-audit/scheduled-not-assigned.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx).

### IUH-BAN-LOCK — Phạm Hoàng An nằm trong nhóm Không đủ điều kiện, không có nút phân bổ

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông; IUH Cơ khí – IUH Tình nguyện; Bảng A · Lượt 1 · Vòng 2; ID `5fa094a2-edd7-4534-9111-a5f0bc26b508`.
- **Actor:** player019@sanco.test.
- **Bước:** Mở form hiện hữu; cuộn đến nhóm Không đủ điều kiện; đối chiếu roster/revision và kiểm tra không có nút phân bổ.
- **Mong đợi:** Cầu thủ đang có án nằm trong nhóm khóa, không xuất hiện trong lựa chọn đã gửi hợp lệ.
- **Thực tế:** Phạm Hoàng An nằm trong nhóm Không đủ điều kiện, không có nút phân bổ; lý do: Cầu thủ đang bị treo giò trong trận này. Thẻ đỏ trực tiếp · Án 1 trận · Trận phát sinh: 048260a7-a6ef-4342-9618-401d462241f1 · Phạm vi: giải đấu
- **Bằng chứng:** [suspension-lock-result.json](../../output/preparation-audit/suspension-lock-result.json), [suspension-existing-locked.png](../../output/preparation-audit/suspension-existing-locked.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx).

### FINAL-LATE-05 — Sau sửa kiểu SQL: ghi lịch sử hết hạn và hồ sơ không nộp thành công, không dùng QĐ11.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** referee07@sanco.test.
- **Bước:** Sau kickoff, ghi nhận quá hạn và chuyển BTC; đối chiếu hồ sơ/lịch sử hết hạn.
- **Mong đợi:** Lập LINEUP_NOT_SUBMITTED riêng, không dùng QĐ11 và không cho nộp muộn.
- **Thực tế:** Sau sửa kiểu SQL: ghi lịch sử hết hạn và hồ sơ không nộp thành công, không dùng QĐ11.
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json), [late-no-show-retest.png](../../output/preparation-audit/late-no-show-retest.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FINAL-KO-01 — Giải sân 11 lấy ngưỡng 11/7, cả hai đội chưa nộp

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Trọng tài/đội trưởng/BTC tương ứng trong từng ca.
- **Bước:** Trọng tài mở trận loại trực tiếp đã qua giờ đấu.
- **Mong đợi:** Đọc đúng giới hạn 11/7 và trạng thái hai đội chưa nộp.
- **Thực tế:** Giải sân 11 lấy ngưỡng 11/7, cả hai đội chưa nộp; không được bắt đầu.
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json), [ko-expired-both-unsubmitted.png](../../output/preparation-audit/ko-expired-both-unsubmitted.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FINAL-KO-02 — Demo từ chối quay về mốc đã qua theo giờ thực: DEMO_TIME_CANNOT_REWIND

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Trọng tài/đội trưởng/BTC tương ứng trong từng ca.
- **Bước:** Thử Demo về mốc lập đội hình của lịch đã qua giờ thực.
- **Mong đợi:** Không quay lùi mốc đã qua.
- **Thực tế:** Demo từ chối quay về mốc đã qua theo giờ thực: DEMO_TIME_CANNOT_REWIND
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FINAL-KO-03 — Đội trưởng không được gửi đội hình sau giờ thi đấu qua cả form và API.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Trọng tài/đội trưởng/BTC tương ứng trong từng ca.
- **Bước:** Đội trưởng mở form hết hạn; thử gửi trực tiếp qua API.
- **Mong đợi:** Form/API đều từ chối gửi sau kickoff.
- **Thực tế:** Đội trưởng không được gửi đội hình sau giờ thi đấu qua cả form và API.
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json), [ko-captain-expired.png](../../output/preparation-audit/ko-captain-expired.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FINAL-KO-04 — Cả hai đội không nộp được ghi nhận thành hồ sơ, không tự đặt 0–3 cho mỗi đội.

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Trọng tài/đội trưởng/BTC tương ứng trong từng ca.
- **Bước:** Trọng tài ghi nhận cả hai đội chưa nộp.
- **Mong đợi:** Tạo hồ sơ có bothTeamsUnsubmitted; không tự chọn đội thắng.
- **Thực tế:** Cả hai đội không nộp được ghi nhận thành hồ sơ, không tự đặt 0–3 cho mỗi đội.
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json), [ko-both-no-show-case.png](../../output/preparation-audit/ko-both-no-show-case.png).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FINAL-KO-05 — BTC không được tự chọn đội thua: LINEUP_BOTH_TEAMS_NO_SHOW

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Dùng roster, lịch, phân công và điều lệ đã công bố của trận hiện hữu; không sửa điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Trọng tài/đội trưởng/BTC tương ứng trong từng ca.
- **Bước:** BTC thử FORFEIT một đội từ hồ sơ cả hai chưa nộp.
- **Mong đợi:** Backend từ chối, không suy diễn tỷ số hoặc đội thắng.
- **Thực tế:** BTC không được tự chọn đội thua: LINEUP_BOTH_TEAMS_NO_SHOW
- **Bằng chứng:** [final-results.json](../../output/preparation-audit/final-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong phạm vi ca này sau kiểm thử lại.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### FIX-API-position-null — Backend từ chối vị trí trống

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Đội chưa gửi, trước hạn; roster và số lượng hợp lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain44@sanco.test.
- **Bước:** Giữ danh sách đúng giới hạn, đổi vị trí một cầu thủ thành null/ALIEN, gọi PUT submit=true.
- **Mong đợi:** Từ chối SQUAD_POSITION_REQUIRED hoặc SQUAD_POSITION_INVALID; revision giữ nguyên.
- **Thực tế:** HTTP 409; SQUAD_POSITION_REQUIRED
- **Bằng chứng:** [api-before-fix.json](../../output/preparation-audit/api-before-fix.json), [api-position-retest.json](../../output/preparation-audit/api-position-retest.json).
- **Nguyên nhân/giới hạn:** Trước sửa backend bỏ kiểm tra vị trí; sau sửa từ chối đúng.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### FIX-API-position-ALIEN — Backend từ chối vị trí không hợp lệ

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Đội chưa gửi, trước hạn; roster và số lượng hợp lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain44@sanco.test.
- **Bước:** Giữ danh sách đúng giới hạn, đổi vị trí một cầu thủ thành null/ALIEN, gọi PUT submit=true.
- **Mong đợi:** Từ chối SQUAD_POSITION_REQUIRED hoặc SQUAD_POSITION_INVALID; revision giữ nguyên.
- **Thực tế:** HTTP 409; SQUAD_POSITION_INVALID
- **Bằng chứng:** [api-before-fix.json](../../output/preparation-audit/api-before-fix.json), [api-position-retest.json](../../output/preparation-audit/api-position-retest.json).
- **Nguyên nhân/giới hạn:** Trước sửa backend bỏ kiểm tra vị trí; sau sửa từ chối đúng.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### API-BENCH-LIMIT — Backend từ chối SQUAD_BENCH_LIMIT, không tăng revision.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Trước hạn cập nhật, có bản đã gửi hợp lệ; lấy giới hạn từ rules của chính trận.
- **Giải/trận:** Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông; IUH Cơ khí – IUH Tình nguyện; Bảng A · Lượt 1 · Vòng 2; ID `5fa094a2-edd7-4534-9111-a5f0bc26b508`.
- **Actor:** player019@sanco.test.
- **Bước:** Gửi payload vượt dự bị/trống số áo/số 100 trong cấu hình UNIQUE_1_99, dùng revision hiện hành.
- **Mong đợi:** Backend trả 409 với nguyên nhân đúng; không tăng phiên bản hoặc mở quyền đã hết hạn.
- **Thực tế:** Backend từ chối SQUAD_BENCH_LIMIT, không tăng revision.
- **Bằng chứng:** [boundary-api-results.json](../../output/preparation-audit/boundary-api-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong ca đã thực hiện.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### API-SHIRT-REQUIRED — Backend từ chối SQUAD_SHIRT_REQUIRED, không tăng revision.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Trước hạn cập nhật, có bản đã gửi hợp lệ; lấy giới hạn từ rules của chính trận.
- **Giải/trận:** Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông; IUH Cơ khí – IUH Tình nguyện; Bảng A · Lượt 1 · Vòng 2; ID `5fa094a2-edd7-4534-9111-a5f0bc26b508`.
- **Actor:** player019@sanco.test.
- **Bước:** Gửi payload vượt dự bị/trống số áo/số 100 trong cấu hình UNIQUE_1_99, dùng revision hiện hành.
- **Mong đợi:** Backend trả 409 với nguyên nhân đúng; không tăng phiên bản hoặc mở quyền đã hết hạn.
- **Thực tế:** Backend từ chối SQUAD_SHIRT_REQUIRED, không tăng revision.
- **Bằng chứng:** [boundary-api-results.json](../../output/preparation-audit/boundary-api-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong ca đã thực hiện.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### API-SHIRT-RANGE — Backend từ chối SQUAD_SHIRT_INVALID, không tăng revision.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Trước hạn cập nhật, có bản đã gửi hợp lệ; lấy giới hạn từ rules của chính trận.
- **Giải/trận:** Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông; IUH Cơ khí – IUH Tình nguyện; Bảng A · Lượt 1 · Vòng 2; ID `5fa094a2-edd7-4534-9111-a5f0bc26b508`.
- **Actor:** player019@sanco.test.
- **Bước:** Gửi payload vượt dự bị/trống số áo/số 100 trong cấu hình UNIQUE_1_99, dùng revision hiện hành.
- **Mong đợi:** Backend trả 409 với nguyên nhân đúng; không tăng phiên bản hoặc mở quyền đã hết hạn.
- **Thực tế:** Backend từ chối SQUAD_SHIRT_INVALID, không tăng revision.
- **Bằng chứng:** [boundary-api-results.json](../../output/preparation-audit/boundary-api-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong ca đã thực hiện.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### API-EXPIRED-GRANT — Đội chưa nộp không được dùng quyền bổ sung đã hết hạn sau kickoff, dù payload đầy đủ.

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Sau kickoff, yêu cầu nộp bổ sung đã EXPIRED.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** captain44@sanco.test.
- **Bước:** Gửi danh sách đầy đủ qua PUT với revision hiện hành.
- **Mong đợi:** Backend trả 409 với nguyên nhân đúng; không tăng phiên bản hoặc mở quyền đã hết hạn.
- **Thực tế:** Đội chưa nộp không được dùng quyền bổ sung đã hết hạn sau kickoff, dù payload đầy đủ.
- **Bằng chứng:** [boundary-api-results.json](../../output/preparation-audit/boundary-api-results.json).
- **Nguyên nhân/giới hạn:** Không còn lỗi trong ca đã thực hiện.
- **Source cần xem/sửa:** [matchSquadValidation.ts](../../services/match-service/src/services/matchSquadValidation.ts).

### AUTH-API-before-preparation — Trọng tài chưa được điểm danh trước mốc chuẩn bị

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Đang trước thời điểm chuẩn bị theo điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** referee07@sanco.test.
- **Bước:** Gọi PUT field-check PRESENT_VALID.
- **Mong đợi:** 409 SQUAD_FIELD_CHECK_NOT_OPEN.
- **Thực tế:** HTTP 409 SQUAD_FIELD_CHECK_NOT_OPEN
- **Bằng chứng:** [api-before-fix.json](../../output/preparation-audit/api-before-fix.json).
- **Nguyên nhân/giới hạn:** Backend thực thi quyền/thời gian, không chỉ dựa vào UI.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### AUTH-API-wrong-captain — Đội trưởng không được gửi cho đội đối thủ

- **Trạng thái:** PASS. **Mức:** API.
- **Điều kiện đầu:** Tài khoản có vai trò Đội trưởng nhưng không sở hữu đội được ghi.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** player235@sanco.test.
- **Bước:** Gọi PUT submit=true vào đội đối thủ.
- **Mong đợi:** 403 FORBIDDEN.
- **Thực tế:** HTTP 403 FORBIDDEN
- **Bằng chứng:** [api-before-fix.json](../../output/preparation-audit/api-before-fix.json).
- **Nguyên nhân/giới hạn:** Backend thực thi quyền/thời gian, không chỉ dựa vào UI.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### RR-BTC-FORFEIT — BTC xử lý QĐ11, công bố tỷ số và đồng bộ BXH

- **Trạng thái:** PASS. **Mức:** UI+API.
- **Điều kiện đầu:** Đội nhà 3/4 người hợp lệ tại hạn; đội khách đã kiểm tra, đủ điều kiện; hồ sơ QĐ11 đã tạo; điều lệ có tỷ số xử thua.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** BTC quản lý HUTECH (tài khoản trong inventory).
- **Bước:** BTC → Bước 7 → Hồ sơ cần xử lý → hồ sơ QĐ11 → FORFEIT → nhập căn cứ/lý do → Xác nhận quyết định → Ghi quyết định.
- **Mong đợi:** Áp dụng tỷ số từ điều lệ, công nhận theo thẩm quyền BTC, đồng bộ kết quả/BXH.
- **Thực tế:** 0–3 APPROVED; HUTECH Ngoại ngữ played=1, won=1, goalsFor=3, points=3; HUTECH Điện - Điện tử lost=1, goalsAgainst=3.
- **Bằng chứng:** [btc-qd11-queue.png](../../output/preparation-audit/btc-qd11-queue.png), [btc-qd11-official.png](../../output/preparation-audit/btc-qd11-official.png), [btc-forfeit-evidence.json](../../output/preparation-audit/btc-forfeit-evidence.json).
- **Nguyên nhân/giới hạn:** Không tự công bố tại thời điểm đồng hồ về 0; quyết định được ghi bởi BTC.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### BAN-A — Phát sinh án mới rồi mở đội hình trận sau chưa gửi

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Trận trước cũ đã bắt đầu nhưng thiếu fieldChecks; ghi thẻ mới trả EVENT_PLAYER_NOT_PRESENT. Không thêm điểm danh giả hoặc nới kiểm tra để vượt gate.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Trận trước cũ đã bắt đầu nhưng thiếu fieldChecks; ghi thẻ mới trả EVENT_PLAYER_NOT_PRESENT. Không thêm điểm danh giả hoặc nới kiểm tra để vượt gate.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### BAN-B — Đã gửi trận sau rồi phát sinh án mới ở trận trước

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã chuẩn bị trận sau và thử ghi thẻ ở trận trước; HTTP 409 EVENT_PLAYER_NOT_PRESENT. Chưa hoàn thành E2E tạo án mới → công nhận trận trước → nhận thông báo → gửi lại trận sau.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Đã chuẩn bị trận sau và thử ghi thẻ ở trận trước; HTTP 409 EVENT_PLAYER_NOT_PRESENT. Chưa hoàn thành E2E tạo án mới → công nhận trận trước → nhận thông báo → gửi lại trận sau.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### BAN-C — Án mới phát sinh trong thời gian chuẩn bị hoặc sau kickoff

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Không có chuỗi trận hiện hữu có điểm danh cũ đầy đủ và có thể phát sinh án mới hợp lệ cho ca này; không gọi trực tiếp DB để tạo án.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Không có chuỗi trận hiện hữu có điểm danh cũ đầy đủ và có thể phát sinh án mới hợp lệ cho ca này; không gọi trực tiếp DB để tạo án.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### CARD-01 — Một vàng chưa đủ ngưỡng

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Projection có unit test; chưa tạo thẻ mới qua UI do EVENT_PLAYER_NOT_PRESENT.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Projection có unit test; chưa tạo thẻ mới qua UI do EVENT_PLAYER_NOT_PRESENT.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-02 — Vàng tích lũy đạt ngưỡng

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Chưa hoàn thành nhiều trận có fieldChecks hợp lệ để phát sinh đủ số thẻ theo điều lệ.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Chưa hoàn thành nhiều trận có fieldChecks hợp lệ để phát sinh đủ số thẻ theo điều lệ.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-03 — Hai vàng trong cùng trận

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Có dữ liệu án hai vàng cũ; API đã chặn chọn người đang bị án ở trận sau. Chưa tái tạo trọn chuỗi hai vàng mới → công bố bằng UI.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Có dữ liệu án hai vàng cũ; API đã chặn chọn người đang bị án ở trận sau. Chưa tái tạo trọn chuỗi hai vàng mới → công bố bằng UI.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-04 — Đỏ trực tiếp mới

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Thử UI bị backend từ chối vì thiếu dữ liệu điểm danh tại sân của trận cũ.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Thử UI bị backend từ chối vì thiếu dữ liệu điểm danh tại sân của trận cũ.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### CARD-05 — Án nhiều trận theo điều lệ

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Điều lệ hiện tại dùng 1 trận; không đổi điều lệ hoặc tự cấp quyết định nhiều trận chỉ để vượt ca.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Điều lệ hiện tại dùng 1 trận; không đổi điều lệ hoặc tự cấp quyết định nhiều trận chỉ để vượt ca.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-06 — Cầu thủ hoàn thành án qua các trận công nhận

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; TDC Điện - Điện tử – UEF Điện - Điện tử; Bảng A · Lượt 1 · Vòng 1; ID `81a95a3c-6b00-48a4-b970-5f7707c9425c`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Chưa thi đấu/công nhận trọn các trận kế tiếp phù hợp để hoàn thành án trong phiên này.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Chưa thi đấu/công nhận trọn các trận kế tiếp phù hợp để hoàn thành án trong phiên này.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-07 — Chuyển án vòng bảng sang knockout

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Nhánh knockout của giải hiện chưa xác định đủ đội; nhiều trận vòng bảng cũ chưa hoàn tất. Không tự điền đội đi tiếp.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Nhánh knockout của giải hiện chưa xác định đủ đội; nhiều trận vòng bảng cũ chưa hoàn tất. Không tự điền đội đi tiếp.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### CARD-08 — BTC điều chỉnh/hủy án theo quyết định hợp lệ

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Dự kiến: phát sinh thẻ qua trận trước → kết thúc và công nhận → mở/đối chiếu trận sau.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Chưa có quyết định hợp lệ để thực hiện ca; chưa xác minh bằng UI luồng thay đổi/hủy án thủ công.
- **Bằng chứng:** [legacy-card-blocked.json](../../output/preparation-audit/legacy-card-blocked.json).
- **Nguyên nhân/giới hạn:** Chưa có quyết định hợp lệ để thực hiện ca; chưa xác minh bằng UI luồng thay đổi/hủy án thủ công.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### SYNC-BAN — Thông báo tự động và bỏ xác nhận khi án mới làm đội hình đã gửi mất hiệu lực

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã bổ sung pipeline và 3 unit test; chưa có E2E tạo án mới qua UI vì điểm chặn dữ liệu trận trước. Không đánh dấu PASS từ source/unit.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã bổ sung pipeline và 3 unit test; chưa có E2E tạo án mới qua UI vì điểm chặn dữ liệu trận trước. Không đánh dấu PASS từ source/unit.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### KEEP-BAN — Không được KEEP để vượt lỗi tư cách mới

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Backend đã kiểm tra lại validateSquad khi KEEP, nhưng ca án mới sau khi gửi đang bị chặn nên chưa thực hiện E2E riêng.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Backend đã kiểm tra lại validateSquad khi KEEP, nhưng ca án mới sau khi gửi đang bị chặn nên chưa thực hiện E2E riêng.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### MIN-ARRIVE — Thiếu tối thiểu rồi cầu thủ đến trước hết 15 phút, xác nhận và bắt đầu ngay

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã dùng trận RR cho nhánh hết hạn → BTC xử thua. Chưa có trận chuẩn bị thứ hai đủ điều kiện, không tái sử dụng/hoàn nguyên kết quả chính thức để tạo nhánh đối nghịch.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã dùng trận RR cho nhánh hết hạn → BTC xử thua. Chưa có trận chuẩn bị thứ hai đủ điều kiện, không tái sử dụng/hoàn nguyên kết quả chính thức để tạo nhánh đối nghịch.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### BOTH-SHORT — Cả hai đội thiếu người thực tế, báo cáo và BTC xử lý

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** HUTECH Campus League – Sân 7; HUTECH Điện - Điện tử – HUTECH Ngoại ngữ; Bảng A · Lượt 1 · Vòng 3; ID `4c7905c8-b2fa-4b95-a8b2-b8808ebbb8b6`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã thử một đội thiếu và cả hai đội chưa nộp ở KO; chưa thực hiện nhánh cả hai có danh sách nhưng cùng thiếu người thực tế.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã thử một đội thiếu và cả hai đội chưa nộp ở KO; chưa thực hiện nhánh cả hai có danh sách nhưng cùng thiếu người thực tế.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### KO-FULL — Luồng đầy đủ chuẩn bị, gửi và kiểm tra trước hạn ở sân 11

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** UEH Cúp Đoàn kết – Sân 11; UEH Kinh tế – UEH Công nghệ thông tin; Vòng 1 · Trận 2; ID `98dcf0a7-95ef-477b-9bee-993f86eeaab6`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Lịch đã qua giờ thực; Demo bị từ chối quay lùi; không đổi lịch hoặc tạo fixture mới.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Lịch đã qua giờ thực; Demo bị từ chối quay lùi; không đổi lịch hoặc tạo fixture mới.
- **Source cần xem/sửa:** [matchDemoTimeService.ts](../../services/match-service/src/services/matchDemoTimeService.ts).

### KO-ADVANCE — Đội đi tiếp và chuẩn bị trận knockout mới

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Nhánh chưa đủ nguồn kết quả/đội; không tự công bố các trận khác để làm ngắn quy trình.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Nhánh chưa đủ nguồn kết quả/đội; không tự công bố các trận khác để làm ngắn quy trình.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### NO-SHOW-FORFEIT — BTC xử thua do không nộp danh sách

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Thiếu noLineupForfeitPolicy được công bố. Chỉ ghi hồ sơ; không lấy chính sách QĐ11 thay cho quy định riêng này.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Thiếu noLineupForfeitPolicy được công bố. Chỉ ghi hồ sơ; không lấy chính sách QĐ11 thay cho quy định riêng này.
- **Source cần xem/sửa:** [matchAdministrationRepository.ts](../../services/match-service/src/repositories/matchAdministrationRepository.ts).

### DEMO-WRONG-ORDER — Ma trận toàn bộ tổ hợp bấm sai thứ tự Demo

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã thử mốc chuẩn bị/kickoff/wait, tắt bật và mốc đã qua; chưa chạy toàn bộ hoán vị trạng thái/đăng nhập lại cho mọi trận.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã thử mốc chuẩn bị/kickoff/wait, tắt bật và mốc đã qua; chưa chạy toàn bộ hoán vị trạng thái/đăng nhập lại cho mọi trận.
- **Source cần xem/sửa:** [matchDemoTimeService.ts](../../services/match-service/src/services/matchDemoTimeService.ts).

### READINESS-NEW-BAN — Điều kiện thay đổi sau xác nhận, không giữ xác nhận cũ

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; UEF Điện - Điện tử – HUTECH Xây dựng; Bảng A · Lượt 1 · Vòng 3; ID `90d54179-1104-44a6-b0d6-0afc98a53b5d`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Xóa kiểm tra sau thay đổi số áo đã PASS; nhánh tư cách mới sau xác nhận chỉ có unit/source do BAN-B bị chặn.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Xóa kiểm tra sau thay đổi số áo đã PASS; nhánh tư cách mới sau xác nhận chỉ có unit/source do BAN-B bị chặn.
- **Source cần xem/sửa:** [squadDisciplineRevalidation.ts](../../services/match-service/src/services/squadDisciplineRevalidation.ts).

### SHORT-START — Bắt đầu khi một đội đã chấp nhận đá thiếu nhưng vẫn đủ tối thiểu

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã xác nhận riêng đội KEEP_SHORT đủ tối thiểu. Trong fixture này đội còn lại không nộp, nên chưa chạy nhánh bắt đầu với cả hai đủ điều kiện và một đội đá thiếu.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã xác nhận riêng đội KEEP_SHORT đủ tối thiểu. Trong fixture này đội còn lại không nộp, nên chưa chạy nhánh bắt đầu với cả hai đủ điều kiện và một đội đá thiếu.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

### PENDING-KICKOFF — Yêu cầu điều chỉnh danh sách chưa hoàn tất khi đến kickoff

- **Trạng thái:** BLOCKED. **Mức:** Chưa nghiệm thu E2E; đối chiếu source/API/dữ liệu như mô tả.
- **Điều kiện đầu:** Cần đúng chuỗi dữ liệu/điều lệ hợp lệ, không reset hoặc thay điều lệ.
- **Giải/trận:** Cúp Giao lưu Sinh viên – Futsal Thành phố; HCMCT Điện - Điện tử – Cao Thắng Điện - Điện tử; Bảng B · Lượt 1 · Vòng 3; ID `f5f1859b-b4d8-49c4-9fcc-03564e071dd8`.
- **Actor:** Đội trưởng, Trọng tài chính, BTC theo phạm vi ca.
- **Bước:** Thực hiện nhánh tương ứng khi có đủ dữ liệu và quyền hiện hành.
- **Mong đợi:** Luồng phải nhất quán giữa các actor và được backend kiểm tra lại.
- **Thực tế:** Đã thử quyền bổ sung hết hạn và từ chối tạo yêu cầu mới sau kickoff. Chưa thực hiện riêng ca CHANGES_REQUESTED chưa phản hồi tại thời điểm kickoff; không lấy hai ca kia thay thế.
- **Bằng chứng:** [inventory.json](../../output/preparation-audit/inventory.json).
- **Nguyên nhân/giới hạn:** Đã thử quyền bổ sung hết hạn và từ chối tạo yêu cầu mới sau kickoff. Chưa thực hiện riêng ca CHANGES_REQUESTED chưa phản hồi tại thời điểm kickoff; không lấy hai ca kia thay thế.
- **Source cần xem/sửa:** [matchSquadService.ts](../../services/match-service/src/services/matchSquadService.ts).

## 6. Trạng thái lưu cuối và đối chiếu database

Xem [database-after.json](../../output/preparation-audit/database-after.json): matches, squads, lineups, fieldChecks, lịch sử, yêu cầu bổ sung, hồ sơ, kết quả và thông báo thật. Các lần đọc ở database khác nhau không phải snapshot nguyên tử xuyên service.

- F5: trận UEF Điện - Điện tử – HUTECH Xây dựng đã bắt đầu qua UI sau kiểm tra hợp lệ; lịch sử các bản nháp/gửi/điều chỉnh được giữ. Đồng hồ Futsal được dừng tính giờ qua API hiện có sau phiên QA để tiếp tục demo.
- RR: HUTECH Điện - Điện tử – HUTECH Ngoại ngữ được BTC quyết định xử thua **0–3**, kết quả APPROVED/nguồn ADMINISTRATIVE và BXH đã đồng bộ. Đây là dữ liệu thật, không rollback quyết định.
- LATE: Cao Thắng Điện - Điện tử đã nộp bổ sung và kiểm chứng KEEP_SHORT. Sau yêu cầu tiếp theo đã thay người, gửi phiên bản mới và được kiểm tra lại; HCMCT Điện - Điện tử không nộp, grant được EXPIRED, hồ sơ LINEUP_NOT_SUBMITTED chuyển BTC; chưa tự có kết quả.
- KO: hồ sơ cả hai chưa nộp có bothTeamsUnsubmitted; thử tự xử thua một đội bị chặn. Chưa thay quy định để xử lý.
- LEGACY: không ghi được thẻ thử mới; giữ nguyên các sự kiện có trước. Đồng hồ đã được tiếp tục trong lúc thử và dừng lại qua API; thời gian đã phát sinh không bị tua lùi/xóa lịch sử.
- Đối chiếu Demo của các trận ngoài tập kiểm thử trong snapshot trước/sau: xem unrelatedDemoChanges trong bằng chứng DB; không kết luận về mọi bảng/dữ liệu ngoài tập đã kiểm tra.

## 7. Điều kiện để nghiệm thu tiếp

1. Cần chuỗi ít nhất hai trận có thể tác nghiệp đúng quyền, có điểm danh từ đầu và trận kế tiếp đủ lịch/phân công; thực hiện lại BAN-A/B/C, không sửa DB trận cũ để giả điểm danh.
2. Cần nguồn kết quả vòng bảng đầy đủ và đội đi tiếp thực tế để thử chuyển án, chuẩn bị trận knockout, nhánh xử thua ảnh hưởng đội đi tiếp.
3. Các ca nhiều trận/hủy án/no-lineup forfeit phải có căn cứ điều lệ/quyết định hợp lệ tương ứng. Không tự bổ sung quy tắc.
4. Chạy riêng nhánh cầu thủ đến đủ tối thiểu trước hết 15 phút, cả hai thiếu thực tế và toàn bộ hoán vị Demo còn thiếu. MISMATCH/INELIGIBLE đã được chạy riêng trong COMMIT-02/03.
5. Hai kiểm thử bộ lập lịch FAIL trong hồi quy rộng vẫn cần xử lý theo phạm vi riêng.

## 8. Nguồn nghiệp vụ và script tái kiểm tra

Đã đối chiếu [baseline](../MATCH_OPERATION_BASELINE.md), [quy tắc](../MATCH_RULES_MATRIX.md), [báo cáo hạn đội hình](./MATCH_LINEUP_DEADLINE_REPORT.md), [Prompt 1–3A](./MATCH_OPERATION_PROMPT_01_03A_REPORT.md), schema/database, API và bản điều lệ áp dụng đọc trong workspace từng trận. Các hướng dẫn demo cũ là lịch sử, không lấy kết quả cũ làm PASS cho đợt này.

Script thao tác nằm trong output (không phải route/component runtime): [base UI](../../output/preparation-base-ui.cjs), [field UI](../../output/preparation-field-ui.cjs), [wait](../../output/preparation-wait-ui.cjs), [BTC](../../output/preparation-btc-ui.cjs), [late](../../output/preparation-late-ui.cjs), [final](../../output/preparation-final-ui.cjs). **Không chạy lại nguyên trạng các script ghi trên fixture đã hoàn tất**: các script có điều kiện đầu và một số fixture đã qua thời hạn hoặc có kết quả chính thức. Chọn dữ liệu hiện hữu phù hợp và giữ nguyên quy trình.
