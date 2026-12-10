# Sân Cỏ — Quản lý Demo và chuẩn bị triển khai

**Cập nhật:** nút reset đã được ẩn khỏi Admin. Xem [hướng dẫn seed/reset CLI trên Ubuntu cho stack Demo riêng tư](docs/UBUNTU_DEMO_SEED_GUIDE.md). Các ảnh cuối báo cáo ghi lại giao diện ở lần nghiệm thu trước đó.

## 1. Quản lý Demo

- **Trước đây:** [demo.ps1](scripts/demo.ps1) gọi [demo-control.cjs](scripts/demo-control.cjs) để cập nhật các cờ Demo trong `.env`, rồi build và tạo lại Match, Tournament và web-client. Các nút đọc khả năng tác nghiệp từ dịch vụ tương ứng.
- **Hiện tại:** khi môi trường cho phép quản lý tại runtime, Admin mở **Cấu hình hệ thống → Chế độ Demo** và xác nhận bật hoặc tắt. Auth lưu trạng thái và mốc cập nhật trong Redis của chính stack; Match và Tournament đọc qua API nội bộ. Trình duyệt kiểm tra trạng thái cho Admin, BTC, trọng tài mỗi khoảng 650 ms sau khi nhận phản hồi, không dùng localStorage. API nghiệp vụ vẫn kiểm tra quyền trên từng giải/trận; bật Demo không tự cấp quyền.
- **An toàn đồng hồ:** Match kiểm tra các trận thuộc phạm vi Demo trong lúc giữ khóa giao dịch PostgreSQL trên bảng trận. Nếu còn trận đang điều hành, một đồng hồ chưa kết thúc, hoặc có giao dịch tác nghiệp cạnh tranh khiến không lấy được khóa, hệ thống từ chối. Thay đổi chỉ ghi Redis và log thao tác; không sửa đồng hồ hoặc kết quả trận đang lưu. Demo tắt dùng giờ thực; khi bật lại, những độ lệch đã lưu vẫn tồn tại. Tiến trình quét hết hạn đăng ký định kỳ theo giờ thực khi dùng công tắc runtime; thao tác mốc hết hạn Demo vẫn dùng luồng xử lý theo từng giải.
- **Công cụ chỉ dành cho local:** sandbox bốc thăm/lập lịch vẫn bị chặn ngoài loopback, kể cả khi công tắc Demo thời gian được cho phép trên VPS. Không có chức năng quản lý dữ liệu mới hoặc seed riêng.
- **Hai cách vận hành:** quản lý runtime là tùy chọn, mặc định tắt để giữ tương thích CLI cũ. Không dùng lệnh `demo.ps1 on/off` để điều khiển stack đang chọn quản lý runtime; dùng công tắc trên Admin. Nếu cần quay về CLI, cấu hình `DEMO_RUNTIME_MANAGEMENT_ENABLED=false` và áp dụng Compose trước. Các script không được chỉnh sửa.

## 2. Khởi tạo lại dữ liệu: không mở thao tác trên web

Giao diện chỉ hiện môi trường cấu hình và nút bị khóa. Không có API reset, không nhận địa chỉ database từ trình duyệt, không hiển thị thời điểm reset không có bằng chứng. Hai chức năng bật/tắt Demo hoàn toàn độc lập với reset.

[demo-setup.ps1](scripts/demo-setup.ps1) và [reset.cjs](scripts/system-test-data/reset.cjs) là quy trình vận hành thủ công. Script xác định project/container từ nhãn Docker và thư mục chạy, kiểm tra schema đích và các container sau khi chuẩn bị, dừng runtime để khóa truy cập trong lúc reset, rồi dùng bộ seed hiện có. Reset thay toàn bộ bảng nghiệp vụ thuộc tám database `sfl_auth`, `sfl_user`, `sfl_team`, `sfl_tournament`, `sfl_match`, `sfl_scheduling`, `sfl_discipline`, `sfl_notification`; giữ schema, bảng lịch sử migration và volume. Script xóa Redis DB 0, nên phiên đăng nhập, cache và trạng thái Demo ở DB này đều mất. Bootstrap nạp lại tài khoản, trường, CLB, cầu thủ, giải và trạng thái mẫu theo [hướng dẫn seed chính thức](docs/OFFICIAL_DEMO_SEED_GUIDE.md); không đổi seed.

**Lý do không tích hợp trực tiếp:** quy trình hiện có phụ thuộc Docker CLI, kiểm tra danh tính container và dừng/khởi động runtime. API chưa có khóa bảo trì xuyên năm dịch vụ, cơ chế xác nhận toàn bộ nguồn kết nối đang dùng để reset, và quy trình đã diễn tập khôi phục nhất quán tám PostgreSQL database cùng Redis khi lỗi giữa chừng. Không thể coi một nút xác nhận hoặc một backup PostgreSQL đơn lẻ là thay thế cho các bảo đảm đó.

## 3. Địa chỉ và cấu hình triển khai

| Hạng mục | Hiện trạng và cách cấu hình |
| --- | --- |
| Địa chỉ người dùng | Chỉnh `APP_PUBLIC_URL` tại `.env` gốc. Nginx đưa `/api` qua API Gateway. Vite đóng gói `VITE_API_BASE=/api`, không nhúng domain VPS. |
| Nội bộ Docker | Giữ DNS `postgres:5432`, `redis:6379`, `api-gateway:8080` và các service DNS trong [docker-compose.yml](docker-compose.yml). Ví dụ Auth quản lý Redis và không trực tiếp đọc database Match; Match kiểm tra đồng hồ trên database của mình rồi gọi API Auth nội bộ. Không phát hiện RabbitMQ là runtime của stack Compose này. |
| Localhost hợp lệ | Healthcheck dùng `127.0.0.1` trong chính container. Host port cho service và hạ tầng gắn loopback; không đưa các port đó qua reverse proxy. Một số địa chỉ mặc định trong cấu hình Node/Vite và script là fallback khi chạy ngoài Docker, không thay địa chỉ Compose. |
| Realtime | Hệ thống dùng SSE qua `EventSource` cho lịch/trận, bốc thăm và thông báo, không có đường WebSocket cần chuyển sang WSS. Proxy HTTPS phải giữ host công khai và không gom/buffer phản hồi SSE. |
| Xác thực | Dùng session cookie và Redis; CORS được dẫn xuất từ origin cấu hình. Bật `COOKIE_SECURE=true` khi phát hành qua HTTPS. Giữ `NODE_ENV` độc lập với việc bật Demo hoặc giao thức. |
| Link và email | Giữ `APP_PUBLIC_URL`/alias `CLIENT_URL` được truyền từ cùng một origin cho các dịch vụ sinh link, không thay route/token và không đổi cấu hình SMTP. Ảnh/tài liệu phục vụ bởi route hiện hữu hoặc liên kết do dữ liệu cung cấp; không tự sửa các URL tuyệt đối đã lưu trước đó. |
| Sửa bảo vệ cấu hình | [dockerignore](.dockerignore) loại thêm `.env.*` khỏi Docker context, vẫn cho phép mẫu `.env.example`. [gitignore](.gitignore) đã loại dữ liệu bí mật, backup và local artifacts. Không đưa secrets vào frontend. |
| Phụ thuộc Windows | Script vận hành Demo/reset thủ công còn dùng PowerShell; cơ chế bật/tắt trên Admin chỉ chạy bằng HTTP nội bộ, Node, Redis và PostgreSQL trong image Linux. Các đường dẫn ổ Windows phục vụ tài liệu/kiểm thử cục bộ, không dùng làm URL runtime. |

### Biến cấu hình cần điền

| Biến | Lấy giá trị và cách dùng |
| --- | --- |
| `APP_PUBLIC_URL` | Origin website của đúng nơi triển khai, ví dụ localhost trên máy cá nhân; trên VPS dùng origin HTTPS của tên miền thực tế do người vận hành cấu hình. Không đặt IP/tên miền mẫu vào cấu hình thật. |
| `NODE_ENV`, `COOKIE_SECURE` | Local: `development`, dùng HTTP nếu cần. VPS: `production`, cookie Secure trên HTTPS. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | Tài khoản và mật khẩu database tương ứng với dữ liệu của đúng stack, lấy từ cấu hình bí mật hiện có. Đổi biến không tự đổi mật khẩu của volume PostgreSQL đã khởi tạo. |
| `SESSION_SECRET`, `INTERNAL_API_KEY` | Chuỗi ngẫu nhiên mạnh, riêng từng nơi, được truyền cho đúng service qua Compose. Không dùng giá trị mặc định khi triển khai công khai. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `MAIL_FROM_NAME` | Lấy theo cấu hình nhà cung cấp SMTP và người gửi được cấp quyền. Không dùng giá trị thử hoặc in cấu hình bí mật khi kiểm chứng. |
| `DEMO_RUNTIME_MANAGEMENT_ENABLED` | `false` là mặc định; `local` bật trang điều khiển trên origin loopback Development/Test; public chỉ được bật có chủ đích bằng `true` và định danh giải rõ ràng. |
| `DEMO_TIME_TOURNAMENT_IDS`, `DEMO_TIME_ENABLED`, `SCHEDULING_TEST_API_ENABLED` | Danh sách UUID giải thật của đúng stack, phân cách dấu phẩy; `*` chỉ dùng local. `DEMO_TIME_ENABLED` giữ tương thích khởi tạo local/CLI, không phải công tắc runtime sau khi quản trị viên đã lưu. `SCHEDULING_TEST_API_ENABLED` là quyền riêng của sandbox local. |

### Cách vận hành

**Local:** đặt `DEMO_RUNTIME_MANAGEMENT_ENABLED=local` trong cấu hình local (hoặc đặt biến phiên PowerShell cho lần cập nhật), rồi chạy lệnh sau để áp dụng lần đầu trên stack đang có:

```powershell
docker compose --env-file .env -f docker-compose.yml -p student-football-league --profile apps up -d --build --no-deps --wait auth-service tournament-service match-service api-gateway web-client
```

Sau đó chỉ dùng **Admin → Cấu hình hệ thống**; bật/tắt không gọi Docker và không cần tải lại trang. Nếu đặt biến phiên thay vì lưu `.env`, phải đặt lại biến phiên khi chạy lệnh Compose ở một phiên terminal khác để giữ cấu hình đã chọn. Không chạy reset trong luồng này.

**VPS Ubuntu:** cùng repo và Compose, đặt cấu hình runtime và secrets trong `.env` của VPS. Nếu stack chưa tồn tại thì dùng Compose `up -d --build --wait` với profile apps (không dùng `--no-deps` ở lần đầu); trỏ HTTPS proxy về web-client và giữ CSDL, Redis cùng API nội bộ trong mạng của stack. Để Demo tắt mặc định. Nếu cần trình diễn trên VPS, chọn đúng các UUID giải được phép trước khi bật tùy chọn; không công khai sandbox local. Không có VPS được triển khai trong đợt này.

## 4. Phạm vi mã thay đổi

- Cấu hình: [.env.example](.env.example), [.dockerignore](.dockerignore), [docker-compose.yml](docker-compose.yml).
- Nguồn trạng thái: [demoRuntime.ts](packages/shared/src/demoRuntime.ts), [index.ts](packages/shared/src/index.ts), [demoRuntimeController.ts](services/auth-service/src/account/controllers/demoRuntimeController.ts), [userRoutes.ts](services/auth-service/src/account/routes/userRoutes.ts), [internalRoutes.ts](services/auth-service/src/account/routes/internalRoutes.ts), và [Gateway](apps/api-gateway/src/index.ts).
- Match: [index.ts](services/match-service/src/index.ts), [demoRuntime.ts](services/match-service/src/services/demoRuntime.ts), [matchDemoTimeController.ts](services/match-service/src/controllers/matchDemoTimeController.ts), [matchDemoTimeService.ts](services/match-service/src/services/matchDemoTimeService.ts), [matchOperationTime.ts](services/match-service/src/services/matchOperationTime.ts), [matchRepository.ts](services/match-service/src/repositories/matchRepository.ts), [resourcePresetController.ts](services/match-service/src/scheduling/controllers/resourcePresetController.ts) và [schedulingEngineController.ts](services/match-service/src/scheduling/controllers/schedulingEngineController.ts).
- Tournament: [tournamentTime.ts](services/tournament-service/src/services/tournamentTime.ts), [tournamentController.ts](services/tournament-service/src/controllers/tournamentController.ts), [tournamentDemoTimeController.ts](services/tournament-service/src/controllers/tournamentDemoTimeController.ts), [tournamentService.ts](services/tournament-service/src/services/tournamentService.ts), [tournamentDemoTimeService.ts](services/tournament-service/src/services/tournamentDemoTimeService.ts), [tournamentRepository.ts](services/tournament-service/src/repositories/tournamentRepository.ts), [drawTestConfigurationService.ts](services/tournament-service/src/services/drawTestConfigurationService.ts) và [drawTestSnapshotService.ts](services/tournament-service/src/services/drawTestSnapshotService.ts).
- Web: [App.tsx](apps/web-client/src/App.tsx), [client.ts](apps/web-client/src/api/client.ts), [AccountLayout.tsx](apps/web-client/src/components/AccountLayout.tsx), [accountNavigation.ts](apps/web-client/src/components/accountNavigation.ts), [SystemSettingsPanel.tsx](apps/web-client/src/components/SystemSettingsPanel.tsx), [system-settings.css](apps/web-client/src/components/system-settings.css), [demoRuntime.ts](apps/web-client/src/utils/demoRuntime.ts), [TournamentDemoTimeButton.tsx](apps/web-client/src/components/TournamentDemoTimeButton.tsx), [MatchDemoTimePanel.tsx](apps/web-client/src/components/referee/MatchDemoTimePanel.tsx) và [useTournamentDemoCapability.ts](apps/web-client/src/utils/useTournamentDemoCapability.ts).

## 5. Kiểm thử thực tế

- TypeScript: gói shared biên dịch, Auth, Match, Tournament, Gateway và frontend kiểm kiểu thành công.
- Kiểm thử hồi quy Demo hiện có: Match **28/28**; Tournament **9/9**. Đây là bộ test mục tiêu, không phải toàn bộ dự án.
- Docker Desktop chạy image Linux: build và cập nhật năm container Auth, Match, Tournament, Gateway, web-client. Cả chín container runtime hoạt động sau khi cập nhật. Trước đó stack có một số service dừng và PostgreSQL đang lên; khởi động lại Notification qua Compose đã gọi job migration của Notification theo dependency, job thoát thành công. Không có migration mới, không chạy seed/reset, không xóa volume và không sửa `.env`.
- Localhost: trang web và bundle JavaScript trả HTTP 200. Bundle không có API tuyệt đối trỏ localhost; chuỗi localhost còn lại là fallback tạo URL hồ sơ khi không có đối tượng `window`. SSE công khai trả HTTP 200, đúng `text/event-stream`, nhận được frame đầu tiên. Bộ test email phân công/truy cập trọng tài đạt **12/12**; không gửi SMTP thật để kiểm thử triển khai.
- Admin, BTC và trọng tài đã đăng nhập đồng thời qua trình duyệt. Lần kiểm tra cuối: đo từ lúc xác nhận bằng cách quan sát DOM theo chu kỳ 50 ms, chờ đủ hai công cụ đã xuất hiện trước lượt tắt đầu tiên. Cả bốn lần dưới 2 giây. Một lượt trước đó, dùng Playwright locator để chờ tuần tự sau các kiểm tra API, ghi nhận nút BTC ở mốc 3.213 ms; phép đo đó không phải phép đo DOM trực tiếp và không loại trừ độ trễ khi tải nặng.
- Khi tắt, API giả lập Match và Tournament trả 403 với mã `DEMO_TIME_DISABLED`; thử POST một hành động giả lập cũng bị chặn, không đổi trận. BTC/trọng tài gọi API đổi chế độ trả 403, khách trả 401. Tải lại trang vẫn giữ trạng thái. Đã đưa trạng thái Demo về giá trị ban đầu (bật).
- Đối chiếu ID, thời điểm khởi động và restart count của **9/9** container runtime: giống trước và sau phép thử bật/tắt. Trong lần kiểm tra dữ liệu, đối chiếu số dòng và dấu vân tay nội dung của **17 bảng** thuộc Match, Tournament, Discipline và Team: giống trước và sau. Bao gồm trận, đồng hồ, kết quả, bảng xếp hạng, hồ sơ đăng ký, roster, kỷ luật và các độ lệch Demo.
- **Chưa kiểm chứng:** thay đổi công tắc đúng lúc có trận đang điều hành trong Docker thật (dữ liệu lúc kiểm thử không có trận ở trạng thái đó); khôi phục sau reset; gửi SMTP và URL qua HTTPS thực tế; tải tài liệu người dùng trên VPS; Docker Compose trên máy Ubuntu VPS; kiểm thử tải dài hạn và hồi quy toàn bộ nghiệp vụ. Không dùng thao tác ghi để tạo các trường hợp này.

| Lần đo | API | Nhãn chậm nhất trong ba phiên | Nút BTC | Panel trọng tài |
| --- | ---: | ---: | ---: | ---: |
| Tắt 1 | 414 ms | 673 ms | 646 ms | 454 ms |
| Bật 1 | 285 ms | 705 ms | 733 ms | 492 ms |
| Tắt 2 | 387 ms | 970 ms | 949 ms | 633 ms |
| Bật 2 | 392 ms | 829 ms | 863 ms | 746 ms |

### Ảnh chụp Docker local

![Admin – Demo đang bật](docs/demo-runtime-evidence/admin-demo-on.png)

![Admin – Demo đã tắt và chức năng reset bị khóa](docs/demo-runtime-evidence/admin-demo-off.png)

[BTC – Nút Demo theo phạm vi giải](docs/demo-runtime-evidence/btc-demo-on.png) · [Trọng tài – Phiên có phân công](docs/demo-runtime-evidence/referee-demo-on.png)
