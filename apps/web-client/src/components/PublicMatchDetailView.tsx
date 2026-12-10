import { useEffect,useMemo,useRef,useState } from "react";
import { compareMatchEventTiming,eventTimeLabel,matchClockSeconds } from "../../../../packages/shared/src/matchTiming";
import type { FixtureGroupStandings,KnockoutBracketSlot,Match,PublicMatchLiveState,PublicTeamPlayer } from "../api/competition";
import type { Tournament } from "../api/competition";
import { GuestBall } from "./GuestPublicLayout";
import { MatchLineupsView } from "./MatchLineupsView";
import {ProfileLink} from "./ProfileLink";
import "./match-and-inbox-presentation.css";

type Props={match:Match;tournament:Tournament|null;state:PublicMatchLiveState|null;teamNames:Map<string,string>;teamLogos:Map<string,string|null>;players:Map<string,PublicTeamPlayer>;fixtures:{stages:Array<{matches:Match[]}>;bracket:KnockoutBracketSlot[]}|null;standings:FixtureGroupStandings|null;connected:boolean;loading:boolean;error:string;onBack:()=>void;onRetry:()=>void;highlightEventId:string|null};
type Tab="overview"|"timeline"|"lineups"|"statistics"|"competition";
const tabs:Array<[Tab,string]>=[["overview","Tổng quan"],["timeline","Diễn biến"],["lineups","Đội hình"],["statistics","Thống kê"],["competition","BXH / Sơ đồ"]];
const statusLabel:Record<string,string>={UNSCHEDULED:"Chưa xếp lịch",SCHEDULED:"Sắp diễn ra",LINEUP_CONFIRMED:"Đã xác nhận trước trận",IN_PROGRESS:"Đang thi đấu",FINISHED:"Chờ công nhận kết quả",VERIFIED:"Kết quả chính thức",LOCKED:"Đã khóa kết quả",POSTPONED:"Tạm hoãn",CANCELLED:"Đã hủy"};
const phaseLabel:Record<string,string>={FIRST_HALF:"Hiệp 1",HALF_TIME:"Nghỉ giữa hiệp",SECOND_HALF:"Hiệp 2",REGULATION_COMPLETE:"Hết hai hiệp chính",EXTRA_TIME_FIRST_HALF:"Hiệp phụ 1",EXTRA_TIME_HALF_TIME:"Nghỉ hiệp phụ",EXTRA_TIME_SECOND_HALF:"Hiệp phụ 2",EXTRA_TIME_COMPLETE:"Hết hiệp phụ",PENALTIES:"Luân lưu",ENDED:"Kết thúc"};
const eventLabel:Record<string,string>={GOAL:"Bàn thắng",PENALTY_GOAL:"Bàn thắng từ phạt đền",OWN_GOAL:"Phản lưới nhà",YELLOW_CARD:"Thẻ vàng",SECOND_YELLOW_CARD:"Truất quyền do thẻ vàng thứ hai",RED_CARD:"Thẻ đỏ trực tiếp",SUBSTITUTION_IN:"Vào sân",SUBSTITUTION_OUT:"Rời sân",REPLACEMENT_IN:"Bổ sung cầu thủ",INJURY:"Chấn thương",PLAYER_LEAVE:"Rời sân tạm thời",PLAYER_RETURN:"Trở lại sân",INCIDENT:"Sự cố"};
function PublicEventIcon({type}:{type:string}) {
 if (["GOAL","PENALTY_GOAL","OWN_GOAL"].includes(type)) return <GuestBall size={18}/>;
 if (type==="SECOND_YELLOW_CARD") return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="11" height="16" rx="2" fill="#b38300"/><rect x="10" y="7" width="11" height="16" rx="2" fill="#bf342b" stroke="white"/></svg>;
 const card=["YELLOW_CARD","RED_CARD"].includes(type);
 return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">{card?<rect x="6" y="3" width="12" height="18" rx="2" fill={type==="YELLOW_CARD"?"#b38300":"#bf342b"}/>:<path d={type.endsWith("_IN")||type==="PLAYER_RETURN"?"M5 19 19 5M7 5h12v12":type.endsWith("_OUT")||type==="PLAYER_LEAVE"?"M19 5 5 19M5 7v12h12":type==="INJURY"||type==="REPLACEMENT_IN"?"M12 4v16M4 12h16":"M12 10v8M12 6v1"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}</svg>;
}
function identity(id: string | null, names: Map<string,string>, logos: Map<string,string|null>, loading = false) {
 const name = id ? names.get(id) : null;
 if (!id) return <span>Đội chờ xác định</span>;
 if (!name) return <span className="public-match-identity">{loading ? <span className="public-identity-skeleton" role="status">Đang tải tên đội…</span> : "Chưa có tên đội công khai"}</span>;
 const logo = logos.get(id);
 return <ProfileLink kind="teams" id={id} className="public-match-identity">
  {logo ? <img src={logo} alt="" loading="lazy"/> : <span className="public-match-avatar" aria-hidden="true">{name.slice(0,2).toLocaleUpperCase("vi")}</span>}<span>{name}</span>
 </ProfileLink>;
}
function kickoff(value:string|null){if(!value)return "Chưa xếp giờ";const date=new Date(value);return Number.isNaN(date.getTime())?"Chưa xếp giờ":date.toLocaleString("vi-VN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Ho_Chi_Minh"});}
function eventMinute(event:{minute:number|null;addedTimeSeconds?:number|null}){return eventTimeLabel(event);}
function clockTimelineLabel(item:{kind:string;label:string;phase:string|null;nextPhase:string|null}){
 const phase=item.kind.startsWith("START_")?item.nextPhase:item.phase;
 return `${item.label}${phase&&phaseLabel[phase]?` · ${phaseLabel[phase]}`:""}`;
}

export function PublicMatchDetailView(p:Props){
 const [tab,setTab]=useState<Tab>("overview"),[now,setNow]=useState(()=>performance.now()),clockReceivedAt=useRef(performance.now());
 const events=p.state?.events??[],clock=p.state?.clock??null;
 const names = useMemo(() => new Map([...p.teamNames, ...(p.state?.identities?.teams ?? []).map(team => [team.id, team.name] as const)]), [p.teamNames, p.state?.identities]);
 const logos = useMemo(() => new Map([...p.teamLogos, ...(p.state?.identities?.teams ?? []).map(team => [team.id, team.logoUrl] as const)]), [p.teamLogos, p.state?.identities]);
 const publicPlayerNames = useMemo(() => new Map((p.state?.identities?.players ?? []).map(player => [player.id, player.fullName])), [p.state?.identities]);
 const playerIdentity = (id: string) => {
   const name = publicPlayerNames.get(id) || p.players.get(id)?.fullName;
   return name ? <ProfileLink kind="players" id={id}>{name}</ProfileLink> : "Chưa có tên cầu thủ công khai";
 };
 const teamIdentity = (id: string | null) => identity(id, names, logos, p.loading);
 useEffect(()=>{clockReceivedAt.current=performance.now();},[clock?.phase,clock?.elapsedMilliseconds,clock?.elapsedSeconds,clock?.isRunning,clock?.serverNow]);
 useEffect(()=>{const timer=window.setInterval(()=>setNow(performance.now()),1000);return()=>window.clearInterval(timer);},[]);
 const clockDelta=Math.max(0,now-clockReceivedAt.current),elapsed=clock?matchClockSeconds(clock,clockDelta):0;
 const displayedServerNow=clock?.serverNow?Date.parse(clock.serverNow)+clockDelta:Date.now();
 const breakRemaining=clock?.breakEndsAt?Math.max(0,Math.ceil((Date.parse(clock.breakEndsAt)-displayedServerNow)/1000)):0;
 const officialEnd=clock?.periodBaseSeconds!=null&&clock.nominalPeriodSeconds!=null?clock.periodBaseSeconds+clock.nominalPeriodSeconds:null;
 const announcedEnd=officialEnd!=null&&clock?.addedTimeDeclaredAt!=null?officialEnd+(clock.addedTimeSeconds??0):null;
 const interruptionElapsed=clock?.interruptionStartedAtReal?Math.max(clock.interruptionDurationMilliseconds??0,Date.parse(clock.serverRealNow??new Date().toISOString())-Date.parse(clock.interruptionStartedAtReal)+clockDelta):clock?.interruptionDurationMilliseconds??0;
 const liveClockTime=clock?.phase==="HALF_TIME"||clock?.phase==="EXTRA_TIME_HALF_TIME"||clock?.phase==="REGULATION_COMPLETE"&&clock.breakEndsAt?`${String(Math.floor(breakRemaining/60)).padStart(2,"0")}:${String(breakRemaining%60).padStart(2,"0")}`:clock?.phase==="PENALTIES"?"Luân lưu":`${String(Math.floor(elapsed/60)).padStart(2,"0")}:${String(Math.floor(elapsed%60)).padStart(2,"0")}`;
 const livePhase=clock?.phase?phaseLabel[clock.phase]??statusLabel[p.match.status]:statusLabel[p.match.status];
 const liveClockLabel=clock?.phase==="HALF_TIME"||clock?.phase==="EXTRA_TIME_HALF_TIME"?breakRemaining?`Nghỉ giữa hiệp · ${liveClockTime}`:"Hết giờ nghỉ · chờ trọng tài bắt đầu hiệp":clock?.phase==="REGULATION_COMPLETE"&&clock.breakEndsAt?breakRemaining?`Nghỉ trước hiệp phụ · ${liveClockTime}`:"Chờ trọng tài bắt đầu hiệp phụ":clock?.interruption==="PLAY_SUSPENDED"?`${livePhase} · Đang tạm dừng · ${clock.interruptionReason??"Gián đoạn"} · ${Math.floor(interruptionElapsed/60000)}:${String(Math.floor(interruptionElapsed/1000)%60).padStart(2,"0")}`:officialEnd!=null&&elapsed>=officialEnd&&announcedEnd==null?`${livePhase} · Chờ công bố bù giờ`:announcedEnd!=null&&elapsed>=announcedEnd?`${livePhase} · Chờ trọng tài kết thúc hiệp`:announcedEnd!=null&&officialEnd!=null&&elapsed>=officialEnd?`${livePhase} · Bù giờ +${Math.floor((clock?.addedTimeSeconds??0)/60)} · còn ${Math.floor(Math.max(0,announcedEnd-elapsed)/60)}′`:clock?.phase&&["FIRST_HALF","SECOND_HALF","EXTRA_TIME_FIRST_HALF","EXTRA_TIME_SECOND_HALF"].includes(clock.phase)?`${livePhase} · ${Math.floor(elapsed/60)}′`:statusLabel[p.match.status]??"Đang cập nhật";
 const hasPublicMatchData=events.length>0||p.match.status==="IN_PROGRESS";
 const stageScores=(hasPublicMatchData||p.state?.result||p.state?.provisionalResult)?p.state?.stageScores:null;
 const score=p.state?.result?[p.state.result.homeScore+(p.state.result.homeExtraTimeScore??0),p.state.result.awayScore+(p.state.result.awayExtraTimeScore??0)] as const
  :(hasPublicMatchData||p.state?.provisionalResult||p.state?.resultNeedsCorrection||p.match.status==="FINISHED")&&p.state?.stageScores?[p.state.stageScores.total.home,p.state.stageScores.total.away] as const:null;
 const goal=useMemo(()=>[...events].filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL"].includes(e.eventType)).sort(compareMatchEventTiming).at(-1),[events]);
 const currentSlot=p.fixtures?.bracket.find(slot=>slot.matchId===p.match.id)??null;
 const relatedSlots=currentSlot?p.fixtures?.bracket.filter(slot=>slot.roundNumber===currentSlot.roundNumber)??[]:[];
 const currentGroup=p.standings?.groups.find(group=>p.state?.match.groupId===group.groupId)??null;
 const firstBracketRound=p.fixtures?.bracket.length?Math.min(...p.fixtures.bracket.map(slot=>slot.roundNumber)):null;
 const firstBracketSlots=firstBracketRound===null?[]:p.fixtures?.bracket.filter(slot=>slot.roundNumber===firstBracketRound)??[];
 const stats=useMemo(()=>{
  const team=(id:string|null)=>({goals:score?(id===p.match.homeTeamId?score[0]:score[1]):null,
   yellow:hasPublicMatchData?events.filter(e=>e.teamId===id&&["YELLOW_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).length:null,
   red:hasPublicMatchData?events.filter(e=>e.teamId===id&&["RED_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).length:null,
   substitutions:hasPublicMatchData?events.filter(e=>e.teamId===id&&e.eventType==="SUBSTITUTION_IN").length:null});
  return {home:team(p.match.homeTeamId),away:team(p.match.awayTeamId)};
 },[events,score,p.match.homeTeamId,p.match.awayTeamId]);
 const displayStatus = p.state?.result ? "Kết quả chính thức" : p.match.status === "IN_PROGRESS" ? "Tỷ số trên sân · Đang thi đấu"
  : p.state?.resultNeedsCorrection ? "Tỷ số trên sân · Chờ xử lý lại" : p.state?.provisionalResult || p.match.status === "FINISHED"
    ? "Tỷ số trên sân · Chờ công nhận" : p.loading && ["VERIFIED","LOCKED"].includes(p.match.status)
      ? "Đang tải kết quả chính thức" : statusLabel[p.match.status] ?? "Đang cập nhật";
 const orderedEvents=useMemo(()=>[...events].sort(compareMatchEventTiming),[events]);
 return <section className="live-match-detail-page" aria-labelledby="public-match-title">
  <div className="public-match-detail-heading"><button className="button button-secondary" type="button" onClick={p.onBack}>← Quay lại lịch</button><span className={p.connected?"live-connection connected":"live-connection"} role="status">{p.connected?"Đang kết nối cập nhật trực tiếp":"Mất kết nối · đang đối soát dữ liệu"}</span></div>
  {p.error?<div className="message-banner message-error" role="alert">{p.error}<button className="button button-secondary" type="button" onClick={p.onRetry}>Tải lại</button></div>:null}
  {p.loading && !p.state ? <div className="public-detail-pending" role="status">Đang tải đội hình, tỷ số và diễn biến…</div> : <>
  <header className={`live-detail-scoreboard ${p.match.status==="IN_PROGRESS"?"is-live":""}`}>
   <h1 id="public-match-title" className="public-match-competition-title">{p.tournament?.name??"Giải đấu đã công bố"} · {p.match.round??"Trận đấu"}{p.match.leg&&!p.match.round?.split(" · ").some(part=>part.trim()===`Lượt ${p.match.leg}`)?` · Lượt ${p.match.leg}`:""}</h1>
   <div className="live-detail-teams"><div><strong>{teamIdentity(p.match.homeTeamId)}</strong></div><div className="live-detail-result">{score?`${score[0]} – ${score[1]}`:p.match.status==="SCHEDULED"||p.match.status==="LINEUP_CONFIRMED"?"VS":"—"}{p.match.status==="IN_PROGRESS"?<strong className="public-live-clock" aria-label="Đồng hồ thi đấu">{liveClockTime}</strong>:null}<small>{displayStatus}</small>{p.match.status==="IN_PROGRESS"?<b className="public-live-badge">{liveClockLabel}</b>:null}{p.state?.result?.homePenaltyScore != null && p.state.result.awayPenaltyScore != null && <small>Luân lưu {p.state.result.homePenaltyScore} – {p.state.result.awayPenaltyScore}</small>}</div><div><strong>{teamIdentity(p.match.awayTeamId)}</strong></div></div>
   <p>{kickoff(p.match.matchDate)} · {p.match.venue??"Chưa cập nhật sân"}</p>
   {goal?<p className="live-last-goal"><GuestBall size={18}/> {goal.playerId ? playerIdentity(goal.playerId) : eventLabel[goal.eventType]??"Bàn thắng"} · {eventMinute(goal)}′</p>:null}
   {clock?.actualStartedAt?<small>Giờ bắt đầu thực tế: {kickoff(clock.actualStartedAt)}</small>:null}
  </header>
  {p.state?.provisionalResult?<p className="live-provisional-note">Kết quả trên sân đang chờ công nhận chính thức; chưa tính vào BXH.</p>:null}
  {p.state?.resultNeedsCorrection?<p className="live-provisional-note">Kết quả chưa được công nhận và đang chờ xử lý lại; không được tính vào BXH hoặc xác định đội đi tiếp.</p>:null}
  {p.match.status==="POSTPONED"?<p className="live-provisional-note">Trận đã tạm hoãn theo quyết định của BTC.</p>:null}
  {p.match.status==="CANCELLED"?<p className="live-provisional-note">Trận đã bị hủy. Thông tin kết quả chỉ hiển thị nếu có quyết định chính thức.</p>:null}
  <nav className="public-match-detail-tabs" role="tablist" aria-label="Thông tin trận đấu">{tabs.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={tab===id} aria-controls={`match-tab-${id}`} id={`match-tab-button-${id}`} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  <div className="public-match-tab-panel" id={`match-tab-${tab}`} role="tabpanel" aria-labelledby={`match-tab-button-${tab}`}>
   {tab==="overview"?<div className="public-match-overview-grid"><article><span className="eyebrow">THÔNG TIN TRẬN</span><h3>{p.match.stage==="GROUP"?"Vòng bảng":p.match.stage==="KNOCKOUT"?"Vòng loại trực tiếp":"Trận đấu"}</h3><p><b>Giải đấu:</b> {p.tournament?.name??"Giải đấu đã công bố"}</p><p><b>Vòng / bảng:</b> {p.match.round??"Đang cập nhật"}</p><p><b>Thời gian:</b> {kickoff(p.match.matchDate)}</p><p><b>Sân:</b> {p.match.venue??"Chưa cập nhật"}</p><p><b>Trạng thái:</b> {displayStatus}</p></article><article><span className="eyebrow">KẾT QUẢ THEO GIAI ĐOẠN</span><h3>{p.state?.result?"Kết quả chính thức":p.state?.provisionalResult?"Kết quả trên sân":p.state?.resultNeedsCorrection?"Kết quả cần xử lý lại":p.match.status==="IN_PROGRESS"?"Tỷ số trực tiếp":"Chưa có kết quả"}</h3>{stageScores?<><p>Hai hiệp chính: {stageScores.regulation.home} – {stageScores.regulation.away}</p>{stageScores.extraStarted?<p>Hiệp phụ: {stageScores.extraTime.home} – {stageScores.extraTime.away}</p>:null}{p.state?.shootout?<p>Luân lưu: {p.state.shootout.score.home} – {p.state.shootout.score.away}</p>:null}</>:<p>{p.match.status==="SCHEDULED"||p.match.status==="LINEUP_CONFIRMED"?"Trận chưa diễn ra.":"Trận chưa có diễn biến công khai."}</p>}{p.state?.clock?.interruption?<p>Trạng thái đồng hồ: {p.state.clock.interruption==="POSTPONED"?"Tạm hoãn":p.state.clock.interruption==="CANCELLED"?"Đã hủy":"Tạm dừng"}</p>:null}</article><article className="public-match-overview-highlights"><span className="eyebrow">DIỄN BIẾN NỔI BẬT</span><h3>{events.filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL","RED_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).length?"Sự kiện đáng chú ý":"Chưa có sự kiện nổi bật"}</h3>{events.filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL","RED_CARD","SECOND_YELLOW_CARD"].includes(e.eventType)).slice(-4).reverse().map(e=><p key={e.id}><PublicEventIcon type={e.eventType}/> {eventLabel[e.eventType]??"Diễn biến trận"} · {eventMinute(e)}′ · {e.playerId ? playerIdentity(e.playerId) : teamIdentity(e.teamId)}</p>)}{p.state?.clockTimeline.length?<small>{p.state.clockTimeline.at(-1)?.label}</small>:null}</article></div>:null}
   {tab==="timeline"&&<section className="public-match-timeline-display" aria-label="Diễn biến theo thời gian">
    {orderedEvents.length>0?<ol className="public-event-list">{orderedEvents.map(event=>{
     const side=event.teamId&&event.teamId===p.match.homeTeamId?"home":event.teamId&&event.teamId===p.match.awayTeamId?"away":null;
     return <li key={event.id} className={p.highlightEventId===event.id?"is-new-event":""}>
      <span className="public-event-minute">{eventMinute(event)}′</span>
      <span className="public-event-symbol" aria-hidden="true"><PublicEventIcon type={event.eventType}/></span>
      <div className="public-event-content">
       <strong>{eventLabel[event.eventType]??"Diễn biến trận"}</strong>
       {event.playerId&&<span>{playerIdentity(event.playerId)}</span>}
       {event.relatedPlayerId&&<small>Cầu thủ liên quan: {playerIdentity(event.relatedPlayerId)}</small>}
       {event.description&&<small>{event.description}</small>}
      </div>
      {event.teamId&&<div className="public-event-team" data-side={side}>{teamIdentity(event.teamId)}</div>}
     </li>;
    })}</ol>:<p className="public-event-empty" role="status">{p.loading?"Đang tải diễn biến…":p.error?"Chưa tải được diễn biến.":"Chưa ghi nhận diễn biến trận đấu."}</p>}
    <details className="public-event-milestones">
     <summary>Mốc trận đấu{p.state?.clockTimeline.length?` (${p.state.clockTimeline.length})`:""}</summary>
     {p.state?.clockTimeline.length?<ol>{p.state.clockTimeline.map(item=><li key={item.id}><time dateTime={item.occurredAt}>{new Date(item.occurredAt).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Ho_Chi_Minh"})}</time><span>{clockTimelineLabel(item)}</span></li>)}</ol>:<p>Chưa ghi nhận mốc thi đấu.</p>}
    </details>
   </section>}
   {tab==="lineups"?<MatchLineupsView matchId={p.match.id} homeTeamId={p.match.homeTeamId} awayTeamId={p.match.awayTeamId} lineups={p.state?.lineups??[]} events={events} players={p.players} teamNames={names} teamLogos={logos} loading={p.loading} error={Boolean(p.error)}/>:null}
   {tab==="statistics"?<div className="public-match-statistics"><h3>Thống kê từ sự kiện đã công khai</h3><p>Chỉ số dưới đây phản ánh sự kiện được ghi nhận; phần mềm không suy diễn thống kê chưa thu thập.</p><table><thead><tr><th>Chỉ số</th><th>{teamNameForEvent(p.match.homeTeamId,names)}</th><th>{teamNameForEvent(p.match.awayTeamId,names)}</th></tr></thead><tbody>{([["Bàn thắng",stats.home.goals,stats.away.goals],["Thẻ vàng",stats.home.yellow,stats.away.yellow],["Thẻ đỏ / truất quyền",stats.home.red,stats.away.red],["Thay người",stats.home.substitutions,stats.away.substitutions]] as const).map(([label,home,away])=><tr key={label}><th>{label}</th><td>{home===null?(label==="Bàn thắng"?"Chưa có kết quả":"Chưa ghi nhận sự kiện"):home}</td><td>{away===null?(label==="Bàn thắng"?"Chưa có kết quả":"Chưa ghi nhận sự kiện"):away}</td></tr>)}</tbody></table>{p.state?.shootout?<div className="public-match-shootout"><h4>Loạt luân lưu · thống kê riêng</h4><strong>{p.state.shootout.score.home} – {p.state.shootout.score.away}</strong><ol>{p.state.shootout.attempts.map(a=><li key={a.id}>{teamNameForEvent(a.teamId,names)} · {playerIdentity(a.playerId)} · lượt {a.turn}: {a.scored?"Thành công":"Không thành công"}</li>)}</ol></div>:null}</div>:null}
   {tab==="competition"?<div className="public-match-competition">{p.match.stage==="GROUP"?<><h3>Bảng xếp hạng chính thức</h3>{currentGroup?<><h4>{currentGroup.name}</h4><p>{currentGroup.complete?"Bảng đã hoàn tất":"Chỉ tính kết quả đã được công nhận chính thức."}</p><div className="public-standing-wrap"><table><thead><tr><th>Hạng</th><th>Đội</th><th>Tr</th><th>T</th><th>H</th><th>B</th><th>BT</th><th>BB</th><th>HS</th><th>Điểm</th></tr></thead><tbody>{currentGroup.standings.map(row=><tr key={row.teamId}><td>{row.groupRank>0?row.groupRank:"—"}</td><td>{teamIdentity(row.teamId)}</td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.goalsFor}</td><td>{row.goalsAgainst}</td><td>{row.goalDifference}</td><td>{row.points}</td></tr>)}</tbody></table></div><small>Chưa tính tỷ số trên sân.</small></>:<p>Bảng xếp hạng chính thức chưa sẵn sàng.</p>}{p.tournament?.competitionFormat==="GROUP_AND_KNOCKOUT"?<section className="public-hybrid-bracket"><h3>Nhánh loại trực tiếp</h3>{firstBracketSlots.length?<div className="public-match-related-bracket">{firstBracketSlots.map(slot=><article key={slot.id}><strong>Vòng {slot.roundNumber} · vị trí {slot.position}</strong><p>{teamNameForEvent(slot.homeTeamId,names)} <b>vs</b> {teamNameForEvent(slot.awayTeamId,names)}</p><small>{slot.status==="BYE"?"Suất BYE":slot.winnerTeamId&&slot.status==="COMPLETED"?`Đội đi tiếp: ${teamNameForEvent(slot.winnerTeamId,names)}`:"Chờ kết quả vòng bảng chính thức"}</small></article>)}</div>:<p>Nhánh loại trực tiếp chưa được công bố.</p>}</section>:null}</>:<><h3>Sơ đồ thi đấu</h3>{currentSlot?<><p>{currentSlot.slotType==="THIRD_PLACE"?"Trận tranh hạng ba":"Trận trong nhánh loại trực tiếp"} · Vòng {currentSlot.roundNumber}</p><div className="public-match-related-bracket">{relatedSlots.map(slot=><article key={slot.id} className={slot.matchId===p.match.id?"current":""}><strong>{slot.slotType==="THIRD_PLACE"?"Tranh hạng ba":`Vị trí ${slot.position}`}</strong><p>{teamNameForEvent(slot.homeTeamId,names)} <b>vs</b> {teamNameForEvent(slot.awayTeamId,names)}</p>{slot.matchId===p.match.id?<span>Trận đang xem</span>:null}{slot.winnerTeamId&&slot.status==="COMPLETED"?<small>Đội đi tiếp: {teamNameForEvent(slot.winnerTeamId,names)}</small>:<small>{slot.status==="BYE"?"Suất BYE":"Đội đi tiếp chờ kết quả chính thức"}</small>}</article>)}</div></>:<p>Sơ đồ loại trực tiếp chưa được công bố.</p>}</>}</div>:null}
  </div>
  </>}
 </section>;
}
function teamNameForEvent(id:string|null,names:Map<string,string>){return id?names.get(id)??"Chưa có tên đội công khai":"Đội chờ xác định";}
