import type { PublicMatchLiveState } from "../api/competition";

export const participationLabels={UNKNOWN:"Chưa xác định đội hình",SELECTED:"Có tên trong danh sách thi đấu",STARTER:"Xuất phát",BENCH:"Dự bị",NOT_SELECTED:"Không có tên trong danh sách",PLAYED:"Đã tham gia thi đấu",UNUSED:"Dự bị không vào sân",SUSPENDED:"Bị treo giò"};
export type ParticipationFilter=""|keyof typeof participationLabels;
export function playerMatchParticipation(state:PublicMatchLiveState|null,teamId:string,playerId:string,suspension:boolean|null){
  const own=state?.lineups.filter(row=>row.teamId===teamId)??[],entry=own.find(row=>row.playerId===playerId);
  const events=state?.events.filter(event=>event.teamId===teamId&&event.playerId===playerId)??[];
  const started=Boolean(state?.clock?.actualStartedAt);
  const ended=Boolean(state&&["FINISHED","VERIFIED","LOCKED"].includes(state.match.status));
  // A starter counts only with an actual kickoff; a substitute needs an explicit entry event.
  const entered=events.some(event=>["SUBSTITUTION_IN","REPLACEMENT_IN"].includes(event.eventType));
  const played=Boolean(entry&&((entry.isStarting&&started)||entered));
  const selected=Boolean(entry)&&suspension===false;
  const unused=Boolean(entry&&!entry.isStarting&&ended&&started&&!entered&&suspension===false);
  const flags={UNKNOWN:!own.length,SELECTED:selected,STARTER:selected&&Boolean(entry?.isStarting),BENCH:selected&&!entry?.isStarting,NOT_SELECTED:own.length>0&&!entry,PLAYED:played,UNUSED:unused,SUSPENDED:suspension===true};
  const label=suspension===true?"Không được thi đấu – Treo giò trận này":played?entry?.isStarting?"Đá chính · Đã tham gia thi đấu":"Dự bị vào sân · Đã tham gia thi đấu":unused?"Dự bị không vào sân":!own.length?"Chưa xác định đội hình thi đấu":!entry?"Không có tên trong danh sách hiện tại":suspension===null?"Có tên trong danh sách · Chưa xác minh điều kiện thi đấu":entry.isStarting?"Được chọn xuất phát":"Được chọn dự bị";
  return {entry,flags,label,played,selected,unused,events,goals:events.filter(e=>["GOAL","PENALTY_GOAL"].includes(e.eventType)).length,yellow:events.filter(e=>["YELLOW_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).length,red:events.filter(e=>["RED_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).length};
}
export function matchesParticipation(view:ReturnType<typeof playerMatchParticipation>,filter:ParticipationFilter){return !filter||view.flags[filter];}
export const playerPositionLabel=(position:string|null|undefined)=>({GK:"Thủ môn",GOALKEEPER:"Thủ môn",DEF:"Hậu vệ",DF:"Hậu vệ",MID:"Tiền vệ",MF:"Tiền vệ",FWD:"Tiền đạo",FW:"Tiền đạo"}[position??""]??position??"Chưa đăng ký");
