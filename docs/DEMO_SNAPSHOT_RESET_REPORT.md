# Reset nhanh dữ liệu Demo từ snapshot

> Báo cáo này ghi lại lần nghiệm thu LOCAL trước đợt tăng cường an toàn. Snapshot phiên bản cũ chưa có chữ ký nên bản mới không dùng để phục hồi. Xem [kết quả khắc phục kiểm toán](./DEMO_SNAPSHOT_SECURITY_FOLLOWUP.md).

## Phương án

Một snapshot bất biến gồm tám tệp PostgreSQL data-only (`COPY`) và manifest checksum SHA-256. Mỗi đích ghi tên database Demo, major PostgreSQL và fingerprint gồm ledger migration, cột, constraint, index, trigger và function. Tạo snapshot từ fixture chuẩn sau verifier, khi các writer đã dừng. Không chép database Thực tế, không lưu token phiên và không xuất dump lên Git.

Reset kiểm checksum, tương thích schema, database/marker/owner và quyền truy cập trước khi mở chế độ bảo trì. Sau khi dừng writer, role reset không có quyền superuser chạy transaction trên từng database: làm rỗng bảng nghiệp vụ, nạp COPY, dời mốc thời gian nếu cần, kiểm lại khóa ngoại và phục hồi đúng trạng thái trigger. Không drop database, không ghi đè ledger migration. Các transaction theo từng database; nếu xảy ra lỗi giữa chừng, hệ thống không mở API Demo và không tự chạy seed. Khôi phục lại toàn bộ tám đích từ cùng snapshot chuẩn.

Dữ liệu có ngày theo lịch của Việt Nam. Ngày gốc của snapshot được giữ trong manifest, và mặc định tính lịch lại theo ngày thao tác; chỉ dời nhóm mốc nằm trong cửa sổ của fixture chứ không dời ngày sinh. Các mốc trong JSON thời gian được dời cùng ngày với cột thời gian. Khi phục hồi, verifier hiện có kiểm bốn giải, các quan hệ nghiệp vụ, lịch và chung kết TEST04, quyền truy cập qua API và kỳ đăng ký TEST01–03. Kiểm toàn bộ 524 tài khoản được thực hiện khi dựng fixture, không đăng nhập lại 524 lần trong mỗi reset. Redis vẫn tách realm; epoch mới làm phiên cũ không dùng được. Khởi động lại backend để ngắt SSE/cache/outbox cũ, không flush Redis Thực tế.

So với clone database/template, COPY không cần quyền tạo/drop database hoặc thêm cụm PostgreSQL. So với restore song song nhiều worker, COPY tuần tự ít tốn RAM hơn cho VPS 2 GB. Xác minh toàn bộ tám đích và khởi động lại ứng dụng vẫn mất thời gian; mốc dưới 60 giây là mục tiêu, không phải cam kết.

## Vận hành

- **LOCAL:** Khi Demo mới được seed/kiểm đầy đủ và chưa thay đổi, chạy `node scripts/data-mode.cjs snapshot-create`. Chỉ tạo nếu thư mục snapshot chưa tồn tại. Snapshot ở `.local-legacy-config/data-mode/demo-snapshot/`, không mount vào Web/Auth. Không chạy lệnh chụp lại khi chỉ thay đổi tiến độ Demo.
- **LOCAL:** Reset bằng [Admin → Cấu hình hệ thống](http://localhost:5173/admin?section=systemSettings), hoặc `node scripts/data-mode.cjs snapshot-reset` rồi nhập xác nhận. Lệnh `setup` trên Demo đã sẵn sàng cũng đi qua cùng đường snapshot. Lỗi snapshot không tự chạy seed. Bật/tắt, restart và deploy không tự gọi reset.
- **Host:** `node scripts/data-mode.cjs snapshot-check` chỉ kiểm manifest, checksum, quyền và schema của tám database Demo; không restore, không reset.
- **Host:** Nếu bị lỗi sau khi bắt đầu ghi, giữ bảo trì. Khi không còn tiến trình reset, chạy `node scripts/data-mode.cjs snapshot-recover` và xác nhận. Nếu tiến trình đã chết và để lại khóa, chạy `node scripts/data-mode.cjs recover-real` trước để giải khóa và phục vụ Thực tế; sau đó có thể chạy `snapshot-recover` khi đã sẵn sàng đưa hệ thống sang Demo.
- **Khi schema hoặc fixture thay đổi:** Tạo lại fixture qua bộ seed hiện tại bằng thao tác quản trị độc lập. Khi Demo còn sẵn sàng và thực sự cần dựng lại, lệnh tường minh là `node scripts/data-mode.cjs setup --reseed`. Di chuyển snapshot cũ ra khỏi vị trí đang phục vụ khi đã xác minh quyết định thay snapshot, rồi chạy `snapshot-create` sau verifier. Không chép snapshot LOCAL lên Git hay dùng mật khẩu local trên VPS.
- **Ubuntu VPS (chưa thực thi):** dùng cùng CLI Node và PostgreSQL trong container; không cần cài `psql` trên Windows/Ubuntu host để phục hồi. Phải bàn giao đầy đủ bộ điều phối, runner quản lý mode, Node dependencies và verifier, image release khớp, mount private có quyền phù hợp và ingress Demo đã được bảo vệ. Tạo snapshot ngay trên VPS sau lần seed đầu tại đó. Nếu stack VPS không publish PostgreSQL, cần cung cấp kênh kết nối riêng cho verifier của Prompt 2, không public cổng database. Không deploy trong lượt này.

## Tệp thay đổi

- [snapshot.cjs](../scripts/data-mode/snapshot.cjs), [data-mode.cjs](../scripts/data-mode.cjs): snapshot, kiểm đích, rebase, reset và khôi phục.
- [docker.cjs](../scripts/data-mode/docker.cjs), [compose.cjs](../scripts/data-mode/compose.cjs): đọc nhóm container một lượt để giảm thời gian kiểm tra trạng thái.
- [main.cjs](../scripts/system-test-data/main.cjs), [verify.cjs](../scripts/system-test-data/verify.cjs): dùng lại verifier đầy đủ về dữ liệu và ca quyền, bỏ vòng đăng nhập tuần tự 524 tài khoản trong reset.
- [demo-ui.cjs](../scripts/demo-ui.cjs), [SystemSettingsPanel.tsx](../apps/web-client/src/components/SystemSettingsPanel.tsx), [DemoOperationGate.tsx](../apps/web-client/src/components/DemoOperationGate.tsx): luồng Reset trên Admin và trạng thái/lỗi snapshot.
- [demo-snapshot.test.cjs](../scripts/system-test-data/demo-snapshot.test.cjs), [demo-ui.test.cjs](../scripts/system-test-data/demo-ui.test.cjs): kiểm tải manifest, checksum, câu lệnh phục hồi và luồng yêu cầu.

## Nghiệm thu LOCAL

**Cập nhật 11/12/2026 – snapshot ký mới trên LOCAL.** Sau khi được đồng ý bỏ tiến độ Demo đã test, bộ seed chính thức đã được chạy lại. Kiểm đủ 524 lượt đăng nhập và 51 ca quyền; fingerprint dữ liệu bảng Thực tế trước/sau seed khớp 8/8. Snapshot unsigned cũ được giữ riêng, không sửa/ký lại. Bộ mới có tám payload và được xác thực bằng HMAC; lệnh kiểm tra snapshot xác nhận cả tám payload và schema. Lệnh setup hỗ trợ `--capture-snapshot` để chụp ngay sau xác minh và dừng writer, trước khi mở lại Demo; không ghi đè nếu đã có snapshot.

Reset qua Chrome trên LOCAL thành công (epoch 44 → 45). Backend xác minh lại 51 ca quyền, TEST01–03 và chung kết TEST04 chưa tác nghiệp. Lượt reset mất **119,32 giây** theo journal, riêng restore **7,28 giây**; không dùng mốc này để suy ra thời gian VPS. Các số liệu dưới đây là kết quả lịch sử từ trước khi bổ sung kiểm soát truy cập verifier và chữ ký.

| Phép đo | Thời gian/kết quả |
| --- | --- |
| Seed/replay đầy đủ trước thay đổi | Khoảng 30 phút theo [lượt kiểm thử trước](./DEMO_DATABASE_IMPLEMENTATION_REPORT.md); đây không phải thời gian đo lại trong đợt này. |
| Snapshot reset qua CLI, kèm fingerprint Thực tế | **87,35 giây** toàn bộ; riêng COPY/phục hồi 6,05 giây. Đối chiếu fingerprint **8/8** database Thực tế giống nhau trước/sau. |
| Snapshot reset từ Chrome Admin sau khi đổi tiến độ TEST01 | **78 giây** từ lúc host nhận tới lúc báo thành công. Tải lại không gửi lại yêu cầu; API trả 503 khi bảo trì; phiên cũ bị từ chối. Đăng nhập lại được và TEST01 mở đăng ký, offset Demo trở về mặc định. |
| Ngắt tiến trình restore giữa chừng | Đạt: cố ý dừng đúng CLI khi đã vào giai đoạn restore; Web giữ HTTP 503, journal giữ trạng thái dang dở. Chạy recover-real không cần Demo; sau đó snapshot-recover dựng lại từ snapshot chuẩn. |
| Kiểm dời lịch thực tế | Sau ca ngắt, dựng lại với độ dời **−1 ngày** trong lần thử riêng, toàn bộ verifier và 51 ca quyền đạt trong 73,27 giây. Sau đó reset lại theo ngày hiện tại, đạt **70,30 giây**; fixture đã trở về ngày chuẩn. Không thay giờ hệ điều hành. |

Chung kết TEST04 vẫn được lập lịch, chưa phân công và chưa tác nghiệp; verifier kiểm đủ bốn giải, 524 tài khoản, 24 đội, 45 hồ sơ, 810 dòng roster và **51** ca quyền API. Bộ chuẩn có tám payload, tổng 8.720.364 byte. Bộ kiểm thử từ chối payload sai checksum; thử trên schema Docker thật cũng từ chối fingerprint không khớp mà không ghi dữ liệu hay sửa snapshot chuẩn. Không phát sinh dump tiến độ trong các lượt reset nhanh. Không nén lại, chạy seed/replay, migration hoặc build image trong mỗi reset. Build Web một lần chỉ để cập nhật lời xác nhận và giao diện tiến trình.

**Chưa đạt dưới 60 giây cho toàn bộ luồng.** Thời gian PostgreSQL nạp dữ liệu khoảng 6–7 giây; phần lớn còn lại là xác minh, đóng writer, tạo lại container với epoch mới, health và verifier. Không giảm thời gian bằng cách bỏ các bước đó. Kết quả không được ngoại suy sang VPS. Kiểm thử tự động: 107 đạt, 0 lỗi, 1 bỏ qua.

Sau nghiệm thu, LOCAL đã trở về chế độ Thực tế, hết bảo trì, Web trả HTTP 200. Kiểm tra lại cả tám payload và schema Demo đều hợp lệ; snapshot được Git bỏ qua. Chưa commit, push hay triển khai lên VPS.

[Admin trước reset](./demo-snapshot-evidence/demo-settings.png) · [Bảo trì khi reset](./demo-snapshot-evidence/reset-maintenance.png) · [Kết quả thành công](./demo-snapshot-evidence/reset-result.png)
