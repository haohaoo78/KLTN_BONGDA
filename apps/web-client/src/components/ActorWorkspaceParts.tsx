import { useId } from "react";
import type { Tournament } from "../api/competition";

export function ActorTabs<T extends string>({label,value,items,onChange}:{label:string;value:T;items:ReadonlyArray<readonly[T,string]>;onChange:(value:T)=>void}) {
  const id=useId();
  return <nav className="actor-tabs" role="tablist" aria-label={label}>{items.map(([key,text])=><button key={key} id={`${id}-${key}`} type="button" role="tab" aria-selected={value===key} tabIndex={value===key?0:-1} onClick={()=>onChange(key)} onKeyDown={event=>{const index=items.findIndex(([item])=>item===key);const next=event.key==="ArrowRight"?(index+1)%items.length:event.key==="ArrowLeft"?(index+items.length-1)%items.length:event.key==="Home"?0:event.key==="End"?items.length-1:-1;if(next>=0){event.preventDefault();onChange(items[next][0]);document.getElementById(`${id}-${items[next][0]}`)?.focus();}}}>{text}</button>)}</nav>;
}

export const actorTournamentStatus:Record<string,string>={DRAFT:"Bản nháp",OPEN_REGISTRATION:"Mở đăng ký",REGISTRATION_CLOSED:"Đã đóng đăng ký",ROSTER_LOCKED:"Đã chốt danh sách",PREPARING:"Chuẩn bị thi đấu",IN_PROGRESS:"Đang thi đấu",PAUSED:"Tạm dừng",COMPLETED:"Đã kết thúc",CANCELLED:"Đã hủy"};

/** Human-readable guidance from existing states only; never authorizes a mutation. */
export function participationGuidance(registration?:string|null,invitation?:string|null,tournament?:string|null) {
  if(invitation==="PENDING")return{title:"Chờ phản hồi lời mời",action:"Mở Lời mời & yêu cầu để đồng ý hoặc từ chối trước thời hạn.",waiting:"Cầu thủ"};
  if(invitation&&!["ACCEPTED","PENDING"].includes(invitation))return{title:invitation==="WITHDRAWN"?"Đã rút xác nhận":"Lời mời không còn hiệu lực",action:"Xem lý do và lịch sử lời mời. Không suy ra tư cách thi đấu từ lời mời đã kết thúc.",waiting:"Không có phản hồi đang chờ"};
  if(registration==="WITHDRAWN"||registration==="REJECTED"||registration==="APPROVAL_REVOKED")return{title:registration==="WITHDRAWN"?"Đội đã rút hồ sơ":registration==="REJECTED"?"Hồ sơ bị từ chối":"Phê duyệt đã bị thu hồi",action:"Xem phản hồi và lịch sử hồ sơ; chỉ thực hiện thao tác được mở trong hồ sơ hiện tại.",waiting:"Theo phản hồi của Ban tổ chức"};
  if(["REVISION_REQUIRED","NEEDS_SUPPLEMENT","CONFLICT_ADJUSTMENT_REQUIRED"].includes(registration??""))return{title:"Hồ sơ cần điều chỉnh",action:"Đội trưởng kiểm tra phản hồi, cầu thủ liên quan và thời hạn bổ sung trong hồ sơ đăng ký.",waiting:"Đội trưởng"};
  if(registration==="PENDING"||registration==="WAITLIST")return{title:registration==="WAITLIST"?"Đội đang chờ suất":"Hồ sơ đang xét duyệt",action:"Theo dõi phản hồi của BTC. Xác nhận lời mời chưa đồng nghĩa được thi đấu.",waiting:"Ban tổ chức"};
  if(registration==="APPROVED")return{title:tournament==="COMPLETED"?"Giải đã kết thúc":tournament==="IN_PROGRESS"?"Đội đang tham gia giải":"Hồ sơ đội đã được duyệt",action:"Đối chiếu roster chính thức và lịch đã công bố; đội hình từng trận do đội trưởng chuẩn bị riêng.",waiting:tournament==="COMPLETED"?"Không có công việc suy ra từ trạng thái này":"Theo lịch và thông báo của giải"};
  return{title:invitation==="ACCEPTED"?"Đã xác nhận lời mời":"Chuẩn bị hồ sơ",action:"Đội trưởng chọn cầu thủ, theo dõi xác nhận và nộp hồ sơ khi đủ điều kiện trong chức năng quản lý roster.",waiting:"Đội trưởng và cầu thủ"};
}

export function ParticipationProgress({tournament,registration,invitation,rosterKnown,drawKnown,scheduleKnown}:{tournament?:Tournament|null;registration?:string|null;invitation?:string|null;rosterKnown?:boolean;drawKnown?:boolean;scheduleKnown?:boolean}) {
  const guidance=participationGuidance(registration,invitation,tournament?.status);
  const facts=[
    ["Hồ sơ",registration?"Đã có hồ sơ đăng ký":"Xem hồ sơ / bản nháp"],
    ["Xác nhận cầu thủ",invitation==="ACCEPTED"?"Bạn đã xác nhận":invitation==="PENDING"?"Chờ bạn phản hồi":"Xem danh sách xác nhận"],
    ["Nộp & xét duyệt",registration==="APPROVED"?"BTC đã duyệt":registration==="PENDING"?"Chờ BTC xét duyệt":guidance.title],
    ["Danh sách chính thức", invitation
      ? rosterKnown === true ? "Bạn có tên trong danh sách chính thức" : rosterKnown === false ? "Bạn chưa có tên trong danh sách chính thức" : "Chưa xác minh được"
      : rosterKnown === true ? "Đã có danh sách" : rosterKnown === false ? "Chưa có danh sách" : "Xem danh sách và tình trạng chốt"],
    ["Bốc thăm",drawKnown===true?"Đã công bố":drawKnown===false?"Chưa có kết quả công bố":"Xem dữ liệu công bố"],
    ["Lịch thi đấu",scheduleKnown===true?"Có lịch đã công bố":scheduleKnown===false?"Chưa có lịch công bố":"Xem lịch của đội"],
    ["Thi đấu & kết thúc",actorTournamentStatus[tournament?.status??""]??"Chưa tải được tiến độ giải"],
  ];
  return <section className="participation-progress" aria-label="Tiến trình tham gia"><div className="actor-next-action"><strong>{guidance.title}</strong><p>{guidance.action}</p><small>Bên cần xử lý / theo dõi: {guidance.waiting}</small></div><dl>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}
