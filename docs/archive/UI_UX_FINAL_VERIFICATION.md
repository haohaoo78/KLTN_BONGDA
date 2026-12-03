# SÂN CỎ — Rà soát UI/UX cuối, Prompt 4

Ngày kiểm tra: 29/11/2026 (UTC+7). Môi trường: Docker chính thức tại <http://localhost:5173>.

Nguồn đối chiếu: [báo cáo hiện trạng](./UI_UX_CURRENT_STATE_REPORT.md), kết quả [Prompt 1](./UI_UX_PROMPT_1_IMPLEMENTATION.md), [Prompt 2](./UI_UX_PROMPT_2_IMPLEMENTATION.md) và [Prompt 3](./UI_UX_PROMPT_3_IMPLEMENTATION.md). Working tree của các giai đoạn trước được giữ lại; không lấy diff so với HEAD làm danh sách riêng của Prompt 4.

**Mức bằng chứng:** **SOURCE** = đã đối chiếu đường render, component, handler hoặc guard trong code; **RUNTIME** = vừa chạy trên Docker bằng session/dữ liệu thật; **CHƯA KIỂM CHỨNG** = chưa thực hiện được với trạng thái dữ liệu hiện tại. Mở được form hoặc thấy nút không đồng nghĩa đã nghiệm thu mutation và toàn bộ luồng nghiệp vụ.

## 1. Phạm vi giao diện đã hoàn thiện

- Giữ Design System cam–đen–trắng, khung công khai, sidebar theo role và các màn hình đã tổ chức tại Prompt 1–3.
- Rà soát bảy actor: khách, Admin, BTC, đội trưởng, cầu thủ, trọng tài, Viewer. Kiểm tra trang mặc định, toàn bộ entry sidebar/header, section trực tiếp, tải lại, Back, chuyển role, màn hình con, tab, form/modal và ba kích thước 1440/768/390px.
- Sửa cục bộ những lỗi frontend có bằng chứng tại mục 6. Không tạo route, workspace, nguồn dữ liệu hoặc nghiệp vụ mới.
- Không thay backend, API client, database, RBAC, state machine, thuật toán, SMTP hoặc session. Không seed/reset, xóa dữ liệu, thay trạng thái giải hoặc gửi thao tác nghiệp vụ để mở khóa màn hình kiểm thử.
- Đối chiếu hash 527 file trước/sau Prompt 4: chỉ bốn file frontend đổi. Toàn bộ BTC workspace, quy trình roster, editor đội hình và thư mục portal trọng tài giữ nguyên so với đầu Prompt 4. Handler xác thực, tạo giải và quản lý thành viên được đối chiếu riêng và giữ nguyên. Xem [bằng chứng phạm vi](../ui-ux/prompt-4/scope-verification.json).

## 2. Cấu trúc sidebar chính thức

Thứ tự dưới đây lấy từ [accountNavigation](../../apps/web-client/src/components/accountNavigation.ts), đồng thời kiểm tra menu thực tế của từng session. Selector chỉ liệt kê role thực trong session. Không dùng tên không gian thay cho kiểm tra quyền.

| Actor | Nhóm và mục điều hướng |
| --- | --- |
| Admin | **Tổng quan**. **QUẢN TRỊ HỆ THỐNG:** Quản lý tài khoản; Quản lý trường học; Duyệt yêu cầu. **TRA CỨU:** Giải đấu; Đội bóng; Lịch & kết quả; Bảng xếp hạng. **TÀI KHOẢN:** Thông báo; Tài khoản của tôi. |
| BTC | **Tổng quan**. **KHÔNG GIAN QUẢN LÝ:** Giải đấu của tôi; Duyệt yêu cầu. **KHÁM PHÁ:** Tất cả giải đấu; Đội bóng; Lịch & kết quả; Bảng xếp hạng. **TÀI KHOẢN:** Thông báo; Tài khoản của tôi. Tài khoản đồng thời có ADMIN không được cấp menu quản lý giải qua role BTC. |
| Đội trưởng | **Tổng quan**. **QUẢN LÝ ĐỘI:** Đội bóng của tôi; Giải đấu của đội; Lịch của đội; Yêu cầu & hồ sơ. **KHÁM PHÁ:** Giải đấu; Danh bạ đội bóng; Lịch & kết quả; Bảng xếp hạng. **TÀI KHOẢN:** Yêu cầu vai trò; Thông báo; Tài khoản của tôi. |
| Cầu thủ | **Tổng quan**. **KHÔNG GIAN CÁ NHÂN:** Đội bóng của tôi; Giải đấu của tôi; Lịch thi đấu của tôi; Lời mời & yêu cầu. **KHÁM PHÁ:** Giải đấu; Danh bạ đội bóng; Lịch & kết quả; Bảng xếp hạng. **TÀI KHOẢN:** Yêu cầu vai trò; Thông báo; Tài khoản của tôi. |
| Trọng tài | **Tổng quan**. **TÁC NGHIỆP:** Lịch phân công; Biên bản trận đấu. **TRA CỨU:** Giải đấu; Lịch & kết quả. **TÀI KHOẢN:** Thông báo; Tài khoản của tôi. Giữ route portal và capability cũ. |
| Viewer | **Trang chủ**. **BÓNG ĐÁ SINH VIÊN:** Giải đấu; Lịch & kết quả; Bảng xếp hạng; Đội bóng. **CÁ NHÂN:** Yêu cầu vai trò; Thông báo; Tài khoản của tôi. |
| Khách | Header ngang: **Trang chủ; Giải đấu; Lịch & kết quả; Bảng xếp hạng; Đội bóng; Đăng nhập; Đăng ký**. Không có sidebar tài khoản, chuông thông báo hoặc menu riêng. Footer chỉ có các liên kết công khai hiện hữu. |

Tài khoản ADMIN/BTC/Captain/Player/Referee mẫu đều có thêm VIEWER và đã chuyển qua lại trong runtime. Kiểm tra thêm tài khoản có đồng thời TEAM_CAPTAIN + REFEREE + VIEWER: menu và route chuyển đúng từng không gian, không trộn công cụ tác nghiệp vào menu đội trưởng/Viewer.

## 3. Danh sách màn hình đã kiểm tra

| Actor / màn hình | Mức và kết quả thực hiện |
| --- | --- |
| Khách / trang chủ | **RUNTIME:** hero, trung tâm trận rỗng, giải thật, lịch/BXH chưa công bố, danh sách đội, header/footer, menu mobile. Không có menu cá nhân. |
| Khách / giải đấu | **RUNTIME:** danh sách, bộ lọc, mở giải HCMC thật, các khu vực công khai; nhãn đội được duyệt, chưa chia bảng và chưa có fixture. Không thấy DRAFT trong danh sách công khai. |
| Khách / đội và cầu thủ | **RUNTIME:** danh bạ, mở hồ sơ đội trên mobile, focus/cuộn, lỗi GET và thử lại, mở/đóng hồ sơ cầu thủ bằng Escape, trả focus về nút gốc. |
| Khách / xác thực | **RUNTIME:** mở đăng nhập, đăng ký và quên mật khẩu, kiểm tra các trường/nút hiện có. Đăng nhập sáu actor bằng API xác thực thật để tạo session kiểm thử. Không đăng ký mới hoặc gửi SMTP. |
| Admin / mặc định và mọi menu | **RUNTIME:** Tổng quan, tài khoản, trường, duyệt yêu cầu, các mục tra cứu, thông báo và tài khoản cá nhân; menu active sau reload và Back. |
| Admin / tài khoản | **RUNTIME:** bộ lọc và bảng; mở form tạo, chỉnh sửa, chi tiết và đóng. Các nút khóa/mở khóa, vô hiệu hóa, gửi lại kích hoạt và lịch sử vẫn giữ **SOURCE**; không thực hiện ghi/gửi thư. |
| Admin / trường | **RUNTIME:** bảng, mở thêm trường, modal Ban tổ chức/Lịch sử; xem trường có hai BTC thật. Handler sửa/trạng thái/phân công giữ **SOURCE**, không gửi thay đổi. |
| Admin / duyệt yêu cầu | **RUNTIME:** có entry; chọn CLB thấy thông báo thẩm quyền BTC, không có nút phê duyệt CLB. Hàng đợi role hiện rỗng; quyết định duyệt/từ chối **CHƯA KIỂM CHỨNG**. |
| BTC / danh sách và tạo giải | **RUNTIME:** tách Tất cả/Giải của tôi; chỉ Giải của tôi có nút tạo; mở/đóng form tạo giải gốc, không gửi. |
| BTC / workspace | **RUNTIME:** mở giải đang quản lý, header, tám nút bước và nội dung bước hiện hành có dữ liệu. **SOURCE:** giữ nguyên cấu trúc/handler tám bước. Không thay status hoặc lưu bước để mở các bước bị khóa. |
| Đội trưởng / đội | **RUNTIME:** một đội quản lý thật, selector, sáu tab, thành viên, mở thêm/sửa cầu thủ; bảo vệ nội dung chưa lưu khi đổi tab. Không thực hiện thêm/sửa/xóa. |
| Đội trưởng / tham gia giải | **RUNTIME:** ba hồ sơ thật, lọc đội/giải/trạng thái, sáu tab chi tiết, form hồ sơ/roster gốc, lịch sử, lịch và BXH chưa công bố, khu vực khiếu nại. Không gửi/rút/duyệt hồ sơ. |
| Đội trưởng / yêu cầu và lịch | **RUNTIME:** mở form thành lập CLB; nhóm gia nhập/rời đội; lịch có selector đúng đội và giải liên quan, empty/error/retry thật. |
| Cầu thủ / đội và giải | **RUNTIME:** đội có membership, ba lời mời đã nhận, bộ lọc, sáu tab chi tiết; roster chính thức thể hiện chưa xác minh. Không có nút quản lý thành viên hoặc tổ chức giải. |
| Cầu thủ / lịch và yêu cầu | **RUNTIME:** lịch cá nhân chưa có trận phù hợp; ba nhóm lời mời, gia nhập/rời đội, rút giải/lịch sử; giữ lối mở Yêu cầu vai trò và hồ sơ cầu thủ. |
| Trọng tài | **RUNTIME:** Tổng quan, Lịch phân công, Biên bản; các route hiện hành, filter và empty state chưa có phân công. Tra cứu giải/lịch, tài khoản, thông báo, reload/Back và chuyển role. Trận được giao/tác nghiệp/biên bản có dữ liệu **CHƯA KIỂM CHỨNG**. |
| Viewer | **RUNTIME:** trang chủ thể thao, mọi menu công khai, Yêu cầu vai trò, thông báo, tài khoản; không có công cụ quản lý. |
| Tài khoản dùng chung | **RUNTIME:** mở/đóng modal đổi email, đổi mật khẩu, lịch sử ở Viewer/Player/BTC; focus, Escape; form hồ sơ cầu thủ; popover chuông thông báo đóng bằng bàn phím, không đánh dấu đã đọc. |
| Responsive và trạng thái | **RUNTIME:** đại diện 1440/768/390px, không tràn ngang toàn trang ở các ca đã chạy; menu mobile/focus/Escape; ngắt GET trong context kiểm thử riêng rồi thử lại API thật cho đủ bảy actor. Không mock dữ liệu nghiệp vụ. |

Tài khoản dùng: các tài khoản `dataset.admin01`, `dataset.btc01`, `dataset.referee01`, `dataset.viewer01`, `drawdemo.captain01`, `drawdemo.player0001` và tài khoản đa vai trò `dataset.captain01` hiện có, miền `football.local`. Không lưu mật khẩu/token/session vào báo cáo hoặc ảnh metadata.

## 4. Đối chiếu chức năng trước và sau

| Chức năng baseline | Lối truy cập hiện tại / component gốc | Bằng chứng và giới hạn |
| --- | --- | --- |
| Quản trị tài khoản, trường | Admin → các menu tương ứng; [StaffAccountManager](../../apps/web-client/src/components/StaffAccountManager.tsx), [InstitutionManager](../../apps/web-client/src/components/InstitutionManager.tsx) | **RUNTIME:** bảng/form/modal mở được. Handler và điều kiện **SOURCE** giữ nguyên. |
| Duyệt yêu cầu vai trò | Admin/BTC → Duyệt yêu cầu; [ApprovalCenterPanel](../../apps/web-client/src/components/ApprovalCenterPanel.tsx) | Entry và filter **RUNTIME**; quyết định khi có yêu cầu pending **CHƯA KIỂM CHỨNG**. |
| Xin thành lập CLB | Đội trưởng → Yêu cầu & hồ sơ → Thành lập CLB; [ClubRequestsPanel](../../apps/web-client/src/components/ClubRequestsPanel.tsx) | Form mở **RUNTIME**. BTC xét theo trường; Admin chỉ đọc CLB. |
| Thành viên CLB | Đội bóng của tôi → Thành viên; [TeamsView](../../apps/web-client/src/App.tsx) | Form thêm/sửa và guard chưa lưu **RUNTIME**; handler thêm/sửa/xóa không đổi. |
| Gia nhập/rời đội | Đội trưởng → Yêu cầu & hồ sơ; Cầu thủ → Lời mời & yêu cầu → Gia nhập/rời đội; [PlayerTeamRequestsPanel](../../apps/web-client/src/components/PlayerTeamRequestsPanel.tsx) | Các nhóm và lịch sử **RUNTIME**. Quyết định/gửi/thu hồi **CHƯA KIỂM CHỨNG** vì không ghi dữ liệu. |
| Đăng ký đội dự giải | Giải công khai khi đủ điều kiện → Đăng ký; [TournamentWorkflowPanel](../../apps/web-client/src/components/TournamentWorkflowPanel.tsx) mode captain | **SOURCE** giữ điều kiện kỳ đăng ký và quyền; không dựng nút đăng ký ngoài thời hạn. Form roster của hồ sơ hiện hữu đã mở **RUNTIME**. |
| Lời mời xác nhận cầu thủ | Cầu thủ → Lời mời & yêu cầu; thông báo vẫn có lối mở lời mời | Lời mời thật, bộ lọc và tab **RUNTIME**; phản hồi không gửi thử. |
| Cập nhật/bổ sung roster, rút cầu thủ/rút đội | Giải đấu của đội → Chi tiết → Hồ sơ & roster / Yêu cầu & lịch sử | Form/component gốc **RUNTIME**; quota, deadline, khóa, handler giữ **SOURCE**. Không xác nhận mutation. |
| Chuẩn bị đội hình | Lịch của đội / trận đúng phạm vi → [MatchSquadEditor](../../apps/web-client/src/components/MatchSquadEditor.tsx) | **SOURCE:** entry, quyền, eligibility và deadline giữ nguyên. Không có trận công khai phù hợp: **CHƯA KIỂM CHỨNG RUNTIME**. |
| Tám bước BTC | Giải đấu của tôi → Quản lý giải; [BtcTournamentWorkspace](../../apps/web-client/src/components/BtcTournamentWorkspace.tsx) | Khung và bước hiện hành **RUNTIME**; toàn file giữ nguyên trong Prompt 4. |
| Draw/chia bảng/sơ đồ/lập lịch/phân công | Bước 3/4/5/6; các component chính thức và bridge cũ | **SOURCE:** có đường render và guard, không thay thuật toán. Các bước công bố có dữ liệu **CHƯA KIỂM CHỨNG**. |
| Điều hành trận/biên bản/kết quả | Portal Referee → assignment/operation/report; BTC bước 7 cho ngoại lệ | **SOURCE:** route/capability/component giữ nguyên; 40 test portal trong bộ 52 test đạt. Đây không phải chạy toàn trận trên Docker. |
| Khiếu nại, kháng nghị, sự cố, forfeit, đính chính | Đội trưởng → chi tiết giải/khu vực khiếu nại; BTC bước 7/8; report theo capability | **SOURCE:** không xóa handler/entry. Nộp và xử lý hồ sơ thực **CHƯA KIỂM CHỨNG**. |
| Thông báo, profile, xác thực | Menu Tài khoản/chuông; các component Auth/Profile cũ | **RUNTIME:** danh sách, modal và đăng nhập; mutation/SMTP không gửi thử. |
| Sửa/xóa thông tin chính đội | Backend có API nhưng baseline chưa có form chuyên biệt nối vào App | Khoảng trống đã có trong báo cáo hiện trạng, không phải chức năng bị xóa trong Prompt 1–4; không tự bổ sung nghiệp vụ mới. |

Những chức năng rời sidebar được tìm thấy tại tab/màn hình tương ứng: CLB và yêu cầu thành viên ở Yêu cầu & hồ sơ; lời mời/gia nhập/rời/rút giải ở Lời mời & yêu cầu; roster/lịch sử/khiếu nại ở chi tiết tham gia giải; tác nghiệp chuyên môn giữ trong portal trọng tài. Không đếm các lần tái sử dụng component thành nhiều phiên bản nghiệp vụ.

## 5. Phân quyền, phạm vi và tính đồng nhất dữ liệu

### 5.1. Quyền hiển thị và phản hồi backend

**RUNTIME:** nhập section không được cấp không làm xuất hiện màn hình quản lý; menu active trở về màn hình hợp lệ. Player thuần không có thao tác quản lý đội. Admin không có tạo giải/workspace BTC; Referee tra cứu không có công cụ tổ chức giải. Captain/Player/Viewer đều có Yêu cầu vai trò. Các kiểm tra dựa trên session, role và ownership trong render; không dùng CSS để ẩn quyền.

| Session | `/users` | `/institutions/manage` | `/my/tournaments` | `/teams/my/managed` | `/my/schedules/workspace` |
| --- | --- | --- | --- | --- | --- |
| Khách | 401 | 401 | 401 | 401 | 401 |
| Admin | 200 | 200 | 403 | 403 | 403 |
| BTC | 403 | 403 | 200 | 403 | 403 |
| Captain mẫu | 403 | 403 | 403 | 200 | 403 |
| Player | 403 | 403 | 403 | 403 | 403 |
| Referee | 403 | 403 | 403 | 403 | 200 |
| Viewer | 403 | 403 | 403 | 403 | 403 |

Các GET bổ sung: Admin đọc workflow quản lý giải trả 403; BTC đọc giải của mình trả 200; Captain đọc yêu cầu đội mình 200 nhưng yêu cầu/thành viên riêng của đội khác 403; Player đọc roster chỉ dành manager và thành viên riêng đội khác 403. Không gửi lệnh ghi để thử vượt quyền. Một chênh lệch phạm vi backend được xác nhận riêng ở mục 8.

BTC mẫu hiện quản lý mọi giải công khai trong tập dữ liệu. Chưa kiểm tra được trường hợp BTC đọc một giải công khai thuộc người khác bằng session BTC thứ hai: credential trong tài liệu của `dataset.btc02` trả 401. Không sửa mật khẩu hoặc tạo dữ liệu thay thế. Điều kiện ownership của [guard quản lý giải](../../services/tournament-service/src/middleware/requireTournamentManager.ts) đã đối chiếu **SOURCE**.

### 5.2. Dữ liệu công khai và dữ liệu cá nhân

- **RUNTIME:** so sánh projection tên/ID/thể thức/trạng thái/thời gian/trường của cùng năm giải công khai và tên/logo/trường của cùng danh sách đội giữa đủ bảy actor; kết quả khớp.
- **RUNTIME:** cùng endpoint draw-public, approved-teams, fixtures/public, schedules và group-standings/public của từng giải trả cùng status và nội dung giữa bảy session. Các giải được kiểm tra đang chưa có draw/fixture/lịch công bố; HTTP 409 `PUBLISHED_DRAW_REQUIRED` là chưa công bố, không phải BXH bằng 0.
- **RUNTIME:** danh sách công khai không chứa DRAFT. So sánh chỉ tập công khai; bản nháp của BTC là dữ liệu quản lý, không được đếm vào sự khác biệt công khai.
- **SOURCE + unit test:** lịch chung nhóm theo giải rồi ngày; lịch đội chỉ lấy đội quản lý, lịch cá nhân lấy các quan hệ lời mời/hồ sơ phù hợp, lịch trọng tài lấy assignment của session. Không dùng lịch toàn hệ thống làm lịch cá nhân.
- **SOURCE + unit test:** bảng điểm/đội đi tiếp dùng dữ liệu chính thức; tỷ số live/kết thúc trên sân không tự trở thành kết quả APPROVED. Thiếu public lineup hoặc chỉ có đội hình đối thủ không bị diễn giải là cầu thủ bị loại; roster không chứng minh đã đá chính hoặc ra sân.
- **CHƯA KIỂM CHỨNG:** tính khớp các con số live, bàn thắng, sân/giờ đã công bố, lineup, kết quả, BXH và suất đi tiếp có dữ liệu, vì các public fixture/schedule hiện trả rỗng.

Bằng chứng: [audit runtime](../ui-ux/prompt-4/after-audit.json), [kiểm tra quyền bổ sung](../ui-ux/prompt-4/permissions-verification.json) và [hồi quy workspace](../ui-ux/prompt-4/verification.json).

## 6. Các lỗi UI đã sửa và rà soát Design System

| Mã | Bằng chứng trước sửa | Thay đổi cục bộ / kiểm tra lại |
| --- | --- | --- |
| F01 | Giải HCMC đang OPEN_REGISTRATION, chưa có draw; tab Bốc thăm ghi “9 đội đã chốt” từ danh sách approved. | Đổi thành “9 đội đã được duyệt”; không suy ra roster đã khóa. Giữ trạng thái chờ công bố. |
| F02 | Dashboard Player ghi “Giải đủ điều kiện tham gia” từ lời mời ACCEPTED + hồ sơ đội APPROVED; bản thân Player không đọc được roster chính thức. Hồ sơ PENDING còn bị ghi “Chờ phản hồi”. | Nhãn “Giải có hồ sơ đội được duyệt”, kèm giải thích xem tư cách cá nhân tại chi tiết; hồ sơ PENDING ghi “Chờ xét duyệt”. Không thay cách lấy/tính dữ liệu. |
| F03 | Ngắt GET fixture thật trong context kiểm thử: dashboard Captain/Player vừa báo lỗi tải lịch vừa khẳng định chưa có trận. | Ghi nhận [nextError](../../apps/web-client/src/components/ActorOverview.tsx) ở lớp hiển thị; vùng Trận tiếp theo thể hiện chưa tải được, có đường thử lại sẵn có. Empty chỉ dùng khi đọc thành công. |
| F04 | Ngắt GET danh sách giải khi đã đăng nhập: có lỗi chung nhưng khu vực danh sách không có retry. | Dùng `GuestDataMessage` lỗi/thử lại cho cả phiên khách và đã đăng nhập. Thử lại phục hồi danh sách từ API thật. |
| F05 | Mobile 390px: bấm mở đội đầu danh bạ, hồ sơ tải xong nhưng còn ở vị trí cách viewport 3.244px; người dùng dễ hiểu là nút không hoạt động. | Giữ màn hình/component cũ, đưa focus và cuộn đến hồ sơ đã mở; margin tránh header che tiêu đề. Đóng trả focus về nút mở. |
| F06 | Hộp hồ sơ cầu thủ đánh dấu modal nhưng focus còn phía sau, thiếu cơ chế Escape/trap/khóa cuộn thống nhất. | Tái sử dụng [Modal](../../apps/web-client/src/components/Modal.tsx) hiện có, giữ nguyên thông tin public và handler chọn cầu thủ. Kiểm tra focus, Escape, trả focus và mobile. |
| F07 | GET chi tiết đội lỗi: chỉ có thông báo; chọn lại cùng đội không fetch lại vì ID không đổi. | Thêm retry cho cùng ID bằng API cũ; xóa chi tiết cũ khi đổi đội để không dùng tên/hồ sơ trước trong lúc đọc lỗi. Không đổi handler quản lý đội. |
| F08 | Empty draw và tiêu đề hành trình/thành viên trong hồ sơ đội còn dùng emoji làm icon. | Dùng [NavigationIcon](../../apps/web-client/src/components/AccountLayout.tsx) của hệ thống. Chỉ thay các vị trí đã quan sát; không thay toàn bộ icon/CSS workspace. |

Bằng chứng trước sửa: [nhãn và lỗi tổng quan](../ui-ux/prompt-4/initial-frontend-evidence.json), [ảnh hồ sơ đội bị nằm ngoài vùng nhìn](../ui-ux/prompt-4/before-public-team-mobile.png), [ảnh hộp cầu thủ trước sửa](../ui-ux/prompt-4/before-public-player-mobile.png), [lỗi đọc trước sửa](../ui-ux/prompt-4/before-states.json). Kiểm tra sau sửa: [error/retry bảy actor](../ui-ux/prompt-4/after-states.json), [màn hình con và modal](../ui-ux/prompt-4/after-details.json).

Rà soát trực quan giữ typography hỗ trợ tiếng Việt, tiêu đề và active menu dễ đọc, button/input/select/table/tab/modal theo nền và token hiện hữu. Primary CTA công khai dùng chữ tối trên nền cam; hero dùng chữ sáng trên nền đen. Không thêm gradient, nhãn health tĩnh, banner nghiệp vụ hoặc CSS toàn cục. CSS mới chỉ chọn hồ sơ công khai và class modal mới của hồ sơ cầu thủ; các workspace bảo vệ không bị đổi stylesheet. Không sửa các khác biệt thẩm mỹ nhỏ hoặc thiết kế lại màn hình.

## 7. Các trường hợp CHƯA KIỂM CHỨNG

1. Một chuỗi ghi đầy đủ: tạo/đổi trạng thái tài khoản, trường, role/CLB; thêm/sửa/xóa thành viên; gửi/duyệt/bổ sung/rút hồ sơ, roster và lời mời. Các ca hiện tại chỉ mở form, xem điều kiện/nút và đóng; không gửi nghiệp vụ.
2. Trận có dữ liệu công khai; thay đổi realtime; đội hình công bố; treo giò có dữ liệu; số áo/eligibility trong một trận thật; tỷ số live, kết thúc trên sân và kết quả chính thức cùng xuất hiện để đối chiếu.
3. Draw, chia bảng, nhánh knockout/hybrid, lịch, phân công và các bước bị khóa của BTC ở trạng thái đã công bố. Không thay trạng thái giải hoặc lưu bước để kiểm thử.
4. Referee có phân công thật, chi tiết/operation/report, final authority, công nhận kết quả, luân lưu, sự cố và thay đổi/thu hồi capability trong phiên chạy Docker này. Unit test và SOURCE không được thay cho RUNTIME toàn trận.
5. Khiếu nại, kháng nghị, forfeit, đính chính, kết thúc giải và các lịch sử chỉ có sau khi phát sinh nghiệp vụ.
6. Tài khoản Captain quản lý nhiều đội; Player tham gia nhiều đội; so sánh BTC với giải ngoài ownership bằng một session BTC thứ hai hợp lệ. Mẫu Captain hiện có một đội, mẫu Player một membership; không tự tạo thêm dữ liệu.
7. Gửi/nhận SMTP thực, xác minh email, kích hoạt tài khoản, reset/change email bằng token hợp lệ. Chỉ kiểm tra form và bảo toàn handler; không gửi thư hoặc dùng token giả để thay cho ca thật.
8. Kiểm thử accessibility toàn diện bằng trình đọc màn hình, mọi breakpoint/browser và mọi tổ hợp quyền. Lượt này dùng Chrome và viewport đại diện, không tuyên bố bao phủ toàn bộ thiết bị.

## 8. Backend hoặc nghiệp vụ cần xử lý riêng

| Vấn đề | Bằng chứng / mức độ kết luận | Xử lý trong Prompt 4 |
| --- | --- | --- |
| Phạm vi danh sách đội protected khác chi tiết đội | **RUNTIME xác nhận:** Player và Viewer gọi GET `/teams?limit=100&offset=0` được 200, tổng 49 DTO. Danh sách có thêm `captainId`, `contactEmail`, `contactPhone`, `maxPlayers`, timestamps so với public list; gọi chi tiết một đội ngoài phạm vi trả 403. **SOURCE:** [listTeams](../../services/organization-service/src/controllers/teamController.ts) chỉ scope trường cho BTC, không áp dụng cùng item guard cho Player/Viewer. | Ghi nhận cần review phạm vi/DTO tại Organization/Gateway. Giao diện Player dùng membership và Viewer dùng DTO công khai, nhưng frontend không thể sửa ranh giới truy cập trực tiếp API. Không sửa backend/RBAC và không xuất giá trị liên hệ vào báo cáo. |
| Rủi ro DTO public report trong báo cáo hiện trạng | **SOURCE / CHƯA KIỂM CHỨNG:** cần review redaction notes/submission snapshot và visibility trong public report. Không có report thật phù hợp để xác nhận lộ dữ liệu ở runtime. | Giữ thành mục kiểm tra backend riêng; không khẳng định đã khai thác được hoặc đã khắc phục. |
| Player chưa có nguồn roster cá nhân chính thức | **RUNTIME:** GET roster giải bằng Player trả 403 theo quyền hiện có. Chấp nhận lời mời và hồ sơ đội được duyệt chưa chứng minh tên trong roster cuối. | Giao diện hiển thị chưa xác minh; không mở rộng API/quyền. |
| Credential BTC thứ hai trong tài liệu không đăng nhập được | **RUNTIME:** `dataset.btc02@football.local` trả 401 với credential ghi trong tài liệu. Không đủ bằng chứng xác định do mật khẩu, trạng thái hay phiên bản dữ liệu. | Ghi CHƯA KIỂM CHỨNG cho ca ownership cần session này; không reset hoặc sửa tài khoản. |
| Khoảng trống nghiệp vụ UI đã có ở baseline | Form sửa/xóa đội chính, lịch sử phân công độc lập của Referee và một số màn hình chuyên biệt được báo cáo hiện trạng liệt kê là chưa tích hợp. | Không coi là chức năng bị mất sau chỉnh UI; không tự xây dựng thêm trong Prompt 4. |

## 9. File đã chỉnh sửa trong Prompt 4

| File | Phạm vi |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Retry danh sách giải cho người đăng nhập; focus/cuộn/đóng/retry hồ sơ công khai; tái sử dụng Modal cho hồ sơ cầu thủ; thay icon ở hồ sơ đội. |
| [ActorOverview.tsx](../../apps/web-client/src/components/ActorOverview.tsx) | Nhãn hồ sơ/lời mời/tư cách và phân biệt lỗi tải lịch với lịch rỗng. |
| [PublicTournamentCompetitionPanel.tsx](../../apps/web-client/src/components/PublicTournamentCompetitionPanel.tsx) | Nhãn đội được duyệt và SVG icon ở empty draw công khai. |
| [account-layout.css](../../apps/web-client/src/components/account-layout.css) | Ba rule có scope cho scroll margin, chiều rộng modal cầu thủ và cỡ chữ profile. |
| [Báo cáo này](./UI_UX_FINAL_VERIFICATION.md) | Tổng hợp bằng chứng và giới hạn cuối. |
| [Ảnh và kết quả kiểm tra](../ui-ux/prompt-4) | JSON kết quả runtime/phạm vi và ảnh đại diện; không chứa mật khẩu hoặc cookie. |

Không sửa các file backend, API client, shared business package, component roster gốc, workspace BTC, tác nghiệp/biên bản trọng tài hoặc cấu hình Docker. Các file từ Prompt 1–3 trong working tree vẫn được bảo toàn.

## 10. Build và Docker

Các lượt dưới đây đã hoàn tất trên bản Docker cuối. Kết quả tổng hợp có trong [build-verification](../ui-ux/prompt-4/build-verification.json), [đối chiếu asset HTTP](../ui-ux/prompt-4/docker-final-verification.json) và các JSON runtime được dẫn theo từng nhóm.

| Kiểm tra | Kết quả |
| --- | --- |
| TypeScript frontend | `pnpm --filter @sfl/web-client typecheck`: đạt, exit 0. |
| Navigation + actor presentation + referee regression | 52/52 test đạt; không thêm test giả thay cho dữ liệu runtime. |
| Docker Compose config | `docker compose --profile apps config --quiet` đạt. |
| Build production | Build Vite trong image web-client đạt; cập nhật chỉ web-client bằng `--no-deps`. Không chạy migration/backend build. |
| Asset cuối | HTML, JavaScript `index-tOVk7Ss_.js` và CSS `index-VStavbMK.css` trả HTTP 200; SHA-256 qua HTTP trùng file trong container. Bundle có các dấu hiệu sửa nhãn và modal cuối. |
| Container | 9/9 running; Gateway, 5 service, PostgreSQL và Redis đều healthy. Web-client không khai báo healthcheck, không ghi nhãn healthy giả. Chỉ web-client được recreate trong các lệnh triển khai Prompt 4. |
| Kiểm tra bảy actor | [100/100 ca đạt](../ui-ux/prompt-4/after-audit.json): default, navigation/reload/Back, section trái quyền, đa vai trò, responsive, đối chiếu dữ liệu công khai. |
| Hồi quy workspace/form | [29/29 nhóm đạt](../ui-ux/prompt-4/verification.json), chạy lại trên bản cuối. |
| Error/retry | [7/7 actor đạt](../ui-ux/prompt-4/after-states.json); ngắt GET rồi phục hồi API thật, không dựng dữ liệu thay thế. |
| Màn hình con và modal | [11/11 ca đạt](../ui-ux/prompt-4/after-details.json); hồ sơ công khai, focus/Escape, retry, modal tài khoản/chuông và mở/đóng form tạo giải. |
| Quyền bổ sung | [GET đúng/ngoài phạm vi và tài khoản Captain kiêm Referee](../ui-ux/prompt-4/permissions-verification.json) được kiểm tra runtime; giới hạn session BTC thứ hai được giữ nguyên tại mục 7–8. |
| Console và ghi nghiệp vụ | Không có page error hoặc request ghi nghiệp vụ từ các bộ UI đã đạt. Đăng nhập bình thường là ngoại lệ cần thiết để tạo session. Không gửi form, email, phê duyệt hoặc đổi trạng thái dữ liệu. |

Các bộ trên có phạm vi giao nhau; số ca không phải phần trăm bao phủ. Lượt trước/screenshot lỗi chỉ dùng chẩn đoán, không tính là PASS của bản cuối. Có một lượt bộ kiểm tra đọc số liệu khi component đang tải lại; đã điều chỉnh bộ kiểm tra chờ loading kết thúc và chạy lại đủ 29 nhóm thành công, không che lỗi bằng dữ liệu giả.

Hash JavaScript: `781891df440042168124cfb26c31f6e761fae1aa5d5990f98be3580661cd28be`. Hash CSS: `a5492a8fafde7889753b7230d47ee7e7a6b3f8f505e9f2fa08e06a99a97566e4`. Image config cuối: `sha256:30e85e5b2d7bec1f3910ce661e51746fa8c223eaa5d7945be1610275671d5769`.

Build còn cảnh báo chunk JavaScript trên 500 kB (khoảng 1,53 MB trước gzip). Đây không được dùng làm lý do refactor kiến trúc/code splitting ngoài phạm vi. Healthcheck và build không chứng minh production-ready.

## 11. Ảnh đại diện đủ bảy actor

Các ảnh `after-*` được chụp trên Docker sau sửa. Tên giải/đội có chữ DEMO là dữ liệu thật đã tồn tại; không tạo môi trường demo hoặc dữ liệu thay thế để chụp.

| Actor | Desktop | Mobile |
| --- | --- | --- |
| Khách | [Trang chủ](../ui-ux/prompt-4/after-guest-desktop.png) | [Khách](../ui-ux/prompt-4/after-guest-mobile.png) |
| Admin | [Tổng quan và sidebar](../ui-ux/prompt-4/after-admin-desktop.png) | [Admin](../ui-ux/prompt-4/after-admin-mobile.png) |
| BTC | [Tổng quan và sidebar](../ui-ux/prompt-4/after-btc-desktop.png) | [BTC](../ui-ux/prompt-4/after-btc-mobile.png) |
| Đội trưởng | [Tổng quan và sidebar](../ui-ux/prompt-4/after-team_captain-desktop.png) | [Đội trưởng](../ui-ux/prompt-4/after-team_captain-mobile.png) |
| Cầu thủ | [Tổng quan và sidebar](../ui-ux/prompt-4/after-player-desktop.png) | [Cầu thủ](../ui-ux/prompt-4/after-player-mobile.png) |
| Trọng tài | [Tổng quan và sidebar](../ui-ux/prompt-4/after-referee-desktop.png) | [Trọng tài](../ui-ux/prompt-4/after-referee-mobile.png) |
| Viewer | [Trang chủ và sidebar](../ui-ux/prompt-4/after-viewer-desktop.png) | [Viewer](../ui-ux/prompt-4/after-viewer-mobile.png) |

Ảnh chi tiết: [đội trên mobile](../ui-ux/prompt-4/after-public-team-mobile.png), [hồ sơ cầu thủ](../ui-ux/prompt-4/after-public-player-mobile.png), [form roster gốc](../ui-ux/prompt-4/captain-registration-roster.png), [tư cách cầu thủ](../ui-ux/prompt-4/player-participation-detail.png), [workspace BTC](../ui-ux/prompt-4/btc-eight-step-workspace.png), [form tạo giải](../ui-ux/prompt-4/after-btc-create-form.png), [quản trị tài khoản](../ui-ux/prompt-4/admin-accounts.png), [phân công trọng tài](../ui-ux/prompt-4/referee-assignments.png).

Sau khi chốt báo cáo, dừng Prompt 4. Không mở rộng chức năng hoặc tự kết luận hệ thống hoàn thành 100%.
