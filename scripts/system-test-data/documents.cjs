"use strict";
const fs = require("node:fs/promises"), path = require("node:path");
const {writeDocumentFile}=require('./document-file.cjs');
const {operationDemoScenario}=require('./operation-demo-scenario.cjs');
const UNKNOWN = "CHƯA XÁC MINH";
const esc = value => String(value ?? UNKNOWN).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const table = (headers, rows) => `| ${headers.map(esc).join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n${rows.map(row => `| ${row.map(esc).join(" | ")} |`).join("\n")}\n`;
const status = value => value === true ? "ĐẠT" : value === false ? "CHƯA ĐẠT" : UNKNOWN;
const position = value => ({ GK: "Thủ môn", DEF: "Hậu vệ", MID: "Tiền vệ", FWD: "Tiền đạo" }[value] ?? "—");
const links = "[Tài khoản](./OFFICIAL_DEMO_ACCOUNTS.md) · [Hướng dẫn kiểm thử](./OFFICIAL_DEMO_TEST_GUIDE.md) · [Hướng dẫn seed](./OFFICIAL_DEMO_SEED_GUIDE.md) · [Báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md)";
const verified = state => state.verification?.initial?.passed === true;
function catalogNote(manifest) {
  const school = manifest.institutions.find(item => item.key === "HCMUTE");
  return `Khóa trường và tiền tố đội **HCMUTE** được giữ ổn định. Tên pháp lý hiện hành trong danh mục source là **${school.name}** (trước đây: Trường Đại học Sư phạm Kỹ thuật TP.HCM), theo [thông tin chính thức của trường](https://hcmute.edu.vn/Default.aspx?ArticleId=dc3789c0-eb58-4021-8855-aa69402241dd). HUIT dùng [website chính thức](https://huit.edu.vn/vi). Đây là đối chiếu danh mục nguồn; chưa chứng nhận bản ghi runtime nếu đối soát seed chưa đạt.\n`;
}
const roundRobinLimitation = "Thiết kế TEST 02 là ROUND_ROBIN: cho phép hòa, không luân lưu và không hiệp phụ theo thể thức/quy tắc điều hành. Validation nền legacy vẫn yêu cầu knockoutDecisionMethod=PENALTIES_ONLY và extraTimeMinutes trong 1–60 ngay cả khi vòng tròn; các giá trị thô này không được dùng để phân định trận vòng tròn. Màn hình tóm tắt điều lệ hiện còn có thể hiển thị trường nền thô gây hiểu nhầm. Chưa sửa UI ngoài phạm vi; không âm thầm đổi điều lệ và không coi mô tả này là bằng chứng runtime đã đạt.\n";
function banner(state) {
  if (!verified(state)) return "**THIẾT KẾ / ĐANG KHỞI TẠO — CHƯA XÁC MINH dữ liệu thực tế.** Các bảng phân bổ là manifest mục tiêu, không phải bằng chứng seed hoặc đăng nhập thành công.\n";
  const access = state.verification?.access;
  return `**ĐÃ ĐỐI SOÁT DỮ LIỆU** theo lần chạy ${esc(state.runId)}. Đăng nhập thực tế: ${access ? `${esc(access.successful)}/${esc(access.total)}` : UNKNOWN}. Xem phạm vi và giới hạn trong báo cáo.\n`;
}
function membership(manifest, account, tournament) {
  const team = manifest.teams.find(item => item.key === account.teamKey);
  if (!team) return "Không áp dụng";
  if (!tournament.teamKeys.includes(team.key)) return "Đội không tham gia";
  if (account.roles.includes("TEAM_CAPTAIN")) return "Đại diện đội đã đăng ký";
  return team.rosterKeys.includes(account.key) ? "Đã đăng ký" : "Chưa đăng ký";
}
const accountHeaders = ["Họ tên", "Email đăng nhập", "Vai trò", "Trường", "Đội", "Vị trí tự nhiên", "Số áo", "TEST 01", "TEST 02", "TEST 03", "TEST 04"];
function accountRows(manifest, accounts) {
  return accounts.map(account => [account.fullName, account.email, account.roles.join(", "), account.institutionKey ?? "—", account.teamKey ?? "—", position(account.position), account.jerseyNumber ? String(account.jerseyNumber).padStart(2, "0") : "—", ...manifest.tournaments.map(t => membership(manifest, account, t))]);
}
function finalAccounts(manifest) {
  const definitions = [["BTC IUH", "btc"], ["Đội trưởng IUH Cơ khí", "t01.captain"], ["Đội trưởng IUH Ngoại ngữ", "t05.captain"], ["Cầu thủ bị treo giò", "t01.player08"], ["Trọng tài đề xuất", "referee08"], ["Viewer", "viewer01"]];
  return table(["Vai trò demo chung kết", "Email"], definitions.map(([label, key]) => [label, manifest.accounts.find(a => a.key === key)?.email]));
}
function qualifiedFinalists(manifest, state) {
  let text = `## Cầu thủ đủ điều kiện dự kiến của hai đội chung kết\n\n${verified(state) ? "Danh sách đã nằm trong đối soát dữ liệu của lần chạy." : "CHƯA XÁC MINH runtime; đây là phân bổ mục tiêu."} Tư cách khi chuẩn bị trận vẫn do backend kiểm tra lại. Đội trưởng là tài khoản riêng, không nằm trong 18 cầu thủ. Số 07 (hậu vệ) và 15 (tiền vệ) vẫn thuộc CLB nhưng chưa đăng ký TEST 04.\n\n`;
  for (const key of ["T01", "T05"]) {
    const team = manifest.teams.find(item => item.key === key);
    const roster = manifest.accounts.filter(a => team.rosterKeys.includes(a.key) && a.key !== "t01.player08");
    text += `### ${key} – ${team.name} · ${roster.length} cầu thủ\n\n`;
    text += table(["Số áo", "Họ tên", "Email", "Vị trí"], roster.map(a => [String(a.jerseyNumber).padStart(2, "0"), a.fullName, a.email, position(a.position)])) + "\n";
  }
  return text + "T01 số 08 – sancodemo.t01.player08@gmail.com – thuộc roster, thi đấu bán kết 1 và nhận thẻ đỏ trực tiếp. Án trận kế tiếp phải chặn lựa chọn ở chung kết; không xóa cầu thủ khỏi CLB/roster để giả án. T01 còn 17 và T05 còn 18 cầu thủ đăng ký có thể chọn theo manifest.\n\n";
}
function accountsDocument(manifest, state) {
  let text = `# Tài khoản bộ kiểm thử chính thức Sân Cỏ\n\n${banner(state)}\nMật khẩu chung: **123456789**. Tất cả Gmail là định danh giả lập, không được coi là hộp thư thuộc quyền sử dụng. Không gửi SMTP thật đến các địa chỉ này. Chỉ sử dụng trên môi trường phát triển riêng.\n\n${finalAccounts(manifest)}\n${links}\n\n${qualifiedFinalists(manifest, state)}`;
  text += "## Phân bổ danh tính và giải\n\n" + table(["Nhóm", "Số tài khoản mục tiêu"], [["Admin", 1], ["BTC quản lý 5 trường", 5], ["Đội trưởng riêng", 24], ["Cầu thủ", 480], ["Trọng tài", 12], ["Viewer độc lập", 2], ["Tổng", 524]]) + "\n";
  text += "Tài khoản nghiệp vụ còn có VIEWER theo mô hình hiện có; chỉ 2 tài khoản là VIEWER độc lập. Không cộng VIEWER lặp vào tổng. 24 đội trưởng không nằm trong 480 cầu thủ.\n\n";
  text += table(["Giải", "Đội tham gia", "Hồ sơ / lượt cầu thủ"], manifest.tournaments.map(t => [t.key, t.teamKeys.join(", "), `${t.teamKeys.length} / ${t.teamKeys.length * 18}`])) + "\n";
  text += "“Đã đăng ký” nghĩa là thuộc 18 cầu thủ của giải; “Chưa đăng ký” là số 07/15 ở đội có tham gia; “Đội không tham gia” là toàn đội chưa đăng ký giải. “Đại diện đội đã đăng ký” chỉ mô tả đội trưởng, không cộng vào roster. Những nhãn này chỉ được xác nhận runtime khi đầu tài liệu ghi đã đối soát.\n\n";
  text += "## Admin, trọng tài và Viewer\n\n" + table(accountHeaders, accountRows(manifest, manifest.accounts.filter(a => a.roles.includes("ADMIN") || a.roles.includes("REFEREE") || a.roles.length === 1 && a.roles.includes("VIEWER")))) + "\n";
  for (const school of manifest.institutions) {
    text += `## ${school.key} – ${school.name}\n\n### BTC quản lý trường\n\n`;
    text += table(accountHeaders, accountRows(manifest, manifest.accounts.filter(a => a.institutionKey === school.key && a.roles.includes("BTC")))) + "\n";
    for (const team of manifest.teams.filter(t => t.institutionKey === school.key)) {
      text += `### ${team.key} – ${team.name}\n\n20 thành viên cầu thủ hoạt động; 1 đội trưởng riêng. Mỗi giải có đội tham gia dùng 18 cầu thủ, giữ số 07 và 15 để kiểm thử bổ sung sau này.\n\n`;
      text += table(accountHeaders, accountRows(manifest, manifest.accounts.filter(a => a.teamKey === team.key))) + "\n";
    }
  }
  return text;
}
function guideDocument(manifest, state) {
  return `# Hướng dẫn kiểm thử bộ chính thức Sân Cỏ

${banner(state)}
${links}

Website Docker mặc định: http://localhost:5173. Mật khẩu chung: **123456789**. Chọn đúng vai trò sau đăng nhập. Các kết quả sau là mong đợi khi thao tác, không phải các ca đã PASS. Không tạo giải thứ năm. Thao tác thủ công sẽ làm thay đổi bộ seed.

## Điểm bắt đầu

${table(["Giải", "Tài khoản / menu", "Trạng thái mục tiêu", "Việc người dùng thực hiện"], [
  ["TEST 01", "sancodemo.btc@gmail.com → Giải đấu của tôi → Bước 2 – Xét duyệt & chốt danh sách", "14 PENDING; chưa bốc thăm/lịch/trận", "Duyệt/chốt 14 đội; chọn phương thức/hạt giống; sơ đồ 16 vị trí, 2 BYE, 14 trận gồm tranh hạng ba; luân lưu trực tiếp nếu hòa"],
  ["TEST 02", "BTC IUH → Giải đấu của tôi → Bước 2", "7 PENDING của T01–T07; T08 chưa đăng ký", "Vòng tròn 2 lượt: 14 vòng, 42 trận; mỗi vòng 3 trận, 1 đội nghỉ; BXH và tích lũy thẻ"],
  ["TEST 03", "BTC IUH → Giải đấu của tôi → Bước 2", "16 PENDING; chưa chọn phương thức/hạt giống/tách trường", "4 bảng × 4 đội; 2 đội đi tiếp/bảng; 24 trận bảng + 8 trận loại trực tiếp = 32"],
  ["TEST 04", "BTC IUH → Giải đấu của tôi → Bước 6 – Phân công trọng tài", "7/8 trận chính thức; chung kết T01–T05 có lịch/sân, UNASSIGNED", "Tự phân công, chuẩn bị, điều hành chung kết và tổng kết; chưa có vô địch/á quân"],
])}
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

${finalAccounts(manifest)}
1. BTC IUH mở TEST 04 → Bước 6, chọn T01 – IUH Cơ khí gặp T05 – IUH Ngoại ngữ. Chọn referee08–referee12 theo điều kiện thực tế, đủ vị trí/capability rồi công bố. Referee08 chưa có quyền điều hành trước khi được phân công và công bố.
2. Hai đội trưởng t01.captain và t05.captain mở lịch đội → chung kết → chuẩn bị đội hình. T01 số 08 phải hiện án thẻ đỏ và bị khóa chọn. T01 còn 17, T05 còn 18 cầu thủ đăng ký theo manifest; số 07/15 chưa ở roster không được tự xuất hiện.
3. Sau khi công bố phân công, hai đội trưởng được lập và gửi đội hình theo điều lệ, không cần mốc Demo mở đội hình. Trọng tài chỉ dùng các nút bật/tắt Đến giờ chuẩn bị và Đến giờ thi đấu; Hết 15 phút chờ chỉ hiện khi có đội đang chờ QĐ11 hợp lệ. Đến giờ chuẩn bị khóa gửi/chỉnh sửa tự do, chỉ xử lý theo yêu cầu của trọng tài trong hạn. Demo không tự xác nhận, bắt đầu trận hoặc xử thua.
4. Điều hành 2 hiệp × 25 phút, nghỉ 10 phút; sự kiện chỉ dùng người thực sự trên sân. Hòa thì luân lưu trực tiếp. Gửi/xác nhận biên bản đúng thẩm quyền; hồ sơ chuyển BTC phải do BTC xử lý. Đóng các thời hạn/hồ sơ rồi kiểm Bước 8 – Tổng kết, vô địch/á quân/hạng ba.
5. Viewer01 hoặc khách tra cứu TEST 04: kiểm lịch, kết quả, BXH, thống kê, nguồn trận chính thức. Lưu nháp không đồng nghĩa đã công khai.

## Hồ sơ hành chính và chuyên môn

${table(["Ca", "Tài khoản / menu / trận", "Thao tác", "Mong đợi"], [
  ["Sự cố", "Trọng tài đã phân công → Điều hành chung kết TEST 04 → ghi nhận sự cố; BTC → Bước 7", "Lập hồ sơ có căn cứ, gửi; BTC ban hành xử lý", "Đúng quyền/trạng thái, giữ lịch sử; không tự sửa tỷ số khi chưa có quyết định hợp lệ"],
  ["Kỷ luật", "BTC IUH → TEST 04 → Bước 7 / kỷ luật; captain T01 / player08 → lịch đội/cá nhân", "Đối chiếu nguồn thẻ đỏ bán kết 1 và án chung kết; xử lý hồ sơ mới phù hợp", "Nguồn thẻ/án/trận kế tiếp nhất quán, không tạo trùng án hoặc xóa lịch sử"],
  ["Khiếu nại", "Captain T01/T05 → chung kết đã kết thúc → khiếu nại", "Gửi lý do/minh chứng trong 24 giờ từ ACTUAL_ENDED_AT; BTC xử lý", "Chặn quá hạn, sai đội, trùng; Demo hết hạn không tự quyết định nội dung"],
  ["Kháng nghị", "Captain của đội có hồ sơ → quyết định khiếu nại chung kết", "Gửi sau khi quyết định được công bố, trong 24 giờ; BTC xử lý theo trình tự", "Giữ quyết định/hạn/tác động; không dùng 7 trận lịch sử đã hết hạn làm ca gửi mới"],
  ["Đính chính", "Trọng tài có quyền / BTC IUH → hồ sơ biên bản chung kết", "Tạo yêu cầu có lý do/phạm vi hợp lệ, gửi và phê duyệt", "Không sửa lịch sử bất biến; dữ liệu công khai chỉ đổi sau khi áp dụng hợp lệ"],
])}
## Demo và email thật

Chạy .\\scripts\\demo.ps1 off: nút/API giả lập tắt, nghiệp vụ dùng giờ thực, offset database vẫn được giữ. Chạy .\\scripts\\demo.ps1 on để hiện nút theo quyền. Hai lệnh không reset dữ liệu, đổi SMTP hay xóa volume. Tải lại trang sau khi frontend được recreate.

Kiểm SMTP bằng địa chỉ nhận thật thuộc quyền sử dụng, qua luồng đăng ký/phân công mới phù hợp. Không dùng Gmail seed để thử gửi. Phân công cho referee08–referee12 vẫn tạo thông báo trong ứng dụng; email fixture được chặn có chủ đích với EMAIL_FIXTURE_RECIPIENT, không báo SENT giả. Muốn thử nhận thư, dùng tài khoản/email thật qua nghiệp vụ hiện có. Khôi phục cấu hình SMTP không chứng minh thư đã vào inbox.
`;
}
function seedGuide(manifest, state) {
  return `# Khởi tạo bộ kiểm thử chính thức trên Docker

${banner(state)}
${links}

## Ba lệnh chính thức

Tại thư mục gốc repository trong PowerShell:

~~~powershell
.\\scripts\\demo-setup.ps1
.\\scripts\\demo.ps1 on
.\\scripts\\demo.ps1 off
~~~

[demo-setup.ps1](../scripts/demo-setup.ps1) là điểm vào duy nhất để reset/tạo lại bộ dữ liệu. Lượt mới mặc định **KHÔNG BACKUP** theo yêu cầu người dùng: không tạo archive volume hoặc pg_dump. Giữ một lần xác nhận đúng project/run trước khi xóa dữ liệu nghiệp vụ. [demo.ps1](../scripts/demo.ps1) dùng chung [cơ chế Demo](../scripts/demo-control.cjs) với setup. Seed cũ đã thay thế không còn là cách khởi tạo chính thức.

## Điều kiện môi trường

Cài Node.js theo [package.json](../package.json), pnpm và Docker Desktop/Compose hỗ trợ các override hiện có; chạy pnpm install nếu chưa có dependency. Tạo .env từ [.env.example](../.env.example), giữ secret cục bộ, kiểm Docker hoạt động. Script suy ra gốc từ vị trí script và tìm executable qua PATH/cấu hình hệ thống; không cần ổ đĩa cá nhân, ID cũ, dump hoặc fixture ngoài repository.

Máy mới chưa có SMTP thật vẫn seed được dưới boundary tắt email; cấu hình gốc trống được khôi phục đúng như trước. Luồng đăng ký/xác minh/reset sau seed cần SMTP provider thật. Không có Mailpit hay giả lập gửi thành công. Notification chặn đúng 524 địa chỉ fixture chính thức với EMAIL_FIXTURE_RECIPIENT trước khi tạo transport, kể cả khi thao tác phân công sau seed; địa chỉ Gmail thật ngoài bộ fixture vẫn dùng SMTP bình thường. Không dùng mật khẩu chung trên hệ thống công khai phục vụ người dùng thật.

## Phạm vi và thứ tự

1. Xác định đúng project/container của repository; khởi động hạ tầng/app cần thiết và áp dụng 5 migration jobs nếu thiếu. Từ chối production hoặc phạm vi không khớp. Không tạo project/database/service song song.
2. Kiểm tra phạm vi, worker Docker và snapshot schema/cấu hình nhỏ. Không sao lưu dữ liệu, không dừng PostgreSQL/Redis để nén volume và không chạy pg_dump. Sau xác nhận, dừng writer và reset đúng tám database cùng Redis DB 0; dữ liệu nghiệp vụ cũ không có bản khôi phục.
3. Giữ schema, migration ledger và volume; xóa dữ liệu nghiệp vụ, cache/session, offset và message trong phạm vi reset. Giữ database ngoài tám miền. Source hiện không có kho upload bền riêng ngoài volume khai báo; nếu triển khai thêm storage phải kiểm kê trước khi mở rộng reset.
4. Lưu cấu hình runtime gốc riêng tư, bị Git bỏ qua. Trong seed, Notification dùng NODE_ENV=test và MAIL_DELIVERY_MODE=disabled trên chính stack hiện có. Frontend tạm dừng để tránh thao tác đăng ký chen vào bộ seed; API nghiệp vụ vẫn chạy trên Gateway hiện tại. Bulk fixture xác minh/kích hoạt rõ ràng, không tạo token gửi Gmail giả lập. Frontend được khởi động lại sau khi khôi phục runtime.
5. Bootstrap Admin/danh mục; thiết lập đúng một BTC cho IUH, HUTECH, UEF, HUIT, HCMUTE và xác minh quyền trước khi tạo tài khoản thuộc trường, CLB, 480 cầu thủ. Danh mục nền có ${manifest.foundationInstitutions.length} trường, chỉ 5 trường dùng bộ dữ liệu; không thêm BTC cho các trường nền còn lại.
6. Duy nhất BTC IUH công bố bốn giải. TEST 01–03 dùng API lời mời/xác nhận/nộp hồ sơ. TEST 04 nhập aggregate đăng ký lịch sử đầy đủ, tiếp tục duyệt/chốt/bốc thăm/lịch/trọng tài/thi đấu qua nghiệp vụ hiện hành.
7. Đối soát; xử lý hết email seed khi còn disabled, kiểm không còn PENDING/uncertain hoặc SMTP SENT seed. Hàng đợi Organization được xử lý chủ động qua worker thật trên container hiện có, mỗi đợt tối đa 100 mục; giữ nguyên retry và idempotency. Checkpoint lưu số mục sẵn sàng/chờ retry/đang xử lý, giới hạn chờ tổng 10 phút. Khi lỗi giữ thông báo trong ứng dụng để tiếp tục, không xóa chúng và không đánh dấu SENT giả. Khôi phục chính xác SMTP/runtime gốc trong finally, giữ writer dừng nếu chưa đủ điều kiện an toàn.
8. Dùng chung applyDemo build/recreate frontend, Tournament, Match và bật các flag hiện có, kiểm cấu hình thực tế/sức khỏe. Đăng nhập, quyền, on/off, rerun và khởi tạo rỗng chỉ ghi ĐẠT khi có bằng chứng riêng.

${catalogNote(manifest)}

## TEST 04 – dữ liệu lịch sử

Mốc D: **${manifest.baseDate}**, múi giờ Asia/Ho_Chi_Minh. TEST 04: D−8…D+2; tứ kết D−6, bán kết D−4, hạng ba D−2, chung kết D+1. Mỗi nhánh có ít nhất 24 giờ hồi phục, tối đa 1 trận/đội/ngày. TEST 01 D+5…D+15, TEST 02 D+19…D+38, TEST 03 D+42…D+56; không chồng lấn.

[registration.cjs](../scripts/system-test-data/registration.cjs) nhập aggregate lịch sử với kiểm trường/chủ đội/roster/đồng thuận/reservation/claim/kỳ đăng ký. [historical-replay.cjs](../scripts/system-test-data/historical-replay.cjs) chạy một tiến trình hữu hạn trong Match container chính thức, xác minh actor qua Auth và gọi controller chuẩn cho lịch, đội hình, điều kiện, clock, sự kiện, luân lưu, biên bản, kết quả. Chỉ thời gian miền của tiến trình replay đặt theo mốc lịch sử; không đổi đồng hồ hệ điều hành/PostgreSQL, server đang chạy hoặc offset Demo đã lưu.

Audit/approval bằng NOW() giữ thời điểm nhập thật; không sửa lịch sử bất biến để giả đã nhập từ trước. Khiếu nại dùng ACTUAL_ENDED_AT, 24 giờ; 7 trận D−6/D−4/D−2 đóng hạn theo dữ liệu kết thúc thật, không rút ngắn điều lệ. Hai thủ môn #01/#02 có cờ isGoalkeeper nhất quán, một thủ môn xuất phát; mỗi hiệp giữ 25 phút. Sửa hẹp lỗi cờ thủ môn phải có kiểm thử, không nới validation để ép fixture. Chung kết phải giữ trống phân công/đội hình/sự kiện/biên bản/kết quả.

${roundRobinLimitation}

## Tốc độ chạy

Khi source không đổi và image local đã build đầy đủ, chạy .\\scripts\\demo-setup.ps1 -SkipBuild để bỏ lượt build đầu. Thiếu image thì script dừng, không tự coi là đã build. Tùy chọn này không tạo backup, yêu cầu xác nhận reset, chạy migration và toàn bộ kiểm tra dữ liệu/524 tài khoản/phân quyền. Không dùng nếu cần áp dụng source mới. Bước bật Demo cuối seed tự tái sử dụng đúng image đã triển khai, không build lần hai.

Nếu chỉ sử dụng hệ thống đã seed xong thì không chạy lại demo-setup. Nếu run bị gián đoạn, dùng -ResumeRun để giữ các stage đã hoàn tất. Lượt mới không tạo backup; database ngoài tám miền vẫn được giữ nguyên.

Lệnh đầy đủ cho lượt mới là demo-setup.ps1 không có -SkipBuild: tự build source mới trước khi tạo dữ liệu. Cả bốn giải phải vượt kiểm tra điều lệ gốc và toàn bộ giá trị bản bổ sung đã công bố, đúng giải/phiên bản. Bộ dữ liệu mới khai báo rõ chính sách không nộp đội hình FORFEIT_0_3; quyết định vẫn cần hồ sơ và thẩm quyền BTC, không tự xử thua. Khi công bố bốc thăm, hệ thống chốt bản bổ sung đã công bố cùng điều lệ gốc trong snapshot; sơ đồ, BXH và trận mới kế thừa phiên bản đó, không cần quay lại áp dụng chữa lỗi. Bốc thăm trực tiếp và ngẫu nhiên/thủ công dùng cùng cơ chế chốt phiên bản. Không thay bản chốt của giải cũ hoặc trận đã tác nghiệp bằng điều lệ hiện tại. TEST01–03 vẫn dừng ở hồ sơ chờ duyệt; TEST04 có 7 trận hoàn tất và chung kết chờ thao tác, đúng mục tiêu bộ dữ liệu. -SkipBuild chỉ dùng sau khi image đã chứa bản sửa. Script không sao lưu và vẫn yêu cầu xác nhận reset đúng phạm vi.

## Lỗi, khôi phục và chạy lại

Snapshot môi trường chứa secret nằm trong thư mục cục bộ bị Git bỏ qua; không in rendered Compose, không commit/gửi chúng. Đây là override cho cùng project, không phải project hay hệ Demo mới. Khi lỗi vẫn khôi phục cấu hình và ngăn email seed flush; writer có thể được giữ dừng nếu kiểm an toàn chưa đạt. Đọc [báo cáo](./OFFICIAL_DEMO_SEED_REPORT.md) trước khi tiếp tục.

Nếu run dừng ở test04-history sau khi reset hoàn tất và writer đang dừng, tiếp tục bằng PowerShell: .\\scripts\\demo-setup.ps1 -ResumeRun "<run-id>" -RebuildMatch. Tùy chọn này build riêng Match từ source hiện tại, ghi lại image mới trong state, giữ nguyên môi trường và các image khác, không reset hoặc chạy migration. Các stage đã hoàn tất được giữ. Chỉ dùng -RebuildMatch cho lỗi tại stage này; các lỗi sau đó dùng -ResumeRun không kèm rebuild. Không sửa private state bằng tay.

Nếu dừng tại mail-drain, dùng .\\scripts\\demo-setup.ps1 -ResumeRun "<run-id>" sau khi xử lý nguyên nhân. Các stage tạo tài khoản/đội/giải/lịch sử đã hoàn tất không chạy lại; không yêu cầu reset mới. Không chạy lệnh mặc định để chữa một lượt chưa hoàn tất vì sẽ tạo lượt backup/reset khác. Lỗi giới hạn chờ phải được đối chiếu với seedMailProgress trong checkpoint riêng tư, không coi là lỗi dữ liệu giải khi chưa có bằng chứng.

Để kiểm tra câu SQL đồng hồ mà không cập nhật dữ liệu: node scripts/system-test-data/check-clock-sql.cjs <run-id>. Script chỉ PREPARE câu truy vấn thật trên schema hiện có.

Chạy mới không có -ResumeRun sẽ xác nhận, reset không backup và tạo đúng một bộ, không gộp thêm tài khoản/giải. Khi được hỏi xác nhận, chỉ nhập RESET <project> <run-id>, không nhập phần hướng dẫn hoặc dấu >. -PrepareOnly chỉ kiểm tra/lập kế hoạch, không tạo backup. Lượt cũ khi resume giữ chính sách đã ghi; không sửa checkpoint để giả đã có backup. Cấu hình runtime nhỏ trong .local-legacy-config vẫn cần để giữ SMTP/Compose và tiếp tục lượt lỗi; đây không phải bản sao database.
`;
}
function observedCount(counts, aliases) {
  for (const key of aliases) if (counts[key] !== undefined) return counts[key];
  return UNKNOWN;
}
function reportDocument(manifest, state) {
  const v = state.verification ?? {}, s = state.resetSafety ?? {}, counts = v.initial?.counts ?? {};
  const rows = [["Danh mục trường nền", manifest.foundationInstitutions.length, ["institutions", "foundationInstitutions"]], ["Trường sử dụng", 5, ["usedInstitutions", "activeInstitutions"]], ["Admin", 1, ["admins", "ADMIN"]], ["BTC", 5, ["btc", "BTC"]], ["Đội trưởng riêng", 24, ["captains", "TEAM_CAPTAIN"]], ["Cầu thủ", 480, ["players", "PLAYER"]], ["Trọng tài", 12, ["referees", "REFEREE"]], ["Viewer độc lập", 2, ["viewerOnly"]], ["Tài khoản", 524, ["accounts", "users"]], ["Đội bóng", 24, ["teams"]], ["Giải", 4, ["tournaments"]], ["Hồ sơ PENDING", 37, ["pendingRegistrations"]], ["Hồ sơ APPROVED", 8, ["approvedRegistrations"]], ["Lượt roster", 810, ["mainRosterRows", "rosterRows"]], ["Lời mời ACCEPTED", 810, ["acceptedInvitations"]], ["Trận TEST 04", 8, ["fixtures", "matches"]], ["Trận hoàn tất TEST 04", 7, ["completedMatches"]]];
  let text = `# Báo cáo khởi tạo bộ kiểm thử chính thức Sân Cỏ\n\n${banner(state)}\n${links}\n\n`;
  text += table(["Thuộc tính", "Giá trị"], [["Run", state.runId], ["Ngày D / múi giờ", `${manifest.baseDate} / ${manifest.timeZone}`], ["Trạng thái runner", state.finalStatus ?? "CHƯA CHẠY / ĐANG KHỞI TẠO"], ["Stage hiện tại", state.activeStage ?? "Chưa có"], ["Stage hoàn thành", (state.completedStages ?? []).join(", ") || "Chưa có"]]) + "\n";
  if (state.error) text += `**Lỗi runner ghi:** ${esc(String(state.error).replace(/postgres(?:ql)?:\/\/\S+/gi, "[DATABASE_URL]").replace(/(SMTP_PASS(?:WORD)?|SESSION_SECRET|INTERNAL_API_KEY)\s*[=:]\s*\S+/gi, "$1=[REDACTED]"))}\n\n`;
  text += "## Số lượng mục tiêu và quan sát\n\nCột Quan sát chỉ lấy từ verification.initial.counts, không lấy manifest để giả số database.\n\n";
  text += table(["Nội dung", "Mục tiêu", "Quan sát"], rows.map(([label, target, aliases]) => [label, target, observedCount(counts, aliases)])) + "\n## Trạng thái giải\n\n";
  const tours = v.initial?.tournaments;
  const findTour = key => Array.isArray(tours) ? tours.find(t => t.key === key || t.tournamentKey === key || t.id === state.tournaments?.[key]?.id) : tours?.[key];
  text += table(["Giải", "Mục tiêu", "Trạng thái quan sát", "Hồ sơ quan sát (PENDING / APPROVED)", "Roster quan sát", "Đội / lượt cầu thủ mục tiêu", "Ngày thi đấu"], manifest.tournaments.map(t => {
    const actual = findTour(t.key), current = actual?.status ?? state.tournaments?.[t.key]?.status;
    return [t.key, t.initialStatus + (t.key === "TEST04" ? "; 7/8 hoàn tất; chung kết UNASSIGNED" : "; PENDING; dừng Bước 2"), current ? current + (verified(state) ? " · đã đối soát" : " · CHƯA ĐỐI SOÁT") : UNKNOWN, actual ? `${esc(actual.registrations)} (${esc(actual.pending)} / ${esc(actual.approved)})` : UNKNOWN, actual?.roster ?? UNKNOWN, `${t.teamKeys.length} / ${t.teamKeys.length * 18}`, `${t.startDate} → ${t.endDate}`];
  })) + "\nTEST 01: 14 hồ sơ/252 lượt; TEST 02: 7/126; TEST 03: 16/288; TEST 04: 8/144. Đây là tổng mục tiêu, không thay cột quan sát.\n\n";
  text += "## Bằng chứng thực hiện\n\n" + table(["Kiểm tra", "Kết quả", "Chi tiết"], [
    ["Sao lưu dữ liệu", s.backupSkipped ? "KHÔNG BACKUP THEO YÊU CẦU" : state.backupFilesDeletedAt ? "ĐÃ XÓA FILE BACKUP THEO YÊU CẦU" : status(s.backupComplete), s.backupSkipped ? "Xóa dữ liệu cũ, không tạo dump/archive; giữ schema và database ngoài phạm vi" : state.backupFilesDeletedAt ? `Đã xóa ngày ${state.backupFilesDeletedAt}; không còn file để khôi phục` : Array.isArray(s.backups) ? `${s.backups.length} file từng được kiểm manifest/hash; chưa chứng nhận restore` : UNKNOWN],
    ["Reset / giữ schema", status(s.resetComplete), s.schemaDigest ? "Lưu digest schema/migration; không công bố secret snapshot" : UNKNOWN],
    ["Số lượng và bất biến", status(v.initial?.passed), v.initial?.verifiedAt ?? v.initial?.completedAt ?? UNKNOWN],
    ["Kiểm thử mã nguồn liên quan", status(v.automatedTests?.passed), v.automatedTests ? `${v.automatedTests.tests ?? v.automatedTests.successful ?? v.automatedTests.total ?? UNKNOWN} đạt; ${v.automatedTests.failed} lỗi; ${v.automatedTests.skipped} bỏ qua` : UNKNOWN],
    ["Đăng nhập thật", v.access ? status(v.access.total === 524 && v.access.successful === 524) : UNKNOWN, v.access ? `${esc(v.access.successful)}/${esc(v.access.total)}` : UNKNOWN],
    ["Phân quyền", status(v.permissions?.passed), v.permissions?.verifiedAt ?? v.permissions?.completedAt ?? UNKNOWN],
    ["Không còn email seed queue/uncertain", status(s.mailDrained), "Không giả SENT; disabled không phải thư đã giao"],
    ...(s.mailAbortCleanup?.cancelled?.organization > 0 ? [["Thông báo trong ứng dụng bị hủy bởi cleanup cũ", "CẦN LƯU Ý", `${s.mailAbortCleanup.cancelled.organization} tác vụ bị xóa khi lượt lỗi dừng, không được tính là đã giao; bản sửa mới giữ tác vụ để resume. Hồ sơ đăng ký/kết quả không bị xóa bởi cleanup này.`]] : []),
    ["Cấu hình runtime/SMTP gốc", status(s.originalRuntimeEnvironmentVerified), s.originalRuntimeEnvironmentVerified === true ? "Đã đối chiếu môi trường gốc; chưa chứng minh inbox" : UNKNOWN],
    ["Bản sửa source khi tiếp tục run", state.runtimeCodeUpdates?.['match-service'] ? "ĐÃ BUILD LẠI MATCH" : "Không có bản build phục hồi được ghi nhận", state.runtimeCodeUpdates?.['match-service'] ? `Image riêng theo run; build lúc ${state.runtimeCodeUpdates['match-service'].builtAt}; giữ môi trường gốc và các image còn lại, không reset thêm` : ""],
    ["Chặn thư tới Gmail fixture sau seed", status(v.fixtureMail?.passed), v.fixtureMail?.passed === true ? "Đã kiểm compiled code trong Notification container: 524 địa chỉ, 4 luồng, 0 transport; môi trường SMTP giữ nguyên" : UNKNOWN],
    ["Runtime đang chạy", status(s.runtimeRunning), UNKNOWN],
    ["Kiểm tra bàn giao cuối", status(state.handoffVerification?.passed), state.handoffVerification?.passed === true ? `HTTP frontend ${state.handoffVerification.frontendHttpStatus}; ${state.handoffVerification.health.length} container đang chạy, healthcheck đạt nếu có` : UNKNOWN],
    ["Demo on/off thực tế", status(v.demo?.passed), v.demo?.verifiedAt ?? v.demo?.completedAt ?? UNKNOWN],
    ["Thao tác Demo dương tính TEST 01", status(v.demoPositive?.passed ?? v.rerun?.firstRuntimeChecks?.positiveDemoPassed), v.demoPositive?.passed === true || v.rerun?.firstRuntimeChecks?.positiveDemoPassed === true ? `Đóng đăng ký bằng API Demo hiện có, offset được lưu; bằng chứng lượt ${v.demoPositive ? state.runId : v.rerun.firstRunId}. Lượt reset cuối phục hồi trạng thái ban đầu.` : UNKNOWN],
    ["Nút Demo trên trình duyệt của 7 actor, cả on/off", status(v.demoBrowser?.passed), v.demoBrowser?.passed === true ? `Ảnh và bằng chứng: output/official-demo-browser/${state.runId}/; không thao tác chung kết` : UNKNOWN],
    ["Dữ liệu không đổi qua on/off", status(v.demo?.dataUnchanged), v.demo?.dataUnchanged === true ? "Fingerprint đối chiếu của runner" : UNKNOWN],
    ["Chạy lại seed", status(v.rerun?.passed), v.rerun?.verifiedAt ?? v.rerun?.completedAt ?? UNKNOWN],
    ["Demo on/off và thao tác thật ở lượt đầu", status(v.rerun?.firstRuntimeChecks ? v.rerun.firstRuntimeChecks.demoPassed && v.rerun.firstRuntimeChecks.dataUnchanged && v.rerun.firstRuntimeChecks.browserPassed && v.rerun.firstRuntimeChecks.positiveDemoPassed : undefined), v.rerun?.firstRunId ?? UNKNOWN],
    ["Khởi tạo từ dữ liệu nghiệp vụ trống", status(v.emptyBootstrap?.passed), v.emptyBootstrap ? `${v.emptyBootstrap.verifiedAt ?? v.emptyBootstrap.completedAt ?? UNKNOWN}; schema/migration có sẵn, không phải volume mới` : UNKNOWN],
    ["SMTP nhận thư thật", UNKNOWN, "Không gửi Gmail seed; cần inbox thật và bằng chứng riêng"],
    ["Toàn bộ UI / E2E chung kết", UNKNOWN, "Chung kết chừa cho người dùng; API/build/healthcheck không chứng minh UI"],
  ]) + "\n";
  return text + `## Source chính đã cập nhật

- Điểm vào PowerShell: [demo-setup.ps1](../scripts/demo-setup.ps1), [demo.ps1](../scripts/demo.ps1); cấu hình Demo chung: [demo-control.cjs](../scripts/demo-control.cjs).
- Bộ dữ liệu và quy trình: [manifest.cjs](../scripts/system-test-data/manifest.cjs), [main.cjs](../scripts/system-test-data/main.cjs), [reset.cjs](../scripts/system-test-data/reset.cjs), [identity.cjs](../scripts/system-test-data/identity.cjs), [registration.cjs](../scripts/system-test-data/registration.cjs), [competition.cjs](../scripts/system-test-data/competition.cjs), [historical-replay.cjs](../scripts/system-test-data/historical-replay.cjs).
- Đối soát: [verify.cjs](../scripts/system-test-data/verify.cjs), [calendar.cjs](../scripts/system-test-data/calendar.cjs), [verify-rerun.cjs](../scripts/system-test-data/verify-rerun.cjs), [validate-runtime.cjs](../scripts/system-test-data/validate-runtime.cjs), [verify-demo.cjs](../scripts/system-test-data/verify-demo.cjs), [demo-browser.cjs](../scripts/system-test-data/demo-browser.cjs).
- Sửa hẹp thủ môn dự bị: [tournamentInvitationLineup.ts](../services/organization-service/src/services/tournamentInvitationLineup.ts) và controller hiện có. Chặn địa chỉ email fixture: [officialFixtureRecipient.ts](../services/notification-service/src/services/officialFixtureRecipient.ts), [emailDeliveryService.ts](../services/notification-service/src/services/emailDeliveryService.ts).
- Tài liệu: [README](../README.md) và bốn tài liệu chính thức ở đầu báo cáo. Các điểm vào seed cũ đã được chặn trước thao tác dữ liệu; migration và seed nền tảng được giữ.

## Dữ liệu lịch sử và giới hạn

TEST 04 dùng aggregate đăng ký lịch sử đầy đủ, replay controller chuẩn trong Match container chính thức. Mốc thi đấu D−6/D−4/D−2; complaintAnchor=ACTUAL_ENDED_AT, 24 giờ. Audit/approval NOW() giữ thời điểm nhập thật, không viết lại lịch sử bất biến. T01 số 08 phải có thẻ đỏ bán kết 1 và án chung kết; hai thủ môn giữ cờ đúng, mỗi hiệp 25 phút.

${catalogNote(manifest)}
${roundRobinLimitation}

Chung kết T01–T05 có lịch D+1/sân; mục tiêu chưa phân công, đội hình, kiểm trước trận, clock/sự kiện/tỷ số/biên bản/kết quả, chưa vô địch/á quân. T03 hạng ba sau kết quả chính thức. Chỉ khi đối soát initial đạt mới coi các bất biến này đã được quan sát.

Lượt reset mới mặc định không backup dữ liệu theo yêu cầu người dùng. Checkpoint/cấu hình runtime nhỏ không phải bản sao database. Báo cáo lượt cũ phản ánh lịch sử, không coi file backup đã xóa là còn dùng được. SMTP gốc có thể trống trên máy mới; khôi phục đúng không chứng minh provider hay inbox. Kiểm tra chưa có state luôn giữ CHƯA XÁC MINH. Không kết luận production-ready từ seed, typecheck, build hoặc healthcheck.

${state.handoffVerification?.sourceCommittedOrPushedByThisSession === false ? "Source hiện nằm trong workspace; phiên này chưa thực hiện commit/push GitHub. Chưa kiểm thử clone và khởi tạo trên một máy hoặc volume hoàn toàn mới." : ""}
`;
}
async function writeDocuments(root, manifest, state = {}) {
  if (manifest.accounts.length !== 524 || manifest.teams.length !== 24 || manifest.tournaments.length !== 4) throw Error("Official documentation requires the 524-account/24-team/4-tournament manifest");
  const documents = {
    "OFFICIAL_DEMO_ACCOUNTS.md": accountsDocument(manifest, state),
    "OFFICIAL_DEMO_TEST_GUIDE.md": guideDocument(manifest, state)+operationDemoScenario(manifest,state),
    "OFFICIAL_DEMO_SEED_GUIDE.md": seedGuide(manifest, state),
    "OFFICIAL_DEMO_SEED_REPORT.md": reportDocument(manifest, state),
  };
  await fs.mkdir(path.join(root, "docs"), { recursive: true });
  for(const [name,text]of Object.entries(documents))await writeDocumentFile(path.join(root,'docs',name),text.trimEnd()+'\n');
  return { files: Object.keys(documents), accountCount: manifest.accounts.length, verified: verified(state) };
}
module.exports = { writeDocuments };
