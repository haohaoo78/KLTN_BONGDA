# Triển khai tách database Demo — SÂN CỎ, LOCAL

Phạm vi [thiết kế đã duyệt](./PRODUCTION_DEMO_MODE_DESIGN.md): một Compose project `student-football-league`, năm Microservices, một PostgreSQL và một Redis. Không sửa giao diện quản trị hay nghiệp vụ bóng đá. Không thao tác VPS, commit, push hoặc deploy. Các thay đổi giao diện có sẵn trong working tree được giữ nguyên.

## 1. Kiểm kê và sao lưu trước thay đổi

- Stack được xác nhận tại Docker Desktop context `desktop-linux`, với đúng bảy container ứng dụng và hai container hạ tầng. Sao lưu LOCAL tại `backups/data-mode/real-20261210154247852/`: tám archive PostgreSQL, một RDB, danh sách role không chứa mật khẩu và manifest SHA-256. Đã phục hồi thử cả tám archive và truy vấn được bảng trong mỗi database bằng PostgreSQL tạm; bản RDB cũng nạp được vào Redis tạm và trả lời `PING`/`DBSIZE`. Hai phép thử chỉ dùng Unix socket và thư mục tạm trong container hiện có, không ghi vào cluster/volume đang phục vụ. Khôi phục PostgreSQL dùng `--no-owner --no-privileges`, nên chưa phải diễn tập khôi phục toàn bộ quyền, DNS và chuyển lưu lượng.
- Đã ghi hash bảng nghiệp vụ theo database. Kiểm kê thấy 524/526 tài khoản trùng UUID manifest; 480/480 cầu thủ nối với tài khoản fixture; 24/24 đội có đội trưởng thuộc fixture. Đối chiếu tên giải trong manifest và người tạo xác định đủ bốn đích; theo khóa giải, có 45/45 hồ sơ, 810/810 dòng roster, 810/810 lời mời, 8/8 trận, 8/8 lịch và 2/2 án treo giò liên quan. Có 3.173/3.173 thông báo gắn với tài khoản fixture. Các con số liên kết **không phải** danh sách đủ điều kiện xóa.
- Sau khi bộ chính khởi động lại theo thời gian thực, xuất hiện chênh lệch dấu thời gian ở hai bảng projection của Tournament: 810 dòng claim và 45 dòng reservation vẫn giữ nguyên số lượng; các cột ghi nhận `updated_at` và `released_at` thay đổi tại lúc worker đồng bộ chạy lại. Bảy database chính còn lại có hash trùng mốc sao lưu ở lần kiểm tra đó. Không dùng mốc trước khi khởi động worker để tuyên bố tất cả byte dữ liệu giữ nguyên; runner kiểm riêng trước/sau mỗi lượt seed khi stack real đã dừng.
- Giữ nguyên các dòng đã kiểm kê và hai tài khoản ngoài manifest; không có thao tác dọn dữ liệu cũ. Nếu cần dọn sau, lập bản xem trước theo UUID gốc và khóa ngoại/quan hệ liên dịch vụ, phân loại dòng liên quan tới cả hai tập, xin xác nhận riêng và chuẩn bị khả năng khôi phục.

## 2. Ánh xạ và quyền truy cập

| Microservice | Biến | Database chính | Database Demo |
| --- | --- | --- | --- |
| Auth | `DATABASE_URL` | `sfl_auth` | `sfl_demo_auth` |
| Auth | `ACCOUNT_DATABASE_URL` | `sfl_user` | `sfl_demo_user` |
| Organization | `DATABASE_URL` | `sfl_team` | `sfl_demo_team` |
| Tournament | `DATABASE_URL` | `sfl_tournament` | `sfl_demo_tournament` |
| Match | `DATABASE_URL` | `sfl_match` | `sfl_demo_match` |
| Match | `SCHEDULING_DATABASE_URL` | `sfl_scheduling` | `sfl_demo_scheduling` |
| Match | `DISCIPLINE_DATABASE_URL` | `sfl_discipline` | `sfl_demo_discipline` |
| Notification | `DATABASE_URL` | `sfl_notification` | `sfl_demo_notification` |

Provisioning tạo tám database `sfl_demo_*` trong volume đang dùng, không chép database chính. Tạo nhóm vai trò chạy theo từng service: `sfl_real_{auth,organization,tournament,match,notification}`, `sfl_demo_{auth,organization,tournament,match,notification}`; thêm `sfl_demo_migrator` (owner bộ Demo) và `sfl_demo_reset` (thừa hưởng quyền owner **chỉ ở bộ Demo**). Không có superuser trong hai nhóm ứng dụng hoặc role reset. Giữ quyền kết nối đã có của các tài khoản hợp lệ, thu hồi `PUBLIC CONNECT` trên tám đích chính và thử kết nối TCP bằng mọi role Demo. PostgreSQL từ chối **56/56** lượt Demo → Thực tế và **40/40** lượt theo chiều ngược lại bằng các role runtime Thực tế. Các permission mới không thay đổi dòng nghiệp vụ.

[Manifest đích](../scripts/data-mode/targets.cjs) giữ khóa logic `sfl_*` cho seed, kiểm tra DSN theo bộ tên và role cố định. Bộ điều phối render toàn bộ biến trước khi tạo container, đọc lại env của tất cả container trước khi start, xác minh `current_database()`, `current_user`, marker Demo và health. Pool và listener dùng nguồn cấu hình hiện có, không thêm chọn DB theo request. Năm job migration chỉ có DSN Demo trong lần khởi tạo qua runner.

Điểm đọc DSN/pool theo service: Auth đọc `DATABASE_URL` tại [Auth config](../services/auth-service/src/config.ts) và [entry point](../services/auth-service/src/index.ts), hạch toán tài khoản đi qua [account config](../services/auth-service/src/account/config.ts) và [account pool](../services/auth-service/src/account/lib/db.ts). Organization dùng [organization pool](../services/organization-service/src/lib/db.ts); Tournament dùng [tournament pool](../services/tournament-service/src/lib/db.ts). Match giữ ba pool [trận](../services/match-service/src/lib/db.ts), [lịch](../services/match-service/src/scheduling/lib/db.ts) và [kỷ luật](../services/match-service/src/discipline/lib/db.ts). Notification khởi tạo pool ở [entry point](../services/notification-service/src/index.ts). Các giá trị fallback dev trong mã hiện hữu không được dùng bởi managed Compose: thiếu/sai DSN bị chặn trước khi khởi động; khi ngắt mode cũ, runner đóng cả tiến trình đang giữ pool, listener và SSE, không đổi DSN của kết nối đang mở.

## 3. Tệp thay đổi và cách vận hành

- [data-mode.cjs](../scripts/data-mode.cjs), [targets](../scripts/data-mode/targets.cjs), [Docker adapter](../scripts/data-mode/docker.cjs), [backup](../scripts/data-mode/backup.cjs), [provision](../scripts/data-mode/provision.cjs) và [Compose renderer](../scripts/data-mode/compose.cjs): một runner host, ghim image, khóa đồng thời, tệp trạng thái, role/marker, backup, chuyển mode, lối quay lại Real. Overlay private không ghi đè `.env` hay Compose trên VPS.
- [demo-setup.ps1](../scripts/demo-setup.ps1), [demo.ps1](../scripts/demo.ps1), [demo-setup.sh](../scripts/demo-setup.sh), [demo-control.cjs](../scripts/demo-control.cjs): chuyển lệnh cũ về runner; đường cũ đổi riêng cờ không áp dụng cho stack đã quản lý.
- [main](../scripts/system-test-data/main.cjs), [runtime seed](../scripts/system-test-data/runtime.cjs), [competition](../scripts/system-test-data/competition.cjs), [historical replay](../scripts/system-test-data/historical-replay.cjs), [outbox drain](../scripts/system-test-data/organization-outbox-drain.cjs), [verifier](../scripts/system-test-data/verify.cjs), [reset/mail isolation](../scripts/system-test-data/reset.cjs): dùng lại bộ fixture chính thức; đưa đích của cả replay và verifier về manifest; cấm lối reset legacy và bỏ lệnh flush Redis DB 0. Credential reset không lấy từ tài khoản khởi tạo PostgreSQL.
- [sessionStore.ts](../services/auth-service/src/services/sessionStore.ts), [kiểm thử mode](../scripts/system-test-data/data-mode.test.cjs) và [kiểm thử outbox](../scripts/system-test-data/organization-outbox-drain.test.cjs): phiên theo tiền tố và chỉ mục từng người dùng; Auth/Gateway dùng tên cookie theo mode/epoch. Redis ACL tách tiền tố, cấm scan/flush từ runtime; không flush Redis DB 0. Demo không nhận SMTP real, email bị chặn ở Notification, giữ nguyên hành vi SMTP ở real. Hai chế độ dùng khóa nội bộ khác nhau.

| Mục đích | Windows PowerShell | Linux private, chưa nghiệm thu VPS |
| --- | --- | --- |
| Trạng thái | `node scripts/data-mode.cjs status` | cùng lệnh |
| Kiểm kê chỉ đọc | `.\scripts\demo-setup.ps1 -PrepareOnly` | `bash scripts/demo-setup.sh --check` |
| Khởi tạo Demo | `.\scripts\demo-setup.ps1` | `bash scripts/demo-setup.sh --execute` |
| Dùng image đã có | `.\scripts\demo-setup.ps1 -SkipBuild` | `bash scripts/demo-setup.sh --execute --skip-build` |
| Reset có xác nhận, sau khi dữ liệu Demo đã sẵn sàng và đang ở Demo | `.\scripts\demo-setup.ps1 -SkipBuild -ConfirmReset 'RESET student-football-league DEMO'` | `bash scripts/demo-setup.sh --execute --skip-build --confirm 'RESET student-football-league DEMO'` |
| Chuyển chế độ, không reset | `.\scripts\demo.ps1 on` hoặc `.\scripts\demo.ps1 off` | `node scripts/data-mode.cjs on` hoặc `off` |
| Kiểm chứng fixture ban đầu | `.\scripts\demo-setup.ps1 -VerifyOnly` | `bash scripts/demo-setup.sh --verify` |
| Tiếp tục lượt seed Demo bị gián đoạn | `.\scripts\demo-setup.ps1 -ResumeRun <run-id>` | `bash scripts/demo-setup.sh --resume <run-id>` |
| Về Real khi Demo hỏng | `node scripts/data-mode.cjs recover-real` | cùng lệnh |

Sau khi bật cơ chế quản lý, dùng các lệnh trên để chuyển chế độ. Không chạy lệnh Compose trần để recreate ứng dụng trong khi runner đang chuyển mode/seed: lệnh trần không nạp overlay private. Nếu thực hiện bảo trì Docker thủ công, chạy `node scripts/data-mode.cjs verify` để kiểm cấu hình container đang chạy thay vì chỉ đọc trạng thái trên host.

Trên bản LOCAL chưa được quản lý, dùng `node scripts/data-mode.cjs backup` trước provisioning nếu muốn tách bước sao lưu, rồi `node scripts/data-mode.cjs provision --backup '<đường dẫn manifest in ra ở bước trước>'`. Có thể gọi lại provisioning với cùng manifest đã kiểm tra; không tự sinh bản sao lưu Real từ Redis đã bật ACL bằng lệnh sao lưu ban đầu. Không sao chép backup, journal hoặc secret vào Git.

```mermaid
flowchart LR
    A[CLI trên host] --> B[Khóa và ghi journal]
    B --> C[Dừng Web, Gateway và worker cũ]
    C --> D[Chọn đúng tám DSN và epoch]
    D --> E[Kiểm tra PostgreSQL, Redis và service]
    E -->|Đạt| F[Mở lại Web]
    E -->|Lỗi| G[Về mode an toàn hoặc giữ bảo trì]
```

Reset dùng lệnh setup khi Demo đang hoạt động và đã seed. Nó yêu cầu xác nhận riêng `RESET student-football-league DEMO`, sao lưu bộ Demo, dừng ứng dụng, kiểm tra role + marker + kết nối đang mở, rồi truncate **chỉ bộ Demo** và giữ migration ledger. Lần đầu không truncate. Nếu chuyển thất bại, runner thử cấu hình an toàn đã ghim; nếu không xác minh được thì giữ bảo trì. Không đặt credential vào tham số dòng lệnh hoặc commit output. Thư mục private lưu `activeMode`, `requestedMode`, `phase`, `modeEpoch`, release và log chứng cứ; bí mật tách riêng. Biến được tạo theo mode: `SFL_DATA_MODE`, `SFL_MODE_EPOCH`, `SFL_SESSION_PREFIX`, DSN hiện có, `REDIS_URL`, `SESSION_COOKIE_NAME`, `REFRESH_COOKIE_NAME`; Linux private cần khai báo `SFL_PRIVATE_DEMO_INGRESS=confirmed` sau khi người vận hành kiểm ingress. Người dùng cần đăng nhập lại sau mỗi lần đổi mode; CLI không mang cookie hoặc phiên cũ sang mode mới.

## 4. Giới hạn của đợt này

- Chưa nối Frontend/Admin với host runner, không cấp Docker socket/root cho ứng dụng. Prompt 3 sẽ nối cơ chế yêu cầu hành động cố định và hiển thị chuyển đổi/bảo trì; Prompt 4 kiểm soát ingress, release bundle, khôi phục và nghiệm thu lại trên Ubuntu.
- Không chạy fixture có mật khẩu chung sau reverse proxy/tunnel công khai. CLI hiện khóa origin Demo vào loopback và các port cục bộ; phải kiểm ingress bên ngoài Compose. Không chuyển VPS public sang profile test để mở tính năng. Release cho VPS cần đóng gói CLI và module `data-mode`, hệ thống seed/manifest, catalog nguồn Organization, `pg`/`bcryptjs` cho runner Node, năm đích migration và tham chiếu image Auth–Gateway–Web–Microservices từ GHCR; riêng file secret, journal và snapshot cấu hình tạo trên host sau cấp quyền. Cần thay bước kiểm image local bằng image release đã pull, và xác minh kênh riêng cho seed khi Postgres không công khai cổng. Không build trên VPS, seed không nằm trong CI/CD, không dùng SSH key CI cho khôi phục vận hành.
- Không tự rollback dữ liệu chính nếu lỗi; quay lại runtime real đã ghim mà không restore database. Với setup bị gián đoạn giữa chừng, lưu checkpoint riêng để xác định giai đoạn; không tự chạy lại thao tác phá hủy.
- Nếu Web không trở lại sau lỗi, xem `status` và chờ tiến trình đang giữ khóa kết thúc; nếu tiến trình đã chết, dùng `recover-real`. Chỉ dùng `-ResumeRun` với mã checkpoint do CLI ghi. Nếu không có checkpoint hợp lệ, giữ archive Demo để phục hồi vào môi trường tách biệt trước khi quyết định bước tiếp theo; không xóa lock bằng tay hoặc chạy seed legacy. Auth/phiên của Demo không bắt buộc để chạy lệnh khôi phục; Auth và Redis dùng chung vật lý vẫn phải hoạt động để phục vụ Thực tế sau khi phục hồi.
- VPS vẫn chỉ chạy một bộ container. Phần tăng chủ yếu là dung lượng cho tám database Demo, chỉ mục, WAL và các archive; không bắt buộc tăng RAM để chạy hai cụm. Khởi tạo/reset gây downtime cho website trong lúc chạy độc quyền. Cần đo thực tế trên VPS 2 GB, kiểm tra dung lượng trống và lưu ít nhất một bản sao lưu bên ngoài ổ đĩa VPS trước khi đưa chế độ này vào sử dụng.

## 5. Nghiệm thu trên Docker LOCAL

| # | Ca kiểm thử | Kết quả quan sát |
| --- | --- | --- |
| 1 | Tám database chính và tám Demo | Đạt: cùng PostgreSQL và giữ volume hiện tại. |
| 2 | Tách quyền PostgreSQL giữa hai bộ | Đạt: PostgreSQL từ chối 56/56 kết nối Demo → Thực tế và 40/40 kết nối Thực tế → Demo. |
| 3 | Năm migration job trên Demo | Đạt: đủ schema và ledger của tám đích Demo; không chạy lại init cluster. |
| 4 | Khởi tạo dữ liệu Demo hiện có | Đã tạo 524 tài khoản, 24 đội, bốn giải, 45 hồ sơ; TEST04 có tám trận được lập lịch, bảy trận được dựng bằng luồng nghiệp vụ, chung kết để trống phân công. |
| 5 | Verifier độc lập theo manifest | Đạt: 524/524 đăng nhập, 51 phép thử quyền, đối chiếu 810 dòng roster; chung kết TEST04 giữ nguyên, chưa có đội hình, diễn biến hay biên bản. |
| 6 | `demo.ps1 on` | Đạt: Web và năm service trở lại Demo ở epoch 10, không tự reset. |
| 7 | Health và đích kết nối của từng service trong Demo | Đạt ở cả cấu hình seed và cấu hình Demo hoạt động bình thường; Web chỉ mở sau verifier và health của runtime. |
| 8 | Thao tác Demo trên TEST01 | Đạt: BTC đóng đăng ký qua API Demo; trạng thái và offset được ghi vào database Demo. Chung kết TEST04 không bị tác động. |
| 9 | Tắt Demo và truy cập dữ liệu Thực tế | Đạt: `demo.ps1 off` đưa hệ thống về Thực tế epoch 12, Web HTTP 200; cookie còn hợp lệ ở Demo bị `/api/auth/me` tại Thực tế từ chối HTTP 401. Lệnh setup không được phép reset khi ở Thực tế. |
| 10 | Bật lại Demo, giữ tiến độ | Đạt: TEST01 vẫn đóng, giữ nguyên offset đã ghi; chung kết TEST04 vẫn `SCHEDULED`, không có diễn biến. |
| 11 | Reset Demo bằng CLI | Đạt: xác nhận riêng, sao lưu hết tám database Demo tại `backups/data-mode/demo-20261210172530856/`, rồi reset và hoàn tất run `20261210172612581` với `-SkipBuild`. |
| 12 | Kiểm tra bộ fixture sau reset | Đạt: 524 tài khoản, 24 đội, bốn giải, 45 hồ sơ và 810 roster; 524/524 lượt đăng nhập, 51 phép thử quyền. TEST01 lại mở đăng ký; chung kết TEST04 vẫn chưa phân công và chưa tác nghiệp. |
| 13 | So sánh database chính trước/sau reset | Đạt: fingerprint bảng `public` trùng ở cả 8/8 database chính khi các worker Thực tế đã dừng. Không dùng kết quả của lần bật/tắt thay cho bằng chứng reset. |
| 14 | Tài khoản reset không vào được tám database chính | Đạt tại cả tám database (nằm trong 56 lần từ chối ở mục 2). |
| 15 | DSN thiếu, sai host, sai tên, sai role | Đạt bằng kiểm thử tự động lớp bảo vệ; không chèn DSN sai vào stack đang chạy. |
| 16 | Thất bại giữa chừng và quay lại an toàn | Đạt: lỗi kiểm tra dữ liệu mồi, helper lịch sử và verifier không mở Web Demo; CLI đã quay về Thực tế, cho phép tiếp tục checkpoint. Khi reset chạy, lệnh kiểm tra live đồng thời bị từ chối bởi khóa; không thử gây hỏng giữa lúc truncate. |
| 17 | Quay về Thực tế khi Auth Demo dừng | Đạt: dừng đúng container Auth đang ở Demo, `recover-real` đưa đủ service về Thực tế ở epoch mới; health LOCAL HTTP 200. |
| 18 | Provision lần hai | Đạt: cùng tám database, không tạo trùng. |
| 19 | `-SkipBuild` | Đạt với image LOCAL đã có: migration và seed chạy mà không build lại. Auth đã được build riêng trước lần thử này để có hỗ trợ realm phiên. |
| 20 | Giữ mode sau restart Docker | Đạt: chạy `docker desktop restart` trên LOCAL, tiến trình PostgreSQL khởi động lại, toàn bộ container cần thiết healthy, giữ Demo epoch 11 và hai volume cũ. TEST01, chung kết và đăng nhập Demo vẫn đúng sau restart. |

Kiểm thử tự động ở lượt chạy lại ổn định: `node --test scripts/system-test-data/*.test.cjs services/auth-service/tests/*.test.cjs` — 103 đạt, 0 lỗi, 1 bỏ qua. Một lượt chạy trùng lúc Docker Desktop restart báo 1 lỗi; lỗi không tái hiện ở lượt chạy lại và chưa xác định nguyên nhân. Image Auth build thành công; trình bao Linux qua `bash -n`. Không coi kiểm thử tĩnh hoặc build Auth là bằng chứng đã nghiệm thu tác nghiệp trên trình duyệt hay VPS.

Trong lần hoàn tất khởi tạo, fingerprint của cả tám database chính trùng nhau ngay trước và sau lượt seed khi writer Thực tế đã dừng. Verifier email Demo xác nhận không có bản ghi SMTP đã gửi và không còn việc gửi đang chờ hoặc không chắc trạng thái. Kết nối `GET /api/matches/live/stream` qua Web/Gateway nhận `text/event-stream` trong cả Demo và Thực tế; chưa thử phát sự kiện mới từ dữ liệu Thực tế.

**Trạng thái bàn giao:** LOCAL đang ở `real / active / epoch 12`, hai volume còn nguyên, Web `localhost:5173/health` trả HTTP 200. Bộ Demo đã reset và giữ dữ liệu mồi để dùng lại, không cần seed lại khi bật. Lượt reset đầy đủ mất khoảng 30 phút trên LOCAL; nên khởi tạo trước buổi trình diễn. Dừng trước phần nối giao diện Admin và triển khai VPS.
