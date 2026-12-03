import type {DisciplinaryDecision} from '../models/discipline';
import {getPool} from '../../lib/db';

/** A player's actual team in the source match wins over legacy complainant-team metadata. */
export async function teamDisciplinaryDecisions(decisions:DisciplinaryDecision[],teamId:string):Promise<DisciplinaryDecision[]>{
 const targets=decisions.filter(d=>d.playerId&&d.matchId);
 const participantRows=targets.length?(await getPool().query<{match_id:string;player_id:string;team_id:string}>(
  `SELECT match_id,player_id,team_id FROM lineups WHERE match_id=ANY($1::uuid[]) AND player_id=ANY($2::uuid[])`,
  [[...new Set(targets.map(d=>d.matchId))],[...new Set(targets.map(d=>d.playerId))]],
 )).rows:[];
 const participants=new Map(participantRows.map(p=>[`${p.match_id}:${p.player_id}`,p.team_id]));
 return decisions.filter(d=>d.playerId?Boolean(d.matchId)&&participants.get(`${d.matchId}:${d.playerId}`)===teamId:d.teamId===teamId);
}
