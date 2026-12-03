# SÂN CỎ — Kết quả reset/khởi tạo dữ liệu chính thức

## Bổ sung D_E2E ngày 29/11/2026

Theo yêu cầu kiểm thử từ bước BTC duyệt đội, fixture D_E2E được dựng lại qua API trên Docker chính thức. Giải mới `c52e31d8-9641-41af-92f1-5e8e895c40e1` đang `OPEN_REGISTRATION`, có 8 hồ sơ `PENDING` và 144 lời mời `ACCEPTED`; roster lock và fixture trận đều bằng 0. Điều lệ công bố qua API: `GROUP_AND_KNOCKOUT`, 2 bảng `FIXED`/`BALANCED`, tối đa 4 đội/bảng, mỗi bảng 2 đội đi tiếp. Đội: team19, team20, team21, team31, team32, team37, team41, team45. Ngày giải 05/02–06/04/2027 theo giờ Việt Nam. Nút Demo `Hết hạn đăng ký` có `available=true`, `allowed=true` trên API của BTC06. Chưa bấm nút này trên giải mới, để người dùng tiếp tục kiểm thử.

Giải D_E2E cũ `20ae113e-fa47-4fdd-993c-e32941294131` đã ở `ROSTER_LOCKED` trước khi dựng lại; hồ sơ/roster/lời mời của riêng giải cũ được gỡ. Bảng lịch sử Demo có trigger **append-only**, nên không thể xóa giải cũ theo cách thông thường mà vẫn giữ audit; giải cũ được đổi tên thành fixture cũ qua API, giữ dấu vết thời gian và roster lock. Vì vậy hiện có **9 bản ghi giải**, trong đó một bản ghi là shell lịch sử cũ; các tổng số 8 giải/40 hồ sơ/720 roster ở báo cáo baseline bên dưới phản ánh lần khởi tạo trước, không phải snapshot hiện hành. Hai đội team41/team45 có hồ sơ `REJECTED`/`WITHDRAWN` ở A_OPEN; các hồ sơ ấy được giữ nguyên. Không reset database hoặc thay đổi giải khác. Chưa kiểm chứng bằng thao tác duyệt đội trên giao diện của giải mới.

Run 20261129022327350. Cập nhật 2026-11-29T05:22:22.089Z. Trạng thái: **KHỞI TẠO HOÀN TẤT — CÒN GIỚI HẠN KIỂM TRA PHÂN QUYỀN**. Báo cáo phân biệt dữ liệu đã khởi tạo, kiểm tra API/SQL, kiểm tra giao diện và các nhánh E2E chưa chạy.

## Sao lưu, reset và cấu hình

| Kiểm tra | Kết quả |
| --- | --- |
| Preflight | true |
| Bộ backup hoàn chỉnh | true |
| Reset 8 database chính thức | true |
| Digest schema / migration | fcc6cf31000a039817e895a2deb7a733ff4d2d7b17b5e969549b86998b2f1a58 |
| Số database ngoài phạm vi được giữ lại | 386 |
| Không còn backlog email chưa xác định | true |
| Khôi phục cấu hình runtime | true |
| Toàn bộ biến môi trường khớp snapshot gốc | true |
| Image ID gốc được giữ nguyên cho mọi service | false |
| Nguồn image thực tế đã đối soát theo hồ sơ khôi phục | true |
| Ứng dụng chính thức đang chạy | true |


| Tệp backup | Bytes | SHA256 |
| --- | --- | --- |
| postgres-cluster.tar.gz | 579994052 | 257f2725b47acb48f16628c13f9139e7556ba087128434de4ece4e59f64eea18 |
| redis-data.tar.gz | 16192 | c467684129931d4bbd89df448a6bceeda0820eac5e8e20771cdcbec26a32284a |
| sfl_auth.dump | 132940 | 4a153f468488c2aee4642f41def6480d2e1c5ef72bfe48f2d22f189905f9f283 |
| sfl_user.dump | 209775 | e70c7a00fcd2f0685d3bc7b58620d64cc3735c4023be3c5c052ee999b99b0054 |
| sfl_team.dump | 342944 | 022664f1c0ffcafdd6285859cb82147a2a952930b525879ba855b5426cfad0e1 |
| sfl_tournament.dump | 160051 | 0e96c72c53f7cc13ccdaa01250312e5983a88c064543051406ec4b8ed7bb33b9 |
| sfl_match.dump | 124042 | a9f7c57cd473b98fa09d2e7df262d0c0841c2af62365e89c88e86119e8be0d9a |
| sfl_scheduling.dump | 57421 | 0179f675975842d348006fa234a218c89c72181feab6dd36e5647e97784b3398 |
| sfl_discipline.dump | 29739 | ba2e37eca58d54327d470f681a6bbe37bed51fb878b157c78621fde689ec9a2b |
| sfl_notification.dump | 95669 | 8285a1e602be9385db2fd815ffd40a2f04f38f88f41da378c1483c85249ed58d |
| globals.private.sql | 661 | a4185b6a19e42c0c06e739360aa56e72370f2525a3666934149f58d93bf066c5 |


## Image runtime và quá trình khôi phục

Có 4 service phải đóng gói lại image từ filesystem của container đã dừng, vì Docker không còn metadata image gốc. Đây là trường hợp khôi phục được ghi nhận riêng: không được mô tả là toàn bộ image ID vẫn giống ban đầu. Việc đối soát đầy đủ biến môi trường và việc xác minh nguồn image là hai kiểm tra độc lập với sự bằng nhau của image ID.

| Service | Image ID gốc | Image ID bảo toàn | Container nguồn | Lý do / bằng chứng |
| --- | --- | --- | --- | --- |
| auth-service | sha256:15f2d0c9e94c962af39b654959037783bc49c5cfef354ce8d75f70ec06436fb2 | sha256:8328ed37a901de48d2abbc36eab4e7cf2620e74e503f2e4b664a1f1e6041504c | 73d24b5dbc57c76c9bf9e5707a3c6922f89db3f34e49708ad0b74ba81c8a1df3 | Original image metadata absent from Docker image store; preserved stopped container filesystem without changing application code.; không có cặp filesystem digest độc lập trong state |
| notification-service | sha256:41742ac384a1b48a1b55176896a9a883969bfc719d0a060b7816d4cc39431e11 | sha256:d3cefb9e0b3822e01bcf115a4dbd7b28c943ac530b77ce9f461882294f4ac321 | 05700aa9f1f6d1c0dd787c438987902e05396f97cd0332463fe1371a13cc8b51 | Original image metadata absent from Docker image store; preserved stopped container filesystem without changing application code.; không có cặp filesystem digest độc lập trong state |
| organization-service | sha256:8c7d38887a747313ed03f95ae23334bda65c5fca79eb7261636fc1d553eb6f44 | sha256:4890892598ddfe7040f0551621076342f7a7d59c3772b1c42701fba0ef5be31b | acf28946bb9ba3eb2088fad714db07db0f73f814e4454d026b03c7730810eeb3 | Original image registration absent; stopped container filesystem preserved before recreation without modifying application source.; không có cặp filesystem digest độc lập trong state |
| tournament-service | sha256:3fb6d144e7bacfec56e0960bda3b24d1e751d42e5422dd928b8ad6f80ecb8b36 | sha256:6e18c1e5ef41a31580f3913ac06561ff8b1209105a5bb7d9fe3bf3d97ac82d6f | 5c7623c4aec2859d774b60fb9354875b661de7f29bf9aa92e063542b3c936168 | Original image registration absent; stopped container filesystem preserved before recreation without modifying application source.; không có cặp filesystem digest độc lập trong state |


Các cờ kiểm tra trong bảng trên chỉ phản ánh bằng chứng đã lưu. Không có cặp filesystem digest thì không tự kết luận đã so sánh hash toàn bộ tệp ứng dụng. Không có thay đổi source nghiệp vụ nào được suy ra chỉ từ việc image đã được đóng gói lại.

### Lịch sử lỗi và khôi phục

<!-- OFFICIAL900_FAILURE_HISTORY_START -->
- Lỗi đã ghi nhận: [official900/verify] Observed manifest count groups: expected 4, observed 0
- Lịch sử trong state: Docker image registration absent for original Notification image; runtime container files preserved before recreation; no further reset.
- Lịch sử trong state: [official900/verify] Observed manifest count groups: expected 4, observed 0
- Sự cố image đã được ghi nhận: Docker không còn image gốc để tạo lại container; nguồn container và cặp image ID trước/sau được giữ trong bảng khôi phục. Đây là ngoại lệ có bằng chứng, không phải khôi phục nguyên vẹn mọi image ID.
- Lỗi đang lưu trong state: [official900/verify] Observed manifest count groups: expected 4, observed 0
- Lỗi đang lưu trong state: [official900/verify] Unexpected response for denied read /tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments: HTTP 502
<!-- OFFICIAL900_FAILURE_HISTORY_END -->

Lỗi của lần thử trước được giữ lại ở đây dù lần chạy tiếp tục thành công. Đọc trạng thái cuối, danh sách stage hoàn thành và các cờ khôi phục để phân biệt lỗi lịch sử với lỗi đang chặn. Kiểm tra archive/list/hash của backup chưa tương đương một lần thử restore.

## Dự kiến và thực tế

| Chỉ tiêu | Dự kiến | Thực tế |
| --- | --- | --- |
| institutions | 8 | 8 |
| accounts | 960 | 960 |
| players | 900 | 900 |
| activeMembers | 810 | 810 |
| historicalMembers | 90 | 90 |
| teams | 45 | 45 |
| admins | 2 | 2 |
| btc | 16 | 16 |
| captains | 42 | 42 |
| playingCaptains | 24 | 24 |
| referees | 12 | 12 |
| viewerOnly | 12 | 12 |
| tournaments | 8 | 8 |
| mainRegistrations | 40 | 40 |
| mainRosterRows | 720 | 720 |
| pendingRegistrations | 26 | 26 |
| approvedRegistrations | 14 | 14 |
| fixtures | 18 | 18 |
| groups | 4 | 4 |
| unassignedManualMatches | 1 | 1 |


## Kiểm tra truy cập ban đầu

| Nội dung | Kết quả |
| --- | --- |
| Đăng nhập bằng cookie thật | 956/960 thành công; 4 bị chặn đúng thiết kế |
| Thời điểm kiểm tra toàn bộ đăng nhập | 2026-11-29T04:54:31.199Z |
| Kiểm tra API/phạm vi hiện tại | 25/26 đạt; 1 vấn đề cần xử lý riêng |
| Kiểm tra cập nhật | 2026-11-29T04:57:59.861Z |
| Đã chạy E2E một giải | Chưa. Không start clock, ghi sự kiện, biên bản hoặc kết quả. |

### Vấn đề backend còn tồn tại

| Kiểm tra | Tài khoản / endpoint | Mong đợi | Thực tế |
| --- | --- | --- | --- |
| Foreign BTC cannot manage tournament | btc01: /tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments | 403/404 | 502 UPSTREAM_ERROR |

BTC ngoài phạm vi không nhận dữ liệu quản lý trong phép kiểm này, nhưng HTTP 502 không được tính là phản hồi phân quyền đúng. Source Match chỉ ánh xạ phản hồi 403 từ Tournament, còn nhánh 404 rơi vào lỗi upstream. Không sửa backend trong nhiệm vụ dữ liệu này. Endpoint chi tiết công khai đúng là `/matches/:id/live-state`; endpoint `/matches/:id` yêu cầu session. Phép kiểm gọi nhầm endpoint trước đây được giữ trong lịch sử, không tính là lỗi truy cập công khai hiện tại.

### Chuẩn hóa tài khoản kiểm thử âm

Tài khoản viewer12 ban đầu có accountStatus=ACTIVE nhưng isActive=false. Đã sửa qua API quản trị hiện có sang LOCKED/isActive=false, đọc lại thành công và kiểm đăng nhập trả 401. Manifest đã thêm kiểm tra ngăn kết hợp cờ trái hợp đồng quản trị. Số lượng tài khoản, vai trò và 4 trường hợp bị chặn không đổi; không reset hoặc thay đổi backend.

### Đối chiếu phạm vi danh bạ đội

| Actor | Số đội ở protected list | Chi tiết đội ngoài phạm vi | Trường cần xem xét chính sách |
| --- | --- | --- | --- |
| viewer01 | 45 | 403 | captainId, contactEmail, contactPhone |
| player182 | 45 | 403 | captainId, contactEmail, contactPhone |

Đã tái hiện khác biệt giữa danh sách protected và chi tiết: Player/Viewer đọc danh sách rộng có thông tin đại diện/liên hệ, trong khi chi tiết đội khác trả 403. API public riêng đã rút gọn các trường đó. Dữ liệu ở đây đều giả lập; cần quyết định chính sách và xử lý riêng trước khi kết luận phạm vi chia sẻ là phù hợp.

### Điều kiện bắt đầu trận mẫu tại thời điểm đọc

| Mẫu | Trạng thái | canPrepare | canStart | Giờ đã tới | Kết quả / sự kiện công khai |
| --- | --- | --- | --- | --- | --- |
| C_RR | LINEUP_CONFIRMED | true | true | true | Chưa có kết quả; 0 sự kiện |
| C_KO | LINEUP_CONFIRMED | true | true | true | Chưa có kết quả; 0 sự kiện |
| C_HYBRID | LINEUP_CONFIRMED | true | false | false | Chưa có kết quả; 0 sự kiện |

Có 2 mẫu đủ điều kiện bắt đầu tại thời điểm đọc; chưa gọi START_MATCH. Các mẫu chưa tới kickoff giữ nguyên điều kiện giờ thật, xem lịch ở bảng trận mẫu. Đội hình công khai vẫn trống ở thời điểm đọc; không suy ra tư cách đá chính/dự bị công khai chỉ từ roster hoặc lời mời.

### Giao diện chính thức đã mở

| Actor / tài khoản | Màn hình | Bằng chứng quan sát | Thời điểm |
| --- | --- | --- | --- |
| GUEST | http://localhost:5173/ | Public header has only home/tournaments/schedule/standings/teams/login/register; published B/D/A tournaments and school/team data load; no live match yet. | 2026-11-29T03:20:57Z |
| BTC / btc01@sanco.test | http://localhost:5173/btc?section=managedTournaments&manageTournament=a0657589-7cb1-4851-80b0-a77dc47fa560 | Own IUH tournament shows six PENDING applications. Opened first application modal:18 submitted players,18 confirmed,submitted history/details and review buttons available. No approve/reject/close action executed. Existing DEV/TEST registration control is visible; not used. | 2026-11-29T03:23:27Z |
| ADMIN / admin01@sanco.test | http://localhost:5173/admin?section=accounts | Account manager displays960 accounts, role/status/school filters and pagination1/96.8school options and designed blocked/inactive/unverified fixtures visible. No account mutation performed. Quan sát tại thời điểm mở màn hình ban đầu. Kết hợp cờ của viewer12 sau đó đã được chuẩn hóa qua API quản trị; xem accountStateRepair. Không coi quan sát cũ là lỗi UI hiện tại. | 2026-11-29T03:26:00Z |
| TEAM_CAPTAIN / player235@sanco.test | http://localhost:5173/team?section=myTeams | Playing Captain dashboard shows2managed teams; MyTeams selector listsHUTECH Xây dựng/HUTECH Tình nguyện; six team tabs and independent member/roster/lineup explanation visible. | 2026-11-29T03:27:00Z |
| PLAYER (multi-role) / player235@sanco.test | http://localhost:5173/player | Switch fromCaptain toPlayer succeeds; dashboard shows1membership instead of2managed teams; tournament invitation accepted but team applicationstillpending beforeCexpiry. Role request menu retained. | 2026-11-29T03:27:00Z |
| VIEWER / viewer01@sanco.test | http://localhost:5173/viewer | Viewer sports homepage shows8published tournaments andpublicteams; sidebar containspubliclookup, role request, notifications/account only; no management controls. | 2026-11-29T03:28:00Z |
| PLAYER / player182@sanco.test | http://localhost:5173/player?section=playerSchedule | Pure Player hasnoCaptainrole option; personal schedule grouped by ownHUTECHtournament anddates,3own-teamfixtures. Explicitly separates confirmed invitation, approvedregistration, unpublished lineup, live/on-field/officialresult; no teammanagement controls. | 2026-11-29T03:31:00Z |
| REFEREE / referee01@sanco.test | http://localhost:5173/referee | Referee portal shows5actual assignments in C_RR, one ready fixture at10:51, dutyREFEREE+finalauthority, published schedule and in-appassignmentnotifications. No match operation action performed. | 2026-11-29T03:46:50Z |
| REFEREE (assigned detail) / referee01@sanco.test | http://localhost:5173/referee/assignments/46a0b576-4159-4be0-96a8-c7612e2b5606 | Assigned detail displays2-personcrew, finalauthority, publishedVFF7rule35min/half, both submitted/reviewed squads7starters11subs, ready status and operation entry. No clock action. UI labels approved review note as 'Nội dung cần điều chỉnh'; recorded for later UI task, not fixed. | 2026-11-29T03:48:00Z |

Đây là kiểm tra đăng nhập, điều hướng và đọc dữ liệu ban đầu. Không có thao tác duyệt hồ sơ nhóm B/D, phân công trận dành riêng hoặc điều hành trận qua giao diện. Không chứng nhận toàn bộ tab/form/modal, responsive hay SMTP inbox từ những lần mở màn hình này.

### Truy cập hệ thống sau khôi phục

| Cổng | HTTP |
| --- | --- |
| 5173 | 200 |
| 8080 | 200 |
| 3001 | 200 |
| 3003 | 200 |
| 3004 | 200 |
| 3005 | 200 |
| 3006 | 200 |

### Đối soát CSV

| Kiểm tra | Giá trị |
| --- | --- |
| accountRows | 960 |
| accountColumns | 9 |
| distinctAccountIds | 960 |
| distinctEmails | 960 |
| playerRows | 900 |
| playerColumns | 12 |
| distinctPlayerIds | 900 |
| distinctPlayerUserIds | 900 |
| distinctStudentIds | 900 |
| activeMemberships | 810 |
| historicalMemberships | 90 |
| missingTeamNames | 0 |
| sensitiveHeaders | 0 |

CSV dùng UTF-8 và giữ định danh dạng văn bản. Không tạo workbook/formula hoặc tuyên bố đã kiểm tra giao diện Excel.



Chi tiết bất biến, API, đăng nhập và phân quyền được lưu trong state riêng. Nội dung sau chỉ chứa kết quả kiểm tra, không bao gồm mật khẩu hoặc biến môi trường bí mật.

<details>
<summary>Xem kết quả kiểm tra chi tiết</summary>

```json
{
  "counts": {
    "institutions": 8,
    "accounts": 960,
    "players": 900,
    "activeMembers": 810,
    "historicalMembers": 90,
    "teams": 45,
    "admins": 2,
    "btc": 16,
    "captains": 42,
    "playingCaptains": 24,
    "referees": 12,
    "viewerOnly": 12,
    "tournaments": 8,
    "mainRegistrations": 40,
    "mainRosterRows": 720,
    "pendingRegistrations": 26,
    "approvedRegistrations": 14,
    "fixtures": 18,
    "groups": 4,
    "unassignedManualMatches": 1
  },
  "initialData": {
    "verifiedAt": "2026-11-29T03:44:07.160Z",
    "scope": "database invariants, completed initial seed",
    "accounts": 960,
    "roleCounts": {
      "ADMIN": 2,
      "BTC": 16,
      "TEAM_CAPTAIN": 42,
      "PLAYER": 900,
      "REFEREE": 12,
      "VIEWER": 960
    },
    "players": 900,
    "activeMemberships": 810,
    "historicalMemberships": 90,
    "schools": 8,
    "teams": 45,
    "tournaments": 8,
    "mainRegistrations": 40,
    "scenarioRegistrations": 3,
    "mainRosterRows": 720,
    "mainActiveClaims": 720,
    "approvedParticipationRows": 252,
    "fixtures": 18,
    "schedules": 18,
    "refereePublications": 17,
    "publishedDrawGroups": 4,
    "publishedDrawVersions": 3,
    "drawGroupScope": "One round-robin pool, one knockout branch and two hybrid pools in published draw versions",
    "refereeAssignmentSlots": 31,
    "reservedManualMatch": "6e94446e-9ce2-4077-997c-fe80133615c9",
    "preparedMatchSamples": 3,
    "backendLogicCoverage": "NOT an end-to-end certification"
  },
  "browserInitialChecks": [
    {
      "actor": "GUEST",
      "url": "http://localhost:5173/",
      "observed": "Public header has only home/tournaments/schedule/standings/teams/login/register; published B/D/A tournaments and school/team data load; no live match yet.",
      "scope": "Browser DOM, initial read",
      "time": "2026-11-29T03:20:57Z"
    },
    {
      "actor": "BTC",
      "account": "btc01@sanco.test",
      "url": "http://localhost:5173/btc?section=managedTournaments&manageTournament=a0657589-7cb1-4851-80b0-a77dc47fa560",
      "observed": "Own IUH tournament shows six PENDING applications. Opened first application modal:18 submitted players,18 confirmed,submitted history/details and review buttons available. No approve/reject/close action executed.",
      "scope": "Browser UI login/navigation/modal read",
      "time": "2026-11-29T03:23:27Z",
      "note": "Existing DEV/TEST registration control is visible; not used."
    },
    {
      "actor": "ADMIN",
      "account": "admin01@sanco.test",
      "url": "http://localhost:5173/admin?section=accounts",
      "observed": "Account manager displays960 accounts, role/status/school filters and pagination1/96.8school options and designed blocked/inactive/unverified fixtures visible. No account mutation performed.",
      "scope": "Browser UI login and account list read",
      "time": "2026-11-29T03:26:00Z",
      "note": "Quan sát tại thời điểm mở màn hình ban đầu. Kết hợp cờ của viewer12 sau đó đã được chuẩn hóa qua API quản trị; xem accountStateRepair. Không coi quan sát cũ là lỗi UI hiện tại."
    },
    {
      "actor": "TEAM_CAPTAIN",
      "account": "player235@sanco.test",
      "url": "http://localhost:5173/team?section=myTeams",
      "observed": "Playing Captain dashboard shows2managed teams; MyTeams selector listsHUTECH Xây dựng/HUTECH Tình nguyện; six team tabs and independent member/roster/lineup explanation visible.",
      "scope": "Browser login/navigation and selector read",
      "time": "2026-11-29T03:27:00Z"
    },
    {
      "actor": "PLAYER (multi-role)",
      "account": "player235@sanco.test",
      "url": "http://localhost:5173/player",
      "observed": "Switch fromCaptain toPlayer succeeds; dashboard shows1membership instead of2managed teams; tournament invitation accepted but team applicationstillpending beforeCexpiry. Role request menu retained.",
      "scope": "Browser role selector/navigation read",
      "time": "2026-11-29T03:27:00Z"
    },
    {
      "actor": "VIEWER",
      "account": "viewer01@sanco.test",
      "url": "http://localhost:5173/viewer",
      "observed": "Viewer sports homepage shows8published tournaments andpublicteams; sidebar containspubliclookup, role request, notifications/account only; no management controls.",
      "scope": "Browser UI login and homepage read",
      "time": "2026-11-29T03:28:00Z"
    },
    {
      "actor": "PLAYER",
      "account": "player182@sanco.test",
      "url": "http://localhost:5173/player?section=playerSchedule",
      "observed": "Pure Player hasnoCaptainrole option; personal schedule grouped by ownHUTECHtournament anddates,3own-teamfixtures. Explicitly separates confirmed invitation, approvedregistration, unpublished lineup, live/on-field/officialresult; no teammanagement controls.",
      "scope": "Browser login and scoped schedule read",
      "time": "2026-11-29T03:31:00Z"
    },
    {
      "actor": "REFEREE",
      "account": "referee01@sanco.test",
      "url": "http://localhost:5173/referee",
      "observed": "Referee portal shows5actual assignments in C_RR, one ready fixture at10:51, dutyREFEREE+finalauthority, published schedule and in-appassignmentnotifications. No match operation action performed.",
      "scope": "Browser UI login and assignment dashboard read after original runtime restoration",
      "time": "2026-11-29T03:46:50Z"
    },
    {
      "actor": "REFEREE (assigned detail)",
      "account": "referee01@sanco.test",
      "url": "http://localhost:5173/referee/assignments/46a0b576-4159-4be0-96a8-c7612e2b5606",
      "observed": "Assigned detail displays2-personcrew, finalauthority, publishedVFF7rule35min/half, both submitted/reviewed squads7starters11subs, ready status and operation entry. No clock action. UI labels approved review note as 'Nội dung cần điều chỉnh'; recorded for later UI task, not fixed.",
      "scope": "Browser assigned-match detail read after SMTP/auth restore",
      "time": "2026-11-29T03:48:00Z"
    }
  ],
  "sourcePreservation": {
    "checkedFilesBeforeLegacyRetirement": 831,
    "bytes": 15777067,
    "sha256": "28eaab47beb05410b6af1c27e6dbaa34450871b6725fbe19c916596e8670954e",
    "scope": "Existing apps/services/packages/source/config and previous UI documentation unchanged. Seven legacy wrappers were subsequently guarded by the authorized seed-consolidation task; backend seed source and Compose unchanged."
  },
  "runtimeAccess": {
    "verifiedAt": "2026-11-29T04:57:57.377Z",
    "scope": "HTTP login/session and read-only access checks",
    "testedAccounts": 960,
    "successfulLogins": 956,
    "intentionallyBlockedLogins": 4,
    "loginResults": [
      {
        "key": "player001",
        "result": "LOGIN_OK"
      },
      {
        "key": "player002",
        "result": "LOGIN_OK"
      },
      {
        "key": "player003",
        "result": "LOGIN_OK"
      },
      {
        "key": "player004",
        "result": "LOGIN_OK"
      },
      {
        "key": "player005",
        "result": "LOGIN_OK"
      },
      {
        "key": "player006",
        "result": "LOGIN_OK"
      },
      {
        "key": "player007",
        "result": "LOGIN_OK"
      },
      {
        "key": "player008",
        "result": "LOGIN_OK"
      },
      {
        "key": "player009",
        "result": "LOGIN_OK"
      },
      {
        "key": "player010",
        "result": "LOGIN_OK"
      },
      {
        "key": "player011",
        "result": "LOGIN_OK"
      },
      {
        "key": "player012",
        "result": "LOGIN_OK"
      },
      {
        "key": "player013",
        "result": "LOGIN_OK"
      },
      {
        "key": "player014",
        "result": "LOGIN_OK"
      },
      {
        "key": "player015",
        "result": "LOGIN_OK"
      },
      {
        "key": "player016",
        "result": "LOGIN_OK"
      },
      {
        "key": "player017",
        "result": "LOGIN_OK"
      },
      {
        "key": "player018",
        "result": "LOGIN_OK"
      },
      {
        "key": "player019",
        "result": "LOGIN_OK"
      },
      {
        "key": "player020",
        "result": "LOGIN_OK"
      },
      {
        "key": "player021",
        "result": "LOGIN_OK"
      },
      {
        "key": "player022",
        "result": "LOGIN_OK"
      },
      {
        "key": "player023",
        "result": "LOGIN_OK"
      },
      {
        "key": "player024",
        "result": "LOGIN_OK"
      },
      {
        "key": "player025",
        "result": "LOGIN_OK"
      },
      {
        "key": "player026",
        "result": "LOGIN_OK"
      },
      {
        "key": "player027",
        "result": "LOGIN_OK"
      },
      {
        "key": "player028",
        "result": "LOGIN_OK"
      },
      {
        "key": "player029",
        "result": "LOGIN_OK"
      },
      {
        "key": "player030",
        "result": "LOGIN_OK"
      },
      {
        "key": "player031",
        "result": "LOGIN_OK"
      },
      {
        "key": "player032",
        "result": "LOGIN_OK"
      },
      {
        "key": "player033",
        "result": "LOGIN_OK"
      },
      {
        "key": "player034",
        "result": "LOGIN_OK"
      },
      {
        "key": "player035",
        "result": "LOGIN_OK"
      },
      {
        "key": "player036",
        "result": "LOGIN_OK"
      },
      {
        "key": "player037",
        "result": "LOGIN_OK"
      },
      {
        "key": "player038",
        "result": "LOGIN_OK"
      },
      {
        "key": "player039",
        "result": "LOGIN_OK"
      },
      {
        "key": "player040",
        "result": "LOGIN_OK"
      },
      {
        "key": "player041",
        "result": "LOGIN_OK"
      },
      {
        "key": "player042",
        "result": "LOGIN_OK"
      },
      {
        "key": "player043",
        "result": "LOGIN_OK"
      },
      {
        "key": "player044",
        "result": "LOGIN_OK"
      },
      {
        "key": "player045",
        "result": "LOGIN_OK"
      },
      {
        "key": "player046",
        "result": "LOGIN_OK"
      },
      {
        "key": "player047",
        "result": "LOGIN_OK"
      },
      {
        "key": "player048",
        "result": "LOGIN_OK"
      },
      {
        "key": "player049",
        "result": "LOGIN_OK"
      },
      {
        "key": "player050",
        "result": "LOGIN_OK"
      },
      {
        "key": "player051",
        "result": "LOGIN_OK"
      },
      {
        "key": "player052",
        "result": "LOGIN_OK"
      },
      {
        "key": "player053",
        "result": "LOGIN_OK"
      },
      {
        "key": "player054",
        "result": "LOGIN_OK"
      },
      {
        "key": "player055",
        "result": "LOGIN_OK"
      },
      {
        "key": "player056",
        "result": "LOGIN_OK"
      },
      {
        "key": "player057",
        "result": "LOGIN_OK"
      },
      {
        "key": "player058",
        "result": "LOGIN_OK"
      },
      {
        "key": "player059",
        "result": "LOGIN_OK"
      },
      {
        "key": "player060",
        "result": "LOGIN_OK"
      },
      {
        "key": "player061",
        "result": "LOGIN_OK"
      },
      {
        "key": "player062",
        "result": "LOGIN_OK"
      },
      {
        "key": "player063",
        "result": "LOGIN_OK"
      },
      {
        "key": "player064",
        "result": "LOGIN_OK"
      },
      {
        "key": "player065",
        "result": "LOGIN_OK"
      },
      {
        "key": "player066",
        "result": "LOGIN_OK"
      },
      {
        "key": "player067",
        "result": "LOGIN_OK"
      },
      {
        "key": "player068",
        "result": "LOGIN_OK"
      },
      {
        "key": "player069",
        "result": "LOGIN_OK"
      },
      {
        "key": "player070",
        "result": "LOGIN_OK"
      },
      {
        "key": "player071",
        "result": "LOGIN_OK"
      },
      {
        "key": "player072",
        "result": "LOGIN_OK"
      },
      {
        "key": "player073",
        "result": "LOGIN_OK"
      },
      {
        "key": "player074",
        "result": "LOGIN_OK"
      },
      {
        "key": "player075",
        "result": "LOGIN_OK"
      },
      {
        "key": "player076",
        "result": "LOGIN_OK"
      },
      {
        "key": "player077",
        "result": "LOGIN_OK"
      },
      {
        "key": "player078",
        "result": "LOGIN_OK"
      },
      {
        "key": "player079",
        "result": "LOGIN_OK"
      },
      {
        "key": "player080",
        "result": "LOGIN_OK"
      },
      {
        "key": "player081",
        "result": "LOGIN_OK"
      },
      {
        "key": "player082",
        "result": "LOGIN_OK"
      },
      {
        "key": "player083",
        "result": "LOGIN_OK"
      },
      {
        "key": "player084",
        "result": "LOGIN_OK"
      },
      {
        "key": "player085",
        "result": "LOGIN_OK"
      },
      {
        "key": "player086",
        "result": "LOGIN_OK"
      },
      {
        "key": "player087",
        "result": "LOGIN_OK"
      },
      {
        "key": "player088",
        "result": "LOGIN_OK"
      },
      {
        "key": "player089",
        "result": "LOGIN_OK"
      },
      {
        "key": "player090",
        "result": "LOGIN_OK"
      },
      {
        "key": "player091",
        "result": "LOGIN_OK"
      },
      {
        "key": "player092",
        "result": "LOGIN_OK"
      },
      {
        "key": "player093",
        "result": "LOGIN_OK"
      },
      {
        "key": "player094",
        "result": "LOGIN_OK"
      },
      {
        "key": "player095",
        "result": "LOGIN_OK"
      },
      {
        "key": "player096",
        "result": "LOGIN_OK"
      },
      {
        "key": "player097",
        "result": "LOGIN_OK"
      },
      {
        "key": "player098",
        "result": "LOGIN_OK"
      },
      {
        "key": "player099",
        "result": "LOGIN_OK"
      },
      {
        "key": "player100",
        "result": "LOGIN_OK"
      },
      {
        "key": "player101",
        "result": "LOGIN_OK"
      },
      {
        "key": "player102",
        "result": "LOGIN_OK"
      },
      {
        "key": "player103",
        "result": "LOGIN_OK"
      },
      {
        "key": "player104",
        "result": "LOGIN_OK"
      },
      {
        "key": "player105",
        "result": "LOGIN_OK"
      },
      {
        "key": "player106",
        "result": "LOGIN_OK"
      },
      {
        "key": "player107",
        "result": "LOGIN_OK"
      },
      {
        "key": "player108",
        "result": "LOGIN_OK"
      },
      {
        "key": "player109",
        "result": "LOGIN_OK"
      },
      {
        "key": "player110",
        "result": "LOGIN_OK"
      },
      {
        "key": "player111",
        "result": "LOGIN_OK"
      },
      {
        "key": "player112",
        "result": "LOGIN_OK"
      },
      {
        "key": "player113",
        "result": "LOGIN_OK"
      },
      {
        "key": "player114",
        "result": "LOGIN_OK"
      },
      {
        "key": "player115",
        "result": "LOGIN_OK"
      },
      {
        "key": "player116",
        "result": "LOGIN_OK"
      },
      {
        "key": "player117",
        "result": "LOGIN_OK"
      },
      {
        "key": "player118",
        "result": "LOGIN_OK"
      },
      {
        "key": "player119",
        "result": "LOGIN_OK"
      },
      {
        "key": "player120",
        "result": "LOGIN_OK"
      },
      {
        "key": "player121",
        "result": "LOGIN_OK"
      },
      {
        "key": "player122",
        "result": "LOGIN_OK"
      },
      {
        "key": "player123",
        "result": "LOGIN_OK"
      },
      {
        "key": "player124",
        "result": "LOGIN_OK"
      },
      {
        "key": "player125",
        "result": "LOGIN_OK"
      },
      {
        "key": "player126",
        "result": "LOGIN_OK"
      },
      {
        "key": "player127",
        "result": "LOGIN_OK"
      },
      {
        "key": "player128",
        "result": "LOGIN_OK"
      },
      {
        "key": "player129",
        "result": "LOGIN_OK"
      },
      {
        "key": "player130",
        "result": "LOGIN_OK"
      },
      {
        "key": "player131",
        "result": "LOGIN_OK"
      },
      {
        "key": "player132",
        "result": "LOGIN_OK"
      },
      {
        "key": "player133",
        "result": "LOGIN_OK"
      },
      {
        "key": "player134",
        "result": "LOGIN_OK"
      },
      {
        "key": "player135",
        "result": "LOGIN_OK"
      },
      {
        "key": "player136",
        "result": "LOGIN_OK"
      },
      {
        "key": "player137",
        "result": "LOGIN_OK"
      },
      {
        "key": "player138",
        "result": "LOGIN_OK"
      },
      {
        "key": "player139",
        "result": "LOGIN_OK"
      },
      {
        "key": "player140",
        "result": "LOGIN_OK"
      },
      {
        "key": "player141",
        "result": "LOGIN_OK"
      },
      {
        "key": "player142",
        "result": "LOGIN_OK"
      },
      {
        "key": "player143",
        "result": "LOGIN_OK"
      },
      {
        "key": "player144",
        "result": "LOGIN_OK"
      },
      {
        "key": "player145",
        "result": "LOGIN_OK"
      },
      {
        "key": "player146",
        "result": "LOGIN_OK"
      },
      {
        "key": "player147",
        "result": "LOGIN_OK"
      },
      {
        "key": "player148",
        "result": "LOGIN_OK"
      },
      {
        "key": "player149",
        "result": "LOGIN_OK"
      },
      {
        "key": "player150",
        "result": "LOGIN_OK"
      },
      {
        "key": "player151",
        "result": "LOGIN_OK"
      },
      {
        "key": "player152",
        "result": "LOGIN_OK"
      },
      {
        "key": "player153",
        "result": "LOGIN_OK"
      },
      {
        "key": "player154",
        "result": "LOGIN_OK"
      },
      {
        "key": "player155",
        "result": "LOGIN_OK"
      },
      {
        "key": "player156",
        "result": "LOGIN_OK"
      },
      {
        "key": "player157",
        "result": "LOGIN_OK"
      },
      {
        "key": "player158",
        "result": "LOGIN_OK"
      },
      {
        "key": "player159",
        "result": "LOGIN_OK"
      },
      {
        "key": "player160",
        "result": "LOGIN_OK"
      },
      {
        "key": "player161",
        "result": "LOGIN_OK"
      },
      {
        "key": "player162",
        "result": "LOGIN_OK"
      },
      {
        "key": "player163",
        "result": "LOGIN_OK"
      },
      {
        "key": "player164",
        "result": "LOGIN_OK"
      },
      {
        "key": "player165",
        "result": "LOGIN_OK"
      },
      {
        "key": "player166",
        "result": "LOGIN_OK"
      },
      {
        "key": "player167",
        "result": "LOGIN_OK"
      },
      {
        "key": "player168",
        "result": "LOGIN_OK"
      },
      {
        "key": "player169",
        "result": "LOGIN_OK"
      },
      {
        "key": "player170",
        "result": "LOGIN_OK"
      },
      {
        "key": "player171",
        "result": "LOGIN_OK"
      },
      {
        "key": "player172",
        "result": "LOGIN_OK"
      },
      {
        "key": "player173",
        "result": "LOGIN_OK"
      },
      {
        "key": "player174",
        "result": "LOGIN_OK"
      },
      {
        "key": "player175",
        "result": "LOGIN_OK"
      },
      {
        "key": "player176",
        "result": "LOGIN_OK"
      },
      {
        "key": "player177",
        "result": "LOGIN_OK"
      },
      {
        "key": "player178",
        "result": "LOGIN_OK"
      },
      {
        "key": "player179",
        "result": "LOGIN_OK"
      },
      {
        "key": "player180",
        "result": "LOGIN_OK"
      },
      {
        "key": "player181",
        "result": "LOGIN_OK"
      },
      {
        "key": "player182",
        "result": "LOGIN_OK"
      },
      {
        "key": "player183",
        "result": "LOGIN_OK"
      },
      {
        "key": "player184",
        "result": "LOGIN_OK"
      },
      {
        "key": "player185",
        "result": "LOGIN_OK"
      },
      {
        "key": "player186",
        "result": "LOGIN_OK"
      },
      {
        "key": "player187",
        "result": "LOGIN_OK"
      },
      {
        "key": "player188",
        "result": "LOGIN_OK"
      },
      {
        "key": "player189",
        "result": "LOGIN_OK"
      },
      {
        "key": "player190",
        "result": "LOGIN_OK"
      },
      {
        "key": "player191",
        "result": "LOGIN_OK"
      },
      {
        "key": "player192",
        "result": "LOGIN_OK"
      },
      {
        "key": "player193",
        "result": "LOGIN_OK"
      },
      {
        "key": "player194",
        "result": "LOGIN_OK"
      },
      {
        "key": "player195",
        "result": "LOGIN_OK"
      },
      {
        "key": "player196",
        "result": "LOGIN_OK"
      },
      {
        "key": "player197",
        "result": "LOGIN_OK"
      },
      {
        "key": "player198",
        "result": "LOGIN_OK"
      },
      {
        "key": "player199",
        "result": "LOGIN_OK"
      },
      {
        "key": "player200",
        "result": "LOGIN_OK"
      },
      {
        "key": "player201",
        "result": "LOGIN_OK"
      },
      {
        "key": "player202",
        "result": "LOGIN_OK"
      },
      {
        "key": "player203",
        "result": "LOGIN_OK"
      },
      {
        "key": "player204",
        "result": "LOGIN_OK"
      },
      {
        "key": "player205",
        "result": "LOGIN_OK"
      },
      {
        "key": "player206",
        "result": "LOGIN_OK"
      },
      {
        "key": "player207",
        "result": "LOGIN_OK"
      },
      {
        "key": "player208",
        "result": "LOGIN_OK"
      },
      {
        "key": "player209",
        "result": "LOGIN_OK"
      },
      {
        "key": "player210",
        "result": "LOGIN_OK"
      },
      {
        "key": "player211",
        "result": "LOGIN_OK"
      },
      {
        "key": "player212",
        "result": "LOGIN_OK"
      },
      {
        "key": "player213",
        "result": "LOGIN_OK"
      },
      {
        "key": "player214",
        "result": "LOGIN_OK"
      },
      {
        "key": "player215",
        "result": "LOGIN_OK"
      },
      {
        "key": "player216",
        "result": "LOGIN_OK"
      },
      {
        "key": "player217",
        "result": "LOGIN_OK"
      },
      {
        "key": "player218",
        "result": "LOGIN_OK"
      },
      {
        "key": "player219",
        "result": "LOGIN_OK"
      },
      {
        "key": "player220",
        "result": "LOGIN_OK"
      },
      {
        "key": "player221",
        "result": "LOGIN_OK"
      },
      {
        "key": "player222",
        "result": "LOGIN_OK"
      },
      {
        "key": "player223",
        "result": "LOGIN_OK"
      },
      {
        "key": "player224",
        "result": "LOGIN_OK"
      },
      {
        "key": "player225",
        "result": "LOGIN_OK"
      },
      {
        "key": "player226",
        "result": "LOGIN_OK"
      },
      {
        "key": "player227",
        "result": "LOGIN_OK"
      },
      {
        "key": "player228",
        "result": "LOGIN_OK"
      },
      {
        "key": "player229",
        "result": "LOGIN_OK"
      },
      {
        "key": "player230",
        "result": "LOGIN_OK"
      },
      {
        "key": "player231",
        "result": "LOGIN_OK"
      },
      {
        "key": "player232",
        "result": "LOGIN_OK"
      },
      {
        "key": "player233",
        "result": "LOGIN_OK"
      },
      {
        "key": "player234",
        "result": "LOGIN_OK"
      },
      {
        "key": "player235",
        "result": "LOGIN_OK"
      },
      {
        "key": "player236",
        "result": "LOGIN_OK"
      },
      {
        "key": "player237",
        "result": "LOGIN_OK"
      },
      {
        "key": "player238",
        "result": "LOGIN_OK"
      },
      {
        "key": "player239",
        "result": "LOGIN_OK"
      },
      {
        "key": "player240",
        "result": "LOGIN_OK"
      },
      {
        "key": "player241",
        "result": "LOGIN_OK"
      },
      {
        "key": "player242",
        "result": "LOGIN_OK"
      },
      {
        "key": "player243",
        "result": "LOGIN_OK"
      },
      {
        "key": "player244",
        "result": "LOGIN_OK"
      },
      {
        "key": "player245",
        "result": "LOGIN_OK"
      },
      {
        "key": "player246",
        "result": "LOGIN_OK"
      },
      {
        "key": "player247",
        "result": "LOGIN_OK"
      },
      {
        "key": "player248",
        "result": "LOGIN_OK"
      },
      {
        "key": "player249",
        "result": "LOGIN_OK"
      },
      {
        "key": "player250",
        "result": "LOGIN_OK"
      },
      {
        "key": "player251",
        "result": "LOGIN_OK"
      },
      {
        "key": "player252",
        "result": "LOGIN_OK"
      },
      {
        "key": "player253",
        "result": "LOGIN_OK"
      },
      {
        "key": "player254",
        "result": "LOGIN_OK"
      },
      {
        "key": "player255",
        "result": "LOGIN_OK"
      },
      {
        "key": "player256",
        "result": "LOGIN_OK"
      },
      {
        "key": "player257",
        "result": "LOGIN_OK"
      },
      {
        "key": "player258",
        "result": "LOGIN_OK"
      },
      {
        "key": "player259",
        "result": "LOGIN_OK"
      },
      {
        "key": "player260",
        "result": "LOGIN_OK"
      },
      {
        "key": "player261",
        "result": "LOGIN_OK"
      },
      {
        "key": "player262",
        "result": "LOGIN_OK"
      },
      {
        "key": "player263",
        "result": "LOGIN_OK"
      },
      {
        "key": "player264",
        "result": "LOGIN_OK"
      },
      {
        "key": "player265",
        "result": "LOGIN_OK"
      },
      {
        "key": "player266",
        "result": "LOGIN_OK"
      },
      {
        "key": "player267",
        "result": "LOGIN_OK"
      },
      {
        "key": "player268",
        "result": "LOGIN_OK"
      },
      {
        "key": "player269",
        "result": "LOGIN_OK"
      },
      {
        "key": "player270",
        "result": "LOGIN_OK"
      },
      {
        "key": "player271",
        "result": "LOGIN_OK"
      },
      {
        "key": "player272",
        "result": "LOGIN_OK"
      },
      {
        "key": "player273",
        "result": "LOGIN_OK"
      },
      {
        "key": "player274",
        "result": "LOGIN_OK"
      },
      {
        "key": "player275",
        "result": "LOGIN_OK"
      },
      {
        "key": "player276",
        "result": "LOGIN_OK"
      },
      {
        "key": "player277",
        "result": "LOGIN_OK"
      },
      {
        "key": "player278",
        "result": "LOGIN_OK"
      },
      {
        "key": "player279",
        "result": "LOGIN_OK"
      },
      {
        "key": "player280",
        "result": "LOGIN_OK"
      },
      {
        "key": "player281",
        "result": "LOGIN_OK"
      },
      {
        "key": "player282",
        "result": "LOGIN_OK"
      },
      {
        "key": "player283",
        "result": "LOGIN_OK"
      },
      {
        "key": "player284",
        "result": "LOGIN_OK"
      },
      {
        "key": "player285",
        "result": "LOGIN_OK"
      },
      {
        "key": "player286",
        "result": "LOGIN_OK"
      },
      {
        "key": "player287",
        "result": "LOGIN_OK"
      },
      {
        "key": "player288",
        "result": "LOGIN_OK"
      },
      {
        "key": "player289",
        "result": "LOGIN_OK"
      },
      {
        "key": "player290",
        "result": "LOGIN_OK"
      },
      {
        "key": "player291",
        "result": "LOGIN_OK"
      },
      {
        "key": "player292",
        "result": "LOGIN_OK"
      },
      {
        "key": "player293",
        "result": "LOGIN_OK"
      },
      {
        "key": "player294",
        "result": "LOGIN_OK"
      },
      {
        "key": "player295",
        "result": "LOGIN_OK"
      },
      {
        "key": "player296",
        "result": "LOGIN_OK"
      },
      {
        "key": "player297",
        "result": "LOGIN_OK"
      },
      {
        "key": "player298",
        "result": "LOGIN_OK"
      },
      {
        "key": "player299",
        "result": "LOGIN_OK"
      },
      {
        "key": "player300",
        "result": "LOGIN_OK"
      },
      {
        "key": "player301",
        "result": "LOGIN_OK"
      },
      {
        "key": "player302",
        "result": "LOGIN_OK"
      },
      {
        "key": "player303",
        "result": "LOGIN_OK"
      },
      {
        "key": "player304",
        "result": "LOGIN_OK"
      },
      {
        "key": "player305",
        "result": "LOGIN_OK"
      },
      {
        "key": "player306",
        "result": "LOGIN_OK"
      },
      {
        "key": "player307",
        "result": "LOGIN_OK"
      },
      {
        "key": "player308",
        "result": "LOGIN_OK"
      },
      {
        "key": "player309",
        "result": "LOGIN_OK"
      },
      {
        "key": "player310",
        "result": "LOGIN_OK"
      },
      {
        "key": "player311",
        "result": "LOGIN_OK"
      },
      {
        "key": "player312",
        "result": "LOGIN_OK"
      },
      {
        "key": "player313",
        "result": "LOGIN_OK"
      },
      {
        "key": "player314",
        "result": "LOGIN_OK"
      },
      {
        "key": "player315",
        "result": "LOGIN_OK"
      },
      {
        "key": "player316",
        "result": "LOGIN_OK"
      },
      {
        "key": "player317",
        "result": "LOGIN_OK"
      },
      {
        "key": "player318",
        "result": "LOGIN_OK"
      },
      {
        "key": "player319",
        "result": "LOGIN_OK"
      },
      {
        "key": "player320",
        "result": "LOGIN_OK"
      },
      {
        "key": "player321",
        "result": "LOGIN_OK"
      },
      {
        "key": "player322",
        "result": "LOGIN_OK"
      },
      {
        "key": "player323",
        "result": "LOGIN_OK"
      },
      {
        "key": "player324",
        "result": "LOGIN_OK"
      },
      {
        "key": "player325",
        "result": "LOGIN_OK"
      },
      {
        "key": "player326",
        "result": "LOGIN_OK"
      },
      {
        "key": "player327",
        "result": "LOGIN_OK"
      },
      {
        "key": "player328",
        "result": "LOGIN_OK"
      },
      {
        "key": "player329",
        "result": "LOGIN_OK"
      },
      {
        "key": "player330",
        "result": "LOGIN_OK"
      },
      {
        "key": "player331",
        "result": "LOGIN_OK"
      },
      {
        "key": "player332",
        "result": "LOGIN_OK"
      },
      {
        "key": "player333",
        "result": "LOGIN_OK"
      },
      {
        "key": "player334",
        "result": "LOGIN_OK"
      },
      {
        "key": "player335",
        "result": "LOGIN_OK"
      },
      {
        "key": "player336",
        "result": "LOGIN_OK"
      },
      {
        "key": "player337",
        "result": "LOGIN_OK"
      },
      {
        "key": "player338",
        "result": "LOGIN_OK"
      },
      {
        "key": "player339",
        "result": "LOGIN_OK"
      },
      {
        "key": "player340",
        "result": "LOGIN_OK"
      },
      {
        "key": "player341",
        "result": "LOGIN_OK"
      },
      {
        "key": "player342",
        "result": "LOGIN_OK"
      },
      {
        "key": "player343",
        "result": "LOGIN_OK"
      },
      {
        "key": "player344",
        "result": "LOGIN_OK"
      },
      {
        "key": "player345",
        "result": "LOGIN_OK"
      },
      {
        "key": "player346",
        "result": "LOGIN_OK"
      },
      {
        "key": "player347",
        "result": "LOGIN_OK"
      },
      {
        "key": "player348",
        "result": "LOGIN_OK"
      },
      {
        "key": "player349",
        "result": "LOGIN_OK"
      },
      {
        "key": "player350",
        "result": "LOGIN_OK"
      },
      {
        "key": "player351",
        "result": "LOGIN_OK"
      },
      {
        "key": "player352",
        "result": "LOGIN_OK"
      },
      {
        "key": "player353",
        "result": "LOGIN_OK"
      },
      {
        "key": "player354",
        "result": "LOGIN_OK"
      },
      {
        "key": "player355",
        "result": "LOGIN_OK"
      },
      {
        "key": "player356",
        "result": "LOGIN_OK"
      },
      {
        "key": "player357",
        "result": "LOGIN_OK"
      },
      {
        "key": "player358",
        "result": "LOGIN_OK"
      },
      {
        "key": "player359",
        "result": "LOGIN_OK"
      },
      {
        "key": "player360",
        "result": "LOGIN_OK"
      },
      {
        "key": "player361",
        "result": "LOGIN_OK"
      },
      {
        "key": "player362",
        "result": "LOGIN_OK"
      },
      {
        "key": "player363",
        "result": "LOGIN_OK"
      },
      {
        "key": "player364",
        "result": "LOGIN_OK"
      },
      {
        "key": "player365",
        "result": "LOGIN_OK"
      },
      {
        "key": "player366",
        "result": "LOGIN_OK"
      },
      {
        "key": "player367",
        "result": "LOGIN_OK"
      },
      {
        "key": "player368",
        "result": "LOGIN_OK"
      },
      {
        "key": "player369",
        "result": "LOGIN_OK"
      },
      {
        "key": "player370",
        "result": "LOGIN_OK"
      },
      {
        "key": "player371",
        "result": "LOGIN_OK"
      },
      {
        "key": "player372",
        "result": "LOGIN_OK"
      },
      {
        "key": "player373",
        "result": "LOGIN_OK"
      },
      {
        "key": "player374",
        "result": "LOGIN_OK"
      },
      {
        "key": "player375",
        "result": "LOGIN_OK"
      },
      {
        "key": "player376",
        "result": "LOGIN_OK"
      },
      {
        "key": "player377",
        "result": "LOGIN_OK"
      },
      {
        "key": "player378",
        "result": "LOGIN_OK"
      },
      {
        "key": "player379",
        "result": "LOGIN_OK"
      },
      {
        "key": "player380",
        "result": "LOGIN_OK"
      },
      {
        "key": "player381",
        "result": "LOGIN_OK"
      },
      {
        "key": "player382",
        "result": "LOGIN_OK"
      },
      {
        "key": "player383",
        "result": "LOGIN_OK"
      },
      {
        "key": "player384",
        "result": "LOGIN_OK"
      },
      {
        "key": "player385",
        "result": "LOGIN_OK"
      },
      {
        "key": "player386",
        "result": "LOGIN_OK"
      },
      {
        "key": "player387",
        "result": "LOGIN_OK"
      },
      {
        "key": "player388",
        "result": "LOGIN_OK"
      },
      {
        "key": "player389",
        "result": "LOGIN_OK"
      },
      {
        "key": "player390",
        "result": "LOGIN_OK"
      },
      {
        "key": "player391",
        "result": "LOGIN_OK"
      },
      {
        "key": "player392",
        "result": "LOGIN_OK"
      },
      {
        "key": "player393",
        "result": "LOGIN_OK"
      },
      {
        "key": "player394",
        "result": "LOGIN_OK"
      },
      {
        "key": "player395",
        "result": "LOGIN_OK"
      },
      {
        "key": "player396",
        "result": "LOGIN_OK"
      },
      {
        "key": "player397",
        "result": "LOGIN_OK"
      },
      {
        "key": "player398",
        "result": "LOGIN_OK"
      },
      {
        "key": "player399",
        "result": "LOGIN_OK"
      },
      {
        "key": "player400",
        "result": "LOGIN_OK"
      },
      {
        "key": "player401",
        "result": "LOGIN_OK"
      },
      {
        "key": "player402",
        "result": "LOGIN_OK"
      },
      {
        "key": "player403",
        "result": "LOGIN_OK"
      },
      {
        "key": "player404",
        "result": "LOGIN_OK"
      },
      {
        "key": "player405",
        "result": "LOGIN_OK"
      },
      {
        "key": "player406",
        "result": "LOGIN_OK"
      },
      {
        "key": "player407",
        "result": "LOGIN_OK"
      },
      {
        "key": "player408",
        "result": "LOGIN_OK"
      },
      {
        "key": "player409",
        "result": "LOGIN_OK"
      },
      {
        "key": "player410",
        "result": "LOGIN_OK"
      },
      {
        "key": "player411",
        "result": "LOGIN_OK"
      },
      {
        "key": "player412",
        "result": "LOGIN_OK"
      },
      {
        "key": "player413",
        "result": "LOGIN_OK"
      },
      {
        "key": "player414",
        "result": "LOGIN_OK"
      },
      {
        "key": "player415",
        "result": "LOGIN_OK"
      },
      {
        "key": "player416",
        "result": "LOGIN_OK"
      },
      {
        "key": "player417",
        "result": "LOGIN_OK"
      },
      {
        "key": "player418",
        "result": "LOGIN_OK"
      },
      {
        "key": "player419",
        "result": "LOGIN_OK"
      },
      {
        "key": "player420",
        "result": "LOGIN_OK"
      },
      {
        "key": "player421",
        "result": "LOGIN_OK"
      },
      {
        "key": "player422",
        "result": "LOGIN_OK"
      },
      {
        "key": "player423",
        "result": "LOGIN_OK"
      },
      {
        "key": "player424",
        "result": "LOGIN_OK"
      },
      {
        "key": "player425",
        "result": "LOGIN_OK"
      },
      {
        "key": "player426",
        "result": "LOGIN_OK"
      },
      {
        "key": "player427",
        "result": "LOGIN_OK"
      },
      {
        "key": "player428",
        "result": "LOGIN_OK"
      },
      {
        "key": "player429",
        "result": "LOGIN_OK"
      },
      {
        "key": "player430",
        "result": "LOGIN_OK"
      },
      {
        "key": "player431",
        "result": "LOGIN_OK"
      },
      {
        "key": "player432",
        "result": "LOGIN_OK"
      },
      {
        "key": "player433",
        "result": "LOGIN_OK"
      },
      {
        "key": "player434",
        "result": "LOGIN_OK"
      },
      {
        "key": "player435",
        "result": "LOGIN_OK"
      },
      {
        "key": "player436",
        "result": "LOGIN_OK"
      },
      {
        "key": "player437",
        "result": "LOGIN_OK"
      },
      {
        "key": "player438",
        "result": "LOGIN_OK"
      },
      {
        "key": "player439",
        "result": "LOGIN_OK"
      },
      {
        "key": "player440",
        "result": "LOGIN_OK"
      },
      {
        "key": "player441",
        "result": "LOGIN_OK"
      },
      {
        "key": "player442",
        "result": "LOGIN_OK"
      },
      {
        "key": "player443",
        "result": "LOGIN_OK"
      },
      {
        "key": "player444",
        "result": "LOGIN_OK"
      },
      {
        "key": "player445",
        "result": "LOGIN_OK"
      },
      {
        "key": "player446",
        "result": "LOGIN_OK"
      },
      {
        "key": "player447",
        "result": "LOGIN_OK"
      },
      {
        "key": "player448",
        "result": "LOGIN_OK"
      },
      {
        "key": "player449",
        "result": "LOGIN_OK"
      },
      {
        "key": "player450",
        "result": "LOGIN_OK"
      },
      {
        "key": "player451",
        "result": "LOGIN_OK"
      },
      {
        "key": "player452",
        "result": "LOGIN_OK"
      },
      {
        "key": "player453",
        "result": "LOGIN_OK"
      },
      {
        "key": "player454",
        "result": "LOGIN_OK"
      },
      {
        "key": "player455",
        "result": "LOGIN_OK"
      },
      {
        "key": "player456",
        "result": "LOGIN_OK"
      },
      {
        "key": "player457",
        "result": "LOGIN_OK"
      },
      {
        "key": "player458",
        "result": "LOGIN_OK"
      },
      {
        "key": "player459",
        "result": "LOGIN_OK"
      },
      {
        "key": "player460",
        "result": "LOGIN_OK"
      },
      {
        "key": "player461",
        "result": "LOGIN_OK"
      },
      {
        "key": "player462",
        "result": "LOGIN_OK"
      },
      {
        "key": "player463",
        "result": "LOGIN_OK"
      },
      {
        "key": "player464",
        "result": "LOGIN_OK"
      },
      {
        "key": "player465",
        "result": "LOGIN_OK"
      },
      {
        "key": "player466",
        "result": "LOGIN_OK"
      },
      {
        "key": "player467",
        "result": "LOGIN_OK"
      },
      {
        "key": "player468",
        "result": "LOGIN_OK"
      },
      {
        "key": "player469",
        "result": "LOGIN_OK"
      },
      {
        "key": "player470",
        "result": "LOGIN_OK"
      },
      {
        "key": "player471",
        "result": "LOGIN_OK"
      },
      {
        "key": "player472",
        "result": "LOGIN_OK"
      },
      {
        "key": "player473",
        "result": "LOGIN_OK"
      },
      {
        "key": "player474",
        "result": "LOGIN_OK"
      },
      {
        "key": "player475",
        "result": "LOGIN_OK"
      },
      {
        "key": "player476",
        "result": "LOGIN_OK"
      },
      {
        "key": "player477",
        "result": "LOGIN_OK"
      },
      {
        "key": "player478",
        "result": "LOGIN_OK"
      },
      {
        "key": "player479",
        "result": "LOGIN_OK"
      },
      {
        "key": "player480",
        "result": "LOGIN_OK"
      },
      {
        "key": "player481",
        "result": "LOGIN_OK"
      },
      {
        "key": "player482",
        "result": "LOGIN_OK"
      },
      {
        "key": "player483",
        "result": "LOGIN_OK"
      },
      {
        "key": "player484",
        "result": "LOGIN_OK"
      },
      {
        "key": "player485",
        "result": "LOGIN_OK"
      },
      {
        "key": "player486",
        "result": "LOGIN_OK"
      },
      {
        "key": "player487",
        "result": "LOGIN_OK"
      },
      {
        "key": "player488",
        "result": "LOGIN_OK"
      },
      {
        "key": "player489",
        "result": "LOGIN_OK"
      },
      {
        "key": "player490",
        "result": "LOGIN_OK"
      },
      {
        "key": "player491",
        "result": "LOGIN_OK"
      },
      {
        "key": "player492",
        "result": "LOGIN_OK"
      },
      {
        "key": "player493",
        "result": "LOGIN_OK"
      },
      {
        "key": "player494",
        "result": "LOGIN_OK"
      },
      {
        "key": "player495",
        "result": "LOGIN_OK"
      },
      {
        "key": "player496",
        "result": "LOGIN_OK"
      },
      {
        "key": "player497",
        "result": "LOGIN_OK"
      },
      {
        "key": "player498",
        "result": "LOGIN_OK"
      },
      {
        "key": "player499",
        "result": "LOGIN_OK"
      },
      {
        "key": "player500",
        "result": "LOGIN_OK"
      },
      {
        "key": "player501",
        "result": "LOGIN_OK"
      },
      {
        "key": "player502",
        "result": "LOGIN_OK"
      },
      {
        "key": "player503",
        "result": "LOGIN_OK"
      },
      {
        "key": "player504",
        "result": "LOGIN_OK"
      },
      {
        "key": "player505",
        "result": "LOGIN_OK"
      },
      {
        "key": "player506",
        "result": "LOGIN_OK"
      },
      {
        "key": "player507",
        "result": "LOGIN_OK"
      },
      {
        "key": "player508",
        "result": "LOGIN_OK"
      },
      {
        "key": "player509",
        "result": "LOGIN_OK"
      },
      {
        "key": "player510",
        "result": "LOGIN_OK"
      },
      {
        "key": "player511",
        "result": "LOGIN_OK"
      },
      {
        "key": "player512",
        "result": "LOGIN_OK"
      },
      {
        "key": "player513",
        "result": "LOGIN_OK"
      },
      {
        "key": "player514",
        "result": "LOGIN_OK"
      },
      {
        "key": "player515",
        "result": "LOGIN_OK"
      },
      {
        "key": "player516",
        "result": "LOGIN_OK"
      },
      {
        "key": "player517",
        "result": "LOGIN_OK"
      },
      {
        "key": "player518",
        "result": "LOGIN_OK"
      },
      {
        "key": "player519",
        "result": "LOGIN_OK"
      },
      {
        "key": "player520",
        "result": "LOGIN_OK"
      },
      {
        "key": "player521",
        "result": "LOGIN_OK"
      },
      {
        "key": "player522",
        "result": "LOGIN_OK"
      },
      {
        "key": "player523",
        "result": "LOGIN_OK"
      },
      {
        "key": "player524",
        "result": "LOGIN_OK"
      },
      {
        "key": "player525",
        "result": "LOGIN_OK"
      },
      {
        "key": "player526",
        "result": "LOGIN_OK"
      },
      {
        "key": "player527",
        "result": "LOGIN_OK"
      },
      {
        "key": "player528",
        "result": "LOGIN_OK"
      },
      {
        "key": "player529",
        "result": "LOGIN_OK"
      },
      {
        "key": "player530",
        "result": "LOGIN_OK"
      },
      {
        "key": "player531",
        "result": "LOGIN_OK"
      },
      {
        "key": "player532",
        "result": "LOGIN_OK"
      },
      {
        "key": "player533",
        "result": "LOGIN_OK"
      },
      {
        "key": "player534",
        "result": "LOGIN_OK"
      },
      {
        "key": "player535",
        "result": "LOGIN_OK"
      },
      {
        "key": "player536",
        "result": "LOGIN_OK"
      },
      {
        "key": "player537",
        "result": "LOGIN_OK"
      },
      {
        "key": "player538",
        "result": "LOGIN_OK"
      },
      {
        "key": "player539",
        "result": "LOGIN_OK"
      },
      {
        "key": "player540",
        "result": "LOGIN_OK"
      },
      {
        "key": "player541",
        "result": "LOGIN_OK"
      },
      {
        "key": "player542",
        "result": "LOGIN_OK"
      },
      {
        "key": "player543",
        "result": "LOGIN_OK"
      },
      {
        "key": "player544",
        "result": "LOGIN_OK"
      },
      {
        "key": "player545",
        "result": "LOGIN_OK"
      },
      {
        "key": "player546",
        "result": "LOGIN_OK"
      },
      {
        "key": "player547",
        "result": "LOGIN_OK"
      },
      {
        "key": "player548",
        "result": "LOGIN_OK"
      },
      {
        "key": "player549",
        "result": "LOGIN_OK"
      },
      {
        "key": "player550",
        "result": "LOGIN_OK"
      },
      {
        "key": "player551",
        "result": "LOGIN_OK"
      },
      {
        "key": "player552",
        "result": "LOGIN_OK"
      },
      {
        "key": "player553",
        "result": "LOGIN_OK"
      },
      {
        "key": "player554",
        "result": "LOGIN_OK"
      },
      {
        "key": "player555",
        "result": "LOGIN_OK"
      },
      {
        "key": "player556",
        "result": "LOGIN_OK"
      },
      {
        "key": "player557",
        "result": "LOGIN_OK"
      },
      {
        "key": "player558",
        "result": "LOGIN_OK"
      },
      {
        "key": "player559",
        "result": "LOGIN_OK"
      },
      {
        "key": "player560",
        "result": "LOGIN_OK"
      },
      {
        "key": "player561",
        "result": "LOGIN_OK"
      },
      {
        "key": "player562",
        "result": "LOGIN_OK"
      },
      {
        "key": "player563",
        "result": "LOGIN_OK"
      },
      {
        "key": "player564",
        "result": "LOGIN_OK"
      },
      {
        "key": "player565",
        "result": "LOGIN_OK"
      },
      {
        "key": "player566",
        "result": "LOGIN_OK"
      },
      {
        "key": "player567",
        "result": "LOGIN_OK"
      },
      {
        "key": "player568",
        "result": "LOGIN_OK"
      },
      {
        "key": "player569",
        "result": "LOGIN_OK"
      },
      {
        "key": "player570",
        "result": "LOGIN_OK"
      },
      {
        "key": "player571",
        "result": "LOGIN_OK"
      },
      {
        "key": "player572",
        "result": "LOGIN_OK"
      },
      {
        "key": "player573",
        "result": "LOGIN_OK"
      },
      {
        "key": "player574",
        "result": "LOGIN_OK"
      },
      {
        "key": "player575",
        "result": "LOGIN_OK"
      },
      {
        "key": "player576",
        "result": "LOGIN_OK"
      },
      {
        "key": "player577",
        "result": "LOGIN_OK"
      },
      {
        "key": "player578",
        "result": "LOGIN_OK"
      },
      {
        "key": "player579",
        "result": "LOGIN_OK"
      },
      {
        "key": "player580",
        "result": "LOGIN_OK"
      },
      {
        "key": "player581",
        "result": "LOGIN_OK"
      },
      {
        "key": "player582",
        "result": "LOGIN_OK"
      },
      {
        "key": "player583",
        "result": "LOGIN_OK"
      },
      {
        "key": "player584",
        "result": "LOGIN_OK"
      },
      {
        "key": "player585",
        "result": "LOGIN_OK"
      },
      {
        "key": "player586",
        "result": "LOGIN_OK"
      },
      {
        "key": "player587",
        "result": "LOGIN_OK"
      },
      {
        "key": "player588",
        "result": "LOGIN_OK"
      },
      {
        "key": "player589",
        "result": "LOGIN_OK"
      },
      {
        "key": "player590",
        "result": "LOGIN_OK"
      },
      {
        "key": "player591",
        "result": "LOGIN_OK"
      },
      {
        "key": "player592",
        "result": "LOGIN_OK"
      },
      {
        "key": "player593",
        "result": "LOGIN_OK"
      },
      {
        "key": "player594",
        "result": "LOGIN_OK"
      },
      {
        "key": "player595",
        "result": "LOGIN_OK"
      },
      {
        "key": "player596",
        "result": "LOGIN_OK"
      },
      {
        "key": "player597",
        "result": "LOGIN_OK"
      },
      {
        "key": "player598",
        "result": "LOGIN_OK"
      },
      {
        "key": "player599",
        "result": "LOGIN_OK"
      },
      {
        "key": "player600",
        "result": "LOGIN_OK"
      },
      {
        "key": "player601",
        "result": "LOGIN_OK"
      },
      {
        "key": "player602",
        "result": "LOGIN_OK"
      },
      {
        "key": "player603",
        "result": "LOGIN_OK"
      },
      {
        "key": "player604",
        "result": "LOGIN_OK"
      },
      {
        "key": "player605",
        "result": "LOGIN_OK"
      },
      {
        "key": "player606",
        "result": "LOGIN_OK"
      },
      {
        "key": "player607",
        "result": "LOGIN_OK"
      },
      {
        "key": "player608",
        "result": "LOGIN_OK"
      },
      {
        "key": "player609",
        "result": "LOGIN_OK"
      },
      {
        "key": "player610",
        "result": "LOGIN_OK"
      },
      {
        "key": "player611",
        "result": "LOGIN_OK"
      },
      {
        "key": "player612",
        "result": "LOGIN_OK"
      },
      {
        "key": "player613",
        "result": "LOGIN_OK"
      },
      {
        "key": "player614",
        "result": "LOGIN_OK"
      },
      {
        "key": "player615",
        "result": "LOGIN_OK"
      },
      {
        "key": "player616",
        "result": "LOGIN_OK"
      },
      {
        "key": "player617",
        "result": "LOGIN_OK"
      },
      {
        "key": "player618",
        "result": "LOGIN_OK"
      },
      {
        "key": "player619",
        "result": "LOGIN_OK"
      },
      {
        "key": "player620",
        "result": "LOGIN_OK"
      },
      {
        "key": "player621",
        "result": "LOGIN_OK"
      },
      {
        "key": "player622",
        "result": "LOGIN_OK"
      },
      {
        "key": "player623",
        "result": "LOGIN_OK"
      },
      {
        "key": "player624",
        "result": "LOGIN_OK"
      },
      {
        "key": "player625",
        "result": "LOGIN_OK"
      },
      {
        "key": "player626",
        "result": "LOGIN_OK"
      },
      {
        "key": "player627",
        "result": "LOGIN_OK"
      },
      {
        "key": "player628",
        "result": "LOGIN_OK"
      },
      {
        "key": "player629",
        "result": "LOGIN_OK"
      },
      {
        "key": "player630",
        "result": "LOGIN_OK"
      },
      {
        "key": "player631",
        "result": "LOGIN_OK"
      },
      {
        "key": "player632",
        "result": "LOGIN_OK"
      },
      {
        "key": "player633",
        "result": "LOGIN_OK"
      },
      {
        "key": "player634",
        "result": "LOGIN_OK"
      },
      {
        "key": "player635",
        "result": "LOGIN_OK"
      },
      {
        "key": "player636",
        "result": "LOGIN_OK"
      },
      {
        "key": "player637",
        "result": "LOGIN_OK"
      },
      {
        "key": "player638",
        "result": "LOGIN_OK"
      },
      {
        "key": "player639",
        "result": "LOGIN_OK"
      },
      {
        "key": "player640",
        "result": "LOGIN_OK"
      },
      {
        "key": "player641",
        "result": "LOGIN_OK"
      },
      {
        "key": "player642",
        "result": "LOGIN_OK"
      },
      {
        "key": "player643",
        "result": "LOGIN_OK"
      },
      {
        "key": "player644",
        "result": "LOGIN_OK"
      },
      {
        "key": "player645",
        "result": "LOGIN_OK"
      },
      {
        "key": "player646",
        "result": "LOGIN_OK"
      },
      {
        "key": "player647",
        "result": "LOGIN_OK"
      },
      {
        "key": "player648",
        "result": "LOGIN_OK"
      },
      {
        "key": "player649",
        "result": "LOGIN_OK"
      },
      {
        "key": "player650",
        "result": "LOGIN_OK"
      },
      {
        "key": "player651",
        "result": "LOGIN_OK"
      },
      {
        "key": "player652",
        "result": "LOGIN_OK"
      },
      {
        "key": "player653",
        "result": "LOGIN_OK"
      },
      {
        "key": "player654",
        "result": "LOGIN_OK"
      },
      {
        "key": "player655",
        "result": "LOGIN_OK"
      },
      {
        "key": "player656",
        "result": "LOGIN_OK"
      },
      {
        "key": "player657",
        "result": "LOGIN_OK"
      },
      {
        "key": "player658",
        "result": "LOGIN_OK"
      },
      {
        "key": "player659",
        "result": "LOGIN_OK"
      },
      {
        "key": "player660",
        "result": "LOGIN_OK"
      },
      {
        "key": "player661",
        "result": "LOGIN_OK"
      },
      {
        "key": "player662",
        "result": "LOGIN_OK"
      },
      {
        "key": "player663",
        "result": "LOGIN_OK"
      },
      {
        "key": "player664",
        "result": "LOGIN_OK"
      },
      {
        "key": "player665",
        "result": "LOGIN_OK"
      },
      {
        "key": "player666",
        "result": "LOGIN_OK"
      },
      {
        "key": "player667",
        "result": "LOGIN_OK"
      },
      {
        "key": "player668",
        "result": "LOGIN_OK"
      },
      {
        "key": "player669",
        "result": "LOGIN_OK"
      },
      {
        "key": "player670",
        "result": "LOGIN_OK"
      },
      {
        "key": "player671",
        "result": "LOGIN_OK"
      },
      {
        "key": "player672",
        "result": "LOGIN_OK"
      },
      {
        "key": "player673",
        "result": "LOGIN_OK"
      },
      {
        "key": "player674",
        "result": "LOGIN_OK"
      },
      {
        "key": "player675",
        "result": "LOGIN_OK"
      },
      {
        "key": "player676",
        "result": "LOGIN_OK"
      },
      {
        "key": "player677",
        "result": "LOGIN_OK"
      },
      {
        "key": "player678",
        "result": "LOGIN_OK"
      },
      {
        "key": "player679",
        "result": "LOGIN_OK"
      },
      {
        "key": "player680",
        "result": "LOGIN_OK"
      },
      {
        "key": "player681",
        "result": "LOGIN_OK"
      },
      {
        "key": "player682",
        "result": "LOGIN_OK"
      },
      {
        "key": "player683",
        "result": "LOGIN_OK"
      },
      {
        "key": "player684",
        "result": "LOGIN_OK"
      },
      {
        "key": "player685",
        "result": "LOGIN_OK"
      },
      {
        "key": "player686",
        "result": "LOGIN_OK"
      },
      {
        "key": "player687",
        "result": "LOGIN_OK"
      },
      {
        "key": "player688",
        "result": "LOGIN_OK"
      },
      {
        "key": "player689",
        "result": "LOGIN_OK"
      },
      {
        "key": "player690",
        "result": "LOGIN_OK"
      },
      {
        "key": "player691",
        "result": "LOGIN_OK"
      },
      {
        "key": "player692",
        "result": "LOGIN_OK"
      },
      {
        "key": "player693",
        "result": "LOGIN_OK"
      },
      {
        "key": "player694",
        "result": "LOGIN_OK"
      },
      {
        "key": "player695",
        "result": "LOGIN_OK"
      },
      {
        "key": "player696",
        "result": "LOGIN_OK"
      },
      {
        "key": "player697",
        "result": "LOGIN_OK"
      },
      {
        "key": "player698",
        "result": "LOGIN_OK"
      },
      {
        "key": "player699",
        "result": "LOGIN_OK"
      },
      {
        "key": "player700",
        "result": "LOGIN_OK"
      },
      {
        "key": "player701",
        "result": "LOGIN_OK"
      },
      {
        "key": "player702",
        "result": "LOGIN_OK"
      },
      {
        "key": "player703",
        "result": "LOGIN_OK"
      },
      {
        "key": "player704",
        "result": "LOGIN_OK"
      },
      {
        "key": "player705",
        "result": "LOGIN_OK"
      },
      {
        "key": "player706",
        "result": "LOGIN_OK"
      },
      {
        "key": "player707",
        "result": "LOGIN_OK"
      },
      {
        "key": "player708",
        "result": "LOGIN_OK"
      },
      {
        "key": "player709",
        "result": "LOGIN_OK"
      },
      {
        "key": "player710",
        "result": "LOGIN_OK"
      },
      {
        "key": "player711",
        "result": "LOGIN_OK"
      },
      {
        "key": "player712",
        "result": "LOGIN_OK"
      },
      {
        "key": "player713",
        "result": "LOGIN_OK"
      },
      {
        "key": "player714",
        "result": "LOGIN_OK"
      },
      {
        "key": "player715",
        "result": "LOGIN_OK"
      },
      {
        "key": "player716",
        "result": "LOGIN_OK"
      },
      {
        "key": "player717",
        "result": "LOGIN_OK"
      },
      {
        "key": "player718",
        "result": "LOGIN_OK"
      },
      {
        "key": "player719",
        "result": "LOGIN_OK"
      },
      {
        "key": "player720",
        "result": "LOGIN_OK"
      },
      {
        "key": "player721",
        "result": "LOGIN_OK"
      },
      {
        "key": "player722",
        "result": "LOGIN_OK"
      },
      {
        "key": "player723",
        "result": "LOGIN_OK"
      },
      {
        "key": "player724",
        "result": "LOGIN_OK"
      },
      {
        "key": "player725",
        "result": "LOGIN_OK"
      },
      {
        "key": "player726",
        "result": "LOGIN_OK"
      },
      {
        "key": "player727",
        "result": "LOGIN_OK"
      },
      {
        "key": "player728",
        "result": "LOGIN_OK"
      },
      {
        "key": "player729",
        "result": "LOGIN_OK"
      },
      {
        "key": "player730",
        "result": "LOGIN_OK"
      },
      {
        "key": "player731",
        "result": "LOGIN_OK"
      },
      {
        "key": "player732",
        "result": "LOGIN_OK"
      },
      {
        "key": "player733",
        "result": "LOGIN_OK"
      },
      {
        "key": "player734",
        "result": "LOGIN_OK"
      },
      {
        "key": "player735",
        "result": "LOGIN_OK"
      },
      {
        "key": "player736",
        "result": "LOGIN_OK"
      },
      {
        "key": "player737",
        "result": "LOGIN_OK"
      },
      {
        "key": "player738",
        "result": "LOGIN_OK"
      },
      {
        "key": "player739",
        "result": "LOGIN_OK"
      },
      {
        "key": "player740",
        "result": "LOGIN_OK"
      },
      {
        "key": "player741",
        "result": "LOGIN_OK"
      },
      {
        "key": "player742",
        "result": "LOGIN_OK"
      },
      {
        "key": "player743",
        "result": "LOGIN_OK"
      },
      {
        "key": "player744",
        "result": "LOGIN_OK"
      },
      {
        "key": "player745",
        "result": "LOGIN_OK"
      },
      {
        "key": "player746",
        "result": "LOGIN_OK"
      },
      {
        "key": "player747",
        "result": "LOGIN_OK"
      },
      {
        "key": "player748",
        "result": "LOGIN_OK"
      },
      {
        "key": "player749",
        "result": "LOGIN_OK"
      },
      {
        "key": "player750",
        "result": "LOGIN_OK"
      },
      {
        "key": "player751",
        "result": "LOGIN_OK"
      },
      {
        "key": "player752",
        "result": "LOGIN_OK"
      },
      {
        "key": "player753",
        "result": "LOGIN_OK"
      },
      {
        "key": "player754",
        "result": "LOGIN_OK"
      },
      {
        "key": "player755",
        "result": "LOGIN_OK"
      },
      {
        "key": "player756",
        "result": "LOGIN_OK"
      },
      {
        "key": "player757",
        "result": "LOGIN_OK"
      },
      {
        "key": "player758",
        "result": "LOGIN_OK"
      },
      {
        "key": "player759",
        "result": "LOGIN_OK"
      },
      {
        "key": "player760",
        "result": "LOGIN_OK"
      },
      {
        "key": "player761",
        "result": "LOGIN_OK"
      },
      {
        "key": "player762",
        "result": "LOGIN_OK"
      },
      {
        "key": "player763",
        "result": "LOGIN_OK"
      },
      {
        "key": "player764",
        "result": "LOGIN_OK"
      },
      {
        "key": "player765",
        "result": "LOGIN_OK"
      },
      {
        "key": "player766",
        "result": "LOGIN_OK"
      },
      {
        "key": "player767",
        "result": "LOGIN_OK"
      },
      {
        "key": "player768",
        "result": "LOGIN_OK"
      },
      {
        "key": "player769",
        "result": "LOGIN_OK"
      },
      {
        "key": "player770",
        "result": "LOGIN_OK"
      },
      {
        "key": "player771",
        "result": "LOGIN_OK"
      },
      {
        "key": "player772",
        "result": "LOGIN_OK"
      },
      {
        "key": "player773",
        "result": "LOGIN_OK"
      },
      {
        "key": "player774",
        "result": "LOGIN_OK"
      },
      {
        "key": "player775",
        "result": "LOGIN_OK"
      },
      {
        "key": "player776",
        "result": "LOGIN_OK"
      },
      {
        "key": "player777",
        "result": "LOGIN_OK"
      },
      {
        "key": "player778",
        "result": "LOGIN_OK"
      },
      {
        "key": "player779",
        "result": "LOGIN_OK"
      },
      {
        "key": "player780",
        "result": "LOGIN_OK"
      },
      {
        "key": "player781",
        "result": "LOGIN_OK"
      },
      {
        "key": "player782",
        "result": "LOGIN_OK"
      },
      {
        "key": "player783",
        "result": "LOGIN_OK"
      },
      {
        "key": "player784",
        "result": "LOGIN_OK"
      },
      {
        "key": "player785",
        "result": "LOGIN_OK"
      },
      {
        "key": "player786",
        "result": "LOGIN_OK"
      },
      {
        "key": "player787",
        "result": "LOGIN_OK"
      },
      {
        "key": "player788",
        "result": "LOGIN_OK"
      },
      {
        "key": "player789",
        "result": "LOGIN_OK"
      },
      {
        "key": "player790",
        "result": "LOGIN_OK"
      },
      {
        "key": "player791",
        "result": "LOGIN_OK"
      },
      {
        "key": "player792",
        "result": "LOGIN_OK"
      },
      {
        "key": "player793",
        "result": "LOGIN_OK"
      },
      {
        "key": "player794",
        "result": "LOGIN_OK"
      },
      {
        "key": "player795",
        "result": "LOGIN_OK"
      },
      {
        "key": "player796",
        "result": "LOGIN_OK"
      },
      {
        "key": "player797",
        "result": "LOGIN_OK"
      },
      {
        "key": "player798",
        "result": "LOGIN_OK"
      },
      {
        "key": "player799",
        "result": "LOGIN_OK"
      },
      {
        "key": "player800",
        "result": "LOGIN_OK"
      },
      {
        "key": "player801",
        "result": "LOGIN_OK"
      },
      {
        "key": "player802",
        "result": "LOGIN_OK"
      },
      {
        "key": "player803",
        "result": "LOGIN_OK"
      },
      {
        "key": "player804",
        "result": "LOGIN_OK"
      },
      {
        "key": "player805",
        "result": "LOGIN_OK"
      },
      {
        "key": "player806",
        "result": "LOGIN_OK"
      },
      {
        "key": "player807",
        "result": "LOGIN_OK"
      },
      {
        "key": "player808",
        "result": "LOGIN_OK"
      },
      {
        "key": "player809",
        "result": "LOGIN_OK"
      },
      {
        "key": "player810",
        "result": "LOGIN_OK"
      },
      {
        "key": "player811",
        "result": "LOGIN_OK"
      },
      {
        "key": "player812",
        "result": "LOGIN_OK"
      },
      {
        "key": "player813",
        "result": "LOGIN_OK"
      },
      {
        "key": "player814",
        "result": "LOGIN_OK"
      },
      {
        "key": "player815",
        "result": "LOGIN_OK"
      },
      {
        "key": "player816",
        "result": "LOGIN_OK"
      },
      {
        "key": "player817",
        "result": "LOGIN_OK"
      },
      {
        "key": "player818",
        "result": "LOGIN_OK"
      },
      {
        "key": "player819",
        "result": "LOGIN_OK"
      },
      {
        "key": "player820",
        "result": "LOGIN_OK"
      },
      {
        "key": "player821",
        "result": "LOGIN_OK"
      },
      {
        "key": "player822",
        "result": "LOGIN_OK"
      },
      {
        "key": "player823",
        "result": "LOGIN_OK"
      },
      {
        "key": "player824",
        "result": "LOGIN_OK"
      },
      {
        "key": "player825",
        "result": "LOGIN_OK"
      },
      {
        "key": "player826",
        "result": "LOGIN_OK"
      },
      {
        "key": "player827",
        "result": "LOGIN_OK"
      },
      {
        "key": "player828",
        "result": "LOGIN_OK"
      },
      {
        "key": "player829",
        "result": "LOGIN_OK"
      },
      {
        "key": "player830",
        "result": "LOGIN_OK"
      },
      {
        "key": "player831",
        "result": "LOGIN_OK"
      },
      {
        "key": "player832",
        "result": "LOGIN_OK"
      },
      {
        "key": "player833",
        "result": "LOGIN_OK"
      },
      {
        "key": "player834",
        "result": "LOGIN_OK"
      },
      {
        "key": "player835",
        "result": "LOGIN_OK"
      },
      {
        "key": "player836",
        "result": "LOGIN_OK"
      },
      {
        "key": "player837",
        "result": "LOGIN_OK"
      },
      {
        "key": "player838",
        "result": "LOGIN_OK"
      },
      {
        "key": "player839",
        "result": "LOGIN_OK"
      },
      {
        "key": "player840",
        "result": "LOGIN_OK"
      },
      {
        "key": "player841",
        "result": "LOGIN_OK"
      },
      {
        "key": "player842",
        "result": "LOGIN_OK"
      },
      {
        "key": "player843",
        "result": "LOGIN_OK"
      },
      {
        "key": "player844",
        "result": "LOGIN_OK"
      },
      {
        "key": "player845",
        "result": "LOGIN_OK"
      },
      {
        "key": "player846",
        "result": "LOGIN_OK"
      },
      {
        "key": "player847",
        "result": "LOGIN_OK"
      },
      {
        "key": "player848",
        "result": "LOGIN_OK"
      },
      {
        "key": "player849",
        "result": "LOGIN_OK"
      },
      {
        "key": "player850",
        "result": "LOGIN_OK"
      },
      {
        "key": "player851",
        "result": "LOGIN_OK"
      },
      {
        "key": "player852",
        "result": "LOGIN_OK"
      },
      {
        "key": "player853",
        "result": "LOGIN_OK"
      },
      {
        "key": "player854",
        "result": "LOGIN_OK"
      },
      {
        "key": "player855",
        "result": "LOGIN_OK"
      },
      {
        "key": "player856",
        "result": "LOGIN_OK"
      },
      {
        "key": "player857",
        "result": "LOGIN_OK"
      },
      {
        "key": "player858",
        "result": "LOGIN_OK"
      },
      {
        "key": "player859",
        "result": "LOGIN_OK"
      },
      {
        "key": "player860",
        "result": "LOGIN_OK"
      },
      {
        "key": "player861",
        "result": "LOGIN_OK"
      },
      {
        "key": "player862",
        "result": "LOGIN_OK"
      },
      {
        "key": "player863",
        "result": "LOGIN_OK"
      },
      {
        "key": "player864",
        "result": "LOGIN_OK"
      },
      {
        "key": "player865",
        "result": "LOGIN_OK"
      },
      {
        "key": "player866",
        "result": "LOGIN_OK"
      },
      {
        "key": "player867",
        "result": "LOGIN_OK"
      },
      {
        "key": "player868",
        "result": "LOGIN_OK"
      },
      {
        "key": "player869",
        "result": "LOGIN_OK"
      },
      {
        "key": "player870",
        "result": "LOGIN_OK"
      },
      {
        "key": "player871",
        "result": "LOGIN_OK"
      },
      {
        "key": "player872",
        "result": "LOGIN_OK"
      },
      {
        "key": "player873",
        "result": "LOGIN_OK"
      },
      {
        "key": "player874",
        "result": "LOGIN_OK"
      },
      {
        "key": "player875",
        "result": "LOGIN_OK"
      },
      {
        "key": "player876",
        "result": "LOGIN_OK"
      },
      {
        "key": "player877",
        "result": "LOGIN_OK"
      },
      {
        "key": "player878",
        "result": "LOGIN_OK"
      },
      {
        "key": "player879",
        "result": "LOGIN_OK"
      },
      {
        "key": "player880",
        "result": "LOGIN_OK"
      },
      {
        "key": "player881",
        "result": "LOGIN_OK"
      },
      {
        "key": "player882",
        "result": "LOGIN_OK"
      },
      {
        "key": "player883",
        "result": "LOGIN_OK"
      },
      {
        "key": "player884",
        "result": "LOGIN_OK"
      },
      {
        "key": "player885",
        "result": "LOGIN_OK"
      },
      {
        "key": "player886",
        "result": "LOGIN_OK"
      },
      {
        "key": "player887",
        "result": "LOGIN_OK"
      },
      {
        "key": "player888",
        "result": "LOGIN_OK"
      },
      {
        "key": "player889",
        "result": "LOGIN_OK"
      },
      {
        "key": "player890",
        "result": "LOGIN_OK"
      },
      {
        "key": "player891",
        "result": "LOGIN_OK"
      },
      {
        "key": "player892",
        "result": "LOGIN_OK"
      },
      {
        "key": "player893",
        "result": "LOGIN_OK"
      },
      {
        "key": "player894",
        "result": "LOGIN_OK"
      },
      {
        "key": "player895",
        "result": "LOGIN_OK"
      },
      {
        "key": "player896",
        "result": "LOGIN_OK"
      },
      {
        "key": "player897",
        "result": "LOGIN_OK"
      },
      {
        "key": "player898",
        "result": "LOGIN_OK"
      },
      {
        "key": "player899",
        "result": "LOGIN_OK"
      },
      {
        "key": "player900",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain28",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain29",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain30",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain31",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain32",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain33",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain34",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain35",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain36",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain37",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain38",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain39",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain40",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain41",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain42",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain43",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain44",
        "result": "LOGIN_OK"
      },
      {
        "key": "captain45",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc01",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc02",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc03",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc04",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc05",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc06",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc07",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc08",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc09",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc10",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc11",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc12",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc13",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc14",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc15",
        "result": "LOGIN_OK"
      },
      {
        "key": "btc16",
        "result": "LOGIN_OK"
      },
      {
        "key": "admin01",
        "result": "LOGIN_OK"
      },
      {
        "key": "admin02",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee01",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee02",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee03",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee04",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee05",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee06",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee07",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee08",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee09",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee10",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee11",
        "result": "LOGIN_OK"
      },
      {
        "key": "referee12",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer01",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer02",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer03",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer04",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer05",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer06",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer07",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer08",
        "result": "LOGIN_OK"
      },
      {
        "key": "viewer09",
        "result": "LOGIN_BLOCKED",
        "status": 401
      },
      {
        "key": "viewer10",
        "result": "LOGIN_BLOCKED",
        "status": 401
      },
      {
        "key": "viewer11",
        "result": "LOGIN_BLOCKED",
        "status": 403
      },
      {
        "key": "viewer12",
        "result": "LOGIN_BLOCKED",
        "status": 401
      }
    ],
    "loginChecksPassed": true,
    "loginVerifiedAt": "2026-11-29T04:54:31.199Z",
    "loginEvidenceReused": true,
    "completed": true,
    "passed": false,
    "publicMatchContract": {
      "endpoint": "/matches/:id/live-state",
      "source": "apps/web-client/src/api/competition.ts:getPublicMatchLiveState; apps/web-client/src/components/LiveMatchCenterPanel.tsx",
      "note": "The bare /matches/:id API is session-protected by Gateway; it is not the endpoint used by the public match-detail UI."
    },
    "accessChecks": [
      {
        "label": "Guest public team listing",
        "userKey": "guest",
        "endpoint": "/public/teams?limit=100",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest public tournament listing",
        "userKey": "guest",
        "endpoint": "/tournaments?limit=100",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Assigned BTC referee workspace",
        "userKey": "btc04",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Foreign BTC cannot manage tournament",
        "userKey": "btc01",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
        "expectedStatuses": [
          403,
          404
        ],
        "status": 502,
        "passed": false,
        "code": "UPSTREAM_ERROR",
        "result": "UNEXPECTED_ERROR",
        "detail": "The request did not return the expected permission-denial status; an upstream/server failure is not a passed authorization check."
      },
      {
        "label": "Admin has no organizer authority",
        "userKey": "admin01",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
        "expectedStatuses": [
          403
        ],
        "status": 403,
        "passed": true,
        "code": "FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Guest has no organizer workspace",
        "userKey": "guest",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
        "expectedStatuses": [
          401
        ],
        "status": 401,
        "passed": true,
        "code": "UNAUTHENTICATED",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Captain owned team workspace",
        "userKey": "player001",
        "endpoint": "/teams/my/managed",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Captain cannot view another team's invitations",
        "userKey": "player001",
        "endpoint": "/teams/07024aa1-abea-4236-b1f1-2a28324ffe53/tournaments/ed9c9f40-0c38-43df-8f0e-7ff664595113/invitations",
        "expectedStatuses": [
          403
        ],
        "status": 403,
        "passed": true,
        "code": "FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Player has no Captain workspace",
        "userKey": "player002",
        "endpoint": "/teams/my/managed",
        "expectedStatuses": [
          403
        ],
        "status": 403,
        "passed": true,
        "code": "FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Viewer has no Captain workspace",
        "userKey": "viewer01",
        "endpoint": "/teams/my/managed",
        "expectedStatuses": [
          403
        ],
        "status": 403,
        "passed": true,
        "code": "FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Role application access remains available",
        "userKey": "player002",
        "endpoint": "/users/me/role-applications",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Role application access remains available",
        "userKey": "player001",
        "endpoint": "/users/me/role-applications",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Role application access remains available",
        "userKey": "viewer01",
        "endpoint": "/users/me/role-applications",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Assigned referee context",
        "userKey": "referee01",
        "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Unassigned referee context",
        "userKey": "referee12",
        "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
        "expectedStatuses": [
          403,
          404
        ],
        "status": 403,
        "passed": true,
        "code": "REFEREE_MATCH_FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Viewer has no referee context",
        "userKey": "viewer01",
        "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
        "expectedStatuses": [
          403
        ],
        "status": 403,
        "passed": true,
        "code": "FORBIDDEN",
        "result": "EXPECTED_DENIAL"
      },
      {
        "label": "Guest published match",
        "userKey": "guest",
        "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/live-state",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Viewer canonical public match",
        "userKey": "viewer01",
        "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/live-state",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope B_RR",
        "userKey": "guest",
        "endpoint": "/tournaments/a0657589-7cb1-4851-80b0-a77dc47fa560/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope B_KO",
        "userKey": "guest",
        "endpoint": "/tournaments/ed9c9f40-0c38-43df-8f0e-7ff664595113/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope B_HYBRID",
        "userKey": "guest",
        "endpoint": "/tournaments/4d415ba3-f93a-4e05-be46-8333d6dac043/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope C_RR",
        "userKey": "guest",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope C_KO",
        "userKey": "guest",
        "endpoint": "/tournaments/dba8817f-49e9-4208-857a-c225e5e49345/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope C_HYBRID",
        "userKey": "guest",
        "endpoint": "/tournaments/836edd0c-35c9-4733-a3ba-312439a6c028/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope D_E2E",
        "userKey": "guest",
        "endpoint": "/tournaments/20ae113e-fa47-4fdd-993c-e32941294131/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      },
      {
        "label": "Guest published fixture scope A_OPEN",
        "userKey": "guest",
        "endpoint": "/tournaments/c12be26a-2801-4850-ab5a-9978c3d3e869/fixtures/public",
        "expectedStatuses": [
          200
        ],
        "status": 200,
        "passed": true,
        "result": "ALLOWED_AND_VALIDATED"
      }
    ],
    "unresolvedIssues": [
      {
        "check": "Foreign BTC cannot manage tournament",
        "userKey": "btc01",
        "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
        "expectedStatuses": [
          403,
          404
        ],
        "actualStatus": 502,
        "code": "UPSTREAM_ERROR",
        "detail": "The request did not return the expected permission-denial status; an upstream/server failure is not a passed authorization check."
      }
    ],
    "limitation": "No UI automation, match operation, result recognition or real mailbox delivery is certified by these checks.",
    "publicTeams": 45,
    "publicTournaments": 8,
    "completedAt": "2026-11-29T04:57:59.861Z"
  },
  "runtimeAccessHistory": [
    {
      "verifiedAt": "2026-11-29T04:54:31.199Z",
      "completedAt": "2026-11-29T04:54:33.109Z",
      "passed": false,
      "accessChecks": [
        {
          "label": "Guest public team listing",
          "userKey": "guest",
          "endpoint": "/public/teams?limit=100",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest public tournament listing",
          "userKey": "guest",
          "endpoint": "/tournaments?limit=100",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Assigned BTC referee workspace",
          "userKey": "btc04",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Foreign BTC cannot manage tournament",
          "userKey": "btc01",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
          "expectedStatuses": [
            403,
            404
          ],
          "status": 502,
          "passed": false,
          "code": "UPSTREAM_ERROR",
          "result": "UNEXPECTED_ERROR",
          "detail": "The request did not return the expected permission-denial status; an upstream/server failure is not a passed authorization check."
        },
        {
          "label": "Admin has no organizer authority",
          "userKey": "admin01",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
          "expectedStatuses": [
            403
          ],
          "status": 403,
          "passed": true,
          "code": "FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Guest has no organizer workspace",
          "userKey": "guest",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
          "expectedStatuses": [
            401
          ],
          "status": 401,
          "passed": true,
          "code": "UNAUTHENTICATED",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Captain owned team workspace",
          "userKey": "player001",
          "endpoint": "/teams/my/managed",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Captain cannot view another team's invitations",
          "userKey": "player001",
          "endpoint": "/teams/07024aa1-abea-4236-b1f1-2a28324ffe53/tournaments/ed9c9f40-0c38-43df-8f0e-7ff664595113/invitations",
          "expectedStatuses": [
            403
          ],
          "status": 403,
          "passed": true,
          "code": "FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Player has no Captain workspace",
          "userKey": "player002",
          "endpoint": "/teams/my/managed",
          "expectedStatuses": [
            403
          ],
          "status": 403,
          "passed": true,
          "code": "FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Viewer has no Captain workspace",
          "userKey": "viewer01",
          "endpoint": "/teams/my/managed",
          "expectedStatuses": [
            403
          ],
          "status": 403,
          "passed": true,
          "code": "FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Role application access remains available",
          "userKey": "player002",
          "endpoint": "/users/me/role-applications",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Role application access remains available",
          "userKey": "player001",
          "endpoint": "/users/me/role-applications",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Role application access remains available",
          "userKey": "viewer01",
          "endpoint": "/users/me/role-applications",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Assigned referee context",
          "userKey": "referee01",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Unassigned referee context",
          "userKey": "referee12",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
          "expectedStatuses": [
            403,
            404
          ],
          "status": 403,
          "passed": true,
          "code": "REFEREE_MATCH_FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Viewer has no referee context",
          "userKey": "viewer01",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606/referee-context",
          "expectedStatuses": [
            403
          ],
          "status": 403,
          "passed": true,
          "code": "FORBIDDEN",
          "result": "EXPECTED_DENIAL"
        },
        {
          "label": "Guest published match",
          "userKey": "guest",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606",
          "expectedStatuses": [
            200
          ],
          "status": 401,
          "passed": false,
          "code": "UNAUTHENTICATED",
          "detail": "An allowed read did not return HTTP 200; no data mutation was attempted."
        },
        {
          "label": "Viewer canonical public match",
          "userKey": "viewer01",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope B_RR",
          "userKey": "guest",
          "endpoint": "/tournaments/a0657589-7cb1-4851-80b0-a77dc47fa560/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope B_KO",
          "userKey": "guest",
          "endpoint": "/tournaments/ed9c9f40-0c38-43df-8f0e-7ff664595113/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope B_HYBRID",
          "userKey": "guest",
          "endpoint": "/tournaments/4d415ba3-f93a-4e05-be46-8333d6dac043/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope C_RR",
          "userKey": "guest",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope C_KO",
          "userKey": "guest",
          "endpoint": "/tournaments/dba8817f-49e9-4208-857a-c225e5e49345/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope C_HYBRID",
          "userKey": "guest",
          "endpoint": "/tournaments/836edd0c-35c9-4733-a3ba-312439a6c028/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope D_E2E",
          "userKey": "guest",
          "endpoint": "/tournaments/20ae113e-fa47-4fdd-993c-e32941294131/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        },
        {
          "label": "Guest published fixture scope A_OPEN",
          "userKey": "guest",
          "endpoint": "/tournaments/c12be26a-2801-4850-ab5a-9978c3d3e869/fixtures/public",
          "expectedStatuses": [
            200
          ],
          "status": 200,
          "passed": true,
          "result": "ALLOWED_AND_VALIDATED"
        }
      ],
      "unresolvedIssues": [
        {
          "check": "Foreign BTC cannot manage tournament",
          "userKey": "btc01",
          "endpoint": "/tournaments/c55c2048-4920-4d98-999c-f4735694f1bd/referee-team/assignments",
          "expectedStatuses": [
            403,
            404
          ],
          "actualStatus": 502,
          "code": "UPSTREAM_ERROR",
          "detail": "The request did not return the expected permission-denial status; an upstream/server failure is not a passed authorization check."
        },
        {
          "check": "Guest published match",
          "userKey": "guest",
          "endpoint": "/matches/46a0b576-4159-4be0-96a8-c7612e2b5606",
          "expectedStatuses": [
            200
          ],
          "actualStatus": 401,
          "code": "UNAUTHENTICATED",
          "detail": "An allowed read did not return HTTP 200; no data mutation was attempted."
        }
      ],
      "correction": "Public UI details use /matches/:id/live-state. A prior guest test incorrectly expected the session-protected bare /matches/:id endpoint to return HTTP200."
    }
  ],
  "additionalReadChecks": {
    "verifiedAt": "2026-11-29T05:03:38.310Z",
    "method": "Real login plus read-only HTTP APIs after configuration restoration; no SQL/Docker, clock or match mutations.",
    "observations": [
      {
        "actor": "viewer01",
        "protectedListCount": 45,
        "protectedItemFields": [
          "id",
          "name",
          "shortName",
          "description",
          "logoUrl",
          "institutionId",
          "unitName",
          "representativeName",
          "kitColor",
          "captainId",
          "contactEmail",
          "contactPhone",
          "maxPlayers",
          "isActive",
          "createdAt",
          "updatedAt"
        ],
        "foreignDetailStatus": 403
      },
      {
        "actor": "player182",
        "protectedListCount": 45,
        "protectedItemFields": [
          "id",
          "name",
          "shortName",
          "description",
          "logoUrl",
          "institutionId",
          "unitName",
          "representativeName",
          "kitColor",
          "captainId",
          "contactEmail",
          "contactPhone",
          "maxPlayers",
          "isActive",
          "createdAt",
          "updatedAt"
        ],
        "foreignDetailStatus": 403
      },
      {
        "sample": "C_RR",
        "status": "LINEUP_CONFIRMED",
        "contextKeys": [
          "match",
          "schedule",
          "home",
          "away",
          "tournament",
          "roundLabel",
          "groupName",
          "venueName",
          "venueLocation",
          "assignment",
          "crew",
          "result",
          "report",
          "rules",
          "playerNames",
          "clock",
          "shootout",
          "operationRules",
          "readiness",
          "preparation",
          "lineups",
          "events"
        ],
        "readiness": {
          "matchId": "46a0b576-4159-4be0-96a8-c7612e2b5606",
          "tournamentId": "c55c2048-4920-4d98-999c-f4735694f1bd",
          "tournamentStatus": "IN_PROGRESS",
          "matchStatus": "LINEUP_CONFIRMED",
          "assignmentStatus": "PUBLISHED",
          "fixturePublished": true,
          "teamsResolved": true,
          "schedulePublished": true,
          "crewPublished": true,
          "publicationRevision": 1,
          "scheduledDate": "2026-11-29T03:51:00.000Z",
          "canPrepare": true,
          "canConfirmLineup": false,
          "canStart": true,
          "lineupsConfirmed": true,
          "kickoffReached": true,
          "issues": []
        },
        "publicLineups": 0,
        "publicResult": null,
        "publicEvents": 0
      },
      {
        "sample": "C_KO",
        "status": "LINEUP_CONFIRMED",
        "contextKeys": [
          "match",
          "schedule",
          "home",
          "away",
          "tournament",
          "roundLabel",
          "groupName",
          "venueName",
          "venueLocation",
          "assignment",
          "crew",
          "result",
          "report",
          "rules",
          "playerNames",
          "clock",
          "shootout",
          "operationRules",
          "readiness",
          "preparation",
          "lineups",
          "events"
        ],
        "readiness": {
          "matchId": "0b2d2ead-f3b4-4847-b6ca-be95a8b79c56",
          "tournamentId": "dba8817f-49e9-4208-857a-c225e5e49345",
          "tournamentStatus": "IN_PROGRESS",
          "matchStatus": "LINEUP_CONFIRMED",
          "assignmentStatus": "PUBLISHED",
          "fixturePublished": true,
          "teamsResolved": true,
          "schedulePublished": true,
          "crewPublished": true,
          "publicationRevision": 1,
          "scheduledDate": "2026-11-29T03:52:00.000Z",
          "canPrepare": true,
          "canConfirmLineup": false,
          "canStart": true,
          "lineupsConfirmed": true,
          "kickoffReached": true,
          "issues": []
        },
        "publicLineups": 0,
        "publicResult": null,
        "publicEvents": 0
      },
      {
        "sample": "C_HYBRID",
        "status": "LINEUP_CONFIRMED",
        "contextKeys": [
          "match",
          "schedule",
          "home",
          "away",
          "tournament",
          "roundLabel",
          "groupName",
          "venueName",
          "venueLocation",
          "assignment",
          "crew",
          "result",
          "report",
          "rules",
          "playerNames",
          "clock",
          "shootout",
          "operationRules",
          "readiness",
          "preparation",
          "lineups",
          "events"
        ],
        "readiness": {
          "matchId": "81a95a3c-6b00-48a4-b970-5f7707c9425c",
          "tournamentId": "836edd0c-35c9-4733-a3ba-312439a6c028",
          "tournamentStatus": "IN_PROGRESS",
          "matchStatus": "LINEUP_CONFIRMED",
          "assignmentStatus": "PUBLISHED",
          "fixturePublished": true,
          "teamsResolved": true,
          "schedulePublished": true,
          "crewPublished": true,
          "publicationRevision": 1,
          "scheduledDate": "2026-11-30T03:52:00.000Z",
          "canPrepare": true,
          "canConfirmLineup": false,
          "canStart": false,
          "lineupsConfirmed": true,
          "kickoffReached": false,
          "issues": [
            {
              "code": "MATCH_KICKOFF_NOT_REACHED",
              "message": "Chưa đến giờ thi đấu theo lịch chính thức."
            }
          ]
        },
        "publicLineups": 0,
        "publicResult": null,
        "publicEvents": 0
      }
    ],
    "limitations": [
      "Protected /teams includes internal contact/owner fields for Viewer/Player while foreign detail is403; recorded policy inconsistency, not changed.",
      "All sample clocks remain unstarted; public lineups are0 before live publication. Do not infer public starting status from an accepted invitation or official roster.",
      "Hybrid sample kickoff is30/11/2026, so canStart isfalse until actual scheduled time; no clock or date bypass."
    ]
  },
  "csvValidation": {
    "accountRows": 960,
    "accountColumns": 9,
    "distinctAccountIds": 960,
    "distinctEmails": 960,
    "playerRows": 900,
    "playerColumns": 12,
    "distinctPlayerIds": 900,
    "distinctPlayerUserIds": 900,
    "distinctStudentIds": 900,
    "activeMemberships": 810,
    "historicalMemberships": 90,
    "missingTeamNames": 0,
    "sensitiveHeaders": 0
  },
  "finalHealth": [
    {
      "port": 5173,
      "status": 200
    },
    {
      "port": 8080,
      "status": 200
    },
    {
      "port": 3001,
      "status": 200
    },
    {
      "port": 3003,
      "status": 200
    },
    {
      "port": 3004,
      "status": 200
    },
    {
      "port": 3005,
      "status": 200
    },
    {
      "port": 3006,
      "status": 200
    }
  ],
  "healthEvidence": "Actual GET / on5173 and /health on8080/3001/3003/3004/3005/3006 returned200 after runtime restoration; no SMTP delivery test.",
  "accountStateRepair": {
    "verifiedAt": "2026-11-29T05:20:05.718Z",
    "accountKey": "viewer12",
    "method": "Existing Admin PATCH /users/:id, then GET and real login denial",
    "before": {
      "accountStatus": "ACTIVE",
      "isActive": false
    },
    "after": {
      "accountStatus": "LOCKED",
      "isActive": false
    },
    "blockedLoginStatus": 401,
    "historyAndInAppNotification": "Existing handler owns history and in-app notification; no SMTP endpoint invoked. These side effects were not separately queried.",
    "countsChanged": false
  }
}
```

</details>

## Trạng thái giải

| Khóa | Giải | ID | Trạng thái |
| --- | --- | --- | --- |
| B_RR | Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông | a0657589-7cb1-4851-80b0-a77dc47fa560 | OPEN_REGISTRATION |
| B_KO | Cúp Giao hữu Sinh viên Thành phố – Sân 11 | ed9c9f40-0c38-43df-8f0e-7ff664595113 | OPEN_REGISTRATION |
| B_HYBRID | Giải bóng đá 5 người Khối trường Thành phố – Cúp Kết nối | 4d415ba3-f93a-4e05-be46-8333d6dac043 | OPEN_REGISTRATION |
| C_RR | HUTECH Campus League – Sân 7 | c55c2048-4920-4d98-999c-f4735694f1bd | IN_PROGRESS |
| C_KO | UEH Cúp Đoàn kết – Sân 11 | dba8817f-49e9-4208-857a-c225e5e49345 | IN_PROGRESS |
| C_HYBRID | Cúp Giao lưu Sinh viên – Futsal Thành phố | 836edd0c-35c9-4733-a3ba-312439a6c028 | IN_PROGRESS |
| D_E2E | Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt | 20ae113e-fa47-4fdd-993c-e32941294131 | OPEN_REGISTRATION |
| A_OPEN | Cúp Tân Sinh viên Thành phố – Mở đăng ký mới | c12be26a-2801-4850-ab5a-9978c3d3e869 | OPEN_REGISTRATION |


## Trận dành riêng và các mẫu chuẩn bị

| Thông tin | Giá trị |
| --- | --- |
| Giải | C_RR — HUTECH Campus League – Sân 7 |
| Tournament ID | c55c2048-4920-4d98-999c-f4735694f1bd |
| Match ID | 6e94446e-9ce2-4077-997c-fe80133615c9 |
| Hai đội | HUTECH Tình nguyện — HUTECH Kinh tế |
| Home team ID | f32c028c-d94c-4798-a227-20e9337ebaea |
| Away team ID | 5070dc4d-f912-4616-a03a-ed932eeef08c |
| Giờ thi đấu | 10:51:00 4/12/26 (UTC+07:00; 2026-12-04T03:51:00.000Z) |
| Phân công tại thời điểm ghi nhận | UNASSIGNED |
| BTC | btc04@sanco.test |


| Giải / trận | Hai đội | Giờ thi đấu | Tài khoản trọng tài chính | Chuẩn bị / giải | Đồng hồ |
| --- | --- | --- | --- | --- | --- |
| C_RR — 46a0b576-4159-4be0-96a8-c7612e2b5606 | HUTECH Kinh tế — HUTECH Điện - Điện tử | 10:51:00 29/11/26 (UTC+07:00; 2026-11-29T03:51:00.000Z) | referee01@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |
| C_KO — 0b2d2ead-f3b4-4847-b6ca-be95a8b79c56 | UEH Tình nguyện — UEH Ngoại ngữ | 10:52:00 29/11/26 (UTC+07:00; 2026-11-29T03:52:00.000Z) | referee03@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |
| C_HYBRID — 81a95a3c-6b00-48a4-b970-5f7707c9425c | TDC Điện - Điện tử — UEF Điện - Điện tử | 10:52:00 30/11/26 (UTC+07:00; 2026-11-30T03:52:00.000Z) | referee07@sanco.test | LINEUP_CONFIRMED; BTC đã mở điều hành giải | Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả |


Trận dành riêng phải tiếp tục không có crew cho đến khi người dùng kiểm thử email thật. Mẫu LINEUP_CONFIRMED chứng minh bước nộp/kiểm tra đội hình qua API; không chứng minh đã bắt đầu đồng hồ, diễn biến, công nhận kết quả hoặc hoàn tất giải.

## Bản xuất tra cứu

Bản xuất đã đối soát từ state của lần chạy hoàn tất: [960 tài khoản](./SYSTEM_TEST_ACCOUNTS.csv) và [900 cầu thủ](./SYSTEM_TEST_PLAYERS.csv). Các tệp CSV không chứa mật khẩu, password hash, token hoặc cấu hình SMTP.

## Bằng chứng và giới hạn

Stage đã hoàn thành: preflight, backup-reset, identities, organizations, identity-scenarios, prepare-BDA, registrations-BD, registration-scenarios, prepare-C, registrations-C, schedule-referee-C, match-preparation-samples, invariants, mail-drain, runtime-access.

Stage hoàn thành chỉ chứng nhận phần kiểm tra đã thực hiện. Email disabled ghi FAILED rõ ràng, không giả SMTP SENT; chưa kiểm thư đến inbox thật nếu không có bằng chứng riêng. Bước tạo mẫu chưa gọi đồng hồ, ghi sự kiện, biên bản hoặc công nhận kết quả, nên không chứng nhận E2E toàn giải hay giao diện BXH có kết quả.

Kiểm tra API/SQL và đăng nhập không thay cho ảnh chụp hoặc kiểm tra trực quan. Các giới hạn SOURCE ở mục 17 của baseline vẫn giữ nguyên; chuẩn bị fixture không phải nghiệm thu mọi nhánh nghiệp vụ. Backup đã được kiểm archive/list/hash chưa tương đương thử restore. Các database QA ngoài 8 database chính thức không bị xóa và không thuộc dữ liệu seed mới. Không reset lại sau khi hoàn tất.

## File được bổ sung hoặc chỉnh sửa trong nhiệm vụ này

- [.gitignore](../../.gitignore)
- [package.json](../../package.json)
- [scripts/system-test-data/automation-policy.cjs](../../scripts/system-test-data/automation-policy.cjs)
- [scripts/system-test-data/competition.cjs](../../scripts/system-test-data/competition.cjs)
- [scripts/system-test-data/documents.cjs](../../scripts/system-test-data/documents.cjs)
- [scripts/system-test-data/identity.cjs](../../scripts/system-test-data/identity.cjs)
- [scripts/system-test-data/legacy-seed-disabled.cjs](../../scripts/system-test-data/legacy-seed-disabled.cjs)
- [scripts/system-test-data/main.cjs](../../scripts/system-test-data/main.cjs)
- [scripts/system-test-data/manifest.cjs](../../scripts/system-test-data/manifest.cjs)
- [scripts/system-test-data/registration.cjs](../../scripts/system-test-data/registration.cjs)
- [scripts/system-test-data/reset.cjs](../../scripts/system-test-data/reset.cjs)
- [scripts/system-test-data/runtime.cjs](../../scripts/system-test-data/runtime.cjs)
- [scripts/system-test-data/verify.cjs](../../scripts/system-test-data/verify.cjs)
- [scripts/system-test-data/protected-fixtures.json](../../scripts/system-test-data/protected-fixtures.json)
- [scripts/test-seeds/Reset-OfficialSystemTestData.ps1](../../scripts/test-seeds/Reset-OfficialSystemTestData.ps1)
- [scripts/test-seeds/Run-TestSeed.ps1](../../scripts/test-seeds/Run-TestSeed.ps1)
- [scripts/test-seeds/Add-ExpandedSeed1.ps1](../../scripts/test-seeds/Add-ExpandedSeed1.ps1)
- [scripts/test-seeds/Add-Seed1OverlapToCurrent.ps1](../../scripts/test-seeds/Add-Seed1OverlapToCurrent.ps1)
- [scripts/test-seeds/Seed-DrawWorkspaceDemo.ps1](../../scripts/test-seeds/Seed-DrawWorkspaceDemo.ps1)
- [scripts/test-seeds/Reset-DrawWorkspaceDemo.ps1](../../scripts/test-seeds/Reset-DrawWorkspaceDemo.ps1)
- [scripts/test-seeds/Reset-Seed1ReviewWorkflow.ps1](../../scripts/test-seeds/Reset-Seed1ReviewWorkflow.ps1)
- [scripts/test-seeds/Reset-Seed1PlayerScenario.ps1](../../scripts/test-seeds/Reset-Seed1PlayerScenario.ps1)
- [docs/SYSTEM_TEST_DATA_DESIGN.md](./SYSTEM_TEST_DATA_DESIGN.md)
- [docs/SYSTEM_TEST_GUIDE.md](./SYSTEM_TEST_GUIDE.md)
- [docs/SYSTEM_TEST_DATA_VERIFICATION.md](./SYSTEM_TEST_DATA_VERIFICATION.md)
- [docs/SYSTEM_TEST_ACCOUNTS.csv](./SYSTEM_TEST_ACCOUNTS.csv)
- [docs/SYSTEM_TEST_PLAYERS.csv](./SYSTEM_TEST_PLAYERS.csv)

Không chỉnh source UI, backend nghiệp vụ, schema, API, RBAC hoặc state machine. Bảy wrapper cũ dừng trước mọi thay đổi môi trường/Docker; thân script lịch sử được giữ lại. Các entrypoint seed cấp service/Compose opt-in vẫn còn như mã legacy, không được lệnh chính thức gọi và không tự chạy khi restart. Kiểm tra syntax Node và AST PowerShell đã đạt; không build lại toàn hệ thống vì không đổi ứng dụng.


