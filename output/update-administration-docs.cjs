const fs=require('node:fs');
const updates={
'docs/MATCH_OPERATION_BASELINE.md':`

## Rà soát điều hành và kỷ luật – 02/12/2026

[Báo cáo kiểm thử và các phần chưa nghiệm thu](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md) là căn cứ cho lượt rà soát Bước 7 này. Giữ bảy tab, bổ sung read projection hồ sơ/lịch sử và section kỷ luật trong tab hiện có. Quyết định/gỡ án lưu audit, chống gửi lặp, outbox bền vững và kiểm tra lại đội hình. Discipline migration 2001/2002 chỉ bổ sung bảng/cột, không reset hay sửa điều lệ.

Không xem các dòng BLOCKED trong báo cáo là đã hoàn thành. Khiếu nại bổ sung hai chiều, căn cứ incident cho án bổ sung, thẩm quyền kháng nghị, đính chính event sau khóa và phân loại ảnh hưởng lên tổng kết còn cần công việc tiếp theo.
`,
'docs/API_ROUTING.md':`

## Cập nhật tương thích Bước 7 – 02/12/2026

Không thêm route. GET operations/manage của BTC bổ sung dossiers (queue/history/statistics/discipline/delivery), chỉ sau kiểm tra quản lý đúng giải. GET suspension của cầu thủ bổ sung sanctions được allowlist sau kiểm tra ownership; không trả minh chứng nội bộ.

POST /disciplinary-decisions bắt buộc hồ sơ đã chấp thuận, lý do/căn cứ và đối tượng đúng trận; payload lặp trả cùng quyết định, payload khác cho cùng sự việc bị 409. Án bổ sung mới khi còn án khác cần đối chiếu, không tự áp đồng thời. POST /suspensions giữ path nhưng trả 409 DISCIPLINARY_DECISION_REQUIRED để tránh tạo án rời hồ sơ. PUT /suspensions/:id/lift yêu cầu reason 10–4000 ký tự, lưu snapshot và outbox. GET cards chỉ trả fixture công khai và không trả issuedBy.

[Phạm vi kiểm thử và giới hạn](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md), đặc biệt các ca kháng nghị/đính chính chưa hoàn chỉnh. Không coi phản hồi chấp thuận khiếu nại là tự động đổi tỷ số hoặc án.
`,
'docs/PLAYER_SCHEDULE_UI_REVIEW.md':`

## Bổ sung sau rà soát điều hành – 02/12/2026

Endpoint kiểm tra treo giò cá nhân nay có projection chi tiết án của chính cầu thủ (nguồn, lý do, trận phát sinh, số trận đã chấp hành/còn lại và trạng thái). Modal lý do tại lịch cá nhân đã dùng dữ liệu này, thay cho giới hạn chỉ có boolean ở lượt trước. Không công khai hồ sơ nội bộ hoặc mở quyền xem thay người khác. [Báo cáo và giới hạn mới](./MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md).
`
};
for(const [file,text]of Object.entries(updates)){const old=fs.readFileSync(file,'utf8');if(!old.includes(text.trim().slice(0,50)))fs.appendFileSync(file,text);}
const p='docs/MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md';let s=fs.readFileSync(p,'utf8').replaceAll('**34 PASS**','**35 PASS**').replaceAll('**327 PASS, 2 FAIL, 34 SKIP**','**328 PASS, 2 FAIL, 34 SKIP**').replace('[34 unit tập trung]','[35 unit tập trung]');
s=s.replace('| Trình duyệt |','| Trình duyệt | **22 ca đã qua trước bước tối ưu modal lịch sử; lượt kiểm tra hình ảnh cuối có log riêng.**');
s=s.replace('| Nhóm | File |','| Nhóm | File |\n| Tài liệu liên quan | [baseline](./MATCH_OPERATION_BASELINE.md), [API routing](./API_ROUTING.md), [lịch cầu thủ](./PLAYER_SCHEDULE_UI_REVIEW.md), báo cáo này |');
fs.writeFileSync(p,s);
