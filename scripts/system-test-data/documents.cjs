"use strict";
const fs=require("node:fs/promises"),path=require("node:path");
const esc=x=>String(x??"CHƯA XÁC MINH").replace(/\|/g,"\\|").replace(/\r?\n/g," ");
const table=(headers,rows)=>`| ${headers.join(" | ")} |\n| ${headers.map(()=>"---").join(" | ")} |\n${rows.map(r=>`| ${r.map(esc).join(" | ")} |`).join("\n")}\n`;
function verificationSummary(state){
 const v=state.verification||{},a=v.runtimeAccess,checks=a?.accessChecks||[],issues=a?.unresolvedIssues||[];
 if(!a)return "## Kiểm tra truy cập ban đầu\n\nCHƯA XÁC MINH đăng nhập và quyền truy cập sau khi khôi phục cấu hình.\n\n";
 let text="## Kiểm tra truy cập ban đầu\n\n"+table(["Nội dung","Kết quả"],[
  ["Đăng nhập bằng cookie thật",`${a.successfulLogins}/${a.testedAccounts} thành công; ${a.intentionallyBlockedLogins} bị chặn đúng thiết kế`],
  ["Thời điểm kiểm tra toàn bộ đăng nhập",a.loginVerifiedAt||a.verifiedAt],
  ["Kiểm tra API/phạm vi hiện tại",`${checks.filter(c=>c.passed).length}/${checks.length} đạt; ${issues.length} vấn đề cần xử lý riêng`],
  ["Kiểm tra cập nhật",a.completedAt||a.verifiedAt],
  ["Đã chạy E2E một giải", "Chưa. Không start clock, ghi sự kiện, biên bản hoặc kết quả."],
 ]);
 if(issues.length)text+="\n### Vấn đề backend còn tồn tại\n\n"+table(["Kiểm tra","Tài khoản / endpoint","Mong đợi","Thực tế"],issues.map(i=>[i.check,`${i.userKey}: ${i.endpoint}`,i.expectedStatuses.join("/"),`${i.actualStatus} ${i.code||""}`]))+"\nBTC ngoài phạm vi không nhận dữ liệu quản lý trong phép kiểm này, nhưng HTTP 502 không được tính là phản hồi phân quyền đúng. Source Match chỉ ánh xạ phản hồi 403 từ Tournament, còn nhánh 404 rơi vào lỗi upstream. Không sửa backend trong nhiệm vụ dữ liệu này. Endpoint chi tiết công khai đúng là `/matches/:id/live-state`; endpoint `/matches/:id` yêu cầu session. Phép kiểm gọi nhầm endpoint trước đây được giữ trong lịch sử, không tính là lỗi truy cập công khai hiện tại.\n";
 if(v.accountStateRepair)text+="\n### Chuẩn hóa tài khoản kiểm thử âm\n\nTài khoản viewer12 ban đầu có accountStatus=ACTIVE nhưng isActive=false. Đã sửa qua API quản trị hiện có sang LOCKED/isActive=false, đọc lại thành công và kiểm đăng nhập trả 401. Manifest đã thêm kiểm tra ngăn kết hợp cờ trái hợp đồng quản trị. Số lượng tài khoản, vai trò và 4 trường hợp bị chặn không đổi; không reset hoặc thay đổi backend.\n";
 const extra=v.additionalReadChecks?.observations||[];
 const scope=extra.filter(x=>x.actor);
 if(scope.length)text+="\n### Đối chiếu phạm vi danh bạ đội\n\n"+table(["Actor","Số đội ở protected list","Chi tiết đội ngoài phạm vi","Trường cần xem xét chính sách"],scope.map(x=>[x.actor,x.protectedListCount,x.foreignDetailStatus,x.protectedItemFields.filter(k=>["captainId","contactEmail","contactPhone"].includes(k)).join(", ")]))+"\nĐã tái hiện khác biệt giữa danh sách protected và chi tiết: Player/Viewer đọc danh sách rộng có thông tin đại diện/liên hệ, trong khi chi tiết đội khác trả 403. API public riêng đã rút gọn các trường đó. Dữ liệu ở đây đều giả lập; cần quyết định chính sách và xử lý riêng trước khi kết luận phạm vi chia sẻ là phù hợp.\n";
 const samples=extra.filter(x=>x.sample);
 if(samples.length)text+="\n### Điều kiện bắt đầu trận mẫu tại thời điểm đọc\n\n"+table(["Mẫu","Trạng thái","canPrepare","canStart","Giờ đã tới","Kết quả / sự kiện công khai"],samples.map(x=>[x.sample,x.status,x.readiness.canPrepare,x.readiness.canStart,x.readiness.kickoffReached,`${x.publicResult===null?"Chưa có kết quả": "Có kết quả"}; ${x.publicEvents} sự kiện`]))+`\nCó ${samples.filter(x=>x.readiness.canStart).length} mẫu đủ điều kiện bắt đầu tại thời điểm đọc; chưa gọi START_MATCH. Các mẫu chưa tới kickoff giữ nguyên điều kiện giờ thật, xem lịch ở bảng trận mẫu. Đội hình công khai vẫn trống ở thời điểm đọc; không suy ra tư cách đá chính/dự bị công khai chỉ từ roster hoặc lời mời.\n`;
 if(v.browserInitialChecks?.length)text+="\n### Giao diện chính thức đã mở\n\n"+table(["Actor / tài khoản","Màn hình","Bằng chứng quan sát","Thời điểm"],v.browserInitialChecks.map(x=>[`${x.actor}${x.account?" / "+x.account:""}`,x.url,x.observed+(x.note?" "+x.note:""),x.time]))+"\nĐây là kiểm tra đăng nhập, điều hướng và đọc dữ liệu ban đầu. Không có thao tác duyệt hồ sơ nhóm B/D, phân công trận dành riêng hoặc điều hành trận qua giao diện. Không chứng nhận toàn bộ tab/form/modal, responsive hay SMTP inbox từ những lần mở màn hình này.\n";
 if(v.finalHealth)text+="\n### Truy cập hệ thống sau khôi phục\n\n"+table(["Cổng","HTTP"],v.finalHealth.map(x=>[x.port,x.status]));
 if(v.csvValidation)text+="\n### Đối soát CSV\n\n"+table(["Kiểm tra","Giá trị"],Object.entries(v.csvValidation))+"\nCSV dùng UTF-8 và giữ định danh dạng văn bản. Không tạo workbook/formula hoặc tuyên bố đã kiểm tra giao diện Excel.\n";
 return text+"\n";
}
function modifiedFiles(){
 const modules=["automation-policy.cjs","competition.cjs","documents.cjs","identity.cjs","legacy-seed-disabled.cjs","main.cjs","manifest.cjs","registration.cjs","reset.cjs","runtime.cjs","verify.cjs","protected-fixtures.json"];
 const legacy=["Run-TestSeed.ps1","Add-ExpandedSeed1.ps1","Add-Seed1OverlapToCurrent.ps1","Seed-DrawWorkspaceDemo.ps1","Reset-DrawWorkspaceDemo.ps1","Reset-Seed1ReviewWorkflow.ps1","Reset-Seed1PlayerScenario.ps1"];
 const files=[".gitignore","package.json",...modules.map(x=>`scripts/system-test-data/${x}`),"scripts/test-seeds/Reset-OfficialSystemTestData.ps1",...legacy.map(x=>`scripts/test-seeds/${x}`),"docs/SYSTEM_TEST_DATA_DESIGN.md","docs/SYSTEM_TEST_GUIDE.md","docs/SYSTEM_TEST_DATA_VERIFICATION.md","docs/SYSTEM_TEST_ACCOUNTS.csv","docs/SYSTEM_TEST_PLAYERS.csv"];
 return "## File được bổ sung hoặc chỉnh sửa trong nhiệm vụ này\n\n"+files.map(x=>`- [${x}](${x.startsWith("docs/")?"./"+x.slice(5):"../"+x})`).join("\n")+"\n\nKhông chỉnh source UI, backend nghiệp vụ, schema, API, RBAC hoặc state machine. Bảy wrapper cũ dừng trước mọi thay đổi môi trường/Docker; thân script lịch sử được giữ lại. Các entrypoint seed cấp service/Compose opt-in vẫn còn như mã legacy, không được lệnh chính thức gọi và không tự chạy khi restart. Kiểm tra syntax Node và AST PowerShell đã đạt; không build lại toàn hệ thống vì không đổi ứng dụng.\n\n";
}
function displayTime(value){
 if(!value||!Number.isFinite(Date.parse(value)))return "CHƯA XÁC MINH";
 return `${new Intl.DateTimeFormat("vi-VN",{dateStyle:"short",timeStyle:"medium",timeZone:"Asia/Ho_Chi_Minh"}).format(new Date(value))} (UTC+07:00; ${value})`;
}
function displayDate(value){const day=String(value||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(day)?`${day.slice(8,10)}/${day.slice(5,7)}/${day.slice(0,4)} (${day})`:"CHƯA KHỞI TẠO";}
function teamName(state,id){return Object.values(state.teams||{}).find(t=>t.id===id)?.name||id||"Chưa xác định đội";}
function reservedMatch(manifest,state){
 const tournamentKey=state.manualRefereeTournamentKey;
 const tournament=manifest.tournaments.find(t=>t.key===tournamentKey);
 const matchId=state.manualRefereeMatchId;
 const assignment=Object.values(state.competitionProgress||{}).flatMap(p=>p.assignments||[]).find(m=>m.matchId===matchId);
 if(!matchId)return "CHƯA KHỞI TẠO. ID trận chỉ được ghi sau khi lịch C_RR được công bố thực tế.";
 return table(["Thông tin","Giá trị"],[
  ["Giải",tournament?`${tournament.key} — ${tournament.name}`:tournamentKey],
  ["Tournament ID",state.tournaments?.[tournamentKey]?.id],
  ["Match ID",matchId],
  ["Hai đội",assignment?`${teamName(state,assignment.homeTeamId)} — ${teamName(state,assignment.awayTeamId)}`:"CHƯA XÁC MINH"],
  ["Home team ID",assignment?.homeTeamId],["Away team ID",assignment?.awayTeamId],
  ["Giờ thi đấu",displayTime(assignment?.scheduledDate)],
  ["Phân công tại thời điểm ghi nhận",assignment?.status||"CHƯA XÁC MINH"],
  ["BTC",tournament?`${tournament.btcKey}@sanco.test`:"CHƯA XÁC MINH"],
 ]);
}
function sampleMatches(manifest,state){
 const samples=Object.entries(state.matchSamples||{});
 if(!samples.length)return "CHƯA KHỞI TẠO mẫu chuẩn bị trận. Không suy ra trạng thái sẵn sàng từ lịch hoặc roster.";
 return table(["Giải / trận","Hai đội","Giờ thi đấu","Tài khoản trọng tài chính","Chuẩn bị / giải","Đồng hồ"],samples.map(([key,sample])=>{
  const assignment=(state.competitionProgress?.[key]?.assignments||[]).find(m=>m.matchId===sample.matchId);
  const referee=state.accounts?.[sample.refereeKey]||manifest.accounts.find(a=>a.key===sample.refereeKey);
  return [ `${key} — ${sample.matchId}`,assignment?`${teamName(state,assignment.homeTeamId)} — ${teamName(state,assignment.awayTeamId)}`:"CHƯA XÁC MINH",
   displayTime(sample.scheduledDate||assignment?.scheduledDate),referee?.email||sample.refereeKey,
   `${sample.confirmed?sample.matchStatus||"LINEUP_CONFIRMED (đã xác nhận qua API)":"CHƯA XÁC MINH"}; ${sample.operationsStarted?"BTC đã mở điều hành giải":"chưa ghi nhận BTC mở điều hành"}`,
   "Chưa gọi START_MATCH trong bước tạo mẫu; không ghi sự kiện/kết quả" ];
 }));
}
function csvCell(value){let text=Array.isArray(value)?value.join(";"):String(value??"");if(/^[=+@-]/.test(text))text=`'${text}`;return `"${text.replace(/"/g,'""')}"`;}
function csv(headers,rows){return "\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";}
function verifiedCsvExports(manifest,state){
 if(!String(state.finalStatus||"").startsWith("KHỞI TẠO HOÀN TẤT")||state.verification?.counts?.accounts!==960||state.verification?.counts?.players!==900)return [];
 const accounts=Object.values(state.accounts||{}).sort((a,b)=>a.key.localeCompare(b.key));
 const memberships=Object.entries(state.memberships||{}).sort(([a],[b])=>a.localeCompare(b));
 if(accounts.length!==960||memberships.length!==900)return [];
 const players=memberships.map(([key,p])=>{const a=state.accounts[key],t=Object.values(state.teams||{}).find(row=>row.id===p.teamId);return [key,p.userId,p.id,p.fullName||a?.fullName,a?.studentId,p.teamId,t?.name,t?.institutionKey,p.historical?"ĐÃ RỜI ĐỘI — có yêu cầu được duyệt":"ĐANG LÀ THÀNH VIÊN",p.jerseyNumber,p.position,p.isCaptain===true];});
 return [
  {name:"SYSTEM_TEST_ACCOUNTS.csv",text:csv(["account_key","user_id","email","full_name","roles","institution_key","account_status","is_active","email_verified"],accounts.map(a=>[a.key,a.id,a.email,a.fullName,a.roles,a.institutionKey,a.accountStatus,a.isActive,a.emailVerified]))},
  {name:"SYSTEM_TEST_PLAYERS.csv",text:csv(["account_key","user_id","player_id","full_name","student_id","team_id","team_name","institution_key","membership_status","jersey_number","position","is_captain"],players)},
 ];
}
function scenarioCoverage(manifest,state,baseline){
 const start=baseline.indexOf("## 15."),end=baseline.indexOf("## 16.",start);
 if(start<0||end<0)throw new Error("Cannot locate baseline section 15 for canonical scenario coverage");
 const cases=baseline.slice(start,end).split(/\r?\n/).filter(line=>/^\|\s*[A-Z]\d{2}\b/.test(line)).map(line=>{
  const cells=line.split(/(?<!\\)\|/).slice(1,-1).map(cell=>cell.trim().replace(/\\\|/g,"|"));
  return {id:cells[0].match(/^([A-Z]\d{2})\b/)[1],name:cells[0],prerequisite:cells[1]};
 });
 if(cases.length!==124||new Set(cases.map(row=>row.id)).size!==124)throw new Error(`Canonical business case inventory changed: expected 124 unique cases, found ${cases.length}`);
 const groupNames={A:"Tài khoản, xác thực và vai trò",I:"Trường học",T:"CLB và thành viên",R:"Hồ sơ, lời mời và roster",G:"Giải và điều lệ",D:"Bốc thăm, fixture và đội đi tiếp",S:"Lịch và nguồn lực",F:"Trọng tài và phân công",M:"Chuẩn bị và điều hành trận",K:"Kỷ luật, khiếu nại và kháng nghị",P:"Tra cứu và realtime",N:"Thông báo",E:"Tổng kết và kết thúc"};
 const ready=new Set("A04 A10 A11 A12 A13 A17 I02 I04 T01 T02 T04 T07 T08 T09 T10 T11 R01 R02 R06 R07 R08 R10 R11 R13 R14 R16 R24 G01 G05 G06 G07 G08 D01 D02 D04 D05 D06 S01 S03 S04 S07 S09 F02 F03 F04 F07 M01 M02 M04 M05 P01 N01".split(" "));
 const e2e=new Set("D07 M06 M07 M08 M09 M10 M11 M12 M13 M14 M15 M16 M17 M18 M19 K01 K02 K03 K04 K05 K07 P02 P03 E01 E02".split(" "));
 const limits=new Set("T03 T05 T12 R18 R22 S10 M20 K06".split(" "));
 const targets={A:"admin01; viewer01..12; tài khoản email thật mới khi cần SMTP",I:"admin01; 8 trường, 2 BTC mỗi trường",T:"captain32/team32; captain37/team37; player811..900 cùng trường",R:"B_RR/B_KO/B_HYBRID; A_OPEN và Captain/Player đúng đội",G:"BTC sở hữu A_OPEN/B/D; C là dữ liệu đã qua cấu hình",D:"BTC giải B/D cho thao tác mới; C cho tra cứu draw/fixture",S:"BTC C_RR/C_KO/C_HYBRID; Captain/Player xem lịch đúng phạm vi",F:"BTC C; referee01..07 và tài khoản trọng tài email thật mới",M:"Captain đúng đội, trọng tài có capability và BTC của giải D_E2E",K:"D_E2E; Captain đúng đội và BTC btc06",P:"Guest/viewer01; actor tra cứu cùng giải C/D",N:"viewer01 và tài khoản có thông báo; Admin/BTC đúng quyền",E:"D_E2E; BTC btc06 và tra cứu công khai"};
 const detail={
  A01:"Dùng email thật mới; không tạo trước token hoặc thư xác minh.",A02:"Cần token còn hạn từ A01; tài khoản seed verified không chứng minh luồng này.",A03:"viewer11 chưa xác minh; để kiểm inbox phải dùng email thật và chờ cooldown 60 giây.",
  A04:"960 tài khoản; 4 ca login âm viewer09..12. Chỉ xem là đã kiểm nếu runtimeAccess có kết quả.",A05:"Tạo phiên hợp lệ rồi logout/refresh; không sửa token trong database.",A06:"Cần email thật và token reset mới; seed không tạo token reset.",A07:"Dùng một tài khoản dành riêng, mật khẩu hiện tại đúng; thay đổi sẽ ảnh hưởng login về sau.",
  A08:"Hồ sơ seed có dữ liệu; mutation cập nhật và lịch sử mới do người dùng thực hiện.",A09:"Cần hai email thật và mật khẩu hiện tại; không đổi email seed để giả xác minh.",A10:"4 đơn vai trò chờ xử lý; người dùng khác còn có thể xin role mình chưa có.",A11:"Sửa/rút đúng một đơn PENDING đang có; không thử cả hai trên cùng bản ghi đã kết thúc.",A12:"4 đơn PENDING và BTC đúng trường/Admin; quyết định mới dành cho người dùng.",A14:"Tạo staff mới bằng email thật; giữ điều kiện trường và quyền Admin.",A15:"Cần staff vừa được cấp cùng token thật; 12 referee seed active không là ca kích hoạt.",A16:"viewer09..12 có dữ liệu trạng thái; thao tác khóa/mở/vô hiệu hóa mới phải dùng tài khoản phù hợp.",A17:"24 Captain+Player và 3 Captain quản lý hai đội; mỗi user vẫn một membership active.",
  I01:"8 trường đã tạo; sửa hoặc tạo trường mới là thao tác thủ công, không tạo thêm trường giả để đủ ca.",I02:"16 BTC, hai người mỗi trường; ca gỡ BTC active cuối cần chuẩn bị riêng, không phá fixture đang dùng.",I03:"8 trường đang ACTIVE; cần trường thử riêng hoặc ca đổi trạng thái có chủ đích.",I04:"Danh mục và liên kết hai BTC mỗi trường có sẵn; không có trường SUSPENDED được tạo thêm.",
  T01:"Hai đơn CLB PENDING captain32/captain36 và 45 đơn đã duyệt.",T02:"BTC đúng trường xét hai đơn PENDING; Admin chỉ kiểm quyền xem, không cấp quyền duyệt thêm.",T03:"API tạo đội trực tiếp là nhánh legacy có khác biệt quy trình; seed tạo 45 đội qua duyệt CLB.",T04:"player109/team07+08, player235/team14+15, player343/team20+21; kiểm ownership từng đội.",T05:"Không có đội thiếu trường trong seed mới; cần fixture legacy tách biệt, không gỡ trường khỏi 45 đội.",T06:"Đội có 18/25 thành viên; thêm/sửa qua Captain đúng quyền, không nhầm với roster đã nộp.",T07:"90 cầu thủ đã rời đội hiện tự do; join PENDING player873→team32 có sẵn.",T08:"Ba đơn join PENDING/REJECTED/WITHDRAWN; muốn test transition mới chọn đơn còn PENDING hoặc gửi lại hợp lệ.",T09:"captain32 có join chờ; người dùng quyết định, không giả thêm lời mời membership bằng email.",T10:"90 đơn leave lịch sử APPROVED và một đơn leave PENDING ở team32; muốn hủy cần đơn còn PENDING.",T11:"Xét đơn leave PENDING đúng đội; tham gia roster đang hiệu lực có thể chặn, không ép duyệt.",T12:"Không xóa thành viên/đội để kiểm nhanh; cascade legacy và tham chiếu khác service cần kiểm riêng.",
  R01:"Đội dự phòng team37 và 90 cầu thủ tự do còn dành cho luồng mới; trường và membership vẫn phải đúng.",R02:"team32 có bản nháp A_OPEN, mới 4 lời mời nên chưa đủ roster18 để nộp.",R03:"Gửi lời mời mới A_OPEN bằng Captain đúng đội; mail seed cũ FAILED do boundary, không giả đã đến inbox.",R04:"Lời mời team32 có CANCELLED và PENDING; remind/cancel mới tuân cooldown, expiry và quyền hiện có.",R05:"Có lời mời trong ứng dụng; kiểm mở email cần lời mời mới gửi tới email thật sau khi SMTP khôi phục.",R06:"720 lời mời chính ACCEPTED cùng claim tương ứng; nhận lời mời mới dùng ca PENDING còn hợp lệ.",R07:"Lời mời DECLINED ở team32 có sẵn; transition từ PENDING do người dùng kiểm.",R08:"Có yêu cầu rút xác nhận đang chờ ở team32; không đồng nghĩa đã rời CLB.",R09:"Captain team32 quyết định yêu cầu rút xác nhận PENDING; chưa có quyết định tự động cho ca này.",R10:"40 hồ sơ chính đã nộp; team37/A_OPEN dành cho thao tác nộp mới sau khi đủ18 xác nhận.",R11:"B có22 hồ sơ và D có4 hồ sơ PENDING; xem đúng FIFO và đội sở hữu.",R12:"C14 hồ sơ đã APPROVED; B/D vẫn PENDING để người dùng kiểm duyệt/reject, theo submission_sequence.",R13:"team36/A_OPEN có NEEDS_SUPPLEMENT cùng hạn bổ sung; yêu cầu mới chỉ khi kỳ đăng ký còn mở.",R14:"team36 bổ sung, team41 REJECTED được phép nộp lại; giữ đủ18 xác nhận và phiên bản hiện tại.",R15:"Chưa tạo hồ sơ quá hạn supplement/conflict; phải chờ hạn thật, không chỉnh timestamp để giả hết hạn.",R16:"team45/A_OPEN có WITHDRAWN; rút mới chọn hồ sơ PENDING thuộc đội và giữ lịch sử.",
  R17:"B chưa APPROVED. Người dùng duyệt hồ sơ B trước lock rồi mới gửi/hủy yêu cầu rút; không dùng C đã draw.",R18:"B và C có minTeams=maxTeams: rút một đội sẽ không đủ min. Ca duyệt rút thành công cần giải mới có minTeams thấp hơn số đội approved; chỉ kiểm nhánh chặn trên fixture hiện tại.",R19:"C đã lock/draw nên không phải fixture approved-prelock. Duyệt B thủ công rồi mở/đáp approval-review trước lock.",R20:"Sau R19 ở B trước lock; REQUEST_SUPPLEMENT còn đòi kỳ đăng ký mở, REVOKE phải đúng gate.",R21:"Duyệt B trước lock rồi đề xuất đổi roster; cần lời mời ACCEPTED và phiên bản hiện hành, chưa có request tạo sẵn.",R22:"Mọi giải seed minPlayers=maxPlayersPerTeam=18: không thể thêm người thứ19. Cần giải mới roster linh hoạt qua luồng A, đủ nhóm/lịch công bố, một suất roster còn trống, cầu thủ hợp lệ và deadline; C chỉ đủ cho kiểm nhánh từ chối.",R23:"Cần request R21 hoặc R22 hợp lệ do người dùng tạo; BTC xét đúng base version, không có quyết định giả sẵn.",R24:"C đã có snapshot lock; B/D chưa khóa. Muốn thao tác mới phải đủ approved và chờ đóng đăng ký thật.",
  G01:"8 giải đã tạo qua BTC sở hữu; tạo giải mới bằng BTC đúng trường, không dùng Admin.",G02:"Các giải hiện đã OPEN hoặc IN_PROGRESS; cần giải DRAFT mới để sửa cấu trúc.",G03:"Có ownership mỗi giải; thêm/gỡ BTC giải do manager đúng quyền thực hiện, không suy ra quyền từ cùng trường.",G04:"Có văn bản/phiên bản gốc; sửa nội dung draft hoặc version mới cần đúng trạng thái, không sửa snapshot published.",G05:"B/D/A kỳ đăng ký dài, C kỳ timestamp thật đã kết thúc; không xóa/đổi period để mở khóa sau seed.",G06:"C đóng bằng hết hạn/sweep; B/D/A vẫn mở. Đóng mới chờ hạn thật, không TEST_CLOSE.",G07:"8 bổ sung law đã publish; thay đổi mới cần version/reason và luật theo đúng sân.",G08:"C có binding cho18 fixture trước hoạt động; không apply lại lên trận đã LINEUP_CONFIRMED.",G09:"Cần giải DRAFT riêng chưa có dữ liệu phụ thuộc; không xóa8 giải để kiểm ca này.",
  D01:"C có approved/lock snapshot; B/D cần duyệt và lock hợp lệ trước preview mới.",D02:"C draw đã công bố, không tạo lại draw để test; B/D là luồng người dùng/E2E kế tiếp.",D03:"Chưa tạo live draw session. Chọn giải B/D đã lock chưa draw và dùng giờ/sequence thật.",D04:"Tra cứu draw published C; không có live session/replay được tạo sẵn.",D05:"18 fixture C gồm nhánh hybrid chưa rõ đội; không sinh song song hoặc ghi đè C.",D06:"Fixture C đã validate/publish; B/D cần hoàn thành bước draw trước thao tác mới.",D07:"D_E2E sau đủ kết quả GROUP chính thức; không seed qualifier hoặc dùng live score chọn đội đi tiếp.",
  S01:"3 sân official của C có sẵn; tạo/sửa sân mới dành cho BTC, không làm hỏng lịch C.",S02:"Nguồn lực C có khả dụng đã xác nhận; bảng venue_availability và ca blackout mới chưa được tạo riêng.",S03:"C có resources official; sau publish bị khóa. B/D dùng cấu hình mới khi đủ fixture.",S04:"18 lịch C được nhập qua endpoint official và validator; thao tác mới trên B/D, không ghi đè lịch đã publish.",S05:"Seed không chạy automatic-preview. Cần B/D có fixture published và resources hợp lệ để thử thuật toán.",S06:"Lịch C publish được bảo vệ; khóa/unlock và ca xung đột mới do người dùng kiểm, không giả đã chạy.",S07:"C đã publish đủ18 non-BYE; B/D còn các bước trước. Một trận manual vẫn có lịch published nhưng chưa crew.",S08:"C có lịch published; dời/hủy cần reason/gates và sẽ ảnh hưởng crew. Không tự thay lịch mẫu hay trận dành riêng.",S09:"C có lịch chung/đội/cá nhân/phân công; 900 Player không đồng nghĩa tất cả đều có lịch.",S10:"Không tạo test snapshot hoặc dùng engine test thay official; ngoài phạm vi bộ seed chính thức.",
  F01:"Giữ trận manual C_RR không phân công. BTC thêm tài khoản email thật qua luồng có quyền để thử access/assignment mail.",F02:"7 referee được thêm vào đội ngũ C với chuyên môn thực; gửi lại access bằng email thật là thao tác mới.",F03:"C_RR 2 vị trí, C_KO4, C_HYBRID1; đúng một FINALIZE. referee02/04/05 chỉ RECORD_EVENT;06 MANAGE_REPORT.",F04:"Có draft nguồn của17 crew published; chưa kiểm automatic suggestion, không sửa draft đã publish.",F05:"17 crew đã publish qua API; seed mail FAILED có chủ đích. Publish email thật chỉ ở trận manual sau cấu hình đúng.",F06:"Chưa thay referee hoặc resend mail thật; dùng trận phù hợp chưa tác nghiệp, kiểm capability cũ/mới và lịch sử.",F07:"Lịch phân công C có dữ liệu; danh sách biên bản chưa có record vì chưa thi đấu.",
  M01:"Có một sample mỗi giải C, hai squad SUBMITTED; các trận khác chưa chuẩn bị. Futsal chọn tối đa14 trong roster18.",M02:"Hai squad của mỗi sample đã được trọng tài chính review; người dùng kiểm yêu cầu sửa trên trận khác còn mở.",M03:"Không có preparation issue giả. Tạo sự cố mới qua referee và BTC đúng quyền, không phá sample đã ready.",M04:"Ba sample C đã LINEUP_CONFIRMED qua API; không đồng nghĩa clock đã start.",M05:"BTC đã mở3 giải C IN_PROGRESS; giải D vẫn PENDING và chưa mở điều hành.",M06:"C sample vẫn phải chờ kickoff thật; E2E D còn phải qua đăng ký/draw/lịch/crew/squad. Không bypass thời gian.",M07:"Cần START_MATCH hợp lệ, thời gian server và đủ nominal+added time; không có clock action/history seed.",M08:"Cần trận đang thi đấu và capability RECORD_EVENT; chưa có bàn/thẻ/sự cố tạo sẵn.",M09:"Cần lineup và chain event đúng eligibility/substitution quota; chưa có thay người giả.",M10:"Cần event đã ghi thật, EDIT_EVENT, reason/revision; không xóa lịch sử để làm sạch test.",M11:"Cần trận hòa đúng stage/decision; extra-time không được tạo bằng đổi PENALTIES_ONLY, shootout phải đúng luật.",M12:"Phải kết thúc đủ thời lượng/hiệp/shootout hợp lệ; chưa có trận FINISHED trong seed.",M13:"Cần FINISHED và outcome hợp lệ; thư ký06 chỉ có MANAGE_REPORT, không FINALIZE.",M14:"Cần biên bản/kết quả khớp snapshot và final authority; chưa có official result, không yêu cầu BTC duyệt lại thông thường.",M15:"Cần biên bản ngoại lệ requiresOrganizerReview; chưa tạo record chỉ để điền màn hình.",M16:"Cần kết quả VERIFIED chính thức và kiểm downstream ảnh hưởng; chưa có correction request.",M17:"Cần match trước trận và policy có công bố; quyết định forfeit chưa được tạo sẵn, không sửa score trực tiếp.",M18:"Cần hồ sơ sự cố, thẩm quyền/policy và trạng thái tương ứng; không tự seed postpone/replay/recognize.",M19:"Cần trận cụ thể và yêu cầu hoãn từ Admin theo quyền hiện có; chưa có pause request.",M20:"Không dùng demo-time để vượt kickoff, deadline hoặc thời lượng trong bộ official; nhánh này giữ ngoài phạm vi.",
  K01:"Cần event thẻ chính thức và durable projection; chưa seed card/suspension từ dữ liệu không đầy đủ.",K02:"Cần án phạt từ K01 hoặc quyết định hợp lệ; không tạo/lift giả trên cầu thủ.",K03:"Cần trận kết thúc và anchor/deadline đúng rules; không sửa updated_at để mở cửa sổ.",K04:"Cần complaint thật đúng giải và BTC có quyền; chưa có hồ sơ khiếu nại seed.",K05:"Cần quyết định complaint đã công bố, đúng complainant và appeal window; chưa có appeal seed.",K06:"Baseline B03 ghi SOURCE gap routing complaint-appeals; cần xác minh riêng, không sửa backend trong seed và không bảo đảm happy path.",K07:"Cần hồ sơ/participant/căn cứ và thời hạn hợp lệ; không seed kỷ luật không nguồn.",
  P01:"C có giải/đội/draw/fixture/lịch public; không công khai draft hoặc hồ sơ nội bộ. Result/report hiện trống có chủ đích.",P02:"Có thể xem bảng chưa có kết quả; populated standings/qualification cần official result, tie/lots cần kết quả và biên bản thật.",P03:"Có endpoint SSE nhưng thay đổi live/reconnect phải kiểm khi E2E tạo hoạt động; không coi trạng thái kết nối là xác minh dữ liệu live.",N01:"Thông báo trong ứng dụng phát sinh qua API thực; mail seed thất bại có chủ đích không đồng nghĩa không có notification.",N02:"Gửi notification mới là mutation thủ công; đúng scope Admin/BTC, không gửi hàng loạt chỉ để tăng số.",E01:"D_E2E cần đủ kết quả chính thức, phân hạng và winner; không suy ra vô địch từ thứ tự ID.",E02:"Cần tất cả blocker/fences/policy đã giải quyết; không PUT COMPLETED hoặc current_step để giả hoàn tất.",
 };
 const fixtureVerified=state.verification?.counts?.accounts===960&&state.verification?.counts?.players===900;
 const manualTarget=state.manualRefereeMatchId?`Trận email thật được bảo vệ: ${state.manualRefereeMatchId}.`:"Trận email thật chưa có ID; chưa được phân công tự động.";
 const sections=Object.entries(groupNames).map(([group,label])=>{
  const rows=cases.filter(row=>row.id.startsWith(group)).map(row=>{
   const status=limits.has(row.id)?"Giới hạn":e2e.has(row.id)?"E2E bước tiếp":ready.has(row.id)?"Tạo sẵn":"Phát sinh khi user manual";
   let target=targets[group];
   if(["M01","M02","M04","M05"].includes(row.id))target="Nhóm C cho ba mẫu đã tạo; D_E2E dành cho thao tác mới ở Prompt tiếp theo";
   if(["R17","R19","R20","R21","R23"].includes(row.id))target="B trước lock: BTC sở hữu giải và Captain đúng hồ sơ; người dùng duyệt APPROVED trước";
   if(row.id==="R22"||row.id==="R18")target="BTC tạo giải mới qua luồng A với hạn mức phù hợp; C/B chỉ kiểm nhánh chặn hiện tại";
   if(["F01","F05","F06"].includes(row.id))target+="; "+manualTarget;
   const prerequisite=detail[row.id]||row.prerequisite;
   return [row.name,status,target,prerequisite];
  });
  return `### ${group}. ${label}\n\n${table(["Mã và tên ca trong baseline","Nhóm dữ liệu / thao tác","Tài khoản hoặc cohort","Điều kiện và giới hạn"],rows)}`;
 });
 return `Bảng sau ánh xạ **đúng 124 ca nghiệp vụ** của mục 15 trong [baseline](./SYSTEM_TEST_DATA_BASELINE.md), giữ nguyên tên ca. Đây là độ bao phủ dữ liệu và lối tiếp tục kiểm thử, không phải 124 ca đã chạy thành công. “Tạo sẵn” chỉ nói có dữ liệu hoặc trạng thái làm tiền đề; trong cùng một ca, nhánh âm, lỗi SMTP, validation, timeout và UI vẫn cần bằng chứng riêng. ${fixtureVerified?"Các số lượng danh tính đã qua đối soát của lần chạy; xem báo cáo kiểm tra để biết phạm vi API/runtime thực sự đã chạy.":"Lần chạy chưa đối soát xong bất biến: các dòng Tạo sẵn hiện là thiết kế mục tiêu, chưa chứng nhận record thực tế."}\n\n“Tạo sẵn” / “Phát sinh khi user manual” / “E2E bước tiếp” / “Giới hạn” phân loại cách dùng fixture, không thay trạng thái backend. Cột điều kiện ghi rõ khi cần tạo dữ liệu mới. Không tạo request, clock, event, kết quả, khiếu nại hoặc trạng thái giả để làm đủ checklist. Không có workflow email mời vào CLB riêng; 90 cầu thủ tự do dùng join/leave thật.\n\n${sections.join("\n")}\n\n**Các nhánh chưa có fixture hợp lệ:** R17–R21 cần người dùng duyệt B thành APPROVED trước lock; không chuyển C đã draw ngược lại. R22 không thể thêm người thứ 19 vào các giải seed có min=max18; phải tạo giải mới qua luồng A với quota roster linh hoạt, còn suất và đúng điều kiện sau lock. R18 duyệt rút thành công cũng cần minTeams thấp hơn approved count. Các ca rate/giới hạn tần suất và thư đến inbox thật phát sinh khi kiểm thủ công, không được suy ra đã đạt từ tài khoản seed.\n`;
}
function protectedFixtures(manifest,state){
 if(!String(state.finalStatus||"").startsWith("KHỞI TẠO HOÀN TẤT")||state.verification?.counts?.accounts!==960||state.verification?.counts?.players!==900||!state.manualRefereeMatchId||!state.tournaments?.D_E2E?.id)return null;
 const key=state.manualRefereeTournamentKey;
 const manual=(state.competitionProgress?.[key]?.assignments||[]).find(row=>row.matchId===state.manualRefereeMatchId);
 return {schemaVersion:1,namespace:manifest.namespace,runId:state.runId,generatedAt:new Date().toISOString(),
  purpose:"Phạm vi quy ước dành cho automation E2E tiếp theo; không phải khóa phân quyền backend.",
  allowedTournamentKeys:["D_E2E"],allowedTournamentIds:[state.tournaments.D_E2E.id],
  deniedMatchIds:[state.manualRefereeMatchId],
  protectedMatches:[{matchId:state.manualRefereeMatchId,tournamentKey:key,tournamentId:state.tournaments[key]?.id,
   homeTeamId:manual?.homeTeamId??null,awayTeamId:manual?.awayTeamId??null,scheduledDate:manual?.scheduledDate??null,
   reason:"Dành cho người dùng thêm và phân công trọng tài email thật. Automation không tạo draft crew, assignment, publication hoặc tác nghiệp trận này."}],
  e2eTarget:{key:"D_E2E",tournamentId:state.tournaments.D_E2E.id,status:state.tournaments.D_E2E.status,
   startDate:state.tournaments.D_E2E.startDate,endDate:state.tournaments.D_E2E.endDate,
   registrationPeriods:(state.tournaments.D_E2E.registrationPeriods||[]).map(period=>({startDate:period.startDate,endDate:period.endDate})),
   requiredNextSteps:["Duyệt hồ sơ đúng FIFO","Chờ kỳ đăng ký thật kết thúc và sweep","Khóa roster và các bước chính thức còn lại"]},
  automationRules:["Đọc tệp này trước mỗi automation; từ chối nếu run/ID không khớp dữ liệu hiện hành.","Chỉ mutation trong allowedTournamentIds; không mutation các giải A/B/C hoặc deniedMatchIds.","Không bỏ qua RBAC, ownership, deadline, clock, state machine, publication hoặc result authority.","Không coi tệp này là backend lock; người dùng vẫn thao tác theo quyền và quy trình hiện có."]};
}
async function failureHistory(root,state){
 let previous="";try{previous=await fs.readFile(path.join(root,"docs/SYSTEM_TEST_DATA_VERIFICATION.md"),"utf8");}catch(error){if(error.code!=="ENOENT")throw error;}
 if(!state.runId||!previous.includes(`Run ${state.runId}.`))previous="";
 const retained=previous.match(/<!-- OFFICIAL900_FAILURE_HISTORY_START -->\n([\s\S]*?)\n<!-- OFFICIAL900_FAILURE_HISTORY_END -->/)?.[1]||"";
 const legacy=previous.match(/\*\*Lỗi dừng:\*\*\s*([\s\S]*?)(?:\n\nStage hoàn thành:|\n\n## )/)?.[1]?.trim();
 const recorded=[...(Array.isArray(state.errorHistory)?state.errorHistory:[]),...(Array.isArray(state.recoveryHistory)?state.recoveryHistory:[])].map(item=>typeof item==="string"?item:item.message||item.error||item.reason||"").filter(Boolean).map(item=>`- Lịch sử trong state: ${esc(item)}`);
 const imageTrace=Object.keys(state.runtimeImageRecovery||{}).length?"- Sự cố image đã được ghi nhận: Docker không còn image gốc để tạo lại container; nguồn container và cặp image ID trước/sau được giữ trong bảng khôi phục. Đây là ngoại lệ có bằng chứng, không phải khôi phục nguyên vẹn mọi image ID.":"";
 const messages=[...new Set([...retained.split(/\r?\n/),legacy?`- Lỗi đã ghi nhận: ${esc(legacy)}`:"",...recorded,imageTrace,state.error?`- Lỗi đang lưu trong state: ${esc(state.error)}`:""].filter(Boolean))];
 return messages.length?`<!-- OFFICIAL900_FAILURE_HISTORY_START -->\n${messages.join("\n")}\n<!-- OFFICIAL900_FAILURE_HISTORY_END -->`:"Chưa có lỗi được ghi nhận trong báo cáo của lần chạy này.";
}
async function writeDocuments(root,manifest,state={}){
 const rel=p=>path.relative(path.join(root,"docs"),p).replace(/\\/g,"/");
 const run=state.runId||"Chưa chạy";const privatePath=state.runId?`.local-legacy-config/system-test-data/${state.runId}/credentials.json`:".local-legacy-config/system-test-data/<run-id>/credentials.json";
 const failureTrace=await failureHistory(root,state),csvExports=verifiedCsvExports(manifest,state);
 const coverage=scenarioCoverage(manifest,state,await fs.readFile(path.join(root,"docs/SYSTEM_TEST_DATA_BASELINE.md"),"utf8"));
 const protectedData=protectedFixtures(manifest,state);
 const csvLinks=csvExports.length?`Bản xuất đã đối soát từ state của lần chạy hoàn tất: [960 tài khoản](./SYSTEM_TEST_ACCOUNTS.csv) và [900 cầu thủ](./SYSTEM_TEST_PLAYERS.csv). Các tệp CSV không chứa mật khẩu, password hash, token hoặc cấu hình SMTP.`:"CSV thực tế chỉ được xuất sau khi lần chạy hoàn tất và các bất biến 960 tài khoản / 900 cầu thủ đã đạt; hiện chưa có bản xuất được chứng nhận cho lần chạy này.";
 const e2e=state.tournaments?.D_E2E;
 const e2ePeriod=[...(e2e?.registrationPeriods||[])].sort((a,b)=>Date.parse(b.endDate)-Date.parse(a.endDate))[0];
 const e2eAfterClosure=e2ePeriod?displayDate(new Date(Date.parse(e2ePeriod.endDate)+1+7*60*60_000).toISOString()):"CHƯA XÁC MINH";
 const e2eDates=table(["Mốc D_E2E","Dữ liệu đã tạo"],[["Tournament ID",e2e?.id],["Trạng thái",e2e?.status||"CHƯA KHỞI TẠO"],["Ngày bắt đầu giải",displayDate(e2e?.startDate)],["Ngày kết thúc giải",displayDate(e2e?.endDate)],["Kỳ đăng ký bắt đầu",displayTime(e2ePeriod?.startDate)],["Kỳ đăng ký kết thúc",displayTime(e2ePeriod?.endDate)]]);
 const design=`# SÂN CỎ — Thiết kế bộ dữ liệu kiểm thử chính thức 900 cầu thủ

Phiên bản ${manifest.namespace}. Run: ${run}. Thiết kế được ghi trước reset/seed; dữ liệu thực tế và mức xác minh nằm ở [báo cáo kiểm tra](./SYSTEM_TEST_DATA_VERIFICATION.md). Căn cứ: [baseline](./SYSTEM_TEST_DATA_BASELINE.md), [hiện trạng UI](./UI_UX_CURRENT_STATE_REPORT.md), [kiểm tra UI cuối](./UI_UX_FINAL_VERIFICATION.md) và source được liên kết ở cuối. Không sửa giao diện hay nghiệp vụ.

## 1. Số lượng đã chốt trước chạy

${table(["Loại","Dự kiến","Diễn giải"],[
["Trường",8,"4 đại học, 4 cao đẳng; 2 BTC/trường"],["Admin",2,"Tài khoản độc lập, không gán BTC"],["BTC",16,"Hai người/trường; giải có ownership riêng"],["CLB / đội",45,"Một entity teams; không tính thành 90 thực thể"],["Đội trưởng",42,"3 người quản lý 2 đội cùng trường"],["Cầu thủ độc lập",900,"900 users PLAYER và 900 players.user_id khác nhau"],["Captain kiêm Player",24,"Nằm trong 900; không cộng thêm 24 người"],["Thành viên active",810,"45 đội ×18; mỗi user chỉ một membership active"],["Cầu thủ sẵn sàng gia nhập mới",90,"Có lịch sử join/leave được duyệt; hiện không thuộc đội active"],["Trọng tài",12,"Role thật, profile/crew theo giải"],["Viewer thuần",12,"8 đăng nhập được; 2 tài khoản khóa, 1 vô hiệu hóa, 1 chưa xác minh email"],["Tổng tài khoản",960,"900+18 Captain thuần+16 BTC+2 Admin+12 Referee+12 Viewer"],["Đa vai trò nghiệp vụ",24,"Captain+Player; nếu tính VIEWER nền có 948 tài khoản nhiều role"],["Giải",8,"B:3, C:3, D:1, A:1"],["Hồ sơ luồng chính",40,"B22 PENDING +C14 APPROVED +D4 PENDING"],["Hồ sơ phụ",3,"A: NEEDS_SUPPLEMENT/REJECTED/WITHDRAWN"],["Roster luồng chính",720,"40×18; 720 xác nhận ACCEPTED riêng từng giải"],["Lời mời giải tổng",778,"720 chính+54 phụ+4 bản nháp; counts thực tế đối soát sau"],["Yêu cầu role chờ",4,"Chưa cấp thêm role để người dùng duyệt"],["Yêu cầu CLB",47,"45 được duyệt tạo đội, 2 chờ"],["Yêu cầu join",879,"876 approved (900 trừ24 Captain tự thêm hợp lệ), 3 ca phụ"],["Yêu cầu leave",91,"90 approved lịch sử +1 pending"],["Sân",3,"Một sân từng giải C, danh mục thật; thời gian không trùng"],["Fixture C",18,"RR4:6; KO4:3; hybrid6:9"],["Công bố crew",17,"Một trận RR dành cho phân công thủ công"],["Assignment rows dự kiến",31,"RR2 người, KO4 người, hybrid1 người; đối soát actual"],["Bảng/nhánh", "Theo draw chính thức", "C RR1 bảng; C hybrid2 bảng; KO và hybrid có nhánh chính thức"],["Đồng hồ đã chạy / event / report / result",0,"Chưa thi đấu. Có thể tồn tại record đồng hồ NOT_STARTED do GET chuẩn bị; không có hoạt động clock hoặc tỷ số/BXH giả"]])}

## 2. Phân bổ toàn bộ 900 người

${table(["Trường","CLB","Active","Đã rời đội / tự do","Tổng Player"],manifest.institutions.map(s=>{let n=manifest.teams.filter(t=>t.institutionKey===s.key).length;return[s.name,n,n*18,n*2,n*20];}))}

B có 396 cầu thủ thuộc 22 đội; C có 252 cầu thủ thuộc 14 đội; D có 72 cầu thủ thuộc 4 đội. Phần còn lại gồm 90 thành viên của 5 đội dự phòng và 90 cầu thủ hiện tự do. Tổng cộng: 396 + 252 + 72 + 90 + 90 = 900 người.

Trong nhóm dự phòng, 54 người có hồ sơ phụ. Một đội có 4 lời mời và bản nháp, một đội chưa có hồ sơ hay lời mời dự giải, để còn dữ liệu cho thao tác đăng ký mới. Lịch sử gia nhập/rời CLB, xác nhận lời mời dự giải và xác minh email là ba lớp dữ liệu riêng.

## 3. Danh sách giải và điểm dừng

${table(["Khóa / giải","Nhóm","Thể thức / sân","Đội","BTC","Điểm dừng"],manifest.tournaments.map(t=>[`${t.key} — ${t.name}`,t.group,`${t.format} / ${t.footballFormat}`,t.teamKeys.length||"Mở mới",`${t.btcKey}@sanco.test`,t.group==="C"?"Lịch+crew công bố; có mẫu chuẩn bị, chưa clock/events/results":t.group==="A"?"OPEN; có nháp và hồ sơ phụ":"OPEN; hồ sơ chính PENDING, chưa duyệt/lock/draw"]))}

Mỗi roster có 18 người, đúng 5/7/11 cầu thủ xuất phát theo loại sân, trong đó đúng một thủ môn. Số áo 1–18 không trùng. Hạn mức thủ môn là 1; không tạo thủ môn dự bị vì ràng buộc hiện tại. Đội hình từng trận vẫn tuân theo số dự bị của bộ luật, nên roster 18 người không đồng nghĩa cả 18 người được đưa vào mọi đội hình futsal.

Hybrid dùng 2 bảng, sức chứa khai báo tối thiểu 3 và 2 suất đi tiếp mỗi bảng. D có 4 đội được chia 2+2, là cấu hình source hiện cho phép. Giải thi đấu một lượt, không có trận tranh hạng ba; knockout dùng PENALTIES_ONLY. Điểm thắng/hòa/thua là 3/1/0; xử thua 3–0 chỉ qua đúng workflow có thẩm quyền.

Thời lượng gốc giữ nguyên: sân 5 là 2×20 phút, sân 7 là 2×35 phút, sân 11 là 2×45 phút. Không rút phút hoặc dùng demo-time. Lịch bố trí một trận mỗi ngày với thời gian nghỉ tối thiểu 60 phút, trong khung giải 60 ngày. Nhánh knockout có thể chưa xác định đủ hai đội; công bố lịch không tự mở quyền tác nghiệp cho những trận này.

B, D và A có kỳ đăng ký còn hiệu lực để thực hiện thao tác mới. C dùng kỳ đăng ký theo timestamp thực: nộp đủ hồ sơ, chờ hết hạn, rồi để sweep hiện tại đóng đăng ký. Không gán trực tiếp REGISTRATION_CLOSED. Sau đó các API hiện có lần lượt duyệt FIFO, khóa roster, bốc thăm, sinh fixture, lập lịch và phân công trọng tài.

Chỉ C được chuẩn bị các trận mẫu. D dừng ở PENDING để dành cho lần kiểm thử E2E tiếp theo. Ngày bắt đầu, thời lượng trận và cửa sổ khiếu nại/kháng nghị 24 giờ vẫn được giữ; không cam kết hoàn tất toàn giải D trong một phiên ngắn.

## 4. Danh tính và trường

Danh tính dùng họ tên giả lập, MSSV duy nhất và email miền .test. Hồ sơ có ngày sinh, khoa/ngành, niên khóa, vị trí, chân thuận, chiều cao, cân nặng và thông tin liên hệ giả. Không tạo tài khoản cho khách. Gia nhập CLB dùng yêu cầu gia nhập và quyết định của Captain hiện có; 24 Captain kiêm Player tự thêm hồ sơ cầu thủ bằng API đúng quyền sở hữu, không tạo lịch sử tự duyệt yêu cầu gia nhập.

Giữ stable catalog codes và chuẩn hóa tên hiển thị theo nguồn trường: [IUH](https://iuh.edu.vn/vi/ve-chung-toi.html), [HUTECH](https://www.hutech.edu.vn), [UEF](https://www.uef.edu.vn), [UEH](https://ueh.edu.vn), [Cao Thắng](https://caothang.edu.vn), [HITC](https://tuyensinh.hitc.edu.vn/), [TDC](https://tdc.edu.vn), [HCMCT](https://www.hcmct.edu.vn). Code SFL-HCM-HITU là khóa catalog cũ; shortName hiển thị HITC theo nhận diện trang hiện tại. Không sửa file catalog/migration.

## 5. Email, sao lưu và reset

Preflight xác minh cổng chính thức 5173, đúng Compose project, môi trường development/test, đủ dung lượng, snapshot cấu hình/image riêng tư và không có writer ngoài phạm vi. Backup gồm toàn bộ PostgreSQL volume khi đã dừng, Redis volume, 8 custom dumps và globals. Kiểm tra checksum, nội dung archive và danh sách dump trước reset.

Reset chỉ tác động 8 database chính thức và Redis DB 0; giữ nguyên migration ledger, DDL, khóa ngoại, CHECK, index và trigger. Các database QA ngoài phạm vi cùng toàn bộ volume được bảo toàn. Backup có dữ liệu nhạy cảm và nằm ngoài Git. Kết quả khôi phục image thực tế, gồm trường hợp phải đóng gói lại, được báo riêng trong tài liệu kiểm tra; không mặc định mọi image ID đều giữ nguyên.

Trong lúc seed, Auth dùng NODE_ENV=test và EMAIL_VERIFICATION_REQUIRED=false; Notification dùng NODE_ENV=test và MAIL_DELIVERY_MODE=disabled, trên chính các cổng hiện có. Giá trị SMTP gốc được giữ trong snapshot riêng tư. Tài khoản seed có trạng thái xác minh/hoạt động rõ ràng và bcrypt cost 10, không tạo token hoặc gửi SMTP.

Lời mời và phân công vẫn qua API cùng thông báo trong ứng dụng. Chế độ disabled trả lỗi rõ và ghi FAILED theo source, không giả thành SENT. Trước khi khôi phục SMTP phải kiểm tra không còn công việc email PENDING/uncertain, không có SMTP SENT và không tồn token reset/xác minh/kích hoạt. Nếu lần chạy dừng sau reset, writer được giữ tắt cho tới khi điều kiện khôi phục an toàn được xác minh.

## 6. Thứ tự và trường hợp

Thứ tự thực hiện: manifest và preflight → dừng writer → xác minh backup → reset theo allowlist → danh tính và ranh giới email → kích hoạt trường, duyệt CLB, membership và các hồ sơ phụ → hồ sơ B/D/A → kỳ đăng ký và hồ sơ C → hết hạn/sweep → duyệt, khóa, bốc thăm, fixture, quy tắc, lịch và trọng tài C → mẫu chuẩn bị → kiểm bất biến → làm sạch backlog → khôi phục runtime → kiểm đăng nhập, quyền và tra cứu công khai.

Giai đoạn này không điều hành trận, tạo biên bản, công nhận kết quả, khiếu nại, kháng nghị hay đính chính. Các điều kiện đó phát sinh trong E2E. Những lỗi backend đã nêu tại mục 17 của baseline không được tự sửa để seed đi qua.

Source: [manifest](../scripts/system-test-data/manifest.cjs), [runtime](../scripts/system-test-data/runtime.cjs), [identity](../scripts/system-test-data/identity.cjs), [registration](../scripts/system-test-data/registration.cjs), [competition](../scripts/system-test-data/competition.cjs), [reset/mail](../scripts/system-test-data/reset.cjs). Seed cũ chỉ chạy khi được gọi rõ ràng; lệnh thống nhất mới không gọi chúng lúc khởi động.

## 7. Ánh xạ đủ 124 ca nghiệp vụ với bộ dữ liệu

${coverage}
`;
 const chosen=["admin01","btc01","btc03","btc04","btc06","btc07","btc11","player001","player181","captain32","captain37","player182","player811","referee01","referee02","referee03","referee07","viewer01","viewer09","viewer10","viewer11","viewer12"];
 const guide=`# SÂN CỎ — Hướng dẫn bộ kiểm thử chính thức

Run ${run}. [Thiết kế](./SYSTEM_TEST_DATA_DESIGN.md) · [Kết quả thực tế](./SYSTEM_TEST_DATA_VERIFICATION.md). Chỉ dùng http://localhost:5173, không frontend cổng khác.

## Tài khoản và mật khẩu

Mật khẩu riêng của bộ kiểm thử và danh sách đầy đủ 960 tài khoản nằm tại [credentials.json](../${privatePath}), trong thư mục đã được loại khỏi Git. Không đưa mật khẩu vào tài liệu commit. Email .test không nhận thư thật. Các tài khoản bị khóa, vô hiệu hóa hoặc chưa xác minh được tạo để kiểm tra thông báo từ chối đăng nhập.

${csvLinks}

${table(["Tài khoản","Vai trò","Phạm vi / mục đích"],chosen.map(k=>{const a=manifest.accounts.find(x=>x.key===k);return[a.email,a.roles.join(", "),`${a.institutionKey||"Toàn hệ thống"}; ${a.accountStatus}, active=${a.isActive}, verified=${a.emailVerified}`];}))}

## Thứ tự kiểm thủ công

1. Guest: xem giải, đội, lịch, BXH và chi tiết trận; không có menu cá nhân. Diễn biến, biên bản và kết quả chưa có dữ liệu vì chưa thi đấu.
2. Admin admin01: quản lý 960 tài khoản, 8 trường và 4 yêu cầu vai trò; kiểm tra tìm kiếm, lọc, phân trang. Admin không được tổ chức giải. viewer01/02 có yêu cầu vai trò chờ xử lý để kiểm thủ công.
3. BTC btc01/btc03/btc05: mở B_RR/B_KO/B_HYBRID, vào “Xét duyệt & chốt danh sách”. Tổng 22 hồ sơ PENDING, mỗi hồ sơ có 18 cầu thủ đã xác nhận. Các bước duyệt, khóa và bốc thăm dành cho người dùng thực hiện sau.
4. Captain captain32: team32 có 4 lời mời ở A_OPEN với các trạng thái ACCEPTED/DECLINED/CANCELLED/PENDING, một yêu cầu rút lời mời đã chấp nhận và một yêu cầu rời CLB đang chờ. Team32 chưa đủ roster để nộp hồ sơ mới. captain37/team37 hoàn toàn chưa đăng ký giải. Nhóm player811..900 hiện tự do; chọn đội cùng trường khi thử gia nhập.
5. Captain nhiều đội: player109 quản lý team07+08, player235 quản lý team14+15, player343 quản lý team20+21. Mỗi người vẫn chỉ có một membership active. Chuyển portal Player/Captain phải giữ đúng phạm vi; quyền quản lý hai đội không tạo membership thứ hai.
6. Hồ sơ phụ A_OPEN: team36 NEEDS_SUPPLEMENT; team41 REJECTED và được phép nộp lại; team45 WITHDRAWN. Dùng riêng từng hồ sơ cho ca tương ứng. Muốn bắt đầu mới có thể chọn team37 hoặc thành viên/tài khoản mới đã được duyệt hợp lệ.
7. Trọng tài: xem C_RR/C_KO/C_HYBRID, so sánh trợ lý/thư ký với trọng tài có FINALIZE. Tổ RR có 2 người, KO có 4 người, hybrid có 1 người. Một số nhánh còn WAITING entrant nên chưa được tác nghiệp; không đổi trạng thái để mở khóa.
8. Email thật: đăng ký tài khoản mới qua màn đăng ký, nhận email và xác minh theo luồng hiện tại. Không sửa email seed .test để thử inbox. Yêu cầu Player/Captain được BTC đúng trường xét duyệt; vai trò trọng tài được cấp theo luồng Admin/BTC hiện có.

## Giải Codex E2E và trận dành riêng

**D_E2E — ${manifest.tournaments.find(t=>t.key==="D_E2E").name}**, do BTC btc06@sanco.test quản lý. Có 4 đội team19/20/21/31 và 72 xác nhận cầu thủ. Hồ sơ dừng ở PENDING; chưa thực hiện E2E.

Lần kiểm thử tiếp theo bắt đầu từ BTC duyệt hồ sơ, rồi khóa roster, bốc thăm, sinh fixture, lập lịch, phân công trọng tài, chuẩn bị đội hình, điều hành đồng hồ, biên bản, kết quả/đội đi tiếp và kết thúc giải. Dự kiến có 5 trận sau khi sinh fixture. Giữ thời lượng 35 phút mỗi hiệp, deadline, thời gian server và cửa sổ 24 giờ; không dùng thay đổi đồng hồ để rút ngắn quy trình.

${e2eDates}

**Giới hạn thời gian đã biết:** có thể xét duyệt các hồ sơ PENDING hiện có, nhưng khóa roster phải chờ kỳ đăng ký thật kết thúc và sweep chuyển giải sang REGISTRATION_CLOSED. ${e2ePeriod?`Hạn kết thúc đang lưu là ${displayTime(e2ePeriod.endDate)}; ngày sớm nhất sau hạn đó là ${e2eAfterClosure}. Ngày bắt đầu khai báo của giải là ${displayDate(e2e.startDate)}.`:"Kỳ đăng ký chưa được khởi tạo nên chưa xác định được ngày sớm nhất có thể khóa."} Mốc ngày bắt đầu giải không bỏ qua điều kiện đóng đăng ký hoặc các bước chuẩn bị thực tế. Không gọi TEST_CLOSE, không sửa ngày giải/kỳ đăng ký để mở khóa.

Lịch, giờ bắt đầu và tiến trình 5 trận phải nằm trong khoảng ngày đã công bố. Mỗi trận giữ 2×35 phút, thời gian nghỉ tối thiểu 60 phút và cửa sổ khiếu nại/kháng nghị 24 giờ theo điều lệ. Vì vậy chưa thể hứa chạy E2E toàn giải ngay trong ngày tạo dữ liệu hoặc trong một phiên liên tục ngắn.

### Trận dành riêng cho kiểm thử email thật

${reservedMatch(manifest,state)}

Giữ nguyên ID trận trên trong mọi bước tự động: không tạo bản nháp tổ trọng tài, không phân công và không công bố phân công trước thao tác của người dùng. BTC của C_RR thêm trọng tài có email thật vào đội ngũ, khai báo chuyên môn sân 7 người và vị trí phù hợp, rồi phân công và công bố qua giao diện hiện có. Email kích hoạt tài khoản và email phân công là hai luồng riêng. Không có bước chấp nhận/từ chối phân công trong backend hiện tại.

Tài khoản trọng tài referee08@sanco.test đến referee12@sanco.test chưa có phân công trong nhóm C, dành cho giải D_E2E ở Prompt tiếp theo. BTC vẫn phải thêm vào đội ngũ của giải, kiểm tra hồ sơ/capability và công bố phân công theo điều kiện thực tế.

Automation E2E tiếp theo phải đọc manifest bảo vệ và gọi [assertE2EMutation](../scripts/system-test-data/automation-policy.cjs) trước mutation, với run ID và tournament ID đúng. Guard từ chối trận email thật, giải ngoài D_E2E và run cũ; đây là kiểm soát ở script, không thay RBAC backend.

### Các trận mẫu đã chuẩn bị

${sampleMatches(manifest,state)}

Đây là ảnh chụp trạng thái từ phản hồi API đã lưu trong lần chạy, không phải cam kết rằng nút bắt đầu trận luôn mở. Đồng hồ vẫn kiểm tra giờ kickoff thực tế, trạng thái giải, hai đội hình và capability của tài khoản. Không thay đổi lịch, deadline hoặc thời gian mô phỏng để bỏ qua gate. Các trận còn lại giữ nguyên phần chuẩn bị chưa thực hiện; nhánh knockout chưa xác định đủ hai đội vẫn chưa được tác nghiệp.

## CLB và giải cụ thể

${table(["Khóa","CLB","Trường","Captain"],manifest.teams.map(t=>[t.key,t.name,manifest.institutions.find(i=>i.key===t.institutionKey).shortName,`${t.captainKey}@sanco.test`]))}

${table(["Giải","ID thật","Trạng thái","BTC"],manifest.tournaments.map(t=>[`${t.key} — ${t.name}`,state.tournaments?.[t.key]?.id,state.tournaments?.[t.key]?.status||"CHƯA KHỞI TẠO",`${t.btcKey}@sanco.test`]))}

## Màn hình có dữ liệu và chưa thể kết luận

Sau khi seed và đối soát thành công, các màn có dữ liệu gồm tài khoản, trường, yêu cầu vai trò, CLB, membership, hồ sơ PENDING của B/D, 18 fixture và lịch C, tổ trọng tài, roster, hồ sơ đội/cầu thủ công khai, thông báo trong ứng dụng và lịch theo phạm vi tài khoản. Mẫu chuẩn bị trận chỉ được xác nhận khi API cùng các gate thực tế đã đạt và được ghi trong bảng trên.

Chỉ phát sinh trong E2E: diễn biến, tỷ số trực tiếp, biên bản, kết quả chính thức, BXH/đội đi tiếp, khiếu nại, kháng nghị, đính chính, kỷ luật, vô địch và kết thúc giải. Trước khi có record, không tuyên bố đã kiểm giao diện có dữ liệu ở các nhánh này.

Các phần dành cho người dùng kiểm thủ công gồm email thật, duyệt vai trò, CLB mới, gia nhập/rời đội, hồ sơ B, bản nháp A và trận dành riêng cho phân công trọng tài. Các giới hạn source vẫn giữ nguyên: chưa có email mời membership riêng hoặc trọng tài chấp nhận/từ chối phân công; chưa hoàn thiện KO hai lượt/aggregate, hybrid redraw và rút đội sau khi xác nhận draw. Không tự sửa các lỗi B01–B15 trong baseline.

## Một lệnh reset/khởi tạo lại

Chỉ chạy khi chủ đích xóa dữ liệu development chính thức: \`powershell -NoProfile -File scripts/test-seeds/Reset-OfficialSystemTestData.ps1 -Execute\`. Mỗi lần phải tạo backup mới và kiểm tra môi trường; phạm vi reset chỉ gồm 8 database chính thức. Không chạy lại sau khi lần hiện tại đã hoàn tất.

Không có -Execute thì chỉ xuất thiết kế. -ResumeRun <run-id> tiếp tục phần chưa xong của một lần chạy, không reset lại. Không commit [thư mục private](../.local-legacy-config/) hoặc [backup official](../backups/official-system-test/).

## Phạm vi được bảo vệ cho automation tiếp theo

${protectedData?`Đã xuất [protected-fixtures.json](../scripts/system-test-data/protected-fixtures.json) từ ID thực tế và run ${run}.`:"Tệp protected-fixtures.json chỉ được xuất sau khi hoàn tất và đối soát dữ liệu, có đủ ID trận thủ công và D_E2E; hiện chưa chứng nhận tệp cho lần chạy này."}

Trước mọi automation tiếp theo phải đọc tệp này, đối chiếu run/ID với dữ liệu hiện hành và chỉ cho phép mutation trong whitelist D_E2E. Từ chối tác động A/B/C hoặc trận email thật nằm trong deniedMatchIds. D_E2E vẫn phải tuân theo thời hạn đóng đăng ký thật và các bước nghiệp vụ còn lại. Đây là quy ước phạm vi cho công cụ kiểm thử, không bổ sung khóa hoặc quyền backend; người dùng vẫn thao tác theo quyền hiện có.

## Danh mục 124 ca và cách tiếp tục kiểm thử

${coverage}
`;
 let verification=`# SÂN CỎ — Kết quả reset/khởi tạo dữ liệu chính thức

Run ${run}. Cập nhật ${new Date().toISOString()}. Trạng thái: **${state.finalStatus||"THIẾT KẾ — CHƯA RESET/SEED"}**. Báo cáo phân biệt dữ liệu đã khởi tạo, kiểm tra API/SQL, kiểm tra giao diện và các nhánh E2E chưa chạy.

## Sao lưu, reset và cấu hình

${table(["Kiểm tra","Kết quả"],[["Preflight",state.resetSafety?.preflightComplete??"CHƯA XÁC MINH"],["Bộ backup hoàn chỉnh",state.resetSafety?.backupComplete??"CHƯA XÁC MINH"],["Reset 8 database chính thức",state.resetSafety?.resetComplete??"CHƯA XÁC MINH"],["Digest schema / migration",state.resetSafety?.schemaDigest||"CHƯA XÁC MINH"],["Số database ngoài phạm vi được giữ lại",state.resetSafety?.outsideOfficialDatabaseCount??"CHƯA XÁC MINH"],["Không còn backlog email chưa xác định",state.resetSafety?.mailDrained??"CHƯA XÁC MINH"],["Khôi phục cấu hình runtime",state.resetSafety?.runtimeConfigurationRestored??"CHƯA XÁC MINH"],["Toàn bộ biến môi trường khớp snapshot gốc",state.resetSafety?.originalRuntimeEnvironmentVerified??"CHƯA XÁC MINH"],["Image ID gốc được giữ nguyên cho mọi service",state.resetSafety?.originalRuntimeImagesVerified??"CHƯA XÁC MINH"],["Nguồn image thực tế đã đối soát theo hồ sơ khôi phục",state.resetSafety?.runtimeImageSourcesVerified??"CHƯA XÁC MINH"],["Ứng dụng chính thức đang chạy",state.resetSafety?.runtimeRunning??"CHƯA XÁC MINH"]])}

${state.resetSafety?.backups?.length?table(["Tệp backup","Bytes","SHA256"],state.resetSafety.backups.map(b=>[b.file,b.bytes,b.sha256])):"Chưa chạy backup. Một archive hợp lệ không chứng minh đã thử khôi phục dữ liệu."}

## Image runtime và quá trình khôi phục

${Object.keys(state.runtimeImageRecovery||{}).length?`Có ${Object.keys(state.runtimeImageRecovery).length} service phải đóng gói lại image từ filesystem của container đã dừng, vì Docker không còn metadata image gốc. Đây là trường hợp khôi phục được ghi nhận riêng: không được mô tả là toàn bộ image ID vẫn giống ban đầu. Việc đối soát đầy đủ biến môi trường và việc xác minh nguồn image là hai kiểm tra độc lập với sự bằng nhau của image ID.

${table(["Service","Image ID gốc","Image ID bảo toàn","Container nguồn","Lý do / bằng chứng"],Object.entries(state.runtimeImageRecovery).map(([name,r])=>[name,r.originalImageId,r.preservedImageId,r.sourceContainerId,`${r.reason||"CHƯA XÁC MINH"}${r.sourceFilesystemDigest?`; filesystem digest nguồn=${r.sourceFilesystemDigest}; digest bảo toàn=${r.preservedFilesystemDigest||"CHƯA XÁC MINH"}`:"; không có cặp filesystem digest độc lập trong state"}`]))}

Các cờ kiểm tra trong bảng trên chỉ phản ánh bằng chứng đã lưu. Không có cặp filesystem digest thì không tự kết luận đã so sánh hash toàn bộ tệp ứng dụng. Không có thay đổi source nghiệp vụ nào được suy ra chỉ từ việc image đã được đóng gói lại.`:"Chưa ghi nhận image được đóng gói lại trong state của lần chạy này. Kết quả khôi phục chỉ được xác nhận khi các cờ runtime tương ứng đã có bằng chứng."}

### Lịch sử lỗi và khôi phục

${failureTrace}

Lỗi của lần thử trước được giữ lại ở đây dù lần chạy tiếp tục thành công. Đọc trạng thái cuối, danh sách stage hoàn thành và các cờ khôi phục để phân biệt lỗi lịch sử với lỗi đang chặn. Kiểm tra archive/list/hash của backup chưa tương đương một lần thử restore.

## Dự kiến và thực tế

${table(["Chỉ tiêu","Dự kiến","Thực tế"],Object.entries(manifest.expected).map(([k,v])=>[k,v,state.verification?.counts?.[k]??"CHƯA XÁC MINH"]))}

${verificationSummary(state)}

Chi tiết bất biến, API, đăng nhập và phân quyền được lưu trong state riêng. Nội dung sau chỉ chứa kết quả kiểm tra, không bao gồm mật khẩu hoặc biến môi trường bí mật.

<details>
<summary>Xem kết quả kiểm tra chi tiết</summary>

\`\`\`json
${JSON.stringify(state.verification||{},null,2)}
\`\`\`

</details>

## Trạng thái giải

${table(["Khóa","Giải","ID","Trạng thái"],manifest.tournaments.map(t=>[t.key,t.name,state.tournaments?.[t.key]?.id,state.tournaments?.[t.key]?.status]))}

## Trận dành riêng và các mẫu chuẩn bị

${reservedMatch(manifest,state)}

${sampleMatches(manifest,state)}

Trận dành riêng phải tiếp tục không có crew cho đến khi người dùng kiểm thử email thật. Mẫu LINEUP_CONFIRMED chứng minh bước nộp/kiểm tra đội hình qua API; không chứng minh đã bắt đầu đồng hồ, diễn biến, công nhận kết quả hoặc hoàn tất giải.

## Bản xuất tra cứu

${csvLinks}

## Bằng chứng và giới hạn

${state.error?`**Lỗi còn lưu trong state:** ${esc(state.error)}

`:""}Stage đã hoàn thành: ${(state.completedStages||[]).join(", ")||"Chưa có"}.

Stage hoàn thành chỉ chứng nhận phần kiểm tra đã thực hiện. Email disabled ghi FAILED rõ ràng, không giả SMTP SENT; chưa kiểm thư đến inbox thật nếu không có bằng chứng riêng. Bước tạo mẫu chưa gọi đồng hồ, ghi sự kiện, biên bản hoặc công nhận kết quả, nên không chứng nhận E2E toàn giải hay giao diện BXH có kết quả.

Kiểm tra API/SQL và đăng nhập không thay cho ảnh chụp hoặc kiểm tra trực quan. Các giới hạn SOURCE ở mục 17 của baseline vẫn giữ nguyên; chuẩn bị fixture không phải nghiệm thu mọi nhánh nghiệp vụ. Backup đã được kiểm archive/list/hash chưa tương đương thử restore. Các database QA ngoài 8 database chính thức không bị xóa và không thuộc dữ liệu seed mới. Không reset lại sau khi hoàn tất.

${modifiedFiles()}
`;
 await fs.mkdir(path.join(root,"docs"),{recursive:true});await Promise.all([fs.writeFile(path.join(root,"docs/SYSTEM_TEST_DATA_DESIGN.md"),design,"utf8"),fs.writeFile(path.join(root,"docs/SYSTEM_TEST_GUIDE.md"),guide,"utf8"),fs.writeFile(path.join(root,"docs/SYSTEM_TEST_DATA_VERIFICATION.md"),verification,"utf8"),...csvExports.map(item=>fs.writeFile(path.join(root,"docs",item.name),item.text,"utf8")),...(protectedData?[fs.writeFile(path.join(root,"scripts/system-test-data/protected-fixtures.json"),JSON.stringify(protectedData,null,2)+"\n","utf8")]:[])]);
}
module.exports={writeDocuments,scenarioCoverage,protectedFixtures};
