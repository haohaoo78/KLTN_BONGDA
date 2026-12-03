# Hoàn thiện giao diện điều hành trận đấu của trọng tài

Ngày kiểm tra: 29/11/2026. Môi trường chính thức: Docker, http://localhost:5173.

## 1. Phạm vi và kết quả triển khai

Chỉnh trực tiếp route `/referee/matches/:matchId/operation`. Không tạo route hoặc workspace song song. Không thay đổi backend, migration, RBAC, state machine, thuật toán tính tỷ số/kỷ luật hoặc quy trình công nhận kết quả trong đợt chỉnh này.

- Bảng tỷ số nền đen, tên hai đội, hiệp, đồng hồ và trạng thái đồng bộ; cố định dưới header khi cuộn.
- Điều khiển trận chính thức ngay dưới bảng tỷ số. Nhóm Demo hiện có nằm trong vùng thu gọn riêng, vẫn dùng API và điều kiện cũ.
- Hai panel đội có nhận diện xanh/đỏ; các nút bàn thắng, thay người, thẻ vàng, thẻ đỏ và nhóm sự kiện khác. Tìm theo tên/số áo, phân nhóm đang trên sân, dự bị, đã thay ra, rời sân tạm thời và truất quyền.
- Chọn cầu thủ trực tiếp bằng ô có tên, số áo, trạng thái và thủ môn; không phải chọn lại đội ở form tạo sự kiện. Form sửa vẫn giữ khả năng hiệu chỉnh đội theo chức năng trước đó.
- Thay người chọn đồng thời cầu thủ ra/vào, có xác nhận màu đỏ/xanh. Nút lưu khóa khi thiếu lựa chọn hoặc không hợp lệ. Tiếp tục dùng thao tác thay người nguyên tử hiện có ở backend.
- Thẻ vàng thứ hai có hành động riêng; cầu thủ bị truất quyền không xuất hiện trong danh sách ghi bàn, quay lại sân hoặc thay vào. Bổ sung người sau truất quyền chỉ mở theo đúng luật và điều kiện được backend cung cấp.
- Timeline phía dưới có bộ lọc đội, hiệp và loại sự kiện; hiển thị số áo, cầu thủ liên quan, tỷ số sau bàn thắng, ghi chú, phạm vi nội bộ và thao tác sửa/hủy có lý do.
- Giữ phần trước trận, sau trận, luân lưu, điều lệ, tổ trọng tài và các handler nghiệp vụ hiện có.
- Cập nhật nhỏ màn hình đội hình: nhận lại eligibility của roster khi làm mới trong lúc đang chỉnh; giữ lựa chọn chưa lưu. Đội hình đã gửi nhưng không còn hợp lệ hiển thị yêu cầu cập nhật thay vì báo đã hoàn tất.

## 2. File thay đổi trong đợt này

Các thay đổi khác đang có trong working tree thuộc các đợt trước, không phải danh sách bên dưới.

| File | Nội dung |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Tên màn hình điều hành trận ở header trọng tài |
| [RefereeOperationPage.tsx](../../apps/web-client/src/components/referee/RefereeOperationPage.tsx) | Ghép panel, form chọn cầu thủ, bảng tỷ số và timeline vào route hiện có |
| [RefereeTeamPanel.tsx](../../apps/web-client/src/components/referee/RefereeTeamPanel.tsx) | Panel đội, thao tác sự kiện và bộ chọn cầu thủ |
| [RefereeEventTimeline.tsx](../../apps/web-client/src/components/referee/RefereeEventTimeline.tsx) | Timeline và bộ lọc |
| [refereeEventPresentation.ts](../../apps/web-client/src/components/referee/refereeEventPresentation.ts) | Ánh xạ trạng thái và tập cầu thủ hợp lệ từ dữ liệu hiện có |
| [referee-operation.css](../../apps/web-client/src/components/referee/referee-operation.css) | CSS riêng cho màn hình điều hành, responsive, modal và scoreboard |
| [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx) | Làm mới eligibility và nhãn đội hình đã gửi nhưng không hợp lệ |
| [refereePortal.test.cjs](../../apps/web-client/scripts/refereePortal.test.cjs) | Cập nhật kiểm thử UI và bổ sung kiểm tra tập cầu thủ/khóa thao tác |
| [Báo cáo này](./REFEREE_OPERATION_UI_VERIFICATION.md) | Bằng chứng, giới hạn và ảnh |

## 3. Kiểm thử tự động và build

| Kiểm tra | Kết quả |
| --- | --- |
| `corepack pnpm --filter @sfl/web-client typecheck` | PASS, exit 0 |
| `node --test apps/web-client/scripts/refereePortal.test.cjs` | 41/41 PASS, không bỏ qua |
| Match events workflow, match squad, clock workflow và clock timing của match-service | 38/38 PASS, không bỏ qua |
| `node --test services/match-service/tests/competitionProjection.test.cjs` | 10/10 PASS, không bỏ qua |
| Docker build web-client | PASS; còn cảnh báo Vite về bundle lớn hơn 500 kB |
| Cập nhật container web-client với `--no-deps --no-build` sau khi build | PASS; container Up, cổng 5173 → 80 |

Tổng cộng 89 ca kiểm thử tự động đạt. Đây là các bộ kiểm thử liên quan, không phải toàn bộ kiểm thử hệ thống. Không rebuild backend hoặc chạy migration trong đợt này.

Bundle cuối đã phục vụ trên Docker: `index-_01tQRHz.js`, CSS `index-DqRNTzDr.css`. Runtime xác nhận scoreboard có nền `rgb(20,20,20)`, vị trí sticky `86px`.

## 4. Kiểm thử runtime trên giao diện thật

Dùng tài khoản trọng tài kiểm thử đã có, ở trận `46a0b576-4159-4be0-96a8-c7612e2b5606`: HUTECH Kinh tế – HUTECH Điện - Điện tử, giải HUTECH Campus League – Sân 7 (C_RR). Không tác động trận IUH người dùng đang thao tác, giải D_E2E hoặc trận dành riêng cho email thật.

Trước kiểm tra: trận IN_PROGRESS, FIRST_HALF, clock version 1; 36 dòng đội hình; một sự kiện chấn thương có sẵn; chưa có kết quả/biên bản. Đồng hồ hiệp một đã chạy quá thời lượng thông thường trước đợt này; không reset hoặc tự kết thúc hiệp.

| Thao tác trên UI | Bằng chứng/kết quả |
| --- | --- |
| Bàn thắng mỗi đội, phản lưới nhà, bàn thắng phạt đền | POST 201, tổng tỷ số thử 1–3 đúng đội hưởng bàn |
| Thẻ vàng, thẻ vàng thứ hai cùng cầu thủ | POST 201, cầu thủ chuyển sang truất quyền |
| Thẻ đỏ trực tiếp đội còn lại | POST 201, cầu thủ không còn trong tập được thi đấu |
| Thay người | UI chọn cả người ra/vào; POST 201, backend ghi cặp OUT/IN; thiếu một lựa chọn thì không lưu được |
| Rời sân tạm thời, quay lại sân | POST 201, nhóm cầu thủ cập nhật tương ứng |
| Chấn thương, sự cố nội bộ CREW | POST 201, lưu đúng nội dung và phạm vi |
| Chỉnh sửa bàn thắng đã ghi | PUT 200, có lý do và sự kiện thay thế; giữ phase/clock version |
| Bộ lọc timeline sau hoàn nguyên | Chọn đội khách: 0 dòng; chọn chấn thương hai đội: 1 dòng, đúng dữ liệu gốc |
| Hủy các sự kiện thử | DELETE 204 qua UI, nhập lý do, giữ lịch sử audit |

Đã tạo 12 thao tác sự kiện thử (thay người sinh thêm sự kiện IN nguyên tử), sửa một sự kiện rồi hủy toàn bộ qua chức năng chính thức. Không ghi trực tiếp database và không xóa cứng lịch sử.

### Đồng bộ và phân quyền

- EventSource `/api/matches/:id/stream` nhận được `match-update` sau khi ghi sự cố. Guest live-state không chứa sự cố CREW. Tỷ số thử 1–3 phản ánh đúng trên nguồn dữ liệu công khai.
- Đã đăng nhập luân phiên Admin, BTC, Viewer, cầu thủ và đội trưởng; so sánh API public live-state với Guest và trọng tài: cùng IN_PROGRESS, tỷ số 0–0 sau hoàn nguyên, cùng sự kiện gốc và 36 dòng đội hình. Đây là đối chiếu API giữa actor, không phải kiểm tra đầy đủ mọi màn hình UI của từng actor.
- Trọng tài được phân công đọc referee-context 200; tài khoản đội trưởng truy cập cùng nguồn nội bộ nhận 403.
- Backend từ chối yêu cầu quay lại sân của cầu thủ đã bị truất quyền và thay cầu thủ đã bị truất quyền: 409 `EVENT_CHAIN_INVALID`. Không chỉ dựa vào việc ẩn nút ở frontend.

### Kỷ luật và điều kiện trận kế tiếp

- Khi thẻ thử còn hiệu lực, API squad của trận kế tiếp `fdc8b6c8-9f01-42eb-a922-5aa72b5d81d6` trả Vũ Đình An `eligible=false`, lý do đang bị treo giò.
- Sau khi hủy thẻ thử theo workflow, cầu thủ trở về `eligible=true`, không còn lý do treo giò ở trận đó.
- Đối chiếu source và unit tests: projection kỷ luật, phục hồi sau hủy sự kiện và xét điều kiện đội hình dùng nguồn chính thức hiện có; không tạo bộ tính kỷ luật riêng ở frontend.

## 5. Bảo toàn dữ liệu sau kiểm tra

Đối chiếu snapshot trước/sau:

| Dữ liệu | Sau kiểm tra |
| --- | --- |
| ID sự kiện còn hiệu lực | Trùng ban đầu; chỉ còn 1 chấn thương gốc `501e8254-9469-406a-aa57-efac1b7df90c` |
| Trạng thái trận | IN_PROGRESS, không đổi |
| Phase/clock version | FIRST_HALF / 1, không đổi; đồng hồ vẫn chạy theo thời gian thật |
| Đội hình | Trùng snapshot ban đầu |
| Kết quả chính thức và biên bản | Trùng snapshot ban đầu |
| Án treo giò thử ở trận kế tiếp | Đã hết hiệu lực sau hủy sự kiện |

Lịch sử audit vẫn ghi nhận các thao tác kiểm thử, sửa và hủy; đây không phải khôi phục bằng reset database.

## 6. Responsive và ảnh

Đo DOM khi đổi viewport: 1440 px → hai cột 528 px; 768 px → hai cột 343 px; 390 px → một cột 324 px. Trong ba lần đo, `scrollWidth <= innerWidth`, không phát hiện tràn ngang. Công cụ trình duyệt tự thay đổi viewport khi chụp nên các số đo này không thay thế kiểm thử trên thiết bị thật; ảnh mobile bị cắt không được dùng làm bằng chứng.

Ảnh runtime desktop (công cụ chụp có thể để thừa vùng canvas trống):

- [Tổng thể điều hành](../ui-ux/referee-operation/desktop.png)
- [Ghi bàn](../ui-ux/referee-operation/goal.png)
- [Thẻ vàng](../ui-ux/referee-operation/yellow-card.png)
- [Thẻ đỏ](../ui-ux/referee-operation/red-card.png)
- [Thay người](../ui-ux/referee-operation/substitution.png)

Các ảnh form cuối được mở/chọn cầu thủ rồi hủy, không tạo thêm sự kiện sau bước hoàn nguyên.

## 7. Giới hạn và chưa kiểm chứng

- Chưa chạy trường hợp bổ sung người sau truất quyền trên một trận futsal thật; trận kiểm tra là sân 7, điều lệ thiếu người đến hết trận. UI giữ khóa đúng dữ liệu luật; điều kiện futsal được kiểm tra bằng unit tests liên quan, không tuyên bố runtime PASS.
- Đội hình trận kế tiếp đang DRAFT revision 0. Đã kiểm chứng eligibility bị ảnh hưởng, chưa chạy trường hợp một đội hình kế tiếp đã SUBMITTED bị thẻ mới làm mất hiệu lực. Phần nhãn và refresh được kiểm tra qua source/typecheck.
- Không bắt đầu/kết thúc hiệp, kết thúc trận hoặc công nhận kết quả trên trận kiểm tra này để giữ nguyên trạng thái người dùng có thể tiếp tục vận hành. Logic đồng hồ được kiểm tra bằng các unit tests, không thay cho một lượt chuyển hiệp runtime trong đợt này.
- Chưa kiểm tra trực quan đầy đủ các actor, mạng chập chờn, tất cả thiết bị mobile, hiệp phụ/luân lưu, hồ sơ sau trận và tiêu thụ án treo giò qua một trận mới hoàn tất.
- API lineup hiện không cung cấp cờ đội trưởng cho panel này; không tự gán nhãn đội trưởng. Có hiển thị thủ môn từ dữ liệu thực.
- Chỉ có mô tả tham chiếu trong yêu cầu, không có ảnh mẫu đủ để đối chiếu pixel.

Kết quả xác nhận phần UI và các workflow sự kiện nêu trên đã hoạt động với phạm vi bằng chứng tương ứng; không suy ra hệ thống đã hoàn thiện 100% hoặc production-ready.

## 8. Điều chỉnh theo phản hồi về nhận thẻ và bổ sung người (29/11/2026)

- Form thẻ vàng giữ cầu thủ đang trên sân đã có một thẻ trong danh sách, có nhãn số thẻ. Khi chọn người đó, tiêu đề/cảnh báo đổi sang thẻ vàng thứ hai và payload gửi `SECOND_YELLOW_CARD` qua API hiện có. Không gửi một `YELLOW_CARD` thông thường rồi dựa vào backend đoán ý.
- Form thẻ vàng, vàng thứ hai và đỏ chỉ liệt kê cầu thủ đang trên sân theo projection trận. Đây là phạm vi chọn của UI này, không sửa quy tắc xử phạt hoặc capability backend.
- Với điều lệ cho bổ sung người sau truất quyền, thao tác từ cầu thủ bị truất quyền hoặc nút Thay người khi chỉ có một vị trí cần bổ sung điền cố định người bị truất quyền. Form chỉ còn bộ chọn cầu thủ vào. Vẫn có lối chuyển sang thay cầu thủ khác đang trên sân.
- Khi nhiều vị trí cần bổ sung, có thể mở từ từng dòng cầu thủ bị truất quyền để xác định đúng người. Form bổ sung chung vẫn cho chọn vị trí khi chưa có người được chỉ định.
- Điều lệ buộc thiếu người đến hết trận vẫn không cho thay trực tiếp cầu thủ bị truất quyền. Không rút ngắn thời gian chờ bổ sung của luật futsal bằng thay đổi UI.
- File cập nhật: `refereeEventPresentation.ts`, `RefereeTeamPanel.tsx`, `RefereeOperationPage.tsx`, `refereePortal.test.cjs` và báo cáo này. Không đổi backend hoặc dữ liệu luật.
- Typecheck PASS. Bộ `refereePortal.test.cjs` sau phản hồi đạt 43/43, bao gồm kiểm tra payload thẻ vàng thứ hai và cặp người vào/người bị truất quyền cố định. Các kiểm tra payload trong bộ này dùng test harness, không phải thao tác ghi dữ liệu runtime.
- Đã rebuild và cập nhật riêng web-client trên Docker; bundle mới `/assets/index-BEo-vgaS.js` được xác nhận trên trang thật. Cảnh báo bundle lớn của Vite vẫn còn.
- Runtime sau cập nhật trên cùng trận C_RR: form vàng và đỏ đều có đúng 7 cầu thủ đang trên sân, không có dự bị. Ghi một thẻ vàng thử qua UI, mở lại nút Thẻ vàng: Vũ Đình An vẫn hiện với nhãn `1 thẻ vàng`; chọn người đó thì tiêu đề đổi thành `Ghi nhận thẻ vàng thứ hai · truất quyền` và hiện tên trong cảnh báo. Hủy form, hủy thẻ thử qua chức năng đính chính có lý do; timeline trở về chỉ 1 sự kiện gốc, không còn sự kiện thử. Chưa gửi thẻ thứ hai thật trong lượt kiểm tra bổ sung này.
- Luồng thay thế cố định được kiểm tra bằng component/API harness; chưa có kiểm chứng runtime dương tính futsal mới. Trả lại phiên trình duyệt về tài khoản đội trưởng ban đầu sau khi kiểm tra.
