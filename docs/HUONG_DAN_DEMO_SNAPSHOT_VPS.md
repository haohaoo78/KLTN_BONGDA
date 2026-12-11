# Khởi tạo Demo và Snapshot riêng trên VPS Sân Cỏ

Trên VPS, cả **Thực tế** và **Demo** đều dùng **https://sanco.id.vn**. Không mở website trên LOCAL, không dùng SSH tunnel để xem Demo. Cả hai chế độ dùng một bộ container và chỉ một chế độ hoạt động tại một thời điểm. Demo dùng tám database, Redis được phân vùng và Snapshot riêng trên VPS; không chuyển dump, khóa ký hay tài khoản Thực tế từ LOCAL lên.

## 1. GitHub: đưa phiên bản mới lên VPS

Nếu VPS đã khởi tạo Demo, trước khi push hãy chọn **Về Thực tế** trên web và chờ trạng thái **active / real**. Bản ký mới cập nhật stack đang quản lý ở Thực tế: dùng lại quyền, volume, tám database mỗi bên và Snapshot hiện có. Không chạy seed/reset/migration trên VPS đã cài. Nếu schema thay đổi, reset đang dang dở hoặc phải khôi phục một lần cập nhật bị gián đoạn, quy trình từ chối; không sửa tay journal hoặc xoá baseline.

Mở **GitHub → Actions → Release Sân Cỏ to VPS** sau khi push; nếu job deploy bị bỏ qua, chọn **Run workflow → main → chọn deploy**. Chờ job deploy thành công. Nếu cập nhật ứng dụng thất bại sau khi mở bảo trì, script thử chạy lại bản trước; nếu cũng lỗi, hệ thống giữ bảo trì để kiểm tra. Không chạy phần 2 nếu VPS đã có Demo và Snapshot.

## 2. VPS: chuẩn bị và khởi tạo đúng một lần

Mở **Terminal VS Code Remote SSH trên VPS**, dùng tài khoản `root`. Cần Node.js từ 20 trở lên, Docker Compose và `flock`. Gói phát hành đã có script và dependency seed; không clone repo, không chạy npm install và không build Docker trên VPS.

```bash
cd /root/sanco
revision=$(cat .deploy/current)
demo_runner="/root/sanco/.deploy/releases/$revision/scripts/demo-vps.sh"
bash "$demo_runner" preflight
bash "$demo_runner" status
```

Chỉ tiếp tục nếu preflight đạt. Xác nhận Caddy chỉ proxy đến Web ở `127.0.0.1:5173` trên **chính VPS**, không trỏ trực tiếp tới Gateway hoặc service khác. Địa chỉ này chỉ là kết nối nội bộ của Caddy; laptop và điện thoại mở **https://sanco.id.vn**. Chọn thời gian bảo trì cho lần đầu vì cần dừng ứng dụng để chuyển dữ liệu một cách an toàn.

Khi đăng nhập Admin Thực tế trên website, mở `https://sanco.id.vn/api/users/me` để lấy UUID của chính tài khoản Admin đã xác minh. Trong Terminal VPS chạy:

```bash
read -rp 'UUID Admin Thực tế đã xác minh: ' real_admin_id
demo_admin_id=$(bash "$demo_runner" demo-admin-id)
bash "$demo_runner" configure "$real_admin_id" "$demo_admin_id"
export SFL_PRIVATE_DEMO_INGRESS=confirmed
bash "$demo_runner" initialize
bash "$demo_runner" snapshot-check
```

`configure` chỉ chạy một lần. `initialize` sao lưu Thực tế trước khi cấp quyền tách biệt, tạo/migrate tám database Demo, chạy bộ seed hiện có, kiểm chứng và ký Snapshot ngay trên VPS. Trong lần khởi tạo đầu tiên, Caddy có thể báo chưa kết nối được Web trong khi container cũ đã dừng. Khi hoàn thành, website đang ở **Demo**. Không chạy tiếp nếu có lỗi; dùng `bash "$demo_runner" status` và đọc log host. Không dùng `--reseed` hoặc xóa journal để vượt qua lỗi.

## 3. VPS: giữ bộ xử lý nút Admin chạy nền

Vẫn ở Terminal VPS, cài một dịch vụ host để không cần giữ Remote SSH mở. Đây không phải container hay microservice bổ sung.

```bash
node_bin=$(command -v node)
test -x "$node_bin" || exit 1
install -d -m 0755 /usr/local/sbin
cat >/usr/local/sbin/sanco-demo-watch-current <<'EOF'
#!/bin/bash
set -euo pipefail
cd /root/sanco
revision=$(cat .deploy/current)
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
exec bash ".deploy/releases/$revision/scripts/demo-vps.sh" watch
EOF
chmod 0755 /usr/local/sbin/sanco-demo-watch-current
cat >/etc/systemd/system/sanco-demo-watch.service <<EOF
[Unit]
Description=Sân Cỏ Demo operation dispatcher
After=docker.service
Requires=docker.service

[Service]
Type=simple
WorkingDirectory=/root/sanco
Environment=SFL_PRIVATE_DEMO_INGRESS=confirmed
Environment=PATH=$(dirname "$node_bin"):/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=/usr/local/sbin/sanco-demo-watch-current
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable sanco-demo-watch.service
systemctl restart sanco-demo-watch.service
systemctl status sanco-demo-watch.service --no-pager
```

Nếu service cũ đang ghim mã commit trong `ExecStart`, thực hiện phần này **một lần sau khi deploy mới thành công**, khi không có thao tác đang chạy. Từ đó service tự đọc bản hiện hành và chuyển theo bản cập nhật. Không chạy thêm `watch` song song. Xem nhật ký bằng `journalctl -u sanco-demo-watch.service -n 50 --no-pager`.

## 4. Trình duyệt: bật, tắt và Reset như LOCAL

Truy cập **https://sanco.id.vn** từ laptop hoặc điện thoại:

| Việc cần làm | Thao tác |
| --- | --- |
| Bật Demo | Đăng nhập **Admin Thực tế** → Cấu hình hệ thống → **Bật Demo** → nhập mã thao tác **Thực tế**. |
| Vào Demo | Sau khi bật tùy chọn bên dưới, thiết bị từ mạng kiểm thử vào thẳng màn hình **đăng nhập của Sân Cỏ**, không thấy hộp thoại của trình duyệt. Dùng **tài khoản Demo**, không dùng tài khoản Thực tế. |
| Reset Demo | Đăng nhập **Admin Demo** → Cấu hình hệ thống → **Reset dữ liệu Demo** → nhập mã thao tác **Demo**. Snapshot trên VPS được dùng để khôi phục; không seed lại. Đăng nhập Demo lại sau khi hoàn tất. |
| Về Thực tế | Admin Demo → **Về Thực tế** → nhập mã thao tác **Demo**. Sau đó đăng nhập tài khoản Thực tế. Không reset Demo. |

Ba giá trị khác nhau và chỉ đọc trên Terminal VPS:

```bash
cat /root/sanco/.local-legacy-config/data-mode/ui/vps-demo-access.txt
cat /root/sanco/.local-legacy-config/data-mode/ui/real/operation-code.txt
cat /root/sanco/.local-legacy-config/data-mode/ui/demo/operation-code.txt
```

Mật khẩu truy cập Demo chỉ dùng nếu truy cập từ ngoài mạng kiểm thử; không phải mật khẩu Admin hay mã thao tác host. Lúc bảo trì, API trả 503 và chỉ mở sau khi kiểm tra xong.

### Bỏ hộp thoại trình duyệt cho laptop/điện thoại kiểm thử

Sau khi deploy, sửa riêng cấu hình Caddy trên **VPS**. Ví dụ dưới đây dành cho Caddy nhận HTTPS trực tiếp; nếu có CDN/proxy trước Caddy, không đưa địa chỉ của proxy vào danh sách thiết bị. Thay `203.0.113.10/32` bằng **IP Internet của Wi-Fi kiểm thử** (không phải IP VPS hay IP `192.168…`). Laptop và điện thoại dùng cùng Wi-Fi thường có thể dùng cùng một IPv4.

```caddyfile
sanco.id.vn {
    @demo_testers remote_ip 203.0.113.10/32
    handle @demo_testers {
        reverse_proxy 127.0.0.1:5173 {
            header_up X-Sanco-Demo-Tester 1
        }
    }
    handle {
        reverse_proxy 127.0.0.1:5173 {
            header_up -X-Sanco-Demo-Tester
        }
    }
}
```

Caddy dùng [địa chỉ của kết nối trực tiếp](https://caddyserver.com/docs/caddyfile/matchers#remote_ip) và [đặt lại hoặc xóa header](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers). Giữ nguyên các tùy chỉnh TLS khác của site nếu có. Chỉ bật tùy chọn sau khi đã bảo đảm **mọi đường vào site** đều do Caddy kiểm tra IP và ghi đè/xóa header như trên, và Web chỉ bind loopback.

```bash
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
  systemctl reload caddy &&
  install -m 0644 /dev/null /root/sanco/.local-legacy-config/data-mode/ui/public/demo-trusted-proxy
```

Sau khi bật Demo, từ Wi-Fi kiểm thử trang vào thẳng Sân Cỏ; từ mạng khác xác thực Demo vẫn bật. Không xuất Snapshot, khóa hoặc mã lên Git. Muốn tắt tùy chọn, bỏ file marker trên VPS **trước** khi đổi proxy: `unlink /root/sanco/.local-legacy-config/data-mode/ui/public/demo-trusted-proxy`.

**Khôi phục nếu cần (Terminal VPS):** chạy `bash "$demo_runner" status`. Nếu tác vụ đã dừng nhưng website bị kẹt bảo trì, dùng `bash "$demo_runner" recover-real` để quay lại Thực tế; không xóa khóa/journal. Nếu chỉ có dispatcher lỗi, xem nhật ký host trước. Sau khi về Thực tế, mở website công khai để xác minh.

**Giới hạn:** Chưa chạy cập nhật quản lý hoặc cấu hình Caddy mới trên VPS thật. Không chạy các lệnh seed/reset để kiểm thử bản cập nhật. Sau deploy, kiểm tra từ cả mạng đã chọn lẫn mạng khác, trước khi dùng Demo với dữ liệu kiểm thử.

## Email kích hoạt sau khi cập nhật

LOCAL và VPS dùng cùng luồng: Admin tạo tài khoản chưa kích hoạt, người nhận mở liên kết trong email, tự đặt mật khẩu rồi mới đăng nhập. Nếu gửi thư thất bại, Admin sẽ thấy tài khoản đã được tạo nhưng chưa kích hoạt; chọn **Gửi lại email kích hoạt** trên tài khoản đã có thay vì tạo lại.

Demo đang phục vụ bình thường dùng SMTP của máy đang chạy, do riêng Notification quản lý. Khi seed hoặc đang bảo trì để khôi phục/xác minh Snapshot, ứng dụng chặn gửi thư. Các email mẫu có sẵn vẫn bị chặn trong mọi chế độ. Không dùng địa chỉ mẫu để thử nhận mail thật.

Trong cấu hình hiện có trên VPS, kiểm tra `APP_PUBLIC_URL=https://sanco.id.vn`, `NODE_ENV=production`, `COOKIE_SECURE=true` và các biến SMTP theo [mẫu cấu hình](../.env.example). Compose tự lấy `CLIENT_URL` từ `APP_PUBLIC_URL`. Không dùng `localhost` làm URL gửi thư trên VPS, không sao chép mật khẩu SMTP lên Git. Sau khi cập nhật, dùng một hộp thư bạn kiểm soát để thử **Gửi lại email kích hoạt**. Kiểm tra thư có link `https://sanco.id.vn/?activate=…` (xác minh là `?verify=…`, đặt lại mật khẩu là `?reset=…`). Mở liên kết trong **cùng chế độ đã yêu cầu thư**: token Demo không dùng cho Thực tế hoặc sau Reset Demo. SMTP nhận yêu cầu không đồng nghĩa thư chắc chắn vào Inbox; nếu chưa thấy, kiểm tra Spam và log của Notification.

## Sự cố bản `011190b`: thiếu thư viện chung khi seed đã tới `invariants`

Nếu log báo `Cannot find module '/root/sanco/packages/shared/dist'` sau `Bắt đầu invariants`, không chạy lại `initialize`: lịch sử đã được nạp và journal giữ mã lần seed dang dở. `systemctl is-active sanco-demo-watch.service` không thay thế việc kiểm Snapshot.

Trong **Terminal VPS**, chạy `bash "$demo_runner" status`. Chỉ dùng đoạn dưới khi bản hiện hành là `011190bd2f864e176282d5dd4f9c45aff3aa275d`, lỗi đúng như trên, có `pendingSeedRun` và trạng thái đã trở về `active / real`. Nếu còn `maintenance` hoặc có lỗi khôi phục chưa xử lý, giữ nguyên journal và chẩn đoán trước.

Khôi phục thư viện đã biên dịch từ **image Match đã khóa trong chính bản phát hành đang chạy**. Chỉ tạo container tạm để đọc file; không khởi động image, không kéo image mới và không sửa thư mục release đã ký.

```bash
(
  set -euo pipefail
  umask 077
  cd /root/sanco
  revision=$(cat .deploy/current)
  test "$revision" = 011190bd2f864e176282d5dd4f9c45aff3aa275d
  release="/root/sanco/.deploy/releases/$revision"
  state=$(bash "$release/scripts/demo-vps.sh" status)
  jq -e '.phase == "active" and .activeMode == "real" and
    (.pendingSeedRun | type == "string" and test("^[0-9]{17}$")) and
    (.lastFailure | type == "string" and contains("/root/sanco/packages/shared/dist"))' <<< "$state" >/dev/null
  shared=/root/sanco/packages/shared
  test ! -e "$shared/dist"
  image=$(awk '$1 == "match-service" { print $2 }' "$release/images.lock")
  [[ "$image" =~ ^ghcr\.io/.+/match-service@sha256:[a-f0-9]{64}$ ]]
  mkdir -p "$shared"
  scratch=$(mktemp -d "$shared/.restore.XXXXXX")
  container=$(docker create --pull never --network none "$image")
  trap 'docker rm "$container" >/dev/null' EXIT
  docker cp "$container:/app/packages/shared/dist" "$scratch/dist"
  node -e '
    const shared = require(process.argv[1]);
    if (typeof shared.validateMatchOperationRules !== "function" ||
        typeof shared.projectMatchPlayers !== "function") process.exit(1);
  ' "$scratch/dist"
  mv -T "$scratch/dist" "$shared/dist"
  rmdir "$scratch"
  echo "Thư viện đã sẵn sàng; chưa chạy seed hoặc đổi chế độ."
)
```

Sau khi thấy dòng xác nhận ở trên, tiếp tục **cùng checkpoint** trong khung bảo trì. Script dùng khóa vận hành, kiểm tra checkpoint thuộc PostgreSQL hiện tại, bỏ qua các công đoạn đã hoàn thành và chỉ mở Demo sau khi xác minh xong.

```bash
(
  set -euo pipefail
  cd /root/sanco
  revision=$(cat .deploy/current)
  test "$revision" = 011190bd2f864e176282d5dd4f9c45aff3aa275d
  release="/root/sanco/.deploy/releases/$revision"
  runner="$release/scripts/demo-vps.sh"
  seed_run=$(bash "$runner" status | jq -er '
    select(.phase == "active" and .activeMode == "real")
    | .pendingSeedRun | strings | select(test("^[0-9]{17}$"))')
  export SFL_PRIVATE_DEMO_INGRESS=confirmed
  node "$release/scripts/data-mode.cjs" setup --capture-snapshot --skip-build --resume "$seed_run"
  bash "$runner" snapshot-check
)
```

Không đổi chế độ, bấm Reset hoặc khởi động thêm tác vụ trong lúc tiếp tục. Khi `snapshot-check` xác nhận đủ tám payload, mới bắt đầu kiểm thử nghiệp vụ.

