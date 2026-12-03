import type { PoolClient } from "pg";

type Query = Pick<PoolClient, "query">;
type Row = Record<string, any>;
export type TournamentDossier = {
  id: string; kind: string; matchId: string; teamId: string | null; playerId: string | null;
  submittedBy: string; createdAt: string | null; state: string; description: string;
  evidence: unknown; decision: string | null; basis: string | null;
  before: unknown; after: unknown; panel: string;
};

/** A read projection of existing cases, never a second case store. */
export async function tournamentDossierWorkspace(tournamentId: string, q: Query, dq: Query) {
  const [cases,preparation,pauses,reports,complaints,appeals,corrections,decisions,reviews,suspensions,lifts,cards,delivery,forfeits,conflicts,supplements] = await Promise.all([
    q.query(`SELECT a.*,m.home_team_id,m.away_team_id,roster.permitted_player_ids FROM match_administrative_cases a JOIN matches m ON m.id=a.match_id LEFT JOIN LATERAL (SELECT ARRAY_AGG(l.player_id) AS permitted_player_ids FROM lineups l WHERE l.match_id=a.match_id) roster ON TRUE WHERE m.tournament_id=$1`,[tournamentId]),
    q.query(`SELECT a.* FROM match_preparation_issues a JOIN matches m ON m.id=a.match_id WHERE m.tournament_id=$1 AND a.resolved_at IS NULL`,[tournamentId]),
    q.query(`SELECT a.* FROM match_pause_requests a JOIN matches m ON m.id=a.match_id WHERE m.tournament_id=$1`,[tournamentId]),
    q.query(`SELECT a.* FROM match_reports a JOIN matches m ON m.id=a.match_id WHERE m.tournament_id=$1 AND a.requires_organizer_review AND a.status='PENDING'`,[tournamentId]),
    dq.query('SELECT * FROM complaints WHERE tournament_id=$1',[tournamentId]),
    dq.query('SELECT a.*,c.match_id,c.team_id FROM complaint_appeals a JOIN complaints c ON c.id=a.complaint_id WHERE c.tournament_id=$1',[tournamentId]),
    q.query('SELECT * FROM match_result_correction_requests WHERE tournament_id=$1',[tournamentId]),
    dq.query('SELECT d.*,COALESCE(d.match_id,c.match_id) AS match_id,COALESCE(d.team_id,c.team_id) AS team_id FROM disciplinary_decisions d LEFT JOIN complaints c ON c.id=d.complaint_id WHERE COALESCE(d.tournament_id,c.tournament_id)=$1',[tournamentId]),
    dq.query('SELECT h.*,c.match_id,c.team_id FROM complaint_review_history h JOIN complaints c ON c.id=h.complaint_id WHERE c.tournament_id=$1',[tournamentId]),
    dq.query('SELECT * FROM suspensions WHERE tournament_id=$1',[tournamentId]),
    dq.query('SELECT h.*,s.match_id,s.team_id,s.player_id FROM suspension_review_history h JOIN suspensions s ON s.id=h.suspension_id WHERE s.tournament_id=$1',[tournamentId]),
    dq.query('SELECT card_type,event_kind FROM cards WHERE tournament_id=$1 AND voided_at IS NULL',[tournamentId]),
    dq.query('SELECT record.id,record.payload,record.attempts,record.error_code,record.completed_at FROM discipline_workflow_outbox record WHERE tournament_id=$1',[tournamentId]),
    q.query(`SELECT f.* FROM match_forfeit_decisions f JOIN matches m ON m.id=f.match_id WHERE m.tournament_id=$1 AND NOT EXISTS(SELECT 1 FROM match_administrative_decisions d WHERE d.match_id=f.match_id AND d.action='FORFEIT')`,[tournamentId]),
    q.query('SELECT * FROM competition_projection_conflicts WHERE tournament_id=$1 AND resolved_at IS NULL',[tournamentId]),
    q.query('SELECT s.*,c.match_id FROM match_case_supplements s JOIN match_administrative_cases c ON c.id=s.case_id JOIN matches m ON m.id=c.match_id WHERE m.tournament_id=$1',[tournamentId]),
  ]);
  const queue:TournamentDossier[]=[],history:TournamentDossier[]=[];
  const row=(id:string,kind:string,item:Row,panel:string):TournamentDossier=>({id,kind,matchId:item.match_id,teamId:item.team_id??null,playerId:item.player_id??null,
    submittedBy:item.submitted_by??item.reported_by??item.requested_by??item.issued_by??item.actor_id??item.created_by??'',createdAt:item.created_at??item.submitted_at??item.issued_at??null,
    state:item.status??'PENDING',description:item.description??item.reason??item.notes??'',evidence:item.evidence??null,
    decision:item.decision??item.action??null,basis:item.decision_reason??item.notes??null,before:null,after:null,panel});
  for(const item of cases.rows.filter(item=>!item.resolved_at)){let evidence:Row={};try{evidence=JSON.parse(item.evidence??'{}')??{};}catch{/* Older free-text evidence stays readable. */}
   queue.push({...row(item.id,'ADMINISTRATIVE',item,'related'),teamId:typeof evidence.teamId==='string'&&[item.home_team_id,item.away_team_id].includes(evidence.teamId)?evidence.teamId:null,playerId:item.permitted_player_ids?.includes(evidence.playerId)?evidence.playerId:null});
  }
  const linkedPreparation=new Set(cases.rows.flatMap(item=>{try{const e=JSON.parse(item.evidence??'null');return e?.preparationIssueId?[e.preparationIssueId]:[];}catch{return [];}}));
  for(const item of preparation.rows)if(!linkedPreparation.has(item.id))queue.push(row(item.id,'PREPARATION',item,'lineups'));
  for(const item of pauses.rows.filter(item=>item.status==='PENDING'))queue.push(row(item.id,'PAUSE',item,'related'));
  for(const item of pauses.rows.filter(item=>item.status==='REJECTED'))history.push({...row(item.id,'PAUSE',item,'related'),createdAt:item.reviewed_at,submittedBy:item.reviewed_by,basis:item.review_note});
  for(const item of conflicts.rows)queue.push({...row(item.id,'CONFLICT',item,'related'),state:'PENDING',description:item.kind});
  for(const item of forfeits.rows)history.push({...row(item.id,'FORFEIT',item,'related'),state:'RECORDED',submittedBy:item.decided_by,decision:`${item.home_score}–${item.away_score}`,basis:item.policy,after:item});
  for(const item of reports.rows)queue.push(row(item.id,'REPORT',item,'reports'));
  for(const item of complaints.rows.filter(item=>['PENDING','UNDER_REVIEW','NEEDS_SUPPLEMENT'].includes(item.status)))queue.push(row(item.id,'COMPLAINT',item,'complaints'));
  for(const item of appeals.rows.filter(item=>item.status==='PENDING'))queue.push(row(item.id,'APPEAL',item,'appeals'));
  for(const item of corrections.rows){
    const record={...row(item.id,'CORRECTION',item,'corrections'),before:item.original_result,after:item.proposed_result,basis:item.review_reason??null};
    if(item.status==='PENDING')queue.push(record);else history.push({...record,createdAt:item.reviewed_at??item.created_at,submittedBy:item.reviewed_by??record.submittedBy});
  }
  for(const item of decisions.rows)history.push({...row(item.id,'DISCIPLINE',item,'history'),state:'RECORDED',before:item.case_snapshot??null,after:item});
  for(const item of reviews.rows)history.push({...row(`complaint-review:${item.id}`,item.appeal_id?'APPEAL':'COMPLAINT',item,'history'),
    description:item.after_snapshot?.supplement?.description??item.after_snapshot?.description??item.before_snapshot?.description??'',evidence:item.after_snapshot?.supplement?.evidence??null,state:item.after_snapshot?.status??'RECORDED',
    decision:item.after_snapshot?.final_decision?.decision??item.after_snapshot?.decision??null,basis:item.after_snapshot?.final_decision?.decisionReason??item.after_snapshot?.decision_reason??null,before:item.before_snapshot,after:item.after_snapshot});
  for(const item of lifts.rows)history.push({...row(`suspension-review:${item.id}`,'SUSPENSION_REVIEW',item,'history'),state:item.after_snapshot?.status_reason??'RECORDED',before:item.before_snapshot,after:item.after_snapshot});
  for(const item of supplements.rows)history.push({...row(`incident-supplement:${item.id}`,'ADMINISTRATIVE',item,'history'),state:'SUPPLEMENTED',decision:'Trọng tài bổ sung',after:item});
  const sort=(a:TournamentDossier,b:TournamentDossier)=>new Date(b.createdAt??0).getTime()-new Date(a.createdAt??0).getTime()||a.id.localeCompare(b.id);
  return {queue:queue.sort(sort),history:history.sort(sort),discipline:{suspensions:suspensions.rows,decisions:decisions.rows},
    delivery:delivery.rows,
    statistics:{pendingDossiers:queue.length,handledRecords:history.length,incidentReports:cases.rows.length,
      complaints:complaints.rows.length,appeals:appeals.rows.length,corrections:corrections.rows.length,disciplinaryDecisions:decisions.rows.length,
      yellowCards:cards.rows.filter(c=>c.card_type==='YELLOW').length,redCards:cards.rows.filter(c=>c.card_type==='RED'||c.event_kind==='SECOND_YELLOW_CARD').length,
      suspendedPlayers:new Set(suspensions.rows.filter(s=>s.is_active&&new Date(s.start_date).getTime()<=Date.now()&&(!s.end_date||new Date(s.end_date).getTime()>=Date.now())).map(s=>s.player_id)).size,
      completedSanctions:suspensions.rows.filter(s=>s.status_reason==='COMPLETED').length}};
}
