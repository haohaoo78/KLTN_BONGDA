# SÂN CỎ — Nghiệm thu UI/UX cuối cùng

Chrome và Docker tại localhost:5173, ngày 10/12/2026. Đối chiếu báo cáo rà soát V2 và bằng chứng bàn giao Prompt 1–5. Kết quả dưới đây phân biệt giao diện đã mở, trạng thái chỉ kiểm được một phần và trạng thái chưa kiểm chứng. Không dùng ảnh đợt trước để nâng mức xác nhận trong lần này.

**13 vấn đề:** 4 Đạt trong mẫu; 9 Đạt UI. **Checklist 30 mã:** 13 Đã mở; 11 NOT VERIFIED; 6 Một phần. Chưa thể chốt hồi quy toàn bộ do còn test lỗi hoặc bị bỏ qua và thiếu trạng thái nghiệp vụ phù hợp.

## 1. Đối chiếu V2-01 đến V2-13

| Mã | Giao diện | Kết quả | Quan sát thực tế |
| --- | --- | --- | --- |
| V2-01 | Sơ đồ ở Bảng xếp hạng | Đạt trong mẫu | Thấy các nhánh nối, tỷ số, đội thắng và trận hạng ba tách riêng trên TEST 04. [Ảnh 390 px](./ui-ux/final-acceptance/V2-01-390.png) |
| V2-02 | Cây đấu trong chi tiết giải | Đạt trong mẫu | Đọc được tên đội và tỷ số trên điện thoại; điều khiển thu phóng và chọn vòng nằm trên khung cuộn. Không nhân rộng đánh giá sang BYE chưa có mẫu. [Ảnh 390 px](./ui-ux/final-acceptance/V2-02-390.png) |
| V2-03 | Modal tham gia giải: danh sách cầu thủ | Đạt UI | Số áo, cầu thủ, vị trí và vai trò nằm trong các vùng riêng; đối chiếu ảnh trên điện thoại. [Ảnh 390 px](./ui-ux/final-acceptance/V2-03-390.png) |
| V2-04 | Modal tham gia giải: yêu cầu và lịch sử | Đạt UI | Dòng thời gian tách khỏi khu vực gửi yêu cầu; không gửi yêu cầu thật. [Ảnh 390 px](./ui-ux/final-acceptance/V2-04-390.png) |
| V2-05 | Modal tham gia giải: khiếu nại và kháng nghị | Đạt UI | Khu theo dõi và thao tác gửi được tách; không kiểm thử nộp hồ sơ hay kháng nghị thật. [Ảnh 390 px](./ui-ux/final-acceptance/V2-05-390.png) |
| V2-06 | Danh sách biên bản trọng tài | Đạt UI | Thông tin trận, trạng thái và lối mở biên bản cùng nằm trong hàng dễ đọc. Không chạm màn lập hoặc duyệt. [Ảnh 390 px](./ui-ux/final-acceptance/V2-06-390.png) |
| V2-07 | Danh sách tài khoản | Đạt UI | Tổng số chỉ xuất hiện một lần trong phần danh sách. Trên điện thoại tên, vai trò, trạng thái và thao tác đọc được theo từng tài khoản. [Ảnh 390 px](./ui-ux/final-acceptance/V2-07-390.png) |
| V2-08 | Hộp thư đội trưởng | Đạt UI | Các bản tin tách hàng, có phân cấp tiêu đề, nội dung, thời gian và dấu chưa đọc; không đánh dấu đọc trong lần nghiệm thu này. [Ảnh 390 px](./ui-ux/final-acceptance/V2-08-390.png) |
| V2-09 | Bước 6: phân công trọng tài | Đạt UI | Kiểm tra phần riêng của bước, đối chiếu các tinh chỉnh Prompt 5. Khối cảnh báo bước tổng kết vẫn ở khung chung và không sửa. [Ảnh 390 px](./ui-ux/final-acceptance/V2-09-390.png) |
| V2-10 | Chi tiết trận: diễn biến | Đạt trong mẫu | Thời điểm, sự kiện, cầu thủ và đội đọc được theo dòng thời gian. Mẫu có bàn thắng, thẻ vàng và thay người; không suy rộng sang trận LIVE. [Ảnh 390 px](./ui-ux/final-acceptance/V2-10-390.png) |
| V2-11 | Form sửa tài khoản và quyền | Đạt UI | Vai trò chiếm hết hàng; checkbox đọc được. Chỉ mở và hủy xác nhận quyền, không lưu thay đổi. [Ảnh 390 px](./ui-ux/final-acceptance/V2-11-390.png) |
| V2-12 | Lịch công khai | Đạt UI | Tên đội, giờ, sân, tỷ số và trạng thái đọc được cùng một hàng trận. Mẫu chính thức 3–1 giữa IUH Cơ khí và IUH Công nghệ thông tin. [Ảnh 390 px](./ui-ux/final-acceptance/V2-12-390.png) |
| V2-13 | BXH và tổng kết công khai | Đạt trong mẫu | TEST 04 báo đang chờ xác lập kết quả chung cuộc, không biến thứ hạng chưa chốt thành kết quả; chưa có mẫu tổng kết đầy đủ. [Ảnh 390 px](./ui-ux/final-acceptance/V2-13-390.png) |

## 2. Kiểm chứng 30 giao diện

Đã chạy luồng cho khách, khán giả, đội trưởng, cầu thủ, trọng tài, BTC và quản trị viên. “Đã mở” chỉ xác nhận phần hiển thị, không hàm ý đã ghi dữ liệu hoặc kiểm hết các quyền. Đo tại 360, 390, 768, 1280 và 1440 px cho những màn hình mở được: không thấy tràn ngang cấp trang trong mẫu đo, nhưng phép đo không thay việc đọc chữ và kiểm nút. Cây đấu được phép cuộn trong khung.

| Mã | Giao diện | Trạng thái | Minh chứng hoặc điều kiện còn thiếu |
| --- | --- | --- | --- |
| G24 | Sơ đồ & Lịch thi đấu – Danh sách | Đã mở | Đã chuyển Sơ đồ sang Danh sách bằng tab thật. Sửa cục bộ các cột bó chữ ở điện thoại; giữ nhóm trận, tỷ số, trạng thái và nút xem. [Ảnh 390 px](./ui-ux/final-acceptance/G24-390.png) |
| G32 | Vòng bảng đã có bảng điểm và dữ liệu nhiều bảng | NOT VERIFIED | Đổi giữa TEST 01–04; chưa tìm thấy mẫu công khai có bảng điểm nhiều bảng. |
| G33 | Nhánh có BYE hoặc đội chưa xác định thực tế | NOT VERIFIED | Có tứ kết, bán kết, tranh hạng ba và tỷ số; không tìm thấy BYE hoặc ô chờ nguồn công khai trong mẫu. |
| G34 | Trận công khai đang diễn ra và đang chờ xác minh | NOT VERIFIED | Không tìm được trận đang diễn ra hoặc chờ công nhận từ danh sách đang chạy; trận chính thức không thay thế hai trạng thái này. |
| V08 | Đổi email/mật khẩu và xác minh email | Một phần | Đã mở biểu mẫu đổi email/mật khẩu nếu có ảnh riêng. Không gửi, không xác nhận email; chưa kiểm hết các nhánh. [Ảnh 390 px](./ui-ux/final-acceptance/V08-390.png) [Ảnh 390 px](./ui-ux/final-acceptance/V08-password-390.png) |
| C16 | Editor đội hình trận / gửi lại sau yêu cầu | NOT VERIFIED | Chưa xác nhận được trên trình duyệt trong lần nghiệm thu này. Mốc rà soát V2: Lịch hiển thị «Chưa thể chuẩn bị»; cần trận trong cửa sổ gửi hoặc bị trả đội hình. |
| C17 | Chỉnh sửa CLB | NOT VERIFIED | Chưa xác nhận được trên trình duyệt trong lần nghiệm thu này. Mốc rà soát V2: Đã mở thông tin CLB; chưa mở được nhánh sửa có quyền tương ứng. |
| C23 | Hồ sơ cần bổ sung và form gửi lại | NOT VERIFIED | Chưa xác nhận được trên trình duyệt trong lần nghiệm thu này. Mốc rà soát V2: Cần hồ sơ BTC yêu cầu bổ sung; chỉ thấy chờ duyệt và đã duyệt. |
| C24 | Mời hàng loạt và thay đổi roster đã chốt | NOT VERIFIED | Chưa xác nhận được trên trình duyệt trong lần nghiệm thu này. Mốc rà soát V2: Cần đội/giải còn được mời và còn mốc bổ sung. |
| P11 | Phản hồi lời mời còn hạn | NOT VERIFIED | Đã vào mục yêu cầu của tài khoản cầu thủ; chưa thấy lời mời còn hạn có thể phản hồi. [Ảnh 390 px](./ui-ux/final-acceptance/Player-390.png) |
| R03 | Chi tiết phân công | Đã mở | Đã mở trực tiếp trang chi tiết phân công bằng tài khoản trọng tài; không dùng ảnh biên bản để thay thế. [Ảnh 390 px](./ui-ux/final-acceptance/R03-390.png) |
| R11 | Xác minh tại sân, yêu cầu chỉnh sửa và xác nhận sẵn sàng | Một phần | Đã xem màn tác nghiệp trận hoàn tất ở chế độ đọc; chưa kiểm được đúng trạng thái tác nghiệp. [Ảnh 390 px](./ui-ux/final-acceptance/R11-read-390.png) |
| R12 | Trận đang diễn ra; form ghi sự kiện, thay người, bù giờ/luân lưu | Một phần | Đã xem màn tác nghiệp trận hoàn tất ở chế độ đọc; chưa kiểm được đúng trạng thái tác nghiệp. [Ảnh 390 px](./ui-ux/final-acceptance/R12-read-390.png) |
| R13 | Biên bản nháp, gửi duyệt, sửa và yêu cầu đính chính | Một phần | Đã xem màn tác nghiệp trận hoàn tất ở chế độ đọc; chưa kiểm được đúng trạng thái tác nghiệp. [Ảnh 390 px](./ui-ux/final-acceptance/R13-read-390.png) |
| B11 | Bước 1: thông tin & điều lệ | Đã mở | Mở nội dung Thông tin & điều lệ; không lưu. Có cảnh báo tải nút Demo. [Ảnh 390 px](./ui-ux/final-acceptance/B11-390.png) |
| B12 | Bước 2: xét duyệt & chốt danh sách | Đã mở | Mở Xét duyệt đăng ký đội; không duyệt hoặc chốt danh sách. Có cảnh báo tải nút Demo. [Ảnh 390 px](./ui-ux/final-acceptance/B12-390.png) |
| B13 | Bước 3: bốc thăm & chia bảng | Đã mở | Mở giao diện bốc thăm và chia bảng; không bốc thăm lại. [Ảnh 390 px](./ui-ux/final-acceptance/B13-390.png) |
| B14 | Bước 4: sơ đồ thi đấu BTC | Đã mở | Mở sơ đồ thi đấu dành cho BTC; không sửa hoặc công bố. [Ảnh 390 px](./ui-ux/final-acceptance/B14-390.png) |
| B15 | Bước 5: lập lịch và công bố | Đã mở | Mở khu vực lập lịch; không lưu hoặc công bố lịch. [Ảnh 390 px](./ui-ux/final-acceptance/B15-390.png) |
| B17 | Bước 7: tổng quan điều hành | Đã mở | Mở tổng quan Điều hành giải đấu ở trạng thái hiện có. [Ảnh 390 px](./ui-ux/final-acceptance/B17-390.png) |
| B19 | Bước 8 mở và form kết thúc | NOT VERIFIED | TEST 04 chưa đủ điều kiện kết thúc; không ép mở. Thiếu bằng chứng giao diện Bước 8 khi mở và biểu mẫu. |
| B21 | Chi tiết hồ sơ đội và form xét duyệt | NOT VERIFIED | Chưa xác nhận được trên trình duyệt trong lần nghiệm thu này. Mốc rà soát V2: Chọn bước BTC gọi API ghi để lưu bước; lần chạy chặn yêu cầu ghi nên chưa mở đúng nội dung; không dùng ảnh Bước 6 thay thế. |
| B22 | Bước 7 – Hồ sơ cần xử lý | Đã mở | Mở tab Hồ sơ cần xử lý; không gửi quyết định. [Ảnh 390 px](./ui-ux/final-acceptance/B22-390.png) |
| B23 | Bước 7 – Biên bản & kết quả | Đã mở | Mở tab Biên bản & kết quả; không duyệt. [Ảnh 390 px](./ui-ux/final-acceptance/B23-390.png) |
| B24 | Bước 7 – Kỷ luật và quyết định | Một phần | Mở tab Kỷ luật ở trạng thái hiện có; không ban hành quyết định. [Ảnh 390 px](./ui-ux/final-acceptance/B24-390.png) |
| B25 | Bước 7 – Lịch sử xử lý | Đã mở | Mở tab Lịch sử xử lý và kiểm tra trạng thái hiện có. [Ảnh 390 px](./ui-ux/final-acceptance/B25-390.png) |
| B26 | Bước 7 – Trận đấu | Đã mở | Mở tab Trận đấu; không chỉnh trạng thái trận. [Ảnh 390 px](./ui-ux/final-acceptance/B26-390.png) |
| B27 | Bước 7 – chi tiết trận, duyệt/đính chính/kháng nghị | Một phần | Mở chi tiết trận hoặc hồ sơ; chưa kiểm các nhánh duyệt, đính chính và kháng nghị có dữ liệu. [Ảnh 390 px](./ui-ux/final-acceptance/B27-390.png) |
| A10 | Chi tiết hồ sơ vai trò và xác nhận xử lý | NOT VERIFIED | Đã vào hàng chờ; chưa mở được hồ sơ vai trò đang chờ có nút xác nhận. [Ảnh 390 px](./ui-ux/final-acceptance/A10-queue-390.png) |
| A11 | Xác nhận đổi vai trò sau khi lưu chỉnh sửa | Đã mở | Mở form Sửa, đổi lựa chọn trên form, mở hộp xác nhận và hủy; không cập nhật quyền. [Ảnh 390 px](./ui-ux/final-acceptance/A11-390.png) |

## 3. Thay đổi và bảo toàn phạm vi

- [PublicTournamentCompetitionPanel.tsx](../apps/web-client/src/components/PublicTournamentCompetitionPanel.tsx): thêm cờ trình bày cho chế độ Danh sách trong chi tiết giải công khai, không đổi dữ liệu, thứ tự hoặc điều hướng.
- [public-fixture-list.css](../apps/web-client/src/components/public-fixture-list.css): chỉ dàn lại các ô bằng CSS khi màn hình không quá 720 px. Không sửa component bảng dùng chung, CSS toàn cục, hay giao diện bảo vệ.
- [Trước 390 px](./ui-ux/final-acceptance/G24-before-390.png) và [sau 390 px](./ui-ux/final-acceptance/G24-390.png): tên hai đội, ngày giờ, sân, tỷ số và nút Xem chi tiết đọc được ở cùng mục trận.
- Tám bước BTC, lập lịch, phân công, đội hình, điều hành, kỷ luật, khiếu nại và biên bản không có thay đổi mã trong đợt này. Không seed, reset, đổi schema/volume hoặc triển khai VPS. Trình duyệt chặn thao tác ghi nghiệp vụ; riêng nếu vào các bước BTC, cho phép cơ chế lưu bước đang xem và kiểm tra lịch có sẵn, không sửa dữ liệu nghiệp vụ.

## 4. Hồi quy và các mục cần quyết định

Chỉ build và cập nhật web-client; container báo Healthy. Backend không được thay thế. Test kiểm tra trên workspace; không lấy kết quả build hay healthcheck thay cho kiểm thử chức năng.

| Bộ test | Kết quả | Chi tiết |
| --- | --- | --- |
| web | 152/163 đạt | 11 lỗi, 0 bỏ qua. |
| auth-service | 14/15 đạt | 0 lỗi, 1 bỏ qua. |
| notification-service | 15/15 đạt | 0 lỗi, 0 bỏ qua. |
| organization-service | 11/29 đạt | 0 lỗi, 18 bỏ qua. |
| tournament-service | 64/86 đạt | 0 lỗi, 22 bỏ qua. |
| match-service | 300/342 đạt | 8 lỗi, 34 bỏ qua. |

- Các lỗi web còn lại tập trung vào lời mời/roster, làm mới hồ sơ sự cố, bộ nạp test đội hình, quyền/đồng hồ trọng tài và thay người. Không sửa các màn hình tác nghiệp được bảo vệ.
- Trong 8 lỗi match-service, 6 tệp không khởi tạo được vì môi trường test cục bộ thiếu biến cơ sở dữ liệu lịch/kỷ luật; 2 ca còn lại thất bại ở khẳng định của trình lập lịch tự động. Các ca tích hợp bị bỏ qua không được tính là đạt.
- Kiểm tra phiên qua đăng nhập và tải lại: API danh sách tài khoản trả 401 với khách, 403 với khán giả. Redis báo healthy; không kiểm ngắt Redis, hết hạn hoặc phục hồi cụm. Các luồng SSE trận và thông báo được mở với HTTP 200, chưa kiểm nhận sự kiện mới đầu-cuối hoặc gửi email thật.
- Trước buổi bảo vệ nên ưu tiên kịch bản đã chứng kiến: lịch và kết quả chính thức, cây đấu TEST 04, tra cứu chi tiết, các danh sách đã nghiệm thu. Chỉ mở rộng sang luồng hồ sơ chờ, nhiệm vụ LIVE, kết thúc giải và ca thay người sau khi có môi trường kiểm thử cô lập và xử lý các test đỏ.
- Khung cảnh báo cấp giải phía trên Bước 6 không chỉnh. Nếu cần thay đổi vị trí của nó, cần một quyết định riêng vì dùng chung trong workspace.
- Chi tiết trận BTC vẫn hiện một số mã như KNOCKOUT và ENDED, xem [ảnh B27](./ui-ux/final-acceptance/B27-390.png). Đề xuất thay riêng nhãn hiển thị bằng “Vòng loại trực tiếp” và “Đã kết thúc”; không đổi giá trị API hoặc trạng thái. Chưa sửa vì đây là giao diện được bảo vệ.
- Bước 1/2 có cảnh báo “Không tải được nút Demo”, xem [ảnh B11](./ui-ux/final-acceptance/B11-390.png). Nội dung chính vẫn mở; không bật lại Demo hay thay đổi bộ kiểm thử. Cần kiểm tra đúng tài khoản, giải và cách khởi động Demo trước buổi trình bày nếu định dùng các nút này.
- Tên giải dài trong chi tiết tham gia trên điện thoại có dấu ba chấm, xem [ảnh V2-03](./ui-ux/final-acceptance/V2-03-390.png). Tên đội và hai trạng thái vẫn đọc được; có thể cân nhắc cách mở tên đầy đủ sau, không đổi bố cục ở đợt nghiệm thu này.
