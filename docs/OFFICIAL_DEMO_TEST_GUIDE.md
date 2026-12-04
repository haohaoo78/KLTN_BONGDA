# Hướng dẫn kiểm thử bộ chính thức Sân Cỏ

**ĐÃ ĐỐI SOÁT DỮ LIỆU** theo lần chạy 20261204072238385. Đăng nhập thực tế: 524/524. Xem phạm vi và giới hạn trong báo cáo.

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
3. Sau khi công bố phân công, hai đội trưởng được lập và gửi đội hình theo điều lệ, không cần mốc Demo mở đội hình. Trọng tài chỉ dùng các nút bật/tắt Đến giờ chuẩn bị và Đến giờ thi đấu; Hết 15 phút chờ chỉ hiện khi có đội đang chờ QĐ11 hợp lệ. Đến giờ chuẩn bị khóa gửi/chỉnh sửa tự do, chỉ xử lý theo yêu cầu của trọng tài trong hạn. Demo không tự xác nhận, bắt đầu trận hoặc xử thua.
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

## Kịch bản báo cáo từ phân công trọng tài đến tổng kết

### Cách sử dụng và mức hoàn thiện

Phạm vi: Bước 6, kiểm tra trước trận, tác nghiệp hai hiệp, biên bản, sự cố/kỷ luật, khiếu nại/kháng nghị/đính chính và Bước 8. Đây là hướng dẫn thao tác, không phải danh sách ca tự động đã đạt.

Hệ thống đã có các phân hệ và luồng chính để trình bày khóa luận. Ước lượng mức hoàn thiện chức năng phục vụ demo khoảng 85–90%; không phải phần trăm test case và không nên giới thiệu là mọi ngoại lệ đã kiểm chứng 100%. Luồng nhiều trọng tài, trả biên bản, đính chính ảnh hưởng thẻ/kết quả và hai nhánh bác/chấp thuận kháng nghị đã có bằng chứng ở lượt nghiệm thu trước. Nhánh thay thế án theo số trận/khoảng thời gian và toàn bộ giải vòng tròn/kết hợp đến cuối chưa được nghiệm thu xuyên suốt đầy đủ.

Trạng thái bộ dữ liệu được đối soát nằm ở đầu tài liệu. Nếu sau đó bạn thao tác thì các số liệu có thể thay đổi. Kịch bản không tự phân công, không gửi đội hình và không đánh chung kết thay bạn.

**Nguyên tắc:** một trận chỉ có một lịch sử nghiệp vụ. Không vừa xử thua vì không nộp đội hình vừa sử dụng chính trận đó để trình bày hai hiệp bình thường. Không cố thử cả 1/2/3/4 trọng tài bằng cách đổi tổ đã công bố của cùng một trận đang thi đấu.

### Lộ trình trình bày

| Phần | Thời gian gợi ý | Nội dung và dữ liệu |
| --- | --- | --- |
| Chuẩn bị trước buổi báo cáo | Làm trước, không tính vào giờ trình bày | Tách phiên đăng nhập; khai báo chuyên môn; nếu cần chạy ngoại lệ thì đưa TEST02 tới Bước 6 và điền sổ trận bên dưới |
| A | 5–8 phút | BTC phân công 4 người cho chung kết TEST04, công bố; đối chiếu nhiệm vụ và quyền |
| B | 10–15 phút | Hai đội trưởng gửi đội hình; cầu thủ bị treo giò; kiểm tra tại sân; yêu cầu chỉnh sửa và gửi lại |
| C | 10–15 phút | Bắt đầu đúng quyền; bàn/thẻ/thay người; gián đoạn, bù giờ, nghỉ; hòa và luân lưu |
| D | 8–12 phút | Trọng tài bàn gửi biên bản; chính trả sửa; bàn gửi lại; chính xác nhận; sự cố chuyển BTC |
| E | 10–15 phút | Khiếu nại, bổ sung, quyết định, kháng nghị; đính chính; đối chiếu người gửi và dữ liệu công khai |
| F | 3–5 phút | Đóng hồ sơ/thời hạn hợp lệ; BTC tổng kết; thành tích và thống kê |
| Phụ lục | Chọn thêm 15–30 phút hoặc trình bày bằng bằng chứng đã chuẩn bị | Tổ 1/2/3 người, không nộp đội hình, QĐ11, hoãn/hủy/bỏ cuộc, treo giò phát sinh và gỡ án |

Không cố thao tác toàn bộ bảng ngoại lệ trong một buổi ngắn. Nếu thầy cho khoảng 30 phút, chọn A–D, một hồ sơ khiếu nại/kháng nghị và F; các nhánh khác mở lịch sử/ảnh đã chuẩn bị, nói rõ là minh chứng của ca khác. Không gọi ảnh của lượt cũ là kết quả vừa thực hiện trên bộ mới.

### Tài khoản và màn hình cần mở

Mật khẩu fixture: **123456789**. Chỉ dùng trên bộ demo riêng. Các địa chỉ Gmail fixture không phải hộp thư để kiểm SMTP.

| Vai trò | Đăng nhập | Màn hình |
| --- | --- | --- |
| BTC IUH | sancodemo.btc@gmail.com | Giải đấu của tôi → TEST04 → Bước 6/7/8 |
| Trọng tài chính | sancodemo.referee08@gmail.com — Vũ Đình Dũng | Nhiệm vụ/phân công → chung kết → Điều hành trận đấu |
| Trợ lý 1 | sancodemo.referee09@gmail.com | Cùng trận, quyền Ghi sự kiện; không điều khiển giờ hay xác nhận cuối |
| Trợ lý 2 | sancodemo.referee10@gmail.com | Cùng trận, quyền Ghi sự kiện |
| Trọng tài bàn | sancodemo.referee11@gmail.com | Cùng trận → Sau trận → Hoàn thiện biên bản |
| Người chưa được phân công | sancodemo.referee12@gmail.com | Đối chiếu không có quyền vào tác nghiệp chung kết |
| Đội trưởng T01 IUH Cơ khí | sancodemo.t01.captain@gmail.com | Lịch của đội; Giải đấu của đội → Chi tiết tham gia |
| Đội trưởng T05 IUH Ngoại ngữ | sancodemo.t05.captain@gmail.com | Các màn hình tương tự, chỉ đội T05 |
| Cầu thủ đang bị treo giò | sancodemo.t01.player08@gmail.com | Lịch thi đấu cá nhân; thẻ/án liên quan bản thân |
| Cầu thủ có thể chọn | sancodemo.t05.player16@gmail.com | Lịch cá nhân; tình trạng xuất phát/dự bị theo danh sách đã gửi |
| Viewer | sancodemo.viewer01@gmail.com | Giải đấu → TEST04 → lịch/kết quả, đội hình, thống kê, tổng kết |
| BTC trường khác để kiểm quyền | sancodemo.btc.hutech@gmail.com | Không được quản lý giải do BTC IUH tổ chức |

**Mở các phiên độc lập:** dùng hồ sơ trình duyệt khác nhau hoặc máy khác nhau cho BTC, chính, bàn, hai đội trưởng và viewer. Nhiều tab trong cùng một hồ sơ dùng chung cookie: đăng nhập tài khoản mới sẽ đổi phiên của các tab kia. Một cửa sổ ẩn danh thông thường cũng dùng chung phiên giữa các tab trong cửa sổ đó. Nếu chỉ dùng một phiên, đăng xuất rồi đăng nhập tuần tự và luôn đọc tên actor trên header trước khi bấm.

Liên kết của bộ dữ liệu đang được xuất:

- [BTC quản lý TEST04](http://localhost:5173/btc?section=managedTournaments&manageTournament=9abb7b61-50f6-4ba6-995a-210da15aadb0).
- [Trọng tài tác nghiệp chung kết](http://localhost:5173/referee/matches/af03a92d-2fad-4444-951c-b83247fdb2a5/operation) — chỉ có quyền sau công bố phân công.
- [Lịch của đội](http://localhost:5173/team?section=myTeamMatches).
- [Giải đấu của đội](http://localhost:5173/team?section=myTeamTournaments).
- [BTC quản lý TEST02](http://localhost:5173/btc?section=managedTournaments&manageTournament=887e13a3-8b1d-43a2-9e1f-255f7c7c0637).

Đổi host nếu demo trên domain triển khai. Sau reset mới, không dùng URL chứa mã giải/trận từ lượt trước; mở lại bằng menu hoặc lấy liên kết mới từ tài liệu sinh lại.

### Chuẩn bị dữ liệu trước buổi trình bày

1. Mở TEST04, xác nhận có 7 kết quả chính thức và một chung kết IUH Cơ khí – IUH Ngoại ngữ đã có sân/giờ nhưng chưa phân công. Không bấm Demo hết hạn và không chơi chung kết trước nếu muốn trình bày trực tiếp.
2. Bước 6 → Đội ngũ trọng tài. Bộ seed đã có 12 người, nhưng hồ sơ chuyên môn ban đầu chỉ có vị trí Trọng tài chính. Bấm Sửa hồ sơ referee09: giữ loại bóng 7 người và bổ sung Trợ lý 1; referee10: Trợ lý 2; referee11: Trọng tài thứ tư (vị trí dùng cho Trọng tài bàn). Referee08 giữ Trọng tài chính. Lưu từng người. Không tạo tài khoản trùng và không bỏ kiểm tra chuyên môn để ép phân công.
3. Nếu chỉ trình bày luồng hoàn chỉnh, TEST04 đủ dùng. Nếu cần thực thi tất cả ngoại lệ, chuẩn bị TEST02 trước giờ báo cáo: BTC duyệt 7 hồ sơ T01–T07 → Demo đóng đăng ký → chốt danh sách → bốc thăm/công bố → sơ đồ → lập/lưu/khóa/công bố lịch hợp lệ. Giữ 7 đội thì có 42 trận, 2 lượt; không thêm T08 rồi vẫn dùng kỳ vọng 42.
4. Không sửa điều lệ để chữa ca test. Với TEST02, nếu còn trạng thái Chuẩn bị thì Bước 7 phải có BTC bấm Bắt đầu điều hành giải trước khi trọng tài có thể bắt đầu trận. TEST04 đã Đang diễn ra nên không cần làm lại bước này.
5. Trong TEST02 chọn các trận có T01 tham dự theo thứ tự thời gian, bỏ các vòng đội được nghỉ, ghi vào sổ sau. Đội đối thủ và ID phụ thuộc bốc thăm, không tự gán theo danh sách minh họa của lượt cũ. Phân công đủ và công bố từng trận; để thuật toán/validator kiểm thời gian nghỉ và xung đột.

| Mã trình bày | Trận thực tế cần ghi trước báo cáo | Mục đích |
| --- | --- | --- |
| P1 | Trận có T01, đội đối thủ ___, vòng ___, giờ ___ | Tổ 1 người; biên bản thông thường |
| P2 | Trận kế tiếp có T01, khác P1 | Tổ 2 người; thẻ đỏ/tích lũy; khiếu nại và gỡ án |
| P3 | Trận kế tiếp của T01 sau P2 | Tổ 3 người; đội hình đã gửi bị ảnh hưởng bởi án phát sinh; hồ sơ ngoại lệ chuyển BTC |
| P4 | Một trận khác, chưa bắt đầu | Tổ 4 người nếu cần ca riêng ngoài chung kết |
| P5 | Một trận riêng, không dùng lại cho luồng bình thường | Chưa gửi đội hình → yêu cầu nộp bổ sung đúng hạn |
| P6 | Một trận riêng, một đội cố ý chưa gửi | Đến giờ vẫn chưa nộp → hồ sơ hành chính, không áp dụng chờ QĐ11 |
| P7 | Một trận riêng, cả hai đã gửi danh sách | Đội đến trễ/thiếu người → cam kết chờ → QĐ11 |
| P8 | Một trận riêng, tránh ảnh hưởng chung kết | Sân không an toàn, hoãn/hủy hoặc bỏ cuộc |

Tài khoản đội trưởng đối thủ TEST02: T02 sancodemo.t02.captain@gmail.com, T03 sancodemo.t03.captain@gmail.com, T04 sancodemo.t04.captain@gmail.com, T05 sancodemo.t05.captain@gmail.com, T06 sancodemo.t06.captain@gmail.com, T07 sancodemo.t07.captain@gmail.com. Đọc tên đội thực tế trước khi chọn tài khoản. Không cần hoàn thành cả 42 trận để trình bày vài ca, nhưng không được tổng kết TEST02 khi các trận còn chưa xử lý.

### A Phân công và công bố trọng tài

**Actor: BTC IUH. Màn hình: TEST04 → Bước 6.**

1. Mở tab Cấu hình trọng tài → mở Cấu hình ngoại lệ → Thêm ngoại lệ → phạm vi Trận → chọn đúng chung kết.
2. Trong ngoại lệ đó bấm mẫu 4 trọng tài. Giữ đúng một vị trí Xác nhận kết quả cuối cùng: Trọng tài chính. Lưu cấu hình.
3. Không đổi mặc định toàn TEST04 sang 4 người: bảy trận cũ có tổ đã công bố, thay mặc định có thể bị chặn vì làm sai phân công lịch sử.
4. Tab Phân công → tìm chung kết → chọn chính referee08, trợ lý 1 referee09, trợ lý 2 referee10, bàn referee11. Lưu bản nháp phân công.
5. Trước công bố, mở referee08: chưa có quyền tác nghiệp chính thức cho bản nháp. Quay BTC → Công bố & theo dõi → kiểm đủ vị trí, không trùng người/trùng giờ → chọn đúng chung kết → Công bố → xác nhận.
6. Quan sát thông báo thành công, readiness và Bước 7 cập nhật. Mở referee08/09/10/11 → Phân công/nhiệm vụ → chung kết → Điều hành trận đấu. Từng người thấy đúng nhiệm vụ của mình.
7. Đối chiếu referee12 không thuộc tổ; không được thao tác trận. Đội trưởng chỉ có màn chuẩn bị đội, không có nút điều khiển đồng hồ hay xác nhận kết quả.

**Lời trình bày:** “Phân công không chỉ là tên trọng tài. Bản công bố xác lập vị trí và quyền nghiệp vụ. Một trận có đúng một người xác nhận cuối; người ghi sự kiện hoặc chuẩn bị biên bản không đương nhiên được kết thúc trận.”

| Mẫu | Thành phần và quyền mặc định | Trình bày biên bản |
| --- | --- | --- |
| 1 | Chính: ghi/sửa sự kiện, quản lý biên bản, xác nhận cuối | Chính gửi hồ sơ thường thì xác nhận theo thẩm quyền; có ngoại lệ thì chuyển BTC |
| 2 | Chính + Thư ký trận đấu; thư ký ghi sự kiện và quản lý biên bản | Thư ký gửi → chính xem/trả sửa/xác nhận |
| 3 | Chính + Trợ lý 1 + Trợ lý 2; trợ lý ghi sự kiện, không quản lý biên bản theo mẫu | Chính hoàn thiện hồ sơ; muốn demo BTC thì chọn rõ hồ sơ có ngoại lệ, không suy ra “3 người là phải BTC duyệt” |
| 4 | Chính + 2 trợ lý + Trọng tài bàn; bàn ghi sự kiện và quản lý biên bản | Bàn gửi → chính trả sửa → bàn gửi lại → chính xác nhận; hoặc chuyển BTC nếu hồ sơ ngoại lệ |

Chạy P1/P2/P3/P4 để kiểm 4 mẫu trên các trận khác nhau. Với TEST02 hãy đặt mặc định/ngoại lệ trước khi công bố; đừng sửa cấu hình đã đóng của trận xong để giả thành ca mới. Thử thư ký/trợ lý bấm quyền không được giao: nút phải vắng/khóa; không chỉ căn cứ việc giao diện ẩn nút để tuyên bố đã kiểm backend.

### B Đội hình và kiểm tra trước trận

**Đọc mốc thời gian trước khi bấm Demo.** Quy tắc seed: 7 xuất phát tối đa, tối thiểu 4 cầu thủ xuất phát hợp lệ để bắt đầu, đúng 1 thủ môn xuất phát, dự bị tối đa 13, số áo duy nhất 1–99. Hạn gửi lần đầu và mốc khóa tự sửa đều 15 phút trước kickoff; điều lệ trên màn hình/API vẫn là nguồn quyết định.

#### B1 Hai đội trưởng gửi danh sách khi còn quyền

1. Sau công bố phân công, khi giờ thực vẫn trước mốc K−15, đăng nhập captain T01 → Lịch của đội → chọn IUH Cơ khí + TEST04 → chung kết → Chuẩn bị đội hình.
2. Chưa bấm Demo Đến giờ chuẩn bị/Đến giờ thi đấu. Danh sách trận là roster giải, không phải toàn bộ thành viên CLB.
3. Mở nhóm Không đủ điều kiện: T01 áo 08 có thẻ đỏ bán kết, bị khóa; không bấm được Xuất phát/Dự bị. Áo 07 và 15 không đăng ký giải nên không tự xuất hiện.
4. Ví dụ đội hình T01: xuất phát 01,03,04,05,06,09,16; dự bị 02,10,11,12,13,14,17,18,19,20. Giữ áo 01 vị trí GK; áo 02 là GK dự bị. Không chọn áo 08. Đây là lựa chọn demo, không phải đội hình backend tự chọn.
5. Dùng nút Xuất phát/Dự bị tại cầu thủ, thử menu ba chấm để chuyển và loại rồi đưa lại. Lưu nháp → tải lại bản đã lưu; cho thầy thấy nháp không phải danh sách đã gửi.
6. Thử đặt hai cầu thủ cùng số áo: cả hai dòng phải có lỗi và không gửi được. Thử bỏ thủ môn/để trống số áo rồi sửa lại; không để dữ liệu lỗi khi sang bước tiếp.
7. Gửi đội hình hợp lệ. Đăng nhập captain T05 → cùng lịch TEST04 → chuẩn bị: có 18 người hợp lệ, có thể chọn cùng bộ áo xuất phát 01,03,04,05,06,09,16; 11 người còn lại dự bị, gồm áo 02. Gửi.
8. Cầu thủ T05 áo 16 vào lịch cá nhân: thấy mình Xuất phát và số áo/vị trí của trận. Viewer/khách không được thấy bản nháp trước khi gửi. Cầu thủ không có nút chỉnh sửa danh sách thay đội trưởng.

Nếu lỡ tua tới K−15 trước khi gửi, đừng sửa database hoặc điều lệ: trọng tài chính dùng Yêu cầu nộp bổ sung đội hình đúng đội trước kickoff, rồi đội trưởng nộp một lượt hợp lệ theo quyền được cấp. Đây là nhánh P5, không phải lỗi buộc reset.

#### B2 Điểm danh và yêu cầu chỉnh sửa chính xác từng người

1. Referee08 → chung kết → Trước trận → khu vực Demo thời gian → Đến giờ chuẩn bị. Chỉ tua sau khi cả hai đội đã gửi.
2. Hai danh sách xuất hiện thao tác Có mặt, Vắng mặt, Có vấn đề, Không đủ điều kiện. Xác nhận người hợp lệ; các dòng chuyển xuống nhóm đã xác nhận, chưa kiểm tra còn trên cùng. Hai đội có thống kê riêng.
3. Chọn T01 áo 05 → Có vấn đề → ghi “Sai số áo, đề nghị đối chiếu và cập nhật số 25”. Xác nhận các cầu thủ khác hợp lệ. Không gán lý do treo giò cho người không có án.
4. Trong cột T01 bấm Gửi yêu cầu điều chỉnh đội hình → kiểm bản xem trước có đúng người, áo, vị trí, lý do → Xác nhận gửi yêu cầu. Không yêu cầu lại đội T05.
5. Captain T01 → Lịch của đội → chung kết → Xử lý yêu cầu/Cập nhật: thấy trực tiếp áo 05 và lý do. Đổi áo người đó sang 25, không trùng ai, giữ vị trí; gửi lại trước kickoff. Trong giai đoạn chuẩn bị, gửi lại theo yêu cầu, không dùng Lưu nháp để thay thế.
6. Referee08: người không đổi vẫn giữ kết quả kiểm tra; người đổi áo cần kiểm lại; người mới thêm phải chưa kiểm tra, người đã loại không còn trong danh sách hiện hành. Kiểm lại áo 25, xác nhận hợp lệ.
7. Bấm Xác nhận đủ điều kiện ra sân từng đội. Chưa kiểm đủ/dữ liệu còn vấn đề thì chưa được xác nhận. Không được xác nhận hợp lệ một cầu thủ backend đang treo giò.
8. Khi hai đội đủ điều kiện, trận chưa tự bắt đầu. Referee08 bấm Demo Đến giờ thi đấu rồi Bắt đầu trận và xác nhận. Referee09/10/11 không được tự bắt đầu theo mẫu quyền đang dùng.

**Lời trình bày:** “Đội trưởng chịu trách nhiệm danh sách; trọng tài kiểm tra con người thực tế. Gửi lại không xóa kết quả kiểm tra của người không đổi. Đúng đội, đúng người, đúng hạn mới có quyền điều chỉnh.”

### C Điều hành hai hiệp và luân lưu

#### C1 Ghi bàn thẻ và thay người có nguồn thật

1. Referee08 → Điều hành trận đấu: đồng hồ hiệp 1 từ 00:00. Referee09 ghi một bàn cho T01 áo 16 khi người này đang trên sân. Đọc lại tên đội trước khi lưu.
2. Mở cùng trận ở bàn và viewer: tỷ số/diễn biến phải cập nhật. Nếu mất kết nối, xem trạng thái đồng bộ và tải lại; không bấm gửi nhiều lần theo cảm tính.
3. Chính ghi một thẻ vàng cho T01 áo 04. Hãy giữ ca hai vàng/đỏ trực tiếp cho P2/P3 để tránh làm phức tạp việc cân bằng người trước luân lưu chung kết.
4. Bàn hoặc người được giao ghi sự kiện → Thay người: chọn một cầu thủ đang trên sân ra, ví dụ áo 06; chọn áo 10 đang dự bị vào. Kiểm ghi đủ cặp ra/vào. Người đã ra không quay lại trong chế độ không cho tái nhập.
5. Thử chọn người dự bị chưa vào để ghi bàn: không hợp lệ. Sau khi áo 10 đã vào thì có thể chọn đúng người này cho sự kiện phù hợp. Không tự biến xuất phát ban đầu thành dự bị trên tab Đội hình sau thay người.
6. Bộ quy tắc hiện tại giới hạn 7 người thay và 4 lượt thay, không phải thay tùy ý. Chỉ cần thể hiện giới hạn/lý do chặn, không nhất thiết thay hết để chứng minh.

#### C2 Gián đoạn bù giờ và nghỉ

1. Chính → Tạm dừng trận đấu → lý do Cầu thủ chấn thương → ghi chú → chọn Có tính vào bù giờ → Xác nhận tạm dừng.
2. Đợi thực tế khoảng 10–20 giây: đồng hồ chính vẫn chạy theo luật CONTINUOUS, thời lượng gián đoạn tăng riêng. Bấm Tiếp tục trận đấu. Không tua Demo trong lúc gián đoạn để tạo thời gian mất giả.
3. Làm một khoảng khác, ví dụ Sự cố thời tiết, chọn Không tính vào bù giờ; tiếp tục. Mở chi tiết để so sánh tổng gián đoạn với phần tính bù. Không tự cộng cố định 30 giây mỗi lần thay người/thẻ/bàn.
4. Demo tới hết thời gian chính thức hiệp 1, khoảng 25:00. Hệ thống chờ công bố bù giờ. Đọc số đề xuất từ dữ liệu vừa ghi; có thể làm tròn lên 1 phút với khoảng ngắn.
5. Nhập số bù chính thức 1 phút để demo trọng tài điều chỉnh, bấm Công bố bù giờ. Đồng hồ tiếp tục, không cần Bắt đầu bù giờ. Demo tới mốc kết thúc dự kiến 26:00 nếu phù hợp.
6. Không tự kết thúc: chính bấm Kết thúc hiệp. Nghỉ đếm ngược 10 phút. Thử quan sát Bắt đầu hiệp 2 bị khóa khi chưa hết nghỉ; Demo Hết giờ nghỉ giữa hiệp mở nút nhưng không tự bắt đầu.
7. Chính bấm Bắt đầu hiệp 2: đồng hồ toàn trận từ 25:00, không phải 00:00 hoặc 26:00; bù hiệp 1 và nghỉ không cộng vào mốc hiệp 2.
8. Hiệp 2 cho T05 ghi một bàn, giữ tổng 1–1 để có nhánh luân lưu. Tới mốc 50:00, công bố 0 phút bù giờ: hiển thị Đã công bố 0, không phải Chưa công bố. Chính kết thúc hiệp khi được phép.
9. Khi qua hết bù giờ, đồng hồ không tự dừng; trạng thái chờ trọng tài kết thúc. Nếu gián đoạn phát sinh trong bù giờ, hệ thống lưu thêm nhưng không tự đổi số phút đã công bố.
10. Có thể tải lại trang một lần trong hiệp/nghỉ để chứng minh đồng hồ không reset. Không tắt Demo giữa một trận đã bắt đầu để quay lùi thời gian.

#### C3 Hòa chung kết và luân lưu

TEST04 loại trực tiếp dùng luân lưu trực tiếp nếu hòa, không trình bày hiệp phụ như thể đang áp dụng cho giải này. Vòng tròn TEST02 được hòa, không bấm luân lưu ở đó.

1. Chính chuyển sang luân lưu khi hệ thống cho phép, chọn thứ tự và cầu thủ đủ điều kiện thực tế. Nếu có chênh số người do truất quyền, xử lý cân bằng theo màn luân lưu trước; không chọn cầu thủ đã bị đỏ.
2. Ghi từng lượt bằng thao tác có sẵn, không nhập thẳng “4–3”. Ví dụ T01: vào/vào/vào/vào/trượt; T05: vào/vào/vào/trượt/trượt, theo đúng thứ tự xen kẽ hệ thống yêu cầu.
3. Sau 10 lượt, tỷ số thi đấu 1–1 và luân lưu 4–3. Luân lưu không cộng thành bàn thắng trong trận hoặc vua phá lưới.
4. Chính xác nhận kết thúc khi được phép. Chuyển Sau trận: Kết thúc trên sân chưa đồng nghĩa Kết quả chính thức.

### D Biên bản và báo cáo sự cố

#### D1 Bàn gửi chính trả sửa rồi xác nhận

1. Đăng nhập referee11, không phải referee08 → cùng trận → Sau trận → Hoàn thiện biên bản.
2. Điền Khán giả 80, Thời tiết “Khô ráo”, Ghi chú “Ca demo, đối chiếu diễn biến và đội hình”. Bàn thắng/thẻ/thay người được tổng hợp từ sự kiện; không có ô nhập lại tỷ số để sửa nguồn.
3. Lưu nháp biên bản → tải lại → Xem trước biên bản. Kiểm tên tổ, hai hiệp, tỷ số 1–1, luân lưu 4–3, danh sách xuất phát/dự bị, áo 25 đã sửa và cặp thay người.
4. Giữ Hồ sơ có ngoại lệ cần BTC xử lý ở trạng thái không chọn cho ca D1. Bấm Gửi người xác nhận cuối/Gửi biên bản → xác nhận.
5. Đăng nhập referee08 → Sau trận: phải thấy Xem bản biên bản đã nộp, Yêu cầu điều chỉnh, Xác nhận kết quả & biên bản. Không tìm nút Gửi giống bàn: chính đang nhận hồ sơ.
6. Chính → Yêu cầu điều chỉnh → ghi ít nhất 5 ký tự, ví dụ “Bổ sung ghi chú việc đổi số áo cầu thủ trước trận”.
7. Referee11 tải hồ sơ: thấy yêu cầu; sửa Ghi chú bổ sung, lưu nháp/tải lại nếu cần → gửi lại. Không sửa tỷ số hoặc thẻ bằng ô ghi chú.
8. Referee08 mở bản mới → Xác nhận kết quả & biên bản → xác nhận. Kết quả chính thức, bản nộp trước/sau và lý do trả sửa phải còn trong lịch sử. Mở viewer để đối chiếu.

#### D2 Hồ sơ ngoại lệ chuyển BTC

Chạy nhánh này trên P3 hoặc một trận khác, không sửa lại biên bản D1 đã duyệt để giả chưa duyệt.

- Người có quyền quản lý biên bản đánh dấu Hồ sơ có ngoại lệ cần BTC xử lý, ghi lý do và gửi. Kết quả vẫn chưa chính thức.
- BTC → đúng giải → Bước 7 → Biên bản & kết quả → Xem / xử lý đúng hồ sơ. Đọc nguồn sự kiện, nhận xét/đề nghị bổ sung hoặc duyệt theo quyền có sẵn.
- Nếu BTC yêu cầu bổ sung, người chuẩn bị quay lại sửa/gửi lại; BTC đối chiếu phiên bản mới rồi ra quyết định. Trọng tài chính không được xác nhận thay BTC khi hồ sơ đã yêu cầu BTC xét.

#### D3 Báo cáo sự cố vi phạm và giải trình

1. Trong trang Điều hành trận đấu của người được giao RECORD_EVENT, mở Lập báo cáo gửi BTC. Phân biệt báo cáo này với biên bản tổng hợp kết quả.
2. Ví dụ ca không buộc dừng chung kết: Loại sự cố “Sự cố khác”, đội liên quan đúng đội, cầu thủ nếu có, thời điểm theo giờ đang hiển thị; mô tả “Kiểm thử hồ sơ: tranh luận kéo dài tại khu kỹ thuật, đề nghị BTC xem xét”. Minh chứng ghi nguồn sự kiện/biên bản thực sự có, không giả là đã có video. Đề xuất “Đối chiếu và phản hồi, không đề nghị đổi tỷ số”. Gửi báo cáo.
3. BTC → Bước 7 → Hồ sơ cần xử lý → đúng mã → Xem / xử lý. Yêu cầu bổ sung: ghi rõ cần giải thích thời điểm/người liên quan → xác nhận.
4. Người báo cáo vào danh sách hồ sơ cùng trận, thấy yêu cầu BTC → bổ sung mô tả/minh chứng có thật → gửi. BTC mở phần Trọng tài bổ sung, đọc lịch sử.
5. Với ca minh họa này, BTC dùng Kết thúc xử lý/không áp dụng thay đổi kết quả kèm căn cứ; đối chiếu tỷ số không tự đổi. Nhánh kỷ luật bổ sung cần chọn đúng hồ sơ làm căn cứ, đội/cầu thủ, thời hạn theo điều lệ; không nhập án tùy ý ngoài quyền.
6. Sân không an toàn, thời tiết nghiêm trọng, bỏ cuộc dùng P8. BTC có thể có các quyết định Tiếp tục, Hoãn, Hủy, Xử thua, Công nhận kết quả tùy loại hồ sơ/quyền trạng thái. Không phải mọi nút đều hợp lệ trong mọi tình huống; đọc lỗi chặn và căn cứ thay vì sửa điều lệ.

**Lời trình bày:** “Người ở sân ghi nhận sự việc và đề xuất; BTC giải quyết hành chính. Báo cáo không tự biến thành bàn thắng, xử thua hoặc quyết định kỷ luật.”

### E Khiếu nại kháng nghị và đính chính

Thực hiện trước khi tua hết hạn và trước khi kết thúc giải. Bảy trận lịch sử của TEST04 đã hết hạn khiếu nại; dùng chung kết vừa kết thúc để gửi hồ sơ mới.

#### E1 Đội trưởng gửi BTC xử lý và trả quyết định

1. Captain T05 → Giải đấu của đội → Chi tiết tham gia TEST04 → tab Khiếu nại / kháng nghị. Không nhầm menu Yêu cầu & hồ sơ của CLB với khiếu nại giải.
2. Chọn đúng chung kết; loại Kết quả trận đấu/Công tác trọng tài theo nội dung. Ví dụ “Đề nghị BTC đối chiếu một tình huống ghi nhận sự kiện với biên bản chung kết và giải thích căn cứ công nhận”. Minh chứng chỉ tham chiếu tình huống có trong dữ liệu demo. Gửi.
3. BTC → TEST04 → Bước 7 → Khiếu nại → Xem / xử lý. Tiếp nhận xử lý; Yêu cầu bổ sung và ghi “Đề nghị nêu cầu thủ, phút và sự kiện cần đối chiếu”.
4. Captain T05 mở hồ sơ đang cần bổ sung → điền đúng thông tin, gửi bổ sung. BTC thấy hồ sơ quay lại xem xét và lịch sử bổ sung.
5. BTC nhập Kết luận / biện pháp và Lý do / căn cứ. Với nhánh giữ kết quả: chọn Giữ nguyên các án hiện có, Bác khiếu nại → Ghi quyết định. Đội trưởng nhận lý do, quyết định và lịch sử.
6. Thử đội trưởng đội khác hoặc cầu thủ thao tác thay: không có quyền hồ sơ. Quá hạn/trùng hồ sơ sẽ bị chặn; không cần cố tạo thêm hồ sơ lỗi hàng loạt trong buổi trình bày.

#### E2 Hai nhánh kháng nghị

**Bác kháng nghị, giữ quyết định:** captain của chính đội gửi → mở Kháng nghị quyết định → ghi lý do/minh chứng bổ sung → Gửi kháng nghị. BTC → Bước 7 → Kháng nghị → Xem / xử lý → xem quyết định gốc → nhập Lý do quyết định → Bác kháng nghị. Captain xem Quyết định ban đầu, Quyết định cuối và trạng thái Không chấp thuận.

**Chấp thuận kháng nghị, mở lại để quyết định:** dùng một hồ sơ độc lập khác, không kháng nghị lần hai trên hồ sơ đã xong nhánh trên.

1. Chuẩn bị P2 có án thẻ của chính trận P2; captain gửi khiếu nại Kỷ luật, BTC ra quyết định ban đầu giữ án. Captain kháng nghị trong hạn.
2. BTC → Kháng nghị → nhập lý do → Chấp thuận kháng nghị → xác nhận. Hồ sơ gốc quay lại Đang xem xét; **án chưa tự gỡ**.
3. BTC → Khiếu nại → mở hồ sơ vừa mở lại → Ảnh hưởng tới án treo giò → Biện pháp Gỡ án theo quyết định → chọn đúng án phát sinh từ P2 → nhập kết luận/căn cứ của ca test → Chấp thuận → Ghi quyết định.
4. Captain xem quyết định cuối Đã gỡ án; cầu thủ xem hiệu lực án; chuẩn bị P3 kiểm đủ điều kiện lại. Thẻ đỏ lịch sử và tỷ số P2 vẫn giữ. Không tự đưa cầu thủ vào đội hình hoặc tự xác nhận lại đội hình.
5. Nhánh Điều chỉnh và thay thế án cho phép chọn số trận còn phải chấp hành hoặc khoảng thời gian hợp lệ theo form. Trình bày như nhánh cần kiểm tra thêm nếu chưa thực thi; không gọi là đã đạt chỉ vì có nút.

**Ràng buộc quan trọng:** hồ sơ phải đúng sự việc của án. Không dùng khiếu nại chung kết để gỡ tùy tiện án của áo 08 phát sinh từ bán kết. Muốn demo gỡ án qua khiếu nại, dùng P2 mới phát sinh và còn hạn. Nhấn mạnh đây là dữ liệu kiểm thử, không giả chứng cứ ngoài hệ thống.

#### E3 Đính chính chuyên môn khác với khiếu nại

1. Trọng tài có quyền → trận đã có biên bản chính thức → Điều hành trận đấu → Yêu cầu đính chính kết quả. Mở trường Đính chính cầu thủ, thẻ phạt, thay người hoặc số áo của trận khi cần.
2. Ví dụ nhẹ cho chung kết: yêu cầu sửa ghi chú/áo hoặc người nhận thẻ theo bản ghi có sai sót được nhập khi demo; ghi căn cứ rõ. Để minh họa thay đổi tỷ số/BXH mạnh, dùng P2/P4 vòng tròn: đổi một GOAL thành OWN_GOAL hoặc chỉnh đúng thẻ YELLOW_CARD/RED_CARD của bản ghi đã chọn.
3. Gửi yêu cầu: khi đang chờ, kết quả chính thức vẫn giữ nguyên. Không sửa ô tỷ số của biên bản, không nhập thêm bàn để bù trừ bản ghi sai.
4. BTC → đúng giải → Bước 7 → Yêu cầu đính chính → Mở hồ sơ → Xem / xử lý → đọc trước/sau sự kiện và tỷ số đề xuất → nhập căn cứ → Duyệt đính chính → xác nhận.
5. Mở lại lịch/kết quả, biên bản mới, thống kê, BXH TEST02 và án trận tiếp theo: tất cả phải phản ánh nguồn đã áp dụng; bản cũ còn lịch sử. Nhánh chưa duyệt/bị bác không được thay số công khai.
6. Nếu đổi thẻ làm phát sinh án ở P3 đã gửi đội hình, quan sát Cần cập nhật và tên/lý do cầu thủ. Trong thời gian còn quyền, captain sửa/gửi lại; sau giờ khóa thì không có nút sửa tùy ý, phải xử lý đúng thẩm quyền. Không coi phiên bản có cầu thủ bị khóa là đã xác nhận hợp lệ.

### F Tổng kết và đối chiếu thành tích

1. BTC → TEST04 → Bước 8. Mở Kiểm tra trước khi kết thúc giải: đọc từng blocker. Không bỏ qua biên bản, hồ sơ đang chờ, đồng bộ kỷ luật hoặc hạn khiếu nại/kháng nghị.
2. Trở lại Bước 7 xử lý hết các hồ sơ demo còn mở. Không bấm Demo hết hạn trước E1/E2, vì sau đó đội trưởng có thể không gửi được nữa.
3. Nếu còn hạn khiếu nại, Bước 7 → chung kết → Xem chi tiết → khu vực Demo tương ứng → Hết hạn khiếu nại. Nếu còn hạn kháng nghị của hồ sơ đã quyết định, mở hồ sơ có quyết định → Demo Hết hạn kháng nghị. Chỉ dùng mốc đang được phép hiển thị; không tự sửa ngày SQL hoặc điều lệ.
4. Tải lại Bước 8 khi đồng bộ hoàn tất. Khi đủ điều kiện, bấm Kết thúc giải → xác nhận. Demo không tự kết thúc giải.
5. Nếu đã đi đúng kịch bản 1–1, luân lưu T01 thắng 4–3: vô địch IUH Cơ khí, á quân IUH Ngoại ngữ; hạng ba IUH Điện – Điện tử theo trận đã công nhận. Nếu bạn nhập kết quả khác thì chấp nhận thành tích khác từ backend, không ép giao diện về ví dụ.
6. Viewer/khách → TEST04 → Tổng kết/Thống kê: đối chiếu kết quả, hạng ba, thẻ, bàn. Bấm tên đội → Thành tích; tên cầu thủ ở đội hình/vua phá lưới → hồ sơ thành tích. Dự bị không vào sân không được tính đã thi đấu; luân lưu không thành bàn trong trận; kiến tạo/phút thiếu dữ liệu không được tự tạo.
7. Danh hiệu chỉ công bố khi có tiêu chí và quyết định chính thức. Không hứa hệ thống tự trao mọi loại danh hiệu nếu chưa có nghiệp vụ tương ứng.

**Lời kết:** “Kết quả trên sân, biên bản được xác nhận, quyết định của BTC và tổng kết là các bước khác nhau. Người xem chỉ nhận dữ liệu được công nhận; lịch sử trước/sau vẫn được giữ khi có đính chính.”

### Các ca ngoại lệ cần thao tác trên trận riêng

| Ca | Điều kiện và cách làm | Actor nhìn thấy và ràng buộc cần nói |
| --- | --- | --- |
| Chưa công bố trọng tài | Lưu nháp phân công nhưng chưa công bố | Trọng tài chưa được tác nghiệp; captain chưa được lập đội hình trận theo ràng buộc hiện tại |
| Phân công thiếu người/trùng người | Bỏ một vị trí bắt buộc hoặc gán trùng; thử lưu/công bố rồi sửa | Validator phải nêu vấn đề; không công bố tổ thiếu điều kiện |
| Sai chuyên môn/trùng lịch/thiếu nghỉ | Chọn người không có vị trí/loại bóng hoặc xung đột đã xác định | Không ép chọn bằng cách sửa điều lệ; hồ sơ chuyên môn và lịch phải hợp lệ |
| Bản nháp đội hình | Captain lưu nháp rồi mở tài khoản cầu thủ/viewer | Nháp chưa phải danh sách công bố, không kết luận cầu thủ không được chọn |
| Số áo trùng/trống/sai | Thử cùng số giữa chính và dự bị, bỏ trống, ngoài 1–99 rồi sửa | Chặn gửi và có lỗi rõ; giữ GK dự bị, không tự đôn GK dự bị thành xuất phát |
| Án phát sinh sau khi gửi | Gửi P3 trước khi P2 có thẻ, sau đó ghi thẻ thật P2 và công nhận | Captain/cầu thủ/trọng tài phải thấy Cần cập nhật hoặc không đủ điều kiện; không dùng nhãn xác nhận cũ |
| Quá hạn gửi nhưng trước kickoff — P5 | Chỉ một đội chưa gửi, chính Demo Đến giờ chuẩn bị → Yêu cầu nộp bổ sung đội hình | Đúng captain được mở một lần gửi hợp lệ đến trước kickoff; gửi lỗi chưa phải thành công; sau thành công danh sách khóa |
| Đến kickoff vẫn chưa nộp — P6 | Giữ một đội chưa gửi; Demo Đến giờ thi đấu → Ghi nhận và đề nghị xử thua 0–3 nếu điều lệ cho phép | Tạo LINEUP_NOT_SUBMITTED; **không chờ QĐ11 15 phút**. BTC Bước 7 → Hồ sơ cần xử lý → kiểm nguồn/hạn/đội → quyết định có căn cứ. Đề nghị chưa phải đã xử thua |
| Cả hai không nộp | Trận riêng, cả hai chưa gửi, đến kickoff | Ghi nhận/chuyển BTC theo điều lệ; không chọn tùy tiện một đội thắng 3–0 |
| Chỉnh sửa không kịp | Chính yêu cầu điều chỉnh ở K−15, captain chưa gửi lại; tua tới kickoff | Quyền chỉnh sửa/gửi khóa ở K; không tiếp tục dùng form cũ để vượt hạn; trọng tài ghi nhận và BTC xử lý tình trạng thực tế |
| Đã gửi, đội đến trễ — P7 | Cả hai đã gửi; điểm danh một đội chỉ 3 người xuất phát hợp lệ trên tối thiểu 4, những người còn lại Vắng mặt; vẫn giữ một GK hợp lệ | Chính gửi yêu cầu đúng đội trước kickoff; captain chọn cam kết Giữ nguyên và chờ cầu thủ nếu form đủ điều kiện; danh sách khóa. Đây mới là nhánh chờ QĐ11 |
| Có người đến trong thời gian chờ | P7: trước hạn K+15 kiểm tra lại người đã đăng ký khi tới sân, đủ tối thiểu, xử lý hết vấn đề | Chính xác nhận theo quyền và chủ động bắt đầu; không tự thêm cầu thủ chưa thuộc danh sách hoặc tự bắt đầu khi đủ người |
| Hết chờ vẫn thiếu — ca riêng | P7 còn dưới 4 người, có cam kết chờ hợp lệ; Demo Hết thời gian chờ QĐ11, chọn đúng đội | Chính Ghi nhận QĐ11 và chuyển BTC; BTC ra quyết định theo chứng cứ. Không tự xử thua chỉ vì đồng hồ bằng 0 |
| Giữ danh sách đá thiếu | Đã gửi, có ít hơn 7 nhưng đủ tối thiểu và đúng GK, không còn vấn đề điều kiện; captain đồng ý Giữ nguyên và đồng ý đá thiếu | Đội hình khóa theo cam kết; trọng tài quyết định đủ điều kiện theo điều lệ. Không cho bắt đầu dưới mức tối thiểu |
| Sân không an toàn — P8 | Trọng tài → Trước trận → Ghi nhận vấn đề trước trận → Sân không bảo đảm điều kiện → Lưu & chuyển BTC | BTC tiếp nhận/ghi kết luận hoặc hồ sơ hành chính tương ứng; không khởi động trận khi vấn đề chưa giải quyết |
| Gián đoạn ngắn | Tạm dừng với lý do và cờ tính bù, sau đó tiếp tục | Khoảng gián đoạn và bù giờ riêng từng hiệp; không tạo hai khoảng chồng nhau |
| Hoãn hoặc bỏ cuộc | Trận riêng → Lập báo cáo gửi BTC, chọn Thời tiết/Bỏ cuộc/Đội vắng mặt theo dữ liệu | BTC quyết định đúng loại; hủy không tự là thua; xử thua không tạo bàn thắng cá nhân hoặc biên bản thi đấu giả |
| Hai vàng/đỏ trực tiếp | P2: ghi hai YELLOW_CARD đúng cùng người nếu có hai tình huống; hoặc RED_CARD cho người khác, giữ đủ người để tiếp tục | Hệ thống phân biệt vàng thứ hai và đỏ; không tự thêm một RED_CARD nữa để “đủ”. Người bị truất quyền không thi đấu tiếp; án trận sau theo điều lệ |
| Vòng tròn hòa | P1/P2/P3 trong TEST02 kết thúc hòa | Không hiệp phụ/luân lưu; BXH tính 3–1–0, thắng/hòa/thua theo kết quả chính thức |
| Nhiều trọng tài cùng ghi | Dùng 2 phiên riêng, mỗi người tạo một sự kiện khác nhau hợp lệ | Cả hai sự kiện được giữ, cùng tỷ số/context. Không thử trùng bằng cách cố tạo hai bàn giống hệt rồi coi đó là idempotency |
| Cửa sổ cũ | Hai phiên cùng được phép sửa một hồ sơ; phiên A lưu rồi B gửi bản cũ | Phải báo xung đột phiên bản; tải lại, không ghi đè bản mới |
| Hết hạn khiếu nại/kháng nghị | Sau khi xong ca hợp lệ, Demo hết hạn rồi thử yêu cầu mới phù hợp | Nút/lỗi backend chặn đúng, không đổi điều lệ để mở lại |
| Tổng kết quá sớm | Bước 8 khi còn trận, biên bản, hồ sơ hoặc hạn đang mở | Liệt kê blocker; không ép chuyển COMPLETED bằng trường trạng thái |

Hai kết cục “người đến kịp” và “hết chờ vẫn thiếu” phải chạy trên hai trận hoặc hai lượt dữ liệu độc lập. Không cố quay lùi Demo để diễn lại. Nếu nút QĐ11 không có, kiểm đã có danh sách gửi, trạng thái điểm danh, cam kết của đội và đúng hạn; không mặc định cứ ít người là tự xử QĐ11.

### Checklist trước khi thầy vào xem

- Ghi đội/giờ/mã trận P1–P8 thực tế; không dùng các ID của lượt reset trước.
- Bốn hồ sơ referee08–11 có chuyên môn đúng; lưu ngoại lệ chung kết 4 người, không đổi 7 trận lịch sử.
- Chọn trình bày công bố phân công trực tiếp hay đã công bố sẵn; nếu đã công bố thì nói rõ, không giả đang làm lần đầu.
- Hai captain sẵn sàng gửi trước khi tua K−15; biết tài khoản cầu thủ áo 08 và một người xuất phát để đối chiếu.
- Kiểm mỗi cửa sổ đúng tên người đăng nhập; mạng, Docker và realtime đang hoạt động.
- Để riêng hồ sơ ngoại lệ làm minh chứng; không cố sửa kết quả đã duyệt bằng ô biên bản.
- Chưa Demo hết hạn trước phần khiếu nại/kháng nghị; chưa tổng kết trước khi làm đính chính.
- Chụp các điểm: tổ công bố, cầu thủ khóa vì án, bản yêu cầu từng người, đồng hồ hiệp 2 từ 25:00, biên bản bàn→chính, BTC ra quyết định, captain nhận quyết định, bảng tổng kết.
- Nếu gặp lỗi chưa giải quyết: giữ thông báo/lịch sử và ghi lại; không đổi điều lệ, reset hoặc nhập dữ liệu giả ngay giữa buổi để che lỗi.

### Mẫu trả lời ngắn với thầy

“Nhóm đã triển khai các chức năng chính. Em trình bày một chuỗi từ phân công đến tổng kết, trong đó mỗi actor chỉ thực hiện phần được giao. Các nhánh không nộp danh sách, thiếu người tại sân, kỷ luật và hồ sơ sau trận được xử lý qua quy trình riêng, có thời hạn và lịch sử. Những ca chưa kiểm chứng đầy đủ được nhóm ghi rõ trong báo cáo kiểm thử, không coi có giao diện là đã đạt.”

Nguồn đối chiếu: [mẫu tổ trọng tài](../apps/web-client/src/components/RefereeConfigurationPanel.tsx), [kiểm tra trước trận](../apps/web-client/src/components/referee/RefereePreparationPanel.tsx), [hạn đội hình](../services/match-service/src/services/matchSquadService.ts), [quyền biên bản](../services/match-service/src/services/lineupService.ts), [quy tắc seed](../scripts/system-test-data/competition.cjs), [nhật ký kiểm thử](./ACCEPTANCE_TEST_RESULTS.md).
