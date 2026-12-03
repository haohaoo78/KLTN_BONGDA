# Kiểm thử xuyên suốt giải D_E2E

Cập nhật 29/11/2026. Dùng hệ thống Docker chính thức tại <http://localhost:5173>. Giải cần chọn có ID `c52e31d8-9641-41af-92f1-5e8e895c40e1`, tên **Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt**. Đừng chọn giải có hậu tố “fixture cũ - đã khóa roster”. Tài khoản dùng chung một mật khẩu test lưu trong [credentials.json](../../.local-legacy-config/system-test-data/20261129022327350/credentials.json); không chép mật khẩu vào tài liệu. Đăng xuất trước khi đổi actor hoặc dùng cửa sổ trình duyệt riêng.

## Điểm xuất phát đã xác minh

- Giải mới đang `OPEN_REGISTRATION`; **8 hồ sơ PENDING**, 144/144 lời mời cầu thủ đã `ACCEPTED`. Chưa khóa roster, chưa bốc thăm, chưa có trận. Đây là dữ liệu hiện tại, không phải một vòng đời đã chạy thử.
- Thể thức `GROUP_AND_KNOCKOUT`, sân 7 người, **2 bảng cố định, mỗi bảng 4 đội, 2 đội/bảng đi tiếp**. Dự kiến 12 trận vòng bảng, 2 bán kết và 1 chung kết nếu không có nhánh phát sinh theo quyết định nghiệp vụ. Không có trận tranh hạng ba.
- Thời gian giải 05/02–06/04/2027 theo giờ Việt Nam; kỳ đăng ký đã mở và có thể kết thúc bằng nút **Demo · Hết hạn đăng ký**. Nút Demo chỉ đưa đồng hồ nghiệp vụ qua một mốc; mỗi bước chính thức vẫn phải tự thực hiện và đáp ứng điều kiện backend.
- Tài khoản referee08–referee12 chưa được phân công ở giải D. BTC phải thêm vào đội ngũ, cấu hình vai trò/capability và công bố phân công trước khi tài khoản trọng tài thấy trận.

## Tài khoản dùng khi chuyển vai trò

| Người đăng nhập | Vai trò và việc cần làm |
| --- | --- |
| `btc06@sanco.test` | BTC quản lý giải D_E2E: đóng kỳ đăng ký bằng Demo, duyệt đội, khóa roster, bốc thăm, lịch, trọng tài, điều hành giải, tổng kết. |
| `player325@sanco.test` | Đội trưởng UEF Kinh tế (`team19`); xem hồ sơ đội và chuẩn bị đội hình khi có trận. |
| `player343@sanco.test` | Đội trưởng **hai đội** UEF Ngoại ngữ (`team20`) và UEF Tình nguyện (`team21`); chọn đúng đội trong màn hình trước khi thao tác. |
| `captain31@sanco.test` | Đội trưởng Cao Thắng Kinh tế (`team31`). |
| `captain32@sanco.test` | Đội trưởng Cao Thắng Ngoại ngữ (`team32`). |
| `captain37@sanco.test` | Đội trưởng HITC Ngoại ngữ (`team37`). |
| `captain41@sanco.test` | Đội trưởng TDC Kinh tế (`team41`). |
| `captain45@sanco.test` | Đội trưởng HCMCT Kinh tế (`team45`). |
| `player326@sanco.test` | Cầu thủ mẫu của UEF Kinh tế; kiểm tra giải/lịch của mình. Các đội khác có thể dùng `player344`, `player362`, `player542`, `player560`, `player650`, `player722`, `player794` tương ứng thứ tự bảng trên. |
| `referee08@sanco.test` | Trọng tài mẫu **sau khi** BTC thêm và công bố phân công đúng trận; hiện chưa có quyền tác nghiệp D_E2E. Có thể dùng referee09–referee12 cho các vị trí khác. |
| `viewer01@sanco.test` | Kiểm tra dữ liệu công khai sau khi công bố; không có nút quản lý. |

Tất cả tám đội đã nộp hồ sơ và 18 cầu thủ mỗi đội đã xác nhận lời mời, nên **không cần nộp hồ sơ/lời mời lại** để bắt đầu ca duyệt. Team41 và team45 có hồ sơ `REJECTED`/`WITHDRAWN` ở **giải A_OPEN khác**; chọn đúng D_E2E khi xem tư cách tham gia.

## Thứ tự thao tác đề nghị

1. **BTC06 — chọn giải mới.** Đăng nhập, vào **Giải đấu của tôi**, tìm đúng tên/ID trên và bấm **Quản lý giải đấu**. Xác nhận 8 hồ sơ chờ và cấu hình 2 bảng × 4 đội. Không thao tác trên fixture cũ.
2. **BTC06 — kết thúc kỳ đăng ký.** Trong **Xét duyệt & chốt danh sách**, bấm **Demo · Hết hạn đăng ký** một lần. Tải lại nếu cần; trạng thái cần chuyển sang `REGISTRATION_CLOSED`, còn 8 hồ sơ vẫn `PENDING`. Demo **không** duyệt đội hoặc khóa roster.
3. **BTC06 — duyệt đội.** Mở từng hồ sơ trong mục **Duyệt đội/Xét duyệt đăng ký đội**, kiểm tra 18 cầu thủ đã xác nhận, điều kiện trường và hồ sơ; bấm quyết định **Duyệt** theo thứ tự nộp. Chờ trạng thái đồng bộ của từng hồ sơ thành `APPROVED` trước khi xử lý hồ sơ kế tiếp. Nếu chọn yêu cầu bổ sung/từ chối để kiểm nhánh khác, đội trưởng liên quan phải hoàn thiện/nộp lại và đủ 8 đội được duyệt trước khi chốt; không tự sửa trạng thái database.
4. **Đội trưởng — đối chiếu.** Đăng nhập từng tài khoản ở bảng trên → **Đội bóng của tôi/Giải đấu của đội**, chọn đúng đội và D_E2E, kiểm tra quyết định duyệt và roster. `player343` phải thử chuyển giữa team20 và team21. Không thay đổi roster nếu đang muốn giữ đúng mẫu 8×18.
5. **BTC06 — chốt danh sách.** Quay lại bước 2, kiểm tra đủ 8 đội `APPROVED`, không còn hồ sơ chờ hoặc yêu cầu bổ sung cản chốt; dùng nút **Chốt danh sách/Khóa roster** chính thức. Kiểm tra giải sang `ROSTER_LOCKED`, đội và 18 cầu thủ/đội trong snapshot chính thức. Không dùng Demo để bỏ qua bước này.
6. **BTC06 — bốc thăm.** Ở bước **Bốc thăm & chia bảng**, chọn một phương thức hiện có. Đường nhanh để kiểm thử toàn giải là **Bốc thăm ngẫu nhiên** → tạo phương án → **Kiểm tra kết quả** → **Công bố bảng đấu**. Kiểm tra hai bảng có 4 đội/bảng và quy tắc 2 đội/bảng đi tiếp. Nếu muốn thử **Bốc thăm trực tiếp**, phải cấu hình/công bố lịch buổi lễ; khi nút được phép, bấm **Demo · Đến giờ bốc thăm**, sau đó bấm **Bắt đầu bốc thăm**, thực hiện từng lượt và công bố kết quả. Chỉ chọn một kết quả bốc thăm chính thức cho vòng kiểm thử này.
7. **BTC06 — sơ đồ và fixture.** Ở **Sơ đồ thi đấu**, kiểm tra bảng/nhánh từ kết quả bốc thăm chính thức; dùng thao tác tạo, kiểm tra và **công bố fixture** hiện có. Vòng bảng cần 12 trận; bán kết/chung kết có thể còn vị trí chờ đội đi tiếp. Áp dụng phiên bản điều lệ/quy tắc tác nghiệp cho trận nếu màn hình yêu cầu. Không gán đội thắng vào nhánh bằng tay để giả kết quả.
8. **BTC06 — lập lịch.** Ở **Lập lịch thi đấu**, cấu hình sân/khung giờ nguồn lực nếu thiếu, phân ngày giờ cho các fixture trong khoảng ngày giải, đảm bảo nghỉ tối thiểu theo validator, rồi **kiểm tra** và **công bố lịch**. Sau đó đối chiếu lịch chung theo giải/ngày và lịch của đội trưởng. Những trận knockout chưa xác định đủ đối thủ có thể tiếp tục ở trạng thái chờ entrant.
9. **BTC06 — phân công trọng tài.** Ở **Phân công trọng tài**, thêm `referee08@sanco.test` vào đội ngũ giải D, khai báo chuyên môn sân 7 và vai trò **Trọng tài chính**. Cấu hình vị trí/capability cần thiết, phân công vào trận cụ thể, kiểm tra xung đột/điều kiện rồi **công bố phân công**. Có thể thêm referee09–referee12 cho các vị trí khác. Chỉ sau công bố, đăng nhập referee08 để kiểm tra **Lịch phân công**; trọng tài chưa được giao không thể mở tác nghiệp. Ghi lại ID trận đầu tiên và tài khoản trọng tài chính thực tế để dùng ở các bước sau.
10. **BTC06 — mở điều hành giải khi đủ điều kiện.** Ở bước **Điều hành giải đấu/Quản lý trận**, dùng nút bắt đầu giai đoạn điều hành chính thức nếu UI cho phép. Trạng thái `IN_PROGRESS` phụ thuộc lịch, tổ trọng tài và các điều kiện đã công bố; không suy ra chỉ từ ngày bắt đầu giải.
11. **Hai đội của từng trận — chuẩn bị đội hình.** Từ kết quả bốc thăm/lịch, xác định hai đội của trận đã công bố. Đăng nhập **đúng đội trưởng** từng bên → **Lịch của đội** → trận → **Chuẩn bị đội hình**; chọn cầu thủ đủ điều kiện, đá chính/dự bị, số áo theo roster đã khóa và gửi đội hình. Lặp lại cho cả hai đội. Cầu thủ mẫu có thể đăng nhập để kiểm tra lịch và tình trạng tham gia, nhưng có tên roster **không đồng nghĩa** có tên trong đội hình trận.
12. **Trọng tài được giao — trước trận.** Đăng nhập tài khoản trọng tài chính đã công bố → **Lịch phân công** → trận → **Tác nghiệp → Trước trận**. Kiểm tra hai đội, sân/giờ, tổ trọng tài, đội hình và điều lệ. Nếu cần, bấm **Demo · Đến giờ chuẩn bị**; dùng các nút kiểm tra/xác nhận điều kiện chính thức. Khi đội hình và readiness hợp lệ, bấm **Xác nhận điều kiện bắt đầu trận**. Đến kickoff, bấm **Demo · Đến giờ thi đấu**, sau đó **Bắt đầu trận**. Demo không tự bắt đầu trận.
13. **Trọng tài được giao — điều hành trận.** Trong **Điều hành trận đấu**, ghi bàn/thẻ/thay người/sự cố bằng công cụ chính thức nếu muốn kiểm dữ liệu diễn biến; nhập theo cầu thủ và hiệp hợp lệ. Với mỗi hiệp, dùng **Demo · Hết thời gian hiệp đấu** rồi nút đồng hồ **kết thúc hiệp** chính thức. Ở nghỉ giữa hiệp, dùng **Demo · Hết giờ nghỉ** rồi nút **bắt đầu hiệp tiếp theo**. Kết thúc trận theo đúng đồng hồ và điều lệ; các nút Demo không kết thúc trận hay tạo tỷ số. Vòng loại trực tiếp hòa phải xử lý luân lưu theo cấu hình `PENALTIES_ONLY`, không tự chọn đội thắng.
14. **Trọng tài — biên bản và kết quả.** Sau khi trận `FINISHED`, mở **Sau trận**, đối chiếu diễn biến/tỷ số, hoàn thiện biên bản, lưu nháp nếu cần, rồi **Xác nhận kết quả & biên bản** bằng người có `FINALIZE`; nếu người soạn không có quyền đó thì gửi người xác nhận cuối. Kết quả chỉ thành chính thức sau đúng luồng này. BTC xử lý riêng hồ sơ ngoại lệ nếu phát sinh; không duyệt lại kết quả thường chỉ để hoàn tất checklist.
15. **BTC/đội trưởng — khiếu nại, kháng nghị (nhánh tùy chọn).** Muốn thử gửi khiếu nại, làm **trước khi** bấm **Demo · Hết hạn khiếu nại**. BTC xem và ra quyết định có căn cứ; khi có quyết định đã công bố, bên có quyền mới có thể kháng nghị trong thời hạn. Muốn thử kháng nghị, gửi **trước khi** bấm **Demo · Hết hạn kháng nghị**. Hai nút Demo chỉ đóng cửa sổ thời gian, không tự giải quyết đơn; hồ sơ còn mở có thể chặn bước kết thúc giải.
16. **Lặp 12 trận vòng bảng.** Mỗi trận phải có hai đội hình hợp lệ, đúng trọng tài/capability, kết quả chính thức. Kiểm tra **BXH chỉ tính kết quả chính thức**. Sau khi đủ kết quả bảng, hệ thống xác định 2 đội đứng đầu mỗi bảng theo điều lệ; BTC thực hiện bước chuyển/kiểm tra nhánh knockout được UI cho phép. Xác nhận tổng cộng 4 đội vào bán kết, 4 đội còn lại bị loại. Không dùng tỷ số live hoặc nhập tay đội đi tiếp.
17. **Bán kết và chung kết.** Khi nhánh có entrant chính thức, hoàn thiện lịch/phân công nếu các trận chưa sẵn sàng; lặp các bước đội hình → trọng tài → biên bản → kết quả cho 2 bán kết và chung kết. Kiểm tra sơ đồ cập nhật từ kết quả chính thức. Tổng kết chỉ khi mọi trận/hồ sơ bắt buộc đã xong và backend cho phép; ở **Tổng kết giải đấu**, kiểm tra vô địch, blocker rồi bấm **Kết thúc giải** chính thức. Không có nút “Đến ngày kết thúc giải” vì backend hiện không có gate thời gian tương ứng.

## Mốc kiểm tra sau mỗi giai đoạn

| Sau bước | Cần nhìn thấy |
| --- | --- |
| Đóng đăng ký | `REGISTRATION_CLOSED`, vẫn 8 hồ sơ chờ. |
| Duyệt | 8 `APPROVED`, không còn hồ sơ chờ chặn chốt. |
| Khóa roster | 8 đội chính thức, mỗi đội 18 cầu thủ trong snapshot. |
| Công bố bốc thăm | 2 bảng × 4 đội, 2 suất/bảng; dữ liệu công khai theo điều kiện công bố. |
| Công bố lịch và tổ trọng tài | Trận hiện ở lịch chung, lịch hai đội và lịch trọng tài được giao; quyền tác nghiệp đúng người. |
| Sau mỗi biên bản được xác nhận | Kết quả chính thức, BXH/sơ đồ và dữ liệu các actor đồng bộ. |
| Hết vòng bảng | Chỉ 4 đội vào bán kết theo BXH chính thức. |
| Kết thúc giải | Chung kết có kết quả chính thức, vô địch xác định, không còn blocker mở. |

Nếu một nút bị mờ hoặc API từ chối, đọc lý do trên màn hình và kiểm tra bước trước, quyền tài khoản, thời hạn, phiên bản dữ liệu và hồ sơ còn chờ. **Không** chỉnh database, kết quả, điều lệ hoặc lịch đã công bố để vượt gate. Chưa có bằng chứng runtime rằng toàn bộ 17 bước trên đã hoàn tất; đây là lộ trình kiểm thử thủ công dựa trên trạng thái hiện tại và workflow trong source.
