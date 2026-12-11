# Kiểm thử tích hợp Reset Demo: SSE, Outbox và khóa

Đây là phần bổ sung của [báo cáo khắc phục kiểm toán](./DEMO_SNAPSHOT_SECURITY_FOLLOWUP.md). Fixture dùng tài khoản mới có tên miền `.invalid`, PostgreSQL/Redis tạm và các tiến trình dịch vụ thật trong namespace mạng chỉ có loopback. Không publish cổng host, không mount Docker socket hay volume hiện hành. Fixture không lấy dữ liệu từ TEST01–TEST04 hoặc snapshot hiện tại.

## Kết quả nghiệm thu

[Log TAP của lần chạy đạt](./DEMO_SNAPSHOT_RUNTIME_QA.tap): 1 ca tích hợp, 0 lỗi, khoảng 105 giây gồm dựng và dọn môi trường; không phải số đo tốc độ Reset trên hệ thống đang vận hành.

| Hạng mục | Trạng thái | Bằng chứng |
| --- | --- | --- |
| SSE thông báo và phiên xuyên reset | **PASS** | Tài khoản VIEWER đăng nhập qua Auth/Gateway ở epoch 20, nhận sự kiện thật, rồi stream cũ đóng khi dừng runtime. Ở epoch 21, Gateway từ chối cả cookie cũ lẫn session ID cũ ghép với tên cookie mới. Kết nối mới đăng nhập và nhận đúng sự kiện sau reset. Key Redis Real giả lập giữ nguyên. |
| Outbox cũ và retry | **PASS** | Trước reset có đủ PENDING, PROCESSING, SENT. Sau restore, công việc cũ không còn; worker bỏ qua bản ghi baseline SENT. Lỗi chủ đích sau khi ghi thông báo khiến Outbox quay về PENDING có backoff. Lượt sau đạt SENT, hai lần thử nhưng chỉ một dòng thông báo và một sự kiện SSE. Một lease PROCESSING hết hạn được thu hồi và chỉ phát một sự kiện riêng. |
| Điều kiện mở lại ingress | **PASS** | Kiểm dấu chứng kiến ở cả tám DB tạm. Gateway trả 503 trước và trong verifier; một lần verifier ném lỗi và một lần trả thiếu xác nhận quyền đều không công bố/mở ingress. Chỉ mở sau ca verifier hợp lệ. |
| Tranh khóa và tiến trình chết | **PASS** | Các nhánh thay đổi mode/runtime và khôi phục đều bị từ chối khi khóa đang giữ. Hai entrypoint Bash Deploy/Rollback cùng bị chặn. Sau khi kill tiến trình giữ khóa, Deploy/Rollback vẫn bị journal/fence chặn. Chiều ngược lại, một release journal dang dở chặn Snapshot Recovery dù khóa không còn. |
| Kiểm thử toàn bộ worker/SSE hoặc phát hành VPS | **NOT PROVEN** | Không chạy Match SSE, các Outbox còn lại, pipeline deploy thành công hoặc Caddy/HTTPS. |

## Phạm vi và lỗi tìm được

- [Reset cycle](../scripts/data-mode/reset-cycle.cjs) là trình tự dùng chung giữa [runner](../scripts/data-mode.cjs) và [test tích hợp](../scripts/system-test-data/snapshot-reset-runtime.test.cjs): đóng ingress, dừng runtime, ghi pending, restore, khởi động, xác minh, publish và mở ingress. Verifier phải xác nhận cả dữ liệu lẫn quyền; lỗi ném ra hoặc kết quả thiếu xác nhận đều không cho publish.
- Lượt kiểm thử trước sửa tái hiện chính xác hai dòng có tiêu đề `retry`: HTTP đã ghi thông báo, transaction cập nhật Outbox sang `SENT` thất bại, và lần retry của bản ghi chưa có khóa tạo thêm thông báo. [Worker Organization](../services/organization-service/src/services/organizationNotificationOutboxService.ts) nay giữ khóa do nghiệp vụ cung cấp; nếu không có, dùng ID của chính bản ghi Outbox làm khóa ổn định. Không sửa dữ liệu lịch sử hoặc cơ chế SMTP.
- Các nhánh được kích hoạt bằng lệnh thật: `snapshot-reset`, `snapshot-recover`, `setup`, `provision`, `refresh-ui`, `on`, `off`, `recover-real`, `deploy`, `rollback`. CLI Node lấy khóa trước khi kết nối Docker. Test release đi qua chính [deploy script](../scripts/deploy-vps.sh), nhưng dùng socket thử nghiệm không nối Docker daemon; Alpine chỉ được bổ sung hàm tương đương GNU `realpath -e` cho thư mục test. Không chạy các bước thay release.

## Lệnh tái hiện trên máy kiểm thử Windows

Chạy từ thư mục gốc. Chỉ dùng engine Docker thử nghiệm đã biết và các image đã có sẵn. Test không pull image.

```powershell
& './apps/api-gateway/node_modules/.bin/tsc.cmd' -p apps/api-gateway/tsconfig.json --outDir '.local-legacy-config/snapshot-gateway-audit'
& './services/organization-service/node_modules/.bin/tsc.cmd' -p services/organization-service/tsconfig.json --outDir '.local-legacy-config/snapshot-org-audit'

$env:DOCKER_CONTEXT = 'desktop-linux'
$env:SFL_SNAPSHOT_TEST_DOCKER = 'C:/Users/win/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe'
$env:SFL_SNAPSHOT_GATEWAY_JS = (Resolve-Path '.local-legacy-config/snapshot-gateway-audit/index.js').Path
$env:SFL_SNAPSHOT_ORG_OUTBOX_JS = (Resolve-Path '.local-legacy-config/snapshot-org-audit/services/organizationNotificationOutboxService.js').Path
node --test scripts/system-test-data/snapshot-reset-runtime.test.cjs
```

Lượt hồi quy mặc định chạy các file `scripts/system-test-data/*.test.cjs` không bật biến Docker opt-in: **97 đạt, 0 lỗi, 2 bỏ qua**. Kiểm tra cú pháp Bash của deploy và `git diff --check` đạt.

## Phần chưa nghiệm thu

- Không chạy nguyên bộ Compose của Sân Cỏ, không dùng verifier nghiệp vụ đầy đủ 524 tài khoản, không chạm vào SMTP. Bài này dùng chính trình tự reset và generator restore SQL, với adapter vòng đời và verifier dành cho fixture. Các DB ngoài miền Auth/Organization/Notification chỉ có dấu kiểm fixture để xác nhận restore đủ đích.
- Chỉ kiểm thử SSE **thông báo** và Outbox **Organization → Notification**. SSE trận đấu, các Outbox nghiệp vụ khác, Caddy/HTTPS và thao tác phát hành thật trên VPS không nằm trong bằng chứng này. Không backfill các thông báo trùng đã tồn tại hoặc các lần giao nhận cũ chưa có khóa.
- LOCAL cuối đợt: `real / active`, epoch 40, không pending reset. Tám payload snapshot hiện tại vẫn khớp checksum và không có chữ ký mới. Không reset/seed, đổi mode, restart dịch vụ hiện hành, commit, push hoặc deploy.
