# Sân Cỏ — Rà soát UI/UX và hồi quy trước triển khai

Phạm vi: Prompt 1–7, Docker Compose `student-football-league`, Chrome trên `localhost:5173`. Đợt này chỉ cập nhật `web-client`; không sửa API, quyền backend, nghiệp vụ bóng đá, điều lệ hoặc dữ liệu giải.

## 1. Giao diện và mã nguồn

| Phạm vi | Giao diện đã hoàn thiện / rà lại | Mã nguồn chính |
| --- | --- | --- |
| Prompt 1 | Danh bạ, bộ lọc, hồ sơ đội, thành viên và lối sang hồ sơ cầu thủ | [TeamDirectory.tsx](../apps/web-client/src/components/TeamDirectory.tsx), [TeamPublicProfile.tsx](../apps/web-client/src/components/TeamPublicProfile.tsx), [team-public.css](../apps/web-client/src/components/team-public.css) |
| Prompt 2 | Hồ sơ cầu thủ, thành tích, lịch sử thi đấu và kỷ luật | [PlayerPublicProfile.tsx](../apps/web-client/src/components/PlayerPublicProfile.tsx), [EntityProfilePage.tsx](../apps/web-client/src/components/EntityProfilePage.tsx), [player-public.css](../apps/web-client/src/components/player-public.css), [careerStatisticsService.ts](../services/match-service/src/services/careerStatisticsService.ts), [publicCareerRepository.ts](../services/organization-service/src/repositories/publicCareerRepository.ts) |
| Prompt 3 | Trang chủ, giải đấu, lịch, BXH/sơ đồ và chi tiết trận công khai | [App.tsx](../apps/web-client/src/App.tsx), [GuestHomePage.tsx](../apps/web-client/src/components/GuestHomePage.tsx), [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx), [PublicMatchDetailView.tsx](../apps/web-client/src/components/PublicMatchDetailView.tsx), [guest-public.css](../apps/web-client/src/components/guest-public.css), [scheduleGroups.ts](../apps/web-client/src/components/scheduleGroups.ts) |
| Prompt 4 | Tổng quan đội trưởng/cầu thủ, giải của đội, lời mời, tham gia và thông báo | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx), [ActorWorkspaceParts.tsx](../apps/web-client/src/components/ActorWorkspaceParts.tsx), [MyTeamTournamentsPanel.tsx](../apps/web-client/src/components/MyTeamTournamentsPanel.tsx), [NotificationsPanel.tsx](../apps/web-client/src/components/NotificationsPanel.tsx), [PlayerParticipationWorkspace.tsx](../apps/web-client/src/components/PlayerParticipationWorkspace.tsx), [PlayerTournamentInvitationsPanel.tsx](../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx) |
| Prompt 5 | Tổng quan trọng tài, lọc lịch, mở đúng giai đoạn tác nghiệp và thông báo | [RefereeOverviewPage.tsx](../apps/web-client/src/components/referee/RefereeOverviewPage.tsx), [RefereeAssignmentsPage.tsx](../apps/web-client/src/components/referee/RefereeAssignmentsPage.tsx), [refereeWorkspacePresentation.ts](../apps/web-client/src/components/referee/refereeWorkspacePresentation.ts), [refereePortalService.ts](../services/match-service/src/services/refereePortalService.ts) |
| Prompt 6 | Bước 7 điều hành, biên bản, kỷ luật; lý do khóa và bảng điều kiện Bước 8 | [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx), [Step7MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx), [MatchOperationsPanel.tsx](../apps/web-client/src/components/MatchOperationsPanel.tsx), [BtcPreparationPanel.tsx](../apps/web-client/src/components/BtcPreparationPanel.tsx), [TournamentDisciplineSection.tsx](../apps/web-client/src/components/TournamentDisciplineSection.tsx), [TournamentWrapUpStep.tsx](../apps/web-client/src/components/TournamentWrapUpStep.tsx), [operationsPresentation.ts](../apps/web-client/src/components/operationsPresentation.ts) |
| Prompt 7 | Tổng quan Admin, trạng thái hàng chờ, xác nhận cấp/thu hồi quyền và khóa/vô hiệu hóa | [ActorOverview.tsx](../apps/web-client/src/components/ActorOverview.tsx), [ApprovalCenterPanel.tsx](../apps/web-client/src/components/ApprovalCenterPanel.tsx), [StaffAccountManager.tsx](../apps/web-client/src/components/StaffAccountManager.tsx), [actor-workspaces.css](../apps/web-client/src/components/actor-workspaces.css), [App.css](../apps/web-client/src/App.css) |

### Điều chỉnh trong Prompt 7

- Dùng tổng phân trang của API theo từng loại hồ sơ Cầu thủ và Đội trưởng; không đếm theo số dòng của trang hiện tại. Hồ sơ thành lập CLB không được tính vào việc xét duyệt vai trò của Admin.
- Chỉ báo **Không có yêu cầu chờ duyệt** khi dữ liệu tải thành công và thực sự bằng 0. Khi tải thất bại, hiển thị riêng lỗi và nút **Thử lại**. Tổng quan dẫn tới đúng ba màn: tài khoản, trường học, duyệt yêu cầu.
- Hộp thoại xác nhận nêu quyền sẽ cấp/thu hồi hoặc tác động của khóa/vô hiệu hóa. Giữ nguyên quyền thực thi và yêu cầu về lý do, không gửi quyết định khi hủy.
- Giữ nhận diện cam–đen, phân cấp nút và component hiện có. Màn duyệt yêu cầu dùng múi giờ Việt Nam. Không đổi bố cục các màn đã nghiệm thu chỉ để làm mới hình thức.

## 2. Ảnh trước và sau

| Nội dung | Trước | Sau |
| --- | --- | --- |
| Tổng quan Admin | [Ảnh rà soát mục 18](<../output/ux-audit-working/admin.png>) | [Desktop 1440 px](<../output/Prompt 7 - Nghiem thu/admin-after.png>) · [Mobile 390 px](<../output/Prompt 7 - Nghiem thu/admin-after-390.png>) |
| Lỗi tải từng nhóm yêu cầu | — | [HTTP 503 cô lập](<../output/Prompt 7 - Nghiem thu/admin-partial-error-isolated.png>) |
| Xác nhận nhạy cảm | — | [Xác nhận khóa trên mobile](<../output/Prompt 7 - Nghiem thu/admin-lock-confirm-390.png>) · [Xác nhận cấp quyền trong form sửa](<../output/Prompt 7 - Nghiem thu/admin-role-confirm-isolated.png>) |
| Bước 8 bị khóa | [Ảnh rà soát mục 17](<../output/ux-audit-working/btc-stepper.png>) | [TEST 04: lý do khóa đọc từ API](<../output/Prompt 6 - Nghiem thu/01-buoc-8-bi-khoa-test-04.png>) |
| Lịch sử cầu thủ | [Mobile trước chỉnh](<../output/ux-audit-working/history-mobile.png>) | [Mobile sau chỉnh](<../output/Prompt 7 - Nghiem thu/guest-player-390.png>) |

Ảnh nghiệm thu được lưu cục bộ trong `output`. Ảnh có chữ “cô lập” không phải bằng chứng về trạng thái dữ liệu thật.

## 3. Kiểm thử trình duyệt và phân quyền

| Vai trò | Kết quả đã quan sát |
| --- | --- |
| Khách chưa đăng nhập | Tìm đội theo tên → hồ sơ đội → tab Thành viên → hồ sơ cầu thủ → đổi tab; quay lại, mở URL trực tiếp và tải lại. Mở chi tiết trận sau khi khôi phục mạng; API danh sách tài khoản trả `401`. |
| Khán giả | Mở lịch và chi tiết trận; không thấy chức năng tạo tài khoản khi mở URL Admin. API điều hành trả `403`. |
| Đội trưởng | Mở và tải lại Giải đấu của đội, chuyển hai tab Yêu cầu & hồ sơ. API tác nghiệp trọng tài trả `403`. |
| Cầu thủ | Mở Tổng quan, Lời mời và Thông báo bằng URL trực tiếp; tải lại được. Không gửi phản hồi lời mời. |
| Trọng tài | Mở lịch phân công → đúng biên bản từ nút chính; tải lại được. Không bắt đầu trận hay ghi sự kiện. |
| Ban tổ chức | TEST 04: đọc được danh sách 8 hồ sơ đội, bản bốc thăm đã công bố, sơ đồ, 8 lịch, 7 phân công đã công bố và mẫu biên bản được duyệt. Bước 8 bị khóa vì 7/8 trận đã chính thức; mở đúng trận chung kết và đóng bằng Escape. |
| Quản trị viên | Số chờ duyệt theo loại khớp API (0 Cầu thủ, 0 Đội trưởng tại lúc đo); ba lối quản lý hoạt động. Mô phỏng lỗi tải, thử lại thành công. Đã mở rồi hủy cả hộp thoại khóa và thay đổi quyền. API điều hành trả `403`. |

Đã mở danh sách giải, lịch và khu vực BXH/sơ đồ cho ba thể thức. TEST 04 có nhánh loại trực tiếp đã công bố; TEST 02/03 chưa có bảng điểm đã công bố để kiểm các hàng thứ hạng trong đợt này.

**Realtime:** Thấy SSE lịch/trận và thông báo mở trên Docker. Khi chủ động làm lần mở SSE chi tiết trận trả `503` trong Chrome, cơ chế dự phòng sẵn có đã tải lại trạng thái và mở SSE thật lần thứ hai (`200`, `text/event-stream`), không sửa backend. Trong ca mất mạng ngắn tự nhiên, đã mở lại được trang khi có mạng; không dùng tình huống đó để khẳng định SSE đã tự nối. Không phát hiện JavaScript exception trong phiên nghiệm thu. Các lỗi mạng ghi nhận gồm truy vấn phiên khi chưa đăng nhập, từ chối quyền dự kiến và lỗi cô lập chủ đích. Có các lượt đọc lặp sau điều hướng, tải lại hoặc phục hồi; chưa kết luận mức tải khi nhiều người dùng đồng thời.

Chỉ kiểm tra trường nhạy cảm trên các phản hồi mẫu của danh bạ/chi tiết đội, thành tích cầu thủ và chi tiết trận. Không suy rộng thành đánh giá toàn bộ API hoặc kiểm thử bảo mật toàn hệ thống.

## 4. Responsive và tính nhất quán

Không phát hiện tràn ngang cấp tài liệu qua **14 màn × 5 kích thước** (360, 390, 768, 1280, 1440 px): danh bạ, thành viên đội, lịch sử cầu thủ, chi tiết trận công khai, hai màn đội trưởng, hai màn cầu thủ, lịch trọng tài, Bước 7 và chi tiết trận của BTC, ba màn Admin.

Đã sửa một lỗi quan sát được tại 390 px: nút xác nhận và hủy bị kéo cao do quy tắc flex của form chung. Sau khi cập nhật Docker, đo được cả hai nút cao **44 px**. Đã kiểm thử Tab/Escape trong hộp xác nhận, không đổi hành vi. Thanh bước BTC tại 360–390 px vẫn cuộn trong vùng riêng.

Chi tiết số đo: [kết quả Chrome](<../output/Prompt 7 - Nghiem thu/ket-qua-browser.json>) · [tra cứu công khai và SSE](<../output/Prompt 7 - Nghiem thu/tra-cuu-va-sse.json>).

Các bảng nhiều cột và thanh bước có cuộn ngang cục bộ khi cần, không đồng nghĩa với tràn ngang toàn trang. Kiểm tra bàn phím tập trung vào hộp xác nhận và chi tiết trận; chưa phải đánh giá WCAG toàn bộ.

## 5. Build và kiểm thử hồi quy

- `git diff --check` đạt. Type-check toàn workspace đạt sau khi build lại package dùng chung (bản `dist` cũ ban đầu thiếu kiểu export).
- Build Docker và cập nhật riêng `web-client` thành công, container healthy. Không restart database, không seed/reset, không đụng volume.

| Bộ kiểm thử | Đạt | Lỗi | Bỏ qua |
| --- | ---: | ---: | ---: |
| Frontend, toàn bộ script `*.test.*` hiện có | 152 | 11 | 0 |
| Auth | 14 | 0 | 1 |
| Organization | 11 | 0 | 18 |
| Tournament | 64 | 0 | 22 |
| Match | 370 | 3 | 34 |
| Notification | 15 | 0 | 0 |

**Lỗi còn mở:** Frontend còn lỗi kỳ vọng cũ/fixture ở nhóm tham gia giải, workspace điều hành, trình nạp bài kiểm thử đội hình và test quyền/đồng hồ/biên bản/thay người trọng tài. Match còn lỗi ở ca từ chối công bố lịch và hai ca cấu hình/tối ưu của bộ lập lịch tự động. Không thay đổi thuật toán hay nới quyền để làm các bài kiểm thử qua.

Các ca tích hợp PostgreSQL có cờ bật riêng đã không chạy với cơ sở dữ liệu chính. Bộ kiểm thử service dùng cấu hình bảo vệ, không trỏ vào PostgreSQL của Docker đang phục vụ demo.

Lệnh cập nhật bản UI đã dùng (chạy tại thư mục gốc):

```powershell
docker compose --env-file .env -f docker-compose.yml -p student-football-league --profile apps up -d --build --no-deps --wait web-client
```

## 6. Giới hạn và đề xuất còn lại

- Không ghi/sửa trạng thái nghiệp vụ chỉ để dựng trường hợp mẫu. Chuỗi **gửi đăng ký → duyệt → bốc thăm → lập lịch → công bố phân công → điều hành → kết thúc** chưa được chạy xuyên suốt bằng thao tác ghi trong đợt này. Cần môi trường tích hợp riêng để nghiệm thu cả chuỗi.
- TEST 04 vẫn thiếu kết quả chung kết (7/8 kết quả chính thức). Điều kiện cho phép kết thúc và mở đúng hồ sơ đã được kiểm tra cô lập ở Prompt 6; chưa bấm kết thúc giải trên dữ liệu chính.
- Chưa kiểm tải nhiều mùa giải, chưa đo khả năng chịu tải của SSE, chưa thao tác gửi email thật và chưa triển khai VPS. Chưa bổ sung danh hiệu cá nhân hoặc dữ liệu cho các trạng thái chưa có nghiệp vụ chính thức.
- Trước khi công bố, ưu tiên xử lý các lỗi hồi quy còn mở, chạy kiểm thử tích hợp trong môi trường riêng và kiểm thêm Safari/iOS, bàn phím, kết nối chập chờn kéo dài.
