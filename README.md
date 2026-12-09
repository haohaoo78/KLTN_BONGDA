# Hệ thống quản lý giải bóng đá sinh viên

Monorepo **Microservices** cho đồ án / khóa luận — quản lý giải đấu, đội bóng, lịch thi đấu và kết quả.

## Tech stack

Node.js 20 · TypeScript · Express · React (Vite) · PostgreSQL · Redis · Docker · GitHub Actions

## Cấu trúc nhanh

| Thư mục | Mô tả |
|---------|--------|
| `apps/api-gateway` | API Gateway |
| `apps/web-client` | Giao diện web |
| `services/*` | Năm backend service hiện tại: Auth, Organization, Tournament, Match, Notification |
| `packages/shared` | Shared types/constants |

Tổng quan kiến trúc hiện tại, cây source, API, database ownership và luồng giao tiếp: **[PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)**.
Mapping service, bảng dữ liệu, API và lộ trình chuyển đổi an toàn: **[docs/REFACTOR_8_TO_5.md](./docs/REFACTOR_8_TO_5.md)**.
API Gateway route ownership và tương thích endpoint: **[docs/API_ROUTING.md](./docs/API_ROUTING.md)**.
Chi tiết tiến độ và kiến trúc hiện tại: **[docs/PROJECT_STATUS_OVERVIEW.md](./docs/PROJECT_STATUS_OVERVIEW.md)**.
Kết quả audit và các cổng còn lại trước production: **[docs/PROJECT_AUDIT_AND_PLAN.md](./docs/archive/PROJECT_AUDIT_AND_PLAN.md)**.
Tài khoản demo development và ma trận kiểm tra quyền: **[docs/DEMO_ACCOUNTS_AND_TESTING.md](./docs/archive/DEMO_ACCOUNTS_AND_TESTING.md)**.

### Các miền nghiệp vụ mục tiêu

| Service | Trách nhiệm |
|---|---|
| Auth Service | Tài khoản, vai trò, đăng nhập, xác minh email, password reset |
| Organization Service | Trường, đội, cầu thủ, membership, đại diện đội |
| Tournament Service | Giải đấu, điều lệ, đăng ký, điều kiện, duyệt đội và danh sách tham dự |
| Match Service | Lịch, sân, trọng tài, trận đấu, kết quả, BXH và kỷ luật |
| Notification Service | Thông báo trong ứng dụng và email giao dịch |

**Trạng thái chuyển đổi:** Compose hiện chạy 5 backend runtime: Auth, Organization, Tournament, Match và Notification. Auth/User và Match/Scheduling/Discipline đã được hợp nhất ở runtime; dữ liệu vẫn nằm trong các database nguồn được giữ nguyên. Registration/roster vẫn thuộc Organization, chưa chuyển sang Tournament. Xem [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md); không xóa database nguồn trong giai đoạn này.

## Chạy toàn bộ hệ thống bằng Docker

```powershell
docker compose --env-file .env -f docker-compose.yml -p student-football-league --profile apps up -d --build --wait web-client
docker compose ps
```

Compose reads the root `.env` automatically. The local `.env` in this workspace contains local SMTP settings; keep it private and never use development database passwords or application secrets in production. For a fresh checkout, copy `.env.example` to `.env` and provide real SMTP credentials before enabling account registration.

Giao diện: `http://localhost:5173`  
API Gateway: `http://localhost:8080/health`

### Đổi địa chỉ công khai

Sửa **`APP_PUBLIC_URL` trong `.env` ở thư mục gốc**, rồi chạy lại lệnh `up` trên từ thư mục gốc. Giá trị chỉ gồm giao thức, tên miền và cổng nếu có, không thêm đường dẫn hay hash. Nếu PowerShell đã có biến `APP_PUBLIC_URL`, bỏ biến đó khỏi phiên shell để Compose dùng giá trị trong file (biến của shell có ưu tiên cao hơn).

| Môi trường | Ví dụ `APP_PUBLIC_URL` | Điểm tiếp nhận |
| --- | --- | --- |
| Localhost | `http://localhost:5173` | Mở URL trực tiếp trên máy chạy Docker. |
| Cloudflare Tunnel | URL HTTPS mà tunnel đang cấp cho bạn | Nếu chạy connector trên máy chủ, trỏ tới `http://127.0.0.1:5173`. Connector trong Docker Desktop hiện tại dùng `http://host.docker.internal:5173`. Khi URL tunnel đổi, cập nhật lại `.env`. |
| VPS với tên miền riêng | `https://sanco.vn` | DNS và TLS tại reverse proxy trên VPS; chuyển toàn bộ website và `/api/` tới `http://127.0.0.1:5173`, không buffer các luồng SSE. |

Frontend gọi API và luồng cập nhật SSE theo origin của trang; không cần build lại với một base URL khác hoặc cấu hình WebSocket riêng. Gateway dùng origin công khai cho CORS; liên kết trong **email gửi mới** dùng origin đó. Cookie có thuộc tính `Secure` khi cấu hình HTTPS; điều này không đổi `NODE_ENV`. Các cổng Docker chỉ bind vào loopback của máy chủ; các service tiếp tục gọi nhau qua Docker Network.

Cloudflare Quick Tunnel (`*.trycloudflare.com`) dùng được để thử giao diện, API và đăng nhập, nhưng [không hỗ trợ SSE](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/#limitations). Để thử luồng trực tiếp, dùng Localhost, Cloudflare Tunnel có hostname riêng hoặc reverse proxy trên VPS có hỗ trợ SSE.

Demo vẫn do các cờ riêng và quyền hiện tại kiểm soát. Gateway chỉ phục vụ các API Demo/Test khi cả `APP_PUBLIC_URL` và hostname thực tế của yêu cầu đều là loopback. Reverse proxy/tunnel cần giữ hostname mà người dùng truy cập khi chuyển tiếp. Không dùng tài khoản/dữ liệu demo làm dữ liệu triển khai công khai.

Năm job migration là one-shot runners, không phải backend runtime thứ sáu trở đi. Auth migration runner nâng cấp cả `sfl_auth` và `sfl_user`; Match runner nâng cấp `sfl_match`, `sfl_scheduling` và `sfl_discipline`. Các database cũ được giữ nguyên và vẫn do runtime đích tương ứng sử dụng; không có thao tác gộp hoặc xóa dữ liệu.

Chạy migration thủ công sau khi build image (Compose sẽ khởi động PostgreSQL nếu cần):

```powershell
docker compose --profile apps run --rm auth-migrate
docker compose --profile apps run --rm tournament-migrate
docker compose --profile apps run --rm organization-migrate
docker compose --profile apps run --rm match-migrate
docker compose --profile apps run --rm notification-migrate
```

`auth-migrate` dùng cả `DATABASE_URL` và `ACCOUNT_DATABASE_URL`; `match-migrate` dùng `DATABASE_URL`, `SCHEDULING_DATABASE_URL` và `DISCIPLINE_DATABASE_URL`. Khi khởi động Compose bình thường, mỗi runtime tự chờ job migration sở hữu trước khi chạy.

Mỗi database lưu số phiên bản trong bảng `sfl_schema_migrations`. Migration nền tảng phiên bản 1 được áp dụng trong transaction, có khóa advisory để tránh hai runner cùng cập nhật một database. Trên database hiện hữu, nó chạy các câu lệnh schema có tính idempotent để tạo phần còn thiếu; không xóa bảng hoặc dữ liệu. Nếu schema cũ không tương thích, migration dừng và transaction được rollback thay vì tự ý chuyển đổi dữ liệu. Không chỉnh sửa migration đã áp dụng; thêm phiên bản mới cho các thay đổi schema về sau.

Tournament database hiện có migration phiên bản 2 cho cấu hình phạm vi/trường, thể thức bóng đá và giải, giới hạn đội/cầu thủ, điều lệ có cấu trúc và thứ tự tiêu chí xếp hạng. Form tạo giải yêu cầu thông tin ban tổ chức, liên hệ, thời gian đăng ký/thi đấu và điều kiện tham gia. Backend lưu giải, kỳ đăng ký, điều lệ, trường được phép và tiêu chí xếp hạng trong cùng một transaction; lỗi ở một phần sẽ rollback toàn bộ lần tạo. Migration được áp dụng qua job `tournament-migrate` khi chạy Compose.

Trước khi nâng cấp production, sao lưu database. Không có migration rollback tự động vì rollback DDL có thể làm mất dữ liệu; phương án phục hồi là dừng ứng dụng, khôi phục bản backup đã xác minh, rồi triển khai lại phiên bản tương ứng. Khôi phục production cần được diễn tập riêng trên bản sao dữ liệu.

### Email SMTP thật

Mail xác minh tài khoản và đặt lại mật khẩu luôn được Notification gửi qua SMTP thật đến đúng địa chỉ người dùng nhập trong form; không có Mailpit hay hộp thư giả lập. Auth chỉ báo đăng ký thành công sau khi nhà cung cấp SMTP chấp nhận email, nếu gửi lỗi API trả lỗi để người dùng thử lại/gửi lại xác minh.

Cấu hình trong `.env` (không đưa file này vào Git):

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`
- `SMTP_USER`, `SMTP_PASS` (có thể để trống nếu nhà cung cấp không yêu cầu xác thực)
- `MAIL_FROM` (địa chỉ đã được nhà cung cấp xác thực; nếu bỏ trống, dùng `EMAIL_FROM` cũ hoặc `SMTP_USER`), `MAIL_FROM_NAME`
- `APP_PUBLIC_URL` (origin HTTPS của website; CORS và mọi liên kết email được dẫn xuất từ đây)
- `NODE_ENV=production`, `COOKIE_SECURE=true`, và các secret mạnh `SESSION_SECRET`, `INTERNAL_API_KEY`
- `COMPOSE_PROFILES=apps`, `SEED_DEMO_USERS=false`

Thay cả `POSTGRES_PASSWORD` bằng một mật khẩu mạnh dùng ký tự URL-safe (ví dụ chuỗi hex ngẫu nhiên), vì giá trị này được dùng trong connection URL của từng service. `.env.example` để trống các thông tin SMTP thật; không bật luồng đăng ký đến khi đã điền cấu hình provider. Gmail yêu cầu bật xác minh 2 bước và dùng App Password; không dùng mật khẩu đăng nhập thông thường. Khi provider từ chối hoặc không liên lạc được, API trả lỗi thay vì báo gửi thành công.

Các file `.env` bị loại khỏi Git và Docker build context; chỉ các file mẫu `.env.example` được phép theo dõi. Tài khoản email dùng làm người gửi cần được provider cho phép gửi SMTP; với Gmail hãy dùng App Password. Kiểm thử đăng nhập SMTP không tự gửi thư; cần một địa chỉ nhận thật để xác nhận thư đăng ký được giao tới hộp thư ngoài.

```powershell
# Cập nhật các biến môi trường production trước khi chạy.
docker compose --env-file .env -f docker-compose.yml -p student-football-league --profile apps up -d --build --wait web-client
```

Luồng tài khoản: đăng ký → email xác minh → đăng nhập. Tính năng quên mật khẩu gửi liên kết có hạn một giờ; token xác minh và reset được hash khi lưu, chỉ sử dụng một lần.

## Bộ kiểm thử chính thức Sân Cỏ

Tại thư mục gốc trong PowerShell, dùng đúng ba lệnh:

```powershell
.\scripts\demo-setup.ps1
.\scripts\demo.ps1 on
.\scripts\demo.ps1 off
```

[demo-setup.ps1](./scripts/demo-setup.ps1) xác định stack phát triển chính thức, khởi động/migrate nếu cần và yêu cầu xác nhận trước khi reset dữ liệu. Theo yêu cầu người dùng, lượt mới **không backup**: không nén volume hoặc tạo pg_dump, dữ liệu nghiệp vụ cũ được xóa để tạo bộ mới. Giữ schema, migration, volume, database ngoài tám miền và cấu hình SMTP/Compose nhỏ. Bộ mục tiêu có 524 tài khoản, 24 đội, 480 cầu thủ và 4 giải; chỉ BTC IUH tổ chức giải. Mỗi lần chạy lại đưa dữ liệu về trạng thái đầu bộ kiểm thử. Các seed kiểm thử cũ đã được thay thế, không dùng để khởi tạo bộ này.

[demo.ps1](./scripts/demo.ps1) bật/tắt các nút, API và thời gian Demo trên Docker, build/recreate các ứng dụng liên quan và kiểm cấu hình thực tế. Hai lệnh on/off không reset dữ liệu, thay SMTP hoặc xóa volume. Setup sử dụng cùng cơ chế bật Demo.

Trong reset/seed, email trực tiếp và hàng đợi bị tạm ngừng; cấu hình SMTP gốc được khôi phục kể cả khi lỗi, email seed không được để flush sau đó. Gmail trong bộ dữ liệu là định danh giả lập, mật khẩu chung **123456789**, không phải inbox để kiểm gửi thật. Máy mới chưa có SMTP vẫn seed được; luồng đăng ký/xác minh/reset sau seed cần provider SMTP thật và địa chỉ nhận thuộc quyền sử dụng.

Xem [toàn bộ tài khoản và hai đội chung kết](./docs/OFFICIAL_DEMO_ACCOUNTS.md), [hướng dẫn kiểm thử](./docs/OFFICIAL_DEMO_TEST_GUIDE.md), [hướng dẫn khởi tạo/khôi phục](./docs/OFFICIAL_DEMO_SEED_GUIDE.md) và [báo cáo bằng chứng thực tế](./docs/OFFICIAL_DEMO_SEED_REPORT.md). Tài liệu thiết kế ghi rõ CHƯA XÁC MINH cho bước chưa chạy; không coi typecheck/build/healthcheck là kiểm thử nghiệp vụ hoặc SMTP inbox.

## Chạy từng phần khi phát triển

```powershell
pnpm install
pnpm run build
docker compose up -d postgres redis
pnpm dev:gateway
pnpm dev:web
```

Frontend dev server: `http://localhost:5173` (proxy API đến Gateway cổng 8080).

## Dừng hệ thống

```powershell
docker compose --profile apps down
```

Không thêm `-v` khi dừng nếu muốn giữ dữ liệu PostgreSQL/Redis.

### Sao lưu và khôi phục PostgreSQL

Sao lưu toàn bộ databases trong PowerShell:

```powershell
docker exec sfl-postgres pg_dumpall -U sfl > .\sfl-backup.sql
```

Khôi phục chỉ vào instance PostgreSQL đã chuẩn bị đúng user/database và đã sao lưu dữ liệu hiện có:

```powershell
Get-Content .\sfl-backup.sql -Raw | docker exec -i sfl-postgres psql -U sfl
```

Không lưu bản sao lưu chứa dữ liệu cá nhân trong Git. Quy trình khôi phục trên chưa được thử với bản dump production.

## CI

Push/PR lên `main` hoặc `develop` → workflow `.github/workflows/ci.yml` (install, lint, typecheck, build, validate compose).

## License

Dự án học thuật — điều chỉnh license theo quy định trường/khoa.
