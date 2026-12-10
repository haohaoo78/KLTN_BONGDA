import { getPool } from '../lib/db';
import { AppError } from '../lib/errors';

export async function findOwnSportProfile(userId:string){
 const player=(await getPool().query('SELECT id FROM players WHERE user_id=$1 ORDER BY (left_at IS NULL) DESC,joined_at DESC LIMIT 1',[userId])).rows[0];
 return {playerId:player?.id??null};
}

/** Public sporting identity only. User IDs are used for identity resolution,
 * never returned by the public career API. Team changes keep their player IDs. */
export async function playerCareerSource(id: string) {
  const q=getPool();
  const identity=(await q.query(`SELECT p.id,p.user_id,COALESCE(member.full_name,p.full_name) AS full_name,
    member.jersey_number,member.position,member.team_id,member.is_captain,
    member.team_name,member.logo_url,member.institution_name
    FROM players p
    LEFT JOIN LATERAL (
      SELECT candidate.full_name,candidate.jersey_number,candidate.position,candidate.team_id,candidate.is_captain,
        t.name AS team_name,t.logo_url,i.name AS institution_name
      FROM players candidate
      JOIN teams t ON t.id=candidate.team_id AND t.is_active=TRUE
      LEFT JOIN institutions i ON i.id=t.institution_id
      WHERE candidate.left_at IS NULL AND (candidate.id=p.id OR candidate.user_id=p.user_id)
      ORDER BY (candidate.id=p.id) DESC,candidate.joined_at DESC NULLS LAST,candidate.id
      LIMIT 1
    ) member ON TRUE WHERE p.id=$1`,[id])).rows[0];
  if(!identity)throw new AppError(404,'Không tìm thấy cầu thủ.','PLAYER_NOT_FOUND');
  const related=(await q.query(`SELECT id,team_id FROM players WHERE id=$1 OR ($2::uuid IS NOT NULL AND user_id=$2)`,[id,identity.user_id])).rows;
  const playerIds=related.map(p=>p.id);
  const registrations=(await q.query(`SELECT DISTINCT r.tournament_id,r.team_id FROM rosters r
    JOIN team_registrations tr ON tr.team_id=r.team_id AND tr.tournament_id=r.tournament_id
    WHERE r.player_id=ANY($1::uuid[]) AND tr.status='APPROVED'`,[playerIds])).rows;
  return {profile:{id:identity.id,fullName:identity.full_name,jerseyNumber:identity.jersey_number,position:identity.position,
    avatarUrl:null,teamId:identity.team_id,teamName:identity.team_name,logoUrl:identity.logo_url,institutionName:identity.institution_name,
    teamRole:identity.team_id ? (identity.is_captain ? 'CAPTAIN' : 'PLAYER') : null},
    playerIds,teamIds:[...new Set(related.map(p=>p.team_id))],registrations:registrations.map(r=>({tournamentId:r.tournament_id,teamId:r.team_id}))};
}

export async function teamCareerSource(id:string){
  const q=getPool();
  const team=(await q.query(`SELECT t.id,t.name,t.short_name AS "shortName",t.logo_url AS "logoUrl",t.description,
    i.name AS "institutionName" FROM teams t LEFT JOIN institutions i ON i.id=t.institution_id WHERE t.id=$1`,[id])).rows[0];
  if(!team)throw new AppError(404,'Không tìm thấy đội bóng.','TEAM_NOT_FOUND');
  const registrations=(await q.query("SELECT DISTINCT tournament_id FROM team_registrations WHERE team_id=$1 AND status='APPROVED'",[id])).rows;
  return {profile:team,teamIds:[id],playerIds:[],registrations:registrations.map(r=>({tournamentId:r.tournament_id,teamId:id}))};
}

export async function sportingIdentities(playerIds:string[],teamIds:string[]){
 const [players,teams]=await Promise.all([
  getPool().query('SELECT id,full_name AS "fullName",team_id AS "teamId" FROM players WHERE id=ANY($1::uuid[])',[playerIds]),
  getPool().query('SELECT id,name,logo_url AS "logoUrl" FROM teams WHERE id=ANY($1::uuid[])',[teamIds])
 ]);
 return {players:players.rows,teams:teams.rows};
}
