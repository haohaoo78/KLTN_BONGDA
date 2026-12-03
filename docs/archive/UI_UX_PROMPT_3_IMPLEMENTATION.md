# SÂN CỎ — Không gian nghiệp vụ riêng, Prompt 3

Thực hiện ngày 28–29/11/2026, nghiệm thu trên Docker chính thức tại <http://localhost:5173>.

Kế thừa [báo cáo hiện trạng](./UI_UX_CURRENT_STATE_REPORT.md), [Prompt 1](./UI_UX_PROMPT_1_IMPLEMENTATION.md) và [Prompt 2](./UI_UX_PROMPT_2_IMPLEMENTATION.md). Giữ Design System, sidebar, header và các route hiện có. Phạm vi lần này là tổ chức lại các màn hình riêng của actor, ưu tiên đội trưởng và cầu thủ.

## Các màn hình đã hoàn thành

| Actor / màn hình | Tổ chức giao diện | Component, dữ liệu và thao tác được tái sử dụng |
| --- | --- | --- |
| Đội trưởng / Đội bóng của tôi | Header logo, trường, đại diện, trạng thái và bộ chọn đội; sáu tab Tổng quan, Thành viên, Yêu cầu, Giải đấu, Lịch, Thông tin đội | `TeamsView`, `getMyTeams`, `getMyManagedTeams`, `getPlayers`; giữ form tạo đội, thêm/sửa/xóa cầu thủ và điều kiện sở hữu cũ. Các tab liên quan dẫn đến màn hình nghiệp vụ hiện có, mang theo đội đã chọn. |
| Đội trưởng / Giải đấu của đội | Lọc đội, giải và trạng thái hồ sơ; hàng dữ liệu gọn; hướng dẫn công việc và bên đang chờ xử lý | `MyTeamTournamentsPanel`, đăng ký của tài khoản và đội do tài khoản quản lý. Không trộn danh bạ công khai vào phạm vi quản lý. |
| Đội trưởng / Chi tiết tham gia giải | Sáu tab Tổng quan, Hồ sơ & roster, Lịch & kết quả, BXH/Sơ đồ, Yêu cầu & lịch sử, Khiếu nại/kháng nghị | Cùng `TournamentWorkflowPanel` chế độ captain cho hồ sơ, lời mời, xác nhận, bổ sung/rút cầu thủ, bản nháp và khóa roster; `LiveMatchCenterPanel`, `TournamentDetailPanel`, `TeamComplaintPanel` cho các phần tương ứng. Giữ các handler rút hồ sơ/rút đội và lịch sử hiện hữu. |
| Đội trưởng / Lịch của đội | Bộ chọn đội và giải liên quan; nhóm giải/ngày, giữ bộ lọc vòng/bảng/trạng thái của lịch gốc | `TeamSchedulePanel` chỉ chọn phạm vi của `LiveMatchCenterPanel`. Dùng đăng ký đội thật, lịch/fixture đã công bố và SSE. Trạng thái chuẩn bị đội hình lấy từ `getSquad`; lỗi đọc hiển thị chưa xác minh. |
| Đội trưởng / Chuẩn bị đội hình | Bổ sung dải thông tin roster, số cầu thủ đủ điều kiện, đã chọn, vấn đề và tình trạng khóa | `MatchSquadEditor` và API cũ. Giữ nguyên eligibility, deadline, revision, kiểm tra số áo, lưu/gửi, bảo vệ chỉnh sửa trước refresh và quy tắc khóa. |
| Đội trưởng / Yêu cầu & hồ sơ | Tách Thành lập CLB và Gia nhập/rời đội & lịch sử; xử lý yêu cầu thành viên trực tiếp trong màn hình | `ClubRequestsPanel`, `PlayerTeamRequestsPanel`; giữ nguyên form, validation, handler và các điều kiện quyết định. Có lọc đội, loại yêu cầu, trạng thái, thời gian và tìm kiếm. |
| Cầu thủ / Đội bóng của tôi | Dùng không gian đội cá nhân với trường, đại diện, tư cách thành viên và các lối mở liên quan | `TeamsView` chỉ liệt kê đội có membership `isPlayer`. Tài khoản Player thuần không có thêm/sửa/xóa thành viên hoặc công cụ quản lý đội. |
| Cầu thủ / Giải đấu của tôi | Danh sách compact, lọc đội/giải/lời mời và sáu tab chi tiết | `PlayerParticipationWorkspace`, lời mời hiện có, thông tin giải, lịch/kết quả công khai, kỷ luật cá nhân và thống kê chính thức. Phân biệt xác nhận lời mời, phê duyệt hồ sơ đội, roster, đội hình trận và việc đã ra sân. |
| Cầu thủ / Lịch thi đấu của tôi | Lọc đội, giải, ngày; nhóm giải rồi ngày; nêu rõ tình trạng được chọn vào đội hình | Chỉ dùng các trận của đội trong lời mời đã chấp nhận và hồ sơ đội đã duyệt, có lịch công bố. Đội hình thiếu dữ liệu không bị diễn giải thành “không được chọn”. Treo giò chỉ hiển thị khi có kết quả xác minh. |
| Cầu thủ / Lời mời & yêu cầu | Ba nhóm Lời mời dự giải, Gia nhập/rời đội, Rút khỏi giải & lịch sử | Giữ `PlayerTournamentInvitationsPanel`, `PlayerTeamRequestsPanel` và các nút phản hồi, sửa/thu hồi, xin rời đội, xin rút giải theo điều kiện cũ. Lịch sử rời đội được đưa ra màn hình Player; danh sách thành viên CLB thu gọn bằng disclosure. |
| Trọng tài / Lịch phân công | Nhóm theo giải trước, sau đó theo ngày Việt Nam; giữ vòng/bảng, sân, nhiệm vụ và trạng thái | Giữ portal, route, bộ lọc và các đường dẫn chi tiết/tác nghiệp/biên bản. Không thêm nhận/từ chối phân công. Các màn hình điều hành và biên bản không thay đổi. |
| BTC / Giải đấu của tôi và workspace | Chỉ chỉnh nhận diện header ngoài, icon thông tin giải và màu tiến độ | Danh sách được phân công, tạo giải, stepper và cấu trúc bên trong tám bước được bảo toàn. Các trường hợp ngoại lệ, khiếu nại, kháng nghị, forfeit, công nhận/đính chính kết quả vẫn ở component gốc. |
| Admin / Tài khoản | Bảng, bộ lọc, nhãn vai trò tiếng Việt và modal dễ đọc hơn | Giữ tạo BTC/trọng tài, xem/sửa, khóa/mở khóa, vô hiệu hóa, gửi lại kích hoạt và lịch sử. Bổ sung ngữ nghĩa dialog, focus, Escape và khóa cuộn nền cho modal hiện có. Không gửi email trong kiểm thử. |
| Admin / Trường học | Chuẩn hóa bảng; tách Ban tổ chức và Lịch sử điều chỉnh trong modal | Giữ thêm/sửa, kích hoạt/tạm khóa, tạo/phân công BTC và lịch sử. Danh sách vẫn hỗ trợ nhiều BTC cho một trường; đã xem được hai tài khoản BTC thật trong trường mẫu. |
| Admin/BTC / Duyệt yêu cầu | Giữ giao diện và kiểm tra quyền từ Prompt 2 | Admin không có nút duyệt CLB ngoài thẩm quyền. Không cấp quyền tổ chức giải từ role Admin. |
| Viewer và khách | Giữ giao diện Prompt 1/2 | Viewer giữ trang chủ thể thao, thông báo, tài khoản và Yêu cầu vai trò. Khách giữ header ngang và các mục công khai. |

Yêu cầu vai trò vẫn là chức năng độc lập của đội trưởng, cầu thủ và Viewer. Tài khoản đa vai trò tiếp tục dùng các role thực trong session; đội và giải được lọc bằng ownership/membership, không lấy tên không gian làm quyền truy cập.

## Bảo toàn nghiệp vụ và xử lý trạng thái

- Không thay backend, API client, API paths, database, RBAC, state machine, thuật toán, SMTP hoặc session. Không seed/reset, sửa tên giải, thay trạng thái giải hay tạo dữ liệu để chụp ảnh.
- Không tạo route hoặc workspace thay thế. Các tab mới gọi component gốc và nguồn dữ liệu hiện hữu. Roster chỉ khởi tạo khi người dùng mở tab lần đầu, sau đó giữ component khi chuyển tab để bảo toàn nội dung đang nhập.
- Ổn định mảng props truyền vào `TournamentWorkflowPanel`: tránh khung ngoài cập nhật làm form tải lại liên tục. Cả lối mở hồ sơ riêng và modal đăng ký/quản lý cũ của App vẫn dùng cùng component và handler.
- Tiến trình tham gia chỉ là nhãn hiển thị từ trạng thái đăng ký, lời mời và giải hiện có. Không tự đánh dấu đã bốc thăm, chốt roster hay công bố lịch khi thiếu dữ liệu.
- Thành tích cầu thủ chỉ xuất hiện khi có đủ thống kê chính thức của chính cầu thủ. Thiếu dữ liệu hoặc cần đối soát bàn thắng hiển thị “—”. Không suy số trận đã ra sân từ roster hoặc lời mời. Tỷ số live/kết thúc trên sân đọc trực tiếp từ `stageScores.total`; chỉ kết quả đã APPROVED có nhãn chính thức. Trận tạm hoãn và hủy có nhãn riêng.
- Phân biệt loading, lỗi đọc, chưa công bố và không có dữ liệu; có retry cho danh sách tham gia, lịch theo đội, roster/lịch sử hồ sơ và các màn hình công khai được tái sử dụng.
- CSS mới giới hạn ở các màn hình riêng, class component mới, danh sách phân công trọng tài và header ngoài BTC. Các control bên trong workspace bảo vệ tiếp tục dùng style hiện hữu.

Đối chiếu với bản chụp source trước Prompt 3 xác nhận:

1. Toàn bộ `TournamentWorkflowPanel` không thay đổi.
2. Phần handler, refresh, save và biểu thức eligibility/editable của `MatchSquadEditor` không thay đổi.
3. Đoạn từ stepper đến hết workspace BTC không thay đổi; chỉ thêm icon/header ở phần ngoài.
4. Không có diff trong backend, Gateway, API client và package nghiệp vụ dùng chung; không sửa các component operation/report của trọng tài.

## File thay đổi trong Prompt 3

Danh sách này chỉ tính phần bổ sung của Prompt 3, không liệt kê lại toàn bộ working tree đang giữ kết quả Prompt 1/2.

| File | Nội dung |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Tổ chức tab yêu cầu, không gian đội cá nhân, chọn phạm vi đội, callback điều hướng và props ổn định cho form gốc. |
| [ActorWorkspaceParts.tsx](../../apps/web-client/src/components/ActorWorkspaceParts.tsx) | Tab dùng bàn phím và phần trình bày tiến trình từ trạng thái hiện có. Mới. |
| [TeamSchedulePanel.tsx](../../apps/web-client/src/components/TeamSchedulePanel.tsx) | Bộ chọn đội/giải trước lịch dùng chung, không tạo nguồn trận riêng. Mới. |
| [playerParticipationPresentation.ts](../../apps/web-client/src/components/playerParticipationPresentation.ts) | Nhãn lời mời và đội hình có kiểm tra phạm vi/độ đầy đủ dữ liệu. Mới. |
| [actor-workspaces.css](../../apps/web-client/src/components/actor-workspaces.css) | Style có scope cho các khu vực riêng. Mới. |
| [MyTeamTournamentsPanel.tsx](../../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) | Bộ lọc, sáu tab chi tiết, hướng dẫn công việc, nối component gốc và trạng thái lỗi/retry. |
| [PlayerParticipationWorkspace.tsx](../../apps/web-client/src/components/PlayerParticipationWorkspace.tsx) | Danh sách và chi tiết cá nhân, lịch theo phạm vi, trạng thái đội hình và thống kê chưa xác minh. |
| [PlayerTeamRequestsPanel.tsx](../../apps/web-client/src/components/PlayerTeamRequestsPanel.tsx) | Đưa nội dung yêu cầu ra màn hình phù hợp; lọc đội, lịch sử rời đội, thu gọn danh sách thành viên. |
| [PlayerTournamentInvitationsPanel.tsx](../../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx) | Lọc lời mời/rút giải, lối mở chi tiết tham gia và nhãn vai trò dự kiến trong hồ sơ. |
| [ClubRequestsPanel.tsx](../../apps/web-client/src/components/ClubRequestsPanel.tsx) | Thu gọn form thành lập CLB và lọc trạng thái hồ sơ của người gửi. |
| [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) | Tùy chọn đọc trạng thái chuẩn bị đội hình cho lịch đội; giữ nguồn lịch, SSE và nút tác nghiệp gốc. |
| [MatchSquadEditor.tsx](../../apps/web-client/src/components/MatchSquadEditor.tsx), [match-squad.css](../../apps/web-client/src/components/match-squad.css) | Thêm thông tin quan sát, màu điều kiện và nhãn rõ ràng; giữ logic. |
| [TournamentDetailPanel.tsx](../../apps/web-client/src/components/TournamentDetailPanel.tsx) | Tùy chọn ẩn thanh tab công khai khi dùng phần BXH/sơ đồ bên trong tab actor; mặc định công khai không đổi. |
| [RefereeAssignmentsPage.tsx](../../apps/web-client/src/components/referee/RefereeAssignmentsPage.tsx) | Nhóm danh sách theo giải/ngày, giữ filter, route và capability. |
| [BtcTournamentWorkspace.tsx](../../apps/web-client/src/components/BtcTournamentWorkspace.tsx) | Icon thông tin và header bên ngoài workspace. |
| [StaffAccountManager.tsx](../../apps/web-client/src/components/StaffAccountManager.tsx) | Nhãn vai trò, bảng và khả năng truy cập modal. |
| [InstitutionManager.tsx](../../apps/web-client/src/components/InstitutionManager.tsx) | Hai tab BTC/lịch sử, loading/error/retry của chi tiết trường. |
| [actorWorkspaces.test.cjs](../../apps/web-client/scripts/actorWorkspaces.test.cjs) | Kiểm tra không suy tư cách thi đấu từ lời mời hoặc dữ liệu đội hình thiếu. Mới. |
| [refereePortal.test.cjs](../../apps/web-client/scripts/refereePortal.test.cjs) | Bổ sung kiểm tra nhóm giải trước ngày, giữ thứ tự ngày Việt Nam và không sửa mảng đầu vào. |

## Kết quả kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Frontend TypeScript `pnpm --filter @sfl/web-client typecheck` | Pass, exit 0. |
| Navigation + actor workspace + referee regression tests | 52/52 pass. |
| `docker compose --profile apps config --quiet` | Pass. |
| Docker build/recreate web-client với `--no-deps` | Pass; Vite production build hoàn tất. Không rebuild backend hoặc chạy migration. |
| Trạng thái Docker | Web-client running tại cổng 5173; Gateway, năm service, Postgres và Redis vẫn healthy. |
| Kiểm tra UI chính trên Chrome, Docker thật | 29 nhóm pass: sáu actor, phân quyền hiển thị, tab, form/modal, bộ lọc, Viewer và hồi quy khách. |
| Lỗi đọc, retry, bàn phím và chi tiết mobile | 5 nhóm pass; tạm ngắt GET trong context kiểm thử riêng rồi khôi phục API thật. Không mock dữ liệu nghiệp vụ. |
| Kiểm tra ảnh Admin sau chỉnh cột | 2 nhóm pass; trạng thái nằm trên một dòng, đủ nút gốc, bảng vẫn nằm trong vùng cuộn trên mobile. |
| Responsive đại diện | Desktop 1440px, tablet 768px, mobile 390px; không có tràn ngang toàn trang ở các màn hình kiểm tra. |
| Lỗi JavaScript / request ghi nghiệp vụ phát sinh từ UI kiểm thử | 0 / 0. Chỉ đăng nhập bình thường để tạo phiên kiểm thử. Không nhấn gửi/duyệt/khóa, không gửi email. |

Tài khoản có dữ liệu dùng để nghiệm thu phần tham gia: `drawdemo.captain01@football.local` có một đội quản lý và ba hồ sơ; `drawdemo.player0001@football.local` có ba lời mời đã xác nhận. BTC dùng `dataset.btc01@football.local`; trọng tài, Admin và Viewer dùng các tài khoản `dataset.referee01`, `dataset.admin01`, `dataset.viewer01` hiện có. Không đổi mật khẩu hoặc tạo tài khoản mới. Giới hạn chưa có session Admin trong báo cáo Prompt 2 đã được giải quyết bằng mật khẩu kiểm thử đã ghi trong tài liệu seed; Admin được kiểm tra trực tiếp ở lượt này.

Kết quả chi tiết: [verification.json](../ui-ux/prompt-3/verification.json), [states-verification.json](../ui-ux/prompt-3/states-verification.json) và [visual-verification.json](../ui-ux/prompt-3/visual-verification.json). Các HTTP 409 ghi nhận ở BXH/thống kê là trạng thái dữ liệu chưa công bố của giải hiện tại; không diễn giải thành bảng rỗng hoặc thành tích bằng 0.

## Ảnh giao diện

| Actor | Desktop / chi tiết | Mobile |
| --- | --- | --- |
| Đội trưởng | [Không gian đội](../ui-ux/prompt-3/captain-team-desktop.png), [tham gia giải](../ui-ux/prompt-3/captain-tournament-participation.png), [form roster gốc](../ui-ux/prompt-3/captain-registration-roster.png), [yêu cầu thành viên](../ui-ux/prompt-3/captain-member-requests.png) | [Đội của tôi](../ui-ux/prompt-3/team_captain-mobile.png) |
| Cầu thủ | [Các giải của tôi](../ui-ux/prompt-3/player-tournaments.png), [tình trạng cá nhân](../ui-ux/prompt-3/player-participation-detail.png), [lời mời](../ui-ux/prompt-3/player-invitations.png) | [Danh sách giải](../ui-ux/prompt-3/player-mobile.png), [chi tiết tham gia](../ui-ux/prompt-3/player-participation-mobile.png) |
| Trọng tài | [Lịch phân công](../ui-ux/prompt-3/referee-assignments.png), [biên bản](../ui-ux/prompt-3/referee-reports.png) | [Lịch phân công](../ui-ux/prompt-3/referee-mobile.png) |
| BTC | [Khung workspace tám bước đã tải dữ liệu](../ui-ux/prompt-3/btc-workspace-viewport.png), [toàn trang](../ui-ux/prompt-3/btc-eight-step-workspace.png) | [Giải đấu quản lý](../ui-ux/prompt-3/btc-mobile.png) |
| Admin | [Bảng tài khoản desktop](../ui-ux/prompt-3/admin-accounts-viewport.png), [toàn danh sách](../ui-ux/prompt-3/admin-accounts.png), [trường học](../ui-ux/prompt-3/admin-institutions.png), [nhiều BTC trong trường](../ui-ux/prompt-3/admin-institution-btc.png), [lịch sử trường](../ui-ux/prompt-3/admin-institution-history.png) | [Quản lý tài khoản](../ui-ux/prompt-3/admin-mobile.png) |
| Viewer / khách | [Hồi quy giải đấu công khai](../ui-ux/prompt-3/guest-tournaments-regression.png) | [Viewer](../ui-ux/prompt-3/viewer-mobile.png) |

## Giới hạn còn lại

1. API roster giải hiện chỉ mở cho BTC/Captain. Player không có nguồn tra cứu roster cá nhân chính thức; giao diện thông báo chưa xác minh, không dùng lời mời đã nhận hoặc hồ sơ đội đã duyệt để tự khẳng định tư cách. Không mở rộng API/quyền để lấp phần này.
2. Baseline chưa có form/handler cập nhật thông tin đội trong không gian đội. Tab Thông tin đội giữ dữ liệu thật ở chế độ xem; không dựng nút Lưu giả. Form tạo đội và quản lý thành viên vẫn đầy đủ.
3. Các giải cá nhân được kiểm tra chưa có trận/lịch công khai phù hợp; tài khoản trọng tài mẫu chưa có phân công chính thức. Chưa nghiệm thu trực tiếp danh sách có trận, trạng thái chuẩn bị đội hình có dữ liệu, lineup đã công bố, tỷ số live và BXH đã có kết quả trên Docker. Các nhánh này giữ API/component gốc, có unit test hồi quy và không tạo dữ liệu để vượt giới hạn.
4. Tài khoản đội trưởng mẫu có một đội quản lý; selector hỗ trợ nhiều đội nhưng chưa có tài khoản nhiều đội phù hợp để nghiệm thu đầy đủ trường hợp đó. API xin rời CLB của Player không nhận `teamId`; giữ nguyên mô hình chọn đội hiện hành của backend, không tạo luồng rời nhiều đội mới.
5. API phân công hiện không trả lịch sử thay đổi phân công độc lập. Không tạo lịch sử hoặc thao tác chấp nhận/từ chối giả.
6. Không kiểm thử ghi nghiệp vụ hoặc gửi SMTP trong lượt UI này. Không tuyên bố đã nghiệm thu toàn bộ luồng backend. Build còn cảnh báo bundle JavaScript lớn hơn 500 kB; không refactor code splitting ngoài phạm vi.

Dừng sau Prompt 3 để người dùng xem xét giao diện; không thực hiện Prompt 4.
