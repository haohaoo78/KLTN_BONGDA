# Báo cáo follow-up — hạn đội hình và nộp bổ sung

## Đã triển khai trong source

- Đội trưởng có thể gửi nhiều phiên bản hợp lệ trước mốc chuẩn bị. Hạn gửi lần đầu và hạn cập nhật được kiểm tra riêng; cập nhật đội đã gửi không bị chặn chỉ vì hạn gửi lần đầu đã qua.
- Lưu nháp chưa gửi không thay thế phiên bản đã gửi. Mỗi lần gửi thành công tạo revision và timestamp mới; trọng tài đọc phiên bản hiện hành.
- Mốc chuẩn bị khóa quyền chủ động bằng giờ nghiệp vụ của trận và điều lệ. Đội đã gửi được chốt theo revision hiện hành; trọng tài tiếp tục kiểm tra tại sân.
- Đội chưa gửi được trọng tài cấp một quyền nộp bổ sung đến kickoff qua action mở rộng của route review hiện có. Quyền này là duy nhất cho mỗi đội/trận, dùng transaction cùng thao tác lưu đội hình và chỉ bị tiêu thụ sau khi dữ liệu hợp lệ lưu thành công.
- Request và kết quả nộp bổ sung được ghi vào bảng request có version và lịch sử đội hình. Lỗi validation, revision cũ, request trùng hoặc submit đồng thời không tiêu thụ lượt.
- Đến kickoff, backend từ chối mọi submit; trường hợp chưa có danh sách có hồ sơ riêng `LINEUP_NOT_SUBMITTED`, không mở đồng hồ QĐ11. Hai đội cùng chưa gửi được chuyển BTC mà không tự suy diễn đội thua.
- Quyết định xử thua do không nộp danh sách chỉ khả dụng khi có rule riêng `noLineupForfeitPolicy=FORFEIT_0_3` trong supplement đã PUBLISHED và điều lệ cơ sở cho tỷ số 3–0. BTC vẫn phải ghi quyết định; không tự công bố kết quả.
- QĐ11 giữ nguyên nhánh thiếu cầu thủ của đội đã nộp danh sách và mốc chờ 15 phút. Không dùng QĐ11 làm căn cứ cho `LINEUP_NOT_SUBMITTED`.
- Thông báo sau khi gửi/cập nhật được gửi cho tổ trọng tài; request nộp bổ sung gửi cho đội trưởng liên quan; hồ sơ quá hạn gửi thông báo cho hai đội trưởng. Các thao tác cập nhật realtime qua sự kiện trận hiện có.

## Runtime — fixture IUH (đọc, không tác nghiệp)

Fixture mục tiêu là **IUH Ngoại ngữ – IUH Công nghệ thông tin**, 07/12/2026 12:14, Sân 2; lịch và phân công đã công bố. Khi kiểm tra sau triển khai, `matches.status` vẫn `SCHEDULED` và `match_clock_states` chưa có trạng thái đã bắt đầu. Đồng hồ Demo đã được bật trước khi kiểm tra cuối và hiển thị giờ nghiệp vụ 13:20:52 ngày 07/12/2026 — sau kickoff.

Trọng tài UI và DB hiện cho thấy IUH Ngoại ngữ có đội hình revision 2 `SUBMITTED`, đã được kiểm tra; IUH Công nghệ thông tin chưa có đội hình. Lượt đọc BTC ban đầu hiển thị trống cả hai phía, không khớp với trọng tài UI/DB; không dùng lượt đọc cũ đó làm nguồn sự thật. Không thực hiện thay đổi nào lên fixture trong phiên này: không đổi phân công, roster, lịch, đồng hồ Demo, đội hình, hồ sơ sự cố hoặc kết quả.

Supplement tác nghiệp mới nhất là revision 1, `PUBLISHED`; hạn gửi lần đầu và hạn chỉnh sửa đều 5 phút trước kickoff. Không có `noLineupForfeitPolicy=FORFEIT_0_3`; giao diện trọng tài hiển thị nhánh không nộp đội hình, nêu rõ QĐ11 không áp dụng và policy xử thua chưa công bố. Chụp ảnh màn hình trạng thái này; không bấm “Ghi nhận quá hạn”, không tạo case. DB cũng không có request nộp bổ sung hoặc case no-show cho fixture.

Do giờ Demo đã vượt kickoff, không chạy các ca cần trước kickoff trên fixture này. Không thể dùng nó để kiểm tra request nộp bổ sung, xác nhận đội hình của CNTT hoặc cập nhật roster mà không tác động dữ liệu nghiệp vụ hiện có.

## Migration

Migration mới dùng `sfl_schema_migrations.version=35`, sau các migration hiện có 32 (phản hồi), 33 (điểm danh) và 34 (snapshot QĐ11). Đã sao lưu và kiểm tra dump của `sfl_match`, `sfl_scheduling` và `sfl_discipline`; ba migration ledger đều hiện hành trước khi chạy. Đã áp dụng migration 35 trên local DEV/TEST: chỉ thêm bảng request và index hồ sơ; xác nhận bảng mới rỗng và không có case no-show.

Đã build và recreate riêng Match Service/Web Client; Match health và Web HTTP trả 200. Các service/domain khác không bị recreate. Bản sao lưu được giữ ngoài repository trong session storage.

## Kiểm tra source

- Shared build: đạt.
- Match Service build: đạt.
- Web Client typecheck: đạt.
- Test đội hình, quyết định hành chính, Demo milestone và field availability: **38/38 đạt**.
- `git diff --check`: đạt sau cập nhật source và tài liệu.
- Match Service và Web Client Docker build: đạt.
- Runtime UI read-only: đăng nhập trọng tài, mở đúng trận được phân công và kiểm tra trạng thái trước trận. Screenshot nhánh `LINEUP_NOT_SUBMITTED`/QĐ11/policy đã được chụp và đính kèm trong session; không gửi mutation.

## Chưa nghiệm thu

- Chưa chạy 20 ca E2E trên UI; mới xác nhận trạng thái hiện có qua runtime read-only. Các ca thay đổi deadline/submit bị BLOCKED vì Demo đã vượt kickoff và một đội đã có đội hình được trọng tài kiểm tra.
- Chưa có tác vụ tự gửi nhắc sắp hết hạn / mốc chốt nếu người dùng không mở màn hình. Thông báo cho BTC dựa trên hồ sơ và realtime refresh hiện có; chưa có push trực tiếp đến danh sách quản lý giải. Không coi các mục này là PASS.
- Chưa áp dụng policy `FORFEIT_0_3` vào điều lệ giải IUH. Đến khi BTC phê duyệt và công bố rule đó, hệ thống chỉ cho ghi nhận hồ sơ; không cho quyết định xử thua do không nộp đội hình.
- Không sử dụng hoặc lưu thông tin xác thực vào báo cáo.

## Follow-up — đội trưởng điều chỉnh đội hình theo yêu cầu trọng tài

- Khi đội đã nộp đội hình và trọng tài chuyển trạng thái sang `CHANGES_REQUESTED`, đội trưởng có thể sửa danh sách và gửi phiên bản cập nhật trực tiếp trước kickoff; không cần gửi thêm một phản hồi riêng để mở khóa.
- Backend vẫn chỉ cho gửi lại đội hình đã nộp khi đang có yêu cầu điều chỉnh hợp lệ. Cam kết `KEEP_SHORT`/`KEEP_WAIT` tiếp tục khóa chỉnh sửa; sau kickoff mọi quyền cập nhật vẫn bị khóa.
- Đã kiểm tra: Match Service TypeScript compile, test đội hình 16/16 đạt, Web Client typecheck đạt.
- Đây là xác minh source/test; chưa triển khai lại hoặc chạy thao tác ghi trên fixture IUH.
