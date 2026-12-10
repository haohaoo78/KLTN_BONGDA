# Sân Cỏ — Khởi tạo bộ dữ liệu Demo trên VPS Ubuntu

**Kết luận:** Có thể dùng lại bộ seed hiện tại trên một stack **Demo riêng tư** trên VPS Ubuntu. Không chạy seed này trên stack đang phục vụ công khai hoặc lưu dữ liệu thật: bộ fixture gồm 524 tài khoản dùng chung mật khẩu. Script tiếp tục từ chối production và URL công khai. Nếu VPS dùng cho production, chỉ áp dụng Compose/migration và khởi tạo tài khoản thật theo quy trình quản trị; không nạp bộ fixture.

Nút reset đã được bỏ khỏi giao diện Admin, mục xem môi trường vẫn còn. Công tắc Demo không thay đổi. Lệnh Ubuntu dùng cùng manifest, nghiệp vụ seed, kiểm tra cuối lượt, bảo vệ trận chung kết và tạm chặn SMTP của quy trình Windows; không tạo bộ dữ liệu khác.

## Triển khai lần đầu

1. SSH vào VPS và vào thư mục repo. Cần Node.js 20+, pnpm theo phiên bản repo, Bash, `flock` (util-linux) và Docker Engine/Compose V2 chạy trên chính máy, qua `/var/run/docker.sock`.
2. Tạo `.env` từ mẫu nếu chưa có, đặt bí mật riêng cho VPS, `NODE_ENV=development`, `APP_PUBLIC_URL=http://localhost:5173`, `COOKIE_SECURE=false` và `SEED_DEMO_USERS=false`. Muốn dùng công tắc trên Admin thì đặt `DEMO_RUNTIME_MANAGEMENT_ENABLED=local`. Giữ tất cả cổng Docker ở loopback. Không gắn reverse proxy, Cloudflare Tunnel công khai hay ingress ngoài vào stack này; kiểm tra đó là trách nhiệm vận hành vì script không nhìn được ingress nằm ngoài project.
3. Cài dependency phục vụ script và chạy Compose lần đầu để dựng stack và áp dụng migration:

   ```bash
   corepack pnpm install --frozen-lockfile
   docker --host unix:///var/run/docker.sock compose -f docker-compose.yml --env-file .env -p student-football-league --profile apps up -d --build --wait
   bash scripts/demo-setup.sh --check
   bash scripts/demo-setup.sh --execute
   ```

   `--check` chỉ kiểm tra đích, không dừng service, không tạo backup và không xóa dữ liệu. `--execute` sẽ hiển thị project, 8 database, Redis DB 0 và mã lượt; nhập nguyên văn câu xác nhận **chỉ khi đây là stack Demo có thể thay dữ liệu**.

4. Truy cập riêng qua SSH từ máy của bạn, không mở cổng PostgreSQL/Redis/Gateway trên firewall:

   ```bash
   ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:5173:127.0.0.1:5173 user@vps
   ```

   Sau đó mở `http://localhost:5173`. Dừng frontend local nếu nó đang chiếm cổng này để tránh nhầm địa chỉ.

## Tạo lại bộ dữ liệu sau này

Trên **chính VPS**, trong cùng thư mục repo, chạy lại `bash scripts/demo-setup.sh --check`, sau đó `bash scripts/demo-setup.sh --execute`. Không chạy lại build hoặc deploy. Script khóa một lượt chạy cho repo, sao lưu khi đã xác nhận, kiểm tra đích rồi dùng lại image đang có. Có cửa sổ bảo trì: writer được dừng, dữ liệu nghiệp vụ của 8 database và Redis DB 0 bị thay, schema/migration/volume giữ nguyên. Phiên đăng nhập cũ sẽ mất; trạng thái Demo lưu trong Redis cũng mất và trở về giá trị mặc định của stack. Dùng Admin để bật lại nếu cần. Script không sửa `.env` để bật Demo.

- Backup ở `backups/official-system-test/<run-id>/`, checkpoint riêng tư ở `.local-legacy-config/system-test-data/<run-id>/`. Backup gồm bản lạnh PostgreSQL/Redis và dump của 8 database; script kiểm tra archive, catalog và checksum. Không coi đó là kiểm thử khôi phục.
- Nếu reset **đã hoàn tất** nhưng seed dừng giữa chừng, lưu log rồi dùng `bash scripts/demo-setup.sh --resume <run-id>` trên cùng VPS. Lệnh kiểm lại container/volume của lượt gốc, không reset lần nữa. Nếu reset chưa hoàn tất, lệnh resume từ chối: không chạy lượt mới đè lên, kiểm tra checkpoint và backup trước.
- Có thể xác minh fixture vừa tạo bằng `bash scripts/demo-setup.sh --verify <run-id>` trước khi chỉnh sửa dữ liệu thi đấu.

## Rà soát địa chỉ

| Hạng mục | Kết quả |
| --- | --- |
| Đích reset | Runner Ubuntu dùng socket Docker cục bộ cố định, không dùng Docker context từ xa. Đối chiếu tên project và thư mục Compose, container/volume, URL nội bộ, 8 tên database và Redis DB 0. Chỉ chấp nhận các cổng publish ở loopback. |
| Localhost, API và database | `localhost:5173` là web qua SSH; runner gọi Gateway tại `127.0.0.1:8080` và kết nối PostgreSQL qua cổng loopback lấy từ container đúng project. Ứng dụng dùng DNS nội bộ Docker, không dùng các địa chỉ loopback này để kết nối chéo service. Frontend gọi `/api` cùng origin qua Nginx. |
| Realtime | Trang trận, thông báo và bốc thăm dùng SSE, không có WebSocket riêng cần cấu hình. Với HTTPS ở môi trường công khai, reverse proxy cần chuyển tiếp SSE không buffer. Demo qua SSH không cần proxy WebSocket. |
| Cấu hình | [.env.example](../.env.example) là mẫu. `APP_PUBLIC_URL` điều khiển origin công khai và liên kết; `COOKIE_SECURE=true` dùng với HTTPS production. Đặt riêng `SESSION_SECRET`, `INTERNAL_API_KEY`, `POSTGRES_PASSWORD` và SMTP; không phiên bản hóa `.env`. Không dùng địa chỉ VPS công khai cho stack fixture. |

## Kiểm tra trong lượt này

- Cú pháp Node/Bash, kiểm tra kiểu và build frontend thành công; bộ test an toàn/seed **86/86** đạt. Không reset, seed, push hoặc deploy.
- Trên Docker local, đã truy vấn chỉ đọc sổ migration của cả 8 database. Chốt kiểm tra đích từ chối do **Notification đang dùng URL HTTPS công khai**, trong khi Auth, Tournament, Match và Gateway dùng loopback. Đây là lệch cấu hình của container đang chạy; không sửa container hay `.env` trong lượt này. VPS Demo cần khởi động cả stack từ một cấu hình loopback nhất quán. SSE qua Gateway local trả HTTP 200 với `text/event-stream`.
- Chưa chạy lượt seed từ đầu đến cuối, chưa diễn tập khôi phục và chưa chạy trên VPS thật.
