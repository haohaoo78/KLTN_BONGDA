# Phạm vi biên bản và chuyển bước sau công bố phân công

Ngày rà soát: 03/12/2026.

## Kết quả đối chiếu ban đầu

API danh sách trận hiện đã lọc theo `tournamentId` ở route, service và repository. Kiểm tra Docker với TEST 03 trả 26 trận cùng giải; TEST 04 trả 8 trận cùng giải. Không tái hiện dữ liệu trả về lẫn hai giải. Tuy nhiên tab **Biên bản và kết quả** liệt kê cả 26 trận chưa diễn ra, chưa có hồ sơ của TEST 03, gây nhầm với danh sách biên bản.

## Thay đổi

- Tab biên bản tải đủ trang bằng API sẵn có, kiểm tra lại mỗi trận thuộc đúng giải trước khi tải kết quả/biên bản. Trận chưa có hồ sơ và chưa kết thúc được xem ở tab Trận đấu. Trận đã kết thúc còn thiếu biên bản vẫn xuất hiện để BTC theo dõi.
- Khóa component hồ sơ theo giải và tab; ẩn dữ liệu cũ ngay khi đổi phạm vi, bỏ phản hồi bất đồng bộ đã lỗi thời, xóa lựa chọn cũ khi không còn thuộc danh sách.
- Công bố phân công thành công có callback riêng từ bảng công bố qua Bước 6 tới màn hình quản lý giải. Màn hình lấy lại readiness, cập nhật tiến độ, ghi bước hiện tại vào backend và mở Bước 7 khi `canOpenOperations` cho phép. Công bố một phần vẫn tuân theo readiness; không yêu cầu tất cả trận được công bố nếu nghiệp vụ đã cho mở điều hành.
- Lưu nháp, sửa tổ trọng tài hoặc gửi lại email không kích hoạt chuyển bước. Tải lại từ thông báo không được ghi đè bước trong lúc đang hoàn tất công bố. Nếu tải/ghi tiến độ thất bại sau công bố, thông báo phân biệt công bố đã thành công với lỗi cập nhật tiến độ.

Không đổi API, quyền quản lý, điều lệ, dữ liệu trận, hoặc cơ chế gửi thông báo/email. Không reset hay seed dữ liệu.

## Kiểm chứng

- `corepack pnpm --filter @sfl/web-client exec node --test scripts/btcStep7Scope.test.cjs`: 6 kiểm thử hồi quy, bao gồm phản hồi khác giải, chuyển giải khi request còn chạy, lọc hồ sơ thực tế, công bố một phần, readiness chưa cho phép, lưu nháp và notification đến đồng thời.
- Typecheck và build web-client.
- Rebuild/recreate riêng web-client với cấu hình Docker hiện hành; đối chiếu môi trường và container các backend giữ nguyên. Bằng chứng: [web-deploy.json](../../output/btc-step7/web-deploy.json).
- Trình duyệt đăng nhập BTC thật: TEST 03 không có hồ sơ thì hiển thị rỗng; TEST 04 hiển thị 7 trận có hồ sơ/kết quả, không kéo trận chung kết đang thi đấu chưa có hồ sơ vào danh sách. Bằng chứng: [ui.json](../../output/btc-step7/ui.json), [TEST 03](../../output/btc-step7/test03-empty-reports.png), [TEST 04](../../output/btc-step7/test04-reports-scoped.png).

Giới hạn: không thực hiện lại thao tác công bố phân công thật trong lần kiểm tra này vì phát sinh thông báo/email và thay đổi phân công đang được sử dụng. Luồng callback, readiness, lưu bước và chuyển bước được kiểm tra tự động bằng test hồi quy, không coi đó là kiểm thử công bố end-to-end trên Docker.
