# Kế hoạch kiểm thử nghiệm thu xuyên vai trò SÂN CỎ

Ngày lập: 04/12/2026. Phạm vi được người dùng cho phép: sử dụng bốn giải hiện có, thực hiện nghiệp vụ thật đến tổng kết; không reset thêm, không tạo giải mới, không sửa điều lệ để ép ca kiểm thử đạt.

## Cách thực hiện và đọc kết quả

Mỗi ca thực hiện tuần tự: ghi điều kiện ban đầu và tài khoản → thao tác UI/API đúng quyền → đối chiếu phản hồi và dữ liệu chính thức → mở giao diện actor liên quan → ghi kết quả/bằng chứng. Chỉ kiểm tra code hoặc unit test chưa được tính là đạt ca nghiệm thu.

Kết quả sử dụng: CHƯA CHẠY, ĐANG CHẠY, ĐẠT, LỖI, BỊ CHẶN, KHÔNG ÁP DỤNG. Ca bị chặn phải ghi rõ nguyên nhân; không chuyển thành ĐẠT. Sửa lỗi phải giữ ca lỗi ban đầu và thêm lần kiểm tra lại. UI, API, đọc DB và kiểm thử tự động là các loại bằng chứng riêng.

Nhật ký và kết quả: [ACCEPTANCE_TEST_RESULTS.md](./ACCEPTANCE_TEST_RESULTS.md). Ảnh và phản hồi API đã lọc secrets được lưu trong thư mục kết quả chạy thử bị Git bỏ qua. Không lưu mật khẩu, cookie, token, môi trường SMTP hoặc hồ sơ cá nhân nhạy cảm trong bằng chứng.

## Phân bổ dữ liệu

| Giải hiện có | Vai trò trong đợt kiểm thử |
|---|---|
| TEST 01 – loại trực tiếp | Duyệt hồ sơ, chốt/bốc thăm/lịch/phân công; nhánh thiếu đội hình, vắng mặt, bỏ đấu; đi tiếp theo quyết định chính thức; hoàn thành và tổng kết. |
| TEST 02 – vòng tròn | Lượt/vòng, hòa, tính điểm/BXH, thẻ vàng tích lũy, khiếu nại/đính chính có ảnh hưởng thống kê; hoàn thành và tổng kết. |
| TEST 03 – vòng bảng kết hợp loại trực tiếp | Giữ lịch sử vòng bảng khi đi tiếp, nguồn đội vòng sau, kỷ luật xuyên giai đoạn, sơ đồ/BXH; hoàn thành và tổng kết. |
| TEST 04 – chung kết đã để lại | Chuỗi trực quan BTC → hai đội trưởng → trọng tài → BTC → cầu thủ/viewer/khách, xử lý án đang có, thời gian/biên bản và danh hiệu chính thức. Người dùng đã cho phép thao tác chung kết trong đợt nghiệm thu này. |

Chọn trận cụ thể theo lịch và trạng thái chính thức trước từng ca, ghi ID vào nhật ký. Không dùng một trận để giả chứng minh các kết cục loại trừ nhau. Các trận không dành cho ngoại lệ vẫn phải được vận hành đúng nghiệp vụ để giải kết thúc hợp lệ.

## A. Khôi phục và phân quyền

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| A01 | Tiếp tục run 20261203162011685 | Giữ các stage đã xong; không reset lại; kết thúc kiểm tra mail và mở runtime an toàn. |
| A02 | Kiểm tra lỗi ghi tài liệu | File hoàn chỉnh được công bố; lỗi tạm được retry; checkpoint dữ liệu không mất; lỗi xuất tài liệu không tự dừng nghiệp vụ. |
| A03 | Đăng nhập tài khoản các vai trò | Đúng danh tính, vai trò, trường và đội; không lộ thông tin riêng cho khách. |
| A04 | BTC trường khác/Admin đọc và thử thao tác quản lý giải IUH | Backend từ chối theo quyền hiện có; không chỉ ẩn nút ở UI. |
| A05 | Đội trưởng truy cập đội khác; cầu thủ truy cập chức năng đội trưởng | Backend từ chối; danh sách và nội dung chỉ đúng phạm vi. |
| A06 | Trọng tài chưa phân công hoặc không có quyền quyết định | Không điều khiển đồng hồ, ghi sự kiện hoặc duyệt thay người có thẩm quyền. |
| A07 | Viewer/khách xem kết quả công khai | Chỉ thấy phiên bản được phép công bố, không thấy đội hình nháp hoặc quyết định chưa công khai. |

## B. Đăng ký, duyệt và chốt hồ sơ

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| B01 | BTC lọc danh sách hồ sơ từng giải | Không lẫn hồ sơ của ba giải còn lại; số lượng khớp dữ liệu thật. |
| B02 | BTC duyệt hồ sơ đủ điều kiện | Đúng trạng thái, lịch sử, thông báo; roster chính thức và số đội cập nhật. |
| B03 | BTC yêu cầu bổ sung; đội trưởng sửa/nộp lại | Đúng nội dung, thời hạn và phiên bản; BTC nhận đúng hồ sơ mới. |
| B04 | BTC từ chối hồ sơ có căn cứ | Đội trưởng nhận lý do; đội không xuất hiện trong danh sách chốt. |
| B05 | Đội trưởng/cầu thủ xem lời mời, chấp thuận và roster | Đúng người và giải; không tự coi chưa phản hồi là đã đồng ý. |
| B06 | Đăng ký giải nội bộ bằng đội ngoài trường | Không có quyền đăng ký; API cũng chặn. |
| B07 | Đăng ký liên trường ngoài phạm vi điều lệ | Chỉ cho trường/đội thuộc phạm vi được tham dự. |
| B08 | Nộp trùng, thiếu người, sai hai thủ môn, cầu thủ trùng phạm vi | Validation theo điều lệ; giữ thủ môn chính và dự bị đúng cờ. |
| B09 | Đóng kỳ đăng ký bằng Demo; thử nộp muộn | Đồng bộ quyền/nút và backend; không tự sửa điều lệ hoặc trạng thái thủ công trong DB. |
| B10 | BTC chốt danh sách | Chỉ đội đã duyệt hợp lệ; min/max theo điều lệ; khóa/mở các bước tiếp theo đúng. |

## C. Bốc thăm, sơ đồ, lập lịch và phân công

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| C01 | Bốc thăm/kiểm tra/công bố ba thể thức | Đúng đội, bảng, nhánh, lượt; không hardcode số đội hay số vòng. |
| C02 | Công bố sơ đồ và nguồn đội trận sau | Chỉ phiên bản chính thức công khai; BYE và nhánh hạng ba theo cấu hình thật. |
| C03 | Vòng bảng đọc điều lệ chính thức/BXH | Không thiếu snapshot điều lệ sau khi Bước 3 đã công bố. |
| C04 | Lập lịch có xung đột sân/đội/nghỉ | Validator chặn đúng; lịch hợp lệ mới được công bố. |
| C05 | Lịch vòng tròn nhiều lượt và các vòng thực tế | Thứ tự lượt/vòng đúng; không trùng cặp ngoài cấu hình. |
| C06 | Cập nhật giờ/sân rồi mở các actor | BTC, trọng tài, đội trưởng, cầu thủ và khách thống nhất. |
| C07 | Phân công sai điều kiện hoặc trùng lịch trọng tài | Backend chặn theo hồ sơ và cấu hình hiện có. |
| C08 | Công bố phân công | Tự tải lại readiness và chuyển được Bước 7; không cần F5. |
| C09 | Trọng tài nhận phân công; thông báo các actor | Đúng người/trận/giải, lịch sử công bố; không khẳng định nhận email thật chỉ từ queue. |

## D. Chuẩn bị đội hình và kiểm tra trước trận

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| D01 | Trước giờ mở chuẩn bị | Có lý do khóa và mốc đúng; UI/API cùng chặn. |
| D02 | Chọn xuất phát/dự bị, chuyển, loại | Cầu thủ chuyển đúng danh sách; số lượng và roster không trùng. |
| D03 | Lưu nháp rồi tải lại | Khôi phục đúng nháp; cầu thủ/viewer không thấy nháp. |
| D04 | Số áo trống/sai/trùng giữa hai danh sách | Lỗi ngay hai dòng liên quan; không cho gửi; không hardcode giới hạn. |
| D05 | Thiếu thủ môn hoặc quá/thiếu số cầu thủ | Đúng điều lệ và API từ chối; phân biệt GK xuất phát/dự bị. |
| D06 | Cầu thủ bị treo giò/không đủ điều kiện | Bị khóa, có tên/lý do, không thể phân bổ hoặc gửi từ API. |
| D07 | Gửi/cập nhật đội hình trong quyền và hạn | Đúng revision, snapshot, lịch sử; các actor chỉ đọc phiên bản được phép. |
| D08 | Đội hình đã gửi rồi phát sinh án mới | Cần cập nhật, nêu cầu thủ/lý do; không giữ nhãn đủ điều kiện sai. |
| D09 | Hết hạn gửi/cập nhật | Nút/quyền backend khóa; chỉ mở qua yêu cầu hợp lệ đúng đội. |
| D10 | Trọng tài điểm danh trực tiếp trên từng đội | Chưa kiểm tra → cần xử lý/đã xác nhận; thống kê hai đội độc lập. |
| D11 | Có vấn đề/vắng mặt/không hợp lệ và ghi lý do | Không mặc định chưa kiểm tra là vắng; không xác nhận hợp lệ người đang treo giò. |
| D12 | Trọng tài gửi yêu cầu điều chỉnh từng cầu thủ | Xem trước tổng hợp; chỉ đúng đội trưởng nhận; không nhập lại danh sách. |
| D13 | Đội trưởng sửa theo yêu cầu và gửi lại | Giữ kết quả kiểm tra người không đổi; người mới/đổi thông tin được kiểm tra lại. |
| D14 | Một đội chưa gửi; yêu cầu nộp bổ sung | Đúng thời hạn/đội/quyền; không tự bắt đầu trận. |
| D15 | Thiếu người, tiếp tục chờ hoặc giữ đội hình thiếu | Đúng số người thực tế và thời gian chờ; chặn bắt đầu nếu chưa đủ điều kiện. |
| D16 | Hết chờ/không gửi/bỏ đấu | Lập hồ sơ và quyết định đúng thẩm quyền; không tự coi mọi ca vắng là thua 0–3. |
| D17 | BTC xử lý ngoại lệ trước trận | Lưu lý do/quyết định; kết quả hành chính, BXH và nguồn đội phản ánh đúng sau áp dụng. |
| D18 | Hai cửa sổ gửi revision cũ | Chặn xung đột, không ghi đè bản mới hoặc cộng trùng. |
| D19 | Công bố lịch, sau đó mở lại Bước 5 | Chỉ khi công bố lịch thành công mới tự mở Bước 6. Bấm lại Bước 5 để xem lịch chính thức; thông báo làm mới tiến độ không được tự chuyển bước hoặc ghi lùi tiến độ đã lưu. |

## E. Đồng hồ, bù giờ và diễn biến

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| E01 | Bắt đầu trận đúng điều kiện | Chỉ người có quyền; không tự bắt đầu sau điểm danh hoặc Demo. |
| E02 | Đồng hồ hai hiệp và tải lại | Hiệp sau tính phút toàn trận, không cộng nghỉ/bù hiệp trước; backend giữ mốc. |
| E03 | Tạm dừng tính bù rồi tiếp tục | Đồng hồ chính tiếp tục theo luật; lưu bắt đầu/kết thúc/lý do/thời lượng. |
| E04 | Gián đoạn không tính bù | Có trong tổng gián đoạn, không cộng vào tổng thời gian đề xuất bù. |
| E05 | Hai yêu cầu tạm dừng chồng nhau/gửi lặp | Chặn chồng; không ghi hai khoảng hoặc cộng hai lần. |
| E06 | Công bố bù giờ 0 phút | Phân biệt chưa công bố với đã công bố 0; được kết thúc khi đủ thời lượng. |
| E07 | Công bố bù giờ dương và điều chỉnh trước công bố | Đề xuất từ thời lượng thực; không tự cộng giây cố định cho sự kiện. |
| E08 | Gián đoạn trong bù giờ; thi đấu vượt mốc | Ghi nhận thêm; không tự sửa số đã công bố hoặc tự kết thúc hiệp. |
| E09 | Nghỉ giữa hiệp chưa hết | Nút và API bắt đầu hiệp sau đều khóa. |
| E10 | Demo hết giờ nghỉ/hết giờ chính thức/hết bù | Đến đúng mốc; không tự bắt đầu/kết thúc/công bố; không tạo gián đoạn giả. |
| E11 | Tải lại lúc nghỉ hoặc gián đoạn | Giữ đúng trạng thái và thời gian; các actor cùng dữ liệu. |
| E12 | Bàn thắng, phản lưới và nhiều sự kiện một người | Đúng tỷ số/người/đội; không mất sự kiện; chỉ ghi cho cầu thủ hợp lệ trên sân. |
| E13 | Thay người đúng/sai, dự bị chưa vào sân | Chặn sai theo luật; sự kiện vào/ra đúng; không tính dự bị chưa vào là đã thi đấu. |
| E14 | Thẻ vàng, hai vàng thành đỏ, đỏ trực tiếp | Đúng lịch sử và hệ quả theo điều lệ; không mặc định mọi loại án giống nhau. |
| E15 | Đội mất đủ người trong trận | Chặn tiếp diễn trái luật; theo quy trình ngoại lệ và quyết định hiện có. |
| E16 | Hòa ở vòng tròn/vòng bảng | Được kết thúc hòa đúng luật, không ép luân lưu. |
| E17 | Hòa ở loại trực tiếp | Hiệp phụ/luân lưu chỉ theo điều lệ; kết quả luân lưu không cộng thành bàn vua phá lưới. |
| E18 | Gửi lại operationId hoặc thao tác đồng thời | Không trùng bàn/thẻ/thay người; kiểm tra version. |

## F. Biên bản, hồ sơ, khiếu nại và kỷ luật

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| F01 | Trọng tài lưu/gửi biên bản từ sự kiện thật | Đúng snapshot, tỷ số, đội hình, thời gian và thẩm quyền. |
| F02 | BTC xem biên bản ở Bước 7 | Chỉ giải đang quản lý; không hiện mọi trận chưa có hồ sơ như đã có biên bản. |
| F03 | Yêu cầu bổ sung/chỉnh sửa biên bản | Trọng tài thấy lý do và lịch sử, gửi lại đúng phiên bản. |
| F04 | Duyệt/công nhận kết quả | Dữ liệu công khai và vòng sau chỉ đổi khi được công nhận hợp lệ. |
| F05 | Trọng tài báo cáo sự cố/vi phạm có minh chứng | Đúng giải/trận/đội/cầu thủ, validation, gửi đúng BTC. |
| F06 | BTC yêu cầu giải trình/bổ sung và người gửi phản hồi | Theo đúng trạng thái và quyền; lưu đầy đủ lịch sử. |
| F07 | BTC ban hành quyết định và công bố | Đúng tác động, phiên bản và thông báo; actor chỉ xem phần được phép. |
| F08 | Đội trưởng khiếu nại trong hạn | Đúng đội/trận, lý do/minh chứng; BTC tiếp nhận và xử lý. |
| F09 | Khiếu nại quá hạn/sai đội/trùng hồ sơ | Backend chặn theo hạn thực và chính sách trùng hiện có. |
| F10 | Kháng nghị quyết định trong hạn | Đúng quyết định nguồn, trạng thái, thẩm quyền và lịch sử; không bỏ qua khiếu nại nếu nghiệp vụ yêu cầu. |
| F11 | Kháng nghị chưa đủ điều kiện/quá hạn | UI/API từ chối đúng lý do. |
| F12 | Yêu cầu đính chính biên bản/kết quả | Chưa áp dụng thì không đổi công khai; sau áp dụng các số liệu được tính lại, không cộng trùng. |
| F13 | Cầu thủ xem án của bản thân/yêu cầu nếu có quyền | Không xem hồ sơ riêng người khác; không giả lập chức năng chưa có. |
| F14 | Án tích lũy vàng/đỏ sang trận sau | Đúng cầu thủ, số trận và phạm vi; roster, lịch, kiểm tra sân cùng khóa. |
| F15 | Hoàn thành án và chuyển vòng bảng → loại trực tiếp | Theo phạm vi/xóa thẻ của điều lệ; không tự xóa án chỉ vì đổi giai đoạn. |
| F16 | Trận sau đã gửi đội hình rồi phát sinh án | Cảnh báo ngay đội trưởng/cầu thủ/trọng tài; bản xác nhận sai không còn được coi hợp lệ. |
| F17 | Quyết định bị thay thế sau kháng nghị/đính chính | Giữ lịch sử; áp dụng trạng thái cuối đúng một lần; thống kê và điều kiện cập nhật. |

Ở phía đội trưởng, tab **Khiếu nại / Kháng nghị** mở danh sách hồ sơ mới nhất trước. Chọn **Xem chi tiết** để xem phản hồi, lịch sử, đơn kháng nghị hoặc thực hiện bổ sung. Kiểm tra một hồ sơ bị từ chối còn hạn và một hồ sơ hết hạn: nút **Gửi kháng nghị** chỉ xuất hiện khi máy chủ xác nhận người gửi ban đầu có quyền gửi và chưa có đơn kháng nghị. Hạn hiển thị lấy từ điều lệ và đồng hồ nghiệp vụ của trận, kể cả ở chế độ Demo.

## G. Hành trình, thống kê, tổng kết và đồng bộ UI

| ID | Actor / thao tác | Kết quả mong đợi |
|---|---|---|
| G01 | Vòng tròn hoàn tất và BXH | Đúng trận chính thức, thắng/hòa/thua, bàn/điểm và tiêu chí hòa điểm. |
| G02 | Kết hợp kết thúc bảng, xác định đội đi tiếp | Backend xác định chính thức; nguồn đội và lịch vòng sau cập nhật, giữ toàn bộ lịch bảng. |
| G03 | Thắng/thua bán kết, chung kết/tranh hạng ba | Đúng hai nhánh; không hiện Chờ tranh hạng ba khi đã có kết quả chính thức. |
| G04 | Bị loại/kết thúc hành trình/vô địch | Các actor có cùng trạng thái chính thức; không tự suy diễn quyền đi tiếp ở frontend. |
| G05 | Đội trưởng: lịch, bộ lọc và nút thao tác | Đúng giải/đội/giai đoạn/lượt/vòng, trạng thái đội hình và quyền còn hiệu lực. |
| G06 | Cầu thủ: lịch và trạng thái cá nhân | Phân biệt chưa gửi, đá chính, dự bị, không được chọn, vắng, treo giò, thực tế vào sân. |
| G07 | Chi tiết trận: đội hình hai cột và sự kiện | Giữ xuất phát chính thức; không lẫn roster giải; không có nút điều hành trong tab xem. |
| G08 | BXH vua phá lưới, thẻ và hồ sơ cá nhân | Đúng nguồn kết quả/sự kiện còn hiệu lực; không có kiến tạo/phút/danh hiệu giả. |
| G09 | Thành tích đội theo giải/toàn bộ lịch sử | Đúng W/D/L, bàn, tỷ lệ; huy chương chỉ sau tổng kết chính thức. |
| G10 | BTC tổng kết khi còn trận/hồ sơ chưa xử lý | Chặn theo điều kiện hiện có, nêu rõ điều gì chưa hoàn tất. |
| G11 | Hoàn tất và công bố tổng kết cả bốn giải | Vô địch/á quân/hạng ba/danh hiệu đúng điều lệ; không tự trao giải không có tiêu chí. |
| G12 | Khách/viewer/cầu thủ/đội trưởng/trọng tài xem sau tổng kết | Cùng tỷ số, BXH, sơ đồ, kết quả và thành tích được công khai. |
| G13 | Tải lại/mở hai actor khi dữ liệu đổi | Cơ chế realtime hiện có cập nhật; không cần reset hoặc tạo dữ liệu khác. |
| G14 | Desktop/mobile ở các luồng chính | Không tràn ngang không cần thiết; tên đầy đủ, trạng thái/nút/lỗi dễ đọc. |

## Thứ tự chạy

1. Khôi phục run, xác minh runtime và phân quyền đọc.
2. Ghi nhận baseline ID/trạng thái/điều lệ của bốn giải; thiết lập nhật ký checkpoint để không chạy trùng nghiệp vụ đã thành công.
3. Thực hiện chuỗi TEST 04, các ca trước trận/thời gian/hồ sơ phù hợp; lưu ảnh theo actor.
4. TEST 01: duyệt đến kết thúc; phân bổ các ngoại lệ không gửi đội hình, thiếu người và bỏ đấu trên những trận riêng.
5. TEST 02: duyệt đến kết thúc vòng tròn; khiếu nại/kháng nghị/đính chính, tích lũy thẻ và thống kê.
6. TEST 03: bảng đến loại trực tiếp, xử lý nguồn đội/kỷ luật xuyên giai đoạn, tranh hạng ba và tổng kết.
7. Đối chiếu các actor sau công bố; chạy lại hồi quy sau mỗi bản sửa; chốt danh sách ĐẠT/LỖI/BỊ CHẶN/CHƯA CHẠY và mức bao phủ thực tế.

Giới hạn phải công bố: không kiểm thử mọi tổ hợp trạng thái bằng cùng một trận; không coi healthcheck/build/unit test là bằng chứng UI; không khẳng định vận hành production hoặc đảm bảo điểm khóa luận. Các điều kiện ngoài dữ liệu hoặc chức năng hiện có phải được ghi rõ trong kết quả.
