# SÂN CỎ — Rà soát UI/UX trước phát hành

## Phạm vi và cách kiểm tra

- Đối chiếu menu theo vai trò, nhánh router, route trọng tài và các điểm mở chi tiết. Website VPS chỉ được kiểm tra ở màn hình công khai; các đối chiếu vai trò dùng dữ liệu fixture và API local.
- Chrome headless với ngữ cảnh riêng cho từng vai trò. Các màn hình được mở qua URL hoặc bằng thao tác bấm; chặn POST/PUT/PATCH/DELETE nghiệp vụ. Việc đăng nhập fixture chỉ sử dụng API local để tạo phiên kiểm thử. Không gửi biểu mẫu nghiệp vụ; các trạng thái không thể tạo bằng thao tác chỉ đọc không được tính là đã kiểm chứng.
- Viewport CSS: Desktop **1920×1080, 1366×768, 1440×900**; Tablet **1024×768, 768×1024**; Mobile **360×800, 390×844, 430×932**. Chiều ngang đo bằng `scrollWidth - clientWidth` của viewport; cuộn nội bộ của bảng/sơ đồ không được coi là lỗi tràn toàn trang.
- So sánh Vite development với bản production build có API tương đối `/api`. Không dùng kết quả build để suy ra một màn hình đã được kiểm thử. Quan sát giao diện, trạng thái hiện tại và phép đo responsive được ghi riêng với thao tác nghiệp vụ.

## Lỗi tái hiện và cách xử lý

| Vấn đề | Trước thay đổi | Cách xử lý/phạm vi |
| --- | --- | --- |
| Lịch & kết quả trên VPS | Trên trang đang phục vụ, thanh bộ lọc có 4 mức hàng; cao khoảng 249 px khi vùng lọc rộng 1358 px. CSS lưới của lịch quản lý BTC bị áp sang khu vực công khai. | Bản local có CSS riêng cho thanh lọc; desktop một hàng, tablet tự xuống hàng, mobile có nút Bộ lọc. Không đổi dữ liệu lịch, trạng thái hay chức năng xem trận. Bản sửa này đã có trong commit gốc của đợt rà soát, chưa được người thực hiện tài liệu này triển khai. |
| Menu tài khoản đóng nhưng vẫn nhận focus | Ở mobile, sidebar chỉ dịch ra ngoài viewport; Chrome đo `visibility: visible`, mép trái −272 px. | Ẩn khả năng hiển thị/focus khi đóng ở breakpoint drawer; menu desktop vẫn luôn hoạt động như trước. |
| Mở menu mobile rồi chuyển sang desktop | Ở viewport desktop, lớp drawer vẫn mở và `body.style.overflow` vẫn là `hidden`; nội dung không cuộn được. Nút menu chưa có `aria-expanded`. | Khi qua breakpoint drawer, dọn trạng thái mở và hoàn nguyên khóa cuộn. Khai báo trạng thái mở/đóng cho nút; tăng nút mở/đóng lên 44 px trên mobile. Giữ nguyên backdrop, Escape, nút đóng, thứ tự menu, điều hướng và phân quyền. |
| Lịch & kết quả sau đăng nhập lặp tiêu đề | Ở Viewer 390 px, tiêu đề trang đã có nhưng phần lịch lại hiện thêm một tiêu đề lớn và mô tả, đẩy bộ lọc và danh sách xuống. | Chỉ rút tiêu đề lặp ở màn tra cứu đặt trong khung đã có tiêu đề. Giữ chỉ báo kết nối, nút tải lại, bộ lọc và toàn bộ nhánh lịch riêng của đội. |

### File source trong đợt này

- [App.tsx](../apps/web-client/src/App.tsx) — chuyển trạng thái hiện tại của drawer cho header và bỏ tiêu đề lịch lặp tại điểm nhúng; không sửa router.
- [AccountLayout.tsx](../apps/web-client/src/components/AccountLayout.tsx) — đóng drawer đúng breakpoint và công bố trạng thái của nút.
- [account-layout.css](../apps/web-client/src/components/account-layout.css) — giới hạn thay đổi ở drawer mobile; không đổi style nghiệp vụ bên trong.
- [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx) và [match-center-filters.css](../apps/web-client/src/components/match-center-filters.css) — thu gọn phần tiêu đề trùng ở màn tra cứu; giữ tiêu đề mặc định nơi dùng độc lập.

### Ảnh minh chứng

- Lịch công khai: [trước khi sửa bộ lọc](./ui-ux/final-review/lich-truoc.png), [desktop sau sửa](./ui-ux/final-review/lich-sau-desktop.png), [mobile sau sửa](./ui-ux/final-review/lich-sau-mobile.png).
- Menu Viewer: [trước](./ui-ux/final-review/menu-truoc.png), [sau](./ui-ux/final-review/menu-sau.png). Cả hai ảnh chụp sau khi mở ở mobile, đổi sang desktop rồi quay lại mobile. Trước sửa drawer vẫn bật; sau sửa đã đóng và phép thử xác nhận không còn khóa cuộn.
- Lịch của Viewer: [trước khi bỏ tiêu đề lặp](./ui-ux/final-review/menu-sau.png) và [bản cuối ở 390 px](./ui-ux/final-review/lich-viewer-sau.png). Trong ảnh bản cuối, stream realtime bị ngắt riêng cho lượt quét bố cục; bài kiểm thử thao tác dùng stream thật.

## Build, regression và CI/CD

- TypeScript web-client, Vite development build và Vite production build đã chạy thành công. Cảnh báo chunk JS trên 500 kB có trước; không đụng cấu trúc bundle trong đợt rà soát UI này.
- Bộ web-client gồm **163 ca: 152 đạt, 11 lỗi** cả trước và sau. Các tên ca lỗi giống nhau: lời mời/roster, làm mới hồ sơ sự cố, bộ nạp test đội hình, kiểm tra đủ điều kiện, quyền/đồng hồ trọng tài, biên bản và thay người. Không kết luận nghiệp vụ đạt từ kết quả này.
- Không thay đổi workflow, Compose, tập lệnh triển khai, seed, cấu hình Demo, API, schema, .env hoặc dữ liệu nghiệp vụ. Hash của các tệp CI/CD và hướng dẫn deploy trùng trước/sau. Không commit, push, SSH hoặc deploy VPS trong phiên kiểm thử này; bản preview chạy local.
- BTC giữ nguyên cấu trúc tám bước, các biểu mẫu, điều kiện và thứ tự công đoạn. Không cho qua chốt khóa và không thay đổi giai đoạn giải.
- Docker CLI không có trong terminal tác vụ nên chưa thể thực thi kiểm tra Compose ở đó. Workflow hiện có chạy bước kiểm tra Compose trước khi phát hành image; build Vite local không thay thế bước Docker CI.

### Giới hạn xác minh tám bước BTC

| Bước | Phạm vi kiểm tra |
| --- | --- |
| 1 – Thông tin và điều lệ; 2 – Xét duyệt và chốt danh sách | Không lưu điều lệ, duyệt hoặc chốt hồ sơ; các nhánh xác nhận chưa nghiệm thu. |
| 3 – Bốc thăm và chia bảng; 4 – Sơ đồ thi đấu | Đã kiểm tra sơ đồ công khai riêng; không dùng kết quả công khai để xác nhận các thao tác bốc thăm hoặc công bố của BTC. |
| 5 – Lập lịch; 6 – Phân công trọng tài | Không tạo, lưu hay công bố lịch/phân công. Chưa xác nhận hết các hộp thoại chỉnh sửa và các trạng thái chưa công bố. |
| 7 – Điều hành giải | Phạm vi chỉ đọc ghi riêng theo từng tab ở ma trận dưới; không duyệt biên bản hoặc xử lý hồ sơ. |
| 8 – Tổng kết | Không ép mở khi có trận/hồ sơ đang chặn; chưa kiểm chứng thao tác kết thúc và công bố. |

## Phát hành khi người quản lý xác nhận

1. **LOCAL:** dùng `git status --short`, xem lại diff và `git log -3 --oneline` để tránh stage lại phần đã commit. Stage đúng những file frontend của đợt này chưa nằm trong commit và báo cáo/ảnh nếu muốn lưu tài liệu vào Git. Kiểm tra `git diff --cached --name-only`, commit rồi đẩy lên `main`.
2. **GitHub:** xem bước kiểm tra build và Compose. Nếu `VPS_AUTO_DEPLOY=true`, push lên `main` có thể tự triển khai; muốn kiểm soát thời điểm thì giữ biến này ở `false` trước khi push, sau đó chọn **Actions → Release Sân Cỏ to VPS → Run workflow → main → deploy**.
3. Sau khi job deploy báo thành công, mở **Lịch & kết quả** trên laptop và mobile tại website VPS; đối chiếu màn công khai và các vai trò có quyền. Không cần build, reset hay seed thủ công trên VPS.

## Kết quả từng màn hình

**64 tuyến menu** có mẫu đo; **50/58 mục chi tiết/form/tab** trong danh mục bên dưới đã mở được. Hai nhóm đếm theo điểm vào và vai trò; không phải số màn hình độc lập trong mã nguồn. Một màn hình chi tiết có thể dùng lại component của tuyến khác.

D/T/M ghi số viewport quan sát trên Desktop/Tablet/Mobile. **3/2/3** nghĩa là đã đo đủ tám kích thước nêu trên. Các mục Playwright chọn ba nhóm kích thước ghi số đo thực. Ký hiệu này không xác nhận thao tác ghi.

### Admin

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/admin?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Quản lý tài khoản | `/admin?section=accounts` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Cấu hình hệ thống | `/admin?section=systemSettings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Quản lý trường học | `/admin?section=institutions` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu vai trò / Duyệt yêu cầu | `/admin?section=roleApplications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/admin?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/admin?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/admin?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/admin?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/admin?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/admin?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Ban tổ chức

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/btc?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Giải đấu của tôi (BTC) | `/btc?section=managedTournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu vai trò / Duyệt yêu cầu | `/btc?section=roleApplications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/btc?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/btc?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/btc?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/btc?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/btc?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/btc?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Đội trưởng

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/team?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Đội bóng của tôi | `/team?section=myTeams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Giải đấu của đội | `/team?section=myTeamTournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch của đội | `/team?section=myTeamMatches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu & hồ sơ | `/team?section=teamRequests` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/team?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/team?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/team?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/team?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu vai trò / Duyệt yêu cầu | `/team?section=roleApplications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/team?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/team?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Cầu thủ

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/player?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Đội bóng của tôi | `/player?section=myTeams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Giải đấu của cầu thủ | `/player?section=playerWorkspace` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch thi đấu của cầu thủ | `/player?section=playerSchedule` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lời mời & yêu cầu | `/player?section=playerRequests` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/player?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/player?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/player?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/player?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu vai trò / Duyệt yêu cầu | `/player?section=roleApplications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/player?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/player?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Trọng tài

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/referee?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch phân công | `/referee/assignments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Biên bản trận đấu | `/referee/reports` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/referee?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/referee?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/referee?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/referee?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Viewer

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/viewer?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/viewer?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/viewer?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/viewer?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/viewer?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Yêu cầu vai trò / Duyệt yêu cầu | `/viewer?section=roleApplications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Thông báo | `/viewer?section=notifications` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Tài khoản của tôi | `/viewer?section=myAccount` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Guest

| Màn hình | Điểm vào | D / T / M | Kết quả quan sát |
| --- | --- | --- | --- |
| Tổng quan / Trang chủ | `/?section=overview` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh sách giải đấu | `/?section=tournaments` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Lịch & kết quả | `/?section=matches` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Bảng xếp hạng | `/?section=standings` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |
| Danh bạ đội bóng | `/?section=teams` | 3 / 2 / 3 | Đã mở và đo, không thấy tràn ngang cấp trang. |

### Trang chi tiết, biểu mẫu và modal

| Actor / màn hình | D / T / M | Kết quả |
| --- | --- | --- |
| Admin · Tạo tài khoản | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Chỉnh sửa tài khoản | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Thêm trường | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Chi tiết trường | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Chi tiết yêu cầu vai trò | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Admin · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Admin · Chỉnh sửa trường | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Ban tổ chức · Tạo giải đấu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Ban tổ chức · Không gian giải TEST 04 | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Ban tổ chức · Điều hành giải · Trận đấu | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Ban tổ chức · Điều hành giải · Hồ sơ cần xử lý | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Ban tổ chức · Điều hành giải · Biên bản.*kết quả | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Ban tổ chức · Điều hành giải · Kỷ luật | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Ban tổ chức · Điều hành giải · Lịch sử xử lý | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Ban tổ chức · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Ban tổ chức · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Đội trưởng · Hồ sơ tham gia giải | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Tổng quan | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Hồ sơ.*cầu thủ | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Lịch.*kết quả | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Sơ đồ | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Yêu cầu.*lịch sử | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Hồ sơ giải · Khiếu nại | 3 / 2 / 3 | Playwright: mở hồ sơ TEST 04, bấm đủ sáu tab; chiều rộng thực 1440 / 768 / 412 px. Modal nằm trong viewport. |
| Đội trưởng · Thành lập CLB | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Đội trưởng · Gia nhập / rời đội | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Đội trưởng · Chuẩn bị đội hình | — | Chưa xác minh: Không hiện nút/đường dẫn trong mẫu kiểm thử |
| Đội trưởng · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Đội trưởng · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Cầu thủ · Chi tiết lời mời | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Cầu thủ · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Cầu thủ · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Chi tiết phân công | — | Chưa xác minh: Không xác nhận được giao diện đích sau thao tác |
| Trọng tài · Chi tiết biên bản | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Tác nghiệp trận đấu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Tác nghiệp · Trước trận | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Tác nghiệp · Điều hành trận đấu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Tác nghiệp · Sau trận | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Trọng tài · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Viewer · Đổi email | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Viewer · Đổi mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Đăng nhập | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Đăng ký | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Quên mật khẩu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết trận | 3 / 2 / 3 | Playwright: Tổng quan trên trận đã có kết quả; chiều rộng thực 1417 / 745 / 390 px. Quay lại giữ bộ lọc Đã kết thúc. |
| Guest · Chi tiết trận · Diễn biến | 3 / 2 / 3 | Playwright: Diễn biến trên trận đã có kết quả; chiều rộng thực 1417 / 745 / 390 px. Quay lại giữ bộ lọc Đã kết thúc. |
| Guest · Chi tiết trận · Đội hình | 3 / 2 / 3 | Playwright: Đội hình trên trận đã có kết quả; chiều rộng thực 1417 / 745 / 390 px. Quay lại giữ bộ lọc Đã kết thúc. |
| Guest · Chi tiết trận · Thống kê | 3 / 2 / 3 | Playwright: Thống kê trên trận đã có kết quả; chiều rộng thực 1417 / 745 / 390 px. Quay lại giữ bộ lọc Đã kết thúc. |
| Guest · Hồ sơ đội bóng | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Hồ sơ cầu thủ | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải đấu | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải · Tổng quan | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải · Điều lệ | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải · Bảng đấu\|Bảng xếp hạng | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải · Sơ đồ.*Lịch | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết giải · Tổng kết | 3 / 2 / 3 | Đã mở; đo bố cục tại các kích thước đã ghi. Không gửi biểu mẫu. |
| Guest · Chi tiết trận · BXH / Sơ đồ | 1 / 1 / 1 | Playwright: BXH / Sơ đồ trên trận đã có kết quả; chiều rộng thực 1417 / 745 / 390 px. Quay lại giữ bộ lọc Đã kết thúc. |

### Kiểm tra thao tác và giới hạn

- **Drawer:** Admin, BTC, Đội trưởng, Cầu thủ, Trọng tài, Viewer và Guest đều đã mở menu. Viewer kiểm thêm Escape, focus quay lại nút đã mở, chuyển từ mobile sang desktop không còn khóa cuộn và thu gọn/mở rộng sidebar trên desktop. Đo hàng loạt không thay thế các thao tác riêng từng actor.
- **Lịch & kết quả:** thông tin danh sách và bộ lọc được mở trên dev và production preview. Trên trận đã kết thúc, kiểm tra cả năm tab và quay lại đúng bộ lọc. SSE quan sát kết nối trên trình duyệt thao tác; lượt quét hàng loạt tắt stream trong Chrome để tránh xung đột điều hướng, không thay đổi mã SSE.
- **Hồ sơ đội trưởng:** sáu tab TEST 04 đều mở được, không tràn toàn trang hoặc vượt khung modal trong các mẫu thao tác. Có 409 khi một truy vấn chi tiết đọc dữ liệu; không sửa nghiệp vụ trả trạng thái trong đợt này.
- **Trọng tài:** ba tab Trước trận, Điều hành trận đấu và Sau trận đã mở trên trận có biên bản trong dữ liệu mẫu; đây là kiểm tra hiển thị ở chế độ đọc, không phải kiểm thử điều hành trận LIVE.
- **Chưa chứng minh đầu-cuối:** xác minh email, đặt lại mật khẩu bằng token thật; duyệt/yêu cầu sửa hồ sơ, gửi lời mời, gửi hoặc khóa đội hình, xét điều kiện ra sân; bắt đầu trận, ghi bàn/thẻ/thay người/bù giờ; hoàn tất và duyệt biên bản. Các thao tác này cần dữ liệu đúng giai đoạn, quyền tương ứng và môi trường cho phép ghi.
- **BTC:** chỉ ghi nhận trực tiếp màn nào mở được. Không dùng việc nhìn thấy tên bước để chứng nhận nội dung. Không ép Bước 8 hoặc lưu/chỉnh trạng thái để mở các bước bị chặn. Những màn chưa hiện trong danh mục hoặc chưa có bằng chứng thao tác không được báo PASS.

