# SÂN CỎ — CI/CD và triển khai lên VPS

**Trạng thái:** Đã chuẩn bị cấu hình và quy trình trong repo. Chưa push, chưa publish GHCR, chưa SSH vào VPS từ workflow và chưa xác nhận triển khai thực tế.

Repo hiện có: `origin = https://github.com/haohaoo78/KLTN_BONGDA.git`, nhánh hiện tại `main`. Workspace có nhiều thay đổi đang làm; không tự gom chúng vào một commit. Docker local và `.env` local không cần chỉnh để dùng CI/CD.

**Việc cần xử lý trước khi push:** lịch sử `origin/main` đã có **85 đối tượng dump PostgreSQL**, gồm **10 đối tượng dump Auth/User**. Không còn dump trong cây file hiện tại, nhưng ignore không loại chúng khỏi lịch sử. Dùng **chính repo hiện tại**, tạm để **Private** nếu còn công khai và rà soát cộng tác viên, fork, bản sao và artifact cũ. Chủ repo thực hiện trong **GitHub UI → Settings → General → Danger Zone → Change repository visibility**; đổi visibility không thu hồi được các bản sao đã tải. Đánh giá dữ liệu từng bị chia sẻ, thu hồi phiên/credential có nguy cơ và dùng bí mật VPS hoàn toàn mới. Không force push, không xóa lịch sử trong quy trình này; chỉ riêng rà soát cây file hoặc đổi repo về Private không chứng minh đã thu hồi dữ liệu. CI chặn dump, khóa và file môi trường riêng nếu lỡ được đưa trở lại cây file.

## 1. Quy trình và file thay đổi

| File | Vai trò |
| --- | --- |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | Kiểm tra dependency, shared types, lint, typecheck, build, test seed/email và Compose. Được tái sử dụng bởi release. |
| [.github/workflows/release-vps.yml](.github/workflows/release-vps.yml) | Sau CI, build 7 image Linux amd64 trên GitHub, đăng lên GHCR theo SHA. Deploy chỉ từ `main` khi được chọn thủ công hoặc bật biến tự động. |
| [docker-compose.vps.yml](docker-compose.vps.yml) | Overlay dùng lại Compose gốc, bỏ build context trên VPS, dùng image GHCR và giới hạn log. Giữ port loopback, volumes và project. |
| [scripts/deploy-vps.sh](scripts/deploy-vps.sh) | Khóa deploy/seed, kiểm tra cấu hình, pull theo digest, chạy migration lần đầu, kiểm health/SSE/origin và quay lại release đã xác minh nếu lỗi. |
| [scripts/receive-vps-release.sh](scripts/receive-vps-release.sh) | Lệnh SSH cố định cho khóa CI của root; kiểm tra chữ ký và SHA trước khi giải nén. |
| [scripts/bootstrap-first-admin.sh](scripts/bootstrap-first-admin.sh) | Lệnh root tương tác, chỉ cấp Admin đầu tiên cho một tài khoản thật đã xác minh qua đăng ký thường. |
| [.env.example](.env.example), [.gitignore](.gitignore), [.dockerignore](.dockerignore), [.gitattributes](.gitattributes) | Mẫu cấu hình, bỏ thư mục release khỏi Git/build context, chuẩn LF cho Bash. |
| [CICD_DEPLOYMENT_GUIDE.md](CICD_DEPLOYMENT_GUIDE.md) | Hướng dẫn vận hành này. |

Workflow lưu tag SHA trên GHCR và gửi **digest** thực tế của image cho VPS. VPS chỉ pull và chạy, không build. Bản phát hành lưu ở `~/sanco/.deploy/releases/<SHA>`; `~/sanco/.env` nằm bên ngoài thư mục release và không bị ghi đè. Dùng mỗi VPS cho **một stack** với một project `student-football-league`.

## 2. Chọn cách truy cập trước khi tạo cấu hình

| Mục đích | Cấu hình | Dữ liệu |
| --- | --- | --- |
| Bảo vệ khóa luận, dùng dữ liệu mẫu | VPS riêng tư, truy cập qua SSH tunnel; `APP_PUBLIC_URL=http://localhost:5173`, `NODE_ENV=development` | Chạy bộ seed chính thức bằng CLI sau khi deploy, không mở reverse proxy ra Internet. |
| Website công khai | Tên miền HTTPS; `NODE_ENV=production`, `COOKIE_SECURE=true` | CI chỉ dựng schema lần đầu. Không nạp bộ fixture dùng chung mật khẩu. Đăng ký một tài khoản thật, xác minh email, rồi cấp Admin đầu tiên bằng lệnh root ở mục 6. |

Không gắn domain/tunnel công khai cho stack đã nạp fixture. Script deploy từ chối chạy ứng dụng với origin HTTPS nếu `sfl_user` còn tài khoản có UUID trong manifest chính thức (kể cả đã đổi email) hoặc còn email dạng `sancodemo.*@gmail.com`. Không tháo chốt seed. Nếu cần chuyển từ Demo sang public, phải lập kế hoạch xử lý các tài khoản và phiên Demo, cấp tài khoản thật và xác minh trước khi mở truy cập. Không có thao tác tự động chuyển đổi hoặc xóa fixture.

## 3. SSH, quyền và GHCR

Dùng **tài khoản root hiện có**, không tạo Linux user mới. Khóa SSH CI bị ép vào lệnh nhận release; không được mở shell, PTY hay forwarding. Một khóa ký tách biệt xác nhận bundle trước khi giải nén. Quyền ký release vẫn là quyền triển khai mã chạy bằng root: chỉ người được duyệt mới chỉnh workflow trên `main` hoặc dùng secret ký. Giữ phiên quản trị root hiện tại và khóa cá nhân riêng.

**Terminal VS Code VPS — root:** kiểm tra kiến trúc, version và fingerprint host key qua phiên Remote SSH đã tin cậy.

```bash
uname -m
docker compose version
apt-get update
apt-get install -y jq curl util-linux
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

**Terminal VS Code LOCAL — PowerShell:** tạo khóa riêng cho CI và lấy public host key. Đối chiếu fingerprint của `ssh-keyscan` với fingerprint lấy trực tiếp trên VPS trước khi lưu. Nếu SSH không dùng cổng 22, thay cổng ở cả đây và GitHub.

```powershell
$VpsHost = 'ten-mien-hoac-ip-vps'
$VpsPort = 22
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\sanco-cicd" -C 'sanco-github-actions'
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\sanco-release-signing" -C 'sanco-release-signing'
ssh-keyscan -p $VpsPort -t ed25519 $VpsHost | Set-Content -Encoding ascii "$env:USERPROFILE\.ssh\sanco-vps-known_hosts"
ssh-keygen -lf "$env:USERPROFILE\.ssh\sanco-vps-known_hosts"
Get-Content "$env:USERPROFILE\.ssh\sanco-cicd.pub"
Get-Content "$env:USERPROFILE\.ssh\sanco-release-signing.pub"
```

Sau khi đối chiếu fingerprint, dùng phiên SSH root cá nhân hiện có để chuyển đúng hai script đã rà soát. Hai khóa của runner cần hoạt động không tương tác, không đặt passphrase cho **hai khóa CI riêng này**. Không gửi private key, token hoặc nội dung `.env` qua chat hay chép private key CI lên VPS.

**Terminal VS Code LOCAL — PowerShell, chỉ sau khi đã đối chiếu fingerprint:**

```powershell
scp -P $VpsPort -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$env:USERPROFILE\.ssh\sanco-vps-known_hosts" scripts/receive-vps-release.sh scripts/bootstrap-first-admin.sh "root@${VpsHost}:/root/"
```

**Terminal VS Code VPS — root:** cài hai script, giữ nguyên các dòng khóa root cá nhân trong `authorized_keys`. Không giữ bản không giới hạn của cùng khóa CI. Trong `release-allowed-signers`, thêm một dòng dạng `sanco-release ssh-ed25519 AAAA...` dùng **public key ký release**, không phải khóa đăng nhập.

```bash
umask 077
install -d -m 700 ~/.ssh ~/sanco /etc/sanco
install -m 700 /root/receive-vps-release.sh /usr/local/sbin/sanco-receive-release
install -m 700 /root/bootstrap-first-admin.sh /usr/local/sbin/sanco-bootstrap-first-admin
touch ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
nano ~/.ssh/authorized_keys
touch /etc/sanco/release-allowed-signers
chmod 600 /etc/sanco/release-allowed-signers
nano /etc/sanco/release-allowed-signers
docker --host unix:///var/run/docker.sock ps
```

**Dòng cần thêm trong `/root/.ssh/authorized_keys` trên VPS** (thay public key SSH CI thật):

```text
restrict,command="/usr/local/sbin/sanco-receive-release" ssh-ed25519 AAAA... sanco-github-actions
```

Dùng chính sách root chỉ đăng nhập bằng khóa (`PermitRootLogin prohibit-password`), kiểm tra bằng `sshd -T`. Nếu cần sửa cấu hình SSH, giữ phiên quản trị đang mở, kiểm tra `sshd -t` và thử một cửa sổ SSH cá nhân thứ hai trước khi đóng phiên cũ. Kiểm tra khóa CI không chạy được lệnh tùy ý.

**Terminal VS Code LOCAL — PowerShell:**

```powershell
ssh -T -p $VpsPort -i "$env:USERPROFILE\.ssh\sanco-cicd" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$env:USERPROFILE\.ssh\sanco-vps-known_hosts" "root@$VpsHost" "echo must-not-run"
```

Kết quả mong đợi: receiver từ chối lệnh. Lệnh không được in `must-not-run`.

**GitHub UI → Settings → Environments → `vps`** (giới hạn branch `main`; bật phê duyệt nếu repo/gói hỗ trợ):

| Tên | Nơi lưu | Lấy ở đâu |
| --- | --- | --- |
| `VPS_HOST` | Environment Secret | IPv4 hoặc DNS máy chủ SSH. |
| `VPS_SSH_KEY` | Environment Secret | Toàn bộ nội dung **private key CI**, đưa trực tiếp vào GitHub. |
| `VPS_RELEASE_SIGNING_KEY` | Environment Secret | Toàn bộ nội dung **private key ký release riêng**; public key tương ứng đã cài ở VPS. |
| `VPS_KNOWN_HOSTS` | Environment Secret | Dòng host key đã đối chiếu fingerprint. Không dùng SSH với kiểm tra host bị tắt. |
| `VPS_SSH_PORT` | Environment Variable, tùy chọn | Cổng SSH; mặc định `22`. |
| `VPS_AUTO_DEPLOY` | **Repository** Variable | Chưa đặt hoặc đặt `false`. Chỉ đổi thành `true` sau khi lần thủ công đạt. |
| `GITHUB_TOKEN` | GitHub tự cấp | Không tạo secret này. Job publish dùng `packages:write`, job deploy đọc digest bằng `packages:read`. |

Với GHCR private, root trên VPS cần quyền đọc đủ 7 package. Dùng tài khoản GitHub/token chỉ đọc package; đăng nhập trực tiếp trên VPS. Nếu dùng credential helper, kiểm tra Docker CLI đọc được bằng root.

**Terminal VS Code VPS — root:** nhập PAT có `read:packages` khi được hỏi; không truyền token thành đối số hoặc lưu vào GitHub Secrets của workflow.

```bash
docker login ghcr.io -u TEN_GITHUB_CO_QUYEN_DOC
```

## 4. File môi trường trên VPS

**Terminal VS Code VPS — root:** tạo file riêng. Xem mẫu [.env.example](.env.example), đừng copy file `.env` từ máy Windows. Lần đầu tạo bí mật mới; các lần update giữ nguyên giá trị, nhất là mật khẩu PostgreSQL của volume đã khởi tạo.

```bash
cd ~/sanco
umask 077
test -e .env || touch .env
chmod 600 .env
openssl rand -hex 32
nano .env
```

Chạy lệnh sinh ngẫu nhiên riêng cho từng bí mật; không đăng output vào GitHub hay ticket.

| Biến | Cấu hình trên **VPS** |
| --- | --- |
| `APP_PUBLIC_URL` | Origin duy nhất: `http://localhost:5173` cho Demo riêng hoặc `https://<domain-thật>` cho public. Không có slash cuối, path, query. Không đặt thêm `CLIENT_URL` riêng. |
| `NODE_ENV`, `COOKIE_SECURE` | Demo riêng: `development` và `false`; public: `production` và `true`. |
| `SESSION_SECRET`, `INTERNAL_API_KEY` | Hai chuỗi ngẫu nhiên độc lập, ít nhất 32 byte; lưu trên VPS, không chuyển cho client. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Dùng user riêng cho stack, mật khẩu hex ngẫu nhiên cho chuỗi kết nối, DB mặc định `postgres`. Giữ tên 8 DB theo Compose. |
| `POSTGRES_PORT`, `REDIS_PORT` | Mặc định 5432/6379 ở loopback; không mở firewall. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `MAIL_FROM_NAME` | Theo nhà cung cấp SMTP và hộp thư được xác minh. Kiểm tra SMTP thực tế riêng, không gửi trong CI. |
| `DEMO_RUNTIME_MANAGEMENT_ENABLED`, `DEMO_TIME_TOURNAMENT_IDS`, `DEMO_TIME_ENABLED`, `SCHEDULING_TEST_API_ENABLED` | VPS riêng dùng `local` nếu cần. Trên public, để bật khả năng điều khiển từ Admin, đặt `DEMO_RUNTIME_MANAGEMENT_ENABLED=true` và danh sách UUID giải thật, phân cách dấu phẩy, không dùng `*`. Giữ `DEMO_TIME_ENABLED=false` và `SCHEDULING_TEST_API_ENABLED=false` trên public; Admin chủ động bật/tắt đúng giải. CI không gọi công tắc hoặc đổi trạng thái Demo. |
| `SEED_DEMO_USERS` | Để `false`. Seed CLI là hành động riêng. |

**Vấn đề Notification đã xử lý:** Compose tạo cả `APP_PUBLIC_URL` và `CLIENT_URL` từ cùng một origin. Mỗi lần deploy so sánh biến thực tế của 5 container với origin đã render, kể cả Notification; nếu không khớp, health thất bại. Frontend dùng `/api` cùng origin, Nginx chuyển tới Gateway; địa chỉ PostgreSQL, Redis và API giữa các service giữ DNS nội bộ. Không dùng lại URL Cloudflare cũ.

## 5. DNS và HTTPS — chỉ cho website công khai

Tạo DNS A trỏ tới IPv4 VPS (AAAA chỉ khi đã cấu hình IPv6), cho phép SSH theo chính sách máy chủ và chỉ mở 80/443 để truy cập web. Không sửa port binding Compose. Cấu hình reverse proxy trên host tới `127.0.0.1:5173`. Ví dụ dùng Caddy để cấp chứng chỉ HTTPS tự động; nếu đã có Nginx/Certbot thì dùng proxy đó, không chạy cả hai trên 80/443.

**Cấu hình trên VPS — ví dụ Caddyfile, thay bằng tên miền thật:**

```caddy
san-co.example.com {
    reverse_proxy 127.0.0.1:5173 {
        flush_interval -1
    }
}
```

**Terminal VS Code VPS — tài khoản quản trị, nếu chọn Caddy và cổng 80/443 chưa được proxy khác sử dụng:**

```bash
sudo apt-get install -y caddy
sudoedit /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Gateway giữ API cùng origin; SSE cần giữ stream, không buffer/cache. Chuẩn bị DNS, TLS và reverse proxy **trước** khi chạy deploy public lần đầu; script kiểm tra cả HTTPS health và dữ liệu đầu tiên của SSE. IP/domain nội bộ không được đưa trực tiếp vào trình duyệt.

## 6. Push và triển khai lần đầu

**Terminal VS Code LOCAL — PowerShell:** xem thay đổi hiện có; stage các file triển khai cùng những thay đổi ứng dụng đã được nghiệm thu mà bản release cần. Trước commit, bảo đảm file mới được import (ví dụ các component Admin Demo) đã được stage nếu phần gọi chúng cũng được stage. Không dùng `git add .` một cách mù quáng khi workspace còn nhiều thay đổi.

```powershell
git status --short
git diff
git add -- .github/workflows/ci.yml .github/workflows/release-vps.yml docker-compose.vps.yml scripts/deploy-vps.sh scripts/receive-vps-release.sh scripts/bootstrap-first-admin.sh .env.example .gitignore .dockerignore .gitattributes CICD_DEPLOYMENT_GUIDE.md
git diff --cached --check
git diff --cached
git commit -m "Prepare GHCR and VPS deployment"
git push origin main
```

**GitHub UI:** xem job CI và bảy job publish. Kiểm tra quyền xem package private ở GHCR. Chạy **Actions → Release Sân Cỏ to VPS → Run workflow → main**, chọn `deploy=true`. Job chạy lần lượt: kiểm tra → publish → deploy. Kiểm tra summary ghi đúng SHA và SSH log. Không bật tự động trước khi đã mở web, kiểm tra đăng nhập bằng tài khoản hợp lệ, email và SSE từ trình duyệt.

**Terminal VS Code VPS — root:** sau workflow thành công, xác nhận lại phiên bản và health:

```bash
cd ~/sanco
release=$(cat .deploy/current)
bash ".deploy/releases/$release/deploy-vps.sh" health "$PWD"
docker ps --filter label=com.docker.compose.project=student-football-league
docker system df
df -h /
free -h
```

**Chỉ với VPS public — trình duyệt và Terminal VS Code VPS (root):**

1. Đăng ký trên tên miền HTTPS bằng email thật do bạn kiểm soát và mật khẩu riêng, sau đó xác minh qua email. Đăng nhập, mở đường dẫn `/api/users/me` trên chính tên miền đó và ghi lại trường `user.userId`. Đăng xuất trước khi cấp quyền.
2. Qua phiên root cá nhân đã tin cậy, chạy:

   ```bash
   /usr/local/sbin/sanco-bootstrap-first-admin
   ```

   Nhập UUID và đúng email đã xác minh, rồi nhập cụm xác nhận. Script từ chối nếu đã có Admin, tài khoản chưa xác minh, không phải Viewer hoặc nằm trong registry Demo. Phân quyền và lịch sử được lưu cùng giao dịch; script không tạo mật khẩu, không giả xác minh và không nằm trong CI.
3. Đăng nhập lại trên laptop và mở **chính URL HTTPS** trên điện thoại bằng 4G/5G để kiểm tra không phụ thuộc mạng nội bộ. Kiểm tra đăng ký/đăng nhập, email trỏ về domain, lịch trận cập nhật realtime và trang Admin. Không mở cổng 5173 hoặc database cho điện thoại; phía ngoài chỉ truy cập proxy HTTPS.
4. Khi đã có giải được phép Demo, cập nhật danh sách UUID và biến cho phép trong `/root/sanco/.env` nếu cần. Chạy lại workflow thủ công để các service nhận phạm vi mới; sau đó **Admin → Cấu hình hệ thống** bật/tắt theo nhu cầu. Không chạy seed public và không dùng UUID từ môi trường khác.

Sau đó mới đặt `VPS_AUTO_DEPLOY=true` trong **GitHub UI** nếu muốn deploy mỗi lần push `main`. Có thể giữ thủ công để bảo vệ khóa luận.

### Tiếp tục lần cài đầu bị gián đoạn sau khi PostgreSQL đã lên

Nếu `.deploy/initial` đã ghi SHA nhưng chưa có `.deploy/current`, hoàn tất **chính release đó**. Không sửa `.deploy/initial` để nhận SHA mới. Receiver giữ `umask 077` và xác minh chữ ký trước khi giải nén; deploy script chỉnh **riêng** thư mục PostgreSQL init thành `0755` và file SQL thành `0644` trước Docker. Không mở quyền release gốc, `.env` hay file khóa. **Không cần cài lại receiver.**

**Terminal VS Code LOCAL — PowerShell**, dùng khóa root cá nhân, không phải khóa CI giới hạn lệnh:

```powershell
scp -P 24700 scripts/deploy-vps.sh root@202.92.6.128:/root/sanco-deploy-resume.sh
```

**Terminal VS Code VPS — root:**

```bash
bash /root/sanco-deploy-resume.sh resume /root/sanco c5b68642fb767288c63b5f7300a233923bd61383 &&
  cat /root/sanco/.deploy/current &&
  curl -fsS https://sanco.id.vn/health
```

Resume yêu cầu PostgreSQL/Redis hiện có khỏe, đủ 8 database và đủ image theo digest gốc. Nó không pull/build hay tạo lại PostgreSQL/Redis, chỉ chạy tiếp 5 job migration và 7 service. `current` chỉ được ghi sau khi kiểm tra health, URL và SSE đạt. Nếu báo thiếu một image, tìm đúng digest trong `images.lock` của release, tải lại chính digest đó rồi chạy lại; không đổi SHA hay reset.

**Log PostgreSQL:** health check cũ không chỉ định DB nên PostgreSQL có thể ghi `database "sfl" does not exist` dù `pg_isready` vẫn trả thành công. Overlay VPS mới dùng `POSTGRES_DB` qua TCP loopback. Resume và cập nhật ứng dụng giữ nguyên container PostgreSQL đang chạy; health check của nó chỉ đổi khi tạo lại container. Thực hiện bước dưới đây **sau khi resume đạt**, lúc chấp nhận gián đoạn PostgreSQL ngắn.

**Terminal VS Code VPS — root**, trong Bash:

```bash
(
  set -eu
  umask 077
  root=/root/sanco
  exec 9>"$root/.local-legacy-config/system-test-data/ubuntu-seed.lock"
  flock -n 9
  release="$root/.deploy/releases/$(cat "$root/.deploy/current")"
  test -f "$release/docker-compose.vps.yml"
  docker_local() { env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock "$@"; }
  running_image=$(docker_local inspect -f '{{.Image}}' sfl-postgres)
  local_image=$(docker_local image inspect -f '{{.Id}}' postgres:16-alpine)
  test "$running_image" = "$local_image" || { echo 'PostgreSQL image differs; stop and inspect'; exit 1; }
  override="$root/.deploy/postgres-health.override.yml"
  cat > "$override" <<'YAML'
services:
  postgres:
    healthcheck:
      test: ["CMD-SHELL", 'pg_isready -h 127.0.0.1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"']
YAML
  env -i PATH="$PATH" HOME="$HOME" SFL_RELEASE_DIR="$release" docker --host unix:///var/run/docker.sock compose -p student-football-league --project-directory "$root" --env-file "$root/.env" -f "$release/docker-compose.yml" -f "$release/docker-compose.vps.yml" -f "$override" --profile apps up -d --no-deps --no-build --pull never --wait postgres
  docker_local inspect -f '{{json .Config.Healthcheck.Test}}' sfl-postgres
) &&
bash /root/sanco-deploy-resume.sh health /root/sanco
```

Bước tùy chọn chỉ cập nhật container PostgreSQL khi xác nhận dùng cùng image; giữ volume, `.env` và container khác. Không sửa các file của release đã ký.

**GitHub:** chỉ sau khi `current` đã được ghi, bạn mới cần commit/push bản sửa nếu muốn cập nhật sang SHA mới qua workflow như bình thường. Không mở lượt bootstrap cho SHA khác khi `current` vẫn chưa tồn tại.

## 7. Seed, rollback và dữ liệu

**Seed riêng tư:** áp dụng [hướng dẫn seed Ubuntu](docs/UBUNTU_DEMO_SEED_GUIDE.md). Với stack đã deploy qua CI, **không chạy Compose build/up từ hướng dẫn seed**: server đã có image và migration. Runner seed cần mã nguồn và dependency ở cùng thư mục dự án `~/sanco`, đúng SHA trong `.deploy/current`. Chuẩn bị bản checkout cùng SHA bằng quyền đọc GitHub riêng, không ghi đè `.env` hay thư mục release. Chỉ làm trên stack Demo không có ingress công khai.

**Terminal VS Code VPS — root, trong bản checkout đúng SHA tại `~/sanco`:**

```bash
cd ~/sanco
release=$(cat .deploy/current)
test -d .git || git init
git remote get-url origin || git remote add origin https://github.com/haohaoo78/KLTN_BONGDA.git
git fetch --depth=1 origin "$release"
git checkout --detach "$release"
test "$(git rev-parse HEAD)" = "$(cat .deploy/current)"
corepack pnpm install --frozen-lockfile
bash scripts/demo-setup.sh --check
bash scripts/demo-setup.sh --execute
```

Lệnh cuối có backup và yêu cầu xác nhận xóa dữ liệu nghiệp vụ/Redis DB 0. Chỉ chạy khi thực sự muốn khởi tạo/khởi tạo lại. Cùng khóa với deploy; không bao giờ gọi từ GitHub Actions.

**Rollback:** trên bản cập nhật không thay schema, nếu ứng dụng không khỏe, script thử chạy lại image/Compose của bản đang được đánh dấu ổn định và báo workflow thất bại kể cả khi khôi phục thành công. Lần đầu không có bản trước để rollback. Không rollback database.

**Terminal VS Code VPS — root, nếu thật sự cần quay về bản trước:**

```bash
cd ~/sanco
release=$(cat .deploy/current)
bash ".deploy/releases/$release/deploy-vps.sh" rollback "$PWD"
```

**Migration:** lần cài mới, script chỉ tự chạy 5 job migration nếu chưa có project/volume đã tạo từ trước (cho phép tiếp tục đúng SHA nếu lần đầu chưa hoàn tất). Các bản update không chạy migration. Khi fingerprint file DB thay đổi, pipeline dừng **trước khi cập nhật các container**. Bước vận hành riêng: xin lịch bảo trì, sao lưu đủ 8 DB/Redis, kiểm tra khôi phục trên bản sao, kiểm tra ứng dụng cũ đọc được schema mới và phê duyệt kế hoạch migration/phục hồi trước khi cập nhật mốc triển khai. Không sửa fingerprint để lách chốt; chưa tự động hóa trường hợp đổi schema.

Nếu cần migration, bản sao lưu phải nằm ngoài volume đang được sửa. Tạm dừng các writer để có một mốc nhất quán; lưu dump PostgreSQL của đủ 8 DB, globals và bản sao Redis, hoặc chụp disk snapshot khi hai dịch vụ dữ liệu đã dừng. Kiểm tra phục hồi trên môi trường không nhận lưu lượng thật trước khi áp dụng. Khi schema không còn tương thích, không bật lại image cũ vào schema mới: giữ bảo trì và chỉ phục hồi dữ liệu theo kế hoạch đã phê duyệt. Các bước này không thuộc workflow tự động.

**Dung lượng:** chỉ giữ image bản đang chạy/bản quay lui và bản cần thiết cho bảo trì. Kiểm tra `docker system df` trước khi pull nếu SSD gần đầy; không prune toàn hệ thống hoặc dùng lệnh xóa volume. Overlay giới hạn log container 10 MB × 3; vẫn cần theo dõi dung lượng journal của host và backups. Swap hỗ trợ khi thiếu bộ nhớ, không thay thế kiểm thử tải; không chạy build trên VPS 2 GB.

## 8. Kết quả và điều kiện còn thiếu

- Chưa có lần chạy GitHub Actions/GHCR/SSH hay triển khai trên VPS thực tế. Cần xác nhận kiến trúc amd64, GitHub Environment/Secrets, quyền package và TLS hoặc phương án SSH riêng tư. Chưa đổi visibility repo, xoay secrets thực tế hoặc thu hồi bản sao dump; chủ repo thực hiện bước xử lý lịch sử trước khi phát hành.
- Docker Compose render cục bộ với bộ image digest và origin HTTPS mẫu: 7 image runtime, 5 image migration trùng image dịch vụ, không có build trên VPS, tất cả port loopback, đúng 2 volume, URL Notification thống nhất và DNS nội bộ không đổi. Kiểm tra chỉ render, không tạo container.
- Actionlint và kiểm tra cú pháp Bash đạt. Bộ test seed/notification hiện có **101/101** đạt. Kiểm tra bộ lọc VPS xác nhận chấp nhận HTTPS với secrets đủ điều kiện và Demo ở loopback; từ chối secret mặc định, URL Notification sai và cổng PostgreSQL mở ra ngoài. Manifest cung cấp đúng 524 UUID khác nhau để chặn fixture khi công khai.
- Typecheck và build toàn workspace chạy thành công trên máy local, không thay container. Lệnh lint hiện là placeholder trong repo, không tính là kiểm tra lint thực sự. Vite vẫn cảnh báo bundle lớn, không làm build thất bại.
- Lượt gia cố root: Actionlint và cú pháp ba script Bash đạt. Kiểm tra chữ ký Ed25519 nhận đúng bundle và từ chối dữ liệu bị sửa, khóa sai hoặc namespace sai. SQL cấp Admin được thử trên PostgreSQL tạm không có mạng, lưu bằng tmpfs: cấp đúng một Admin và một bản ghi audit; từ chối sai email, tài khoản chưa xác minh, tài khoản fixture đã đổi email và lần cấp thứ hai. Không chạm database ứng dụng.
- Quay lui, migration lần đầu, gửi email production và seed/khôi phục trên VPS chưa được kiểm chứng end-to-end.

Tham chiếu: [GitHub — publish Docker image](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images), [Docker — merge Compose](https://docs.docker.com/reference/compose-file/merge/), [Docker — compose up](https://docs.docker.com/reference/cli/docker/compose/up/).
