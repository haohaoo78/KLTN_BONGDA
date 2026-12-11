# Kịch bản kiểm thử Sân Cỏ trên VPS

Môi trường: **https://sanco.id.vn**. Đây là kịch bản và kết quả **mong đợi**, không phải báo cáo ca đã đạt. Căn cứ vào [bộ seed chính thức](../scripts/system-test-data/manifest.cjs), [hướng dẫn tài khoản](./OFFICIAL_DEMO_ACCOUNTS.md) và [hướng dẫn kiểm thử nghiệp vụ](./OFFICIAL_DEMO_TEST_GUIDE.md). Tài liệu nghiệp vụ có URL LOCAL và ID từ lượt cũ; trên VPS, mở bằng menu và đọc dữ liệu thực tế thay vì dùng các ID đó.

## 1. Bắt đầu ngay: Admin Demo, không reset

1. Xác nhận lần khởi tạo và kiểm tra Snapshot đã thành công. Trong Terminal VPS, `systemctl is-active sanco-demo-watch.service` phải báo `active` để kiểm nút quản lý Demo trên web.
2. Mở domain VPS. Nếu đang ở Demo, qua hộp xác thực của trình duyệt bằng tên `demo` và mật khẩu truy cập riêng trên VPS ([cách lấy](./HUONG_DAN_DEMO_SNAPSHOT_VPS.md)). Sau đó đăng nhập ứng dụng bằng `sancodemo.admin@gmail.com`. Mật khẩu truy cập trình duyệt, mật khẩu đăng nhập và mã thao tác là ba giá trị khác nhau.
3. Vào **Admin → Cấu hình hệ thống**: kiểm đúng chế độ Demo, bộ điều phối sẵn sàng và bộ dữ liệu đã xác minh. Chỉ kiểm các nút có mở được hộp xác nhận không; thoát hộp thoại, chưa gửi lệnh Reset.
4. Vào **Quản lý tài khoản**: tìm Admin Demo và BTC IUH. Xem vai trò và trạng thái, không sửa hoặc khóa hai tài khoản này. Ở **Duyệt yêu cầu**, nếu rỗng chỉ kiểm trạng thái rỗng; ghi CHƯA KIỂM cho ca phê duyệt khi chưa có hồ sơ thử.
5. Mở cửa sổ ẩn danh chưa dùng mật khẩu truy cập: xác nhận vào Demo bị yêu cầu xác thực. Sau đó vượt lớp xác thực nhưng chưa đăng nhập ứng dụng để test vai trò **Khách**. Với nhiều actor, dùng hồ sơ trình duyệt độc lập hoặc đăng xuất giữa các ca; các tab cùng hồ sơ dùng chung phiên.

Quy ước email fixture: `sancodemo.<tên trong bảng>@gmail.com`.

| Vai trò | Tên tài khoản | Dùng vào việc |
| --- | --- | --- |
| Admin Demo | `admin` | Cấu hình, xác minh dữ liệu, reset cuối lượt |
| BTC IUH / BTC HUTECH | `btc` / `btc.hutech` | Điều hành bốn giải / thử quyền ngoài phạm vi |
| Đội trưởng T01 / T05 | `t01.captain` / `t05.captain` | Hai đội chung kết TEST04 |
| Đội trưởng T08 / T09 | `t08.captain` / `t09.captain` | Nộp hồ sơ hợp lệ / thử ngoài phạm vi TEST02 |
| Trọng tài | `referee08` | Tác nghiệp chung kết sau khi công bố |
| Trọng tài đối chứng | `referee12` | Giữ ngoài tổ để kiểm truy cập trái quyền |
| Cầu thủ T01 / T05 | `t01.player08` / `t05.player16` | Án treo giò / kiểm tra người đủ điều kiện và thời gian thi đấu |
| Khán giả | `viewer01` | Xem lịch, kết quả, bảng và thống kê |

Chỉ dùng tài khoản mẫu trong Demo. Không dùng chúng để kiểm SMTP. Admin Thực tế là tài khoản riêng trên VPS; không sử dụng tài khoản đó cho các ca thay đổi nghiệp vụ.

## 2. Ca kiểm tra nhanh trước khi thay đổi dữ liệu

Ca email kích hoạt thủ công: với một hộp thư thử do bạn quản lý, Admin tạo tài khoản trọng tài/BTC rồi kiểm **Chưa kích hoạt**. Thử đăng nhập trước khi đặt mật khẩu phải bị từ chối. Mở email, theo liên kết, đặt mật khẩu mới rồi đăng nhập lại bằng đúng tài khoản. Nếu tài khoản đã tồn tại do lần gửi trước lỗi, dùng **Gửi lại email kích hoạt** thay vì tạo bản ghi khác. Chỉ ghi PASS cho ca gửi thật khi đã nhận và sử dụng được email. Xem [lưu ý cấu hình Demo và SMTP](./HUONG_DAN_DEMO_SNAPSHOT_VPS.md#email-kích-hoạt-sau-khi-cập-nhật).

| Mã | Thực hiện | Kết quả mong đợi |
| --- | --- | --- |
| S01 | Demo: mở trên trình duyệt mới trước khi nhập mật khẩu truy cập, rồi thử mật khẩu đúng | Không xem được nội dung Demo khi chưa qua xác thực; đúng mật khẩu mới vào website |
| S02 | Admin Demo mở cấu hình, tìm tài khoản, vào duyệt yêu cầu | Thấy đúng vai trò Admin, dữ liệu Demo và trạng thái bộ điều phối; màn hình rỗng không được coi là lỗi nếu chưa có yêu cầu |
| S03 | Viewer đăng nhập sai mật khẩu rồi đúng, tải lại trang, đăng xuất; thử mở lại màn hình quản trị | Sai bị từ chối; đúng dùng được; đăng xuất không còn quyền truy cập |
| S04 | Viewer/Khách mở URL trang Admin/BTC; BTC HUTECH mở đường dẫn quản lý giải IUH được sao chép từ phiên BTC IUH | Không truy cập được tài nguyên quản trị không thuộc quyền; nếu mới thấy nút vắng hoặc route chặn, chỉ ghi đã kiểm UI, không suy ra backend |
| S05 | Viewer mở lịch, kết quả, chi tiết trận, hồ sơ đội/cầu thủ; thử trên điện thoại | Cùng trận có tên đội, giờ, tỷ số và trạng thái nhất quán; không công khai email/MSSV; chức năng không bị che, không tràn toàn trang |
| S06 | Cùng một trình duyệt, chỉ tải lại trang chứ không gửi lại thao tác | Giữ đúng phiên và chế độ; dữ liệu không bị tạo trùng |
| S07 | Với tài khoản thử không dùng ở TEST01–04, sửa hồ sơ; nếu có yêu cầu vai trò, xem → duyệt hoặc từ chối bằng Admin; đăng nhập lại để kiểm quyền | Chỉ Admin được xử lý, đúng trạng thái và quyền. Không sửa vai trò hay khóa tài khoản vận hành |

## 3. Luồng chính phải chạy trước: TEST04 từ phân công đến tổng kết

Mốc ban đầu theo seed: **7/8 trận đã hoàn tất**, chung kết **IUH Cơ khí (T01) – IUH Ngoại ngữ (T05)** có lịch nhưng chưa phân công. Mở giải theo tên **TEST 04**, không dùng ID từng ghi ở LOCAL.

| Mã | Tài khoản → màn hình → thao tác | Kết quả mong đợi |
| --- | --- | --- |
| M01 | BTC IUH → TEST04 → Bước 6. Kiểm tra cấu hình, chọn tổ hợp hợp lệ theo điều lệ; lưu nháp, mở phiên trọng tài; sau đó công bố đúng chung kết | Bản nháp chưa cấp quyền tác nghiệp; bản công bố hiện đúng người/đúng trận và có thông báo trong ứng dụng |
| M02 | Referee08 mở trận sau công bố; referee12 (không được phân công) thử mở cùng đường dẫn | Chỉ người được phân công có đúng quyền thao tác |
| M03 | Hai đội trưởng mở trận theo Lịch đội, chuẩn bị đội hình. T01 thử chọn số 08 bị treo giò; thử gửi thiếu thủ môn rồi sửa cho hợp lệ | Số 08 không đủ điều kiện; đội hình sai bị chặn; bản hợp lệ được ghi nhận cho đúng đội |
| M04 | Trọng tài vào kiểm tra trước trận. Thử chưa đủ điều kiện rồi mới xác nhận sẵn sàng và bắt đầu | Không bắt đầu khi chưa đủ điều kiện. Nếu cần chỉnh thời điểm, chỉ dùng công cụ Demo được cấp quyền; không đổi giờ VPS |
| M05 | Trọng tài ghi bàn, một thẻ và một lượt thay người hợp lệ; đổi sang Viewer ở phiên khác để quan sát | Diễn biến có đúng đội, cầu thủ, phút và thẻ. Lịch và chi tiết cùng tỷ số; phân biệt tỷ số trực tiếp với kết quả chính thức |
| M06 | Đi hết hai hiệp. Nếu chọn kịch bản hòa, đi thẳng loạt luân lưu theo điều lệ TEST04 | Luân lưu chỉ mở đúng điều kiện; tỷ số luân lưu không bị cộng vào tỷ số trận |
| M07 | Hoàn thiện biên bản theo quyền đã công bố. Nếu chạy tổ có trọng tài bàn, thử gửi → trả sửa → gửi lại → xác nhận | Chỉ đúng người được xác nhận cuối; lưu nháp hoặc gửi chưa đồng nghĩa công nhận |
| M08 | BTC mở Bước 8 khi còn điều kiện chưa đạt, rồi xử lý hồ sơ/hạn đúng luồng và thử lại | Không thể tổng kết sớm. Khi đủ điều kiện, có kết quả tổng kết và thứ hạng phù hợp |
| M09 | Viewer/Khách xem lịch, kết quả chung cuộc, hồ sơ đội/cầu thủ | Dữ liệu công khai khớp kết quả đã công nhận; không lộ hồ sơ nội bộ |

Để kiểm sâu hơn, dùng [kịch bản tổ trọng tài, đội hình và biên bản](./OFFICIAL_DEMO_TEST_GUIDE.md). Nếu muốn trình diễn với 4 trọng tài, cấu hình ngoại lệ cho **riêng chung kết**, kiểm chuyên môn trước và giữ referee12 ngoài tổ. Không dùng lại chính trận đã chạy bình thường để thử xử thua hoặc hủy trận.

## 4. Mở rộng sang đăng ký, ba thể thức và ngoại lệ

| Mã | Dữ liệu và thao tác | Kết quả mong đợi |
| --- | --- | --- |
| X01 | TEST02 còn mở: T09 (HUTECH) thử nộp giải nội bộ IUH; T08 (IUH) thử mời cầu thủ và nộp hồ sơ hợp lệ | Sai phạm vi bị chặn; đội đúng phạm vi thấy trạng thái lời mời/hồ sơ nhất quán với phía BTC |
| X02 | BTC dùng hồ sơ đang chờ ở TEST01 để yêu cầu bổ sung; đội sửa/nộp lại; BTC xét duyệt, đóng đăng ký/chốt | Trạng thái, thời hạn và lịch sử cập nhật đúng. Khi còn mở hoặc chưa đủ điều kiện, không chốt được |
| X03 | TEST01: công bố sơ đồ loại trực tiếp. Nếu giữ đúng 14 đội được duyệt, kiểm 16 vị trí và 2 BYE | Nhánh nguồn đội đúng, không có tỷ số giả cho BYE; nếu đổi số đội thì cập nhật kỳ vọng |
| X04 | TEST02: chốt và công bố vòng tròn hai lượt. Nếu **không duyệt thêm T08**, 7 đội tạo 42 trận. Có thể dùng một lượt Snapshot riêng để tách X01 khỏi X04 | Kiểm trùng sân/giờ, số lượt, bảng điểm. Nếu đã duyệt T08, không dùng kỳ vọng 42 trận |
| X05 | TEST03: giữ đủ 16 đội, công bố 4 bảng, kiểm điều kiện hai đội đi tiếp mỗi bảng và ghép nhánh theo kết quả chính thức | Nhánh dùng nguồn bảng đúng; không tự điền đội khi chưa đủ dữ liệu |
| X06 | Trên một trận có đủ điều kiện, đội gửi khiếu nại trong hạn; BTC xử lý. Kiểm tài khoản đội khác hoặc nhánh quá hạn bằng ca riêng | Kiểm đúng đội, hạn, lịch sử và thông báo. Kháng nghị chỉ mở sau khi có quyết định và còn hạn |
| X07 | Dùng các trận riêng để thử không gửi đội hình, đến muộn, hoãn, xử thua, treo giò phát sinh và đính chính | Chỉ thao tác theo nghiệp vụ đúng trạng thái; không sửa trực tiếp database để mở ca |
| X08 | Kiểm đăng ký tài khoản, email xác minh và đặt lại mật khẩu trên môi trường có SMTP được phép, với hộp thư thử thuộc quyền sử dụng | Email mới dẫn về đúng website, token dùng đúng mục đích. Nếu chưa kiểm SMTP thật thì ghi CHƯA KIỂM, không coi thông báo trong ứng dụng là đã gửi email |

## 5. Chỉ kiểm Reset và chuyển chế độ sau khi đã lưu minh chứng

1. Lưu ảnh/kết quả trận và yêu cầu cần giữ làm minh chứng. Reset sẽ xóa tiến độ kiểm thử **Demo**. Nếu trận còn điều hành, hoàn tất trận trước.
2. Admin Demo → **Reset Demo** → nhập **mã thao tác Demo** → xác nhận theo hộp thoại. Không chạy lại seed. Khi xong, đăng nhập lại bằng tài khoản Demo. Kiểm TEST04 trở về chung kết chưa phân công, TEST01–03 về trạng thái ban đầu và tiến độ thử không còn.
3. Admin Demo → **Về Thực tế** → nhập mã Demo. Kiểm Admin Thực tế đăng nhập được, tài khoản/giải mẫu không xuất hiện trong Thực tế. Chỉ đọc ở chế độ Thực tế.
4. Nếu cần kiểm chuyển chế độ không tự reset, **làm trước bước 2**: ghi lại một thay đổi Demo, về Thực tế, bật Demo bằng **mã Thực tế** rồi kiểm thay đổi Demo vẫn còn. Sau đó mới reset.
5. Khi trình bày, nếu muốn thực hiện lại chung kết trực tiếp, xác nhận trạng thái mặc định đã trở lại rồi dừng, không phân công trước.

### Mẫu ghi kết quả

| Mã ca | Thời gian | Tài khoản / thiết bị | Thực tế quan sát | PASS / FAIL / CHƯA KIỂM | Ảnh hoặc ghi chú |
| --- | --- | --- | --- | --- | --- |
| S02 | | | | | |

Bắt đầu với **S01–S05**, rồi đi liền **M01–M09**. Các nhánh không có đủ trạng thái nghiệp vụ phải ghi CHƯA KIỂM, không đánh PASS dựa trên bộ dữ liệu hoặc kết quả cũ.
