import type { ReactNode } from "react";
import {ProfileLink} from './ProfileLink';
import type { Match } from "../api/competition";
import "./match-and-inbox-presentation.css";

/** Shared read-only match identity/layout. Actor-specific status and permitted actions are slots. */
export function ScheduleMatchRow({match,round,next,ownedTeam,teamNames,teamLogos,homeSource,awaySource,score,penalties,isLive,onOpenMatch,state,actions,variant="personal"}:{
  match:Match;round:string;next?:boolean;ownedTeam?:string;teamNames:Map<string,string>;teamLogos:Map<string,string|null>;
  homeSource?:string;awaySource?:string;score:readonly number[]|null;penalties?:readonly number[]|null;isLive?:boolean;
  onOpenMatch:(id:string)=>void;state:ReactNode;actions:ReactNode;variant?:"public"|"personal";
}){
  const name=(id:string|null,source?:string)=>id?teamNames.get(id)??"Đang cập nhật tên đội":source??"Đội chờ xác định";
  const identity=(id:string|null,source?:string)=>{
    const label=name(id,source);
    const logo=id?teamLogos.get(id):null;
    return id&&teamNames.has(id) ? <ProfileLink kind="teams" id={id} className="schedule-display-identity">
      {logo?<img src={logo} alt="" loading="lazy"/>:<span className="schedule-display-monogram" aria-hidden="true">{label.split(/\s+/).slice(0,2).map(word=>word[0]).join("")}</span>}
      <span>{label}</span>
    </ProfileLink> : <span>{label}</span>;
  };
  const kickoff=match.matchDate?new Date(match.matchDate).toLocaleString("vi-VN",{
    ...(variant==="personal"?{dateStyle:"medium",timeStyle:"short"} as const:{hour:"2-digit",minute:"2-digit"} as const),
    timeZone:"Asia/Ho_Chi_Minh",
  }):null;
  const scoreClass=`schedule-display-score${isLive?" is-live":""}`;
  const scoreContent=<><b>{score?score.join(" – "):"—"}</b>{penalties&&<small>Luân lưu {penalties.join(" – ")}</small>}</>;
  return <article className={`squad-fixture-item schedule-display-row ${variant==="public"?"public-schedule-fixture":"captain-match-row"}${next?" is-next":""}`} data-match-id={match.id}>
    <div className="schedule-display-meta">
      <strong>{round}</strong>
      {kickoff?<time dateTime={match.matchDate!}>{kickoff}</time>:<span>Chưa xếp giờ</span>}
      <span>{match.venue||"Chưa xếp sân"}</span>
      {next&&<small className="captain-next-label">Trận tiếp theo</small>}
    </div>
    <div className="schedule-display-teams">
      <div className={match.homeTeamId===ownedTeam?"is-owned-team":""}>{identity(match.homeTeamId,homeSource)}</div>
      <div className={match.awayTeamId===ownedTeam?"is-owned-team":""}>{identity(match.awayTeamId,awaySource)}</div>
    </div>
    {variant==="public"?<div className={scoreClass}>{scoreContent}</div>:<button type="button" className={scoreClass} onClick={()=>onOpenMatch(match.id)}
      aria-label={`Chi tiết ${name(match.homeTeamId,homeSource)} gặp ${name(match.awayTeamId,awaySource)}${score?`, tỷ số ${score.join(" – ")}`:""}`}>
      {scoreContent}
    </button>}
    <div className="schedule-display-state">{state}</div>
    <div className="schedule-display-actions">{actions}</div>
  </article>;
}
