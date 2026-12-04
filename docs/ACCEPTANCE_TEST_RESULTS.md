# Nhật ký nghiệm thu SÂN CỎ

Tham chiếu [kế hoạch kiểm thử](./ACCEPTANCE_TEST_PLAN.md). Đây là nhật ký đang thực hiện, chưa phải kết luận toàn bộ hệ thống đạt.

## Mốc khởi đầu

- Run dữ liệu: `20261203162011685`.
- Trạng thái đọc trước khôi phục: đã qua `test04-history` và `invariants`; dừng tại `mail-drain` vì lỗi `UNKNOWN` khi ghi tài liệu hướng dẫn; runtime writer đang dừng, reset đã hoàn tất từ trước.
- Không thực hiện reset mới. Chưa vận hành ba giải còn lại hoặc chung kết trong đợt nghiệm thu này.
- Bản sửa chuẩn bị: ghi tài liệu qua file tạm và retry lỗi truy cập tạm thời; checkpoint dữ liệu là nguồn chính, lỗi xuất tài liệu được ghi cảnh báo thay vì tự hủy stage nghiệp vụ.
- Kiểm thử tự động liên quan bản sửa: 35/35 đạt. Đây chưa phải bằng chứng các ca nghiệp vụ A–G đã đạt.

## Kết quả từng ca

| Ca | Trạng thái | Thực tế / bằng chứng | Bước tiếp theo |
|---|---|---|---|
| A01 | ĐẠT | Run hoàn tất lúc 2026-12-03T17:27:33Z; giữ nguyên các stage đã hoàn tất, mail drain đạt, runtime và Demo bật; 524/524 đăng nhập; kiểm tra phân quyền cuối đạt. Không reset thêm. | Bắt đầu nghiệp vụ nghiệm thu. |
| A02 | ĐẠT | Các hướng dẫn đã được xuất trong lượt resume đến trạng thái HOÀN TẤT; 3 kiểm thử lỗi file tạm/khóa kéo dài/đầy đĩa đạt cùng các kiểm thử an toàn khác (35 tổng). | Theo dõi nếu ổ đĩa hoặc editor phát sinh lỗi truy cập mới. |
| C08 | ĐẠT UI/API | BTC chọn referee08 (Vũ Đình Dũng), lưu rồi công bố riêng chung kết TEST04. Giao diện tự cập nhật 8/8 phân công, tiến độ 6/8 và chuyển sang Bước 7, không F5; API xác nhận PUBLISHED, đúng người và currentStep=7. | Đã lưu ảnh và JSON C08. |
| A06 | ĐẠT nhánh điều khiển đồng hồ | Referee07, captain T01, player08 và viewer01 thử bắt đầu chung kết đều nhận 403; referee08 có quyền chính thức. | Tiếp tục đối chiếu các quyền khác trong từng hồ sơ. |
| D02 | ĐẠT UI | Chọn xuất phát/dự bị; chuyển hai chiều qua menu; loại Võ Minh An và thấy quay về danh sách chưa xếp, số lượng tự cập nhật. | Hoàn tất nhánh phân bổ chính. |
| D03 | ĐẠT UI/API | Lưu nháp hai người, tải lại bản lưu; API đọc lại đúng hai dòng và revision; guest không thấy dòng nháp nào. | Bằng chứng D03-D07. |
| D04 | ĐẠT UI/API | Trùng áo giữa xuất phát/dự bị hiển thị lỗi cả hai dòng và khóa gửi; backend từ chối trùng, trống và số 100. | Ảnh D04 và issue codes trong JSON. |
| D05 | ĐẠT API | Backend chặn thiếu GK, thiếu người theo minimumPlayers và quá số xuất phát theo startingPlayers. Không ép số tối thiểu thành 7. | Điều lệ TEST04: tối thiểu 4, tối đa 7 xuất phát. |
| D06 | ĐẠT UI/API | Vũ Minh An áo 8 có án đỏ bán kết, bị khóa trong UI; gửi qua API cũng bị SQUAD_PLAYER_INELIGIBLE. | Đối chiếu phục vụ án sau kết quả chính thức. |
| D07 | ĐẠT UI/API | Hai đội gửi hợp lệ; T01 17 người ban đầu, T05 18; T01 gửi cập nhật trước mốc chuẩn bị; lịch đội chuyển Đã gửi đội hình. | Lịch sử revision được giữ. |
| D09 | ĐẠT API/UI | Sau giờ thi đấu, field-response bị khóa SQUAD_MATCH_LOCKED; khi trận đã xác nhận sẵn sàng, captain cũng không tự sửa được. | Giữ lần thử quá hạn trong previousAttempts. |
| D10–D11 | ĐẠT UI/API nhánh hiện tại | T01 tách 12 chưa kiểm tra, 2 cần xử lý, 2 hợp lệ; T05 độc lập 18 chưa kiểm tra. Trước mốc chuẩn bị API chặn; sau mốc có thao tác trực tiếp trên từng người. | Sau xử lý đã kiểm tra đủ từng người, hai đội sẵn sàng nhưng không tự bắt đầu. |
| D12 | ĐẠT UI/API | Preview có số áo, tên, vị trí, đá chính/dự bị, trạng thái, lý do, ID. Captain T01 thấy đúng hai người và từng dòng; T05 không đổi revision/note. | Ảnh D12 của cả trọng tài và đội trưởng. |
| D13 | ĐẠT API, đã đối chiếu UI yêu cầu | Giữ checkedAt của GK2 không đổi; áo 3 đổi 33 bị xóa kiểm tra cũ; thêm 20 chưa kiểm tra; loại 19 khỏi danh sách/check hiện hành; dự bị 1 còn ABSENT đến khi kiểm tra lại. | JSON lưu before/after và lịch sử lần thử. |
| D18 | ĐẠT API | Revision cũ bị từ chối SQUAD_VERSION_CONFLICT, không ghi đè nháp mới. | D03-D07 JSON. |
| E01–E10 | ĐẠT các nhánh đã ghi trong E-first-half/E-second-half | API chặn kickoff sớm; Demo không tự bắt đầu; clock chạy khi gián đoạn; không chồng, không cộng bù cho khoảng bị loại; công bố 0/dương; chặn kết thúc sớm; khóa nghỉ, Demo hết nghỉ; hiệp 2 từ phút 25; không tự sửa bù đã công bố hoặc tự hết hiệp khi vượt mốc. | Hai JSON E ghi từng assertion và snapshot thời gian thật/effective. |
| E12–E14 | ĐẠT API | Bàn thắng idempotent; thay người giữ lineup xuất phát chính thức; ghi vàng + vàng thứ hai và đỏ trực tiếp. | Kiểm tra tiếp thống kê sau công nhận. |
| E17 | ĐẠT API | Hòa không được END_MATCH; luân lưu loại người bị đỏ, cân bằng 5 cầu thủ/đội; 10 lượt xác định 4–3; trận FINISHED, chưa tự coi là kết quả được duyệt. | Chuyển biên bản. |
| F01, F03, F04 | ĐẠT API | Lưu nháp → gửi → BTC yêu cầu sửa → gửi lại → duyệt; giữ hai submission snapshots. Công khai chỉ trở thành VERIFIED với tỷ số 1–1, luân lưu 4–3 sau duyệt. | F01-F04-report.json. |
| F05–F07 | ĐẠT API | Trọng tài gửi hồ sơ đối chiếu gián đoạn; BTC yêu cầu minh chứng; trọng tài bổ sung; BTC đóng hồ sơ. Giữ hai quyết định và một bổ sung; gửi lặp không nhân đôi. Không thay đổi tỷ số. | F05-F07-incident.json; chưa kiểm thử nhập form sự cố qua UI trong ca này. |
| F08–F11 | ĐẠT API và UI đọc quyết định | Sai đội bị 403, khiếu nại trùng bị chặn; chặn kháng nghị khi chưa có quyết định; tiếp nhận → bổ sung → bác → kháng nghị → giữ nguyên. UI đội trưởng hiển thị quyết định đầu/cuối, 5 lịch sử xử lý. | F08-F11-complaint.json; ảnh F10-captain-appeal-final.png. |
| F09 quá hạn | ĐẠT API | Sau Demo hết hạn khiếu nại, hồ sơ mới bị COMPLAINT_WINDOW_CLOSED. | G08-G12-final-completion.json. |
| G08–G09 nhánh TEST04 | ĐẠT API | Đủ 8 kết quả chính thức, bàn khớp sự kiện. Áo 16 vào sân tính thực thi đấu; GK dự bị áo 1 không vào sân: played=false, minutes=0. Áo 8 treo giò không có trong danh sách. Không tạo kiến tạo/danh hiệu cá nhân. | Chưa hoàn tất các nhánh đính chính và thống kê ba thể thức. |
| G10–G11 TEST04 | ĐẠT API | Chặn tổng kết sớm; sau xử lý hồ sơ và đóng hạn bằng Demo hiện có: canComplete=true, không blocker; BTC tổng kết thành COMPLETED. | Ba giải còn lại chưa tổng kết. |
| G09 huy chương TEST04 | ĐẠT API | Trước tổng kết champion=0. Sau tổng kết: T01 vô địch, T05 á quân, T03 hạng ba, mỗi thành tích đúng 1. | Cần đối chiếu UI BTC, khách và các actor sau tổng kết. |
| F02 TEST04 | ĐẠT UI danh sách hiện tại | Browser BTC Bước 7 chỉ hiển thị 8 biên bản TEST04; mở chung kết đúng hai đội, tỷ số 1–1, hiệp một 1–0 và lịch sử yêu cầu sửa → duyệt. Nút xét duyệt khóa sau công nhận. | Chưa có biên bản giải khác để thử lẫn dữ liệu sau khi ba giải còn lại vận hành. |
| B03–B04 TEST01 | ĐẠT API | T01 nhận yêu cầu bổ sung và gửi lại; BTC duyệt đúng FIFO. Từ chối hồ sơ cuối hàng đợi sau 13 hồ sơ trước, chốt đúng 13 đội. | Lần thử từ chối ngoài FIFO bị REGISTRATION_NOT_NEXT_IN_QUEUE, giữ log; không phải lỗi hệ thống. |
| B09–C03 TEST01 | ĐẠT API nhánh đã chạy | Đóng đăng ký bằng Demo, chốt 13 đội, RANDOM tạo nhánh sức chứa 16 đúng vị trí BYE; công bố fixtures và áp dụng bản bổ sung điều lệ đã có. | Hai yêu cầu cấu hình MANUAL ban đầu bị chặn vì sức chứa/vị trí BYE không hợp lệ; đã chuyển RANDOM hiện có, không sửa thuật toán. Chưa lập lịch/vận hành TEST01. |
| B02 TEST02, hồ sơ #6 | ĐẠT UI | Trực tiếp mở IUH Xây dựng, đối chiếu roster 18 người gồm hai GK; duyệt qua hai bước xác nhận. UI đổi Đã duyệt, lịch sử giữ snapshot 18 người, hồ sơ #7 đến lượt. | Đã duyệt 6/7; còn hồ sơ #7 chưa duyệt. Lượt API tự động đã dừng để trình chiếu UI theo yêu cầu người dùng. |
| B02, B09, B10 TEST02 tiếp theo | ĐẠT UI trên tab người dùng đang xem | Duyệt hồ sơ #7 qua xác nhận; 7 được duyệt, 0 chờ. Demo đóng đăng ký → kiểm tra điều kiện 5–8 đội → xác nhận chốt 7 đội. Khóa roster và mở Bước 3 không F5. | TEST02 hiện đã chốt đủ 7/7, thay cho mốc 6/7 ở dòng trước. |
| C01–C03 TEST02 | ĐẠT UI các bước đã chạy | RANDOM phân bổ 7 đội, lưu nháp, kiểm tra hợp lệ và công bố. Bước 4 tạo/công bố đúng 42 trận, 2 lượt, 7 vòng mỗi lượt, một đội nghỉ mỗi vòng. Ban đầu BXH báo thiếu nội dung đối đầu; áp dụng bản bổ sung 1 đã công bố qua đúng UI BTC vào 42 trận thì cảnh báo hết. Không sửa điều lệ. | Lưu ảnh C03-TEST02-head-to-head-warning.png. Đang ở Bước 5 cấu hình sân; chưa vận hành 42 trận. |
| C03 script hồi quy | ĐẠT tự động/API | Module dùng chung operation-bindings được gọi từ script dữ liệu chính và script nghiệm thu: chỉ chọn PUBLISHED đúng base version; giữ liên kết cũ/trận đã tác nghiệp; thiếu căn cứ thì dừng. 4 ca module và 3 ca lỗi ghi file đều đạt. API thật chạy lại TEST02/04: applied=0, trạng thái không đổi. | C03-script-rules-recheck.json. Không chạy reset/seed mới để chứng minh bản sửa. |
| A03–G14 còn lại | CHƯA CHẠY | Chưa có bằng chứng nghiệm thu mới. | Thực hiện theo thứ tự trong kế hoạch; tách từng ca khi chạy. |

## Lỗi và giới hạn mở

### Bản sửa cho lượt tạo dữ liệu mới — 04/12/2026

Theo yêu cầu chuyển trọng tâm sang một lệnh `demo-setup.ps1`: không reset hoặc chỉnh dữ liệu hiện tại. Script đã bổ sung kiểm tra đầy đủ cùng phiên bản cho cả bốn giải, gồm chính sách không nộp đội hình trong bộ mới; khâu kiểm tra cuối đối chiếu toàn bộ giá trị khai báo. Backend công bố bốc thăm thường/trực tiếp chốt bản bổ sung đã công bố cùng phiên bản gốc; trận mới dùng bản chốt khi chưa có binding riêng, BXH dùng chính sách xếp hạng trong bản chốt. Bản cũ không có snapshot không tự nhận điều lệ mới; binding riêng vẫn được ưu tiên.

Đã build tournament-service và match-service; 44 kiểm thử backend cùng 12 kiểm thử script/ghi file đạt (56 tổng). Luồng tạo/công bố điều lệ cả bốn giải được kiểm tra tự động bằng API stub trong unit test, không phải bằng chứng seed Docker mới. Chưa reset/seed mới, chưa rebuild container hiện tại theo chỉ dẫn người dùng “không tính bây chừ”; yêu cầu bootstrap runtime đã bị người dùng ngắt và không thử lại. Lệnh mặc định có build sẽ đưa các bản sửa vào lượt tạo dữ liệu sau. Chưa thể khẳng định mọi nghiệp vụ của cả bốn giải đã được nghiệm thu xuyên suốt.

1. Lỗi ghi file hướng dẫn đã được tái hiện qua log người dùng; không có đủ bằng chứng để kết luận nguyên nhân hệ điều hành cụ thể là antivirus, editor hay ổ đĩa. Bản sửa xử lý lỗi truy cập tạm và tách xuất báo cáo khỏi checkpoint nghiệp vụ.
2. Đã chạy lại bộ `refereePortal.test.cjs`: 47 ca, 39 đạt, 8 lỗi. Log hiện tại: `output/acceptance-20261204/referee-tests.txt`. Chưa phân loại hoặc sửa các lỗi này; kết quả unit test không thay thế kiểm thử giao diện thật.
3. Dữ liệu thi đấu sẽ thay đổi có chủ đích khi kiểm thử các giải. Chỉ dùng các API/UI đúng quyền; đọc DB dùng để đối chiếu, không sửa trực tiếp điều lệ/kết quả nhằm ép test đạt.
4. Phát hiện UI cần rà lại: tab phân công/công bố gom trận tranh hạng ba và chung kết vào cùng nhóm mang tiêu đề “Tranh hạng ba 2 trận”; nhãn từng dòng vẫn đúng. Bước 7 tách hai nhóm đúng. Chưa sửa hoặc đánh dấu đạt nhánh phân nhóm này.
5. Bản sửa source phân nhóm phân công đã tách khóa theo nhãn vòng knockout, hai regression tests đạt; chưa rebuild và kiểm thử Docker lại nên chưa đóng lỗi số 4. Bước 8 cũng đang gom hạng ba/chung kết thành “Chung kết 2 trận” trong cây, cần sửa riêng component dùng chung.
6. Form khiếu nại đội trưởng dùng danh sách chỉ chứa đội mình để tra tên đối thủ, nên hiện “Đội khách”. Source đã bổ sung đọc danh sách đội công khai của đúng giải; typecheck web đạt, chưa triển khai/retest Docker. Loại OFFICIATING trong hồ sơ API là chuỗi backend chấp nhận nhưng UI chưa có nhãn; các ca nhập từ UI sau này dùng REFEREE theo lựa chọn có sẵn, không tự tạo loại nghiệp vụ.
