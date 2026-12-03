# Hồ sơ và thành tích thi đấu

Rà soát và triển khai trên Docker: 03/12/2026. Không reset, seed, tạo giải, sửa điều lệ hay ban hành danh hiệu trong lần triển khai này. Không bổ sung database/migration hoặc runtime service.

## Phần đã có và phần bổ sung

Trước thay đổi đã có thống kê chính thức theo giải, đội hình công khai, sự kiện trận, kết quả và dữ liệu xếp hạng/tổng kết. Hồ sơ cầu thủ công khai mới là modal thông tin cơ bản; chưa có API tổng hợp sự nghiệp, trang thành tích theo nhiều giải, lịch sử từng trận hoặc các điểm truy cập thống nhất.

Đã bổ sung:

- Trang hồ sơ dùng chung trong shell hiện tại của Khách, Viewer, Cầu thủ, Đội trưởng, BTC và Trọng tài. Dùng URL có `profile`, `profileId`, `profileTab`; không thêm mục sidebar. Giữ header/sidebar và kiểm tra biểu mẫu chưa lưu trước khi mở hồ sơ.
- Hồ sơ cầu thủ có Tổng quan, Thành tích, Lịch sử thi đấu. Có lọc theo giải; số trận thực sự tham gia, đá chính, vào sân từ dự bị, phút đáng tin cậy, bàn thắng, thẻ phạt, lịch sử giải và từng trận. Số áo/vị trí trận tách khỏi thông tin CLB.
- Hồ sơ đội có Tổng quan, Thành viên, Lịch thi đấu & kết quả, Thành tích. Có lọc giải; trận, thắng/hòa/thua, bàn thắng/bại, hiệu số, tỷ lệ thắng, các ô vô địch/á quân/hạng ba và lịch sử giải.
- Tab Thống kê trong chi tiết giải: Cầu thủ, Đội bóng, Vua phá lưới và Thẻ phạt. Đồng số bàn xếp đồng hạng, không tự trao danh hiệu.
- Tên cầu thủ trong đội hình, thành viên, bảng ghi bàn/thống kê mở cùng hồ sơ. Tên đội trong danh bạ, lịch, BXH, sơ đồ, chi tiết trận và tổng kết có liên kết hồ sơ. Nút truy cập bản thân tại Tài khoản của tôi; thành tích đội tại Đội bóng của tôi.
- Bổ sung nhãn danh hiệu cá nhân trong tổng kết, thể hiện đúng tình trạng chưa có cơ chế ban hành danh hiệu được lưu trữ, không tạo danh hiệu giả.

## Quy tắc dữ liệu

1. Chỉ trận `VERIFIED`/`LOCKED` có kết quả `APPROVED` thuộc sơ đồ công bố hiện hành được cộng vào thành tích chính thức. Lịch đội vẫn hiển thị các trận công khai chưa diễn ra, với tỷ số chưa chính thức để trống.
2. Cầu thủ cần đội hình đã xác nhận và có thời điểm bắt đầu thật. Đá chính từ đội hình chính thức; dự bị chỉ được tính khi có sự kiện vào sân/thay thế thực tế. Không đếm số lần vào sân thành nhiều trận; dự bị chưa vào sân có 0 trận, thẻ ở ghế dự bị vẫn được thống kê riêng.
3. Dùng thời lượng từng hiệp đã lưu và mốc vào/ra, rời sân, trở lại, truất quyền. Không đưa nghỉ giữa hiệp vào phút thi đấu, không lấy mặc định 50/90 phút hoặc số phút hiện tại trên đồng hồ để suy đoán. Thiếu mốc đáng tin cậy trả `null`, UI ghi Chưa đủ dữ liệu. Các trận hành chính được xử lý theo hợp đồng thống kê hiện có, không tự sinh phút/trận/bàn cho cầu thủ.
4. Loại sự kiện hủy, chỉ lấy sự kiện công khai đang hiệu lực. Phân biệt bàn thường, phạt đền trong trận, phản lưới, luân lưu và tỷ số hành chính. Khi số bàn sự kiện chưa khớp kết quả, cảnh báo đối soát và chỉ hiển thị phần đã xác minh.
5. Thẻ vàng thứ hai được cộng vào số vàng và số lần truất quyền, tách với đỏ trực tiếp. Không tự suy ra số trận treo giò hoặc tiêu chí danh hiệu từ số thẻ.
6. Các giải tham gia lấy từ roster đã được duyệt và lịch sử đội hình/kết quả chính thức, không từ lời mời đang chờ hoặc roster chung chưa hợp lệ. Vì vậy một giải đã đăng ký hợp lệ có thể có 0 trận đã thi đấu.
7. Thành tích đội có thể gồm tỷ số/kết quả hành chính đã được công nhận, và kết quả thắng luân lưu theo người thắng chính thức. Vô địch, á quân, hạng ba chỉ cộng khi giải `COMPLETED` và có dữ liệu chính thức tương ứng. Vòng tròn dùng BXH chính thức hoàn tất; loại trực tiếp/kết hợp dùng chung kết và trận tranh hạng ba. Không mặc định hai đội cùng hạng ba.
8. Tính lại từ nguồn ở mỗi request, không ghi bộ đếm cộng dồn. Đính chính sự kiện/kết quả và việc gửi lại yêu cầu không cộng trùng. UI dùng cơ chế invalidation/realtime hiện có và có thể tải lại.
9. Liên kết các hồ sơ cầu thủ cũ/mới bằng tài khoản nội bộ, không ghép theo tên hoặc số áo. Dữ liệu từng trận giữ `playerId`, `teamId`, giải, số áo và vị trí của trận đó. Không chỉ tra thành viên CLB hiện tại để lấy tên cầu thủ lịch sử.
10. API công khai không trả email, ngày sinh, mã sinh viên, điện thoại, minh chứng, user ID hoặc hồ sơ yêu cầu nội bộ. Không trả bản nháp đội hình của đội trưởng.

## API và ownership

- `GET /public/players/:id/achievements?tournamentId=...`: tổng hợp cầu thủ ở Match.
- `GET /public/teams/:id/achievements?tournamentId=...`: tổng hợp đội ở Match.
- `GET /players/my-sport-profile`: Organization trả liên kết hồ sơ thuộc người đăng nhập; anonymous bị chặn.
- API `/tournaments/:id/statistics` được mở rộng tương thích với các trường mới.
- Organization cung cấp nguồn danh tính/roster qua API internal có trusted key; Gateway chặn `/api/internal/**`. Match chỉ truy cập database của mình; không truy cập database Organization/Tournament.
- Nguồn công khai kiểm tra trạng thái giải ở backend, không hiển thị DRAFT. API thành tích đặt `Cache-Control: no-store`.

Tệp chính: [careerStatisticsService](../services/match-service/src/services/careerStatisticsService.ts), [officialPlayerPerformance](../services/match-service/src/services/officialPlayerPerformance.ts), [officialStatisticsService](../services/match-service/src/services/officialStatisticsService.ts), [nguồn danh tính](../services/organization-service/src/repositories/publicCareerRepository.ts), [controller hồ sơ](../services/organization-service/src/controllers/publicCareerController.ts), [trang hồ sơ](../apps/web-client/src/components/EntityProfilePage.tsx), [liên kết dùng chung](../apps/web-client/src/components/ProfileLink.tsx), [thống kê giải](../apps/web-client/src/components/TournamentStatisticsPanel.tsx), [API client](../apps/web-client/src/api/achievements.ts), [CSS](../apps/web-client/src/components/sport-achievements.css).

## Đăng nhập và thao tác xem

Dùng mật khẩu bộ demo hiện tại; không ghi mật khẩu/secret vào tài liệu.

- **Cầu thủ** `sancodemo.t01.player08@gmail.com`: chọn actor Cầu thủ → **Tài khoản của tôi** → **Xem thành tích cá nhân**. Hoặc **Đội bóng của tôi** → **Xem thành tích đội bóng**; tab Thành viên → bấm tên một cầu thủ.
- **Đội trưởng** `sancodemo.t01.captain@gmail.com`: actor Đội trưởng → **Đội bóng của tôi** → chọn **IUH Cơ khí** → **Xem thành tích đội bóng** → tab Thành tích. Có thể chọn TEST 04 trong bộ lọc để đối chiếu trận đã được công nhận.
- **BTC** `sancodemo.btc@gmail.com`, **Trọng tài** `sancodemo.referee04@gmail.com`, hoặc Khách không đăng nhập: mở **Lịch & kết quả** → trận TEST 04 đã có kết quả → **Đội hình** → bấm tên cầu thủ; bấm tên/logo đội để xem hồ sơ đội.
- Mở chi tiết **TEST 04** → **Thống kê** → Vua phá lưới/Cầu thủ/Thẻ phạt → bấm tên cầu thủ hoặc tên đội. Tại BXH hoặc tổng kết, bấm tên đội mở cùng hồ sơ.
- Trong hồ sơ, đổi Giải đấu giữa Tất cả và từng giải, chọn Lịch sử thi đấu để xem số áo, vị trí, thời gian và sự kiện từng trận; bấm tên giải hoặc trận để xem chi tiết.

## Kiểm thử

- Match: 21 test của `careerStatistics.test.cjs` và `competitionProjection.test.cjs` đạt. Bao gồm đính chính/hủy sự kiện, không đếm lại, phút qua các hiệp, dự bị chưa vào sân, đỏ/vàng thứ hai, luân lưu, hành chính, điều kiện tổng kết và bảo toàn phần đóng góp từ đội cũ/mới.
- Organization: test `publicCareer.test.cjs` đạt, đối chiếu các player ID cùng tài khoản và whitelist dữ liệu công khai.
- Web: 50 test liên quan đạt, gồm profile navigation, lịch cầu thủ/đội, phân quyền menu và tổng kết hạng ba. Test tổng kết được cập nhật để kiểm tra nội dung nhãn sau khi tên đội trở thành liên kết.
- Build Match, Organization, Gateway và Web trong Docker; typecheck Web. Áp dụng 4 container cần thiết, sau đó cập nhật cuối Organization/Web. Môi trường các container giữ nguyên, không chạy seed/migration. [Deploy](../output/achievements/deploy.json), [deploy cuối](../output/achievements/final-deploy.json).
- API Docker thực: so sánh với SQL chỉ đọc; đá chính **2 trận/100 phút**, dự bị vào sân **2 trận/40 phút**, dự bị chưa vào sân **0 trận/0 phút**. IUH Cơ khí tại TEST 04: **2 trận, 2 thắng, 5 bàn thắng, 2 bàn thua** ở thời điểm kiểm tra. Đối chiếu 7 dòng tổng hợp thẻ của các trận được công nhận; TEST 03 chưa có kết quả chính thức trả thống kê rỗng. Khách và 4 tài khoản thật nhận cùng số liệu. Anonymous không gọi được hồ sơ của tôi; đường internal bị chặn; mã hồ sơ sai trả 400. [Bằng chứng API](../output/achievements/api.json).
- Browser Docker thực: đội hình → hồ sơ cầu thủ; lọc giải/lịch sử; BXH/tổng kết → hồ sơ đội; thống kê ghi bàn → hồ sơ; Cầu thủ từ tài khoản cá nhân; Đội trưởng từ Đội bóng của tôi; màn hình 390px không tràn ngang toàn trang. [Bằng chứng UI](../output/achievements/ui.json).

### Giới hạn được giữ rõ

- Hiện chưa có dữ liệu kiến tạo hoặc quy trình/schema ban hành danh hiệu cá nhân. UI ghi Chưa thu thập/Chưa có danh hiệu được ban hành, không hiển thị 0 kiến tạo hoặc tự trao Vua phá lưới.
- Dữ liệu Docker hiện có 4 giải, chưa có giải ở trạng thái `COMPLETED`. Điều kiện cộng huy chương sau tổng kết được kiểm thử tự động; không tự kết thúc thêm giải, thay đổi kết quả hay tạo danh hiệu thật để thử.
- Đính chính được kiểm thử ở lớp tổng hợp bằng phiên bản sự kiện hiện hành/đã hủy. Không gửi một hồ sơ đính chính mới hoặc thay kết quả trận thật chỉ để kiểm thử UI.
- Đổi đội được kiểm thử nguồn định danh và tổng hợp; không chuyển cầu thủ thật giữa đội trong lần kiểm tra này.
- Khi chạy mở rộng `refereePortal.test.cjs`, còn 8 test chưa đạt ở fixture đồng hồ/luồng điều hành và kiểm tra trước trận. Những test này không được tính vào 72 test liên quan đã đạt ở trên. Không sửa nghiệp vụ trọng tài trong phạm vi thành tích này và không tuyên bố toàn bộ test suite đạt. [Kết quả chạy mở rộng](../output/achievements/web-tests.txt).

Ảnh: [cầu thủ](../output/achievements/player-achievements.png), [lịch sử cầu thủ](../output/achievements/player-match-history.png), [đội bóng](../output/achievements/team-achievements.png), [thống kê giải](../output/achievements/tournament-statistics.png), [điện thoại](../output/achievements/player-mobile.png), [truy cập từ tài khoản](../output/achievements/player-own-account-entry.png).
