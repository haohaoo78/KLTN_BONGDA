# Lịch thi đấu cá nhân — Cầu thủ

Ngày kiểm tra: 02/12/2026. Trang hiện có: `/player?section=playerSchedule`, localhost:5173.

## Kết quả thay đổi

Giao diện lịch cá nhân được tổ chức lại ngay trong `PlayerParticipationWorkspace`, không thêm route hoặc trang song song. Giữ tiêu đề chính, sidebar và header hiện có. Chọn một đội và một giải từ lời mời đã xác nhận có hồ sơ đội được duyệt; không đưa lời mời chưa hợp lệ vào bộ lọc lịch.

Phần đầu trang hiển thị tên người đăng nhập, đội, vị trí/số áo đăng ký, bảng, giai đoạn và trạng thái tham gia. Thông tin đăng ký được ghi nhãn riêng; từng trận dùng số áo và vị trí từ danh sách thi đấu được phép công khai. Khi chưa có ảnh đại diện trong dữ liệu được cấp, dùng chữ viết tắt tên, không tạo ảnh thay thế giả.

Tách [ScheduleMatchRow](../../apps/web-client/src/components/ScheduleMatchRow.tsx) từ hàng trận của Đội trưởng thành component trình bày chung. Component nhận các ô trạng thái và thao tác từ actor; không tự cấp quyền hoặc chứa nghiệp vụ quản lý đội hình. Cả hai vai trò dùng cùng ngày giờ/sân, nhận diện hai đội, tỷ số, luân lưu, nhấn đội của mình và nhãn trận tiếp theo.

Tái sử dụng [teamSchedulePresentation](../../apps/web-client/src/utils/teamSchedulePresentation.ts) cho giai đoạn → bảng/lượt → vòng, nguồn đối thủ trên sơ đồ và hành trình chính thức. Lịch vòng bảng vẫn được giữ khi đội vào loại trực tiếp. Không tính lại quyền đi tiếp, kết quả hoặc thứ hạng ở frontend. Các trận đã xác định đội từ ô sơ đồ vẫn xuất hiện khi chưa đủ hai đội hoặc chưa công bố lịch.

Thêm thống kê bấm để lọc Trận được chọn / Trận đã thi đấu / Trận bị treo giò; tab trạng thái trận; dropdown tình trạng cá nhân; lọc giai đoạn, lượt, vòng, đối thủ; đặt lại và số trận phù hợp. Nhóm lịch có thể thu gọn. Responsive đã kiểm tra ở 390px, 900px, 1024px và desktop 1440px.

## Quy tắc trình bày dữ liệu và phân quyền

| Thông tin | Nguồn/cách hiển thị |
| --- | --- |
| Phạm vi tham gia | API lời mời của chính người đăng nhập; `ACCEPTED` và đăng ký `APPROVED` |
| Lịch, tỷ số, sân | Fixture, lịch công bố và live-state hiện có, cùng nguồn với BTC/Đội trưởng |
| Chưa có danh sách được phép xem | Chưa xác định đội hình; không kết luận không được chọn hoặc vắng mặt |
| Có/không có tên | Chỉ xác định sau khi backend trả danh sách công khai của chính đội |
| Được chọn hợp lệ | Có tên trong danh sách được phép công khai và không bị treo giò theo kết quả kiểm tra trận |
| Đã thi đấu | Cầu thủ xuất phát trong danh sách công khai đã qua kiểm tra khi có thời điểm bắt đầu thật; dự bị cần sự kiện vào sân/bổ sung vào sân |
| Dự bị chưa vào sân | Không được tính ra sân chỉ vì có tên dự bị, thuộc roster hoặc nhận thẻ trên ghế dự bị |
| Dự bị không vào sân | Trận kết thúc, có thời điểm bắt đầu thật và không ghi nhận sự kiện vào sân |
| Bàn thắng, thẻ, thay người | Các sự kiện công khai đúng `playerId` và `teamId`; không phân bổ tỷ số chung thành thành tích cá nhân |
| Treo giò | API tư cách thi đấu theo từng trận; không áp dụng hằng số số trận phạt hoặc tự xóa khi đổi giai đoạn |
| Danh sách còn tên nhưng có án mới | Cảnh báo treo giò được ưu tiên; không hiển thị như được chọn đủ điều kiện, ghi rõ danh sách cần cập nhật nếu còn tên |
| Kỷ luật chưa xác minh | Giữ lịch của đội, hiển thị chưa xác minh; không khẳng định đủ điều kiện, số trận bị treo giò hiển thị chưa xác định |
| Hành trình, vô địch | Danh tính/winner chính thức của sơ đồ và trạng thái hoàn thành giải; không lấy thứ hạng bảng của giải kết hợp làm thứ hạng toàn giải |

Giữ SSE `match-update`/`sync-required` và cơ chế tải lại khi mất kết nối. Không giữ lựa chọn cầu thủ của trận trước làm mặc định cho trận mới. Không gọi API squad nội bộ từ giao diện Cầu thủ. Không có nút chuẩn bị, sửa đội hình, đổi số áo/vị trí trận, gửi lại hoặc xác nhận thay trọng tài.

`Xem chi tiết`/`Xem kết quả` dùng trang chi tiết trận hiện có. `Xem đội hình` chỉ xuất hiện khi có danh sách được phép công khai và dẫn tới trang chi tiết có tab Đội hình chỉ đọc. Chi tiết cá nhân/treo giò dùng modal thông tin, không có thao tác nghiệp vụ.

## File được chỉnh trong lượt này

| File | Thay đổi |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Truyền tên hồ sơ người đăng nhập cho workspace Cầu thủ |
| [PlayerParticipationWorkspace.tsx](../../apps/web-client/src/components/PlayerParticipationWorkspace.tsx) | Tổ chức lại nhánh lịch cá nhân, bộ lọc, dữ liệu công khai, thống kê, lịch sử và thông tin kỷ luật |
| [ScheduleMatchRow.tsx](../../apps/web-client/src/components/ScheduleMatchRow.tsx) | Hàng trận dùng chung, nhận trạng thái/thao tác theo actor |
| [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) | Tái sử dụng hàng trận vừa tách, giữ nguyên trạng thái/nút/quyền Đội trưởng |
| [playerSchedulePresentation.ts](../../apps/web-client/src/utils/playerSchedulePresentation.ts) | Quy tắc trình bày và lọc trạng thái cá nhân |
| [player-schedule.css](../../apps/web-client/src/components/player-schedule.css) | Thông tin cá nhân, cảnh báo, thao tác chỉ xem và responsive |
| [playerSchedulePresentation.test.mjs](../../apps/web-client/scripts/playerSchedulePresentation.test.mjs) | 12 bài kiểm tra trạng thái và giới hạn suy diễn |
| [player-schedule-ui.cjs](../../output/player-schedule-ui.cjs) | Kiểm thử UI bằng tài khoản/dữ liệu thực tế và chụp ảnh |
| [player-schedule-actions.cjs](../../output/player-schedule-actions.cjs) | Kiểm tra nút xem và các kiểm tra âm về phân quyền |
| [PLAYER_SCHEDULE_UI_REVIEW.md](./PLAYER_SCHEDULE_UI_REVIEW.md) | Báo cáo này |

Không thay đổi API/backend, nghiệp vụ đội hình/kiểm tra trước trận/thẻ phạt/treo giò hoặc thuật toán lịch/đi tiếp. Không chỉnh style của Đội trưởng, không reset/seed, không ghi trực tiếp database, không lưu/gửi đội hình, đổi thời gian hoặc kết quả để dựng tình huống. Một số file vốn đã có thay đổi từ công việc trước; bảng trên chỉ mô tả phạm vi lượt này.

## Kết quả kiểm thử

- TypeScript frontend: **PASS**.
- Build Docker riêng `web-client`, bao gồm build shared/Vite và cập nhật localhost: **PASS**. Vite vẫn có cảnh báo kích thước bundle lớn; không tuyên bố đã tối ưu bundle trong phạm vi này.
- Kiểm tra khoảng trắng bằng `git diff --check` trên phần thay đổi: **PASS**.
- Unit test: **32/32 PASS**, gồm 12 bài cá nhân, 12 bài lịch đội và 8 bài kiểm tra form đội hình hiện có.
- UI Cầu thủ: **20 nhóm PASS**, 1 nhóm chưa kiểm thử bằng thay đổi nghiệp vụ mới. [Kết quả JSON](../../output/preparation-audit/player-schedule-ui-results.json).
- Hồi quy Đội trưởng sau khi dùng chung component: **16 nhóm PASS**, gồm lịch, bộ lọc, nút mở form, hết quyền, ba thể thức và responsive. [Kết quả JSON](../../output/preparation-audit/team-schedule-ui-results.json).

Lệnh unit test:

```powershell
node --test apps/web-client/scripts/playerSchedulePresentation.test.mjs apps/web-client/scripts/teamSchedulePresentation.test.mjs apps/web-client/scripts/squadEditorValidation.test.mjs
```

| Ca UI thực tế | Kết quả |
| --- | --- |
| Vòng tròn: đội chưa có danh sách công khai | PASS — vẫn xem lịch, không kết luận không được chọn/vắng mặt |
| Đá chính và đã ra sân | PASS — hai trận trực tiếp của UEF Điện - Điện tử, khớp số áo/vị trí công khai và thời điểm bắt đầu |
| Được chọn dự bị | PASS — dự bị của trận đang diễn ra không mặc định đã thi đấu |
| Không được chọn | PASS — chỉ xuất hiện khi có danh sách công khai của đội không chứa cầu thủ |
| Dự bị không vào sân | PASS — năm trận hoàn thành của cầu thủ dự bị HITC Ngoại ngữ; lọc đã thi đấu không trả các trận đó |
| Dự bị vào sân | PASS — có sự kiện `REPLACEMENT_IN` thật |
| Treo giò còn hiệu lực | PASS — lịch không biến mất, cảnh báo cá nhân và chi tiết thẻ vàng thứ hai được hiển thị |
| Hoàn thành án | PASS — fixture có trạng thái `COMPLETED`, API cá nhân xác nhận không còn hiệu lực và UI không cảnh báo đang bị treo giò |
| Đội vào loại trực tiếp/vô địch giải kết hợp | PASS — đủ ba trận bảng + bán kết + chung kết, danh hiệu chính thức; không kế thừa đội hình trận trước |
| Loại trực tiếp thuần | PASS — UEH Tình nguyện đã có chung kết cùng nguồn đối thủ, đội hình trận mới chưa xác định |
| Đội bị loại | PASS — UEH Ngoại ngữ có thông báo kết thúc hành trình từ sơ đồ chính thức |
| Dropdown cá nhân, thống kê bấm/bỏ lọc, lọc kết hợp, đặt lại và thu gọn | PASS |
| Màn hình nhỏ/tablet/desktop | PASS — không tràn ngang ở các kích thước đã kiểm tra |
| Xem đội hình | PASS — trang chi tiết/tab Đội hình công khai, không có input/select để sửa |
| Quyền dữ liệu | PASS — lời mời chỉ thuộc người đăng nhập; PLAYER nhận HTTP 403 khi cố đọc squad nội bộ hoặc kỷ luật cá nhân người khác |
| API trên các trang chính đã giám sát | Không phát sinh 5xx |

## Giới hạn được giữ rõ ràng

1. Backend hiện chỉ công khai đội hình sau khi trận bắt đầu và hai đội đã được kiểm tra theo quy tắc hiện có. Cầu thủ có thể thấy Chưa xác định đội hình dù đội trưởng đã gửi trước trận. Không mở rộng quyền hoặc lấy bản nháp để lấp dữ liệu.
2. API công khai hiện không cấp `fieldChecks` riêng cho Cầu thủ. Vì vậy không thêm lựa chọn Vắng mặt/Không đủ điều kiện do kiểm tra tại sân khi không có căn cứ. Không mặc định chưa kiểm tra là vắng mặt. Treo giò được hiển thị từ API cá nhân có phân quyền riêng.
3. API tư cách cá nhân hiện trả kết quả treo giò theo trận, không trả đầy đủ quyết định, số trận còn lại hoặc quan hệ nguồn phạt cho Cầu thủ. Modal hiển thị kết quả xác minh và lịch sử thẻ công khai; không tự gán một thẻ làm nguyên nhân của án hoặc suy ra mức phạt. Thông tin chưa được công bố được ghi rõ và hướng dẫn đối chiếu đội trưởng/BTC.
4. Không dựng số phút thi đấu vì projection hiện có chưa đủ căn cứ đáng tin cậy để tính toàn bộ khoảng ra/vào sân.
5. Không phát sinh một lần gửi lại đội hình, một xác nhận trọng tài hoặc một quyết định kỷ luật mới chỉ để kiểm thử realtime. Đã kiểm tra các trạng thái thật có sẵn, cơ chế kết nối/tải lại và unit test thay danh sách công khai/án phạt/trận mới; chuỗi thay đổi mới từ ba actor đến UI Cầu thủ chưa chạy đầu-cuối.

## Ảnh trình duyệt thực tế

- [Desktop — lịch cá nhân](../../output/preparation-audit/player-schedule-desktop.png)
- [Mobile — đầu trang](../../output/preparation-audit/player-schedule-mobile.png)
- [Mobile — danh sách trận](../../output/preparation-audit/player-schedule-mobile-matches.png)
- [Giải kết hợp — đội vô địch](../../output/preparation-audit/player-schedule-champion.png)
- [Lịch sử bảng và loại trực tiếp](../../output/preparation-audit/player-schedule-hybrid-history.png)
- [Cảnh báo treo giò](../../output/preparation-audit/player-schedule-suspension.png)
- [Chi tiết treo giò và lịch sử thẻ](../../output/preparation-audit/player-schedule-suspension-detail.png)
- [Loại trực tiếp — hành trình chung kết](../../output/preparation-audit/player-schedule-knockout.png)
- [Đội hình công khai chỉ đọc](../../output/preparation-audit/player-schedule-public-lineup.png)


## Bổ sung sau rà soát điều hành – 02/12/2026

Endpoint kiểm tra treo giò cá nhân nay có projection chi tiết án của chính cầu thủ (nguồn, lý do, trận phát sinh, số trận đã chấp hành/còn lại và trạng thái). Modal lý do tại lịch cá nhân đã dùng dữ liệu này, thay cho giới hạn chỉ có boolean ở lượt trước. Không công khai hồ sơ nội bộ hoặc mở quyền xem thay người khác. [Báo cáo và giới hạn mới](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md).
