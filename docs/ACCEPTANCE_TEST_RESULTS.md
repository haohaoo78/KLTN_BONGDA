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
| A03–G14 còn lại | CHƯA CHẠY | Chưa có bằng chứng nghiệm thu mới. | Thực hiện theo thứ tự trong kế hoạch; tách từng ca khi chạy. |

## Lỗi và giới hạn mở

1. Lỗi ghi file hướng dẫn đã được tái hiện qua log người dùng; không có đủ bằng chứng để kết luận nguyên nhân hệ điều hành cụ thể là antivirus, editor hay ổ đĩa. Bản sửa xử lý lỗi truy cập tạm và tách xuất báo cáo khỏi checkpoint nghiệp vụ.
2. Đã chạy lại bộ `refereePortal.test.cjs`: 47 ca, 39 đạt, 8 lỗi. Log hiện tại: `output/acceptance-20261204/referee-tests.txt`. Chưa phân loại hoặc sửa các lỗi này; kết quả unit test không thay thế kiểm thử giao diện thật.
3. Dữ liệu thi đấu sẽ thay đổi có chủ đích khi kiểm thử các giải. Chỉ dùng các API/UI đúng quyền; đọc DB dùng để đối chiếu, không sửa trực tiếp điều lệ/kết quả nhằm ép test đạt.
4. Phát hiện UI cần rà lại: tab phân công/công bố gom trận tranh hạng ba và chung kết vào cùng nhóm mang tiêu đề “Tranh hạng ba 2 trận”; nhãn từng dòng vẫn đúng. Bước 7 tách hai nhóm đúng. Chưa sửa hoặc đánh dấu đạt nhánh phân nhóm này.
