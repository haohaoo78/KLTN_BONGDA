# Khởi tạo Demo và Snapshot riêng trên VPS Sân Cỏ

Trên VPS, cả **Thực tế** và **Demo** đều dùng **https://sanco.id.vn**. Không mở website trên LOCAL, không dùng SSH tunnel để xem Demo. Cả hai chế độ dùng một bộ container và chỉ một chế độ hoạt động tại một thời điểm. Demo dùng tám database, Redis được phân vùng và Snapshot riêng trên VPS; không chuyển dump, khóa ký hay tài khoản Thực tế từ LOCAL lên.

## 1. GitHub: đưa phiên bản mới lên VPS

Mở **GitHub → Actions → Release Sân Cỏ to VPS**. Chọn bản push chứa các sửa đổi ở hướng dẫn này; nếu job deploy bị bỏ qua, chọn **Run workflow → main → chọn deploy**. Chờ job deploy thành công. Lần deploy này chưa seed, chưa reset, chưa tạo Snapshot.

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
test -x "$node_bin"
cat >/etc/systemd/system/sanco-demo-watch.service <<EOF
[Unit]
Description=Sân Cỏ Demo operation dispatcher
After=docker.service
Requires=docker.service

[Service]
Type=simple
WorkingDirectory=/root/sanco
Environment=SFL_PRIVATE_DEMO_INGRESS=confirmed
ExecStart=$node_bin /root/sanco/.deploy/releases/$revision/scripts/demo-ui.cjs watch
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now sanco-demo-watch.service
systemctl status sanco-demo-watch.service --no-pager
```

Không chạy thêm `watch` song song. Xem nhật ký bằng `journalctl -u sanco-demo-watch.service -n 50 --no-pager`.

## 4. Trình duyệt: bật, tắt và Reset như LOCAL

Truy cập **https://sanco.id.vn** từ laptop hoặc điện thoại:

| Việc cần làm | Thao tác |
| --- | --- |
| Bật Demo | Đăng nhập **Admin Thực tế** → Cấu hình hệ thống → **Bật Demo** → nhập mã thao tác **Thực tế**. |
| Vào Demo | Khi trình duyệt hỏi xác thực, nhập tên `demo` và mật khẩu truy cập Demo trên VPS. Sau đó đăng nhập bằng **tài khoản Demo** trong ứng dụng. |
| Reset Demo | Đăng nhập **Admin Demo** → Cấu hình hệ thống → **Reset dữ liệu Demo** → nhập mã thao tác **Demo**. Snapshot trên VPS được dùng để khôi phục; không seed lại. Đăng nhập Demo lại sau khi hoàn tất. |
| Về Thực tế | Admin Demo → **Về Thực tế** → nhập mã thao tác **Demo**. Sau đó đăng nhập tài khoản Thực tế. Không reset Demo. |

Ba giá trị khác nhau và chỉ đọc trên Terminal VPS:

```bash
cat /root/sanco/.local-legacy-config/data-mode/ui/vps-demo-access.txt
cat /root/sanco/.local-legacy-config/data-mode/ui/real/operation-code.txt
cat /root/sanco/.local-legacy-config/data-mode/ui/demo/operation-code.txt
```

Mật khẩu truy cập Demo chỉ vượt lớp xác thực của trình duyệt, không phải mật khẩu Admin hay mã thao tác host. Không đưa ba giá trị này lên Git hoặc vào chat. Người chưa có mật khẩu truy cập Demo không xem được dữ liệu Demo. Lúc bảo trì, API trả 503 và chỉ mở sau khi kiểm tra xong; nếu trình duyệt chưa hiển thị ô xác thực sau khi chuyển, mở lại trang.

**Khôi phục nếu cần (Terminal VPS):** chạy `bash "$demo_runner" status`. Nếu tác vụ đã dừng nhưng website bị kẹt bảo trì, dùng `bash "$demo_runner" recover-real` để quay lại Thực tế; không xóa khóa/journal. Nếu chỉ có dispatcher lỗi, xem nhật ký host trước. Sau khi về Thực tế, mở website công khai để xác minh.

**Giới hạn:** Chưa chạy trên VPS thật. Quy trình deploy/rollback hiện có sẽ chặn việc thay release khi stack đã được quản lý bởi Demo; không bỏ qua chốt đó. Không đổi Caddy, không đổi LOCAL và không chạy các lệnh vận hành trên VPS trong quá trình chuẩn bị source.

**Kiểm tra trên LOCAL:** Bộ kiểm thử dữ liệu và điều phối: 99 đạt, 0 lỗi, 2 ca Docker opt-in bỏ qua. Nginx trong container tạm: cùng hostname cho hai chế độ, Demo trả 401 nếu thiếu hoặc sai mật khẩu, đúng mật khẩu mở trang và trạng thái, API trả 503 khi còn khóa, trang Thực tế mở lại không đòi mật khẩu. Chưa xác minh vòng seed → Snapshot → Reset trên VPS thật.

