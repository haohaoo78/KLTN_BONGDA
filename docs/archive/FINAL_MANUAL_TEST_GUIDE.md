# Hướng dẫn kiểm thử lại hệ thống SÂN CỎ

Môi trường duy nhất: http://localhost:5173. Theo dõi tiến độ tại [báo cáo tổng thể](./FINAL_SYSTEM_TEST_REPORT.md). Hướng dẫn đang được cập nhật theo từng nhóm; không coi các bước chưa chạy là đã đạt.

## An toàn dữ liệu và tài khoản

- Giữ nguyên D_E2E đã kết thúc: `c52e31d8-9641-41af-92f1-5e8e895c40e1`.
- Không tác động trận email thật `6e94446e-9ce2-4077-997c-fe80133615c9` hoặc trận IUH người dùng đang làm.
- Tài khoản demo: `btc04@sanco.test` quản lý HUTECH; `btc07@sanco.test` quản lý UEH; `referee03@sanco.test` trọng tài trận knockout UEH; `referee01@sanco.test` trọng tài trận kiểm thử HUTECH; `admin01@sanco.test`, `viewer01@sanco.test` cho kiểm tra quyền. Đối chiếu tài khoản Captain/Player với [danh sách demo](./SYSTEM_TEST_ACCOUNTS.csv) và đội thực tế trước khi ghi dữ liệu.
- Mật khẩu demo dùng mật khẩu local đã được cung cấp trong phiên; không lưu lại credential vào repository theo quy định dự án. Không dùng mật khẩu tài khoản email thật trong tài liệu này. Không reset mật khẩu chỉ để thực hiện kiểm thử.
- Trình duyệt dùng chung cookie: đổi tài khoản ở một tab có thể đổi phiên của tab còn lại sau khi làm mới. Muốn kiểm thử hai người độc lập cần hai browser context/profile thực sự tách cookie.

## 1. Knockout hòa (KO-01)

URL: http://localhost:5173/referee/matches/0b2d2ead-f3b4-4847-b6ca-be95a8b79c56/operation

Giải UEH Cúp Đoàn kết – Sân 11, UEH Tình nguyện – UEH Ngoại ngữ. Tài khoản referee03. Fixture có luật PENALTIES_ONLY, không đổi sang hiệp phụ để thử.

1. Trận này đã VERIFIED: hòa 0–0, UEH Tình nguyện thắng luân lưu 3–0; biên bản APPROVED. Chỉ dùng để đối chiếu kết quả, không chạy lại hay hủy kết quả để test. Các bước dưới mô tả luồng đã thực hiện, chỉ áp dụng cho fixture khác còn hợp lệ.
2. Hết giờ nghỉ bằng Demo nếu cần, chờ đồng bộ; bấm bắt đầu hiệp tiếp theo.
3. Giữ hòa bằng diễn biến thực tế của ca thử; dùng Demo hết hiệp, rồi bấm kết thúc hiệp chính thức.
4. Theo các nút backend cho phép để vào luân lưu; chọn đội đá trước, người đủ điều kiện và thủ môn.
5. Ghi từng lượt sút, kiểm tra hệ thống đổi lượt, chu kỳ cầu thủ và xác định winner. Không nhập kết quả tổng thay thế diễn biến từng quả.
6. Kết thúc theo nút chính thức, hoàn thiện biên bản và xác nhận bằng đúng thẩm quyền. Mở Guest xem tỷ số trận và luân lưu tách riêng; đối chiếu đội thắng ở nhánh kế tiếp.

## 2. Hồ sơ sự cố BTC (CASE-01)

URL: http://localhost:5173/btc?section=managedTournaments&manageTournament=c55c2048-4920-4d98-999c-f4735694f1bd

Tài khoản btc04. Chọn bước Điều hành giải đấu → trận HUTECH Kinh tế – HUTECH Điện - Điện tử → Sự cố & quyết định.

1. Tìm hồ sơ có mô tả bắt đầu `Kiểm thử hoàn thiện: hồ sơ sự cố`. Không tạo lại nếu đã tồn tại.
2. Sau bản sửa, danh sách phải tải đúng sau nút Tải lại và sau khi tạo hồ sơ, dù match status không đổi.
3. Chọn hồ sơ → Đóng hồ sơ; nhập căn cứ và lý do đầy đủ. Xác nhận quyết định.
4. Kiểm tra hồ sơ đã xử lý, lịch sử có action DISMISS, match status/tỷ số không đổi. Tải lại để xác nhận dữ liệu được lưu.

## 3. Thẻ vàng thứ hai (DISC-01)

Tài khoản trọng tài có phân công; chỉ dùng trận đã được chọn trong báo cáo.

1. Mở nút Thẻ vàng của đúng đội. Danh sách không trộn hai đội; chỉ hiện người đang trên sân.
2. Ghi một thẻ vàng, mở lại form: người đó vẫn hiện, có nhãn 1 thẻ vàng.
3. Chọn lại: tiêu đề đổi thẻ vàng thứ hai/truất quyền. Lưu và kiểm tra số người trên sân giảm, người bị truất quyền không còn trong danh sách ghi bàn/thay vào.
4. Mở đội hình trận sau bằng Captain đúng đội để kiểm tra eligibility và lý do treo giò. Không đánh đồng roster với đội hình.

Các nhóm tiếp theo sẽ bổ sung sau khi xác định fixture và chạy thực tế; xem tiền điều kiện và trạng thái từng ca trong báo cáo.

## 4. Futsal: bổ sung sau truất quyền (DISC-02)

URL: http://localhost:5173/referee/matches/81a95a3c-6b00-48a4-b970-5f7707c9425c/operation

Tài khoản `referee07@sanco.test`, Cúp Giao lưu Sinh viên – Futsal Thành phố. Hiện trận ở hiệp hai, đã dừng tính giờ; chưa kết thúc hay công nhận kết quả.

1. Dữ liệu đã lưu: #2 Hoàng Gia Châu nhận đỏ ở hiệp một; #3 Huỳnh Gia Châu được bổ sung hợp lệ ở đầu hiệp hai. #2 không được trở lại sân.
2. Đã thử gửi trước khi đủ điều kiện: backend 409 EVENT_CHAIN_INVALID, form sau sửa hiển thị nguyên lý do chưa đủ điều kiện. Thay người mở form với người ra cố định, chỉ chọn dự bị vào.
3. Đã dùng Demo hết hiệp để rút ngắn thời gian chờ. Ở mốc hết hiệp hệ thống chặn ghi thêm event (EVENT_PERIOD_EXPIRED); phải kết thúc hiệp, Demo hết giờ nghỉ, bắt đầu hiệp hai rồi ghi bổ sung bằng nút chính thức. Không sửa phút hoặc luật để bỏ chặn.
4. #2 Võ Minh Bình (đội UEF) đã nhận vàng thứ nhất, vẫn chọn được với nhãn 1 thẻ vàng; lần kế tiếp UI ghi SECOND_YELLOW_CARD và đội còn 4 người. Không tạo lại thẻ cho người đã bị truất quyền.
5. Khi tiếp tục trận, chỉ bổ sung cầu thủ UEF khác sau khi đủ điều kiện theo luật. Không áp quy tắc futsal này cho giải sân 7/11.

## 5. Gửi và kiểm tra lại đội hình khi phát sinh treo giò

Tài khoản đội trưởng `player199@sanco.test` → Lịch của đội → trận HUTECH Ngoại ngữ – HUTECH Kinh tế ngày 02/12/2026. Không chọn trận ngày 04/12 dành riêng cho email.

- Đã gửi thật 7 xuất phát, 11 dự bị, GK Đoàn Bảo An, revision 1; UI báo gửi thành công và đổi nút thành Đã gửi đội hình.
- Trọng tài `referee01@sanco.test` mở [workspace trận](http://localhost:5173/referee/matches/fdc8b6c8-9f01-42eb-a922-5aa72b5d81d6/operation) → Xác nhận đã kiểm tra của HUTECH Kinh tế; API revision 2.
- Sau đó Vũ Đình An bị đỏ ở trận trước `46a0b576-4159-4be0-96a8-c7612e2b5606`. Trận trước đang tạm dừng hiệp hai để đối chiếu, chưa xác nhận kết quả.
- Workspace trận sau đã trả `SQUAD_PLAYER_INELIGIBLE`, `valid=false`, nút kiểm tra bị khóa dù đã có reviewedAt. Nhãn UI được sửa thành “Đã kiểm tra trước đó · đội hình cần cập nhật”. Tiếp tục yêu cầu điều chỉnh, Captain loại cầu thủ treo giò, bố trí người đủ điều kiện và gửi lại; không xóa thẻ hay thay luật để mở khóa.
- Lượt này đã hoàn tất bước điều chỉnh: yêu cầu rev3, Captain gửi lại rev4, trọng tài kiểm tra rev5. Đội HUTECH Kinh tế hiện valid=true, 7 xuất phát + 10 dự bị, Vũ Đình An không còn trong đội hình trận. Cả trận vẫn chưa ready vì đội HUTECH Ngoại ngữ chưa gửi; không suy ra sẵn sàng chỉ từ một đội đã hợp lệ.
