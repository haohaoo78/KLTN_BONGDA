# SÂN CỎ — Baseline nghiệp vụ và dữ liệu kiểm thử hệ thống

Ngày rà soát: **29/11/2026**. Phạm vi: source hiện hành, SRS/Use Case trong repository, schema/migration và Docker chính thức tại `http://localhost:5173`. Đây là **báo cáo chuẩn bị phương án dữ liệu**, không phải biên bản nghiệm thu nghiệp vụ, kế hoạch phân bổ 900 cầu thủ hay lệnh cho phép reset.

## Cách đọc bằng chứng

- **SOURCE**: đã đối chiếu model, router, middleware, handler/service/repository hoặc thuật toán được dẫn. Có implementation không đồng nghĩa đã chạy thành công mọi nhánh.
- **DB-READ**: SELECT/catalog trong transaction `BEGIN READ ONLY` trên tám database chính thức; không đăng nhập, gọi mutation, chạy migration, seed hoặc reset. Thời điểm truy vấn xác nhận cuối: `2026-11-29T00:25:15Z` (07:25 giờ Việt Nam). Các truy vấn ở những kết nối riêng không tạo một snapshot nguyên tử xuyên tám database.
- **RUNTIME-CONFIG**: đọc các cờ chế độ và sự hiện diện của cấu hình, không xuất bí mật. Auth và Notification đang `NODE_ENV=development`; biến tắt email/xác minh không được đặt, nên theo config source: xác minh bắt buộc và gửi SMTP thật. Các thành phần cấu hình SMTP có mặt; **không gửi thư để thử**, chưa xác minh thư tới inbox.
- **QA-CŨ**: bằng chứng lịch sử trong tài liệu QA/UI; không được tính thành kết quả chạy lại trong lần này.
- **CHƯA XÁC MINH**: chưa chạy trên giao diện/API với dữ liệu và điều kiện tương ứng, hoặc chưa đủ bằng chứng để kết luận. “Đã triển khai” bên dưới chỉ mô tả implementation tìm thấy, không thay cho trạng thái kiểm thử này.

Chỉ tạo báo cáo này. Không sửa source, UI, schema, cấu hình, RBAC, SMTP hay dữ liệu. Không chạy build/test có thể tạo output hoặc thay đổi fixture. Không đưa mật khẩu, hash mật khẩu, token, địa chỉ/máy chủ/tài khoản SMTP, khóa nội bộ hay session vào báo cáo. Các tên biến cấu hình và cột token chỉ dùng để giải thích hợp đồng.

Các phát hiện cần chú ý trước khi chuẩn bị dữ liệu: ràng buộc roster/thủ môn và quota theo trường có khác biệt giữa các bước; kháng nghị thiếu một số ánh xạ route; gate FORFEIT trong hồ sơ sự cố đọc khác nguồn rule so với nhánh thực thi. Mục 17 ghi bằng chứng SOURCE và giới hạn xác minh cho từng điểm. Dữ liệu live hiện dừng chủ yếu ở đăng ký/xét duyệt, chưa đủ chứng minh luồng từ bốc thăm đến kết thúc giải. Không có quyết định reset hay phân bổ khoảng 900 người trong báo cáo này.

Nguồn quy định: [AGENTS.md](../../AGENTS.md), [yêu cầu chức năng và Use Case](./Usecase_da_chinh_sua_v2.md), [quyết định ownership đăng ký/roster](../DECISION_REGISTRATION_OWNERSHIP.md), [kiến trúc hiện tại](../../PROJECT_OVERVIEW.md), [báo cáo UI trước đây](./UI_UX_FINAL_VERIFICATION.md). Tài liệu Word [Usecase_da_chinh_sua_v2.docx](../../Usecase_da_chinh_sua_v2.docx) và [Use Case bổ sung](<./Usecase_bo_sung_theo_quy_trinh_TO_DOI_MAU_DO (1).docx>) được tiếp cận ở mức nội dung XML; không chỉnh sửa hoặc xác nhận bố cục Word. SRS chức năng/phi chức năng có ngay tại các mục 3.1.2–3.1.3 trong bản Markdown; không coi một tệp SRS độc lập chưa tìm thấy là nguồn đã kiểm chứng.

## 1. Kiến trúc, ownership và dữ liệu

### 1.1. Thành phần thực tế

| Thành phần | Trách nhiệm và database | Giao tiếp chính |
| --- | --- | --- |
| Auth Service, cổng 3001 | Tài khoản, role, profile, cấp BTC/referee, xác minh, đổi email, reset mật khẩu. `sfl_user`: tài khoản và hồ sơ; `sfl_auth`: email-verification và refresh-token | Redis session; HTTP nội bộ tới Organization/Tournament/Notification |
| Organization Service, 3004 | Trường, CLB/đội, cầu thủ/thành viên, join/leave; **đăng ký giải, lời mời giải, roster, xét duyệt và lịch sử**. `sfl_team` | HTTP tới Auth để xác minh tài khoản, Tournament để eligibility/reservation/claim, Match để kiểm tra bổ sung roster |
| Tournament Service, 3003 | Cấu hình giải, điều lệ gốc/bổ sung có phiên bản, kỳ đăng ký, BTC của giải, roster-lock snapshot, draw/live draw; quota/reservation/claim tham gia. `sfl_tournament` | HTTP nội bộ; PostgreSQL LISTEN/NOTIFY + SSE cho draw |
| Match Service, 3005 | Fixture/bracket, trận, đội hình, clock, event, biên bản, kết quả/BXH; scheduling/referee; kỷ luật/khiếu nại. `sfl_match`, `sfl_scheduling`, `sfl_discipline` | Các module cùng một service sở hữu ba DB; HTTP liên service; outbox và SSE |
| Notification Service, 3006 | In-app notification, read-state, delivery logs và SMTP thật. `sfl_notification` | HTTP nội bộ, nodemailer/SMTP; PostgreSQL LISTEN/NOTIFY + SSE |
| API Gateway, 8080 | Định tuyến `/api/**`, kiểm tra session và chuyển user context có xác thực nội bộ | Không phải backend service thứ sáu; không có database nghiệp vụ riêng |
| Web Client, 5173 | Giao diện công khai và sáu role; component dùng chung và workspace riêng | Cookie/session qua Gateway; EventSource/SSE |
| PostgreSQL 16 / Redis 7 | Một cụm PostgreSQL Docker chứa các DB riêng; Redis lưu phiên | Volume PostgreSQL và Redis độc lập |

Căn cứ: [Compose](../../docker-compose.yml), [Gateway resolveTarget/apiSession](../../apps/api-gateway/src/index.ts), [shared roles/contracts](../../packages/shared/src/index.ts), entrypoint `src/index.ts` của [Auth](../../services/auth-service/src/index.ts), [Organization](../../services/organization-service/src/index.ts), [Tournament](../../services/tournament-service/src/index.ts), [Match](../../services/match-service/src/index.ts), [Notification](../../services/notification-service/src/index.ts).

**Không có tám runtime service**: user/team/scheduling/discipline cũ là module đã hợp nhất. Nhãn health hoặc đường dẫn module còn chữ `scheduling-service` không tạo một service mới. Không tìm thấy RabbitMQ/amqplib hay server WebSocket/socket.io trong source runtime được rà soát. Realtime hiện là **SSE trên HTTP + PostgreSQL NOTIFY/event log**, không phải WebSocket. Không có JWT access-token làm phiên trình duyệt ở luồng hiện tại: cookie session ngẫu nhiên tra Redis, refresh-token riêng trong PostgreSQL.

### 1.2. Liên kết nghiệp vụ

```mermaid
flowchart LR
  U[Auth: users + user_roles] --> I[Organization: institutions + BTC assignment]
  U --> T[Organization: teams + players]
  I --> T
  T --> A[Organization: invitations + registration + rosters + history]
  C[Tournament: tournament + rules + periods + organizers] --> A
  A <--> R[Tournament: reservation + player claims]
  A --> L[Tournament: immutable roster lock]
  L --> D[Tournament: published draw]
  D --> F[Match: published fixtures + bracket slots]
  F --> S[Scheduling: resources + published schedules]
  S --> O[Referee team + configuration + published crew]
  O --> M[Squads + clock + events + report]
  M --> K[Official result + standings + qualification + discipline]
  K --> E[Tournament completion fences + COMPLETED]
```

UUID cùng nghĩa được dùng xuyên DB nhưng **không có FK xuyên database**. Ví dụ `teams.captain_id` trỏ logic tới Auth user; `team_registrations.tournament_id` trỏ logic tới Tournament; `matches.home_team_id` trỏ Organization; `schedules.match_id` trỏ Match. FK cục bộ, unique/check, snapshot và API xác minh bù cho liên kết này. Xóa một DB không tự dọn references ở DB khác. Các seed đặc biệt truy cập nhiều DB trực tiếp không phải mẫu ownership của runtime.

Các nhóm bảng và **toàn bộ bảng/cột/FK/check/index đang có** được ghi ở Phụ lục A, tránh coi schema baseline cũ là schema cuối. Schema live gồm 137 bảng thường trong tám DB, trong đó mỗi DB có `sfl_schema_migrations`. Version cao nhất: Auth 1; User 9; Organization 35; Tournament 27; Match 31; Scheduling 1015; Discipline 1005; Notification 8. Version có khoảng trống/nhánh 100x là bình thường; không suy ra còn thiếu migration chỉ từ số thứ tự.

### 1.3. Bất đồng bộ và điều kiện khởi tạo

| Cơ chế | Nguồn/đích, tính chất |
| --- | --- |
| Redis session | `session:<random-id>`, TTL mặc định 86.400 giây; refresh-token mặc định 30 ngày. Đổi mật khẩu/email và một số thay đổi quản trị thu hồi phiên/token. Không chỉ xóa users rồi giữ Redis |
| Registration-decision outbox | Organization ghi quyết định trước; worker gọi Tournament để cập nhật reservation/claims rồi commit quyết định/lịch sử cục bộ. `PENDING/PROCESSING/SUCCEEDED/FAILED`, retry và khóa; không phải transaction phân tán xuyên DB |
| Organization notification outbox | `PENDING/PROCESSING/SENT`; worker 10 giây. Gửi in-app, sau đó có thể gửi email mời giải. Retry lỗi in-app có backoff đến 3.600 giây; lỗi riêng SMTP mời giải được log rồi hoàn tất outbox, không chặn phản hồi trong app |
| Match → Discipline | Event/result outbox idempotent: phát thẻ, hủy thẻ, reconcile kết quả. Discipline projection và served-match IDs phải đồng nhất khi sửa kết quả |
| Match administrative outbox | Quyết định sự cố → Scheduling/Notification, có retry/receipt; chưa gửi xong có thể chặn kết thúc giải |
| Scheduling realtime outbox | Trigger cùng transaction scheduling; worker chiếu sang Match event log theo source receipt, sau đó đánh dấu dispatched |
| Referee deliveries | Ledger/outbox của access-email và assignment messages/attempts; assignment worker khởi động và chạy mỗi 2 giây, có thể gửi backlog chưa dispatch. Các delivery không chắc chắn giữ PENDING và không tự coi là thất bại để gửi lại |
| Realtime | Event log + NOTIFY sau COMMIT, SSE cursor/replay/snapshot; Match replay tối đa 200 events, retention 30 ngày. Notification và live-draw dùng listener riêng |
| Sweep tự động | Tournament đóng kỳ hết hạn lúc khởi động và mỗi 15 giây; Organization hết hạn bổ sung, conflict adjustment, kết thúc hồ sơ không được chọn sau lock, reconcile claims; leave reminder sau hơn 3 ngày |

Căn cứ: [sessionStore](../../services/auth-service/src/services/sessionStore.ts), [Organization entrypoint](../../services/organization-service/src/index.ts), [registration outbox](../../services/organization-service/src/repositories/registrationDecisionOutboxRepository.ts), [notification outbox worker](../../services/organization-service/src/services/organizationNotificationOutboxService.ts), [Match realtime](../../services/match-service/src/realtime/matchRealtime.ts), [assignment delivery](../../services/match-service/src/scheduling/services/refereePublicationDelivery.ts), [Tournament entrypoint](../../services/tournament-service/src/index.ts).

Thứ tự phụ thuộc cho một hệ thống trống: tạo tám DB → áp dụng năm migration jobs (Auth hai DB, Match ba DB) → khởi động dịch vụ/Redis/cấu hình nội bộ → có ít nhất một Admin được bootstrap có kiểm soát → danh mục trường DRAFT → cấp BTC cho trường (được phép gán trường chưa ACTIVE) → kích hoạt BTC/email → kích hoạt trường → cấp Captain/Player đã xác minh → CLB/thành viên → giải/điều lệ/kỳ đăng ký → lời mời/claims → hồ sơ/roster/reservation → duyệt/lock → draw → fixture → nguồn lực/lịch → trọng tài/phân công → tác nghiệp/kết quả. Không có season bắt buộc trong luồng tạo giải hiện tại. Các seed demo không bắt buộc để service chạy. Migration Organization có danh mục trường ban đầu; đó không phải bằng chứng đã có BTC hoặc trường đủ điều kiện tham gia.

### 1.4. Dữ liệu đang có — chỉ đọc

| Miền | Quan sát DB-READ |
| --- | --- |
| Auth/User | 1.368 users; tất cả `ACTIVE`, active và email verified; 1.367 demo-registry/profile. Role assignments: ADMIN 1, BTC 20, Captain 64, Player 1.280, Referee 4, Viewer 1.367; các số role chồng nhau |
| Organization | 8 trường, 49 đội, 980 players, 664 roster rows, 40 registrations = 29 PENDING + 9 APPROVED + 2 WAITLIST; 692 invitation = 664 ACCEPTED + 14 CANCELLED + 14 WITHDRAWN; không có active player thiếu user-link |
| Đối soát hẹp | 0 roster rows thiếu lời mời ACCEPTED tương ứng theo team/tournament/player; 735 Organization notification outbox đều SENT, 9 decision outbox đều SUCCEEDED. Đây chưa là kiểm định đầy đủ mọi profile/rule/snapshot/claim |
| Tournament | 7 giải: 5 OPEN_REGISTRATION, 2 DRAFT; 7 periods, 7 rules, 8 regulation versions; 0 operation-rule supplement; 40 reservation (29 PENDING, 9 APPROVED, 2 WAITLIST); 678 participation claims và 180 approved-participation rows (chưa kết luận tất cả claim ACTIVE) |
| Draw/fixture/match | 0 draw versions/groups/assignments/live sessions/roster-lock snapshots; 0 matches, fixture generations, bracket slots, squads, clock, events, reports, results, standings |
| Scheduling/referee | 14 venues, 1 resource preset, 3 legacy referee profiles; 0 venue availability, official tournament resources, schedules, tournament referee-team/configuration/drafts/publications |
| Discipline | 0 cards, suspensions, complaints, appeals và decisions |
| Notification | 777 notifications/delivery_logs; 659 email logs = 557 SENT + 102 FAILED; 7 referee-access delivery ledgers, 0 referee-assignment delivery ledgers. SENT là trạng thái ghi nhận delivery, không chứng minh người nhận đã đọc |
| Dấu vết còn lại | `match_knockout_qualifications` 14 rows và `match_event_history` 1 row dù matches đang trống: cần đối soát nguồn gốc trước reset/seed tiếp, chưa gọi đây là bộ dữ liệu sạch |
| Cụm PostgreSQL | 394 DB không phải template: 8 chính thức + 385 DB có prefix SFL khác + DB quản trị. Chưa audit nghiệp vụ 385 DB QA; xóa volume sẽ xóa cả chúng |

Các bảng đếm đầy đủ được đặt cạnh catalog ở Phụ lục A. Không chạy luồng mail/live/đồng thời hoặc các bước sau lock trong lần rà soát này vì không có fixture chính thức và người dùng chỉ cho đọc.

## 2. Bảy actor, sáu role và phạm vi quyền

### 2.1. Vai trò và lối vào giao diện hiện có

| Actor / mã thực tế | Có tài khoản; cách có quyền | Màn hình/thao tác và phạm vi |
| --- | --- | --- |
| Khách / **không có role GUEST** | Không đăng nhập | `/`: Trang chủ, Giải đấu, Lịch & kết quả, BXH, Đội bóng, đăng nhập/đăng ký; chỉ dữ liệu công bố |
| Admin / `ADMIN` | Tài khoản được bootstrap/cấp bởi quản trị đã có thẩm quyền; không public-register ADMIN | `/admin`: Tổng quan; quản lý tài khoản, trường, duyệt yêu cầu vai trò; tra cứu; thông báo/tài khoản. Được xem CLB requests nhưng route duyệt CLB chỉ BTC. Có yêu cầu hoãn trận gửi BTC, không điều hành chuyên môn |
| BTC / `BTC` | Admin provision BTC có school assignment, email activation; hoặc Admin điều chỉnh role hợp lệ | `/btc`: Giải đấu của tôi, tạo giải, workspace 8 bước; duyệt Player/Captain và CLB trong trường; khám phá; thông báo/tài khoản. Quản lý giải theo creator/`tournament_organizers`, không chỉ theo trường |
| Đội trưởng / `TEAM_CAPTAIN` | Viewer đã verified gửi role application và được BTC đúng trường hoặc Admin duyệt | `/team`: đội quản lý, thành viên/join/leave/CLB requests; hồ sơ giải, invitations, roster, withdrawal/change requests, lịch đội, chuẩn bị đội hình, khiếu nại; tra cứu; yêu cầu vai trò độc lập |
| Cầu thủ / `PLAYER` | Role application có hồ sơ cầu thủ, BTC đúng trường hoặc Admin duyệt | `/player`: đội của mình, lời mời/roster giải và tình trạng cá nhân, lịch đội/cá nhân, join/leave/withdrawal request, hồ sơ và yêu cầu vai trò. Không có quyền quản lý đội chỉ vì là thành viên |
| Trọng tài / `REFEREE` | Admin provision/activation; hoặc BTC quản lý giải thêm bằng email qua Auth ensure, giữ các role cũ | `/referee`, portal lịch/chi tiết/tác nghiệp/biên bản hiện có; đọc public lookup. Tác nghiệp chỉ published assignment còn hiệu lực và đúng capability, tài khoản active + verified |
| Viewer / `VIEWER` | Public register chỉ tạo VIEWER, sau xác minh mới đăng nhập | `/viewer`: giao diện bóng đá công khai, thông báo, hồ sơ, yêu cầu cấp Player/Captain; không quản lý nghiệp vụ |

Căn cứ: [role constants](../../packages/shared/src/index.ts), [accountNavigation/roleLandingPaths/canOpenSection](../../apps/web-client/src/components/accountNavigation.ts), [App render](../../apps/web-client/src/App.tsx), [Auth public registration](../../services/auth-service/src/controllers/authController.ts), [role application repository](../../services/auth-service/src/account/repositories/roleApplicationRepository.ts), [referee provisioning](../../services/auth-service/src/account/services/refereeAccountService.ts).

### 2.2. Đa vai trò và điều kiện thực thi

`user_roles` có khóa `(user_id, role)`, không có constraint cấm kiêm nhiệm. Cấp thêm Player/Captain là INSERT role, không tạo user mới và không xóa role cũ. **Captain và Player có thể cùng một tài khoản**, nhưng phải có cả hai quyền nếu cần vào cả hai luồng; phải có `players` membership liên kết user thì mới là cầu thủ của đội. `teams.captain_id`, `players.is_captain`, invitation `PLAYING_CAPTAIN` và match starting-captain không tự cấp role hệ thống.

Một Captain quản lý nhiều `teams` được; một tài khoản Player chỉ có **một membership ACTIVE toàn hệ thống** (`players.user_id` unique có điều kiện `left_at IS NULL`). Có thể giữ lịch sử nhiều đội sau khi rời. Nhiều giải khác nhau có thể dùng cùng player nếu khoảng ngày không giao nhau và các điều kiện khác hợp lệ. Cấm giao ngày được kiểm tra theo player ID và các claim, không phải chỉ trùng giờ trận; không được tạo nhiều player IDs cho cùng user để né constraint.

DB-READ hiện có 2 user `REFEREE,TEAM_CAPTAIN,VIEWER`; chưa có user `TEAM_CAPTAIN,PLAYER` để kết luận đã chạy thực tế tổ hợp này. Khả năng kiêm nhiệm Captain/Player được xác minh **SOURCE**, thao tác end-to-end tổ hợp này **CHƯA XÁC MINH**. Tổ hợp Admin+BTC không phải “siêu quyền”: middleware quản lý giải và Organization tournament-staff **từ chối khi có ADMIN**, kể cả đồng thời có BTC. Frontend sidebar BTC cũng bỏ entry quản lý giải cho tổ hợp này. Không đồng nhất “có role kết hợp” với “mọi quyền có thể cộng lại”.

Các lớp kiểm tra thực tế: Gateway đọc session → Auth lấy profile/role mới nhất và loại tài khoản inactive/unverified → trusted headers → role middleware → ownership/scope ở handler/service → trạng thái giải/trận, deadline, version và capability. Role đang chọn trong sidebar chỉ tổ chức UI. Một số handler đa vai trò chọn nhánh BTC trước Captain; các tổ hợp này cần test riêng, chưa khẳng định mọi tổ hợp không có xung đột trải nghiệm.

Căn cứ: [requireTournamentManager](../../services/tournament-service/src/middleware/requireTournamentManager.ts), [teamAuthorization](../../services/organization-service/src/lib/teamAuthorization.ts), [Auth getCurrentUser/getAuthProfile](../../services/auth-service/src/services/authService.ts), [Match readiness/assertOperationActor](../../services/match-service/src/services/matchOperationReadinessService.ts). Không thay CSS để thay phân quyền.

## 3. Tài khoản, xác thực và cấp vai trò

### 3.1. Public register → verify → login

1. UI gửi `POST /api/auth/register`: `name`, email hợp lệ tối đa 255 ký tự, password tối thiểu 8 ký tự; studentId tùy chọn tối đa 100. Xác nhận password là validation form; API không có trường confirmation bắt buộc. Role bỏ trống hoặc chỉ VIEWER; gửi BTC/REFEREE/ADMIN/Captain/Player vào public endpoint bị chặn, dù một helper nội bộ cũ còn enum rộng hơn.
2. `AuthService.registerUser` yêu cầu cấu hình email endpoint; `accountService.createUser` bcrypt cost 10, email lowercase, user active nhưng `email_verified=false` trong chế độ hiện tại, role VIEWER. Email trùng (unique email/lowercase index) bị từ chối.
3. Tạo `sfl_auth.email_verifications`: user UUID, email, token random 32 bytes hex, hết hạn 24 giờ, `verified_at=null`. Auth gọi Notification `/internal/email/send` đồng bộ qua HTTP; Notification gửi SMTP và ghi email delivery log. Lỗi SMTP trả lỗi, tài khoản có thể đã được tạo nhưng token pending bị expire; không suy ra toàn bộ register đã rollback xuyên hai DB.
4. Liên kết `/?verify=...` được UI đổi thành `POST /api/auth/verify-email/:token`; token hợp lệ/chưa dùng/chưa hết hạn → đánh dấu email verified và token used. Auth/User ở hai DB nên cần đối soát khi lỗi mạng/DB giữa hai thao tác; không có giao dịch xuyên DB.
5. Gửi lại: `POST /api/auth/resend-verification`, generic response tránh enumeration, cooldown 60 giây; expire token cũ, tạo token 24 giờ mới. Không gửi cho user không tồn tại, inactive hoặc đã verified.
6. `POST /api/auth/login` kiểm tra bcrypt, `is_active`, email verified; tạo cookie session/refresh. `GET /api/auth/me`, `/session/validate`; refresh rotate one-time, logout hủy session/revoke token. Account status được quản trị đồng bộ với active flag; không tự thêm trạng thái đăng nhập backend mới.

Căn cứ: [authRoutes](../../services/auth-service/src/routes/authRoutes.ts), [authController](../../services/auth-service/src/controllers/authController.ts), [authService](../../services/auth-service/src/services/authService.ts), [accountService](../../services/auth-service/src/services/accountService.ts), [authRepository](../../services/auth-service/src/repositories/authRepository.ts), [userRepository](../../services/auth-service/src/account/repositories/userRepository.ts).

### 3.2. Kích hoạt staff, profile, mật khẩu và trạng thái

| Nghiệp vụ | API/records/điều kiện |
| --- | --- |
| Tạo staff | Admin `POST /api/users`, chỉ BTC/REFEREE theo controller; BTC bắt buộc school UUID, school phải UNIVERSITY/COLLEGE và tồn tại. Auth tạo mật khẩu placeholder ngẫu nhiên, `is_active=false,email_verified=false`; `staff_account_invites` token 24 giờ. Không gửi mật khẩu thực qua API/email |
| Kích hoạt | `POST /api/auth/activate-account` token 64 hex + password ≥8; repository consume invite, set password và active/verified. Admin resend qua `/api/users/:id/resend-activation`; chỉ pending staff |
| Quên/reset mật khẩu | `/api/auth/forgot-password`, `/reset-password`; `password_resets` TTL 1 giờ, một lần; reset thành công revoke refresh và Redis sessions. Generic response cho email không phù hợp |
| Đổi password đang đăng nhập | `PATCH /api/users/me/change-password`, mật khẩu hiện tại + mới, không chỉ sửa profile; giữ logic thu hồi phiên hiện hành |
| Hồ sơ | `GET/PATCH /api/users/me`; `account_profiles.profile_data` và `account_profile_history`. User không tự đổi school/roles/accountStatus; studentId và các trường player chỉ sửa theo role. Hồ sơ cầu thủ gồm ngày sinh, giới tính, khoa/ngành/khóa, vị trí, chân thuận, chiều cao/cân nặng; thành tích chỉ đọc nguồn chính thức |
| Đổi email | `POST /api/users/me/email-change`: currentPassword + email mới; `email_change_requests` 24 giờ, email cũ giữ nguyên tới khi `/api/auth/confirm-email-change/:token`; xác nhận thành công thu hồi phiên/token |
| Admin sửa/khóa/vô hiệu | `PATCH /api/users/:id`, `ACTIVE/LOCKED/DISABLED`, `is_active`, lý do tối đa 500; lịch sử profile/admin audit. Chặn thao tác làm mất Admin cuối và BTC hoạt động cuối của trường theo guard; không hard delete user trong router này |
| Trạng thái “chờ xác minh” | Không có enum account_status PENDING: thể hiện bằng `email_verified=false` và có thể `is_active=true` (public) hoặc false (staff chưa kích hoạt). `ACTIVE` một mình không đủ cho login |

Căn cứ: [userRoutes](../../services/auth-service/src/account/routes/userRoutes.ts), [userController](../../services/auth-service/src/account/controllers/userController.ts), [staffInvitationRepository](../../services/auth-service/src/account/repositories/staffInvitationRepository.ts), [password reset service](../../services/auth-service/src/account/services/passwordResetService.ts), [email change repository](../../services/auth-service/src/account/repositories/emailChangeRepository.ts). SMTP success ở log không phải xác nhận quyền sở hữu email; quyền sở hữu chỉ hoàn tất khi consume token hợp lệ.

### 3.3. Yêu cầu Player/Captain

`POST /api/users/me/role-applications` cần active + verified, chưa có role đích, không có PENDING cùng role, `institutionId`, `message` 1–2.000 và `applicationData`. Cả hai cần `birthDate,gender,phone,faculty,evidenceUrl`; Player thêm `major,studentId,academicYear,playingPosition,dominantFoot`; Captain thêm `representativeType,teamPosition,reason,commitment` (chuỗi `"true"`), OTHER cần diễn giải. Evidence là HTTP(S) URL, không có upload/kiểm chứng giấy tờ tự động được chứng minh ở đây. Position GK/DEF/MID/FWD, dominantFoot RIGHT/LEFT/BOTH.

Role application: `PENDING → APPROVED | REJECTED | WITHDRAWN`. User được sửa/rút khi PENDING; trường đã verified không được đổi bằng đơn mới. `GET /api/users/role-applications`, `PATCH /api/users/role-applications/:id`: Admin toàn hệ thống; BTC đúng institution. Khi duyệt: INSERT user_roles, set institution và player profile/studentId nếu cần, lưu `account_profile_history`, gửi in-app notification; **không phải email mời CLB hoặc giải**. Không có form tự xin BTC/REFEREE/ADMIN trong luồng này.

### 3.4. Bulk account không gửi email — phân tích, chưa thực hiện

Các seed hiện tại ghi trực tiếp account qua pool/repository: bcrypt hợp lệ + `users.is_active=true,email_verified=true,account_status=ACTIVE`, user_roles, institution, profile và demo registry có ID ổn định. Chúng không gọi public register/issueVerificationEmail nên không phát hàng trăm verification mails. Đây là **tài khoản fixture đã chuẩn bị**, không chứng minh người thật đã verify. Không cần và không được biến luồng đăng ký thật thành auto-verify.

Một fixture bulk hợp lệ cần email unique/lowercase, hash password được tạo hợp lệ (không copy plaintext), role và school đúng, profile/studentId cần thiết, không trùng ID hoặc nhận nhầm account người thật. Không bắt buộc tạo hàng trăm token verification rồi fake-consume. Luồng email thật cần giữ một nhóm account chưa tồn tại để người dùng tự register/verify riêng. Seed account hiện có chỉ hỗ trợ tối đa 32×20 Player mỗi namespace; **không thể chỉ đặt một biến thành 900 hoặc 45 đội và kỳ vọng script chấp nhận**. Chưa viết/đề xuất chạy seed mới; các điều kiện ở mục 16 phục vụ quyết định sau.

## 4. Trường, CLB/đội và thành viên

### 4.1. Trường và nhiều BTC

`institutions`: code/name/shortName/admissionCode/type/address/website/city/source metadata/contact, status `DRAFT/ACTIVE/SUSPENDED` và isActive. Admin tạo/sửa/status/history tại `/api/institutions`, `/manage`, `/:id`, `/:id/status`, `/:id/history`. Hoạt động/tiếp nhận cần ACTIVE, is_active và ít nhất một BTC active + verified được Auth xác nhận. Gán BTC được cho trường DRAFT để tránh vòng lặp “chưa ACTIVE không cấp BTC/chưa BTC không ACTIVE”. Một trường có nhiều BTC (`users.institution_id`, nhiều user_roles BTC), không có unique một BTC/trường. Lịch sử ở `institution_change_history`; không xóa trường qua router hiện hành.

Căn cứ: [institutionService](../../services/organization-service/src/services/institutionService.ts), [institutionController](../../services/organization-service/src/controllers/institutionController.ts), [Auth userRepository school assignment](../../services/auth-service/src/account/repositories/userRepository.ts).

### 4.2. CLB là gì và tạo thế nào

**CLB và đội bóng dùng cùng entity `teams`**, không có cặp bảng clubs/team độc lập hay một CLB chứa nhiều đội con. `club_requests` là đơn thành lập; khi APPROVED tạo một teams row, giữ `approved_team_id`. Captain có thể có nhiều teams; roster từng giải và đội hình từng trận là dữ liệu khác.

Luồng UI chính: Captain đã có verified-school → `POST /api/club-requests`; school/applicant/captain name lấy context Auth. Tên 1–255, shortName ≤100, description ≤5.000, unitName ≤255, contactEmail hợp lệ, phone 7–30 theo pattern, logo HTTP(S), initialMembers tối đa 25 bản khai. Status PENDING/APPROVED/REJECTED. BTC cùng trường `PATCH /api/club-requests/:id`, reject cần note; approve kiểm tra trường active, tên đội không trùng trong trường, transaction tạo teams. **InitialMembers chỉ là JSON đơn khai, không tự tạo account/players và không phải lời mời đã được thành viên xác nhận.** Admin được xem requests nhưng router review chỉ BTC, không cấp quyền từ isAdmin nhánh helper không được public route sử dụng.

**Đường API tồn tại song song trong baseline nghiệp vụ (không tạo mới trong lần này):** `POST /api/teams` cho Captain cùng verified-school tạo đội trực tiếp, không kiểm tra club-request APPROVED. Đây là khác biệt cần xử lý chính sách nếu yêu cầu mọi CLB bắt buộc qua BTC; không mô tả sai rằng API hiện đã cưỡng chế toàn bộ đi qua xét duyệt. UI mới ưu tiên đơn CLB; không sửa backend để bít đường này trong báo cáo.

Căn cứ: [clubRequestController](../../services/organization-service/src/controllers/clubRequestController.ts), [clubRequestService](../../services/organization-service/src/services/clubRequestService.ts), [clubRequestRepository.reviewClubRequest](../../services/organization-service/src/repositories/clubRequestRepository.ts), [teamController.createTeam](../../services/organization-service/src/controllers/teamController.ts), [teamService.createNewTeam](../../services/organization-service/src/services/teamService.ts).

### 4.3. Membership: không có luồng email mời CLB riêng được xác minh

Player có role và school trùng đội → `POST /api/player-requests` → PENDING; chỉ Captain sở hữu đội `PUT /api/player-requests/:id` APPROVED/REJECTED. Approval tạo players liên kết user, từ chối cần lý do, giữ reviewer/timestamp. Player xem/sửa pending hoặc nộp lại rejected, rút pending qua `/withdraw`. Một user không được có membership active ở đội khác; partial unique index là lớp bảo vệ DB. Có in-app notification cho Captain/Player. **Không tìm thấy entity/endpoint “Captain gửi email mời gia nhập CLB, Player bấm accept token” riêng**; không được đồng nhất tournament invitation với lời mời CLB.

Captain còn API `/players` thêm hồ sơ thành viên trực tiếp (có thể có/không userId), sửa `/players/:id`; validation tên, ngày sinh, số áo/vị trí, giới hạn teams.max_players mặc định 25. Player không liên kết user vẫn là hồ sơ CLB nhưng **không thể nhận/xác nhận lời mời giải**. Cờ isCaptain trong players không cấp TEAM_CAPTAIN. Các thao tác membership kết thúc phải theo leave-request; cập nhật leftAt trực tiếp bị controller chặn.

Rời đội: `/api/player-leave-requests` PENDING → Captain APPROVED/REJECTED hoặc owner WITHDRAWN; approval kiểm tra roster của các giải chưa COMPLETED/CANCELLED, nếu còn thì chặn. Khi được duyệt set players.left_at, giữ lịch sử. Reminder hơn 3 ngày chỉ nhắc, không tự duyệt hoặc tự chuyển quyền cho BTC. Các thông báo là in-app, không thấy SMTP membership token.

Căn cứ: [institutionController](../../services/organization-service/src/controllers/institutionController.ts), [institutionRepository player requests](../../services/organization-service/src/repositories/institutionRepository.ts), [playerMembershipService](../../services/organization-service/src/services/playerMembershipService.ts), [membershipRequestRepository](../../services/organization-service/src/repositories/membershipRequestRepository.ts), [teamService players](../../services/organization-service/src/services/teamService.ts).

### 4.4. Đội đủ điều kiện nộp hồ sơ giải

Đội tồn tại, Captain đang đăng nhập sở hữu đúng teams.captain_id; institution liên kết và ACTIVE/có BTC; scope/allowlist/bậc đào tạo phù hợp giải; kỳ nhận hồ sơ đang mở; chưa có registration cùng team+tournament; đủ thành viên active có user-link, tên/MSSV và lời mời ACCEPTED cho giải này; roster/số áo/GK/starter đáp ứng mục 6. Giới hạn thực tế nộp mới ở Organization là **min(teams.max_players,30)** dù form draft/invite cho tới 40 và tournament max có thể lớn hơn. School/name/logo/contact không tự thay thế eligibility. Member CLB ≠ roster giải ≠ lineup trận ≠ đã ra sân.

## 5. Tạo giải, điều lệ và vòng đời

### 5.1. Toàn bộ đầu vào tạo giải

API `POST /api/tournaments` chỉ BTC có verified-school; school tổ chức lấy từ context, createdBy lấy user ID, không nhận quyền sở hữu do trình duyệt tự khai. Các giới hạn dưới đây là **validation hiện tại**, không suy diễn từ luật bóng đá. “Không có default” nghĩa client phải cung cấp giá trị; DB default không bảo đảm request thiếu trường vượt được service.

| Trường đầu vào | Bắt buộc/default thực tế | Kiểm tra/ý nghĩa |
| --- | --- | --- |
| `name` | Bắt buộc | Chuỗi không rỗng; cột varchar(255), không thấy service tự sinh tên |
| `description` | Tùy chọn; null nếu rỗng | Mô tả |
| `location` | Bắt buộc | Không rỗng |
| `organizerName`, `organizerContactName` | Bắt buộc | Không rỗng |
| `organizerEmail` | Bắt buộc | Email hợp lệ |
| `organizerPhone` | Interface có trường; service không buộc nonempty, repository lưu null nếu rỗng | Không được ghi là bắt buộc backend chỉ vì form có dấu * |
| `scope` | Bắt buộc | `SINGLE_INSTITUTION / INTER_SCHOOL` |
| `organizingInstitutionId`, `createdBy` | Server xác định | BTC school và user ID; creator được thêm vào tournament_organizers/history |
| `allowedInstitutionIds` | Mặc định [] tại controller | UUID unique; nội bộ đúng một school và bằng school BTC; inter-school có thể allowlist |
| `allowedInstitutionLevels` | Mặc định UNIVERSITY + COLLEGE | Không rỗng, unique, chỉ hai bậc; gồm bậc school BTC và school được chọn |
| `allInstitutionsAllowed` | Nếu không khai: true khi INTER_SCHOOL và allowlist rỗng | INTER_SCHOOL false cần ít nhất một school; school BTC phải nằm trong phạm vi |
| `defaultMaxTeamsPerInstitution` | null = không hạn mức riêng | Nếu có: integer ≥1 |
| `institutionTeamLimits` | [] | Mỗi school unique, maxTeams null hoặc integer ≥1; school phải phù hợp scope/bậc. Override hiện hữu null có nghĩa không giới hạn tại reservation; bước lock có cách fallback khác (B02 mục 17), cần thống nhất trước khi thiết kế dữ liệu |
| `footballFormat` | Bắt buộc | 5, 7 hoặc 11; không tự coi sân 5 là futsal nếu chưa chọn căn cứ |
| `competitionFormat` | Bắt buộc | ROUND_ROBIN / GROUP_AND_KNOCKOUT / KNOCKOUT |
| `minTeams`, `maxTeams` | Không default controller | Integer ≥2, max ≥min; create service không có trần 32 riêng nhưng draw/bracket có trần 32 |
| `minPlayers` | Không default | Integer ≥footballFormat, không vượt maxPlayersPerTeam |
| `maxPlayersPerTeam` | Không default | Integer ≥1 và ≥minPlayers; nộp mới còn bị cap Organization/team ở mục 4.4 |
| `minGoalkeepers` | 1 | Integer ≥0 và ≤maxPlayersPerTeam; xem xung đột thủ môn dự bị ở mục 17 |
| `startDate`, `endDate` | Bắt buộc | Ngày YYYY-MM-DD hợp lệ, start ≤end |
| `registrationStart`, `registrationEnd` | Bắt buộc | Ngày hợp lệ, start <end, registrationEnd ≤tournament start; lưu đầu ngày/cuối ngày theo +07:00 |
| `eligibilityDescription` | Bắt buộc kiểu string, service cho chuỗi rỗng | Không có bộ máy tự đọc mô tả để xác minh giấy tờ |
| `roundRobinLegs` | 1 | 1 hoặc 2 |
| `maxTeamsPerGroup` | null | Hybrid phải integer 3..maxTeams; RR/KO không chia nhiều bảng như hybrid |
| `advancingTeamsPerGroup` | Không default | Integer ≥1; hybrid nhỏ hơn maxTeamsPerGroup; tổng suất ở cấu hình capacity 2..32; khi draw thật mỗi bảng phải đủ suất |
| `knockoutDecisionMethod` | PENALTIES_ONLY | PENALTIES_ONLY / EXTRA_TIME_THEN_PENALTIES |
| `extraTimeMinutes` | 30 | Integer 1..60 ngay cả khi chọn penalties-only; khi tác nghiệp phải phù hợp căn cứ luật, chia hai hiệp được |
| `plannedPitchCount` | 1 | Integer 1..30; là dự kiến, không tự tạo venues/availability |
| `playableHoursPerDay` | 8 | Số hữu hạn 1..24 |
| `pointsForWin`, `pointsForDraw`, `pointsForLoss` | Không default controller | Integer ≥0; không có guard bắt buộc win>draw>loss; không tự gán 3/1/0 nếu thiếu |
| `rankingCriteria` | Bắt buộc | Danh sách unique, bắt đầu POINTS; tiếp theo trong GOAL_DIFFERENCE, GOALS_FOR, HEAD_TO_HEAD, FAIR_PLAY, LOT_DRAW |
| `yellowCardsForSuspension`, `suspensionMatches` | Không default | Integer ≥1 |
| `complaintWindowHours` | Không default | Integer ≥1; thời hạn kháng nghị là trường bổ sung riêng, không dùng chung |
| `minimumRestMinutes` | Không default | Integer ≥30 |
| `matchDurationMinutes` | Không default | Integer ≥1; scheduling riêng có giới hạn duration 1..240 và profile hiệp phải khớp |
| `forfeitPolicy` | Không default | ORGANIZER_DECISION / WALKOVER / NO_AUTOMATIC_RESULT |
| `forfeitWinnerScore`, `forfeitLoserScore` | Không default | Integer ≥0; lúc quyết định xử thua phải winner>loser; create chỉ kiểm tra không âm |

`competitionConfig` nếu bỏ toàn bộ object được controller tạo với các giá trị dưới; nếu gửi một object thiếu key thì không tự merge từng key:

| Key | Default | Giới hạn/điều kiện |
| --- | --- | --- |
| `groupCountMode`, `groupCount` | AUTO_BY_CAPACITY, null | FIXED cần integer ≥2, ≤floor(maxTeams/2), capacity đủ chứa maxTeams |
| `groupAllocation` | BALANCED | BALANCED / TOP_UP_FIRST; mỗi bảng cuối cùng ≥2 |
| `sameInstitutionPolicy` | NONE | NONE / PREFER_SEPARATE / REQUIRE_SEPARATE; KO không áp dụng tách trường |
| `knockoutPairing` | GROUP_RANK | GROUP_RANK / REDRAW / FIXED_CROSSOVER; REDRAW chưa có kết quả redraw KO chính thức để hoàn tất ở pipeline hiện tại |
| `fixedPairingRule` | STANDARD_CROSSOVER | Interface có chuỗi; không thấy validator tạo giải kiểm tra giá trị tùy ý. Không cam kết parser mọi quy tắc nhập tự do |
| `knockoutLegs` | 1 | Model cho 1/2, **fixture KO hiện chỉ một lượt**, cấu hình 2 không phải tính năng aggregate-score đã hoàn thiện |
| `thirdPlaceMatch` | false | Boolean; khi sinh fixture cần ít nhất 4 entrants/qualifiers |
| `byePolicy` | AUTOMATIC | AUTOMATIC / SEEDED_FIRST |
| `schedulingStartTime`, `schedulingEndTime` | 08:00, 22:00 | HH:mm hợp lệ, start<end; dùng giờ Việt Nam; không hỗ trợ cửa sổ xuyên nửa đêm bằng hai key này |

Căn cứ: [TournamentCreateInput/TournamentRules](../../services/tournament-service/src/models/tournament.ts), [controller createTournament](../../services/tournament-service/src/controllers/tournamentController.ts), [createNewTournament/updateTournamentInfo](../../services/tournament-service/src/services/tournamentService.ts), [createTournament/reservation](../../services/tournament-service/src/repositories/tournamentRepository.ts), [TournamentCreateForm](../../apps/web-client/src/components/TournamentCreateForm.tsx). Giá trị UI khởi tạo không thay cho default API; schema chi tiết xem Phụ lục A.

### 5.2. Điều lệ gốc, văn bản và bổ sung tác nghiệp

Tạo giải lưu transaction: tournaments DRAFT; registration_period; tournament_rules có cấu trúc; ranking criteria có thứ tự; allowlist/limits; regulations văn bản mặc định; regulation_versions v1; organizer/history. Repository hiện INSERT rules `published_version=1,published_at=NOW()` nhưng object trả ngay từ create ghi `publishedVersion=0,publishedAt=null`: **khác biệt SOURCE cần đối soát bằng GET lại**, không được lấy response create làm snapshot cho seed. Một số seed khác tạo rules version 0; có giải OPEN không chứng minh đủ căn cứ cho draw/tác nghiệp.

Regulations văn bản tạo/sửa/xóa chỉ DRAFT. Update giải chỉ cho thay dates/maxTeams/thể thức/cấu hình/lượt/advancement/extra-time khi DRAFT; name/description/location nằm trong update riêng. Các trường khác của create không tự có endpoint update chỉ vì form hiển thị. Route thêm regulation_versions lưu version/title/content/effectiveDate, không tự viết lại rules có cấu trúc hoặc rule binding của trận.

**Bổ sung tác nghiệp là một lớp riêng**, `regulation_operation_rules` DRAFT/PUBLISHED, revision, reason, base_regulation_version và base_snapshot. BTC có quyền giải chọn bộ căn cứ: IFAB_2026_27 (11), VFF_7_433_2023 (7), FIFA_FUTSAL_2026_27 (5/futsal) hoặc DECLARED_RULES (cần sport/edition/nguồn HTTPS). Đây là các profile được source hỗ trợ, không phải báo cáo kiểm định tính pháp lý của liên kết luật bên ngoài. Null nghĩa **chưa quyết định**, không phải default cho phép. Publish chỉ yêu cầu căn cứ đủ; từng thao tác vẫn bị khóa nếu nhóm rule còn thiếu.

Các trường `rules.values` hiện có, đầy đủ theo `MATCH_RULE_FIELDS`:

| Nhóm | Keys và lựa chọn/ràng buộc |
| --- | --- |
| Đội hình | startingPlayers ≥1 (=5/7/11 theo format); minimumPlayers ≥1 và ≤startingPlayers; maxSubstitutes ≥0; goalkeepers ≥1; shirtNumbers UNIQUE/UNIQUE_1_99; lineupSubmissionMinutes,lineupEditMinutes ≥0 hoặc null; lateLineupAuthority text |
| Thời gian | periods ≥1 nhưng implementation chỉ chấp nhận 2; periodMinutes ≥1; halfTimeMinutes ≥0; clockMode CONTINUOUS/STOPPED; addedTime REFEREE_ALLOWANCE/NO_ADDED_TIME; timeoutsPerPeriod,timeoutSeconds ≥0 |
| Thay người | substitutionMode LIMITED/ROLLING; maxSubstitutions,substitutionOpportunities ≥0; returnSubstitutes YES/NO; extraTimeSubstitutions,extraTimeOpportunities ≥0. ROLLING không dùng số lần/cơ hội giới hạn |
| Kỷ luật | redCardReduction REST_OF_MATCH/FUTSAL_TWO_MINUTES/DECLARED; disciplineScope TOURNAMENT/STAGE/DECLARED; suspensionStarts NEXT_TEAM_MATCH/DECLARED; cardResetPolicy CARRY_ALL/RESET_BEFORE_KNOCKOUT/RESET_EACH_STAGE/DECLARED; directRedSuspensionMatches,secondYellowSuspensionMatches ≥0; secondYellowAccumulation,directRedYellowAccumulation COUNT_FIRST/EXCLUDE_MATCH; shootoutDiscipline CARRY_CARDS/RED_ONLY; concurrentSanctions SEQUENTIAL/CONCURRENT |
| Phân định | groupDrawPolicy ALLOW_DRAW/PENALTIES_ONLY/EXTRA_TIME_THEN_PENALTIES; shootoutKicks ≥1. KO decision/extra-time lấy điều lệ gốc theo stage, không thay bằng groupDrawPolicy |
| Khiếu nại/kháng nghị | complaintAnchor ACTUAL_ENDED_AT/FINALIZED_AT/PUBLISHED_AT/DECLARED; appealWindowHours ≥0; appealAnchor DECISION_PUBLISHED_AT; appealPolicy text; complaintsBlockCompletion YES/NO; completionWaitPolicy NO_WAIT/WAIT_DECLARED_WINDOWS |
| Quản lý trận/giải | cancelledMatchPolicy EXCLUDE_FROM_COMPETITION/REQUIRES_REPLACEMENT; matchInterruptionPolicy,matchCancellationPolicy,resultRecognitionPolicy text; tournamentStartPolicy,tournamentCompletionPolicy BTC_CONFIRM; lateArrivalPolicy text |
| Xếp hạng | fairPlayPolicy text; fairPlayYellow,fairPlaySecondYellow,fairPlayRed,fairPlayYellowRed ≥0; headToHeadPolicy POINTS/GOAL_DIFFERENCE/GOALS_FOR/POINTS_GOAL_DIFFERENCE_GOALS_FOR |

Tất cả numeric là integer theo validator, text ≤4.000 ký tự; key lạ bị từ chối. Những key có giá trị fixed theo profile không được sửa tùy ý. IFAB: starters11/min7/GK1, bench3..15, half≤45, break≤15, substitutions≤5; VFF7: starters7/min4/GK1, bench≤13, half≤35, break≤10, limited7 substitutions/4 opportunities, không quay lại; futsal: starters5/min3/GK1, bench≤9, half≤20, stopped clock, timeout1×60, rolling. Chọn law không điền hết mọi policy. Extra-time VFF7 phải 20 phút, IFAB ≤30, futsal ≤10, phải chẵn để chia hiệp trong resolver. Không dùng minPlayers roster giải thay minimumPlayers bắt đầu trận.

Các gate `missing.LINEUP/CLOCK/SUBSTITUTION/SHOOTOUT/DISCIPLINE/FINALIZE` được resolver tính. Sau publish bổ sung, phải **apply** vào các trận chưa tác nghiệp bằng `/api/tournaments/:id/fixtures/operation-rules/apply`; binding revision và base/draw version phải khớp, không tự áp rule mới lên trận đã bắt đầu hoặc đã confirmed lineup. Giải COMPLETED/CANCELLED không bổ sung qua luồng thường. Source: [MATCH_RULE_FIELDS/validate/resolve](../../packages/shared/src/matchOperationRules.ts), [controller](../../services/tournament-service/src/controllers/matchOperationRulesController.ts), [repository](../../services/tournament-service/src/repositories/matchOperationRulesRepository.ts), [Match rule binding](../../services/match-service/src/services/matchOperationRulesService.ts).

### 5.3. Vòng đời giải và công bố

| Từ → đến | Cách/điều kiện thực tế |
| --- | --- |
| DRAFT → OPEN_REGISTRATION | BTC update trạng thái; create đã kiểm tra thông tin. Transition function không tự kiểm tra lại đầy đủ law supplement hoặc mở đúng giờ; nhận hồ sơ vẫn kiểm tra period. Không coi OPEN là “mọi bước đã ready” |
| OPEN_REGISTRATION → REGISTRATION_CLOSED | Sweep hết hạn (15 giây, và một số read repository gọi closeExpired), không cho PUT tự đóng thông thường. Manual TEST_CLOSE/TEST_REOPEN chỉ dev/test và feature flag có audit |
| REGISTRATION_CLOSED → ROSTER_LOCKED | Approved min/max, scope, roster, GK/starters, quota school, format khả thi; xử lý yêu cầu rút/review đang mở; queue rule mục 7; immutable roster lock snapshot |
| ROSTER_LOCKED → PREPARING | Published draw; fixture/schedule có gate riêng, không chỉ tăng workflow step |
| PREPARING → IN_PROGRESS | Operations start: có ít nhất một trận đủ hai đội, fixture/schedule/crew đã công bố và readiness hợp lệ; không bắt buộc mọi phân công toàn giải |
| IN_PROGRESS/PAUSED → COMPLETED | Completion workflow có fences Match + Discipline + Tournament, tất cả blocker mục 12 đã giải quyết |
| IN_PROGRESS → PAUSED, hoặc → CANCELLED | Enum/transition map có, nhưng generic update **từ chối** và yêu cầu workflow có lý do/audit; chưa khẳng định có UI đóng/mở/hủy toàn giải đầy đủ chỉ từ enum |

Stepper 8 bước là vị trí giao diện, không phải 8 enum vòng đời. Frontend còn ánh xạ workflow legacy; không seed `current_step=8` thay cho dữ liệu đã hoàn tất. Căn cứ: [assertTournamentStatusTransition/assertWorkflowStepAvailable](../../services/tournament-service/src/services/tournamentService.ts), [operations controller](../../services/tournament-service/src/controllers/tournamentController.ts), [TournamentProgressSteps](../../apps/web-client/src/components/TournamentProgressSteps.tsx).

## 6. Đăng ký đội và xác nhận cầu thủ — luồng chi tiết

### 6.1. Ba loại xác nhận độc lập

| Xác nhận | Chủ thể, record và tác dụng |
| --- | --- |
| Email tài khoản | Auth `users.email_verified` + email_verifications token, xác minh quyền sở hữu email, cho phép login; **không tạo membership/roster** |
| Thành viên CLB | Player join-request và Captain duyệt → `players` user/team/left_at. Hoặc Captain thêm thành viên bằng API hiện có. **Không có token/email mời CLB riêng được tìm thấy** |
| Tham gia giải cụ thể | `tournament_player_invitations` team+tournament+player+player_user_id, Player ACCEPTED + Tournament ACTIVE claim; vẫn chưa là hồ sơ đội APPROVED hoặc lineup trận |

### 6.2. Từ chọn giải đến BTC nhận hồ sơ

1. Captain xem giải qua component công khai, chọn đội do mình quản lý; API options/eligible-players xác minh trường, dates, scope. Chưa có registration cùng team+tournament. Actor không tự khai institutionId khác trường đội để đổi quota.
2. Lưu draft: `GET/PUT /api/teams/:teamId/tournaments/:tournamentId/registration-draft`. `tournament_registration_drafts` khóa `(team_id,tournament_id)`, roster JSON, notes ≤2.000, updatedBy. Draft tối đa 40 players unique, active trong CLB, user-link; role PLAYER/PLAYING_CAPTAIN/VICE_CAPTAIN, lineup STARTER/SUBSTITUTE, position GK/DEF/MID/FWD, số áo dự kiến 1..99 hoặc null. Draft không xuất hiện trong queue BTC.
3. Gửi lời mời: `POST /api/teams/:teamId/tournaments/:tournamentId/invitations`, 1..40 players. Từng player phải active, cùng team, userId, tên và MSSV; kiểm tra no duplicate player/jersey, date-conflict với claims/reservations, tournament có start/end. Default expiry 7 ngày; custom tương lai trong 30 ngày. Rule của giải/registration snapshot quyết định có được mở thay đổi hay không; bổ sung sau lock chỉ từng player ngoại lệ.
4. Repository transaction INSERT `tournament_player_invitations`: IDs giải/đội/player/user/inviter; competitionRole, lineupRole, goalkeeper, jersey/position snapshot, message, expiresAt, tournament dates/name snapshot; status PENDING, chưa responded. Unique partial index chặn nhiều lời mời còn hiệu lực cho cùng ngữ cảnh. Một PENDING không giữ quyền tham gia, có thể nhận nhiều giải giao ngày trước khi chấp nhận.
5. Controller enqueue Organization notification outbox tới user. Worker gửi in-app, rồi lấy **verified account contact** từ Auth, gọi Notification tournament-invitation email. Email có link `/player?invitation=<id>` và expiry, **không có bearer token tự accept**. Cần session Player đúng `player_user_id`; SMTP lỗi không làm lời mời trong app mất khả năng phản hồi.
6. Player xem `/api/tournament-invitations/my`; read endpoint này có sweep UPDATE PENDING quá hạn thành EXPIRED, nên lần audit chỉ đọc SQL chứ không gọi API này. `POST /api/tournament-invitations/:id/respond` chỉ ACCEPTED hoặc DECLINED, owner đúng, chưa hết hạn, snapshot cho phép. ACCEPTED trước hết gọi Tournament reserve-claim có khóa theo player, so sánh date inclusive với giải khác; conflict trả lỗi và lời mời có thể INVALIDATED. Sau claim thành công Organization đổi status/respondedAt; nếu local response fail có bù release claim.
7. Chấp nhận thành công còn invalidate những PENDING khác giao ngày cùng player/user, lưu conflict tournament/reason, enqueue notification idempotent cho các bên. Thao tác nhận lại cùng invitation đã ACCEPTED có nhánh idempotent, không được coi mọi request lặp là tạo roster mới.
8. Captain chọn roster **chỉ từ ACCEPTED**. POST `/api/registrations` gửi teamId,tournamentId,notes,roster[]. Server lấy role/position/jersey/GK từ invitation, không tin toàn bộ snapshot client. Tất cả player active, unique, có tên/MSSV; tối đa min(team.maxPlayers,30). Đúng footballFormat starters, đúng một starter GK; tổng min/max theo giải, minGoalkeepers, jersey unique. Roster giải hiện yêu cầu GK phải STARTER; xem giới hạn minGoalkeepers>1 ở mục 17.
9. Organization gọi Tournament `/internal/tournaments/:id/registration-reservations`. Controller nội bộ xác minh team/school/eligibility; require confirmed roster; transaction kiểm tra period OPEN, quota, player conflicts và claims. Tạo reservation cùng registration UUID, roster_player_ids; ban đầu persisted=false, lease 15 phút. Trả PENDING khi còn quota approved, WAITLIST khi số approved giải/school đã đầy. **PENDING không đồng nghĩa có suất approved được bảo đảm**.
10. Organization tạo `team_registrations` (unique team+tournament, status PENDING, submitted_at, sequence FIFO, version1, submitted_roster), `rosters` snapshot từng player, `team_registration_versions` action SUBMITTED. Role STARTER tại đây là kế hoạch roster giải, không phải đã nộp đội hình mọi trận. Sau local commit, sync reservation persisted=true/expiry infinity; WAITLIST thì cập nhật và thêm history tương ứng.
11. Lỗi local create → compensate reservation WITHDRAWN; lỗi tạo roster giữ registration WITHDRAWN và history để đối soát, không hard-delete dấu vết. Vì liên service không atomic, kết quả lỗi không được kết luận “không có bản ghi nào được tạo”.
12. BTC thuộc creator/organizer của **giải đó**, không phải BTC trường đội một cách tự động, xem `/api/tournaments/:id/registrations`, summary, school counts/history. Queue chính nhận submitted PENDING; draft và DRAFT_CHANGES không trở thành một application mới. Đội đang sửa submitted-version bị chặn quyết định cho đến gửi lại/hủy chỉnh sửa.

Căn cứ chính: [TournamentWorkflowPanel](../../apps/web-client/src/components/TournamentWorkflowPanel.tsx), [tournamentInvitationController](../../services/organization-service/src/controllers/tournamentInvitationController.ts), [invitation repository](../../services/organization-service/src/repositories/tournamentInvitationRepository.ts), [registerTeamForTournament](../../services/organization-service/src/services/teamService.ts), [teamRepository create/snapshot](../../services/organization-service/src/repositories/teamRepository.ts), [reservation controller](../../services/tournament-service/src/controllers/tournamentController.ts), [reserveTournamentRegistration/claims](../../services/tournament-service/src/repositories/tournamentRepository.ts), [mail worker](../../services/organization-service/src/services/organizationNotificationOutboxService.ts).

### 6.3. Trạng thái và ngoại lệ

| Đối tượng | Trạng thái thực tế và giới hạn |
| --- | --- |
| Draft | DRAFT hoặc DRAFT_CHANGES; bảng riêng, không phải team_registrations.status=DRAFT |
| Invitation | PENDING, ACCEPTED, DECLINED, EXPIRED, CANCELLED, INVALIDATED, WITHDRAWN; DB check còn cho `CONFLICTED` legacy, TypeScript union hiện bỏ giá trị này. Không tự seed CONFLICTED làm trạng thái mới của UI |
| Registration | PENDING, APPROVED, REJECTED, APPROVAL_REVOKED, REVISION_REQUIRED, NEEDS_SUPPLEMENT, WITHDRAWN, WAITLIST, CONFLICT_ADJUSTMENT_REQUIRED |
| Roster | lineupRole STARTER/SUBSTITUTE; competitionRole PLAYER/PLAYING_CAPTAIN/VICE_CAPTAIN; reviewStatus PENDING/APPROVED/REVISION_REQUIRED/REJECTED và is_verified là cột legacy. Luồng BTC hiện xét hồ sơ đội, không duyệt từng cầu thủ; draw-candidate repository đếm roster hiện có dù tên trường là verifiedRosterCount |
| Player withdrawal | PENDING/PROCESSING/APPROVED/REJECTED; không lấy invitation DECLINED thay yêu cầu rút ACCEPTED |

Captain cancel/remind chỉ khi invitation và snapshot còn cho phép; không cancel trực tiếp ACCEPTED. Player từ chối không vào roster, chưa xác nhận thì không nộp. Lời mời active trùng bị 409; không xóa lời mời cũ để giả hoàn thành. Hết hạn chỉ đổi PENDING, không tự expire ACCEPTED do ngày expiresAt sau đó đi qua. Khi ACCEPTED muốn rút: `/tournament-invitations/:id/withdrawal-requests` → Captain decision `/player-withdrawal-requests/:requestId/decision`; approve chỉ trước approval/lock theo điều kiện luồng, release claim, history và draft adjustment. Reject cần note ≥5. Khi có player-withdrawal PENDING/PROCESSING, BTC chưa được approve hồ sơ.

### 6.4. Bộ records tối thiểu của một hồ sơ PENDING hợp lệ

| Miền | Records và bất biến bắt buộc |
| --- | --- |
| Auth/User | Captain và mỗi Player có users active/verified, roles đúng, school assignment phù hợp; profile/MSSV đủ. Password hash hợp lệ; không cần verification token giả cho bulk fixture |
| Organization cơ sở | ACTIVE institution đủ BTC; active teams.captain_id đúng user; players cùng team, left_at null, user-link unique toàn hệ thống, tên/MSSV |
| Tournament cơ sở | Giải OPEN_REGISTRATION và period thực tế bao phủ thời điểm nộp; dates không mâu thuẫn, scope/bậc/allowlist/limits/rules đúng; BTC có assignment quản lý |
| Invitation | Mỗi roster player có một ACCEPTED row cho đúng tournament/team/player/user, responded_at hợp lệ; snapshot GK/role/jersey phù hợp; không vướng effective active invitation unique |
| Participation claim | Mỗi accepted invitation có `tournament_player_participation_claims` ACTIVE cùng UUIDs; không conflict inclusive với giải khác. Không chỉ ghi ACCEPTED ở Organization rồi bỏ claim |
| Application | team_registrations PENDING, ID unique ổn định xuyên service, institution snapshot, version ≥1, submitted_at và submission_sequence unique theo giải; submitted_roster bằng snapshot đã nộp, không có draft đang edit nếu muốn BTC bấm quyết định ngay |
| Roster | rosters cùng team/tournament/player, snapshot tên/MSSV/jersey/position, đúng min/max, footballFormat starters và đúng một GK; không buộc is_verified=true giả tạo chỉ để đẹp |
| Lịch sử | team_registration_versions SUBMITTED/version/actor/roster_snapshot nhất quán; không đặt APPROVED history cho PENDING |
| Reservation | tournament_registration_reservations cùng registrationId/team/tournament/school, status PENDING, persisted_in_organization=true, expires_at infinity, roster_player_ids khớp. Bảng participation_reservations dành approved không thay cho invitation claims |
| Hàng đợi/thư | Không có outbox decision đang PENDING/PROCESSING cho đội; không tạo notification/email outbox hàng loạt nếu mục tiêu fixture không gửi thư. Không fake email_delivery_logs SENT để chứng minh email |

Đây là yêu cầu tính hợp lệ, **không phải script INSERT được phép chạy**. Source hiện có seed chuẩn bị các nhóm records tương tự; cần review lại vì các seed legacy thiếu một số bất biến của flow mới. Để hồ sơ vẫn là PENDING thay vì WAITLIST, số APPROVED tại thời điểm nộp phải chưa đầy quota; số đơn PENDING có thể vượt maxTeams theo queue hiện tại.

## 7. Xét duyệt, FIFO, bổ sung và khóa roster

### 7.1. Quyết định và quota

BTC đúng giải `PUT /api/registrations/:id`: APPROVED/REJECTED/NEEDS_SUPPLEMENT (REVISION_REQUIRED cũ được chuẩn hóa tới NEEDS_SUPPLEMENT); reject/supplement cần note, supplement deadline tương lai. Queue dùng `submission_sequence` server, advisory lock theo giải; không xét nhảy đầu queue, không double-decision, chặn Captain đang sửa submitted-version. WAITLIST approval có thứ tự chờ riêng. Pending hồ sơ hợp lệ nộp trước hạn vẫn có thể được approve/reject sau đóng; **không mở bổ sung hoặc nộp lại khi đăng ký đã đóng**.

Quota hiện đếm **APPROVED + persisted=true**, không lấy mọi PENDING làm suất chính thức. Khi còn quota, nhiều PENDING vẫn được nhận; approve kiểm tra nguyên tử tổng và school cap, approved-player date reservations; đủ cap chuyển PENDING còn lại sang WAITLIST. Không tự động nâng WAITLIST lên APPROVED khi có suất: BTC phải quyết định. Đây là thay đổi so với đoạn SRS cũ “PENDING cùng chiếm chỗ”; xem mục 17.

Quyết định approved/rejected/withdrawn đi qua durable decision-outbox; Organization chỉ hoàn tất sau Tournament sync. 409 `REGISTRATION_DECISION_SYNC_PENDING` không phải quyền cho seed ghi thẳng APPROVED để bỏ qua lỗi. Cột reviewStatus/isVerified legacy không phải vòng xét duyệt cá nhân mới; `listTournamentDrawCandidates` đếm roster, lọc registration APPROVED ở lớp service. Không yêu cầu mọi roster row đã được BTC verify từng người nếu source không làm vậy.

### 7.2. Cập nhật, supplement, xem lại và rút

| Luồng | Điều kiện, dữ liệu và kết quả |
| --- | --- |
| Sửa PENDING | Còn registration window; tạo draft registration_id/base_version/editing_submitted=true/DRAFT_CHANGES. Snapshot gửi BTC giữ nguyên; BTC bị 409 nếu đang có draft. `/registrations/:id/resubmit` validate confirmations/rules/version, thay snapshot+rosters transaction, tăng version/history; giữ thứ tự PENDING khi phù hợp |
| NEEDS_SUPPLEMENT/REVISION_REQUIRED | Có note/deadline; Captain sửa/mời lại/nộp trước deadline và trước đóng đăng ký. Nộp lại về PENDING hoặc WAITLIST theo quota, không auto-approved. Worker expire hồ sơ chưa hoàn tất thành REJECTED với history/release |
| REJECTED nộp lại | Chỉ `resubmission_allowed=true` do BTC ghi khi reject và kỳ còn mở. Mặc định REJECTED cuối cùng; không POST registration trùng team+tournament |
| Xem lại APPROVED | `/registrations/:id/approval-reviews`, reason/responseDeadline; OPEN → RESPONDED/SUPPLEMENT_REQUIRED → RETAINED/REVOKED. REQUEST_SUPPLEMENT giữ suất approval theo flow review, không đồng nhất application NEEDS_SUPPLEMENT. REVOKE chỉ trước lock, tạo outbox và registration APPROVAL_REVOKED |
| Thay roster APPROVED trước lock | `/registrations/:id/change-requests`, kind APPROVED_AMENDMENT; điều lệ/size/GK, accepted invites, snapshot trước/sau, base version, reason. BTC `/registration-change-requests/:id/decision`; chưa duyệt không thay roster chính thức |
| Bổ sung sau lock | Kind LOCKED_PLAYER_ADDITION; trạng thái ROSTER_LOCKED/PREPARING/IN_PROGRESS; đúng một player mới, accepted invite, Match xác minh chưa qua hạn cuối vòng bảng và chưa xuất hiện, trong max; không phải mở roster tự do. Không suy ra KO có cùng điều kiện bổ sung |
| Tự rút chưa approved | `/registrations/:id/withdraw`, reason ≥10; PENDING/WAITLIST/NEEDS_SUPPLEMENT/REVISION_REQUIRED/CONFLICT_ADJUSTMENT_REQUIRED, không có decision sync. WITHDRAWN; cancel pending invitations, accepted → WITHDRAWN, release claims/reservation và history |
| Rút APPROVED | Tạo `/registrations/:id/withdrawal-requests`, reason10..2.000; PENDING/PROCESSING/APPROVED/REJECTED/CANCELLED. Captain được cancel khi PENDING; khi chưa duyệt vẫn giữ quyền tham gia. BTC approve chỉ trước confirmed/published/live draw, không làm dưới minTeams; có thể tạo snapshot lock điều chỉnh có audit. Sau draw/thi đấu trả `WITHDRAWAL_REQUIRES_COMPETITION_CHANGE_WORKFLOW`; không có cascade rút đội hoàn thiện |
| Conflict adjustment | Xung đột player khi approve hồ sơ khác → CONFLICT_ADJUSTMENT_REQUIRED, conflict details + adjustmentDeadline; Captain thay/nộp lại khi còn cửa sổ. Hết hạn/đóng đăng ký → REJECTED có lịch sử |

Căn cứ: [teamService review/resubmit/withdraw/expire](../../services/organization-service/src/services/teamService.ts), [registrationChangeRequestService](../../services/organization-service/src/services/registrationChangeRequestService.ts), [approvalReviewRepository](../../services/organization-service/src/repositories/approvalReviewRepository.ts), [teamWithdrawalRepository](../../services/organization-service/src/repositories/teamWithdrawalRepository.ts), [registrationDecisionOutboxRepository](../../services/organization-service/src/repositories/registrationDecisionOutboxRepository.ts), [Tournament reservation/withdraw](../../services/tournament-service/src/repositories/tournamentRepository.ts).

### 7.3. Chốt danh sách

Đăng ký REGISTRATION_CLOSED; số APPROVED nằm trong min/max, valid active team/school, scope và quota; roster count/listedCount khớp min/max, minGK, **starters=footballFormat, starterGK=1**; hybrid group count/capacity khả thi; không còn approved-withdrawal/open approval-review chưa xử lý. Khi còn suất, mọi hồ sơ chưa có quyết định cuối phải xử lý hết; khi đã đủ max, các hồ sơ còn lại không cản lock. `tournament_roster_lock_snapshots` bất biến, chỉ chứa đội approved; không sửa số min/max để bỏ qua điều kiện.

Sau lock, Organization finalize hồ sơ PENDING/WAITLIST/bổ sung/conflict chưa chọn → REJECTED theo nguyên nhân riêng, history/notification và giải phóng claims. Source thực hiện qua HTTP + worker, có độ trễ và retry; trạng thái giữa hai miền cần đối soát, không mặc nhiên đồng thời. Chỉ nhóm official đã lock đi vào draw; WAITLIST không tự nằm trong bracket.

## 8. Bốc thăm, chia bảng và sơ đồ

### 8.1. Phương thức và thuật toán

Điều kiện: ROSTER_LOCKED, đủ approved candidates trong min/max và ≤32, điều lệ gốc publishedVersion≥1/publishedAt; không dùng tên menu để vượt readiness. Draw version `DRAFT/CONFIRMED/PUBLISHED/ARCHIVED`; không lẫn legacy `groups/draws` với versioned workflow. Phương thức kế hoạch thực thi `RANDOM/MANUAL`; schema còn `SEEDED` legacy, hạt giống hiện là `seededTeamIds` của RANDOM, không chứng minh endpoint hiện chấp nhận method SEEDED tùy ý.

RANDOM shuffle dùng `crypto.randomInt`; phân bổ có backtracking tối đa 100.000 node, ưu tiên school có nhiều đội. REQUIRE_SEPARATE không cùng school/bảng, PREFER_SEPARATE thử tách rồi có nhánh nới theo chính sách; không coi timeout/budget hay “không tìm thấy” là chứng minh toán học không có nghiệm. MANUAL kiểm tra mỗi eligible team đúng một vị trí, capacity, seed và school constraints; thay đổi sau xác nhận cần reason/phiên bản theo service.

Live draw chỉ RANDOM có preseed, `SCHEDULED/POSTPONED/LIVE/PAUSED/COMPLETED/CANCELLED/FINALIZED`, hidden plan server; picks tuần tự/idempotency/requestKey; public chỉ lộ lượt đã công bố. Final pick có publication flow, không seed toàn bộ hidden plan vào public. `startLiveDraw` từ chối MANUAL; không tự thêm slider/time mock. Source: [drawWorkflowService](../../services/tournament-service/src/services/drawWorkflowService.ts), [draw models](../../services/tournament-service/src/models/drawWorkflow.ts), [liveDrawRepository](../../services/tournament-service/src/repositories/liveDrawRepository.ts).

### 8.2. Theo thể thức

| Thể thức | Draw/fixture/qualification hiện có |
| --- | --- |
| ROUND_ROBIN | Một bảng duy nhất, không seeding đội; circle rotation, odd team có lượt nghỉ; một hoặc hai lượt, lượt về đảo home/away. N×(N−1)/2×legs trận; guard sinh tối đa 992. BYE/lượt nghỉ không thành kết quả thi đấu |
| GROUP_AND_KNOCKOUT | AUTO ceil(N/capacity) hoặc FIXED theo điều lệ; BALANCED chia quotient/remainder, TOP_UP_FIRST lấp trước nhưng mọi bảng ≥2. Hạt giống nếu dùng phải đúng số bảng, mỗi bảng một; mỗi bảng đủ số đi tiếp. Sinh vòng bảng và khung KO có nguồn group/rank trước để lập lịch; chỉ resolve đội đi tiếp từ kết quả official đầy đủ |
| KNOCKOUT | Một nhánh, 2..32 teams, sức chứa power-of-two kế tiếp; vị trí seed theo cây, BYE automatic hoặc seed-first, không tách school trong một nhánh. Không tạo trận giả để ghi tỷ số cho BYE; bracket slots WAITING/READY/BYE/COMPLETED. Một lượt hiện hành; chưa có aggregate hai lượt |
| Hybrid pairing | Khi 2 suất/bảng và số bảng chẵn: crossover A1–B2/B1–A2 theo thứ tự nhóm; cấu hình khác dùng nguồn group/rank. FIXED_CROSSOVER không được hiểu như arbitrary DSL đã có parser. REDRAW bị chặn nếu chưa có redraw KO chính thức; không tự thay bằng random để đi tiếp |
| Hạng ba | Nếu true: ít nhất4 entrants, slot THIRD_PLACE lấy **LOSER** của hai semifinal; không lấy hai đội thua tùy ý hoặc ghi bằng thống kê tự tính |

Fixture có stage GROUP/KNOCKOUT, round_number, leg, fixture_key, draw_version_id/group_id và regulation_version. Generate tạo DRAFT; validate/publish riêng, giữ các liên kết nguồn WINNER/LOSER/group-rank. Công bố phải đủ số trận, không đội tự gặp, không duplicate trong vòng, khớp draw/rules hiện hành; sau publish mới lập lịch. Hybrid qualification cần mọi trận group VERIFIED/LOCKED và result APPROVED, không lấy score live. Chi tiết BXH/tie ở mục 12.

Căn cứ: [fixtureGenerationService](../../services/match-service/src/services/fixtureGenerationService.ts), [createKnockoutBracket/createThirdPlaceBracketDefinition](../../services/match-service/src/services/knockoutBracket.ts), [hybridQualification](../../services/match-service/src/services/hybridQualification.ts), [matchRepository fixture/bracket](../../services/match-service/src/repositories/matchRepository.ts), [registrationQueueReadiness](../../services/tournament-service/src/services/registrationQueueReadiness.ts).

### 8.3. Cấu hình để kiểm thử thuật toán — chưa chọn bộ dữ liệu

Các giá trị dưới là **đầu vào ca kiểm thử**, không quyết định tạo bao nhiêu giải/đội:

| Nhánh cần kiểm | Giá trị có ý nghĩa |
| --- | --- |
| RR tối thiểu/chẵn/lẻ/hai lượt | N=2,4,5; legs1/2; với5 mỗi vòng có đội nghỉ. N=32×2 lượt chạm992 trận; N>32 bị draw guard, không lấy maxTeams tạo giải làm bằng chứng hỗ trợ |
| Hybrid đều/lệch | N=8/cap4/2bảng/2đi tiếp; N=10/cap4/AUTO3bảng →4/3/3 BALANCED, TOP_UP_FIRST 4/4/2; cần kiểm cap và mỗi bảng đủ suất |
| Fixed group không khả thi | N quá ít để mỗi bảng2 hoặc N>groups×cap; kỳ vọng lỗi, không tự sửa N |
| Tách school | Tần suất một school ≤số bảng cho REQUIRE_SEPARATE; cố tình vượt để kiểm lỗi. RR một bảng không thể tách nhiều đội cùng school; KO không áp dụng tách bảng |
| Seed | RR gửi seed→lỗi; hybrid chọn đúng G seed, invalid/duplicate seed→lỗi; KO seed-first có số BYE; không chọn hết N đội làm seed |
| KO/BYE/hạng ba | N=2,3,4,6,8,31,32; nhánh power2 và khôngpower2, hạngba N<4→lỗi, N≥4 kiểm LOSER-source |
| Qualification | Các group hoàn tất official, hòa multi-team, H2H/fair-play/lot thiếu rule, result correction sau đã resolve; lịch/published downstream có thể chặn cascade |
| Cấu hình chưa hoàn thiện | KO legs2, hybrid REDRAW không kết quả: kiểm thông báo chặn; không chọn làm happy path xuyên suốt |

## 9. Lập lịch thi đấu

### 9.1. Dữ liệu và các công đoạn chính thức

Nguồn là **fixture đã PUBLISHED của published draw hiện hành**, không tự tạo lại cặp đấu từ danh sách đội khi lập lịch. Bước 5 có nguồn lực, thiết lập, draft thủ công/tự động, khóa, validate và publish; các màn hình sơ đồ/ngày/danh sách dùng cùng entries. Type tên `DemoScheduleResources` vẫn được tái sử dụng bởi luồng official; tên type có Demo không đủ kết luận luồng đang là sandbox. Phải phân biệt endpoint official với `/schedules/engine/test/**`, test-workflow snapshot và virtual resource.

| Nhóm | Dữ liệu thực tế |
| --- | --- |
| Venue catalog | `venues`: id,name,location,capacity,surface,is_active,timestamps; availableFrom/To ở `venue_availability`. Tạo/sửa/xóa do BTC với authorization tại service/controller |
| Tournament resources | `tournament_schedule_resources`: resources JSON + revision/audit; locations, venues chính thức, availabilityProfiles; phải lưu cấu hình trước publish |
| Venue trong resources | id/code/name/location,pitchType5/7/11,active,weekdays,availableFrom/To, availableSlots, turnaroundMinutes, unavailablePeriods; location/profile refs, availabilityConfirmed, ngày hiệu lực, dateOverrides; các mục tiêu central/preferredStage/travelZone/homeTeam |
| Cửa sổ giải | competitionStartDate/endDate, official dates, allowedWeekdays,blockedDates,slots(start/end/priority),stageDateRanges; không vượt ngày/khung giờ điều lệ |
| Timing | groupTiming và knockoutTiming: halfMinutes,halftimeBreakMinutes,preparationBeforeMinutes,transitionAfterMinutes,extraTimeReserveMinutes,penaltyReserveMinutes. Tổng thời gian chơi và thời gian chiếm sân là hai đại lượng khác nhau |
| Ràng buộc | minimumTeamRestMinutes,maximumMatchesPerTeamPerDay,travelBufferMinutes, maximumRoundsPerDay, cùng sân/vòng nếu bắt buộc, final round simultaneous, knockout branch rest; chế độ CENTRALIZED/HOME_AWAY |
| Mục tiêu tùy chọn | MINIMIZE_CHANGES,COMPLETION,REST,FAIRNESS,TRAVEL,VENUE_USE,BRANCH_REST,CENTRAL_VENUE; rotation venue/time, consecutive home-away; mục tiêu mềm không được vượt hard constraint |
| Provenance | setupProvenance: REGULATION/CALCULATED/SYSTEM_PROPOSED/ORGANIZER_CONFIRMED, sourceLabel/explanation/confirmed/adjustable; setupRegulationVersion phải khớp, đề xuất chưa confirm có thể chặn lưu/publish |
| Schedule | match/tournament/venue, scheduled_date,duration,status,is_locked,notes/time-slot, revision/publication audit; mỗi trận tối đa một schedule không CANCELLED |

API official: `GET /api/tournaments/:id/schedules/context`, `GET/PUT .../scheduling-resources`, `POST .../schedules/setup-analysis`, `/manual-candidates`, `/automatic-preview`, `/validate`, `PUT .../schedules/draft`; endpoint cũ `/api/schedules`, `/:id`, `/:id/lock`; `POST .../schedules/publish`, public `GET .../schedules`. Resource preset là cấu hình dùng lại, không thay venue availability hoặc lịch đã công bố của giải.

Căn cứ: [schedulingTypes](../../packages/shared/src/schedulingTypes.ts), [schedulingRoutes](../../services/match-service/src/scheduling/routes/schedulingRoutes.ts), [schedulingService](../../services/match-service/src/scheduling/services/schedulingService.ts), [schedulingEngineController](../../services/match-service/src/scheduling/controllers/schedulingEngineController.ts), [OfficialScheduleWorkspace](../../apps/web-client/src/components/OfficialScheduleWorkspace.tsx).

### 9.2. Kiểm tra và thuật toán

Kiểm tra ngày/giờ hợp lệ, trận thuộc giải và published fixture, trạng thái còn cho xếp lịch, duration1..240, lịch tương lai trong ngày tổ chức/+07:00/khung giờ điều lệ; sân active, đúng loại, availability được xác nhận, không blocked; xung đột chiếm sân (preparation/play/break/reserve/turnaround), cùng đội hoặc đội có thể đi tiếp từ nguồn chưa xác định, rest/travel, ngày/vòng/giai đoạn, dependency sau trận nguồn/group-final, daily limits và simultaneity nếu cấu hình bắt buộc. Service còn đối chiếu schedule khác ngoài draft/giải để không chỉ kiểm nội bộ trình duyệt.

Automatic planner dùng candidate enumeration + bounded search theo dependency và mục tiêu, giữ entries ngoài scope/locked; max runtime dùng chung **120.000ms**. Preview trả COMPLETE/PARTIAL/INFEASIBLE/TIMEOUT/NO_TARGETS, proposedEntries/baseSignature/missing/reasons/warnings/searchLimitReached. TIMEOUT không đồng nghĩa vô nghiệm; COMPLETE preview không đồng nghĩa đã lưu hoặc công bố. Save kiểm signature/revision và validate lại, không lấy kết quả worker ở browser làm thẩm quyền cuối.

Khóa chỉ áp dụng lịch DRAFT hợp lệ; lịch published không sửa bằng draft tùy ý. Lưu nguồn lực mới không được làm invalid lịch locked; có lịch published thì nguồn lực bị hạn chế thay thế. Công bố kiểm **đủ toàn bộ fixture không BYE bắt buộc**, không còn hard conflict, rule/snapshot/signature khớp, transaction/lock kiểm lại trước commit; đồng bộ match metadata và scheduling có bù lỗi, không tuyên bố distributed transaction. Công bố lịch **không đòi hỏi đã có trọng tài**.

Sửa lịch đã published cần lý do ≥10, revalidate, giữ history; trận IN_PROGRESS/FINISHED/VERIFIED không được dời bằng luồng thường. Hủy lịch/dời trận có đồng bộ trạng thái Match và notification; không hard-delete lịch published/cancelled vì phải giữ lịch sử. Thay giờ/sân làm schedule signature của crew cũ sai, phải kiểm tra/công bố lại trước tác nghiệp. Hoãn/đình chỉ/đá lại đã thi đấu một phần là administrative workflow, không reset clock hoặc chỉ PUT ngày mới.

Căn cứ: [validateSchedulePlan/resource validation](../../packages/shared/src/scheduleConstraintValidation.ts), [automatic planner](../../packages/shared/src/automaticSchedulePlanner.ts), [schedulingService publish/update](../../services/match-service/src/scheduling/services/schedulingService.ts), [schedulingRepository](../../services/match-service/src/scheduling/repositories/schedulingRepository.ts).

### 9.3. Điều kiện dữ liệu hoàn tất bước 5, mở bước 6

Published roster-lock/draw và đủ published fixture đúng version/stage; venue catalog thật và resources đã lưu/confirm; mọi trận không BYE có schedule PUBLISHED, date/duration/venue hợp lệ, không hard conflicts, metadata Match khớp; schedulePublishedAt/context phản ánh đầy đủ công bố. Hybrid có thể xếp placeholder chưa biết hai đội nhưng giữ source dependency/potential-team conflicts. Chưa biết hai đội vẫn **chưa thể bắt đầu trận**. Không seed riêng ngày giờ trong matches để giả công bố lịch; phải có records/publication ở Scheduling. DB-READ hiện chưa có các records này, nên official save/publish và bước6 **CHƯA XÁC MINH runtime**.

## 10. Trọng tài: cấp quyền, đội ngũ và phân công

### 10.1. Tài khoản và hồ sơ trong giải

Admin có luồng provision REFEREE/activation. BTC đúng giải còn có luồng thêm bằng email: lookup → Auth `/internal/referee-accounts` ensure (idempotencyKey) → nếu email tồn tại, giữ ID/password/profile/roles cũ và thêm REFEREE theo quyền; nếu chưa tồn tại, Auth tạo placeholder staff account, không trả password → thêm `tournament_referee_team` → notification + access email. Không có luồng public-register tự chọn REFEREE hoặc role-application REFEREE cho Viewer.

Hồ sơ chuyên môn **thuộc giải**: organization,club,formats[],level UNVERIFIED/ENTRY/CITY/NATIONAL/INTERNATIONAL, experienceYears0..80, positions[],unavailablePeriods (tối đa200)/notes. Empty profile formats/positions rỗng có thể lưu nhưng **không đủ eligible để phân công**. User role REFEREE không thay thế hồ sơ formats/positions trong giải. Không ghi level có giá trị thành chứng nhận bên ngoài đã kiểm chứng.

Email access chọn login nếu user active+verified, verification nếu active chưa verified, activation nếu chưa active; token khi cần 24 giờ ở Auth tương ứng. Email này không hỏi chấp nhận nhiệm vụ. Các ledger `referee_team_access_emails`, Auth access deliveries và Notification access deliveries dùng eventKey/idempotency, SENT/FAILED/PENDING-uncertain phân biệt.

Căn cứ: [refereeTeamService](../../services/match-service/src/scheduling/services/refereeTeamService.ts), [refereeTeamValidation](../../services/match-service/src/scheduling/services/refereeTeamValidation.ts), [Auth RefereeAccountService](../../services/auth-service/src/account/services/refereeAccountService.ts), [RefereeAccountRepository](../../services/auth-service/src/account/repositories/refereeAccountRepository.ts), [Auth access mail](../../services/auth-service/src/services/authService.ts).

### 10.2. Vị trí, số người và capability

Vị trí chuẩn: REFEREE, ASSISTANT_REFEREE_1/2/3/4, FOURTH_OFFICIAL, MATCH_SECRETARY. Cấu hình mới cho **1..64 position codes** unique và custom, code `[A-Z][A-Z0-9_]{1,59}`, label≤120; required boolean; capabilities `RECORD_EVENT/EDIT_EVENT/MANAGE_REPORT/FINALIZE`. Mỗi config phải có **đúng một vị trí bắt buộc có FINALIZE**. Override theo MATCH ưu tiên ROUND rồi STAGE rồi default tournament; revision ≥0 khi lưu, saved revision≥1 khi draft. Không có rule backend “sân5 phải 2, sân7 phải3, sân11 phải4” được chứng minh: số người là các vị trí required của cấu hình, gắn chuyên môn format từng người. Legacy crew endpoint giới hạn12; configured endpoint dùng64, thông điệp lỗi cũ còn chữ12. Không nhầm64 là khuyến nghị số người cho mỗi trận.

Một người một vị trí/match, một vị trí một người; slot không bắt buộc có thể bỏ. READ cho crew; quyền khác lấy đúng config published, FINALIZE còn cần isFinalAuthority=true. Legacy fallback EDIT_EVENT/MANAGE_REPORT/FINALIZE tập trung ở final authority; config mới có thể giao MANAGE_REPORT cho thư ký nhưng chỉ final authority chốt ordinary result. BTC không được dùng role tổ chức để tự nhập bàn/thẻ/chạy clock của Referee.

Căn cứ: [configuration validation](../../services/match-service/src/scheduling/services/refereeConfigurationValidation.ts), [crew validation](../../services/match-service/src/scheduling/crewValidation.ts), [assignment models](../../services/match-service/src/scheduling/models/refereeAssignment.ts), [operation actor authorization](../../services/match-service/src/services/matchOperationReadinessService.ts).

### 10.3. Draft, publish, thay thế và xung đột

Phân công chính thức chỉ khi đủ published schedule/context bước5. Lưu draft theo trận có expectedRevision, configurationRevision, scheduleSignature, slots; `UNASSIGNED/PARTIAL/COMPLETE/CONFLICT/PUBLISHED` là projection UI. Eligibility chính thức kiểm active+verified+ACTIVE+REFEREE, thuộc tournament team, format, position/custom-position qualification, unavailable periods, overlap nhiệm vụ cả giải khác, nghỉ tối thiểu + travel. Khung duty bao gồm preparationBefore và transitionAfter. Một hồ sơ role mới nhưng chưa verify không thể publish crew hợp lệ.

Automatic referee planner chia scope/tổ/cá nhân/kết hợp, giữ locked/published/out-of-scope, không sửa ngày/giờ/sân. Shared/test-resource planner còn nhiều policy neutrality/experience/daily-limit; **không có đủ bằng chứng tất cả policy nâng cao trong test workspace đều được cưỡng chế bởi official assignment backend**. Các validator official đã đọc không kiểm school/club-neutrality trực tiếp; không cam kết tính trung lập chỉ vì planner có nhãn này. Đây là ca đối soát riêng, không mở rộng RBAC/thuật toán trong báo cáo.

API chính thức: `/api/tournaments/:id/referee-team` (list/add/patch/resend-access/account-lookup/configuration), `/assignments` (list), `/:matchId` (suggest/save), `/assignments/publish`, `/:matchId/history`, `/replace`, `/resend-email`. Publish nhận1..500 trận unique, version/signature/current-config/crew complete, kiểm eligibility/conflicts dưới khóa; tạo assignments active + publication snapshot/history và messages/attempts. Public schedule alone không được coi assignment đã published. Lịch sử giữ các bản PUBLISH/REPLACE, không có ACCEPT/DECLINE assignment của trọng tài.

Thay thế official phải đúng old/new người khác nhau, position, expectedPublicationRevision/signature và reason≤1.000; trận đã khóa tác nghiệp không sửa crew qua draft. Đổi/hủy schedule hoặc administrative hold có thể void publication và chặn quyền cũ; chưa thấy thao tác tự ý xóa toàn bộ crew published như một workflow riêng. Email PUBLISHED/REPLACED_IN/REPLACED_OUT chỉ thông báo và link portal, **không cần xác nhận nhận việc**, không tạo trạng thái “đã nhận/chưa nhận”. SMTP thất bại không tự hủy phân công; UI có trạng thái delivery/gửi lại theo quyền.

Căn cứ: [refereeAssignmentService](../../services/match-service/src/scheduling/services/refereeAssignmentService.ts), [refereeAssignmentValidation](../../services/match-service/src/scheduling/services/refereeAssignmentValidation.ts), [publication service](../../services/match-service/src/scheduling/services/refereePublicationService.ts), [publication validation](../../services/match-service/src/scheduling/services/refereePublicationValidation.ts), [delivery worker](../../services/match-service/src/scheduling/services/refereePublicationDelivery.ts), [shared referee planner](../../packages/shared/src/automaticRefereePlanner.ts).

### 10.4. Người dùng tự đăng ký email thật rồi điều hành

1. Email chưa tồn tại → đăng ký Viewer → nhận và consume verification thật → đăng nhập. Không cần xin Player/Captain để được làm Referee.
2. BTC đang quản lý giải, đủ published schedule, thêm **đúng email vừa đăng ký** vào đội ngũ trọng tài; Auth ensure giữ user cũ và cấp REFEREE. Hoặc Admin cấp role hợp lệ; chỉ thêm role chưa tự thêm tournament team/profile.
3. BTC hoàn thiện formats/positions/unavailability; cấu hình ít nhất vị trí required FINALIZE; draft chọn tài khoản ở đúng vị trí và không vướng duties/rest.
4. Publish assignment cho trận đã có hai đội xác định; kiểm đúng phiên bản publication và email/in-app outcome. Không cần người nhận accept assignment. Refresh session/đăng nhập lại nếu UI chưa nhận role mới.
5. Captain hai bên gửi squad hợp lệ; Referee có quyền kiểm tra/xác nhận chuẩn bị; BTC mở IN_PROGRESS cho giải. Rule supplement phải published và bind trận trước lineup/tác nghiệp.
6. Đến giờ scheduled kickoff thật, Referee FINALIZE mới START_MATCH, điều hành, kết thúc và biên bản theo mục11. Demo-time dev là một chức năng khác, không dùng để tuyên bố kiểm thử giờ thật thành công.

DB hiện không có trận/lịch official sẵn cho bước3–6. **Chưa thể hứa “đăng ký xong là có trận để điều hành” bằng dữ liệu hiện có**; báo cáo xác định điều kiện cần để chuẩn bị sau khi người dùng duyệt phương án.

## 11. Chuẩn bị, trực tiếp và xác nhận kết quả

### 11.1. Actor và các lớp readiness

| Actor | Việc trước/trong/sau trận |
| --- | --- |
| Captain đúng team | Chọn lineup từ roster chính thức eligible, số áo/vị trí, starter/bench; lưu draft/gửi squad; theo dõi yêu cầu sửa; không start clock, ghi event hoặc công nhận kết quả |
| Player | Xác nhận invitation/tình trạng cá nhân trước đó; xem lineup công khai khi được công bố. Không có thao tác “xác nhận đội hình từng trận” bắt buộc được chứng minh; roster không đồng nghĩa được đá chính hoặc đã ra sân |
| Referee được giao | Xem context/rules/crew; kiểm tra từng squad, yêu cầu sửa, báo preparation issue; xác nhận match ready; thao tác clock/event/report theo capability |
| Final authority | FINALIZE, chốt readiness/start và ordinary result; thư ký có MANAGE_REPORT có thể soạn/gửi nhưng không tự final nếu thiếu quyền |
| BTC quản lý giải | Mở điều hành giải, xử lý preparation exception/reopen có lý do, sự cố/forfeit/postpone/complaint/correction; duyệt biên bản ngoại lệ. Không thay trọng tài làm event/clock vì có BTC |
| Admin | Gửi yêu cầu hoãn theo endpoint hiện có; không quyết định nghiệp vụ chuyên môn ngoài quyền |
| Guest/Viewer | Đọc dữ liệu được công bố; không có mutation trận |

`crewReadiness`: schedule PUBLISHED + publication chưa void + slots/crew khớp + scheduleSignature khớp + required positions đủ + đúng một final authority; mọi account crew còn active/verified/REFEREE. Fixture phải PUBLISHED thuộc current draw, hai đội khác nhau đã resolve; giải PREPARING/IN_PROGRESS mới có thao tác chuẩn bị phù hợp, PAUSED chỉ đọc; projection conflict ở ancestors chặn vận hành.

`canStart` còn yêu cầu giải IN_PROGRESS, match LINEUP_CONFIRMED, hai squad hợp lệ đã reviewed, không issue unresolved, đủ LINEUP/CLOCK rules và **đã tới giờ scheduledDate server**. Có thể chuẩn bị trước giờ nhưng không kickoff sớm. Có role REFEREE hoặc có assignment draft không đủ.

Căn cứ: [matchOperationReadinessService](../../services/match-service/src/services/matchOperationReadinessService.ts), [refereePortalService](../../services/match-service/src/services/refereePortalService.ts), [matchSquadService](../../services/match-service/src/services/matchSquadService.ts), [matchKickoff](../../services/match-service/src/services/matchKickoff.ts).

### 11.2. Squad và eligibility

API `/api/matches/:matchId/squads/:teamId` GET/PUT, `/review`, `/preparation`, `/preparation/issues`, `/preparation/organizer`; reuse legacy `/lineups` adapters. Organization internal match-roster lấy registration APPROVED/official snapshot và active player account; Match bổ sung suspension. Không thay bằng tất cả members CLB khi upstream fail. Rule/roster revision signatures pin vào SUBMITTED squad; thay nguồn làm stale và phải gửi/kiểm tra lại.

`match_squads`: DRAFT/SUBMITTED/CHANGES_REQUESTED, revision, submitted/reviewed/by/timestamps, roster/rules revision; `lineups`: từng player, jersey, position,is_starting,confirmedBy/At. Save expectedRevision, server owner/teamInMatch, status còn cho phép; deadline lineupEdit/Submission lấy rule và scheduled kickoff. Submitted cần số starters giữa minimumPlayers và startingPlayers, bench≤maxSubstitutes, đúng GK, shirts unique/bounds, mọi player eligible. **Không bắt buộc phải có đủ11 starter nếu luật cho bắt đầu7; không dùng minPlayers của roster giải để ép lineup**.

Referee review tăng revision, approve chỉ squad valid, request-changes cần note; các issue TEAM_ABSENT/INSUFFICIENT_PLAYERS/INELIGIBLE_PLAYER/VENUE_UNSAFE/OTHER phải có mô tả. ConfirmPreparedMatch khi hai squad ready, đã reviewed và không issue; chuyển SCHEDULED→LINEUP_CONFIRMED. Muốn sửa sau đó BTC REOPEN có reason chỉ khi chưa có clock/event thi đấu; lưu squad history, không reset hoạt động trận đã diễn ra.

### 11.3. Trạng thái trận và clock

Enum match đầy đủ: **UNSCHEDULED, SCHEDULED, LINEUP_CONFIRMED, IN_PROGRESS, FINISHED, VERIFIED, LOCKED, CANCELLED, POSTPONED**. Graph khả dĩ trong helper (không có nghĩa generic PUT được quyền thực hiện):

```mermaid
stateDiagram-v2
  UNSCHEDULED --> SCHEDULED: công bố lịch hợp lệ
  SCHEDULED --> LINEUP_CONFIRMED: chuẩn bị đã kiểm tra
  LINEUP_CONFIRMED --> IN_PROGRESS: START_MATCH + kickoff + readiness
  IN_PROGRESS --> FINISHED: clock/end hợp lệ
  FINISHED --> VERIFIED: report/official decision
  VERIFIED --> LOCKED: enum/helper, luồng trực tiếp chưa xác minh
  SCHEDULED --> POSTPONED: quyết định có thẩm quyền
  LINEUP_CONFIRMED --> POSTPONED
  IN_PROGRESS --> POSTPONED
  POSTPONED --> SCHEDULED: chỉ reschedule chưa có hoạt động, hoặc workflow đúng loại
  UNSCHEDULED --> CANCELLED
  SCHEDULED --> CANCELLED
  LINEUP_CONFIRMED --> CANCELLED
  IN_PROGRESS --> CANCELLED
  FINISHED --> CANCELLED
```

Generic update chặn tự đặt LINEUP_CONFIRMED/IN_PROGRESS/FINISHED/VERIFIED/LOCKED; các trạng thái này đi qua squad/clock/report. LOCKED có trong enum và read guard; **CHƯA XÁC MINH lối UI chuyển VERIFIED→LOCKED riêng**, không cần fake LOCKED để official result hợp lệ. POSTPONED sau đã chơi không được reschedule về đầu để xóa clock; phải quyết định tiếp tục/đá lại có audit.

Clock phase: NOT_STARTED → FIRST_HALF → HALF_TIME → SECOND_HALF → REGULATION_COMPLETE; nếu cần hòa: EXTRA_TIME_FIRST_HALF → EXTRA_TIME_HALF_TIME → EXTRA_TIME_SECOND_HALF → EXTRA_TIME_COMPLETE; PENALTIES; ENDED. Trạng thái is_running độc lập phase. API `/clock-actions` với version/idempotency/actor; actions START_MATCH, PAUSE, SUSPEND_PLAY, RESUME, DECLARE_ADDED_TIME, END_PERIOD, START_NEXT_PERIOD, START_EXTRA_TIME, START_PENALTIES, END_MATCH. Accrual dùng server time + persisted elapsed/history, không lấy giờ trình duyệt làm thẩm quyền.

PAUSE chỉ clock STOPPED; CONTINUOUS dùng allowance/bù giờ, SUSPEND_PLAY có reason. Không END_PERIOD trước nominal+added minimum, không giảm added-time đã công bố. Chỉ extra/shootout khi tied, đúng decision-method; không END_MATCH hòa nếu stage cần winner, không kết thúc penalties chưa có shootout winner. Clock interruptions CLOCK_STOP/PLAY_SUSPENDED/POSTPONED/ABANDONED/CANCELLED được phân biệt; RESUME thường không giải quyết hold cần BTC.

Căn cứ: [matchService transition guards](../../services/match-service/src/services/matchService.ts), [transitionMatchClock/assertClockTimingAction](../../services/match-service/src/services/matchClockWorkflow.ts), [clock repository](../../services/match-service/src/repositories/matchClockRepository.ts), [shared timing](../../packages/shared/src/matchTiming.ts).

### 11.4. Event, hiệp phụ và luân lưu

Event hỗ trợ: GOAL, OWN_GOAL, PENALTY_GOAL, YELLOW_CARD, SECOND_YELLOW_CARD, RED_CARD, SUBSTITUTION_OUT/IN, INJURY, PLAYER_LEAVE, PLAYER_RETURN, REPLACEMENT_IN, INCIDENT. Event có phase/periodElapsed/addedTime/logical sequence, operationId/revision, related/substitution/opportunity IDs, PUBLIC/CREW, audit/void/supersedes. Không suy diễn ball possession/shots thành thống kê nếu chưa có event chính thức tương ứng.

Validate team thuộc match, player trong lineup, có mặt/đã thay/bị đuổi/temporary-off theo event-chain, clock/current-version/rules, substitution quota/opportunities/extra-time/return policy. SUBSTITUTION_OUT tạo cặp OUT/IN nguyên tử; không cho client ghi IN rời. Sửa/hủy cần capability EDIT_EVENT, reason và revision; giữ history, void chứ không hard-delete, revalidate toàn chain; thẻ có durable issue/void outbox. Report đã submitted/official thì chặn luồng event thường. Không dùng tính năng bảng tỷ số để ghi score bất kỳ trái events_v1.

Shootout là dữ liệu riêng `match_shootouts`/history; không tính mỗi kick như GOAL trong thời gian thi đấu. SETUP/KICK/RETAKE/CORRECT/VOID_LAST/ELIGIBILITY/REPLACE_KEEPER, expected shootout/clock version và operation UUID. Chọn first team, eligible pool/GK; equal-number theo law; không đá lại bởi player không eligible hoặc đi sai lượt/cycle; sudden death/early winner được projection kiểm; correction/retake có reason và không phá chuỗi lượt. DECLARED_RULES thiếu procedure có thể bị SHOOTOUT_POLICY_UNDEFINED; không tự áp IFAB. Chỉ ghi penalties khi phase PENALTIES, clock không chạy và actual play tied.

Căn cứ: [matchEventMutationRepository](../../services/match-service/src/repositories/matchEventMutationRepository.ts), [shared matchEventState](../../packages/shared/src/matchEventState.ts), [matchShootoutRepository](../../services/match-service/src/repositories/matchShootoutRepository.ts), [matchOutcomeRepository](../../services/match-service/src/repositories/matchOutcomeRepository.ts), [matchResultValidation](../../services/match-service/src/services/matchResultValidation.ts).

### 11.5. Biên bản và kết quả chính thức

FINISHED chỉ kết thúc trên sân; clock end tổng hợp outcome từ events/shootout thành result **PENDING**, chưa dùng để xếp hạng chính thức. `/match-reports` SAVE_DRAFT/SUBMIT, expectedVersion+operationId, attendance integer≥0, weather≤100, notes≤2.000; snapshots gồm context/rules, lineup, events, clock/periods/shootout và result. `match_reports` DRAFT/PENDING/APPROVED/REJECTED/REVISION_REQUIRED; lịch sử submission/review append và version chống ghi đè.

Người FINALIZE gửi ordinary report có thể approve nguyên tử, hoặc xác nhận report thư ký qua `/match-reports/:id/confirm`. Kiểm match FINISHED, pending result đúng snapshot/event outcome, không unresolved exception; transaction đổi report APPROVED, result APPROVED, match VERIFIED, cập nhật standings/advancement/realtime. **Không phải BTC duyệt lại mọi kết quả thường**. Report `requires_organizer_review=true` giữ PENDING, chỉ BTC đúng giải qua `/review`; ordinary report BTC review bị FINAL_AUTHORITY_REQUIRED. Người chốt có thể yêu cầu sửa report với reason; submitted snapshot không bị ghi đè im lặng.

Kết quả official không sửa trực tiếp: Referee/BTC theo quyền gửi `/matches/:id/result-correction-requests`, reason10..2.000, snapshot score cũ/proposed; BTC `/result-correction-requests/:id/review`. Recheck result hiện tại, format/method, downstream. Đổi winner có thể cascade chỉ tới các nhánh chưa công bố/chưa lịch/chưa hoạt động; nếu nguồn đội đã công bố/phụ thuộc đã có clock/lineup/report/events, trả 409 và giữ hồ sơ chờ xử lý ảnh hưởng. Không giả thành công bằng sửa thẳng standings.

Forfeit trước trận: BTC, match SCHEDULED/LINEUP_CONFIRMED, team đúng, reason10..2.000, published policy và score winner>loser; NO_AUTOMATIC_RESULT chặn. Quyết định lưu rule/score audit, official result/advancement, notification; không dùng số mặc định khi policy thiếu.

Khiếu nại: Captain đúng đội/trận qua `/api/complaints`, status PENDING/UNDER_REVIEW/APPROVED/REJECTED/CLOSED. Deadline snapshot theo **actualEnded/finalized/published** và base complaintWindowHours; thiếu anchor/rule bị chặn, không dùng updated_at. BTC đúng giải xử lý reason/kết luận. Kháng nghị `/complaints/:id/appeals` chỉ complainant ban đầu, decision đã công bố, appealWindowHours/DECISION_PUBLISHED_AT riêng; một appeal/complaint, PENDING/APPROVED/REJECTED. Quyết định có thể tạo disciplinary suspension theo dữ liệu participant; không tự sửa result nếu không qua correction/administration. Route review/list appeals cần lưu ý dispatch của Match entrypoint ở mục17.

Căn cứ: [matchReportRepository](../../services/match-service/src/repositories/matchReportRepository.ts), [lineupService](../../services/match-service/src/services/lineupService.ts), [matchRepository correction/forfeit](../../services/match-service/src/repositories/matchRepository.ts), [complaintDeadlineService](../../services/match-service/src/services/complaintDeadlineService.ts), [disciplineService](../../services/match-service/src/discipline/services/disciplineService.ts), [discipline routes](../../services/match-service/src/discipline/routes/disciplineRoutes.ts). Administrative incident/replay/recognition có records/capability/policy riêng; không được thay bằng reset hoặc thay state trực tiếp. Các nhánh chưa có dữ liệu hiện hành đều CHƯA XÁC MINH runtime.

### 11.6. Records để điều hành trên giao diện chính thức

Ngoài hồ sơ hợp lệ mục6: APPROVED + immutable roster-lock snapshot; published draw có base-regulation snapshot; published fixture/stage đúng version và hai teams đã resolve; schedule PUBLISHED + resources/venue; referee-team profiles/config, assignments active + publication snapshot/signature đúng, final-authority account active verified; operation-rule supplement published **và binding** đủ LINEUP/CLOCK/SUBSTITUTION/SHOOTOUT/DISCIPLINE/FINALIZE cho kịch bản; tournament PREPARING rồi BTC start IN_PROGRESS; hai squads SUBMITTED, reviewed và no issues; kickoff tới thật; clock NOT_STARTED hợp lệ nếu đã tạo, không có historical activity/fence/qualification conflict trái ngữ cảnh. Không cần seed bàn/thẻ/report trước để bắt đầu; tạo các record đó qua UI khi test hành vi tương ứng.

## 12. Realtime, official projections và kết thúc giải

### 12.1. Cùng nguồn dữ liệu và ranh giới công bố

Live event/clock/score lấy Match event/clock/outcome, SSE thông báo thay đổi để client tải snapshot; event lưu transaction và pg_notify chỉ đến sau COMMIT. Scheduling writes có outbox vì DB riêng; event-log receipt idempotent, replay/cursor/high-watermark/gap → sync-required, không chỉ nhớ event trong RAM. Notification/live draw có SSE riêng; không có RabbitMQ queue/email broker hay WebSocket server được tìm thấy. Frontend mất kết nối không chứng minh backend đã ngừng trận; không suy ra “online” khi không có trạng thái xác minh.

| Nội dung | Public Guest/Viewer/actor tra cứu | Nội bộ theo quyền |
| --- | --- | --- |
| DRAFT tournament | Bị lọc, hoặc404 khi không manager | Creator/assigned BTC theo visibility; không cấp Admin tổ chức giải |
| Public tournament/rules | Giải không DRAFT theo visibility, versions published; thông tin trường/thể thức/ngày | Draft operation supplements và management fields cho manager |
| Team applications/roster | Không mở nguyên bộ application, contact/evidence qua public DTO | Captain owner/BTC đúng giải; Player own invitations/participation; match crew official roster phục vụ tác nghiệp |
| Draw/live | Version published hoặc các pick đã reveal; không hidden plan/draft | Manager draft/config/picks chưa reveal theo route quản lý |
| Fixture/schedule | Fixture published, schedule PUBLISHED; unpublished trả empty/not-published/404 tùy API | Manager draft/validate/resources/history; không dùng test snapshot làm dữ liệu official |
| Lineup/event/report | Public endpoint lọc readiness/publication và PUBLIC events; result chỉ APPROVED | Crew/captain/BTC đúng phạm vi xem draft/squad/report/manage tùy quyền |
| Kết quả/BXH | FINISHED/live là nhãn riêng; **official BXH chỉ result APPROVED + match VERIFIED/LOCKED** | Pending results/report/issue để xử lý, không cộng điểm official |

Lưu ý rủi ro source: protected `/teams` còn trả DTO contact/captain cho nhiều role rộng hơn `/public/teams`; public report DTO cần kiểm định nhánh có biên bản để loại notes/internal snapshots. Không kết luận dữ liệu nội bộ đã an toàn chỉ vì menu không hiển thị; xem mục17. Hiện DB không có report/live fixture để chạy kiểm tra lộ dữ liệu với payload thật.

### 12.2. BXH, đồng điểm và bracket

`computeCompetitionStandings` là phép tính chung cho stored standings, public table và qualifiers; read tính trên repeatable-read transaction nếu tự mở connection. Căn cứ từ **draw snapshot và rule binding cùng phiên bản**, không lấy điều lệ mới nhất tùy tiện. Tính số trận/thắng/hòa/thua/bàn thắng/bại/điểm theo cấu hình; chỉ official results của group hiện hành. Penalty shootout không cộng vào goals-for/goal-difference. KO hiển thị bracket thay bảng điểm.

Criteria theo thứ tự lưu trong tournament_ranking_criteria: POINTS rồi các tiêu chí được chọn. HEAD_TO_HEAD cần explicit policy mini-table; FAIR_PLAY cần weights đầy đủ; LOT_DRAW cần audit witness/reason/order cho đúng tied set/result_signature, không random theo ID hoặc alphabet. Nếu thiếu policy hoặc chưa phân hạng được, groupRank có thể0/rankingIssue, chưa được gán team đi tiếp/champion giả. Public preview có thể có bảng điểm đang thi đấu nhưng chỉ cộng những trận đã official; qualifier strict cần đủ tất cả official group fixtures đúng1/2 lượt.

Hybrid resolve group rank sources vào precreated bracket khi sẵn sàng. KO winner chỉ advances từ official outcome, third-place lấy loser semifinals, BYE advance cấu trúc không tính played. Đính chính results reproject; nếu thay đổi entrant đã published hoặc đã có hoạt động, lưu competition_projection_conflicts và chặn tiếp tục cho tới được xử lý theo quyền. Không đồng bộ bằng cách copy bảng riêng cho mỗi actor.

Kỷ luật: thẻ event → outbox issue/void → cards source-event + rule snapshot → suspensions/projection history; kết quả official reconcile các trận đã chấp hành. YELLOW_CARDS/RED_CARD/DISCIPLINARY, có match-count hoặc date ban; policy card reset/phase/second-yellow/direct-red/concurrent sanctions từ rule có phiên bản. Rút/hủy event/result phải đảo projection tương ứng; player eligibility fail-closed khi không xác minh được. Án phạt không tự tính từ một label UI hoặc live scoreboard.

Căn cứ: [competitionProjectionRepository](../../services/match-service/src/repositories/competitionProjectionRepository.ts), [hybridQualification.rankHybridGroup](../../services/match-service/src/services/hybridQualification.ts), [competitionPolicies](../../services/match-service/src/services/competitionPolicies.ts), [discipline projection](../../services/match-service/src/discipline/services/disciplineProjection.ts), [Match realtime](../../services/match-service/src/realtime/matchRealtime.ts).

### 12.3. Vô địch và hoàn tất

RR: một group hoàn tất, rank1 đã phân giải là champion. KO/hybrid: final standard slot (không THIRD_PLACE) có official resolved winner. Không chọn đội thắng một trận mới nhất hoặc đứng đầu bảng tạm làm vô địch.

`tournamentOperationSummary` chặn kết thúc nếu thiếu published draw/fixture; còn match chưa resolved official hoặc quyết định CANCEL/RECOGNIZE hợp lệ; clock running; missing report; incident/preparation/pause unresolved; corrections/projection conflicts; synchronization outbox chưa hoàn tất; policy completion chưa BTC_CONFIRM; chưa champion. Open complaints/appeals và thời gian chờ phụ thuộc complaintsBlockCompletion/completionWaitPolicy, không tự bỏ qua khi thiếu policy. CANCELLED match chỉ được loại khỏi thành tích khi quyết định/rule snapshot nói EXCLUDE_FROM_COMPETITION, không coi mọi CANCELLED là resolved.

BTC `/api/tournaments/:id/operations/complete`: prepare fences ở Match/Discipline, kiểm lần cuối, Tournament chuyển COMPLETED rồi settle; request ID/idempotency tránh tạo nhiều lần hoàn tất. Completion fences ngăn sửa source trong khi đang chốt. Không chỉ PUT status hoặc current_step để giả kết thúc. Source: [tournamentOperationsService](../../services/match-service/src/services/tournamentOperationsService.ts), [Tournament operations controller](../../services/tournament-service/src/controllers/tournamentController.ts). **CHƯA XÁC MINH runtime** toàn chuỗi ở dữ liệu hiện có.

## 13. Toàn bộ cơ chế phát email và seed không gửi hàng loạt

### 13.1. Inventory email runtime

Quét source runtime tìm các lời gọi SMTP `sendMail`: đều tập trung ở **Notification `emailDeliveryService`**. Không có cơ chế “mọi in-app notification đều tự gửi email”; phần lớn status/join/leave/review chỉ ghi in-app. Hợp đồng nội bộ có shared key nhưng báo cáo không xuất giá trị.

| Nghiệp vụ | Owner/trigger và đường giao nhận | Liên kết/token/TTL và records |
| --- | --- | --- |
| Xác minh email public register | Auth sau user create hoặc resend → HTTP `/internal/email/send` → Notification SMTP **đồng bộ**, không RabbitMQ | Token 32 bytes hex, 24h, một lần; `sfl_auth.email_verifications`; `/?verify=...`; email_delivery_logs verification. Resend expire token cũ/cooldown60s |
| Activation staff Admin tạo | Auth provision BTC/REFEREE hoặc resend → cùng endpoint SMTP | `staff_account_invites` ở sfl_user, 24h, consume để set password/active/verified; `/?activate=...`; message_type account_activation |
| Quên mật khẩu | Auth forgot-password cho account phù hợp → HTTP Notification | `password_resets`, 1h, used_at một lần; `/?reset=...`; không phải staff invitation |
| Đổi email | Auth xác thực current password → gửi tới email mới | `email_change_requests`, 24h; `/?email-change=...`; xác nhận mới đổi users.email và revoke sessions |
| Invitation tham gia giải | Organization tạo/remind invitation đúng metadata → notification-outbox → in-app trước → Auth verified contact → HTTP `/internal/email/tournament-invitation` → SMTP | Link `/player?invitation=<UUID>`; **không có email token xác nhận riêng**, cần đăng nhập owner và POST respond. Hạn response ở invitation (default7d, API tối đa30d). Email delivery log tournament_invitation không phải trạng thái ACCEPTED |
| Thêm referee vào giải / gửi lại access | BTC add/resend → Scheduling access-email record → Auth ensure/send-access → Notification `/internal/email/referee-team-access` | Login link nếu active+verified; verification token hoặc staff activation token24h nếu cần. Ledger eventKey/payload hash, Auth request/access-delivery, Scheduling referee_team_access_emails, Notification referee_access_email_deliveries |
| Công bố phân công | BTC publish → assignment messages/attempts; dispatch ngay/worker2s → HTTP `/internal/email/referee-assignment` | Link `/referee?match=<UUID>`, thông báo PUBLISHED, không accept/decline token. `referee_assignment_messages`, email_attempts, Notification referee_assignment_email_deliveries; idempotency theo attempt/eventKey |
| Thay thế phân công | BTC replace → messages cho REPLACED_IN và REPLACED_OUT, cùng pipeline | Thông báo người mới/cũ, không tạo quyền chỉ bằng email; quyền lấy publication hiện hành |
| Gửi lại email phân công lỗi | BTC explicit resend tạo attempt mới khi failed; worker gửi pending chưa dispatch | requestId chống lặp; PENDING uncertain giữ để đối soát, không tự coi failed rồi gửi mới |

Căn cứ: [verificationEmailService](../../services/auth-service/src/services/verificationEmailService.ts), [membershipNotificationService](../../services/organization-service/src/services/membershipNotificationService.ts), [Organization notification worker](../../services/organization-service/src/services/organizationNotificationOutboxService.ts), [refereePublicationDelivery](../../services/match-service/src/scheduling/services/refereePublicationDelivery.ts), [Notification email service](../../services/notification-service/src/services/emailDeliveryService.ts), [internal email controller](../../services/notification-service/src/controllers/internalEmailController.ts).

Account status/role approval/admin-edit, school/CLB/join/leave requests, registration decision/review/withdrawal/change, schedule-change, forfeit/incident/complaint notifications **không có lời gọi SMTP riêng được tìm thấy**; có in-app HTTP/outbox theo luồng. Đừng dùng Notification type SYSTEM làm bằng chứng có thư. Gửi lại invitation chỉ phát SMTP khi payload outbox chứa invitationId/teamName/tournamentName/expiresAt và không có data.status; nhiều thông báo phản hồi/rút không đủ metadata này nên chỉ in-app.

### 13.2. Tắt mail/xác minh: có hỗ trợ, nhưng chỉ test cô lập

- Auth `EMAIL_VERIFICATION_REQUIRED=false` chỉ cho `NODE_ENV=test`; dev/prod khởi động với cấu hình đó bị từ chối. Production yêu cầu verification và secret đủ mạnh.
- Notification `MAIL_DELIVERY_MODE=disabled` chỉ cho `NODE_ENV=test`; ở dev/prod bị từ chối. **Disabled trả EMAIL_DELIVERY_DISABLED/503**, không fake SMTP success và không tự consume verification/business invitation.
- [docker-compose.test-seed.yml](../../docker-compose.test-seed.yml) dùng hai cờ trên cho project test, cổng15173/18080; không phải Docker chính thức5173. [Run-TestSeed](../../scripts/test-seeds/Run-TestSeed.ps1) chọn project riêng. Không lấy kết quả test overlay để kết luận email thật chạy.
- Runtime chính thức đang development, không đặt hai cờ bypass; config default verification=true, SMTP mode. Presence check SMTP hợp lệ về có/không; chưa gửi mail thực tế trong lần này.

Căn cứ: [Auth config](../../services/auth-service/src/config.ts), [Notification config](../../services/notification-service/src/config.ts), [getMailConfiguration](../../services/notification-service/src/services/emailDeliveryService.ts). Không sửa các cờ này trong lần rà soát.

### 13.3. Cách chuẩn bị bulk fixture không mail — điều kiện để duyệt sau

1. **Account fixtures**: tạo verified/active records có chủ đích bằng seed path hiện có, không gọi public register; giữ hash/roles/school/profile hợp lệ và metadata nhận diện fixture. Không “tắt verification thật” cho người dùng đăng ký bằng email thật.
2. **Membership fixtures**: users và players linked, active membership unique; nếu chuẩn bị lịch sử join thì player_requests APPROVED/reviewer/responded_at và players phải tương ứng; không tạo invitation email CLB không tồn tại trong hệ thống.
3. **Tournament invitation fixtures**: direct ACCEPTED records + responded_at + role/lineup/jersey/position/date snapshots, ACTIVE claims ở Tournament, đúng constraints và không giao ngày không hợp lệ. Bản khai seed “đã xác nhận trước” cần ghi provenance; không ghi đây là xác nhận thật của 900 người.
4. **Pending registration fixtures**: records mục6.4 và FIFO/version; không chỉ copy accepted flags hoặc ghi registration status rồi thiếu reservations/history. Tôn trọng quota approved, cấu hình roster, user/team ownership.
5. **Không enqueue mail**: seed fixtures trực tiếp không cần tạo outbox notification/invitation SMTP. Nếu cần kiểm notification, phải xác định nhóm và payload có khả năng phát SMTP; không fake SENT để che đã không gửi.
6. **Tách ca email thật về dữ liệu, không cần tạo service/route mới**: để account/email thật chưa tồn tại cho public-register và BTC-add-referee; không seed trước đúng email đó thành verified làm mất ca kiểm verification.

Đây là phân tích hợp đồng. Việc tạo script hoặc chạy SQL phục vụ900 người cần một yêu cầu riêng sau người dùng chốt số lượng/phân bổ; chưa có hành động nào ở sáu bước này.

### 13.4. Ngăn backlog khi email thật hoạt động trở lại

Chặn SMTP bằng firewall, bỏ credentials hoặc disabled-mode trong thời gian seed **không phải giải pháp tự động dọn queue**. Phân biệt:

- Organization outbox retry in-app có thể khởi động lại và sau đó gọi SMTP invitation. SMTP invitation thất bại riêng được log và outbox complete, nhưng còn pending in-app chưa gửi vẫn là rủi ro.
- Assignment worker startup/2s gửi attempts PENDING chưa dispatched; các ledger token/access-email còn hiệu lực cần đối soát. Access resend và assignment resend có logic riêng; reload bình thường không đồng nghĩa gửi lại nhưng worker không phụ thuộc reload.
- Notification email_delivery_logs chỉ là log trạng thái, **không tìm thấy generic mail queue worker đọc mọi FAILED log để retry**. FAILED log tự nó không đủ gây “mail blast”; upstream pending jobs mới quyết định.
- PENDING uncertain sau SMTP timeout có thể đã được provider chấp nhận; không reset eventKey/attempt/request ledger rồi gửi lại toàn bộ. In-app idempotency không chứng minh SMTP của mọi loại email exactly-once.

Trước bất kỳ lần bật/khởi động lại sau seed tương lai: kiểm đếm pending/processing/leased jobs và metadata recipient/type/idempotency ở **từng owner**; xác định record fixture nào được phép không phát thư, xử lý terminal/đối soát có audit theo phương án được duyệt; preserve ledger chống lặp cho người thật; không replay payload stale hoặc xóa log để coi như chưa gửi. Hệ thống chưa có một nút/flag global “drain seed mail safely” đã xác minh. Không cung cấp lệnh UPDATE trạng thái queue giả thành công trong báo cáo.

DB-READ hiện Organization735SENT/decision9SUCCEEDED; assignment messages/attempts0; email log102FAILED không phải102mail đang chờ. Chưa audit delivery trạng thái từng access event hoặc queue bên SMTP provider; **CHƯA XÁC MINH backlog provider**. Giữ email thật như hiện tại, không cần thao tác “khôi phục” trong lần này.

## 14. Seeds, resets và rủi ro bảo toàn dữ liệu

### 14.1. Toàn bộ seed source nghiệp vụ tìm thấy

Số dưới là **cardinality mục tiêu từ code**, không phải số mới sẽ insert khi chạy lại. Upsert/guard/data đã có có thể làm inserted=0 hoặc fail; không chạy để kiểm chứng. Tất cả seed TS nằm trong các thư mục db dưới đây; không coi bản compiled dist là seed độc lập.

| Seed source / Compose profile | Dữ liệu và số lượng mục tiêu | Giới hạn/rủi ro |
| --- | --- | --- |
| [Auth seedDemo](../../services/auth-service/src/db/seedDemo.ts) / `demo` | 20 accounts (6staff/captain/viewer +14players),2schools,2teams,14members,1tournament,2approved registrations/rosters,2matches/schedules,1result,standings,1venue | Seed legacy direct nhiều DB; không xây đủ rule-binding/squads/clock/publication của pipeline mới; không dùng làm baseline tác nghiệp hiện hành chỉ vì có tỷ số |
| [Auth seedHcmSchoolDemo](../../services/auth-service/src/db/seedHcmSchoolDemo.ts) / `hcm-demo` | Mảng26accounts nhiều trạng thái/role apps;2approved clubs,4pending club requests,8members theo summary code; join requests pending/approved/rejected; trường HCM | Fixture tài liệu cũ, nhiều initial records không đồng nghĩa thông qua live workflow; có account chưa verified; không phải900Player |
| [Auth seedTournamentDemoAccounts](../../services/auth-service/src/db/seedTournamentDemoAccounts.ts) / `demo-dataset` | T teams,20players/team,Tcaptains,10BTC và3shared Admin/Ref/Viewer; default T30 →643accounts; T32 →685account identities/attempts trong namespace | T8..32, playersPerTeam **phải20**; namespace dataset/draw-demo; common3staff có thể reuse. Verified=true trực tiếp, registry guard từ chối sửa account không đúng seed identity; optional account-reset list có thể đổi mật khẩu fixture |
| [Auth seedSeed1ManualAccounts](../../services/auth-service/src/db/seedSeed1ManualAccounts.ts) | Cập nhật credential hash cho17account fixture đã registry; không tạo user thiếu | Không chạy khi chỉ cần tra cứu; reset credential không phải reset nghiệp vụ |
| [Organization seedTournamentDemoClubs](../../services/organization-service/src/db/seedTournamentDemoClubs.ts) / `demo-dataset` | Tteams/20members mỗi đội; default30/600members; draw-demo32/640; mode T31 có nhánh chỉ thêm team31 | Cần Auth IDs và catalog schools; can reuse same stable IDs; logo/name cập nhật trong seed có thể đụng dữ liệu demo đã sửa |
| [Tournament seedApprovalWorkflowDemo](../../services/tournament-service/src/db/seedApprovalWorkflowDemo.ts) / `approval-demo` | Default2giải (IUH8teamcapacity, interschool16); variant1..4:1giải RRnội8/KO nội8/hybrid liên16/KO liên16; expanded-1:2giải, review-1:1, overlap-1:2, invite-overlap:3, draw-demo:1giải32 | Date/config/version/status cố định theo variant, không khớp mọi dataset live. review/draw-reset có UPDATE/DELETE cục bộ, không phải luôn additive |
| [Organization seedApprovalWorkflowDemo](../../services/organization-service/src/db/seedApprovalWorkflowDemo.ts) / `approval-demo` | Default24registrations (8+16),14ACCEPTED/roster mỗi hồ sơ →336rows mỗi loại; variant1/2:8×14,3/4:16×14; expanded-1:12+1=13×14; review12×14; overlap2×14 cùng đội; draw-demo32approved×14=448 | SQL local rồi gọi Tournament reconcile/reserve claims, không có transaction xuyên service. Có nhánh xóa scoped registration/invite/roster/outbox cho reset. Overlap fixtures cũ với cả hai roster ACCEPTED giao ngày mâu thuẫn guard claim mới, có thể fail sau ghi local; chưa chạy lại |
| [Organization seedPlayerInvitationOverlap](../../services/organization-service/src/db/seedPlayerInvitationOverlap.ts) / `demo-dataset` |3giải A/B/C đã có, team31,8manual player scenarios và accepted baseline/draft; có notifications invalidation; có thể thêm withdrawal pending nếu approved fixture tồn tại | Thay đổi invitation/name một số fixture và sync claim; cardinality phụ thuộc data/status đang có, không một số inserted cố định; không thay900Playerplan |
| [Organization seedWithdrawalTestScenarios](../../services/organization-service/src/db/seedWithdrawalTestScenarios.ts) / `demo-dataset` | Thêm/tái sử dụng1pending team-withdrawal request cho đội đã APPROVED, đối chiếu các player scenarios có sẵn | Phụ thuộc UUID và status cụ thể; không tạo match/schedule |
| [Organization seedPlayerWithdrawalStageFixtures](../../services/organization-service/src/db/seedPlayerWithdrawalStageFixtures.ts) / `demo-dataset` |4case: pending-clean team14A; pending+DRAFT_CHANGES valid team15C; missing-GK team16B; draft-only team14C.3registration PENDING +1draft-only, roster chọn8 trước rút/7 sau rút ở ca có rút | Có ACCEPTED→WITHDRAWN và approved withdrawal history để kiểm; không phải toàn bộ fixtures hợp lệ happy path, có intentional-invalid case |

Các số seed không được cộng cơ học: cùng team/account IDs, shared staff, same school codes, registrations unique, periods/rules/version thay theo variant; .local addresses là dữ liệu giả lập, **không phải cam kết gửi tới inbox thật**. Credential CSV/docs cũ có bí mật kiểm thử, không sao chép vào báo cáo này.

### 14.2. Wrapper/reset/QA scripts và phạm vi ảnh hưởng

| Đường dẫn/lệnh hiện có (chỉ kiểm kê) | Hành vi khi thực thi; chưa chạy |
| --- | --- |
| [Run-TestSeed.ps1](../../scripts/test-seeds/Run-TestSeed.ps1), root `seed:test:*` wrappers | Project sftms-test-seed-1..4, compose overlay,cổng15173/18080; có `down --volumes --remove-orphans` sau confirmation đúng project; start/migrate/build/seed/login/API checks. **Destructive với volumes test đó**, không phải reset chính thức an toàn được suy ra từ tên script |
| [Add-ExpandedSeed1](../../scripts/test-seeds/Add-ExpandedSeed1.ps1) | Project test1,12teams/240players,13applications qua hai giải; rebuild, migrate, test-close/reopen bằng API. Không xóa volume nhưng có mutations và SMTP-off test config |
| [Add-Seed1OverlapToCurrent](../../scripts/test-seeds/Add-Seed1OverlapToCurrent.ps1) | Tác động **stack hiện tại**, thêm team13/two overlap tournaments, migrations/restart, local/API changes; không phải sandbox chỉ vì tên Seed1 |
| [Seed-DrawWorkspaceDemo](../../scripts/test-seeds/Seed-DrawWorkspaceDemo.ps1) | Stack mặc định, draw-demo namespace,32teams/640members, giải/approved registrations; up/build/seed, không chỉ đọc |
| [Reset-DrawWorkspaceDemo](../../scripts/test-seeds/Reset-DrawWorkspaceDemo.ps1) | Stack mặc định, TEST_SEED_VARIANT=draw-demo-reset, xóa/cập nhật dữ liệu scoped qua seed; không xóa volume nhưng vẫn reset nghiệp vụ |
| [Reset-Seed1ReviewWorkflow](../../scripts/test-seeds/Reset-Seed1ReviewWorkflow.ps1) | Stack mặc định;12captains/BTC fixture credential reset list, rebuild/restart,review-1 seed xóa/tạo lại registrations scoped. Tên “isolated fixture” không chứng minh dùng Compose project riêng |
| [Reset-Seed1PlayerScenario](../../scripts/test-seeds/Reset-Seed1PlayerScenario.ps1) | P01..P08 của team31; đọc env, release claims qua HTTP rồi UPDATE invitation statuses trong official-named postgres container; P07 nhánh SELECT1. Không global reset nhưng thay data có thể đã được người dùng thao tác |
| [scripts/ QA runtime](../../scripts) | prepare-match-* tạo DB QA mới từ dumps; qa-match-* chèn/sửa fixture và gọi API; runtime/checkpoint/proof/backup/verify có restore/migrate/build hoặc hash/assert tùy tệp. **Không chạy hàng loạt như một bộ test “chỉ đọc”** |
| [backups/ reset SQL](../../backups) | Có các `reset-sfl-*.sql` và `.preview.sql` của lần reset/demo-review trước; là snapshot thao tác theo thời điểm, không là reset orchestrator versioned hiện hành. Chưa tái chạy/khôi phục thử dump |
| Compose down có/không `--volumes` | Không kèm volumes thường giữ dữ liệu; có volumes xóa cả DB/Redis volume của project, kể cả real accounts và QA DB chung. Báo cáo này không đưa một lệnh reset chính thức được duyệt |

Phụ lục C liệt kê script hiện có để không bỏ sót prepare/QA/reset helpers. Trên source runtime entrypoint không tìm thấy gọi `seedDemo` hoặc bootstrap demo account khi start; các jobs seed đều explicit profiles, không trong apps-only startup. Biến/tài liệu cũ `SEED_DEMO_USERS` không chứng minh có auto-seed: quét runtime source không thấy consumer của cờ đó. Migration jobs cần cho schema; migration catalog có insert trường là reference-data migration, không phải chạy toàn bộ demo seed.

### 14.3. Reset tương lai: dependency và dữ liệu ngoài bảng

Đầu vào cần preserve/backup trước quyết định reset: real users và toàn bộ role/profile/history; trường/BTC; teams/membership; tournaments/rules/versions; registrations/invites/claims/outboxes; draw/fixtures/schedules/referee publications; match/rules/clock/events/shootout/report/results/projections; discipline; notifications/delivery-idempotency. Cross-DB UUID và snapshot nên phải backup/restore **nhất quán giữa tám DB**, không chỉ một dump Match. Volume chứa385QA DB khác nên không được gọi “xóa tám DB” khi thực tế xóa cả cluster.

Ngoài DB: Redis sessions/TTL (và refresh-token PostgreSQL); browser cookie/localStorage/cache/sidebar/test-workflow compatibility data; Docker images có thể không đồng bộ source; backup/SQL/CSV/export/screenshot files chứa lịch sử/credential không tự bị xóa khi reset DB; email đã gửi trong inbox/provider không thể “reset” bằng SQL; links/tokens đã phát phải vô hiệu nhất quán với account/token stores nếu sau này được duyệt. Source dùng logo/evidence URL và external assets, chưa xác minh có kho upload nghiệp vụ local/S3 cần dọn; **không tự xóa bất kỳ tệp nào** theo giả định này.

Rủi ro chính: mất real account đã đăng ký; mất Admin/BTC bootstrap gây không kích hoạt được trường; dữ liệu mồ côi UUID do reset lẻ; claims giữ player sai; published crew signature stale; queue tự gửi thư; stale SSE cursors/caches; result/discipline projections sai khi thiếu source/history; các test snapshots không trở thành official data. Không có bằng chứng một reset script hiện hữu bao phủ an toàn toàn bộ invariant mới và real-account-preservation. **CHƯA XÁC MINH restore drill**; chưa quyết định xóa/giữ đối tượng nào.

## 15. Ma trận nghiệp vụ kiểm thử xuyên actor

### 15.1. Quy ước của từng dòng

Mỗi dòng dưới ghi **mã/tên; actor chính và liên quan; tiên quyết/trạng thái đầu S0/đầu vào; luồng thành công TC và thay thế TT; ngoại lệ NL; trạng thái sau S1/dữ liệu; API/service/bảng; độ phủ FE/BE và điều kiện kiểm UI**. Tên bảng rút gọn không kèm DB được ánh xạ theo mục1/Phụ lục A. Mọi API bên dưới có prefix `/api` tại Gateway, trừ internal được ghi rõ. `id` là ID đối tượng trong phạm vi role, không phải một ID hardcode của dataset tương lai.

- **S/S**: có FE component/handler và BE xử lý/guard được đối chiếu trong source cho luồng nêu, **không phải đã nghiệm thu runtime**.
- **P**: triển khai có giới hạn/chưa khép kín; **A/S**: có API xử lý nhưng chưa xác minh một form UI tương ứng; **K**: chưa có workflow được tìm thấy/được chứng minh; **?**: chưa đủ bằng chứng.
- **UI0**: tất cả các dòng dưới **CHƯA XÁC MINH chạy E2E mới trong lần audit này**. Điều kiện sau UI0 cho biết cần chuẩn bị gì để người dùng chạy trên Docker5173. Dữ liệu hiện có ở mục1.4 chỉ hỗ trợ xem/đối soát, không chứng minh mutation thành công.
- “TT: không thấy” nghĩa chưa tìm thấy nhánh thay thế cho nghiệp vụ đó, không phát minh nghiệp vụ mới. Các guard chung ở mục2–12 áp dụng thêm cho từng dòng, dù không lặp mọi error code trong ô.

### 15.2. Tài khoản, Admin và trường

Nguồn FE: [App auth/profile](../../apps/web-client/src/App.tsx), [StaffAccountManager](../../apps/web-client/src/components/StaffAccountManager.tsx), [InstitutionManager](../../apps/web-client/src/components/InstitutionManager.tsx), [RoleApplicationsPanel](../../apps/web-client/src/components/RoleApplicationsPanel.tsx). BE: Auth/Organization routes và service ở mục3–4.

| Mã / nghiệp vụ; actor → liên quan | Tiên quyết / S0 / đầu vào | TC; TT | NL đã triển khai hoặc giới hạn | S1 / dữ liệu tạo-cập nhật | API / service / bảng | FE/BE; kiểm UI |
| --- | --- | --- | --- | --- | --- | --- |
| A01 Đăng ký; Khách → Notification | Email chưa có; S0 không user; name/email/password, studentId? | TC tạo Viewer unverified+thư; TT bỏ studentId | Email trùng/sai, password<8, role khác Viewer; SMTP lỗi có thể còn user | S1 active nhưng unverified; users/role/token/mail-log | POST /auth/register; Auth+Notify; users, user_roles, email_verifications, email_delivery_logs | S/S; UI0 email thật chưa seed và SMTP |
| A02 Xác minh email; Khách → Auth | S0 unverified; token24h chưa dùng | TC verify+consume; TT không thấy | Token hết hạn/used/không tồn tại; lỗi giữ a 2 DB | S1 verified; users, email_verifications | POST /auth/verify-email/:token; Auth | S/S; UI0 token thật từ A01 |
| A03 Gửi lại xác minh; Khách → Notification | S0 cần verify; email | TC expire cũ/gửi mới; TT generic no-op nếu đã verified/không có | Cooldown60s, SMTP/upstream fail | S1 token mới hoặc unchanged; verification/mail-log | POST /auth/resend-verification; Auth+Notify | S/S; UI0 user chưa verified, test sau cooldown |
| A04 Login; sáu role → Gateway | S0 active+verified; email/password | TC cookie session+refresh; TT role landing theo quyền | Sai mật khẩu/inactive/unverified | S1 session Redis+refresh_tokens | POST /auth/login, GET /auth/me; Auth/Redis | S/S; UI0 account từng role |
| A05 Logout/refresh; user → Auth | S0 session/refresh hợp lệ; cookies | TC logout revoke; refresh rotate; TT token không hợp lệ→không phiên | Token revoked/expired/reused, Redisfail | S1 revoke hoặc session/refresh mới | POST /auth/logout, /refresh; Redis, refresh_tokens | S/S; UI0 session thật, kiểm cookie sau logout |
| A06 Quên/reset; Khách → Notification | S0 account phù hợp; email rồi token/password | TC link1h/new hash/revoke; TT generic no-mail cho không phù hợp | Used/expired token, password<8, SMTP fail | S1 hash mới, token used, sessions revoked | POST /auth/forgot-password, /reset-password; users, password_resets, refresh_tokens | S/S; UI0 email thật nhận link |
| A07 Đổi mật khẩu; user → Auth | S0 logged-in; current/new password | TC verify current/update hash; TT không thấy | Current sai, new invalid | S1 password thay, phiên xử lý theo handler | PATCH /users/me/change-password; Auth/users | S/S; UI0 account riêng, chưa chạy mutation |
| A08 Hồ sơ cá nhân; user → Admin | S0 logged-in; allowed fields theo role | TC update+history; TT cập nhật một phần | Tự sửa roles/school/status/email bị chặn, field wrong | S1 profile/history; không tự đổi membership | GET/PATCH /users/me; users, account_profiles, account_profile_history | S/S; UI0 Viewer và Player để so allowed fields |
| A09 Đổi email; user → Notification | S0 active verified; new email/current password | TC pending request+verify new; TT old email giữ tới confirm | Duplicate, wrong password, expired token, SMTP fail | S1 users.email mới sau confirm, revoke sessions | POST /users/me/email-change, /auth/confirm-email-change/:token; email_change_requests | S/S; UI0 haiemail thật, token đúng |
| A10 Xin role; Viewer/Captain/Player → BTC/Admin | S0 chưa có role đích, school verified phù hợp; data mục 3.3 | TC PENDING; TT có thể xin role khác còn thiếu | Trùng pending/đã có role/thiếu evidence/school mismatch | S1 role_applications PENDING, roles chưa đổi | POST /users/me/role-applications; Auth | S/S; UI0 account thiếu role và school active |
| A11 Sửa/rút đơn role; owner → BTC/Admin | S0 PENDING; id, data hoặc withdraw | TC edit hoặc WITHDRAWN; TT rejected gửi đơn mới theo điều kiện | Đã quyết định/khác owner | S1 updated/PENDING hoặc WITHDRAWN | PATCH /users/me/role-applications/:id, POST /withdraw; role_applications | S/S; UI0 pending request |
| A12 Duyệt role; BTC/Admin → applicant | S0 PENDING; decision/note | TC grant role+school/profile+history; TT reject+note | BTC khác school, applicantinactive, đã duyệt, school existing khác | S1 APPROVED/REJECTED; role/profile/history/notification | PATCH /users/role-applications/:id; Auth+Notify | S/S; UI0 same-school BTC và Admin, cross school negative |
| A13 Tra cứu tài khoản/lịch sử; Admin → users | S0 Admin; filter role/status/school/date/search/page | TC list/detail/history; TT empty | Role không đủ, invalid filter | S1 read-only, không viết user | GET /users, /:id, /:id/profile-history; Auth | S/S; UI0 Admin+data nhiều trạng thái |
| A14 Tạo BTC/Referee; Admin → staff/Notify | S0 Admin+school tồn tại nếu BTC; email/name/role | TC placeholder account+activation24h; TT không thấy role khác | Email trùng, roleunsupported, school invalid, SMTP fail | S1 staff inactive/unverified, invite/mail-log | POST /users; Auth+Notify; users, roles, staff_account_invites | S/S; UI0 email thật mới, school DRAFT/ACTIVE |
| A15 Kích hoạt/gửi lại staff; staff/Admin → Notify | S0 staff pending; token/password hoặc userID | TC activate verified active; TT Admin resend token mới | Used/expired token, already active, wrong role, password invalid | S1 active verified hoặc pending new token | POST /auth/activate-account, /users/:id/resend-activation; Auth | S/S; UI0 token staff thật |
| A16 Quản trị profile/roles/status; Admin → user | S0 target user; allowedpatch/status reason | TC sửa/LOCKED/DISABLED/ACTIVE+audit; TT unlock | MấtAdmin cuối/BTC cuối, thiếu reason, status flag conflict | S1 user/roles/status/history; revoke/notification theo handler | PATCH /users/:id; Auth+Redis+Notify | S/S; UI0 account test riêng và guard last privileged |
| A17 Đa vai trò/chuyển portal; user → các scope | S0 ≥2roles; path/section | TC mở lối role thực; TT roleForPath fallbackprimary | ADMIN+BTC không quản lý giải; ownership vẫn bắt buộc | S1 navigation; không grant role | GET session + sections; Gateway/Auth/FE navigation | S/S có giới hạn; UI0 Captain+Player chưa có runtimefixture |
| I01 Tạo/sửa trường; Admin → BTC | S0 Admin; catalog fields | TC DRAFT create/update+history; TT partial edit | Name/type/contact/urlinvalid, duplicate code | S1 institutions/history | POST /institutions, PATCH /institutions/:id; Organization | S/S; UI0 Admin, catalog test chưa tồn tại |
| I02 Gán nhiều BTC; Admin → BTC/trường | S0 user staff và trường tồn tại; institution/role | TC cácBTC chungschool; TT thêmBTC bổ sung | BỏBTC active cuối/school invalid | S1 users.institution_id, user_roles, history | POST/PATCH /users; Auth↔Organization verify-assignment | S/S; UI0 trường và ≥2staff nếu test guard |
| I03 Active/suspend trường; Admin → cácactor | S0 DRAFT/ACTIVE/SUSPENDED; status | TC ACTIVE khi có BTC verified; TT suspend/reactivate | Chưa BTC active; invalid status | S1 status/isActive+institution_change_history | PATCH /institutions/:id/status; Organization↔Auth | S/S; UI0 BTC đã activate |
| I04 Danh mục/BTC/lịch sử; Admin/BTC/Khách → schools | S0 theo quyền; filters/school ID | TC public active hoặc Adminmanage/history, BTC list; TT empty | Invalid range/unauthorized | S1 read-only | GET /institutions, /manage, /:id/history và Auth usersfilter; Organization/Auth | S/S; UI0 có trường nhiều BTC/khác status |

### 15.3. CLB, membership và hồ sơ giải

Nguồn FE: [ClubRequestsPanel](../../apps/web-client/src/components/ClubRequestsPanel.tsx), [PlayerTeamRequestsPanel](../../apps/web-client/src/components/PlayerTeamRequestsPanel.tsx), [TournamentWorkflowPanel](../../apps/web-client/src/components/TournamentWorkflowPanel.tsx), [PlayerTournamentInvitationsPanel](../../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx), [MyTeamTournamentsPanel](../../apps/web-client/src/components/MyTeamTournamentsPanel.tsx). Một số tên file cần phân biệt với tên export Panel trong App; Phụ lục D chỉ mục source được kiểm liên kết.

| Mã / nghiệp vụ; actor → liên quan | Tiên quyết / S0 / đầu vào | TC; TT | NL/giới hạn | S1 / dữ liệu | API / service / bảng | FE/BE; kiểm UI |
| --- | --- | --- | --- | --- | --- | --- |
| T01 Xin CLB; Captain → BTC trường | S0 verified school; thông tinCLB, initial Members | TC đơn PENDING; TT listđơn cũ | School inactive/name/contact invalid/trùng pending | S1 club_requests; chưa players | POST /club-requests, GET /my; Organization | S/S; UI0 Captain+school active |
| T02 Duyệt CLB; BTC → Captain/Admin xem | S0 PENDING cùng school; approve/reject+note | TC approve tạo teams; TT reject không tạo đội | Khácschool/đã duyệt/tên trùng/thiếu note | S1 APPROVED+approved_team_id hoặc REJECTED | GET/PATCH /club-requests/:id; Organization/club_requests, teams | S/S; UI0 pending CLB, Adminnegative |
| T03 Tạo đội trực tiếp; Captain → school | S0 Captain đúng school; team fields | TC teams create; TT không thấy | School mismatch/inactive; không cưỡng chế approved CLB | S1 teams; không club history | POST /teams; Organization/teams | A/S; UI0 cần xác minh lối UI trực tiếp, rủi ro mục 17 |
| T04 Chọn/xem/sửa đội; Captain → Player | S0 owned team; profile fields | TC edit và reload; TT chọn đội khác sở hữu | Đổi school/owner/isActive bị cấm; foreign team | S1 teams update; roster đã gửi không tự viết lại | GET /teams/my/managed, PUT /teams/:id; Organization | S/S; UI0 Captain nhiều đội |
| T05 Link school legacy; Captain → school | S0 owned team chưa institution; verified school | TC linkmột lần; TT đã cùng school idempotent | Đã link khác school/không verified | S1 teams.institution_id | POST /teams/:id/link-verified-school; Organization | S/S; UI0 legacy unlinked fixture |
| T06 Thêm/sửa member; Captain → Player | S0 owned team, còn max; player fields/userId? | TC playerscreate/edit; TT hồ sơ chưa link user | Duplicate jersey/MSSV/member/format invalid; profile unlinked không invite | S1 players; chưa rosters | POST /players, PUT /players/:id; Organization | S/S; UI0 đội có/không user linked, không xem là email invite |
| T07 Gia nhập; Player → Captain | S0 chưa membership active, cùng school; request profile | TC PENDING; TT rejected nộp mới | Đã ở đội khác/trùng pending/school mismatch | S1 player_requests, notification | POST /player-requests; Organization | S/S; UI0 free Player |
| T08 Sửa/rút join; Player → Captain | S0 pending owned; data/withdraw | TC edit/WITHDRAWN; TT rejectedresubmit tạo đơn hợp lệ | Đã duyệt/khác owner | S1 request+history metadata | PATCH /player-requests/:id, POST /withdraw; Organization | S/S; UI0 pending/rejected request |
| T09 Xét join; Captain → Player | S0 owned team, pending; decision/reason | TC approve linked member; TT reject | Active-otherteam, capacity, wrong owner, repeat decision | S1 request APPROVED/REJECTED, players/notification | PUT /player-requests/:id; Organization | S/S; UI0 pending join |
| T10 Xin rời/hủy đơn; Player → Captain | S0 active member; reason/request ID | TC leave PENDING; TT withdraw pending | Trùng request/không member/khác owner | S1 player_leave_requests | POST /player-leave-requests, /:id/withdraw; Organization | S/S; UI0 active membership |
| T11 Duyệt rời; Captain → Player | S0 leave PENDING của đội; decision/reason | TC approve left_at; TT rejectkeepmember | Cònroster giải chưa end/cancel, wrong owner | S1 leave APPROVED/REJECTED, players.left_at/in-app | PATCH /player-leave-requests/:id; Organization↔Tournament | S/S; UI0 member có/không active roster |
| T12 Xóa member/đội legacy; Captain → related data | S0 owned record; ID | TC service có delete record; TT không thấy | Ràngbuộc/FK và controllerguards; teamservice còn allowcascade | S1 xóa cục bộ, cross-DBrisk | DELETE /players/:id, /teams/:id; Organization | P; UI0 chưa chạy xóa, không dùng testreset |
| R01 Chọn giải/eligible players; Captain → Tournament | S0 owned team; tournament/teamID | TC options+lọccandidates; TT empty | Scope/period/date claim/upstream fail | S1 read-only | GET /tournaments/registration-options, /teams/:team/tournaments/:tour/eligible-players; Tour+Org | S/S; UI0 team verified và public open |
| R02 Draft roster; Captain → Player | S0 chưa submitted hoặceditable; roster/notes | TC lưuDRAFT/DRAFT_CHANGES; TT xóa draft | >40/dup/left/unlinked/snapshot locked | S1 tournament_registration_drafts | GET/PUT/DELETE /teams/:team/tournaments/:tour/registration-draft; Org | S/S; UI0 linkedmembers |
| R03 Gửi invitation giải; Captain → Player/Notify | S0 editable; players, role, jersey, expiry | TC PENDING+in-app/mailqueued; TT batch | Active invite exists, date conflict, bad expiry, duplicate jersey | S1 invitations/outbox; chưa claim | POST .../invitations; Org/Tour/Notify | S/S; UI0 actual players/email group được test |
| R04 Remind/cancel; Captain → Player | S0 respondableinvite; action | TC remindmailmetadata hoặc CANCELLED; TT không thấy | ACCEPTED phải qua rút, snapshot locked/expired | S1 invitation/outbox/releaseclaim nếu có | POST .../invitations/:id/:action; Org | S/S; UI0 pending invite |
| R05 Xem/mở email invitation; Player → Captain | S0 logged owner hoặclogin; invitation ID | TC list/focus đúng invite; TT expiredstatusread-sweep | Khácowner/thiếu session/snapshot locked | S1 view; có thể EXPIRED pending | GET /tournament-invitations/my; Org; FEdeeplink | S/S; UI0 link email thật+owner |
| R06 Chấp nhận; Player → Captain/Tour | S0 PENDING not expired; ACCEPTED | TC claim ACTIVE rồi respond; TT retry accepted idempotent | Date conflict→INVALIDATED, compensation nếu local fail | S1 ACCEPTED/responded_at, claim, invalidatedothers/outbox | POST /tournament-invitations/:id/respond; Org↔Tour | S/S; UI0 haiinvite giao/ngày không giao |
| R07 Từ chối; Player → Captain | S0 PENDING owned; DECLINED | TC decline+notice; TT không thấy | Expired/accepted/snapshot locked | S1 DECLINED, không roster | POST .../:id/respond; Org | S/S; UI0 pending invite |
| R08 Xin rút xác nhận; Player → Captain | S0 ACCEPTED pre-approval/editable; reason≥5 | TC PENDING request; TT xem history | Approved/locked/trùng request/không owner | S1 tournament_player_withdrawal_requests | POST .../:id/withdrawal-requests, GET /withdrawal-requests/my; Org | S/S; UI0 accepted invite pre-approval |
| R09 Quyết định rút Player; Captain → Player | S0 pending owned request; APPROVED/REJECTED/note | TC withdraw+release+draftadjust; TT reject | Pendingapprovalrace, locked, minGK, sizeissues khi nộp lại | S1 request decision/invite WITHDRAWN/claims/history | POST /player-withdrawal-requests/:id/decision; Org↔Tour | S/S; UI0 request pending |
| R10 Nộp đội; Captain → BTC | S0 records mục 6.4; team/tour/roster/notes | TC PENDING; TT WAITLIST khi approved quotađầy | Confirmation/size/GK/starters/jersey/period/scope/claim invalid | S1 registration+rosters+snapshot/history+reservation | POST /registrations; Org↔Tour | S/S; UI0 full accepted roster, vẫn mở period |
| R11 Xem hồ sơ/FIFO; BTC/Captain → team | S0 manager/owner; filter/status/ID | TC queue/history/summary; TT empty | Khác giải/đội bị 403/404 | S1 read-only | GET /tournaments/:id/registrations, /registration-review-summary, /registrations/:id/history; Org | S/S; UI0 pending records đã có, mutation chưa |
| R12 Approve/reject; BTC → Captain/Players | S0 tới đầuqueue, PENDING/WAITLIST; decision | TC outbox→approved/rejected; TT retry/capacity wait list | Edit draft/player withdraw pending/quota/conflict/foreign BTC | S1 reg/reservation/history/outbox, approved player reservations | PUT /registrations/:id; Org↔Tour | S/S; UI0 queue đúng thứ tự, không chạy lần này |
| R13 Yêu cầu bổ sung; BTC → Captain | S0 PENDING, cửa sổ mở; note/deadlinefuture | TC NEEDS_SUPPLEMENT; TT REVISION_REQUIRED legacychuẩnhóa | Đã đóng/deadline thiếu/nhảy queue | S1 registration deadline/history/notification | PUT /registrations/:id; Org↔Tourrevieweligibility | S/S; UI0 pending/window |
| R14 Sửa/nộp lại; Captain → BTC | S0 editable+base version, còn hạn; accepted roster draft | TC tăngversion, new snapshot, PENDING; TT WAITLIST/rejected allowed | Versionrace/outbox pending/late/locked/new player not accepted | S1 rosters/submitted_roster/versions/draft cleared | PUT draft, POST /registrations/:id/resubmit; Org↔Tour | S/S; UI0 draft changes+sufficient roster |
| R15 Hết hạn supplement/conflict; hệ thống → Captain/BTC | S0 NEEDS_SUPPLEMENT/CONFLICT...; thời điểm | TC workerreject/release/history; TT chưa hạn keep | Upstream fail retry; không tự xóa dữliệu | S1 REJECTED/outbox/claimsrelease | Sweep Org và Tour; registrations/decisionoutbox/claims | S/S hiển thị; UI0 chờ đúng hạn, không đổi giờ test ở đây |
| R16 Rút hồ sơ chưa approved; Captain → BTC/Players | S0 allowed pending states; reason≥10 | TC WITHDRAWN; TT không thấy | Decision đang sync/approved/foreign owner | S1 reg/invitations/claims/history | POST /registrations/:id/withdraw; Org↔Tour | S/S; UI0 pending test riêng |
| R17 Xin/hủy rút approved; Captain → BTC | S0 APPROVED; reason/request ID | TC pending request; TT cancel PENDING | Trùng request/not approved/đã processing | S1 withdrawal_requests PENDING/CANCELLED, reg vẫn approved | POST /registrations/:id/withdrawal-requests, /withdrawal-requests/:id/cancel; Org | S/S; UI0 approved fixture |
| R18 Duyệt rút đội; BTC → Captain/Match | S0 pending, before confirmed draw, remaining ≥ min; decision | TC approved/release/snapshotadjust; TT reject | Sauconfirmed/live/published draw→impact workflow chưa có | S1 request approved/rejected, reg WITHDRAWN nếu approve | POST /withdrawal-requests/:id/decision; Org↔Tour | P; UI0 approved pre-draw, negative sau-draw |
| R19 Mở/đáp review approval; BTC/Captain → nhau | S0 APPROVED; reason≥10/deadline, team response | TC OPEN→RESPONDED; TT supplement review | Wrong owner/đã đóng review, invalid reason | S1 approval_reviews/events/history | POST /registrations/:id/approval-reviews, /approval-reviews/:id/response; Org | S/S; UI0 approved registration |
| R20 Quyết định approval-review; BTC → Captain | S0 open/responded/supplement; decision/note | TC RETAINED/REVOKED; TT REQUEST_SUPPLEMENT giữ suất | Revokeafterlock/supplement after close | S1 review/events, APPROVAL_REVOKED, outbox nếu revoke | POST /approval-reviews/:id/decision; Org↔Tour | S/S; UI0 review và đúng state |
| R21 Yêu cầu đổi approved-roster; Captain → BTC | S0 APPROVED prelock; kind/reason/acceptedplayer IDs | TC proposal pending; TT không thấy | Không changes/size/GK/invite invalid | S1 change_requests previous/proposed/base version/events | POST /registrations/:id/change-requests; Org | S/S; UI0 approved pre-lock |
| R22 Bổ sung sau lock; Captain → BTC/Match | S0 approved locked, đúng hạn/eligible;1player new | TC proposed addition; TT giữ chờ BTC | Hết vòng bảng cuối/đã xuất hiện/size/KOeligibility | S1 LOCKED_PLAYER_ADDITION request | CùngendpointR21; Org→Matcheligibility | P; UI0 official group fixture+schedule và player chưa ra |
| R23 Xét thay roster; BTC → Captain/Player | S0 request PENDING; decision/note | TC approvedsnapshotreplace; TT rejectreleaseproposedclaims | Version source đổi/lock đổi/eligibility đổi | S1 request+rosters/history/claimsrelease | POST /registration-change-requests/:id/decision; Org↔Tour/Match | S/S; UI0 request valid và same versions |
| R24 Chốt danh sách; BTC → tất cả đội | S0 REGISTRATION_CLOSED, mục 7.3; confirmation | TC ROSTER_LOCKED snapshot; TT lock dưới cap khi queue hết | Thiếu min/GK/starters/còn queue khi còn suất/pending reviews | S1 immutable lock/finalize unselected/history/release | PUT /tournaments/:id, statusROSTER_LOCKED; Tour↔Org | S/S; UI0 approved rosters/closed window |

### 15.4. BTC: giải, draw, fixture và lịch

Nguồn FE: [BtcTournamentWorkspace](../../apps/web-client/src/components/BtcTournamentWorkspace.tsx), [TournamentCreateForm](../../apps/web-client/src/components/TournamentCreateForm.tsx), [TournamentWorkflowPanel](../../apps/web-client/src/components/TournamentWorkflowPanel.tsx), [OfficialScheduleWorkspace](../../apps/web-client/src/components/OfficialScheduleWorkspace.tsx); BE và thuật toán ở mục5/8/9.

| Mã / nghiệp vụ; actor → liên quan | Tiên quyết / S0 / đầu vào | TC; TT | NL/giới hạn | S1 / dữ liệu | API / service / bảng | FE/BE; kiểm UI |
| --- | --- | --- | --- | --- | --- | --- |
| G01 Tạo giải; BTC → school/đội | S0 BTC schoolactive; tất cảfields mục 5 | TC DRAFT+rules/period/org; TT3format | ADMIN/no School/scope/date/limits invalid | S1 tournaments, rules, period, versions, criteria, organizers | POST /tournaments; Tour | S/S; UI0 đúng BTC+formdata hợp lệ |
| G02 Xem/sửa draft; BTC → public | S0 creator/assigned, DRAFT; patch | TC updatecấu trúc; TT partial text edit | Nonmanager/structure locked/invalid format | S1 tournaments/rules, không resetworkspace | GET/PUT /tournaments/:id; Tour | S/S; UI0 Draftown/foreigndraftnegative |
| G03 BTC giải; manager → BTC khác | S0 manager, eligible BTC; userID/assignment | TC assign/revoke+history; TT nhiều BTC | School/role/scope invalid, cannotremoveowner theo handler | S1 tournament_organizers/history | GET organizer-candidates/organizers, PUT/DELETE /organizers/:userId; Tour↔Auth | S/S; UI0 nhiều BTC đúng scope |
| G04 Văn bản/phiên bản điều lệ; BTC → đội | S0 manager, DRAFT khi edit text; title/content/version/date | TC CRUD text/version; TT view published | Non Drafttextlocked/invalid version/duplicate | S1 regulations/regulation_versions; không tự đổi match bindings | POST /tournaments/:id/regulations, /regulation-versions, PUT/DELETE /regulations/:id; Tour | S/S; UI0 draft+v1 |
| G05 Kỳ đăng ký; BTC → Captain | S0 manager, DRAFT theo guard; period name/start/end | TC thêm/xóa allowed period; TT nhiều period | Ngàybad/overlap/stateviolationtheo service | S1 registration_periods | GET/POST /tournaments/:id/registration-periods, DELETE /registration-periods/:id; Tour | S/S; UI0 period draft, kiểm date+07 |
| G06 Mở/đóng nhận hồ sơ; BTC/hệ thống → đội | S0 DRAFT rồi OPEN; status/thời điểm | TC open; auto-close hết period; TT devflagmanualaudit | Generic close bị chặn, expired period không nhận đơn | S1 status/registration_control_audit nếu test command | PUT /tournaments/:id; sweeps; POST /registration-control devonly; Tour | S/S có giới hạn; UI0 kiểm giờ thật, không dùng manual ở đây |
| G07 Bổ sung law; BTC → Referee | S0 base version published, chưa end/cancel; rules/reason/revision | TC DRAFT rồi PUBLISHED; TT rule còn thiếu báotheo tác vụ | Invalidlaw/format/source/fixedvalue/stale revision | S1 regulation_operation_rules/base_snapshot | POST /tournaments/:id/regulation-operation-rules, /:revision/publish; Tour | S/S; UI0 ruleform+matchflow |
| G08 Bind rules cho trận; BTC → crew | S0 published fixtures, chưa lineup/activity; IDs/revisions/reason | TC immutable binding; TT confirm legacy base explicit | Alreadyused/base mismatch/source fail/stale binding | S1 match_operation_rule_bindings | GET/POST /tournaments/:id/fixtures/operation-rules(/apply); Match↔Tour | S/S; UI0 official fixture và rules supplement |
| G09 Xóa giải draft; BTC → data | S0 owned giải được phép xóa; ID | TC delete khi đủ guard; TT không thấy | State/records đã dùng theo service; chưa kiểm mọi cascade | S1 xóa cục bộ/cascades; cross-DBrisk | DELETE /tournaments/:id; Tour | P; UI0 không chạy xóa ở audit |
| D01 Xem/preview draw; BTC → official teams | S0 ROSTER_LOCKED, published rules; method/groups/seeds | TC preview RANDOM; TT MANUAL/preseed | <2/>32/notenough/constraints/capinvalid | S1 preview chưa official | GET /draw-management, POST /preview; Tour/rosterlock/candidates | S/S; UI0 locked valid teams |
| D02 Lưu/confirm/publish draw; BTC → công khai | S0 valid preview/version; method/reason | TC DRAFT→CONFIRMED→PUBLISHED; TT redraftallowedreason | Missing teams/stale/same-school/seed position/history guard | S1 draw versions/groups/assignments +rule snapshot | POST /draw-management/drafts, /confirm, /publish; Tour | S/S; UI0 official teams+rules |
| D03 Live draw schedule/control; BTC → mọi actor | S0 locked teams, method RANDOM; scheduled At/location/requestKey | TC schedule/start/reveal/final publication; TT postpone/pause/cancel | Manualunsupported/outofsequence/reusedkey/invalid schedule | S1 sessions/picks/events/published version | POST/PATCH /draw-management/live-session(/start, /next, /schedule, ...); Tour/SSE | S/S; UI0 session official, negativehidden-plan |
| D04 Public draw/replay; Guest/Viewer → BTC | S0 published version/revealedpicks; tournament ID/cursor | TC publicstate SSE; TT notpublishedempty | Draft/hidden plan/foreignprivacy | S1 read-only | GET /tournaments/:id/draw-public, /live-draw, /live-draw/stream; Tour | S/S; UI0 real published/live state |
| D05 Sinh fixture; BTC → Match | S0 published draw+rules; legs | TC RRcircle/KO/hybridskeleton; TT regenerateidempotent | KOlegs2/>992/stale/min teams/duplicate | S1 match_fixture_generations DRAFT, matches, bracket_slots/sources | POST /tournaments/:id/fixtures/generate; Match↔Tour | S/S có giới hạn; UI0 draw published |
| D06 Validate/publish fixture; BTC → public/scheduling | S0 draft structure đủ; stage/version | TC PUBLISHED; TT validate only | Pairduplicate/source orphan/wrong round/oldregversion | S1 publication status, metadata, rule source | POST /tournaments/:id/fixtures/validate, /publish; Match | S/S; UI0 fullfixturecảhybridstages |
| D07 Resolve hybrid qualifiers; BTC/hệ thống → KOteams | S0 group official complete; qualifiers/method | TC group rank→slots; TT lotresolution | Live/pending results/tieunknown/REDRAW/published impact | S1 knockout_qualifications, slots, conflicts | POST /tournaments/:id/knockout-stage/generate; Match | P; UI0 complete official group, không seedliveasofficial |
| S01 Danh mục sân; BTC → lịch | S0 manager/scope; venue fields | TC create/update; TT list/disabletheo API | Invalid name/location/capacity/rights/FKdelete | S1 venues | GET/POST /venues, PUT/DELETE /venues/:id; Match/Scheduling | S/S; UI0 sâncatalogphù hợp format |
| S02 Khả dụng sân; BTC → lịch | S0 sân; from/to hoặcresourcewindows | TC add/deleteavailability; TT dateoverride/unavailable | End≤start/overlap/invalid resource | S1 venue_availability/resources | POST /venue-availability, DELETE /:id; scheduling-resources; Match | S/S; UI0 thựcdata giờ khả dụng |
| S03 Thiết lập nguồn lực; BTC → Tournament | S0 published fixture, resources chưa published; config/provenance | TC validate confirm/save; TT presetreuse | Date/format/duration/version invalid, locked impact/published resource lock | S1 tournament_schedule_resources/presets | GET/PUT /tournaments/:id/scheduling-resources; Match↔Tour | S/S; UI0 officialvenue IDs+setup confirm |
| S04 Lập lịch thủ công; BTC → đội | S0 official context; match/date/venue/duration/notes | TC save draft; TT manual candidates | Team/venue/rest/dependency/time window conflict, signature stale | S1 schedules DRAFT/history | PUT /tournaments/:id/schedules/draft hoặcPOST/PUT /schedules; Match | S/S; UI0 nguồn lực S03 |
| S05 Đề xuất tự động; BTC → đội | S0 resources confirmed; scope/objectives/budget | TC COMPLETE preview; TT PARTIAL/TIMEOUT/NO_TARGETS | Hardconflict/invalid scope/old signature | S1 preview; chỉ apply/save mới viết | POST /tournaments/:id/schedules/automatic-preview; sharedplanner/Match | S/S; UI0 đủ công suất/ca không đủ/budget |
| S06 Khóa/kiểm lịch; BTC → lịch | S0 valid draft; lock flag/validate | TC lock/validation; TT unlockdraft | Published/not valid/started match | S1 is_locked hoặcread-onlyissues | PUT /schedules/:id/lock, POST /tournaments/:id/schedules/validate; Match | S/S; UI0 draft valid và invalid |
| S07 Công bố lịch; BTC → public/crew/đội | S0 đủ mọi fixture không BYE, nguồn lực hợp lệ | TC batch published+metadata+notify; TT retry idempotent | Missing match/conflict/stale structure/upstream sync fail | S1 schedules PUBLISHED, matches SCHEDULED, history/outbox | POST /tournaments/:id/schedules/publish; Match3DB/Notify | S/S; UI0 đầy đủ lịch, không cần referee |
| S08 Dời/hủy/xóa lịch; BTC → đội/crew | S0 schedulestatechophép; changes+reason | TC revalidate+history/reschedule/cancel; TT draft delete | Started/official/dependency/required reason/crew stale | S1 schedule/history, match/crew publication impact, notify | PUT/DELETE /schedules/:id; Match | P; UI0 official schedule, kiểm oldcrewdeny |
| S09 Lịch chung/đội/cá nhân/phân công; actor → nhau | S0 đúng scope; team/tour/date/filter | TC cùng official data, nhóm giải/ngày; TT empty/not published | Không lấyglobal là mteam; Player roster not lineup | S1 read-only | Publicschedules + ownteams/invitations + /my/schedules/workspace; Org/Match/FE | S/S; UI0 nhiều giải và scopes xác minh |
| S10 DEV snapshots; BTC → test data | S0 dev/testfeature; snapshot/test resources | TC lưu/reloadteststate; TT resettestsnapshot | Không production/manager/version invalid | S1 test_snapshots, không official schedule | /schedules/test-workflow/:id, /engine/test/**; Match | S/S test only; UI0 **không thaycho kiểm official** |

### 15.5. Referee, trận, kỷ luật, tổng kết và tra cứu

Nguồn FE: [RefereePortal](../../apps/web-client/src/components/referee/RefereePortal.tsx), [MatchSquadEditor](../../apps/web-client/src/components/MatchSquadEditor.tsx), [TeamComplaintPanel](../../apps/web-client/src/components/TeamComplaintPanel.tsx), [PublicMatchDetailView](../../apps/web-client/src/components/PublicMatchDetailView.tsx). BE: mục10–12; các endpoint legacy không có form đã xác minh ghi A/S.

| Mã / nghiệp vụ; actor → liên quan | Tiên quyết / S0 / đầu vào | TC; TT | NL/giới hạn | S1 / dữ liệu | API / service / bảng | FE/BE; kiểm UI |
| --- | --- | --- | --- | --- | --- | --- |
| F01 Thêm referee bằng email; BTC → user/Auth/Notify | S0 manager; email/name?/phone?/profile/request ID | TC ensure/add REFEREE+team member+accessmail; TT reusedaccount giữ roles | Invalid/locked account/foreign manager/requestreused | S1 users/roles/requests, referee_team/accessledgers | POST /tournaments/:id/referee-team; Match→Auth→Notify | S/S; UI0 email thật mới và Viewer đã verified |
| F02 Chuyên môn/gửi lại access; BTC → Referee | S0 member đúng giải; profile hoặcrequest ID | TC patchprofile/resend failed/new access; TT read-only khi end | Badformats/positions/unavailable/duplicatekey | S1 profile/access-event, không đổi passwordby BTC | PATCH /referee-team/:member, POST /resend-access; Match/Auth | S/S; UI0 member+email |
| F03 Mô hình crew; BTC → Referee | S0 manager; requiredpositions/caps/overrides/revision | TC saved config; TT stage/round/matchoverride | 0/>64/duplicate/noexactone FINALIZE/invalid scope | S1 tournament_referee_configurations | GET/PUT /referee-team/configuration; Match | S/S; UI0 official fixture stage |
| F04 Draft manual/auto referee; BTC → crew | S0 published schedule/profile/config; slots/scope/version | TC draft complete; TT partial/preview individual crew | Overlap/rest/inactive/format/position/stale schedule | S1 referee_drafts/slots, chưa published | GET/PUT /referee-team/assignments/:match, /suggestions; Match/sharedplanner | S/S có giới hạn advancedpolicy; UI0 schedule/profile |
| F05 Công bố crew; BTC → Referee/Notify | S0 required slots đủ, eligibility; batch versions/signatures | TC official publication/messages; TT publishtheođợt | Missing final authority/dup/changed config/foreign match | S1 assignments/history/publications/emailattempts | POST /referee-team/assignments/publish; Match→Notify | S/S; UI0 1..500matches, batch scope |
| F06 Thay thế/gửi lại mail; BTC → old/newcrew | S0 published chưa lock; old/newID, reason, revision | TC REPLACE+notifyboth; TT resend FAILED | Started/changedperson/signature/request ID reuse | S1 new publication/history/messages, old permission removed | POST .../:match/replace, /resend-email; Match→Notify | S/S; UI0 crew active và eligible alternative |
| F07 Lịch/biên bản của tôi; Referee → BTC | S0 active+verified, assignedpublication; filters/matchID | TC portal context capabilities; TT empty/read-onlyreport | Unassigned/void/inactive/capmissing | S1 read-only | GET /my/schedules/workspace, /matches/:id/referee-context; Match→Auth/Org | S/S; UI0 actualpublishedassignment |
| M01 Chuẩn bị đội hình; Captain → Referee | S0 ownteam, official roster/rules/schedule; entries/version/submit | TC DRAFT→SUBMITTED; TT save draft/replaceallowed | Suspended/outsider/duplicate/GK/bench/deadline/stale revision | S1 squads, lineups, squad history, rule/roster signatures | GET/PUT /matches/:id/squads/:team; Match↔Org/Discipline | S/S; UI0 official roster+published rules |
| M02 Kiểm squad; Referee → Captain | S0 valid SUBMITTED, capability; approve/note/version | TC reviewed At; TT CHANGES_REQUESTED | Invalid/stale source/version/foreign crew | S1 squad history, review status/lineups | POST /matches/:id/squads/:team/review; Match | S/S; UI0 hai Squadsubmitted |
| M03 Báo/xử lý chuẩn bị; Referee/BTC → đội | S0 pre match; issuekind/description hoặcresolution/reason | TC issue/reopen/resolve; TT request changes | Reopen đã clock/event, wrong actor, no Reason | S1 preparation_issues/history, match SCHEDULED nếu cần | POST /matches/:id/preparation/issues, /organizer; Match | S/S; UI0 prepissuevalid |
| M04 Xác nhận ready; Referee → hai đội | S0 SCHEDULED, two squadsreviewednoissues | TC LINEUP_CONFIRMED; TT chưa readyhiển thịblockers | Sourceschanged/unknown rules/not published crew | S1 match status+squad history/realtime | PUT /matches/:id/referee-status theoactionhandler; Match | S/S; UI0 2squadsready |
| M05 BTC mở điều hành giải; BTC → crew | S0 PREPARING,≥1matchcan Prepare; request | TC IN_PROGRESS; TT cácmatch khác chưa assign được giữ | No published fixture/schedule/final crew/unknowngovernance | S1 tournament status, audit/readiness | POST /tournaments/:id/operations/start; Tour↔Match | S/S; UI0 policyBTC_CONFIRM+readiness |
| M06 Kickoff; final crew → đội/public | S0 LINEUP_CONFIRMED, tourIN_PROGRESS, time≥kickoff | TC FIRST_HALF/RUNNING; TT requestlặpidempotent | Sớm giờ/crew stale/lineupsnotready/version changed | S1 clock/matchIN_PROGRESS/history/realtime | POST /matches/:id/clock-actions START_MATCH; Match | S/S; UI0 giờ thật và published crew |
| M07 Clock/hiệp/bù giờ; crewcap → public | S0 phase/state hợp lệ; action/version/options | TC nextphase/end period; TT suspend/resume đúng law | CONTINUOUS pause/thiếu time/reduceadded/illegaltransition | S1 clock/history/timestamps, FINISHED nếu ended | POST /clock-actions; Match/sharedtiming | S/S; UI0 trận đang chạy thật |
| M08 Bàn/thẻ/sự cố; event crew → players/public | S0 action allowed, player lineup; event/time/opID | TC record/canonicalscore/outbox; TT passiveprematch/finishedtheo guard | Wrong team/player/offfield/clock version/eventtype | S1 events/history/realtime/disciplineoutbox | POST /match-events; Match | S/S; UI0 valid clock+lineups |
| M09 Thay người/ra-và o; event crew → Player | S0 validonfield/bench/rules; OUT/related IN/opportunity | TC atomicpair; TT rolling/returntheolaw | Quyềnthay hết/red/invalidchain/INrời/extra quota missing | S1 pair-events, projection, history | POST /match-events; Match/sharedmatchEventState | S/S; UI0 starting/bench+substitutionrules |
| M10 Đính chính/void event; EDIT_EVENT → crew/public | S0 chưa report locked; eventID/revision/reason | TC supersede/void+replay; TT retry void | Chainbreak/shootout source/reportalready/version conflict | S1 event/history/card void/outcomerecalc | PUT/DELETE /match-events/:id; Match | S/S; UI0 event test và downstream data |
| M11 Hiệp phụ/luân lưu; final crew → hai đội | S0 tied, sau phase đúng; action/setup/kick | TC extra hoặckicksequence→winner; TT retake/correct/keeperreplace | Method not allowed/unknownlaw/equalnumbers/cycle/time/version | S1 clock/shootouts/history, outcome | POST /clock-actions, /shootout/actions; Match/sharedshootout | S/S có giới hạn DECLARED; UI0 hòa đúng stage |
| M12 Kết thúc trên sân; final crew → BTC/public | S0 fullperiods, decision resolved, clock stopped | TC ENDED/FINISHED+PENDING result; TT group allow draw | Insufficienttime/unresolved winner/shootout unfinished | S1 clock/result pending, không official points | POST /clock-actions END_MATCH/END_PERIOD; Match | S/S; UI0 đủ thờilượng và events |
| M13 Soạn/gửi biên bản; MANAGE_REPORT → final crew/BTC | S0 FINISHED, pending result; fields/version/opID | TC draft/submit snapshot; TT finalordinaryautosign | Score stale/duplicate history/version/report locked | S1 report DRAFT/PENDING hoặc APPROVED, submission_snapshots | POST /match-reports; Match | S/S; UI0 field finished+outcomecanonical |
| M14 Công nhận ordinary; FINALIZE → mọi actor | S0 valid PENDING report, result match snapshot | TC approved/VERIFIED/reproject; TT request changes reason | No FINALIZE/exceptionneeds BTC/unresolvedissue | S1 report+result APPROVED, match VERIFIED, standings/slots/outbox | POST /match-reports/:id/confirm; Match | S/S; UI0 helper-report và final account |
| M15 Xét report ngoại lệ; BTC → Referee/đội | S0 requires Organizer Review/PENDING; status/note | TC approved; TT reject/revision | Ordinaryreport/no authority/stale version | S1 reportreview/history/result status | PUT /match-reports/:id/review; Match | S/S; UI0 exception flag+pending report |
| M16 Xin/duyệt correction; Referee/BTC → đội | S0 VERIFIED/APPROVED; proposed score/reason≥10 | TC request rồi review; TT reject/cascadebeforeuse | Official changed/publisheddependents/clocklineups/qualifier conflict | S1 correction history/result/projections hoặc giữ pending | POST /matches/:id/result-correction-requests, PUT /result-correction-requests/:id/review; Match | P; UI0 official result và ca downstream |
| M17 Forfeit trước trận; BTC → hai đội | S0 scheduled/lineup confirmed; team/reason | TC officialforfeit theo published score; TT no-auto bị chặn | Alreadyplayed/policy undefined/wrong team | S1 forfeit_decision, result APPROVED, match VERIFIED/slots | POST /matches/:id/forfeit; Match→Notify | S/S; UI0 forfeitpolicydeclared |
| M18 Sự cố/hoãn/tiếp tục/đá lại; Referee/BTC → crew/đội | S0 state decision allowed; kind, evidence, basis, versions, reason | TC incident+POSTPONE/SUSPEND/CANCEL/CONTINUE/REPLAY/RECOGNIZE/DISMISS; TT chỉ actions có policy | Policy undefined/official immutable/stale/continuation crew not ready | S1 cases/decisions/clock freeze/schedule operation/outbox/replayrefs | POST /matches/:id/administrative-cases, /:case/decisions; Match | P; UI0 policies/fixture, syncworker; FORFEIT incidentgate mục 17 |
| M19 Yêu cầu hoãn Admin; Admin → BTC | S0 trận hiệuhữu; reason | TC pause-request PENDING; TT BTC approve/reject | Non Adminsubmit/foreign BTC/closed request | S1 match_pause_requests+review history metadata | POST /matches/:id/pause-requests, PUT /pause-requests/:id/review; Match | S/S; UI0 actual match, không Adminđiềuhành |
| M20 Dev time; Referee → match test | S0 devflag+assignedmatch; offset/action/revision | TC auditedmatch-scoped time; TT read-only disabled | Production/featureoff/invalid actor/time | S1 match_demo_times/history | POST /matches/:id/demo-time; Match | S/S devonly; UI0 không thaythờigianthiđấu thật |
| K01 Card→suspension; hệ thống/Referee/BTC → Player | S0 official card events/policy; event/outbox | TC issue/void/reconcile; TT dateban/disciplinary | Unknown policy/replay duplicate/ineligibleplayer | S1 cards/suspensions/projection_history/served_match_ids | Matchdisciplineoutbox; POST /cards, /suspensions legacyguards; Match3DB | S/S eventpath, A/Slegacy; UI0 card rule+matches |
| K02 Xem/lift án; BTC/Player → team | S0 own Player hoặcmanager; filters/suspension ID/reason | TC scoped list/check/lift; TT empty | Player khác ID/BTC foreign/invalid date | S1 read-only hoặcis_active=false/audit | GET /players/:id/tournaments/:tour/suspension, /tournaments/:id/suspensions; PUT /suspensions/:id/lift; Match | S/S; UI0 suspension có source |
| K03 Gửi khi ếu nại; Captain/BTC → organizer | S0 matchfinaltheodeadline, team/quyền; type/desc/evidence | TC PENDING+deadline snapshot; TT scoped list | Hết hạn/anchorundefined/foreign team/unfinished | S1 complaints | POST /complaints, GET /tournaments/:id/complaints; Match | S/S; UI0 finalized/endtimestamp+complaint policy |
| K04 Xét khi ếu nại; BTC → complainant | S0 PENDING/UNDER_REVIEW; status/decision/reason | TC decide; TT underreview/closed | Alreadydecided/foreign manager/no reason | S1 complaint/history/reviewed_at | PUT /complaints/:id/review; Match | S/S; UI0 pending complaint |
| K05 Kháng nghị; originalcomplainant → BTC | S0 decision published, withinappealwindow; desc/evidence | TC appeal PENDING; TT getstatus | Submitter khác/duplicate/noappealpolicy/hết hạn | S1 complaint_appeals+original decision/deadline snapshot | GET/POST /complaints/:id/appeals; Match | S/S tạo; UI0 decided complaint+separateappealpolicy |
| K06 Xét/list appeal; BTC → complainant | S0 pendingappeal; decision/reason | TC approverejecttheo handler; TT read-only history | **Gateway root review và Match dispatch thiếu nhánh complaint-appeals**; chưa tái hiện runtime | S1 nếu route đến handler:decision/history; hiện chưa bảo chứng | GET /tournaments/:id/complaint-appeals, PUT /complaint-appeals/:id/review; Match | P; UI0 cần xác minh routing; bằng chứng SOURCE tại B03 mục 17 |
| K07 Quyết định kỷ luật; BTC → Player/complaint | S0 manager, complaint+lineup participant nếu có ban; action/date/matchban | TC decision+suspension; TT decision không ban | Invalid date/ban<1/no Player Complaint/not lineup | S1 disciplinary_decisions/suspensions | POST /disciplinary-decisions; Match/Discipline | S/S; UI0 complaint+lineup chính thức |
| P01 Tra cứu công khai; Guest/Viewer/tất cả → dữliệuchung | S0 public data; filters/tour/team/matchID | TC homepage/list/detail5tabs/groupedschedule; TT empty/unpublished/errorretry | Draftroute/private data/unknown ID | S1 read-only, không thêmfavorite | GET tournaments, public/teams, fixtures/public, schedules, matches/events/result/report; Tour/Org/Match | S/S; UI0 public published data; hiện chưa có match |
| P02 BXH/qualification/lots; BTC/public → đội | S0 published groups, official results; criteria/lotaudit | TC officialtable/qualifiers; TT unresolvedtie/bỏ chưa final | Missing H2H/fairplaypolicy/stale signature/live-only | S1 standings/slots/lots khi BTC chốt; publicread-only | GET /tournaments/:id/fixtures/group-standings/public, POST /fixtures/ranking-lots; Match | S/S có giới hạn; UI0 official results+tiecases |
| P03 Live/SSE reconnect; public/crew → Match | S0 visiblefixture hoặcauthorizedcrew; cursor | TC orderedupdate/replay; TT snapshot/sync-required | Revokeaccess/cursorahead/gap/>200events | S1 read-only snapshot/eventcursor; log ở ownertransaction | GET /matches/:id/live-state, /stream, /matches/live/stream; Match | S/S; UI0 actualevents/reconnect; chưa testmạng lần này |
| N01 Thông báo cá nhân; allusers → Notify | S0 session owner; filters/page/ID | TC list/read/readall/delete/unread/SSE; TT empty | Khácowner/invalid filter/noauth | S1 notifications.read_at/delete theoowner | GET /notifications, /unread-count, /events; POST /:id/read, /mark-all-read; DELETE /:id; Notify | S/S; UI0 account+notification |
| N02 Gửi notification thủ công; Admin/BTC → user | S0 role đủ; recipient/type/title/body | TC notification/deliverylog; TT internalidempotency | Invalidbody/rights/scope theo handler | S1 notification, không tựSMTP | POST /notifications/send hoặcinternal/notifications; Notify | A/S; UI0 chưa xác minhformcompose, không gửi lần này |
| E01 Tổng kết/vô địch; BTC/public → đội | S0 official complete; tournament ID | TC canonicalchampion/summary; TT blockerslist | Unresolvedtie/final/source/correction/outbox/complaint policy | S1 read-only summary | GET /tournaments/:id/operations/summary, /manage; Match↔Tour | S/S; UI0 resultsđầy đủ |
| E02 Kết thúc giải; BTC → mọi actor | S0 IN_PROGRESS/PAUSED, can Complete; request ID | TC preparefences→COMPLETED→settle; TT retry idempotent | Anyblocker/missing policy/champion/changed state | S1 Tour COMPLETED, Match+Disciplinefences COMPLETED | POST /tournaments/:id/operations/complete; Tour↔Match3DB | S/S; UI0 fullpipeline, runtime chưa chạy |

### 15.6. Nghiệp vụ chưa khép kín/không có bằng chứng triển khai

| Mã | Phạm vi | Phân loại và điều kiện cần xác minh |
| --- | --- | --- |
| GAP01 | Email mời và o CLB + token accept | **K**: có join-request và Captain-add-member, không có workflow invitation membership riêng được tìm thấy. Không tạo records giả tương tự invitation giải |
| GAP02 | Referee accept/decline assignment | **K, không thuộc nghiệp vụ hiện tại**: emails/source khẳng định không cần xác nhận nhận việc. Không seed ACCEPTED duty status |
| GAP03 | KO hai lượt/aggregate; hybrid redraw KO chính thức | **P**: model/config có lựa chọn nhưng generator/qualification có gate chặn; chưa có happy path đầy đủ được chứng minh |
| GAP04 | Rút/loại cả đội sau confirmed draw/đang thi đấu | **P**: giữ withdrawal request và trả yêu cầu impact workflow; administrative case từng trận không tự là m xong rút đội toàn giải |
| GAP05 | Tournament PAUSE/RESUME/CANCEL đầy đủ | **? / P**: enum/helper và thông báo yêu cầu workflow có lý do tồn tại; chưa chứng minh một command/UI đầy đủ nối tất cả dữ liệu. Không seed enum để giả quy trình |
| GAP06 | VERIFIED→LOCKED qua UI | **?**: enum/read guards có nhưng generic PUT chặn; ordinary official ở VERIFIED đã hợp lệ, không dùng LOCKED giả để tăng số hoàn tất |
| GAP07 | Neutrality/experience/max-duties toàn bộ ở official referee pipeline | **P**: planner/test resources có, official-validator đã đọc chỉ chứng minh subset. Cần test direct API/publish, không chỉ automatic preview |
| GAP08 | Favorite/follow/subscription/public player statistics không đủ source | **K/?**: không dùng thiết kế UI để tự tạo nghiệp vụ hay số liệu. Viewer giữ role-request/notification/profile |
| GAP09 | Legacy season/groups/draws/card end points và thao tác hủy/xóa | **A/S hoặc ?**: có endpoint/helper nhưng không phải chứng minh UI8bước sử dụng chúng. Kiểm riêng trước khi đưa và o checklist nghiệm thu chính thức |

Ma trận này là danh mục tình huống và bằng chứng implementation. Không có dòng nào được nâng thành “đã kiểm thử thành công” chỉ vì có button, router hoặc bảng. QA-CŨ và test scripts phục vụ truy vết; lần này không chạy lại các script có mutations/restore/migrations.

## 16. Mức sẵn sàng cho bộ dữ liệu khoảng 900 cầu thủ

### 16.1. Đơn vị đếm và các quyết định còn để mở

“Khoảng 900 cầu thủ” phải được hiểu rõ là số người/tài khoản Player khác nhau, không phải tổng số dòng roster, số lời mời hay số lần tham dự. Một người có thể xuất hiện ở nhiều giải không giao ngày nên tổng dòng roster có thể lớn hơn số người. Ngược lại, tài khoản có role PLAYER nhưng chưa có membership liên kết không phải cầu thủ đủ điều kiện để mời vào giải.

Báo cáo này **không chốt** số trường, BTC, đội, đội trưởng, giải, trọng tài, quy mô từng giải, số người mỗi đội, lịch phân bổ hay tên/email cụ thể. Các quyết định đó phải dựa trên ma trận kiểm thử, phạm vi cần đạt và những giới hạn ở mục 17; không suy ngược từ con số 900 để ép cấu hình giải.

Các bất biến đầu vào khi lập phương án sau này:

- Mỗi tài khoản có định danh/email duy nhất; profile, trường, role và `players.user_id` phải cùng người. Captain kiêm Player cần cả role, membership và liên kết thật; trường `isCaptain` không cấp quyền.
- Mỗi user chỉ có một membership đang hoạt động. Tổng roster phải đối soát theo **player ID và user ID**, tránh đếm trùng hoặc tạo nhiều player IDs để vượt giới hạn.
- Ngày giải và player claims kiểm tra giao nhau theo khoảng ngày, gồm cả hai đầu mút. Không chỉ tránh trùng giờ trận. Các cohort cần kiểm xung đột phải được tách khỏi cohort đi trọn luồng thành công.
- Roster nộp thật phải thỏa min/max giải, giới hạn Organization, số starter theo format, thủ môn, số áo, accepted invitation và profile. Không lấy con số 40 của draft/invitation làm giới hạn nộp chính thức; hiện submit còn cap 30 và `team.maxPlayers`.
- Quota tính trên APPROVED đã persisted; thứ tự PENDING dùng sequence, không chỉ `created_at`. Cần phân biệt người trong CLB, roster đăng ký giải, snapshot khóa roster và đội hình trận.
- Mọi giải/trận ở giai đoạn sau phải có lịch sử, version, signature, publication và các bản ghi phụ trợ tương ứng. Gán thẳng một enum cuối không tạo được fixture hợp lệ.
- Tất cả rule bắt buộc cho tình huống phải có căn cứ và version đã công bố. Null/thiếu rule phải dành cho ca bị chặn, không được ngầm hiểu là cho phép.

### 16.2. Sẵn sàng theo chặng nghiệp vụ

| Chặng | Bằng chứng hiện có | Thiếu/điều kiện trước khi chuẩn bị và kiểm thử |
| --- | --- | --- |
| Hạ tầng và schema | 5 service, 8 DB chính thức; đọc được catalog, migrations và counts | Chưa phải chứng minh throughput, độ bền outbox, restore hoặc toàn bộ chức năng. 385 DB QA khác phải phân biệt bằng provenance |
| Tài khoản hàng loạt | Source có registry seed theo namespace, verified profile và role; live có 1.280 role PLAYER | Seed sẵn có bị ràng buộc kích thước/nhánh fixture, không phải công cụ tổng quát cho 900. Chưa chốt giữ tài khoản thật, provenance và cách bootstrap Admin sau reset |
| Email không gửi trong lúc chuẩn bị | Đã phân tích direct-record seeding và các cổng gửi SMTP | Không có chế độ “disabled nhưng thành công” hợp lệ ở development. Cần phương án độc lập với public register, kiểm soát worker/outbox/tokens; hiện chưa thay cấu hình hay dọn backlog |
| Trường, BTC, CLB, thành viên | Live có 8 trường, 49 đội, 980 players; source có request/approval/membership | Số lượng hiện tại không chứng minh tất cả đúng điều kiện cho bộ mới. Cần kiểm scope/trạng thái, active membership, đại diện và Captain+Player; không suy từ số users |
| Lời mời và hồ sơ PENDING | 692 invitations, 664 accepted; 40 registrations gồm 29 PENDING; có acceptance/claim/reservation/history implementation | Cần đối soát từng hồ sơ theo checklist mục 6. Tồn tại accepted invitation do seed ghi thẳng, không chứng minh từng người đã thao tác UI/SMTP. Hai luồng nomination và đội hình trận không được trộn |
| Xét duyệt/chốt roster | Có 9 APPROVED và 2 WAITLIST; review/change/withdrawal/lock source đã phân tích | Live chưa có roster-lock snapshot. Ràng buộc thủ môn, quota null và queue phải được giải quyết/xác minh trước khi coi mọi cấu hình đều đi tiếp được |
| Bốc thăm, fixture, bracket | Có thuật toán và versioned workflow | Live không có draw/group/live draw/fixture/bracket. Chưa xác minh ca BYE, seed, manual, redraw hoặc qualification bằng dữ liệu thực tế lần này |
| Lập lịch | Live có 14 venues và resource preset; source có pipeline official, validation và planner | Không có official schedule/resource publication để kiểm. Cần quỹ sân/giờ, availability, rule thời lượng/nghỉ, dependency và lịch khả thi; không chốt số sân hoặc số giải ở báo cáo này |
| Trọng tài | Role/profile/provisioning và custom crew/capability tồn tại | Live chưa có tournament referee team/config/assignment publication. 3 legacy profiles không thay thế thành viên ban trọng tài từng giải. Cần xác minh activation/email, eligibility, conflict và final authority |
| Chuẩn bị/thi đấu/biên bản | Source có squad, clock, events, shootout, report, incident/correction | Live không có match/squad/clock/event/result/report chính thức. Mọi ca thao tác, retry, concurrence, reconnect và realtime đều **CHƯA XÁC MINH** trong lần rà soát này |
| BXH, đi tiếp, kỷ luật và vô địch | Source dùng kết quả chính thức, qualification và completion fences | Không có kết quả/BXH đủ dùng. Có 14 qualification rows và 1 event-history row dù matches=0: phải xác định nguồn và liên kết, không tự coi là DB sạch |
| Kết thúc giải | Có summary/blockers/complete và fences liên module | Chưa có một giải đi hết pipeline để nghiệm thu. Ghi COMPLETED trực tiếp không kiểm chứng quy trình hay đồng nhất các DB |
| Hiệu năng/900 người đồng thời | Chỉ có số lượng record và cấu hình runtime được đọc | **CHƯA XÁC MINH** tải đồng thời, contention claims/quota, latency, mail throughput, SSE reconnect, queue drain và recovery. 900 records không đồng nghĩa 900 concurrent sessions |

### 16.3. Điều kiện để một phương án dữ liệu có thể được duyệt sau báo cáo

Phương án sau này cần một manifest xác định namespace, provenance, dữ liệu được giữ và dependency cho từng cohort; bản đồ ID xuyên DB; ảnh chụp trạng thái trước/sau; cơ chế khôi phục đã được kiểm tra; tiêu chí đối soát cho claim/reservation/registration/roster/history/outbox và khóa chống chạy nhầm môi trường. Đây là **điều kiện chuẩn bị**, không phải xác nhận đã có công cụ hoặc cho phép chạy.

Cần tách mục tiêu **đúng trạng thái để mở màn hình** với **đã đi qua workflow thật**. Các fixture tổng hợp chỉ chứng minh khả năng đọc trạng thái nếu được seed; ca nghiệm thu đăng ký, xác nhận, phê duyệt, publication, thi đấu và gửi mail phải ghi nguồn thao tác/API và kết quả riêng. Không dùng lịch sử giả để báo thành công E2E.

Hiện chưa đủ bằng chứng để duyệt reset hoặc một bộ dữ liệu 900 người đi trọn hệ thống. Các chặng sau roster approval chưa có dữ liệu live; những giới hạn SOURCE sau đây phải đưa vào quyết định phạm vi kiểm thử, thay vì mở rộng backend trong lần này.

## 17. Đối chiếu tài liệu, giới hạn và kết luận baseline

### 17.1. SRS/Use Case và implementation không hoàn toàn trùng nhau

| Chủ đề | Tài liệu và source | Cách dùng baseline |
| --- | --- | --- |
| Service/ownership đăng ký | Các mô tả cũ tách nhiều service hoặc hướng đăng ký về Tournament; kiến trúc hiện hành/decision đặt registration, roster và review ở Organization | Dùng 5 runtime service và ownership ở mục 1; không đưa registrations vào nhầm DB |
| Format bóng đá | Một số Use Case cũ nói sân 7/11; model/validation và bổ sung mới có 5/7/11 | Kiểm từng format và luật đã công bố; format 5 không tự chứng minh bộ luật futsal |
| Quota PENDING | Đoạn tài liệu cũ mô tả PENDING giữ suất; reservation/review hiện đếm APPROVED persisted và xếp queue/WAITLIST | Tạo ca FIFO/quota theo implementation; giữ khác biệt là vấn đề cần thống nhất đặc tả |
| Xác minh từng roster player | Mô tả cũ có xác minh từng cầu thủ; luồng hiện yêu cầu player đã chấp nhận và duyệt cả hồ sơ | `verifiedRosterCount` ở draw đếm roster rows, không chứng minh từng người đã được BTC tick verified. Không tự seed cờ verified để vượt bước |
| Công nhận ordinary result | Use Case cũ có BTC duyệt mọi kết quả; phần bổ sung và source dùng final authority của tổ trọng tài | Không tạo hàng chờ BTC bắt buộc cho mọi trận; BTC xử lý exception đúng guard |
| Approved amendment/locked addition | Bổ sung cũ đánh dấu chưa triển khai; source hiện có change requests và bổ sung có điều kiện | Ghi là tìm thấy implementation, cần runtime test; không mở edit roster tự do |
| Lập lịch/phân công | Tài liệu/QA cũ có snapshot hoặc planner thử nghiệm; hiện có endpoint official, publication và crew snapshots | Không dùng một test planner để khẳng định mọi ràng buộc đã được official pipeline thực thi |
| Yêu cầu phi chức năng | SRS nêu bảo mật, hiệu năng và khả dụng | Read-only catalog, source và container healthy không chứng minh đã đạt SLA, bảo mật hay tải đồng thời |

Nguồn đặc tả: [Use Case/SRS, đặc biệt mục 3.4–3.7](./Usecase_da_chinh_sua_v2.md), [ownership decision](../DECISION_REGISTRATION_OWNERSHIP.md), [match operation baseline](../MATCH_OPERATION_BASELINE.md), [ma trận điều lệ](../MATCH_RULES_MATRIX.md), [quy trình hồ sơ](../TOURNAMENT_TEAM_REGISTRATION_WORKFLOW.md). Khi những phần của cùng tài liệu mâu thuẫn, báo cáo giữ cả khác biệt và chỉ rõ behavior ở source; không tự thay quy định nghiệp vụ.

### 17.2. Các phát hiện cần xử lý/xác minh bằng nhiệm vụ riêng

Các dòng dưới là bằng chứng SOURCE hoặc DB-READ cụ thể. **Không có bản vá và không gọi API mutation để tái hiện trong lần này.** Mức ảnh hưởng mô tả nhánh có nguy cơ bị chặn/khác đặc tả, không khẳng định mọi dữ liệu đều đã gặp lỗi đó.

| Mã | Bằng chứng | Hệ quả và ca cần kiểm riêng |
| --- | --- | --- |
| B01 — Roster thủ môn | Invitation/roster CHECK buộc goalkeeper là STARTER; submit cần đúng 1 starter goalkeeper, trong khi `minGoalkeepers` cho phép >1 | Cấu hình yêu cầu ≥2 GK không tạo được roster hợp lệ qua đường đã đọc. `minGoalkeepers=0` vẫn bị yêu cầu 1 GK xuất phát. Đối chiếu [teamService](../../services/organization-service/src/services/teamService.ts), [invitation repository](../../services/organization-service/src/repositories/tournamentInvitationRepository.ts) và CHECK trong Phụ lục A |
| B02 — Quota override null | Reservation/review phân biệt có override `max_teams=null` là không giới hạn; bước lock dùng `customLimit ?? defaultMaxTeamsPerInstitution` | Một trường có override null có thể đăng ký/được duyệt rồi bị fallback default khi lock. [Reservation](../../services/tournament-service/src/repositories/tournamentRepository.ts), [lock validation](../../services/tournament-service/src/services/tournamentService.ts) |
| B03 — Appeal dispatch | Gateway nhận nested `tournaments/:id/complaint-appeals` nhưng root `complaint-appeals/:id/review` không ở routing list và rơi về Auth; Match entrypoint cũng thiếu `complaint-appeals` trong regex dispatch Discipline | Có handler/list/review không chứng minh truy cập được qua Gateway. Tạo/get dưới `/complaints/:id/appeals` đi nhánh complaints khác. [Gateway resolveTarget](../../apps/api-gateway/src/index.ts), [Match dispatch](../../services/match-service/src/index.ts), [discipline routes](../../services/match-service/src/discipline/routes/disciplineRoutes.ts). Cần kiểm nested list và root review riêng |
| B04 — Incident FORFEIT policy | `actionPolicyReady` đọc `rules.rules.values.forfeitPolicy/WinnerScore/LoserScore`; các trường này thuộc `rules.base.rules`, không phải whitelist operation fields. Nhánh execute FORFEIT lại đọc base đúng | Gate sự cố có thể không cho action FORFEIT với điều lệ chuẩn. Không đồng nhất với endpoint forfeit trước trận. [actionPolicyReady và execute branch](../../services/match-service/src/repositories/matchAdministrationRepository.ts), [rule fields](../../packages/shared/src/matchOperationRules.ts) |
| B05 — Create rules DTO | INSERT base rules công bố v1/NOW nhưng object trả create ghi publishedVersion 0/publishedAt null | Cần GET lại để đối soát; không lấy response create làm ground truth cho seed/draw. [createTournament](../../services/tournament-service/src/repositories/tournamentRepository.ts) |
| B06 — Giới hạn kích thước | Tạo giải chưa cap maxTeams 32 nhưng draw/bracket generator có cap; invite/draft 40 nhưng submit cap min(team.maxPlayers,30) | Có thể tạo cấu hình không đi hết workflow. [Tournament service](../../services/tournament-service/src/services/tournamentService.ts), [draw service](../../services/tournament-service/src/services/drawWorkflowService.ts), [Organization submit](../../services/organization-service/src/services/teamService.ts) |
| B07 — Format có nhánh chưa hỗ trợ | KO config cho legs=2 nhưng generator không triển khai aggregate; hybrid REDRAW có gate yêu cầu workflow chưa có | Không đưa những cấu hình này vào happy path toàn trình. Kiểm rejection/message và giữ trạng thái P ở ma trận |
| B08 — CLB direct-create | UI có thành lập CLB qua xét duyệt nhưng `POST /teams` còn create trực tiếp cho Captain đúng scope | Không tuyên bố mọi team đều có approved club_request. Chưa thay RBAC. [teamController](../../services/organization-service/src/controllers/teamController.ts), [teamService](../../services/organization-service/src/services/teamService.ts) |
| B09 — Xóa đội và liên kết xuyên DB | Team service có đường delete/cascade cục bộ; không có FK xuyên DB và chưa chứng minh cleanup toàn hệ thống | Không dùng endpoint delete làm reset. Cần kiểm guard/đối soát Tournament/Match/Notification trước một yêu cầu xóa thật. Không thực hiện thử xóa |
| B10 — Phạm vi hồ sơ đội | DTO danh sách protected `/teams` có thông tin đại diện/liên hệ; DTO public riêng đã rút gọn; quyền đọc và filter khác nhau | Cần xác nhận chính sách chia sẻ cho mọi role và request trực tiếp. Không báo đã có rò rỉ runtime mới; không xuất dữ liệu cá nhân vào báo cáo |
| B11 — Referee constraints | Official assignment đã kiểm published schedule, active/verified role, format/position, membership, overlap và nghỉ/travel; chưa chứng minh mọi neutrality/level/daily-limit của planner được cùng enforce | Test API lưu và publish, không chỉ preview. Không tạo trạng thái “đã nhận phân công” vì không có workflow đó |
| B12 — Dữ liệu/môi trường tồn dư | 14 qualification rows và 1 event-history row trong khi matches=0; 385 DB QA ngoài 8 DB chính thức | Cần inventory/provenance trước reset; không xóa volume vì có thể mất cả dữ liệu thật và backup QA. Counts không đủ chứng minh orphan hoặc an toàn xóa |
| B13 — Email backlog | Runtime mặc định SMTP thật; 102 email logs FAILED; Org/assignment workers và token/delivery ledgers vẫn có dữ liệu | Không tự retry log hay bật/tắt SMTP. FAILED không có nghĩa tất cả tự gửi lại; xác định từng worker/delivery trước khi quay lại mail thật |
| B14 — Atomicity xuyên DB | Auth+User, Organization+Tournament, Scheduling+Match, completion và SMTP có nhiều transaction/compensation/outbox | Cần các ca timeout/partial failure/retry, đối soát receipt và idempotency. Không gọi các luồng này atomic xuyên DB chỉ vì happy path có transaction |
| B15 — Login abuse/security logging | Không tìm thấy rate limiter và security-event flow đầy đủ trong phần Gateway/Auth được đọc; tài liệu có yêu cầu tương ứng | Đây là thiếu bằng chứng ở source trong phạm vi đọc, chưa kiểm perimeter/infrastructure khác. Không kết luận toàn hệ thống an toàn hoặc thay auth trong audit này |

### 17.3. Các ca chưa được xác minh và ranh giới kết luận

**CHƯA XÁC MINH runtime**: mọi ca business UI/API trong mục 15; đăng nhập đa vai trò; truy cập bị từ chối bằng tài khoản thật; mail tới inbox; account activation và token expiry thực tế; quá trình một hồ sơ đi hết invitation→accepted→PENDING→APPROVED→lock; draw/schedule/referee publication; squad/clock/events/shootout/report; live reconnect; official standings/advancement; complaint/appeal/correction; forfeit và completion. Không có dữ liệu live ở phần lớn chặng cuối để chỉ đọc mà suy ra kết quả.

**Chưa kiểm tải/khôi phục**: 900 concurrent users; quota race, deadlock và retry; nhiều tab/thiết bị; SSE đứt mạng và replay; crash ở ranh giới transaction; restore backup; bootstrap sạch; SMTP provider limits; timezone/DST hoặc client clock lệch; tương thích trên đủ trình duyệt/mobile. Những script QA lịch sử có tên tương ứng không làm các ca này tự chuyển thành “đạt”.

**Đã kiểm ở mức đọc**: hợp đồng source trọng yếu; mô hình sáu role và guest; 8 DB/schema/version/catalog; counts hiện tại; sự hiện diện runtime containers và cờ email xác minh; inventory seed/reset; ownership và các gate từ đăng ký đến kết thúc. Không đăng nhập để thao tác, không gửi mail, không chụp giao diện mới trong audit dữ liệu này.

Không chạy `pnpm install`, build, migrations, seed, reset, restore hoặc test ghi dữ liệu. Không sửa lỗi SOURCE nêu trên, không thiết kế lại UI, không tiếp tục Prompt UI hoặc lập kế hoạch phân bổ đội/giải. **File duy nhất được tạo/chỉnh trong nhiệm vụ này là báo cáo hiện tại.** Các thay đổi UI đã tồn tại trước audit được giữ nguyên; thông tin kiểm tra tính toàn vẹn ghi ở cuối báo cáo.

### 17.4. Danh mục đối soát trước khi người dùng quyết định bước sau

1. Thống nhất SRS/source cho quota, thủ môn, chốt roster, result authority và các workflow chưa khép kín; xác nhận phạm vi nào cần nghiệm thu, phạm vi nào chỉ kiểm rejection.
2. Xác định tài khoản/dữ liệu thật và namespace được giữ. Kiểm provenance của cả DB ngoài stack chính, registry và các bản backup; không coi tiền tố demo/test là đủ để xóa.
3. Đưa ra phương án reset/seed **riêng để duyệt**, bao gồm cả Redis, tokens, claims, snapshots, audit/history, fences, outbox và delivery ledgers; không chỉ danh sách bảng DELETE.
4. Xây dựng manifest các nhóm dữ liệu hợp lệ và ca âm theo các gate đã mô tả; chốt số trường/đội/giải/trọng tài sau khi kiểm tính khả thi. Báo cáo hiện tại chưa thực hiện bước phân bổ này.
5. Xác định cơ chế không gửi mail trong lúc chuẩn bị và điều kiện trở về SMTP thật mà không phát tán backlog. Không dựa vào mode disabled ở development hoặc tạo delivery SENT giả.
6. Chạy từng nhóm kiểm thử với bằng chứng độc lập khi được yêu cầu: actor/API, thời gian, trạng thái trước/sau, source ID/version, expected/actual và DB đối soát; không nâng source coverage thành runtime pass.

Baseline đủ để nhìn ra dependency, giới hạn và thiết kế một phương án tiếp theo có thể xem xét. **Chưa có căn cứ kết luận hệ thống hoàn thành 100%, đủ dữ liệu cho toàn bộ nghiệp vụ hoặc sẵn sàng reset/seed 900 cầu thủ.**

## Phụ lục A. Catalog đầy đủ tám database chính thức (DB-READ)

Catalog dưới đây lấy từ PostgreSQL `public` schema đang chạy, không phải chỉ đọc baseline SQL. Bao gồm **137 bảng, 1.324 cột, 521 constraints, 400 indexes và 39 triggers** (index của PK/UNIQUE được tính và liệt kê theo catalog). Không có PostgreSQL enum type hoặc view trong `public` ở cả tám DB; trạng thái dùng kiểu chuỗi, CHECK và validation ứng dụng. Một số bảng có enum trong TypeScript nhưng không có CHECK tương đương ở DB: không suy ra DB chặn mọi giá trị chỉ từ model.

`NOT NULL` mô tả schema, không đảm bảo handler đã cung cấp giá trị đúng nghiệp vụ. `DEFAULT —` là không có default expression, khác với một giá trị mặc định có nghĩa nghiệp vụ. Count là SELECT tại thời điểm mục đầu báo cáo; không phải trạng thái cuối của worker hay snapshot nguyên tử xuyên DB. Các bảng token/hash/email chỉ được ghi **tên và kiểu cột**, không có nội dung records. Triggers được ghi định nghĩa và tên function; không chạy trigger/functions để thử. Không có FK xuyên database; quan hệ logic/HTTP đã mô tả tại mục 1–12.

| Database | Bảng | Cột | Constraints | Indexes | Triggers | Migration đã áp dụng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `sfl_auth` | 3 | 19 | 5 | 11 | 2 | 1 |
| `sfl_user` | 12 | 82 | 36 | 35 | 2 | 9 |
| `sfl_team` | 21 | 285 | 94 | 78 | 2 | 35 |
| `sfl_tournament` | 30 | 246 | 128 | 80 | 1 | 27 |
| `sfl_match` | 36 | 380 | 155 | 100 | 22 | 31 |
| `sfl_scheduling` | 20 | 165 | 67 | 52 | 5 | 14 |
| `sfl_discipline` | 9 | 100 | 26 | 29 | 4 | 7 |
| `sfl_notification` | 6 | 47 | 10 | 15 | 1 | 8 |

### A.1. sfl_auth

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |

#### sfl_auth.email_verifications

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `integer` | Có | `nextval('email_verifications_id_seq'::regclass)` |
| `user_id` | `uuid` | Có | — |
| `email` | `character varying(255)` | Có | — |
| `token` | `character varying(255)` | Có | — |
| `expires_at` | `timestamp with time zone` | Có | — |
| `verified_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `email_verifications_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `email_verifications_token_key` | UNIQUE | `UNIQUE (token)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX email_verifications_pkey ON public.email_verifications USING btree (id);
CREATE UNIQUE INDEX email_verifications_token_key ON public.email_verifications USING btree (token);
CREATE INDEX idx_email_verifications_user_id ON public.email_verifications USING btree (user_id);
CREATE INDEX idx_email_verifications_token ON public.email_verifications USING btree (token);
CREATE INDEX idx_email_verifications_email ON public.email_verifications USING btree (email);
```

Triggers:

```sql
CREATE TRIGGER update_email_verifications_updated_at BEFORE UPDATE ON public.email_verifications FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

Functions được tham chiếu: `update_updated_at_column`.

#### sfl_auth.refresh_tokens

Số dòng đọc được: **1745**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `integer` | Có | `nextval('refresh_tokens_id_seq'::regclass)` |
| `user_id` | `uuid` | Có | — |
| `token` | `character varying(255)` | Có | — |
| `expires_at` | `timestamp with time zone` | Có | — |
| `revoked_at` | `timestamp with time zone` | Không | — |
| `replaced_by_token` | `character varying(255)` | Không | — |
| `created_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `refresh_tokens_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `refresh_tokens_token_key` | UNIQUE | `UNIQUE (token)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX refresh_tokens_pkey ON public.refresh_tokens USING btree (id);
CREATE UNIQUE INDEX refresh_tokens_token_key ON public.refresh_tokens USING btree (token);
CREATE INDEX idx_refresh_tokens_user_id ON public.refresh_tokens USING btree (user_id);
CREATE INDEX idx_refresh_tokens_token ON public.refresh_tokens USING btree (token);
CREATE INDEX idx_refresh_tokens_replaced_by ON public.refresh_tokens USING btree (replaced_by_token);
```

Triggers:

```sql
CREATE TRIGGER update_refresh_tokens_updated_at BEFORE UPDATE ON public.refresh_tokens FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

Functions được tham chiếu: `update_updated_at_column`.

#### sfl_auth.sfl_schema_migrations

Số dòng đọc được: **1**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

### A.2. sfl_user

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | staff_account_invites |
| 3 | role_applications |
| 4 | school_scoped_role_applications |
| 5 | account-profile-details-and-demo-registry |
| 6 | verified-email-change-requests |
| 7 | role-application-edit-and-withdraw |
| 8 | account-status-and-admin-audit |
| 9 | referee-account-provisioning-and-delivery-idempotency |

#### sfl_user.account_profile_history

Số dòng đọc được: **3**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('account_profile_history_id_seq'::regclass)` |
| `user_id` | `uuid` | Có | — |
| `changes` | `jsonb` | Có | — |
| `changed_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `account_profile_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `account_profile_history_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX account_profile_history_pkey ON public.account_profile_history USING btree (id);
CREATE INDEX idx_account_profile_history_user_changed ON public.account_profile_history USING btree (user_id, changed_at DESC);
```

#### sfl_user.account_profiles

Số dòng đọc được: **1367**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `user_id` | `uuid` | Có | — |
| `profile_data` | `jsonb` | Có | `'{}'::jsonb` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `account_profiles_pkey` | PRIMARY KEY | `PRIMARY KEY (user_id)` |
| `account_profiles_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX account_profiles_pkey ON public.account_profiles USING btree (user_id);
```

#### sfl_user.demo_account_registry

Số dòng đọc được: **1367**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `user_id` | `uuid` | Có | — |
| `seed_key` | `character varying(100)` | Có | — |
| `email` | `character varying(255)` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `demo_account_registry_pkey` | PRIMARY KEY | `PRIMARY KEY (user_id)` |
| `demo_account_registry_seed_key_key` | UNIQUE | `UNIQUE (seed_key)` |
| `demo_account_registry_email_key` | UNIQUE | `UNIQUE (email)` |
| `demo_account_registry_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX demo_account_registry_pkey ON public.demo_account_registry USING btree (user_id);
CREATE UNIQUE INDEX demo_account_registry_seed_key_key ON public.demo_account_registry USING btree (seed_key);
CREATE UNIQUE INDEX demo_account_registry_email_key ON public.demo_account_registry USING btree (email);
```

#### sfl_user.email_change_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `user_id` | `uuid` | Có | — |
| `new_email` | `character varying(255)` | Có | — |
| `token_hash` | `character(64)` | Có | — |
| `expires_at` | `timestamp with time zone` | Có | — |
| `used_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `email_change_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `email_change_requests_token_hash_key` | UNIQUE | `UNIQUE (token_hash)` |
| `email_change_requests_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX email_change_requests_pkey ON public.email_change_requests USING btree (id);
CREATE UNIQUE INDEX email_change_requests_token_hash_key ON public.email_change_requests USING btree (token_hash);
CREATE UNIQUE INDEX idx_email_change_pending_address ON public.email_change_requests USING btree (lower((new_email)::text)) WHERE (used_at IS NULL);
CREATE INDEX idx_email_change_user_created ON public.email_change_requests USING btree (user_id, created_at DESC);
```

#### sfl_user.password_resets

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('password_resets_id_seq'::regclass)` |
| `user_id` | `uuid` | Có | — |
| `token` | `character varying(255)` | Có | — |
| `expires_at` | `timestamp with time zone` | Có | — |
| `used_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `password_resets_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `password_resets_token_key` | UNIQUE | `UNIQUE (token)` |
| `password_resets_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX password_resets_pkey ON public.password_resets USING btree (id);
CREATE UNIQUE INDEX password_resets_token_key ON public.password_resets USING btree (token);
CREATE INDEX idx_password_resets_user_id ON public.password_resets USING btree (user_id);
CREATE INDEX idx_password_resets_token ON public.password_resets USING btree (token);
```

Triggers:

```sql
CREATE TRIGGER update_password_resets_updated_at BEFORE UPDATE ON public.password_resets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

Functions được tham chiếu: `update_updated_at_column`.

#### sfl_user.referee_account_access_deliveries

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `event_key` | `character varying(255)` | Có | — |
| `actor_user_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Có | — |
| `request_hash` | `character varying(64)` | Có | — |
| `status` | `character varying(20)` | Có | — |
| `error_code` | `character varying(80)` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_account_access_deliveries_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_account_access_deliveries_pkey` | PRIMARY KEY | `PRIMARY KEY (event_key)` |
| `referee_account_access_deliveries_actor_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (actor_user_id) REFERENCES users(id)` |
| `referee_account_access_deliveries_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_account_access_deliveries_pkey ON public.referee_account_access_deliveries USING btree (event_key);
CREATE INDEX idx_referee_access_deliveries_user_created ON public.referee_account_access_deliveries USING btree (user_id, created_at DESC);
```

#### sfl_user.referee_account_requests

Số dòng đọc được: **3**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `actor_user_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `idempotency_key` | `character varying(128)` | Có | — |
| `request_hash` | `character varying(64)` | Có | — |
| `user_id` | `uuid` | Có | — |
| `account_created` | `boolean` | Có | — |
| `role_added` | `boolean` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_account_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (actor_user_id, tournament_id, idempotency_key)` |
| `referee_account_requests_actor_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (actor_user_id) REFERENCES users(id)` |
| `referee_account_requests_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_account_requests_pkey ON public.referee_account_requests USING btree (actor_user_id, tournament_id, idempotency_key);
```

#### sfl_user.role_applications

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `user_id` | `uuid` | Có | — |
| `requested_role` | `character varying(50)` | Có | — |
| `message` | `text` | Có | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `decision_note` | `text` | Không | — |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `institution_id` | `uuid` | Không | — |
| `application_data` | `jsonb` | Có | `'{}'::jsonb` |
| `withdrawn_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `role_applications_role_check` | CHECK | `CHECK (((requested_role)::text = ANY ((ARRAY['TEAM_CAPTAIN'::character varying, 'PLAYER'::character varying])::text[])))` |
| `role_applications_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `role_applications_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |
| `role_applications_reviewed_by_fkey` | FOREIGN KEY | `FOREIGN KEY (reviewed_by) REFERENCES users(id)` |
| `role_applications_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX role_applications_pkey ON public.role_applications USING btree (id);
CREATE UNIQUE INDEX idx_role_applications_pending_unique ON public.role_applications USING btree (user_id, requested_role) WHERE ((status)::text = 'PENDING'::text);
CREATE INDEX idx_role_applications_status_created ON public.role_applications USING btree (status, created_at DESC);
CREATE INDEX idx_role_applications_user_created ON public.role_applications USING btree (user_id, created_at DESC);
CREATE INDEX idx_role_applications_school_status_created ON public.role_applications USING btree (institution_id, status, created_at DESC);
CREATE INDEX idx_role_applications_owner_status_created ON public.role_applications USING btree (user_id, status, created_at DESC);
```

Triggers:

```sql
CREATE TRIGGER update_role_applications_updated_at BEFORE UPDATE ON public.role_applications FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

Functions được tham chiếu: `update_updated_at_column`.

#### sfl_user.sfl_schema_migrations

Số dòng đọc được: **9**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_user.staff_account_invites

Số dòng đọc được: **4**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('staff_account_invites_id_seq'::regclass)` |
| `user_id` | `uuid` | Có | — |
| `token_hash` | `character varying(64)` | Có | — |
| `expires_at` | `timestamp with time zone` | Có | — |
| `used_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `staff_account_invites_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `staff_account_invites_token_hash_key` | UNIQUE | `UNIQUE (token_hash)` |
| `staff_account_invites_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX staff_account_invites_pkey ON public.staff_account_invites USING btree (id);
CREATE UNIQUE INDEX staff_account_invites_token_hash_key ON public.staff_account_invites USING btree (token_hash);
CREATE INDEX idx_staff_account_invites_user_id ON public.staff_account_invites USING btree (user_id);
CREATE INDEX idx_staff_account_invites_pending ON public.staff_account_invites USING btree (expires_at) WHERE (used_at IS NULL);
```

#### sfl_user.user_roles

Số dòng đọc được: **2736**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `user_id` | `uuid` | Có | — |
| `role` | `character varying(50)` | Có | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `user_roles_pkey` | PRIMARY KEY | `PRIMARY KEY (user_id, role)` |
| `user_roles_user_id_fkey` | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` |
| `user_roles_role_check` | CHECK | `CHECK (((role)::text = ANY ((ARRAY['ADMIN'::character varying, 'BTC'::character varying, 'TEAM_CAPTAIN'::character varying, 'PLAYER'::character varying, 'REFEREE'::character varying, 'VIEWER'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX user_roles_pkey ON public.user_roles USING btree (user_id, role);
```

#### sfl_user.users

Số dòng đọc được: **1368**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `email` | `character varying(255)` | Có | — |
| `password_hash` | `character varying(255)` | Có | — |
| `full_name` | `character varying(255)` | Có | — |
| `student_id` | `character varying(50)` | Không | — |
| `is_active` | `boolean` | Có | `true` |
| `email_verified` | `boolean` | Có | `true` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `institution_id` | `uuid` | Không | — |
| `account_status` | `character varying(20)` | Có | `'ACTIVE'::character varying` |
| `status_reason` | `character varying(500)` | Không | — |
| `status_changed_by` | `uuid` | Không | — |
| `status_changed_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `users_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `users_email_key` | UNIQUE | `UNIQUE (email)` |
| `users_account_status_check` | CHECK | `CHECK (((account_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying, 'DISABLED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id);
CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);
CREATE UNIQUE INDEX idx_users_email_lower_unique ON public.users USING btree (lower((email)::text));
CREATE INDEX idx_users_email ON public.users USING btree (email);
CREATE INDEX idx_users_institution ON public.users USING btree (institution_id);
CREATE INDEX idx_users_account_status_created ON public.users USING btree (account_status, created_at DESC);
```

### A.3. sfl_team

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | organization-usecase-profiles |
| 3 | enforce-one-active-team-per-player-account |
| 4 | player-team-requests-profile |
| 5 | institution-catalog-metadata |
| 6 | school_scoped_club_requests |
| 7 | verified-hcm-institution-catalog |
| 8 | complete-hutech-hcm-address-catalog |
| 9 | player-membership-request-workflow |
| 10 | institution-lifecycle-and-audit |
| 11 | team-registration-school-snapshot |
| 12 | player-request-profile-snapshot |
| 13 | tournament-roster-review-workflow |
| 14 | tournament-roster-lineup-roles |
| 15 | durable-tournament-registration-decision-outbox |
| 16 | tournament-player-invitations-and-team-application-history |
| 17 | durable-organization-notification-outbox |
| 18 | approved-team-registration-withdrawal-workflow |
| 19 | retryable-approved-team-withdrawal-decision |
| 20 | fifo-tournament-registration-review-queue |
| 21 | approved-registration-review-and-revocation-audit |
| 22 | approved-registration-review-supplement-decisions |
| 23 | review-supplement-keeps-seat-and-revocation-status |
| 24 | registration-review-status-transition-audit |
| 25 | registration-player-overlap-adjustment-and-waitlist |
| 26 | tournament-invitation-overlap-conflicts |
| 27 | invalidated-tournament-invitations-and-idempotent-notifications |
| 28 | player-tournament-withdrawal-requests |
| 29 | tournament-registration-roster-drafts |
| 30 | registration-editing-and-resubmission-metadata |
| 31 | approved-registration-amendments-and-locked-player-additions |
| 32 | cancellable-team-withdrawal-requests |
| 33 | explicit-registration-draft-changes-state |
| 34 | registration-waitlist-readiness-metadata |
| 35 | unified-pending-registration-review-queue |

#### sfl_team.club_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `applicant_id` | `uuid` | Có | — |
| `institution_id` | `uuid` | Có | — |
| `name` | `character varying(255)` | Có | — |
| `captain_name` | `character varying(255)` | Có | — |
| `short_name` | `character varying(100)` | Không | — |
| `description` | `text` | Không | — |
| `logo_url` | `character varying(500)` | Không | — |
| `unit_name` | `character varying(255)` | Không | — |
| `contact_email` | `character varying(255)` | Có | — |
| `contact_phone` | `character varying(50)` | Có | — |
| `initial_members` | `jsonb` | Có | `'[]'::jsonb` |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `decision_note` | `text` | Không | — |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `approved_team_id` | `uuid` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `club_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `club_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `club_requests_institution_id_fkey` | FOREIGN KEY | `FOREIGN KEY (institution_id) REFERENCES institutions(id)` |
| `club_requests_approved_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (approved_team_id) REFERENCES teams(id) ON DELETE SET NULL` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX club_requests_pkey ON public.club_requests USING btree (id);
CREATE UNIQUE INDEX idx_club_requests_pending_school_name ON public.club_requests USING btree (institution_id, lower((name)::text)) WHERE ((status)::text = 'PENDING'::text);
CREATE INDEX idx_club_requests_school_status_created ON public.club_requests USING btree (institution_id, status, created_at DESC);
CREATE INDEX idx_club_requests_applicant_created ON public.club_requests USING btree (applicant_id, created_at DESC);
```

Triggers:

```sql
CREATE TRIGGER update_club_requests_updated_at BEFORE UPDATE ON public.club_requests FOR EACH ROW EXECUTE FUNCTION update_club_request_updated_at_column();
```

Functions được tham chiếu: `update_club_request_updated_at_column`.

#### sfl_team.institution_change_history

Số dòng đọc được: **8**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('institution_change_history_id_seq'::regclass)` |
| `institution_id` | `uuid` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `action` | `character varying(30)` | Có | — |
| `before_data` | `jsonb` | Không | — |
| `after_data` | `jsonb` | Có | — |
| `changed_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `institution_change_history_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['CREATED'::character varying, 'UPDATED'::character varying, 'STATUS_CHANGED'::character varying])::text[])))` |
| `institution_change_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `institution_change_history_institution_id_fkey` | FOREIGN KEY | `FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX institution_change_history_pkey ON public.institution_change_history USING btree (id);
CREATE INDEX idx_institution_change_history_institution ON public.institution_change_history USING btree (institution_id, changed_at DESC);
```

#### sfl_team.institutions

Số dòng đọc được: **8**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `name` | `character varying(255)` | Có | — |
| `code` | `character varying(50)` | Không | — |
| `institution_type` | `character varying(30)` | Có | `'UNIVERSITY'::character varying` |
| `address` | `text` | Không | — |
| `contact_email` | `character varying(255)` | Không | — |
| `contact_phone` | `character varying(50)` | Không | — |
| `status` | `character varying(20)` | Có | `'DRAFT'::character varying` |
| `is_active` | `boolean` | Có | `false` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `short_name` | `character varying(100)` | Không | — |
| `admission_code` | `character varying(50)` | Không | — |
| `official_website` | `character varying(500)` | Không | — |
| `city` | `character varying(100)` | Không | — |
| `data_source_url` | `character varying(1000)` | Không | — |
| `data_collected_at` | `date` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `institutions_type_check` | CHECK | `CHECK (((institution_type)::text = ANY ((ARRAY['UNIVERSITY'::character varying, 'COLLEGE'::character varying, 'OTHER'::character varying])::text[])))` |
| `institutions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `institutions_code_key` | UNIQUE | `UNIQUE (code)` |
| `institutions_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'ACTIVE'::character varying, 'SUSPENDED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX institutions_pkey ON public.institutions USING btree (id);
CREATE UNIQUE INDEX institutions_code_key ON public.institutions USING btree (code);
CREATE INDEX idx_institutions_active ON public.institutions USING btree (is_active);
CREATE UNIQUE INDEX idx_institutions_admission_code_unique ON public.institutions USING btree (upper((admission_code)::text)) WHERE ((admission_code IS NOT NULL) AND (btrim((admission_code)::text) <> ''::text));
CREATE INDEX idx_institutions_type_active_name ON public.institutions USING btree (institution_type, is_active, name);
```

#### sfl_team.organization_notification_outbox

Số dòng đọc được: **735**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `user_id` | `uuid` | Có | — |
| `type` | `character varying(50)` | Có | — |
| `title` | `character varying(255)` | Có | — |
| `body` | `text` | Có | — |
| `data` | `jsonb` | Có | `'{}'::jsonb` |
| `state` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `attempts` | `integer` | Có | `0` |
| `next_attempt_at` | `timestamp with time zone` | Có | `now()` |
| `locked_at` | `timestamp with time zone` | Không | — |
| `last_error` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `delivered_at` | `timestamp with time zone` | Không | — |
| `idempotency_key` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `organization_notification_outbox_type_check` | CHECK | `CHECK (((type)::text = ANY ((ARRAY['TEAM_MEMBERSHIP'::character varying, 'TOURNAMENT_INVITATION'::character varying, 'TOURNAMENT_REGISTRATION'::character varying, 'SYSTEM'::character varying])::text[])))` |
| `organization_notification_outbox_state_check` | CHECK | `CHECK (((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'SENT'::character varying])::text[])))` |
| `organization_notification_outbox_attempts_check` | CHECK | `CHECK ((attempts >= 0))` |
| `organization_notification_outbox_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX organization_notification_outbox_pkey ON public.organization_notification_outbox USING btree (id);
CREATE INDEX idx_organization_notification_outbox_due ON public.organization_notification_outbox USING btree (next_attempt_at, created_at) WHERE ((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
CREATE UNIQUE INDEX idx_org_notification_outbox_idempotency ON public.organization_notification_outbox USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL);
```

#### sfl_team.player_leave_requests

Số dòng đọc được: **1**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `team_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `requested_at` | `timestamp with time zone` | Có | `now()` |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `decision_reason` | `text` | Không | — |
| `last_reminded_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `player_leave_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying])::text[])))` |
| `player_leave_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `player_leave_requests_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id)` |
| `player_leave_requests_player_id_fkey` | FOREIGN KEY | `FOREIGN KEY (player_id) REFERENCES players(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX player_leave_requests_pkey ON public.player_leave_requests USING btree (id);
CREATE UNIQUE INDEX idx_player_leave_pending_unique ON public.player_leave_requests USING btree (player_id) WHERE ((status)::text = 'PENDING'::text);
CREATE INDEX idx_player_leave_team_status ON public.player_leave_requests USING btree (team_id, status, requested_at);
CREATE INDEX idx_player_leave_user_requested ON public.player_leave_requests USING btree (user_id, requested_at DESC);
```

#### sfl_team.player_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `team_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Có | — |
| `message` | `text` | Không | — |
| `status` | `character varying(50)` | Có | `'PENDING'::character varying` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `responded_at` | `timestamp with time zone` | Không | — |
| `full_name` | `character varying(255)` | Không | — |
| `birth_date` | `date` | Không | — |
| `student_id` | `character varying(100)` | Không | — |
| `contact_email` | `character varying(255)` | Không | — |
| `reviewed_by` | `uuid` | Không | — |
| `decision_reason` | `text` | Không | — |
| `withdrawn_at` | `timestamp with time zone` | Không | — |
| `profile_data` | `jsonb` | Có | `'{}'::jsonb` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `player_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `player_requests_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `player_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX player_requests_pkey ON public.player_requests USING btree (id);
CREATE INDEX idx_player_requests_team ON public.player_requests USING btree (team_id);
CREATE INDEX idx_player_requests_status ON public.player_requests USING btree (status);
CREATE UNIQUE INDEX idx_player_requests_pending_unique ON public.player_requests USING btree (team_id, user_id) WHERE ((status)::text = 'PENDING'::text);
```

#### sfl_team.players

Số dòng đọc được: **980**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `team_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Không | — |
| `full_name` | `character varying(255)` | Không | — |
| `birth_date` | `date` | Không | — |
| `student_id` | `character varying(100)` | Không | — |
| `contact_email` | `character varying(255)` | Không | — |
| `evidence_url` | `character varying(1000)` | Không | — |
| `jersey_number` | `integer` | Không | — |
| `position` | `character varying(50)` | Không | — |
| `is_captain` | `boolean` | Có | `false` |
| `joined_at` | `timestamp with time zone` | Có | `now()` |
| `left_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `players_jersey_number_check` | CHECK | `CHECK (((jersey_number IS NULL) OR (jersey_number > 0)))` |
| `players_position_check` | CHECK | `CHECK ((("position" IS NULL) OR (("position")::text = ANY ((ARRAY['GK'::character varying, 'DEF'::character varying, 'MID'::character varying, 'FWD'::character varying])::text[]))))` |
| `players_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `players_unique_team_user` | UNIQUE | `UNIQUE (team_id, user_id)` |
| `players_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX players_pkey ON public.players USING btree (id);
CREATE UNIQUE INDEX players_unique_team_user ON public.players USING btree (team_id, user_id);
CREATE INDEX idx_players_team ON public.players USING btree (team_id);
CREATE INDEX idx_players_user ON public.players USING btree (user_id);
CREATE UNIQUE INDEX idx_players_one_active_team_per_user ON public.players USING btree (user_id) WHERE ((user_id IS NOT NULL) AND (left_at IS NULL));
CREATE INDEX idx_players_student_id ON public.players USING btree (student_id);
```

#### sfl_team.rosters

Số dòng đọc được: **664**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `team_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `evidence_url` | `character varying(500)` | Không | — |
| `is_verified` | `boolean` | Có | `false` |
| `verified_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `review_status` | `character varying(24)` | Có | `'PENDING'::character varying` |
| `review_note` | `text` | Không | — |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `lineup_role` | `character varying(20)` | Có | `'SUBSTITUTE'::character varying` |
| `is_goalkeeper` | `boolean` | Có | `false` |
| `competition_role` | `character varying(24)` | Có | `'PLAYER'::character varying` |
| `player_name_snapshot` | `character varying(255)` | Không | — |
| `student_id_snapshot` | `character varying(100)` | Không | — |
| `jersey_number_snapshot` | `integer` | Không | — |
| `position_snapshot` | `character varying(50)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `rosters_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `rosters_unique` | UNIQUE | `UNIQUE (team_id, tournament_id, player_id)` |
| `rosters_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `rosters_lineup_role_check` | CHECK | `CHECK (((lineup_role)::text = ANY ((ARRAY['STARTER'::character varying, 'SUBSTITUTE'::character varying])::text[])))` |
| `rosters_goalkeeper_role_check` | CHECK | `CHECK (((is_goalkeeper = false) OR ((lineup_role)::text = 'STARTER'::text)))` |
| `rosters_competition_role_check` | CHECK | `CHECK (((competition_role)::text = ANY ((ARRAY['PLAYER'::character varying, 'PLAYING_CAPTAIN'::character varying, 'VICE_CAPTAIN'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX rosters_pkey ON public.rosters USING btree (id);
CREATE UNIQUE INDEX rosters_unique ON public.rosters USING btree (team_id, tournament_id, player_id);
CREATE INDEX idx_rosters_tournament ON public.rosters USING btree (tournament_id);
CREATE INDEX idx_rosters_team ON public.rosters USING btree (team_id);
CREATE INDEX idx_rosters_tournament_review_status ON public.rosters USING btree (tournament_id, review_status, team_id);
CREATE UNIQUE INDEX idx_rosters_one_starting_goalkeeper ON public.rosters USING btree (team_id, tournament_id) WHERE (((lineup_role)::text = 'STARTER'::text) AND (is_goalkeeper = true));
```

#### sfl_team.sfl_schema_migrations

Số dòng đọc được: **35**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_team.team_registration_approval_review_events

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `review_id` | `uuid` | Có | — |
| `registration_id` | `uuid` | Có | — |
| `event_type` | `character varying(32)` | Có | — |
| `status_before` | `character varying(32)` | Có | — |
| `status_after` | `character varying(32)` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `note` | `text` | Không | — |
| `roster_snapshot` | `jsonb` | Có | `'[]'::jsonb` |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_approval_review_events_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_approval_review_events_review_id_fkey` | FOREIGN KEY | `FOREIGN KEY (review_id) REFERENCES team_registration_approval_reviews(id) ON DELETE RESTRICT` |
| `team_registration_approval_review_events_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id) ON DELETE RESTRICT` |
| `team_registration_approval_review_events_event_type_check` | CHECK | `CHECK (((event_type)::text = ANY ((ARRAY['OPENED'::character varying, 'TEAM_RESPONDED'::character varying, 'SUPPLEMENT_REQUESTED'::character varying, 'RETAINED'::character varying, 'REVOKED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_approval_review_events_pkey ON public.team_registration_approval_review_events USING btree (id);
CREATE INDEX idx_registration_approval_review_events_timeline ON public.team_registration_approval_review_events USING btree (registration_id, created_at, id);
```

#### sfl_team.team_registration_approval_reviews

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `registration_id` | `uuid` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `response_deadline` | `timestamp with time zone` | Có | — |
| `status` | `character varying(24)` | Có | `'OPEN'::character varying` |
| `team_response` | `text` | Không | — |
| `responded_at` | `timestamp with time zone` | Không | — |
| `decision_note` | `text` | Không | — |
| `decided_by` | `uuid` | Không | — |
| `decided_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `supplement_deadline` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_approval_reviews_reason_check` | CHECK | `CHECK (((char_length(btrim(reason)) >= 10) AND (char_length(btrim(reason)) <= 2000)))` |
| `team_registration_approval_reviews_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_approval_reviews_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id)` |
| `team_registration_approval_reviews_status_check` | CHECK | `CHECK (((status)::text = ANY (ARRAY[('OPEN'::character varying)::text, ('RESPONDED'::character varying)::text, ('RETAINED'::character varying)::text, ('REVOKED'::character varying)::text, ('SUPPLEMENT_REQUIRED'::character varying)::text])))` |
| `team_registration_approval_reviews_resolution_check` | CHECK | `CHECK (((((status)::text = ANY ((ARRAY['OPEN'::character varying, 'RESPONDED'::character varying])::text[])) AND (decided_at IS NULL) AND (decided_by IS NULL)) OR (((status)::text = 'SUPPLEMENT_REQUIRED'::text) AND (((decided_at IS NULL) AND (decided_by IS NULL)) OR ((decided_at IS NOT NULL) AND (decided_by IS NOT NULL)))) OR (((status)::text = ANY ((ARRAY['RETAINED'::character varying, 'REVOKED'::character varying])::text[])) AND (decided_at IS NOT NULL) AND (decided_by IS NOT NULL))))` |
| `team_registration_approval_reviews_response_check` | CHECK | `CHECK (((((status)::text = 'OPEN'::text) AND (responded_at IS NULL) AND (team_response IS NULL)) OR (((status)::text = 'SUPPLEMENT_REQUIRED'::text) AND (((responded_at IS NULL) AND (team_response IS NULL)) OR ((responded_at IS NOT NULL) AND (team_response IS NOT NULL)))) OR (((status)::text = 'RESPONDED'::text) AND (responded_at IS NOT NULL) AND (team_response IS NOT NULL)) OR (((status)::text = ANY ((ARRAY['RETAINED'::character varying, 'REVOKED'::character varying])::text[])) AND ((responded_at IS NULL) OR ((responded_at IS NOT NULL) AND (team_response IS NOT NULL))))))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_approval_reviews_pkey ON public.team_registration_approval_reviews USING btree (id);
CREATE INDEX idx_team_registration_reviews_queue ON public.team_registration_approval_reviews USING btree (registration_id, status, created_at DESC);
CREATE UNIQUE INDEX idx_team_registration_one_open_review ON public.team_registration_approval_reviews USING btree (registration_id) WHERE ((status)::text = ANY ((ARRAY['OPEN'::character varying, 'RESPONDED'::character varying, 'SUPPLEMENT_REQUIRED'::character varying])::text[]));
```

#### sfl_team.team_registration_change_request_events

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `request_id` | `uuid` | Có | — |
| `event_type` | `character varying(32)` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `note` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_change_request_events_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_change_request_events_request_id_fkey` | FOREIGN KEY | `FOREIGN KEY (request_id) REFERENCES team_registration_change_requests(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_change_request_events_pkey ON public.team_registration_change_request_events USING btree (id);
```

#### sfl_team.team_registration_change_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `registration_id` | `uuid` | Có | — |
| `request_kind` | `character varying(32)` | Có | — |
| `status` | `character varying(16)` | Có | `'PENDING'::character varying` |
| `base_version` | `integer` | Có | — |
| `previous_roster` | `jsonb` | Có | — |
| `proposed_roster` | `jsonb` | Có | — |
| `reason` | `text` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `desired_decision` | `character varying(16)` | Không | — |
| `decided_by` | `uuid` | Không | — |
| `decision_note` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `decided_at` | `timestamp with time zone` | Không | — |
| `effective_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_change_requests_request_kind_check` | CHECK | `CHECK (((request_kind)::text = ANY ((ARRAY['APPROVED_AMENDMENT'::character varying, 'LOCKED_PLAYER_ADDITION'::character varying])::text[])))` |
| `team_registration_change_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `team_registration_change_requests_previous_roster_check` | CHECK | `CHECK ((jsonb_typeof(previous_roster) = 'array'::text))` |
| `team_registration_change_requests_proposed_roster_check` | CHECK | `CHECK ((jsonb_typeof(proposed_roster) = 'array'::text))` |
| `team_registration_change_requests_desired_decision_check` | CHECK | `CHECK (((desired_decision)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `team_registration_change_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_change_requests_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_change_requests_pkey ON public.team_registration_change_requests USING btree (id);
CREATE UNIQUE INDEX idx_registration_one_open_change_request ON public.team_registration_change_requests USING btree (registration_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
CREATE INDEX idx_registration_change_request_history ON public.team_registration_change_requests USING btree (registration_id, created_at DESC);
```

#### sfl_team.team_registration_decision_outbox

Số dòng đọc được: **9**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `registration_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `institution_id` | `uuid` | Không | — |
| `desired_status` | `character varying(20)` | Có | — |
| `approved_by` | `uuid` | Không | — |
| `notes` | `text` | Không | — |
| `state` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `attempts` | `integer` | Có | `0` |
| `next_attempt_at` | `timestamp with time zone` | Có | `now()` |
| `locked_at` | `timestamp with time zone` | Không | — |
| `last_error` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `source_status` | `character varying(40)` | Có | `'PENDING'::character varying` |
| `action_kind` | `character varying(32)` | Có | `'DECISION'::character varying` |
| `approval_review_id` | `uuid` | Không | — |
| `supplement_deadline` | `timestamp with time zone` | Không | — |
| `resubmission_allowed` | `boolean` | Có | `false` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_decision_outbox_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `team_registration_decision_outbox_state_check` | CHECK | `CHECK (((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'SUCCEEDED'::character varying, 'FAILED'::character varying])::text[])))` |
| `team_registration_decision_outbox_attempts_check` | CHECK | `CHECK ((attempts >= 0))` |
| `team_registration_decision_outbox_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_decision_outbox_approval_review_id_fkey` | FOREIGN KEY | `FOREIGN KEY (approval_review_id) REFERENCES team_registration_approval_reviews(id)` |
| `team_registration_decision_outbox_desired_status_check` | CHECK | `CHECK (((desired_status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying, 'NEEDS_SUPPLEMENT'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_decision_outbox_pkey ON public.team_registration_decision_outbox USING btree (id);
CREATE UNIQUE INDEX idx_registration_outbox_active_registration ON public.team_registration_decision_outbox USING btree (registration_id) WHERE ((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
CREATE INDEX idx_registration_outbox_due ON public.team_registration_decision_outbox USING btree (next_attempt_at, created_at) WHERE ((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
CREATE INDEX idx_registration_outbox_team_active ON public.team_registration_decision_outbox USING btree (team_id) WHERE ((state)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
```

#### sfl_team.team_registration_versions

Số dòng đọc được: **51**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `registration_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `action` | `character varying(40)` | Có | — |
| `roster_snapshot` | `jsonb` | Có | `'[]'::jsonb` |
| `note` | `text` | Không | — |
| `actor_id` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_versions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_versions_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id) ON DELETE CASCADE` |
| `team_registration_versions_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['SUBMITTED'::character varying, 'RESUBMITTED'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'REVISION_REQUIRED'::character varying, 'NEEDS_SUPPLEMENT'::character varying, 'WITHDRAWN'::character varying, 'LOCKED'::character varying, 'APPROVAL_REVIEW_OPENED'::character varying, 'APPROVAL_REVIEW_RESPONSE'::character varying, 'APPROVAL_REVIEW_RETAINED'::character varying, 'APPROVAL_REVOKED'::character varying, 'WAITLISTED'::character varying, 'CONFLICT_ADJUSTMENT_REQUIRED'::character varying, 'ADJUSTMENT_RESUBMITTED'::character varying, 'ADJUSTMENT_EXPIRED'::character varying, 'PLAYER_WITHDRAWAL_ACCEPTED'::character varying, 'APPROVED_ROSTER_AMENDED'::character varying, 'LOCKED_ROSTER_PLAYER_ADDED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_versions_pkey ON public.team_registration_versions USING btree (id);
CREATE INDEX idx_registration_versions_history ON public.team_registration_versions USING btree (registration_id, created_at DESC);
```

#### sfl_team.team_registration_withdrawal_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `registration_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `status` | `character varying(16)` | Có | `'PENDING'::character varying` |
| `decision_note` | `text` | Không | — |
| `decided_by` | `uuid` | Không | — |
| `decided_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `desired_decision` | `character varying(16)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registration_withdrawal_requests_reason_check` | CHECK | `CHECK ((char_length(btrim(reason)) >= 10))` |
| `team_registration_withdrawal_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registration_withdrawal_requests_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id) ON DELETE CASCADE` |
| `team_registration_withdrawal_requests_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `team_registration_withdrawal_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'CANCELLED'::character varying])::text[])))` |
| `team_registration_withdrawal_requests_decision_state_check` | CHECK | `CHECK (((((status)::text = 'PENDING'::text) AND (decided_by IS NULL) AND (decided_at IS NULL) AND (desired_decision IS NULL)) OR (((status)::text = 'PROCESSING'::text) AND (decided_by IS NOT NULL) AND (decided_at IS NULL) AND ((desired_decision)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[]))) OR (((status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'CANCELLED'::character varying])::text[])) AND (decided_by IS NOT NULL) AND (decided_at IS NOT NULL) AND (desired_decision IS NULL))))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registration_withdrawal_requests_pkey ON public.team_registration_withdrawal_requests USING btree (id);
CREATE INDEX idx_team_withdrawal_tournament_status ON public.team_registration_withdrawal_requests USING btree (tournament_id, status, created_at DESC);
CREATE UNIQUE INDEX idx_team_withdrawal_one_pending ON public.team_registration_withdrawal_requests USING btree (registration_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
```

#### sfl_team.team_registrations

Số dòng đọc được: **40**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `team_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `status` | `character varying(40)` | Có | `'PENDING'::character varying` |
| `registered_at` | `timestamp with time zone` | Có | `now()` |
| `approved_at` | `timestamp with time zone` | Không | — |
| `approved_by` | `uuid` | Không | — |
| `notes` | `text` | Không | — |
| `institution_id` | `uuid` | Không | — |
| `submitted_roster` | `jsonb` | Có | `'[]'::jsonb` |
| `version` | `integer` | Có | `1` |
| `submitted_at` | `timestamp with time zone` | Không | — |
| `locked_at` | `timestamp with time zone` | Không | — |
| `submission_sequence` | `bigint` | Có | — |
| `supplement_deadline` | `timestamp with time zone` | Không | — |
| `supplement_completed_at` | `timestamp with time zone` | Không | — |
| `registration_conflicts` | `jsonb` | Có | `'[]'::jsonb` |
| `adjustment_deadline` | `timestamp with time zone` | Không | — |
| `resubmission_allowed` | `boolean` | Có | `false` |
| `waitlist_reason` | `character varying(32)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `team_registrations_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `team_registrations_unique` | UNIQUE | `UNIQUE (team_id, tournament_id)` |
| `team_registrations_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `team_registrations_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'APPROVAL_REVOKED'::character varying, 'REVISION_REQUIRED'::character varying, 'NEEDS_SUPPLEMENT'::character varying, 'WITHDRAWN'::character varying, 'WAITLIST'::character varying, 'CONFLICT_ADJUSTMENT_REQUIRED'::character varying])::text[])))` |
| `team_registrations_waitlist_reason_check` | CHECK | `CHECK (((waitlist_reason IS NULL) OR ((waitlist_reason)::text = ANY ((ARRAY['TOURNAMENT_CAPACITY'::character varying, 'INSTITUTION_CAPACITY'::character varying])::text[]))))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX team_registrations_pkey ON public.team_registrations USING btree (id);
CREATE UNIQUE INDEX team_registrations_unique ON public.team_registrations USING btree (team_id, tournament_id);
CREATE INDEX idx_team_registrations_tournament ON public.team_registrations USING btree (tournament_id);
CREATE UNIQUE INDEX idx_team_registrations_submission_sequence ON public.team_registrations USING btree (tournament_id, submission_sequence);
CREATE INDEX idx_team_registrations_status ON public.team_registrations USING btree (status);
CREATE INDEX idx_team_registrations_tournament_institution_status ON public.team_registrations USING btree (tournament_id, institution_id, status);
CREATE INDEX idx_team_registrations_fifo_queue ON public.team_registrations USING btree (tournament_id, status, submission_sequence);
CREATE INDEX idx_team_registrations_conflict_adjustment_deadline ON public.team_registrations USING btree (adjustment_deadline) WHERE ((status)::text = 'CONFLICT_ADJUSTMENT_REQUIRED'::text);
```

Triggers:

```sql
CREATE TRIGGER team_registrations_submission_order_immutable BEFORE UPDATE OF submission_sequence, submitted_at ON public.team_registrations FOR EACH ROW EXECUTE FUNCTION prevent_team_registration_submission_order_change();
```

Functions được tham chiếu: `prevent_team_registration_submission_order_change`.

#### sfl_team.teams

Số dòng đọc được: **49**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `name` | `character varying(255)` | Có | — |
| `description` | `text` | Không | — |
| `logo_url` | `character varying(500)` | Không | — |
| `institution_id` | `uuid` | Không | — |
| `captain_id` | `uuid` | Có | — |
| `contact_email` | `character varying(255)` | Không | — |
| `contact_phone` | `character varying(50)` | Không | — |
| `max_players` | `integer` | Có | `25` |
| `is_active` | `boolean` | Có | `true` |
| `unit_name` | `character varying(255)` | Không | — |
| `representative_name` | `character varying(255)` | Không | — |
| `kit_color` | `character varying(40)` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `short_name` | `character varying(100)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `teams_max_players_check` | CHECK | `CHECK ((max_players > 0))` |
| `teams_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `teams_institution_id_fkey` | FOREIGN KEY | `FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE SET NULL` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX teams_pkey ON public.teams USING btree (id);
CREATE INDEX idx_teams_institution ON public.teams USING btree (institution_id);
CREATE INDEX idx_teams_captain ON public.teams USING btree (captain_id);
CREATE INDEX idx_teams_active ON public.teams USING btree (is_active);
CREATE UNIQUE INDEX idx_teams_school_name_unique ON public.teams USING btree (institution_id, lower((name)::text)) WHERE (institution_id IS NOT NULL);
```

#### sfl_team.tournament_player_invitations

Số dòng đọc được: **692**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `player_user_id` | `uuid` | Có | — |
| `invited_by` | `uuid` | Có | — |
| `competition_role` | `character varying(24)` | Có | `'PLAYER'::character varying` |
| `lineup_role` | `character varying(20)` | Có | `'SUBSTITUTE'::character varying` |
| `is_goalkeeper` | `boolean` | Có | `false` |
| `proposed_jersey_number` | `integer` | Không | — |
| `position_snapshot` | `character varying(50)` | Không | — |
| `message` | `text` | Không | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `expires_at` | `timestamp with time zone` | Có | — |
| `last_reminded_at` | `timestamp with time zone` | Không | — |
| `responded_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `tournament_start_date` | `date` | Không | — |
| `tournament_end_date` | `date` | Không | — |
| `tournament_name` | `character varying(255)` | Không | — |
| `conflict_tournament_id` | `uuid` | Không | — |
| `conflict_tournament_name` | `character varying(255)` | Không | — |
| `status_reason` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_player_invitation_role_check` | CHECK | `CHECK (((competition_role)::text = ANY ((ARRAY['PLAYER'::character varying, 'PLAYING_CAPTAIN'::character varying, 'VICE_CAPTAIN'::character varying])::text[])))` |
| `tournament_player_invitation_lineup_check` | CHECK | `CHECK (((lineup_role)::text = ANY ((ARRAY['STARTER'::character varying, 'SUBSTITUTE'::character varying])::text[])))` |
| `tournament_player_invitation_keeper_check` | CHECK | `CHECK (((is_goalkeeper = false) OR ((lineup_role)::text = 'STARTER'::text)))` |
| `tournament_player_invitation_jersey_check` | CHECK | `CHECK (((proposed_jersey_number IS NULL) OR ((proposed_jersey_number >= 1) AND (proposed_jersey_number <= 99))))` |
| `tournament_player_invitations_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_player_invitations_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `tournament_player_invitations_player_id_fkey` | FOREIGN KEY | `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE` |
| `tournament_player_invitation_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'DECLINED'::character varying, 'EXPIRED'::character varying, 'CANCELLED'::character varying, 'CONFLICTED'::character varying, 'INVALIDATED'::character varying, 'WITHDRAWN'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_player_invitations_pkey ON public.tournament_player_invitations USING btree (id);
CREATE UNIQUE INDEX idx_tournament_invitation_active_player ON public.tournament_player_invitations USING btree (tournament_id, player_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying])::text[]));
CREATE INDEX idx_tournament_invitation_player ON public.tournament_player_invitations USING btree (player_user_id, status, created_at DESC);
CREATE INDEX idx_tournament_invitation_team ON public.tournament_player_invitations USING btree (team_id, tournament_id, status, created_at DESC);
CREATE UNIQUE INDEX idx_tournament_invitation_playing_captain ON public.tournament_player_invitations USING btree (team_id, tournament_id) WHERE (((competition_role)::text = 'PLAYING_CAPTAIN'::text) AND ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying])::text[])));
CREATE UNIQUE INDEX idx_tournament_invitation_vice_captain ON public.tournament_player_invitations USING btree (team_id, tournament_id) WHERE (((competition_role)::text = 'VICE_CAPTAIN'::text) AND ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying])::text[])));
CREATE INDEX idx_tournament_invitation_accepted_overlap ON public.tournament_player_invitations USING btree (player_id, tournament_start_date, tournament_end_date) WHERE ((status)::text = 'ACCEPTED'::text);
```

#### sfl_team.tournament_player_withdrawal_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `invitation_id` | `uuid` | Có | — |
| `player_user_id` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `status` | `character varying(16)` | Có | `'PENDING'::character varying` |
| `desired_decision` | `character varying(16)` | Không | — |
| `decision_note` | `text` | Không | — |
| `decided_by` | `uuid` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `decided_at` | `timestamp with time zone` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_player_withdrawal_requests_reason_check` | CHECK | `CHECK ((length(btrim(reason)) >= 5))` |
| `tournament_player_withdrawal_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `tournament_player_withdrawal_requests_desired_decision_check` | CHECK | `CHECK (((desired_decision)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `tournament_player_withdrawal_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_player_withdrawal_requests_invitation_id_fkey` | FOREIGN KEY | `FOREIGN KEY (invitation_id) REFERENCES tournament_player_invitations(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_player_withdrawal_requests_pkey ON public.tournament_player_withdrawal_requests USING btree (id);
CREATE UNIQUE INDEX idx_player_withdrawal_one_pending ON public.tournament_player_withdrawal_requests USING btree (invitation_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PROCESSING'::character varying])::text[]));
CREATE INDEX idx_player_withdrawal_player_history ON public.tournament_player_withdrawal_requests USING btree (player_user_id, created_at DESC);
```

#### sfl_team.tournament_registration_drafts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `team_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `updated_by` | `uuid` | Có | — |
| `roster` | `jsonb` | Có | `'[]'::jsonb` |
| `notes` | `text` | Có | `''::text` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `registration_id` | `uuid` | Không | — |
| `base_version` | `integer` | Không | — |
| `editing_submitted` | `boolean` | Có | `false` |
| `draft_state` | `character varying(20)` | Có | `'DRAFT'::character varying` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_registration_drafts_team_id_fkey` | FOREIGN KEY | `FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE` |
| `tournament_registration_drafts_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES team_registrations(id) ON DELETE CASCADE` |
| `tournament_registration_drafts_roster_check` | CHECK | `CHECK ((jsonb_typeof(roster) = 'array'::text))` |
| `tournament_registration_drafts_pkey` | PRIMARY KEY | `PRIMARY KEY (team_id, tournament_id)` |
| `tournament_registration_drafts_draft_state_check` | CHECK | `CHECK (((draft_state)::text = ANY ((ARRAY['DRAFT'::character varying, 'DRAFT_CHANGES'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_registration_drafts_pkey ON public.tournament_registration_drafts USING btree (team_id, tournament_id);
CREATE INDEX idx_tournament_registration_drafts_updated ON public.tournament_registration_drafts USING btree (updated_at DESC);
```

### A.4. sfl_tournament

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | tournament-configuration-and-rules |
| 3 | tournament-organizer-assignments |
| 4 | versioned-group-draw-workflow |
| 5 | tournament-organizer-audit-history |
| 6 | tournament-institution-eligibility-and-registration-reservations |
| 7 | tournament-organizing-institution |
| 8 | persistent-tournament-workflow-position |
| 9 | immutable-tournament-roster-lock-snapshots |
| 10 | tournament-format-details |
| 11 | backfill-hybrid-group-capacity |
| 12 | knockout-decision-and-schedule-capacity-rules |
| 13 | persisted-public-live-draw-sessions |
| 14 | audited-safe-team-withdrawal-before-published-draw |
| 15 | competition-format-workflow-rules |
| 16 | separate-fixture-diagram-workflow-stage |
| 17 | audited-dev-test-manual-registration-control |
| 18 | approved-tournament-player-date-reservations-and-waitlist |
| 19 | confirmed-player-invitation-date-claims |
| 20 | tournament-minimum-goalkeepers |
| 21 | development-draw-workspace-test-config |
| 22 | server-managed-live-draw-schedule-and-idempotency |
| 23 | draw-method-locks-location-and-cancellation-audit |
| 24 | isolated-development-draw-workflow-snapshots |
| 25 | unified-pending-registration-review-queue |
| 26 | versioned-match-operation-rules |
| 27 | audited-legacy-match-regulation-basis |

#### sfl_tournament.draws

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `group_id` | `uuid` | Không | — |
| `team_id` | `uuid` | Có | — |
| `position` | `integer` | Có | — |
| `drawn_at` | `timestamp with time zone` | Có | `now()` |
| `drawn_by` | `uuid` | Có | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `draws_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `draws_unique` | UNIQUE | `UNIQUE (group_id, team_id)` |
| `draws_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `draws_group_id_fkey` | FOREIGN KEY | `FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX draws_pkey ON public.draws USING btree (id);
CREATE UNIQUE INDEX draws_unique ON public.draws USING btree (group_id, team_id);
CREATE INDEX idx_draws_tournament ON public.draws USING btree (tournament_id);
CREATE INDEX idx_draws_group ON public.draws USING btree (group_id);
CREATE INDEX idx_draws_team ON public.draws USING btree (team_id);
```

#### sfl_tournament.groups

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `name` | `character varying(100)` | Có | — |
| `stage` | `character varying(50)` | Có | — |
| `max_teams` | `integer` | Có | `4` |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `groups_stage_check` | CHECK | `CHECK (((stage)::text = ANY ((ARRAY['GROUP_STAGE'::character varying, 'QUARTER_FINALS'::character varying, 'SEMI_FINALS'::character varying, 'FINAL'::character varying])::text[])))` |
| `groups_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `groups_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX groups_pkey ON public.groups USING btree (id);
CREATE INDEX idx_groups_tournament ON public.groups USING btree (tournament_id);
CREATE INDEX idx_groups_stage ON public.groups USING btree (stage);
```

#### sfl_tournament.registration_periods

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `name` | `character varying(255)` | Có | — |
| `start_date` | `timestamp with time zone` | Có | — |
| `end_date` | `timestamp with time zone` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `registration_periods_dates_check` | CHECK | `CHECK ((start_date < end_date))` |
| `registration_periods_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `registration_periods_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX registration_periods_pkey ON public.registration_periods USING btree (id);
CREATE INDEX idx_registration_periods_tournament ON public.registration_periods USING btree (tournament_id);
```

#### sfl_tournament.regulation_operation_rules

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `base_regulation_version` | `integer` | Có | — |
| `revision` | `integer` | Có | — |
| `status` | `character varying(16)` | Có | — |
| `rules` | `jsonb` | Có | — |
| `reason` | `text` | Có | — |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `published_by` | `uuid` | Không | — |
| `published_at` | `timestamp with time zone` | Không | — |
| `base_snapshot` | `jsonb` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `regulation_operation_rules_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `regulation_operation_rules_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'PUBLISHED'::character varying])::text[])))` |
| `regulation_operation_rules_rules_check` | CHECK | `CHECK ((jsonb_typeof(rules) = 'object'::text))` |
| `regulation_operation_rules_reason_check` | CHECK | `CHECK ((length(TRIM(BOTH FROM reason)) > 0))` |
| `regulation_operation_rules_check` | CHECK | `CHECK (((((status)::text = 'DRAFT'::text) AND (published_by IS NULL) AND (published_at IS NULL)) OR (((status)::text = 'PUBLISHED'::text) AND (published_by IS NOT NULL) AND (published_at IS NOT NULL))))` |
| `regulation_operation_rules_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `regulation_operation_rules_tournament_id_revision_key` | UNIQUE | `UNIQUE (tournament_id, revision)` |
| `regulation_operation_rules_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id)` |
| `regulation_operation_rules_tournament_id_base_regulation_v_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id, base_regulation_version) REFERENCES regulation_versions(tournament_id, version)` |
| `regulation_operation_rules_base_snapshot_check` | CHECK | `CHECK (((base_snapshot IS NULL) OR (jsonb_typeof(base_snapshot) = 'object'::text)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX regulation_operation_rules_pkey ON public.regulation_operation_rules USING btree (id);
CREATE UNIQUE INDEX regulation_operation_rules_tournament_id_revision_key ON public.regulation_operation_rules USING btree (tournament_id, revision);
CREATE INDEX idx_regulation_operation_rules_base ON public.regulation_operation_rules USING btree (tournament_id, base_regulation_version, revision DESC);
```

Triggers:

```sql
CREATE TRIGGER protect_operation_rule_version BEFORE DELETE OR UPDATE ON public.regulation_operation_rules FOR EACH ROW EXECUTE FUNCTION protect_published_operation_rules();
```

Functions được tham chiếu: `protect_published_operation_rules`.

#### sfl_tournament.regulation_versions

Số dòng đọc được: **8**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `title` | `character varying(255)` | Có | — |
| `content` | `text` | Có | — |
| `effective_date` | `timestamp with time zone` | Có | `now()` |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `regulation_versions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `regulation_versions_unique` | UNIQUE | `UNIQUE (tournament_id, version)` |
| `regulation_versions_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX regulation_versions_pkey ON public.regulation_versions USING btree (id);
CREATE UNIQUE INDEX regulation_versions_unique ON public.regulation_versions USING btree (tournament_id, version);
CREATE INDEX idx_regulation_versions_tournament ON public.regulation_versions USING btree (tournament_id);
CREATE INDEX idx_regulation_versions_version ON public.regulation_versions USING btree (tournament_id, version);
```

#### sfl_tournament.regulations

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `title` | `character varying(255)` | Có | — |
| `content` | `text` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `regulations_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `regulations_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX regulations_pkey ON public.regulations USING btree (id);
CREATE INDEX idx_regulations_tournament ON public.regulations USING btree (tournament_id);
```

#### sfl_tournament.seasons

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `name` | `character varying(255)` | Có | — |
| `year` | `integer` | Có | — |
| `description` | `text` | Không | — |
| `is_active` | `boolean` | Có | `true` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `seasons_year_check` | CHECK | `CHECK (((year > 2000) AND (year < 2100)))` |
| `seasons_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX seasons_pkey ON public.seasons USING btree (id);
CREATE INDEX idx_seasons_active ON public.seasons USING btree (is_active);
```

#### sfl_tournament.sfl_schema_migrations

Số dòng đọc được: **27**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_tournament.tournament_allowed_institutions

Số dòng đọc được: **12**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `institution_id` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_allowed_institutions_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id, institution_id)` |
| `tournament_allowed_institutions_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_allowed_institutions_pkey ON public.tournament_allowed_institutions USING btree (tournament_id, institution_id);
CREATE INDEX idx_tournament_allowed_institutions_institution ON public.tournament_allowed_institutions USING btree (institution_id);
```

#### sfl_tournament.tournament_draw_assignments

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `draw_version_id` | `uuid` | Có | — |
| `group_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `position` | `integer` | Có | — |
| `seed_group` | `integer` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_draw_assignments_position_check` | CHECK | `CHECK (("position" > 0))` |
| `tournament_draw_assignments_seed_check` | CHECK | `CHECK (((seed_group IS NULL) OR (seed_group > 0)))` |
| `tournament_draw_assignments_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_draw_assignments_team_unique` | UNIQUE | `UNIQUE (draw_version_id, team_id)` |
| `tournament_draw_assignments_position_unique` | UNIQUE | `UNIQUE (group_id, "position")` |
| `tournament_draw_assignments_draw_version_id_fkey` | FOREIGN KEY | `FOREIGN KEY (draw_version_id) REFERENCES tournament_draw_versions(id)` |
| `tournament_draw_assignments_group_id_fkey` | FOREIGN KEY | `FOREIGN KEY (group_id) REFERENCES tournament_draw_groups(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_draw_assignments_pkey ON public.tournament_draw_assignments USING btree (id);
CREATE UNIQUE INDEX tournament_draw_assignments_team_unique ON public.tournament_draw_assignments USING btree (draw_version_id, team_id);
CREATE UNIQUE INDEX tournament_draw_assignments_position_unique ON public.tournament_draw_assignments USING btree (group_id, "position");
CREATE INDEX idx_tournament_draw_assignments_group ON public.tournament_draw_assignments USING btree (group_id, "position");
```

#### sfl_tournament.tournament_draw_groups

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `draw_version_id` | `uuid` | Có | — |
| `name` | `character varying(100)` | Có | — |
| `max_teams` | `integer` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_draw_groups_capacity_check` | CHECK | `CHECK ((max_teams >= 2))` |
| `tournament_draw_groups_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_draw_groups_name_unique` | UNIQUE | `UNIQUE (draw_version_id, name)` |
| `tournament_draw_groups_draw_version_id_fkey` | FOREIGN KEY | `FOREIGN KEY (draw_version_id) REFERENCES tournament_draw_versions(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_draw_groups_pkey ON public.tournament_draw_groups USING btree (id);
CREATE UNIQUE INDEX tournament_draw_groups_name_unique ON public.tournament_draw_groups USING btree (draw_version_id, name);
```

#### sfl_tournament.tournament_draw_test_configs

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `config` | `jsonb` | Có | — |
| `updated_by` | `uuid` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_draw_test_configs_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `tournament_draw_test_configs_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_draw_test_configs_pkey ON public.tournament_draw_test_configs USING btree (tournament_id);
```

#### sfl_tournament.tournament_draw_test_snapshots

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `state` | `jsonb` | Có | — |
| `revision` | `bigint` | Có | `1` |
| `updated_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_draw_test_snapshots_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `tournament_draw_test_snapshots_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |
| `tournament_draw_test_snapshots_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_draw_test_snapshots_pkey ON public.tournament_draw_test_snapshots USING btree (tournament_id);
CREATE INDEX idx_tournament_draw_test_snapshots_updated ON public.tournament_draw_test_snapshots USING btree (updated_at DESC);
```

#### sfl_tournament.tournament_draw_versions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `status` | `character varying(20)` | Có | `'DRAFT'::character varying` |
| `method` | `character varying(20)` | Có | — |
| `config` | `jsonb` | Có | `'{}'::jsonb` |
| `change_reason` | `text` | Không | — |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `confirmed_by` | `uuid` | Không | — |
| `confirmed_at` | `timestamp with time zone` | Không | — |
| `published_by` | `uuid` | Không | — |
| `published_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_draw_versions_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'CONFIRMED'::character varying, 'PUBLISHED'::character varying, 'ARCHIVED'::character varying])::text[])))` |
| `tournament_draw_versions_method_check` | CHECK | `CHECK (((method)::text = ANY ((ARRAY['RANDOM'::character varying, 'SEEDED'::character varying, 'MANUAL'::character varying])::text[])))` |
| `tournament_draw_versions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_draw_versions_unique` | UNIQUE | `UNIQUE (tournament_id, version)` |
| `tournament_draw_versions_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_draw_versions_pkey ON public.tournament_draw_versions USING btree (id);
CREATE UNIQUE INDEX tournament_draw_versions_unique ON public.tournament_draw_versions USING btree (tournament_id, version);
CREATE INDEX idx_tournament_draw_versions_latest ON public.tournament_draw_versions USING btree (tournament_id, version DESC);
CREATE INDEX idx_tournament_draw_versions_method_status ON public.tournament_draw_versions USING btree (tournament_id, method, status, version DESC);
CREATE UNIQUE INDEX idx_tournament_draw_one_draft_per_method ON public.tournament_draw_versions USING btree (tournament_id, method) WHERE ((status)::text = 'DRAFT'::text);
CREATE UNIQUE INDEX idx_tournament_draw_one_published_result ON public.tournament_draw_versions USING btree (tournament_id) WHERE ((status)::text = 'PUBLISHED'::text);
```

#### sfl_tournament.tournament_institution_limits

Số dòng đọc được: **8**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `institution_id` | `uuid` | Có | — |
| `max_teams` | `integer` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_institution_limits_max_check` | CHECK | `CHECK (((max_teams IS NULL) OR (max_teams > 0)))` |
| `tournament_institution_limits_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id, institution_id)` |
| `tournament_institution_limits_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_institution_limits_pkey ON public.tournament_institution_limits USING btree (tournament_id, institution_id);
```

#### sfl_tournament.tournament_live_draw_events

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('tournament_live_draw_events_id_seq'::regclass)` |
| `session_id` | `uuid` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `event_type` | `character varying(24)` | Có | — |
| `detail` | `text` | Có | `''::text` |
| `sequence` | `integer` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_live_draw_events_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_live_draw_events_session_id_fkey` | FOREIGN KEY | `FOREIGN KEY (session_id) REFERENCES tournament_live_draw_sessions(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_live_draw_events_pkey ON public.tournament_live_draw_events USING btree (id);
CREATE INDEX idx_tournament_live_draw_events_history ON public.tournament_live_draw_events USING btree (session_id, id DESC);
```

#### sfl_tournament.tournament_live_draw_picks

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('tournament_live_draw_picks_id_seq'::regclass)` |
| `session_id` | `uuid` | Có | — |
| `sequence` | `integer` | Có | — |
| `group_index` | `integer` | Có | — |
| `group_name` | `character varying(100)` | Có | — |
| `team_id` | `uuid` | Có | — |
| `position` | `integer` | Có | — |
| `seed_group` | `integer` | Không | — |
| `drawn_at` | `timestamp with time zone` | Có | `now()` |
| `request_key` | `character varying(120)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_live_draw_picks_sequence_check` | CHECK | `CHECK ((sequence > 0))` |
| `tournament_live_draw_picks_group_index_check` | CHECK | `CHECK ((group_index >= 0))` |
| `tournament_live_draw_picks_position_check` | CHECK | `CHECK (("position" > 0))` |
| `tournament_live_draw_picks_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_live_draw_picks_session_id_sequence_key` | UNIQUE | `UNIQUE (session_id, sequence)` |
| `tournament_live_draw_picks_session_id_team_id_key` | UNIQUE | `UNIQUE (session_id, team_id)` |
| `tournament_live_draw_picks_session_id_fkey` | FOREIGN KEY | `FOREIGN KEY (session_id) REFERENCES tournament_live_draw_sessions(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_live_draw_picks_pkey ON public.tournament_live_draw_picks USING btree (id);
CREATE UNIQUE INDEX tournament_live_draw_picks_session_id_sequence_key ON public.tournament_live_draw_picks USING btree (session_id, sequence);
CREATE UNIQUE INDEX tournament_live_draw_picks_session_id_team_id_key ON public.tournament_live_draw_picks USING btree (session_id, team_id);
CREATE INDEX idx_tournament_live_draw_picks_session ON public.tournament_live_draw_picks USING btree (session_id, sequence);
CREATE UNIQUE INDEX idx_tournament_live_draw_pick_request_key ON public.tournament_live_draw_picks USING btree (session_id, request_key) WHERE (request_key IS NOT NULL);
```

#### sfl_tournament.tournament_live_draw_sessions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `created_by` | `uuid` | Có | — |
| `method` | `character varying(16)` | Có | — |
| `status` | `character varying(16)` | Có | `'LIVE'::character varying` |
| `total_picks` | `integer` | Có | — |
| `revealed_count` | `integer` | Có | `0` |
| `hidden_plan` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `completed_at` | `timestamp with time zone` | Không | — |
| `finalized_at` | `timestamp with time zone` | Không | — |
| `event_name` | `character varying(200)` | Có | `'Buổi bốc thăm'::character varying` |
| `scheduled_at` | `timestamp with time zone` | Có | `now()` |
| `time_zone` | `character varying(100)` | Có | `'Asia/Ho_Chi_Minh'::character varying` |
| `announcement` | `text` | Có | `''::text` |
| `location` | `character varying(300)` | Có | `''::character varying` |
| `cancellation_reason` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_live_draw_sessions_total_picks_check` | CHECK | `CHECK ((total_picks >= 2))` |
| `tournament_live_draw_sessions_method_check` | CHECK | `CHECK (((method)::text = ANY ((ARRAY['RANDOM'::character varying, 'SEEDED'::character varying])::text[])))` |
| `tournament_live_draw_sessions_check` | CHECK | `CHECK (((revealed_count >= 0) AND (revealed_count <= total_picks)))` |
| `tournament_live_draw_sessions_hidden_plan_check` | CHECK | `CHECK ((jsonb_typeof(hidden_plan) = 'object'::text))` |
| `tournament_live_draw_sessions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_live_draw_sessions_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `tournament_live_draw_sessions_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['SCHEDULED'::character varying, 'POSTPONED'::character varying, 'LIVE'::character varying, 'PAUSED'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying, 'FINALIZED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_live_draw_sessions_pkey ON public.tournament_live_draw_sessions USING btree (id);
CREATE INDEX idx_tournament_live_draw_latest ON public.tournament_live_draw_sessions USING btree (tournament_id, created_at DESC);
CREATE UNIQUE INDEX idx_tournament_live_draw_active ON public.tournament_live_draw_sessions USING btree (tournament_id) WHERE ((status)::text = ANY ((ARRAY['SCHEDULED'::character varying, 'POSTPONED'::character varying, 'LIVE'::character varying, 'PAUSED'::character varying])::text[]));
```

#### sfl_tournament.tournament_organizer_history

Số dòng đọc được: **15**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Có | — |
| `action` | `character varying(20)` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `occurred_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_organizer_history_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['ASSIGNED'::character varying, 'REVOKED'::character varying])::text[])))` |
| `tournament_organizer_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_organizer_history_pkey ON public.tournament_organizer_history USING btree (id);
CREATE INDEX idx_tournament_organizer_history_tournament_time ON public.tournament_organizer_history USING btree (tournament_id, occurred_at DESC);
```

#### sfl_tournament.tournament_organizers

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `user_id` | `uuid` | Có | — |
| `assigned_by` | `uuid` | Có | — |
| `assigned_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_organizers_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id, user_id)` |
| `tournament_organizers_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_organizers_pkey ON public.tournament_organizers USING btree (tournament_id, user_id);
CREATE INDEX idx_tournament_organizers_user ON public.tournament_organizers USING btree (user_id);
```

#### sfl_tournament.tournament_player_participation_claims

Số dòng đọc được: **678**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `invitation_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `state` | `character varying(16)` | Có | `'ACTIVE'::character varying` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `released_at` | `timestamp with time zone` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_player_participation_claims_state_check` | CHECK | `CHECK (((state)::text = ANY ((ARRAY['ACTIVE'::character varying, 'RELEASED'::character varying])::text[])))` |
| `tournament_player_participation_claims_pkey` | PRIMARY KEY | `PRIMARY KEY (invitation_id)` |
| `tournament_player_participation_claims_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_player_participation_claims_pkey ON public.tournament_player_participation_claims USING btree (invitation_id);
CREATE INDEX idx_player_participation_claims_player_state ON public.tournament_player_participation_claims USING btree (player_id, state, tournament_id);
CREATE INDEX idx_player_participation_claims_team_tournament ON public.tournament_player_participation_claims USING btree (team_id, tournament_id, state);
```

#### sfl_tournament.tournament_player_participation_reservations

Số dòng đọc được: **180**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `registration_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_player_participation_reservations_pkey` | PRIMARY KEY | `PRIMARY KEY (registration_id, player_id)` |
| `tournament_player_participation_reservatio_registration_id_fkey` | FOREIGN KEY | `FOREIGN KEY (registration_id) REFERENCES tournament_registration_reservations(registration_id) ON DELETE CASCADE` |
| `tournament_player_participation_reservations_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_player_participation_reservations_pkey ON public.tournament_player_participation_reservations USING btree (registration_id, player_id);
CREATE INDEX idx_player_participation_reservations_player ON public.tournament_player_participation_reservations USING btree (player_id, tournament_id);
CREATE INDEX idx_player_participation_reservations_tournament ON public.tournament_player_participation_reservations USING btree (tournament_id, registration_id);
```

#### sfl_tournament.tournament_ranking_criteria

Số dòng đọc được: **32**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `priority` | `smallint` | Có | — |
| `criterion` | `character varying(30)` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_ranking_criterion_check` | CHECK | `CHECK (((criterion)::text = ANY ((ARRAY['POINTS'::character varying, 'GOAL_DIFFERENCE'::character varying, 'GOALS_FOR'::character varying, 'HEAD_TO_HEAD'::character varying, 'FAIR_PLAY'::character varying, 'LOT_DRAW'::character varying])::text[])))` |
| `tournament_ranking_criteria_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id, priority)` |
| `tournament_ranking_criteria_unique` | UNIQUE | `UNIQUE (tournament_id, criterion)` |
| `tournament_ranking_criteria_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_ranking_criteria_pkey ON public.tournament_ranking_criteria USING btree (tournament_id, priority);
CREATE UNIQUE INDEX tournament_ranking_criteria_unique ON public.tournament_ranking_criteria USING btree (tournament_id, criterion);
```

#### sfl_tournament.tournament_registration_control_audit

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `action` | `character varying(20)` | Có | — |
| `previous_status` | `character varying(50)` | Có | — |
| `new_status` | `character varying(50)` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_registration_control_audit_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['TEST_CLOSE'::character varying, 'TEST_REOPEN'::character varying])::text[])))` |
| `tournament_registration_control_audit_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_registration_control_audit_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_registration_control_audit_pkey ON public.tournament_registration_control_audit USING btree (id);
CREATE INDEX idx_tournament_registration_control_audit_tournament ON public.tournament_registration_control_audit USING btree (tournament_id, created_at DESC);
```

#### sfl_tournament.tournament_registration_reservations

Số dòng đọc được: **40**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `registration_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `institution_id` | `uuid` | Có | — |
| `status` | `character varying(40)` | Có | `'PENDING'::character varying` |
| `persisted_in_organization` | `boolean` | Có | `false` |
| `expires_at` | `timestamp with time zone` | Có | `(now() + '00:15:00'::interval)` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `roster_player_ids` | `uuid[]` | Có | `ARRAY[]::uuid[]` |
| `conflict_details` | `jsonb` | Có | `'[]'::jsonb` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_registration_reservations_pkey` | PRIMARY KEY | `PRIMARY KEY (registration_id)` |
| `tournament_registration_reservations_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `tournament_registration_reservations_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'WITHDRAWN'::character varying, 'WAITLIST'::character varying, 'CONFLICT_ADJUSTMENT_REQUIRED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_registration_reservations_pkey ON public.tournament_registration_reservations USING btree (registration_id);
CREATE INDEX idx_registration_reservations_tournament_status ON public.tournament_registration_reservations USING btree (tournament_id, status);
CREATE INDEX idx_registration_reservations_institution_status ON public.tournament_registration_reservations USING btree (tournament_id, institution_id, status);
CREATE UNIQUE INDEX idx_registration_reservations_active_team ON public.tournament_registration_reservations USING btree (tournament_id, team_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'WAITLIST'::character varying, 'CONFLICT_ADJUSTMENT_REQUIRED'::character varying])::text[]));
```

#### sfl_tournament.tournament_roster_lock_snapshots

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `roster_data` | `jsonb` | Có | — |
| `locked_by` | `uuid` | Có | — |
| `locked_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_roster_lock_snapshot_teams_check` | CHECK | `CHECK (((jsonb_typeof(roster_data) = 'array'::text) AND (jsonb_array_length(roster_data) > 0)))` |
| `tournament_roster_lock_snapshots_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_roster_lock_snapshot_version_unique` | UNIQUE | `UNIQUE (tournament_id, version)` |
| `tournament_roster_lock_snapshots_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_roster_lock_snapshots_pkey ON public.tournament_roster_lock_snapshots USING btree (id);
CREATE UNIQUE INDEX tournament_roster_lock_snapshot_version_unique ON public.tournament_roster_lock_snapshots USING btree (tournament_id, version);
CREATE INDEX idx_tournament_roster_lock_snapshots_latest ON public.tournament_roster_lock_snapshots USING btree (tournament_id, version DESC);
```

#### sfl_tournament.tournament_roster_withdrawal_adjustments

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `registration_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `previous_snapshot_version` | `integer` | Không | — |
| `snapshot_version` | `integer` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_roster_withdrawal_adjustments_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_roster_withdrawal_adjustments_registration_id_key` | UNIQUE | `UNIQUE (registration_id)` |
| `tournament_roster_withdrawal_adjustments_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_roster_withdrawal_adjustments_pkey ON public.tournament_roster_withdrawal_adjustments USING btree (id);
CREATE UNIQUE INDEX tournament_roster_withdrawal_adjustments_registration_id_key ON public.tournament_roster_withdrawal_adjustments USING btree (registration_id);
CREATE INDEX idx_tournament_roster_withdrawal_adjustments_tournament ON public.tournament_roster_withdrawal_adjustments USING btree (tournament_id, created_at DESC);
```

#### sfl_tournament.tournament_rules

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `eligibility_description` | `text` | Có | `''::text` |
| `points_for_win` | `integer` | Có | `3` |
| `points_for_draw` | `integer` | Có | `1` |
| `points_for_loss` | `integer` | Có | `0` |
| `advancing_teams_per_group` | `integer` | Có | `2` |
| `yellow_cards_for_suspension` | `integer` | Có | `3` |
| `suspension_matches` | `integer` | Có | `1` |
| `complaint_window_hours` | `integer` | Có | `24` |
| `minimum_rest_minutes` | `integer` | Có | `30` |
| `match_duration_minutes` | `integer` | Có | `90` |
| `forfeit_policy` | `character varying(40)` | Có | `'ORGANIZER_DECISION'::character varying` |
| `forfeit_winner_score` | `integer` | Có | `3` |
| `forfeit_loser_score` | `integer` | Có | `0` |
| `published_version` | `integer` | Có | `0` |
| `published_at` | `timestamp with time zone` | Không | — |
| `published_by` | `uuid` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `round_robin_legs` | `smallint` | Có | `1` |
| `max_teams_per_group` | `integer` | Không | — |
| `knockout_decision_method` | `character varying(40)` | Có | `'PENALTIES_ONLY'::character varying` |
| `extra_time_minutes` | `smallint` | Có | `30` |
| `planned_pitch_count` | `smallint` | Có | `1` |
| `playable_hours_per_day` | `numeric(4,1)` | Có | `8` |
| `competition_config` | `jsonb` | Có | `'{}'::jsonb` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_rules_points_check` | CHECK | `CHECK (((points_for_win >= 0) AND (points_for_draw >= 0) AND (points_for_loss >= 0)))` |
| `tournament_rules_advance_check` | CHECK | `CHECK ((advancing_teams_per_group > 0))` |
| `tournament_rules_discipline_check` | CHECK | `CHECK (((yellow_cards_for_suspension > 0) AND (suspension_matches > 0)))` |
| `tournament_rules_complaint_check` | CHECK | `CHECK ((complaint_window_hours > 0))` |
| `tournament_rules_rest_check` | CHECK | `CHECK ((minimum_rest_minutes >= 30))` |
| `tournament_rules_duration_check` | CHECK | `CHECK ((match_duration_minutes > 0))` |
| `tournament_rules_forfeit_check` | CHECK | `CHECK (((forfeit_policy)::text = ANY ((ARRAY['ORGANIZER_DECISION'::character varying, 'WALKOVER'::character varying, 'NO_AUTOMATIC_RESULT'::character varying])::text[])))` |
| `tournament_rules_forfeit_score_check` | CHECK | `CHECK (((forfeit_winner_score >= 0) AND (forfeit_loser_score >= 0)))` |
| `tournament_rules_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |
| `tournament_rules_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `tournament_rules_round_legs_check` | CHECK | `CHECK ((round_robin_legs = ANY (ARRAY[1, 2])))` |
| `tournament_rules_group_capacity_check` | CHECK | `CHECK (((max_teams_per_group IS NULL) OR (max_teams_per_group >= 2)))` |
| `tournament_rules_knockout_decision_check` | CHECK | `CHECK (((knockout_decision_method)::text = ANY ((ARRAY['PENALTIES_ONLY'::character varying, 'EXTRA_TIME_THEN_PENALTIES'::character varying])::text[])))` |
| `tournament_rules_extra_time_check` | CHECK | `CHECK (((extra_time_minutes >= 1) AND (extra_time_minutes <= 60)))` |
| `tournament_rules_pitch_count_check` | CHECK | `CHECK (((planned_pitch_count >= 1) AND (planned_pitch_count <= 30)))` |
| `tournament_rules_playable_hours_check` | CHECK | `CHECK (((playable_hours_per_day >= (1)::numeric) AND (playable_hours_per_day <= (24)::numeric)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_rules_pkey ON public.tournament_rules USING btree (tournament_id);
```

#### sfl_tournament.tournament_workflow_state

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `current_step` | `smallint` | Có | `1` |
| `updated_by` | `uuid` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_workflow_state_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |
| `tournament_workflow_state_tournament_id_fkey` | FOREIGN KEY | `FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE` |
| `tournament_workflow_state_current_step_check` | CHECK | `CHECK (((current_step >= 1) AND (current_step <= 8)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_workflow_state_pkey ON public.tournament_workflow_state USING btree (tournament_id);
```

#### sfl_tournament.tournaments

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `name` | `character varying(255)` | Có | — |
| `description` | `text` | Không | — |
| `status` | `character varying(50)` | Có | `'DRAFT'::character varying` |
| `location` | `character varying(255)` | Không | — |
| `organizer_name` | `character varying(255)` | Không | — |
| `organizer_contact_name` | `character varying(255)` | Không | — |
| `organizer_email` | `character varying(255)` | Không | — |
| `organizer_phone` | `character varying(50)` | Không | — |
| `scope` | `character varying(30)` | Có | `'INTER_SCHOOL'::character varying` |
| `football_format` | `smallint` | Có | `7` |
| `competition_format` | `character varying(40)` | Có | `'ROUND_ROBIN'::character varying` |
| `min_teams` | `integer` | Có | `2` |
| `max_teams` | `integer` | Có | `32` |
| `min_players` | `integer` | Có | `7` |
| `max_players_per_team` | `integer` | Có | `25` |
| `start_date` | `date` | Không | — |
| `end_date` | `date` | Không | — |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `allowed_institution_levels` | `text[]` | Có | `ARRAY['UNIVERSITY'::text, 'COLLEGE'::text]` |
| `all_institutions_allowed` | `boolean` | Có | `true` |
| `default_max_teams_per_institution` | `integer` | Không | — |
| `organizing_institution_id` | `uuid` | Không | — |
| `min_goalkeepers` | `integer` | Có | `1` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournaments_dates_check` | CHECK | `CHECK ((((start_date IS NULL) AND (end_date IS NULL)) OR ((start_date IS NOT NULL) AND (end_date IS NOT NULL) AND (start_date <= end_date))))` |
| `tournaments_max_teams_check` | CHECK | `CHECK ((max_teams > 0))` |
| `tournaments_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournaments_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'OPEN_REGISTRATION'::character varying, 'REGISTRATION_CLOSED'::character varying, 'ROSTER_LOCKED'::character varying, 'PREPARING'::character varying, 'IN_PROGRESS'::character varying, 'PAUSED'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying])::text[])))` |
| `tournaments_scope_check` | CHECK | `CHECK (((scope)::text = ANY ((ARRAY['SINGLE_INSTITUTION'::character varying, 'INTER_SCHOOL'::character varying])::text[])))` |
| `tournaments_competition_format_check` | CHECK | `CHECK (((competition_format)::text = ANY ((ARRAY['ROUND_ROBIN'::character varying, 'GROUP_AND_KNOCKOUT'::character varying, 'KNOCKOUT'::character varying])::text[])))` |
| `tournaments_team_limits_check` | CHECK | `CHECK (((min_teams > 0) AND (max_teams >= min_teams)))` |
| `tournaments_player_limits_check` | CHECK | `CHECK (((min_players >= football_format) AND (max_players_per_team >= min_players)))` |
| `tournaments_institution_limit_check` | CHECK | `CHECK (((default_max_teams_per_institution IS NULL) OR (default_max_teams_per_institution > 0)))` |
| `tournaments_institution_levels_check` | CHECK | `CHECK ((allowed_institution_levels <@ ARRAY['UNIVERSITY'::text, 'COLLEGE'::text]))` |
| `tournaments_football_format_check` | CHECK | `CHECK ((football_format = ANY (ARRAY[5, 7, 11])))` |
| `tournaments_min_goalkeepers_check` | CHECK | `CHECK (((min_goalkeepers >= 0) AND (min_goalkeepers <= max_players_per_team)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournaments_pkey ON public.tournaments USING btree (id);
CREATE INDEX idx_tournaments_status ON public.tournaments USING btree (status);
CREATE INDEX idx_tournaments_created_by ON public.tournaments USING btree (created_by);
CREATE INDEX idx_tournaments_organizing_institution ON public.tournaments USING btree (organizing_institution_id);
```

### A.5. sfl_match

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | group-stage-fixture-generation |
| 3 | admin-match-pause-requests |
| 4 | referee-report-approval-gates-official-results |
| 5 | match-event-audit-and-voiding |
| 6 | match-event-discipline-outbox |
| 7 | knockout-bracket-slots |
| 8 | hybrid-group-knockout-qualification |
| 9 | auditable-hybrid-group-lot-draws |
| 10 | audited-match-result-correction-requests |
| 11 | scope-result-correction-requests-by-tournament |
| 12 | audited-forfeit-decisions |
| 13 | precreated-knockout-fixtures-for-scheduling |
| 14 | persisted-match-clock-and-period-state |
| 15 | append-match-report-submission-snapshots |
| 16 | transactional-match-realtime-event-log |
| 17 | persist-hybrid-playoff-placeholder-sources |
| 18 | fixture-draft-publication-workflow |
| 19 | audited-knockout-result-correction-cascade |
| 20 | knockout-third-place-loser-sources |
| 21 | normalized-fixture-stage-round-leg-and-regulation-version |
| 22 | immutable-match-operation-rule-bindings |
| 23 | versioned-match-squads-and-preparation-issues |
| 24 | period-clock-timing-and-interruption-audit |
| 25 | atomic-match-events-and-operation-idempotency |
| 26 | audited-per-kick-shootout-and-stage-results |
| 27 | development-match-scoped-time |
| 28 | atomic-report-final-authority-and-submission-history |
| 29 | canonical-standings-qualification-and-result-discipline-outbox |
| 30 | audited-match-exceptions-and-durable-administrative-delivery |
| 31 | ordered-idempotent-realtime-replay-and-snapshot-cursor |

#### sfl_match.competition_completion_fences

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `request_id` | `uuid` | Có | — |
| `state` | `text` | Có | — |
| `snapshot` | `jsonb` | Có | — |
| `prepared_at` | `timestamp with time zone` | Có | `now()` |
| `completed_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `competition_completion_fences_state_check` | CHECK | `CHECK ((state = ANY (ARRAY['PREPARED'::text, 'COMPLETED'::text])))` |
| `competition_completion_fences_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |
| `competition_completion_fences_request_id_key` | UNIQUE | `UNIQUE (request_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX competition_completion_fences_pkey ON public.competition_completion_fences USING btree (tournament_id);
CREATE UNIQUE INDEX competition_completion_fences_request_id_key ON public.competition_completion_fences USING btree (request_id);
```

#### sfl_match.competition_projection_conflicts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `match_id` | `uuid` | Không | — |
| `conflict_key` | `text` | Có | — |
| `kind` | `text` | Có | — |
| `details` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `resolved_at` | `timestamp with time zone` | Không | — |
| `resolved_by` | `uuid` | Không | — |
| `resolution` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `competition_projection_conflicts_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `competition_projection_conflicts_conflict_key_key` | UNIQUE | `UNIQUE (conflict_key)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX competition_projection_conflicts_pkey ON public.competition_projection_conflicts USING btree (id);
CREATE UNIQUE INDEX competition_projection_conflicts_conflict_key_key ON public.competition_projection_conflicts USING btree (conflict_key);
```

#### sfl_match.lineups

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `position` | `character varying(50)` | Không | — |
| `jersey_number` | `integer` | Không | — |
| `is_starting` | `boolean` | Có | `true` |
| `confirmed_by` | `uuid` | Không | — |
| `confirmed_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `lineups_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `lineups_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |
| `lineups_jersey_check` | CHECK | `CHECK (((jersey_number IS NULL) OR (jersey_number > 0)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX lineups_pkey ON public.lineups USING btree (id);
CREATE INDEX idx_lineups_match ON public.lineups USING btree (match_id);
CREATE INDEX idx_lineups_team ON public.lineups USING btree (team_id);
CREATE INDEX idx_lineups_player ON public.lineups USING btree (player_id);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.lineups FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_administrative_cases

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `kind` | `text` | Có | — |
| `description` | `text` | Có | — |
| `evidence` | `text` | Không | — |
| `reported_by` | `uuid` | Có | — |
| `version` | `integer` | Có | `1` |
| `resolved_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_administrative_cases_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_administrative_cases_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_administrative_cases_pkey ON public.match_administrative_cases USING btree (id);
CREATE INDEX match_administrative_cases_match_id_resolved_at_idx ON public.match_administrative_cases USING btree (match_id, resolved_at);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_administrative_cases FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_administrative_decisions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `request_id` | `uuid` | Có | — |
| `case_id` | `uuid` | Có | — |
| `match_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `action` | `text` | Có | — |
| `basis` | `text` | Có | — |
| `reason` | `text` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `before_snapshot` | `jsonb` | Có | — |
| `after_snapshot` | `jsonb` | Có | — |
| `rule_snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_administrative_decisions_case_id_fkey` | FOREIGN KEY | `FOREIGN KEY (case_id) REFERENCES match_administrative_cases(id)` |
| `match_administrative_decisions_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |
| `match_administrative_decisions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_administrative_decisions_request_id_key` | UNIQUE | `UNIQUE (request_id)` |
| `match_administrative_decisions_match_id_revision_key` | UNIQUE | `UNIQUE (match_id, revision)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_administrative_decisions_pkey ON public.match_administrative_decisions USING btree (id);
CREATE UNIQUE INDEX match_administrative_decisions_request_id_key ON public.match_administrative_decisions USING btree (request_id);
CREATE UNIQUE INDEX match_administrative_decisions_match_id_revision_key ON public.match_administrative_decisions USING btree (match_id, revision);
```

Triggers:

```sql
CREATE TRIGGER protect_match_administrative_history BEFORE DELETE OR UPDATE ON public.match_administrative_decisions FOR EACH ROW EXECUTE FUNCTION protect_match_administrative_history();
```

Functions được tham chiếu: `protect_match_administrative_history`.

#### sfl_match.match_administrative_outbox

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_administrative_outbox_id_seq'::regclass)` |
| `decision_id` | `uuid` | Có | — |
| `target` | `text` | Có | — |
| `payload` | `jsonb` | Có | — |
| `attempts` | `integer` | Có | `0` |
| `next_attempt_at` | `timestamp with time zone` | Có | `now()` |
| `completed_at` | `timestamp with time zone` | Không | — |
| `error_code` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_administrative_outbox_target_check` | CHECK | `CHECK ((target = ANY (ARRAY['SCHEDULING'::text, 'NOTIFICATION'::text])))` |
| `match_administrative_outbox_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_administrative_outbox_decision_id_target_key` | UNIQUE | `UNIQUE (decision_id, target)` |
| `match_administrative_outbox_decision_id_fkey` | FOREIGN KEY | `FOREIGN KEY (decision_id) REFERENCES match_administrative_decisions(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_administrative_outbox_pkey ON public.match_administrative_outbox USING btree (id);
CREATE UNIQUE INDEX match_administrative_outbox_decision_id_target_key ON public.match_administrative_outbox USING btree (decision_id, target);
CREATE INDEX match_administrative_outbox_next_attempt_at_idx ON public.match_administrative_outbox USING btree (next_attempt_at) WHERE (completed_at IS NULL);
```

#### sfl_match.match_bracket_qualification_sources

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `slot_id` | `uuid` | Có | — |
| `draw_version_id` | `uuid` | Có | — |
| `side` | `character varying(4)` | Có | — |
| `group_id` | `uuid` | Có | — |
| `group_rank` | `smallint` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_bracket_qualification_sources_side_check` | CHECK | `CHECK (((side)::text = ANY ((ARRAY['HOME'::character varying, 'AWAY'::character varying])::text[])))` |
| `match_bracket_qualification_sources_group_rank_check` | CHECK | `CHECK ((group_rank > 0))` |
| `match_bracket_qualification_sources_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_bracket_qualification_source_side_unique` | UNIQUE | `UNIQUE (slot_id, side)` |
| `match_bracket_qualification_seed_unique` | UNIQUE | `UNIQUE (draw_version_id, group_id, group_rank)` |
| `match_bracket_qualification_sources_slot_id_fkey` | FOREIGN KEY | `FOREIGN KEY (slot_id) REFERENCES match_bracket_slots(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_bracket_qualification_sources_pkey ON public.match_bracket_qualification_sources USING btree (id);
CREATE UNIQUE INDEX match_bracket_qualification_source_side_unique ON public.match_bracket_qualification_sources USING btree (slot_id, side);
CREATE UNIQUE INDEX match_bracket_qualification_seed_unique ON public.match_bracket_qualification_sources USING btree (draw_version_id, group_id, group_rank);
CREATE INDEX idx_match_bracket_qualification_slot ON public.match_bracket_qualification_sources USING btree (draw_version_id, slot_id);
```

#### sfl_match.match_bracket_slots

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `draw_version_id` | `uuid` | Có | — |
| `round_number` | `smallint` | Có | — |
| `position` | `smallint` | Có | — |
| `home_team_id` | `uuid` | Không | — |
| `away_team_id` | `uuid` | Không | — |
| `home_source_slot_id` | `uuid` | Không | — |
| `away_source_slot_id` | `uuid` | Không | — |
| `home_resolved` | `boolean` | Có | `false` |
| `away_resolved` | `boolean` | Có | `false` |
| `winner_team_id` | `uuid` | Không | — |
| `match_id` | `uuid` | Không | — |
| `status` | `character varying(20)` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `slot_type` | `character varying(20)` | Có | `'STANDARD'::character varying` |
| `home_source_outcome` | `character varying(10)` | Có | `'WINNER'::character varying` |
| `away_source_outcome` | `character varying(10)` | Có | `'WINNER'::character varying` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_bracket_slots_round_number_check` | CHECK | `CHECK ((round_number > 0))` |
| `match_bracket_slots_position_check` | CHECK | `CHECK (("position" > 0))` |
| `match_bracket_slots_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['WAITING'::character varying, 'READY'::character varying, 'BYE'::character varying, 'COMPLETED'::character varying])::text[])))` |
| `match_bracket_different_teams` | CHECK | `CHECK (((home_team_id IS NULL) OR (away_team_id IS NULL) OR (home_team_id <> away_team_id)))` |
| `match_bracket_slots_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_bracket_slots_match_id_key` | UNIQUE | `UNIQUE (match_id)` |
| `match_bracket_slot_unique` | UNIQUE | `UNIQUE (draw_version_id, round_number, "position")` |
| `match_bracket_slots_home_source_slot_id_fkey` | FOREIGN KEY | `FOREIGN KEY (home_source_slot_id) REFERENCES match_bracket_slots(id) ON DELETE RESTRICT` |
| `match_bracket_slots_away_source_slot_id_fkey` | FOREIGN KEY | `FOREIGN KEY (away_source_slot_id) REFERENCES match_bracket_slots(id) ON DELETE RESTRICT` |
| `match_bracket_slots_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT` |
| `match_bracket_slot_type_check` | CHECK | `CHECK (((slot_type)::text = ANY ((ARRAY['STANDARD'::character varying, 'THIRD_PLACE'::character varying])::text[])))` |
| `match_bracket_home_source_outcome_check` | CHECK | `CHECK (((home_source_outcome)::text = ANY ((ARRAY['WINNER'::character varying, 'LOSER'::character varying])::text[])))` |
| `match_bracket_away_source_outcome_check` | CHECK | `CHECK (((away_source_outcome)::text = ANY ((ARRAY['WINNER'::character varying, 'LOSER'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_bracket_slots_pkey ON public.match_bracket_slots USING btree (id);
CREATE UNIQUE INDEX match_bracket_slots_match_id_key ON public.match_bracket_slots USING btree (match_id);
CREATE UNIQUE INDEX match_bracket_slot_unique ON public.match_bracket_slots USING btree (draw_version_id, round_number, "position");
CREATE INDEX idx_match_bracket_tournament_round ON public.match_bracket_slots USING btree (tournament_id, draw_version_id, round_number, "position");
```

#### sfl_match.match_clock_action_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_clock_action_history_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `action` | `character varying(40)` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `before_snapshot` | `jsonb` | Có | — |
| `after_snapshot` | `jsonb` | Có | — |
| `occurred_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_clock_action_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_clock_action_history_match_id_version_key` | UNIQUE | `UNIQUE (match_id, version)` |
| `match_clock_action_history_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_clock_action_history_pkey ON public.match_clock_action_history USING btree (id);
CREATE UNIQUE INDEX match_clock_action_history_match_id_version_key ON public.match_clock_action_history USING btree (match_id, version);
```

Triggers:

```sql
CREATE TRIGGER protect_match_clock_action_history BEFORE DELETE OR UPDATE ON public.match_clock_action_history FOR EACH ROW EXECUTE FUNCTION protect_match_clock_action_history();
```

Functions được tham chiếu: `protect_match_clock_action_history`.

#### sfl_match.match_clock_states

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `phase` | `character varying(32)` | Có | `'NOT_STARTED'::character varying` |
| `elapsed_seconds` | `integer` | Có | `0` |
| `total_elapsed_seconds` | `integer` | Có | `0` |
| `is_running` | `boolean` | Có | `false` |
| `started_at` | `timestamp with time zone` | Không | — |
| `updated_by` | `uuid` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `version` | `integer` | Có | `0` |
| `phase_started_at` | `timestamp with time zone` | Không | — |
| `actual_started_at` | `timestamp with time zone` | Không | — |
| `actual_ended_at` | `timestamp with time zone` | Không | — |
| `elapsed_milliseconds` | `bigint` | Không | — |
| `total_elapsed_milliseconds` | `bigint` | Không | — |
| `added_time_seconds` | `integer` | Có | `0` |
| `interruption_kind` | `character varying(30)` | Không | — |
| `interruption_reason` | `text` | Không | — |
| `timing_model_version` | `integer` | Có | `0` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_clock_states_phase_check` | CHECK | `CHECK (((phase)::text = ANY ((ARRAY['NOT_STARTED'::character varying, 'FIRST_HALF'::character varying, 'HALF_TIME'::character varying, 'SECOND_HALF'::character varying, 'REGULATION_COMPLETE'::character varying, 'EXTRA_TIME_FIRST_HALF'::character varying, 'EXTRA_TIME_HALF_TIME'::character varying, 'EXTRA_TIME_SECOND_HALF'::character varying, 'EXTRA_TIME_COMPLETE'::character varying, 'PENALTIES'::character varying, 'ENDED'::character varying])::text[])))` |
| `match_clock_states_elapsed_seconds_check` | CHECK | `CHECK ((elapsed_seconds >= 0))` |
| `match_clock_states_total_elapsed_seconds_check` | CHECK | `CHECK ((total_elapsed_seconds >= 0))` |
| `match_clock_states_version_check` | CHECK | `CHECK ((version >= 0))` |
| `match_clock_running_started_check` | CHECK | `CHECK (((is_running AND (started_at IS NOT NULL)) OR ((NOT is_running) AND (started_at IS NULL))))` |
| `match_clock_states_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id)` |
| `match_clock_states_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |
| `match_clock_states_added_time_seconds_check` | CHECK | `CHECK ((added_time_seconds >= 0))` |
| `match_clock_states_interruption_kind_check` | CHECK | `CHECK (((interruption_kind)::text = ANY ((ARRAY['CLOCK_STOP'::character varying, 'PLAY_SUSPENDED'::character varying, 'POSTPONED'::character varying, 'ABANDONED'::character varying, 'CANCELLED'::character varying])::text[])))` |
| `match_clock_states_timing_model_version_check` | CHECK | `CHECK ((timing_model_version = ANY (ARRAY[0, 1])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_clock_states_pkey ON public.match_clock_states USING btree (match_id);
CREATE INDEX idx_match_clock_running ON public.match_clock_states USING btree (is_running, updated_at DESC);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_clock_states FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_demo_time_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_demo_time_history_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `action` | `text` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `before_state` | `jsonb` | Không | — |
| `after_state` | `jsonb` | Có | — |
| `real_time` | `timestamp with time zone` | Có | — |
| `effective_time` | `timestamp with time zone` | Có | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_demo_time_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_demo_time_history_match_id_revision_key` | UNIQUE | `UNIQUE (match_id, revision)` |
| `match_demo_time_history_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_demo_time_history_pkey ON public.match_demo_time_history USING btree (id);
CREATE UNIQUE INDEX match_demo_time_history_match_id_revision_key ON public.match_demo_time_history USING btree (match_id, revision);
```

Triggers:

```sql
CREATE TRIGGER protect_match_demo_time_history BEFORE DELETE OR UPDATE ON public.match_demo_time_history FOR EACH ROW EXECUTE FUNCTION protect_match_demo_time_history();
```

Functions được tham chiếu: `protect_match_demo_time_history`.

#### sfl_match.match_demo_times

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `enabled` | `boolean` | Có | — |
| `offset_milliseconds` | `bigint` | Có | `0` |
| `revision` | `integer` | Có | — |
| `updated_by` | `uuid` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_demo_times_offset_milliseconds_check` | CHECK | `CHECK ((offset_milliseconds >= 0))` |
| `match_demo_times_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `match_demo_times_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id)` |
| `match_demo_times_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_demo_times_pkey ON public.match_demo_times USING btree (match_id);
```

#### sfl_match.match_event_discipline_outbox

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `event_id` | `uuid` | Có | — |
| `action` | `character varying(20)` | Có | — |
| `payload` | `jsonb` | Có | — |
| `attempts` | `integer` | Có | `0` |
| `available_at` | `timestamp with time zone` | Có | `now()` |
| `claimed_until` | `timestamp with time zone` | Không | — |
| `processed_at` | `timestamp with time zone` | Không | — |
| `last_error` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `deduplication_key` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_event_discipline_outbox_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_event_discipline_outbox_event_action_unique` | UNIQUE | `UNIQUE (event_id, action)` |
| `match_event_discipline_outbox_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['ISSUE_CARD'::character varying, 'VOID_CARD'::character varying, 'RECONCILE_RESULT'::character varying])::text[])))` |
| `match_event_discipline_outbox_deduplication_key_key` | UNIQUE | `UNIQUE (deduplication_key)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_event_discipline_outbox_pkey ON public.match_event_discipline_outbox USING btree (id);
CREATE UNIQUE INDEX match_event_discipline_outbox_event_action_unique ON public.match_event_discipline_outbox USING btree (event_id, action);
CREATE INDEX idx_match_event_discipline_outbox_pending ON public.match_event_discipline_outbox USING btree (available_at, created_at) WHERE (processed_at IS NULL);
CREATE UNIQUE INDEX match_event_discipline_outbox_deduplication_key_key ON public.match_event_discipline_outbox USING btree (deduplication_key);
```

#### sfl_match.match_event_history

Số dòng đọc được: **1**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `event_id` | `uuid` | Có | — |
| `match_id` | `uuid` | Có | — |
| `action` | `character varying(20)` | Có | — |
| `event_snapshot` | `jsonb` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `occurred_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_event_history_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['CREATED'::character varying, 'VOIDED'::character varying])::text[])))` |
| `match_event_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_event_history_pkey ON public.match_event_history USING btree (id);
CREATE INDEX idx_match_event_history_event_date ON public.match_event_history USING btree (event_id, occurred_at DESC);
```

Triggers:

```sql
CREATE TRIGGER protect_match_event_history BEFORE DELETE OR UPDATE ON public.match_event_history FOR EACH ROW EXECUTE FUNCTION protect_match_event_history();
```

Functions được tham chiếu: `protect_match_event_history`.

#### sfl_match.match_events

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Không | — |
| `event_type` | `character varying(50)` | Có | — |
| `minute` | `integer` | Không | — |
| `description` | `text` | Không | — |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `voided_at` | `timestamp with time zone` | Không | — |
| `voided_by` | `uuid` | Không | — |
| `void_reason` | `text` | Không | — |
| `phase` | `character varying(40)` | Không | — |
| `period_elapsed_seconds` | `integer` | Không | — |
| `added_time_seconds` | `integer` | Không | — |
| `event_sequence` | `bigint` | Có | `nextval('match_events_event_sequence_seq'::regclass)` |
| `operation_id` | `uuid` | Không | — |
| `request_hash` | `text` | Không | — |
| `substitution_id` | `uuid` | Không | — |
| `related_player_id` | `uuid` | Không | — |
| `opportunity_id` | `uuid` | Không | — |
| `revision` | `integer` | Có | `1` |
| `supersedes_event_id` | `uuid` | Không | — |
| `logical_sequence` | `bigint` | Không | — |
| `visibility` | `character varying(20)` | Có | `'PUBLIC'::character varying` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_events_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_events_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |
| `match_events_period_elapsed_seconds_check` | CHECK | `CHECK ((period_elapsed_seconds >= 0))` |
| `match_events_added_time_seconds_check` | CHECK | `CHECK ((added_time_seconds >= 0))` |
| `match_events_minute_check` | CHECK | `CHECK (((minute IS NULL) OR (minute >= 0)))` |
| `match_events_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `match_events_supersedes_event_id_fkey` | FOREIGN KEY | `FOREIGN KEY (supersedes_event_id) REFERENCES match_events(id)` |
| `match_events_visibility_check` | CHECK | `CHECK (((visibility)::text = ANY ((ARRAY['PUBLIC'::character varying, 'CREW'::character varying])::text[])))` |
| `match_events_type_check` | CHECK | `CHECK (((event_type)::text = ANY ((ARRAY['GOAL'::character varying, 'PENALTY_GOAL'::character varying, 'OWN_GOAL'::character varying, 'YELLOW_CARD'::character varying, 'SECOND_YELLOW_CARD'::character varying, 'RED_CARD'::character varying, 'SUBSTITUTION_OUT'::character varying, 'SUBSTITUTION_IN'::character varying, 'INJURY'::character varying, 'PLAYER_LEAVE'::character varying, 'PLAYER_RETURN'::character varying, 'REPLACEMENT_IN'::character varying, 'INCIDENT'::character varying])::text[])))` |
| `match_events_phase_check` | CHECK | `CHECK (((phase)::text = ANY ((ARRAY['NOT_STARTED'::character varying, 'FIRST_HALF'::character varying, 'HALF_TIME'::character varying, 'SECOND_HALF'::character varying, 'REGULATION_COMPLETE'::character varying, 'EXTRA_TIME_FIRST_HALF'::character varying, 'EXTRA_TIME_HALF_TIME'::character varying, 'EXTRA_TIME_SECOND_HALF'::character varying, 'EXTRA_TIME_COMPLETE'::character varying, 'PENALTIES'::character varying, 'ENDED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_events_pkey ON public.match_events USING btree (id);
CREATE INDEX idx_match_events_match ON public.match_events USING btree (match_id);
CREATE INDEX idx_match_events_team ON public.match_events USING btree (team_id);
CREATE INDEX idx_match_events_player ON public.match_events USING btree (player_id);
CREATE INDEX idx_match_events_type ON public.match_events USING btree (event_type);
CREATE UNIQUE INDEX match_events_sequence ON public.match_events USING btree (event_sequence);
CREATE UNIQUE INDEX match_event_operation_once ON public.match_events USING btree (match_id, operation_id, event_type) WHERE (operation_id IS NOT NULL);
CREATE INDEX match_event_substitution ON public.match_events USING btree (substitution_id) WHERE (substitution_id IS NOT NULL);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_events FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_fixture_generations

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `draw_version_id` | `uuid` | Có | — |
| `legs` | `smallint` | Có | — |
| `generated_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `stage` | `character varying(20)` | Có | `'GROUP'::character varying` |
| `publication_status` | `character varying(20)` | Có | `'PUBLISHED'::character varying` |
| `published_by` | `uuid` | Không | — |
| `published_at` | `timestamp with time zone` | Không | — |
| `regulation_version` | `integer` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_fixture_generations_legs_check` | CHECK | `CHECK ((legs = ANY (ARRAY[1, 2])))` |
| `match_fixture_generations_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_fixture_generations_stage_check` | CHECK | `CHECK (((stage)::text = ANY ((ARRAY['GROUP'::character varying, 'KNOCKOUT'::character varying])::text[])))` |
| `match_fixture_generations_publication_status_check` | CHECK | `CHECK (((publication_status)::text = ANY ((ARRAY['DRAFT'::character varying, 'PUBLISHED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_fixture_generations_pkey ON public.match_fixture_generations USING btree (id);
CREATE UNIQUE INDEX idx_match_fixture_generation_stage ON public.match_fixture_generations USING btree (draw_version_id, stage);
CREATE INDEX idx_match_fixture_generation_publication ON public.match_fixture_generations USING btree (tournament_id, publication_status, created_at DESC);
```

#### sfl_match.match_forfeit_decisions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `forfeiting_team_id` | `uuid` | Có | — |
| `winner_team_id` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `policy` | `character varying(40)` | Có | — |
| `home_score` | `integer` | Có | — |
| `away_score` | `integer` | Có | — |
| `decided_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_forfeit_decisions_policy_check` | CHECK | `CHECK (((policy)::text = ANY ((ARRAY['WALKOVER'::character varying, 'ORGANIZER_DECISION'::character varying])::text[])))` |
| `match_forfeit_decisions_home_score_check` | CHECK | `CHECK ((home_score >= 0))` |
| `match_forfeit_decisions_away_score_check` | CHECK | `CHECK ((away_score >= 0))` |
| `match_forfeit_decisions_check` | CHECK | `CHECK ((winner_team_id <> forfeiting_team_id))` |
| `match_forfeit_decisions_check1` | CHECK | `CHECK ((home_score <> away_score))` |
| `match_forfeit_decisions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_forfeit_decisions_match_id_key` | UNIQUE | `UNIQUE (match_id)` |
| `match_forfeit_decisions_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_forfeit_decisions_pkey ON public.match_forfeit_decisions USING btree (id);
CREATE UNIQUE INDEX match_forfeit_decisions_match_id_key ON public.match_forfeit_decisions USING btree (match_id);
CREATE INDEX idx_match_forfeit_tournament_created ON public.match_forfeit_decisions USING btree (tournament_id, created_at DESC);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_forfeit_decisions FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_group_lot_draws

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `draw_version_id` | `uuid` | Có | — |
| `group_id` | `uuid` | Có | — |
| `tie_key` | `text` | Có | — |
| `tied_team_ids` | `uuid[]` | Có | — |
| `drawn_order` | `uuid[]` | Có | — |
| `witness_name` | `text` | Có | — |
| `reason` | `text` | Có | — |
| `drawn_by` | `uuid` | Có | — |
| `drawn_at` | `timestamp with time zone` | Có | `now()` |
| `result_signature` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_group_lot_draws_witness_name_check` | CHECK | `CHECK (((length(TRIM(BOTH FROM witness_name)) >= 2) AND (length(TRIM(BOTH FROM witness_name)) <= 120)))` |
| `match_group_lot_draws_reason_check` | CHECK | `CHECK (((length(TRIM(BOTH FROM reason)) >= 10) AND (length(TRIM(BOTH FROM reason)) <= 1000)))` |
| `match_group_lot_draws_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_group_lot_draw_unique` | UNIQUE | `UNIQUE (draw_version_id, group_id, tie_key, result_signature)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_group_lot_draws_pkey ON public.match_group_lot_draws USING btree (id);
CREATE INDEX idx_match_group_lot_draws_tournament ON public.match_group_lot_draws USING btree (tournament_id, draw_version_id, group_id, drawn_at);
CREATE UNIQUE INDEX match_group_lot_draw_unique ON public.match_group_lot_draws USING btree (draw_version_id, group_id, tie_key, result_signature);
```

#### sfl_match.match_knockout_qualifications

Số dòng đọc được: **14**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `draw_version_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `group_id` | `uuid` | Có | — |
| `group_rank` | `smallint` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_knockout_qualifications_group_rank_check` | CHECK | `CHECK ((group_rank > 0))` |
| `match_knockout_qualifications_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_knockout_qualification_unique` | UNIQUE | `UNIQUE (draw_version_id, team_id)` |
| `match_knockout_group_rank_unique` | UNIQUE | `UNIQUE (draw_version_id, group_id, group_rank)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_knockout_qualifications_pkey ON public.match_knockout_qualifications USING btree (id);
CREATE UNIQUE INDEX match_knockout_qualification_unique ON public.match_knockout_qualifications USING btree (draw_version_id, team_id);
CREATE UNIQUE INDEX match_knockout_group_rank_unique ON public.match_knockout_qualifications USING btree (draw_version_id, group_id, group_rank);
CREATE INDEX idx_match_knockout_qualifications_tournament ON public.match_knockout_qualifications USING btree (tournament_id, draw_version_id, group_id, group_rank);
```

#### sfl_match.match_operation_rule_bindings

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `supplement_id` | `uuid` | Có | — |
| `source` | `jsonb` | Có | — |
| `reason` | `text` | Có | — |
| `applied_by` | `uuid` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_operation_rule_bindings_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `match_operation_rule_bindings_source_check` | CHECK | `CHECK ((jsonb_typeof(source) = 'object'::text))` |
| `match_operation_rule_bindings_reason_check` | CHECK | `CHECK ((length(TRIM(BOTH FROM reason)) > 0))` |
| `match_operation_rule_bindings_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id, revision)` |
| `match_operation_rule_bindings_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_operation_rule_bindings_pkey ON public.match_operation_rule_bindings USING btree (match_id, revision);
```

Triggers:

```sql
CREATE TRIGGER protect_match_rule_binding BEFORE DELETE OR UPDATE ON public.match_operation_rule_bindings FOR EACH ROW EXECUTE FUNCTION protect_match_operation_rule_binding();
```

Functions được tham chiếu: `protect_match_operation_rule_binding`.

#### sfl_match.match_pause_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `reason` | `text` | Có | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `review_note` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_pause_requests_reason_check` | CHECK | `CHECK (((length(TRIM(BOTH FROM reason)) >= 1) AND (length(TRIM(BOTH FROM reason)) <= 2000)))` |
| `match_pause_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `match_pause_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_pause_requests_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_pause_requests_pkey ON public.match_pause_requests USING btree (id);
CREATE INDEX idx_match_pause_requests_match_created ON public.match_pause_requests USING btree (match_id, created_at DESC);
CREATE UNIQUE INDEX idx_match_pause_requests_one_pending ON public.match_pause_requests USING btree (match_id) WHERE ((status)::text = 'PENDING'::text);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_pause_requests FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_preparation_issues

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Không | — |
| `kind` | `character varying(40)` | Có | — |
| `description` | `text` | Có | — |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `resolved_by` | `uuid` | Không | — |
| `resolved_at` | `timestamp with time zone` | Không | — |
| `resolution` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_preparation_issues_kind_check` | CHECK | `CHECK (((kind)::text = ANY ((ARRAY['TEAM_ABSENT'::character varying, 'INSUFFICIENT_PLAYERS'::character varying, 'INELIGIBLE_PLAYER'::character varying, 'VENUE_UNSAFE'::character varying, 'OTHER'::character varying])::text[])))` |
| `match_preparation_issues_description_check` | CHECK | `CHECK ((length(TRIM(BOTH FROM description)) > 0))` |
| `match_preparation_issues_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_preparation_issues_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_preparation_issues_pkey ON public.match_preparation_issues USING btree (id);
```

#### sfl_match.match_realtime_events

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_realtime_events_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `event_type` | `character varying(64)` | Có | — |
| `occurred_at` | `timestamp with time zone` | Có | `now()` |
| `source_system` | `character varying(30)` | Không | — |
| `source_event_id` | `bigint` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_realtime_events_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_realtime_events_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_realtime_events_pkey ON public.match_realtime_events USING btree (id);
CREATE INDEX idx_match_realtime_events_match_id ON public.match_realtime_events USING btree (match_id, id);
CREATE INDEX idx_match_realtime_events_occurred_at ON public.match_realtime_events USING btree (occurred_at);
CREATE UNIQUE INDEX match_realtime_source_once ON public.match_realtime_events USING btree (source_system, source_event_id) WHERE ((source_system IS NOT NULL) AND (source_event_id IS NOT NULL));
```

#### sfl_match.match_replay_attempts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `decision_id` | `uuid` | Có | — |
| `snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_replay_attempts_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_replay_attempts_decision_id_key` | UNIQUE | `UNIQUE (decision_id)` |
| `match_replay_attempts_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |
| `match_replay_attempts_decision_id_fkey` | FOREIGN KEY | `FOREIGN KEY (decision_id) REFERENCES match_administrative_decisions(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_replay_attempts_pkey ON public.match_replay_attempts USING btree (id);
CREATE UNIQUE INDEX match_replay_attempts_decision_id_key ON public.match_replay_attempts USING btree (decision_id);
```

Triggers:

```sql
CREATE TRIGGER protect_match_replay_history BEFORE DELETE OR UPDATE ON public.match_replay_attempts FOR EACH ROW EXECUTE FUNCTION protect_match_administrative_history();
```

Functions được tham chiếu: `protect_match_administrative_history`.

#### sfl_match.match_report_operations

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `operation_id` | `uuid` | Có | — |
| `request_hash` | `text` | Có | — |
| `response` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_report_operations_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id, actor_id, operation_id)` |
| `match_report_operations_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_report_operations_pkey ON public.match_report_operations USING btree (match_id, actor_id, operation_id);
```

Triggers:

```sql
CREATE TRIGGER protect_match_report_operations BEFORE DELETE OR UPDATE ON public.match_report_operations FOR EACH ROW EXECUTE FUNCTION protect_match_report_history();
```

Functions được tham chiếu: `protect_match_report_history`.

#### sfl_match.match_report_reviews

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `report_id` | `uuid` | Có | — |
| `status` | `character varying(20)` | Có | — |
| `review_note` | `text` | Không | — |
| `reviewed_by` | `uuid` | Có | — |
| `reviewed_at` | `timestamp with time zone` | Có | `now()` |
| `report_version` | `integer` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_report_reviews_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'REVISION_REQUIRED'::character varying])::text[])))` |
| `match_report_reviews_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_report_reviews_report_id_fkey` | FOREIGN KEY | `FOREIGN KEY (report_id) REFERENCES match_reports(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_report_reviews_pkey ON public.match_report_reviews USING btree (id);
CREATE INDEX idx_match_report_reviews_report_date ON public.match_report_reviews USING btree (report_id, reviewed_at DESC);
```

Triggers:

```sql
CREATE TRIGGER protect_match_report_reviews BEFORE DELETE OR UPDATE ON public.match_report_reviews FOR EACH ROW EXECUTE FUNCTION protect_match_report_history();
```

Functions được tham chiếu: `protect_match_report_history`.

#### sfl_match.match_reports

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `referee_id` | `uuid` | Có | — |
| `home_captain_id` | `uuid` | Không | — |
| `away_captain_id` | `uuid` | Không | — |
| `home_score_at_half_time` | `integer` | Không | — |
| `away_score_at_half_time` | `integer` | Không | — |
| `attendance` | `integer` | Không | — |
| `weather` | `character varying(100)` | Không | — |
| `notes` | `text` | Không | — |
| `submitted_by` | `uuid` | Có | — |
| `submitted_at` | `timestamp with time zone` | Có | `now()` |
| `verified_by` | `uuid` | Không | — |
| `verified_at` | `timestamp with time zone` | Không | — |
| `status` | `character varying(50)` | Có | `'PENDING'::character varying` |
| `review_note` | `text` | Không | — |
| `submission_snapshots` | `jsonb` | Có | `'[]'::jsonb` |
| `version` | `integer` | Có | `1` |
| `draft` | `jsonb` | Không | — |
| `requires_organizer_review` | `boolean` | Có | `true` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_reports_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_reports_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |
| `match_reports_submission_snapshots_array` | CHECK | `CHECK ((jsonb_typeof(submission_snapshots) = 'array'::text))` |
| `match_reports_version_check` | CHECK | `CHECK ((version > 0))` |
| `match_reports_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'REVISION_REQUIRED'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_reports_pkey ON public.match_reports USING btree (id);
CREATE INDEX idx_match_reports_match ON public.match_reports USING btree (match_id);
CREATE INDEX idx_match_reports_status ON public.match_reports USING btree (status);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_reports FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
CREATE TRIGGER protect_match_report_submissions BEFORE UPDATE ON public.match_reports FOR EACH ROW EXECUTE FUNCTION protect_match_report_history();
```

Functions được tham chiếu: `guard_competition_completion`, `protect_match_report_history`.

#### sfl_match.match_result_correction_requests

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `original_result` | `jsonb` | Có | — |
| `proposed_result` | `jsonb` | Có | — |
| `reason` | `text` | Có | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `review_reason` | `text` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `tournament_id` | `uuid` | Có | — |
| `cascade_snapshot` | `jsonb` | Có | `'[]'::jsonb` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_result_correction_requests_reason_check` | CHECK | `CHECK (((length(TRIM(BOTH FROM reason)) >= 10) AND (length(TRIM(BOTH FROM reason)) <= 2000)))` |
| `match_result_correction_requests_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `match_result_correction_requests_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_result_correction_requests_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_result_correction_requests_pkey ON public.match_result_correction_requests USING btree (id);
CREATE INDEX idx_result_correction_match_created ON public.match_result_correction_requests USING btree (match_id, created_at DESC);
CREATE UNIQUE INDEX idx_result_correction_one_pending ON public.match_result_correction_requests USING btree (match_id) WHERE ((status)::text = 'PENDING'::text);
CREATE INDEX idx_result_correction_tournament_status ON public.match_result_correction_requests USING btree (tournament_id, status, created_at DESC);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_result_correction_requests FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_results

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `home_score` | `integer` | Có | `0` |
| `away_score` | `integer` | Có | `0` |
| `home_extra_time_score` | `integer` | Không | — |
| `away_extra_time_score` | `integer` | Không | — |
| `home_penalty_score` | `integer` | Không | — |
| `away_penalty_score` | `integer` | Không | — |
| `recorded_by` | `uuid` | Có | — |
| `recorded_at` | `timestamp with time zone` | Có | `now()` |
| `notes` | `text` | Không | — |
| `status` | `character varying(20)` | Có | `'APPROVED'::character varying` |
| `score_source` | `text` | Không | — |
| `winner_team_id` | `uuid` | Không | — |
| `finished_at` | `timestamp with time zone` | Không | — |
| `result_origin` | `character varying(30)` | Có | `'FIELD'::character varying` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_results_scores_check` | CHECK | `CHECK (((home_score >= 0) AND (away_score >= 0)))` |
| `match_results_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_results_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE` |
| `match_results_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `match_result_score_source_check` | CHECK | `CHECK (((score_source IS NULL) OR (score_source = 'EVENTS_V1'::text)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_results_pkey ON public.match_results USING btree (id);
CREATE INDEX idx_match_results_match ON public.match_results USING btree (match_id);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_results FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.match_shootout_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_shootout_history_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `operation_id` | `uuid` | Có | — |
| `request_hash` | `text` | Có | — |
| `action` | `text` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `before_snapshot` | `jsonb` | Không | — |
| `after_snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_shootout_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_shootout_history_match_id_version_key` | UNIQUE | `UNIQUE (match_id, version)` |
| `match_shootout_history_match_id_operation_id_key` | UNIQUE | `UNIQUE (match_id, operation_id)` |
| `match_shootout_history_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_shootout_history_pkey ON public.match_shootout_history USING btree (id);
CREATE UNIQUE INDEX match_shootout_history_match_id_version_key ON public.match_shootout_history USING btree (match_id, version);
CREATE UNIQUE INDEX match_shootout_history_match_id_operation_id_key ON public.match_shootout_history USING btree (match_id, operation_id);
```

Triggers:

```sql
CREATE TRIGGER protect_match_shootout_history BEFORE DELETE OR UPDATE ON public.match_shootout_history FOR EACH ROW EXECUTE FUNCTION protect_match_shootout_history();
```

Functions được tham chiếu: `protect_match_shootout_history`.

#### sfl_match.match_shootouts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `version` | `integer` | Có | — |
| `state` | `jsonb` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `updated_by` | `uuid` | Có | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_shootouts_version_check` | CHECK | `CHECK ((version > 0))` |
| `match_shootouts_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id)` |
| `match_shootouts_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_shootouts_pkey ON public.match_shootouts USING btree (match_id);
```

#### sfl_match.match_squad_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('match_squad_history_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Không | — |
| `revision` | `integer` | Có | — |
| `action` | `character varying(40)` | Có | — |
| `actor_id` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_squad_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `match_squad_history_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_squad_history_pkey ON public.match_squad_history USING btree (id);
CREATE INDEX match_squad_history_match ON public.match_squad_history USING btree (match_id, id);
```

Triggers:

```sql
CREATE TRIGGER protect_match_squad_history BEFORE DELETE OR UPDATE ON public.match_squad_history FOR EACH ROW EXECUTE FUNCTION protect_match_squad_history();
```

Functions được tham chiếu: `protect_match_squad_history`.

#### sfl_match.match_squads

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `match_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `status` | `character varying(30)` | Có | — |
| `submitted_by` | `uuid` | Không | — |
| `submitted_at` | `timestamp with time zone` | Không | — |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `roster_revision` | `text` | Không | — |
| `rules_revision` | `text` | Không | — |
| `note` | `text` | Không | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_squads_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `match_squads_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SUBMITTED'::character varying, 'CHANGES_REQUESTED'::character varying])::text[])))` |
| `match_squads_pkey` | PRIMARY KEY | `PRIMARY KEY (match_id, team_id)` |
| `match_squads_match_id_fkey` | FOREIGN KEY | `FOREIGN KEY (match_id) REFERENCES matches(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_squads_pkey ON public.match_squads USING btree (match_id, team_id);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.match_squads FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.matches

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `home_team_id` | `uuid` | Không | — |
| `away_team_id` | `uuid` | Không | — |
| `match_date` | `timestamp with time zone` | Không | — |
| `venue` | `character varying(255)` | Không | — |
| `round` | `character varying(100)` | Không | — |
| `status` | `character varying(50)` | Có | `'SCHEDULED'::character varying` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `draw_version_id` | `uuid` | Không | — |
| `fixture_key` | `text` | Không | — |
| `group_id` | `uuid` | Không | — |
| `stage` | `character varying(20)` | Không | — |
| `round_number` | `smallint` | Không | — |
| `leg` | `smallint` | Không | — |
| `administration_revision` | `integer` | Có | `0` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `matches_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `matches_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['UNSCHEDULED'::character varying, 'SCHEDULED'::character varying, 'LINEUP_CONFIRMED'::character varying, 'IN_PROGRESS'::character varying, 'FINISHED'::character varying, 'VERIFIED'::character varying, 'LOCKED'::character varying, 'CANCELLED'::character varying, 'POSTPONED'::character varying])::text[])))` |
| `matches_teams_check` | CHECK | `CHECK (((home_team_id IS NULL) OR (away_team_id IS NULL) OR (home_team_id <> away_team_id)))` |
| `matches_fixture_leg_check` | CHECK | `CHECK (((leg IS NULL) OR (leg = ANY (ARRAY[1, 2]))))` |
| `matches_fixture_stage_check` | CHECK | `CHECK (((stage IS NULL) OR ((stage)::text = ANY ((ARRAY['GROUP'::character varying, 'KNOCKOUT'::character varying])::text[]))))` |
| `matches_fixture_round_number_check` | CHECK | `CHECK (((round_number IS NULL) OR (round_number > 0)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX matches_pkey ON public.matches USING btree (id);
CREATE INDEX idx_matches_tournament ON public.matches USING btree (tournament_id);
CREATE INDEX idx_matches_date ON public.matches USING btree (match_date);
CREATE INDEX idx_matches_status ON public.matches USING btree (status);
CREATE INDEX idx_matches_teams ON public.matches USING btree (home_team_id, away_team_id);
CREATE UNIQUE INDEX idx_matches_fixture_key ON public.matches USING btree (tournament_id, fixture_key) WHERE (fixture_key IS NOT NULL);
CREATE INDEX idx_matches_tournament_draw_stage_round ON public.matches USING btree (tournament_id, draw_version_id, stage, group_id, leg, round_number);
```

Triggers:

```sql
CREATE TRIGGER guard_competition_completion BEFORE INSERT OR DELETE OR UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION guard_competition_completion();
```

Functions được tham chiếu: `guard_competition_completion`.

#### sfl_match.sfl_schema_migrations

Số dòng đọc được: **31**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_match.standings

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `played` | `integer` | Có | `0` |
| `won` | `integer` | Có | `0` |
| `drawn` | `integer` | Có | `0` |
| `lost` | `integer` | Có | `0` |
| `goals_for` | `integer` | Có | `0` |
| `goals_against` | `integer` | Có | `0` |
| `goal_difference` | `integer` | Có | `0` |
| `points` | `integer` | Có | `0` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `group_id` | `uuid` | Không | — |
| `group_rank` | `integer` | Không | — |
| `ranking_issue` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `standings_positive` | CHECK | `CHECK (((played >= 0) AND (won >= 0) AND (drawn >= 0) AND (lost >= 0) AND (goals_for >= 0) AND (goals_against >= 0) AND (points >= 0)))` |
| `standings_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `standings_unique` | UNIQUE | `UNIQUE (tournament_id, team_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX standings_pkey ON public.standings USING btree (id);
CREATE UNIQUE INDEX standings_unique ON public.standings USING btree (tournament_id, team_id);
CREATE INDEX idx_standings_tournament ON public.standings USING btree (tournament_id);
CREATE INDEX idx_standings_team ON public.standings USING btree (team_id);
```

### A.6. sfl_scheduling

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | per-match-referee-crew-and-assignment-history |
| 3 | published-schedule-change-audit |
| 1005 | isolated-development-schedule-test-snapshots |
| 1006 | manager-scoped-reusable-schedule-resource-presets |
| 1007 | official-tournament-scheduling-resources-and-lock-state |
| 1008 | official-schedule-entry-notes-and-time-slot |
| 1009 | official-tournament-referee-team-and-access-email-outbox |
| 1010 | official-referee-configuration-and-scoped-capabilities |
| 1011 | manual-referee-drafts-with-person-reservations |
| 1012 | official-referee-publications-history-and-delivery-outbox |
| 1013 | referee-publication-void-audit-metadata |
| 1014 | administrative-operation-state-without-changing-kickoff-or-venue |
| 1015 | transactional-scheduling-realtime-outbox |

#### sfl_scheduling.match_schedule_resource_presets

Số dòng đọc được: **1**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `manager_user_id` | `uuid` | Có | — |
| `state` | `jsonb` | Có | — |
| `version` | `bigint` | Có | `1` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_schedule_resource_presets_version_check` | CHECK | `CHECK ((version > 0))` |
| `match_schedule_resource_presets_pkey` | PRIMARY KEY | `PRIMARY KEY (manager_user_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_schedule_resource_presets_pkey ON public.match_schedule_resource_presets USING btree (manager_user_id);
CREATE INDEX idx_match_schedule_resource_presets_updated ON public.match_schedule_resource_presets USING btree (updated_at DESC);
```

#### sfl_scheduling.match_schedule_test_snapshots

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `diagram_version` | `text` | Có | — |
| `state` | `jsonb` | Có | — |
| `revision` | `bigint` | Có | `1` |
| `updated_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `match_schedule_test_snapshots_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `match_schedule_test_snapshots_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX match_schedule_test_snapshots_pkey ON public.match_schedule_test_snapshots USING btree (tournament_id);
CREATE INDEX idx_match_schedule_test_snapshots_updated ON public.match_schedule_test_snapshots USING btree (updated_at DESC);
```

#### sfl_scheduling.referee_assignment_email_attempts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | — |
| `message_id` | `uuid` | Có | — |
| `request_id` | `uuid` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `error_code` | `character varying(64)` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `dispatched_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_assignment_email_attempts_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_assignment_email_attempts_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `referee_assignment_email_attempts_message_id_request_id_key` | UNIQUE | `UNIQUE (message_id, request_id)` |
| `referee_assignment_email_attempts_message_id_fkey` | FOREIGN KEY | `FOREIGN KEY (message_id) REFERENCES referee_assignment_messages(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_assignment_email_attempts_pkey ON public.referee_assignment_email_attempts USING btree (id);
CREATE UNIQUE INDEX referee_assignment_email_attempts_message_id_request_id_key ON public.referee_assignment_email_attempts USING btree (message_id, request_id);
CREATE INDEX idx_referee_assignment_email_message ON public.referee_assignment_email_attempts USING btree (message_id, created_at DESC);
```

#### sfl_scheduling.referee_assignment_messages

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | — |
| `schedule_id` | `uuid` | Có | — |
| `publication_revision` | `integer` | Có | — |
| `referee_id` | `uuid` | Có | — |
| `position` | `character varying(60)` | Có | — |
| `kind` | `character varying(20)` | Có | — |
| `payload` | `jsonb` | Có | — |
| `notification_status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_assignment_messages_kind_check` | CHECK | `CHECK (((kind)::text = ANY ((ARRAY['PUBLISHED'::character varying, 'REPLACED_IN'::character varying, 'REPLACED_OUT'::character varying])::text[])))` |
| `referee_assignment_messages_notification_status_check` | CHECK | `CHECK (((notification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_assignment_messages_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `referee_assignment_messages_schedule_id_publication_revisio_key` | UNIQUE | `UNIQUE (schedule_id, publication_revision, referee_id, "position", kind)` |
| `referee_assignment_messages_schedule_id_publication_revisi_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id, publication_revision) REFERENCES schedule_referee_publications(schedule_id, revision) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_assignment_messages_pkey ON public.referee_assignment_messages USING btree (id);
CREATE UNIQUE INDEX referee_assignment_messages_schedule_id_publication_revisio_key ON public.referee_assignment_messages USING btree (schedule_id, publication_revision, referee_id, "position", kind);
CREATE INDEX idx_referee_assignment_message_schedule ON public.referee_assignment_messages USING btree (schedule_id, publication_revision);
```

#### sfl_scheduling.referee_profiles

Số dòng đọc được: **3**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `user_id` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_profiles_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `referee_profiles_user_id_key` | UNIQUE | `UNIQUE (user_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_profiles_pkey ON public.referee_profiles USING btree (id);
CREATE UNIQUE INDEX referee_profiles_user_id_key ON public.referee_profiles USING btree (user_id);
```

#### sfl_scheduling.referee_team_access_emails

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `member_id` | `uuid` | Có | — |
| `request_id` | `uuid` | Có | — |
| `operation` | `character varying(10)` | Có | — |
| `requested_by` | `uuid` | Có | — |
| `event_key` | `text` | Có | — |
| `status` | `character varying(10)` | Có | `'PENDING'::character varying` |
| `attempts` | `integer` | Có | `0` |
| `lease_until` | `timestamp with time zone` | Không | — |
| `last_attempt_at` | `timestamp with time zone` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `error_code` | `character varying(100)` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_team_access_emails_operation_check` | CHECK | `CHECK (((operation)::text = ANY ((ARRAY['ADD'::character varying, 'RESEND'::character varying])::text[])))` |
| `referee_team_access_emails_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_team_access_emails_attempts_check` | CHECK | `CHECK ((attempts >= 0))` |
| `referee_team_access_emails_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `referee_team_access_emails_event_key_key` | UNIQUE | `UNIQUE (event_key)` |
| `referee_team_access_emails_tournament_id_request_id_key` | UNIQUE | `UNIQUE (tournament_id, request_id)` |
| `referee_team_access_emails_member_id_fkey` | FOREIGN KEY | `FOREIGN KEY (member_id) REFERENCES tournament_referee_team(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_team_access_emails_pkey ON public.referee_team_access_emails USING btree (id);
CREATE UNIQUE INDEX referee_team_access_emails_event_key_key ON public.referee_team_access_emails USING btree (event_key);
CREATE UNIQUE INDEX referee_team_access_emails_tournament_id_request_id_key ON public.referee_team_access_emails USING btree (tournament_id, request_id);
CREATE INDEX idx_referee_team_access_member ON public.referee_team_access_emails USING btree (member_id, created_at DESC, id DESC);
```

#### sfl_scheduling.schedule_change_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `schedule_id` | `uuid` | Có | — |
| `before_state` | `jsonb` | Có | — |
| `after_state` | `jsonb` | Có | — |
| `changed_by` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `changed_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_change_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `schedule_change_history_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_change_history_pkey ON public.schedule_change_history USING btree (id);
CREATE INDEX idx_schedule_change_history_schedule_date ON public.schedule_change_history USING btree (schedule_id, changed_at DESC);
```

#### sfl_scheduling.schedule_referee_assignment_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `schedule_id` | `uuid` | Có | — |
| `before_assignments` | `jsonb` | Có | — |
| `after_assignments` | `jsonb` | Có | — |
| `changed_by` | `uuid` | Có | — |
| `reason` | `text` | Không | — |
| `changed_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_referee_assignment_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `schedule_referee_assignment_history_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_referee_assignment_history_pkey ON public.schedule_referee_assignment_history USING btree (id);
CREATE INDEX idx_schedule_referee_history_schedule_date ON public.schedule_referee_assignment_history USING btree (schedule_id, changed_at DESC);
```

#### sfl_scheduling.schedule_referee_assignments

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `schedule_id` | `uuid` | Có | — |
| `referee_id` | `uuid` | Có | — |
| `position` | `character varying(60)` | Có | — |
| `is_final_authority` | `boolean` | Có | `false` |
| `is_active` | `boolean` | Có | `true` |
| `assigned_by` | `uuid` | Có | — |
| `assigned_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_referee_position_check` | CHECK | `CHECK ((("position")::text ~ '^[A-Z][A-Z0-9_]{1,59}$'::text))` |
| `schedule_referee_assignments_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `schedule_referee_assignments_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_referee_assignments_pkey ON public.schedule_referee_assignments USING btree (id);
CREATE UNIQUE INDEX idx_schedule_referee_active_person ON public.schedule_referee_assignments USING btree (schedule_id, referee_id) WHERE (is_active = true);
CREATE UNIQUE INDEX idx_schedule_referee_final_authority ON public.schedule_referee_assignments USING btree (schedule_id) WHERE ((is_active = true) AND (is_final_authority = true));
CREATE INDEX idx_schedule_referee_person ON public.schedule_referee_assignments USING btree (referee_id, schedule_id) WHERE (is_active = true);
```

Triggers:

```sql
CREATE TRIGGER scheduling_realtime_outbox AFTER INSERT OR DELETE OR UPDATE ON public.schedule_referee_assignments FOR EACH ROW EXECUTE FUNCTION enqueue_scheduling_realtime_event();
```

Functions được tham chiếu: `enqueue_scheduling_realtime_event`.

#### sfl_scheduling.schedule_referee_draft_slots

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `schedule_id` | `uuid` | Có | — |
| `position` | `character varying(60)` | Có | — |
| `referee_id` | `uuid` | Có | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_referee_draft_slots_position_check` | CHECK | `CHECK ((("position")::text ~ '^[A-Z][A-Z0-9_]{1,59}$'::text))` |
| `schedule_referee_draft_slots_pkey` | PRIMARY KEY | `PRIMARY KEY (schedule_id, "position")` |
| `schedule_referee_draft_slots_schedule_id_referee_id_key` | UNIQUE | `UNIQUE (schedule_id, referee_id)` |
| `schedule_referee_draft_slots_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedule_referee_drafts(schedule_id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_referee_draft_slots_pkey ON public.schedule_referee_draft_slots USING btree (schedule_id, "position");
CREATE UNIQUE INDEX schedule_referee_draft_slots_schedule_id_referee_id_key ON public.schedule_referee_draft_slots USING btree (schedule_id, referee_id);
CREATE INDEX idx_referee_draft_person ON public.schedule_referee_draft_slots USING btree (referee_id, schedule_id);
```

Triggers:

```sql
CREATE TRIGGER scheduling_realtime_outbox AFTER INSERT OR DELETE OR UPDATE ON public.schedule_referee_draft_slots FOR EACH ROW EXECUTE FUNCTION enqueue_scheduling_realtime_event();
```

Functions được tham chiếu: `enqueue_scheduling_realtime_event`.

#### sfl_scheduling.schedule_referee_drafts

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `schedule_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `configuration_revision` | `integer` | Có | — |
| `positions` | `jsonb` | Có | — |
| `occupied_from` | `timestamp with time zone` | Có | — |
| `occupied_to` | `timestamp with time zone` | Có | — |
| `minimum_rest_minutes` | `integer` | Có | `0` |
| `published_at` | `timestamp with time zone` | Không | — |
| `updated_by` | `uuid` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_referee_drafts_minimum_rest_minutes_check` | CHECK | `CHECK ((minimum_rest_minutes >= 0))` |
| `schedule_referee_drafts_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `schedule_referee_drafts_configuration_revision_check` | CHECK | `CHECK ((configuration_revision > 0))` |
| `schedule_referee_drafts_positions_check` | CHECK | `CHECK ((jsonb_typeof(positions) = 'array'::text))` |
| `schedule_referee_drafts_check` | CHECK | `CHECK ((occupied_to > occupied_from))` |
| `schedule_referee_drafts_pkey` | PRIMARY KEY | `PRIMARY KEY (schedule_id)` |
| `schedule_referee_drafts_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_referee_drafts_pkey ON public.schedule_referee_drafts USING btree (schedule_id);
CREATE INDEX idx_referee_draft_tournament ON public.schedule_referee_drafts USING btree (tournament_id, schedule_id);
```

Triggers:

```sql
CREATE TRIGGER scheduling_realtime_outbox AFTER INSERT OR DELETE OR UPDATE ON public.schedule_referee_drafts FOR EACH ROW EXECUTE FUNCTION enqueue_scheduling_realtime_event();
```

Functions được tham chiếu: `enqueue_scheduling_realtime_event`.

#### sfl_scheduling.schedule_referee_publications

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `schedule_id` | `uuid` | Có | — |
| `revision` | `integer` | Có | — |
| `action` | `character varying(20)` | Có | — |
| `positions` | `jsonb` | Có | — |
| `slots` | `jsonb` | Có | — |
| `published_by` | `uuid` | Có | — |
| `published_at` | `timestamp with time zone` | Có | `now()` |
| `reason` | `text` | Không | — |
| `request_id` | `uuid` | Có | — |
| `request_hash` | `character(64)` | Có | — |
| `schedule_signature` | `character(64)` | Có | — |
| `source_draft_revision` | `integer` | Có | — |
| `voided_at` | `timestamp with time zone` | Không | — |
| `voided_by` | `uuid` | Không | — |
| `void_reason` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedule_referee_publications_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `schedule_referee_publications_action_check` | CHECK | `CHECK (((action)::text = ANY ((ARRAY['PUBLISH'::character varying, 'REPLACE'::character varying])::text[])))` |
| `schedule_referee_publications_positions_check` | CHECK | `CHECK ((jsonb_typeof(positions) = 'array'::text))` |
| `schedule_referee_publications_slots_check` | CHECK | `CHECK ((jsonb_typeof(slots) = 'array'::text))` |
| `schedule_referee_publications_pkey` | PRIMARY KEY | `PRIMARY KEY (schedule_id, revision)` |
| `schedule_referee_publications_schedule_id_fkey` | FOREIGN KEY | `FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedule_referee_publications_pkey ON public.schedule_referee_publications USING btree (schedule_id, revision);
CREATE INDEX idx_referee_publication_request ON public.schedule_referee_publications USING btree (request_id);
```

Triggers:

```sql
CREATE TRIGGER scheduling_realtime_outbox AFTER INSERT OR DELETE OR UPDATE ON public.schedule_referee_publications FOR EACH ROW EXECUTE FUNCTION enqueue_scheduling_realtime_event();
```

Functions được tham chiếu: `enqueue_scheduling_realtime_event`.

#### sfl_scheduling.schedules

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `match_id` | `uuid` | Có | — |
| `venue_id` | `uuid` | Có | — |
| `referee_id` | `uuid` | Không | — |
| `scheduled_date` | `timestamp with time zone` | Có | — |
| `duration_minutes` | `integer` | Có | `90` |
| `status` | `character varying(50)` | Có | `'DRAFT'::character varying` |
| `created_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |
| `is_locked` | `boolean` | Có | `false` |
| `notes` | `text` | Có | `''::text` |
| `slot_id` | `text` | Không | — |
| `operation_status` | `text` | Không | — |
| `operation_revision` | `integer` | Có | `0` |
| `operation_decision_id` | `uuid` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `schedules_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'PUBLISHED'::character varying, 'CANCELLED'::character varying, 'RESCHEDULED'::character varying])::text[])))` |
| `schedules_duration_check` | CHECK | `CHECK ((duration_minutes > 0))` |
| `schedules_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `schedules_venue_id_fkey` | FOREIGN KEY | `FOREIGN KEY (venue_id) REFERENCES venues(id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX schedules_pkey ON public.schedules USING btree (id);
CREATE INDEX idx_schedules_tournament ON public.schedules USING btree (tournament_id);
CREATE INDEX idx_schedules_match ON public.schedules USING btree (match_id);
CREATE INDEX idx_schedules_venue ON public.schedules USING btree (venue_id);
CREATE INDEX idx_schedules_referee ON public.schedules USING btree (referee_id);
CREATE INDEX idx_schedules_date ON public.schedules USING btree (scheduled_date);
CREATE INDEX idx_schedules_status ON public.schedules USING btree (status);
```

Triggers:

```sql
CREATE TRIGGER scheduling_realtime_outbox AFTER INSERT OR DELETE OR UPDATE ON public.schedules FOR EACH ROW EXECUTE FUNCTION enqueue_scheduling_realtime_event();
```

Functions được tham chiếu: `enqueue_scheduling_realtime_event`.

#### sfl_scheduling.scheduling_realtime_outbox

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('scheduling_realtime_outbox_id_seq'::regclass)` |
| `match_id` | `uuid` | Có | — |
| `event_type` | `text` | Có | — |
| `source_table` | `text` | Có | — |
| `source_operation` | `text` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `attempts` | `integer` | Có | `0` |
| `next_attempt_at` | `timestamp with time zone` | Có | `now()` |
| `claimed_until` | `timestamp with time zone` | Không | — |
| `dispatched_at` | `timestamp with time zone` | Không | — |
| `last_error` | `text` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `scheduling_realtime_outbox_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX scheduling_realtime_outbox_pkey ON public.scheduling_realtime_outbox USING btree (id);
CREATE INDEX scheduling_realtime_outbox_pending ON public.scheduling_realtime_outbox USING btree (next_attempt_at, id) WHERE (dispatched_at IS NULL);
```

#### sfl_scheduling.sfl_schema_migrations

Số dòng đọc được: **14**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_scheduling.tournament_referee_configurations

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `configuration` | `jsonb` | Có | — |
| `revision` | `integer` | Có | — |
| `updated_by` | `uuid` | Có | — |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_referee_configurations_configuration_check` | CHECK | `CHECK ((jsonb_typeof(configuration) = 'object'::text))` |
| `tournament_referee_configurations_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `tournament_referee_configurations_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_referee_configurations_pkey ON public.tournament_referee_configurations USING btree (tournament_id);
```

#### sfl_scheduling.tournament_referee_team

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `tournament_id` | `uuid` | Có | — |
| `referee_profile_id` | `uuid` | Có | — |
| `profile` | `jsonb` | Có | `'{}'::jsonb` |
| `added_by` | `uuid` | Có | — |
| `notification_status` | `character varying(10)` | Có | `'PENDING'::character varying` |
| `notification_error_code` | `character varying(100)` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_referee_team_profile_check` | CHECK | `CHECK ((jsonb_typeof(profile) = 'object'::text))` |
| `tournament_referee_team_notification_status_check` | CHECK | `CHECK (((notification_status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `tournament_referee_team_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `tournament_referee_team_tournament_id_referee_profile_id_key` | UNIQUE | `UNIQUE (tournament_id, referee_profile_id)` |
| `tournament_referee_team_referee_profile_id_fkey` | FOREIGN KEY | `FOREIGN KEY (referee_profile_id) REFERENCES referee_profiles(id) ON DELETE RESTRICT` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_referee_team_pkey ON public.tournament_referee_team USING btree (id);
CREATE UNIQUE INDEX tournament_referee_team_tournament_id_referee_profile_id_key ON public.tournament_referee_team USING btree (tournament_id, referee_profile_id);
CREATE INDEX idx_tournament_referee_team_tournament ON public.tournament_referee_team USING btree (tournament_id, created_at, id);
```

#### sfl_scheduling.tournament_schedule_resources

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `resources` | `jsonb` | Có | — |
| `revision` | `bigint` | Có | `1` |
| `updated_by` | `uuid` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_schedule_resources_revision_check` | CHECK | `CHECK ((revision > 0))` |
| `tournament_schedule_resources_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_schedule_resources_pkey ON public.tournament_schedule_resources USING btree (tournament_id);
CREATE INDEX idx_tournament_schedule_resources_updated ON public.tournament_schedule_resources USING btree (updated_at DESC);
```

#### sfl_scheduling.venue_availability

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `venue_id` | `uuid` | Có | — |
| `available_from` | `timestamp with time zone` | Có | — |
| `available_to` | `timestamp with time zone` | Có | — |
| `reason` | `character varying(255)` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `venue_availability_dates_check` | CHECK | `CHECK ((available_from < available_to))` |
| `venue_availability_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `venue_availability_venue_id_fkey` | FOREIGN KEY | `FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE CASCADE` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX venue_availability_pkey ON public.venue_availability USING btree (id);
CREATE INDEX idx_venue_availability_venue ON public.venue_availability USING btree (venue_id);
CREATE INDEX idx_venue_availability_dates ON public.venue_availability USING btree (available_from, available_to);
```

#### sfl_scheduling.venues

Số dòng đọc được: **14**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `name` | `character varying(255)` | Có | — |
| `location` | `character varying(255)` | Có | — |
| `capacity` | `integer` | Không | — |
| `surface` | `character varying(50)` | Không | — |
| `is_active` | `boolean` | Có | `true` |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `venues_capacity_check` | CHECK | `CHECK (((capacity IS NULL) OR (capacity > 0)))` |
| `venues_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX venues_pkey ON public.venues USING btree (id);
CREATE INDEX idx_venues_active ON public.venues USING btree (is_active);
```

### A.7. sfl_discipline

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | discipline-card-event-source-and-reversal |
| 4 | discipline-match-count-suspensions |
| 5 | link-disciplinary-decisions-to-suspensions |
| 1003 | discipline-complaint-appeal-workflow |
| 1004 | versioned-card-policy-and-match-count-suspension-projection |
| 1005 | complaint-deadline-snapshots-and-review-history |

#### sfl_discipline.cards

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `player_id` | `uuid` | Có | — |
| `match_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `card_type` | `character varying(20)` | Có | — |
| `minute` | `integer` | Không | — |
| `reason` | `text` | Không | — |
| `issued_by` | `uuid` | Có | — |
| `issued_at` | `timestamp with time zone` | Có | `now()` |
| `source_event_id` | `uuid` | Không | — |
| `voided_at` | `timestamp with time zone` | Không | — |
| `voided_by` | `uuid` | Không | — |
| `void_reason` | `text` | Không | — |
| `event_kind` | `text` | Không | — |
| `event_phase` | `text` | Không | — |
| `source_match_date` | `timestamp with time zone` | Không | — |
| `source_stage` | `text` | Không | — |
| `rule_snapshot` | `jsonb` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `cards_type_check` | CHECK | `CHECK (((card_type)::text = ANY ((ARRAY['YELLOW'::character varying, 'RED'::character varying])::text[])))` |
| `cards_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX cards_pkey ON public.cards USING btree (id);
CREATE INDEX idx_cards_player ON public.cards USING btree (player_id);
CREATE INDEX idx_cards_match ON public.cards USING btree (match_id);
CREATE INDEX idx_cards_tournament ON public.cards USING btree (tournament_id);
CREATE UNIQUE INDEX idx_cards_source_event_unique ON public.cards USING btree (source_event_id);
CREATE INDEX idx_cards_yellow_accumulation ON public.cards USING btree (player_id, tournament_id, issued_at) WHERE (((card_type)::text = 'YELLOW'::text) AND (voided_at IS NULL));
```

#### sfl_discipline.complaint_appeals

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `complaint_id` | `uuid` | Có | — |
| `submitted_by` | `uuid` | Có | — |
| `description` | `text` | Có | — |
| `evidence` | `text` | Không | — |
| `status` | `character varying(20)` | Có | `'PENDING'::character varying` |
| `submitted_at` | `timestamp with time zone` | Có | `now()` |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `decision_reason` | `text` | Không | — |
| `original_decision` | `jsonb` | Không | — |
| `deadline_snapshot` | `jsonb` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `complaint_appeals_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `complaint_appeals_one_per_complaint` | UNIQUE | `UNIQUE (complaint_id)` |
| `complaint_appeals_complaint_id_fkey` | FOREIGN KEY | `FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE RESTRICT` |
| `complaint_appeals_description_check` | CHECK | `CHECK (((length(TRIM(BOTH FROM description)) >= 10) AND (length(TRIM(BOTH FROM description)) <= 4000)))` |
| `complaint_appeals_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))` |
| `complaint_appeals_review_state` | CHECK | `CHECK (((((status)::text = 'PENDING'::text) AND (reviewed_by IS NULL) AND (reviewed_at IS NULL)) OR (((status)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[])) AND (reviewed_by IS NOT NULL) AND (reviewed_at IS NOT NULL))))` |
| `complaint_appeals_rejection_reason` | CHECK | `CHECK ((((status)::text <> 'REJECTED'::text) OR (length(TRIM(BOTH FROM COALESCE(decision_reason, ''::text))) > 0)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX complaint_appeals_pkey ON public.complaint_appeals USING btree (id);
CREATE UNIQUE INDEX complaint_appeals_one_per_complaint ON public.complaint_appeals USING btree (complaint_id);
CREATE INDEX idx_complaint_appeals_status_submitted ON public.complaint_appeals USING btree (status, submitted_at DESC);
```

Triggers:

```sql
CREATE TRIGGER guard_discipline_completion BEFORE INSERT OR DELETE OR UPDATE ON public.complaint_appeals FOR EACH ROW EXECUTE FUNCTION guard_discipline_completion_fence();
```

Functions được tham chiếu: `guard_discipline_completion_fence`.

#### sfl_discipline.complaint_review_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('complaint_review_history_id_seq'::regclass)` |
| `complaint_id` | `uuid` | Có | — |
| `appeal_id` | `uuid` | Không | — |
| `actor_id` | `uuid` | Có | — |
| `before_snapshot` | `jsonb` | Có | — |
| `after_snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `complaint_review_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX complaint_review_history_pkey ON public.complaint_review_history USING btree (id);
```

Triggers:

```sql
CREATE TRIGGER protect_complaint_review_history BEFORE DELETE OR UPDATE ON public.complaint_review_history FOR EACH ROW EXECUTE FUNCTION protect_complaint_review_history();
```

Functions được tham chiếu: `protect_complaint_review_history`.

#### sfl_discipline.complaints

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `match_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `submitted_by` | `uuid` | Có | — |
| `complaint_type` | `character varying(50)` | Có | — |
| `description` | `text` | Có | — |
| `evidence` | `text` | Không | — |
| `status` | `character varying(50)` | Có | `'PENDING'::character varying` |
| `submitted_at` | `timestamp with time zone` | Có | `now()` |
| `reviewed_by` | `uuid` | Không | — |
| `reviewed_at` | `timestamp with time zone` | Không | — |
| `decision` | `text` | Không | — |
| `decision_reason` | `text` | Không | — |
| `deadline_snapshot` | `jsonb` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `complaints_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'UNDER_REVIEW'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'CLOSED'::character varying])::text[])))` |
| `complaints_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX complaints_pkey ON public.complaints USING btree (id);
CREATE INDEX idx_complaints_match ON public.complaints USING btree (match_id);
CREATE INDEX idx_complaints_tournament ON public.complaints USING btree (tournament_id);
CREATE INDEX idx_complaints_team ON public.complaints USING btree (team_id);
CREATE INDEX idx_complaints_status ON public.complaints USING btree (status);
```

Triggers:

```sql
CREATE TRIGGER guard_discipline_completion BEFORE INSERT OR DELETE OR UPDATE ON public.complaints FOR EACH ROW EXECUTE FUNCTION guard_discipline_completion_fence();
```

Functions được tham chiếu: `guard_discipline_completion_fence`.

#### sfl_discipline.disciplinary_decisions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `complaint_id` | `uuid` | Không | — |
| `player_id` | `uuid` | Không | — |
| `action` | `character varying(100)` | Có | — |
| `additional_matches_suspended` | `integer` | Không | — |
| `start_date` | `timestamp with time zone` | Không | — |
| `end_date` | `timestamp with time zone` | Không | — |
| `issued_by` | `uuid` | Có | — |
| `issued_at` | `timestamp with time zone` | Có | `now()` |
| `notes` | `text` | Không | — |
| `suspension_id` | `uuid` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `disciplinary_decisions_suspension_fk` | FOREIGN KEY | `FOREIGN KEY (suspension_id) REFERENCES suspensions(id) ON DELETE SET NULL` |
| `disciplinary_decisions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `disciplinary_decisions_complaint_id_fkey` | FOREIGN KEY | `FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE SET NULL` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX disciplinary_decisions_pkey ON public.disciplinary_decisions USING btree (id);
CREATE INDEX idx_decisions_complaint ON public.disciplinary_decisions USING btree (complaint_id);
CREATE UNIQUE INDEX idx_disciplinary_decisions_suspension_unique ON public.disciplinary_decisions USING btree (suspension_id) WHERE (suspension_id IS NOT NULL);
```

#### sfl_discipline.discipline_projection_history

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('discipline_projection_history_id_seq'::regclass)` |
| `tournament_id` | `uuid` | Có | — |
| `player_id` | `uuid` | Có | — |
| `source_signature` | `text` | Có | — |
| `snapshot` | `jsonb` | Có | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `discipline_projection_history_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `discipline_projection_history_tournament_id_player_id_sourc_key` | UNIQUE | `UNIQUE (tournament_id, player_id, source_signature)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX discipline_projection_history_pkey ON public.discipline_projection_history USING btree (id);
CREATE UNIQUE INDEX discipline_projection_history_tournament_id_player_id_sourc_key ON public.discipline_projection_history USING btree (tournament_id, player_id, source_signature);
```

Triggers:

```sql
CREATE TRIGGER protect_discipline_projection_history BEFORE DELETE OR UPDATE ON public.discipline_projection_history FOR EACH ROW EXECUTE FUNCTION protect_discipline_projection_history();
```

Functions được tham chiếu: `protect_discipline_projection_history`.

#### sfl_discipline.sfl_schema_migrations

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

#### sfl_discipline.suspensions

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `uuid` | Có | `gen_random_uuid()` |
| `player_id` | `uuid` | Có | — |
| `tournament_id` | `uuid` | Có | — |
| `team_id` | `uuid` | Có | — |
| `type` | `character varying(50)` | Có | — |
| `start_date` | `timestamp with time zone` | Có | — |
| `end_date` | `timestamp with time zone` | Không | — |
| `reason` | `text` | Không | — |
| `match_id` | `uuid` | Không | — |
| `issued_by` | `uuid` | Có | — |
| `issued_at` | `timestamp with time zone` | Có | `now()` |
| `is_active` | `boolean` | Có | `true` |
| `source_card_id` | `uuid` | Không | — |
| `matches_suspended` | `integer` | Không | — |
| `source_event_ids` | `uuid[]` | Không | — |
| `scope_stage` | `text` | Không | — |
| `status_reason` | `text` | Không | — |
| `served_match_ids` | `uuid[]` | Có | `'{}'::uuid[]` |
| `rule_snapshot` | `jsonb` | Không | — |
| `projection_key` | `text` | Không | — |
| `manually_lifted` | `boolean` | Có | `false` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `suspensions_type_check` | CHECK | `CHECK (((type)::text = ANY ((ARRAY['YELLOW_CARDS'::character varying, 'RED_CARD'::character varying, 'DISCIPLINARY'::character varying])::text[])))` |
| `suspensions_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `suspensions_source_card_id_fkey` | FOREIGN KEY | `FOREIGN KEY (source_card_id) REFERENCES cards(id) ON DELETE SET NULL` |
| `suspensions_projection_key_key` | UNIQUE | `UNIQUE (projection_key)` |
| `suspensions_matches_suspended_check` | CHECK | `CHECK (((matches_suspended IS NULL) OR (matches_suspended > 0)))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX suspensions_pkey ON public.suspensions USING btree (id);
CREATE INDEX idx_suspensions_player ON public.suspensions USING btree (player_id);
CREATE INDEX idx_suspensions_tournament ON public.suspensions USING btree (tournament_id);
CREATE INDEX idx_suspensions_active ON public.suspensions USING btree (is_active);
CREATE UNIQUE INDEX idx_suspensions_source_card_unique ON public.suspensions USING btree (source_card_id);
CREATE UNIQUE INDEX suspensions_projection_key_key ON public.suspensions USING btree (projection_key);
```

#### sfl_discipline.tournament_operation_completion_fences

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `tournament_id` | `uuid` | Có | — |
| `request_id` | `uuid` | Có | — |
| `state` | `text` | Có | — |
| `snapshot` | `jsonb` | Có | — |
| `prepared_at` | `timestamp with time zone` | Có | `now()` |
| `completed_at` | `timestamp with time zone` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `tournament_operation_completion_fences_state_check` | CHECK | `CHECK ((state = ANY (ARRAY['PREPARED'::text, 'COMPLETED'::text])))` |
| `tournament_operation_completion_fences_pkey` | PRIMARY KEY | `PRIMARY KEY (tournament_id)` |
| `tournament_operation_completion_fences_request_id_key` | UNIQUE | `UNIQUE (request_id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX tournament_operation_completion_fences_pkey ON public.tournament_operation_completion_fences USING btree (tournament_id);
CREATE UNIQUE INDEX tournament_operation_completion_fences_request_id_key ON public.tournament_operation_completion_fences USING btree (request_id);
```

### A.8. sfl_notification

Migration ledger đã áp dụng (version → name, không liệt kê thời gian có thể biến đổi):

| Version | Name |
| ---: | --- |
| 1 | baseline |
| 2 | email_delivery_logs |
| 3 | staff_account_activation_email |
| 4 | tournament_invitation_email |
| 5 | notification_realtime_events |
| 6 | idempotent-in-app-notifications |
| 7 | idempotent-referee-team-access-email |
| 8 | idempotent-official-referee-assignment-email |

#### sfl_notification.delivery_logs

Số dòng đọc được: **777**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `integer` | Có | `nextval('delivery_logs_id_seq'::regclass)` |
| `notification_id` | `integer` | Có | — |
| `channel` | `character varying(50)` | Có | — |
| `status` | `character varying(50)` | Có | — |
| `error_message` | `text` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `delivery_logs_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX delivery_logs_pkey ON public.delivery_logs USING btree (id);
CREATE INDEX idx_delivery_logs_notification_id ON public.delivery_logs USING btree (notification_id);
CREATE INDEX idx_delivery_logs_status ON public.delivery_logs USING btree (status);
```

#### sfl_notification.email_delivery_logs

Số dòng đọc được: **659**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `bigint` | Có | `nextval('email_delivery_logs_id_seq'::regclass)` |
| `recipient` | `character varying(255)` | Có | — |
| `message_type` | `character varying(40)` | Có | — |
| `status` | `character varying(20)` | Có | — |
| `error_code` | `character varying(64)` | Không | — |
| `provider_message_id` | `character varying(255)` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `email_delivery_logs_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `email_delivery_logs_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |
| `email_delivery_logs_message_type_check` | CHECK | `CHECK (((message_type)::text = ANY ((ARRAY['verification'::character varying, 'password_reset'::character varying, 'account_activation'::character varying, 'email_change'::character varying, 'tournament_invitation'::character varying])::text[])))` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX email_delivery_logs_pkey ON public.email_delivery_logs USING btree (id);
CREATE INDEX idx_email_delivery_logs_status_created ON public.email_delivery_logs USING btree (status, created_at DESC);
```

#### sfl_notification.notifications

Số dòng đọc được: **777**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `id` | `integer` | Có | `nextval('notifications_id_seq'::regclass)` |
| `user_id` | `text` | Có | — |
| `type` | `character varying(50)` | Có | — |
| `title` | `character varying(255)` | Có | — |
| `body` | `text` | Có | — |
| `data` | `jsonb` | Không | — |
| `is_read` | `boolean` | Không | `false` |
| `read_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamp with time zone` | Không | `CURRENT_TIMESTAMP` |
| `idempotency_key` | `character varying(255)` | Không | — |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `notifications_pkey` | PRIMARY KEY | `PRIMARY KEY (id)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX notifications_pkey ON public.notifications USING btree (id);
CREATE INDEX idx_notifications_user_id ON public.notifications USING btree (user_id);
CREATE INDEX idx_notifications_type ON public.notifications USING btree (type);
CREATE INDEX idx_notifications_is_read ON public.notifications USING btree (is_read);
CREATE INDEX idx_notifications_created_at ON public.notifications USING btree (created_at DESC);
CREATE UNIQUE INDEX idx_notifications_idempotency_key ON public.notifications USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL);
```

Triggers:

```sql
CREATE TRIGGER notifications_realtime_insert AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION notify_user_notification_created();
```

Functions được tham chiếu: `notify_user_notification_created`.

#### sfl_notification.referee_access_email_deliveries

Số dòng đọc được: **7**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `event_key` | `character varying(255)` | Có | — |
| `recipient` | `character varying(255)` | Có | — |
| `payload_hash` | `character(64)` | Có | — |
| `status` | `character varying(20)` | Có | — |
| `error_code` | `character varying(64)` | Không | — |
| `provider_message_id` | `character varying(255)` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_access_email_deliveries_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_access_email_deliveries_pkey` | PRIMARY KEY | `PRIMARY KEY (event_key)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_access_email_deliveries_pkey ON public.referee_access_email_deliveries USING btree (event_key);
CREATE INDEX idx_referee_access_email_status ON public.referee_access_email_deliveries USING btree (status, created_at);
```

#### sfl_notification.referee_assignment_email_deliveries

Số dòng đọc được: **0**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `event_key` | `character varying(255)` | Có | — |
| `recipient` | `character varying(255)` | Có | — |
| `payload_hash` | `character(64)` | Có | — |
| `status` | `character varying(20)` | Có | — |
| `error_code` | `character varying(64)` | Không | — |
| `provider_message_id` | `character varying(255)` | Không | — |
| `sent_at` | `timestamp with time zone` | Không | — |
| `created_at` | `timestamp with time zone` | Có | `now()` |
| `updated_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `referee_assignment_email_deliveries_status_check` | CHECK | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying])::text[])))` |
| `referee_assignment_email_deliveries_pkey` | PRIMARY KEY | `PRIMARY KEY (event_key)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX referee_assignment_email_deliveries_pkey ON public.referee_assignment_email_deliveries USING btree (event_key);
```

#### sfl_notification.sfl_schema_migrations

Số dòng đọc được: **8**.

| Cột | Kiểu PostgreSQL | NOT NULL | Default expression |
| --- | --- | --- | --- |
| `version` | `integer` | Có | — |
| `name` | `text` | Có | — |
| `applied_at` | `timestamp with time zone` | Có | `now()` |

| Constraint | Loại | Định nghĩa |
| --- | --- | --- |
| `sfl_schema_migrations_pkey` | PRIMARY KEY | `PRIMARY KEY (version)` |

Indexes (giữ cả partial predicate/expression):

```sql
CREATE UNIQUE INDEX sfl_schema_migrations_pkey ON public.sfl_schema_migrations USING btree (version);
```

## Phụ lục B. Inventory script và artefact reset/QA

### B.1. Phạm vi kiểm kê

Mục 14 đã phân tích riêng **10 seed TypeScript và 7 PowerShell wrappers**: số lượng, namespace, dependency và phần ghi đè của chúng. Bảng dưới bổ sung **45 JavaScript scripts nằm trực tiếp trong scripts/**. Không chạy bất kỳ script nào. Đây là inventory tĩnh: dấu hiệu keyword có thể nằm trong comment/assertion hoặc lời gọi gián tiếp; không được dùng việc “không thấy INSERT” để cấp nhãn an toàn chỉ đọc. Các script runtime còn có thể khởi động worker ghi DB dù bản thân file không chứa DML.

Một số helper QA dùng `sfl_promptXX_qa_...` và restore từ backup; các script khác truyền cấu hình/đích qua process hoặc import. Prefix được liệt kê chỉ là literal tìm thấy, **không phải allowlist và không bảo đảm script luôn tách khỏi official**. Cần đọc toàn bộ chuỗi import/process/env trước khi được phép chạy trong nhiệm vụ khác.

| Script | Vai trò theo source/tên nhóm | Prefix DB QA literal tìm thấy | Chỉ dấu cần rà soát trước khi chạy |
| --- | --- | --- | --- |
| [backup-match-administration.cjs](../../scripts/backup-match-administration.cjs) | Backup/dump; có tạo output | Không xác định từ literal; kiểm config/import | pg_dump; keyword UPDATE; keyword HTTP method/mutation |
| [backup-match-projections.cjs](../../scripts/backup-match-projections.cjs) | Backup/dump; có tạo output | Không xác định từ literal; kiểm config/import | pg_dump; keyword UPDATE; keyword HTTP method/mutation |
| [backup-match-realtime.cjs](../../scripts/backup-match-realtime.cjs) | Backup/dump; có tạo output | Không xác định từ literal; kiểm config/import | pg_dump; keyword UPDATE; keyword HTTP method/mutation |
| [backup-match-reports.cjs](../../scripts/backup-match-reports.cjs) | Backup/dump; có tạo output | Không xác định từ literal; kiểm config/import | pg_dump; keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-administration.cjs](../../scripts/checkpoint-match-administration.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-events.cjs](../../scripts/checkpoint-match-events.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-projections.cjs](../../scripts/checkpoint-match-projections.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-realtime.cjs](../../scripts/checkpoint-match-realtime.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-reports.cjs](../../scripts/checkpoint-match-reports.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [checkpoint-match-shootout.cjs](../../scripts/checkpoint-match-shootout.cjs) | Ghi checkpoint/bằng chứng QA | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [prepare-match-administration-qa.cjs](../../scripts/prepare-match-administration-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt10_qa_` | keyword HTTP method/mutation |
| [prepare-match-events-qa.cjs](../../scripts/prepare-match-events-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt06_qa_` | pg_dump; keyword HTTP method/mutation |
| [prepare-match-projections-qa.cjs](../../scripts/prepare-match-projections-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt09_qa_` | keyword HTTP method/mutation |
| [prepare-match-realtime-qa.cjs](../../scripts/prepare-match-realtime-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt11_qa_` | keyword HTTP method/mutation |
| [prepare-match-reports-qa.cjs](../../scripts/prepare-match-reports-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt08_qa_` | keyword HTTP method/mutation |
| [prepare-match-shootout-qa.cjs](../../scripts/prepare-match-shootout-qa.cjs) | Chuẩn bị môi trường/DB QA | `sfl_prompt07_qa_` | pg_dump; keyword HTTP method/mutation |
| [proof-match-projections.cjs](../../scripts/proof-match-projections.cjs) | Thu thập bằng chứng QA; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword HTTP method/mutation |
| [proof-match-reports.cjs](../../scripts/proof-match-reports.cjs) | Thu thập bằng chứng QA; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword HTTP method/mutation |
| [qa-administration-runtime.cjs](../../scripts/qa-administration-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt10_qa_` | không có keyword đủ để kết luận |
| [qa-clock-runtime.cjs](../../scripts/qa-clock-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt05_qa_` | không có keyword đủ để kết luận |
| [qa-events-runtime.cjs](../../scripts/qa-events-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt06_qa_` | không có keyword đủ để kết luận |
| [qa-match-administration-cases.cjs](../../scripts/qa-match-administration-cases.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt10_qa_` | keyword INSERT/UPDATE; keyword HTTP method/mutation |
| [qa-match-administration-extra.cjs](../../scripts/qa-match-administration-extra.cjs) | Kịch bản QA; có thể dùng fixture/mutation | Không xác định từ literal; kiểm config/import | keyword HTTP method/mutation |
| [qa-match-administration.cjs](../../scripts/qa-match-administration.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt10_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-clock.cjs](../../scripts/qa-match-clock.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt05_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-events.cjs](../../scripts/qa-match-events.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt06_qa_` | keyword INSERT/UPDATE/DELETE/DROP/CREATE; keyword HTTP method/mutation |
| [qa-match-operation-readiness.cjs](../../scripts/qa-match-operation-readiness.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt03_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-operation-rules.cjs](../../scripts/qa-match-operation-rules.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt02_qa_match_20261126_`, `sfl_prompt02_qa_tournament_20261126_` | keyword UPDATE/DELETE; keyword HTTP method/mutation |
| [qa-match-projections-cases.cjs](../../scripts/qa-match-projections-cases.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt09_qa_` | keyword INSERT/UPDATE; keyword HTTP method/mutation |
| [qa-match-projections.cjs](../../scripts/qa-match-projections.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt09_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-realtime.cjs](../../scripts/qa-match-realtime.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt11_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-reports-cases.cjs](../../scripts/qa-match-reports-cases.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt08_qa_` | keyword INSERT/UPDATE/DROP/CREATE; keyword HTTP method/mutation |
| [qa-match-reports.cjs](../../scripts/qa-match-reports.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt08_qa_` | keyword UPDATE; keyword HTTP method/mutation |
| [qa-match-shootout.cjs](../../scripts/qa-match-shootout.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt07_qa_` | keyword INSERT/UPDATE; keyword HTTP method/mutation |
| [qa-match-squads.cjs](../../scripts/qa-match-squads.cjs) | Kịch bản QA; có thể dùng fixture/mutation | `sfl_prompt04_qa_` | keyword UPDATE/DELETE; keyword HTTP method/mutation |
| [qa-projections-runtime.cjs](../../scripts/qa-projections-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt09_qa_` | không có keyword đủ để kết luận |
| [qa-reports-runtime.cjs](../../scripts/qa-reports-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt08_qa_` | không có keyword đủ để kết luận |
| [qa-shootout-runtime.cjs](../../scripts/qa-shootout-runtime.cjs) | Entrypoint runtime QA, có thể mở process/listener | `sfl_prompt07_qa_` | không có keyword đủ để kết luận |
| [render-match-report-qa.cjs](../../scripts/render-match-report-qa.cjs) | Render output QA | Không xác định từ literal; kiểm config/import | keyword HTTP method/mutation |
| [snapshot-match-realtime-official.cjs](../../scripts/snapshot-match-realtime-official.cjs) | Chụp snapshot môi trường official theo tên script | Không xác định từ literal; kiểm config/import | keyword HTTP method/mutation |
| [test-draw-demo-matrix.mjs](../../scripts/test-draw-demo-matrix.mjs) | Unit assertions cho generator demo FE, không phải official draw E2E | Không xác định từ literal; kiểm config/import | không có keyword đủ để kết luận |
| [verify-match-administration-runtime.cjs](../../scripts/verify-match-administration-runtime.cjs) | Script xác minh runtime; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [verify-match-projections-runtime.cjs](../../scripts/verify-match-projections-runtime.cjs) | Script xác minh runtime; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [verify-match-realtime-runtime.cjs](../../scripts/verify-match-realtime-runtime.cjs) | Script xác minh runtime; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |
| [verify-match-reports-runtime.cjs](../../scripts/verify-match-reports-runtime.cjs) | Script xác minh runtime; không mặc định chỉ đọc | Không xác định từ literal; kiểm config/import | keyword UPDATE; keyword HTTP method/mutation |

### B.2. SQL reset có cả bản preview thực thi DML

Các file dưới thuộc [backup reset ngày 27/11](../../backups/demo-tournament-review-reset-20261127). Đã đọc cấu trúc lệnh để phân loại, **không thực thi**. Bản `.preview.sql` có DELETE/UPDATE thật bên trong transaction rồi ROLLBACK; không đồng nghĩa `BEGIN READ ONLY`, và vẫn có thể lock, chạy trigger hay gặp immutable-history guard. Chỉ tên “preview” không đủ cho phép chạy.

Danh sách sau là keyword/đối tượng của các câu đứng đầu dòng, không phải toàn bộ AST/WHERE/cascade và không phải thứ tự reset được duyệt. Cần tính thêm các bảng/version/triggers xuất hiện sau ngày tạo script; không coi bộ SQL cũ là bộ reset đầy đủ schema hiện hành.

| File | Transaction kết thúc | Đối tượng DELETE/UPDATE được nhận diện |
| --- | --- | --- |
| [reset-sfl-discipline.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-discipline.preview.sql) | ROLLBACK sau DML | `DELETE FROM cards`; `DELETE FROM complaint_appeals`; `DELETE FROM complaints`; `DELETE FROM disciplinary_decisions`; `DELETE FROM suspensions` |
| [reset-sfl-discipline.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-discipline.sql) | COMMIT | `DELETE FROM cards`; `DELETE FROM complaint_appeals`; `DELETE FROM complaints`; `DELETE FROM disciplinary_decisions`; `DELETE FROM suspensions` |
| [reset-sfl-match.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-match.preview.sql) | ROLLBACK sau DML | `DELETE FROM lineups`; `DELETE FROM match_bracket_qualification_sources`; `DELETE FROM match_bracket_slots`; `DELETE FROM match_clock_action_history`; `DELETE FROM match_clock_states`; `DELETE FROM match_demo_time_history`; `DELETE FROM match_demo_times`; `DELETE FROM match_event_discipline_outbox`; `DELETE FROM match_event_history`; `DELETE FROM match_events`; `DELETE FROM match_fixture_generations`; `DELETE FROM match_forfeit_decisions`; `DELETE FROM match_group_lot_draws`; `DELETE FROM match_knockout_qualifications`; `DELETE FROM match_operation_rule_bindings`; `DELETE FROM match_pause_requests`; `DELETE FROM match_preparation_issues`; `DELETE FROM match_realtime_events`; `DELETE FROM match_report_reviews`; `DELETE FROM match_reports`; `DELETE FROM match_result_correction_requests`; `DELETE FROM match_results`; `DELETE FROM match_shootout_history`; `DELETE FROM match_shootouts`; `DELETE FROM match_squad_history`; `DELETE FROM match_squads`; `DELETE FROM matches`; `DELETE FROM standings` |
| [reset-sfl-match.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-match.sql) | COMMIT | `DELETE FROM lineups`; `DELETE FROM match_bracket_qualification_sources`; `DELETE FROM match_bracket_slots`; `DELETE FROM match_clock_action_history`; `DELETE FROM match_clock_states`; `DELETE FROM match_demo_time_history`; `DELETE FROM match_demo_times`; `DELETE FROM match_event_discipline_outbox`; `DELETE FROM match_event_history`; `DELETE FROM match_events`; `DELETE FROM match_fixture_generations`; `DELETE FROM match_forfeit_decisions`; `DELETE FROM match_group_lot_draws`; `DELETE FROM match_knockout_qualifications`; `DELETE FROM match_operation_rule_bindings`; `DELETE FROM match_pause_requests`; `DELETE FROM match_preparation_issues`; `DELETE FROM match_realtime_events`; `DELETE FROM match_report_reviews`; `DELETE FROM match_reports`; `DELETE FROM match_result_correction_requests`; `DELETE FROM match_results`; `DELETE FROM match_shootout_history`; `DELETE FROM match_shootouts`; `DELETE FROM match_squad_history`; `DELETE FROM match_squads`; `DELETE FROM matches`; `DELETE FROM standings` |
| [reset-sfl-notification.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-notification.preview.sql) | ROLLBACK sau DML | `DELETE FROM delivery_logs`; `DELETE FROM notifications`; `DELETE FROM referee_assignment_email_deliveries` |
| [reset-sfl-notification.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-notification.sql) | COMMIT | `DELETE FROM delivery_logs`; `DELETE FROM notifications`; `DELETE FROM referee_assignment_email_deliveries` |
| [reset-sfl-scheduling.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-scheduling.preview.sql) | ROLLBACK sau DML | `DELETE FROM match_schedule_test_snapshots`; `DELETE FROM referee_assignment_email_attempts`; `DELETE FROM referee_assignment_messages`; `DELETE FROM referee_team_access_emails`; `DELETE FROM schedule_change_history`; `DELETE FROM schedule_referee_assignment_history`; `DELETE FROM schedule_referee_assignments`; `DELETE FROM schedule_referee_draft_slots`; `DELETE FROM schedule_referee_drafts`; `DELETE FROM schedule_referee_publications`; `DELETE FROM schedules`; `DELETE FROM tournament_referee_configurations`; `DELETE FROM tournament_referee_team`; `DELETE FROM tournament_schedule_resources` |
| [reset-sfl-scheduling.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-scheduling.sql) | COMMIT | `DELETE FROM match_schedule_test_snapshots`; `DELETE FROM referee_assignment_email_attempts`; `DELETE FROM referee_assignment_messages`; `DELETE FROM referee_team_access_emails`; `DELETE FROM schedule_change_history`; `DELETE FROM schedule_referee_assignment_history`; `DELETE FROM schedule_referee_assignments`; `DELETE FROM schedule_referee_draft_slots`; `DELETE FROM schedule_referee_drafts`; `DELETE FROM schedule_referee_publications`; `DELETE FROM schedules`; `DELETE FROM tournament_referee_configurations`; `DELETE FROM tournament_referee_team`; `DELETE FROM tournament_schedule_resources` |
| [reset-sfl-team.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-team.preview.sql) | ROLLBACK sau DML | `DELETE FROM organization_notification_outbox`; `DELETE FROM team_registration_approval_review_events`; `DELETE FROM team_registration_approval_reviews`; `DELETE FROM team_registration_change_request_events`; `DELETE FROM team_registration_change_requests`; `DELETE FROM team_registration_decision_outbox`; `DELETE FROM team_registration_versions`; `DELETE FROM team_registration_withdrawal_requests`; `DELETE FROM tournament_player_withdrawal_requests`; `DELETE FROM tournament_registration_drafts`; `UPDATE rosters`; `UPDATE team_registrations`; `UPDATE tournament_player_invitations` |
| [reset-sfl-team.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-team.sql) | COMMIT | `DELETE FROM organization_notification_outbox`; `DELETE FROM team_registration_approval_review_events`; `DELETE FROM team_registration_approval_reviews`; `DELETE FROM team_registration_change_request_events`; `DELETE FROM team_registration_change_requests`; `DELETE FROM team_registration_decision_outbox`; `DELETE FROM team_registration_versions`; `DELETE FROM team_registration_withdrawal_requests`; `DELETE FROM tournament_player_withdrawal_requests`; `DELETE FROM tournament_registration_drafts`; `UPDATE rosters`; `UPDATE team_registrations`; `UPDATE tournament_player_invitations` |
| [reset-sfl-tournament.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-tournament.preview.sql) | ROLLBACK sau DML | `DELETE FROM draws`; `DELETE FROM groups`; `DELETE FROM tournament_draw_assignments`; `DELETE FROM tournament_draw_groups`; `DELETE FROM tournament_draw_test_configs`; `DELETE FROM tournament_draw_test_snapshots`; `DELETE FROM tournament_draw_versions`; `DELETE FROM tournament_live_draw_events`; `DELETE FROM tournament_live_draw_picks`; `DELETE FROM tournament_live_draw_sessions`; `DELETE FROM tournament_player_participation_reservations`; `DELETE FROM tournament_registration_control_audit`; `DELETE FROM tournament_roster_lock_snapshots`; `DELETE FROM tournament_roster_withdrawal_adjustments`; `UPDATE tournament_player_participation_claims`; `UPDATE tournament_registration_reservations`; `UPDATE tournament_workflow_state`; `UPDATE tournaments` |
| [reset-sfl-tournament.sql](../../backups/demo-tournament-review-reset-20261127/reset-sfl-tournament.sql) | COMMIT | `DELETE FROM draws`; `DELETE FROM groups`; `DELETE FROM tournament_draw_assignments`; `DELETE FROM tournament_draw_groups`; `DELETE FROM tournament_draw_test_configs`; `DELETE FROM tournament_draw_test_snapshots`; `DELETE FROM tournament_draw_versions`; `DELETE FROM tournament_live_draw_events`; `DELETE FROM tournament_live_draw_picks`; `DELETE FROM tournament_live_draw_sessions`; `DELETE FROM tournament_player_participation_reservations`; `DELETE FROM tournament_registration_control_audit`; `DELETE FROM tournament_roster_lock_snapshots`; `DELETE FROM tournament_roster_withdrawal_adjustments`; `UPDATE tournament_player_participation_claims`; `UPDATE tournament_registration_reservations`; `UPDATE tournament_workflow_state`; `UPDATE tournaments` |
| [reset-stale-review-notes.preview.sql](../../backups/demo-tournament-review-reset-20261127/reset-stale-review-notes.preview.sql) | ROLLBACK sau DML | `UPDATE team_registrations` |
| [reset-stale-review-notes.sql](../../backups/demo-tournament-review-reset-20261127/reset-stale-review-notes.sql) | COMMIT | `UPDATE team_registrations` |

### B.3. Dumps ở root và rủi ro xuất dữ liệu

Các dump SQL tại root được kiểm kê tên/kích thước; không restore hoặc đưa nội dung rows vào báo cáo. Có thể chứa tài khoản, password hashes, token, email hoặc dữ liệu lịch sử. Chúng không phải migration, không phải seed được bảo đảm idempotent và không phải bằng chứng restore đã thử thành công. Không phân phối dump cùng báo cáo công khai.

| Dump hiện hữu | Bytes |
| --- | ---: |
| [backup-before-demo-review-20261124.sql](../../backup-before-demo-review-20261124.sql) | 4440092 |
| [backup-before-registration-queue-20261125-001.sql](../../backup-before-registration-queue-20261125-001.sql) | 5357575 |
| [backup-before-step4-fixtures-20261124-001.sql](../../backup-before-step4-fixtures-20261124-001.sql) | 5282688 |
| [backup-before-step5-official-20261125-001.sql](../../backup-before-step5-official-20261125-001.sql) | 5752014 |
| [backup-before-step5-two-formats-20261125-001.sql](../../backup-before-step5-two-formats-20261125-001.sql) | 5849673 |
| [backup-before-step6-referee-team-20261125-001.sql](../../backup-before-step6-referee-team-20261125-001.sql) | 5943895 |
| [backup-before-waitlist-correction-20261125-001.sql](../../backup-before-waitlist-correction-20261125-001.sql) | 5542582 |

Ngoài ra còn các thư mục backup theo prompt match-operation và demo trong [backups/](../../backups). Bản [manifest reset](../../backups/demo-tournament-review-reset-20261127/manifest.json) chỉ mô tả một lần chuẩn bị trước đây; không dùng nó làm bằng chứng toàn bộ dữ liệu hiện tại thuộc phạm vi được xóa. Không xuất secrets/cookies hoặc đọc nội dung dump để sao chép thông tin đăng nhập vào báo cáo.

## Phụ lục C. Kiểm tra báo cáo và tính toàn vẹn

- Đủ 17 mục nghiệp vụ; ma trận có **124 tình huống chính và 9 dòng GAP**, không tính chúng là 124 kết quả pass. Các phụ lục catalog và inventory phục vụ truy vết.
- Catalog đối soát: 137 bảng/1.324 cột/521 constraints/400 indexes/39 triggers trong tám DB chính thức. Counts và schema được đọc trong transaction read-only; không execute các SQL được ghi trong phụ lục.
- Phép so sánh SHA-256 trước/sau trên **831 file, 15.777.067 bytes** trong apps, services, packages, scripts, docs, infrastructure (các đuôi source/config/tài liệu đã chọn; bỏ node_modules, dist, backup, output, .git và báo cáo mới này) cho cùng fingerprint: `28eaab47beb05410b6af1c27e6dbaa34450871b6725fbe19c916596e8670954e`. Đây là bằng chứng các file được theo dõi không đổi trong audit; không phải chứng nhận toàn bộ filesystem/DB bất biến.
- Git status giữ các chỉnh sửa UI có sẵn của Prompt 1–4; báo cáo này là tệp mới duy nhất do nhiệm vụ hiện tại tạo. Không rollback, reset hoặc commit các chỉnh sửa cũ.
- Kiểm các link tương đối trong báo cáo trỏ tới file/thư mục tồn tại. Không kiểm link luật bên ngoài hay khẳng định nội dung trang bên ngoài đã được xác minh.
- Không chạy build, test ghi dữ liệu, seed/reset/restore/migration, không đổi SMTP hoặc session, không sửa source. Các worker có sẵn có thể tiếp tục hoạt động độc lập; không suy ra dữ liệu toàn hệ thống đứng yên trong thời gian đọc.

Báo cáo dừng ở baseline và các giới hạn nêu trên; chưa thực hiện phương án reset hay phân bổ dữ liệu.

