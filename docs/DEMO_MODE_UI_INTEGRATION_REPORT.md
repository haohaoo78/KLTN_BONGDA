# Quản lý chế độ Demo trên Admin — nghiệm thu LOCAL

Quy trình reset bên dưới là hiện trạng tại thời điểm Prompt 3. Xem [quy trình reset bằng snapshot](./DEMO_SNAPSHOT_RESET_REPORT.md) để vận hành phiên bản hiện tại.

## Cơ chế đã triển khai

Công tắc cũ chỉ đổi cờ giả lập trong Redis, không chuyển database. Sau Prompt 2, cờ quản trị cũ bị tắt theo thiết kế. Công tắc mới gửi một trong ba hành động cố định qua PUT /api/users/system-demo. HTTP 202 chỉ có nghĩa đã nhận; chỉ host công bố thành công khi CLI kết thúc.

- Auth kiểm phiên, vai trò Admin, trạng thái tài khoản hiện tại, UUID được chỉ định theo từng mode, origin và mã thao tác riêng trên host. Reset yêu cầu thêm cụm RESET DEMO.
- Auth ký yêu cầu với ID, actor, action, mode, epoch và hạn 60 giây. Dispatcher kiểm lại chữ ký, nhận mỗi ID một lần và chỉ gọi CLI với tham số cố định. CLI dùng khóa Prompt 2 rồi xác minh lại mode, epoch và hạn dùng. Không có Docker socket, quyền chạy lệnh tùy ý hay credential PostgreSQL quản trị trong Web/Auth.
- Nginx giữ trang bảo trì; API trả 503 khi đang chuyển. Trạng thái công khai trên localhost không chứa tài khoản, secret hoặc DSN. Khi tải lại/mất kết nối, trình duyệt đọc lại ID theo dõi, không gửi lại yêu cầu. CLI recover-real vẫn có thể dùng độc lập.
- Reset dùng cùng backup, truncate tám đích Demo, seed/replay và verifier Prompt 2. Trước khi seed, runner còn kiểm trực tiếp Web trả 503 để giữ ranh giới. Không mở lại API khi verifier chưa đạt.
- [Gateway](../apps/api-gateway/src/index.ts) giữ chốt session và đường dẫn thử nghiệm theo origin. [Tournament](../services/tournament-service/src/services/tournamentTime.ts) và [Match](../services/match-service/src/services/demoRuntime.ts) tiếp tục dùng các chốt dữ liệu/thời gian đã có; runner khóa cờ cũ và chỉ bật cờ giả lập ở bộ Demo LOCAL. Không hạ NODE_ENV của Thực tế. Cấu hình tạm trong seed vẫn theo quy trình Prompt 2 và không có SMTP Thực tế hoặc Web API mở.

## File thay đổi

| Thành phần | File |
| --- | --- |
| Admin, modal và tiến trình | [SystemSettingsPanel.tsx](../apps/web-client/src/components/SystemSettingsPanel.tsx), [DemoOperationGate.tsx](../apps/web-client/src/components/DemoOperationGate.tsx), [system-settings.css](../apps/web-client/src/components/system-settings.css), [main.tsx](../apps/web-client/src/main.tsx) |
| Ingress bảo trì | [nginx.conf](../apps/web-client/nginx.conf) |
| Auth | [demoRuntimeController.ts](../services/auth-service/src/account/controllers/demoRuntimeController.ts), [demoHostBridge.ts](../services/auth-service/src/account/services/demoHostBridge.ts) |
| Host | [demo-ui.cjs](../scripts/demo-ui.cjs), [ui.cjs](../scripts/data-mode/ui.cjs), [compose.cjs](../scripts/data-mode/compose.cjs), [data-mode.cjs](../scripts/data-mode.cjs), [seed runner](../scripts/system-test-data/main.cjs) |
| Kiểm thử | [demo-ui.test.cjs](../scripts/system-test-data/demo-ui.test.cjs) |

Không sửa tám bước quản lý giải, database/schema, quyền PostgreSQL, SMTP, pipeline hoặc VPS. Reset chỉ nhắm vào Demo. Các đăng nhập LOCAL qua trình duyệt tạo phiên theo nghiệp vụ thông thường. Các thay đổi có sẵn được giữ nguyên.

## Cách dùng trên LOCAL

1. Mở [Admin – Cấu hình hệ thống](http://localhost:5173/admin?section=systemSettings) và đăng nhập tài khoản thuộc đúng bộ dữ liệu. Chỉ các Admin được gán UUID ở host mới có nút thao tác hợp lệ.
2. Chọn Bật Demo/Về Thực tế và nhập mã từ tệp private `.local-legacy-config/data-mode/ui/real/operation-code.txt` hoặc `.../demo/operation-code.txt`. Không gửi mã vào chat hay Git. Hai thao tác không reset dữ liệu.
3. Trong Demo, chọn Reset dữ liệu Demo, nhập mã host và xác nhận bằng RESET DEMO. Theo dõi backup, reset, seed, replay, đối chiếu, startup, verifier; không có phần trăm giả. Đăng nhập lại sau khi trang thông báo hệ thống đã mở.
4. Người vận hành có thể xem `node scripts/data-mode.cjs status`; khi Auth Demo hoặc dispatcher lỗi và thao tác cũ đã dừng, dùng `node scripts/data-mode.cjs recover-real`. Nhật ký và mã checkpoint nằm trong thư mục private.
5. Chuẩn bị một lần trên máy chưa kích hoạt: `node scripts/demo-ui.cjs configure REAL_ADMIN_UUID DEMO_ADMIN_UUID`; chạy `node scripts/demo-ui.cjs watch` bằng tài khoản trên host có quyền Docker, rồi nạp image Auth/Web đúng phiên bản qua `node scripts/data-mode.cjs refresh-ui` khi đang ở Thực tế. Không chạy lại configure trên môi trường đã có policy.

## Dọn dữ liệu thử cũ, không thực hiện trong lượt này

[Kiểm kê Prompt 2](./DEMO_DATABASE_IMPLEMENTATION_REPORT.md) nhận diện 524/526 tài khoản, 480 cầu thủ, 24 đội, 4 giải, 45 hồ sơ, 810 roster, 810 lời mời, 8 trận, 8 lịch, 2 án và 3.173 thông báo theo UUID hoặc quan hệ nghiệp vụ. Không coi đây là danh sách đủ điều kiện xóa. Trước khi dọn, lập danh sách UUID và tham chiếu xuôi/ngược giữa profile/role/token, trường/đội/đơn, đăng ký/roster, giải/trận/lịch/trọng tài/kỷ luật, thông báo/outbox. Giữ catalog dùng chung, các bản ghi nối tài khoản hoặc giải ngoài fixture, và Admin LOCAL duy nhất cho đến khi có tài khoản thay thế đã xác minh. Mọi thao tác dọn phải sao lưu, diễn tập khôi phục và có xác nhận riêng. Không áp dụng lên VPS.

## Đánh giá snapshot reset nhanh

Có thể chụp bộ tám archive Demo sau verifier và khi không còn writer, kèm release, ledger schema, checksum, UUID logic và ngày gốc. Không đóng gói credential Production, Redis session hoặc outbox chưa hoàn tất. Phải khôi phục đủ tám archive cùng lúc trong maintenance vào đúng đích Demo, giữ archive trước reset để phục hồi khi một đích lỗi. Không thể chỉ đổi ngày giải: cần dịch đồng nhất cửa sổ đăng ký TEST01–03, lịch, cooldown, khóa đội hình, deadline, lịch sử và chung kết D+1 của TEST04, rồi chạy lại verifier. Chưa thay quy trình seed/replay.

## Cần chốt ở Prompt 4

Đóng gói dispatcher thành tiến trình host có restart được giám sát và dùng chung khóa với deploy. Đóng gói seed, catalog, phụ thuộc Node, Compose migration và digest GHCR; xác minh quyền mount/UID/ACL Ubuntu. Bản này chủ đích khóa UI bridge vào localhost; cần thiết kế lại xác minh origin dành cho ingress HTTPS riêng được bảo vệ bằng VPN/allowlist, không công khai fixture. Không đưa root/socket vào container nghiệp vụ. Chưa nghiệm thu Ubuntu/VPS.

## Kết quả kiểm thử LOCAL

| Ca kiểm thử | Kết quả |
| --- | --- |
| 1–2. Admin Thực tế mở trang cấu hình | Chrome localhost tải được giao diện, nguồn Production và công cụ tắt. LOCAL không có Admin chính thức riêng: dùng Admin fixture cũ đã tồn tại, không tạo hoặc đổi quyền. |
| 3–6. Bật Demo, bảo trì, đăng nhập Demo | Đạt qua Chrome: hai lượt 107 giây và 63 giây; API trả 503 khi bảo trì; tải lại vẫn thấy trạng thái; đăng nhập lại sau đổi và đọc dữ liệu Demo. |
| 7–8. Công cụ theo actor và thao tác Demo | Chrome: BTC có hai nút Demo; trọng tài được phân công thấy khối Demo ở một trận đã điều hành; đội trưởng và cầu thủ không có nút thay đổi thời gian. BTC gọi API từ phiên Chrome: TEST01 đóng đăng ký và offset dương. Không thao tác chung kết TEST04. Chưa kiểm các trạng thái điều hành/khiếu nại khác. |
| 9–10. Về Thực tế, đăng nhập lại | Đạt qua Chrome trong 78 giây; giữ nguyên Demo. |
| 11–12. Dữ liệu và tiến độ | Bật lại Demo, TEST01 vẫn đóng và offset dương. Sau khi hoàn tất lượt reset đã phục hồi, TEST01 mở đăng ký lại và không còn offset. |
| 13–15. Reset và verifier | Chrome đã gửi một lượt reset; chạy backup và reset tám đích Demo, nhưng dừng ở lúc seed do Windows khóa file checkpoint. Giao diện báo lỗi; runner về Thực tế. Sửa ghi nguyên tử có retry rồi tiếp tục **cùng** checkpoint qua CLI, không truncate lần hai. Verifier đạt 524/524 đăng nhập và 51 ca quyền; fingerprint bảng của 8/8 DB Thực tế khớp trước/sau **giai đoạn resume**. Chưa có bằng chứng fingerprint từ ngay trước lượt bấm UI đến tận cuối, và chưa chạy lại một lượt UI reset liền mạch sau bản vá. |
| 16–17. Quyền và chặn reset ở Thực tế | Viewer đọc API quản trị nhận 403. Ở Thực tế, nút reset không xuất hiện; yêu cầu reset từ phiên Admin bị từ chối 409. |
| 18. Lặp/đồng thời | Kiểm thử tự động chữ ký, mã khác, hết hạn và epoch cũ. Trong lượt reset thật, gửi thêm yêu cầu qua Web nhận 503; không phát sinh lệnh thứ hai. Chưa chạy hai yêu cầu đến sát nhau trước khi cửa bảo trì đóng. |
| 19–20. Tải lại, mất mạng và cách ly phiên | Đạt: reload trong lúc bật/tắt và reset vẫn thấy tiến trình; mô phỏng mất mạng riêng của tab rồi nối lại không tạo yêu cầu mới. Cookie cũ bị từ chối HTTP 401 ở mode mới. |
| 21. Khôi phục CLI | Đạt trong đợt này: cố tình dừng Auth Demo sau khi kiểm chứng; CLI recover-real khôi phục Thực tế ở epoch 22. Health Web đạt mà không cần đăng nhập Demo hay đụng database. |
| 22. Trạng thái CLI và UI | Đối chiếu mode, epoch và phase của host với giao diện Chrome khi bật/tắt. |
| 23. API hỗ trợ ở Thực tế | Kiểm BTC: API khả dụng registration-control trả enabled=false ở Thực tế. |
| 24. Docker Desktop restart | Đạt lại với UI bridge: Docker Desktop restart, PostgreSQL có thời điểm khởi động mới, các container trở lại healthy, giữ cả hai volume, mode Thực tế và epoch 23. Auth xác minh lại được; Chrome vẫn ẩn và từ chối reset ở Thực tế. |

Kiểm thử tự động: 105 đạt, 0 lỗi, 1 bỏ qua. Kiểm tra kiểu Web, build Auth/Web và kiểm tra cú pháp Nginx đã đạt. Không dùng kết quả build để chứng nhận thao tác GUI.

[Cấu hình Thực tế](./demo-mode-ui-evidence/real-settings.png) · [Bảo trì khi bật](./demo-mode-ui-evidence/on-maintenance.png) · [Đã bật Demo](./demo-mode-ui-evidence/on-result.png) · [Đã về Thực tế](./demo-mode-ui-evidence/off-result.png)

[Cấu hình Demo](./demo-mode-ui-evidence/demo-settings.png) · [Tiến trình reset](./demo-mode-ui-evidence/reset-stages.png) · [Màn hình báo lỗi trước khi resume](./demo-mode-ui-evidence/reset-result.png)

[Ban tổ chức](./demo-mode-ui-evidence/actor-btc.png) · [Đội trưởng](./demo-mode-ui-evidence/actor-team.png) · [Cầu thủ](./demo-mode-ui-evidence/actor-player.png) · [Trọng tài](./demo-mode-ui-evidence/actor-referee.png)

Thời gian đo từ thao tác UI: lần bật thứ hai 63 giây, lần tắt 78 giây. Reset qua UI chạy 4 phút 03 giây trước khi báo lỗi; thời gian từ bắt đầu seed ở checkpoint đến kết thúc verifier là khoảng 13 phút 08 giây. Trong lượt bị ngắt, từ lúc vào giai đoạn backup đến lúc bắt đầu reset khoảng 9 giây, reset khoảng 11 giây; trong lượt tiếp tục, replay TEST04 khoảng 2 phút 22 giây, kiểm đăng nhập/quyền cuối khoảng 1 phút 20 giây. Không dùng các số này để cam kết thời gian reset trên VPS.

**Trạng thái bàn giao:** LOCAL đang ở Thực tế, epoch 23, health Web đạt. Dispatcher đang chạy trên host. Demo sẵn sàng để bật lại, chung kết TEST04 chưa phân công và chưa tác nghiệp. Archive trước reset của lượt UI tại `backups/data-mode/demo-20261210192503321/`; archive và checkpoint không nằm trong Git. Chưa triển khai VPS, chưa commit/push và không dọn dữ liệu chính.
