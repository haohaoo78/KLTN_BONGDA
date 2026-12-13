import { RefereeEventTimeline } from "./RefereeEventTimeline";
import { RefereeIncidentCases } from './RefereeIncidentCases';
import { RefereeCorrectionHistory } from './RefereeCorrectionHistory';
import { RefereeProfessionalCorrectionFields,RefereeReportCorrectionFields } from './RefereeProfessionalCorrectionFields';
import type {MatchEventCorrection,MatchLineupCorrection,MatchReportCorrection} from '../../api/competition';
import { RefereeTeamPanel, RefereePlayerPicker, EventIcon } from "./RefereeTeamPanel";
import { eventAvailable, eventPlayers, eventForPlayer, pendingReplacements, structuredIncidentDescription, structuredIncidentLabels, type EventType, type StructuredIncidentType } from "./refereeEventPresentation";
import "./referee-operation.css";
import {RefereeShootoutPanel} from './RefereeShootoutPanel';
import { RefereeAfterMatchPanel } from './RefereeAfterMatchPanel';
import {MatchDemoTimePanel} from './MatchDemoTimePanel';
import {matchStageScores} from '../../../../../packages/shared/src/matchOutcome';
import {projectMatchPlayers} from "../../../../../packages/shared/src/matchEventState";
import { RefereePreparationPanel } from "./RefereePreparationPanel";
import { useEffect, useRef, useState } from "react";
import {clockElapsedMilliseconds,matchClockSeconds,periodTiming,compareMatchEventTiming,eventTimeLabel,CLOCK_INTERRUPTION_REASONS,type MatchClockPhase,type MatchClockActionOptions} from "../../../../../packages/shared/src/matchTiming";
import {ApiError} from "../../api/client";
import type { RefereeMatchContext } from "../../api/refereePortal";
import { applyMatchClockAction, createMatchEvent, correctMatchEvent, voidMatchEvent, updateRefereeMatchStatus, recordMatchResult, submitMatchReport, createResultCorrectionRequest, type MatchClockAction, type MatchEvent } from "../../api/competition";
import { Modal } from "../Modal";
import { useDialog } from "../DialogProvider";
import { RefereeBreadcrumb, RefereeCrewCard, RefereeLineups, RefereeRulesCard } from "./RefereeMatchDetailPage";
import { dateLabel, timeLabel, eventLabels, phaseLabels, RefereeLink, StatusBadge, TeamMark, EmptyState } from "./RefereeShared";
import { refereePaths } from "./refereeRoutes";
import { canRecordEvents, canRecordAdministrativeEvent, canReportMatchIncident, clockActions, clockActionLabels, clockActionLabel, clockSeconds, currentEventTiming, correctionUnavailableReason, defaultOperationStage, refereeError, scoreFromEvents } from "./refereeOperation";

export function RefereeTimeline(props: Parameters<typeof RefereeEventTimeline>[0]) { return <RefereeEventTimeline {...props}/>; }
export function RefereeOperationPage({ context, refresh, refreshing = false,connected=false }: { context: RefereeMatchContext; refresh: () => void; refreshing?: boolean;connected?:boolean }) {
  const { confirm, prompt } = useDialog();
  const [stage, setStage] = useState<"pre"|"live"|"post">(() => defaultOperationStage(context.match.status));
  const [busy,setBusy] = useState(false), [error,setError] = useState<string|null>(null), [notice,setNotice] = useState<string|null>(null);
  const [editing,setEditing]=useState<MatchEvent|null>(null),[correctionReason,setCorrectionReason]=useState("");
  const [eventType,setEventType] = useState<MatchEvent["eventType"]|null>(null);
  const [incidentKind,setIncidentKind] = useState<StructuredIncidentType|null>(null);
  const [eventTiming,setEventTiming]=useState<{phase:MatchClockPhase;periodElapsedSeconds:number;expectedClockVersion:number}>({phase:context.clock.phase,periodElapsedSeconds:0,expectedClockVersion:context.clock.version});
  const [incoming,setIncoming]=useState(""),[visibility,setVisibility]=useState<"PUBLIC"|"CREW">("PUBLIC"),[opportunity,setOpportunity]=useState("");
  const [interruptionOpen,setInterruptionOpen]=useState(false),[interruptionCode,setInterruptionCode]=useState<string>(CLOCK_INTERRUPTION_REASONS[0].code),[interruptionCounts,setInterruptionCounts]=useState<boolean|null>(true),[interruptionNote,setInterruptionNote]=useState("");
  const [addedMinutes,setAddedMinutes]=useState(0),[addedMinutesEdited,setAddedMinutesEdited]=useState(false);
  const operationId=useRef(crypto.randomUUID());
  const [professionalEvents,setProfessionalEvents]=useState<MatchEventCorrection[]>([]),[professionalLineups,setProfessionalLineups]=useState<MatchLineupCorrection[]>([]);
  const [professionalReport,setProfessionalReport]=useState<MatchReportCorrection|undefined>();
  const eventRules={...context.operationRules?.rules.values,extraTimeMinutes:context.operationRules?.extraTimeMinutes};
  const playing=projectMatchPlayers(context.lineups,context.events,eventRules,false);
  const selectionPlaying=editing?projectMatchPlayers(context.lineups,context.events.filter(e=>e.id!==editing.id&&compareMatchEventTiming(e,editing)<0),eventRules,false):playing;
  
  const [eventTeam,setEventTeam] = useState(context.home.id ?? ""), [eventPlayer,setEventPlayer] = useState(""), [eventMinute,setEventMinute] = useState(""), [description,setDescription] = useState("");
  const [now,setNow] = useState(performance.now());
  const receivedAt = useRef(performance.now()),previousStatus=useRef(context.match.status);
  const liveScore = scoreFromEvents(context.events,context.home.id,context.away.id);
  const stageScores=matchStageScores(context.events,context.home.id,context.away.id);
  const playedScore=context.result?{home:context.result.homeScore+(context.result.homeExtraTimeScore??0),away:context.result.awayScore+(context.result.awayExtraTimeScore??0)}:stageScores.total;
  const [homeScore,setHomeScore] = useState(String(context.result?.homeScore ?? liveScore.home)), [awayScore,setAwayScore] = useState(String(context.result?.awayScore ?? liveScore.away));
  const [homeExtra,setHomeExtra] = useState(context.result?.homeExtraTimeScore?.toString() ?? ""), [awayExtra,setAwayExtra] = useState(context.result?.awayExtraTimeScore?.toString() ?? "");
  const [homePenalty,setHomePenalty] = useState(context.result?.homePenaltyScore?.toString() ?? ""), [awayPenalty,setAwayPenalty] = useState(context.result?.awayPenaltyScore?.toString() ?? "");
  const [weather,setWeather] = useState(context.report?.weather ?? ""), [attendance,setAttendance] = useState(context.report?.attendance?.toString() ?? ""), [notes,setNotes] = useState(context.report?.notes ?? context.result?.notes ?? "");
  const [exception,setException] = useState(false), [dirty,setDirty] = useState(false);
  const [quickIssueRequest,setQuickIssueRequest] = useState(0), [quickReportRequest,setQuickReportRequest] = useState(0), [correctionOpen,setCorrectionOpen] = useState(false), [incidentPlayerOpen,setIncidentPlayerOpen] = useState(false);
  const [resultCorrectionReason, setResultCorrectionReason] = useState("");
  const [resultCorrectionError, setResultCorrectionError] = useState<string | null>(null);
  const mounted=useRef(true);
  useEffect(() => { mounted.current=true; return () => {mounted.current=false;}; },[]);
  useEffect(() => { receivedAt.current=performance.now();setNow(performance.now()); },[context.clock]);
  useEffect(()=>{if(previousStatus.current!==context.match.status){previousStatus.current=context.match.status;setStage(defaultOperationStage(context.match.status));}},[context.match.status]);
  useEffect(() => { const timer=window.setInterval(()=>setNow(performance.now()),1000); return ()=>window.clearInterval(timer); },[]);
  const announcedClockBoundary=useRef("");
  useEffect(() => { if(!dirty) { setHomeScore(String(context.result?.homeScore ?? stageScores.regulation.home));setAwayScore(String(context.result?.awayScore ?? stageScores.regulation.away));setHomeExtra(context.result?.homeExtraTimeScore?.toString()??"");setAwayExtra(context.result?.awayExtraTimeScore?.toString()??"");setHomePenalty(context.result?.homePenaltyScore?.toString()??"");setAwayPenalty(context.result?.awayPenaltyScore?.toString()??""); } },[context.result,liveScore.home,liveScore.away,dirty]);
  useEffect(() => { const warn=(event:BeforeUnloadEvent)=>{if(dirty||eventType){event.preventDefault();event.returnValue="";}};window.addEventListener("beforeunload",warn);return ()=>window.removeEventListener("beforeunload",warn); },[dirty,eventType]);
  const can=(cap:string)=>(context.readiness ? context.readiness.crewPublished && !["PAUSED","COMPLETED","CANCELLED"].includes(context.readiness.tournamentStatus) : true) && context.assignment.capabilities.some((value)=>value===cap);
  const finalAuthority=can("FINALIZE")&&context.assignment.isFinalAuthority;
  const isEnded=["FINISHED","VERIFIED","LOCKED"].includes(context.match.status);
  const locked=["VERIFIED","LOCKED","CANCELLED","POSTPONED"].includes(context.match.status);
  const disabled=busy||refreshing;
  const correctionBlocker = correctionUnavailableReason(context);
  const eventsEditable=can("EDIT_EVENT")&&!locked&&(!context.report||context.report.status==="REVISION_REQUIRED");
  const deltaMilliseconds=Math.max(0,now-receivedAt.current),serverNow=Date.parse(context.clock.serverNow??new Date().toISOString())+deltaMilliseconds;
  const elapsed=Math.floor(clockElapsedMilliseconds(context.clock,deltaMilliseconds)/1000);
  const currentClock={...context.clock,elapsedSeconds:elapsed,elapsedMilliseconds:clockElapsedMilliseconds(context.clock,deltaMilliseconds)};
  const period=periodTiming(context.clock.phase,Number(context.operationRules?.rules.values.periodMinutes),context.operationRules?.extraTimeMinutes??null);
  const regulationBreak=context.clock.phase==="REGULATION_COMPLETE"&&context.operationRules?.decisionMethod==="EXTRA_TIME_THEN_PENALTIES"&&Boolean(context.clock.breakDurationSeconds);
  const breakPhase=["HALF_TIME","EXTRA_TIME_HALF_TIME"].includes(context.clock.phase)||regulationBreak;
  const breakRemaining=breakPhase?Math.max(0,Math.ceil(((context.clock.breakEndsAt?Date.parse(context.clock.breakEndsAt):Date.parse(context.clock.phaseStartedAt??"")+(context.clock.breakDurationSeconds??0)*1000)-serverNow)/1000)):0;
  const shownSeconds=breakPhase?breakRemaining:matchClockSeconds(context.clock,deltaMilliseconds);
  const officialPeriodReached=period!==null&&elapsed>=period.nominalSeconds;
  const expectedEndSeconds=period?period.nominalSeconds+(context.clock.addedTimeSeconds??0):null;
  const waitingAddedTime=officialPeriodReached&&!context.clock.addedTimeDeclaredAt&&context.operationRules?.rules.values.addedTime==="REFEREE_ALLOWANCE";
  const activeInterruption=context.clock.interruptions?.find(item=>!item.endedAt);
  const activeDurationMilliseconds=activeInterruption?Math.max(context.clock.interruptionDurationMilliseconds??0,Math.max(0,Date.parse(context.clock.serverRealNow??new Date().toISOString())-Date.parse(activeInterruption.realStartedAt))+deltaMilliseconds):0;
  const unreflectedActiveDuration=activeInterruption?Math.max(0,activeDurationMilliseconds-(context.clock.interruptionDurationMilliseconds??0)):0;
  const totalInterruptionMilliseconds=(context.clock.interruptionSummary?.totalMilliseconds??0)+unreflectedActiveDuration;
  const addedInterruptionMilliseconds=(context.clock.interruptionSummary?.addedMilliseconds??0)+(activeInterruption?.countsTowardsAddedTime?unreflectedActiveDuration:0);
  const suggestedAddedMinutes=Math.ceil(addedInterruptionMilliseconds/60000);
  const declaredPastEnd=Boolean(context.clock.addedTimeDeclaredAt&&expectedEndSeconds!==null&&elapsed>=expectedEndSeconds);
  const clockAlertState=declaredPastEnd?"is-overrun":waitingAddedTime?"is-added-time":"";
  useEffect(()=>{if(!addedMinutesEdited)setAddedMinutes(context.clock.addedTimeDeclaredAt?Math.floor((context.clock.addedTimeSeconds??0)/60):suggestedAddedMinutes);},[context.clock.phase,context.clock.addedTimeDeclaredAt,context.clock.addedTimeSeconds,suggestedAddedMinutes,context.clock.version,addedMinutesEdited]);
  useEffect(()=>{
    const boundary=declaredPastEnd?`overrun:${context.clock.phase}`:waitingAddedTime?`added:${context.clock.phase}`:"";
    if(boundary&&announcedClockBoundary.current!==boundary){
      announcedClockBoundary.current=boundary;
      try{const C=window.AudioContext||(window as typeof window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(C){const a=new C(),o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.04;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.18);}}catch{/* audio can be blocked until a gesture */}
    }
  },[context.clock.phase,declaredPastEnd,waitingAddedTime]);
  const ownLineupReady=context.preparation?.ready===true;
  const kickoffReached=Date.parse(context.schedule.scheduledDate)<=serverNow;
  async function action(work:()=>Promise<void>) { if(disabled)return;setBusy(true);setError(null);setNotice(null);try{await work();}catch(err){if(err instanceof ApiError&&(err.status===403||["SHOOTOUT_VERSION_CONFLICT","CLOCK_VERSION_CONFLICT","EVENT_PHASE_CHANGED","MATCH_STATE_CONFLICT","EVENT_VERSION_CONFLICT","EVENT_CHAIN_INVALID"].includes(err.code??"")))refresh();if(mounted.current)setError(refereeError(err));}finally{if(mounted.current)setBusy(false);} }
  async function clockAction(value:MatchClockAction) {
    const options:MatchClockActionOptions={};
    if(value==="SUSPEND_PLAY") { setInterruptionCode(CLOCK_INTERRUPTION_REASONS[0].code);setInterruptionCounts(true);setInterruptionNote("");setInterruptionOpen(true);return; }
    if(value==="DECLARE_ADDED_TIME"){
      setAddedMinutes(suggestedAddedMinutes);setAddedMinutesEdited(false);
      return;
    }
    if(["END_PERIOD","END_MATCH"].includes(value)&&!await confirm({title:clockActionLabels[value]+"?",description:"Thời gian và trạng thái trận sẽ được lưu vào hệ thống.",confirmLabel:clockActionLabels[value]}))return;
    await action(async()=>{await applyMatchClockAction(context.match.id,value,context.clock.version,options);if(value==="START_MATCH")setStage("live");if(value==="END_MATCH"||value==="END_PERIOD"&&context.clock.phase==="PENALTIES")setStage("post");setNotice("Đã lưu trạng thái đồng hồ.");refresh();});
  }
  async function submitInterruption(){
    const reason=CLOCK_INTERRUPTION_REASONS.find(item=>item.code===interruptionCode);if(!reason)return;
    if(reason.defaultCounts===null&&interruptionCounts===null){setError("Chọn có tính thời gian này vào bù giờ hay không.");return;}
    const counts=context.operationRules?.rules.values.addedTime==="REFEREE_ALLOWANCE"?interruptionCounts??false:false;
    await action(async()=>{await applyMatchClockAction(context.match.id,"SUSPEND_PLAY",context.clock.version,{reasonCode:reason.code,note:interruptionNote.trim()||undefined,countsTowardsAddedTime:counts});setInterruptionOpen(false);setNotice(context.operationRules?.rules.values.clockMode==="STOPPED"?"Đã ghi nhận gián đoạn; đồng hồ dừng theo điều lệ.":"Đã ghi nhận gián đoạn. Đồng hồ thi đấu vẫn chạy.");refresh();});
  }
  async function publishAddedTime(){
    const seconds=Number(addedMinutes)*60;if(!Number.isInteger(Number(addedMinutes))||!Number.isInteger(seconds)||seconds<0||!period){setError("Nhập số phút bù giờ là số nguyên không âm.");return;}
    await action(async()=>{await applyMatchClockAction(context.match.id,"DECLARE_ADDED_TIME",context.clock.version,{addedTimeSeconds:seconds});setAddedMinutesEdited(false);setNotice(`Đã công bố +${addedMinutes} phút bù giờ.`);refresh();});
  }
  function openEvent(type:EventType,teamId:string,playerId="") {
    if(disabled || !eventAvailable(context,type))return;
    const timing=currentEventTiming(context,elapsed);
    setEditing(null);setIncidentKind(null);setIncidentPlayerOpen(false);setCorrectionReason("");setError(null);setNotice(null);operationId.current=crypto.randomUUID();
    const replacements=pendingReplacements(context,playing,teamId);
    setIncoming(type==="REPLACEMENT_IN"?(playerId||(replacements.length===1?replacements[0].playerId:"")):"");setOpportunity("");setVisibility(type==="INCIDENT"?"CREW":"PUBLIC");setEventType(type);setEventTeam(teamId);setEventPlayer(type==="REPLACEMENT_IN"?"":playerId);
    setEventTiming(timing);setEventMinute(String(timing.minute));setDescription("");
  }
  function openStructuredIncident(kind:StructuredIncidentType,teamId:string) {
    openEvent("INCIDENT",teamId);
    setIncidentKind(kind);
  }
  function editEvent(event:MatchEvent){
    setEditing(event);setIncidentKind(null);setCorrectionReason("");setError(null);operationId.current=crypto.randomUUID();setEventType(event.eventType);setEventTeam(event.teamId);setEventPlayer(event.playerId??"");setIncoming(event.relatedPlayerId??"");setOpportunity(event.opportunityId??"");setVisibility(event.visibility??"PUBLIC");setDescription(event.description??"");setEventMinute(String(event.minute??0));setEventTiming({phase:event.phase??context.clock.phase,periodElapsedSeconds:event.periodElapsedSeconds??0,expectedClockVersion:context.clock.version});
  }
  function openDismissalFollowUp(type:"SUBSTITUTION_OUT"|"REPLACEMENT_IN",teamId:string,playerId:string){
    const timing=currentEventTiming(context,elapsed);
    setEditing(null);setIncidentKind(null);setCorrectionReason("");setError(null);operationId.current=crypto.randomUUID();
    setEventType(type);setEventTeam(teamId);setEventPlayer("");setIncoming(type==="REPLACEMENT_IN"?playerId:"");
    setOpportunity("");setVisibility("PUBLIC");setDescription("");setEventTiming(timing);setEventMinute(String(timing.minute));
  }
  async function addEvent() {
    if(!eventType)return;
    await action(async()=>{const input={matchId:context.match.id,teamId:eventTeam,playerId:eventPlayer||undefined,eventType:eventForPlayer(eventType,selectionPlaying,eventPlayer),minute:["FIRST_HALF","SECOND_HALF","EXTRA_TIME_FIRST_HALF","EXTRA_TIME_SECOND_HALF"].includes(eventTiming.phase)?Number(eventMinute):undefined,...eventTiming,operationId:operationId.current,relatedPlayerId:["SUBSTITUTION_OUT","REPLACEMENT_IN"].includes(eventType)?incoming:undefined,opportunityId:eventType==="SUBSTITUTION_OUT"&&opportunity?opportunity:undefined,visibility,description:eventType==="INCIDENT"&&incidentKind?structuredIncidentDescription(incidentKind,description):description.trim()||undefined};const dismissal=!editing&&["RED_CARD","SECOND_YELLOW_CARD"].includes(input.eventType);if(editing)await correctMatchEvent(editing.id,{...input,expectedRevision:editing.revision??1,correctionReason:correctionReason.trim()});else await createMatchEvent(input);setEditing(null);setEventType(null);setIncidentKind(null);setEventPlayer("");setDescription("");const futsalReduction=context.operationRules?.rules.values.redCardReduction==="FUTSAL_TWO_MINUTES";setNotice(dismissal?(futsalReduction?"Đã ghi nhận truất quyền. Có thể bổ sung người khi đủ điều kiện theo luật futsal.":"Đã ghi nhận truất quyền. Theo điều lệ, đội thi đấu thiếu người đến hết trận."):"Đã ghi nhận diễn biến trận đấu.");await refresh();if(dismissal&&futsalReduction)openDismissalFollowUp("REPLACEMENT_IN",eventTeam,eventPlayer);});
  }
  async function correctEvent(event:MatchEvent) {
    const reason=await prompt({title:"Đính chính diễn biến",description:"Lý do được lưu cùng lịch sử thay đổi.",label:"Lý do đính chính",required:true,confirmLabel:"Lưu đính chính"});
    if(!reason||reason.trim().length<5){if(reason)setError("Nhập lý do đính chính ít nhất 5 ký tự.");return;}
    await action(async()=>{await voidMatchEvent(event.id,reason.trim(),event.revision);setNotice("Đã lưu đính chính diễn biến.");refresh();});
  }
  const scoreInput=()=>({matchId:context.match.id,homeScore:Number(homeScore),awayScore:Number(awayScore),homeExtraTimeScore:homeExtra===""?undefined:Number(homeExtra),awayExtraTimeScore:awayExtra===""?undefined:Number(awayExtra),homePenaltyScore:homePenalty===""?undefined:Number(homePenalty),awayPenaltyScore:awayPenalty===""?undefined:Number(awayPenalty),notes:notes.trim()||undefined});
  const validScores=[homeScore,awayScore].every((value)=>value!==""&&Number.isInteger(Number(value))&&Number(value)>=0)&&[homeExtra,awayExtra,homePenalty,awayPenalty].every((value)=>value===""||Number.isInteger(Number(value))&&Number(value)>=0)&&Boolean(homeExtra)===Boolean(awayExtra)&&Boolean(homePenalty)===Boolean(awayPenalty);
  async function requestCorrection() {
    if (disabled || correctionBlocker) return;
    const reason = resultCorrectionReason.trim();
    if (reason.length < 10) {
      setResultCorrectionError("Nhập lý do đính chính ít nhất 10 ký tự.");
      return;
    }
    setBusy(true);
    setResultCorrectionError(null);
    setNotice(null);
    try {
      await createResultCorrectionRequest(context.match.id, {
        ...scoreInput(),
        notes: context.result?.notes ?? undefined,
        eventChanges: professionalEvents,
        lineupChanges: professionalLineups,
        reportChanges: professionalReport,
        reason,
      });
      if (!mounted.current) return;
      setNotice("Đã gửi yêu cầu đính chính cho BTC.");
      setProfessionalEvents([]);
      setProfessionalLineups([]);
      setProfessionalReport(undefined);
      setResultCorrectionReason("");
      setDirty(false);
      setCorrectionOpen(false);
    } catch (cause) {
      if (mounted.current) setResultCorrectionError(refereeError(cause));
      if (cause instanceof ApiError && (cause.status === 403 || cause.code === "RESULT_NOT_APPROVED")) refresh();
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function change(setter:(value:string)=>void,value:string){setter(value);setDirty(true);}
  const eventSide=eventTeam===context.home.id?context.home:context.away;
  const selectedPlayer=context.lineups.find(player=>player.playerId===eventPlayer);
  const relatedPlayer=context.lineups.find(player=>player.playerId===incoming);
  const recordedEventType=eventType?eventForPlayer(eventType,selectionPlaying,eventPlayer):null;
  const validPlayer=eventType==="INCIDENT"||Boolean(eventType&&eventPlayers(context,selectionPlaying,eventTeam,eventType).some(player=>player.playerId===eventPlayer));
  const validIncoming=eventType!=="SUBSTITUTION_OUT"||eventPlayers(context,selectionPlaying,eventTeam,"SUBSTITUTION_OUT",true).some(player=>player.playerId===incoming);
  const validReduction=eventType!=="REPLACEMENT_IN"||selectionPlaying.reductions.some(reduction=>reduction.teamId===eventTeam&&reduction.playerId===incoming&&!reduction.replaced);
  const substitutionsUsed=selectionPlaying.substitutions.get(eventTeam)??0;
  const substitutionLimit=context.operationRules?.rules.values.substitutionMode==="LIMITED"?Number(context.operationRules.rules.values.maxSubstitutions)+(eventTiming.phase.startsWith("EXTRA_TIME")?Number(context.operationRules.rules.values.extraTimeSubstitutions??0):0):null;
  return <><RefereeBreadcrumb current="Tác nghiệp trận đấu" matchId={context.match.id} /><header className="rf-page-heading"><div><span className="rf-eyebrow">{context.tournament.name}</span><h1>Điều hành trận đấu</h1><p>{context.home.name} — {context.away.name} · {context.roundLabel}</p></div><StatusBadge status={context.match.status} /></header><div className="rf-operation-duty"><strong>{context.assignment.label}</strong><span>{dateLabel(context.schedule.scheduledDate)} · {timeLabel(context.schedule.scheduledDate)} · {context.venueName}</span></div><nav className="rf-stages" aria-label="Giai đoạn tác nghiệp">{[{id:"pre",label:"Trước trận"},{id:"live",label:"Điều hành trận đấu"},{id:"post",label:"Sau trận"}].map((item,index)=><button key={item.id} type="button" className={stage===item.id?"is-active":""} aria-current={stage===item.id?"step":undefined} onClick={()=>setStage(item.id as typeof stage)}><span>{index+1}</span>{item.label}</button>)}</nav>{error?<div className="rf-error" role="alert">{error}</div>:null}{notice?<p className="rf-success" role="status">{notice}</p>:null}{refreshing?<p className="rf-muted" role="status">Đang đồng bộ trạng thái mới…</p>:null}
    {stage==="pre"?<div className="rf-stack"><MatchDemoTimePanel context={context} refresh={refresh} disabled={disabled} actions={["LINEUP","PREMATCH","KICKOFF","WAIT_END"]}/><article className="rf-card"><header className="rf-card-header"><h2>Chuẩn bị trận đấu</h2><span className="rf-count">Nhiệm vụ: {context.assignment.label}</span></header><ul className="rf-checklist"><li>{context.home.id&&context.away.id?"✓":"○"} Hai đội thi đấu đã được xác định</li><li>✓ Lịch thi đấu và phân công đã công bố</li><li>{ownLineupReady?"✓":"○"} Hai đội đã gửi và được trọng tài kiểm tra đội hình</li><li>{kickoffReached?"✓":"○"} Giờ thi đấu: {timeLabel(context.schedule.scheduledDate)} · {dateLabel(context.schedule.scheduledDate)}</li></ul>{finalAuthority&&!locked&&!isEnded?<div className="rf-card-actions"><button className="rf-button" type="button" disabled={disabled||context.match.status!=="LINEUP_CONFIRMED"||!kickoffReached||context.readiness?.canStart===false} onClick={()=>void clockAction("START_MATCH")}>Bắt đầu trận</button>{!kickoffReached?<p className="rf-muted">Chưa đến giờ thi đấu theo lịch chính thức.</p>:null}</div>:<p className="rf-card-padding rf-muted">{isEnded?"Trận đã kết thúc. Chuyển sang Sau trận để kiểm tra biên bản.":"Bạn theo dõi công tác chuẩn bị theo nhiệm vụ được giao; chỉ người có thẩm quyền mới xác nhận bắt đầu trận."}</p>}</article><RefereePreparationPanel context={context} refresh={refresh} disabled={disabled} openIssueRequest={quickIssueRequest}/><div className="rf-two-columns"><RefereeRulesCard context={context}/><RefereeCrewCard context={context}/></div></div>:null}
    {stage==="live"?<>
      <article className={`rf-card rf-scoreboard rf-operation-scoreboard ${clockAlertState}`}>
        <div><TeamMark team={context.home} large/><h2>{context.home.name}</h2></div>
        <div className="rf-score-center"><span>{phaseLabels[context.clock.phase]}</span><strong>{playedScore.home}<span>:</span>{playedScore.away}</strong>
          <time>{context.clock.phase==="PENALTIES"?"Luân lưu":clockSeconds(shownSeconds)}</time>
          <strong className={`rf-clock-state${declaredPastEnd?" is-overrun":""}`} role="status">{breakPhase?breakRemaining===0?context.clock.phase==="REGULATION_COMPLETE"?"Sẵn sàng bắt đầu hiệp phụ":"Sẵn sàng bắt đầu hiệp tiếp theo":context.clock.phase==="REGULATION_COMPLETE"?"Nghỉ trước hiệp phụ":"Nghỉ giữa hiệp":context.clock.interruption==="PLAY_SUSPENDED"?`Đang tạm dừng · ${context.clock.interruptionReason??"Gián đoạn"} · ${clockSeconds(Math.floor(activeDurationMilliseconds/1000))}`:waitingAddedTime?"Chờ công bố bù giờ":declaredPastEnd?"Chờ trọng tài kết thúc hiệp":context.clock.addedTimeDeclaredAt&&officialPeriodReached?`Bù giờ +${Math.floor((context.clock.addedTimeSeconds??0)/60)} phút · còn ${clockSeconds(Math.max(0,expectedEndSeconds!-elapsed))}`:context.clock.addedTimeDeclaredAt?`Đang thi đấu · đã công bố +${Math.floor((context.clock.addedTimeSeconds??0)/60)} phút bù giờ`:context.clock.isRunning?"Đang thi đấu":context.match.status==="POSTPONED"?"Hoãn đá tiếp":context.match.status==="CANCELLED"?"Đã hủy trận":"Đồng hồ đang dừng"}</strong>
          <span className={connected?"rf-connection is-connected":"rf-connection"} role="status">{connected?"● Đồng bộ trực tiếp":"○ Đang nối lại"}</span>
        </div>
        <div><TeamMark team={context.away} large/><h2>{context.away.name}</h2></div>
      </article>
      {period&&context.operationRules?.rules.values.addedTime==="REFEREE_ALLOWANCE"&&(waitingAddedTime||context.clock.addedTimeDeclaredAt)?<section className="rf-card rf-added-time-card" aria-label="Công bố bù giờ hiệp hiện tại">
        <header><h3>Công bố bù giờ – {phaseLabels[context.clock.phase]}</h3>{context.clock.addedTimeDeclaredAt?<span className="rf-added-published">Đã công bố</span>:<span className="rf-added-unpublished">Chưa công bố</span>}</header>
        <dl><div><dt>Số lần gián đoạn</dt><dd>{context.clock.interruptionSummary?.count??0}</dd></div><div><dt>Tổng gián đoạn</dt><dd>{clockSeconds(Math.floor(totalInterruptionMilliseconds/1000))}</dd></div><div><dt>Tính vào bù giờ</dt><dd>{clockSeconds(Math.floor(addedInterruptionMilliseconds/1000))}</dd></div><div><dt>Đề xuất hệ thống</dt><dd>{suggestedAddedMinutes} phút</dd></div>{context.clock.addedTimeDeclaredAt?<><div><dt>Bù giờ chính thức</dt><dd>{Math.floor((context.clock.addedTimeSeconds??0)/60)} phút</dd></div><div><dt>Kết thúc dự kiến</dt><dd>{clockSeconds(period.baseMinute*60+period.nominalSeconds+(context.clock.addedTimeSeconds??0))}</dd></div></>:null}</dl>
        {context.clock.addedTimeDeclaredAt?<details><summary>Đối chiếu các lần gián đoạn ({context.clock.interruptionSummary?.count??0})</summary><ul>{(context.clock.interruptions??[]).filter(item=>item.phase===context.clock.phase).map(item=><li key={item.id}><span>{item.reason}</span><time>{clockSeconds(Math.floor(item.durationMilliseconds/1000))}</time><small>{item.countsTowardsAddedTime?"Tính bù giờ":"Không tính bù giờ"}{item.note?` · ${item.note}`:""}</small></li>)}</ul></details>:<div className="rf-added-time-controls"><label className="rf-field">Số phút bù giờ chính thức<div><button className="rf-button" type="button" aria-label="Giảm phút bù giờ" disabled={disabled||addedMinutes<=0} onClick={()=>{setAddedMinutes(value=>Math.max(0,value-1));setAddedMinutesEdited(true);}}>−</button><input type="number" min="0" step="1" value={addedMinutes} onChange={event=>{setAddedMinutes(Math.max(0,Number(event.target.value)));setAddedMinutesEdited(true);}} disabled={disabled} aria-label="Số phút bù giờ chính thức"/><button className="rf-button" type="button" aria-label="Tăng phút bù giờ" disabled={disabled} onClick={()=>{setAddedMinutes(value=>value+1);setAddedMinutesEdited(true);}}>+</button></div></label><p>Điều chỉnh cả phần thời gian mất chưa được ghi nhận nếu cần.</p><button className="rf-button primary" type="button" disabled={disabled||!finalAuthority} onClick={()=>void publishAddedTime()}>Công bố bù giờ</button></div>}
      </section>:null}
      <section className="rf-match-controls" aria-label="Điều khiển trận đấu"><div className="rf-official-controls">{finalAuthority?clockActions({...context,clock:currentClock},serverNow).filter(value=>value!=="DECLARE_ADDED_TIME").map(value=><button className="rf-button" type="button" disabled={disabled||(value==="START_NEXT_PERIOD"||value==="START_EXTRA_TIME")&&breakRemaining>0} key={value} onClick={()=>void clockAction(value)}>{clockActionLabel(value,context.clock.phase)}</button>):null}{canRecordAdministrativeEvent(context)?<button className="rf-button" type="button" disabled={disabled} onClick={()=>openEvent("INCIDENT",context.home.id??"")}><EventIcon type="INCIDENT"/>Ghi nhận sự cố</button>:null}</div>{finalAuthority?<MatchDemoTimePanel context={context} refresh={refresh} disabled={disabled} actions={breakPhase?["HALF_TIME_END"]:context.clock.isRunning?["PERIOD_END"]:[]}/>:null}</section>
      {context.clock.phase==='PENALTIES'?<RefereeShootoutPanel context={context} refresh={refresh}/>:null}
      {context.result?.homePenaltyScore!=null&&context.clock.phase!=='PENALTIES'?<p className="rf-clock-notice">Luân lưu: {context.result.homePenaltyScore} — {context.result.awayPenaltyScore} · Tỷ số sau thi đấu: {playedScore.home} — {playedScore.away}</p>:null}
      {context.clock.reviewRequired?<p className="rf-inline-error" role="alert">Dữ liệu thời gian và trạng thái trận chưa khớp. Cần người có thẩm quyền kiểm tra trước khi điều khiển tiếp.</p>:null}
      <div className="rf-operation-team-grid">
        <RefereeTeamPanel context={context} side={context.home} tone="home" playing={playing} disabled={disabled} onEvent={openEvent} onIncident={openStructuredIncident}/>
        <RefereeTeamPanel context={context} side={context.away} tone="away" playing={playing} disabled={disabled} onEvent={openEvent} onIncident={openStructuredIncident}/>
      </div>
      {context.match.status==="IN_PROGRESS"&&canRecordAdministrativeEvent(context)?playing.reductions.filter(reduction=>!reduction.replaced).map(reduction=><p className="rf-clock-notice" key={`${reduction.teamId}-${reduction.playerId}`}>
        {context.lineups.find(player=>player.playerId===reduction.playerId)?.fullName??"Cầu thủ"} đã bị truất quyền. {context.operationRules?.rules.values.redCardReduction==="FUTSAL_TWO_MINUTES"?"Chỉ bổ sung người khi đủ điều kiện theo luật futsal.":"Đội thi đấu thiếu người; không thay trực tiếp cầu thủ bị truất quyền."}
        {context.operationRules?.rules.values.redCardReduction==="FUTSAL_TWO_MINUTES"?<button className="rf-button" type="button" disabled={disabled} onClick={()=>openDismissalFollowUp("REPLACEMENT_IN",reduction.teamId,reduction.playerId)}>Bổ sung người sau truất quyền</button>:null}
      </p>):null}
      <RefereeTimeline context={context} disabled={disabled} onEdit={eventsEditable?editEvent:undefined} onVoid={eventsEditable&&["LINEUP_CONFIRMED","IN_PROGRESS","FINISHED"].includes(context.match.status)?correctEvent:undefined}/>
      <details className="rf-operation-reference"><summary>Tổ trọng tài và điều lệ áp dụng</summary><div className="rf-two-columns"><RefereeCrewCard context={context}/><RefereeRulesCard context={context}/></div></details>
    </>:null}

    {stage==="post"?!isEnded?<article className="rf-card"><EmptyState title="Trận đấu chưa kết thúc">Biên bản được tổng hợp sau khi kết thúc trận đấu.</EmptyState></article>:<><RefereeAfterMatchPanel context={context} refresh={refresh} disabled={disabled}/><RefereeTimeline context={context}/></>:null}
    <Modal open={interruptionOpen} title="Tạm dừng trận đấu" description={context.operationRules?.rules.values.clockMode==="STOPPED"?"Đồng hồ chính dừng theo điều lệ; hệ thống vẫn ghi riêng thời gian gián đoạn.":"Đồng hồ thi đấu chính vẫn tiếp tục chạy; hệ thống ghi riêng khoảng thời gian gián đoạn."} onClose={()=>{if(!busy)setInterruptionOpen(false);}} className="rf-interruption-modal"><form className="rf-event-form" onSubmit={event=>{event.preventDefault();void submitInterruption();}}><label className="rf-field">Lý do tạm dừng<select value={interruptionCode} onChange={event=>{const code=event.target.value;setInterruptionCode(code);const reason=CLOCK_INTERRUPTION_REASONS.find(item=>item.code===code);setInterruptionCounts(reason?.defaultCounts??null);}}>{CLOCK_INTERRUPTION_REASONS.map(reason=><option key={reason.code} value={reason.code}>{reason.label}{reason.defaultCounts===true?" · tính bù mặc định":reason.defaultCounts===false?" · không tính bù mặc định":" · trọng tài xác định"}</option>)}</select></label><label className="rf-field">{interruptionCode==="OTHER"?"Nêu lý do cụ thể":"Ghi chú bổ sung"}<input maxLength={2000} value={interruptionNote} onChange={event=>setInterruptionNote(event.target.value)} placeholder={interruptionCode==="OTHER"?"Bắt buộc": "Không bắt buộc"} required={interruptionCode==="OTHER"}/></label>{context.operationRules?.rules.values.addedTime==="REFEREE_ALLOWANCE"?<fieldset className="rf-interruption-counts"><legend>Tính thời gian vào bù giờ?</legend><label><input type="radio" name="interruptionCounts" checked={interruptionCounts===true} onChange={()=>setInterruptionCounts(true)}/> Có</label><label><input type="radio" name="interruptionCounts" checked={interruptionCounts===false} onChange={()=>setInterruptionCounts(false)}/> Không</label></fieldset>:<p className="rf-muted">Điều lệ không áp dụng bù giờ; thời gian vẫn được lưu để đối chiếu.</p>}{error?<p role="alert" className="rf-inline-error">{error}</p>:null}<div className="rf-card-actions"><button className="rf-button" type="button" disabled={busy} onClick={()=>setInterruptionOpen(false)}>Hủy</button><button className="rf-button primary" type="submit" disabled={busy||interruptionCode==="OTHER"&&!interruptionNote.trim()||context.operationRules?.rules.values.addedTime==="REFEREE_ALLOWANCE"&&interruptionCounts===null}>Xác nhận tạm dừng</button></div></form></Modal>
    <Modal className={`rf-operation-modal rf-event-dialog rf-event-dialog-${eventType?.toLowerCase()??"none"}`} open={eventType!==null} title={eventType?`${editing?"Đính chính":"Ghi nhận"} ${(incidentKind?structuredIncidentLabels[incidentKind]:eventLabels[recordedEventType??eventType]).toLocaleLowerCase("vi")}`:"Ghi nhận diễn biến"} onClose={()=>{if(!busy){setEventType(null);setIncidentKind(null);}}}><form className="rf-event-form" onSubmit={(event)=>{event.preventDefault();void addEvent();}}><div className="rf-event-team-banner"><TeamMark team={eventSide}/><div><strong>{eventSide.name}</strong><span><EventIcon type={recordedEventType??"INCIDENT"}/>{incidentKind?structuredIncidentLabels[incidentKind]:eventLabels[recordedEventType??"INCIDENT"]} · {eventMinute}′</span></div></div>
{editing?<label className="rf-field">Đội bóng của sự kiện cần đính chính<select required value={eventTeam} onChange={event=>{setEventTeam(event.target.value);setEventPlayer("");setIncoming("");setOpportunity("");}}>{[context.home,context.away].filter(side=>side.id).map(side=><option key={side.id} value={side.id!}>{side.name}</option>)}</select></label>:null}
{eventType==="OWN_GOAL"?<p className="rf-clock-notice">Chọn cầu thủ của <strong>{eventSide.name}</strong> phản lưới nhà. Bàn thắng được cộng cho <strong>{eventTeam===context.home.id?context.away.name:context.home.name}</strong>.</p>:null}
{eventType==="SECOND_YELLOW_CARD"?<p className="rf-clock-notice">Thẻ vàng thứ hai dẫn đến truất quyền thi đấu. Chỉ chọn cầu thủ đã có một thẻ vàng còn hiệu lực trong trận.</p>:null}
{eventType==="YELLOW_CARD"?<p className="rf-clock-notice">Cầu thủ đã có một thẻ vàng vẫn có thể được chọn. Cảnh cáo tiếp theo được ghi là thẻ vàng thứ hai và truất quyền thi đấu.{recordedEventType==="SECOND_YELLOW_CARD"?<strong> Đang ghi thẻ vàng thứ hai cho {selectedPlayer?.fullName}.</strong>:null}</p>:null}
{eventType==="RED_CARD"?<p className="rf-clock-notice">Thẻ đỏ trực tiếp: cầu thủ bị truất quyền, không được tiếp tục thi đấu hoặc quay lại sân. Án kỷ luật trận sau áp dụng theo điều lệ.</p>:null}
{eventType==="REPLACEMENT_IN"&&relatedPlayer&&!editing?<div className="rf-event-confirmation"><strong>Cầu thủ ra cố định · đã bị truất quyền</strong><span className="rf-player-out">#{relatedPlayer.jerseyNumber??"—"} · {relatedPlayer.fullName}</span><span>Chỉ chọn cầu thủ vào thay thế bên dưới.</span><button className="rf-text-action" type="button" onClick={()=>openEvent("SUBSTITUTION_OUT",eventTeam)}>Thay cầu thủ khác đang trên sân</button></div>:null}
{eventType==="REPLACEMENT_IN"?<p className="rf-clock-notice">Bổ sung người sau truất quyền chỉ hợp lệ khi điều lệ cho phép và đã đủ thời gian hoặc điều kiện giải phóng quân số. Backend kiểm tra lại khi lưu.</p>:null}
{eventType&&eventType!=="INCIDENT"?<div className={eventType==="SUBSTITUTION_OUT"||eventType==="REPLACEMENT_IN"?"rf-event-player-columns":""}><RefereePlayerPicker key={`${eventType}-${eventTeam}-${editing?.id??"new"}`} context={context} playing={selectionPlaying} teamId={eventTeam} type={eventType} value={eventPlayer} onChange={setEventPlayer} disabled={disabled} label={eventType==="SUBSTITUTION_OUT"?"Cầu thủ ra sân":eventType==="REPLACEMENT_IN"?"Cầu thủ vào sân":["GOAL","OWN_GOAL","PENALTY_GOAL"].includes(eventType)?"Cầu thủ ghi bàn":["YELLOW_CARD","SECOND_YELLOW_CARD","RED_CARD"].includes(eventType)?"Cầu thủ nhận thẻ":"Cầu thủ liên quan"}/>{eventType==="SUBSTITUTION_OUT"?<RefereePlayerPicker key={`incoming-${eventTeam}`} context={context} playing={selectionPlaying} teamId={eventTeam} type={eventType} incoming value={incoming} onChange={setIncoming} disabled={disabled} label="Cầu thủ vào sân"/>:null}{eventType==="REPLACEMENT_IN"&&(!relatedPlayer||editing)?<RefereePlayerPicker key={`reduction-${eventTeam}`} context={context} playing={selectionPlaying} teamId={eventTeam} type={eventType} reductions value={incoming} onChange={setIncoming} disabled={disabled} label="Vị trí cầu thủ bị truất quyền"/>:null}</div>:null}
{eventType==="INCIDENT"?<><p>{incidentKind?`Ghi nhận ${structuredIncidentLabels[incidentKind].toLocaleLowerCase("vi")} cho ${eventSide.name}. Nội dung sẽ được lưu vào biên bản sự cố mà không cần đổi schema.`:`Ghi sự cố liên quan đến ${eventSide.name}. Không bắt buộc gắn cầu thủ; chỉ chọn khi xác định được người liên quan.`}</p><div className="rf-disclosure-section"><button type="button" className="rf-disclosure-button" aria-expanded={incidentPlayerOpen} onClick={()=>setIncidentPlayerOpen(value=>!value)}><span>Gắn cầu thủ liên quan (không bắt buộc)</span><span>{incidentPlayerOpen?"Đóng":"Mở"}</span></button>{incidentPlayerOpen?<div className="rf-disclosure-content"><button className="rf-text-action" type="button" onClick={()=>setEventPlayer("")}>Không gắn cầu thủ</button><RefereePlayerPicker context={context} playing={selectionPlaying} teamId={eventTeam} type="INCIDENT" value={eventPlayer} onChange={setEventPlayer} disabled={disabled} label="Cầu thủ liên quan"/></div>:null}</div></>:null}
{eventType==="SUBSTITUTION_OUT"?<><p className="rf-substitution-count">Đã thay {substitutionsUsed}{substitutionLimit!==null?` / ${substitutionLimit} cầu thủ · còn ${Math.max(0,substitutionLimit-substitutionsUsed)}`:" cầu thủ · số lượt theo điều lệ áp dụng"}. {context.operationRules?.rules.values.returnSubstitutes==="YES"?"Cho phép tái nhập sân theo điều lệ.":"Không được đưa cầu thủ đã thay ra quay lại sân."}</p><label className="rf-field">Cơ hội thay người<select value={opportunity} onChange={event=>{setOpportunity(event.target.value);const prior=context.events.find(item=>item.opportunityId===event.target.value);if(prior?.phase&&prior.periodElapsedSeconds!=null){setEventTiming(old=>({...old,phase:prior.phase!,periodElapsedSeconds:prior.periodElapsedSeconds!}));setEventMinute(String(prior.minute??0));}}}><option value="">Cơ hội mới</option>{context.events.filter(event=>event.eventType==="SUBSTITUTION_IN"&&event.teamId===eventTeam&&event.phase===context.clock.phase&&event.opportunityId).map(event=><option key={event.id} value={event.opportunityId!}>Cùng đợt phút {event.minute}</option>)}</select></label></>:null}
{eventType==="INCIDENT"||eventType==="INJURY"?<label className="rf-field">Phạm vi hiển thị<select value={visibility} onChange={event=>setVisibility(event.target.value as "PUBLIC"|"CREW")}><option value="CREW">Nội bộ tổ trọng tài</option><option value="PUBLIC">Công khai</option></select></label>:null}
<div className="rf-event-confirmation" aria-live="polite"><strong>Xác nhận · {eventSide.name} · {eventMinute}′</strong>{selectedPlayer?<span className={eventType==="SUBSTITUTION_OUT"?"rf-player-out":""}>{eventType==="SUBSTITUTION_OUT"?"Ra sân: ":""}#{selectedPlayer.jerseyNumber??"—"} · {selectedPlayer.fullName}</span>:<span>{eventType==="INCIDENT"?"Sự cố không gắn cầu thủ":"Chưa chọn cầu thủ"}</span>}{relatedPlayer?<span className="rf-player-in">{eventType==="SUBSTITUTION_OUT"?"Vào sân":"Thay cho"}: #{relatedPlayer.jerseyNumber??"—"} · {relatedPlayer.fullName}</span>:null}</div><p>{phaseLabels[eventTiming.phase]} · {clockSeconds(eventTiming.periodElapsedSeconds)} trong hiệp</p>{error?<p className="rf-inline-error" role="alert">{error}</p>:null}<label className="rf-field">Phút thi đấu<input type="number" min="0" step="1" disabled={!["FIRST_HALF","SECOND_HALF","EXTRA_TIME_FIRST_HALF","EXTRA_TIME_SECOND_HALF"].includes(eventTiming.phase)||Boolean(opportunity)} required value={eventMinute} onChange={(e)=>{setEventMinute(e.target.value);const t=periodTiming(eventTiming.phase,Number(context.operationRules?.rules.values.periodMinutes),context.operationRules?.extraTimeMinutes??null);if(t)setEventTiming(old=>({...old,periodElapsedSeconds:(Number(e.target.value)-t.baseMinute)*60}));}}/></label>{editing?<label className="rf-field">Lý do đính chính<input required minLength={5} maxLength={2000} value={correctionReason} onChange={e=>setCorrectionReason(e.target.value)}/></label>:null}<label className="rf-field">{eventType&&["YELLOW_CARD","SECOND_YELLOW_CARD","RED_CARD"].includes(eventType)?"Lý do xử phạt / ghi chú":"Nội dung / ghi chú"}<textarea rows={3} value={description} onChange={(e)=>setDescription(e.target.value)} maxLength={2000}/></label><div className="rf-card-actions"><button className="rf-button" type="button" disabled={busy} onClick={()=>setEventType(null)}>Hủy</button><button className="rf-button primary" type="submit" disabled={disabled||!validPlayer||!validIncoming||!validReduction||eventType==="SUBSTITUTION_OUT"&&substitutionLimit!==null&&substitutionsUsed>=substitutionLimit||(editing?!can("EDIT_EVENT"):!canRecordAdministrativeEvent(context))}>{editing?"Lưu đính chính":"Lưu diễn biến"}</button></div></form></Modal>
    <RefereeIncidentCases context={context} refresh={refresh} openFormRequest={quickReportRequest}/><RefereeCorrectionHistory context={context}/>
    <section className="rf-card rf-operation-quick-actions" aria-label="Thao tác hồ sơ trọng tài">
      <header className="rf-card-header"><div><h2>Hồ sơ cần gửi BTC</h2><p>Chọn đúng nghiệp vụ để mở form trong cửa sổ riêng.</p></div><span className="rf-count">3 thao tác</span></header>
      <div className="rf-quick-action-grid">
        <button className="rf-quick-action" type="button" disabled={disabled} onClick={()=>{setStage("pre");setQuickIssueRequest(value=>value+1);}}><strong>Vấn đề trước trận</strong><span>Đội hình, điều kiện sân hoặc vấn đề cần BTC xử lý</span></button>
        <button className="rf-quick-action" type="button" disabled={disabled || !canReportMatchIncident(context)} onClick={()=>setQuickReportRequest(value=>value+1)}><strong>Báo cáo sự cố</strong><span>{canReportMatchIncident(context) ? "Gửi hồ sơ sự cố, vi phạm và minh chứng cho BTC" : "Chỉ trọng tài có quyền ghi nhận trong tổ đã công bố mới được gửi."}</span></button>
        <button className="rf-quick-action" type="button" disabled={disabled || Boolean(correctionBlocker)}
          onClick={() => { setResultCorrectionError(null); setCorrectionOpen(true); }}>
          <strong>Yêu cầu đính chính</strong>
          <span>{correctionBlocker ?? "Đề xuất sửa kết quả, biên bản hoặc diễn biến đã công nhận"}</span>
        </button>
      </div>
    </section>
    <Modal open={correctionOpen} title="Yêu cầu đính chính kết quả"
      description="Kết quả chính thức được giữ nguyên cho đến khi BTC ban hành quyết định đúng thẩm quyền."
      onClose={() => { if (!busy) setCorrectionOpen(false); }} className="rf-dossier-modal">
      <div className="rf-report-form">
        <label className="rf-field">Tỷ số đề xuất · {context.home.name}
          <input type="number" min="0" step="1" value={homeScore} onChange={e => change(setHomeScore, e.target.value)} />
        </label>
        <label className="rf-field">Tỷ số đề xuất · {context.away.name}
          <input type="number" min="0" step="1" value={awayScore} onChange={e => change(setAwayScore, e.target.value)} />
        </label>
      </div>
      <RefereeReportCorrectionFields context={context} value={professionalReport} onChange={value => { setProfessionalReport(value); setDirty(true); }} />
      <RefereeProfessionalCorrectionFields context={context} events={professionalEvents} lineups={professionalLineups}
        onEvents={value => { setProfessionalEvents(value); setDirty(true); }} onLineups={value => { setProfessionalLineups(value); setDirty(true); }} />
      <label className="rf-field">Lý do đính chính (ít nhất 10 ký tự)
        <textarea required minLength={10} maxLength={2000} rows={3} value={resultCorrectionReason}
          onChange={event => change(setResultCorrectionReason, event.target.value)} disabled={busy} />
      </label>
      {resultCorrectionError || correctionBlocker ? <p className="rf-inline-error" role="alert">{resultCorrectionError ?? correctionBlocker}</p> : null}
      <div className="rf-card-actions">
        <button className="rf-button" type="button" disabled={busy} onClick={() => setCorrectionOpen(false)}>Hủy</button>
        <button className="rf-button primary" type="button"
          disabled={disabled || Boolean(correctionBlocker) || resultCorrectionReason.trim().length < 10 || !validScores
            || (professionalReport?.attendance != null && (!Number.isInteger(professionalReport.attendance) || professionalReport.attendance < 0))
            || professionalLineups.some(player => !Number.isInteger(player.jerseyNumber) || player.jerseyNumber < 1
              || (context.operationRules?.rules.values.shirtNumbers === "UNIQUE_1_99" && player.jerseyNumber > 99))
            || professionalEvents.some(event => event.eventType !== "INCIDENT" && !event.playerId)}
          onClick={() => void requestCorrection()}>{busy ? "Đang gửi…" : "Gửi yêu cầu đính chính"}</button>
      </div>
    </Modal>
  </>;
}
