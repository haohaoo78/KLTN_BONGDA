# SÂN CỎ — Layout tài khoản và giao diện dùng chung, Prompt 2

Ngày thực hiện: 28/11/2026. Nghiệm thu trên Docker chính thức tại <http://localhost:5173>.

## Phạm vi và baseline

Kế thừa [báo cáo hiện trạng](./UI_UX_CURRENT_STATE_REPORT.md) và [kết quả Prompt 1](./UI_UX_PROMPT_1_IMPLEMENTATION.md). Giữ thiết kế khách, nhận diện khiên/bóng đá SÂN CỎ và các token cam–đen–trắng. Không thay backend, API client, schema, database, RBAC, state machine, thuật toán xếp hạng/chia bảng/lập lịch hoặc SMTP. Không seed/reset, đổi dữ liệu giải hay tạo route demo.

Chỉ build/recreate `web-client` bằng Compose `--no-deps`; không chạy migration hoặc rebuild toàn bộ backend. Các đường dẫn tài khoản `/admin`, `/btc`, `/team`, `/player`, `/referee`, `/viewer` và đường dẫn chi tiết trận `/matches/:id` tiếp tục được sử dụng. Các entry mới là section của ứng dụng hiện hữu.

## Ánh xạ điều hướng và bảo toàn chức năng

| Vai trò / entry | Component và dữ liệu hiện hữu | Điều kiện thực tế |
| --- | --- | --- |
| Admin / Quản lý tài khoản | `StaffAccountManager`, API tài khoản hiện tại | Role ADMIN; không có nút tổ chức giải |
| Admin / Quản lý trường | `InstitutionManager`, API trường hiện tại | Role ADMIN |
| Admin, BTC / Duyệt yêu cầu | `ApprovalCenterPanel`, role applications và club requests | Giữ quyền backend; Admin chỉ đọc hồ sơ CLB, thao tác duyệt CLB cần role BTC |
| BTC / Tất cả giải đấu | `BtcTournamentWorkspace`, nhánh `current`, bộ lọc và API công khai cũ | Chỉ tra cứu; không có tạo giải hoặc vào workspace quản lý |
| BTC / Giải đấu của tôi | Cùng `BtcTournamentWorkspace`, nhánh `mine`, API giải được phân công | BTC và không có ADMIN theo chính sách hiện hành; giữ form tạo giải và workspace 8 bước |
| Captain / Đội bóng của tôi | `TeamsView`, `getMyTeams` + `getMyManagedTeams` | Role Captain và kiểm tra captainId/ownership trước thao tác |
| Captain / Giải đấu của đội | `MyTeamTournamentsPanel`, đăng ký đội hiện hữu | Lọc theo ID đội do tài khoản quản lý; giữ roster, bổ sung, rút hồ sơ và yêu cầu rút đội |
| Captain / Lịch của đội | `LiveMatchCenterPanel`, lịch công khai + SSE | Phạm vi `getMyManagedTeams`; giữ chuẩn bị đội hình trong phạm vi hợp lệ |
| Captain / Yêu cầu & hồ sơ | `ClubRequestsPanel` nhánh applicant + `PlayerTeamRequestsPanel` nhánh captain | Giữ form CLB, gia nhập/rời đội, xem và xử lý hồ sơ theo quyền cũ |
| Player / Đội bóng của tôi | `TeamsView`, đội có isPlayer | Không hiển thị tạo đội/thêm cầu thủ khi không có quyền Captain |
| Player / Giải đấu, Lịch cá nhân | `PlayerParticipationWorkspace`, lời mời và lịch/kết quả đã công bố | Lịch của lời mời đã chấp nhận, hồ sơ đội đã được duyệt; không thêm API |
| Player / Lời mời & yêu cầu | `PlayerTournamentInvitationsPanel` + `PlayerTeamRequestsPanel` | Giữ phản hồi lời mời, gia nhập/rời đội và rút xác nhận theo trạng thái cũ |
| Captain, Player, Viewer / Yêu cầu vai trò | `RoleApplicationsPanel` | Giữ form, modal, validation, sửa/thu hồi yêu cầu và lịch sử |
| Referee / Tổng quan, Lịch phân công, Biên bản | `RefereePortal` và các route trọng tài cũ | Portal và kiểm tra capability/assignment không thay đổi |
| Referee / Giải đấu, Lịch & kết quả | Component tra cứu hiện hữu | Nhánh chỉ đọc; không suy quyền từ đường dẫn không gian |
| Viewer / Trang chủ | `GuestHomePage` của Prompt 1 | Dữ liệu thể thao công khai; sidebar cá nhân thay dashboard quản trị |
| Các role / Thông báo, Tài khoản | `NotificationsPanel`, `AccountSettingsPanel` | Giữ session, luồng hồ sơ, đổi email/mật khẩu, xác minh và SMTP |
| Khách | Header/footer và trang chủ Prompt 1 | Allowlist công khai; không render menu cá nhân khi không có session |

Điều hướng kiểm tra các role thực có trong session. Bộ chọn không gian chỉ liệt kê role đã được cấp. Link section hợp lệ của role khác trong cùng tài khoản được đưa về không gian tương ứng; tên không gian không thay thế kiểm tra quyền/ownership. Giữ cảnh báo biểu mẫu chưa lưu khi đổi section.

Lối mở roster từ Giải đấu của đội được nối lại vào modal/workspace hiện có. Các thao tác quản lý đang có không bị xóa; các panel khiếu nại/tạm dừng cũ vẫn ở danh sách lịch của vai trò có thẩm quyền và không xuất hiện trong trang chi tiết trận công khai. Tổ chức nội dung nghiệp vụ sâu hơn để lại Prompt 3.

## Giao diện hoàn thành

- Sidebar đen, logo khiên SÂN CỎ, nhóm chức năng, icon SVG, active cam, thu gọn 84px, cuộn độc lập và drawer mobile. Drawer hỗ trợ Escape, giữ focus và khóa cuộn nền khi mở.
- Header sáng có breadcrumb, tên màn hình, chuông thông báo và tài khoản. Bỏ nhãn health/hoạt động không có bằng chứng; màu chuông được chỉnh để nhìn rõ trên nền sáng.
- Các trang nghiệp vụ có tiêu đề gọn, không dùng hero. Viewer giữ trang chủ thể thao của Prompt 1.
- Danh sách giải giữ tìm kiếm, trường, loại giải, trạng thái và các thao tác đăng ký/quản lý sẵn có. Chi tiết công khai mở trong modal, có sáu tab: Tổng quan / Điều lệ / Đội tham gia / Bốc thăm / Lịch & kết quả / BXH hoặc Sơ đồ. Chế độ quản lý mặc định của `TournamentDetailPanel` vẫn giữ nội dung/form đầy đủ.
- Lịch được nhóm theo giải rồi ngày ở múi giờ TP.HCM; hàng trận giữ vòng/bảng, đội, logo, sân, giờ, tỷ số và nút xem chi tiết. Nguồn lịch, kết quả và SSE không thay đổi. Phân biệt trực tiếp, kết thúc trên sân/chờ công nhận và kết quả chính thức.
- BXH có chọn giải/bảng, lỗi có thử lại, phân biệt chưa công bố với chưa có dữ liệu. Giải knockout mở sơ đồ hiện hữu, hybrid giữ BXH bảng và lối xem nhánh knockout; không tự tính lại đội đi tiếp.
- Chi tiết trận giữ route và năm tab. Chỉ đổi style scoreboard/typography/bố cục, không sửa component tác nghiệp.
- Danh bạ và đội cá nhân tách entry nhưng tái sử dụng `TeamsView`; giữ hồ sơ đội/cầu thủ, tìm kiếm/lọc/phân trang, form/modal và kiểm tra quyền cũ.
- Màn hình tài khoản, thông báo, yêu cầu vai trò dùng style chung có scope. Form đăng nhập/đăng ký/quên mật khẩu/xác minh/kích hoạt và handler xác thực hiện hữu được giữ nguyên.

## Dashboard và nguồn số liệu

| Vai trò | Nguồn hiện có | Giới hạn hiển thị |
| --- | --- | --- |
| Admin | listUsers, getManagedInstitutions, listRoleApplications | Tổng từ pagination/API; lỗi dùng dấu “—”, không thay bằng 0 |
| BTC | getMyTournaments, workflow-state, registrations | Tiến độ và hồ sơ cần xử lý của tối đa 6 giải hiển thị; ghi rõ phạm vi trên số liệu |
| Captain | getMyManagedTeams, đăng ký đội, CLB, yêu cầu gia nhập/rời đội, lịch công khai | Đội quản lý thực tế; trận tiếp theo chỉ từ lịch đã công bố |
| Player | getMyTeams, lời mời dự giải, hồ sơ và lịch công khai | Đội có isPlayer, giải đủ điều kiện tham gia và lời mời chờ phản hồi |
| Referee | Portal hiện hữu, API lịch phân công/biên bản | Không viết lại dashboard hoặc capability trọng tài |
| Viewer | GuestHomePage + API giải/lịch/kết quả/BXH công khai | Không thêm thống kê giả |

## CSS và workspace được bảo vệ

Style mới nằm trong [account-layout.css](../../apps/web-client/src/components/account-layout.css), giới hạn bằng `account-shell`, `shared-screen` hoặc class component mới. Không áp dụng `shared-screen` lên workspace BTC/trọng tài. Các modal roster/đăng ký/chuẩn bị đội hình lồng trong màn hình chung được đánh dấu `protected-workspace`/`squad-modal` để tránh nhận style control/card mới.

Không chỉnh source nội bộ của bốc thăm, sơ đồ chính thức, lập lịch, phân công trọng tài, tác nghiệp, biên bản/công nhận kết quả hoặc khóa roster. `Modal` chỉ được sửa bộ lọc focus để không chọn điều khiển trong tab đang ẩn; không thay logic form hay handler nghiệp vụ.

## File thay đổi trong Prompt 2

| File | Nội dung |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Khung session, entry section, nối component, phạm vi đội, modal tra cứu, BXH và presentation của danh bạ |
| [accountNavigation.ts](../../apps/web-client/src/components/accountNavigation.ts) | Nhóm menu, nhãn role, kiểm tra entry từ role session và ánh xạ đường dẫn |
| [AccountLayout.tsx](../../apps/web-client/src/components/AccountLayout.tsx) | Sidebar/header/icon và responsive drawer |
| [ActorOverview.tsx](../../apps/web-client/src/components/ActorOverview.tsx) | Tổng quan Admin/BTC/Captain/Player bằng API có sẵn |
| [account-layout.css](../../apps/web-client/src/components/account-layout.css) | Style shell và các màn hình dùng chung, có scope |
| [BtcTournamentWorkspace.tsx](../../apps/web-client/src/components/BtcTournamentWorkspace.tsx) | Prop chọn hai nhánh điều hướng; giữ workspace 8 bước; modal chi tiết công khai |
| [ApprovalCenterPanel.tsx](../../apps/web-client/src/components/ApprovalCenterPanel.tsx) | Khôi phục lối vào duyệt và chặn thao tác CLB khi không có quyền BTC |
| [ClubRequestsPanel.tsx](../../apps/web-client/src/components/ClubRequestsPanel.tsx) | Chọn nhánh applicant rõ ràng cho tài khoản đa vai trò |
| [MyTeamTournamentsPanel.tsx](../../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) | Lọc đăng ký theo đội quản lý, không sửa thao tác roster/rút đội |
| [PlayerParticipationWorkspace.tsx](../../apps/web-client/src/components/PlayerParticipationWorkspace.tsx) | Hai chế độ trình bày giải/lịch và nhãn điều hướng lời mời |
| [TournamentDetailPanel.tsx](../../apps/web-client/src/components/TournamentDetailPanel.tsx) | Tab chỉ đọc tùy chọn; mặc định quản lý không thay đổi |
| [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) | Nhóm lịch, nhãn tỷ số, callback route chi tiết và trạng thái lỗi/thử lại |
| [PublicMatchDetailView.tsx](../../apps/web-client/src/components/PublicMatchDetailView.tsx) | Thay emoji sự kiện bằng SVG, giữ nguyên 5 tab và phép tính/nguồn dữ liệu |
| [scheduleGroups.ts](../../apps/web-client/src/components/scheduleGroups.ts) | Nhóm trình bày giải/ngày, không sửa dữ liệu hay thuật toán |
| [NotificationsPanel.tsx](../../apps/web-client/src/components/NotificationsPanel.tsx) | Icon SVG thay emoji trong dropdown |
| [Modal.tsx](../../apps/web-client/src/components/Modal.tsx) | Giữ focus trong các điều khiển đang hiển thị |
| [accountNavigation.test.cjs](../../apps/web-client/scripts/accountNavigation.test.cjs) | 7 kiểm tra phân quyền entry, đa vai trò và nhóm ngày theo múi giờ |

Các file của Prompt 1 vẫn giữ trong working tree; danh sách ở trên chỉ mô tả phần bổ sung của Prompt 2. Không sửa lại style/header/trang chủ khách đã hoàn thành.

## Kiểm tra và ảnh

- Frontend typecheck: qua.
- 46 tests: qua, gồm 7 kiểm tra mới và 39 kiểm tra portal/tác nghiệp trọng tài hiện có.
- Docker Compose config: qua. Docker build frontend: qua; Vite vẫn cảnh báo bundle lớn hơn 500kB. Không refactor bundle ngoài phạm vi.
- Chrome trên Docker: 32 nhóm kiểm tra vai trò/điều hướng/responsive/khách và 4 nhóm kiểm tra lỗi API/thử lại/knockout/mobile đã qua; không lỗi JavaScript, không phát sinh yêu cầu ghi nghiệp vụ trong các thao tác nghiệm thu. Đăng nhập dùng Auth thật; không giả session hoặc thay dữ liệu API bằng fixture.
- Kiểm tra toàn bộ 48 entry của BTC, Captain, Player, Referee và Viewer; reload giữ section, role switch chỉ dùng quyền đã có, thu gọn sidebar và drawer 390px không tràn ngang.
- Các tài khoản thực dùng cho kiểm tra là dataset.btc01, dataset.captain01, dataset.player0001 và dataset.captain02. Không ghi mật khẩu trong báo cáo. Hai tài khoản Captain có role Referee thực; Viewer được kiểm tra bằng role VIEWER thực trên tài khoản đa vai trò.
- Đã mở form tạo giải và workspace BTC hiện có; không gửi form/tạo giải/duyệt hồ sơ hoặc thay đổi trạng thái.
- Đã kiểm tra lại header/footer khách, trang chủ dữ liệu thật, điều hướng công khai, 6 tab giải và form xác thực trên desktop/mobile.

Ảnh trong [thư mục Prompt 2](../ui-ux/prompt-2):

| Đại diện | Desktop | Mobile |
| --- | --- | --- |
| BTC | [Tổng quan](../ui-ux/prompt-2/btc-desktop.png), [workspace cũ](../ui-ux/prompt-2/btc-existing-workspace.png) | Kiểm tra drawer và overflow bằng trình duyệt |
| Captain | [Tổng quan](../ui-ux/prompt-2/team_captain-desktop.png), [đội quản lý](../ui-ux/prompt-2/captain-my-teams.png) | [Sidebar](../ui-ux/prompt-2/team_captain-mobile-menu.png) |
| Player | [Tổng quan](../ui-ux/prompt-2/player-desktop.png), [lịch cá nhân](../ui-ux/prompt-2/player-schedule.png) | [Tổng quan](../ui-ux/prompt-2/player-mobile.png) |
| Referee | [Portal hiện hữu](../ui-ux/prompt-2/referee-desktop.png) | [Sidebar](../ui-ux/prompt-2/referee-mobile-menu.png) |
| Viewer | [Trang chủ thể thao](../ui-ux/prompt-2/viewer-desktop.png) | [Sidebar](../ui-ux/prompt-2/viewer-mobile-menu.png) |
| Khách / công khai | [Trang chủ](../ui-ux/prompt-2/guest-home-desktop.png), [Giải đấu](../ui-ux/prompt-2/public-tournaments-desktop.png), [tab chi tiết](../ui-ux/prompt-2/public-tournament-tabs.png) | [Trang chủ](../ui-ux/prompt-2/guest-home-mobile.png) |

Kết quả máy đọc được: [verification.json](../ui-ux/prompt-2/verification.json), [states-verification.json](../ui-ux/prompt-2/states-verification.json). Lượt kiểm tra lỗi chỉ ngắt request GET tạm thời trong trình duyệt rồi khôi phục API thật, không mock response hoặc tạo dữ liệu.

## Giới hạn cần ghi nhận

1. Admin đã có entry, dashboard bằng API và kiểm tra policy frontend, nhưng chưa nghiệm thu/chụp ảnh qua session Admin thật: các tài khoản admin.demo/admin.hcm.demo không tồn tại trong stack hiện tại; mật khẩu hiện tại của dataset.admin01 không khớp tài liệu/cấu hình demo. Không đặt lại mật khẩu, seed hoặc tạo tài khoản để vượt giới hạn này. Đã đề nghị người dùng cung cấp phiên/tài khoản kiểm thử hợp lệ.
2. Dữ liệu công khai hiện chưa có lịch/trận/kết quả được công bố cho các giải đang xem. Không tạo trận/kết quả giả để làm đầy giao diện. Nhóm lịch được kiểm tra bằng unit test; chưa thể nghiệm thu tỷ số live, BXH có kết quả và nhánh knockout hoàn chỉnh với dữ liệu thi đấu thật trên stack này.
3. Không chạy lại hành trình ghi nghiệp vụ: tạo giải, xét duyệt, roster, phân công, tác nghiệp, công nhận kết quả hoặc gửi email. Những luồng này giữ source/handler cũ; 39 tests trọng tài là kiểm tra hồi quy frontend, không phải tuyên bố đã kiểm thử mọi luồng backend.
4. Giao diện chi tiết nội bộ của các menu nghiệp vụ vẫn dùng component hiện có. Không thực hiện Prompt 3, không thay workspace 8 bước hoặc refactor kiến trúc.

Dừng ở Prompt 2 để người dùng xem xét giao diện.
