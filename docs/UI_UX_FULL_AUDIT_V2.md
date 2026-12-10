# Báo cáo rà soát toàn diện giao diện Sân Cỏ – Lần 2

Ưu tiên sửa sơ đồ tóm tắt ngay trên trang Bảng xếp hạng. Cây đấu nằm trong chi tiết giải đã có đường nối, tỷ số và làm nổi đội thắng. Modal danh sách dự giải đã có bảng; phần còn vướng là mật độ trên điện thoại và cách tách các tác vụ trong tab sâu.

## 1. Tổng hợp kết quả

| Actor | Đã kiểm | PASS | P0 | P1 | P2 | Chưa kiểm |
| --- | --- | --- | --- | --- | --- | --- |
| Khách chưa đăng nhập | 29 | 24 | 1 | 2 | 2 | 4 |
| Khán giả | 7 | 6 | 0 | 0 | 1 | 1 |
| Đội trưởng | 20 | 16 | 0 | 4 | 0 | 4 |
| Cầu thủ | 10 | 10 | 0 | 0 | 0 | 1 |
| Trọng tài | 9 | 8 | 0 | 1 | 0 | 4 |
| Ban tổ chức | 7 | 6 | 0 | 1 | 0 | 14 |
| Quản trị viên | 9 | 7 | 0 | 1 | 1 | 2 |
| Tổng | 91 | 77 | 1 | 9 | 4 | 30 |

- Kiểm tra bản chạy tại localhost:5173 ngày 09/12/2026 bằng Chrome với bảy vai trò, mỗi vai trò một phiên. Rà App.tsx, tuyến trọng tài, quy trình BTC và các component lồng ở màn danh sách, chi tiết và biểu mẫu. Đọc báo cáo Bản chính mục 1–18 và báo cáo Prompt 1–7 để so mốc; không dùng ảnh cũ làm bằng chứng. Hai trường hợp được kiểm tra theo mô tả người dùng trên phiên mới; không có hai tệp ảnh mới trong yêu cầu này để đối chiếu từng pixel.
- Chặn yêu cầu API ghi sau đăng nhập. Không gửi biểu mẫu hoặc xác nhận, không đổi bước bằng cách ghi trực tiếp, không đổi dữ liệu. PASS chỉ áp dụng cho trạng thái quan sát được, không bao gồm nghiệp vụ ghi, mọi nhánh điều kiện, kiểm thử WCAG hoặc Safari.
- Giới hạn quan trọng: chọn bước trong BtcTournamentWorkspace gọi updateTournamentWorkflowStep để lưu bước đang xem, trừ Bước 6. Các bước cần lệnh ghi không tính là đã kiểm tra; đây không phải kết luận rằng backend hỏng hoặc tài khoản không có quyền. TEST 04 hiển thị lý do Bước 8 đang khóa; phần bên trong tính riêng.
- P0: nghiêm trọng về khả năng đọc/thao tác hoặc cách trình bày dữ liệu bóng đá. P1: chưa trực quan hoặc thiếu đồng nhất. P2: tinh chỉnh cục bộ. PASS: phù hợp trong trạng thái đã mở. NOT VERIFIED: chưa có bằng chứng trực tiếp.
- Đo đủ 1440, 1280, 768, 390 và 360 px cho 80 mục. Không có mục nào tràn ngang cấp tài liệu quá 2 px trong mẫu đo đủ. Điều này không loại trừ cuộn cục bộ, tab khuất hoặc tác vụ bị đẩy xuống dưới. Các ảnh 390 px ở V2-03, V2-06, V2-07 và V2-09 minh họa rõ giới hạn này.

Nguồn mốc: [Bản chính](<../output/Báo cáo rà soát giao diện Sân Cỏ - Bản chính.docx>) và [Prompt 1–7](./UI_UX_FINAL_REVIEW.md). Nguồn điều hướng: [App.tsx](../apps/web-client/src/App.tsx) và [refereeRoutes.ts](../apps/web-client/src/components/referee/refereeRoutes.ts).

## 2. Danh mục giao diện đã rà soát

Mã ảnh dẫn tới ảnh chụp thực tế của lần này. Một số trường liên hệ và MSSV được che ở ảnh màn hình riêng tư. Mục có điều kiện chưa đủ được ghi rõ, không dùng ảnh khác thay thế.

### Khách chưa đăng nhập

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| G01 — Trang chủ và Trung tâm trận đấu | Trang chủ | PASS | [1440 px](./ui-ux/full-audit-v2/G01.png) · [390 px](./ui-ux/full-audit-v2/G01-390.png)  | [GuestHomePage.tsx](../apps/web-client/src/components/GuestHomePage.tsx) |
| G02 — Biểu mẫu đăng nhập | Trang chủ → Đăng nhập | PASS | [1440 px](./ui-ux/full-audit-v2/G02.png) · [390 px](./ui-ux/full-audit-v2/G02-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| G03 — Biểu mẫu đăng ký | Trang chủ → Đăng ký | PASS | [1440 px](./ui-ux/full-audit-v2/G03.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| G04 — Danh sách và lọc giải đấu | Giải đấu | PASS | [1440 px](./ui-ux/full-audit-v2/G04.png) · [390 px](./ui-ux/full-audit-v2/G04-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| G05 — Lịch công khai và bộ lọc | Lịch & kết quả | P2 / V2-12 | [1440 px](./ui-ux/full-audit-v2/G05.png) · [390 px](./ui-ux/full-audit-v2/G05-390.png)  | [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx) |
| G06 — Danh bạ đội bóng | Đội bóng | PASS | [1440 px](./ui-ux/full-audit-v2/G06.png) · [390 px](./ui-ux/full-audit-v2/G06-390.png)  | [TeamDirectory.tsx](../apps/web-client/src/components/TeamDirectory.tsx) |
| G08 — BXH vòng tròn: chưa công bố bảng | BXH → TEST 02 | PASS | [1440 px](./ui-ux/full-audit-v2/G08.png) Chỉ trạng thái chưa công bố. | [App.tsx](../apps/web-client/src/App.tsx) |
| G09 — BXH kết hợp: chưa công bố bảng | BXH → TEST 03 | PASS | [1440 px](./ui-ux/full-audit-v2/G09.png) · [390 px](./ui-ux/full-audit-v2/G09-390.png) Chỉ trạng thái chưa công bố. | [App.tsx](../apps/web-client/src/App.tsx) |
| G10 — Sơ đồ tóm tắt ngay trong BXH | BXH → TEST 04 | P0 / V2-01 | [1440 px](./ui-ux/full-audit-v2/G10.png) · [390 px](./ui-ux/full-audit-v2/G10-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| G11 — Cây đấu trong chi tiết giải | BXH → TEST 04 → Xem sơ đồ | P1 / V2-02 | [1440 px](./ui-ux/full-audit-v2/G11.png) · [390 px](./ui-ux/full-audit-v2/G11-390.png)  | [DrawWorkflowPanel.tsx](../apps/web-client/src/components/DrawWorkflowPanel.tsx) |
| G12 — Hồ sơ đội – Tổng quan | Danh bạ → IUH Cơ khí | PASS | [1440 px](./ui-ux/full-audit-v2/G12.png) · [390 px](./ui-ux/full-audit-v2/G12-390.png)  | [TeamPublicProfile.tsx](../apps/web-client/src/components/TeamPublicProfile.tsx) |
| G13 — Hồ sơ đội – Thành viên | Hồ sơ đội → Thành viên | PASS | [1440 px](./ui-ux/full-audit-v2/G13.png) · [390 px](./ui-ux/full-audit-v2/G13-390.png)  | [TeamPublicProfile.tsx](../apps/web-client/src/components/TeamPublicProfile.tsx) |
| G14 — Hồ sơ đội – Lịch thi đấu & kết quả | Hồ sơ đội → Lịch thi đấu & kết quả | PASS | [1440 px](./ui-ux/full-audit-v2/G14.png)  | [TeamPublicProfile.tsx](../apps/web-client/src/components/TeamPublicProfile.tsx) |
| G15 — Hồ sơ đội – Thành tích | Hồ sơ đội → Thành tích | PASS | [1440 px](./ui-ux/full-audit-v2/G15.png)  | [TeamPublicProfile.tsx](../apps/web-client/src/components/TeamPublicProfile.tsx) |
| G16 — Hồ sơ cầu thủ – Tổng quan | Hồ sơ Vũ Minh An | PASS | [1440 px](./ui-ux/full-audit-v2/G16.png) · [390 px](./ui-ux/full-audit-v2/G16-390.png)  | [PlayerPublicProfile.tsx](../apps/web-client/src/components/PlayerPublicProfile.tsx) |
| G17 — Hồ sơ cầu thủ – Thành tích | Hồ sơ cầu thủ → Thành tích | PASS | [1440 px](./ui-ux/full-audit-v2/G17.png)  | [PlayerPublicProfile.tsx](../apps/web-client/src/components/PlayerPublicProfile.tsx) |
| G18 — Hồ sơ cầu thủ – Lịch sử thi đấu | Hồ sơ cầu thủ → Lịch sử thi đấu | PASS | [1440 px](./ui-ux/full-audit-v2/G18.png) · [390 px](./ui-ux/full-audit-v2/G18-390.png)  | [PlayerPublicProfile.tsx](../apps/web-client/src/components/PlayerPublicProfile.tsx) |
| G19 — Chi tiết trận chính thức – Tổng quan | Trận IUH Cơ khí–IUH CNTT | PASS | [1440 px](./ui-ux/full-audit-v2/G19.png) · [390 px](./ui-ux/full-audit-v2/G19-390.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| G20 — Chi tiết trận – Diễn biến | Chi tiết trận → Diễn biến | P2 / V2-10 | [1440 px](./ui-ux/full-audit-v2/G20.png) · [390 px](./ui-ux/full-audit-v2/G20-390.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| G21 — Chi tiết trận – Đội hình | Chi tiết trận → Đội hình | PASS | [1440 px](./ui-ux/full-audit-v2/G21.png) · [390 px](./ui-ux/full-audit-v2/G21-390.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| G22 — Chi tiết trận – Thống kê | Chi tiết trận → Thống kê | PASS | [1440 px](./ui-ux/full-audit-v2/G22.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| G23 — Biểu mẫu quên mật khẩu | Đăng nhập → Quên mật khẩu | PASS | [1440 px](./ui-ux/full-audit-v2/G23.png) · [390 px](./ui-ux/full-audit-v2/G23-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| G24 — Sơ đồ & Lịch thi đấu – Danh sách | Chi tiết giải → Sơ đồ & Lịch thi đấu → Danh sách | NOT VERIFIED | Đã mở cây đấu, chưa chuyển được chế độ Danh sách. | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G25 — Chi tiết giải – Tổng quan | Chi tiết giải → Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/G25.png) · [390 px](./ui-ux/full-audit-v2/G25-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G26 — Chi tiết giải – Điều lệ | Chi tiết giải → Điều lệ | PASS | [1440 px](./ui-ux/full-audit-v2/G26.png) · [390 px](./ui-ux/full-audit-v2/G26-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G27 — Chi tiết giải – Bốc thăm | Chi tiết giải → Bốc thăm | PASS | [1440 px](./ui-ux/full-audit-v2/G27.png) · [390 px](./ui-ux/full-audit-v2/G27-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G28 — Chi tiết giải – Bảng đấu | Chi tiết giải → Bảng đấu | PASS | [1440 px](./ui-ux/full-audit-v2/G28.png) · [390 px](./ui-ux/full-audit-v2/G28-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G29 — Chi tiết giải – BXH & Tổng kết | Chi tiết giải → BXH & Tổng kết | P1 / V2-13 | [1440 px](./ui-ux/full-audit-v2/G29.png) · [390 px](./ui-ux/full-audit-v2/G29-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G30 — Chi tiết giải – Thống kê | Chi tiết giải → Thống kê | PASS | [1440 px](./ui-ux/full-audit-v2/G30.png) · [390 px](./ui-ux/full-audit-v2/G30-390.png)  | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G31 — Chi tiết trận – BXH / Sơ đồ | Chi tiết trận → BXH / Sơ đồ | PASS | [1440 px](./ui-ux/full-audit-v2/G31.png) · [390 px](./ui-ux/full-audit-v2/G31-390.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| G32 — Vòng bảng đã có bảng điểm và dữ liệu nhiều bảng | BXH → giải công bố bảng | NOT VERIFIED | TEST 02 và 03 chưa công bố bảng đấu tại thời điểm rà. | [App.tsx](../apps/web-client/src/App.tsx) |
| G33 — Nhánh có BYE hoặc đội chưa xác định thực tế | Chi tiết giải có BYE / slot chờ nguồn | NOT VERIFIED | Có trận tranh hạng ba và luân lưu trong TEST 04, chưa thấy BYE và ô chờ nguồn đã công bố. | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| G34 — Trận công khai đang diễn ra và đang chờ xác minh | Lịch → trận có trạng thái tương ứng | NOT VERIFIED | Cần trận đang diễn ra hoặc chờ công nhận. Mẫu đã chính thức. | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |

### Khán giả

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| V01 — Trang chủ khi đăng nhập Khán giả | Khán giả → Trang chủ | PASS | [1440 px](./ui-ux/full-audit-v2/V01.png) · [390 px](./ui-ux/full-audit-v2/V01-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| V02 — Tài khoản và bảo mật | Tài khoản của tôi | P2 / V2-14 | [1440 px](./ui-ux/full-audit-v2/V02.png) · [390 px](./ui-ux/full-audit-v2/V02-390.png)  | [AccountSettingsPanel.tsx](../apps/web-client/src/components/AccountSettingsPanel.tsx) |
| V03 — Yêu cầu vai trò – danh sách | Yêu cầu vai trò | PASS | [1440 px](./ui-ux/full-audit-v2/V03.png) · [390 px](./ui-ux/full-audit-v2/V03-390.png)  | [RoleApplicationsPanel.tsx](../apps/web-client/src/components/RoleApplicationsPanel.tsx) |
| V04 — Thông báo trống | Thông báo | PASS | [1440 px](./ui-ux/full-audit-v2/V04.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |
| V05 — Lịch & kết quả trong workspace | Lịch & kết quả | PASS | [1440 px](./ui-ux/full-audit-v2/V05.png)  | [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx) |
| V06 — Chi tiết trận trong workspace | Lịch → Chi tiết trận | PASS | [1440 px](./ui-ux/full-audit-v2/V06.png)  | [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx) |
| V07 — Form yêu cầu vai trò | Yêu cầu vai trò → Tạo yêu cầu | PASS | [1440 px](./ui-ux/full-audit-v2/V07.png) · [390 px](./ui-ux/full-audit-v2/V07-390.png)  | [RoleApplicationsPanel.tsx](../apps/web-client/src/components/RoleApplicationsPanel.tsx) |
| V08 — Đổi email/mật khẩu và xác minh email | Tài khoản → Bảo mật | NOT VERIFIED | Đã mở vùng Bảo mật; chưa kiểm riêng từng biểu mẫu và không gửi yêu cầu đổi. | [App.tsx](../apps/web-client/src/App.tsx) |

### Đội trưởng

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| C01 — Tổng quan đội trưởng | Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/C01.png) · [390 px](./ui-ux/full-audit-v2/C01-390.png)  | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx) |
| C02 — Đội bóng của tôi – Tổng quan CLB | Đội bóng của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/C02.png) · [390 px](./ui-ux/full-audit-v2/C02-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C03 — Giải đấu của đội – danh sách | Giải đấu của đội | PASS | [1440 px](./ui-ux/full-audit-v2/C03.png) · [390 px](./ui-ux/full-audit-v2/C03-390.png)  | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C04 — Lịch của đội và việc chuẩn bị | Lịch của đội | PASS | [1440 px](./ui-ux/full-audit-v2/C04.png) · [390 px](./ui-ux/full-audit-v2/C04-390.png)  | [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx) |
| C05 — Yêu cầu & hồ sơ – Thành lập CLB | Yêu cầu & hồ sơ → Thành lập CLB | PASS | [1440 px](./ui-ux/full-audit-v2/C05.png) · [390 px](./ui-ux/full-audit-v2/C05-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C06 — Yêu cầu & hồ sơ – Gia nhập/rời đội | Yêu cầu & hồ sơ → Gia nhập/rời đội | PASS | [1440 px](./ui-ux/full-audit-v2/C06.png) · [390 px](./ui-ux/full-audit-v2/C06-390.png) Hàng chờ trống; chưa kiểm modal có hồ sơ. | [App.tsx](../apps/web-client/src/App.tsx) |
| C07 — Thông báo đội trưởng | Thông báo | P1 / V2-08 | [1440 px](./ui-ux/full-audit-v2/C07.png) · [390 px](./ui-ux/full-audit-v2/C07-390.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |
| C08 — Modal hoặc form đề nghị thành lập CLB | Thành lập CLB → Đề nghị thành lập CLB | PASS | [1440 px](./ui-ux/full-audit-v2/C08.png) · [390 px](./ui-ux/full-audit-v2/C08-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C09 — Modal tham gia giải – Tổng quan | Giải đấu của đội → TEST 04 → Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/C09.png) · [390 px](./ui-ux/full-audit-v2/C09-390.png)  | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C10 — Modal tham gia giải – roster đã duyệt | Modal TEST 04 → Hồ sơ & danh sách cầu thủ | P1 / V2-03 | [1440 px](./ui-ux/full-audit-v2/C10.png) · [390 px](./ui-ux/full-audit-v2/C10-390.png)  | [ParticipationRoster.tsx](../apps/web-client/src/components/ParticipationRoster.tsx) |
| C11 — Modal tham gia giải – Lịch & kết quả | Modal TEST 04 → Lịch & kết quả | PASS | [1440 px](./ui-ux/full-audit-v2/C11.png) · [390 px](./ui-ux/full-audit-v2/C11-390.png)  | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C12 — Modal tham gia giải – Sơ đồ thi đấu | Modal TEST 04 → Sơ đồ thi đấu | PASS | [1440 px](./ui-ux/full-audit-v2/C12.png) · [390 px](./ui-ux/full-audit-v2/C12-390.png)  | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C13 — Modal tham gia giải – Yêu cầu & lịch sử | Modal TEST 04 → Yêu cầu & lịch sử | P1 / V2-04 | [1440 px](./ui-ux/full-audit-v2/C13.png)  | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C14 — Modal tham gia giải – Khiếu nại/Kháng nghị | Modal TEST 04 → Khiếu nại / Kháng nghị | P1 / V2-05 | [1440 px](./ui-ux/full-audit-v2/C14.png) · [390 px](./ui-ux/full-audit-v2/C14-390.png)  | [TeamComplaintPanel.tsx](../apps/web-client/src/components/TeamComplaintPanel.tsx) |
| C15 — Modal tham gia giải – roster chờ duyệt | Modal TEST 02 → Hồ sơ & danh sách cầu thủ | PASS | [1440 px](./ui-ux/full-audit-v2/C15.png) · [390 px](./ui-ux/full-audit-v2/C15-390.png)  | [ParticipationRoster.tsx](../apps/web-client/src/components/ParticipationRoster.tsx) |
| C16 — Editor đội hình trận / gửi lại sau yêu cầu | Lịch của đội → chuẩn bị đội hình | NOT VERIFIED | Lịch hiển thị «Chưa thể chuẩn bị»; cần trận trong cửa sổ gửi hoặc bị trả đội hình. | [MatchSquadEditor.tsx](../apps/web-client/src/components/MatchSquadEditor.tsx) |
| C17 — Chỉnh sửa CLB | Đội bóng của tôi → sửa thông tin | NOT VERIFIED | Đã mở thông tin CLB; chưa mở được nhánh sửa có quyền tương ứng. | [App.tsx](../apps/web-client/src/App.tsx) |
| C18 — Đội bóng của tôi – Thành viên | Đội bóng của tôi → Thành viên | PASS | [1440 px](./ui-ux/full-audit-v2/C18.png) · [390 px](./ui-ux/full-audit-v2/C18-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C19 — Đội bóng của tôi – Gia nhập/rời đội | Đội bóng của tôi → Yêu cầu gia nhập/rời đội | PASS | [1440 px](./ui-ux/full-audit-v2/C19.png) · [390 px](./ui-ux/full-audit-v2/C19-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C20 — Đội bóng của tôi – Giải đấu | Đội bóng của tôi → Giải đấu của đội | PASS | [1440 px](./ui-ux/full-audit-v2/C20.png) · [390 px](./ui-ux/full-audit-v2/C20-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C21 — Đội bóng của tôi – Lịch thi đấu | Đội bóng của tôi → Lịch thi đấu | PASS | [1440 px](./ui-ux/full-audit-v2/C21.png) · [390 px](./ui-ux/full-audit-v2/C21-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C22 — Đội bóng của tôi – Thông tin đội | Đội bóng của tôi → Thông tin đội | PASS | [1440 px](./ui-ux/full-audit-v2/C22.png) · [390 px](./ui-ux/full-audit-v2/C22-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| C23 — Hồ sơ cần bổ sung và form gửi lại | Giải đấu của đội → hồ sơ được BTC trả | NOT VERIFIED | Cần hồ sơ BTC yêu cầu bổ sung; chỉ thấy chờ duyệt và đã duyệt. | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |
| C24 — Mời hàng loạt và thay đổi roster đã chốt | Đội đủ quyền và giải còn mốc bổ sung | NOT VERIFIED | Cần đội/giải còn được mời và còn mốc bổ sung. | [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx) |

### Cầu thủ

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| P01 — Tổng quan cầu thủ | Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/P01.png) · [390 px](./ui-ux/full-audit-v2/P01-390.png)  | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx) |
| P02 — Lời mời dự giải – danh sách | Lời mời & yêu cầu → Lời mời dự giải | PASS | [1440 px](./ui-ux/full-audit-v2/P02.png) · [390 px](./ui-ux/full-audit-v2/P02-390.png)  | [PlayerTournamentInvitationsPanel.tsx](../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx) |
| P03 — Giải đấu của tôi | Giải đấu của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/P03.png) · [390 px](./ui-ux/full-audit-v2/P03-390.png)  | [PlayerParticipationWorkspace.tsx](../apps/web-client/src/components/PlayerParticipationWorkspace.tsx) |
| P04 — Lịch thi đấu của tôi | Lịch thi đấu của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/P04.png) · [390 px](./ui-ux/full-audit-v2/P04-390.png)  | [PlayerParticipationWorkspace.tsx](../apps/web-client/src/components/PlayerParticipationWorkspace.tsx) |
| P05 — Thông báo cầu thủ | Thông báo | PASS | [1440 px](./ui-ux/full-audit-v2/P05.png) · [390 px](./ui-ux/full-audit-v2/P05-390.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |
| P06 — Hồ sơ tài khoản cầu thủ | Tài khoản của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/P06.png) · [390 px](./ui-ux/full-audit-v2/P06-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| P07 — Đội bóng của tôi | Đội bóng của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/P07.png) · [390 px](./ui-ux/full-audit-v2/P07-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| P08 — Gia nhập/rời đội | Lời mời & yêu cầu → Gia nhập/rời đội | PASS | [1440 px](./ui-ux/full-audit-v2/P08.png) · [390 px](./ui-ux/full-audit-v2/P08-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| P09 — Chi tiết lời mời | Lời mời dự giải → Xem chi tiết | PASS | [1440 px](./ui-ux/full-audit-v2/P09.png) · [390 px](./ui-ux/full-audit-v2/P09-390.png) Chi tiết lời mời đã xử lý; không gửi phản hồi. | [PlayerTournamentInvitationsPanel.tsx](../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx) |
| P10 — Rút khỏi giải và lịch sử | Lời mời & yêu cầu → Rút khỏi giải và lịch sử | PASS | [1440 px](./ui-ux/full-audit-v2/P10.png) · [390 px](./ui-ux/full-audit-v2/P10-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| P11 — Phản hồi lời mời còn hạn | Cầu thủ có lời mời đang chờ | NOT VERIFIED | Mẫu lời mời đã xử lý; cần lời mời đang chờ và còn hạn. | [PlayerTournamentInvitationsPanel.tsx](../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx) |

### Trọng tài

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| R01 — Tổng quan trọng tài | /referee | PASS | [1440 px](./ui-ux/full-audit-v2/R01.png) · [390 px](./ui-ux/full-audit-v2/R01-390.png)  | [RefereeOverviewPage.tsx](../apps/web-client/src/components/referee/RefereeOverviewPage.tsx) |
| R02 — Lịch phân công | /referee/assignments | PASS | [1440 px](./ui-ux/full-audit-v2/R02.png) · [390 px](./ui-ux/full-audit-v2/R02-390.png)  | [RefereeAssignmentsPage.tsx](../apps/web-client/src/components/referee/RefereeAssignmentsPage.tsx) |
| R03 — Chi tiết phân công | Lịch phân công → mở phân công | NOT VERIFIED | Lịch tài khoản mẫu dẫn tới biên bản đã hoàn tất; chưa mở chi tiết phân công riêng. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R04 — Danh sách biên bản | /referee/reports | P1 / V2-06 | [1440 px](./ui-ux/full-audit-v2/R04.png) · [390 px](./ui-ux/full-audit-v2/R04-390.png)  | [RefereeReportsPage.tsx](../apps/web-client/src/components/referee/RefereeReportsPage.tsx) |
| R05 — Chi tiết biên bản đã xác nhận | Biên bản trận đấu → Xem biên bản | PASS | [1440 px](./ui-ux/full-audit-v2/R05.png) · [390 px](./ui-ux/full-audit-v2/R05-390.png)  | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R06 — Màn tác nghiệp của trận đã hoàn tất | Mở trận TEST 04 được phân công | PASS | [1440 px](./ui-ux/full-audit-v2/R06.png) · [390 px](./ui-ux/full-audit-v2/R06-390.png)  | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R07 — Tác nghiệp – Trước trận (bản đọc) | Mở trận → Trước trận | PASS | [1440 px](./ui-ux/full-audit-v2/R07.png) · [390 px](./ui-ux/full-audit-v2/R07-390.png) Trạng thái đã xác nhận, chỉ xem. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R08 — Tác nghiệp – Điều hành (trận đã hoàn tất) | Mở trận → Điều hành trận đấu | PASS | [1440 px](./ui-ux/full-audit-v2/R08.png) · [390 px](./ui-ux/full-audit-v2/R08-390.png) Trận đã hoàn tất; không phải LIVE. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R09 — Tác nghiệp – Sau trận | Mở trận → Sau trận | PASS | [1440 px](./ui-ux/full-audit-v2/R09.png) · [390 px](./ui-ux/full-audit-v2/R09-390.png)  | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R10 — Thông báo trọng tài | Thông báo | PASS | [1440 px](./ui-ux/full-audit-v2/R10.png) · [390 px](./ui-ux/full-audit-v2/R10-390.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |
| R11 — Xác minh tại sân, yêu cầu chỉnh sửa và xác nhận sẵn sàng | Trận được phân chính, trong cửa sổ trước trận | NOT VERIFIED | Chỉ xem bản đọc sau khi đã xác nhận; cần cửa sổ tác nghiệp tại sân. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R12 — Trận đang diễn ra; form ghi sự kiện, thay người, bù giờ/luân lưu | Trận đang LIVE, đúng vai trò và hiệp | NOT VERIFIED | Đã xem tab điều hành ở trận hoàn tất; cần trận thực đang LIVE hoặc đang luân lưu. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |
| R13 — Biên bản nháp, gửi duyệt, sửa và yêu cầu đính chính | Trận đã kết thúc nhưng biên bản chưa chốt | NOT VERIFIED | Đã mở bản chính thức; cần biên bản đang soạn, chưa chốt. | [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx) |

### Ban tổ chức

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| B00 — Khung quy trình tổ chức và trạng thái tải | Giải đấu của tôi → TEST 04 | PASS | [1440 px](./ui-ux/full-audit-v2/B00.png) · [390 px](./ui-ux/full-audit-v2/B00-390.png) Chỉ xác nhận khung lúc đang tải. | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B01 — Tổng quan BTC | Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/B01.png) · [390 px](./ui-ux/full-audit-v2/B01-390.png)  | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx) |
| B02 — Danh sách giải BTC | Giải đấu của tôi | PASS | [1440 px](./ui-ux/full-audit-v2/B02.png) · [390 px](./ui-ux/full-audit-v2/B02-390.png)  | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B03 — Form tạo giải mới | Giải đấu của tôi → Tạo giải | PASS | [1440 px](./ui-ux/full-audit-v2/B03.png) · [390 px](./ui-ux/full-audit-v2/B03-390.png)  | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B11 — Bước 1: thông tin & điều lệ | Quy trình → Bước 1 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx) |
| B12 — Bước 2: xét duyệt & chốt danh sách | Quy trình → Bước 2 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B13 — Bước 3: bốc thăm & chia bảng | Quy trình → Bước 3 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [DrawWorkflowPanel.tsx](../apps/web-client/src/components/DrawWorkflowPanel.tsx) |
| B14 — Bước 4: sơ đồ thi đấu BTC | Quy trình → Bước 4 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [DrawWorkflowPanel.tsx](../apps/web-client/src/components/DrawWorkflowPanel.tsx) |
| B15 — Bước 5: lập lịch và công bố | Quy trình → Bước 5 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B16 — Bước 6: phân công trọng tài | Quy trình → Bước 6 | P1 / V2-09 | [1440 px](./ui-ux/full-audit-v2/B16.png) · [390 px](./ui-ux/full-audit-v2/B16-390.png)  | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B17 — Bước 7: tổng quan điều hành | Quy trình → Bước 7 | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx) |
| B18 — Bước 8 – lý do đang khóa | Quy trình TEST 04 → lý do chưa mở | PASS | [1440 px](./ui-ux/full-audit-v2/B18.png) · [390 px](./ui-ux/full-audit-v2/B18-390.png) Chỉ kiểm trạng thái khóa và lý do; nội dung Bước 8 tính riêng. | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B19 — Bước 8 mở và form kết thúc | Giải đủ điều kiện tổng kết, không bấm xác nhận | NOT VERIFIED | TEST 04 còn 1/8 trận chưa có kết quả chính thức hoặc quyết định hợp lệ; cần giải đủ điều kiện. | [TournamentWrapUpStep.tsx](../apps/web-client/src/components/TournamentWrapUpStep.tsx) |
| B21 — Chi tiết hồ sơ đội và form xét duyệt | Bước 2 → Hồ sơ → Xem chi tiết | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx) |
| B22 — Bước 7 – Hồ sơ cần xử lý | Bước 7 → Hồ sơ cần xử lý | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx) |
| B23 — Bước 7 – Biên bản & kết quả | Bước 7 → Biên bản & kết quả | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx) |
| B24 — Bước 7 – Kỷ luật và quyết định | Bước 7 → Kỷ luật | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [TournamentDisciplineSection.tsx](../apps/web-client/src/components/TournamentDisciplineSection.tsx) |
| B25 — Bước 7 – Lịch sử xử lý | Bước 7 → Lịch sử xử lý | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx) |
| B26 — Bước 7 – Trận đấu | Bước 7 → Trận đấu | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx) |
| B27 — Bước 7 – chi tiết trận, duyệt/đính chính/kháng nghị | Bước 7 → mở đúng trận hoặc hồ sơ | NOT VERIFIED | Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. | [MatchOperationsPanel.tsx](../apps/web-client/src/components/MatchOperationsPanel.tsx) |
| B28 — Thông báo BTC | Thông báo | PASS | [1440 px](./ui-ux/full-audit-v2/B28.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |

### Quản trị viên

| Mã — Giao diện | Cách truy cập | Kết luận | Ảnh và ghi chú | Source |
| --- | --- | --- | --- | --- |
| A01 — Tổng quan Admin và hàng chờ = 0 | Tổng quan | PASS | [1440 px](./ui-ux/full-audit-v2/A01.png) · [390 px](./ui-ux/full-audit-v2/A01-390.png)  | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx) |
| A02 — Danh sách tài khoản và bộ lọc | Quản lý tài khoản | P1 / V2-07 | [1440 px](./ui-ux/full-audit-v2/A02.png) · [390 px](./ui-ux/full-audit-v2/A02-390.png)  | [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx) |
| A03 — Danh sách trường | Quản lý trường học | PASS | [1440 px](./ui-ux/full-audit-v2/A03.png) · [390 px](./ui-ux/full-audit-v2/A03-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| A04 — Hàng chờ xét duyệt vai trò trống | Duyệt yêu cầu | PASS | [1440 px](./ui-ux/full-audit-v2/A04.png) · [390 px](./ui-ux/full-audit-v2/A04-390.png) Hàng chờ trống; chưa kiểm form có hồ sơ. | [ApprovalCenterPanel.tsx](../apps/web-client/src/components/ApprovalCenterPanel.tsx) |
| A05 — Thông báo Admin | Thông báo | PASS | [1440 px](./ui-ux/full-audit-v2/A05.png) · [390 px](./ui-ux/full-audit-v2/A05-390.png)  | [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx) |
| A06 — Form tạo tài khoản | Tài khoản → Tạo tài khoản | PASS | [1440 px](./ui-ux/full-audit-v2/A06.png) · [390 px](./ui-ux/full-audit-v2/A06-390.png)  | [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx) |
| A07 — Form sửa tài khoản và quyền | Tài khoản → Sửa | P2 / V2-11 | [1440 px](./ui-ux/full-audit-v2/A07.png) · [390 px](./ui-ux/full-audit-v2/A07-390.png)  | [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx) |
| A08 — Hộp xác nhận khóa tài khoản | Tài khoản → Khóa, không xác nhận | PASS | [1440 px](./ui-ux/full-audit-v2/A08.png) · [390 px](./ui-ux/full-audit-v2/A08-390.png)  | [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx) |
| A09 — Modal thêm trường | Trường học → Thêm trường | PASS | [1440 px](./ui-ux/full-audit-v2/A09.png) · [390 px](./ui-ux/full-audit-v2/A09-390.png)  | [App.tsx](../apps/web-client/src/App.tsx) |
| A10 — Chi tiết hồ sơ vai trò và xác nhận xử lý | Duyệt yêu cầu → hồ sơ đang chờ | NOT VERIFIED | Hàng chờ xét duyệt trống; cần hồ sơ chờ thực. | [ApprovalCenterPanel.tsx](../apps/web-client/src/components/ApprovalCenterPanel.tsx) |
| A11 — Xác nhận đổi vai trò sau khi lưu chỉnh sửa | Tài khoản → sửa quyền → xem hộp xác nhận | NOT VERIFIED | Không thử lưu đổi quyền trong đợt chỉ đọc. | [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx) |

## 3. Các vấn đề và hướng cải thiện

### V2-01 — Sơ đồ tóm tắt ngay trong BXH (P0)

**Actor:** Khách chưa đăng nhập; **cách mở:** BXH → TEST 04.

**Hiện trạng:** Sơ đồ tóm tắt không thể hiện đường đi và kết quả

**Nguyên nhân:** Trang BXH đang ghi «Sơ đồ loại trực tiếp» nhưng TEST 04 chỉ hiện ba cột Vòng 1/2/3, không có đường nối hay tỷ số. IUH Cơ khí–IUH CNTT đã có kết quả 3–1 trong chi tiết trận và cây đấu; tại BXH chỉ có tên hai đội và dòng Đội thắng. Chung kết và tranh hạng ba nằm cùng cột Vòng 3.

**Bố cục đề xuất:** StandingsView tạo các cột trực tiếp từ bracket theo roundNumber; cây đấu trong chi tiết giải là một cách dựng riêng đã có nguồn nối và tỷ số.

**Giữ nguyên:** Dùng lại cây đấu chính hoặc đặt liên kết mở cây ngay dưới một phần tóm tắt có kết quả. Tách Tứ kết, Bán kết, Chung kết và ô Tranh hạng ba. Hai hàng đội có logo, tỷ số và nhãn thắng bằng chữ hoặc ký hiệu kèm màu. Trên điện thoại ưu tiên xem từng vòng, có chỉ dẫn chuyển vòng; BYE, đội chờ xác định, chưa xếp lịch và chưa bắt đầu dùng nhãn khác nhau.

**Source:** [App.tsx](../apps/web-client/src/App.tsx).

**Nghiệm thu:** Không đổi nhánh đã công bố, kết quả, link đội hoặc nguồn xác định đội thắng.

![Hình V2-01](./ui-ux/full-audit-v2/G10.png)


### V2-02 — Cây đấu trong chi tiết giải (P1)

**Actor:** Khách chưa đăng nhập; **cách mở:** BXH → TEST 04 → Xem sơ đồ.

**Hiện trạng:** Cây đấu đầy đủ nhưng mã trận nổi hơn thông tin thi đấu

**Nguyên nhân:** Cây đã có đường nối, tên Tứ kết/Bán kết/Chung kết, tỷ số, đội thắng tô cam và tỷ số luân lưu 4–3 riêng. Dòng đầu hiện mã như 1DFC2348, cạnh phải ở vị trí xem đã chụp chỉ thấy một phần ô cuối. Không được quy lỗi này thành thiếu toàn bộ cây đấu.

**Bố cục đề xuất:** Component cây có khung cuộn và điều khiển thu phóng; đồ họa vận hành giữ mã tham chiếu trên từng thẻ.

**Giữ nguyên:** Đưa tên vòng và hai đội lên trước; đưa mã xuống phần chi tiết dành cho đối tượng cần tra cứu. Cố định điều khiển thu phóng, bổ sung chỉ dấu còn nội dung ở mép; bố trí tranh hạng ba thành khu trực quan riêng, không nhập với chung kết.

**Source:** [DrawWorkflowPanel.tsx](../apps/web-client/src/components/DrawWorkflowPanel.tsx).

**Nghiệm thu:** Giữ đường nối, liên kết trận, phóng to và tỷ số luân lưu.

![Hình V2-02](./ui-ux/full-audit-v2/G11.png)


### V2-03 — Modal tham gia giải – roster đã duyệt (P1)

**Actor:** Đội trưởng; **cách mở:** Modal TEST 04 → Hồ sơ & danh sách cầu thủ.

**Hiện trạng:** Roster đã có bảng, nhưng cầu thủ đầu tiên xuất hiện quá thấp trên mobile

**Nguyên nhân:** Bản hiện tại đã tách cột, phản hồi BTC và bộ lọc; TEST 04 có 18 cầu thủ, 7 đá chính, 11 dự bị, 2 thủ môn. Ở 390 px tên giải dài, hai trạng thái, phản hồi, bốn chỉ số và bốn ô lọc chiếm gần cả khung; hàng đầu chỉ vừa xuất hiện ở cuối ảnh. Tab kế bên chỉ hiện một phần.

**Bố cục đề xuất:** Header/tab cố định và toàn bộ điều khiển lọc luôn mở; không phải lỗi thiếu cấu trúc bảng như ảnh mô tả ban đầu.

**Giữ nguyên:** Giữ header rút gọn ở màn nhỏ (hai dòng tên giải, tên đầy đủ ở phần chi tiết). Để tìm kiếm luôn hiện; gộp vị trí/vai trò/sắp xếp vào nút Bộ lọc có số điều kiện. Thu gọn phản hồi dài theo mặc định và làm rõ có thể vuốt thanh tab.

**Source:** [ParticipationRoster.tsx](../apps/web-client/src/components/ParticipationRoster.tsx).

**Nghiệm thu:** Giữ đủ sáu tab, phân biệt hồ sơ với giải và roster với đội hình trận; giữ chức danh, xác nhận lời mời và phân quyền MSSV.

![Hình V2-03](./ui-ux/full-audit-v2/C10.png)


### V2-04 — Modal tham gia giải – Yêu cầu & lịch sử (P1)

**Actor:** Đội trưởng; **cách mở:** Modal TEST 04 → Yêu cầu & lịch sử.

**Hiện trạng:** Lịch sử và form xin rút đặt liền nhau trong cùng luồng cuộn

**Nguyên nhân:** Tab hiển thị yêu cầu thay đổi, lịch sử xét duyệt theo phiên bản rồi tới form xin rút đội. Cảnh báo/hành động rút dễ lẫn với phần xem lại; hai bản ghi cùng «Phiên bản 1» chưa giúp đọc nhanh ai làm gì nếu chỉ lướt tiêu đề.

**Bố cục đề xuất:** Lịch sử và các hành động có điều kiện cùng nằm trong nội dung một tab.

**Giữ nguyên:** Đặt trạng thái mới nhất lên đầu; dùng dòng thời gian với hành động, vai trò, thời điểm và phiên bản. Tách rõ khu Xem lịch sử khỏi nút Xin rút đội; chỉ mở form lý do khi người dùng chọn, vẫn giữ xác nhận hiện hành.

**Source:** [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx).

**Nghiệm thu:** Giữ lý do, phiên bản, thẩm quyền và điều kiện rút.

![Hình V2-04](./ui-ux/full-audit-v2/C13.png)


### V2-05 — Modal tham gia giải – Khiếu nại/Kháng nghị (P1)

**Actor:** Đội trưởng; **cách mở:** Modal TEST 04 → Khiếu nại / Kháng nghị.

**Hiện trạng:** Form khiếu nại lấn phần theo dõi hồ sơ

**Nguyên nhân:** Sau bộ chọn đội/giải và mục kỷ luật, form nhập mới xuất hiện trước danh sách đã gửi. Lối tra cứu phản hồi hoặc kháng nghị dễ nằm dưới màn đầu, nhất là khi quay lại để đọc quyết định. Trong modal tham gia một giải vẫn lặp bộ chọn đội và giải.

**Bố cục đề xuất:** TeamComplaintPanel được dùng như một màn nghiệp vụ đầy đủ bên trong modal tham gia giải.

**Giữ nguyên:** Trong ngữ cảnh modal, mặc định khóa hoặc thu gọn ngữ cảnh đội/giải nếu không cần đổi. Cho «Hồ sơ đã gửi» và «Gửi khiếu nại» thành hai chế độ rõ, ưu tiên hồ sơ đến hạn; giữ loại khiếu nại, minh chứng và trạng thái riêng.

**Source:** [TeamComplaintPanel.tsx](../apps/web-client/src/components/TeamComplaintPanel.tsx).

**Nghiệm thu:** Giữ điều lệ, mốc và quyền kháng nghị; không nhập chung hồ sơ với kỷ luật.

![Hình V2-05](./ui-ux/full-audit-v2/C14.png)


### V2-06 — Danh sách biên bản (P1)

**Actor:** Trọng tài; **cách mở:** /referee/reports.

**Hiện trạng:** Danh sách biên bản bị đẩy xuống dưới số liệu và bộ lọc

**Nguyên nhân:** Tại 390 px, 4 ô thống kê và nhóm trường lọc chiếm cả khung đầu; biên bản và CTA không xuất hiện trong viewport 390×850 dù tài khoản có một biên bản đã xác nhận.

**Bố cục đề xuất:** Các ô thống kê và tất cả trường lọc xếp dọc trước danh sách ở breakpoint nhỏ.

**Giữ nguyên:** Gộp số liệu thành bộ chuyển Chưa gửi/Chờ/Đã xác nhận; giữ ô tìm và nút Bộ lọc ở một hàng. Trên mobile hiển thị mỗi biên bản bằng thẻ trận, giờ, trạng thái và nút mở.

**Source:** [RefereeReportsPage.tsx](../apps/web-client/src/components/referee/RefereeReportsPage.tsx).

**Nghiệm thu:** Giữ bộ lọc ngày, vai trò và quyền tác nghiệp/biên bản.

![Hình V2-06](./ui-ux/full-audit-v2/R04.png)


### V2-07 — Danh sách tài khoản và bộ lọc (P1)

**Actor:** Quản trị viên; **cách mở:** Quản lý tài khoản.

**Hiện trạng:** Danh sách tài khoản trên điện thoại bị chìm dưới phần tóm tắt

**Nguyên nhân:** Ảnh 390 px có tiêu đề quản lý lặp, tổng tài khoản lặp lại và cụm 5 số liệu bao trùm phần lớn khung đầu; hàng tài khoản và nút thao tác chưa trong màn đầu. Không phải tràn ngang cấp trang.

**Bố cục đề xuất:** Trang bọc chung và component quản lý đều dựng tiêu đề; thống kê luôn mở trước bộ lọc.

**Giữ nguyên:** Một tiêu đề, sau đó hàng Tạo tài khoản và tổng số ngắn. Tách tìm kiếm nhanh với bộ lọc nâng cao; chuyển mỗi tài khoản mobile thành một thẻ có tên, vai trò, trạng thái và menu thao tác.

**Source:** [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx).

**Nghiệm thu:** Giữ xác nhận nhạy cảm đã rõ, không tiết lộ dữ liệu ra màn công khai.

![Hình V2-07](./ui-ux/full-audit-v2/A02.png)


### V2-08 — Thông báo đội trưởng (P1)

**Actor:** Đội trưởng; **cách mở:** Thông báo.

**Hiện trạng:** Hộp thư khó phân biệt từng bản tin và thứ tự cần xử lý

**Nguyên nhân:** Bản tin chưa đọc nằm liền nhau trên nền xanh; ở tài khoản đội trưởng và BTC, khi nhiều thông báo liên tiếp, tiêu đề, thời điểm và hành động không có độ tách tương xứng. Không khẳng định nội dung hay liên kết sai nếu chưa mở được đích mà không ghi.

**Bố cục đề xuất:** Danh sách dùng cách trình bày chung cho mọi loại thông báo, ngay cả khi nội dung là yêu cầu tác nghiệp.

**Giữ nguyên:** Dùng từng hàng có vạch chưa đọc và thời gian canh phải; xếp nhóm cần làm và nhóm thông tin. Mở liên kết đúng đối tượng khi API có dữ liệu; không thêm nút giả.

**Source:** [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx).

**Nghiệm thu:** Giữ phân trang và trạng thái đã đọc; không chạm cơ chế giao nhận.

![Hình V2-08](./ui-ux/full-audit-v2/C07.png)


### V2-09 — Bước 6: phân công trọng tài (P1)

**Actor:** Ban tổ chức; **cách mở:** Quy trình → Bước 6.

**Hiện trạng:** Phân công trọng tài khó đọc trong luồng cuộn dài

**Nguyên nhân:** Bước 6 đặt nội dung sau stepper và vùng cảnh báo bước tổng kết; phần Phân công/Đội ngũ và lọc nằm dưới phần đầu. Trên điện thoại phải cuộn qua các khối cấp giải trước khi chạm nội dung cấp trận.

**Bố cục đề xuất:** Phần đầu workspace dùng chung và nội dung riêng của từng bước chưa có điểm neo rõ sau khi chuyển bước.

**Giữ nguyên:** Đặt neo tiêu đề bước ngay dưới stepper; đưa trạng thái công bố phân công lên tóm tắt tại bước 6. Tách theo hai danh sách Đội ngũ vs Trận cần phân công; ưu tiên tên trận, giờ, sân, người chính và trạng thái.

**Source:** [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx).

**Nghiệm thu:** Giữ kiểm tra xung đột, quyền và cơ chế công bố hiện có.

![Hình V2-09](./ui-ux/full-audit-v2/B16.png)


### V2-10 — Chi tiết trận – Diễn biến (P2)

**Actor:** Khách chưa đăng nhập; **cách mở:** Chi tiết trận → Diễn biến.

**Hiện trạng:** Diễn biến trận đặt ba cột có thứ bậc tương đương

**Nguyên nhân:** Desktop tách sự kiện theo đội với mốc trận ở giữa. Cách xem thuận tiện khi đối chiếu từng đội, nhưng khi đọc theo thời gian phải chuyển mắt giữa các cột.

**Bố cục đề xuất:** Bố cục dùng cột đội song song với cột mốc thay vì một trục thời gian duy nhất.

**Giữ nguyên:** Giữ bố cục hai phía trên màn rộng nhưng nhấn phút và mốc hiệp; với màn hẹp ưu tiên một trục thời gian, dòng sự kiện có tên đội và cầu thủ. Tinh chỉnh cỡ chữ phụ.

**Source:** [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx).

**Nghiệm thu:** Giữ dữ liệu phút, tên và loại thẻ, không gộp tỷ số trên sân với chính thức.

![Hình V2-10](./ui-ux/full-audit-v2/G20.png)


### V2-11 — Form sửa tài khoản và quyền (P2)

**Actor:** Quản trị viên; **cách mở:** Tài khoản → Sửa.

**Hiện trạng:** Chọn nhiều vai trò trong modal sửa tài khoản khó quét nhanh

**Nguyên nhân:** Các ô vai trò gọn nhưng nhãn ngắn bị ngắt dòng trong lưới nhỏ, nhất là khi cạnh thông tin trạng thái và trường. Hộp xác nhận khóa riêng đã nêu đối tượng và hậu quả, không cần thiết kế lại.

**Bố cục đề xuất:** Lưới checkbox chia nhiều cột trong form hẹp.

**Giữ nguyên:** Cho cụm Vai trò chiếm toàn hàng; mỗi mục có checkbox, tên đầy đủ và vùng bấm rõ. Giữ thứ tự nút Hủy/Lưu và hộp xác nhận phía sau.

**Source:** [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx).

**Nghiệm thu:** Không thay đổi role, API hay điều kiện xác nhận.

![Hình V2-11](./ui-ux/full-audit-v2/A07.png)


### V2-12 — Lịch công khai và bộ lọc (P2)

**Actor:** Khách chưa đăng nhập; **cách mở:** Lịch & kết quả.

**Hiện trạng:** Lịch công khai và lịch của đội hiển thị thông tin cần đọc ở các tầng khác nhau

**Nguyên nhân:** Lịch công khai nhóm theo ngày và trận; lịch đội thêm khối chuẩn bị đội hình, nên khó chuyển mắt giữa tỷ số và công việc. Đây không phải sai tỷ số hoặc yêu cầu bỏ các bộ lọc.

**Bố cục đề xuất:** Cùng họ LiveMatchCenterPanel nhưng màn đội dùng công cụ và trạng thái bổ sung.

**Giữ nguyên:** Giữ hàng trận chung gồm giờ, sân, vòng, đội, tỷ số, trạng thái; thêm một dòng hoặc một CTA theo vai trò. Bộ lọc nâng cao gấp lại ở màn nhỏ.

**Source:** [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx).

**Nghiệm thu:** Giữ các mốc lịch được công bố và quyền sửa đội hình.

![Hình V2-12](./ui-ux/full-audit-v2/G05.png)


### V2-13 — Chi tiết giải – BXH & Tổng kết (P1)

**Actor:** Khách chưa đăng nhập; **cách mở:** Chi tiết giải → BXH & Tổng kết.

**Hiện trạng:** Chi tiết giải công khai vẫn dành chỗ cho danh hiệu chưa hỗ trợ

**Nguyên nhân:** Tab BXH & Tổng kết của TEST 04 có mục Danh hiệu cá nhân kèm câu «Chưa có cơ chế ban hành danh hiệu cá nhân trong dữ liệu hiện tại». Hồ sơ cầu thủ đã không còn vùng này. Giải cũng chưa có vô địch chính thức, hai trạng thái dễ bị lẫn nếu chỉ nhìn các mục trống.

**Bố cục đề xuất:** Nhánh chi tiết giải vẫn dựng khối danh hiệu dù nguồn chưa có nghiệp vụ; hồ sơ cầu thủ dùng cách trình bày khác.

**Giữ nguyên:** Khi chưa hỗ trợ, ẩn hẳn phần danh hiệu. Khu tổng kết ưu tiên trạng thái chung cuộc và phần nào đã được công nhận; giữ lối xem kết quả/bảng/sơ đồ dưới đó. Chỉ bổ sung danh hiệu đã chính thức khi hệ thống có nguồn phù hợp.

**Source:** [TournamentDetailPanel.tsx](../apps/web-client/src/components/TournamentDetailPanel.tsx).

**Nghiệm thu:** Không suy ra vô địch hoặc gán danh hiệu theo dữ liệu trên sân.

![Hình V2-13](./ui-ux/full-audit-v2/G29.png)


### V2-14 — Tài khoản và bảo mật (P2)

**Actor:** Khán giả; **cách mở:** Tài khoản của tôi.

**Hiện trạng:** Mã vai trò kỹ thuật còn hiện trong hồ sơ tài khoản

**Nguyên nhân:** Thanh điều hướng ghi Khán giả nhưng vùng Vai trò bên dưới bảo mật lại hiển thị VIEWER. Khán giả có thể tưởng đây là hai quyền khác nhau; đó là lỗi nhãn nhìn thấy trực tiếp, không phải lỗi cấp quyền.

**Bố cục đề xuất:** Màn tài khoản tự trình bày vai trò, không dùng cùng nhãn như thanh điều hướng.

**Giữ nguyên:** Hiển thị «Khán giả» từ bảng nhãn vai trò dùng chung; nhiều vai trò thì trình bày thành danh sách nhãn tiếng Việt. Chỉ giữ mã kỹ thuật ở công cụ quản trị thật sự cần.

**Source:** [AccountSettingsPanel.tsx](../apps/web-client/src/components/AccountSettingsPanel.tsx).

**Nghiệm thu:** Không đổi mã vai trò trong API, xác thực hoặc quyền.

![Hình V2-14](./ui-ux/full-audit-v2/V02.png)


## 4. Những cách trình bày chưa đồng nhất

| Nhóm | Màn hình | Chuẩn hóa đề xuất |
| --- | --- | --- |
| Sơ đồ và thẻ trận | G10 / G11 / C12 / G31 | Dùng chung liên kết nhánh, nhãn vòng, tỷ số và trạng thái; quyền thao tác chỉ có ở workspace phù hợp. |
| Thành viên, roster, đội hình | G13 / C10 / G21 / R07 | Dùng chung số áo, nhãn vị trí và dấu hiệu; giữ nguồn và quyền của từng danh sách, không đưa MSSV ra ngoài công khai. |
| Lịch và công việc theo vai trò | G05 / V05 / C04 / P04 / R02 | Dùng chung hàng trận; mỗi vai trò có CTA riêng. Không gộp trạng thái đội hình, tỷ số trên sân và kết quả chính thức. |
| Thông báo | C07 / P05 / R10 / B28 / A05 | Giữ NotificationsPanel; chuẩn hóa phân nhóm, trạng thái chưa đọc, giờ và liên kết chính xác. |
| Bộ lọc và xác nhận | C10 / R04 / A02 / A07–A09 | Hiển thị tìm kiếm và kết quả trước; bộ lọc nâng cao thu gọn. Dùng chung footer hai nút và nội dung xác nhận rõ. |
| Tổng kết và danh hiệu | G29 / G17 / B18 | Tách chưa công bố chung cuộc khỏi chưa hỗ trợ danh hiệu; không suy từ thành tích hoặc tên vai trò. |

## 5. Phân nhóm công việc chỉnh sửa

| Thứ tự | Phạm vi | Component | Phụ thuộc và thứ tự |
| --- | --- | --- | --- |
| 1. Nhánh đấu và tỷ số | V2-01, V2-02; BXH, cây đấu, chi tiết trận | App.tsx, DrawWorkflowPanel.tsx, TournamentDetailPanel.tsx | Làm trước; thống nhất dữ liệu vòng, luân lưu và nhánh chính thức. |
| 2. Modal đội trưởng | V2-03 đến V2-05 | MyTeamTournamentsPanel.tsx, ParticipationRoster.tsx, TeamComplaintPanel.tsx | Độc lập phần roster, dùng cây đấu nhóm 1 nếu cần; giữ mọi điều kiện hồ sơ. |
| 3. Danh sách và form mobile | V2-06, V2-07, V2-09, V2-11, V2-12, V2-14 | RefereeReportsPage.tsx, StaffAccountManager.tsx, BtcTournamentWorkspace.tsx, LiveMatchCenterPanel.tsx, AccountSettingsPanel.tsx | Thống nhất mẫu lọc và xác nhận trước, không thiết kế lại màn PASS. |
| 4. Hộp thư tác nghiệp | V2-08; thông báo bốn vai trò nghiệp vụ | NotificationsPanel.tsx | Độc lập. Kiểm tra các liên kết đích sau khi thống nhất hàng bản tin. |
| 5. Diễn biến và tổng kết | V2-10, V2-13 | PublicMatchDetailView.tsx, TournamentDetailPanel.tsx | Sau nhóm 1 để dùng chung nhãn; không thêm quy trình danh hiệu. |
| 6. Kiểm chứng phần còn thiếu | Các dòng NOT VERIFIED, nhất là bước BTC, trận LIVE, BYE và hồ sơ có điều kiện | Theo từng dòng danh mục | Cần dữ liệu đúng trạng thái hoặc bản sao kiểm thử được phép ghi; không sửa trạng thái để lấy ảnh. |

Không chỉnh sửa source, API, schema, kết quả, trạng thái giải, dữ liệu hay Docker. Các nhóm chỉ là đề xuất để xem xét, chưa triển khai.
