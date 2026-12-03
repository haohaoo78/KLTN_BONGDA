# Rà soát giao diện Lịch của đội — Đội trưởng

Ngày kiểm tra: 02/12/2026. Trang: `/team?section=myTeamMatches`, frontend localhost:5173.

## Phạm vi đã thực hiện

Giữ một tiêu đề chính có sẵn của trang, sidebar và header. Hai bộ chọn chính là đội thuộc quyền quản lý và giải của đội đó; mặc định chọn một đội/giải cụ thể. Bỏ bộ lọc giải/đội/ngày bị lặp và khu vực thông báo lớn khi không có trận trực tiếp.

Phần tổng quan gọn gồm nhận diện đội, thể thức, bảng, giai đoạn, số trận hoàn thành và hành trình từ dữ liệu chính thức. Ba ô thống kê có thể bật/tắt lọc nhanh. Tab trạng thái trận, dropdown trạng thái đội hình, lượt, vòng, giai đoạn phù hợp và tìm đối thủ kết hợp được với nhau; có đặt lại và số kết quả.

Tham khảo cách phân giai đoạn/vòng, tiêu đề nhóm và thao tác thu gọn của Bước 5, qua [DrawDemoScheduleWorkspace](../../apps/web-client/src/components/DrawDemoScheduleWorkspace.tsx), [ScheduleMatchGroups](../../apps/web-client/src/components/ScheduleMatchGroups.tsx) và dữ liệu trình bày sơ đồ chính thức hiện có. Lịch của đội dùng giai đoạn → bảng/lượt → vòng, không dùng ngày làm cấu trúc chính. Chỉ đưa vào các trận có danh tính đội được backend xác định. Giữ lịch vòng bảng khi có trận loại trực tiếp; nguồn đối thủ chưa xác định dùng tên vòng và vị trí trận trên sơ đồ.

Mỗi trận là một hàng gồm thời gian/sân, hai đội và tỷ số, trạng thái/thời hạn, thao tác. Đội đang quản lý và trận tiếp theo có nhấn cam. Giữ tỷ số chính thức, tỷ số trực tiếp và thông tin luân lưu từ API hiện có. Logo có sẵn được sử dụng; khi chưa có ảnh, hiển thị chữ viết tắt của đội.

Các nút mở cùng `MatchSquadEditor` hiện có. Trạng thái hiển thị và bộ lọc Cần xử lý xét lịch đã công bố, trạng thái trận/giải, thời hạn theo điều lệ, yêu cầu trọng tài, quyền nộp bổ sung và khóa cam kết. Đội hình không hợp lệ không được trình bày như đã xác nhận đủ điều kiện. Yêu cầu trọng tài vẫn tìm được trong dropdown khi đồng thời có lỗi cần cập nhật. Trận hết quyền chỉ cho xem và hướng dẫn liên hệ trọng tài/BTC nếu còn vấn đề.

Đội đã được xác định trong ô sơ đồ nhưng thông tin hai đội của trận chưa hoàn tất vẫn thấy trận tiếp theo; chưa mở quyền chuẩn bị và chưa gọi API đội hình của trận chưa có đủ phạm vi sở hữu. Không tự tính lại đội đi tiếp hoặc sửa quyền backend. Đồng hồ hiển thị sử dụng thời gian hiệu lực từ server, kể cả khi có chế độ thời gian demo đang hoạt động. SSE và cơ chế tải lại sẵn có được giữ nguyên.

## File thay đổi trong lượt công việc này

| File | Nội dung |
| --- | --- |
| [TeamSchedulePanel.tsx](../../apps/web-client/src/components/TeamSchedulePanel.tsx) | Phạm vi đội/giải cụ thể và hai bộ chọn chính |
| [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) | Nhánh trình bày riêng khi bật chuẩn bị đội hình của đội trưởng, tải dữ liệu và nối form hiện có |
| [team-schedule.css](../../apps/web-client/src/components/team-schedule.css) | Bố cục hàng, thống kê, lọc, nhóm và responsive |
| [teamSchedulePresentation.ts](../../apps/web-client/src/utils/teamSchedulePresentation.ts) | Hàm trình bày trạng thái/quyền, nhóm lịch, tên vòng/nguồn đối thủ và hành trình chính thức |
| [teamSchedulePresentation.test.mjs](../../apps/web-client/scripts/teamSchedulePresentation.test.mjs) | 12 bài kiểm thử quyền, thời hạn, điều kiện, nhóm lịch và dữ liệu chính thức |
| [team-schedule-ui.cjs](../../output/team-schedule-ui.cjs) | Kiểm thử trình duyệt trên tài khoản/dữ liệu thật và chụp ảnh |
| [team-schedule-responsive.cjs](../../output/team-schedule-responsive.cjs) | Kiểm tra bổ sung lọc Cần xử lý có kết quả và tablet |
| [TEAM_SCHEDULE_UI_REVIEW.md](./TEAM_SCHEDULE_UI_REVIEW.md) | Báo cáo này |

Một số file nguồn đã có thay đổi từ công việc trước; bảng này chỉ mô tả phần được thực hiện cho Lịch của đội trong lượt hiện tại. Không sửa backend, API, thuật toán lịch/đi tiếp hoặc form đội hình. Không reset, seed, ghi trực tiếp database, lưu/gửi đội hình, tạo yêu cầu trọng tài, điều khiển thời gian hay đổi kết quả để dựng dữ liệu kiểm tra.

## Kết quả xác minh

- `pnpm --filter @sfl/web-client typecheck`: PASS.
- Build Docker riêng `web-client`, bao gồm build shared và Vite: PASS. Đã cập nhật container frontend localhost. Vite còn cảnh báo kích thước bundle lớn; chưa tối ưu bundle trong phạm vi này.
- `node --test apps/web-client/scripts/teamSchedulePresentation.test.mjs apps/web-client/scripts/squadEditorValidation.test.mjs`: **20/20 PASS**; 12 bài trình bày lịch mới và 8 bài bảo toàn kiểm tra form hiện có.
- Kiểm thử Chrome thật: **16 nhóm PASS**, 1 nhóm chưa chạy đầu-cuối. Chi tiết máy đọc được: [team-schedule-ui-results.json](../../output/preparation-audit/team-schedule-ui-results.json).

| Kiểm tra trình duyệt | Kết quả |
| --- | --- |
| Vòng tròn IUH: một tiêu đề, hai bộ chọn, đủ 5 trận, không lặp khu vực lịch | PASS |
| Nút Cập nhật của IUH Cơ khí mở đúng form và trận hiện có | PASS |
| Tất cả 12 lựa chọn dropdown đội hình, bao gồm Tất cả và Cần xử lý | PASS; các trạng thái chưa có trong tập trận trả danh sách rỗng |
| Bấm lại thống kê để bỏ lọc; trạng thái trận + lượt + đối thủ; đặt lại | PASS |
| Thu gọn/mở lại lượt | PASS |
| Màn hình 390px, tablet 900px/1024px và desktop 1440px | PASS; không tràn ngang |
| IUH Điện - Điện tử chưa nộp: Chuẩn bị mở form cũ, Cần xử lý có đúng trận và nút còn quyền | PASS; không lưu/gửi |
| Loại trực tiếp UEH Tình nguyện: có bán kết và chung kết sau thắng bán kết | PASS; chung kết hiển thị nguồn Thắng Bán kết · Trận 2, chưa mở chuẩn bị khi thông tin hai đội chưa đủ |
| Kết hợp HITC Ngoại ngữ: 3 trận bảng + bán kết + chung kết | PASS; đủ lịch sử và danh hiệu Vô địch/Hạng 1 chính thức |
| UEF Điện - Điện tử: lọc hai trận trực tiếp hiện có | PASS |
| UEH Kinh tế hết quyền gửi: chỉ xem, không có nút sửa và không lọt vào Cần xử lý | PASS |
| IUH Ngoại ngữ có yêu cầu chỉnh sửa đã hết hạn | PASS; hiển thị Cần cập nhật/yêu cầu trọng tài, chỉ Xem đội hình, hướng dẫn trọng tài/BTC, loại khỏi Cần xử lý |
| Các request được quan sát trên những trang kiểm tra chính | Không có lỗi 5xx; lỗi 409 do chưa phân công trọng tài là khóa nghiệp vụ được hiển thị rõ |

## Giới hạn chưa kiểm thử đầu-cuối

- Không phát sinh một yêu cầu sửa/nộp bổ sung còn hiệu lực hoặc một án treo giò mới chỉ để thử trang. Các biên thời hạn, khóa cam kết, lỗi cầu thủ làm mất hiệu lực xác nhận, tên/lý do cầu thủ và khả năng tìm yêu cầu sửa đồng thời với lỗi cập nhật đã kiểm tra bằng unit test. Việc xử lý yêu cầu còn hiệu lực từ nút đến gửi lại thành công chưa chạy trên bản giao diện lịch này.
- Đã kiểm tra đường đi bán kết → chung kết và vòng bảng → loại trực tiếp từ sơ đồ chính thức có sẵn. Chưa chạy một trận mới để quan sát việc chuyển vòng ngay trong một phiên SSE; kết nối trực tiếp và cơ chế cập nhật hiện có được giữ nguyên.
- API đội hình hiện có cung cấp danh sách chờ và số cầu thủ có mặt/tối thiểu, nhưng không cung cấp một thời điểm hết hạn chờ QĐ11 riêng cho trang đội trưởng. Trang hiển thị số người theo dữ liệu đó và hướng xử lý bởi trọng tài; không dựng bộ đếm thời gian chờ bằng hằng số ở frontend.
- Thứ hạng chung cuộc chỉ xuất hiện khi có nguồn chính thức phù hợp. Không lấy thứ hạng vòng bảng của giải kết hợp làm thứ hạng toàn giải; khi chưa có thứ hạng được công bố, hiển thị rõ chưa có thông tin.

## Ảnh trình duyệt thực tế

- [Desktop — lịch vòng tròn](../../output/preparation-audit/team-schedule-desktop.png)
- [Mobile — đầu trang](../../output/preparation-audit/team-schedule-mobile.png)
- [Mobile — các trận và thao tác](../../output/preparation-audit/team-schedule-mobile-matches.png)
- [Cần xử lý — trận chưa chuẩn bị thực tế](../../output/preparation-audit/team-schedule-actionable.png)
- [Loại trực tiếp — bán kết và chung kết](../../output/preparation-audit/team-schedule-knockout.png)
- [Kết hợp — tổng quan đội vô địch](../../output/preparation-audit/team-schedule-hybrid-champion.png)
- [Kết hợp — giữ toàn bộ lịch bảng và loại trực tiếp](../../output/preparation-audit/team-schedule-hybrid-history.png)
- [Yêu cầu chỉnh sửa đã hết hạn](../../output/preparation-audit/team-schedule-expired-correction.png)
- [Tablet 900px](../../output/preparation-audit/team-schedule-tablet-900.png)
