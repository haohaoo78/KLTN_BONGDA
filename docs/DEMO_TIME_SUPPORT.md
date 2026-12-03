# Nút hỗ trợ Demo thời gian

## Prompt 3B và follow-up đội hình — local DEV/TEST

Prompt 3B và follow-up đội hình đã được build/recreate cho Match Service và Web Client trên local DEV/TEST sau khi backup các Match databases. Migration Match 35 đã chạy. Đây không phải xác nhận production hoặc E2E toàn bộ; xem [báo cáo follow-up](./archive/MATCH_LINEUP_DEADLINE_REPORT.md).

- Khu vực Demo trước trận có nút bật/tắt cho từng mốc: đội hình theo `lineupSubmissionMinutes`, chuẩn bị theo `lineupEditMinutes` (fallback về `lineupSubmissionMinutes`) và kickoff. Các nút chọn mốc trên cùng một đồng hồ Demo: bấm một mốc để tua tới thời điểm đó; bấm lại mốc đang bật để bỏ offset và trở về giờ thực. UI hiển thị giờ giả lập, lịch kickoff, phase và mốc kế tiếp.
- Mốc QĐ11 +15 phút chỉ hiện cho đội đã cam kết `KEEP_WAIT`, đã được kiểm tra đủ cầu thủ xuất phát và vẫn dưới số tối thiểu. Mốc Demo chỉ chuyển đồng hồ; trọng tài vẫn phải lập hồ sơ QĐ11 và BTC vẫn phải ra quyết định riêng.
- Nút Demo không tự gửi/xác nhận đội hình, xác nhận chuẩn bị, bắt đầu trận, ghi nhận sự cố hoặc ra quyết định. Tắt một mốc chỉ bỏ offset đồng hồ Demo; không xóa hoặc sửa lịch, đội hình, hồ sơ, diễn biến hay trạng thái trận. Vì thời gian hiệu lực có thể mở/đóng lại cửa sổ nghiệp vụ theo đồng hồ, chỉ trọng tài có quyền điều khiển Demo mới được thao tác và chỉ khi trận chưa bắt đầu. Sau kickoff không thể tua lùi hoặc tắt Demo.
- Khi bắt đầu trận, chỉ các cầu thủ xuất phát có trạng thái kiểm tra `PRESENT_VALID` được tính vào active lineup; chuỗi sự kiện và điều kiện cầu thủ vào sân cũng dùng trạng thái này.
- Trước follow-up, đã chạy Match Service build, Web Client typecheck và 20 test liên quan đến milestone/field availability; runtime chưa được cập nhật hoặc E2E.

**Cập nhật 01/12/2026 — công tắc từng mốc trước trận:** trọng tài có thể bật một mốc tương lai theo giờ thực, chuyển sang mốc khác, hoặc bấm lại mốc đang bật để bỏ offset và trở về giờ thực. Chỉ thời gian Demo thay đổi; không xóa lịch, đội hình, hồ sơ, diễn biến hay trạng thái trận. Hành động bị chặn sau khi trận bắt đầu. Match Service build, Web Client typecheck/build và 20/20 `demoMilestones.test.cjs` đạt; Docker match-service healthy và web-client trả HTTP 200. Compose cũng chạy các one-shot migration jobs; tất cả kết thúc mã 0, không có migration mới trong thay đổi này. Chưa kiểm thử thao tác UI bằng phiên đăng nhập trọng tài trong browser.

**Cập nhật runtime sau follow-up:** Match Service và Web Client hiện trả HTTP 200. Trạng thái Demo của trận IUH Ngoại ngữ – IUH Công nghệ thông tin đang ở 13:20:52 ngày 07/12/2026, sau kickoff 12:14; đồng hồ trận vẫn `NOT_STARTED`. Không tua lùi hoặc tiến thêm mốc trên fixture này trong khi điều tra. Đội Ngoại ngữ đã có đội hình revision 2 được trọng tài kiểm tra; CNTT chưa nộp. Policy xử thua do không nộp đội hình chưa được công bố. Xem [báo cáo hạn đội hình](./archive/MATCH_LINEUP_DEADLINE_REPORT.md).

**Cập nhật 29/11/2026:** wildcard `*` đã được build/recreate cho Tournament và Match trên Docker chính thức. GET Demo trả `available=true` cho BTC06/D_E2E mới `c52e31d8-9641-41af-92f1-5e8e895c40e1`, BTC04/C_RR, BTC09/A_OPEN và trận được giao của referee01. Đây là kiểm tra API chỉ đọc; chưa kích hoạt mốc thời gian trên các giải/trận đó. Bảng kiểm thử bên dưới ghi nhận lần triển khai trước khi mở wildcard và trước khi dựng lại D_E2E, nên các ID/số lượng 4 đội ở đó là lịch sử.

Triển khai ngày 29/11/2026 trên Docker chính thức tại <http://localhost:5173>. Cờ chung đang bật cho **mọi giải/trận có quyền thao tác trong DEV/TEST**. Production luôn từ chối Demo. Giữ nguyên năm backend service và tám database hiện có.

## Nút và vị trí

| Nút có nhãn Demo | Vị trí trên màn hình hiện có | Hành vi |
| --- | --- | --- |
| Mở đăng ký | BTC → Thông tin & điều lệ / Xét duyệt đội | Đưa thời gian nghiệp vụ đến đầu kỳ đăng ký tương lai. Bản nháp vẫn cần nút công bố chính thức; không mở lại kỳ đã hết hạn. |
| Hết hạn đăng ký | BTC → Xét duyệt đội | Tái sử dụng API `registration-control` / `TEST_CLOSE`, chuyển mốc rồi chạy sweep hết hạn thông thường, giới hạn đúng giải. Không tự duyệt đội hoặc khóa roster. |
| Đến giờ bốc thăm | Bốc thăm trực tiếp → cạnh Bắt đầu bốc thăm | Đến giờ của phiên đã công bố. Cần roster đã khóa và phiên SCHEDULED; không tự bắt đầu hoặc mở lại phiên đang hoãn. |
| Đến giờ chuẩn bị | Trọng tài → Trước trận → Chuẩn bị trận đấu | Đưa đồng hồ kiểm thử tới mốc `lineupEditMinutes` theo điều lệ (fallback `lineupSubmissionMinutes`) trước kickoff; không xác nhận đội hình hoặc điều kiện sân. Đội hình thông thường khóa ở mốc này. Đội đã gửi chỉ được sửa và gửi lại trước kickoff khi trọng tài yêu cầu điều chỉnh; đội chưa gửi có thể được trọng tài cấp quyền nộp bổ sung một lần đến kickoff. Hồ sơ không nộp đội hình là nhánh riêng, không dùng QĐ11. |
| Đến giờ thi đấu | Trọng tài → Chi tiết trận / cạnh Bắt đầu trận | Đến kickoff chính thức; trọng tài vẫn phải có phân công, capability, đội hình và điều kiện bắt đầu hợp lệ. |
| Hết thời gian hiệp đấu | Trọng tài → Điều hành trận → cạnh các nút đồng hồ | Đến thời lượng hiệp hiện tại cộng bù giờ đã công bố; hỗ trợ hiệp chính và hiệp phụ theo bản điều lệ áp dụng. Không tự chuyển hiệp hoặc kết thúc trận. |
| Hết giờ nghỉ | Trọng tài → Điều hành trận → khi đang HALF_TIME | Đến thời lượng nghỉ đã khai báo. Nút bắt đầu hiệp tiếp theo vẫn là thao tác chính thức. Không tự thêm thời hạn nghỉ hiệp phụ khi nghiệp vụ hiện tại không có. |
| Hết hạn khiếu nại | Trọng tài → Sau trận; BTC → Chi tiết trận đã kết thúc | Lấy anchor và cửa sổ từ helper deadline chính thức, chuyển qua hạn một mili giây. Không xử lý đơn hoặc công nhận kết quả. |
| Hết hạn kháng nghị | BTC → hàng đợi Kháng nghị → quyết định khiếu nại đã công bố | Dùng đúng hồ sơ thuộc trận và deadline kháng nghị theo điều lệ. Đơn đang tồn tại vẫn cần quyết định chính thức. |

**Không thêm nút “Đến ngày kết thúc giải”:** luồng tổng kết hiện tại không kiểm tra ngày kết thúc theo đồng hồ. Nó kiểm tra trận/kết quả/đội vô địch, hồ sơ mở và các cửa sổ khiếu nại/kháng nghị. Thêm điều kiện ngày hoặc nút không có tác dụng sẽ vượt nghiệp vụ hiện có.

Các nút là button nhỏ đặt trong component nghiệp vụ. Panel điều khiển đăng ký Test cũ và panel Demo Mode của trọng tài đã chuyển thành các nút tại vị trí tương ứng; không có menu, trang hoặc workspace Demo mới.

Hạn gửi lần đầu và hạn cập nhật theo điều lệ được kiểm tra riêng; đội có thể gửi nhiều revision trước hạn cập nhật và lưu nháp không thay thế phiên bản đã gửi. Trong thời gian chuẩn bị, đội hình đã gửi chỉ được sửa khi trọng tài yêu cầu điều chỉnh; đội trưởng phải gửi lại, không lưu nháp. Với đội chưa gửi, trọng tài có thể duyệt một yêu cầu nộp bổ sung duy nhất, kết thúc tại kickoff. Thông báo yêu cầu điều chỉnh đi qua luồng thông báo trong ứng dụng, không gửi SMTP. Request nộp bổ sung gửi cho đội trưởng; bản đội hình gửi thành công thông báo tổ trọng tài. Hồ sơ không nộp đội hình được đưa vào workspace BTC qua sự kiện trận/realtime refresh; chưa có push trực tiếp đến danh sách quản lý giải. Hiện chưa có tác vụ nhắc sắp hết hạn hoặc tự gửi thông báo mốc chuẩn bị khi người dùng không mở trang. Chưa kiểm chứng giao nhận thông báo bằng thao tác thật trên Docker cho trận cụ thể.

Mốc được chọn hiện nhãn “Đang bật · Tắt”; các mốc khác vẫn có thể được chọn nếu chúng còn ở tương lai theo giờ thực. Mốc đã qua theo giờ thực vẫn vô hiệu hóa. Nếu API Demo không tải được (ví dụ hết phiên đăng nhập hoặc service tạm lỗi), giao diện hiện lỗi thay vì lặng lẽ ẩn nút; các nút BTC vẫn nằm ở bước nghiệp vụ tương ứng.

## Bật/tắt

Trong [.env](../.env), dùng cùng một cờ cho Tournament và Match:

```dotenv
DEMO_TIME_ENABLED=true
DEMO_TIME_TOURNAMENT_IDS=*
```

Để tắt, đổi `DEMO_TIME_ENABLED=false`, rồi áp dụng môi trường mới cho đúng hai service:

```powershell
docker compose --profile apps up -d --no-deps --force-recreate tournament-service match-service
```

Không cần build lại frontend khi chỉ đổi cấu hình. Tải lại trang, hoặc chờ kiểm tra cấu hình trong tối đa khoảng 10 giây sau khi backend sẵn sàng. Khi tắt, backend từ chối yêu cầu Demo; các cờ cũ `MATCH_DEMO_MODE_ENABLED` và `ENABLE_MANUAL_REGISTRATION_CONTROL` không tự bật chức năng này.

Chỉ DEV/TEST mới chấp nhận chuyển mốc. `DEMO_TIME_TOURNAMENT_IDS=*` cho phép mọi giải; danh sách ID cụ thể có thể dùng để giới hạn lại. Wildcard không cấp quyền cho actor: BTC vẫn cần ownership/assignment của giải, trọng tài vẫn cần assignment và capability đúng. Không cần đổi tên giải thành DEMO. Trận C_RR dành riêng cho kiểm thử email vẫn chỉ có nút nếu người dùng thực sự được giao trận và có capability; Demo không phân công hoặc tác nghiệp thay người dùng.

**Tắt điều khiển không hoàn tác dữ liệu hoặc tua ngược thời gian Demo đã lưu.** Đồng hồ nghiệp vụ đã chuyển tiếp tục từ mốc đó trong DEV/TEST, để trận đang chạy không mất thời lượng. Session, token, SMTP, lease/outbox và đồng hồ hệ điều hành vẫn dùng giờ thực. Production luôn từ chối API Demo; dữ liệu trận còn mang đồng hồ Demo không được dùng như dữ liệu production.

## Cách lưu và bảo toàn workflow

- Tái sử dụng `match_demo_times`, lịch sử và API đồng hồ trận hiện có. Không tạo đồng hồ trận hoặc quy trình tác nghiệp song song.
- Migration **28** của Tournament chỉ thêm hai bảng metadata: `tournament_demo_times` và `tournament_demo_time_history` có lịch sử append-only. Không chỉnh migration đã áp dụng hoặc các ngày đăng ký/bốc thăm/lịch/điều lệ.
- Mốc cấp giải dùng kiểm tra kỳ đăng ký, sweep hết hạn và thao tác bắt đầu bốc thăm hiện có. Sweep gọi từ nút chỉ tác động ID giải đang mở; không chạy thao tác toàn bộ giải thay cho người dùng.
- Mốc cấp trận giữ kiểm tra quyền, phân công đã công bố, final authority và phiên bản đồng hồ. BTC chỉ có thao tác thời hạn hồ sơ trong phạm vi quản lý; không được điều khiển thời gian chuyên môn của trọng tài.
- Khiếu nại và kháng nghị dùng cùng helper deadline hiện hữu. Thời điểm quyết định khiếu nại dùng giờ nghiệp vụ của trận để cửa sổ kháng nghị kế tiếp không bị hết hạn chỉ vì đồng hồ Demo đã tiến trước đó. Audit vẫn ghi giờ thực.
- Đồng hồ và deadline của trận phát cập nhật qua SSE hiện có. Danh sách live có anchor snapshot riêng cho trận Demo để trình duyệt tiếp tục đếm đúng từ snapshot; lịch thi đấu gốc không bị sửa.

## Kết quả kiểm tra

| Bằng chứng | Kết quả |
| --- | --- |
| TypeScript | Frontend, Tournament và Match đạt. |
| Unit và hồi quy | **137/137 đạt, 0 bỏ qua**: 30 Tournament, 55 Match, 52 frontend. Các ca đồng hồ/deadline dùng bộ nhớ trong unit test; không tạo giải, trận hoặc database kiểm thử. |
| Docker | Build và cập nhật đúng Tournament, Match, web-client. Chạy migration Tournament 28. Chín runtime container running; tám container có healthcheck đều healthy. Auth, Organization, Notification, Gateway, PostgreSQL, Redis giữ nguyên container. |
| Bản frontend | HTML và bundle HTTP 200 tại 5173; `/assets/index-DM6kaiuw.js`, SHA-256 `598563e6b462a9fb0873afd9f8cf8c0949c1725df054ea801055970f45ec08e3`. |
| Khi tắt | API Demo của owner bị từ chối; `TEST_CLOSE` cũng bị chặn. UI BTC trên D_E2E không có nút Demo hoặc panel Test cũ. |
| Quyền khi bật | Guest, Admin, BTC ngoài phạm vi, Captain, Player, Referee và Viewer bị từ chối GET/POST điều khiển cấp giải; BTC06 đọc được D_E2E. Giải C_RR và trận mẫu ngoài allowlist trả `available:false` khi đọc bằng tài khoản có quyền. Không gửi mutation vào các giải/trận khác. |
| Runtime thay đổi dữ liệu | **Một lần bấm trên UI:** BTC06 → D_E2E → Demo Hết hạn đăng ký, HTTP 200. `OPEN_REGISTRATION → REGISTRATION_CLOSED`; vẫn **4 PENDING**, **0 APPROVED**, **0 roster lock**, **0 fixture**. Không tự chạy các bước tiếp theo. |
| Dữ liệu và lịch sử | Chỉ một bản ghi thời gian cấp giải, revision 1, một audit `REGISTRATION_CLOSE`. Giờ thực `29/11/2026 13:36:00.348 +07`; giờ nghiệp vụ đến `07/12/2026 00:00:00 +07`. Match Demo vẫn 0 bản ghi. |
| Đồng nhất actor | Cùng projection D_E2E khớp qua API ở Guest, Admin, BTC06, Captain, Player, Referee, Viewer, gồm trạng thái đóng và các ngày công bố gốc. |
| Phạm vi dữ liệu | Hash ngoài D_E2E của 111 bảng có sẵn thuộc năm DB nghiệp vụ không đổi giữa hai snapshot. Ngày giải, kỳ đăng ký và dữ liệu các giải/trận khác không đổi. Vẫn 960 tài khoản, 900 cầu thủ, 45 đội. Trận email thật `6e94446e-9ce2-4077-997c-fe80133615c9` giữ SCHEDULED và giờ gốc. |
| Responsive đã chạy | BTC/D_E2E ở 1440×1000 và 390×844, khi tắt và bật; không tràn ngang toàn trang. Sau khi tải xong, UI hiển thị đủ bốn hồ sơ chờ duyệt. Phiên kiểm tra trình duyệt riêng, giữ phiên trọng tài của người dùng. |
| Sao lưu trước migration | Dump Tournament 202.506 byte, kiểm tra danh mục và SHA-256 `236fe9f0811f6f21b288f5b7c0917c80cea525d740a7dc6cc30362f9cc3b4a98`. Không thực hiện restore. |

**CHƯA KIỂM CHỨNG runtime dương tính** trên D_E2E: mở một kỳ tương lai, đến giờ phiên bốc thăm đã hẹn, các nút thời gian trong trận, hết hạn khiếu nại và kháng nghị. D_E2E chưa được duyệt/chốt/bốc thăm, chưa có trận hoặc quyết định khiếu nại. Các nhánh này đã có unit test và guard trong source; không coi đó là chạy trận thật hoặc E2E. Không tự tạo dữ liệu hay tiến cả vòng đời giải để mở khóa chúng. Realtime đồng hồ sau các mốc trận cũng chưa được quan sát bằng trận D_E2E thật.

Người dùng tiếp tục bằng **BTC06 → Giải đấu của tôi → D_E2E → Xét duyệt đội**, xử lý bốn hồ sơ rồi chốt danh sách bằng nút chính thức. Các bước sau vẫn theo điều kiện nghiệp vụ hiện tại.

## File thay đổi trong đợt này

Các chỉnh sửa UI trước đó được giữ lại. Danh sách dưới chỉ mô tả phần liên quan đến hỗ trợ thời gian Demo.

| Nhóm | File |
| --- | --- |
| Cấu hình | [docker-compose.yml](../docker-compose.yml), [.env.example](../.env.example), [.dockerignore](../.dockerignore), [.gitignore](../.gitignore); [.env](../.env) local chỉ cập nhật hai biến Demo, không ghi secret vào báo cáo. |
| Tournament — API và cấu hình | [config.ts](../services/tournament-service/src/config.ts), [tournamentController.ts](../services/tournament-service/src/controllers/tournamentController.ts), [tournamentDemoTimeController.ts](../services/tournament-service/src/controllers/tournamentDemoTimeController.ts), [tournamentRoutes.ts](../services/tournament-service/src/routes/tournamentRoutes.ts). |
| Tournament — thời gian và lưu trữ | [tournamentTime.ts](../services/tournament-service/src/services/tournamentTime.ts), [tournamentDemoTimeService.ts](../services/tournament-service/src/services/tournamentDemoTimeService.ts), [tournamentService.ts](../services/tournament-service/src/services/tournamentService.ts), [tournamentRepository.ts](../services/tournament-service/src/repositories/tournamentRepository.ts), [liveDrawRepository.ts](../services/tournament-service/src/repositories/liveDrawRepository.ts). |
| Tournament — model/migration/test | [tournament.ts](../services/tournament-service/src/models/tournament.ts), [drawWorkflow.ts](../services/tournament-service/src/models/drawWorkflow.ts), [migrate.ts](../services/tournament-service/src/db/migrate.ts), [tournamentDemoTimeMigration.ts](../services/tournament-service/src/db/tournamentDemoTimeMigration.ts), [tournamentDemoTime.test.cjs](../services/tournament-service/tests/tournamentDemoTime.test.cjs). |
| Match — API và thời gian | [config.ts](../services/match-service/src/config.ts), [matchDemoTimeController.ts](../services/match-service/src/controllers/matchDemoTimeController.ts), [matchRoutes.ts](../services/match-service/src/routes/matchRoutes.ts), [matchDemoTimeService.ts](../services/match-service/src/services/matchDemoTimeService.ts), [matchOperationTime.ts](../services/match-service/src/services/matchOperationTime.ts). |
| Match — deadline/live/test | [disciplineRepository.ts](../services/match-service/src/discipline/repositories/disciplineRepository.ts), [matchRepository.ts](../services/match-service/src/repositories/matchRepository.ts), [demoMilestones.test.cjs](../services/match-service/tests/demoMilestones.test.cjs), [matchDemoTime.test.cjs](../services/match-service/tests/matchDemoTime.test.cjs). |
| Web — API/nút dùng lại | [competition.ts](../apps/web-client/src/api/competition.ts), [matchDemoTime.ts](../apps/web-client/src/api/matchDemoTime.ts), [tournamentDemoTime.ts](../apps/web-client/src/api/tournamentDemoTime.ts), [TournamentDemoTimeButton.tsx](../apps/web-client/src/components/TournamentDemoTimeButton.tsx), [demo-time.css](../apps/web-client/src/components/demo-time.css). |
| Web — giải và đăng ký | [App.tsx](../apps/web-client/src/App.tsx), [BtcTournamentWorkspace.tsx](../apps/web-client/src/components/BtcTournamentWorkspace.tsx), [TournamentWorkflowPanel.tsx](../apps/web-client/src/components/TournamentWorkflowPanel.tsx), [DrawDemoAllocationWorkspace.tsx](../apps/web-client/src/components/DrawDemoAllocationWorkspace.tsx), [PublicTournamentCompetitionPanel.tsx](../apps/web-client/src/components/PublicTournamentCompetitionPanel.tsx). |
| Web — thời hạn hồ sơ/live | [MatchAdministrationWorkspace.tsx](../apps/web-client/src/components/MatchAdministrationWorkspace.tsx), [MatchOperationsPanel.tsx](../apps/web-client/src/components/MatchOperationsPanel.tsx), [GuestHomePage.tsx](../apps/web-client/src/components/GuestHomePage.tsx), [LiveMatchCenterPanel.tsx](../apps/web-client/src/components/LiveMatchCenterPanel.tsx). |
| Web — portal trọng tài | [MatchDemoTimePanel.tsx](../apps/web-client/src/components/referee/MatchDemoTimePanel.tsx), [RefereeMatchDetailPage.tsx](../apps/web-client/src/components/referee/RefereeMatchDetailPage.tsx), [RefereePortal.tsx](../apps/web-client/src/components/referee/RefereePortal.tsx), [RefereeOperationPage.tsx](../apps/web-client/src/components/referee/RefereeOperationPage.tsx), [RefereeAfterMatchPanel.tsx](../apps/web-client/src/components/referee/RefereeAfterMatchPanel.tsx). |
| Báo cáo | [DEMO_TIME_SUPPORT.md](./DEMO_TIME_SUPPORT.md). Bằng chứng và công cụ kiểm tra tạm nằm trong thư mục local được Git/Docker bỏ qua; không chứa trong bản giao diện. |

Không sửa source Auth, Organization, Notification, Gateway hoặc shared state machine/thuật toán. Không reset, seed, tạo tài khoản/đội/giải/trận, thay đổi SMTP, khởi động đồng hồ trận hoặc công nhận kết quả trong nhiệm vụ này.

## Lịch sử — bật/tắt có chọn lọc — 29/11/2026 (đã được Prompt 3B supersede trong source)

- Mốc lập đội hình, chuẩn bị và giờ thi đấu có thể tắt khi đồng hồ còn NOT_STARTED và trận còn SCHEDULED/LINEUP_CONFIRMED. Người thao tác vẫn là trọng tài được phân công, có thẩm quyền FINALIZE.
- Khi mốc đã đạt bằng Demo, nút hiển thị Tắt. Tắt dùng API DISABLE hiện có, trả đồng hồ của riêng trận về thời gian thực, ghi lịch sử và phát sự kiện realtime. Ba mốc dùng chung một offset; đây không phải ba công tắc thời gian độc lập. Không sửa lịch, đội hình hoặc trạng thái trận.
- Bật lại bằng nút mốc tương ứng. Để chuẩn bị đội hình, dùng Đến mốc lập đội hình, gửi đội hình xong mới tiến đến chuẩn bị/giờ thi đấu.
- Hết hiệp, hết giờ nghỉ, hết hạn khiếu nại/kháng nghị và các mốc giải đấu tiếp tục là thao tác một chiều. Backend từ chối DISABLE sau khi trận đã bắt đầu hoặc kết thúc, kể cả gọi API trực tiếp.
- Kiểm tra local: web-client typecheck và Match build đạt; 20/20 test trong demoMilestones.test.cjs và matchDemoTime.test.cjs đạt. Test dùng bộ nhớ, không reset dữ liệu chính thức. Kết quả Docker/runtime được ghi bổ sung sau khi triển khai.
- Triển khai: Docker build và cập nhật đúng match-service, web-client thành công, không migration/seed/reset. Runtime dùng referee01: màn hình trước trận HUTECH Tình nguyện–HUTECH Ngoại ngữ hiển thị 3 mốc; màn hình trận đang thi đấu HUTECH Kinh tế–HUTECH Điện - Điện tử chỉ có Hết thời gian hiệp đấu, không có Tắt. Không bấm tiến/tắt để thay dữ liệu các giải khác. Bật–tắt–bật lại dương tính và chặn tắt sau trận đã kiểm chứng ở unit test, chưa bấm dương tính trên dữ liệu Docker trong lượt này. Đã trả phiên trình duyệt về đội trưởng player073.

### Kiểm tra gửi đội hình IUH — 29/11/2026

Trận 048260a7-a6ef-4342-9618-401d462241f1 (IUH Ngoại ngữ – IUH Cơ khí): tái hiện PUT trả 409 SQUAD_DEADLINE_PASSED khi Demo đã vượt hạn, trong khi UI giữ timestamp cũ do đang có chỉnh sửa chưa lưu. Sửa MatchSquadEditor: đồng hồ chạy theo anchor thời gian server, đồng bộ lại demoTime ngay cả khi giữ các lựa chọn đang sửa; không ghi đè cầu thủ hoặc revision của bản nháp.

Khi kiểm tra lại, Demo của trận đã tắt (revision 6). Gửi nguyên danh sách người dùng đang chọn bằng nút chính thức: HTTP 200, revision 1, SUBMITTED, 7 xuất phát và 11 dự bị, thủ môn Ngô Quốc An số 1. Đọc lại bằng tài khoản trọng tài được phân công: valid=true; reload giao diện trọng tài hiển thị đúng danh sách và chờ kiểm tra. Không bấm xác nhận trọng tài hoặc bắt đầu trận. IUH Cơ khí còn DRAFT, chưa gửi đội hình.
