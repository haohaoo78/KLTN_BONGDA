import type { ReactNode } from "react";
import {ProfileLink} from './ProfileLink';
import type { Match } from "../api/competition";

/** Shared read-only match identity/layout. Actor-specific status and permitted actions are slots. */
export function ScheduleMatchRow({match,round,next,ownedTeam,teamNames,teamLogos,homeSource,awaySource,score,penalties,isLive,onOpenMatch,state,actions}:{
  match:Match;round:string;next?:boolean;ownedTeam?:string;teamNames:Map<string,string>;teamLogos:Map<string,string|null>;
  homeSource?:string;awaySource?:string;score:readonly number[]|null;penalties?:readonly number[]|null;isLive?:boolean;
  onOpenMatch:(id:string)=>void;state:ReactNode;actions:ReactNode;
}){
  const name=(id:string|null)=>id?teamNames.get(id)??"Đang cập nhật thông tin đội":"Chưa xác định";
  const identity=(id:string|null,source?:string)=>id?<ProfileLink kind="teams" id={id} className="live-team-identity">{teamLogos.get(id)?<img src={teamLogos.get(id)!} alt="" loading="lazy"/>:<i className="captain-team-monogram" aria-hidden="true">{name(id).split(/\s+/).slice(0,2).map(word=>word[0]).join("")}</i>}<span>{name(id)}</span></ProfileLink>:source??"Chưa xác định đối thủ";
  return <article className={`captain-match-row squad-fixture-item${next?" is-next":""}`} data-match-id={match.id}>
    <div className="captain-match-meta"><strong>{round}</strong>{next?<small className="captain-next-label">Trận tiếp theo</small>:null}<time>{match.matchDate?new Date(match.matchDate).toLocaleString("vi-VN",{dateStyle:"medium",timeStyle:"short"}):"Chưa công bố lịch"}</time><small>{match.venue??"Chưa công bố sân"}</small></div>
    <div className="captain-match-teams">
      <span className={match.homeTeamId===ownedTeam?"is-owned-team":""}>{identity(match.homeTeamId,homeSource)}</span>
      <button type="button" style={{background:'none',border:0,cursor:'pointer'}} className={`captain-match-score${isLive?" is-live":""}`} onClick={()=>onOpenMatch(match.id)} aria-label={`Chi tiết ${name(match.homeTeamId)} gặp ${name(match.awayTeamId)}`}><b>{score?`${score[0]} – ${score[1]}`:match.matchDate?new Date(match.matchDate).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}):"VS"}</b>{penalties?<small>Luân lưu {penalties[0]}–{penalties[1]}</small>:null}</button>
      <span className={match.awayTeamId===ownedTeam?"is-owned-team":""}>{identity(match.awayTeamId,awaySource)}</span>
    </div>
    <div className="captain-match-state">{state}</div><div className="captain-match-action">{actions}</div>
  </article>;
}
