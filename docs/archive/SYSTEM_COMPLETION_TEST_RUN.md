# Kiểm thử và hoàn thiện hệ thống — lượt vận hành bổ sung

Ngày bắt đầu: 29/11/2026. Môi trường: Docker chính thức http://localhost:5173. Trạng thái: ĐANG THỰC HIỆN.

## Phạm vi được phép

Yêu cầu mới của người dùng cho phép kiểm thử các nhánh còn thiếu và sửa nguyên nhân gốc, bổ sung lối truy cập cho nghiệp vụ đã có. Không tạo nghiệp vụ, môi trường, giải mới; không reset/seed hoặc ghi DB vượt workflow. Quy ước automation cũ chỉ D_E2E không còn đủ cho yêu cầu này: D_E2E đã hoàn tất nên giữ nguyên làm bằng chứng, kiểm thử bổ sung trên fixture C hiện có theo phạm vi bên dưới. Không chạy script seed/reset hoặc sửa allowlist bằng cách bỏ kiểm tra an toàn.

- D_E2E `c52e31d8-9641-41af-92f1-5e8e895c40e1`: chỉ đọc.
- Trận email thật `6e94446e-9ce2-4077-997c-fe80133615c9`: tuyệt đối không thay crew, lịch, tác nghiệp hoặc gửi email tự động.
- Giải IUH người dùng đang thao tác: giữ nguyên.
- C_RR `c55c2048-4920-4d98-999c-f4735694f1bd`: trận `46a0b576-4159-4be0-96a8-c7612e2b5606` và trận kế tiếp phù hợp cho kỷ luật/đồng bộ; không dùng trận email thật.
- C_KO `dba8817f-49e9-4208-857a-c225e5e49345`: trận `0b2d2ead-f3b4-4847-b6ca-be95a8b79c56`, kiểm tra knockout hòa và luân lưu theo điều lệ thực tế.
- C_HYBRID `836edd0c-35c9-4733-a3ba-312439a6c028`: kiểm tra điều kiện futsal trên fixture đã có, không sửa điều lệ để mở khóa test.

## Ma trận kịch bản

Mỗi dòng chỉ PASS khi có bằng chứng tương ứng. Source/unit/API/UI là các mức riêng; không lấy unit thay thế runtime. Không chạy DB integration có INSERT/UPDATE trực tiếp vào dữ liệu chính thức.

| ID | Kịch bản và tiêu chí | Trạng thái |
| --- | --- | --- |
| OPS-01 | Preflight container, bảo vệ fixture, xác nhận trạng thái giải/trận | ĐANG CHẠY |
| CLOCK-01 | Hai phiên đọc cùng trận, stale version bị từ chối, tải lại phục hồi | CHƯA CHẠY |
| CLOCK-02 | Mất kết nối/reconnect SSE, không trùng sự kiện, reload giữ tỷ số | CHƯA CHẠY |
| DISC-01 | Đội hình trận kế tiếp đã gửi → thẻ/treo giò mới → chặn/xác minh lại | CHƯA CHẠY |
| DISC-02 | Hủy thẻ tính lại eligibility; chấp hành án qua kết quả chính thức | CHƯA CHẠY |
| KO-01 | Hòa chính thức → luân lưu theo luật → biên bản → winner đi tiếp | CHƯA CHẠY |
| KO-02 | Hiệp phụ, nếu fixture có điều lệ áp dụng | CHƯA CHẠY |
| FUT-01 | Truất quyền → chưa đủ điều kiện không bổ sung → đủ điều kiện bổ sung đúng người | CHƯA CHẠY |
| CASE-01 | Tạo sự cố → danh sách cập nhật → quyết định/đóng hồ sơ → audit | CHƯA CHẠY |
| CASE-02 | Hoãn/tiếp tục/forfeit theo luật, đồng bộ lịch/kết quả/BXH | CHƯA CHẠY |
| COM-01 | Captain gửi khiếu nại → BTC xử lý → Captain kháng nghị → BTC quyết định | CHƯA CHẠY |
| COM-02 | Quá deadline bị chặn; Demo chỉ thay điều kiện thời gian | CHƯA CHẠY |
| COR-01 | Yêu cầu đính chính → xét duyệt → bảo toàn snapshot/nhánh phụ thuộc | CHƯA CHẠY |
| AUTHZ-01 | Guest/Viewer/Player không đọc/ghi nội bộ; Captain khác đội bị chặn | CHƯA CHẠY |
| AUTHZ-02 | BTC ngoài phạm vi và referee không được phân công bị chặn | CHƯA CHẠY |
| AUTHZ-03 | Tài khoản đa role không mất lối truy cập và không mở quyền theo URL | CHƯA CHẠY |
| MAIL-01 | Email nhỏ có kiểm soát, delivery/token/hết hạn; không gửi hàng loạt | CHƯA CHẠY |
| UI-01 | Guest và sáu actor: route, form/modal, empty/error và responsive | CHƯA CHẠY |
| OPS-02 | Typecheck, tests liên quan, build service sửa, Docker đúng bundle | CHƯA CHẠY |

## Nhật ký bằng chứng

- Preflight: PostgreSQL, Redis, Gateway và năm backend service healthy; web-client Up cổng 5173. D_E2E trả COMPLETED từ API chính thức.
- Phát hiện source cần tái hiện: màn hình BTC sự cố loại bỏ action DISMISS; tải lại danh sách không nhất thiết tải lại chi tiết khi status/resultStatus không đổi.
