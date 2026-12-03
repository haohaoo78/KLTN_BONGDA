import { useEffect,useMemo,useState } from "react";
import { getMyTeamTournamentRegistrations, getTournament, type Team,type Tournament } from "../api/competition";
import { LiveMatchCenterPanel } from "./LiveMatchCenterPanel";

/** Selects the existing personal scope; publication and squad actions stay in LiveMatchCenterPanel. */
export function TeamSchedulePanel({teams,tournaments,teamNames,scopeTeamId="",onOpenMatch}:{teams:Team[];tournaments:Tournament[];teamNames:Map<string,string>;scopeTeamId?:string;onOpenMatch?:(id:string)=>void}) {
 const[teamId,setTeamId]=useState(scopeTeamId),[tournamentId,setTournamentId]=useState(""),[pairs,setPairs]=useState<Array<{teamId:string;tournamentId:string}>>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 const[registeredTournaments,setRegisteredTournaments]=useState<Tournament[]>([]);
 useEffect(()=>{setTeamId(scopeTeamId);setTournamentId("");},[scopeTeamId]);
 useEffect(()=>{let active=true;setLoading(true);setError("");getMyTeamTournamentRegistrations().then(async result=>{const related=await Promise.all([...new Set(result.registrations.map(row=>row.tournamentId))].map(id=>getTournament(id).then(row=>row.tournament)));if(active){setPairs(result.registrations.map(row=>({teamId:row.teamId,tournamentId:row.tournamentId})));setRegisteredTournaments(related);}}).catch(()=>{if(active)setError("Chưa tải được các giải liên quan đến đội. Hãy thử lại.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[revision]);
 const selectedTeamId=teams.some(team=>team.id===teamId)?teamId:teams[0]?.id??"";
 const scopedTeams=useMemo(()=>teams.filter(team=>team.id===selectedTeamId),[teams,selectedTeamId]);
 const related=useMemo(()=>{const ids=new Set(scopedTeams.map(team=>team.id));const idsForTeams=new Set(pairs.filter(pair=>ids.has(pair.teamId)).map(pair=>pair.tournamentId));return [...new Map([...tournaments,...registeredTournaments].map(t=>[t.id,t])).values()].filter(t=>idsForTeams.has(t.id));},[pairs,scopedTeams,tournaments,registeredTournaments]);
 const selectedTournamentId=related.some(t=>t.id===tournamentId)?tournamentId:related[0]?.id??"";
 const visible=useMemo(()=>related.filter(t=>t.id===selectedTournamentId),[related,selectedTournamentId]);
 const ids=useMemo(()=>scopedTeams.map(team=>team.id),[scopedTeams]);
 return <section className="team-personal-schedule"><div className="actor-filter-bar"><label className="field">Đội bóng quản lý<select value={selectedTeamId} onChange={event=>{setTeamId(event.target.value);setTournamentId("");}}>{!teams.length?<option value="">Chưa có đội quản lý</option>:null}{teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="field">Giải đấu tham gia<select value={selectedTournamentId} onChange={event=>setTournamentId(event.target.value)}>{!related.length?<option value="">Đội chưa tham gia giải</option>:null}{related.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label></div>{loading?<p role="status">Đang tải phạm vi lịch của đội…</p>:error?<div role="alert" className="message-banner message-error">{error}<button type="button" className="button-secondary" onClick={()=>setRevision(value=>value+1)}>Thử lại</button></div>:<LiveMatchCenterPanel showSquadPreparation tournaments={visible} teamNames={teamNames} scopeTeamIds={ids} captainTeamIds={ids} returnPath="/team?section=myTeamMatches" onOpenMatch={onOpenMatch}/>}</section>;
}
