# Hướng dẫn kiểm thử bộ chính thức Sân Cỏ

**THIẾT KẾ / ĐANG KHỞI TẠO — CHƯA XÁC MINH dữ liệu thực tế.** Các bảng phân bổ là manifest mục tiêu, không phải bằng chứng seed hoặc đăng nhập thành công.

[Tài khoản](./OFFICIAL_DEMO_ACCOUNTS.md) · [Hướng dẫn kiểm thử](./OFFICIAL_DEMO_TEST_GUIDE.md) · [Hướng dẫn seed](./OFFICIAL_DEMO_SEED_GUIDE.md) · [Báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md)

Website Docker mặc định: http://localhost:5173. Mật khẩu chung: **123456789**. Chọn đúng vai trò sau đăng nhập. Các kết quả sau là mong đợi khi thao tác, không phải các ca đã PASS. Không tạo giải thứ năm. Thao tác thủ công sẽ làm thay đổi bộ seed.

## Điểm bắt đầu

| Giải | Tài khoản / menu | Trạng thái mục tiêu | Việc người dùng thực hiện |
| --- | --- | --- | --- |
| TEST 01 | sancodemo.btc@gmail.com → Giải đấu của tôi → Bước 2 – Xét duyệt & chốt danh sách | 14 PENDING; chưa bốc thăm/lịch/trận | Duyệt/chốt 14 đội; chọn phương thức/hạt giống; sơ đồ 16 vị trí, 2 BYE, 14 trận gồm tranh hạng ba; luân lưu trực tiếp nếu hòa |
| TEST 02 | BTC IUH → Giải đấu của tôi → Bước 2 | 7 PENDING của T01–T07; T08 chưa đăng ký | Vòng tròn 2 lượt: 14 vòng, 42 trận; mỗi vòng 3 trận, 1 đội nghỉ; BXH và tích lũy thẻ |
| TEST 03 | BTC IUH → Giải đấu của tôi → Bước 2 | 16 PENDING; chưa chọn phương thức/hạt giống/tách trường | 4 bảng × 4 đội; 2 đội đi tiếp/bảng; 24 trận bảng + 8 trận loại trực tiếp = 32 |
| TEST 04 | BTC IUH → Giải đấu của tôi → Bước 6 – Phân công trọng tài | 7/8 trận chính thức; chung kết T01–T05 có lịch/sân, UNASSIGNED | Tự phân công, chuẩn bị, điều hành chung kết và tổng kết; chưa có vô địch/á quân |

## TEST 01 – duyệt đội, BYE và luân lưu

1. BTC IUH mở TEST 01, đối chiếu 14 hồ sơ đủ 18 xác nhận, duyệt theo hàng đợi. Dùng Demo hết đăng ký khi cần; chốt theo điều kiện thật, không yêu cầu đủ tối đa 16 đội.
2. Bước 3 – Bốc thăm & chia bảng: chọn phương thức/hạt giống, lưu/xác nhận/công bố; Bước 4 kiểm 2 BYE và nguồn đội đi tiếp. BYE không tạo trận hoặc tỷ số giả.
3. Bước 5–7: lập lịch đúng điều lệ, phân công/công bố trọng tài, hai đội gửi đội hình; trận hòa chuyển thẳng luân lưu, không có hiệp phụ. Kiểm cả tranh hạng ba và chung kết.

## TEST 02 – IUH, hai lượt và treo giò

1. sancodemo.t08.captain@gmail.com → Đội của tôi → đăng ký TEST 02: T08 còn có thể nộp hồ sơ mới trong hạn sau khi 18 cầu thủ xác nhận. Seed chưa tạo hồ sơ này.
2. sancodemo.t09.captain@gmail.com (HUTECH) mở đăng ký TEST 02: backend phải từ chối vì ngoài IUH. BTC HUTECH không được quản lý/duyệt giải IUH.
3. Nếu giữ 7 đội, BTC chốt/công bố vòng tròn hai lượt: mỗi đội 12 trận, tổng 42. Nếu thêm T08, số trận đổi theo thuật toán; không tiếp tục dùng kỳ vọng 42.
4. Trọng tài đã phân công ghi bàn/thay người/thẻ trong trận thật; kiểm 3–1–0, tiêu chí đồng điểm, 2 thẻ vàng treo giò 1 trận và tư cách ở đội hình trận kế tiếp.

## TEST 03 – hạt giống, tách trường và đội đi tiếp

1. BTC IUH duyệt 16 đội: T01–T04, T09–T12, T13–T16, T17–T20. Không thêm đội HCMUTE vào danh sách seed giải này.
2. Bước 3: người dùng chọn phương thức, hạt giống, tách trường; seed không chọn trước. Xác nhận/công bố khi 4 bảng đều hợp lệ.
3. Kiểm vòng bảng một lượt, 2 đội đi tiếp/bảng, hoàn tất kết quả để hệ thống xác định đội đi tiếp và nguồn ghép nhánh; không gán tay đội thắng vào nguồn trận.

## TEST 04 – tự hoàn thành chung kết

| Vai trò demo chung kết | Email |
| --- | --- |
| BTC IUH | sancodemo.btc@gmail.com |
| Đội trưởng IUH Cơ khí | sancodemo.t01.captain@gmail.com |
| Đội trưởng IUH Ngoại ngữ | sancodemo.t05.captain@gmail.com |
| Cầu thủ bị treo giò | sancodemo.t01.player08@gmail.com |
| Trọng tài đề xuất | sancodemo.referee08@gmail.com |
| Viewer | sancodemo.viewer01@gmail.com |

1. BTC IUH mở TEST 04 → Bước 6, chọn T01 – IUH Cơ khí gặp T05 – IUH Ngoại ngữ. Chọn referee08–referee12 theo điều kiện thực tế, đủ vị trí/capability rồi công bố. Referee08 chưa có quyền điều hành trước khi được phân công và công bố.
2. Hai đội trưởng t01.captain và t05.captain mở lịch đội → chung kết → chuẩn bị đội hình. T01 số 08 phải hiện án thẻ đỏ và bị khóa chọn. T01 còn 17, T05 còn 18 cầu thủ đăng ký theo manifest; số 07/15 chưa ở roster không được tự xuất hiện.
3. Trọng tài mở nhiệm vụ, dùng Demo đến mốc mở đội hình/chuẩn bị/kickoff. Hai đội gửi đội hình, trọng tài kiểm tra và chọn Bắt đầu trận bằng thao tác chính thức. Demo không tự xác nhận hoặc bắt đầu trận.
4. Điều hành 2 hiệp × 25 phút, nghỉ 10 phút; sự kiện chỉ dùng người thực sự trên sân. Hòa thì luân lưu trực tiếp. Gửi/xác nhận biên bản đúng thẩm quyền; hồ sơ chuyển BTC phải do BTC xử lý. Đóng các thời hạn/hồ sơ rồi kiểm Bước 8 – Tổng kết, vô địch/á quân/hạng ba.
5. Viewer01 hoặc khách tra cứu TEST 04: kiểm lịch, kết quả, BXH, thống kê, nguồn trận chính thức. Lưu nháp không đồng nghĩa đã công khai.

## Hồ sơ hành chính và chuyên môn

| Ca | Tài khoản / menu / trận | Thao tác | Mong đợi |
| --- | --- | --- | --- |
| Sự cố | Trọng tài đã phân công → Điều hành chung kết TEST 04 → ghi nhận sự cố; BTC → Bước 7 | Lập hồ sơ có căn cứ, gửi; BTC ban hành xử lý | Đúng quyền/trạng thái, giữ lịch sử; không tự sửa tỷ số khi chưa có quyết định hợp lệ |
| Kỷ luật | BTC IUH → TEST 04 → Bước 7 / kỷ luật; captain T01 / player08 → lịch đội/cá nhân | Đối chiếu nguồn thẻ đỏ bán kết 1 và án chung kết; xử lý hồ sơ mới phù hợp | Nguồn thẻ/án/trận kế tiếp nhất quán, không tạo trùng án hoặc xóa lịch sử |
| Khiếu nại | Captain T01/T05 → chung kết đã kết thúc → khiếu nại | Gửi lý do/minh chứng trong 24 giờ từ ACTUAL_ENDED_AT; BTC xử lý | Chặn quá hạn, sai đội, trùng; Demo hết hạn không tự quyết định nội dung |
| Kháng nghị | Captain của đội có hồ sơ → quyết định khiếu nại chung kết | Gửi sau khi quyết định được công bố, trong 24 giờ; BTC xử lý theo trình tự | Giữ quyết định/hạn/tác động; không dùng 7 trận lịch sử đã hết hạn làm ca gửi mới |
| Đính chính | Trọng tài có quyền / BTC IUH → hồ sơ biên bản chung kết | Tạo yêu cầu có lý do/phạm vi hợp lệ, gửi và phê duyệt | Không sửa lịch sử bất biến; dữ liệu công khai chỉ đổi sau khi áp dụng hợp lệ |

## Demo và email thật

Chạy .\scripts\demo.ps1 off: nút/API giả lập tắt, nghiệp vụ dùng giờ thực, offset database vẫn được giữ. Chạy .\scripts\demo.ps1 on để hiện nút theo quyền. Hai lệnh không reset dữ liệu, đổi SMTP hay xóa volume. Tải lại trang sau khi frontend được recreate.

Kiểm SMTP bằng địa chỉ nhận thật thuộc quyền sử dụng, qua luồng đăng ký/phân công mới phù hợp. Không dùng Gmail seed để thử gửi. Phân công cho referee08–referee12 vẫn tạo thông báo trong ứng dụng; email fixture được chặn có chủ đích với EMAIL_FIXTURE_RECIPIENT, không báo SENT giả. Muốn thử nhận thư, dùng tài khoản/email thật qua nghiệp vụ hiện có. Khôi phục cấu hình SMTP không chứng minh thư đã vào inbox.
